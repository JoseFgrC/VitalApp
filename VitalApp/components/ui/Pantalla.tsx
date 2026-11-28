import React from 'react';
import { View, ScrollView, StyleSheet, StatusBar, type ScrollViewProps } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { espacio, ALTO_BARRA_INFERIOR, ANCHOS, type AnchoPantalla } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import { useDisposicion } from '../../hooks/useDisposicion';
import MenuInferior from '../MenuInferior';
import BarraLateral from '../BarraLateral';

type Props = {
  children: React.ReactNode;
  /** Muestra la navegación principal: barra inferior (teléfono/tableta) o lateral (computadora) */
  barraInferior?: boolean;
  /** Zona fija abajo (por ejemplo Pausa y DETENER del reproductor) */
  pie?: React.ReactNode;
  /** Ancho máximo del contenido: pequeño 480 px (login), normal 760 px, grande 1400 px */
  ancho?: AnchoPantalla;
  /** false para pantallas que manejan su propio desplazamiento */
  desplazable?: boolean;
  /** Centra el contenido a lo alto cuando cabe (tarjeta de login) */
  centradoVertical?: boolean;
  refreshControl?: ScrollViewProps['refreshControl'];
};

// Estructura común de pantalla (responsive con useWindowDimensions):
//  • Teléfono (< 600 px): una columna a todo el ancho, margen de 20 px y barra inferior.
//  • Tableta (600–1024 px): margen de 24 px y barra inferior a todo el ancho.
//  • Computadora (> 1024 px): barra lateral fija a la izquierda y el contenido en el resto del
//    ancho, centrado y con el ancho máximo de su tipo (480, 760 o 1400 px), márgenes de 40 px.
// Respeta las áreas seguras y deja libre el espacio de la barra inferior para que no tape nada.
export default function Pantalla({ children, barraInferior, pie, ancho = 'normal', desplazable = true, centradoVertical, refreshControl }: Props) {
  const { paleta: p } = useTheme();
  const insets = useSafeAreaInsets();
  const { esEscritorio, margen } = useDisposicion();
  const conLateral = barraInferior && esEscritorio;
  const conBarraAbajo = barraInferior && !esEscritorio;
  const espacioAbajo = conBarraAbajo ? ALTO_BARRA_INFERIOR + insets.bottom + espacio.m : espacio.xl;
  const anchoMaximo = ANCHOS[ancho];

  const columna = <View style={[styles.columna, { maxWidth: anchoMaximo }]}>{children}</View>;
  const contenido = desplazable ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.scroll,
        { paddingHorizontal: margen, paddingTop: esEscritorio ? espacio.l : espacio.s, paddingBottom: espacioAbajo },
        centradoVertical && styles.centrado,
      ]}
      refreshControl={refreshControl}
      // Scroll fluido en teléfono y computadora: barra visible, rebote en iOS y efecto de borde en Android
      showsVerticalScrollIndicator
      bounces
      overScrollMode="always"
      keyboardShouldPersistTaps="handled"
    >
      {columna}
    </ScrollView>
  ) : (
    <View style={[styles.flex, { paddingHorizontal: margen, paddingTop: espacio.s }]}>{columna}</View>
  );

  const zonaPie = pie ? (
    <View style={[styles.pie, { backgroundColor: p.fondoSecundario, borderTopColor: p.borde, paddingBottom: espacio.s + insets.bottom, paddingHorizontal: margen }]}>
      <View style={[styles.columna, { maxWidth: anchoMaximo }]}>{pie}</View>
    </View>
  ) : null;

  return (
    <SafeAreaView
      edges={conBarraAbajo || pie ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']}
      style={[styles.flex, { backgroundColor: p.fondo }]}
    >
      <StatusBar barStyle={p.esOscuro ? 'light-content' : 'dark-content'} backgroundColor={p.fondo} />
      <View style={[styles.flex, conLateral && styles.fila]}>
        {conLateral ? <BarraLateral /> : null}
        <View style={styles.flex}>
          {contenido}
          {zonaPie}
        </View>
      </View>
      {conBarraAbajo ? <MenuInferior /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fila: { flexDirection: 'row' },
  scroll: { flexGrow: 1 },
  centrado: { justifyContent: 'center' },
  columna: { width: '100%', alignSelf: 'center', gap: espacio.m },
  pie: { borderTopWidth: 1, paddingTop: espacio.s },
});
