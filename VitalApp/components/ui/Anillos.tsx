import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { espacio, type ColorSistema } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import { useReducirMovimiento } from '../../hooks/useReducirMovimiento';
import { useDisposicion } from '../../hooks/useDisposicion';
import Texto from './Texto';

export type Anillo = {
  /** Valor actual y meta: el anillo se llena valor / meta (máximo una vuelta) */
  valor: number;
  meta: number;
  color: ColorSistema;
  /** Cifra que se escribe junto al anillo (por ejemplo «1 de 3») */
  cifra: string;
  /** Qué mide (por ejemplo «días con ejercicio esta semana») */
  texto: string;
};

// Anillos de actividad concéntricos (estilo Fitness). El color nunca es la única señal:
// cada anillo tiene al lado su cifra y su texto, con una marca del mismo color.
// Al aparecer se llenan en 0.7 s; con «Reducir movimiento» se dibujan llenos de inmediato.
export default function Anillos({ anillos }: { anillos: Anillo[] }) {
  const { paleta: p } = useTheme();
  const reducir = useReducirMovimiento();
  const { esEscritorio } = useDisposicion();
  const [avance, setAvance] = useState(reducir ? 1 : 0);

  useEffect(() => {
    if (reducir) { setAvance(1); return; }
    let cuadro = 0;
    const inicio = Date.now();
    const paso = () => {
      const t = Math.min(1, (Date.now() - inicio) / 700);
      setAvance(1 - (1 - t) ** 3);
      if (t < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [reducir]);

  const lado = esEscritorio ? 200 : 168;
  const grosor = esEscritorio ? 22 : 18;
  const separacion = 4;

  return (
    <View style={styles.contenedor}>
      <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Svg width={lado} height={lado}>
          {anillos.map((a, i) => {
            const r = lado / 2 - grosor / 2 - i * (grosor + separacion);
            if (r <= grosor / 2) return null;
            const circ = 2 * Math.PI * r;
            const fraccion = Math.max(0, Math.min(1, a.meta > 0 ? a.valor / a.meta : 0)) * avance;
            const c = p.colores[a.color];
            return (
              <React.Fragment key={i}>
                <Circle cx={lado / 2} cy={lado / 2} r={r} stroke={c.suave} strokeWidth={grosor} fill="none" />
                <Circle
                  cx={lado / 2} cy={lado / 2} r={r}
                  stroke={c.base} strokeWidth={grosor} fill="none" strokeLinecap="round"
                  strokeDasharray={`${circ}`} strokeDashoffset={circ * (1 - fraccion)}
                  rotation={-90} origin={`${lado / 2}, ${lado / 2}`}
                />
              </React.Fragment>
            );
          })}
        </Svg>
      </View>
      <View style={styles.leyenda}>
        {anillos.map((a, i) => (
          <View key={i} style={styles.fila} accessible accessibilityLabel={`${a.cifra} ${a.texto}`}>
            <View style={[styles.marca, { backgroundColor: p.colores[a.color].base }]} />
            <View style={{ flex: 1 }}>
              <Texto variante="titulo1" colorSeccion={a.color}>{a.cifra}</Texto>
              <Texto variante="secundario">{a.texto}</Texto>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio.m },
  leyenda: { flexGrow: 1, flexBasis: 180, gap: espacio.s },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  marca: { width: 14, height: 44, borderRadius: 7 },
});
