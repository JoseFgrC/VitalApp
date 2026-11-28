import React, { useState, useCallback } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { sesion } from '../utils/sesion';
import { useTheme } from '../hooks/useTheme';
import { API_URL } from '../constants/config';
import { espacio, icono } from '../constants/theme';
import { fetchSeguro } from '../utils/api';
import { cargarCondiciones as cargarCondicionesUsuario } from '../utils/condiciones';
import Pantalla from '../components/ui/Pantalla';
import Encabezado from '../components/ui/Encabezado';
import Tarjeta from '../components/ui/Tarjeta';
import Texto from '../components/ui/Texto';
import Boton from '../components/ui/Boton';
import SiNo from '../components/ui/SiNo';
import IconoCuadro from '../components/ui/IconoCuadro';
import { avisar } from '../utils/dialogos';
// "valor" es lo que se guarda (no cambia: lo usan utils/condiciones.ts y los datos existentes);
// "nombre" y "detalle" son el texto sencillo que ve la persona
const CONDICIONES_SALUD = [
  { valor: 'Hipertensión', nombre: 'Presión alta', detalle: 'También llamada hipertensión', icono: 'pulse' },
  { valor: 'Problemas de corazón', nombre: 'Problemas del corazón', detalle: 'Por ejemplo, infarto, arritmia o insuficiencia', icono: 'heart' },
  { valor: 'Diabetes', nombre: 'Azúcar alta en la sangre', detalle: 'También llamada diabetes', icono: 'water' },
  { valor: 'Artritis', nombre: 'Dolor e inflamación de articulaciones', detalle: 'También llamada artritis', icono: 'hand-left' },
  { valor: 'Osteoporosis', nombre: 'Huesos frágiles', detalle: 'También llamada osteoporosis', icono: 'body' },
  { valor: 'Cáncer', nombre: 'Cáncer', detalle: 'En tratamiento o en recuperación', icono: 'medkit' },
];
// Condiciones del corazón y la circulación: se recomienda consultar al médico (RD06)
const CONDICIONES_CARDIACAS = ['Hipertensión', 'Problemas de corazón'];

export default function EnfermedadesScreen() {
  const router = useRouter();
  const { paleta: p } = useTheme();
  const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      cargarCondiciones();
    }, [])
  );

  const cargarCondiciones = async () => {
    setLoading(true);
    try {
      const idUsuario = await sesion.getItem('userId');
      setUserId(idUsuario);
      // Se leen de la BD para mostrar las condiciones de esta cuenta (no las de otra sesión)
      setSelectedConditions(await cargarCondicionesUsuario());
    } catch (error) {
      console.log('Error cargando condiciones:', error);
    } finally {
      setLoading(false);
    }
  };

  // Sí agrega la condición; No la quita. Todas en No equivale a "Ninguna".
  const responder = (valor: string, tiene: boolean) => {
    setSelectedConditions((prev) => {
      const sinNinguna = prev.filter((c) => c !== 'Ninguna');
      if (tiene) return sinNinguna.includes(valor) ? sinNinguna : [...sinNinguna, valor];
      return sinNinguna.filter((c) => c !== valor);
    });
  };
  const tieneCardiaca = selectedConditions.some((c) => CONDICIONES_CARDIACAS.includes(c));

  const guardarCondiciones = async () => {
    const elegidas = selectedConditions.filter((c) => c !== 'Ninguna');
    const condiciones = elegidas.length > 0 ? elegidas : ['Ninguna'];
    try {
      await sesion.setItem('userConditions', JSON.stringify(condiciones));
      if (userId) {
        try {
          const res = await fetchSeguro(`${API_URL}/user/${userId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ condiciones_medicas: condiciones.join(', ') })
          });
          const data = await res.json();
          // RN01: sin consentimiento el backend no guarda datos de salud
          if (!data.success) {
            avisar('No se guardó', 'No pudimos guardar tus respuestas. Revisa que aceptaste el aviso de privacidad e inténtalo de nuevo.');
            return;
          }
        } catch (error) {
          console.log('No se pudo sincronizar condiciones con el backend:', error);
        }
      }
      // Misma confirmación y regreso a Inicio; avisar() usa el diálogo correcto en web y teléfono
      avisar('Listo', 'Guardamos tus respuestas de salud.', () => router.push('/home'));
    } catch (error) {
      console.log('Error guardando condiciones:', error);
      avisar('No se guardó', 'No pudimos guardar tus respuestas. Inténtalo de nuevo.');
    }
  };

  return (
    <Pantalla barraInferior ancho="normal">
      <Encabezado
        titulo="Mi salud"
        subtitulo="Responde Sí o No. Así te recomendaremos ejercicios más seguros para ti."
      />

      {/* Privacidad: el cuidador no ve estos datos; el admin sí puede (server.js /api/admin/usuarios) */}
      <Tarjeta tono="seccion" color="rosa">
        <View style={styles.filaIcono}>
          <IconoCuadro nombre="lock-closed" color="rosa" />
          <Texto variante="cuerpoFuerte" style={{ flex: 1 }}>
            Tu cuidador no ve esta información; se guarda protegida.
          </Texto>
        </View>
      </Tarjeta>

      {loading ? (
        <View style={styles.cargando} accessible accessibilityLabel="Cargando tus respuestas">
          <ActivityIndicator size="large" color={p.acento} />
        </View>
      ) : CONDICIONES_SALUD.map((c) => (
        <Tarjeta key={c.valor}>
          <View style={styles.filaIcono}>
            <IconoCuadro nombre={c.icono as any} color="rojo" />
            <View style={{ flex: 1 }}>
              <Texto variante="titulo3">{c.nombre}</Texto>
              <Texto variante="secundario">{c.detalle}</Texto>
            </View>
          </View>
          <SiNo
            pregunta={`¿Tienes ${c.nombre.toLowerCase()}?`}
            valor={selectedConditions.includes(c.valor)}
            onCambiar={(tiene) => responder(c.valor, tiene)}
            color="rosa"
          />
        </Tarjeta>
      ))}

      {/* RD06: ante condiciones del corazón o presión alta, consultar al médico */}
      {tieneCardiaca && (
        <Tarjeta tono="alerta" accessibilityRole="alert">
          <View style={styles.filaIcono}>
            <Ionicons name="medkit-outline" size={icono.normal} color={p.peligroTexto} />
            <Texto variante="titulo3" color="peligroTexto" style={{ flex: 1 }}>Consulta a tu médico</Texto>
          </View>
          <Texto>
            Por tu presión o tu corazón, consulta a tu médico antes de hacer ejercicio y pregúntale qué esfuerzo es seguro para ti. Si sientes dolor en el pecho, mareo o falta de aire, detente.
          </Texto>
        </Tarjeta>
      )}

      <Boton
        texto="Guardar mis respuestas"
        color="rosa"
        icono="save-outline"
        hint="Guarda tus respuestas y regresa a Inicio"
        onPress={guardarCondiciones}
        deshabilitado={loading}
      />
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  filaIcono: { flexDirection: 'row', alignItems: 'center', gap: espacio.s - 4 },
  cargando: { minHeight: 200, alignItems: 'center', justifyContent: 'center' },
});
