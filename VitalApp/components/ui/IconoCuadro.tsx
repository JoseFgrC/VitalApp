import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CUADRO_ICONO, type ColorSistema } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';

type Props = {
  nombre: keyof typeof Ionicons.glyphMap;
  color: ColorSistema;
  /** Lado del cuadrito (44 px por omisión) */
  tamano?: number;
};

// Ícono blanco dentro de un cuadrito redondeado de color, como en Configuración de iPhone.
// Es decorativo: siempre va junto a un texto, que es el que leen los lectores de pantalla.
// Blanco sobre el tono «fuerte» de cada color: ≥ 5.4:1.
export default function IconoCuadro({ nombre, color, tamano = CUADRO_ICONO }: Props) {
  const { paleta: p } = useTheme();
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        width: tamano,
        height: tamano,
        borderRadius: Math.round(tamano * 0.27),
        backgroundColor: p.colores[color].fuerte,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={nombre} size={Math.round(tamano * 0.6)} color="#FFFFFF" />
    </View>
  );
}
