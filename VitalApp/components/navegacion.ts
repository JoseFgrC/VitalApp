import type { Ionicons } from '@expo/vector-icons';
import type { ColorSistema } from '../constants/theme';

// Las 5 secciones de la navegación principal (barra inferior en teléfono y tableta,
// barra lateral en computadora). Las rutas no cambian; cada sección tiene su color.
export const SECCIONES_NAVEGACION: {
  nombre: string;
  ruta: string;
  icono: keyof typeof Ionicons.glyphMap;
  color: ColorSistema;
  /** Ancho de la palabra más larga a 18 px (para repartir la barra inferior sin cortar) */
  palabra: number;
}[] = [
  { nombre: 'Inicio', ruta: '/home', icono: 'home', color: 'turquesa', palabra: 50 },
  { nombre: 'Ejercicios', ruta: '/ejercicios', icono: 'barbell', color: 'verde', palabra: 84 },
  { nombre: 'Mi progreso', ruta: '/estadisticas', icono: 'stats-chart', color: 'naranja', palabra: 80 },
  { nombre: 'Mi salud', ruta: '/enfermedades', icono: 'heart', color: 'rosa', palabra: 50 },
  { nombre: 'Perfil', ruta: '/perfil', icono: 'person', color: 'azul', palabra: 48 },
];

/** Desenfoque de las barras translúcidas (solo web; donde no exista queda el fondo casi sólido) */
export const DESENFOQUE_WEB = { backdropFilter: 'saturate(180%) blur(20px)', WebkitBackdropFilter: 'saturate(180%) blur(20px)' } as object;
