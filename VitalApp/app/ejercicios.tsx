import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Pressable, ActivityIndicator, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { sesion } from '../utils/sesion';
import { API_URL } from '../constants/config';
import { espacio, radio, tactil, icono } from '../constants/theme';
import { fetchSeguro } from '../utils/api';
import { textoIntensidad, textoDuracion } from '../utils/textos';
import { evaluarEjercicio, cargarCondiciones as cargarCondicionesUsuario, resumenCondiciones } from '../utils/condiciones';
import { useTheme } from '../hooks/useTheme';
import { getVideoIdForExercise } from '../constants/exercises';
import Pantalla from '../components/ui/Pantalla';
import Encabezado from '../components/ui/Encabezado';
import IconoCuadro from '../components/ui/IconoCuadro';
import Cuadricula from '../components/ui/Cuadricula';
import Tarjeta from '../components/ui/Tarjeta';
import Texto from '../components/ui/Texto';
import Boton from '../components/ui/Boton';
import Campo from '../components/ui/Campo';

interface Ejercicio {
    id: number;
    nombre: string;
    descripcion: string;
    duracion: number;
    dificultad: string;
    categoria: string;
    url?: string;
    contraindicaciones?: string;
    fuente?: string;
}

export default function EjerciciosScreen() {
    const [ejercicios, setEjercicios] = useState<Ejercicio[]>([]);
    const [filtrados, setFiltrados] = useState<Ejercicio[]>([]);
    const [busqueda, setBusqueda] = useState('');
    const [cargando, setCargando] = useState(true);
    const [userConditions, setUserConditions] = useState<string[]>([]);
    const [showOnlyRecommended, setShowOnlyRecommended] = useState(false);
    // Aviso cuando no hay ejercicios por falta de valoración o por nivel 0
    const [avisoNivel, setAvisoNivel] = useState<{ requiereValoracion: boolean; mensaje: string } | null>(null);
    const router = useRouter();
    const { paleta: p } = useTheme();

    useEffect(() => {
        cargarEjercicios();
        cargarCondiciones();
    }, []);

    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('Todas');

    const categorias = ['Todas', 'Cardio', 'Zumba', 'Baile', 'Fuerza', 'Flexibilidad', 'Equilibrio', 'Movilidad', 'Silla', 'Relajación', 'Respiración', 'Pilates', 'Yoga'];

    useEffect(() => {
        let filtradosTemp = ejercicios;

        // Filtrar por búsqueda
        if (busqueda.trim() !== '') {
            filtradosTemp = filtradosTemp.filter(e =>
                e.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
                e.categoria.toLowerCase().includes(busqueda.toLowerCase())
            );
        }

        // Filtrar por categoría
        if (categoriaSeleccionada !== 'Todas') {
            filtradosTemp = filtradosTemp.filter(e =>
                e.categoria.toLowerCase() === categoriaSeleccionada.toLowerCase()
            );
        }

        setFiltrados(filtradosTemp);
    }, [busqueda, categoriaSeleccionada, ejercicios]);

    // Las condiciones se leen de la BD (cifradas) para que sean las de esta cuenta
    const cargarCondiciones = async () => {
        setUserConditions(await cargarCondicionesUsuario());
    };

    const cargarEjercicios = async () => {
        try {
            // RN03: solo se muestran ejercicios del nivel funcional asignado o inferiores
            const userId = await sesion.getItem('userId');
            const response = await fetchSeguro(`${API_URL}/exercises/user/${userId}`);
            const data = await response.json();

            if (data.requiere_valoracion) {
                setAvisoNivel({ requiereValoracion: true, mensaje: 'Antes de ver ejercicios necesitamos conocer tu nivel. Responde la valoración inicial.' });
            } else if (data.nivel === 0) {
                setAvisoNivel({ requiereValoracion: false, mensaje: data.message });
            } else {
                setAvisoNivel(null);
            }

            // Map the backend data structure to match the frontend Ejercicio interface
            const ejerciciosMapeados = (data.exercises || []).map((e: any) => ({
                id: e.id_video || e.id,
                nombre: e.nombre_video || e.nombre,
                descripcion: e.descripcion,
                duracion: e.duracion_min ? e.duracion_min * 60 : (e.duracion || 0),
                dificultad: e.dificultad,
                categoria: e.categoria || 'Variado',
                url: e.link_video || e.url || '',
                contraindicaciones: e.contraindicaciones || '',
                fuente: e.fuente_documental || ''
            }));

            setEjercicios(ejerciciosMapeados);
            setFiltrados(ejerciciosMapeados);
        } catch (error) {
            // Sin conexión no se muestran ejercicios: no hay forma de comprobar el nivel del usuario
            console.error('Error:', error);
            setEjercicios([]);
            setFiltrados([]);
        } finally {
            setCargando(false);
        }
    };

    const verDetalle = (ejercicio: Ejercicio) => {
        router.push({
            pathname: '/detalle-ejercicio',
            params: {
                id: ejercicio.id.toString(),
                nombre: ejercicio.nombre,
                descripcion: ejercicio.descripcion || 'Sin descripción',
                duracion: ejercicio.duracion.toString(),
                dificultad: ejercicio.dificultad,
                url: encodeURIComponent(ejercicio.url || ''),
                id_video: ejercicio.id.toString(),
                contraindicaciones: ejercicio.contraindicaciones || '',
                fuente: ejercicio.fuente || '',
                categoria: ejercicio.categoria || ''
            }
        });
    };

    // Extract YouTube video ID from a URL or exercise name
    const getVideoId = (ejercicio: Ejercicio): string => {
        const url = ejercicio.url || '';
        if (url) {
            if (url.includes('v=')) return url.split('v=')[1].split('&')[0].substring(0, 11);
            if (url.includes('youtu.be/')) return url.split('youtu.be/')[1].split('?')[0].substring(0, 11);
            if (url.includes('embed/')) return url.split('embed/')[1].split('?')[0].substring(0, 11);
        }
        return getVideoIdForExercise(ejercicio.nombre);
    };

    const getCategoryIcon = (categoria: string): keyof typeof Ionicons.glyphMap => {
        switch ((categoria || '').toLowerCase()) {
            case 'cardio': return 'heart-outline' as const;
            case 'zumba': return 'musical-notes-outline';
            case 'baile': return 'musical-note-outline';
            case 'fuerza': return 'barbell-outline';
            case 'flexibilidad': return 'body-outline';
            case 'estiramiento': return 'leaf-outline';
            case 'equilibrio': return 'accessibility-outline';
            case 'movilidad': return 'walk-outline';
            case 'respiracion': return 'leaf-outline';
            case 'piernas': return 'walk-outline';
            case 'abdominales': return 'body-outline';
            case 'silla': return 'person-outline';
            default: return 'fitness-outline';
        }
    };

    const conditionSummary = userConditions.length > 0
        ? resumenCondiciones(userConditions)
        : 'Ninguna condición registrada';

    // Mismas reglas que Inicio (utils/condiciones.ts)
    const getExerciseAdvice = (ejercicio: Ejercicio) => evaluarEjercicio(ejercicio.categoria, userConditions);

    const visibleEjercicios = showOnlyRecommended
        ? filtrados.filter((ej) => !evaluarEjercicio(ej.categoria, userConditions).evitar)
        : filtrados;

    // Solo se muestran las categorías que tienen ejercicios (menos botones, sin deslizar de lado)
    const categoriasVisibles = categorias.filter(c => c === 'Todas' || ejercicios.some(e => e.categoria.toLowerCase() === c.toLowerCase()));

    if (cargando) {
        return (
            <Pantalla barraInferior ancho="grande" desplazable={false}>
                <View style={styles.centro} accessible accessibilityLabel="Cargando ejercicios">
                    <ActivityIndicator size="large" color={p.acento} />
                    <Texto variante="secundario">Preparando tus ejercicios…</Texto>
                </View>
            </Pantalla>
        );
    }

    return (
        <Pantalla barraInferior ancho="grande">
            <Encabezado
                titulo="Ejercicios"
                subtitulo={`${visibleEjercicios.length} ${visibleEjercicios.length === 1 ? 'ejercicio' : 'ejercicios'} para tu nivel`}
            />

            <Cuadricula maxColumnas={2}>
            <Tarjeta tono="seccion" color="rosa" icono="heart" titulo="Tu salud">
                <Texto>
                    {userConditions.length > 0 ? `Condiciones registradas: ${conditionSummary}` : 'Marca tus condiciones en «Mi salud» para ver recomendaciones y ejercicios no recomendados.'}
                </Texto>
            </Tarjeta>

            {/* Buscar y filtrar */}
            <Tarjeta icono="search" color="verde" titulo="Buscar y filtrar">
                <Campo
                    etiqueta="Buscar un ejercicio"
                    placeholder="Escribe el nombre"
                    value={busqueda}
                    onChangeText={setBusqueda}
                    clearButtonMode="while-editing"
                />
                <Texto variante="etiqueta">Tipo de ejercicio</Texto>
                <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Tipo de ejercicio">
                    {categoriasVisibles.map((cat) => {
                        const elegida = categoriaSeleccionada === cat;
                        return (
                            <Pressable
                                key={cat}
                                onPress={() => setCategoriaSeleccionada(cat)}
                                accessibilityRole="radio"
                                accessibilityLabel={cat}
                                accessibilityState={{ checked: elegida, selected: elegida }}
                                style={[styles.chip, { borderColor: elegida ? p.colores.verde.fuerte : p.bordeControl, backgroundColor: elegida ? p.colores.verde.fuerte : p.fondoSecundario }, elegida && { borderWidth: 3 }]}
                            >
                                {elegida && <Ionicons name="checkmark" size={20} color={p.sobreAcento} />}
                                <Texto variante="etiqueta" color={elegida ? 'sobreAcento' : 'texto'}>{cat}</Texto>
                            </Pressable>
                        );
                    })}
                </View>
                {/* El texto dice lo que hará el botón al tocarlo */}
                <Boton
                    variante="secundario"
                    color="verde"
                    texto={showOnlyRecommended ? 'Mostrar todos' : 'Ocultar no recomendados'}
                    icono={showOnlyRecommended ? 'eye-outline' : 'eye-off-outline'}
                    hint={showOnlyRecommended ? 'Vuelve a mostrar también los no recomendados' : 'Deja solo los ejercicios seguros para tu salud'}
                    onPress={() => setShowOnlyRecommended((prev) => !prev)}
                />
            </Tarjeta>
            </Cuadricula>

            {avisoNivel ? (
                <Tarjeta tono={avisoNivel.requiereValoracion ? 'normal' : 'aviso'}>
                    <Texto variante="titulo2" color={avisoNivel.requiereValoracion ? 'texto' : 'avisoTexto'}>
                        {avisoNivel.requiereValoracion ? 'Falta tu valoración' : 'Consulta a tu médico'}
                    </Texto>
                    <Texto color={avisoNivel.requiereValoracion ? 'texto' : 'avisoTexto'}>{avisoNivel.mensaje}</Texto>
                    <Boton
                        texto={avisoNivel.requiereValoracion ? 'Hacer la valoración' : 'Repetir la valoración'}
                        icono="clipboard-outline"
                        color="verde"
                        onPress={() => router.push('/valoracion')}
                    />
                </Tarjeta>
            ) : visibleEjercicios.length === 0 ? (
                <Tarjeta>
                    <Texto variante="titulo3">No encontramos nada</Texto>
                    <Texto variante="secundario">Prueba con otras palabras o elige «Todas».</Texto>
                </Tarjeta>
            ) : (
                <Cuadricula>
                {visibleEjercicios.map((ejercicio) => {
                    const videoId = getVideoId(ejercicio);
                    const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : null;
                    const { aviso, evitar } = getExerciseAdvice(ejercicio);
                    return (
                        <Tarjeta key={ejercicio.id}>
                            {thumbnailUrl && (
                                <Image
                                    source={{ uri: thumbnailUrl }}
                                    style={styles.miniatura}
                                    resizeMode="cover"
                                    accessibilityLabel={`Imagen del video: ${ejercicio.nombre}`}
                                />
                            )}
                            <View style={styles.filaIcono}>
                                <IconoCuadro nombre={getCategoryIcon(ejercicio.categoria).replace('-outline', '') as any} color="verde" />
                                <Texto variante="etiqueta" colorSeccion="verde">{ejercicio.categoria}</Texto>
                            </View>
                            <Texto variante="titulo3">{ejercicio.nombre}</Texto>
                            {!!ejercicio.descripcion && <Texto variante="secundario">{ejercicio.descripcion}</Texto>}

                            {/* Rojo: no recomendado. Amarillo: solo precaución (p. ej. diabetes) */}
                            {!!aviso && (
                                <Tarjeta tono={evitar ? 'alerta' : 'aviso'} style={{ padding: espacio.s }}>
                                    <View style={styles.filaIcono}>
                                        <Ionicons name={evitar ? 'warning-outline' : 'alert-circle-outline'} size={icono.normal} color={evitar ? p.peligroTexto : p.avisoTexto} />
                                        <Texto variante="cuerpoFuerte" color={evitar ? 'peligroTexto' : 'avisoTexto'} style={{ flex: 1 }}>
                                            {evitar ? 'No recomendado' : 'Precaución'}
                                        </Texto>
                                    </View>
                                    <Texto color={evitar ? 'texto' : 'avisoTexto'}>{aviso}</Texto>
                                </Tarjeta>
                            )}

                            <Texto>{textoDuracion(ejercicio.duracion)} · {textoIntensidad(ejercicio.dificultad)}</Texto>
                            <View style={styles.flex1} />
                            <Boton
                                texto="Ver ejercicio"
                                color="verde"
                                icono="play"
                                etiqueta={`Ver ejercicio: ${ejercicio.nombre}`}
                                hint="Abre el video y las instrucciones"
                                onPress={() => verDetalle(ejercicio)}
                            />
                        </Tarjeta>
                    );
                })}
                </Cuadricula>
            )}
        </Pantalla>
    );
}

const styles = StyleSheet.create({
    centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: espacio.s, minHeight: 300 },
    flex1: { flexGrow: 1 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion },
    chip: { minHeight: tactil.minimo, minWidth: tactil.minimo, paddingHorizontal: espacio.s, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', borderRadius: radio, borderWidth: 2 },
    filaIcono: { flexDirection: 'row', alignItems: 'center', gap: espacio.xs },
    miniatura: { width: '100%', aspectRatio: 16 / 9, borderRadius: radio, backgroundColor: '#000000' },
});
