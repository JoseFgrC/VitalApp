import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radio, tactil, espacio, icono } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import Texto from './Texto';

type Props<T extends string> = {
  etiqueta: string;
  opciones: { valor: T; texto: string }[];
  valor: T;
  onCambiar: (valor: T) => void;
};

// Lista de opciones (elegir una) en vertical: cada opción ocupa todo el ancho (≥ 60 px),
// así ningún texto se corta. La elegida lleva ícono ✓, borde grueso y fondo.
export default function Opciones<T extends string>({ etiqueta, opciones, valor, onCambiar }: Props<T>) {
  const { paleta: p } = useTheme();
  return (
    <View style={styles.contenedor}>
      <Texto variante="etiqueta">{etiqueta}</Texto>
      <View style={styles.lista} accessibilityRole="radiogroup" accessibilityLabel={etiqueta}>
        {opciones.map((o) => {
          const elegida = o.valor === valor;
          return (
            <Pressable
              key={o.valor}
              onPress={() => onCambiar(o.valor)}
              accessibilityRole="radio"
              accessibilityLabel={o.texto}
              accessibilityState={{ checked: elegida, selected: elegida }}
              style={({ pressed }) => [
                styles.opcion,
                { borderColor: elegida ? p.acento : p.bordeControl, backgroundColor: elegida ? p.acentoSuave : p.fondoSecundario },
                elegida && styles.elegida,
                pressed && !elegida && { backgroundColor: p.fondoTerciario },
              ]}
            >
              <Ionicons
                name={elegida ? 'radio-button-on' : 'radio-button-off'}
                size={icono.normal}
                color={elegida ? p.acentoTexto : p.textoSecundario}
              />
              <Texto variante="cuerpoFuerte" color={elegida ? 'textoSobreAcentoSuave' : 'texto'} style={{ flex: 1 }}>{o.texto}</Texto>
              {elegida && <Ionicons name="checkmark" size={icono.normal} color={p.acentoTexto} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: 6 },
  lista: { gap: tactil.separacion },
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.s - 4,
    minHeight: tactil.minimo,
    paddingHorizontal: espacio.s,
    paddingVertical: espacio.xs,
    borderRadius: radio,
    borderWidth: 2,
  },
  elegida: { borderWidth: 3 },
});
