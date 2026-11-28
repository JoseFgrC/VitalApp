import React, { useState, useCallback } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { sesion } from '../utils/sesion';
import { leerHidratacion } from '../utils/hidratacion';
import { useTheme } from '../hooks/useTheme';
import { API_URL } from '../constants/config';
import { espacio, radio, icono, tactil } from '../constants/theme';
import { fetchSeguro } from '../utils/api';
import { metaDiasSemana, META_DIAS_POR_DEFECTO } from '../utils/metas';
import Pantalla from '../components/ui/Pantalla';
import Encabezado from '../components/ui/Encabezado';
import Tarjeta from '../components/ui/Tarjeta';
import Texto from '../components/ui/Texto';
import IconoCuadro from '../components/ui/IconoCuadro';
import Anillos from '../components/ui/Anillos';
import Cuadricula, { Celda } from '../components/ui/Cuadricula';
import { useDisposicion } from '../hooks/useDisposicion';

// Una valoración del historial (GET /api/mis-datos → datos.valoraciones)
type Valoracion = {
    tipo: 'tamizaje' | 'berg' | string;
    puntaje: number | null;
    aplicador: string | null;
    fecha_aplicacion: string | null;
    nivel_resultante: number | null;
    fecha_registro: string | null;
};

export default function EstadisticasScreen() {
    const { paleta: p } = useTheme();
    const { esTelefono } = useDisposicion();
    // Evolución de las valoraciones (RF11): historial de esta cuenta, de la más antigua a la más reciente
    const [valoraciones, setValoraciones] = useState<Valoracion[]>([]);
    const [anchoGrafica, setAnchoGrafica] = useState(0);
    const [cargando, setCargando] = useState(true);
    const [estadisticas, setEstadisticas] = useState({
        totalEjercicios: 0,
        completados: 0,
        racha: 0,
        puntos: 0,
        calorias: 0,
        minutos: 0,
        progresoSemanal: [0, 0, 0, 0, 0, 0, 0],
        esfuerzoPromedio: null as number | null,
        detenidas: 0,
        // Meta de días por semana: los días de sus recordatorios activos, o 3 si no tiene (utils/metas)
        metaDias: META_DIAS_POR_DEFECTO,
        logros: [
            { id: 1, nombre: 'Primer paso', icono: '🌟', desbloqueado: false, condicion: 1, tipo: 'ejercicios' },
            { id: 2, nombre: '5 días seguidos', icono: '🔥', desbloqueado: false, condicion: 5, tipo: 'racha' },
            { id: 3, nombre: '10 ejercicios', icono: '🎯', desbloqueado: false, condicion: 10, tipo: 'ejercicios' },
            { id: 4, nombre: '25 ejercicios', icono: '💎', desbloqueado: false, condicion: 25, tipo: 'ejercicios' },
            { id: 5, nombre: '50 ejercicios', icono: '👑', desbloqueado: false, condicion: 50, tipo: 'ejercicios' },
        ]
    });

    // Cargar datos cada vez que la pantalla tiene foco
    useFocusEffect(
        useCallback(() => {
            cargarEstadisticas();
            cargarValoraciones();
        }, [])
    );

    // Se usa la ruta existente GET /api/mis-datos (solo datos de esta cuenta); no cambia la API
    const cargarValoraciones = async () => {
        try {
            const res = await fetchSeguro(`${API_URL}/mis-datos`);
            const data = await res.json();
            const lista: Valoracion[] = data.success && Array.isArray(data.datos?.valoraciones) ? data.datos.valoraciones : [];
            lista.sort((a, b) => String(a.fecha_registro || '').localeCompare(String(b.fecha_registro || '')));
            setValoraciones(lista);
        } catch (error) {
            console.log('No se pudo leer el historial de valoraciones:', error);
            setValoraciones([]);
        }
    };

    const cargarEstadisticas = async () => {
        try {
            setCargando(true);

            // RF11: todo el progreso sale de las sesiones de ESTA cuenta en la BD. Ya no se usan
            // datos guardados en el teléfono: eran del dispositivo, no de la cuenta, y no se reiniciaban.
            let progresoSemanal = [0, 0, 0, 0, 0, 0, 0];
            let totalEjercicios = 0;
            let racha = 0;
            let calorias = 0;
            let minutos = 0;
            let esfuerzoPromedio: number | null = null;
            let detenidas = 0;

            try {
                const res = await fetchSeguro(`${API_URL}/progreso`);
                const data = await res.json();
                if (data.success) {
                    totalEjercicios = data.totales.completadas;
                    racha = data.racha;
                    calorias = data.totales.calorias;
                    minutos = data.totales.minutos;
                    esfuerzoPromedio = data.totales.esfuerzo_promedio;
                    detenidas = data.totales.detenidas;
                    progresoSemanal = data.semana;
                }
            } catch (error) {
                console.log('Sin conexión: no se pudo leer el progreso de la BD:', error);
            }

            // Meta de días: misma regla que Inicio (días de sus recordatorios activos, RF13; si no tiene, 3 por la OMS)
            let metaDias = META_DIAS_POR_DEFECTO;
            try {
                const resRec = await fetchSeguro(`${API_URL}/recordatorios`);
                const dataRec = await resRec.json();
                if (dataRec.success) metaDias = metaDiasSemana(dataRec.recordatorios);
            } catch (error) {
                console.log('No se pudieron leer los recordatorios para la meta:', error);
            }

            // Vasos de agua de hoy de esta cuenta (puntos y logro «Hidratación Ideal»)
            const hydration = await leerHidratacion(await sesion.getItem('userId'));

            // Calcular logros dinámicamente
            const logrosActualizados = [
                { id: 1, nombre: 'Primer paso', icono: '🌟', desbloqueado: totalEjercicios >= 1, condicion: 1, tipo: 'ejercicios' },
                { id: 2, nombre: '5 días seguidos', icono: '🔥', desbloqueado: racha >= 5, condicion: 5, tipo: 'racha' },
                { id: 3, nombre: '10 ejercicios', icono: '🎯', desbloqueado: totalEjercicios >= 10, condicion: 10, tipo: 'ejercicios' },
                { id: 4, nombre: '25 ejercicios', icono: '💎', desbloqueado: totalEjercicios >= 25, condicion: 25, tipo: 'ejercicios' },
                { id: 5, nombre: '50 ejercicios', icono: '👑', desbloqueado: totalEjercicios >= 50, condicion: 50, tipo: 'ejercicios' },
                { id: 6, nombre: 'Hidratación Ideal', icono: '💧', desbloqueado: hydration >= 8, condicion: 8, tipo: 'hidratación' },
                { id: 7, nombre: 'Maestro del Bienestar', icono: '🏆', desbloqueado: totalEjercicios >= 100, condicion: 100, tipo: 'ejercicios' },
                { id: 8, nombre: 'Racha Dorada', icono: '✨', desbloqueado: racha >= 15, condicion: 15, tipo: 'racha' },
                { id: 9, nombre: 'Súper Atleta', icono: '⚡', desbloqueado: totalEjercicios >= 75, condicion: 75, tipo: 'ejercicios' },
            ];

            setEstadisticas({
                totalEjercicios,
                completados: totalEjercicios,
                racha,
                puntos: (totalEjercicios * 10) + (hydration * 5),
                calorias,
                minutos,
                progresoSemanal,
                esfuerzoPromedio,
                detenidas,
                metaDias,
                logros: logrosActualizados
            });

        } catch (error) {
            console.log('Error cargando estadísticas:', error);
        } finally {
            setCargando(false);
        }
    };

    // Estado de la meta: días con ejercicio esta semana frente a la meta de días (antes comparaba
    // el total de ejercicios consigo mismo y siempre marcaba 100 %)
    const diasConEjercicioSemana = (estadisticas.progresoSemanal || []).filter((n: number) => n > 0).length;
    const porcentajeCompletado = estadisticas.metaDias > 0
        ? Math.min((diasConEjercicioSemana / estadisticas.metaDias) * 100, 100)
        : 0;
    const maxProgreso = Math.max(...estadisticas.progresoSemanal, 1);

    // Días de la semana de lunes a domingo (los datos vienen con índice 0 = domingo)
    const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0];
    const NOMBRE_CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    // Con columnas angostas (< 40 px) los días se abrevian a dos letras para que no se encimen
    const DOS_LETRAS = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];
    const NOMBRE_LARGO = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

    if (cargando) {
        return (
            <Pantalla barraInferior ancho="grande" desplazable={false}>
                <View style={styles.centro} accessible accessibilityLabel="Cargando tu progreso">
                    <ActivityIndicator size="large" color={p.acento} />
                    <Texto variante="secundario">Cargando tu progreso…</Texto>
                </View>
            </Pantalla>
        );
    }

    // Días distintos de esta semana con al menos un ejercicio completado
    const diasConEjercicio = (estadisticas.progresoSemanal || []).filter((n: number) => n > 0).length;
    const ejerciciosSemana = (estadisticas.progresoSemanal || []).reduce((s: number, n: number) => s + n, 0);
    const logrados = estadisticas.logros.filter(l => l.desbloqueado).length;
    // Meta de minutos para el anillo: 150 minutos (recomendación semanal de la OMS)
    const META_MINUTOS = 150;

    const grafica = estadisticas.progresoSemanal.every(v => v === 0) ? (
        <Texto variante="secundario">Todavía no completas ejercicios esta semana. Aquí verás cuántos haces cada día.</Texto>
    ) : (
        <View style={styles.grafica} onLayout={(e) => setAnchoGrafica(e.nativeEvent.layout.width)}>
            {ORDEN_DIAS.map((i) => {
                const valor = estadisticas.progresoSemanal[i] || 0;
                return (
                    <View
                        key={i}
                        style={styles.columna}
                        accessible
                        accessibilityLabel={`${NOMBRE_LARGO[i]}: ${valor} ${valor === 1 ? 'ejercicio' : 'ejercicios'}`}
                    >
                        <Texto variante="cuerpoFuerte" colorSeccion={valor > 0 ? 'naranja' : undefined}>{valor}</Texto>
                        <View style={[styles.carril, { backgroundColor: p.colores.naranja.suave }]}>
                            <View style={[styles.columnaRelleno, { height: `${valor > 0 ? Math.max((valor / maxProgreso) * 100, 8) : 0}%`, backgroundColor: p.colores.naranja.base }]} />
                        </View>
                        <Texto variante="etiqueta" color="textoSecundario">{anchoGrafica / 7 < 40 ? DOS_LETRAS[i] : NOMBRE_CORTO[i]}</Texto>
                    </View>
                );
            })}
        </View>
    );

    return (
        <Pantalla barraInferior ancho="grande">
            <Encabezado titulo="Mi progreso" subtitulo="Sigue avanzando cada día, estás haciendo un gran trabajo." />

            <Cuadricula>
                {/* 1. Tu actividad: anillos (días, minutos y ejercicios), ejercicios por día (RF11) y totales */}
                <Celda completo>
                    <Tarjeta icono="pulse" color="naranja" titulo="Tu actividad">
                        <View style={[styles.actividad, !esTelefono && styles.actividadFila]}>
                            <View style={[styles.bloque, !esTelefono && styles.flex1]}>
                                <Anillos
                                    anillos={[
                                        { valor: diasConEjercicio, meta: estadisticas.metaDias, color: 'naranja', cifra: `${diasConEjercicio} de ${estadisticas.metaDias}`, texto: 'días con ejercicio esta semana' },
                                        { valor: estadisticas.minutos, meta: META_MINUTOS, color: 'rosa', cifra: `${estadisticas.minutos} min`, texto: `de ejercicio en total (meta: ${META_MINUTOS})` },
                                        { valor: ejerciciosSemana, meta: Math.max(estadisticas.metaDias, 1), color: 'verde', cifra: `${ejerciciosSemana}`, texto: ejerciciosSemana === 1 ? 'ejercicio esta semana' : 'ejercicios esta semana' },
                                    ]}
                                />
                                <Texto variante="cuerpoFuerte">
                                    {diasConEjercicio >= estadisticas.metaDias
                                        ? '¡Cumpliste tu meta de la semana!'
                                        : diasConEjercicio > 0
                                            ? `Te faltan ${estadisticas.metaDias - diasConEjercicio} ${estadisticas.metaDias - diasConEjercicio === 1 ? 'día' : 'días'} para tu meta (${Math.round(porcentajeCompletado)} %).`
                                            : 'Hoy es un buen día para empezar.'}
                                </Texto>
                            </View>
                            <View style={[styles.bloque, !esTelefono && styles.flex1]}>
                                <Texto variante="titulo3">Ejercicios por día</Texto>
                                {grafica}
                            </View>
                        </View>

                        <View style={styles.cifras}>
                            {[
                                { valor: estadisticas.racha, texto: estadisticas.racha === 1 ? 'día seguido' : 'días seguidos', color: 'naranja' as const },
                                { valor: estadisticas.completados, texto: estadisticas.completados === 1 ? 'ejercicio en total' : 'ejercicios en total', color: 'verde' as const },
                                { valor: estadisticas.minutos, texto: estadisticas.minutos === 1 ? 'minuto en total' : 'minutos en total', color: 'rosa' as const },
                                { valor: estadisticas.calorias, texto: 'calorías en total', color: 'rojo' as const },
                            ].map((c) => (
                                <View key={c.texto} style={[styles.cifra, { backgroundColor: p.colores[c.color].suave }]} accessible accessibilityLabel={`${c.valor} ${c.texto}`}>
                                    <Texto variante="titulo1" colorSeccion={c.color}>{c.valor}</Texto>
                                    <Texto variante="secundario" centrado>{c.texto}</Texto>
                                </View>
                            ))}
                        </View>
                    </Tarjeta>
                </Celda>

                {/* 2. Cómo te has sentido: esfuerzo percibido (RF10) y evolución de las valoraciones (RF11) */}
                <Tarjeta icono="happy" color="rosa" titulo="Cómo te has sentido">
                    <View style={[styles.esfuerzo, { backgroundColor: p.colores.rosa.suave }]}>
                        <Texto variante="secundario">Esfuerzo promedio</Texto>
                        <Texto variante="titulo1" colorSeccion="rosa">
                            {estadisticas.esfuerzoPromedio === null
                                ? 'Sin datos todavía'
                                : `${estadisticas.esfuerzoPromedio} de 10 · ${comoTeSientes(estadisticas.esfuerzoPromedio).palabra}`}
                        </Texto>
                    </View>
                    {estadisticas.detenidas > 0 && (
                        <Tarjeta tono="aviso" style={{ padding: espacio.s }}>
                            <Texto color="avisoTexto">
                                Detuviste {estadisticas.detenidas} {estadisticas.detenidas === 1 ? 'ejercicio' : 'ejercicios'} antes de terminar.
                                Si fue por sentirte mal, coméntalo con tu médico.
                            </Texto>
                        </Tarjeta>
                    )}

                    <Texto variante="titulo3">Evolución de tus valoraciones</Texto>
                    {valoraciones.length === 0 ? (
                        <Texto variante="secundario">Aún no tienes valoraciones registradas.</Texto>
                    ) : (
                        <View style={{ gap: espacio.xs }}>
                            {valoraciones.map((v, i) => (
                                <View key={i} style={[styles.valoracion, { borderColor: p.borde }]} accessible>
                                    <IconoCuadro nombre={v.tipo === 'berg' ? 'walk' : 'clipboard'} color={v.tipo === 'berg' ? 'morado' : 'rosa'} />
                                    <View style={{ flex: 1 }}>
                                        <Texto variante="cuerpoFuerte">{fechaLegible(v.fecha_aplicacion || v.fecha_registro)}</Texto>
                                        <Texto variante="secundario">{textoValoracion(v)}</Texto>
                                    </View>
                                </View>
                            ))}
                        </View>
                    )}
                </Tarjeta>

                {/* 3. Mis logros */}
                <Tarjeta icono="trophy" color="naranja" titulo="Mis logros" extra={`${logrados} de ${estadisticas.logros.length}`}>
                    <Texto variante="secundario">Tienes {estadisticas.puntos} puntos.</Texto>
                    <View style={{ gap: espacio.xs }}>
                        {estadisticas.logros.map((logro) => (
                            <View
                                key={logro.id}
                                style={[styles.logro, { backgroundColor: logro.desbloqueado ? p.exitoSuave : p.fondoTerciario }]}
                                accessible
                                accessibilityLabel={`${logro.nombre}: ${logro.desbloqueado ? 'conseguido' : `pendiente, meta de ${metaLogro(logro)}`}`}
                            >
                                {logro.desbloqueado
                                    ? <IconoCuadro nombre="checkmark" color="verde" />
                                    : <Ionicons name="lock-closed-outline" size={icono.normal} color={p.textoSecundario} style={styles.candado} />}
                                <View style={{ flex: 1 }}>
                                    <Texto variante="cuerpoFuerte">{logro.nombre}</Texto>
                                    <Texto variante="secundario" color={logro.desbloqueado ? 'exitoTexto' : 'textoSecundario'}>
                                        {logro.desbloqueado ? '✓ Conseguido' : `Meta: ${metaLogro(logro)}`}
                                    </Texto>
                                </View>
                            </View>
                        ))}
                    </View>
                </Tarjeta>
            </Cuadricula>
        </Pantalla>
    );
}

function metaLogro(logro: { condicion: number; tipo: string }) {
    return `${logro.condicion} ${logro.tipo === 'ejercicios' ? 'ejercicios' : (logro.tipo === 'racha' ? 'días seguidos' : 'vasos de agua')}`;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
// "2026-11-27..." → "27 de noviembre de 2026"
function fechaLegible(valor: string | null | undefined) {
    if (!valor) return 'Sin fecha';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor));
    if (!m) return String(valor);
    return `${Number(m[3])} de ${MESES[Number(m[2]) - 1]} de ${m[1]}`;
}

const NOMBRE_NIVEL: Record<number, string> = { 0: 'consultar al médico', 1: 'nivel 1, suave', 2: 'nivel 2, moderado', 3: 'nivel 3, activo' };
function textoValoracion(v: Valoracion) {
    if (v.tipo === 'berg') {
        return `Prueba de equilibrio: ${v.puntaje ?? '—'} de 56 puntos${v.aplicador ? ` (la hizo ${v.aplicador})` : ''}`;
    }
    const nivel = v.nivel_resultante;
    return `Preguntas de salud: ${nivel === null || nivel === undefined ? 'sin resultado' : `resultado ${NOMBRE_NIVEL[Number(nivel)] ?? `nivel ${nivel}`}`}`;
}

function comoTeSientes(promedio: number) {
    if (promedio <= 2) return { palabra: 'Muy ligero', frase: 'muy ligeros' };
    if (promedio <= 4) return { palabra: 'Ligero', frase: 'ligeros' };
    if (promedio <= 6) return { palabra: 'Moderado', frase: 'moderados' };
    if (promedio <= 8) return { palabra: 'Fuerte', frase: 'fuertes' };
    return { palabra: 'Muy fuerte', frase: 'muy fuertes' };
}


const styles = StyleSheet.create({
    centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: espacio.s, minHeight: 300 },
    flex1: { flex: 1 },
    actividad: { gap: espacio.l },
    actividadFila: { flexDirection: 'row', alignItems: 'flex-start' },
    bloque: { gap: espacio.s, minWidth: 0 },
    grafica: { flexDirection: 'row', gap: 4, alignItems: 'flex-end' },
    columna: { flex: 1, minWidth: 0, alignItems: 'center', gap: 4 },
    carril: { width: '70%', maxWidth: 44, height: 160, borderRadius: 10, justifyContent: 'flex-end', overflow: 'hidden' },
    columnaRelleno: { width: '100%', borderRadius: 10 },
    cifras: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion },
    cifra: { flexGrow: 1, flexBasis: 140, alignItems: 'center', padding: espacio.s, borderRadius: radio },
    valoracion: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, paddingVertical: espacio.xs, borderTopWidth: 1 },
    logro: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, padding: espacio.s, borderRadius: radio, minHeight: tactil.minimo },
    candado: { width: 44, textAlign: 'center' },
    esfuerzo: { padding: espacio.s, borderRadius: radio, gap: 4 },
});
