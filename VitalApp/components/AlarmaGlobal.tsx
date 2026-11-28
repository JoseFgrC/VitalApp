import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Modal, ScrollView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sesion } from '../utils/sesion';
import { espacio, radio, radioTarjeta, tactil, icono, sombra, SECCION } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import Texto from './ui/Texto';
import Boton from './ui/Boton';
import IconoCuadro from './ui/IconoCuadro';
import {
    RecordatorioItem,
    obtenerRecordatoriosLocales,
    reproducirCampanaAlarma,
    pronunciarAvisoVoz,
    mostrarNotificacionSistema,
    normalizarHora24,
    formatearHora12
} from '../utils/alarmaService';

const DIAS_LETRAS: Record<number, string> = {
    0: 'D',
    1: 'L',
    2: 'M',
    3: 'X',
    4: 'J',
    5: 'V',
    6: 'S',
};

export default function AlarmaGlobal() {
    const router = useRouter();
    const { paleta: p } = useTheme();
    const turquesa = p.colores[SECCION.recordatorios];
    const [alarmaActiva, setAlarmaActiva] = useState<RecordatorioItem | null>(null);
    const [modalVisible, setModalVisible] = useState(false);
    const ultimoDisparoRef = useRef<string>('');
    const pospuestoHastaRef = useRef<number>(0);

    // ── Función para disparar la alarma ──────────────────────────────────────
    const dispararAlarma = async (item: RecordatorioItem) => {
        setAlarmaActiva(item);
        setModalVisible(true);

        // 1. Sonido de campana
        await reproducirCampanaAlarma();

        // 2. Voz amigable
        const etiqueta = item.label || 'tu ejercicio';
        await pronunciarAvisoVoz(`Hola. Es momento de ${etiqueta}. Tu cuerpo y salud te lo agradecerán.`);

        // 3. Notificación de escritorio / sistema
        mostrarNotificacionSistema(
            '¡Hora de tu ejercicio! ⏰',
            item.label ? `${item.label} (${formatearHora12(item.hora).etiquetaCompleta})` : 'Es momento de realizar tu rutina de hoy.'
        );
    };

    // ── Exponer para pruebas en pantalla y consola ───────────────────────────
    useEffect(() => {
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
            (window as any).probarAlarmaVitalApp = (label = 'Rutina Vital de prueba') => {
                const ahora = new Date();
                const h = String(ahora.getHours()).padStart(2, '0');
                const m = String(ahora.getMinutes()).padStart(2, '0');
                dispararAlarma({
                    id: 9999,
                    hora: `${h}:${m}`,
                    activo: true,
                    dias: ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
                    label: label
                });
            };
        }
    }, []);

    // ── Bucle de revisión cada 5 segundos ────────────────────────────────────
    useEffect(() => {
        const intervalId = setInterval(async () => {
            try {
                // Verificar si las notificaciones están activas globalmente
                const notifPref = await AsyncStorage.getItem('notifications');
                if (notifPref === 'false') return;

                // Sin sesión activa no se revisan recordatorios (evita bucle de 401).
                // La sesión es por pestaña en la web (utils/sesion.ts).
                const token = await sesion.getItem('jwtToken');
                if (!token) return;

                // Verificar si hay una alarma pospuesta pendiente
                const ahoraMs = Date.now();
                if (pospuestoHastaRef.current > 0 && ahoraMs >= pospuestoHastaRef.current) {
                    pospuestoHastaRef.current = 0;
                    dispararAlarma({
                        id: 8888,
                        hora: 'Pospuesto',
                        activo: true,
                        dias: [],
                        label: 'Recordatorio pospuesto: Hora de ejercitarse'
                    });
                    return;
                }

                // Obtener hora actual y día
                const ahora = new Date();
                const horaStr = String(ahora.getHours()).padStart(2, '0');
                const minStr = String(ahora.getMinutes()).padStart(2, '0');
                const horaActual = `${horaStr}:${minStr}`;
                const diaLetra = DIAS_LETRAS[ahora.getDay()];

                // Clave única para evitar duplicados en el mismo minuto
                const claveMinuto = `${ahora.toDateString()}-${horaActual}`;

                const lista = await obtenerRecordatoriosLocales();
                if (!lista || lista.length === 0) return;

                // Buscar coincidencia normalizando horas (ej: "3:47" a "03:47")
                const coincidencia = lista.find(r =>
                    r.activo &&
                    Array.isArray(r.dias) &&
                    r.dias.includes(diaLetra) &&
                    normalizarHora24(r.hora) === horaActual
                );

                if (coincidencia) {
                    const claveDisparo = `${claveMinuto}-${coincidencia.id}`;
                    if (ultimoDisparoRef.current !== claveDisparo) {
                        ultimoDisparoRef.current = claveDisparo;
                        dispararAlarma(coincidencia);
                    }
                }
            } catch (e) {
                console.log('Error en ciclo de alarma:', e);
            }
        }, 5000);

        return () => clearInterval(intervalId);
    }, []);

    const handleIrAEjercicio = () => {
        setModalVisible(false);
        setAlarmaActiva(null);
        router.push('/ejercicios');
    };

    const handlePosponer = () => {
        setModalVisible(false);
        setAlarmaActiva(null);
        // Posponer 5 minutos
        pospuestoHastaRef.current = Date.now() + 5 * 60 * 1000;
    };

    const handleCerrar = () => {
        setModalVisible(false);
        setAlarmaActiva(null);
    };

    if (!modalVisible || !alarmaActiva) return null;

    const infoHora = formatearHora12(alarmaActiva.hora);

    // Aviso en pantalla con el sistema de diseño: tarjeta del tema (claro u oscuro), cuadro de
    // ícono turquesa (color de Recordatorios), letra ≥ 18 px y botones de ≥ 60 px.
    return (
        <Modal
            visible={modalVisible}
            transparent={true}
            animationType="fade"
            onRequestClose={handleCerrar}
        >
            <View style={[st.velo, { backgroundColor: p.velo }]}>
                <ScrollView contentContainerStyle={st.veloScroll}>
                    <View
                        style={[st.dialogo, { backgroundColor: p.fondoSecundario, borderColor: p.borde }, sombra(p.esOscuro)]}
                        accessibilityViewIsModal
                        accessibilityRole="alert"
                    >
                        <View style={st.cabecera}>
                            <IconoCuadro nombre="notifications" color={SECCION.recordatorios} tamano={64} />
                            <Texto variante="etiqueta" colorSeccion={SECCION.recordatorios} centrado>Recordatorio</Texto>
                            <Texto variante="titulo2" centrado>¡Es hora de tu ejercicio!</Texto>
                        </View>

                        {/* Datos del recordatorio */}
                        <View style={[st.cajaInfo, { backgroundColor: turquesa.suave }]}>
                            <Ionicons name="time-outline" size={icono.normal} color={turquesa.texto} accessible={false} />
                            <View style={{ flex: 1 }}>
                                <Texto variante="cuerpoFuerte">{alarmaActiva.label || 'Rutina diaria'}</Texto>
                                <Texto variante="cuerpoFuerte" colorSeccion={SECCION.recordatorios}>{infoHora.etiquetaCompleta}</Texto>
                            </View>
                        </View>

                        <Texto variante="secundario" centrado>
                            Dedicar unos minutos a tu cuerpo hoy te dará más fuerza, equilibrio y energía para disfrutar tu día.
                        </Texto>

                        <Boton
                            texto="Hacer mi ejercicio ahora"
                            icono="play-circle"
                            color="verde"
                            hint="Abre la lista de ejercicios"
                            onPress={handleIrAEjercicio}
                        />
                        <View style={st.filaSecundaria}>
                            <Boton
                                variante="secundario"
                                texto="Posponer 5 min"
                                icono="timer-outline"
                                color={SECCION.recordatorios}
                                hint="Vuelve a avisarte en 5 minutos"
                                onPress={handlePosponer}
                                style={st.flex1}
                            />
                            <Boton
                                variante="secundario"
                                texto="Listo, gracias"
                                icono="checkmark"
                                hint="Cierra el aviso"
                                onPress={handleCerrar}
                                style={st.flex1}
                            />
                        </View>
                    </View>
                </ScrollView>
            </View>
        </Modal>
    );
}

const st = StyleSheet.create({
    velo: { flex: 1 },
    veloScroll: { flexGrow: 1, justifyContent: 'center', padding: espacio.s },
    dialogo: {
        width: '100%',
        maxWidth: 520,
        alignSelf: 'center',
        borderRadius: radioTarjeta,
        borderWidth: 1,
        padding: espacio.m,
        gap: espacio.s,
    },
    cabecera: { alignItems: 'center', gap: espacio.xs },
    cajaInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: espacio.s,
        padding: espacio.s,
        borderRadius: radio,
        minHeight: tactil.minimo,
    },
    filaSecundaria: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion },
    flex1: { flexGrow: 1, flexBasis: 200 },
});
