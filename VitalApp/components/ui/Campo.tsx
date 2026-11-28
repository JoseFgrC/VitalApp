import React, { useState } from 'react';
import { View, TextInput, Pressable, StyleSheet, Platform, type TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radio, tactil, espacio, tipografia, icono } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import Texto from './Texto';

type Props = TextInputProps & {
  /** Etiqueta visible siempre arriba del campo (no se usa el texto de ejemplo como etiqueta) */
  etiqueta: string;
  /** Ayuda debajo de la etiqueta («Ej. 1950-05-10») */
  ayuda?: string;
  /** Mensaje de error en lenguaje cotidiano, se muestra junto al campo */
  error?: string;
  /** Campo de contraseña con botón «Mostrar / Ocultar» con texto */
  contrasena?: boolean;
};

// Campo de texto de 60 px con etiqueta visible, ayuda y error junto al campo.
// El error se marca con ícono, texto y borde grueso (no solo con color).
export default function Campo({ etiqueta, ayuda, error, contrasena, style, ...resto }: Props) {
  const { paleta: p } = useTheme();
  const [mostrar, setMostrar] = useState(false);
  return (
    <View style={styles.contenedor}>
      <Texto variante="etiqueta" nativeID={`etq-${etiqueta}`}>{etiqueta}</Texto>
      {ayuda ? <Texto variante="secundario">{ayuda}</Texto> : null}
      <View style={[
        styles.caja,
        { backgroundColor: p.fondoSecundario, borderColor: error ? p.peligro : p.bordeControl },
        error ? styles.cajaError : null,
      ]}>
        <TextInput
          accessibilityLabel={etiqueta}
          accessibilityHint={ayuda}
          aria-invalid={!!error}
          placeholderTextColor={p.textoSecundario}
          secureTextEntry={contrasena && !mostrar}
          {...resto}
          style={[
            tipografia.cuerpo,
            styles.input,
            { color: p.texto },
            Platform.OS === 'web' ? ({ outlineColor: p.acento } as any) : null,
            style,
          ]}
        />
        {contrasena ? (
          <Pressable
            onPress={() => setMostrar((m) => !m)}
            accessibilityRole="button"
            accessibilityLabel={mostrar ? 'Ocultar la contraseña' : 'Mostrar la contraseña'}
            style={[styles.mostrar, { borderLeftColor: p.borde }]}
          >
            <Ionicons name={mostrar ? 'eye-off-outline' : 'eye-outline'} size={icono.normal} color={p.acentoTexto} />
            <Texto variante="etiqueta" color="acentoTexto">{mostrar ? 'Ocultar' : 'Mostrar'}</Texto>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <View style={styles.error} accessibilityLiveRegion="polite" accessibilityRole="alert">
          <Ionicons name="alert-circle" size={24} color={p.peligroTexto} />
          <Texto variante="cuerpoFuerte" color="peligroTexto" style={{ flex: 1 }}>{error}</Texto>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: 6 },
  caja: { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderRadius: radio, gap: tactil.separacion },
  cajaError: { borderWidth: 3 },
  input: { flex: 1, minHeight: tactil.minimo, paddingHorizontal: espacio.s, minWidth: 0 },
  mostrar: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: tactil.minimo, minWidth: tactil.minimo, paddingHorizontal: espacio.s - 4, borderLeftWidth: 2 },
  error: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio.xs },
});
