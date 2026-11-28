import React, { useCallback, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { sesion, borrarSesion } from '../utils/sesion';
import { useTheme } from '../hooks/useTheme';
import { API_URL } from '../constants/config';
import { espacio, radio, icono, tactil, tipografia } from '../constants/theme';
import { fetchSeguro } from '../utils/api';
import { avisar, confirmar } from '../utils/dialogos';
import Pantalla from '../components/ui/Pantalla';
import Encabezado from '../components/ui/Encabezado';
import Tarjeta from '../components/ui/Tarjeta';
import Texto from '../components/ui/Texto';
import Boton from '../components/ui/Boton';
import Campo from '../components/ui/Campo';
import FilaAccion from '../components/ui/FilaAccion';
import Cuadricula, { Celda } from '../components/ui/Cuadricula';
import { useDisposicion } from '../hooks/useDisposicion';

interface Adulto {
    id_vinculo: number;
    id_adulto: number;
    nombre: string;
    estado: 'pendiente' | 'autorizado';
    nivel_funcional: number | null;
}

interface Progreso {
    totales: { completadas: number; detenidas: number; minutos: number; esfuerzo_promedio: number | null };
    semana: number[];
    racha: number;
    ultima_alarma: string | null;
    sesiones: {
        ejercicio: string; fecha_hora_inicio: string; duracion_segundos: number | null;
        nivel_esfuerzo: number | null; completado: number; comentarios: string | null;
    }[];
}

const NOMBRE_NIVEL: Record<number, string> = { 0: 'Consulta médica', 1: 'Nivel 1 · Suave', 2: 'Nivel 2 · Moderado', 3: 'Nivel 3 · Activo' };
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
// Con columnas angostas (< 40 px) los días se abrevian a dos letras para que no se encimen
const DOS_LETRAS = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];
const DIAS_LARGO = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
// La semana se muestra de lunes a domingo (los datos vienen con índice 0 = domingo)
const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0];

// Pantalla del cuidador o familiar (RF12): solo lectura del progreso de quien lo autorizó (RN05)
export default function CuidadorScreen() {
    const router = useRouter();
    const { paleta: p } = useTheme();
    const { esTelefono } = useDisposicion();
    // Mensajes junto al campo del código (en lugar de ventanas emergentes)
    const [errorCodigo, setErrorCodigo] = useState('');
    const [avisoCodigo, setAvisoCodigo] = useState('');
    const [nombre, setNombre] = useState('');
    const [codigo, setCodigo] = useState('');
    const [adultos, setAdultos] = useState<Adulto[]>([]);
    const [seleccionado, setSeleccionado] = useState<Adulto | null>(null);
    const [progreso, setProgreso] = useState<Progreso | null>(null);
    const [cargando, setCargando] = useState(true);
    const [enviando, setEnviando] = useState(false);
    const [anchoGrafica, setAnchoGrafica] = useState(0);

    const cargarAdultos = async () => {
        try {
            setNombre((await sesion.getItem('userName')) || '');
            const res = await fetchSeguro(`${API_URL}/cuidador/adultos`);
            const data = await res.json();
            if (data.success) setAdultos(data.adultos);
        } catch (e) {
            console.log('No se pudo cargar la lista de adultos:', e);
        } finally {
            setCargando(false);
        }
    };

    useFocusEffect(useCallback(() => { cargarAdultos(); }, []));

    const vincular = async () => {
        setAvisoCodigo('');
        if (codigo.replace(/\D/g, '').length !== 6) {
            setErrorCodigo('El código tiene 6 números. Pídeselo al adulto mayor.');
            return;
        }
        setErrorCodigo('');
        setEnviando(true);
        try {
            const res = await fetchSeguro(`${API_URL}/cuidador/vincular`, {
                method: 'POST',
                body: JSON.stringify({ codigo }),
            });
            const data = await res.json();
            if (data.success) setAvisoCodigo('Solicitud enviada. Cuando la persona la autorice, podrás ver su progreso.');
            else setErrorCodigo('Ese código no funcionó. Revisa los 6 números o pide un código nuevo.');
            if (data.success) {
                setCodigo('');
                cargarAdultos();
            }
        } catch {
            setErrorCodigo('No hay conexión. Revisa tu internet e inténtalo de nuevo.');
        } finally {
            setEnviando(false);
        }
    };

    const verProgreso = async (adulto: Adulto) => {
        if (adulto.estado !== 'autorizado') return;
        setSeleccionado(adulto);
        setProgreso(null);
        try {
            const res = await fetchSeguro(`${API_URL}/cuidador/adultos/${adulto.id_adulto}/progreso`);
            const data = await res.json();
            if (data.success) {
                setProgreso(data);
            } else {
                avisar('Sin acceso', 'Esta persona ya no te da permiso de ver su progreso.');
                setSeleccionado(null);
                cargarAdultos();
            }
        } catch {
            avisar('No hay conexión', 'Revisa tu internet e inténtalo de nuevo.');
            setSeleccionado(null);
        }
    };

    const cerrarSesion = () => {
        // Misma acción de antes, con confirmación para evitar salir por un toque accidental
        confirmar('¿Cerrar sesión?', 'Para volver a entrar necesitarás tu correo y tu contraseña.', 'Sí, cerrar sesión', async () => {
            await borrarSesion();
            router.replace('/login');
        });
    };

    const alarmaReciente = progreso?.ultima_alarma
        && (Date.now() - new Date(progreso.ultima_alarma).getTime()) < 7 * 86400000;

    if (seleccionado) {
        const maxSemana = Math.max(1, ...(progreso?.semana || [0]));
        return (
            <Pantalla ancho="grande">
                <Encabezado
                    titulo={seleccionado.nombre}
                    subtitulo={seleccionado.nivel_funcional !== null ? NOMBRE_NIVEL[seleccionado.nivel_funcional] : undefined}
                    onAtras={() => setSeleccionado(null)}
                    textoAtras="Volver a mi lista"
                />

                {!progreso ? (
                    <View style={styles.centro} accessible accessibilityLabel="Cargando su progreso">
                        <ActivityIndicator size="large" color={p.acento} />
                    </View>
                ) : (
                    <Cuadricula maxColumnas={2}>
                        {alarmaReciente ? (
                            <Celda completo>
                            <Tarjeta tono="alerta" accessibilityRole="alert">
                                <View style={styles.filaIcono}>
                                    <Ionicons name="alert-circle" size={icono.grande} color={p.peligroTexto} />
                                    <Texto variante="titulo3" color="peligroTexto" style={{ flex: 1 }}>Se sintió mal</Texto>
                                </View>
                                <Texto>
                                    El {new Date(progreso.ultima_alarma!).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })} detuvo
                                    un ejercicio porque se sintió mal. Pregúntale cómo está.
                                </Texto>
                            </Tarjeta>
                            </Celda>
                        ) : null}

                        <Tarjeta icono="pulse" color="morado" titulo="Resumen">
                            <View style={styles.cifras}>
                                {[
                                    { valor: progreso.racha, texto: progreso.racha === 1 ? 'día seguido' : 'días seguidos' },
                                    { valor: progreso.totales.completadas, texto: progreso.totales.completadas === 1 ? 'ejercicio hecho' : 'ejercicios hechos' },
                                    { valor: progreso.totales.minutos, texto: 'minutos' },
                                    { valor: progreso.totales.esfuerzo_promedio ?? '—', texto: 'esfuerzo promedio (de 0 a 10)' },
                                ].map(d => (
                                    <View key={d.texto} style={[styles.cifra, { backgroundColor: p.colores.morado.suave }]} accessible accessibilityLabel={`${d.valor} ${d.texto}`}>
                                        <Texto variante="titulo1" colorSeccion="morado">{d.valor}</Texto>
                                        <Texto variante="secundario" centrado>{d.texto}</Texto>
                                    </View>
                                ))}
                            </View>
                        </Tarjeta>

                        <Tarjeta icono="bar-chart" color="naranja" titulo="Esta semana">
                            <View style={styles.grafica} onLayout={(e) => setAnchoGrafica(e.nativeEvent.layout.width)}>
                                {ORDEN_DIAS.map((i) => {
                                    const n = progreso.semana[i] || 0;
                                    return (
                                        <View key={i} style={styles.columna} accessible accessibilityLabel={`${DIAS_LARGO[i]}: ${n} ${n === 1 ? 'ejercicio' : 'ejercicios'}`}>
                                            <Texto variante="cuerpoFuerte" colorSeccion={n > 0 ? 'naranja' : undefined}>{n}</Texto>
                                            <View style={[styles.carril, { backgroundColor: p.colores.naranja.suave }]}>
                                                <View style={[styles.relleno, { height: `${n > 0 ? Math.max((n / maxSemana) * 100, 8) : 0}%`, backgroundColor: p.colores.naranja.base }]} />
                                            </View>
                                            <Texto variante="etiqueta" color="textoSecundario">{anchoGrafica / 7 < 40 ? DOS_LETRAS[i] : DIAS[i]}</Texto>
                                        </View>
                                    );
                                })}
                            </View>
                        </Tarjeta>

                        <Celda completo>
                        <Tarjeta icono="list" color="verde" titulo="Últimos ejercicios">
                            {progreso.sesiones.length === 0 && (
                                <Texto variante="secundario">Todavía no ha hecho ejercicios.</Texto>
                            )}
                            {progreso.sesiones.map((s, i) => (
                                <View key={i} style={[styles.sesion, { borderTopColor: p.borde }]} accessible>
                                    <Ionicons
                                        name={s.completado ? 'checkmark-circle' : 'hand-left-outline'}
                                        size={icono.normal}
                                        color={s.completado ? p.exitoTexto : p.peligroTexto}
                                    />
                                    <View style={{ flex: 1 }}>
                                        <Texto variante="cuerpoFuerte">{s.ejercicio}</Texto>
                                        <Texto variante="secundario" color={s.completado ? 'exitoTexto' : 'peligroTexto'}>
                                            {s.completado ? 'Terminado' : `Detenido: ${s.comentarios || 'sin motivo'}`}
                                        </Texto>
                                        <Texto variante="secundario">
                                            {new Date(s.fecha_hora_inicio).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}
                                            {s.completado && s.nivel_esfuerzo !== null ? ` · esfuerzo ${s.nivel_esfuerzo} de 10` : ''}
                                        </Texto>
                                    </View>
                                </View>
                            ))}
                        </Tarjeta>
                        </Celda>
                    </Cuadricula>
                )}
            </Pantalla>
        );
    }

    return (
        <Pantalla ancho="grande" refreshControl={<RefreshControl refreshing={false} onRefresh={cargarAdultos} />}>
            <Encabezado titulo={`Hola${nombre ? `, ${nombre}` : ''}`} subtitulo="Cuenta de cuidador" />

            <Cuadricula maxColumnas={2}>
            <Tarjeta icono="people" color="morado" titulo="Personas que acompañas">
                {cargando ? (
                    <ActivityIndicator size="large" color={p.acento} />
                ) : adultos.length === 0 ? (
                    <Texto variante="secundario">Aún no acompañas a nadie. Agrega a una persona con su código.</Texto>
                ) : (
                    <View>
                        {adultos.map(a => (
                            <FilaAccion
                                key={a.id_vinculo}
                                titulo={a.nombre}
                                icono="person"
                                color="morado"
                                detalle={a.estado === 'autorizado' ? 'Toca para ver su progreso' : '⏳ Esperando su autorización'}
                                hint={a.estado === 'autorizado' ? 'Abre el progreso de esta persona' : undefined}
                                onPress={a.estado === 'autorizado' ? () => verProgreso(a) : undefined}
                            />
                        ))}
                    </View>
                )}
            </Tarjeta>

            <Tarjeta icono="person-add" color="morado" titulo="Agregar a una persona">
                <Texto variante="secundario">
                    Pídele al adulto mayor que abra su perfil, toque «Privacidad y cuidadores» y te dé su código de 6 números.
                </Texto>
                <Campo
                    etiqueta="Código de 6 números"
                    ayuda="Ejemplo: 123456"
                    value={codigo}
                    onChangeText={t => { setCodigo(t.replace(/\D/g, '').slice(0, 6)); setErrorCodigo(''); }}
                    keyboardType="number-pad"
                    maxLength={6}
                    error={errorCodigo}
                    style={styles.inputCodigo}
                />
                {avisoCodigo ? (
                    <Tarjeta tono="exito" style={{ padding: espacio.s }} accessibilityLiveRegion="polite">
                        <View style={styles.filaIcono}>
                            <Ionicons name="checkmark-circle" size={icono.normal} color={p.exitoTexto} />
                            <Texto variante="cuerpoFuerte" color="exitoTexto" style={{ flex: 1 }}>{avisoCodigo}</Texto>
                        </View>
                    </Tarjeta>
                ) : null}
                <Boton
                    texto="Enviar solicitud"
                    color="morado"
                    icono="send-outline"
                    hint="Pide permiso para ver el progreso de esa persona"
                    cargando={enviando}
                    onPress={vincular}
                />
            </Tarjeta>
            </Cuadricula>

            <Boton
                variante="secundario"
                texto="Cerrar sesión"
                icono="log-out-outline"
                hint="Te pedirá confirmar antes de salir"
                onPress={cerrarSesion}
                anchoCompleto={esTelefono}
                style={!esTelefono ? { alignSelf: 'flex-start', minWidth: 280 } : undefined}
            />
        </Pantalla>
    );
}

const styles = StyleSheet.create({
    centro: { minHeight: 200, alignItems: 'center', justifyContent: 'center' },
    filaIcono: { flexDirection: 'row', alignItems: 'center', gap: espacio.s - 4 },
    cifras: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion },
    cifra: { flexGrow: 1, flexBasis: 140, alignItems: 'center', padding: espacio.s, borderRadius: radio },
    grafica: { flexDirection: 'row', gap: 4, alignItems: 'flex-end' },
    columna: { flex: 1, minWidth: 0, alignItems: 'center', gap: 4 },
    carril: { width: '70%', maxWidth: 40, height: 120, borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' },
    relleno: { width: '100%', borderRadius: 8 },
    sesion: { flexDirection: 'row', gap: espacio.s, alignItems: 'flex-start', paddingVertical: espacio.xs + 4, borderTopWidth: 1 },
    inputCodigo: { fontSize: tipografia.titulo1.fontSize, lineHeight: tipografia.titulo1.lineHeight, fontWeight: '700', letterSpacing: 8, textAlign: 'center' },
});
