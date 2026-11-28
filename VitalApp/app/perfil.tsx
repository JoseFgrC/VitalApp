import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator, Platform, Modal, Image } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sesion, borrarSesion } from '../utils/sesion';
import { API_URL } from '../constants/config';
import { espacio, radio, tactil, icono } from '../constants/theme';
import { fetchSeguro } from '../utils/api';
import { useTheme } from '../hooks/useTheme';
import { useReducirMovimiento } from '../hooks/useReducirMovimiento';
import { avisar, confirmar } from '../utils/dialogos';
import { OPCIONES_TAMANO, TamanoLetra, leerTamanoLetra, guardarTamanoLetra } from '../utils/tamanoLetra';
import Pantalla from '../components/ui/Pantalla';
import Encabezado from '../components/ui/Encabezado';
import Tarjeta from '../components/ui/Tarjeta';
import Texto from '../components/ui/Texto';
import Boton from '../components/ui/Boton';
import Campo from '../components/ui/Campo';
import FilaAccion from '../components/ui/FilaAccion';
import Interruptor from '../components/ui/Interruptor';
import Grupo from '../components/ui/Grupo';
import IconoCuadro from '../components/ui/IconoCuadro';

export default function PerfilScreen() {
    const router = useRouter();
    const [editando, setEditando] = useState(false);
    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [usuario, setUsuario] = useState({
        id: '',
        nombre: '',
        email: '',
        edad: '',
        peso: '',
        ejerciciosCompletados: 0,
        rachaDias: 0
    });
    const { paleta: p, temaOscuro, toggleTheme } = useTheme();
    const reducirMovimiento = useReducirMovimiento();
    // Error del código de verificación, junto al campo
    const [errorMfa, setErrorMfa] = useState('');
    const [notificaciones, setNotificaciones] = useState(true);
    const [mostrarMensaje, setMostrarMensaje] = useState('');
    const [mensajeError, setMensajeError] = useState('');
    const [mfaEnabled, setMfaEnabled] = useState(false);
    const [mfaModalVisible, setMfaModalVisible] = useState(false);
    const [mfaQrCode, setMfaQrCode] = useState('');
    const [mfaSecret, setMfaSecret] = useState('');
    const [mfaTokenInput, setMfaTokenInput] = useState('');
    const [mfaLoading, setMfaLoading] = useState(false);
    // Accesibilidad: tamaño de letra
    const [tamanoLetra, setTamanoLetra] = useState<TamanoLetra>('normal');
    useEffect(() => { leerTamanoLetra().then(setTamanoLetra); }, []);
    const elegirTamano = async (clave: TamanoLetra) => {
        setTamanoLetra(clave);
        await guardarTamanoLetra(clave);
    };

    // Cargar datos cada vez que la pantalla tiene foco
    useFocusEffect(
        useCallback(() => {
            cargarDatos();
        }, [])
    );

    const cargarDatos = async () => {
        try {
            setCargando(true);
            // Cargar datos de usuario de AsyncStorage
            const id = await sesion.getItem('userId');
            const nombre = await sesion.getItem('userName');
            const email = await sesion.getItem('userEmail');
            const edad = await sesion.getItem('userAge');

            // Ejercicios y racha de ESTA cuenta, desde la BD (RF11)
            let ejerciciosBD = 0;
            let rachaBD = 0;
            try {
                const resProg = await fetchSeguro(`${API_URL}/progreso`);
                const dataProg = await resProg.json();
                if (dataProg.success) {
                    ejerciciosBD = Number(dataProg.totales?.completadas) || 0;
                    rachaBD = Number(dataProg.racha) || 0;
                }
            } catch (error) {
                console.log('No se pudo leer el progreso de la BD:', error);
            }

            // Cargar preferencias
            const temaGuardado = await AsyncStorage.getItem('darkMode');
            const notifGuardadas = await AsyncStorage.getItem('notifications');

            // Intentar obtener datos actualizados desde el backend (edad calculada en BD)
            let edadBackend = edad || '';
            let pesoBackend = await sesion.getItem('userWeight') || '';
            let nombreBackend = nombre || 'Usuario';
            let emailBackend = email || '';

            if (id) {
                try {
                    const response = await fetchSeguro(`${API_URL}/user/${id}`);
                    const data = await response.json();
                    if (data.success && data.user) {
                        edadBackend = data.user.edad?.toString() || edadBackend;
                        pesoBackend = data.user.peso?.toString() || pesoBackend;
                        nombreBackend = data.user.nombre || nombreBackend;
                        emailBackend = data.user.email || emailBackend;
                        if (data.user.mfa_enabled !== undefined) {
                            setMfaEnabled(!!data.user.mfa_enabled);
                        }

                        // Actualizar AsyncStorage con los datos frescos del backend
                        await sesion.setItem('userAge', edadBackend);
                        if (pesoBackend) await sesion.setItem('userWeight', pesoBackend);
                    }
                } catch (backendError) {
                    console.log('Backend no disponible, usando datos locales');
                }
            }

            setUsuario({
                id: id || '',
                nombre: nombreBackend,
                email: emailBackend,
                edad: edadBackend,
                peso: pesoBackend,
                ejerciciosCompletados: ejerciciosBD,
                rachaDias: rachaBD
            });

            if (notifGuardadas !== null) setNotificaciones(notifGuardadas === 'true');
        } catch (error) {
            console.log('Error cargando datos del perfil:', error);
        } finally {
            setCargando(false);
        }
    };

    const guardarCambios = async () => {
        if (!usuario.nombre.trim()) {
            setMensajeError('Escribe tu nombre.');
            setTimeout(() => setMensajeError(''), 3000);
            return;
        }

        setGuardando(true);
        try {
            // Guardar en AsyncStorage primero (siempre funciona)
            await sesion.setItem('userName', usuario.nombre);
            await sesion.setItem('userEmail', usuario.email);
            await sesion.setItem('userAge', usuario.edad);

            // Intentar guardar en el backend
            if (usuario.id) {
                try {
                    const response = await fetchSeguro(`${API_URL}/user/${usuario.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            nombre: usuario.nombre,
                            email: usuario.email,
                            peso: parseFloat(usuario.peso) || 0
                        })
                    });
                    const data = await response.json();
                    if (!data.success) {
                        console.log('Backend update warning:', data.message);
                    }
                } catch (backendError) {
                    console.log('Backend no disponible, datos guardados localmente');
                }
            }

            setEditando(false);
            setMostrarMensaje('Perfil guardado correctamente.');
            setTimeout(() => setMostrarMensaje(''), 3000);
        } catch (error) {
            console.error('Error guardando perfil:', error);
            setMensajeError('No se pudieron guardar tus datos. Inténtalo de nuevo.');
            setTimeout(() => setMensajeError(''), 3000);
        } finally {
            setGuardando(false);
        }
    };

    const toggleTemaOscuro = async (valor: boolean) => {
        await toggleTheme(valor);
    };

    const toggleNotificaciones = async (valor: boolean) => {
        setNotificaciones(valor);
        await AsyncStorage.setItem('notifications', valor.toString());
    };

    const handleLogout = () => {
        // Confirmación clara antes de salir (evita cerrar sesión por un toque accidental)
        confirmar(
            '¿Cerrar sesión?',
            'Para volver a entrar necesitarás tu correo y tu contraseña.',
            'Sí, cerrar sesión',
            async () => {
                await borrarSesion();
                router.replace('/login');
            }
        );
    };

    const handleSetupMfa = async () => {
        if (mfaEnabled) {
            avisar("Aviso", "La verificación en dos pasos ya está activada.");
            return;
        }
        setMfaLoading(true);
        try {
            const response = await fetchSeguro(`${API_URL}/mfa/setup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({})
            });
            const data = await response.json();
            if (data.success) {
                setMfaQrCode(data.qrCode);
                setMfaSecret(data.secret);
                setMfaModalVisible(true);
            } else {
                avisar("No se pudo activar", "Inténtalo de nuevo en un momento.");
            }
        } catch {
            avisar("No hay conexión", "Revisa tu internet e inténtalo de nuevo.");
        } finally {
            setMfaLoading(false);
        }
    };

    const handleVerifyMfa = async () => {
        if (!mfaTokenInput || mfaTokenInput.length !== 6) {
            setErrorMfa("Escribe los 6 números que muestra tu app.");
            return;
        }
        setMfaLoading(true);
        try {
            const response = await fetchSeguro(`${API_URL}/mfa/enable`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: mfaTokenInput })
            });
            const data = await response.json();
            if (data.success) {
                setMfaEnabled(true);
                setMfaModalVisible(false);
                setMfaTokenInput('');
                avisar("¡Listo!", "La verificación en dos pasos quedó activada.");
            } else {
                setErrorMfa("Ese código no es correcto. Revisa tu app e inténtalo de nuevo.");
            }
        } catch {
            setErrorMfa("No hay conexión. Revisa tu internet e inténtalo de nuevo.");
        } finally {
            setMfaLoading(false);
        }
    };

    const handleDisableMfa = () => {
        // Misma confirmación (diálogo del navegador en web, Alert en el teléfono) con texto sencillo
        confirmar(
            '¿Desactivar la verificación en dos pasos?',
            'Al entrar ya no te pedirá el código de tu celular, solo tu contraseña.',
            'Sí, desactivar',
            ejecutarDesactivarMfa
        );
    };

    const ejecutarDesactivarMfa = async () => {
        setMfaLoading(true);
        try {
            const response = await fetchSeguro(`${API_URL}/mfa/disable`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({})
            });
            const data = await response.json();
            if (data.success) {
                setMfaEnabled(false);
                avisar("Verificación desactivada", "La verificación en dos pasos quedó desactivada.");
            } else {
                avisar("No se pudo desactivar", "Inténtalo de nuevo en un momento.");
            }
        } catch {
            avisar("No hay conexión", "Revisa tu internet e inténtalo de nuevo.");
        } finally {
            setMfaLoading(false);
        }
    };

    if (cargando) {
        return (
            <Pantalla barraInferior desplazable={false}>
                <View style={styles.centro} accessible accessibilityLabel="Cargando tu perfil">
                    <ActivityIndicator size="large" color={p.acento} />
                    <Texto variante="secundario">Cargando tu perfil…</Texto>
                </View>
            </Pantalla>
        );
    }

    const iniciales = usuario.nombre.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    const insignias = [
        { nombre: 'Inicio', logrado: usuario.ejerciciosCompletados >= 1, meta: '1 ejercicio' },
        { nombre: 'Constante', logrado: usuario.rachaDias >= 5, meta: '5 días seguidos' },
        { nombre: 'Experto', logrado: usuario.ejerciciosCompletados >= 10, meta: '10 ejercicios' },
        { nombre: 'Maestro', logrado: usuario.ejerciciosCompletados >= 25, meta: '25 ejercicios' },
    ];

    return (
        <Pantalla barraInferior ancho="normal">
            <Encabezado titulo="Mi perfil" />

            {/* Quién soy */}
            <Tarjeta tono="seccion" color="azul">
                <View style={styles.persona}>
                    <View style={[styles.avatar, { backgroundColor: p.colores.azul.fuerte }]} accessible={false}>
                        <Texto variante="titulo2" colorDirecto="#FFFFFF">{iniciales}</Texto>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                        <Texto variante="titulo2">{usuario.nombre}</Texto>
                        {/* El correo puede ser largo: se parte en varias líneas, nunca se sale de la pantalla */}
                        <Texto variante="secundario" style={styles.correo}>{usuario.email || 'Sin correo'}</Texto>
                    </View>
                </View>
                <View style={styles.cifras}>
                    {[
                        { valor: usuario.ejerciciosCompletados, texto: usuario.ejerciciosCompletados === 1 ? 'ejercicio hecho' : 'ejercicios hechos' },
                        { valor: usuario.rachaDias, texto: usuario.rachaDias === 1 ? 'día seguido' : 'días seguidos' },
                        { valor: usuario.peso || '—', texto: 'kilos' },
                    ].map(c => (
                        <View key={c.texto} style={[styles.cifra, { backgroundColor: p.fondoSecundario }]} accessible accessibilityLabel={`${c.valor} ${c.texto}`}>
                            <Texto variante="titulo2" colorSeccion="azul">{c.valor}</Texto>
                            <Texto variante="secundario" centrado>{c.texto}</Texto>
                        </View>
                    ))}
                </View>
            </Tarjeta>

            {/* Lista agrupada estilo Configuración */}
            <Grupo titulo="Tu cuenta">
                <FilaAccion
                    titulo="Privacidad y cuidadores"
                    detalle="Quién puede ver tu avance, tus datos y tu nivel"
                    icono="people"
                    color="morado"
                    hint="Abre Privacidad y cuidadores"
                    onPress={() => router.push('/mis-datos')}
                />
                <FilaAccion
                    titulo="Recordatorios de ejercicio"
                    detalle="Tus horarios para hacer ejercicio"
                    icono="alarm"
                    color="turquesa"
                    hint="Abre Recordatorios"
                    onPress={() => router.push('/recordatorios')}
                />
                <FilaAccion
                    titulo="Mis logros"
                    detalle="Tus insignias y tu avance"
                    icono="trophy"
                    color="naranja"
                    hint="Abre Mi progreso"
                    onPress={() => router.push('/estadisticas')}
                />
            </Grupo>

            {/* Mensajes de lo que pasó al guardar */}
            {mostrarMensaje !== '' && (
                <Tarjeta tono="exito" accessibilityLiveRegion="polite">
                    <View style={styles.filaIcono}>
                        <Ionicons name="checkmark-circle" size={icono.normal} color={p.exitoTexto} />
                        <Texto variante="cuerpoFuerte" color="exitoTexto" style={{ flex: 1 }}>{mostrarMensaje}</Texto>
                    </View>
                </Tarjeta>
            )}

            {/* Mis datos */}
            <Tarjeta icono="person" color="azul" titulo="Mis datos">
                <Campo
                    etiqueta="Nombre completo"
                    value={usuario.nombre}
                    onChangeText={(text) => setUsuario({ ...usuario, nombre: text })}
                    editable={editando}
                    placeholder="Tu nombre completo"
                    error={mensajeError}
                    style={!editando ? { color: p.textoSecundario } : undefined}
                />
                <Campo
                    etiqueta="Correo"
                    value={usuario.email}
                    onChangeText={(text) => setUsuario({ ...usuario, email: text })}
                    editable={editando}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    placeholder="tu@correo.com"
                    style={!editando ? { color: p.textoSecundario } : undefined}
                />
                <View style={{ gap: 6 }}>
                    <Texto variante="etiqueta">Edad</Texto>
                    <Texto>{usuario.edad ? `${usuario.edad} años` : 'No disponible'}</Texto>
                </View>
                <Campo
                    etiqueta="Peso en kilos"
                    value={usuario.peso.toString()}
                    onChangeText={(text) => setUsuario({ ...usuario, peso: text })}
                    editable={editando}
                    keyboardType="numeric"
                    placeholder="70.5"
                    style={!editando ? { color: p.textoSecundario } : undefined}
                />
                <Boton
                    variante={editando ? 'principal' : 'secundario'}
                    color="azul"
                    texto={editando ? 'Guardar mis datos' : 'Cambiar mis datos'}
                    icono={editando ? 'checkmark-circle-outline' : 'create-outline'}
                    cargando={guardando}
                    hint={editando ? 'Guarda los cambios' : 'Permite escribir en los campos'}
                    onPress={() => (editando ? guardarCambios() : setEditando(true))}
                />
            </Tarjeta>

            {/* Ajustes de la app: lista agrupada */}
            <Grupo titulo="Ajustes">
                <Interruptor
                    titulo="Notificaciones"
                    icono="notifications"
                    color="rojo"
                    valor={notificaciones}
                    onCambiar={toggleNotificaciones}
                />
                <Interruptor
                    titulo="Tema oscuro"
                    detalle="Fondo oscuro con letras claras"
                    icono="moon"
                    color="morado"
                    valor={temaOscuro}
                    onCambiar={toggleTemaOscuro}
                />
            </Grupo>

            {/* Tamaño de letra: se aplica en toda la app */}
            <Tarjeta icono="text" color="azul" titulo="Tamaño de letra">
                <View style={{ gap: espacio.xs }}>
                    <View style={styles.tamanos} accessibilityRole="radiogroup" accessibilityLabel="Tamaño de letra">
                        {OPCIONES_TAMANO.map((o) => {
                            const elegido = tamanoLetra === o.clave;
                            return (
                                <Pressable
                                    key={o.clave}
                                    style={[styles.tamano, { borderColor: elegido ? p.colores.azul.fuerte : p.bordeControl, backgroundColor: elegido ? p.colores.azul.fuerte : p.fondoSecundario }, elegido && { borderWidth: 3 }]}
                                    onPress={() => elegirTamano(o.clave)}
                                    accessibilityRole="radio"
                                    accessibilityState={{ checked: elegido }}
                                    aria-checked={elegido}
                                    accessibilityLabel={`Letra ${o.nombre.toLowerCase()}`}
                                >
                                    {/* ✓ arriba: el nombre siempre cabe completo */}
                                    <Ionicons name="checkmark-circle" size={22} color={elegido ? p.sobreAcento : 'transparent'} />
                                    <Texto variante="boton" color={elegido ? 'sobreAcento' : 'texto'} style={{ fontSize: Math.round(20 * o.factor), lineHeight: Math.round(26 * o.factor) }}>Aa</Texto>
                                    <Texto variante="etiqueta" color={elegido ? 'sobreAcento' : 'texto'} centrado>{o.nombre}</Texto>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>
            </Tarjeta>

            {/* Seguridad (visible, no plegada) */}
            <Tarjeta icono="shield-checkmark" color="verde" titulo="Seguridad">
                <View style={styles.filaIcono}>
                    <View style={{ flex: 1 }}>
                        <Texto variante="cuerpoFuerte">Verificación en dos pasos</Texto>
                        <Texto variante="secundario">
                            {mfaEnabled ? 'Activada: al entrar te pedirá un código de tu celular.' : 'Desactivada. Al activarla, además de tu contraseña te pedirá un código de tu celular.'}
                        </Texto>
                    </View>
                </View>
                <Boton
                    variante="secundario"
                    color="verde"
                    texto={mfaEnabled ? 'Desactivar la verificación' : 'Activar la verificación'}
                    icono={mfaEnabled ? 'shield-outline' : 'shield-checkmark-outline'}
                    cargando={mfaLoading}
                    hint={mfaEnabled ? 'Te pedirá confirmar' : 'Muestra un código QR para tu app de verificación'}
                    onPress={() => (mfaEnabled ? handleDisableMfa() : handleSetupMfa())}
                />
            </Tarjeta>

            {/* Insignias */}
            <Tarjeta icono="ribbon" color="naranja" titulo="Mis insignias">
                {insignias.map(i => (
                    <View key={i.nombre} style={[styles.insignia, { backgroundColor: i.logrado ? p.exitoSuave : p.fondoTerciario }]} accessible accessibilityLabel={`${i.nombre}: ${i.logrado ? 'conseguida' : `pendiente, meta de ${i.meta}`}`}>
                        {i.logrado ? <IconoCuadro nombre="ribbon" color="verde" /> : <Ionicons name="lock-closed-outline" size={icono.normal} color={p.textoSecundario} style={styles.candado} />}
                        <View style={{ flex: 1 }}>
                            <Texto variante="cuerpoFuerte">{i.nombre}</Texto>
                            <Texto variante="secundario" color={i.logrado ? 'exitoTexto' : 'textoSecundario'}>{i.logrado ? '✓ Conseguida' : `Meta: ${i.meta}`}</Texto>
                        </View>
                    </View>
                ))}
                <Boton variante="secundario" color="naranja" texto="Ver todos mis logros" icono="trophy-outline" hint="Abre Mi progreso" onPress={() => router.push('/estadisticas')} />
            </Tarjeta>

            <Boton
                variante="secundario"
                texto="Cerrar sesión"
                icono="log-out-outline"
                hint="Te pedirá confirmar antes de salir"
                onPress={handleLogout}
            />

            {/* Activar la verificación en dos pasos */}
            <Modal
                visible={mfaModalVisible}
                transparent
                animationType={reducirMovimiento ? 'none' : 'fade'}
                onRequestClose={() => setMfaModalVisible(false)}
            >
                <View style={[styles.velo, { backgroundColor: p.velo }]}>
                    <ScrollView contentContainerStyle={styles.veloScroll}>
                        <View style={[styles.dialogo, { backgroundColor: p.fondoSecundario }]} accessibilityViewIsModal>
                            <Texto variante="titulo1" centrado>Activar la verificación</Texto>
                            <Texto>1. Abre tu app de verificación (por ejemplo, Google Authenticator) y escanea este código:</Texto>
                            {mfaQrCode ? (
                                <Image
                                    source={{ uri: mfaQrCode }}
                                    style={styles.qr}
                                    resizeMode="contain"
                                    accessibilityLabel="Código QR para la app de verificación"
                                />
                            ) : (
                                <ActivityIndicator size="large" color={p.acento} />
                            )}
                            <Texto variante="secundario">¿No puedes escanear? Escribe este código en la app:</Texto>
                            <Texto variante="cuerpoFuerte" color="acentoTexto" selectable style={{ letterSpacing: 2 }}>{mfaSecret}</Texto>
                            <Texto>2. Escribe el código de 6 números que te muestra la app:</Texto>
                            <Campo
                                etiqueta="Código de 6 números"
                                keyboardType="numeric"
                                maxLength={6}
                                value={mfaTokenInput}
                                onChangeText={(t) => { setMfaTokenInput(t); setErrorMfa(''); }}
                                error={errorMfa}
                            />
                            <Boton texto="Verificar y activar" icono="checkmark-circle-outline" cargando={mfaLoading} onPress={handleVerifyMfa} />
                            <Boton variante="secundario" texto="Cancelar" icono="close" onPress={() => { setMfaModalVisible(false); setErrorMfa(''); }} />
                        </View>
                    </ScrollView>
                </View>
            </Modal>
        </Pantalla>
    );
}

const styles = StyleSheet.create({
    centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: espacio.s, minHeight: 300 },
    persona: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
    avatar: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
    correo: Platform.OS === 'web' ? ({ wordBreak: 'break-all' } as any) : {},
    cifras: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion },
    cifra: { flexGrow: 1, flexBasis: 90, alignItems: 'center', padding: espacio.s, borderRadius: radio },
    filaIcono: { flexDirection: 'row', alignItems: 'center', gap: espacio.xs + 4 },
    tamanos: { flexDirection: 'row', flexWrap: 'wrap', gap: tactil.separacion },
    tamano: { flexGrow: 1, flexBasis: 90, minHeight: 84, alignItems: 'center', justifyContent: 'center', borderRadius: radio, borderWidth: 2, padding: espacio.xs },
    candado: { width: 44, textAlign: 'center' },
    insignia: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, padding: espacio.s, borderRadius: radio, minHeight: tactil.minimo },
    velo: { flex: 1 },
    veloScroll: { flexGrow: 1, justifyContent: 'center', padding: espacio.s },
    dialogo: { width: '100%', maxWidth: 520, alignSelf: 'center', borderRadius: radio, padding: espacio.m, gap: espacio.s },
    qr: { width: 220, height: 220, alignSelf: 'center', backgroundColor: '#FFFFFF' },
});
