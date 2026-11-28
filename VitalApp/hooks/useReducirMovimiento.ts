import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

// true si la persona activó «Reducir movimiento» en su teléfono (iOS/Android) o en su
// sistema (web: prefers-reduced-motion). Con esto activo no se anima nada.
export function useReducirMovimiento() {
  const [reducir, setReducir] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || !window.matchMedia) return;
      const consulta = window.matchMedia('(prefers-reduced-motion: reduce)');
      setReducir(consulta.matches);
      const alCambiar = (e: MediaQueryListEvent) => setReducir(e.matches);
      consulta.addEventListener?.('change', alCambiar);
      return () => consulta.removeEventListener?.('change', alCambiar);
    }
    AccessibilityInfo.isReduceMotionEnabled().then(setReducir).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducir);
    return () => sub.remove();
  }, []);

  return reducir;
}
