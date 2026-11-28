import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Pressable, Modal, ActivityIndicator, Platform, Linking } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { useReducirMovimiento } from '../hooks/useReducirMovimiento';
import VideoPlayer from '../components/VideoPlayer';
import * as Speech from 'expo-speech';
import { getVideoIdForExercise } from '../constants/exercises';
import { API_URL } from '../constants/config';
import { espacio, radio, tactil, icono } from '../constants/theme';
import { fetchSeguro } from '../utils/api';
import { avisar } from '../utils/dialogos';
import { textoIntensidad, textoDuracion } from '../utils/textos';
import { evaluarEjercicio, cargarCondiciones } from '../utils/condiciones';
import Pantalla from '../components/ui/Pantalla';
import Encabezado from '../components/ui/Encabezado';
import Tarjeta from '../components/ui/Tarjeta';
import Texto from '../components/ui/Texto';
import Boton from '../components/ui/Boton';
import IconoCuadro from '../components/ui/IconoCuadro';

// Señales de alarma para detener el ejercicio (Capítulo 2, ejercicio terapéutico multicomponente)
const SENALES_ALARMA = [
    'Dolor o presión en el pecho',
    'Mareo o sensación de desmayo',
    'Falta de aire fuera de lo normal',
    'Dolor fuerte en una articulación',
    'Latidos muy rápidos o irregulares',
    'Cansancio extremo',
];

// Escala de esfuerzo percibido de Borg simplificada 0–10 (RD04)
const ESCALA_ESFUERZO = [
    { valor: 0, texto: 'Nada' }, { valor: 1, texto: 'Muy ligero' }, { valor: 2, texto: 'Muy ligero' },
    { valor: 3, texto: 'Ligero' }, { valor: 4, texto: 'Ligero' }, { valor: 5, texto: 'Moderado' },
    { valor: 6, texto: 'Moderado' }, { valor: 7, texto: 'Fuerte' }, { valor: 8, texto: 'Fuerte' },
    { valor: 9, texto: 'Muy fuerte' }, { valor: 10, texto: 'Máximo' },
];

// Instrucciones paso a paso según el tipo de ejercicio; se muestran en texto y se leen en voz alta
function obtenerPasos(nombre: string): string[] {
    const n = (nombre || '').toLowerCase();
    let pasos = [
        'Busca un espacio cómodo y seguro donde puedas moverte sin obstáculos.',
        'Sigue los movimientos del instructor en el video a tu propio ritmo.',
        'Respira profundamente y no contengas la respiración.',
        'Si sientes fatiga extrema, pausa el video y descansa.'
    ];
    if (n.includes('respiraci') || n.includes('diafragm') || n.includes('meditaci')) {
        pasos = [
            'Siéntate cómodamente con la espalda recta y los pies apoyados en el suelo.',
            'Inhala lentamente por la nariz durante 4 segundos, llenando el abdomen.',
            'Mantén el aire 2 segundos y exhala suavemente por la boca durante 6 segundos.',
            'Repite el ciclo sin forzar. La calma llega con la práctica constante.'
        ];
    } else if (n.includes('hombro') || n.includes('círculo') || n.includes('circulo') || n.includes('cuello')) {
        pasos = [
            'Siéntate o párate con la espalda recta y los hombros relajados.',
            'Realiza círculos lentos con los hombros hacia atrás, luego hacia adelante.',
            'Mueve la cabeza suavemente de lado a lado sin forzar el cuello.',
            'Si sientes tensión excesiva, reduce el rango de movimiento.'
        ];
    } else if (n.includes('estiramiento') || n.includes('lateral') || n.includes('espalda') || n.includes('relaj')) {
        pasos = [
            'Colócate en una posición cómoda, de pie o sentado.',
            'Realiza el estiramiento suavemente, sin rebotes ni movimientos bruscos.',
            'Mantén cada posición entre 15 y 30 segundos respirando con calma.',
            'Nunca estires hasta sentir dolor; la sensación debe ser de tensión leve.'
        ];
    } else if (n.includes('caminata') || n.includes('marcha') || n.includes('paso') || n.includes('tobillo')) {
        pasos = [
            'Párate cerca de una silla o pared por si necesitas apoyo.',
            'Levanta las rodillas de forma alternada a un ritmo cómodo para ti.',
            'Mantén la espalda erguida y los brazos moviéndose con naturalidad.',
            'Regula tu velocidad según tu nivel de energía del día.'
        ];
    } else if (n.includes('equilibrio') || n.includes('sentadilla')) {
        pasos = [
            'Párate frente a una silla robusta que puedas sujetar si pierdes el equilibrio.',
            'Levanta un pie lentamente y mantén la posición el mayor tiempo posible.',
            'Cambia de pie y repite. Con el tiempo irás mejorando la estabilidad.',
            'No te frustres si al inicio es difícil; el equilibrio mejora con práctica.'
        ];
    } else if (n.includes('yoga') || n.includes('meditaci')) {
        pasos = [
            'Prepara un espacio tranquilo y sin distracciones.',
            'Sigue las posturas del video a tu propio ritmo, sin competir.',
            'La respiración es clave: inhala al estirarte, exhala al relajarte.',
            'Termina la sesión con unos minutos de quietud y gratitud.'
        ];
    } else if (n.includes('brazo') || n.includes('biceps') || n.includes('bíceps') || n.includes('pesas') || n.includes('curl') || n.includes('press') || n.includes('elevaci')) {
        pasos = [
            'Usa pesas ligeras (0.5 a 1 kg). Si no tienes, usa botellas de agua.',
            'Mantén los codos pegados al cuerpo durante todo el movimiento.',
            'Sube el peso en 2 segundos y bájalo en 4 segundos de forma controlada.',
            'Descansa 30 segundos entre cada serie. La forma es más importante que el peso.'
        ];
    }
    return pasos;
}

// Estimación sencilla para ejercicio suave en adultos mayores: unas 3.5 kcal por minuto
function caloriasPorSegundos(segundos: number): number {
    return Math.round((segundos / 60) * 3.5);
}

export default function DetalleEjercicioScreen() {
    const params = useLocalSearchParams();
    const router = useRouter();
    const { paleta: p } = useTheme();
    const reducirMovimiento = useReducirMovimiento();
    const [completado, setCompletado] = useState(false);
    const [cargando, setCargando] = useState(true);
    const [segundosVistos, setSegundosVistos] = useState(0);
    // Pausa propia de la app: detiene el video y el contador de tiempo
    const [pausado, setPausado] = useState(false);
    const alternarPausa = () => {
        if (!pausado) Speech.stop();
        setPausado(p => !p);
    };
    // Seguridad: aviso previo obligatorio, botón de paro y esfuerzo percibido al terminar
    // En una rutina el aviso y el calentamiento solo se muestran en el primer ejercicio
    const [seguridadAceptada, setSeguridadAceptada] = useState(!!params.index && params.index !== '0');
    const [detenido, setDetenido] = useState(false);
    const [alarmaVisible, setAlarmaVisible] = useState(false);
    const [esfuerzoVisible, setEsfuerzoVisible] = useState(false);





    const getParamString = (value: string | string[] | undefined): string => {
        if (Array.isArray(value)) return value[0] || '';
        return value || '';
    };

    // Parsing params for routine support
    const routineData = params.routine ? JSON.parse(getParamString(params.routine)) : null;
    const currentIndex = parseInt(getParamString(params.index)) || 0;

    const ejercicio = {
        id: getParamString(params.id),
        nombre: getParamString(params.nombre) || 'Ejercicio',
        descripcion: getParamString(params.descripcion),
        duracion: parseInt(getParamString(params.duracion)) || 60,
        dificultad: getParamString(params.dificultad) || 'Normal',
        url: decodeURIComponent(getParamString(params.url)),
        idVideo: parseInt(getParamString(params.id_video)) || null,
        contraindicaciones: getParamString(params.contraindicaciones),
        fuente: getParamString(params.fuente),
        categoria: getParamString(params.categoria)
    };

    // Aviso por las enfermedades registradas en Mi salud (mismo texto que Inicio y Ejercicios)
    const [condiciones, setCondiciones] = useState<string[]>([]);
    useEffect(() => {
        cargarCondiciones().then(setCondiciones).catch(() => setCondiciones([]));
    }, []);
    const avisoSalud = evaluarEjercicio(ejercicio.categoria, condiciones);
    const pasos = obtenerPasos(ejercicio.nombre);

    // RF08 / RNF04: las instrucciones también se escuchan (voz del sistema, sin archivos de audio)
    const [hablando, setHablando] = useState(false);
    const escucharInstrucciones = () => {
        if (hablando) {
            Speech.stop();
            setHablando(false);
            return;
        }
        const texto = [`${ejercicio.nombre}.`, ...pasos.map((p, i) => `Paso ${i + 1}. ${p}`)].join(' ');
        setHablando(true);
        Speech.speak(texto, {
            language: 'es-MX',
            rate: 0.85,
            onDone: () => setHablando(false),
            onStopped: () => setHablando(false),
            onError: () => setHablando(false),
        });
    };
    useEffect(() => () => { Speech.stop(); }, []);

    // Guarda la sesión en la BD (RF registro de sesión). Los ejercicios de rutinas
    // predefinidas no tienen video en la BD y se guardan por nombre.
    const registrarSesion = async (completada: boolean, esfuerzo: number | null, comentarios: string | null) => {
        try {
            await fetchSeguro(`${API_URL}/ejercicio-realizado`, {
                method: 'POST',
                body: JSON.stringify({
                    id_video: ejercicio.idVideo,
                    nombre_ejercicio: ejercicio.nombre,
                    duracion_segundos: Math.round(segundosVistos),
                    // Calorías según el tiempo real de la sesión, no la duración planeada del video
                    calorias_quemadas: completada ? caloriasPorSegundos(segundosVistos) : null,
                    nivel_esfuerzo: esfuerzo,
                    completado: completada ? 1 : 0,
                    comentarios,
                }),
            });
        } catch (error) {
            console.log('No se pudo registrar la sesión en la BD:', error);
        }
    };

    const detenerEjercicio = () => {
        Speech.stop();
        setDetenido(true);
        setAlarmaVisible(true);
    };

    const terminarDetenido = async (conSintomas: boolean) => {
        await registrarSesion(false, null, conSintomas ? 'Detenida por señal de alarma' : 'Detenida por el usuario');
        setAlarmaVisible(false);
        if (conSintomas) {
            avisar(
                'Descansa y busca ayuda',
                'Siéntate en un lugar seguro y avisa a un familiar. Si tienes dolor en el pecho, falta de aire o te sientes a punto de desmayarte, llama al 911.',
                () => router.back()
            );
        } else {
            router.back();
        }
    };

    const guardarEsfuerzo = async (valor: number) => {
        setEsfuerzoVisible(false);
        await registrarSesion(true, valor, null);
        setCelebrationVisible(true);
    };

    // Anti-trampa: requiere ver al menos 1/3 de la duración real del video
    const TIEMPO_MINIMO = Math.max(15, Math.floor(ejercicio.duracion / 3));

    const [celebrationVisible, setCelebrationVisible] = useState(false);

    // Se llama después de guardar la sesión (botón de la celebración). El tiempo mínimo ya se
    // revisó en handleCompletar; volver a revisarlo aquí dejaba al usuario atascado en el mismo
    // ejercicio cuando usaba «Ya terminé», y la rutina volvía a empezar por el primero.
    const irAlSiguiente = () => {
        if (routineData && currentIndex < routineData.exercises.length - 1) {
            const nextIndex = currentIndex + 1;
            const nextExercise = routineData.exercises[nextIndex];
            const nextVideoId = nextExercise.url || getVideoIdForExercise(nextExercise.name);
            router.replace({
                pathname: '/detalle-ejercicio',
                params: {
                    id: (nextIndex + 1).toString(),
                    nombre: nextExercise.name,
                    descripcion: `Parte de la rutina: ${routineData.title}`,
                    // Los ejercicios de rutinas del admin traen su duración, video, fuente y contraindicaciones
                    duracion: nextExercise.duracion || '300',
                    dificultad: 'Fácil',
                    url: encodeURIComponent(nextVideoId),
                    id_video: nextExercise.id_video || '',
                    fuente: nextExercise.fuente || '',
                    contraindicaciones: nextExercise.contraindicaciones || '',
                    categoria: nextExercise.categoria || '',
                    routine: JSON.stringify(routineData),
                    index: nextIndex.toString()
                }
            });
        } else {
            router.back();
        }
    };

    const handleCompletar = async (forzar = false) => {
        if (!forzar && segundosVistos < TIEMPO_MINIMO) {
            avisar(
                'Aún falta un poco',
                `Haz el ejercicio al menos ${TIEMPO_MINIMO} segundos para que cuente. Si ya terminaste, toca «Ya terminé antes».`);
            return;
        }

        setCompletado(true);
        // El progreso (ejercicios, minutos, calorías, racha) se guarda solo en la BD al elegir el
        // esfuerzo percibido; todas las pantallas lo leen de ahí para que sea el de esta cuenta.

        // Antes de celebrar se pide el esfuerzo percibido; al elegirlo se guarda la sesión
        setEsfuerzoVisible(true);
        
        // El modal de celebración se encargará de avanzar o volver
    };

    const getYouTubeId = (url: string) => {
        if (!url) return null;
        const cleanUrl = url.trim();
        if (cleanUrl.length === 11) return cleanUrl;
        
        // Expresión regular robusta para varios formatos
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
        const match = cleanUrl.match(regExp);
        if (match && match[2].length === 11) {
            return match[2];
        }
        
        // Fallback manual si el regex falla
        if (cleanUrl.includes('v=')) return cleanUrl.split('v=')[1].split('&')[0].substring(0, 11);
        if (cleanUrl.includes('youtu.be/')) return cleanUrl.split('youtu.be/')[1].split('?')[0].substring(0, 11);
        if (cleanUrl.includes('embed/')) return cleanUrl.split('embed/')[1].split('?')[0].substring(0, 11);
        
        return null;
    };

    const videoId = getYouTubeId(ejercicio.url) || getVideoIdForExercise(ejercicio.nombre);

    // Soporte para seguimiento de tiempo en Web o sin video
    useEffect(() => {
        let interval: any;
        if ((Platform.OS === 'web' || !videoId) && !cargando && seguridadAceptada && !detenido && !pausado) {
            interval = setInterval(() => {
                setSegundosVistos(prev => prev + 1);
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [cargando, videoId, seguridadAceptada, detenido, pausado]);

    useEffect(() => {
        if (!videoId) setCargando(false);
    }, [videoId]);

    const volver = () => {
        if (router.canGoBack()) router.back();
        else router.replace('/ejercicios');
    };
    const abrirEnYouTube = () => {
        const url = `https://www.youtube.com/watch?v=${videoId}`;
        if (Platform.OS === 'web' && typeof window !== 'undefined') window.open(url, '_blank');
        else Linking.openURL(url);
    };
    const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`;
    const enCurso = seguridadAceptada && !detenido && !completado;
    const hayMas = !!routineData && currentIndex < routineData.exercises.length - 1;
    const faltan = Math.max(0, TIEMPO_MINIMO - Math.floor(segundosVistos));
    const animacion = reducirMovimiento ? 'none' : 'fade';

    return (
        <Pantalla
            ancho="reproductor"
            pie={enCurso ? (
                <View style={{ gap: espacio.xs }}>
                    {pausado && (
                        <Texto variante="cuerpoFuerte" centrado accessibilityLiveRegion="polite">
                            En pausa. Descansa y toca «Continuar» cuando estés listo.
                        </Texto>
                    )}
                    <View style={styles.filaControles}>
                        <Boton
                            tamano="reproductor"
                            variante={pausado ? 'exito' : 'principal'}
                            texto={pausado ? 'Continuar' : 'Pausa'}
                            icono={pausado ? 'play' : 'pause'}
                            etiqueta={pausado ? 'Continuar el ejercicio' : 'Pausar el ejercicio'}
                            hint={pausado ? 'El video y el tiempo siguen' : 'Detiene el video y el tiempo un momento'}
                            onPress={alternarPausa}
                            anchoCompleto={false}
                            style={styles.control}
                        />
                        <Boton
                            tamano="reproductor"
                            variante="peligro"
                            texto="DETENER"
                            icono="stop"
                            etiqueta="Detener el ejercicio"
                            hint="Termina el ejercicio ahora y te pregunta cómo te sientes"
                            onPress={detenerEjercicio}
                            anchoCompleto={false}
                            style={styles.control}
                        />
                    </View>
                </View>
            ) : undefined}
        >
            <Encabezado
                titulo={ejercicio.nombre}
                subtitulo={[
                    routineData ? `Ejercicio ${currentIndex + 1} de ${routineData.exercises.length} de tu rutina` : '',
                    `${textoDuracion(ejercicio.duracion)} · ${textoIntensidad(ejercicio.dificultad)}`,
                ].filter(Boolean).join('\n')}
                onAtras={volver}
            />

            {/* Aviso por enfermedad: rojo si no es recomendado, amarillo si es solo precaución */}
            {!!avisoSalud.aviso && (
                <Tarjeta tono={avisoSalud.evitar ? 'alerta' : 'aviso'} accessibilityRole="alert">
                    <View style={styles.filaIcono}>
                        <Ionicons name={avisoSalud.evitar ? 'warning' : 'alert-circle'} size={icono.grande} color={avisoSalud.evitar ? p.peligroTexto : p.avisoTexto} />
                        <Texto variante="titulo3" color={avisoSalud.evitar ? 'peligroTexto' : 'avisoTexto'} style={{ flex: 1 }}>
                            {avisoSalud.evitar ? 'No recomendado para tu salud' : 'Precaución'}
                        </Texto>
                    </View>
                    <Texto color={avisoSalud.evitar ? 'texto' : 'avisoTexto'}>{avisoSalud.aviso}</Texto>
                </Tarjeta>
            )}

            {/* Aviso de seguridad previo: el video no aparece hasta aceptarlo */}
            {!seguridadAceptada ? (
                <Tarjeta>
                    <View style={styles.filaIcono}>
                        <IconoCuadro nombre="shield-checkmark" color="verde" />
                        <Texto variante="titulo2" style={{ flex: 1 }}>Antes de empezar</Texto>
                    </View>
                    <View style={{ gap: 4 }}>
                        <Texto variante="cuerpoFuerte">1. Calienta de 3 a 5 minutos</Texto>
                        <Texto variante="secundario">Marcha suave en tu lugar, gira los hombros y mueve los tobillos. Ten una silla firme cerca.</Texto>
                    </View>
                    {!!ejercicio.contraindicaciones && (
                        <View style={{ gap: 4 }}>
                            <Texto variante="cuerpoFuerte">2. No hagas este ejercicio si…</Texto>
                            <Texto variante="secundario">{ejercicio.contraindicaciones}</Texto>
                        </View>
                    )}
                    <Tarjeta tono="alerta" style={styles.senales}>
                        <View style={styles.filaIcono}>
                            <Ionicons name="warning-outline" size={icono.normal} color={p.peligroTexto} />
                            <Texto variante="cuerpoFuerte" color="peligroTexto" style={{ flex: 1 }}>
                                {ejercicio.contraindicaciones ? '3' : '2'}. Para y toca DETENER si sientes:
                            </Texto>
                        </View>
                        <ListaSenales />
                    </Tarjeta>
                    <Boton
                        texto="Ya calenté, empezar"
                        color="verde"
                        icono="play"
                        hint="Muestra el video y empieza a contar el tiempo"
                        onPress={() => setSeguridadAceptada(true)}
                    />
                </Tarjeta>
            ) : detenido ? (
                <Tarjeta style={{ alignItems: 'center' }}>
                    <Ionicons name="hand-left-outline" size={48} color={p.peligroTexto} />
                    <Texto variante="titulo2" centrado>Ejercicio detenido</Texto>
                </Tarjeta>
            ) : videoId ? (
                <View style={{ gap: espacio.xs }}>
                    <View style={styles.video} accessible accessibilityLabel={`Video del ejercicio ${ejercicio.nombre}`}>
                        <VideoPlayer
                            videoId={videoId}
                            playing={!pausado}
                            onEnd={() => { if (!completado) handleCompletar(false); }}
                            onProgress={(segundos) => setSegundosVistos(segundos)}
                            onReady={() => setCargando(false)}
                        />
                        {cargando && (
                            <View style={styles.cargando}>
                                <ActivityIndicator size="large" color="#FFFFFF" />
                                <Texto color="sobreAcento">Cargando el video…</Texto>
                            </View>
                        )}
                    </View>
                    <Boton
                        variante="secundario"
                        texto="¿No se ve? Abrir en YouTube"
                        icono="open-outline"
                        hint="Abre el mismo video en YouTube"
                        onPress={abrirEnYouTube}
                    />
                </View>
            ) : (
                <Tarjeta tono="acento">
                    <Texto variante="titulo3" color="textoSobreAcentoSuave">Ejercicio sin video</Texto>
                    <Texto color="textoSobreAcentoSuave">Sigue las instrucciones de abajo. El tiempo avanza solo.</Texto>
                </Tarjeta>
            )}

            {/* Tiempo y botón para terminar */}
            {seguridadAceptada && !detenido && (
                <Tarjeta>
                    <View
                        accessible
                        accessibilityRole="progressbar"
                        accessibilityLabel={`Llevas ${mmss(segundosVistos)}. Para que cuente, haz al menos ${mmss(TIEMPO_MINIMO)}`}
                        accessibilityValue={{ min: 0, max: TIEMPO_MINIMO, now: Math.min(Math.floor(segundosVistos), TIEMPO_MINIMO) }}
                        style={{ gap: espacio.xs }}
                    >
                        <View style={styles.filaTiempo}>
                            <Texto variante="cuerpoFuerte">Llevas {mmss(segundosVistos)}</Texto>
                            <Texto variante="secundario">Mínimo {mmss(TIEMPO_MINIMO)}</Texto>
                        </View>
                        <View style={[styles.barra, { backgroundColor: p.fondoTerciario, borderColor: p.bordeControl }]}>
                            <View style={[styles.relleno, { width: `${Math.min(100, (segundosVistos / TIEMPO_MINIMO) * 100)}%`, backgroundColor: faltan === 0 ? p.exito : p.colores.verde.fuerte }]} />
                        </View>
                    </View>

                    <Boton
                        variante={completado ? 'exito' : faltan > 0 ? 'secundario' : 'principal'}
                        icono={completado ? 'checkmark-circle' : faltan > 0 ? 'time-outline' : (routineData ? 'arrow-forward' : 'checkmark')}
                        texto={completado
                            ? (hayMas ? 'Siguiente ejercicio' : 'Ejercicio completado')
                            : faltan > 0
                                ? `Faltan ${faltan} segundos`
                                : (routineData ? 'Siguiente ejercicio' : 'Terminé el ejercicio')}
                        hint={faltan > 0 && !completado ? `Podrás terminar cuando lleves ${mmss(TIEMPO_MINIMO)}` : undefined}
                        onPress={() => {
                            if (completado) {
                                if (routineData) irAlSiguiente();
                                else volver();
                            } else {
                                handleCompletar(false);
                            }
                        }}
                    />
                    {!completado && faltan > 0 && (
                        <Boton
                            variante="secundario"
                            texto="Ya terminé antes"
                            icono="checkmark-done"
                            hint="Termina el ejercicio aunque no haya pasado el tiempo mínimo"
                            onPress={() => handleCompletar(true)}
                        />
                    )}
                </Tarjeta>
            )}

            {/* Descripción */}
            <Tarjeta icono="information-circle" color="verde" titulo="¿De qué trata?">
                <Texto>
                    {ejercicio.descripcion || 'Este ejercicio está cuidadosamente diseñado para cuidar tus articulaciones y mejorar tu calidad de vida diaria.'}
                </Texto>
                {!!ejercicio.fuente && <Texto variante="secundario">Fuente: {ejercicio.fuente}</Texto>}
            </Tarjeta>

            {/* Paso a paso (se puede escuchar) */}
            <Tarjeta icono="list" color="verde" titulo="Cómo se hace">
                <Boton
                    variante="secundario"
                    texto={hablando ? 'Dejar de escuchar' : 'Escuchar las instrucciones'}
                    icono={hablando ? 'volume-mute-outline' : 'volume-high-outline'}
                    hint={hablando ? 'Detiene la lectura en voz alta' : 'Lee los pasos en voz alta'}
                    onPress={escucharInstrucciones}
                />
                {pasos.map((paso, index) => (
                    <View key={index} style={styles.paso}>
                        <View style={[styles.numero, { backgroundColor: p.colores.verde.suave }]}>
                            <Texto variante="cuerpoFuerte" colorSeccion="verde">{index + 1}</Texto>
                        </View>
                        <Texto style={{ flex: 1 }} accessibilityLabel={`Paso ${index + 1}. ${paso}`}>{paso}</Texto>
                    </View>
                ))}
                <Texto variante="secundario">Si sientes dolor fuerte o mareo, toca DETENER. Siempre escucha a tu cuerpo.</Texto>
            </Tarjeta>

            {/* Al tocar DETENER: el ejercicio ya se detuvo; se pregunta cómo se siente */}
            <Modal visible={alarmaVisible} transparent animationType={animacion} onRequestClose={() => terminarDetenido(false)}>
                <View style={[styles.velo, { backgroundColor: p.velo }]}>
                    <ScrollView contentContainerStyle={styles.veloScroll}>
                        <View style={[styles.dialogo, { backgroundColor: p.fondoSecundario }]} accessibilityViewIsModal>
                            <Ionicons name="hand-left-outline" size={48} color={p.peligroTexto} style={{ alignSelf: 'center' }} />
                            <Texto variante="titulo1" centrado>Ejercicio detenido</Texto>
                            <Texto variante="cuerpoFuerte">¿Sientes alguno de estos síntomas?</Texto>
                            <ListaSenales />
                            <Boton
                                variante="peligro"
                                texto="Sí, me siento mal"
                                icono="medkit-outline"
                                hint="Te dirá qué hacer para estar a salvo"
                                onPress={() => terminarDetenido(true)}
                            />
                            <Boton
                                variante="secundario"
                                texto="No, me siento bien"
                                icono="checkmark"
                                hint="Termina el ejercicio y regresa"
                                onPress={() => terminarDetenido(false)}
                            />
                        </View>
                    </ScrollView>
                </View>
            </Modal>

            {/* Esfuerzo percibido + enfriamiento al completar */}
            <Modal visible={esfuerzoVisible} transparent animationType={animacion}>
                <View style={[styles.velo, { backgroundColor: p.velo }]}>
                    <ScrollView contentContainerStyle={styles.veloScroll}>
                        <View style={[styles.dialogo, { backgroundColor: p.fondoSecundario }]} accessibilityViewIsModal>
                            <Texto variante="titulo1" centrado>¿Qué tan pesado fue?</Texto>
                            <Texto variante="secundario" centrado>Elige un número: 0 es nada de esfuerzo y 10 es el máximo que puedes dar.</Texto>
                            <View style={styles.esfuerzos}>
                                {ESCALA_ESFUERZO.map(e => (
                                    <Pressable
                                        key={e.valor}
                                        style={({ pressed }) => [styles.esfuerzo, { borderColor: p.bordeControl, backgroundColor: pressed ? p.acentoSuave : p.fondoTerciario }]}
                                        onPress={() => guardarEsfuerzo(e.valor)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${e.valor}, ${e.texto}`}
                                        accessibilityHint="Guarda tu esfuerzo y termina el ejercicio"
                                    >
                                        <Texto variante="titulo2">{e.valor}</Texto>
                                        <Texto variante="etiqueta" centrado>{e.texto}</Texto>
                                    </Pressable>
                                ))}
                            </View>
                            <Tarjeta tono="acento">
                                <Texto variante="cuerpoFuerte" color="textoSobreAcentoSuave">
                                    Enfriamiento: camina despacio 2 a 3 minutos y respira profundo antes de sentarte.
                                </Texto>
                            </Tarjeta>
                        </View>
                    </ScrollView>
                </View>
            </Modal>

            {/* Celebración */}
            <Modal visible={celebrationVisible} transparent animationType={animacion}>
                <View style={[styles.velo, { backgroundColor: p.velo }]}>
                    <ScrollView contentContainerStyle={styles.veloScroll}>
                        <View style={[styles.dialogo, { backgroundColor: p.fondoSecundario }]} accessibilityViewIsModal>
                            <Ionicons name="trophy-outline" size={64} color={p.exitoTexto} style={{ alignSelf: 'center' }} />
                            <Texto variante="titulo1" centrado>¡Excelente trabajo!</Texto>
                            <Texto variante="secundario" centrado>Terminaste: {ejercicio.nombre}</Texto>
                            <View style={styles.cifras}>
                                <View style={styles.cifra} accessible accessibilityLabel={`${Math.round(segundosVistos / 60)} minutos`}>
                                    <Texto variante="titulo1" color="exitoTexto">+{Math.round(segundosVistos / 60)}</Texto>
                                    <Texto variante="secundario">minutos</Texto>
                                </View>
                                <View style={styles.cifra} accessible accessibilityLabel={`${caloriasPorSegundos(segundosVistos)} calorías`}>
                                    <Texto variante="titulo1" color="exitoTexto">+{caloriasPorSegundos(segundosVistos)}</Texto>
                                    <Texto variante="secundario">calorías</Texto>
                                </View>
                            </View>
                            <Boton
                                texto={hayMas ? 'Siguiente ejercicio' : 'Terminar'}
                                icono="arrow-forward"
                                hint={hayMas ? 'Abre el siguiente ejercicio de tu rutina' : 'Regresa a la pantalla anterior'}
                                onPress={() => {
                                    setCelebrationVisible(false);
                                    irAlSiguiente();
                                }}
                            />
                        </View>
                    </ScrollView>
                </View>
            </Modal>
        </Pantalla>
    );
}

// Señales de alarma en lenguaje sencillo, cada una con ícono (no solo viñeta de color)
function ListaSenales() {
    const { paleta: p } = useTheme();
    return (
        <View style={{ gap: 4 }} accessibilityRole="list">
            {SENALES_ALARMA.map(senal => (
                <View key={senal} style={styles.senal}>
                    <Ionicons name="alert-circle-outline" size={22} color={p.peligroTexto} style={{ marginTop: 3 }} />
                    <Texto style={{ flex: 1 }}>{senal}</Texto>
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    filaControles: { flexDirection: 'row', gap: tactil.separacion },
    control: { flex: 1 },
    filaIcono: { flexDirection: 'row', alignItems: 'center', gap: espacio.s - 4 },
    senales: { padding: espacio.s, gap: espacio.xs },
    senal: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio.xs },
    video: { width: '100%', aspectRatio: 16 / 9, borderRadius: radio, overflow: 'hidden', backgroundColor: '#000000' },
    cargando: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', gap: espacio.s, backgroundColor: '#111827' },
    filaTiempo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: espacio.xs },
    barra: { height: 16, borderRadius: 8, borderWidth: 1, overflow: 'hidden' },
    relleno: { height: '100%' },
    paso: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio.s },
    numero: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    velo: { flex: 1 },
    veloScroll: { flexGrow: 1, justifyContent: 'center', padding: espacio.s },
    dialogo: { width: '100%', maxWidth: 520, alignSelf: 'center', borderRadius: radio, padding: espacio.m, gap: espacio.s },
    esfuerzos: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion, justifyContent: 'center' },
    esfuerzo: { width: 96, minHeight: 84, borderRadius: radio, borderWidth: 2, alignItems: 'center', justifyContent: 'center', padding: 4 },
    cifras: { flexDirection: 'row', justifyContent: 'center', gap: espacio.l },
    cifra: { alignItems: 'center' },
});
