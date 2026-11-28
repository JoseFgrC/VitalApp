import React, { useState, useCallback } from 'react';
import { View, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sesion } from '../utils/sesion';
import { useTheme } from '../hooks/useTheme';
import { API_URL } from '../constants/config';
import { espacio, radio, tactil } from '../constants/theme';
import { fetchSeguro } from '../utils/api';
import { confirmar } from '../utils/dialogos';
import Pantalla from '../components/ui/Pantalla';
import Encabezado from '../components/ui/Encabezado';
import Tarjeta from '../components/ui/Tarjeta';
import Texto from '../components/ui/Texto';
import Boton from '../components/ui/Boton';
import Campo from '../components/ui/Campo';
import Interruptor from '../components/ui/Interruptor';
import Grupo from '../components/ui/Grupo';
import IconoCuadro from '../components/ui/IconoCuadro';

interface Recordatorio {
    id: number;
    hora: string;
    activo: boolean;
    dias: string[];
    label: string;
}

export default function RecordatoriosScreen() {
    const router = useRouter();
    const { paleta: p } = useTheme();
    // Errores junto al campo del formulario
    const [errores, setErrores] = useState<{ hora?: string; dias?: string }>({});
    const [cargando, setCargando] = useState(true);
    const [notificacionesActivas, setNotificacionesActivas] = useState(true);
    const [recordatorios, setRecordatorios] = useState<Recordatorio[]>([]);
    const [modalVisible, setModalVisible] = useState(false);
    const [nuevaHora, setNuevaHora] = useState('');
    const [nuevaEtiqueta, setNuevaEtiqueta] = useState('');
    const [diasSeleccionados, setDiasSeleccionados] = useState<string[]>(['L', 'M', 'X', 'J', 'V']);

    const TODOS_DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

    useFocusEffect(
        useCallback(() => {
            cargarRecordatorios();
        }, [])
    );

    // RF13: los recordatorios se guardan en la BD; AsyncStorage queda como copia sin conexión
    const subirRecordatorios = async (lista: Recordatorio[]) => {
        try {
            await fetchSeguro(`${API_URL}/recordatorios`, {
                method: 'PUT',
                body: JSON.stringify({ recordatorios: lista }),
            });
        } catch (error) {
            console.log('No se pudieron guardar los recordatorios en la BD:', error);
        }
    };

    const cargarRecordatorios = async () => {
        try {
            setCargando(true);
            const guardados = await sesion.getItem('recordatorios');
            const notifGuardadas = await AsyncStorage.getItem('notifications');
            const locales: Recordatorio[] | null = guardados ? JSON.parse(guardados) : null;

            let lista: Recordatorio[] | null = null;
            try {
                const res = await fetchSeguro(`${API_URL}/recordatorios`);
                const data = await res.json();
                if (data.success && data.recordatorios.length > 0) lista = data.recordatorios;
            } catch (error) {
                console.log('Sin conexión, usando recordatorios guardados en el teléfono:', error);
            }

            if (!lista) {
                // Primera vez: se suben los locales o, si no hay, los recordatorios por defecto
                lista = locales ?? [
                    { id: 1, hora: '09:00', activo: true, dias: ['L', 'M', 'X', 'J', 'V'], label: 'Rutina matutina' },
                    { id: 2, hora: '18:00', activo: true, dias: ['L', 'M', 'X', 'J', 'V'], label: 'Ejercicio vespertino' },
                ];
                await subirRecordatorios(lista);
            }
            setRecordatorios(lista);
            await sesion.setItem('recordatorios', JSON.stringify(lista));

            if (notifGuardadas !== null) {
                setNotificacionesActivas(notifGuardadas === 'true');
            }
        } catch (error) {
            console.log('Error cargando recordatorios:', error);
        } finally {
            setCargando(false);
        }
    };

    const guardarRecordatorios = async (nuevos: Recordatorio[]) => {
        setRecordatorios(nuevos);
        await sesion.setItem('recordatorios', JSON.stringify(nuevos));
        await subirRecordatorios(nuevos);
    };

    const toggleRecordatorio = async (id: number) => {
        const nuevos = recordatorios.map(r =>
            r.id === id ? { ...r, activo: !r.activo } : r
        );
        await guardarRecordatorios(nuevos);
    };

    const toggleNotificacionesGlobal = async (valor: boolean) => {
        setNotificacionesActivas(valor);
        await AsyncStorage.setItem('notifications', valor.toString());
    };

    const toggleDia = (dia: string) => {
        if (diasSeleccionados.includes(dia)) {
            setDiasSeleccionados(diasSeleccionados.filter(d => d !== dia));
        } else {
            setDiasSeleccionados([...diasSeleccionados, dia]);
        }
    };

    const agregarRecordatorio = async () => {
        // Validar hora formato HH:MM
        const horaRegex = /^([01]?\d|2[0-3]):([0-5]\d)$/;
        // Mismas reglas de antes; el aviso aparece junto al campo
        const fallas: { hora?: string; dias?: string } = {};
        if (!horaRegex.test(nuevaHora)) fallas.hora = 'Escribe la hora con dos puntos, por ejemplo 09:00 o 14:30.';
        if (diasSeleccionados.length === 0) fallas.dias = 'Elige al menos un día.';
        setErrores(fallas);
        if (fallas.hora || fallas.dias) return;

        const nuevoId = recordatorios.length > 0 ? Math.max(...recordatorios.map(r => r.id)) + 1 : 1;
        const nuevo: Recordatorio = {
            id: nuevoId,
            hora: nuevaHora,
            activo: true,
            dias: diasSeleccionados,
            label: nuevaEtiqueta.trim() || 'Recordatorio de ejercicio'
        };

        const nuevos = [...recordatorios, nuevo];
        await guardarRecordatorios(nuevos);

        // Reset form
        setNuevaHora('');
        setNuevaEtiqueta('');
        setDiasSeleccionados(['L', 'M', 'X', 'J', 'V']);
        setModalVisible(false);
    };

    const eliminarRecordatorio = (id: number) => {
        // Misma confirmación de antes (diálogo del navegador en web, Alert en el teléfono)
        confirmar('¿Borrar este recordatorio?', 'Ya no recibirás aviso a esta hora.', 'Sí, borrar', async () => {
            const nuevos = recordatorios.filter(r => r.id !== id);
            await guardarRecordatorios(nuevos);
        });
    };

    if (cargando) {
        return (
            <Pantalla barraInferior ancho="normal" desplazable={false}>
                <View style={styles.centro} accessible accessibilityLabel="Cargando recordatorios">
                    <ActivityIndicator size="large" color={p.acento} />
                    <Texto variante="secundario">Cargando recordatorios…</Texto>
                </View>
            </Pantalla>
        );
    }

    return (
        <Pantalla barraInferior ancho="normal">
            <Encabezado
                titulo="Recordatorios"
                subtitulo="Programa tus horarios de ejercicio"
                onAtras={() => (router.canGoBack() ? router.back() : router.replace('/perfil'))}
            />

            <Grupo titulo="Avisos">
                <Interruptor
                    titulo="Notificaciones"
                    detalle="Recibir recordatorios diarios"
                    icono="notifications"
                    color="rojo"
                    valor={notificacionesActivas}
                    onCambiar={toggleNotificacionesGlobal}
                />
            </Grupo>

            {/* Nuevo recordatorio: formulario visible en la pantalla (sin ventana flotante) */}
            {modalVisible ? (
                <Tarjeta icono="add" color="turquesa" titulo="Nuevo recordatorio" style={{ borderColor: p.colores.turquesa.fuerte, borderWidth: 2 }}>
                    <Campo
                        etiqueta="Hora"
                        ayuda="Con dos puntos, por ejemplo 09:00 o 18:30"
                        placeholder="09:00"
                        value={nuevaHora}
                        onChangeText={(t) => { setNuevaHora(t); setErrores(e => ({ ...e, hora: undefined })); }}
                        keyboardType="numbers-and-punctuation"
                        maxLength={5}
                        error={errores.hora}
                    />
                    <Campo
                        etiqueta="Nombre del recordatorio (opcional)"
                        placeholder="Ej: Ejercicio matutino"
                        value={nuevaEtiqueta}
                        onChangeText={setNuevaEtiqueta}
                    />
                    <Texto variante="etiqueta">Días de la semana</Texto>
                    <View style={styles.dias}>
                        {TODOS_DIAS.map((dia) => {
                            const elegido = diasSeleccionados.includes(dia);
                            return (
                                <Pressable
                                    key={dia}
                                    onPress={() => { toggleDia(dia); setErrores(e => ({ ...e, dias: undefined })); }}
                                    accessibilityRole="checkbox"
                                    accessibilityLabel={NOMBRE_DIA[dia]}
                                    accessibilityState={{ checked: elegido }}
                                    style={[styles.dia, { borderColor: elegido ? p.colores.turquesa.fuerte : p.bordeControl, backgroundColor: elegido ? p.colores.turquesa.fuerte : p.fondoSecundario }]}
                                >
                                    {elegido && <Ionicons name="checkmark" size={20} color={p.sobreAcento} />}
                                    <Texto variante="etiqueta" color={elegido ? 'sobreAcento' : 'texto'}>{CORTO_DIA[dia]}</Texto>
                                </Pressable>
                            );
                        })}
                    </View>
                    {errores.dias ? (
                        <View style={styles.filaIcono} accessibilityRole="alert">
                            <Ionicons name="alert-circle" size={24} color={p.peligroTexto} />
                            <Texto variante="cuerpoFuerte" color="peligroTexto" style={{ flex: 1 }}>{errores.dias}</Texto>
                        </View>
                    ) : null}
                    <Boton texto="Guardar recordatorio" color="turquesa" icono="checkmark-circle-outline" onPress={agregarRecordatorio} hint="Agrega este horario a tu lista" />
                    <Boton variante="secundario" color="turquesa" texto="Cancelar" icono="close" onPress={() => { setModalVisible(false); setErrores({}); }} />
                </Tarjeta>
            ) : (
                <Boton texto="Agregar un recordatorio" color="turquesa" icono="add" onPress={() => setModalVisible(true)} hint="Muestra el formulario para un nuevo horario" />
            )}

            <Texto variante="titulo2">Horarios programados</Texto>
            {recordatorios.length === 0 ? (
                <Tarjeta>
                    <Texto variante="cuerpoFuerte">Sin recordatorios</Texto>
                    <Texto variante="secundario">Toca «Agregar un recordatorio» para programar uno.</Texto>
                </Tarjeta>
            ) : (
                recordatorios.map((recordatorio) => (
                    <Tarjeta key={recordatorio.id}>
                        <View style={styles.filaIcono}>
                            <IconoCuadro nombre="alarm" color="turquesa" />
                            <Texto variante="titulo1" colorSeccion={recordatorio.activo ? 'turquesa' : undefined} color={recordatorio.activo ? undefined : 'textoSecundario'}>{recordatorio.hora}</Texto>
                        </View>
                        <Texto variante="cuerpoFuerte" color={recordatorio.activo ? 'texto' : 'textoSecundario'}>{recordatorio.label}</Texto>
                        <Texto variante="secundario">
                            {recordatorio.dias.length === 7 ? 'Todos los días' : TODOS_DIAS.filter(d => recordatorio.dias.includes(d)).map(d => NOMBRE_DIA[d]).join(', ')}
                        </Texto>
                        <Interruptor
                            titulo="Recordarme a esta hora"
                            valor={recordatorio.activo}
                            onCambiar={() => toggleRecordatorio(recordatorio.id)}
                        />
                        <Boton
                            variante="secundario"
                            color="turquesa"
                            texto="Borrar este recordatorio"
                            icono="trash-outline"
                            etiqueta={`Borrar el recordatorio de las ${recordatorio.hora}`}
                            hint="Te pedirá confirmar"
                            onPress={() => eliminarRecordatorio(recordatorio.id)}
                        />
                    </Tarjeta>
                ))
            )}

            <Tarjeta tono="seccion" color="turquesa" icono="bulb" titulo="Consejo">
                <Texto>
                    La constancia es la clave del éxito. Establece horarios fijos para tus ejercicios y tu cuerpo se acostumbrará a la rutina.
                </Texto>
            </Tarjeta>
        </Pantalla>
    );
}

const NOMBRE_DIA: Record<string, string> = { L: 'lunes', M: 'martes', X: 'miércoles', J: 'jueves', V: 'viernes', S: 'sábado', D: 'domingo' };
const CORTO_DIA: Record<string, string> = { L: 'Lun', M: 'Mar', X: 'Mié', J: 'Jue', V: 'Vie', S: 'Sáb', D: 'Dom' };

const styles = StyleSheet.create({
    centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: espacio.s, minHeight: 300 },
    filaIcono: { flexDirection: 'row', alignItems: 'center', gap: espacio.xs + 4 },
    dias: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion },
    dia: { minWidth: 72, minHeight: tactil.minimo, flexGrow: 1, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', borderRadius: radio, borderWidth: 2 },
});
