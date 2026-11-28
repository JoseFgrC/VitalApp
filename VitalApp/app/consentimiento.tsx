import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { borrarSesion } from '../utils/sesion';
import { useTheme } from '../hooks/useTheme';
import { API_URL } from '../constants/config';
import { espacio, icono } from '../constants/theme';
import { fetchSeguro } from '../utils/api';
import { avisar } from '../utils/dialogos';
import Pantalla from '../components/ui/Pantalla';
import Encabezado from '../components/ui/Encabezado';
import Tarjeta from '../components/ui/Tarjeta';
import Texto from '../components/ui/Texto';
import Boton from '../components/ui/Boton';
import Casilla from '../components/ui/Casilla';
import IconoCuadro from '../components/ui/IconoCuadro';

// Ícono de cada sección del aviso (decorativo, siempre junto a su título)
const ICONOS_AVISO = ['people', 'document-text', 'sparkles', 'hand-left'] as const;

// Aviso de privacidad simplificado (LFPDPPP 2025). Versión 1.0 — debe coincidir con VERSION_AVISO del backend.
const SECCIONES_AVISO = [
    {
        titulo: '¿Quién cuida tus datos?',
        texto: 'El equipo de VitalApp del Instituto Tecnológico de Colima es responsable del uso y protección de tus datos personales.',
    },
    {
        titulo: '¿Qué datos usamos?',
        texto: 'Tu nombre, correo, fecha de nacimiento, peso y estatura. También datos de salud: tus respuestas a las preguntas de salud, el resultado de tu prueba de equilibrio, tu nivel de ejercicio y el registro de tus sesiones.',
    },
    {
        titulo: '¿Para qué los usamos?',
        texto: 'Solo para asignarte ejercicios adecuados a tu nivel y mostrarte tu progreso. No vendemos ni compartimos tus datos con nadie.',
    },
    {
        titulo: 'Tus derechos',
        texto: 'Puedes consultar, corregir o pedir que borremos tus datos en cualquier momento desde tu perfil o escribiendo al equipo de VitalApp.',
    },
];

export default function ConsentimientoScreen() {
    const router = useRouter();
    const { paleta: p } = useTheme();
    const [aceptaDatos, setAceptaDatos] = useState(false);
    const [entiendeAviso, setEntiendeAviso] = useState(false);
    const [guardando, setGuardando] = useState(false);

    const puedeContinuar = aceptaDatos && entiendeAviso;

    const aceptar = async () => {
        if (!puedeContinuar) return;
        setGuardando(true);
        try {
            const res = await fetchSeguro(`${API_URL}/consentimiento`, {
                method: 'POST',
                body: JSON.stringify({ acepta: true }),
            });
            const data = await res.json();
            if (data.success) {
                router.replace('/valoracion');
            } else {
                avisar('No se pudo guardar', 'Inténtalo de nuevo en un momento.');
            }
        } catch {
            avisar('No hay conexión', 'Revisa tu internet e inténtalo de nuevo.');
        } finally {
            setGuardando(false);
        }
    };

    const rechazar = async () => {
        await borrarSesion();
        router.replace('/login');
    };

    const faltan = Number(!aceptaDatos) + Number(!entiendeAviso);

    return (
        <Pantalla ancho="normal">
            <Encabezado titulo="Aviso de privacidad" subtitulo="Antes de empezar, lee cómo usamos tu información." />

            {SECCIONES_AVISO.map((s, i) => (
                <Tarjeta key={s.titulo}>
                    <View style={styles.filaIcono}>
                        <IconoCuadro nombre={ICONOS_AVISO[i] ?? 'information-circle'} color="azul" />
                        <Texto variante="titulo3" style={{ flex: 1 }}>{s.titulo}</Texto>
                    </View>
                    <Texto>{s.texto}</Texto>
                </Tarjeta>
            ))}

            {/* RD06: aviso de que la app no sustituye la valoración médica */}
            <Tarjeta tono="aviso">
                <View style={styles.filaIcono}>
                    <Ionicons name="medkit-outline" size={icono.normal} color={p.avisoTexto} />
                    <Texto variante="titulo3" color="avisoTexto" style={{ flex: 1 }}>Importante</Texto>
                </View>
                <Texto color="avisoTexto">
                    VitalApp es una herramienta de apoyo al bienestar. No sustituye la valoración ni el tratamiento de tu médico.
                    Si tienes una enfermedad del corazón, fragilidad o te operaron recientemente, consulta a tu médico antes de hacer ejercicio.
                </Texto>
            </Tarjeta>

            <Casilla
                marcada={aceptaDatos}
                onCambiar={() => setAceptaDatos(v => !v)}
                texto="Acepto que VitalApp use mis datos de salud para recomendarme ejercicios."
            />
            <Casilla
                marcada={entiendeAviso}
                onCambiar={() => setEntiendeAviso(v => !v)}
                texto="Entiendo que la app no sustituye a mi médico."
            />

            {!puedeContinuar && (
                <Texto variante="cuerpoFuerte" accessibilityLiveRegion="polite">
                    {faltan === 2 ? 'Marca las 2 casillas para continuar.' : 'Marca la casilla que falta para continuar.'}
                </Texto>
            )}
            <Boton
                texto="Acepto y continúo"
                icono="checkmark-circle-outline"
                deshabilitado={!puedeContinuar}
                cargando={guardando}
                hint="Guarda tu aceptación y abre las preguntas de salud"
                onPress={aceptar}
            />
            <Boton
                variante="secundario"
                texto="No acepto y cierro sesión"
                icono="close-circle-outline"
                hint="Sale de tu cuenta sin guardar datos de salud"
                onPress={rechazar}
            />
        </Pantalla>
    );
}

const styles = StyleSheet.create({
    filaIcono: { flexDirection: 'row', alignItems: 'center', gap: espacio.xs + 4 },
});
