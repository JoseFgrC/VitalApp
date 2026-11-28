import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { espacio, tactil, radio, icono as tamIcono, type ColorSistema } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import IconoCuadro from './IconoCuadro';
import Texto from './Texto';

type Props = {
  titulo: string;
  /** Una o más líneas de detalle debajo del título */
  detalle?: string | React.ReactNode;
  icono?: keyof typeof Ionicons.glyphMap;
  /** Color del cuadrito del ícono (estilo Configuración). Sin color: ícono en círculo gris */
  color?: ColorSistema;
  /** Texto de valor a la derecha, antes de la flecha (por ejemplo «Activado») */
  valor?: string;
  onPress?: () => void;
  hint?: string;
  /** Marca de «hecho»: se muestra con ícono ✓ y la palabra en el detalle, no solo con color */
  hecho?: boolean;
  /** Etiqueta completa para lectores de pantalla (si no, título + detalle) */
  etiqueta?: string;
};

// Fila de lista tocable (≥ 60 px): cuadrito de ícono de color, título completo (sin cortar),
// detalle, valor y flecha. Sin onPress se muestra como fila informativa, sin flecha.
export default function FilaAccion({ titulo, detalle, icono, color, valor, onPress, hint, hecho, etiqueta }: Props) {
  const { paleta: p } = useTheme();
  const contenido = (
    <>
      {icono ? (
        hecho ? (
          <IconoCuadro nombre="checkmark" color="verde" />
        ) : color ? (
          <IconoCuadro nombre={icono} color={color} />
        ) : (
          <View style={[styles.icono, { backgroundColor: p.fondoTerciario }]}>
            <Ionicons name={icono} size={tamIcono.normal} color={p.acentoTexto} />
          </View>
        )
      ) : null}
      <View style={styles.textos}>
        <Texto variante="cuerpoFuerte">{titulo}</Texto>
        {typeof detalle === 'string' ? <Texto variante="secundario">{detalle}</Texto> : detalle}
      </View>
      {valor ? <Texto variante="secundario" style={styles.valor}>{valor}</Texto> : null}
      {onPress ? <Ionicons name="chevron-forward" size={tamIcono.normal} color={p.textoSecundario} /> : null}
    </>
  );
  const etiquetaFinal = etiqueta ?? [titulo, typeof detalle === 'string' ? detalle : '', valor ?? ''].filter(Boolean).join('. ');
  if (!onPress) {
    return <View style={styles.fila} accessible accessibilityLabel={etiquetaFinal}>{contenido}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiquetaFinal}
      accessibilityHint={hint}
      style={({ pressed }) => [styles.fila, pressed && { backgroundColor: p.fondoTerciario }]}
    >
      {contenido}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.s,
    minHeight: tactil.minimo + 12,
    paddingVertical: espacio.xs,
    paddingHorizontal: espacio.xs,
    marginHorizontal: -espacio.xs,
    // 12 px de separación entre filas tocables
    marginVertical: tactil.separacion / 2,
    borderRadius: radio,
  },
  icono: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textos: { flex: 1, gap: 2 },
  valor: { textAlign: 'right', flexShrink: 1, maxWidth: '40%' },
});
