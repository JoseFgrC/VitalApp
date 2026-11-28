import React from 'react';
import { View, Pressable, StyleSheet, Platform } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { ANCHO_BARRA_LATERAL, espacio, radio, tactil, icono } from '../constants/theme';
import { SECCIONES_NAVEGACION, DESENFOQUE_WEB } from './navegacion';
import IconoCuadro from './ui/IconoCuadro';
import Texto from './ui/Texto';

// Barra lateral fija de la computadora (estilo iPad/Mac): las mismas 5 secciones que la barra
// inferior, cada una con su cuadrito de color y texto de 22 px. La sección activa se marca
// con fondo, negritas y una flecha (no solo con color).
export default function BarraLateral() {
  const router = useRouter();
  const pathname = usePathname();
  const { paleta: p } = useTheme();

  return (
    <View
      style={[styles.barra, { backgroundColor: p.barraTranslucida, borderRightColor: p.borde }, Platform.OS === 'web' && DESENFOQUE_WEB]}
      accessibilityRole="tablist"
    >
      <View style={styles.marca} accessible accessibilityRole="header" accessibilityLabel="VitalApp">
        <IconoCuadro nombre="fitness" color="verde" tamano={52} />
        <Texto variante="titulo1">VitalApp</Texto>
      </View>
      {SECCIONES_NAVEGACION.map((item) => {
        const activo = pathname === item.ruta;
        const c = p.colores[item.color];
        return (
          <Pressable
            key={item.ruta}
            accessibilityRole="tab"
            accessibilityLabel={item.nombre}
            accessibilityHint={activo ? 'Estás en esta pantalla' : `Abre ${item.nombre}`}
            accessibilityState={{ selected: activo }}
            aria-selected={activo}
            onPress={() => { if (!activo) router.replace(item.ruta as any); }}
            style={({ pressed }) => [
              styles.item,
              activo && { backgroundColor: c.suave },
              pressed && !activo && { backgroundColor: p.fondoTerciario },
            ]}
          >
            <IconoCuadro nombre={item.icono} color={item.color} />
            <Texto variante="cuerpoFuerte" colorSeccion={activo ? item.color : undefined} style={[{ flex: 1 }, activo && { fontWeight: '800' }]}>
              {item.nombre}
            </Texto>
            {activo ? <Ionicons name="chevron-forward" size={icono.normal} color={c.texto} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  barra: {
    width: ANCHO_BARRA_LATERAL,
    borderRightWidth: 1,
    paddingHorizontal: espacio.s,
    paddingTop: espacio.l,
    gap: tactil.separacion,
  },
  marca: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, paddingHorizontal: espacio.xs, marginBottom: espacio.m },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.s,
    minHeight: tactil.minimo + 12,
    paddingHorizontal: espacio.s - 4,
    borderRadius: radio,
  },
});
