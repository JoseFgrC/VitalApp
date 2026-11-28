import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { factorTamanoLetra } from '../utils/tamanoLetra';
import { tipoPantalla, tipografiaPara, margenPara, type TipoPantalla } from '../constants/theme';

// Disposición según el ancho disponible (useWindowDimensions):
//   teléfono < 600 px · tableta 600–1024 px · computadora > 1024 px.
// En la web, «Tamaño de letra» amplía toda la interfaz con zoom: el ancho útil real es
// el de la ventana dividido entre ese factor, y con él se decide la disposición.
export function useDisposicion() {
  const { width, height } = useWindowDimensions();
  const [factor, setFactor] = useState(factorTamanoLetra());
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const alCambiar = () => setFactor(factorTamanoLetra());
    window.addEventListener('tamanoLetra', alCambiar);
    return () => window.removeEventListener('tamanoLetra', alCambiar);
  }, []);

  const ancho = width / factor;
  const alto = height / factor;
  const tipo: TipoPantalla = tipoPantalla(ancho);
  return {
    ancho,
    alto,
    tipo,
    esTelefono: tipo === 'telefono',
    esTableta: tipo === 'tableta',
    esEscritorio: tipo === 'escritorio',
    /** Columnas de tarjetas: 1 en teléfono, 2 en tableta, 2 o 3 en computadora */
    columnas: tipo === 'telefono' ? 1 : tipo === 'tableta' ? 2 : ancho >= 1500 ? 3 : 2,
    margen: margenPara(tipo),
    tipografia: tipografiaPara(tipo),
  };
}
