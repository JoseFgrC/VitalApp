import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, RefreshControl } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { sesion, borrarSesion } from '../utils/sesion';
import { leerHidratacion, guardarHidratacion } from '../utils/hidratacion';
import { useTheme } from '../hooks/useTheme';
import { getVideoIdForExercise, DAILY_TIPS } from '../constants/exercises';
import { API_URL } from '../constants/config';
import { espacio, radio, tactil, icono } from '../constants/theme';
import { fetchSeguro } from '../utils/api';
import { inicioDeSemana, metaDiasSemana, META_DIAS_POR_DEFECTO } from '../utils/metas';
import { confirmar } from '../utils/dialogos';
import { textoIntensidad } from '../utils/textos';
import Pantalla from '../components/ui/Pantalla';
import Tarjeta from '../components/ui/Tarjeta';
import Texto from '../components/ui/Texto';
import Boton from '../components/ui/Boton';
import FilaAccion from '../components/ui/FilaAccion';
import IconoCuadro from '../components/ui/IconoCuadro';
import Cuadricula, { Celda } from '../components/ui/Cuadricula';
import { useDisposicion } from '../hooks/useDisposicion';
import { evaluarEjercicio, cargarCondiciones, resumenCondiciones } from '../utils/condiciones';

type Recomendado = {
  title: string; categoria: string; time: string; intensity: string; nivel: number;
  icon: string; color: string; desc: string; bd?: any;
};

const ICONOS_CATEGORIA: Record<string, string> = {
  cardio: 'walk', zumba: 'musical-notes', baile: 'musical-note', fuerza: 'barbell', flexibilidad: 'body', equilibrio: 'shield-checkmark',
  movilidad: 'accessibility', silla: 'body', 'relajación': 'leaf', 'respiración': 'leaf', pilates: 'fitness', yoga: 'leaf',
};
const iconoCategoria = (categoria: string) => ICONOS_CATEGORIA[(categoria || '').toLowerCase()] || 'fitness';

const DIAS_SEMANA = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const NOMBRES_DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
// "09:00" → "9:00"
const horaLegible = (hora: string) => hora.replace(/^0(\d)/, '$1');

// Nivel funcional explicado en palabras (sin números ni términos técnicos)
const NIVEL_EN_PALABRAS: Record<number, { nombre: string; detalle: string }> = {
  1: { nombre: 'Suave', detalle: 'Ejercicios sentado o con apoyo' },
  2: { nombre: 'Moderado', detalle: 'Ejercicios de pie con apoyo cercano' },
  3: { nombre: 'Activo', detalle: 'Ejercicios de fuerza, equilibrio y resistencia' },
};

// Próximo recordatorio activo a partir de ahora (hoy o en los siguientes 7 días)
function calcularProximo(recordatorios: { hora: string; dias: string[]; activo: boolean }[]): string | null {
  const ahora = new Date();
  for (let d = 0; d < 8; d++) {
    const fecha = new Date(ahora);
    fecha.setDate(ahora.getDate() + d);
    const letra = DIAS_SEMANA[fecha.getDay()];
    const delDia = recordatorios
      .filter((r) => r.activo && r.dias.includes(letra))
      .map((r) => r.hora)
      .filter((hora) => {
        if (d > 0) return true;
        const [h, m] = hora.split(':').map(Number);
        return h * 60 + m > ahora.getHours() * 60 + ahora.getMinutes();
      })
      .sort();
    if (delDia.length) {
      const hora = horaLegible(delDia[0]);
      return d === 0 ? `hoy a las ${hora}` : d === 1 ? `mañana a las ${hora}` : `el ${NOMBRES_DIA[fecha.getDay()]} a las ${hora}`;
    }
  }
  return null;
}
export default function HomeScreen() {
  const router = useRouter();
  const { paleta: p } = useTheme();
  const { esTelefono } = useDisposicion();
  
  // Días de esta semana (lunes a domingo) con al menos un ejercicio completado, según la BD
  const [diasConEjercicio, setDiasConEjercicio] = useState<string[]>([]);
  // Totales de esta semana, también desde la BD
  const [semana, setSemana] = useState({ ejercicios: 0, calorias: 0, minutos: 0 });
  const [metaDias, setMetaDias] = useState(META_DIAS_POR_DEFECTO);
  const [peso, setPeso] = useState(58);
  const [nombreUsuario, setNombreUsuario] = useState('Usuario');
  const [userId, setUserId] = useState<string | null>(null);   // id_usuario de la BD
  const [userConditions, setUserConditions] = useState<string[]>([]);
  const [conditionSummary, setConditionSummary] = useState('Ninguna condición registrada');
  const [refreshing, setRefreshing] = useState(false);
  const [completadosHoy, setCompletadosHoy] = useState(0);
  const [hydration, setHydration] = useState(0);
  const [dailyTip, setDailyTip] = useState('');
  // Nivel funcional asignado por la valoración (RN03); null mientras no se conoce
  const [nivelFuncional, setNivelFuncional] = useState<number | null>(null);
  // Datos del perfil para personalizar los recomendados
  const [edadUsuario, setEdadUsuario] = useState<number | null>(null);
  const [ejerciciosBD, setEjerciciosBD] = useState<any[]>([]);
  // Rutinas publicadas por el admin que este usuario puede hacer completas (GET /api/rutinas)
  const [rutinasBD, setRutinasBD] = useState<any[]>([]);
  // Nombres (en minúsculas) de los ejercicios completados hoy, según el historial de la BD
  const [hechosHoy, setHechosHoy] = useState<string[]>([]);
  const [proximoRecordatorio, setProximoRecordatorio] = useState<string | null>(null);

  // Cargar datos cada vez que la pantalla tiene foco
  useFocusEffect(
    useCallback(() => {
      cargarDatosUsuario();
    }, [])
  );

  const cargarDatosUsuario = async () => {
    try {
      const nombreGuardado    = await sesion.getItem('userName');
      const userIdGuardado    = await sesion.getItem('userId');       // PK: id_usuario

      if (nombreGuardado)    setNombreUsuario(nombreGuardado);
      if (userIdGuardado)    setUserId(userIdGuardado);

      // Condiciones de salud: se leen de la BD (cifradas) para que sean las de esta cuenta
      const condicionesArray = await cargarCondiciones();
      setUserConditions(condicionesArray);
      setConditionSummary(condicionesArray.length > 0 ? resumenCondiciones(condicionesArray) : 'Ninguna condición registrada');

      // Peso: se obtiene del backend con el id_usuario real
      if (userIdGuardado) {
        try {
          const res = await fetchSeguro(`${API_URL}/user/${userIdGuardado}`);
          const data = await res.json();
          if (data.success && data.user?.edad != null) setEdadUsuario(Number(data.user.edad));
          if (data.success && data.user?.peso) {
            setPeso(parseFloat(data.user.peso));
            await sesion.setItem('userWeight', data.user.peso.toString());
          }
        } catch (error) {
          console.log('Sin conexión al backend, usando peso cacheado:', error);
          const pesoGuardado = await sesion.getItem('userWeight');
          if (pesoGuardado) setPeso(parseFloat(pesoGuardado));
        }
      }

      try {
        const resNivel = await fetchSeguro(`${API_URL}/valoracion`);
        const dataNivel = await resNivel.json();
        if (dataNivel.success) setNivelFuncional(dataNivel.nivel);
      } catch (error) {
        console.log('No se pudo consultar el nivel funcional:', error);
      }

      if (userIdGuardado) {
        // Ejercicios del catálogo permitidos para este usuario (nivel, edad, peso y fuente: RN03 y RN06)
        try {
          const resEj = await fetchSeguro(`${API_URL}/exercises/user/${userIdGuardado}`);
          const dataEj = await resEj.json();
          setEjerciciosBD(Array.isArray(dataEj.exercises) ? dataEj.exercises : []);
        } catch (error) {
          setEjerciciosBD([]);
        }
        try {
          const resRut = await fetchSeguro(`${API_URL}/rutinas`);
          const dataRut = await resRut.json();
          setRutinasBD(Array.isArray(dataRut.rutinas) ? dataRut.rutinas : []);
        } catch (error) {
          setRutinasBD([]);
        }

        // Progreso de hoy y de la semana: sale del historial de ESTA cuenta en la BD (RF10, RF11),
        // no de datos guardados en el dispositivo, para que una cuenta nueva empiece en cero
        try {
          const resHist = await fetchSeguro(`${API_URL}/ejercicio-realizado/${userIdGuardado}`);
          const dataHist = await resHist.json();
          const completados = (dataHist.historial || []).filter((h: any) => h.completado);
          const hoy = new Date().toDateString();
          const deHoy = completados.filter((h: any) => new Date(h.fecha_hora_inicio).toDateString() === hoy);
          setHechosHoy(deHoy.map((h: any) => (h.nombre_video || '').toLowerCase()));
          setCompletadosHoy(deHoy.length);

          const lunes = inicioDeSemana(new Date());
          const deSemana = completados.filter((h: any) => new Date(h.fecha_hora_inicio) >= lunes);
          setDiasConEjercicio(Array.from(new Set<string>(
            deSemana.map((h: any) => new Date(h.fecha_hora_inicio).toDateString()))));
          setSemana({
            ejercicios: deSemana.length,
            calorias: Math.round(deSemana.reduce((s: number, h: any) => s + (Number(h.calorias_quemadas) || 0), 0)),
            minutos: Math.round(deSemana.reduce((s: number, h: any) => s + (Number(h.duracion_segundos) || 0), 0) / 60),
          });
        } catch (error) {
          console.log('No se pudo consultar el historial:', error);
          setCompletadosHoy(0);
          setDiasConEjercicio([]);
          setSemana({ ejercicios: 0, calorias: 0, minutos: 0 });
        }
      }

      try {
        const resRec = await fetchSeguro(`${API_URL}/recordatorios`);
        const dataRec = await resRec.json();
        if (dataRec.success) {
          setProximoRecordatorio(calcularProximo(dataRec.recordatorios || []));
          setMetaDias(metaDiasSemana(dataRec.recordatorios));
        }
      } catch (error) {
        setProximoRecordatorio(null);
      }

      // Vasos de agua de hoy de esta cuenta
      setHydration(await leerHidratacion(userIdGuardado));

      // Tip aleatorio basado en el día
      const dayOfYear = Math.floor(
        (new Date().getTime() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
      );
      setDailyTip(DAILY_TIPS[dayOfYear % DAILY_TIPS.length]);
    } catch (error) {
      console.log('Error cargando datos:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await cargarDatosUsuario();
    setRefreshing(false);
  };

  useEffect(() => {
    setConditionSummary(userConditions.length > 0 ? resumenCondiciones(userConditions) : 'Ninguna condición registrada');
  }, [userConditions]);

  const cambiarHydration = async (delta: number) => {
    const nuevo = Math.max(0, Math.min(12, hydration + delta));
    setHydration(nuevo);
    await guardarHidratacion(userId, nuevo);
  };

  const cambiarPeso = async (delta: number) => {
    const nuevo = Math.max(20, Math.min(250, peso + delta));
    setPeso(nuevo);
    await sesion.setItem('userWeight', nuevo.toString());

    // Sincronizar con la BD — tabla usuario, campo peso
    if (userId) {
      try {
        await fetchSeguro(`${API_URL}/user/${userId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ peso: nuevo })
        });
      } catch (e) {
        console.log('No se pudo actualizar peso en BD:', e);
      }
    }
  };

  // Rutinas del día - una diferente por cada día de la semana
  const allRoutines = [
    {
      title: 'RUTINA SUAVE MATUTINA',
      categoria: 'movilidad',
      nivel: 1,
      time: '25 min - 5 ejercicios',
      exercises: [
        { name: 'Respiración Diafragmática', duration: '05:00', icon: 'leaf', color: '#1E40AF' },
        { name: 'Círculos con Hombros', duration: '05:00', icon: 'refresh', color: '#0369A1' },
        { name: 'Estiramiento Lateral', duration: '05:00', icon: 'body', color: '#0F766E' },
        { name: 'Movimiento de Tobillos', duration: '05:00', icon: 'footsteps', color: '#047857' },
        { name: 'Rotación de Cuello', duration: '05:00', icon: 'person', color: '#6D28D9' }
      ]
    },
    {
      title: 'MOVILIDAD Y EQUILIBRIO',
      categoria: 'equilibrio',
      nivel: 2,
      time: '20 min - 4 ejercicios',
      exercises: [
        { name: 'Marcha en el Lugar', duration: '05:00', icon: 'walk', color: '#0F766E' },
        { name: 'Equilibrio en un Pie', duration: '05:00', icon: 'accessibility', color: '#7C3AED' },
        { name: 'Sentadilla con Silla', duration: '05:00', icon: 'fitness', color: '#D97706' },
        { name: 'Estiramiento de Espalda', duration: '05:00', icon: 'fitness', color: '#059669' }
      ]
    },
    {
      title: 'FUERZA SUAVE DE BRAZOS',
      categoria: 'fuerza',
      nivel: 1,
      time: '20 min - 4 ejercicios',
      exercises: [
        { name: 'Elevación de Brazos', duration: '05:00', icon: 'barbell', color: '#2563EB' },
        { name: 'Curl de Bíceps', duration: '05:00', icon: 'barbell', color: '#7C3AED' },
        { name: 'Press contra Pared', duration: '05:00', icon: 'body', color: '#0369A1' },
        { name: 'Extensión de Pierna', duration: '05:00', icon: 'fitness', color: '#BE123C' }
      ]
    },
    {
      title: 'RELAJACIÓN ACTIVA',
      categoria: 'relajación',
      nivel: 1,
      time: '15 min - 3 ejercicios',
      exercises: [
        { name: 'Respiración Profunda', duration: '05:00', icon: 'leaf', color: '#059669' },
        { name: 'Yoga en Silla', duration: '05:00', icon: 'body', color: '#0F766E' },
        { name: 'Meditación Guiada', duration: '05:00', icon: 'leaf', color: '#6D28D9' }
      ]
    },
    {
      title: 'CARDIO LIGERO',
      categoria: 'cardio',
      nivel: 2,
      time: '20 min - 4 ejercicios',
      exercises: [
        { name: 'Caminata en el Lugar', duration: '05:00', icon: 'walk', color: '#2563EB' },
        { name: 'Paso Lateral', duration: '05:00', icon: 'footsteps', color: '#0D9488' },
        { name: 'Rodillas Arriba', duration: '05:00', icon: 'fitness', color: '#D97706' },
        { name: 'Estiramiento Final', duration: '05:00', icon: 'leaf', color: '#059669' }
      ]
    },
    {
      title: 'ARTICULACIONES SANAS',
      categoria: 'movilidad',
      nivel: 1,
      time: '25 min - 5 ejercicios',
      exercises: [
        { name: 'Círculos de Muñecas', duration: '05:00', icon: 'refresh', color: '#0891B2' },
        { name: 'Movimiento de Hombros', duration: '05:00', icon: 'body', color: '#6D28D9' },
        { name: 'Estiramiento de Cuello', duration: '05:00', icon: 'person', color: '#059669' },
        { name: 'Rotación de Tobillos', duration: '05:00', icon: 'footsteps', color: '#D97706' },
        { name: 'Relajación de Espalda', duration: '05:00', icon: 'leaf', color: '#BE123C' }
      ]
    },
    {
      title: 'PESAS LIGERAS',
      categoria: 'fuerza',
      nivel: 2,
      time: '20 min - 4 ejercicios',
      exercises: [
        { name: 'Press de Pesas Ligeras', duration: '05:00', icon: 'barbell', color: '#2563EB' },
        { name: 'Elevación Lateral de Brazos', duration: '05:00', icon: 'barbell', color: '#7C3AED' },
        { name: 'Curl de Bíceps con Pesas', duration: '05:00', icon: 'barbell', color: '#BE123C' },
        { name: 'Estiramiento Post-Ejercicio', duration: '05:00', icon: 'leaf', color: '#059669' }
      ]
    }
  ];

  // Seleccionar rutina del día basada en el día de la semana
  const dayOfWeek = new Date().getDay();

  const healthConditionNote = userConditions.length
    ? `Rutinas adaptadas a: ${conditionSummary}`
    : 'Registra tus condiciones en «Mi salud» para obtener recomendaciones personalizadas.';

  // RN03: solo rutinas del nivel asignado o inferiores; sin nivel conocido se usa el más conservador
  const nivelPermitido = nivelFuncional ?? 1;

  // Rutinas del administrador (ya filtradas por nivel, edad, peso y RN06 en el backend).
  // Las rutinas fijas de arriba solo se usan como respaldo mientras no haya ninguna publicada.
  const rutinasDelAdmin = rutinasBD.map((r: any) => {
    const minutos = r.ejercicios.reduce((t: number, e: any) => t + (Number(e.duracion_min) || 5), 0);
    return {
      title: String(r.titulo).toUpperCase(),
      categoria: (r.categoria || '').toLowerCase(),
      nivel: Number(r.nivel_funcional) || 1,
      time: `${minutos} min - ${r.ejercicios.length} ejercicios`,
      exercises: r.ejercicios.map((e: any) => ({
        name: e.nombre_video,
        duration: `${String(Number(e.duracion_min) || 5).padStart(2, '0')}:00`,
        icon: iconoCategoria(e.categoria),
        color: '#2563EB',
        bd: e,
      })),
    };
  });
  const rutinasDisponibles: any[] = rutinasDelAdmin.length > 0 ? rutinasDelAdmin : allRoutines;
  const levelRoutines = rutinasDisponibles.filter((routine) => routine.nivel <= nivelPermitido);

  // Enfermedades: una rutina es segura solo si su categoría Y cada uno de sus ejercicios pasan
  // las reglas de Mi salud (los ejercicios sin categoría propia toman la de la rutina)
  const rutinaEsSegura = (routine: any) =>
    !evaluarEjercicio(routine.categoria, userConditions).evitar &&
    routine.exercises.every((ex: any) =>
      !evaluarEjercicio(ex.bd?.categoria ?? ex.categoria ?? routine.categoria, userConditions).evitar);
  const safeRoutines = levelRoutines.filter(rutinaEsSegura);

  // Si ninguna rutina es segura no se muestra ninguna (nunca una no recomendada)
  const hayRutinaSegura = safeRoutines.length > 0;
  const currentWorkout = hayRutinaSegura
    ? safeRoutines[dayOfWeek % safeRoutines.length]
    : { title: 'RUTINA DEL DÍA', categoria: '', nivel: 0, time: '', exercises: [] as any[] };
  const MENSAJE_SIN_RUTINA = 'Hoy no hay una rutina adecuada para tu salud; elige un ejercicio de Recomendados';

  // Avance de la rutina del día: ejercicios de la rutina completados hoy según el historial de la BD
  const ejerciciosHechos = currentWorkout.exercises.filter((ex: any) => hechosHoy.includes(ex.name.toLowerCase())).length;
  const rutinaCompletada = hayRutinaSegura && ejerciciosHechos === currentWorkout.exercises.length;

  // Catálogo de recomendaciones fijas (complementa los ejercicios que carga el administrador)
  const allDiscoveryWorkouts = [
    { title: 'Zumba Gold Alegre', categoria: 'zumba', time: '15 min', intensity: 'Media', icon: 'musical-notes', color: '#BE123C', desc: 'Ritmos latinos divertidos para todos' },
    { title: 'Baile en Silla', categoria: 'silla', time: '10 min', intensity: 'Baja', icon: 'musical-note', color: '#7C3AED', desc: 'Música y movimiento sin levantarte' },
    { title: 'Ritmo para el Alma', categoria: 'baile', time: '12 min', intensity: 'Baja', icon: 'heart', color: '#F43F5E', desc: 'Baile suave con canciones clásicas' },
    { title: 'Despierta tu cuerpo', categoria: 'movilidad', time: '15 min', intensity: 'Baja', icon: 'sunny', color: '#2563EB', desc: 'Activa tu cuerpo suavemente al despertar' },
    { title: 'Movilidad en silla', categoria: 'silla', time: '20 min', intensity: 'Baja', icon: 'body', color: '#0D9488', desc: 'Ejercicios sentado para articulaciones' },
    { title: 'Prevención caídas', categoria: 'equilibrio', time: '10 min', intensity: 'Media', icon: 'shield-checkmark', color: '#D97706', desc: 'Mejora tu equilibrio y estabilidad' },
    { title: 'Respiración y calma', categoria: 'respiración', time: '15 min', intensity: 'Baja', icon: 'leaf', color: '#059669', desc: 'Técnicas de relajación y respiración' },
    { title: 'Fuerza suave brazos', categoria: 'fuerza', time: '15 min', intensity: 'Media', icon: 'barbell', color: '#7C3AED', desc: 'Fortalece brazos y hombros sin riesgo' },
    { title: 'Circulación piernas', categoria: 'movilidad', time: '20 min', intensity: 'Baja', icon: 'fitness', color: '#BE123C', desc: 'Activa la circulación en tus piernas' },
    { title: 'Flexibilidad total', categoria: 'flexibilidad', time: '15 min', intensity: 'Baja', icon: 'body', color: '#0891B2', desc: 'Estiramientos completos para todo el cuerpo' },
    { title: 'Postura y columna', categoria: 'movilidad', time: '10 min', intensity: 'Baja', icon: 'accessibility', color: '#4F46E5', desc: 'Corrige tu postura con ejercicios suaves' },
    { title: 'Core para mayores', categoria: 'fuerza', time: '12 min', intensity: 'Media', icon: 'fitness', color: '#0F766E', desc: 'Fortalece tu zona media para mayor estabilidad' },
    { title: 'Yoga relajante', categoria: 'flexibilidad', time: '20 min', intensity: 'Baja', icon: 'leaf', color: '#6D28D9', desc: 'Posturas suaves para relajar mente y cuerpo' },
    { title: 'Cardio en casa', categoria: 'cardio', time: '15 min', intensity: 'Media', icon: 'walk', color: '#2563EB', desc: 'Mejora tu salud cardiovascular sin impacto' },
    { title: 'Manos y muñecas', categoria: 'movilidad', time: '10 min', intensity: 'Baja', icon: 'hand-right', color: '#0369A1', desc: 'Ejercicios para mantener la agilidad manual' }
  ];

  const nivelDeIntensidad = (intensidad: string) => (intensidad === 'Alta' ? 3 : intensidad === 'Media' ? 2 : 1);
  const intensidadDe = (dificultad: string) => {
    const d = (dificultad || '').toLowerCase();
    return d === 'alta' ? 'Alta' : d === 'media' ? 'Media' : 'Baja';
  };

  // Desempate que cambia cada día (los recomendados rotan, pero no al recargar la pantalla)
  const semillaDia = new Date().toDateString();
  const desempate = (texto: string) => {
    let h = 0;
    for (const ch of texto + semillaDia) h = (h * 31 + ch.charCodeAt(0)) | 0;
    return (Math.abs(h) % 1000) / 1000;
  };

  // Recomendados según el perfil:
  //  - nivel funcional (RN03) y condiciones de salud (se excluye lo no recomendado)
  //  - se priorizan los ejercicios que benefician alguna condición del usuario,
  //    los del catálogo con fuente documental (cargados por el admin) y, a partir de 75 años, equilibrio
  const candidatos: Recomendado[] = [
    ...ejerciciosBD.map((e: any): Recomendado => ({
      title: e.nombre_video,
      categoria: (e.categoria || '').toLowerCase(),
      time: `${e.duracion_min || 5} min`,
      intensity: intensidadDe(e.dificultad),
      nivel: Number(e.nivel_funcional) || 1,
      icon: iconoCategoria(e.categoria),
      color: '#2563EB',
      desc: e.descripcion || '',
      bd: e,
    })),
    ...allDiscoveryWorkouts.map((w): Recomendado => ({ ...w, nivel: nivelDeIntensidad(w.intensity) })),
  ];

  // La lista fija solo rellena: si hay al menos 4 ejercicios publicados por el admin, se usan solo esos
  const recomendadosBD = candidatos.filter((w) => w.bd && w.nivel <= nivelPermitido && !evaluarEjercicio(w.categoria, userConditions).evitar);
  const recommendedWorkouts = candidatos
    .filter((w) => recomendadosBD.length < 4 || w.bd)
    .filter((w) => w.nivel <= nivelPermitido)
    .map((w) => {
      const { evitar, motivo } = evaluarEjercicio(w.categoria, userConditions);
      const porEdad = edadUsuario !== null && edadUsuario >= 75 && ['equilibrio', 'silla'].includes(w.categoria);
      // Lo que ya está en la rutina de hoy va al final, para que los recomendados aporten algo distinto
      const enRutinaHoy = currentWorkout.exercises.some((ex: any) => ex.name === w.title);
      const puntos = (motivo ? 3 : 0) + (w.bd ? 2 : 0) + (porEdad ? 1 : 0) + (w.nivel === nivelPermitido ? 0.5 : 0) - (enRutinaHoy ? 4 : 0) + desempate(w.title);
      const razon = motivo || (porEdad ? 'Previene caídas' : w.bd ? 'Con respaldo profesional' : `Para tu nivel ${NIVEL_EN_PALABRAS[nivelPermitido]?.nombre ?? nivelPermitido}`);
      return { ...w, evitar, razon, puntos };
    })
    .filter((w) => !w.evitar)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, 4);

  // Diversión con Ritmo: baile, con los mismos filtros de nivel y condiciones
  // Si el admin publicó ejercicios de Zumba o Baile, se usan esos; si no, los fijos
  const bailesBD = candidatos.filter((w) => w.bd && ['zumba', 'baile'].includes(w.categoria));
  const funWorkouts = (bailesBD.length > 0
    ? bailesBD
    : allDiscoveryWorkouts.filter((w) => w.icon.includes('musical') || w.icon === 'heart'))
    .filter((w: any) => (w.bd ? Number(w.bd.nivel_funcional) || 1 : nivelDeIntensidad(w.intensity)) <= nivelPermitido)
    .filter((w: any) => !evaluarEjercicio(w.categoria, userConditions).evitar);

  // Calendario dinámico basado en la semana actual
  const today = new Date();
  const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  // Semana actual de lunes a domingo (también correcta en domingo)
  const lunesSemana = inicioDeSemana(today);
  const dailySchedule = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(lunesSemana);
    d.setDate(lunesSemana.getDate() + i);
    return {
      day: dayNames[d.getDay()],
      date: d.getDate().toString(),
      active: d.toDateString() === today.toDateString(),
      hecho: diasConEjercicio.includes(d.toDateString()),
      futuro: d > today
    };
  });
  // Meta semanal: días de sus recordatorios o, si no tiene, 3 (OMS); misma regla que Mi progreso
  const META_DIAS = metaDias;
  const diasHechos = diasConEjercicio.length;
  const progressPercentage = Math.round((Math.min(diasHechos, META_DIAS) / META_DIAS) * 100);

  const irAEjercicios = () => router.push('/ejercicios');
  const irAEstadisticas = () => router.push('/estadisticas');

  // Datos de cada ejercicio de la rutina para el reproductor: los del admin llevan su propio
  // video, fuente y contraindicaciones; los de respaldo usan el video elegido por nombre
  const datosEjercicioRutina = (ex: any) => ex.bd
    ? {
        name: ex.name,
        url: ex.bd.link_video || getVideoIdForExercise(ex.name),
        id_video: String(ex.bd.id_video),
        fuente: ex.bd.fuente_documental || '',
        contraindicaciones: ex.bd.contraindicaciones || '',
        duracion: String((Number(ex.bd.duracion_min) || 5) * 60),
        categoria: (ex.bd.categoria || currentWorkout.categoria || '').toLowerCase(),
      }
    : { name: ex.name, url: getVideoIdForExercise(ex.name), duracion: '300', categoria: currentWorkout.categoria };

  // Empieza en el primer ejercicio de la rutina que aún no se hizo hoy (si sale a medias, continúa)
  const indicePendiente = Math.max(0, currentWorkout.exercises.findIndex(
    (ex: any) => !hechosHoy.includes(ex.name.toLowerCase())));

  const iniciarEntrenamiento = async () => {
    const ejercicios = currentWorkout.exercises.map(datosEjercicioRutina);
    const primero = ejercicios[indicePendiente];
    const rutinaParaReproductor = { title: currentWorkout.title, exercises: ejercicios };

    router.push({
      pathname: '/detalle-ejercicio',
      params: {
        id: userId ?? '',                          // id_usuario real de la BD
        nombre: primero.name,
        descripcion: `Parte de la rutina: ${currentWorkout.title}`,
        duracion: primero.duracion,
        dificultad: 'Fácil',
        url: encodeURIComponent(primero.url),
        id_video: primero.id_video ?? '',
        fuente: primero.fuente ?? '',
        contraindicaciones: primero.contraindicaciones ?? '',
        categoria: primero.categoria ?? '',
        routine: JSON.stringify(rutinaParaReproductor),
        index: String(indicePendiente)
      }
    });
  };



  const verDetalleEjercicio = (ejercicio: any) => {
    if (ejercicio.bd) {
      verDetalleWorkout({ bd: ejercicio.bd });
      return;
    }
    router.push({
      pathname: '/detalle-ejercicio',
      params: {
        id: userId ?? '',                          // id_usuario real de la BD
        nombre: ejercicio.name,
        descripcion: `Ejercicio de la rutina ${currentWorkout.title}. Diseñado para cuidar tus articulaciones.`,
        duracion: '300',
        dificultad: 'Fácil',
        categoria: currentWorkout.categoria
      }
    });
  };

  const verDetalleWorkout = (workout: any) => {
    if (workout.bd) {
      // Ejercicio del catálogo: se abre con su propio video, contraindicaciones y fuente
      const e = workout.bd;
      router.push({
        pathname: '/detalle-ejercicio',
        params: {
          id: String(e.id_video),
          nombre: e.nombre_video,
          descripcion: e.descripcion || 'Sin descripción',
          duracion: String((e.duracion_min || 5) * 60),
          dificultad: e.dificultad,
          url: encodeURIComponent(e.link_video || ''),
          id_video: String(e.id_video),
          contraindicaciones: e.contraindicaciones || '',
          fuente: e.fuente_documental || '',
          categoria: (e.categoria || '').toLowerCase()
        }
      });
      return;
    }
    router.push({
      pathname: '/detalle-ejercicio',
      params: {
        id: userId ?? '',                          // id_usuario real de la BD
        nombre: workout.title,
        descripcion: workout.desc || 'Rutina recomendada especialmente para ti.',
        duracion: (parseInt(workout.time) * 60).toString(),
        dificultad: workout.intensity === 'Media' ? 'Normal' : 'Fácil',
        categoria: workout.categoria || ''
      }
    });
  };

  const cerrarSesion = async () => {
    const limpiarStorage = async () => {
      // Se borra solo la sesión de esta pestaña; las preferencias del dispositivo se conservan
      await borrarSesion();
      router.replace('/login');
    };

    // Confirmación clara antes de salir (evita cerrar sesión por un toque accidental)
    confirmar(
      '¿Cerrar sesión?',
      'Para volver a entrar necesitarás tu correo y tu contraseña.',
      'Sí, cerrar sesión',
      limpiarStorage
    );
  };

  const [anchoDias, setAnchoDias] = useState(0);
  const nombreNivel = NIVEL_EN_PALABRAS[nivelPermitido]?.nombre ?? String(nivelPermitido);
  const textoAvance = rutinaCompletada
    ? '¡Muy bien! Mañana tendrás una rutina nueva.'
    : ejerciciosHechos > 0
      ? `Llevas ${ejerciciosHechos} de ${currentWorkout.exercises.length} ejercicios de hoy.`
      : `${currentWorkout.exercises.length} ejercicios · ${currentWorkout.time.split(' - ')[0]}`;
  const fechaHoy = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  const hoyLargo = fechaHoy.charAt(0).toUpperCase() + fechaHoy.slice(1);

  // ── Bloques de «Tu plan de hoy» (en computadora y tableta van lado a lado) ──
  const planResumen = nivelFuncional === null ? (
    <View style={[styles.planColumna, !esTelefono && styles.flex1]}>
      <Texto color="textoDegradado">Aún no conocemos tu nivel. Responde unas preguntas para recomendarte ejercicios seguros.</Texto>
      <Boton
        texto="Responder las preguntas"
        icono="clipboard-outline"
        color="verde"
        hint="Abre la valoración inicial"
        onPress={() => router.push('/valoracion')}
      />
    </View>
  ) : nivelFuncional === 0 ? (
    <View style={[styles.planColumna, !esTelefono && styles.flex1]}>
      <Tarjeta tono="aviso">
        <Texto color="avisoTexto" variante="cuerpoFuerte">
          Por tu valoración, consulta a tu médico antes de hacer ejercicio.
        </Texto>
        <Texto color="avisoTexto">Cuando te autorice, repite la valoración para ver tus rutinas.</Texto>
      </Tarjeta>
      <Boton
        texto="Mi médico ya me autorizó"
        icono="refresh"
        color="verde"
        hint="Abre la valoración para responderla de nuevo"
        onPress={() => router.push('/valoracion')}
      />
    </View>
  ) : (
    <View style={[styles.planColumna, !esTelefono && styles.flex1]}>
      <View style={[styles.nivel, { backgroundColor: p.fondoSecundario }]}>
        <IconoCuadro nombre="speedometer-outline" color="verde" />
        <View style={{ flex: 1 }}>
          <Texto variante="cuerpoFuerte">Tu nivel: {NIVEL_EN_PALABRAS[nivelFuncional]?.nombre}</Texto>
          <Texto variante="secundario">{NIVEL_EN_PALABRAS[nivelFuncional]?.detalle}</Texto>
        </View>
      </View>
      {!hayRutinaSegura ? (
        <Texto color="textoDegradado">{MENSAJE_SIN_RUTINA}</Texto>
      ) : (
        <>
          <View style={{ gap: 4 }}>
            <Texto variante="titulo1" color="textoDegradado">{tituloLegible(currentWorkout.title)}</Texto>
            <Texto variante="cuerpoFuerte" color="textoDegradado">{textoAvance}</Texto>
          </View>
          {rutinaCompletada ? (
            <View style={[styles.hecho, { backgroundColor: p.fondoSecundario, borderColor: p.exito }]} accessible accessibilityLabel="Ya hiciste tu rutina de hoy">
              <Ionicons name="checkmark-circle" size={icono.grande} color={p.exitoTexto} />
              <Texto variante="cuerpoFuerte" color="exitoTexto" style={{ flex: 1 }}>Ya hiciste tu rutina de hoy</Texto>
            </View>
          ) : (
            <Boton
              texto={ejerciciosHechos > 0 ? 'Continuar mi rutina' : 'Empezar rutina'}
              icono="play"
              color="verde"
              hint={`${tituloLegible(currentWorkout.title)}: ${currentWorkout.exercises.length} ejercicios. Abre el primer ejercicio pendiente`}
              onPress={iniciarEntrenamiento}
            />
          )}
          {rutinaCompletada && (
            <Boton
              variante="secundario"
              color="verde"
              texto="Repetir la rutina"
              icono="refresh"
              hint="Vuelve a empezar la rutina de hoy"
              onPress={iniciarEntrenamiento}
            />
          )}
        </>
      )}
    </View>
  );

  // Ejercicios de la rutina: cada uno se puede ver por separado
  const planEjercicios = nivelFuncional !== null && nivelFuncional !== 0 && hayRutinaSegura ? (
    <View style={[styles.planColumna, !esTelefono && styles.flex1, styles.planLista, { backgroundColor: p.fondoSecundario }]}>
      <Texto variante="etiqueta" color="textoSecundario">Ejercicios de hoy</Texto>
      {currentWorkout.exercises.map((exercise: any, index: number) => {
        const hechoHoy = hechosHoy.includes(exercise.name.toLowerCase());
        return (
          <FilaAccion
            key={index}
            titulo={exercise.name}
            detalle={hechoHoy ? '✓ Hecho hoy' : `Dura ${parseInt(exercise.duration, 10) || 5} minutos`}
            icono={(exercise.icon || 'fitness') as any}
            color="verde"
            hecho={hechoHoy}
            hint="Abre este ejercicio"
            onPress={() => verDetalleEjercicio(exercise)}
          />
        );
      })}
    </View>
  ) : null;

  return (
    <Pantalla
      barraInferior
      ancho="grande"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[p.acento]} tintColor={p.acento} />}
    >
      {/* Saludo con título grande */}
      <View style={styles.saludo}>
        <Texto variante="etiqueta" color="textoSecundario">{hoyLargo}</Texto>
        <Texto variante="tituloGrande">Hola, {nombreUsuario}</Texto>
        <Texto variante="secundario">Inicia tu jornada de bienestar hoy</Texto>
      </View>

      {/* 1. Tu plan de hoy: tarjeta principal a todo el ancho, con degradado suave verde */}
      <Tarjeta tono="degradado" icono="walk" color="verde" titulo="Tu plan de hoy">
        <View style={[styles.plan, !esTelefono && styles.planFila]}>
          {planResumen}
          {planEjercicios}
        </View>
      </Tarjeta>

      {/* 2. Tarjetas de colores: semana, meta y recordatorio */}
      <Cuadricula>
        <Tarjeta icono="calendar" color="naranja" titulo="Tu semana">
          <View style={styles.dias} onLayout={(e) => setAnchoDias(e.nativeEvent.layout.width)}>
            {dailySchedule.map((day, index) => (
              <View
                key={index}
                style={[
                  styles.dia,
                  // 7 en una fila si caben (≥ 40 px cada uno); si no, filas de 4 y 3
                  { flexBasis: anchoDias / 7 - 6 >= 40 ? 0 : '22%' },
                  { backgroundColor: p.fondoTerciario, borderColor: p.borde },
                  day.hecho && { backgroundColor: p.exitoSuave, borderColor: p.exito },
                  day.active && { borderColor: p.colores.naranja.base, borderWidth: 3 },
                ]}
                accessible
                accessibilityLabel={`${day.day} ${day.date}${day.active ? ', hoy' : ''}${day.hecho ? ', hiciste ejercicio' : ''}`}
              >
                <Texto variante="etiqueta" colorSeccion={day.active ? 'naranja' : undefined} color={day.active ? undefined : 'textoSecundario'}>{day.day}</Texto>
                <Texto variante="cuerpoFuerte">{day.date}</Texto>
                <Ionicons
                  name={day.hecho ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={day.hecho ? p.exitoTexto : 'transparent'}
                />
              </View>
            ))}
          </View>
          <Texto variante="secundario">Los días con ✓ son los días en que hiciste ejercicio. Hoy tiene borde naranja.</Texto>
          <View style={styles.cifras}>
            {[
              { valor: completadosHoy, etiqueta: completadosHoy === 1 ? 'ejercicio hoy' : 'ejercicios hoy' },
              { valor: semana.ejercicios, etiqueta: 'en la semana' },
              { valor: semana.minutos, etiqueta: 'minutos' },
            ].map((c) => (
              <View key={c.etiqueta} style={[styles.cifra, { backgroundColor: p.colores.naranja.suave }]} accessible accessibilityLabel={`${c.valor} ${c.etiqueta}`}>
                <Texto variante="titulo1" colorSeccion="naranja">{c.valor}</Texto>
                <Texto variante="secundario" centrado>{c.etiqueta}</Texto>
              </View>
            ))}
          </View>
        </Tarjeta>

        <Tarjeta tono="seccion" icono="trophy" color="rosa" titulo="Tu meta" extra={`${Math.min(diasHechos, META_DIAS)} de ${META_DIAS}`}>
          <Texto variante="cifra" colorSeccion="rosa">{progressPercentage} %</Texto>
          <Texto variante="cuerpoFuerte">
            {diasHechos >= META_DIAS ? '¡Cumpliste tu meta de la semana!' : `Hacer ejercicio ${META_DIAS} días esta semana`}
          </Texto>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Llevas ${Math.min(diasHechos, META_DIAS)} de ${META_DIAS} días`}
            accessibilityValue={{ min: 0, max: META_DIAS, now: Math.min(diasHechos, META_DIAS) }}
            style={{ gap: espacio.xs }}
          >
            <Texto variante="secundario">Llevas {Math.min(diasHechos, META_DIAS)} de {META_DIAS} días</Texto>
            <View style={[styles.barra, { backgroundColor: p.fondoSecundario, borderColor: p.bordeControl }]}>
              <View style={[styles.barraRelleno, { width: `${Math.min(progressPercentage, 100)}%`, backgroundColor: progressPercentage >= 100 ? p.exito : p.colores.rosa.fuerte }]} />
            </View>
          </View>
          <Boton
            variante="secundario"
            color="rosa"
            texto="Ver mi progreso"
            icono="stats-chart"
            hint="Abre Mi progreso"
            onPress={irAEstadisticas}
          />
        </Tarjeta>

        <Tarjeta tono="seccion" icono="alarm" color="turquesa" titulo="Recordatorio">
          <Texto variante="titulo3">
            {proximoRecordatorio ? `Próximo: ${proximoRecordatorio}` : 'No tienes recordatorios programados.'}
          </Texto>
          <Texto variante="secundario">Un horario fijo te ayuda a hacer ejercicio cada semana.</Texto>
          <Boton
            variante="secundario"
            color="turquesa"
            texto={proximoRecordatorio ? 'Cambiar mis horarios' : 'Programar un recordatorio'}
            icono="time-outline"
            hint="Abre Recordatorios"
            onPress={() => router.push('/recordatorios')}
          />
        </Tarjeta>

        {/* Recomendados (no se muestran si la valoración pide consultar al médico) */}
        {nivelFuncional !== 0 ? (
          <Celda completo>
          <Tarjeta icono="sparkles" color="verde" titulo="Recomendados para ti">
            <Texto variante="secundario">
              {`Según tu nivel (${nombreNivel})${edadUsuario !== null ? `, tu edad (${edadUsuario})` : ''}${userConditions.length ? ` y: ${conditionSummary}` : ''}.`}
            </Texto>
            {!userConditions.length && <Texto variante="secundario">{healthConditionNote}</Texto>}
            <View style={!esTelefono ? styles.filasDobles : undefined}>
              {recommendedWorkouts.map((workout, index) => (
                <View key={index} style={!esTelefono ? styles.mitad : undefined}>
                <FilaAccion
                  titulo={workout.title}
                  icono={workout.icon as any}
                  color="verde"
                  hint="Abre este ejercicio"
                  onPress={() => verDetalleWorkout(workout)}
                  detalle={`✓ ${workout.razon} · ${workout.time} · ${textoIntensidad(workout.intensity)}`}
                />
                </View>
              ))}
            </View>
            <Boton
              variante="secundario"
              color="verde"
              texto="Ver todos los ejercicios"
              icono="list"
              hint="Abre la lista de ejercicios"
              onPress={irAEjercicios}
              anchoCompleto={esTelefono}
            />
          </Tarjeta>
          </Celda>
        ) : null}
      </Cuadricula>

      {/* Más para ti: secciones complementarias, visibles (sin gestos ni colapsar) */}
      <View style={styles.seccion}>
        <Texto variante="titulo1">Más para ti</Texto>
      </View>

      <Cuadricula>
        {/* Diversión con Ritmo: mismos filtros de nivel y condiciones de salud (utils/condiciones.ts) */}
        {nivelFuncional !== 0 && funWorkouts.length > 0 ? (
          <Tarjeta icono="musical-notes" color="morado" titulo="¡Diversión con Ritmo!">
            <Texto variante="secundario">Disfruta bailando mientras te cuidas</Texto>
            <View>
              {funWorkouts.map((workout: any, index: number) => (
                <FilaAccion
                  key={index}
                  titulo={workout.title}
                  icono={(workout.icon || 'musical-notes') as any}
                  color="morado"
                  hint="Abre este ejercicio"
                  onPress={() => verDetalleWorkout(workout)}
                  detalle={`${workout.time} de pura alegría`}
                />
              ))}
            </View>
          </Tarjeta>
        ) : null}

        {/* Centro de Bienestar: agua del día y peso (misma lógica que antes) */}
        <Tarjeta icono="medkit" color="azul" titulo="Centro de Bienestar">
          <View style={[styles.bienestar, { backgroundColor: p.colores.azul.suave }]} accessible accessibilityLabel={`Agua de hoy: ${hydration} de 8 vasos`}>
            <IconoCuadro nombre="water" color="azul" />
            <View style={{ flex: 1 }}>
              <Texto variante="cuerpoFuerte">Agua de hoy</Texto>
              <Texto variante="titulo2" colorSeccion="azul">{hydration} de 8 vasos</Texto>
            </View>
          </View>
          <View style={styles.botonesPar}>
            <Boton variante="secundario" color="azul" texto="Quitar 1" icono="remove" etiqueta="Quitar un vaso de agua" onPress={() => cambiarHydration(-1)} style={styles.botonMitad} anchoCompleto={false} deshabilitado={hydration <= 0} />
            <Boton variante="secundario" color="azul" texto="Sumar 1" icono="add" etiqueta="Sumar un vaso de agua" onPress={() => cambiarHydration(1)} style={styles.botonMitad} anchoCompleto={false} deshabilitado={hydration >= 12} />
          </View>
          <Texto variante="secundario">Mantenerte hidratado ayuda a tu concentración y energía diaria.</Texto>

          <View style={[styles.bienestar, { backgroundColor: p.colores.verde.suave }]} accessible accessibilityLabel={`Mi peso: ${peso} kilos`}>
            <IconoCuadro nombre="scale" color="verde" />
            <View style={{ flex: 1 }}>
              <Texto variante="cuerpoFuerte">Mi peso</Texto>
              <Texto variante="titulo2" colorSeccion="verde">{peso} kg</Texto>
            </View>
          </View>
          <View style={styles.botonesPar}>
            <Boton variante="secundario" color="verde" texto="Bajar 1 kg" icono="remove" etiqueta="Bajar un kilo a mi peso" onPress={() => cambiarPeso(-1)} style={styles.botonMitad} anchoCompleto={false} />
            <Boton variante="secundario" color="verde" texto="Subir 1 kg" icono="add" etiqueta="Subir un kilo a mi peso" onPress={() => cambiarPeso(1)} style={styles.botonMitad} anchoCompleto={false} />
          </View>
        </Tarjeta>

        {/* Consejo del día */}
        <Tarjeta tono="seccion" icono="bulb" color="naranja" titulo="Consejo de bienestar">
          <Texto>{dailyTip}</Texto>
        </Tarjeta>
      </Cuadricula>

      <Boton
        variante="secundario"
        texto="Cerrar sesión"
        icono="log-out-outline"
        hint="Te pedirá confirmar antes de salir"
        onPress={cerrarSesion}
        anchoCompleto={esTelefono}
        style={!esTelefono ? styles.botonSalir : undefined}
      />
    </Pantalla>
  );
}

// "RUTINA SUAVE MATUTINA" → "Rutina suave matutina" (las mayúsculas sostenidas se leen peor)
function tituloLegible(titulo: string) {
  const t = (titulo || '').toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const styles = StyleSheet.create({
  saludo: { gap: 4, paddingTop: espacio.xs },
  plan: { gap: espacio.m },
  planFila: { flexDirection: 'row', alignItems: 'flex-start' },
  planColumna: { gap: espacio.s, minWidth: 0 },
  flex1: { flex: 1 },
  planLista: { borderRadius: radio, padding: espacio.s },
  nivel: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, padding: espacio.s, borderRadius: radio },
  hecho: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, padding: espacio.s, borderRadius: radio, borderWidth: 2, minHeight: tactil.botonPrincipal },
  dias: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dia: { flexGrow: 1, minWidth: 36, alignItems: 'center', paddingVertical: espacio.xs, borderRadius: 12, borderWidth: 1 },
  barra: { height: 18, borderRadius: 9, borderWidth: 1, overflow: 'hidden' },
  barraRelleno: { height: '100%' },
  cifras: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion },
  cifra: { flexGrow: 1, flexBasis: 90, alignItems: 'center', padding: espacio.s, borderRadius: radio },
  seccion: { marginTop: espacio.s },
  bienestar: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, padding: espacio.s, borderRadius: radio },
  botonesPar: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion },
  botonMitad: { flexGrow: 1, flexBasis: 140 },
  botonSalir: { alignSelf: 'flex-start', minWidth: 280 },
  filasDobles: { flexDirection: 'row', flexWrap: 'wrap', columnGap: espacio.l },
  mitad: { flexGrow: 1, flexBasis: 320 },
});
