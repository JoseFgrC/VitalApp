import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radio, tactil, espacio, icono as tamIcono, type ColorSistema } from '../../constants/theme';
import IconoCuadro from './IconoCuadro';
import { useTheme } from '../../hooks/useTheme';
import Texto from './Texto';

type Props = {
  titulo: string;
  detalle?: string;
  icono?: keyof typeof Ionicons.glyphMap;
  /** Color del cuadrito del ícono (estilo Configuración) */
  color?: ColorSistema;
  valor: boolean;
  onCambiar: (valor: boolean) => void;
};

// Fila con interruptor: toda la fila (≥ 60 px) se puede tocar y el estado se escribe con
// palabras («Activado» / «Desactivado»), no solo con el color del interruptor.
export default function Interruptor({ titulo, detalle, icono, color, valor, onCambiar }: Props) {
  const { paleta: p } = useTheme();
  return (
    <Pressable
      onPress={() => onCambiar(!valor)}
      accessibilityRole="switch"
      accessibilityLabel={titulo}
      accessibilityHint={detalle}
      accessibilityState={{ checked: valor }}
      style={({ pressed }) => [styles.fila, pressed && { backgroundColor: p.fondoTerciario }]}
    >
      {icono ? (color ? <IconoCuadro nombre={icono} color={color} /> : <Ionicons name={icono} size={tamIcono.normal} color={p.acentoTexto} />) : null}
      <View style={{ flex: 1 }}>
        <Texto variante="cuerpoFuerte">{titulo}</Texto>
        {detalle ? <Texto variante="secundario">{detalle}</Texto> : null}
        <Texto variante="etiqueta" color={valor ? 'exitoTexto' : 'textoSecundario'}>{valor ? 'Activado' : 'Desactivado'}</Texto>
      </View>
      {/* Interruptor dibujado (decorativo): toda la fila es el control; así no queda un
          segundo elemento enfocable ni una casilla oculta del navegador */}
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={[styles.pista, { backgroundColor: valor ? p.acento : p.fondoTerciario, borderColor: valor ? p.acento : p.bordeControl }]}
      >
        <View style={[styles.perilla, { alignSelf: valor ? 'flex-end' : 'flex-start', borderColor: valor ? p.acento : p.bordeControl }]} />
      </View>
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
    borderRadius: radio,
  },
  pista: { width: 64, height: 36, borderRadius: 18, borderWidth: 2, padding: 2, justifyContent: 'center' },
  perilla: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1 },
});
