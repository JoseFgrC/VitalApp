import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../hooks/useTheme';
import { useDisposicion } from '../hooks/useDisposicion';
import { ALTO_BARRA_INFERIOR, tipografia, radio, icono, familia } from '../constants/theme';
import { SECCIONES_NAVEGACION, DESENFOQUE_WEB } from './navegacion';

// Barra inferior (teléfono y tableta) de 5 pestañas, de lado a lado, con texto visible de 18 px.
// Es translúcida con desenfoque en la web; donde no hay desenfoque el fondo es casi sólido (92 %).
// La pestaña activa se marca con el fondo suave de su color, ícono relleno y negritas.
//
// En teléfono el ancho se reparte según la palabra más larga de cada pestaña («Ejercicios» ≈ 84 px
// a 18 px), así ninguna palabra se corta en 360–390 px. Como en iOS, estas etiquetas no crecen
// con el tamaño de letra del sistema (se quedan en 18 px) para que siempre quepan.
export default function MenuInferior() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { ancho, esTableta } = useDisposicion();
  const { paleta: p } = useTheme();
  // En pantallas de 320–340 px se junta un poco la letra para que «Ejercicios» quepa
  const angosto = ancho < 345;

  return (
    <View
      style={[
        styles.barra,
        { backgroundColor: p.barraTranslucida, borderTopColor: p.borde, paddingBottom: 4 + insets.bottom },
        Platform.OS === 'web' && DESENFOQUE_WEB,
      ]}
      accessibilityRole="tablist"
    >
      <View style={[styles.fila, esTableta && styles.filaTableta]}>
        {SECCIONES_NAVEGACION.map((item) => {
          const activo = pathname === item.ruta;
          const c = p.colores[item.color];
          const color = activo ? c.texto : p.textoSecundario;
          return (
            <Pressable
              key={item.ruta}
              style={({ pressed }) => [
                styles.item,
                { flexGrow: esTableta ? 1 : item.palabra + 12 },
                esTableta && styles.itemTableta,
                activo && { backgroundColor: c.suave },
                pressed && !activo && { backgroundColor: p.fondoTerciario },
              ]}
              accessibilityRole="tab"
              accessibilityLabel={item.nombre}
              accessibilityHint={activo ? 'Estás en esta pantalla' : `Abre ${item.nombre}`}
              accessibilityState={{ selected: activo }}
              aria-selected={activo}
              onPress={() => { if (!activo) router.replace(item.ruta as any); }}
            >
              <Ionicons name={(activo ? item.icono : `${item.icono}-outline`) as any} size={icono.normal} color={color} />
              <Text
                maxFontSizeMultiplier={1}
                style={[styles.texto, { color }, angosto && { letterSpacing: -0.6 }, activo && styles.textoActivo]}
              >
                {item.nombre}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  barra: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingTop: 4,
    paddingHorizontal: 2,
  },
  fila: { flexDirection: 'row', width: '100%', minHeight: ALTO_BARRA_INFERIOR - 8 },
  filaTableta: { gap: 8, paddingHorizontal: 8 },
  item: {
    flexBasis: 0,
    minWidth: 48,
    minHeight: ALTO_BARRA_INFERIOR - 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 1,
    borderRadius: radio,
  },
  // En tableta hay espacio: ícono y texto lado a lado
  itemTableta: { flexDirection: 'row', gap: 8 },
  texto: {
    fontSize: tipografia.etiqueta.fontSize,
    lineHeight: 22,
    fontWeight: '600',
    textAlign: 'center',
    ...(familia ? { fontFamily: familia } : null),
  },
  textoActivo: { fontWeight: '800' },
});
