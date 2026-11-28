import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, ActivityIndicator,
    Modal, StatusBar, RefreshControl, Platform, Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { sesion, borrarSesion } from '../utils/sesion';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';

import { avisar, confirmar } from '../utils/dialogos';
import { useTheme } from '../hooks/useTheme';
import { useDisposicion } from '../hooks/useDisposicion';
import { paletaClara, paletaOscura, tipografia, tipografiaEscritorio, espacio, radio, radioTarjeta, sombra, tactil, icono, ANCHO_MAXIMO_CONTENIDO, type Paleta } from '../constants/theme';
// ─── Tipos ────────────────────────────────────────────────────────────────────

type Seccion = 'videos' | 'rutinas' | 'usuarios';
type FiltroVideos = 'todos' | 'revisar' | 'publicados';

interface EjercicioRutina {
    id_video: number;
    nombre_video: string;
    nivel_funcional: number;
    activo: number;
    tiene_fuente: number;
}

interface Rutina {
    id_rutina: number;
    titulo: string;
    descripcion: string | null;
    categoria: string;
    nivel_funcional: number;
    activo: number;
    ejercicios: EjercicioRutina[];
}

interface FormRutina {
    titulo: string;
    descripcion: string;
    categoria: string;
    activo: number;
    ejercicios: number[];   // id_video en orden
}

const RUTINA_VACIA: FormRutina = { titulo: '', descripcion: '', categoria: 'Movilidad', activo: 0, ejercicios: [] };

const CATEGORIAS = ['Cardio', 'Zumba', 'Baile', 'Fuerza', 'Flexibilidad', 'Equilibrio', 'Movilidad', 'Silla', 'Relajación', 'Respiración', 'Pilates', 'Yoga'];

// RN06: un ejercicio solo se muestra a los usuarios si está activo y tiene fuente documental
const estaPublicado = (v: { activo: number; fuente_documental?: string; tiene_fuente?: number }) =>
    !!v.activo && (v.tiene_fuente !== undefined ? !!v.tiene_fuente : !!(v.fuente_documental || '').trim());

const abrirLink = (url: string) => {
    if (!url) return;
    if (Platform.OS === 'web') window.open(url, '_blank');
    else Linking.openURL(url);
};

interface Video {
    id_video: number;
    nombre_video: string;
    descripcion: string;
    categoria: string;
    subcategoria: string;
    dificultad: 'baja' | 'media' | 'alta';
    duracion_min: number;
    link_video: string;
    url_miniatura: string;
    calorias_estimadas: number;
    edad_minima: number;
    edad_maxima: number;
    peso_maximo_recomendado: number;
    nivel_funcional: number;
    contraindicaciones: string;
    fuente_documental: string;
    activo: number;
}


interface Usuario {
    id_usuario: number;
    nombre: string;
    email: string;
    edad: number;
    peso: number;
    altura: number;
    genero: 'M' | 'F' | 'Otro';
    telefono: string;
    rol: 'usuario' | 'admin';
    cuenta_activa: number;
    nivel_actividad: string;
    condiciones_medicas: string;
    restricciones: string;
    fecha_registro: string;
}

// ─── Formularios vacíos ───────────────────────────────────────────────────────

const VIDEO_VACIO: Omit<Video, 'id_video'> = {
    nombre_video: '', descripcion: '', categoria: '', subcategoria: '',
    dificultad: 'baja', duracion_min: 0, link_video: '', url_miniatura: '',
    calorias_estimadas: 0, edad_minima: 60, edad_maxima: 100,
    peso_maximo_recomendado: 0, nivel_funcional: 1, contraindicaciones: '', fuente_documental: '', activo: 1,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const api = async (path: string, method = 'GET', body?: object) => {
    const url = `${API_URL}${path}`;
    const opts: RequestInit = {
        method,
        headers: { 'Content-Type': 'application/json' },
    };
    if (method === 'POST' || method === 'PUT') {
        opts.body = JSON.stringify(body ?? {});
    }
    const res = await fetchSeguro(url, opts);
    return res.json();
};

// ─── Componente campo del formulario ─────────────────────────────────────────

const Campo = ({
    label, value, onChangeText, keyboardType = 'default', multiline = false, placeholder = ''
}: {
    label: string; value: string; onChangeText: (t: string) => void;
    keyboardType?: any; multiline?: boolean; placeholder?: string;
}) => {
    const { s, p } = useEstilos();
    return (
        <View style={s.campoWrap}>
            <Text style={s.campoLabel}>{label}</Text>
            <TextInput
                style={[s.campoInput, multiline && s.campoInputMulti]}
                value={value}
                onChangeText={onChangeText}
                keyboardType={keyboardType}
                multiline={multiline}
                placeholder={placeholder}
                placeholderTextColor={p.textoSecundario}
                accessibilityLabel={label}
            />
        </View>
    );
};

// Selector de opciones tipo chip
const Selector = ({ label, opciones, valor, onSelect }: {
    label: string; opciones: string[]; valor: string;
    onSelect: (v: string) => void;
}) => {
    const { s, p } = useEstilos();
    return (
        <View style={s.campoWrap}>
            <Text style={s.campoLabel}>{label}</Text>
            <View style={s.chipRow} accessibilityRole="radiogroup" accessibilityLabel={label}>
                {opciones.map(op => (
                    <TouchableOpacity
                        key={op}
                        style={[s.chip, valor === op && s.chipActivo]}
                        onPress={() => onSelect(op)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: valor === op }}
                    >
                        {valor === op && <Ionicons name="checkmark" size={20} color={p.sobreAcento} />}
                        <Text style={[s.chipTxt, valor === op && s.chipTxtActivo]}>
                            {op.charAt(0).toUpperCase() + op.slice(1)}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );
};

// Selector múltiple tipo chip
const MultiSelector = ({ label, opciones, valoresStr, onChange }: {
    label: string; opciones: string[]; valoresStr: string;
    onChange: (v: string) => void;
}) => {
    const { s, p } = useEstilos();
    const seleccionados = valoresStr ? valoresStr.split(',').map(s => s.trim()).filter(s => s) : [];
    const toggle = (op: string) => {
        if (op === 'Ninguna') {
            onChange('');
            return;
        }
        let nuevos;
        if (seleccionados.includes(op)) {
            nuevos = seleccionados.filter(s => s !== op);
        } else {
            nuevos = [...seleccionados.filter(s => s !== 'Ninguna'), op];
        }
        onChange(nuevos.join(', '));
    };
    return (
        <View style={s.campoWrap}>
            <Text style={s.campoLabel}>{label}</Text>
            <View style={s.chipRow}>
                {opciones.map(op => {
                    const activo = seleccionados.includes(op) || (op === 'Ninguna' && seleccionados.length === 0);
                    return (
                        <TouchableOpacity
                            key={op}
                            style={[s.chip, activo && s.chipActivo]}
                            onPress={() => toggle(op)}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: activo }}
                        >
                            {activo && <Ionicons name="checkmark" size={20} color={p.sobreAcento} />}
                            <Text style={[s.chipTxt, activo && s.chipTxtActivo]}>{op}</Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
};

// ─── Modal genérico ───────────────────────────────────────────────────────────

const ModalForm = ({ visible, titulo, onClose, onGuardar, cargando, children }: {
    visible: boolean; titulo: string; onClose: () => void;
    onGuardar: () => void; cargando: boolean; children: React.ReactNode;
}) => {
    const { s, p } = useEstilos();
    return (
        <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
            <View style={s.modalOverlay}>
                <View style={s.modalCard} accessibilityViewIsModal>
                    <View style={s.modalHeader}>
                        <Text style={s.modalTitulo} accessibilityRole="header">{titulo}</Text>
                    </View>
                    <ScrollView
                        style={s.modalScroll}
                        showsVerticalScrollIndicator
                        keyboardShouldPersistTaps="handled"
                        bounces
                    >
                        {children}
                    </ScrollView>
                    <View style={s.modalAcciones}>
                        <TouchableOpacity
                            style={[s.btnGuardar, cargando && s.btnDeshabilitado]}
                            onPress={onGuardar}
                            disabled={cargando}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: cargando, busy: cargando }}
                        >
                            {cargando
                                ? <ActivityIndicator color={p.sobreAcento} />
                                : <Text style={s.btnGuardarTxt}>Guardar cambios</Text>
                            }
                        </TouchableOpacity>
                        <TouchableOpacity style={s.btnSecundario} onPress={onClose} accessibilityRole="button" accessibilityHint="Cierra sin guardar">
                            <Ionicons name="close" size={icono.normal} color={p.acentoTexto} />
                            <Text style={s.btnSecundarioTxt}>Cancelar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

// ═══════════════════════════════════════════════════════════════════════════════
// PANTALLA PRINCIPAL
// ═══════════════════════════════════════════════════════════════════════════════

export default function AdminScreen() {
    const router = useRouter();
    const { s, p } = useEstilos();
    const [seccion, setSeccion] = useState<Seccion>('videos');
    const [cargando, setCargando] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    // Datos
    const [videos, setVideos] = useState<Video[]>([]);
    const [usuarios, setUsuarios] = useState<Usuario[]>([]);
    const [rutinas, setRutinas] = useState<Rutina[]>([]);
    const [filtroVideos, setFiltroVideos] = useState<FiltroVideos>('todos');

    // Rutinas: modal, edición y buscador de ejercicios
    const [modalRutina, setModalRutina] = useState(false);
    const [rutinaEdit, setRutinaEdit] = useState<Rutina | null>(null);
    const [fRutina, setFRutina] = useState<FormRutina>(RUTINA_VACIA);
    const [buscarEjercicio, setBuscarEjercicio] = useState('');

    // Modales
    const [modalVideo, setModalVideo] = useState(false);
    const [modalUsuario, setModalUsuario] = useState(false);

    // Item en edición (null = nuevo)
    const [videoEdit, setVideoEdit] = useState<Video | null>(null);
    const [usuarioEdit, setUsuarioEdit] = useState<Usuario | null>(null);

    // Formularios
    const [fVideo, setFVideo] = useState<Omit<Video, 'id_video'>>(VIDEO_VACIO);
    const [fUsuario, setFUsuario] = useState<Partial<Usuario>>({});

    // ── Verificar rol admin ────────────────────────────────────────────────────
    useEffect(() => {
        (async () => {
            const rol = await sesion.getItem('userRol');
            if (rol !== 'admin') {
                avisar('Acceso denegado', 'Esta sección es solo para administradores.');
                router.replace('/home');
            }
        })();
    }, []);

    // ── Carga de datos ─────────────────────────────────────────────────────────
    const cargar = useCallback(async () => {
        setCargando(true);
        try {
            if (seccion === 'videos') {
                const d = await api('/admin/videos');
                if (d.success) setVideos(d.videos);
            } else if (seccion === 'rutinas') {
                // Las rutinas se arman con los ejercicios del catálogo
                const [dr, dv] = await Promise.all([api('/admin/rutinas'), api('/admin/videos')]);
                if (dr.success) setRutinas(dr.rutinas);
                if (dv.success) setVideos(dv.videos);
            } else {
                const d = await api('/admin/usuarios');
                if (d.success) setUsuarios(d.usuarios);
            }
        } catch (e) {
            avisar('Error', 'No se pudo cargar la información.');
        } finally {
            setCargando(false);
            setRefreshing(false);
        }
    }, [seccion]);

    useEffect(() => { cargar(); }, [cargar]);

    // ── CONFIG — acciones ──────────────────────────────────────────────────────
    const mostrarAlerta = (titulo: string, mensaje: string) => {
        if (Platform.OS === 'web') {
            window.alert(`${titulo}\n${mensaje}`);
        } else {
            avisar(titulo, mensaje);
        }
    };

    const abrirNuevoVideo = () => {
        setVideoEdit(null);
        setFVideo(VIDEO_VACIO);
        setModalVideo(true);
    };

    const abrirEditarVideo = (v: Video) => {
        setVideoEdit(v);
        setFVideo({ ...v });
        setModalVideo(true);
    };

    const guardarVideo = async () => {
        if (!fVideo.nombre_video || !fVideo.categoria || fVideo.duracion_min === undefined || fVideo.duracion_min === null) {
            mostrarAlerta('Faltan datos', 'Nombre, categoría y duración son obligatorios.');
            return;
        }
        setCargando(true);
        try {
            const d = videoEdit
                ? await api(`/admin/videos/${videoEdit.id_video}`, 'PUT', fVideo)
                : await api('/admin/videos', 'POST', fVideo);
            if (d.success) {
                setModalVideo(false);
                cargar();
            } else {
                mostrarAlerta('Error', d.message);
            }
        } catch { mostrarAlerta('Error', 'No se pudo guardar.'); }
        finally { setCargando(false); }
    };

    // Mismo comportamiento: diálogo del navegador en web y Alert con «Cancelar / Eliminar» en el teléfono
    const confirmarEliminacion = (titulo: string, mensaje: string, onConfirm: () => void) =>
        confirmar(titulo, mensaje, 'Eliminar', onConfirm);

    const eliminarVideo = (v: Video) => {
        confirmarEliminacion('Eliminar video', `¿Eliminar "${v.nombre_video}"?`, async () => {
            setCargando(true);
            try {
                const d = await api(`/admin/videos/${v.id_video}`, 'DELETE');
                if (d.success) { avisar('', 'Video eliminado.'); cargar(); }
                else avisar('Error', d.message);
            } catch {
                avisar('No hay conexión', 'Revisa tu internet e inténtalo de nuevo.');
            } finally { setCargando(false); }
        });
    };

    // ── RUTINAS — acciones ─────────────────────────────────────────────────────
    const abrirNuevaRutina = () => {
        setRutinaEdit(null);
        setFRutina(RUTINA_VACIA);
        setBuscarEjercicio('');
        setModalRutina(true);
    };

    const abrirEditarRutina = (r: Rutina) => {
        setRutinaEdit(r);
        setFRutina({
            titulo: r.titulo, descripcion: r.descripcion || '', categoria: r.categoria,
            activo: r.activo ? 1 : 0, ejercicios: r.ejercicios.map(e => e.id_video),
        });
        setBuscarEjercicio('');
        setModalRutina(true);
    };

    const moverEjercicio = (indice: number, delta: number) => {
        setFRutina(p => {
            const lista = [...p.ejercicios];
            const destino = indice + delta;
            if (destino < 0 || destino >= lista.length) return p;
            [lista[indice], lista[destino]] = [lista[destino], lista[indice]];
            return { ...p, ejercicios: lista };
        });
    };

    const guardarRutina = async () => {
        if (!fRutina.titulo.trim()) { mostrarAlerta('Faltan datos', 'Escribe el título de la rutina.'); return; }
        if (fRutina.ejercicios.length === 0) { mostrarAlerta('Faltan datos', 'Agrega al menos un ejercicio.'); return; }
        setCargando(true);
        try {
            const d = rutinaEdit
                ? await api(`/admin/rutinas/${rutinaEdit.id_rutina}`, 'PUT', fRutina)
                : await api('/admin/rutinas', 'POST', fRutina);
            if (d.success) { setModalRutina(false); cargar(); }
            else mostrarAlerta('No se guardó', d.message);
        } catch { mostrarAlerta('Error', 'No se pudo guardar.'); }
        finally { setCargando(false); }
    };

    const eliminarRutina = (r: Rutina) => {
        confirmarEliminacion('Eliminar rutina', `¿Eliminar la rutina "${r.titulo}"? Sus ejercicios no se borran.`, async () => {
            setCargando(true);
            try {
                const d = await api(`/admin/rutinas/${r.id_rutina}`, 'DELETE');
                if (d.success) cargar();
                else avisar('Error', d.message);
            } catch {
                avisar('No hay conexión', 'Revisa tu internet e inténtalo de nuevo.');
            } finally { setCargando(false); }
        });
    };

    const videosPorId = new Map(videos.map(v => [v.id_video, v]));
    const porRevisar = videos.filter(v => !estaPublicado(v)).length;
    const videosFiltrados = videos.filter(v =>
        filtroVideos === 'todos' ? true : filtroVideos === 'revisar' ? !estaPublicado(v) : estaPublicado(v));
    const nivelRutinaForm = Math.max(1, ...fRutina.ejercicios.map(id => videosPorId.get(id)?.nivel_funcional || 1));
    const candidatosRutina = videos.filter(v =>
        !fRutina.ejercicios.includes(v.id_video) &&
        (v.nombre_video + ' ' + v.categoria).toLowerCase().includes(buscarEjercicio.trim().toLowerCase()));

    // ── USUARIOS — acciones ────────────────────────────────────────────────────
    const abrirEditarUsuario = (u: Usuario) => {
        setUsuarioEdit(u);
        setFUsuario({ ...u });
        setModalUsuario(true);
    };

    const guardarUsuario = async () => {
        if (!fUsuario.nombre || !fUsuario.email) {
            mostrarAlerta('Faltan datos', 'Nombre y email son obligatorios.');
            return;
        }
        setCargando(true);
        try {
            const d = await api(`/admin/usuarios/${usuarioEdit?.id_usuario}`, 'PUT', fUsuario);
            if (d.success) { setModalUsuario(false); cargar(); }
            else mostrarAlerta('Error', d.message);
        } catch { mostrarAlerta('Error', 'No se pudo guardar.'); }
        finally { setCargando(false); }
    };

    const eliminarUsuario = (u: Usuario) => {
        confirmarEliminacion('Eliminar usuario', `¿Eliminar a "${u.nombre}"?\nSe eliminarán también sus ejercicios y rutinas.`, async () => {
            setCargando(true);
            try {
                const d = await api(`/admin/usuarios/${u.id_usuario}`, 'DELETE');
                if (d.success) { avisar('', `Usuario "${u.nombre}" eliminado.`); cargar(); }
                else avisar('Error', d.message);
            } catch {
                avisar('No hay conexión', 'Revisa tu internet e inténtalo de nuevo.');
            } finally { setCargando(false); }
        });
    };

    // ── Badges ────────────────────────────────────────────────────────────────
    // La dificultad va escrita («Dificultad: baja»); el color no es la única señal
    const colorDificultad: Record<string, { fondo: string; texto: string }> = {
        baja: { fondo: p.exitoSuave, texto: p.exitoTexto },
        media: { fondo: p.aviso, texto: p.avisoTexto },
        alta: { fondo: p.peligroSuave, texto: p.peligroTexto },
    };

    // ═════════════════════════════════════════════════════════════════════════
    // RENDER
    // ═════════════════════════════════════════════════════════════════════════
    return (
        <SafeAreaView style={s.safe}>
            <StatusBar barStyle={p.esOscuro ? 'light-content' : 'dark-content'} backgroundColor={p.fondo} />

            {/* ── Header ── */}
            <View style={s.header}>
                <View>
                    <Text style={s.headerSub}>Panel de control</Text>
                    <Text style={s.headerTitulo}>Administrador</Text>
                </View>
                <TouchableOpacity
                    style={s.btnCerrar}
                    accessibilityRole="button"
                    accessibilityHint="Te pedirá confirmar antes de salir"
                    onPress={() => confirmar('¿Cerrar sesión?', 'Para volver a entrar necesitarás tu correo y tu contraseña.', 'Sí, cerrar sesión', async () => {
                        await borrarSesion();
                        router.replace('/login');
                    })}
                >
                    <Ionicons name="log-out-outline" size={icono.normal} color={p.acentoTexto} />
                    <Text style={s.btnCerrarTxt}>Cerrar sesión</Text>
                </TouchableOpacity>
            </View>

            {/* ── Resumen del catálogo (cifras de ejercicios, rutinas y usuarios) ── */}
            <View style={[s.zonaSuperior, s.resumen]}>
                {([
                    { icono: 'barbell-outline', cifra: videos.length, titulo: 'Ejercicios', detalle: `${videos.length - porRevisar} listos` },
                    { icono: 'list-outline', cifra: rutinas.length, titulo: 'Rutinas', detalle: `${rutinas.filter(r => r.activo).length} activas` },
                    { icono: 'people-outline', cifra: usuarios.length, titulo: 'Usuarios', detalle: `${usuarios.filter(u => u.cuenta_activa).length} activos` },
                ] as { icono: any; cifra: number; titulo: string; detalle: string }[]).map(k => (
                    <View
                        key={k.titulo}
                        style={s.resumenTarjeta}
                        accessible
                        accessibilityLabel={`${k.cifra} ${k.titulo}, ${k.detalle}`}
                    >
                        <Ionicons name={k.icono} size={icono.normal} color={p.acentoTexto} />
                        <Text style={s.resumenCifra}>{k.cifra}</Text>
                        <Text style={s.resumenTitulo}>{k.titulo}</Text>
                        <Text style={s.metaTxt}>{k.detalle}</Text>
                    </View>
                ))}
            </View>

            {/* ── Tabs de sección ── */}
            <View style={s.tabs}>
                {([
                    { key: 'videos', label: 'Ejercicios', icon: 'play-circle-outline' },
                    { key: 'rutinas', label: 'Rutinas', icon: 'list-outline' },
                    { key: 'usuarios', label: 'Usuarios', icon: 'people-outline' },
                ] as { key: Seccion; label: string; icon: any }[]).map(t => (
                    <TouchableOpacity
                        key={t.key}
                        style={[s.tab, seccion === t.key && s.tabActivo]}
                        onPress={() => setSeccion(t.key)}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: seccion === t.key }}
                    >
                        <Ionicons
                            name={t.icon}
                            size={icono.normal}
                            color={seccion === t.key ? p.textoSobreAcentoSuave : p.textoSecundario}
                        />
                        <Text style={[s.tabTxt, seccion === t.key && s.tabTxtActivo]}>
                            {t.label}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* ── Botón agregar (no en usuarios) ── */}
            {seccion !== 'usuarios' && (
                <View style={s.zonaSuperior}>
                <TouchableOpacity
                    accessibilityRole="button"
                    style={s.btnAgregar}
                    onPress={seccion === 'rutinas' ? abrirNuevaRutina : abrirNuevoVideo}
                >
                    <Ionicons name="add-circle" size={icono.normal} color={p.sobreAcento} />
                    <Text style={s.btnAgregarTxt}>
                        {seccion === 'rutinas' ? 'Nueva rutina' : 'Nuevo ejercicio'}
                    </Text>
                </TouchableOpacity>
                </View>
            )}

            {/* ── Filtro de ejercicios: los borradores importados se revisan aquí ── */}
            {seccion === 'videos' && (
                <View style={[s.zonaSuperior, s.filtros]}>
                    {([
                        ['todos', `Todos (${videos.length})`],
                        ['revisar', `Por revisar (${porRevisar})`],
                        ['publicados', `Publicados (${videos.length - porRevisar})`],
                    ] as [FiltroVideos, string][]).map(([clave, texto]) => (
                        <TouchableOpacity key={clave} style={[s.chip, filtroVideos === clave && s.chipActivo]} onPress={() => setFiltroVideos(clave)} accessibilityRole="radio" accessibilityState={{ checked: filtroVideos === clave }}>
                            {filtroVideos === clave && <Ionicons name="checkmark" size={icono.normal} color={p.sobreAcento} />}
                            <Text style={[s.chipTxt, filtroVideos === clave && s.chipTxtActivo]}>{texto}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            )}

            {/* ── Lista principal ── */}
            {cargando && !refreshing
                ? (
                    <View style={s.cargandoZona} accessible accessibilityLabel="Cargando información">
                        <ActivityIndicator size="large" color={p.acentoTexto} />
                        <Text style={s.metaTxt}>Cargando información...</Text>
                    </View>
                )
                : (
                    <ScrollView
                        style={{ flex: 1, width: '100%' }}
                        contentContainerStyle={[s.lista, { flexGrow: 1 }]}
                        showsVerticalScrollIndicator
                        bounces
                        overScrollMode="always"
                        keyboardShouldPersistTaps="handled"
                        refreshControl={
                            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); cargar(); }} colors={[p.acento]} tintColor={p.acento} />
                        }
                    >
                        {/* ─── VIDEOS ─── */}
                        {seccion === 'videos' && videosFiltrados.map(v => (
                            <View key={v.id_video} style={s.tarjeta}>
                                <View style={s.tarjetaTop}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={s.tarjetaTitulo} accessibilityRole="header">{v.nombre_video}</Text>
                                        <Text style={s.tarjetaSub}>{v.categoria}{v.subcategoria ? ` · ${v.subcategoria}` : ''}</Text>
                                    </View>
                                    <View style={[s.badge, { backgroundColor: colorDificultad[v.dificultad]?.fondo ?? p.fondoTerciario }]}>
                                        <Text style={[s.badgeTxt, { color: colorDificultad[v.dificultad]?.texto ?? p.texto }]}>
                                            Dificultad: {v.dificultad}
                                        </Text>
                                    </View>
                                </View>
                                <View style={s.tarjetaMeta}>
                                    <View style={s.metaItem}>
                                        <Ionicons name="time-outline" size={icono.normal} color={p.textoSecundario} />
                                        <Text style={s.metaTxt}>{v.duracion_min} min</Text>
                                    </View>
                                    <View style={s.metaItem}>
                                        <Ionicons name="flame-outline" size={icono.normal} color={p.textoSecundario} />
                                        <Text style={s.metaTxt}>{v.calorias_estimadas ?? '—'} kcal</Text>
                                    </View>
                                    <View style={s.metaItem}>
                                        <Ionicons name="person-outline" size={icono.normal} color={p.textoSecundario} />
                                        <Text style={s.metaTxt}>{v.edad_minima}–{v.edad_maxima} años</Text>
                                    </View>
                                    <View style={s.metaItem}>
                                        <Ionicons name="stats-chart-outline" size={icono.normal} color={p.textoSecundario} />
                                        <Text style={s.metaTxt}>Nivel {v.nivel_funcional ?? 1}</Text>
                                    </View>
                                    <View style={[s.metaItem, { marginLeft: 'auto' }]}>
                                        <Ionicons
                                            name={estaPublicado(v) ? 'checkmark-circle' : 'alert-circle'}
                                            size={icono.normal}
                                            color={estaPublicado(v) ? p.exitoTexto : p.avisoTexto}
                                        />
                                        <Text style={[s.metaTxt, { color: estaPublicado(v) ? p.exitoTexto : p.avisoTexto }]}>
                                            {estaPublicado(v) ? 'Publicado' : !(v.fuente_documental || '').trim() ? 'Borrador · falta fuente' : 'Borrador'}
                                        </Text>
                                    </View>
                                </View>
                                {v.fuente_documental ? (
                                    <Text style={s.fuenteTxt}>Fuente: {v.fuente_documental}</Text>
                                ) : null}
                                <View style={s.tarjetaAcciones}>
                                    {v.link_video ? (
                                        <TouchableOpacity style={s.btnEditar} onPress={() => abrirLink(v.link_video)}>
                                            <Ionicons name="logo-youtube" size={icono.normal} color={p.acentoTexto} />
                                            <Text style={[s.btnEditarTxt, { color: p.acentoTexto }]}>Ver video</Text>
                                        </TouchableOpacity>
                                    ) : null}
                                    <TouchableOpacity style={s.btnEditar} onPress={() => abrirEditarVideo(v)}>
                                        <Ionicons name="pencil-outline" size={icono.normal} color={p.acentoTexto} />
                                        <Text style={s.btnEditarTxt}>Editar</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={s.btnEliminar} onPress={() => eliminarVideo(v)}>
                                        <Ionicons name="trash-outline" size={icono.normal} color={p.acentoTexto} />
                                        <Text style={s.btnEliminarTxt}>Eliminar</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ))}

                        {/* ─── RUTINAS ─── */}
                        {seccion === 'rutinas' && (
                            <Text style={s.ayudaLista}>
                                La rutina del día de cada usuario se elige entre las rutinas publicadas de su nivel.
                                Una rutina solo se muestra si todos sus ejercicios están publicados.
                            </Text>
                        )}
                        {seccion === 'rutinas' && rutinas.map(r => {
                            const pendientes = r.ejercicios.filter(e => !estaPublicado(e)).length;
                            return (
                                <View key={r.id_rutina} style={s.tarjeta}>
                                    <View style={s.tarjetaTop}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={s.tarjetaTitulo}>{r.titulo}</Text>
                                            <Text style={s.tarjetaSub}>{r.categoria} · Nivel {r.nivel_funcional} · {r.ejercicios.length} ejercicios</Text>
                                        </View>
                                        <View style={[s.badge, { backgroundColor: r.activo ? p.exitoSuave : p.aviso }]}>
                                            <Text style={[s.badgeTxt, { color: r.activo ? p.exitoTexto : p.avisoTexto }]}>
                                                {r.activo ? 'Publicada' : 'Borrador'}
                                            </Text>
                                        </View>
                                    </View>
                                    {r.ejercicios.map((e, i) => (
                                        <View key={`${e.id_video}-${i}`} style={s.filaEjercicio}>
                                            <Ionicons
                                                name={estaPublicado(e) ? 'checkmark-circle' : 'alert-circle'}
                                                size={icono.normal}
                                                color={estaPublicado(e) ? p.exitoTexto : p.avisoTexto}
                                            />
                                            <Text style={s.filaEjercicioTxt}>{i + 1}. {e.nombre_video}</Text>
                                        </View>
                                    ))}
                                    {pendientes > 0 && (
                                        <Text style={s.avisoPendientes}>
                                            {pendientes} ejercicio(s) por revisar: publícalos en «Ejercicios» para poder activar esta rutina.
                                        </Text>
                                    )}
                                    <View style={s.tarjetaAcciones}>
                                        <TouchableOpacity style={s.btnEditar} onPress={() => abrirEditarRutina(r)}>
                                            <Ionicons name="pencil-outline" size={icono.normal} color={p.acentoTexto} />
                                            <Text style={s.btnEditarTxt}>Editar</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={s.btnEliminar} onPress={() => eliminarRutina(r)}>
                                            <Ionicons name="trash-outline" size={icono.normal} color={p.acentoTexto} />
                                            <Text style={s.btnEliminarTxt}>Eliminar</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            );
                        })}
                        {seccion === 'rutinas' && rutinas.length === 0 && !cargando && (
                            <View style={s.emptyState}>
                                <Ionicons name="list-outline" size={48} color={p.textoSecundario} />
                                <Text style={s.emptyTxt}>No hay rutinas registradas</Text>
                            </View>
                        )}

                        {/* ─── USUARIOS ─── */}
                        {seccion === 'usuarios' && usuarios.map(u => (
                            <View key={u.id_usuario} style={s.tarjeta}>
                                <View style={s.tarjetaTop}>
                                    <View style={s.avatar}>
                                        <Text style={s.avatarTxt}>{u.nombre.charAt(0).toUpperCase()}</Text>
                                    </View>
                                    <View style={{ flex: 1, marginLeft: 12 }}>
                                        <Text style={s.tarjetaTitulo}>{u.nombre}</Text>
                                        <Text style={s.tarjetaSub}>{u.email}</Text>
                                    </View>
                                    <View style={[s.badge, {
                                        backgroundColor: p.fondoTerciario
                                    }]}>
                                        <Text style={[s.badgeTxt, {
                                            color: p.acentoTexto
                                        }]}>{u.rol}</Text>
                                    </View>
                                </View>
                                <View style={s.tarjetaMeta}>
                                    <View style={s.metaItem}>
                                        <Ionicons name="calendar-outline" size={icono.normal} color={p.textoSecundario} />
                                        <Text style={s.metaTxt}>{u.edad ?? '?'} años</Text>
                                    </View>
                                    <View style={s.metaItem}>
                                        <Ionicons name="barbell-outline" size={icono.normal} color={p.textoSecundario} />
                                        <Text style={s.metaTxt}>{u.peso} kg</Text>
                                    </View>
                                    <View style={s.metaItem}>
                                        <Ionicons name="fitness-outline" size={icono.normal} color={p.textoSecundario} />
                                        <Text style={s.metaTxt}>{u.nivel_actividad}</Text>
                                    </View>
                                    <View style={[s.metaItem, { marginLeft: 'auto' }]}>
                                        <Ionicons
                                            name={u.cuenta_activa ? 'checkmark-circle' : 'close-circle'}
                                            size={icono.normal}
                                            color={u.cuenta_activa ? p.exitoTexto : p.peligroTexto}
                                        />
                                        <Text style={[s.metaTxt, { color: u.cuenta_activa ? p.exitoTexto : p.peligroTexto }]}>
                                            {u.cuenta_activa ? 'Activo' : 'Inactivo'}
                                        </Text>
                                    </View>
                                </View>
                                {u.condiciones_medicas ? (
                                    <Text style={s.condicionTxt}>
                                         {u.condiciones_medicas}
                                    </Text>
                                ) : null}
                                <View style={s.tarjetaAcciones}>
                                    <TouchableOpacity style={s.btnEditar} onPress={() => abrirEditarUsuario(u)}>
                                        <Ionicons name="pencil-outline" size={icono.normal} color={p.acentoTexto} />
                                        <Text style={s.btnEditarTxt}>Editar</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={s.btnEliminar} onPress={() => eliminarUsuario(u)}>
                                        <Ionicons name="trash-outline" size={icono.normal} color={p.acentoTexto} />
                                        <Text style={s.btnEliminarTxt}>Eliminar</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ))}

                        {/* Empty state */}
                        {seccion === 'videos' && videosFiltrados.length === 0 && !cargando && (
                            <View style={s.emptyState}>
                                <Ionicons name="barbell-outline" size={48} color={p.textoSecundario} />
                                <Text style={s.emptyTxt}>{videos.length ? 'Nada en este filtro' : 'No hay ejercicios registrados'}</Text>
                            </View>
                        )}
                        {seccion === 'usuarios' && usuarios.length === 0 && !cargando && (
                            <View style={s.emptyState}>
                                <Ionicons name="people-outline" size={48} color={p.textoSecundario} />
                                <Text style={s.emptyTxt}>No hay usuarios registrados</Text>
                            </View>
                        )}
                    </ScrollView>
                )
            }

            {/* ══════════════════════════════════════════════════
                MODAL — EJERCICIO
            ══════════════════════════════════════════════════ */}
            <ModalForm
                visible={modalVideo}
                titulo={videoEdit ? 'Editar ejercicio' : 'Nuevo ejercicio'}
                onClose={() => setModalVideo(false)}
                onGuardar={guardarVideo}
                cargando={cargando}
            >
                <Campo label="Nombre del ejercicio *" value={fVideo.nombre_video}
                    onChangeText={t => setFVideo(p => ({ ...p, nombre_video: t }))} />
                <Campo label="Descripción" value={fVideo.descripcion} multiline
                    onChangeText={t => setFVideo(p => ({ ...p, descripcion: t }))} />
                <Selector
                    label="Categoría *"
                    opciones={CATEGORIAS}
                    valor={fVideo.categoria}
                    onSelect={v => setFVideo(p => ({ ...p, categoria: v }))}
                />
                <Campo label="Subcategoría" value={fVideo.subcategoria}
                    onChangeText={t => setFVideo(p => ({ ...p, subcategoria: t }))} />
                <Selector
                    label="Dificultad"
                    opciones={['baja', 'media', 'alta']}
                    valor={fVideo.dificultad}
                    onSelect={v => setFVideo(p => ({ ...p, dificultad: v as any }))}
                />
                <Campo label="Duración (minutos) *" value={fVideo.duracion_min.toString()}
                    keyboardType="numeric"
                    onChangeText={t => setFVideo(p => ({ ...p, duracion_min: parseInt(t) || 0 }))} />
                <Campo label="Link del video (YouTube) (Opcional)" value={fVideo.link_video}
                    placeholder="https://www.youtube.com/watch?v=..."
                    onChangeText={t => setFVideo(p => ({ ...p, link_video: t }))} />
                <Campo label="URL miniatura" value={fVideo.url_miniatura}
                    placeholder="https://img.youtube.com/vi/.../hqdefault.jpg"
                    onChangeText={t => setFVideo(p => ({ ...p, url_miniatura: t }))} />
                <Campo label="Calorías estimadas" value={fVideo.calorias_estimadas?.toString() ?? ''}
                    keyboardType="numeric"
                    onChangeText={t => setFVideo(p => ({ ...p, calorias_estimadas: parseInt(t) || 0 }))} />
                <Campo label="Edad mínima" value={fVideo.edad_minima.toString()}
                    keyboardType="numeric"
                    onChangeText={t => setFVideo(p => ({ ...p, edad_minima: parseInt(t) || 60 }))} />
                <Campo label="Edad máxima" value={fVideo.edad_maxima.toString()}
                    keyboardType="numeric"
                    onChangeText={t => setFVideo(p => ({ ...p, edad_maxima: parseInt(t) || 100 }))} />
                <Campo label="Peso máximo recomendado (kg)" value={fVideo.peso_maximo_recomendado?.toString() ?? ''}
                    keyboardType="numeric"
                    onChangeText={t => setFVideo(p => ({ ...p, peso_maximo_recomendado: parseFloat(t) || 0 }))} />
                <Selector
                    label="Nivel funcional mínimo (1 suave · 2 moderado · 3 activo)"
                    opciones={['1', '2', '3']}
                    valor={(fVideo.nivel_funcional ?? 1).toString()}
                    onSelect={v => setFVideo(p => ({ ...p, nivel_funcional: parseInt(v) }))}
                />
                <Campo label="Contraindicaciones (cuándo NO hacerlo)" value={fVideo.contraindicaciones ?? ''} multiline
                    placeholder="Ej. dolor agudo de rodilla, mareos al estar de pie"
                    onChangeText={t => setFVideo(p => ({ ...p, contraindicaciones: t }))} />
                <Campo label="Fuente documental * (obligatoria para publicar)" value={fVideo.fuente_documental ?? ''}
                    placeholder="Ej. OMS 2020; Programa Vivifrail; Programa Otago"
                    onChangeText={t => setFVideo(p => ({ ...p, fuente_documental: t }))} />
                <Selector
                    label="Estado"
                    opciones={['Publicado', 'Borrador']}
                    valor={fVideo.activo ? 'Publicado' : 'Borrador'}
                    onSelect={v => setFVideo(p => ({ ...p, activo: v === 'Publicado' ? 1 : 0 }))}
                />
                <Text style={s.ayuda}>
                    Publicado: lo ven los usuarios (requiere fuente documental). Borrador: queda guardado pero oculto.
                </Text>
                {fVideo.link_video ? (
                    <TouchableOpacity style={s.btnVerVideo} onPress={() => abrirLink(fVideo.link_video)}>
                        <Ionicons name="logo-youtube" size={icono.normal} color={p.acentoTexto} />
                        <Text style={s.btnVerVideoTxt}>Revisar el video en YouTube</Text>
                    </TouchableOpacity>
                ) : null}
            </ModalForm>

            {/* ══════════════════════════════════════════════════
                MODAL — RUTINA
            ══════════════════════════════════════════════════ */}
            <ModalForm
                visible={modalRutina}
                titulo={rutinaEdit ? 'Editar rutina' : 'Nueva rutina'}
                onClose={() => setModalRutina(false)}
                onGuardar={guardarRutina}
                cargando={cargando}
            >
                <Campo label="Título *" value={fRutina.titulo}
                    placeholder="Ej. Movilidad y equilibrio"
                    onChangeText={t => setFRutina(p => ({ ...p, titulo: t }))} />
                <Campo label="Descripción" value={fRutina.descripcion} multiline
                    onChangeText={t => setFRutina(p => ({ ...p, descripcion: t }))} />
                <Selector
                    label="Categoría principal (se usa para no recomendarla ante ciertas enfermedades)"
                    opciones={CATEGORIAS}
                    valor={fRutina.categoria}
                    onSelect={v => setFRutina(p => ({ ...p, categoria: v }))}
                />
                <Selector
                    label="Estado"
                    opciones={['Publicada', 'Borrador']}
                    valor={fRutina.activo ? 'Publicada' : 'Borrador'}
                    onSelect={v => setFRutina(p => ({ ...p, activo: v === 'Publicada' ? 1 : 0 }))}
                />

                <Text style={s.campoLabel}>Ejercicios en orden ({fRutina.ejercicios.length}) · Nivel de la rutina: {nivelRutinaForm}</Text>
                <Text style={s.ayuda}>El nivel se calcula solo: es el del ejercicio más exigente.</Text>
                {fRutina.ejercicios.length === 0 && (
                    <Text style={s.ayuda}>Aún no hay ejercicios. Agrégalos desde la lista de abajo.</Text>
                )}
                {fRutina.ejercicios.map((id, i) => {
                    const v = videosPorId.get(id);
                    return (
                        <View key={`${id}-${i}`} style={s.filaEditable}>
                            <Ionicons
                                name={v && estaPublicado(v) ? 'checkmark-circle' : 'alert-circle'}
                                size={icono.normal}
                                color={v && estaPublicado(v) ? p.exitoTexto : p.avisoTexto}
                            />
                            <Text style={s.filaEditableTxt}>
                                {i + 1}. {v?.nombre_video ?? `Ejercicio ${id}`}{v ? ` · N${v.nivel_funcional}` : ''}
                            </Text>
                            <TouchableOpacity onPress={() => moverEjercicio(i, -1)} style={s.btnIcono} accessibilityLabel="Subir">
                                <Ionicons name="arrow-up" size={icono.normal} color={p.acentoTexto} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => moverEjercicio(i, 1)} style={s.btnIcono} accessibilityLabel="Bajar">
                                <Ionicons name="arrow-down" size={icono.normal} color={p.acentoTexto} />
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => setFRutina(p => ({ ...p, ejercicios: p.ejercicios.filter((_, j) => j !== i) }))}
                                style={s.btnIcono} accessibilityLabel="Quitar"
                            >
                                <Ionicons name="close" size={icono.normal} color={p.acentoTexto} />
                            </TouchableOpacity>
                        </View>
                    );
                })}

                <Text style={[s.campoLabel, { marginTop: 16 }]}>Agregar ejercicios del catálogo</Text>
                <TextInput
                    style={s.campoInput}
                    value={buscarEjercicio}
                    onChangeText={setBuscarEjercicio}
                    placeholder="Buscar por nombre o categoría..."
                    placeholderTextColor={p.textoSecundario}
                />
                <View style={{ marginTop: 8, marginBottom: 12 }}>
                    {candidatosRutina.slice(0, 30).map(v => (
                        <TouchableOpacity
                            key={v.id_video}
                            style={s.filaCandidato}
                            onPress={() => setFRutina(p => ({ ...p, ejercicios: [...p.ejercicios, v.id_video] }))}
                        >
                            <Ionicons name="add-circle-outline" size={icono.normal} color={p.acentoTexto} />
                            <Text style={s.filaEditableTxt}>
                                {v.nombre_video} · {v.categoria} · N{v.nivel_funcional}
                            </Text>
                            {!estaPublicado(v) && <Text style={s.etiquetaBorrador}>borrador</Text>}
                        </TouchableOpacity>
                    ))}
                    {candidatosRutina.length > 30 && (
                        <Text style={s.ayuda}>Hay {candidatosRutina.length - 30} más: escribe en el buscador para encontrarlos.</Text>
                    )}
                </View>
            </ModalForm>

            {/* ══════════════════════════════════════════════════
                MODAL — USUARIO
            ══════════════════════════════════════════════════ */}
            <ModalForm
                visible={modalUsuario}
                titulo="Editar usuario"
                onClose={() => setModalUsuario(false)}
                onGuardar={guardarUsuario}
                cargando={cargando}
            >
                <Campo label="Nombre *" value={fUsuario.nombre ?? ''}
                    onChangeText={t => setFUsuario(p => ({ ...p, nombre: t }))} />
                <Campo label="Email *" value={fUsuario.email ?? ''}
                    keyboardType="email-address"
                    onChangeText={t => setFUsuario(p => ({ ...p, email: t }))} />
                <Campo label="Peso (kg)" value={fUsuario.peso?.toString() ?? ''}
                    keyboardType="numeric"
                    onChangeText={t => setFUsuario(p => ({ ...p, peso: parseFloat(t) || 0 }))} />
                <Campo label="Altura (m)" value={fUsuario.altura?.toString() ?? ''}
                    keyboardType="numeric"
                    onChangeText={t => setFUsuario(p => ({ ...p, altura: parseFloat(t) || 0 }))} />
                <Selector
                    label="Género"
                    opciones={['M', 'F', 'Otro']}
                    valor={fUsuario.genero ?? 'Otro'}
                    onSelect={v => setFUsuario(p => ({ ...p, genero: v as any }))}
                />
                <Campo label="Teléfono" value={fUsuario.telefono ?? ''}
                    keyboardType="phone-pad"
                    onChangeText={t => setFUsuario(p => ({ ...p, telefono: t }))} />
                <Selector
                    label="Rol"
                    opciones={['usuario', 'admin']}
                    valor={fUsuario.rol ?? 'usuario'}
                    onSelect={v => setFUsuario(p => ({ ...p, rol: v as any }))}
                />
                <Selector
                    label="Cuenta activa"
                    opciones={['1', '0']}
                    valor={fUsuario.cuenta_activa?.toString() ?? '1'}
                    onSelect={v => setFUsuario(p => ({ ...p, cuenta_activa: parseInt(v) }))}
                />
                <Selector
                    label="Nivel de actividad"
                    opciones={['sedentario', 'ligero', 'moderado', 'activo']}
                    valor={fUsuario.nivel_actividad ?? 'sedentario'}
                    onSelect={v => setFUsuario(p => ({ ...p, nivel_actividad: v }))}
                />
                <Campo label="Condiciones médicas" value={fUsuario.condiciones_medicas ?? ''} multiline
                    onChangeText={t => setFUsuario(p => ({ ...p, condiciones_medicas: t }))} />
                <Campo label="Restricciones físicas" value={fUsuario.restricciones ?? ''} multiline
                    onChangeText={t => setFUsuario(p => ({ ...p, restricciones: t }))} />
            </ModalForm>
        </SafeAreaView>
    );
}

// ═══════════════════════════════════════════════════════════════════════════════
// ESTILOS
// ═══════════════════════════════════════════════════════════════════════════════

// Estilos con los tokens del sistema de diseño (constants/theme.ts), uno por tema
const crearEstilos = (p: Paleta, t: typeof tipografia) => StyleSheet.create({
    filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion, marginBottom: espacio.xs },
    fuenteTxt: { ...t.secundario, color: p.textoSecundario, marginTop: 6 },
    ayuda: { ...t.secundario, color: p.textoSecundario, marginBottom: 10 },
    ayudaLista: { ...t.secundario, color: p.textoSecundario, marginBottom: 12, width: '100%' },
    btnVerVideo: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: tactil.minimo, paddingHorizontal: espacio.s, borderRadius: radio, borderWidth: 2, borderColor: p.bordeControl, backgroundColor: p.fondoSecundario, marginBottom: 12, alignSelf: 'flex-start' },
    btnVerVideoTxt: { ...t.boton, color: p.acentoTexto },
    filaEjercicio: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
    filaEjercicioTxt: { ...t.secundario, color: p.texto, flexShrink: 1 },
    avisoPendientes: { ...t.etiqueta, color: p.avisoTexto, marginTop: 8 },
    filaEditable: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: p.borde, flexWrap: 'wrap' },
    filaEditableTxt: { ...t.cuerpo, flex: 1, minWidth: 140, color: p.texto },
    btnIcono: { minWidth: tactil.minimo, minHeight: tactil.minimo, alignItems: 'center', justifyContent: 'center', borderRadius: radio, borderWidth: 2, borderColor: p.bordeControl, backgroundColor: p.fondoSecundario },
    filaCandidato: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: tactil.minimo, paddingHorizontal: espacio.s, borderRadius: radio, backgroundColor: p.fondoTerciario, marginBottom: tactil.separacion },
    etiquetaBorrador: { ...t.etiqueta, color: p.avisoTexto, backgroundColor: p.aviso, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
    safe: { flex: 1, backgroundColor: p.fondo },

    // Encabezado con título grande
    header: {
        width: '100%', maxWidth: ANCHO_MAXIMO_CONTENIDO, alignSelf: 'center',
        paddingHorizontal: espacio.s, paddingTop: espacio.s, paddingBottom: espacio.xs,
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: tactil.separacion,
    },
    headerSub: { ...t.secundario, color: p.textoSecundario },
    headerTitulo: { ...t.tituloGrande, color: p.texto },
    btnCerrar: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: tactil.minimo, paddingHorizontal: espacio.s, borderRadius: radio, borderWidth: 2, borderColor: p.bordeControl },
    btnCerrarTxt: { ...t.boton, color: p.acentoTexto },

    // Pestañas con texto visible de 18 px
    tabs: {
        flexDirection: 'row', width: '100%', maxWidth: ANCHO_MAXIMO_CONTENIDO, alignSelf: 'center',
        gap: 4, paddingHorizontal: espacio.s, paddingVertical: espacio.xs,
    },
    tab: {
        flex: 1, minHeight: tactil.minimo + 12, borderRadius: radio,
        alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2,
    },
    tabActivo: { backgroundColor: p.acentoSuave },
    tabTxt: { ...t.etiqueta, color: p.textoSecundario, textAlign: 'center' },
    tabTxtActivo: { color: p.textoSobreAcentoSuave, fontWeight: '800' },

    // Botón agregar (acción principal)
    btnAgregar: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
        backgroundColor: p.acento, marginTop: espacio.xs, marginBottom: tactil.separacion, borderRadius: radio,
        minHeight: tactil.botonPrincipal, paddingHorizontal: espacio.m,
    },
    btnAgregarTxt: { ...t.boton, color: p.sobreAcento },

    // Lista
    // Lista en cuadrícula: 1 columna en teléfono y 2 en computadora (cada tarjeta mide al menos 560 px)
    lista: { width: '100%', maxWidth: ANCHO_MAXIMO_CONTENIDO, alignSelf: 'center', paddingHorizontal: espacio.s, paddingBottom: espacio.xl, gap: espacio.m, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch' },
    zonaSuperior: { width: '100%', maxWidth: ANCHO_MAXIMO_CONTENIDO, alignSelf: 'center', paddingHorizontal: espacio.s },
    // Resumen: tres cifras lado a lado (se acomodan en varias filas si no caben)
    resumen: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion, marginBottom: espacio.s },
    resumenTarjeta: { flexGrow: 1, flexBasis: 150, backgroundColor: p.fondoSecundario, borderRadius: radioTarjeta, padding: espacio.s, borderWidth: p.esOscuro ? 1 : 0, borderColor: p.borde, gap: 2, ...(sombra(p.esOscuro) as object) },
    resumenCifra: { ...t.cifra, color: p.texto },
    resumenTitulo: { ...t.cuerpoFuerte, color: p.texto },
    cargandoZona: { alignItems: 'center', gap: espacio.s, marginTop: espacio.xl },

    // Tarjeta
    tarjeta: { backgroundColor: p.fondoSecundario, borderRadius: radioTarjeta, padding: espacio.m, borderWidth: p.esOscuro ? 1 : 0, borderColor: p.borde, gap: espacio.xs, flexGrow: 1, flexShrink: 1, flexBasis: 560, minWidth: 0, ...(sombra(p.esOscuro) as object) },
    tarjetaTop: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio.xs, flexWrap: 'wrap' },
    tarjetaTitulo: { ...t.titulo3, color: p.texto },
    tarjetaSub: { ...t.secundario, color: p.textoSecundario },

    // Insignias (dificultad, estado, rol)
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    badgeTxt: { ...t.etiqueta },

    // Datos
    tarjetaMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    metaTxt: { ...t.secundario, color: p.textoSecundario },

    // Condiciones
    condicionTxt: { ...t.secundario, color: p.textoSecundario },

    // Avatar de usuario
    avatar: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
    avatarTxt: { ...t.cuerpoFuerte, color: p.acentoTexto },

    // Acciones de la tarjeta: botones con texto de ≥ 60 px
    tarjetaAcciones: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion, marginTop: 8, borderTopWidth: 1, borderTopColor: p.borde, paddingTop: espacio.s },
    btnEditar: { flexGrow: 1, flexBasis: 120, minHeight: tactil.minimo, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radio, borderWidth: 2, borderColor: p.bordeControl, backgroundColor: p.fondoSecundario, paddingHorizontal: espacio.xs },
    btnEditarTxt: { ...t.boton, color: p.acentoTexto },
    btnEliminar: { flexGrow: 1, flexBasis: 120, minHeight: tactil.minimo, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radio, borderWidth: 2, borderColor: p.bordeControl, backgroundColor: p.fondoSecundario, paddingHorizontal: espacio.xs },
    btnEliminarTxt: { ...t.boton, color: p.acentoTexto },

    // Vacío
    emptyState: { width: '100%', alignItems: 'center', paddingTop: espacio.xl, gap: 12 },
    emptyTxt: { ...t.cuerpoFuerte, color: p.textoSecundario, textAlign: 'center' },

    // Ventana de formulario
    modalOverlay: { flex: 1, backgroundColor: p.velo, justifyContent: 'center', padding: espacio.s },
    modalCard: {
        backgroundColor: p.fondoSecundario, borderRadius: radio, width: '100%', maxWidth: 640, alignSelf: 'center',
        maxHeight: '92%', paddingBottom: espacio.s,
    },
    modalHeader: { padding: espacio.m, borderBottomWidth: 1, borderBottomColor: p.borde },
    modalTitulo: { ...t.titulo2, color: p.texto },
    modalScroll: { paddingHorizontal: espacio.m, paddingTop: espacio.s },
    modalAcciones: { paddingHorizontal: espacio.m, gap: tactil.separacion, marginTop: espacio.s },

    // Guardar / Cancelar
    btnGuardar: { backgroundColor: p.acento, borderRadius: radio, minHeight: tactil.botonPrincipal, alignItems: 'center', justifyContent: 'center' },
    btnDeshabilitado: { backgroundColor: p.fondoTerciario, borderWidth: 2, borderStyle: 'dashed', borderColor: p.bordeControl },
    btnGuardarTxt: { ...t.boton, color: p.sobreAcento },
    btnSecundario: { flexDirection: 'row', gap: 8, borderRadius: radio, minHeight: tactil.minimo, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: p.bordeControl },
    btnSecundarioTxt: { ...t.boton, color: p.acentoTexto },

    // Campos del formulario
    campoWrap: { marginBottom: espacio.s, gap: 6 },
    campoLabel: { ...t.etiqueta, color: p.texto },
    campoInput: {
        ...t.cuerpo,
        borderWidth: 2, borderColor: p.bordeControl, borderRadius: radio,
        paddingHorizontal: espacio.s, minHeight: tactil.minimo,
        color: p.texto, backgroundColor: p.fondoSecundario,
    },
    campoInputMulti: { minHeight: 120, textAlignVertical: 'top', paddingTop: 12 },

    // Opciones (chips) de ≥ 60 px; la elegida lleva ✓
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion },
    chip: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        minHeight: tactil.minimo, minWidth: tactil.minimo, justifyContent: 'center', paddingHorizontal: espacio.s, borderRadius: radio,
        borderWidth: 2, borderColor: p.bordeControl, backgroundColor: p.fondoSecundario,
    },
    chipActivo: { borderColor: p.acento, backgroundColor: p.acento, borderWidth: 3 },
    chipTxt: { ...t.etiqueta, color: p.texto },
    chipTxtActivo: { color: p.sobreAcento },
});

// Un juego de estilos por tema (claro/oscuro) y por tamaño (letra de 20 px o de 22 px en computadora)
const ESTILOS = {
    claro: crearEstilos(paletaClara, tipografia),
    oscuro: crearEstilos(paletaOscura, tipografia),
    claroEscritorio: crearEstilos(paletaClara, tipografiaEscritorio),
    oscuroEscritorio: crearEstilos(paletaOscura, tipografiaEscritorio),
};

// Estilos y paleta del tema y tamaño de pantalla actuales
function useEstilos() {
    const { paleta } = useTheme();
    const { esEscritorio } = useDisposicion();
    const clave = `${paleta.esOscuro ? 'oscuro' : 'claro'}${esEscritorio ? 'Escritorio' : ''}` as keyof typeof ESTILOS;
    return { s: ESTILOS[clave], p: paleta };
}
