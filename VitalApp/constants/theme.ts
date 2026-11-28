// ╔══════════════════════════════════════════════════════════════════════════╗
// ║  VitalApp — Sistema de diseño v2 (única fuente de colores, letra y medidas)║
// ╚══════════════════════════════════════════════════════════════════════════╝
// Inspirado en las apps de Apple que siguen las Human Interface Guidelines (Salud, Fitness,
// Configuración): colores del sistema por sección, profundidad moderada y jerarquía clara,
// ajustado para personas de 60 años o más:
//   • Letra del sistema (San Francisco en iOS, Roboto en Android, system-ui en web).
//   • Cuerpo de 20 px (22 px en computadora), títulos de 34 px (44 px en computadora), mínimo 18 px.
//   • Contraste: texto principal ≥ 7:1, secundario y texto sobre botones de color ≥ 4.5:1,
//     gráficos (anillos, barras) ≥ 3:1. Las cifras están anotadas junto a cada color.
//   • Áreas táctiles ≥ 60 × 60 px con ≥ 12 px de separación.
//   • El rojo de los botones solo se usa para DETENER y alertas.
import { Platform, type TextStyle } from 'react-native';

// ── Colores del sistema (tipo iOS) ───────────────────────────────────────────
export type ColorSistema = 'azul' | 'verde' | 'naranja' | 'rosa' | 'morado' | 'turquesa' | 'rojo';

export interface TonoColor {
  /** Color vivo para gráficos (anillos, barras, puntos) — ≥ 3:1 sobre tarjeta y fondo */
  base: string;
  /** Relleno de botones y cuadritos de ícono con texto/ícono blanco — blanco ≥ 5.4:1 */
  fuerte: string;
  /** Fondo pastel de tarjetas de la sección — texto principal ≥ 14:1 encima */
  suave: string;
  /** El color usado como texto (títulos de sección, cifras) — ≥ 7:1 sobre fondo, tarjeta y suave */
  texto: string;
  /** Degradado profundo para paneles con texto blanco — blanco ≥ 7:1 en ambos extremos */
  profundo: [string, string];
}

const COLORES_CLAROS: Record<ColorSistema, TonoColor> = {
  azul:     { base: '#007AFF', fuerte: '#0055D4', suave: '#E3EEFF', texto: '#003E9C', profundo: ['#0046B8', '#002B70'] },
  verde:    { base: '#248A3D', fuerte: '#1B7A35', suave: '#E1F6E6', texto: '#14592A', profundo: ['#145F2B', '#0C4520'] },
  naranja:  { base: '#C76A00', fuerte: '#B34700', suave: '#FFEFD9', texto: '#7A3300', profundo: ['#8F3C00', '#5C2600'] },
  rosa:     { base: '#FF2D55', fuerte: '#C2163F', suave: '#FFE3E9', texto: '#8A0F2D', profundo: ['#A3123A', '#6B0A25'] },
  morado:   { base: '#AF52DE', fuerte: '#7E3BAA', suave: '#F3E6FA', texto: '#5A2380', profundo: ['#6A2D96', '#45185F'] },
  turquesa: { base: '#0E88A0', fuerte: '#00708A', suave: '#DFF4F8', texto: '#004E61', profundo: ['#005C73', '#003947'] },
  rojo:     { base: '#FF3B30', fuerte: '#C4150B', suave: '#FFE5E3', texto: '#8E1008', profundo: ['#A3120A', '#6B0905'] },
};

const COLORES_OSCUROS: Record<ColorSistema, TonoColor> = {
  azul:     { base: '#0A84FF', fuerte: '#0058D6', suave: '#0E2547', texto: '#8EC3FF', profundo: ['#0046B8', '#002B70'] },
  verde:    { base: '#30D158', fuerte: '#1B7A35', suave: '#0F2E1A', texto: '#7DE39A', profundo: ['#145F2B', '#0C4520'] },
  naranja:  { base: '#FF9F0A', fuerte: '#B34700', suave: '#3A2410', texto: '#FFC680', profundo: ['#8F3C00', '#5C2600'] },
  rosa:     { base: '#FF375F', fuerte: '#C2163F', suave: '#3D1220', texto: '#FF9EB3', profundo: ['#A3123A', '#6B0A25'] },
  morado:   { base: '#BF5AF2', fuerte: '#7E3BAA', suave: '#2C1739', texto: '#DDA8F7', profundo: ['#6A2D96', '#45185F'] },
  turquesa: { base: '#40C8E0', fuerte: '#00708A', suave: '#0C2D35', texto: '#86DFEE', profundo: ['#005C73', '#003947'] },
  rojo:     { base: '#FF453A', fuerte: '#C4150B', suave: '#3E1311', texto: '#FF9E98', profundo: ['#A3120A', '#6B0905'] },
};

/** Color de cada sección de la app */
export const SECCION = {
  rutina: 'verde',
  progreso: 'naranja',
  progreso2: 'rosa',
  salud: 'rojo',
  salud2: 'rosa',
  cuidador: 'morado',
  recordatorios: 'turquesa',
  perfil: 'azul',
  admin: 'azul',
} as const satisfies Record<string, ColorSistema>;

// ── Colores semánticos ────────────────────────────────────────────────────────
export interface Paleta {
  /** Fondo de la pantalla (gris agrupado de iOS en claro, negro en oscuro) */
  fondo: string;
  /** Fondo de tarjetas, barras y diálogos */
  fondoSecundario: string;
  /** Fondo de campos y bloques destacados dentro de una tarjeta */
  fondoTerciario: string;
  /** Texto principal — ≥ 15:1 */
  texto: string;
  /** Texto secundario — ≥ 6.2:1 en claro y ≥ 8.2:1 en oscuro */
  textoSecundario: string;
  /** Acento general (azul): botones principales y enlaces */
  acento: string;
  /** Texto e íconos sobre `acento` — 6.5:1 / 6.2:1 */
  sobreAcento: string;
  /** Acento como texto — ≥ 8.2:1 */
  acentoTexto: string;
  acentoSuave: string;
  /** Texto sobre `acentoSuave` — ≥ 8.2:1 */
  textoSobreAcentoSuave: string;
  /** Rojo: SOLO para DETENER y alertas de salud */
  peligro: string;
  /** Texto sobre `peligro` — 6.1:1 */
  sobrePeligro: string;
  /** Rojo como texto (errores) — ≥ 7.8:1 */
  peligroTexto: string;
  peligroSuave: string;
  /** Verde: logros y confirmaciones */
  exito: string;
  sobreExito: string;
  exitoTexto: string;
  exitoSuave: string;
  /** Precaución (naranja suave, no es error) */
  aviso: string;
  avisoTexto: string;
  avisoBorde: string;
  /** Separadores y bordes decorativos */
  borde: string;
  /** Borde de controles — ≥ 3:1 (WCAG 1.4.11) */
  bordeControl: string;
  /** Capa detrás de un diálogo */
  velo: string;
  /** Barras translúcidas (con desenfoque en web) y su respaldo sólido */
  barraTranslucida: string;
  /** Degradado suave de la tarjeta «Tu plan de hoy» y su texto (≥ 9.7:1 en todo el degradado) */
  degradadoRutina: [string, string];
  textoDegradado: string;
  /** Colores del sistema por nombre */
  colores: Record<ColorSistema, TonoColor>;
  esOscuro: boolean;
}

export const paletaClara: Paleta = {
  fondo: '#F2F2F7',
  fondoSecundario: '#FFFFFF',
  fondoTerciario: '#EBEBF0',
  texto: '#111827',
  textoSecundario: '#4B5563',
  acento: COLORES_CLAROS.azul.fuerte,
  sobreAcento: '#FFFFFF',
  acentoTexto: COLORES_CLAROS.azul.texto,
  acentoSuave: COLORES_CLAROS.azul.suave,
  textoSobreAcentoSuave: COLORES_CLAROS.azul.texto,
  peligro: COLORES_CLAROS.rojo.fuerte,
  sobrePeligro: '#FFFFFF',
  peligroTexto: COLORES_CLAROS.rojo.texto,
  peligroSuave: COLORES_CLAROS.rojo.suave,
  exito: COLORES_CLAROS.verde.fuerte,
  sobreExito: '#FFFFFF',
  exitoTexto: COLORES_CLAROS.verde.texto,
  exitoSuave: COLORES_CLAROS.verde.suave,
  aviso: COLORES_CLAROS.naranja.suave,
  avisoTexto: COLORES_CLAROS.naranja.texto,
  avisoBorde: COLORES_CLAROS.naranja.fuerte,
  borde: '#D1D1D6',
  bordeControl: '#6B7280',
  velo: 'rgba(17, 24, 39, 0.6)',
  barraTranslucida: 'rgba(249, 249, 251, 0.92)',
  degradadoRutina: ['#E6F7EC', '#C8EED5'],
  textoDegradado: '#0B3D1E',
  colores: COLORES_CLAROS,
  esOscuro: false,
};

export const paletaOscura: Paleta = {
  fondo: '#000000',
  fondoSecundario: '#1C1C1E',
  fondoTerciario: '#2C2C2E',
  texto: '#F5F5F7',
  textoSecundario: '#C7C7CC',
  acento: COLORES_OSCUROS.azul.fuerte,
  sobreAcento: '#FFFFFF',
  acentoTexto: COLORES_OSCUROS.azul.texto,
  acentoSuave: COLORES_OSCUROS.azul.suave,
  textoSobreAcentoSuave: '#FFFFFF',
  peligro: COLORES_OSCUROS.rojo.fuerte,
  sobrePeligro: '#FFFFFF',
  peligroTexto: COLORES_OSCUROS.rojo.texto,
  peligroSuave: COLORES_OSCUROS.rojo.suave,
  exito: COLORES_OSCUROS.verde.fuerte,
  sobreExito: '#FFFFFF',
  exitoTexto: COLORES_OSCUROS.verde.texto,
  exitoSuave: COLORES_OSCUROS.verde.suave,
  aviso: COLORES_OSCUROS.naranja.suave,
  avisoTexto: COLORES_OSCUROS.naranja.texto,
  avisoBorde: COLORES_OSCUROS.naranja.base,
  borde: '#38383A',
  bordeControl: '#8E8E93',
  velo: 'rgba(0, 0, 0, 0.72)',
  barraTranslucida: 'rgba(28, 28, 30, 0.92)',
  degradadoRutina: ['#0E3320', '#14472C'],
  textoDegradado: '#E9FBEF',
  colores: COLORES_OSCUROS,
  esOscuro: true,
};

export const paletaDe = (oscuro: boolean): Paleta => (oscuro ? paletaOscura : paletaClara);

// ── Tamaños de pantalla ──────────────────────────────────────────────────────
export type TipoPantalla = 'telefono' | 'tableta' | 'escritorio';
/** Teléfono < 600 px ≤ tableta ≤ 1024 px < computadora */
export const PUNTOS_DE_CORTE = { tableta: 600, escritorio: 1025 } as const;
export const tipoPantalla = (ancho: number): TipoPantalla =>
  ancho >= PUNTOS_DE_CORTE.escritorio ? 'escritorio' : ancho >= PUNTOS_DE_CORTE.tableta ? 'tableta' : 'telefono';

// ── Tipografía (escala tipo Dynamic Type) ────────────────────────────────────
// En iOS y Android no se fija fontFamily: así se usa la letra del sistema y el tamaño de letra
// del teléfono se aplica solo (allowFontScaling). Para que nada se corte al crecer: minHeight
// (nunca height) en contenedores con texto y sin limitar numberOfLines en datos importantes.
export const familia = Platform.select({
  web: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  default: undefined,
});

const estilo = (fontSize: number, lineHeight: number, fontWeight: TextStyle['fontWeight']): TextStyle => ({
  fontSize, lineHeight, fontWeight, ...(familia ? { fontFamily: familia } : null),
});

/** Teléfono y tableta: cuerpo de 20 px y títulos grandes de 34 px */
export const tipografia = {
  tituloGrande: estilo(34, 41, '800'),
  titulo1: estilo(28, 34, '800'),
  titulo2: estilo(24, 30, '700'),
  titulo3: estilo(22, 28, '700'),
  cuerpo: estilo(20, 28, '400'),
  cuerpoFuerte: estilo(20, 28, '600'),
  boton: estilo(20, 26, '700'),
  secundario: estilo(18, 26, '400'),
  etiqueta: estilo(18, 24, '600'),
  cifra: estilo(40, 46, '800'),
} as const;

/** Computadora: cuerpo de 22 px y títulos grandes de 44 px */
export const tipografiaEscritorio: typeof tipografia = {
  tituloGrande: estilo(44, 52, '800'),
  titulo1: estilo(34, 41, '800'),
  titulo2: estilo(28, 34, '700'),
  titulo3: estilo(24, 30, '700'),
  cuerpo: estilo(22, 30, '400'),
  cuerpoFuerte: estilo(22, 30, '600'),
  boton: estilo(22, 28, '700'),
  secundario: estilo(20, 28, '400'),
  etiqueta: estilo(20, 26, '600'),
  cifra: estilo(48, 56, '800'),
};

export const tipografiaPara = (tipo: TipoPantalla) => (tipo === 'escritorio' ? tipografiaEscritorio : tipografia);

export type VarianteTexto = keyof typeof tipografia;

/** Tamaño mínimo de letra permitido en la app */
export const LETRA_MINIMA = 18;

// ── Espaciado (múltiplos de 8) ────────────────────────────────────────────────
export const espacio = { xs: 8, s: 16, m: 24, l: 32, xl: 40, xxl: 48 } as const;

/** Margen lateral del contenido según el tamaño de pantalla */
export const margenPara = (tipo: TipoPantalla) => (tipo === 'escritorio' ? espacio.xl : tipo === 'tableta' ? espacio.m : espacio.s + 4);

// ── Esquinas (una medida para tarjetas y botones; los avatares e íconos son aparte) ──
export const radio = 16;
/** Esquinas de las tarjetas grandes (como las de Salud y Fitness) */
export const radioTarjeta = 22;

// ── Áreas táctiles ────────────────────────────────────────────────────────────
// Apple pide 44 pt como mínimo; para personas mayores se usa más.
export const tactil = {
  minimo: 60,
  separacion: 12,
  botonPrincipal: 64,
  botonReproductor: 72,
} as const;

// ── Íconos (siempre acompañados de texto) ────────────────────────────────────
export const icono = { normal: 28, grande: 32 } as const;
/** Lado del cuadrito de color que contiene un ícono (como en Configuración) */
export const CUADRO_ICONO = 44;

// ── Barras de navegación ─────────────────────────────────────────────────────
/** Alto de la barra inferior sin el área segura; las pantallas reservan este espacio */
export const ALTO_BARRA_INFERIOR = 92;
/** Ancho de la barra lateral en computadora */
export const ANCHO_BARRA_LATERAL = 300;
/** Anchos máximos del contenido en computadora según el tipo de pantalla:
 *  pequeño (login y registro), normal (formularios y listas), reproductor (video de 960 px)
 *  y grande (cuadrículas) */
export const ANCHOS = { pequeno: 480, normal: 760, reproductor: 960, grande: 1400 } as const;
export type AnchoPantalla = keyof typeof ANCHOS;
/** Ancho máximo del contenido en pantallas muy anchas */
export const ANCHO_MAXIMO_CONTENIDO = ANCHOS.grande;
/** Ancho máximo de formularios y textos largos (líneas de lectura cómodas) */
export const ANCHO_LECTURA = ANCHOS.normal;
/** Ancho máximo del video del reproductor */
export const ANCHO_VIDEO = 960;

// ── Sombras suaves (en oscuro se usa borde) ──────────────────────────────────
export const sombra = (oscuro: boolean) =>
  oscuro
    ? {}
    : Platform.select({
        web: { boxShadow: '0 1px 2px rgba(17, 24, 39, 0.06), 0 6px 20px rgba(17, 24, 39, 0.07)' } as object,
        ios: { shadowColor: '#111827', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12 },
        default: { elevation: 3 },
      });

// ── Compatibilidad con los componentes de la plantilla de Expo ───────────────
export const Colors = {
  light: {
    text: paletaClara.texto,
    background: paletaClara.fondo,
    tint: paletaClara.acento,
    icon: paletaClara.textoSecundario,
    tabIconDefault: paletaClara.textoSecundario,
    tabIconSelected: paletaClara.acento,
  },
  dark: {
    text: paletaOscura.texto,
    background: paletaOscura.fondo,
    tint: paletaOscura.acentoTexto,
    icon: paletaOscura.textoSecundario,
    tabIconDefault: paletaOscura.textoSecundario,
    tabIconSelected: paletaOscura.acentoTexto,
  },
};

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
  web: {
    sans: familia as string,
    serif: "Georgia, 'Times New Roman', serif",
    rounded: familia as string,
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
