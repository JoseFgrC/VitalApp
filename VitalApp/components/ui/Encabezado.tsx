import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { espacio, tactil, radio, icono } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import Texto from './Texto';

type Props = {
  titulo: string;
  subtitulo?: string;
  /** Si se da, aparece arriba un botón «Atrás» con texto (o el texto indicado) */
  onAtras?: () => void;
  textoAtras?: string;
  /** Acción opcional a la derecha de «Atrás» (siempre un botón con texto) */
  accion?: React.ReactNode;
};

// Encabezado de pantalla: botón «Atrás» visible con texto y título grande de 34 px.
export default function Encabezado({ titulo, subtitulo, onAtras, textoAtras = 'Atrás', accion }: Props) {
  const { paleta: p } = useTheme();
  return (
    <View style={styles.contenedor}>
      {(onAtras || accion) && (
        <View style={styles.fila}>
          {onAtras ? (
            <Pressable
              onPress={onAtras}
              accessibilityRole="button"
              accessibilityLabel={textoAtras}
              accessibilityHint="Regresa a la pantalla anterior"
              style={({ pressed }) => [styles.atras, pressed && { backgroundColor: p.fondoTerciario }]}
            >
              <Ionicons name="chevron-back" size={icono.normal} color={p.acentoTexto} />
              <Texto variante="cuerpoFuerte" color="acentoTexto">{textoAtras}</Texto>
            </Pressable>
          ) : <View />}
          {accion}
        </View>
      )}
      <Texto variante="tituloGrande">{titulo}</Texto>
      {subtitulo ? <Texto variante="secundario">{subtitulo}</Texto> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: espacio.xs, marginBottom: espacio.s },
  fila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: tactil.separacion, flexWrap: 'wrap' },
  atras: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: tactil.minimo,
    minWidth: tactil.minimo,
    paddingRight: espacio.s,
    paddingLeft: 4,
    marginLeft: -4,
    borderRadius: radio,
  },
});
