import React from 'react';
import { View, StyleSheet, type ViewProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { radioTarjeta, espacio, sombra, type ColorSistema } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import IconoCuadro from './IconoCuadro';
import Texto from './Texto';

type Tono = 'normal' | 'aviso' | 'alerta' | 'acento' | 'exito' | 'seccion' | 'degradado';

type Props = ViewProps & {
  /** aviso = precaución · alerta = roja (solo señales de alarma) · seccion = fondo suave del color
   *  de la sección · degradado = degradado suave de rutina (tarjeta «Tu plan de hoy») */
  tono?: Tono;
  /** Color de la sección: tiñe el cuadrito del ícono y, con tono «seccion», el fondo */
  color?: ColorSistema;
  /** Encabezado opcional: cuadrito de ícono de color + título */
  icono?: keyof typeof Ionicons.glyphMap;
  titulo?: string;
  /** Texto pequeño a la derecha del título (por ejemplo «1 de 3») */
  extra?: string;
};

// Tarjeta con un solo propósito: esquinas de 22 px, relleno de 24 px y sombra suave
// (en oscuro, borde). Los tonos de color siempre llevan además un borde o un título.
export default function Tarjeta({ tono = 'normal', color, icono, titulo, extra, style, children, ...resto }: Props) {
  const { paleta: p } = useTheme();
  const c = color ? p.colores[color] : null;
  const colores: Record<Exclude<Tono, 'degradado'>, { fondo: string; borde: string; ancho: number }> = {
    normal: { fondo: p.fondoSecundario, borde: p.borde, ancho: p.esOscuro ? 1 : 0 },
    aviso: { fondo: p.aviso, borde: p.avisoBorde, ancho: 2 },
    alerta: { fondo: p.peligroSuave, borde: p.peligro, ancho: 2 },
    acento: { fondo: p.acentoSuave, borde: p.acento, ancho: 2 },
    exito: { fondo: p.exitoSuave, borde: p.exito, ancho: 2 },
    seccion: { fondo: c ? c.suave : p.fondoSecundario, borde: c ? c.base : p.borde, ancho: p.esOscuro ? 1 : 0 },
  };

  const encabezado = titulo ? (
    <View style={styles.encabezado}>
      {icono && color ? <IconoCuadro nombre={icono} color={color} /> : null}
      <Texto variante="titulo2" style={{ flex: 1 }} color={tono === 'degradado' ? 'textoDegradado' : undefined}>{titulo}</Texto>
      {extra ? <Texto variante="etiqueta" colorSeccion={tono === 'degradado' ? undefined : color} color={tono === 'degradado' ? 'textoDegradado' : undefined}>{extra}</Texto> : null}
    </View>
  ) : null;

  if (tono === 'degradado') {
    return (
      <View {...resto} style={[styles.base, styles.sinRelleno, sombra(p.esOscuro), style]}>
        <LinearGradient colors={p.degradadoRutina} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.degradado}>
          {encabezado}
          {children}
        </LinearGradient>
      </View>
    );
  }

  const t = colores[tono];
  return (
    <View
      {...resto}
      style={[
        styles.base,
        { backgroundColor: t.fondo, borderColor: t.borde, borderWidth: t.ancho },
        (tono === 'normal' || tono === 'seccion') && sombra(p.esOscuro),
        style,
      ]}
    >
      {encabezado}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radioTarjeta, padding: espacio.m, gap: espacio.s },
  sinRelleno: { padding: 0, overflow: 'hidden' },
  degradado: { flexGrow: 1, padding: espacio.m, gap: espacio.s, borderRadius: radioTarjeta },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: espacio.s - 4, flexWrap: 'wrap' },
});
