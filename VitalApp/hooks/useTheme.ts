import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { paletaDe, type Paleta } from '../constants/theme';

// Nombres de color que usaban las pantallas antes del sistema de diseño. Ahora todos
// salen de constants/theme.ts (única fuente); las pantallas rediseñadas usan `paleta`.
export interface ThemeColors {
    bg: string;
    card: string;
    cardBorder: string;
    text: string;
    textSecondary: string;
    inputBg: string;
    inputBorder: string;
    inputText: string;
    inputDisabledBg: string;
    statusBarStyle: 'light-content' | 'dark-content';
    gradientStart: string;
    gradientEnd: string;
    settingIconBg: string;
    isDark: boolean;
}

const coloresDe = (p: Paleta): ThemeColors => ({
    bg: p.fondo,
    card: p.fondoSecundario,
    cardBorder: p.borde,
    text: p.texto,
    textSecondary: p.textoSecundario,
    inputBg: p.fondoSecundario,
    inputBorder: p.bordeControl,
    inputText: p.texto,
    inputDisabledBg: p.fondoTerciario,
    statusBarStyle: p.esOscuro ? 'light-content' : 'dark-content',
    // Sin degradados: un solo color de acento
    gradientStart: p.acento,
    gradientEnd: p.acento,
    settingIconBg: p.acentoSuave,
    isDark: p.esOscuro,
});

const COLORES_CLARO = coloresDe(paletaDe(false));
const COLORES_OSCURO = coloresDe(paletaDe(true));

// Último tema leído: los componentes que se montan después lo usan de inmediato
// (sin parpadeo de claro a oscuro mientras se lee el almacenamiento).
let ultimoOscuro = false;

export function useTheme() {
    const [temaOscuro, setTemaOscuro] = useState(ultimoOscuro);

    useFocusEffect(
        useCallback(() => {
            const loadTheme = async () => {
                const saved = await AsyncStorage.getItem('darkMode');
                if (saved !== null) {
                    ultimoOscuro = saved === 'true';
                    setTemaOscuro(ultimoOscuro);
                }
            };
            loadTheme();
        }, [])
    );

    const colors: ThemeColors = temaOscuro ? COLORES_OSCURO : COLORES_CLARO;
    const paleta: Paleta = paletaDe(temaOscuro);

    const toggleTheme = async (value: boolean) => {
        ultimoOscuro = value;
        setTemaOscuro(value);
        await AsyncStorage.setItem('darkMode', value.toString());
    };

    return { temaOscuro, colors, paleta, toggleTheme };
}
