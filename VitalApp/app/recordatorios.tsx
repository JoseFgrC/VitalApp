import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, Pressable, ActivityIndicator, Platform } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sesion } from '../utils/sesion';
import { useTheme } from '../hooks/useTheme';
import { API_URL } from '../constants/config';
import { espacio, radio, tactil, icono } from '../constants/theme';
import { fetchSeguro } from '../utils/api';
import { confirmar, avisar } from '../utils/dialogos';
import {
    solicitarPermisoNotificaciones,
    estadoPermisoNotificaciones,
    reproducirCampanaAlarma,
    pronunciarAvisoVoz,
    mostrarNotificacionSistema,
    obtenerVolumenAlarma,
    guardarVolumenAlarma,
    normalizarHora24,
    formatearHora12
} from '../utils/alarmaService';
import Pantalla from '../components/ui/Pantalla';
import Encabezado from '../components/ui/Encabezado';
import Tarjeta from '../components/ui/Tarjeta';
import Texto from '../components/ui/Texto';
import Boton from '../components/ui/Boton';
import Campo from '../components/ui/Campo';
import Interruptor from '../components/ui/Interruptor';
import Grupo from '../components/ui/Grupo';
import IconoCuadro from '../components/ui/IconoCuadro';
import FilaAccion from '../components/ui/FilaAccion';

interface Recordatorio {
    id: number;
    hora: string;
    activo: boolean;
    dias: string[];
    label: string;
}

type Periodo = 'AM' | 'PM';

export default function RecordatoriosScreen() {
    const router = useRouter();
    const { paleta: p } = useTheme();
    const turquesa = p.colores.turquesa;
    // Errores junto al campo del formulario
    const [errores, setErrores] = useState<{ hora?: string; minutos?: string; dias?: string }>({});
    const [cargando, setCargando] = useState(true);
    const [notificacionesActivas, setNotificacionesActivas] = useState(true);
    const [recordatorios, setRecordatorios] = useState<Recordatorio[]>([]);
    const [modalVisible, setModalVisible] = useState(false);

    // Campos del formulario con selector AM / PM claro
    const [horaInput, setHoraInput] = useState('09');
    const [minutosInput, setMinutosInput] = useState('00');
    const [periodoInput, setPeriodoInput] = useState<Periodo>('AM');
    const [nuevaEtiqueta, setNuevaEtiqueta] = useState('');
    const [diasSeleccionados, setDiasSeleccionados] = useState<string[]>(['L', 'M', 'X', 'J', 'V']);
    const [permisoNativo, setPermisoNativo] = useState<string>('default');

    // Volumen para alarma y voz
    const [volumen, setVolumen] = useState<number>(0.8);
    const [probando, setProbando] = useState(false);

    const TODOS_DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

    useEffect(() => {
        setPermisoNativo(estadoPermisoNotificaciones());
        obtenerVolumenAlarma().then(setVolumen);
    }, []);

    const cambiarVolumen = async (delta: number) => {
        const nuevo = Math.round(Math.max(0.1, Math.min(1.0, volumen + delta)) * 10) / 10;
        setVolumen(nuevo);
        await guardarVolumenAlarma(nuevo);
    };

    const probarAlarma = async () => {
        if (probando) return;
        setProbando(true);
        if (Platform.OS === 'web' && typeof (window as any).probarAlarmaVitalApp === 'function') {
            (window as any).probarAlarmaVitalApp('Rutina Vital de prueba');
        } else {
            await reproducirCampanaAlarma(volumen);
            await pronunciarAvisoVoz('Hola. Esta es una prueba de tu recordatorio de VitalApp a este volumen.', volumen);
            mostrarNotificacionSistema('Prueba de recordatorio ⏰', 'Tu alarma y notificaciones en pantalla están listas.');
        }
        setTimeout(() => setProbando(false), 2500);
    };

    const activarPermisosNativos = async () => {
        const ok = await solicitarPermisoNotificaciones();
        setPermisoNativo(estadoPermisoNotificaciones());
        if (ok) {
            avisar('Notificaciones activas', 'Ahora recibirás avisos en tu pantalla cuando sea hora de tu ejercicio.');
            // Disparar prueba para que el usuario vea el aviso en pantalla de inmediato
            if (Platform.OS === 'web' && typeof (window as any).probarAlarmaVitalApp === 'function') {
                (window as any).probarAlarmaVitalApp('Aviso en pantalla activado');
            }
        } else {
            avisar('Permisos pendientes', 'Puedes activar las notificaciones desde el icono del candado en la barra de tu navegador.');
        }
    };

    useFocusEffect(
        useCallback(() => {
            cargarRecordatorios();
        }, [])
    );

    // RF13: los recordatorios se guardan en la BD; el almacenamiento de la sesión queda como copia sin conexión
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

            // Normalizar horas (por ejemplo "3:47" -> "03:47")
            const listaNormalizada = lista.map(r => ({ ...r, hora: normalizarHora24(r.hora) }));

            setRecordatorios(listaNormalizada);
            await sesion.setItem('recordatorios', JSON.stringify(listaNormalizada));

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
        const limpios = nuevos.map(r => ({ ...r, hora: normalizarHora24(r.hora) }));
        setRecordatorios(limpios);
        await sesion.setItem('recordatorios', JSON.stringify(limpios));
        await subirRecordatorios(limpios);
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

    // Abre el formulario con la hora actual ya escrita (en formato de 12 horas)
    const abrirModalNuevo = () => {
        const ahora = new Date();
        let h = ahora.getHours();
        const periodo: Periodo = h >= 12 ? 'PM' : 'AM';
        h = h % 12;
        if (h === 0) h = 12;
        setHoraInput(String(h).padStart(2, '0'));
        setMinutosInput(String(ahora.getMinutes()).padStart(2, '0'));
        setPeriodoInput(periodo);
        setNuevaEtiqueta('');
        setDiasSeleccionados(['L', 'M', 'X', 'J', 'V']);
        setErrores({});
        setModalVisible(true);
    };

    const agregarRecordatorio = async () => {
        const hNum = parseInt(horaInput, 10);
        const mNum = parseInt(minutosInput, 10);

        // Mismas reglas de main; el aviso aparece junto al campo
        const fallas: { hora?: string; minutos?: string; dias?: string } = {};
        if (isNaN(hNum) || hNum < 1 || hNum > 12) fallas.hora = 'La hora debe ser un número del 1 al 12.';
        if (isNaN(mNum) || mNum < 0 || mNum > 59) fallas.minutos = 'Los minutos deben estar entre 00 y 59.';
        if (diasSeleccionados.length === 0) fallas.dias = 'Elige al menos un día.';
        setErrores(fallas);
        if (fallas.hora || fallas.minutos || fallas.dias) return;

        // Convertir de 12 horas (AM/PM) a 24 horas estándar para la alarma
        let h24 = hNum;
        if (periodoInput === 'PM' && h24 !== 12) h24 += 12;
        if (periodoInput === 'AM' && h24 === 12) h24 = 0;
        const hora24Final = `${String(h24).padStart(2, '0')}:${String(mNum).padStart(2, '0')}`;

        const nuevoId = recordatorios.length > 0 ? Math.max(...recordatorios.map(r => r.id)) + 1 : 1;
        const nuevo: Recordatorio = {
            id: nuevoId,
            hora: hora24Final,
            activo: true,
            dias: diasSeleccionados,
            label: nuevaEtiqueta.trim() || 'Recordatorio de ejercicio'
        };

        const nuevos = [...recordatorios, nuevo];
        await guardarRecordatorios(nuevos);

        setModalVisible(false);
        avisar('¡Recordatorio programado!', `Se activará a las ${String(hNum).padStart(2, '0')}:${String(mNum).padStart(2, '0')} ${periodoInput}.`);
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

    const porcentaje = Math.round(volumen * 100);

    // Botón grande de a. m. / p. m. (≥ 60 px, ícono + texto + ✓ al elegirlo, no solo color)
    const botonPeriodo = (valor: Periodo) => {
        const elegido = periodoInput === valor;
        const esAM = valor === 'AM';
        return (
            <Pressable
                key={valor}
                onPress={() => setPeriodoInput(valor)}
                accessibilityRole="radio"
                accessibilityLabel={esAM ? 'a. m., en la mañana' : 'p. m., en la tarde o noche'}
                accessibilityState={{ checked: elegido, selected: elegido }}
                style={({ pressed }) => [
                    styles.periodo,
                    {
                        borderColor: elegido ? turquesa.fuerte : p.bordeControl,
                        backgroundColor: elegido ? turquesa.fuerte : pressed ? p.fondoTerciario : p.fondoSecundario,
                    },
                ]}
            >
                <Ionicons name={esAM ? 'sunny' : 'moon'} size={icono.normal} color={elegido ? p.sobreAcento : turquesa.texto} />
                <Texto variante="boton" color={elegido ? 'sobreAcento' : 'texto'}>{esAM ? 'a. m.' : 'p. m.'}</Texto>
                {elegido && <Ionicons name="checkmark" size={icono.normal} color={p.sobreAcento} />}
            </Pressable>
        );
    };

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
                    detalle="Recibir avisos diarios en este horario"
                    icono="notifications"
                    color="rojo"
                    valor={notificacionesActivas}
                    onCambiar={toggleNotificacionesGlobal}
                />
                {/* Avisos en pantalla del navegador / sistema */}
                <FilaAccion
                    titulo={permisoNativo === 'granted' ? 'Avisos en pantalla activados ✓' : 'Activar avisos en pantalla'}
                    detalle={permisoNativo === 'granted'
                        ? 'Toca para ver una prueba de cómo aparecerá tu recordatorio'
                        : 'Recibe avisos visuales aunque estés en otra pestaña o ventana'}
                    icono="desktop-outline"
                    color="naranja"
                    hint={permisoNativo === 'granted' ? 'Muestra un aviso de prueba' : 'Pide permiso para mostrar avisos en pantalla'}
                    onPress={activarPermisosNativos}
                />
            </Grupo>

            {/* Sonido y voz de la alarma, con control de volumen */}
            <Tarjeta icono="volume-high" color="turquesa" titulo="Sonido y voz de la alarma">
                <Texto variante="secundario">Ajusta el volumen y prueba tu aviso.</Texto>
                <Texto variante="etiqueta" nativeID="etq-volumen">Volumen de la voz: {porcentaje}%</Texto>
                <View
                    style={[styles.barra, { backgroundColor: p.fondoTerciario, borderColor: p.bordeControl }]}
                    accessible
                    accessibilityRole="progressbar"
                    accessibilityLabel="Volumen de la alarma"
                    accessibilityValue={{ min: 10, max: 100, now: porcentaje, text: `${porcentaje} por ciento` }}
                >
                    <View style={[styles.barraRelleno, { width: `${porcentaje}%`, backgroundColor: turquesa.base }]} />
                </View>
                <View style={styles.filaBotones}>
                    <Boton
                        variante="secundario"
                        color="turquesa"
                        texto="Bajar"
                        icono="volume-low"
                        etiqueta="Bajar el volumen"
                        hint={`Volumen actual ${porcentaje} por ciento`}
                        deshabilitado={volumen <= 0.1}
                        onPress={() => cambiarVolumen(-0.1)}
                        style={styles.flex1}
                    />
                    <Boton
                        variante="secundario"
                        color="turquesa"
                        texto="Subir"
                        icono="volume-high"
                        etiqueta="Subir el volumen"
                        hint={`Volumen actual ${porcentaje} por ciento`}
                        deshabilitado={volumen >= 1}
                        onPress={() => cambiarVolumen(0.1)}
                        style={styles.flex1}
                    />
                </View>
                <Boton
                    texto={probando ? 'Sonando…' : 'Probar el aviso'}
                    color="turquesa"
                    icono={probando ? 'volume-high' : 'play-circle-outline'}
                    hint="Suena la alarma y muestra el aviso en pantalla"
                    onPress={probarAlarma}
                    deshabilitado={probando}
                />
            </Tarjeta>

            {/* Nuevo recordatorio: formulario visible en la pantalla (sin ventana flotante) */}
            {modalVisible ? (
                <Tarjeta icono="add" color="turquesa" titulo="Nuevo recordatorio" style={{ borderColor: turquesa.fuerte, borderWidth: 2 }}>
                    <Texto variante="etiqueta">Hora y momento del día</Texto>
                    <View style={styles.filaHora}>
                        <View style={styles.campoHora}>
                            <Campo
                                etiqueta="Hora"
                                ayuda="Del 1 al 12"
                                placeholder="09"
                                value={horaInput}
                                onChangeText={(t) => { setHoraInput(t.replace(/\D/g, '').slice(0, 2)); setErrores(e => ({ ...e, hora: undefined })); }}
                                keyboardType="numeric"
                                maxLength={2}
                                error={errores.hora}
                            />
                        </View>
                        <View style={styles.campoHora}>
                            <Campo
                                etiqueta="Minutos"
                                ayuda="Del 00 al 59"
                                placeholder="00"
                                value={minutosInput}
                                onChangeText={(t) => { setMinutosInput(t.replace(/\D/g, '').slice(0, 2)); setErrores(e => ({ ...e, minutos: undefined })); }}
                                keyboardType="numeric"
                                maxLength={2}
                                error={errores.minutos}
                            />
                        </View>
                    </View>
                    <View style={styles.filaBotones} accessibilityRole="radiogroup" accessibilityLabel="Momento del día">
                        {botonPeriodo('AM')}
                        {botonPeriodo('PM')}
                    </View>

                    {/* Vista previa clara de la hora elegida */}
                    <View style={[styles.vistaPrevia, { backgroundColor: turquesa.suave }]} accessibilityLiveRegion="polite">
                        <Ionicons name="information-circle-outline" size={icono.normal} color={turquesa.texto} accessible={false} />
                        <Texto style={{ flex: 1 }}>
                            Programando para las{' '}
                            <Texto variante="cuerpoFuerte" colorSeccion="turquesa">
                                {horaInput || '12'}:{minutosInput || '00'} {periodoInput}
                            </Texto>
                            {' '}({periodoInput === 'AM' ? 'en la mañana' : 'en la tarde o noche'})
                        </Texto>
                    </View>

                    <Campo
                        etiqueta="Nombre del recordatorio (opcional)"
                        placeholder="Ej: Ejercicio de brazos, Rutina matutina..."
                        value={nuevaEtiqueta}
                        onChangeText={setNuevaEtiqueta}
                    />
                    <Texto variante="etiqueta">Días que se repetirá</Texto>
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
                                    style={[styles.dia, { borderColor: elegido ? turquesa.fuerte : p.bordeControl, backgroundColor: elegido ? turquesa.fuerte : p.fondoSecundario }]}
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
                <Boton texto="Agregar un recordatorio" color="turquesa" icono="add" onPress={abrirModalNuevo} hint="Muestra el formulario para un nuevo horario" />
            )}

            <Texto variante="titulo2">Horarios programados</Texto>
            {recordatorios.length === 0 ? (
                <Tarjeta>
                    <Texto variante="cuerpoFuerte">Sin recordatorios</Texto>
                    <Texto variante="secundario">Toca «Agregar un recordatorio» para programar uno.</Texto>
                </Tarjeta>
            ) : (
                recordatorios.map((recordatorio) => {
                    const horaInfo = formatearHora12(recordatorio.hora);
                    const esManana = horaInfo.periodo === 'AM';
                    return (
                        <Tarjeta key={recordatorio.id}>
                            <View style={styles.filaIcono}>
                                <IconoCuadro nombre={esManana ? 'sunny' : 'moon'} color={esManana ? 'naranja' : 'turquesa'} />
                                <View style={{ flex: 1 }}>
                                    <View style={styles.filaHoraLista}>
                                        <Texto variante="titulo1" colorSeccion={recordatorio.activo ? 'turquesa' : undefined} color={recordatorio.activo ? undefined : 'textoSecundario'}>
                                            {horaInfo.hora12}
                                        </Texto>
                                        <View style={[styles.insigniaPeriodo, { backgroundColor: esManana ? p.colores.naranja.suave : turquesa.suave }]}>
                                            <Texto variante="etiqueta" colorSeccion={esManana ? 'naranja' : 'turquesa'}>{horaInfo.periodo}</Texto>
                                        </View>
                                    </View>
                                    <Texto variante="secundario">
                                        {esManana ? 'Mañana' : 'Tarde / Noche'} ({horaInfo.hora24} hrs)
                                    </Texto>
                                </View>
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
                                etiqueta={`Borrar el recordatorio de las ${horaInfo.etiquetaCompleta}`}
                                hint="Te pedirá confirmar"
                                onPress={() => eliminarRecordatorio(recordatorio.id)}
                            />
                        </Tarjeta>
                    );
                })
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
    filaBotones: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion },
    flex1: { flexGrow: 1, flexBasis: 140 },
    filaHora: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion },
    campoHora: { flexGrow: 1, flexBasis: 140 },
    periodo: {
        flexGrow: 1, flexBasis: 140, minHeight: tactil.minimo, flexDirection: 'row', gap: espacio.xs,
        alignItems: 'center', justifyContent: 'center', borderRadius: radio, borderWidth: 2, paddingHorizontal: espacio.s,
    },
    vistaPrevia: { flexDirection: 'row', alignItems: 'center', gap: espacio.xs + 4, padding: espacio.s, borderRadius: radio },
    barra: { height: 28, borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
    barraRelleno: { height: '100%', borderRadius: 14 },
    filaHoraLista: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: espacio.xs },
    insigniaPeriodo: { paddingHorizontal: espacio.xs + 4, paddingVertical: 2, borderRadius: radio },
});
