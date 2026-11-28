import React, { useCallback, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Platform, Share } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { borrarSesion } from '../utils/sesion';
import { useTheme } from '../hooks/useTheme';
import { API_URL } from '../constants/config';
import { espacio, icono } from '../constants/theme';
import { fetchSeguro } from '../utils/api';
import { avisar, confirmar } from '../utils/dialogos';
import Pantalla from '../components/ui/Pantalla';
import Encabezado from '../components/ui/Encabezado';
import Tarjeta from '../components/ui/Tarjeta';
import Texto from '../components/ui/Texto';
import Boton from '../components/ui/Boton';
import Campo from '../components/ui/Campo';
import Grupo from '../components/ui/Grupo';
import FilaAccion from '../components/ui/FilaAccion';

interface Vinculo {
    id_vinculo: number;
    estado: 'invitacion' | 'pendiente' | 'autorizado';
    codigo: string;
    codigo_expira: string;
    nombre_cuidador: string | null;
    email_cuidador: string | null;
}

const NOMBRE_NIVEL: Record<number, string> = { 0: 'Consulta médica', 1: 'Nivel 1 · Suave', 2: 'Nivel 2 · Moderado', 3: 'Nivel 3 · Activo' };

// Privacidad y cuidadores del adulto mayor: cuidador vinculado (RF12) y derechos sobre los datos (RF15)
export default function MisDatosScreen() {
    const router = useRouter();
    const { paleta: p } = useTheme();
    const [errorEliminar, setErrorEliminar] = useState('');
    const [vinculos, setVinculos] = useState<Vinculo[]>([]);
    const [nivel, setNivel] = useState<number | null>(null);
    const [cargando, setCargando] = useState(true);
    const [textoEliminar, setTextoEliminar] = useState('');
    const [ocupado, setOcupado] = useState(false);

    const cargar = async () => {
        try {
            const [resV, resN] = await Promise.all([
                fetchSeguro(`${API_URL}/cuidadores`),
                fetchSeguro(`${API_URL}/valoracion`),
            ]);
            const dataV = await resV.json();
            const dataN = await resN.json();
            if (dataV.success) setVinculos(dataV.vinculos);
            if (dataN.success) setNivel(dataN.nivel);
        } catch (e) {
            console.log('No se pudo cargar la información de privacidad:', e);
        } finally {
            setCargando(false);
        }
    };

    useFocusEffect(useCallback(() => { cargar(); }, []));

    const post = async (ruta: string, body: object = {}) => {
        setOcupado(true);
        try {
            const res = await fetchSeguro(`${API_URL}${ruta}`, { method: 'POST', body: JSON.stringify(body) });
            const data = await res.json();
            // Si la sesión terminó, fetchSeguro ya lleva al login con su propio aviso
            if (!data.success && !String(data.message || '').includes('Token JWT')) avisar('No se pudo completar', 'Inténtalo de nuevo en un momento.');
            return data;
        } catch {
            avisar('No hay conexión', 'Revisa tu internet e inténtalo de nuevo.');
            return { success: false };
        } finally {
            setOcupado(false);
        }
    };

    const generarCodigo = async () => {
        const data = await post('/cuidadores/codigo');
        if (data.success) cargar();
    };

    const decidir = async (v: Vinculo, autorizar: boolean) => {
        const data = await post(`/cuidadores/${v.id_vinculo}/autorizar`, { autorizar });
        if (data.success) cargar();
    };

    const quitarAcceso = (v: Vinculo) => confirmar(
        'Quitar acceso',
        `${v.nombre_cuidador} ya no podrá ver tu progreso.`,
        'Quitar acceso',
        async () => {
            const data = await post(`/cuidadores/${v.id_vinculo}/revocar`);
            if (data.success) cargar();
        }
    );

    // Derecho de acceso: el usuario obtiene una copia de todos sus datos
    const descargarDatos = async () => {
        setOcupado(true);
        try {
            const res = await fetchSeguro(`${API_URL}/mis-datos`);
            const data = await res.json();
            if (!data.success) return avisar('No se pudo obtener tus datos', 'Inténtalo de nuevo en un momento.');
            const json = JSON.stringify(data.datos, null, 2);
            if (Platform.OS === 'web') {
                const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
                const a = document.createElement('a');
                a.href = url;
                a.download = 'mis-datos-vitalapp.json';
                a.click();
                URL.revokeObjectURL(url);
            } else {
                await Share.share({ title: 'Mis datos de VitalApp', message: json });
            }
        } catch {
            avisar('No hay conexión', 'Revisa tu internet e inténtalo de nuevo.');
        } finally {
            setOcupado(false);
        }
    };

    const retirarConsentimiento = () => confirmar(
        'Retirar consentimiento',
        'Se borrarán tu valoración, tu nivel y tus condiciones médicas, y tus cuidadores dejarán de ver tu progreso. Para volver a usar los ejercicios tendrás que aceptar el aviso y repetir la valoración.',
        'Retirar',
        async () => {
            const data = await post('/consentimiento/revocar');
            if (data.success) avisar('Consentimiento retirado', 'Borramos tu valoración, tu nivel y tus condiciones médicas.', () => router.replace('/consentimiento'));
        }
    );

    const eliminarCuenta = () => {
        if (textoEliminar.trim().toUpperCase() !== 'ELIMINAR') {
            setErrorEliminar('Escribe la palabra ELIMINAR para confirmar.');
            return;
        }
        confirmar('Eliminar cuenta', 'Se borrarán tu cuenta y todos tus datos. Esta acción no se puede deshacer.', 'Eliminar', async () => {
            setOcupado(true);
            try {
                const res = await fetchSeguro(`${API_URL}/mis-datos`, {
                    method: 'DELETE',
                    body: JSON.stringify({ confirmacion: 'ELIMINAR' }),
                });
                const data = await res.json();
                if (!data.success) return avisar('No se pudo eliminar', 'Inténtalo de nuevo en un momento.');
                // Solo la sesión: las preferencias del dispositivo (tema, letra) se conservan
                await borrarSesion();
                avisar('Cuenta eliminada', 'Borramos tu cuenta y todos tus datos.', () => router.replace('/login'));
            } catch {
                avisar('No hay conexión', 'Revisa tu internet e inténtalo de nuevo.');
            } finally {
                setOcupado(false);
            }
        });
    };

    const invitacion = vinculos.find(v => v.estado === 'invitacion');
    const pendientes = vinculos.filter(v => v.estado === 'pendiente');
    const autorizados = vinculos.filter(v => v.estado === 'autorizado');
    return (
        <Pantalla ancho="normal">
            <Encabezado
                titulo="Privacidad y cuidadores"
                onAtras={() => (router.canGoBack() ? router.back() : router.replace('/perfil'))}
            />

            {cargando ? (
                <View style={styles.centro} accessible accessibilityLabel="Cargando">
                    <ActivityIndicator size="large" color={p.acento} />
                </View>
            ) : (
                <>
                    {/* Valoración */}
                    <Tarjeta icono="speedometer" color="verde" titulo="Mi nivel">
                        <Texto>{nivel === null ? 'Aún no tienes valoración.' : NOMBRE_NIVEL[nivel]}</Texto>
                        <Boton
                            variante="secundario"
                            color="verde"
                            texto={nivel === null ? 'Hacer la valoración' : 'Repetir la valoración'}
                            icono="clipboard-outline"
                            hint="Abre las preguntas de salud"
                            onPress={() => router.push('/valoracion')}
                        />
                    </Tarjeta>

                    {/* Cuidadores (RF12, RN05) */}
                    <Tarjeta icono="people" color="morado" titulo="Mis cuidadores">
                        <Texto variante="secundario">
                            Un familiar puede ver tus ejercicios y tu avance, pero no tus datos médicos ni cambiar nada. Tú decides quién y puedes quitarle el acceso cuando quieras.
                        </Texto>

                        {invitacion ? (
                            <Tarjeta tono="seccion" color="morado" style={{ alignItems: 'center' }}>
                                <Texto>Dale este código a tu cuidador:</Texto>
                                <Texto
                                    variante="cifra"
                                    colorSeccion="morado"
                                    selectable
                                    accessibilityLabel={`Código: ${invitacion.codigo.split('').join(' ')}`}
                                    style={{ letterSpacing: 6 }}
                                >
                                    {invitacion.codigo.slice(0, 3)} {invitacion.codigo.slice(3)}
                                </Texto>
                                <Texto variante="secundario" centrado>
                                    Sirve hasta el {new Date(invitacion.codigo_expira).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}
                                </Texto>
                            </Tarjeta>
                        ) : (
                            <Boton texto="Invitar a un cuidador" color="morado" icono="person-add-outline" deshabilitado={ocupado} hint="Crea un código de 6 números para tu cuidador" onPress={generarCodigo} />
                        )}

                        {pendientes.map(v => (
                            <Tarjeta key={v.id_vinculo} tono="aviso" style={{ padding: espacio.s }}>
                                <Texto variante="cuerpoFuerte" color="avisoTexto">
                                    {v.nombre_cuidador} ({v.email_cuidador}) quiere ver tu progreso.
                                </Texto>
                                <Boton texto="Sí, autorizar" icono="checkmark" variante="exito" deshabilitado={ocupado} onPress={() => decidir(v, true)} hint="Podrá ver tus ejercicios y tu avance" />
                                <Boton texto="No, rechazar" icono="close" variante="secundario" deshabilitado={ocupado} onPress={() => decidir(v, false)} hint="No podrá ver nada" />
                            </Tarjeta>
                        ))}

                        {autorizados.map(v => (
                            <View key={v.id_vinculo} style={[styles.autorizado, { borderColor: p.borde }]}>
                                <View style={styles.filaIcono}>
                                    <Ionicons name="checkmark-circle" size={icono.normal} color={p.exitoTexto} />
                                    <Texto variante="cuerpoFuerte" style={{ flex: 1 }}>{v.nombre_cuidador} puede ver tu progreso</Texto>
                                </View>
                                <Boton
                                    variante="secundario"
                                    color="morado"
                                    texto="Quitar acceso"
                                    icono="person-remove-outline"
                                    etiqueta={`Quitar acceso a ${v.nombre_cuidador}`}
                                    deshabilitado={ocupado}
                                    hint="Te pedirá confirmar"
                                    onPress={() => quitarAcceso(v)}
                                />
                            </View>
                        ))}
                    </Tarjeta>

                    {/* Derechos sobre los datos (RF15) */}
                    <Grupo titulo="Mis datos" pie="Puedes corregir tus datos en tu perfil, obtener una copia o pedir que se borren.">
                        <FilaAccion
                            titulo="Descargar mis datos"
                            detalle="Una copia de todo lo que guardamos"
                            icono="download"
                            color="azul"
                            hint="Guarda una copia de todos tus datos"
                            onPress={ocupado ? undefined : descargarDatos}
                        />
                        <FilaAccion
                            titulo="Retirar mi consentimiento"
                            detalle="Borra tu valoración, tu nivel y tus condiciones"
                            icono="shield"
                            color="naranja"
                            hint="Te explicará qué se borra y pedirá confirmar"
                            onPress={ocupado ? undefined : retirarConsentimiento}
                        />
                    </Grupo>

                    <Tarjeta icono="trash" color="rojo" titulo="Eliminar mi cuenta">
                        <Texto variante="secundario">Se borrará todo: perfil, valoraciones, ejercicios y cuidadores. No se puede deshacer.</Texto>
                        <Campo
                            etiqueta="Para confirmar, escribe ELIMINAR"
                            value={textoEliminar}
                            onChangeText={(t) => { setTextoEliminar(t); setErrorEliminar(''); }}
                            autoCapitalize="characters"
                            placeholder="ELIMINAR"
                            error={errorEliminar}
                        />
                        <Boton variante="secundario" texto="Eliminar mi cuenta" icono="trash-outline" deshabilitado={ocupado} hint="Te pedirá confirmar una vez más" onPress={eliminarCuenta} />
                    </Tarjeta>
                </>
            )}
        </Pantalla>
    );
}

const styles = StyleSheet.create({
    centro: { minHeight: 200, alignItems: 'center', justifyContent: 'center' },
    filaIcono: { flexDirection: 'row', alignItems: 'center', gap: espacio.xs + 4 },
    autorizado: { borderTopWidth: 1, paddingTop: espacio.s, gap: espacio.s },
});
