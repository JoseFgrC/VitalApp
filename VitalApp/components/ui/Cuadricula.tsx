import React, { useState } from 'react';
import { View, StyleSheet, type ViewStyle } from 'react-native';
import { espacio } from '../../constants/theme';
import { useDisposicion } from '../../hooks/useDisposicion';

type CeldaProps = {
  children: React.ReactNode;
  /** Ocupa todo el ancho de la cuadrícula */
  completo?: boolean;
  /** Ocupa dos columnas (si hay tres) */
  doble?: boolean;
};

/** Celda de la cuadrícula: envuelve una tarjeta para indicar cuánto ancho ocupa */
export function Celda({ children }: CeldaProps) {
  return <>{children}</>;
}

type Props = {
  children: React.ReactNode;
  /** Fuerza un número máximo de columnas (por omisión: 1 teléfono, 2 tableta, 2–3 computadora) */
  maxColumnas?: number;
  style?: ViewStyle;
};

// Cuadrícula responsive de tarjetas. Las tarjetas de una misma fila se estiran a la misma
// altura. El orden de lectura (VoiceOver/TalkBack y teclado) es el del código: fila por fila.
export default function Cuadricula({ children, maxColumnas, style }: Props) {
  const { columnas: porPantalla } = useDisposicion();
  const columnas = Math.max(1, Math.min(porPantalla, maxColumnas ?? porPantalla));
  const [ancho, setAncho] = useState(0);
  const gap = espacio.m;
  const anchoColumna = ancho > 0 ? (ancho - gap * (columnas - 1)) / columnas : 0;

  const hijos = React.Children.toArray(children).filter(Boolean) as React.ReactElement<any>[];
  return (
    <View style={[styles.fila, { gap }, style]} onLayout={(e) => setAncho(e.nativeEvent.layout.width)}>
      {hijos.map((hijo, i) => {
        const esCelda = hijo.type === Celda;
        const completo = columnas === 1 || (esCelda && hijo.props.completo);
        const doble = !completo && esCelda && hijo.props.doble && columnas >= 3;
        const contenido = esCelda ? hijo.props.children : hijo;
        const w = completo || anchoColumna === 0 ? '100%' : doble ? anchoColumna * 2 + gap : anchoColumna;
        return (
          <View key={hijo.key ?? i} style={[styles.celda, { width: w as any }]}>
            {React.Children.map(contenido, (c: any) =>
              React.isValidElement(c) ? React.cloneElement(c as React.ReactElement<any>, { style: [(c.props as any).style, styles.estirar] }) : c)}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch' },
  celda: { flexDirection: 'column' },
  estirar: { flexGrow: 1 },
});
