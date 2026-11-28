import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radio, tactil, icono, type ColorSistema } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import Texto from './Texto';

type Props = {
  /** Pregunta a la que responden (se usa en la etiqueta para lectores de pantalla) */
  pregunta: string;
  valor: boolean | undefined;
  onCambiar: (valor: boolean) => void;
  /** Color de la sección para la opción elegida (por omisión, el azul de acento) */
  color?: ColorSistema;
};

// Par de opciones Sí / No (≥ 60 px). La opción elegida se distingue por fondo, ícono ✓,
// borde grueso y la palabra «Elegido» para lectores de pantalla: el color no es la única señal.
export default function SiNo({ pregunta, valor, onCambiar, color }: Props) {
  const { paleta: p } = useTheme();
  const relleno = color ? p.colores[color].fuerte : p.acento;
  return (
    <View style={styles.fila} accessibilityRole="radiogroup" accessibilityLabel={pregunta}>
      {[true, false].map((opcion) => {
        const elegido = valor === opcion;
        const texto = opcion ? 'Sí' : 'No';
        return (
          <Pressable
            key={texto}
            onPress={() => onCambiar(opcion)}
            accessibilityRole="radio"
            accessibilityLabel={texto}
            accessibilityHint={`Responde ${texto} a: ${pregunta}`}
            accessibilityState={{ checked: elegido, selected: elegido }}
            style={({ pressed }) => [
              styles.opcion,
              { borderColor: elegido ? relleno : p.bordeControl, backgroundColor: elegido ? relleno : p.fondoSecundario },
              elegido && styles.elegida,
              pressed && !elegido && { backgroundColor: p.fondoTerciario },
            ]}
          >
            {elegido && <Ionicons name="checkmark-circle" size={icono.normal} color={p.sobreAcento} />}
            <Texto variante="boton" color={elegido ? 'sobreAcento' : 'texto'}>{texto}</Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', gap: tactil.separacion },
  opcion: {
    flex: 1,
    minHeight: tactil.minimo,
    borderRadius: radio,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  elegida: { borderWidth: 3 },
});
