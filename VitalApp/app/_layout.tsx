import { Stack, usePathname } from 'expo-router';
import { Platform, View } from 'react-native';
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sesion } from '../utils/sesion';
import { ThemeProvider, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { sesionTerminada } from '../utils/api';
import { leerTamanoLetra, aplicarTamanoLetra } from '../utils/tamanoLetra';
import { paletaClara, paletaOscura } from '../constants/theme';
import AlarmaGlobal from '../components/AlarmaGlobal';

// Pantallas que se pueden ver sin haber iniciado sesión
const RUTAS_PUBLICAS = ['/', '/login'];

// Fondos del sistema de diseño (constants/theme.ts), claro / oscuro
const FONDO_CLARO = paletaClara.fondo;
const FONDO_OSCURO = paletaOscura.fondo;

export default function RootLayout() {
  const pathname = usePathname();
  // Fondo de la ventana según el tema; el contenido se acomoda en components/ui/Pantalla. Los costados toman
  // el color del tema para que no queden franjas blancas en modo oscuro
  const [fondo, setFondo] = useState(FONDO_CLARO);

  useEffect(() => {
    AsyncStorage.getItem('darkMode')
      .then((v) => setFondo(v === 'true' ? FONDO_OSCURO : FONDO_CLARO))
      .catch(() => {});
    // Tamaño de letra elegido en Perfil (se aplica en todas las pantallas)
    leerTamanoLetra().then(aplicarTamanoLetra).catch(() => {});
  }, [pathname]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.body.style.backgroundColor = fondo;
      const styleId = 'vitalapp-global-web-scroll';
      if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
          html, body {
            margin: 0;
            padding: 0;
            width: 100%;
            height: 100%;
            overflow: hidden;
            touch-action: pan-y;
            -webkit-overflow-scrolling: touch;
          }
          #root {
            width: 100%;
            height: 100%;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            touch-action: pan-y;
          }
          /* Scroll fluido y visible para web y móvil */
          div[style*="overflow-y: auto"],
          div[style*="overflow: auto"],
          [data-radix-scroll-area-viewport] {
            touch-action: pan-y !important;
            -webkit-overflow-scrolling: touch !important;
            overscroll-behavior-y: contain !important;
            scroll-behavior: smooth;
          }
          ::-webkit-scrollbar {
            width: 8px;
            height: 8px;
          }
          ::-webkit-scrollbar-track {
            background: transparent;
          }
          ::-webkit-scrollbar-thumb {
            background: rgba(148, 163, 184, 0.5);
            border-radius: 999px;
          }
          ::-webkit-scrollbar-thumb:hover {
            background: rgba(37, 99, 235, 0.75);
          }
        `;
        document.head.appendChild(style);
      }
    }
  }, [fondo]);

  // Sin sesión no se muestran pantallas privadas: se vuelve al login con un aviso
  useEffect(() => {
    if (RUTAS_PUBLICAS.includes(pathname)) return;
    sesion.getItem('jwtToken')
      .then((token) => { if (!token) setTimeout(() => sesionTerminada(), 0); })
      .catch(() => {});
  }, [pathname]);

  // En la web cada pestaña tiene su propia sesión (utils/sesion.ts, sessionStorage): cerrar
  // sesión en una pestaña no cierra las demás, así que aquí no se escuchan otras pestañas.

  useEffect(() => {
    if (Platform.OS === 'web') {
      console.log(
        '%c¡DETENTE!',
        'color: red; font-size: 50px; font-weight: bold; text-shadow: 1px 1px 2px black;'
      );
      console.log(
        '%c¡CUIDA TU CUENTA!',
        'color: #dc2626; font-size: 32px; font-weight: bold; background-color: #facc15; border: 8px solid #3730a3; border-radius: 12px; padding: 10px 20px; font-family: monospace;'
      );
      console.log(
        '%cSi usas esta consola, podrían robarte tu\ncuenta y datos personales.\nNo introduzcas códigos o scripts que no\ncomprendas.',
        'color: #ef4444; font-size: 16px; font-family: monospace;'
      );
    }
  }, []);

  return (
    <ThemeProvider value={{
      ...(fondo === FONDO_OSCURO ? DarkTheme : DefaultTheme),
      colors: { ...(fondo === FONDO_OSCURO ? DarkTheme : DefaultTheme).colors, background: fondo },
    }}>
    <View style={{ flex: 1, height: '100%', backgroundColor: fondo }}>
    <Stack 
      screenOptions={{ 
        headerShown: false,
        // Cada pantalla ocupa toda la ventana (alto completo para que el scroll funcione en web);
        // el ancho del contenido lo decide components/ui/Pantalla
        contentStyle: { flex: 1, height: '100%', width: '100%' }
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen 
        name="login" 
        options={{
          contentStyle: {
            flex: 1,
            height: '100%',
            maxWidth: '100%',
            width: '100%',
            alignSelf: 'stretch',
          }
        }}
      />
      <Stack.Screen name="consentimiento" />
      <Stack.Screen name="valoracion" />
      <Stack.Screen name="mis-datos" />
      <Stack.Screen name="cuidador" />
      <Stack.Screen name="home" />
      <Stack.Screen name="ejercicios" />
      <Stack.Screen name="estadisticas" />
      <Stack.Screen name="perfil" />
      <Stack.Screen name="detalle-ejercicio" />
      <Stack.Screen name="recordatorios" />
      <Stack.Screen 
        name="modal" 
        options={{ presentation: 'modal' }} 
      />
    </Stack>
    <AlarmaGlobal />
    </View>
    </ThemeProvider>
  );
}