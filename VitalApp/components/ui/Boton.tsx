import React from 'react';
import { Pressable, View, ActivityIndicator, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radio, tactil, espacio, icono as tamIcono, type ColorSistema } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import { useReducirMovimiento } from '../../hooks/useReducirMovimiento';
import { useDisposicion } from '../../hooks/useDisposicion';
import Texto from './Texto';

export type VarianteBoton = 'principal' | 'secundario' | 'peligro' | 'exito';

type Props = {
  /** Texto visible: dice lo que hará el botón («Empezar rutina», no «Iniciar») */
  texto: string;
  onPress: () => void;
  variante?: VarianteBoton;
  /** Color de la sección: el principal se rellena con su tono fuerte (blanco ≥ 5.4:1) y el
   *  secundario usa su color de texto (≥ 7:1) */
  color?: ColorSistema;
  /** Ícono opcional; siempre va junto al texto, nunca solo */
  icono?: keyof typeof Ionicons.glyphMap;
  /** Qué pasa al tocarlo (lo lee VoiceOver/TalkBack) */
  hint?: string;
  /** Etiqueta para lectores de pantalla si debe decir más que el texto visible */
  etiqueta?: string;
  deshabilitado?: boolean;
  cargando?: boolean;
  /** 'reproductor' = 72 px de alto (Pausa y DETENER) */
  tamano?: 'normal' | 'reproductor';
  anchoCompleto?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

// Botón del sistema de diseño: ≥ 60 px (64 el principal, 72 en el reproductor), ícono con
// texto y estado «deshabilitado» anunciado (además con borde punteado, no solo con color).
// Al tocarlo se encoge un poco (escala 0.97); con «Reducir movimiento» no cambia de tamaño.
export default function Boton({
  texto, onPress, variante = 'principal', color, icono, hint, etiqueta, deshabilitado, cargando,
  tamano = 'normal', anchoCompleto = true, style, testID,
}: Props) {
  const { paleta: p } = useTheme();
  const reducir = useReducirMovimiento();
  const { tipografia } = useDisposicion();
  const inactivo = deshabilitado || cargando;
  const c = color ? p.colores[color] : null;

  const fondo = {
    principal: c ? c.fuerte : p.acento,
    secundario: p.fondoSecundario,
    peligro: p.peligro,
    exito: p.exito,
  }[variante];
  const colorTexto = variante === 'secundario'
    ? (c ? c.texto : p.acentoTexto)
    : '#FFFFFF';
  const alto = tamano === 'reproductor' ? tactil.botonReproductor
    : variante === 'secundario' ? tactil.minimo : tactil.botonPrincipal;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={inactivo}
      accessibilityRole="button"
      accessibilityLabel={etiqueta ?? texto}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!inactivo, busy: !!cargando }}
      style={({ pressed }) => [
        styles.base,
        { minHeight: alto, backgroundColor: fondo },
        variante === 'secundario' && { borderWidth: 2, borderColor: p.bordeControl },
        anchoCompleto ? styles.anchoCompleto : styles.ajustado,
        tamano === 'reproductor' && styles.reproductor,
        inactivo && { backgroundColor: p.fondoTerciario, borderWidth: 2, borderStyle: 'dashed', borderColor: p.bordeControl },
        pressed && !inactivo && (reducir ? { opacity: 0.85 } : { opacity: 0.9, transform: [{ scale: 0.97 }] }),
        style,
      ]}
    >
      {/* En el reproductor el ícono va arriba: así «DETENER» cabe completo a 24 px */}
      <View style={[styles.contenido, tamano === 'reproductor' && styles.contenidoColumna]}>
        {cargando
          ? <ActivityIndicator color={inactivo ? p.textoSecundario : colorTexto} />
          : icono && <Ionicons name={icono} size={tamIcono.normal} color={inactivo ? p.textoSecundario : colorTexto} />}
        <Texto
          variante="boton"
          colorDirecto={inactivo ? p.textoSecundario : colorTexto}
          centrado
          style={[tamano === 'reproductor' && { fontSize: tipografia.titulo2.fontSize, lineHeight: tipografia.titulo2.lineHeight }, styles.texto]}
        >
          {texto}
        </Texto>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radio,
    paddingHorizontal: espacio.m,
    paddingVertical: espacio.xs,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: tactil.minimo,
  },
  anchoCompleto: { alignSelf: 'stretch' },
  ajustado: { alignSelf: 'flex-start' },
  contenido: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacio.xs + 4,
    maxWidth: '100%',
  },
  contenidoColumna: { flexDirection: 'column', gap: 2 },
  reproductor: { paddingHorizontal: espacio.xs },
  texto: { flexShrink: 1 },
});
