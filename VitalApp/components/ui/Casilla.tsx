import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radio, tactil, espacio } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import Texto from './Texto';

type Props = {
  texto: string;
  marcada: boolean;
  onCambiar: () => void;
  hint?: string;
};

// Casilla para marcar: toda la fila es tocable (≥ 60 px). Marcada se ve con ícono ✓,
// borde de acento y fondo; desmarcada, con un cuadro vacío.
export default function Casilla({ texto, marcada, onCambiar, hint }: Props) {
  const { paleta: p } = useTheme();
  return (
    <Pressable
      onPress={onCambiar}
      accessibilityRole="checkbox"
      accessibilityLabel={texto}
      accessibilityHint={hint}
      accessibilityState={{ checked: marcada }}
      style={({ pressed }) => [
        styles.fila,
        { backgroundColor: marcada ? p.acentoSuave : p.fondoSecundario, borderColor: marcada ? p.acento : p.bordeControl },
        pressed && { opacity: 0.85 },
      ]}
    >
      <Ionicons name={marcada ? 'checkbox' : 'square-outline'} size={36} color={marcada ? p.acentoTexto : p.textoSecundario} />
      <Texto variante="cuerpoFuerte" color={marcada ? 'textoSobreAcentoSuave' : 'texto'} style={{ flex: 1 }}>{texto}</Texto>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.s,
    minHeight: tactil.minimo + 12,
    padding: espacio.s,
    borderRadius: radio,
    borderWidth: 2,
  },
});
