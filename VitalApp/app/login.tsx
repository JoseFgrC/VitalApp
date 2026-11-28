import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Platform, Image, KeyboardAvoidingView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { sesion } from '../utils/sesion';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { API_URL } from '../constants/config';
import { espacio, radioTarjeta, icono } from '../constants/theme';
import { fetchSeguro, rutaInicial } from '../utils/api';
import { avisar } from '../utils/dialogos';
import { useTheme } from '../hooks/useTheme';
import Pantalla from '../components/ui/Pantalla';
import Tarjeta from '../components/ui/Tarjeta';
import Texto from '../components/ui/Texto';
import Boton from '../components/ui/Boton';
import Campo from '../components/ui/Campo';
import Opciones from '../components/ui/Opciones';
import IconoCuadro from '../components/ui/IconoCuadro';

WebBrowser.maybeCompleteAuthSession();

// Quita los márgenes del navegador (solo web). El color de fondo lo pone app/_layout.tsx según el tema.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const styleId = 'vitalapp-login-fullscreen';
    if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
            html, body { margin: 0 !important; padding: 0 !important; width: 100% !important; height: 100% !important; overflow: hidden; }
            #root { margin: 0 !important; padding: 0 !important; width: 100% !important; height: 100% !important; display: flex; }
        `;
        document.head.appendChild(style);
    }
}

// Imagen fija (sin animaciones): adulto mayor activo
const IMAGEN = require('../assets/images/senior_fitness_bg.png');

type ErroresRegistro = { nombre?: string; fecha?: string; peso?: string; email?: string; password?: string; general?: string };

export default function LoginScreen() {
    const { paleta: p } = useTheme();
    // Aviso cuando se llega aquí porque la sesión terminó (ver sesionTerminada en utils/api.ts)
    const [avisoSesion, setAvisoSesion] = useState('');
    useEffect(() => {
        sesion.getItem('avisoSesion').then((m) => {
            if (m) {
                setAvisoSesion(m);
                sesion.removeItem('avisoSesion');
            }
        }).catch(() => {});
    }, []);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isRegistering, setIsRegistering] = useState(false);
    // Registro en 2 pasos: 1 = tus datos, 2 = tu cuenta (mismos campos y validaciones que antes)
    const [pasoRegistro, setPasoRegistro] = useState<1 | 2>(1);
    const [cargando, setCargando] = useState(false);
    const [errorLogin, setErrorLogin] = useState('');
    // Falta el correo: el aviso va junto al campo de correo
    const [errorCorreo, setErrorCorreo] = useState('');
    const [erroresRegistro, setErroresRegistro] = useState<ErroresRegistro>({});
    const [errorMfa, setErrorMfa] = useState('');
    const [cuentaCreada, setCuentaCreada] = useState(false);
    const [nombre, setNombre] = useState('');
    const [tipoCuenta, setTipoCuenta] = useState<'usuario' | 'cuidador'>('usuario');
    const [fechaNacimiento, setFechaNacimiento] = useState('');
    const [peso, setPeso] = useState('');
    const [altura, setAltura] = useState('');
    const [genero, setGenero] = useState<'M' | 'F' | 'Otro'>('Otro');
    const [telefono, setTelefono] = useState('');
    const [nivelActividad, setNivelActividad] = useState<'sedentario' | 'ligero' | 'moderado' | 'activo'>('sedentario');
    const [requiresMfa, setRequiresMfa] = useState(false);
    const [mfaToken, setMfaToken] = useState('');
    // Token temporal (5 min) que entrega el backend tras la contraseña; se canjea con el código de la app autenticadora
    const [tempMfaToken, setTempMfaToken] = useState<string | null>(null);
    const router = useRouter();

    // ── GOOGLE SSO HOOK ───────────────────────────────────────────────────────
    const [, response] = Google.useIdTokenAuthRequest({
        clientId: '691441001085-m589115m0oplaunqp33l74jkpc6j3vf0.apps.googleusercontent.com',
        webClientId: '691441001085-m589115m0oplaunqp33l74jkpc6j3vf0.apps.googleusercontent.com',
    });

    useEffect(() => {
        if (response?.type === 'success') {
            // Google puede devolver el token en distintos campos según el flujo (web vs nativo)
            const id_token = response.params?.id_token || (response.authentication as any)?.idToken;
            if (id_token) {
                handleRealGoogleOAuth(id_token);
            } else {
                avisar('No se pudo entrar con Google', 'Inténtalo de nuevo o entra con tu correo y contraseña.');
            }
        } else if (response?.type === 'error') {
            avisar('No se pudo entrar con Google', 'Inténtalo de nuevo o entra con tu correo y contraseña.');
        }
    }, [response]);

    const guardarSesion = async (u: any, token: string | undefined) => {
        await sesion.setItem('userId', u.id_usuario.toString());
        await sesion.setItem('userName', u.nombre || '');
        await sesion.setItem('userEmail', u.email || '');
        await sesion.setItem('userAge', (u.edad ?? '').toString());
        await sesion.setItem('userRol', u.rol || 'usuario');
        if (token) await sesion.setItem('jwtToken', token);
        router.replace(await rutaInicial(u.rol || 'usuario'));
    };

    // ── LOGIN ─────────────────────────────────────────────────────────────────
    const handleLogin = async () => {
        if (!email || !password) {
            setErrorCorreo(!email ? 'Escribe tu correo.' : '');
            setErrorLogin(!password ? 'Escribe tu contraseña.' : '');
            return;
        }
        setErrorCorreo('');
        setErrorLogin('');
        setCargando(true);
        try {
            const res = await fetchSeguro(`${API_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ email, password_hash: password }),
            });
            const data = await res.json();
            if (data.success) {
                if (data.requiresMfa) {
                    setRequiresMfa(true);
                    setTempMfaToken(data.mfaToken);
                    return;
                }
                await guardarSesion(data.user, data.token);
            } else {
                setErrorLogin('El correo o la contraseña no son correctos. Revísalos e inténtalo de nuevo.');
                setPassword('');
            }
        } catch {
            setErrorLogin('No hay conexión. Revisa tu internet e inténtalo de nuevo.');
        } finally {
            setCargando(false);
        }
    };

    // ── MFA VERIFICACIÓN ──────────────────────────────────────────────────────
    const handleMfaVerify = async () => {
        if (!mfaToken) {
            setErrorMfa('Escribe el código de 6 números.');
            return;
        }
        setErrorMfa('');
        setCargando(true);
        try {
            const res = await fetchSeguro(`${API_URL}/mfa/verify-login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mfaToken: tempMfaToken, token: mfaToken }),
            });
            const data = await res.json();
            if (data.success) {
                await guardarSesion(data.user, data.token);
            } else if (res.status === 429) {
                setErrorMfa('Escribiste el código mal varias veces. Espera unos minutos e inténtalo de nuevo.');
            } else {
                setErrorMfa('Ese código no es correcto. Revisa tu app de verificación e inténtalo de nuevo.');
            }
        } catch {
            setErrorMfa('No hay conexión. Revisa tu internet e inténtalo de nuevo.');
        } finally {
            setCargando(false);
        }
    };

    // ── REGISTRO ──────────────────────────────────────────────────────────────
    // Mismas reglas que antes, separadas por paso: el paso 1 revisa nombre, fecha (AAAA-MM-DD)
    // y peso (solo adulto mayor); el paso 2 revisa correo y contraseña.
    const revisarPaso1 = (): ErroresRegistro => {
        const e: ErroresRegistro = {};
        if (!nombre) e.nombre = 'Escribe tu nombre completo.';
        if (!fechaNacimiento) e.fecha = 'Escribe tu fecha de nacimiento.';
        else if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaNacimiento)) e.fecha = 'Escríbela así: año-mes-día, por ejemplo 1950-05-10.';
        if (tipoCuenta !== 'cuidador' && !peso) e.peso = 'Escribe tu peso en kilos.';
        return e;
    };

    const siguientePaso = () => {
        const e = revisarPaso1();
        setErroresRegistro(e);
        if (Object.keys(e).length === 0) setPasoRegistro(2);
    };

    const handleRegister = async () => {
        const e = revisarPaso1();
        if (!email) e.email = 'Escribe tu correo.';
        if (!password) e.password = 'Escribe una contraseña.';
        setErroresRegistro(e);
        if (e.nombre || e.fecha || e.peso) { setPasoRegistro(1); return; }
        if (Object.keys(e).length > 0) return;

        setCargando(true);
        try {
            const res = await fetchSeguro(`${API_URL}/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    // Los datos de salud no se envían aquí: se capturan después del consentimiento (RN01)
                    nombre, email, password_hash: password, fecha_nacimiento: fechaNacimiento,
                    peso: peso ? parseFloat(peso) : null, altura: altura ? parseFloat(altura) : null,
                    genero, telefono: telefono || null, nivel_actividad: nivelActividad, rol: tipoCuenta,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setCuentaCreada(true);
                setIsRegistering(false);
                setPasoRegistro(1);
                setNombre(''); setFechaNacimiento(''); setPeso(''); setAltura('');
                setGenero('Otro'); setTelefono(''); setNivelActividad('sedentario');
                setPassword(''); setEmail(''); setTipoCuenta('usuario');
                setErroresRegistro({});
            } else if (/registrad/i.test(data.message || '')) {
                setErroresRegistro({ email: 'Ese correo ya tiene una cuenta. Inicia sesión o usa otro correo.' });
            } else {
                setErroresRegistro({ general: 'No se pudo crear la cuenta. Revisa tus datos e inténtalo de nuevo.' });
            }
        } catch {
            setErroresRegistro({ general: 'No hay conexión. Revisa tu internet e inténtalo de nuevo.' });
        } finally {
            setCargando(false);
        }
    };

    // ── OAUTH2 (Google SSO REAL) ──────────────────────────────────────────────
    const handleRealGoogleOAuth = async (idToken: string) => {
        setCargando(true);
        try {
            const res = await fetchSeguro(`${API_URL}/auth/google`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: idToken }),
            });
            const data = await res.json();
            if (data.success && data.requiresMfa) {
                // La cuenta tiene verificación en dos pasos: Google no la omite
                setRequiresMfa(true);
                setTempMfaToken(data.mfaToken);
            } else if (data.success) {
                await guardarSesion(data.user, data.token);
            } else {
                avisar('No se pudo entrar con Google', 'Inténtalo de nuevo o entra con tu correo y contraseña.');
            }
        } catch {
            avisar('No hay conexión', 'Revisa tu internet e inténtalo de nuevo.');
        } finally {
            setCargando(false);
        }
    };

    const cambiarModo = (registrar: boolean) => {
        setIsRegistering(registrar);
        setPasoRegistro(1);
        setErrorLogin('');
        setErrorCorreo('');
        setErroresRegistro({});
        setCuentaCreada(false);
    };

    const esUsuario = tipoCuenta === 'usuario';

    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <Pantalla ancho="pequeno" centradoVertical>
                {/* Marca e imagen fija (decorativa) */}
                <View style={styles.marca}>
                    <Image source={IMAGEN} style={styles.imagen} resizeMode="cover" accessibilityIgnoresInvertColors accessible={false} />
                    <View style={styles.nombreApp}>
                        <IconoCuadro nombre="fitness" color="verde" />
                        <Texto variante="titulo1" accessibilityRole="header">VitalApp</Texto>
                    </View>
                    <Texto variante="secundario">Tu bienestar, cada día</Texto>
                </View>

                {requiresMfa ? (
                    // ── Verificación en dos pasos ──
                    <Tarjeta>
                        <Texto variante="tituloGrande">Verificación</Texto>
                        <Texto variante="secundario">Escribe el código que aparece en tu app de verificación.</Texto>
                        <Campo
                            etiqueta="Código de 6 números"
                            value={mfaToken}
                            onChangeText={(t) => { setMfaToken(t); setErrorMfa(''); }}
                            keyboardType="numeric"
                            placeholder="123456"
                            maxLength={6}
                            error={errorMfa}
                        />
                        <Boton texto="Verificar y entrar" icono="log-in-outline" cargando={cargando} onPress={handleMfaVerify} hint="Revisa el código y abre tu cuenta" />
                        <Boton
                            variante="secundario"
                            texto="Volver al inicio de sesión"
                            icono="arrow-back"
                            onPress={() => { setRequiresMfa(false); setMfaToken(''); setErrorMfa(''); }}
                        />
                    </Tarjeta>
                ) : !isRegistering ? (
                    // ── Iniciar sesión ──
                    <Tarjeta>
                        <Texto variante="tituloGrande">Iniciar sesión</Texto>
                        <Texto variante="secundario">Bienvenido de nuevo</Texto>

                        {avisoSesion ? (
                            <Tarjeta tono="aviso" style={{ padding: espacio.s }}>
                                <View style={styles.filaIcono}>
                                    <Ionicons name="time-outline" size={icono.normal} color={p.avisoTexto} />
                                    <Texto color="avisoTexto" style={{ flex: 1 }}>{avisoSesion}</Texto>
                                </View>
                            </Tarjeta>
                        ) : null}
                        {cuentaCreada ? (
                            <Tarjeta tono="exito" style={{ padding: espacio.s }} accessibilityLiveRegion="polite">
                                <View style={styles.filaIcono}>
                                    <Ionicons name="checkmark-circle" size={icono.normal} color={p.exitoTexto} />
                                    <Texto variante="cuerpoFuerte" color="exitoTexto" style={{ flex: 1 }}>¡Cuenta creada! Ya puedes iniciar sesión.</Texto>
                                </View>
                            </Tarjeta>
                        ) : null}

                        <Campo
                            etiqueta="Correo"
                            value={email}
                            onChangeText={(t) => { setEmail(t); setErrorCorreo(''); }}
                            placeholder="tu@correo.com"
                            autoCapitalize="none"
                            keyboardType="email-address"
                            autoComplete="email"
                            textContentType="emailAddress"
                            error={errorCorreo}
                        />
                        <Campo
                            etiqueta="Contraseña"
                            contrasena
                            value={password}
                            onChangeText={(t) => { setPassword(t); setErrorLogin(''); }}
                            autoComplete="current-password"
                            textContentType="password"
                            error={errorLogin}
                            onSubmitEditing={handleLogin}
                        />
                        <Boton texto="Entrar" icono="log-in-outline" cargando={cargando} onPress={handleLogin} hint="Abre tu cuenta" />

                        <View style={[styles.separador, { backgroundColor: p.borde }]} />
                        <Texto variante="secundario" centrado>¿Eres nuevo aquí?</Texto>
                        <Boton variante="secundario" texto="Crear una cuenta nueva" icono="person-add-outline" onPress={() => cambiarModo(true)} hint="Muestra el registro en 2 pasos" />
                    </Tarjeta>
                ) : (
                    // ── Crear cuenta en 2 pasos ──
                    <Tarjeta>
                        <Texto variante="etiqueta" color="acentoTexto">Paso {pasoRegistro} de 2</Texto>
                        <Texto variante="tituloGrande">{pasoRegistro === 1 ? 'Tus datos' : 'Tu cuenta'}</Texto>
                        <Texto variante="secundario">
                            {pasoRegistro === 1
                                ? 'Los campos con * son obligatorios. Tus datos de salud se piden después, cuando aceptes el aviso de privacidad.'
                                : 'Con este correo y contraseña entrarás a VitalApp.'}
                        </Texto>

                        {pasoRegistro === 1 ? (
                            <>
                                <Opciones
                                    etiqueta="¿Quién va a usar esta cuenta?"
                                    valor={tipoCuenta}
                                    onCambiar={setTipoCuenta}
                                    opciones={[
                                        { valor: 'usuario', texto: 'Soy adulto mayor' },
                                        { valor: 'cuidador', texto: 'Soy cuidador o familiar' },
                                    ]}
                                />
                                <Campo etiqueta="Nombre completo *" value={nombre} onChangeText={setNombre} placeholder="Ej: Juan Pérez" error={erroresRegistro.nombre} autoComplete="name" />
                                <Campo
                                    etiqueta="Fecha de nacimiento *"
                                    ayuda="Año-mes-día, por ejemplo 1950-05-10"
                                    value={fechaNacimiento}
                                    onChangeText={setFechaNacimiento}
                                    placeholder="AAAA-MM-DD"
                                    error={erroresRegistro.fecha}
                                />
                                {esUsuario && (
                                    <>
                                        <Campo etiqueta="Peso en kilos *" value={peso} onChangeText={setPeso} keyboardType="numeric" placeholder="Ej: 75.5" error={erroresRegistro.peso} />
                                        <Campo etiqueta="Estatura en metros" value={altura} onChangeText={setAltura} keyboardType="numeric" placeholder="Ej: 1.70" />
                                    </>
                                )}
                                <Opciones
                                    etiqueta="Género"
                                    valor={genero}
                                    onCambiar={setGenero}
                                    opciones={[
                                        { valor: 'M', texto: 'Masculino' },
                                        { valor: 'F', texto: 'Femenino' },
                                        { valor: 'Otro', texto: 'Otro' },
                                    ]}
                                />
                                <Campo etiqueta="Teléfono" value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" placeholder="Ej: 312 123 4567" autoComplete="tel" />
                                {esUsuario && (
                                    <Opciones
                                        etiqueta="¿Qué tanto te mueves en un día normal?"
                                        valor={nivelActividad}
                                        onCambiar={setNivelActividad}
                                        opciones={[
                                            { valor: 'sedentario', texto: 'Sedentario: casi no me muevo' },
                                            { valor: 'ligero', texto: 'Ligero: camino un poco' },
                                            { valor: 'moderado', texto: 'Moderado: me muevo seguido' },
                                            { valor: 'activo', texto: 'Activo: hago ejercicio' },
                                        ]}
                                    />
                                )}
                                <Boton texto="Siguiente" icono="arrow-forward" onPress={siguientePaso} hint="Pasa a escribir tu correo y contraseña" />
                            </>
                        ) : (
                            <>
                                <Campo
                                    etiqueta="Correo *"
                                    value={email}
                                    onChangeText={setEmail}
                                    placeholder="tu@correo.com"
                                    autoCapitalize="none"
                                    keyboardType="email-address"
                                    autoComplete="email"
                                    error={erroresRegistro.email}
                                />
                                <Campo
                                    etiqueta="Contraseña *"
                                    contrasena
                                    value={password}
                                    onChangeText={setPassword}
                                    autoComplete="new-password"
                                    error={erroresRegistro.password}
                                />
                                {erroresRegistro.general ? (
                                    <View style={styles.filaIcono} accessibilityRole="alert">
                                        <Ionicons name="alert-circle" size={24} color={p.peligroTexto} />
                                        <Texto variante="cuerpoFuerte" color="peligroTexto" style={{ flex: 1 }}>{erroresRegistro.general}</Texto>
                                    </View>
                                ) : null}
                                <Boton texto="Crear mi cuenta" icono="checkmark-circle-outline" cargando={cargando} onPress={handleRegister} hint="Crea tu cuenta con estos datos" />
                                <Boton variante="secundario" texto="Volver a tus datos" icono="arrow-back" onPress={() => setPasoRegistro(1)} />
                            </>
                        )}

                        <View style={[styles.separador, { backgroundColor: p.borde }]} />
                        <Texto variante="secundario" centrado>¿Ya tienes cuenta?</Texto>
                        <Boton variante="secundario" texto="Iniciar sesión" icono="log-in-outline" onPress={() => cambiarModo(false)} />
                    </Tarjeta>
                )}
            </Pantalla>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    marca: { alignItems: 'center', gap: 4, marginBottom: espacio.xs },
    // Foto fija de máximo 160 px de alto (pantalla pequeña: tarjeta de 480 px)
    imagen: { width: '100%', height: 140, borderRadius: radioTarjeta, marginBottom: espacio.s },
    nombreApp: { flexDirection: 'row', alignItems: 'center', gap: espacio.xs },
    filaIcono: { flexDirection: 'row', alignItems: 'center', gap: espacio.xs + 4 },
    separador: { height: 1, marginVertical: espacio.xs },
});
