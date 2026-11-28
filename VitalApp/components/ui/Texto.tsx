import React from 'react';
import { Text, type TextProps } from 'react-native';
import { type VarianteTexto, type Paleta, type ColorSistema } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import { useDisposicion } from '../../hooks/useDisposicion';

type ColorTexto = Extract<keyof Paleta,
  'texto' | 'textoSecundario' | 'acentoTexto' | 'peligroTexto' | 'exitoTexto' | 'avisoTexto'
  | 'sobreAcento' | 'sobrePeligro' | 'sobreExito' | 'textoSobreAcentoSuave' | 'textoDegradado'>;

type Props = TextProps & {
  variante?: VarianteTexto;
  color?: ColorTexto;
  /** Texto del color de una sección (≥ 7:1 sobre fondo, tarjeta y fondo suave de la sección) */
  colorSeccion?: ColorSistema;
  /** Color directo (solo para texto blanco sobre paneles de color ya verificados) */
  colorDirecto?: string;
  centrado?: boolean;
};

const TITULOS: VarianteTexto[] = ['tituloGrande', 'titulo1', 'titulo2', 'titulo3'];

// Texto con la escala tipográfica del sistema de diseño: 20 px de cuerpo en teléfono y
// tableta, 22 px en computadora. Los títulos se anuncian como encabezados a VoiceOver/TalkBack.
// El tamaño de letra del sistema se respeta siempre (allowFontScaling).
export default function Texto({ variante = 'cuerpo', color, colorSeccion, colorDirecto, centrado, style, ...resto }: Props) {
  const { paleta } = useTheme();
  const { tipografia } = useDisposicion();
  const colorFinal = colorDirecto
    ?? (colorSeccion ? paleta.colores[colorSeccion].texto : paleta[color ?? (variante === 'secundario' ? 'textoSecundario' : 'texto')]);
  return (
    <Text
      accessibilityRole={TITULOS.includes(variante) ? 'header' : undefined}
      allowFontScaling
      {...resto}
      style={[tipografia[variante], { color: colorFinal as string }, centrado && { textAlign: 'center' }, style]}
    />
  );
}
