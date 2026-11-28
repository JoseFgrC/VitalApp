import React from 'react';
import { View, StyleSheet, type ViewStyle } from 'react-native';
import { radioTarjeta, espacio, sombra } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import Texto from './Texto';

type Props = {
  /** Título de la sección, arriba del grupo (como en Configuración) */
  titulo?: string;
  /** Nota explicativa debajo del grupo */
  pie?: string;
  children: React.ReactNode;
  style?: ViewStyle;
};

// Lista agrupada estilo Configuración de iPhone: título de sección arriba, filas dentro de
// una tarjeta con separadores finos, y una nota opcional al pie.
export default function Grupo({ titulo, pie, children, style }: Props) {
  const { paleta: p } = useTheme();
  const filas = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[styles.contenedor, style]}>
      {titulo ? <Texto variante="etiqueta" color="textoSecundario" accessibilityRole="header" style={styles.titulo}>{titulo}</Texto> : null}
      <View style={[styles.caja, { backgroundColor: p.fondoSecundario, borderColor: p.borde, borderWidth: p.esOscuro ? 1 : 0 }, sombra(p.esOscuro)]}>
        {filas.map((fila, i) => (
          <React.Fragment key={i}>
            {i > 0 ? <View style={[styles.separador, { backgroundColor: p.borde }]} /> : null}
            {fila}
          </React.Fragment>
        ))}
      </View>
      {pie ? <Texto variante="secundario" style={styles.titulo}>{pie}</Texto> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: espacio.xs },
  titulo: { paddingHorizontal: espacio.s },
  caja: { borderRadius: radioTarjeta, paddingHorizontal: espacio.s, paddingVertical: 2 },
  separador: { height: 1, marginLeft: 44 + espacio.s },
});
