import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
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
import SiNo from '../components/ui/SiNo';
import Casilla from '../components/ui/Casilla';
import Campo from '../components/ui/Campo';
import IconoCuadro from '../components/ui/IconoCuadro';

// Las claves deben coincidir con PREGUNTAS_TAMIZAJE de VitalBackend/utils/nivel.js
const PREGUNTAS = [
    { clave: 'indicacion_medica', texto: '¿Su médico le ha dicho que no haga ejercicio?' },
    { clave: 'dolor_pecho', texto: '¿Siente dolor en el pecho cuando hace esfuerzo?' },
    { clave: 'caida_ultimo_anio', texto: '¿Se ha caído en los últimos 12 meses?' },
    { clave: 'usa_apoyo', texto: '¿Usa bastón, andadera u otro apoyo para caminar?' },
    { clave: 'dolor_limita', texto: '¿Tiene algún dolor que le limite al moverse?' },
    { clave: 'mareos', texto: '¿Ha tenido mareos o desmayos recientemente?' },
    { clave: 'miedo_caer', texto: '¿Le da miedo caerse al caminar o al levantarse?' },
];

const NIVELES: Record<number, { nombre: string; descripcion: string }> = {
    0: { nombre: 'Consulta médica', descripcion: 'Por ahora no te mostraremos rutinas. Consulta a tu médico y repite la valoración cuando te autorice.' },
    1: { nombre: 'Nivel 1 · Suave', descripcion: 'Ejercicios sentados o con apoyo, de muy baja intensidad.' },
    2: { nombre: 'Nivel 2 · Moderado', descripcion: 'Ejercicios de pie con apoyo cercano y movimientos controlados.' },
    3: { nombre: 'Nivel 3 · Activo', descripcion: 'Ejercicios de fuerza, equilibrio y resistencia moderada.' },
};

type Respuestas = Record<string, boolean | undefined>;
type Errores = { preguntas?: string; puntaje?: string; aplicador?: string; fecha?: string };

// Explicación sencilla del resultado (sin términos técnicos)
function mensajeResultado(nivel: number | null, conPrueba: boolean): string {
    if (nivel === 0) return 'Por tus respuestas, consulta a tu médico antes de hacer ejercicio. Cuando te autorice, vuelve a responder las preguntas.';
    if (conPrueba) return 'Calculamos tu nivel con tus respuestas y con tu prueba de equilibrio.';
    return 'Calculamos tu nivel con tus respuestas. Si un profesional te hace una prueba de equilibrio, podremos ajustarlo.';
}

export default function ValoracionScreen() {
    const router = useRouter();
    const { paleta: p } = useTheme();
    const [respuestas, setRespuestas] = useState<Respuestas>({});
    const [conBerg, setConBerg] = useState(false);
    const [puntajeBerg, setPuntajeBerg] = useState('');
    const [aplicador, setAplicador] = useState('');
    const [fechaBerg, setFechaBerg] = useState('');
    const [guardando, setGuardando] = useState(false);
    const [cargando, setCargando] = useState(true);
    const [resultado, setResultado] = useState<{ nivel: number | null; mensaje: string } | null>(null);
    // Errores en lenguaje cotidiano que se muestran junto al campo que falló
    const [errores, setErrores] = useState<Errores>({});

    // Si ya existe una valoración, se muestra el nivel actual
    useEffect(() => {
        (async () => {
            try {
                const res = await fetchSeguro(`${API_URL}/valoracion`);
                const data = await res.json();
                if (data.success && !data.consentimiento) {
                    router.replace('/consentimiento');
                    return;
                }
                if (data.success && data.nivel !== null) {
                    setResultado({ nivel: data.nivel, mensaje: 'Este es tu nivel actual. Puedes repetir la valoración si tu condición cambió.' });
                }
            } catch (e) {
                console.log('No se pudo cargar la valoración:', e);
            } finally {
                setCargando(false);
            }
        })();
    }, []);

    const completas = PREGUNTAS.every(p => typeof respuestas[p.clave] === 'boolean');
    const faltantes = PREGUNTAS.map((p, i) => (typeof respuestas[p.clave] === 'boolean' ? null : i + 1)).filter(Boolean) as number[];
    const respondidas = PREGUNTAS.length - faltantes.length;

    const enviar = async () => {
        // Mismas reglas de validación que antes; ahora el aviso aparece junto al campo
        const nuevos: Errores = {};
        if (!completas) {
            nuevos.preguntas = faltantes.length === 1
                ? `Te falta responder la pregunta ${faltantes[0]}.`
                : `Te faltan ${faltantes.length} preguntas: ${faltantes.join(', ')}.`;
        }
        if (conBerg) {
            const puntaje = Number(puntajeBerg);
            if (!Number.isInteger(puntaje) || puntaje < 0 || puntaje > 56) {
                nuevos.puntaje = 'Escribe un número del 0 al 56.';
            }
            if (aplicador.trim().length < 3) {
                nuevos.aplicador = 'Escribe el nombre de quien te hizo la prueba.';
            }
            if (fechaBerg && !/^\d{4}-\d{2}-\d{2}$/.test(fechaBerg)) {
                nuevos.fecha = 'Escribe la fecha así: año-mes-día, por ejemplo 2026-03-15.';
            }
        }
        setErrores(nuevos);
        if (Object.keys(nuevos).length > 0) return;

        setGuardando(true);
        try {
            const resT = await fetchSeguro(`${API_URL}/valoracion/tamizaje`, {
                method: 'POST',
                body: JSON.stringify({ respuestas }),
            });
            let data = await resT.json();
            if (data.success && conBerg) {
                const resB = await fetchSeguro(`${API_URL}/valoracion/berg`, {
                    method: 'POST',
                    body: JSON.stringify({
                        puntaje: Number(puntajeBerg),
                        aplicador: aplicador.trim(),
                        fecha_aplicacion: fechaBerg || null,
                    }),
                });
                data = await resB.json();
            }
            if (data.success) {
                setResultado({ nivel: data.nivel, mensaje: mensajeResultado(data.nivel, conBerg) });
            } else {
                // Los mensajes del servidor usan términos técnicos; se muestra uno sencillo
                avisar('No se pudo guardar', 'Revisa tus respuestas e inténtalo de nuevo.');
            }
        } catch {
            avisar('No hay conexión', 'Revisa tu internet e inténtalo de nuevo.');
        } finally {
            setGuardando(false);
        }
    };

    if (cargando) {
        return (
            <Pantalla ancho="normal" desplazable={false}>
                <View style={styles.centro} accessible accessibilityLabel="Cargando">
                    <ActivityIndicator size="large" color={p.acento} />
                    <Texto variante="secundario">Cargando…</Texto>
                </View>
            </Pantalla>
        );
    }

    if (resultado && resultado.nivel !== null) {
        const info = NIVELES[resultado.nivel];
        const consultar = resultado.nivel === 0;
        return (
            <Pantalla ancho="normal">
                <Encabezado titulo="Tu nivel" />
                <Tarjeta tono={consultar ? 'alerta' : 'acento'}>
                    <View style={styles.filaIcono}>
                        <Ionicons
                            name={consultar ? 'medkit-outline' : 'speedometer-outline'}
                            size={icono.grande}
                            color={consultar ? p.peligroTexto : p.textoSobreAcentoSuave}
                        />
                        <Texto variante="titulo2" color={consultar ? 'peligroTexto' : 'textoSobreAcentoSuave'} style={{ flex: 1 }}>
                            {info.nombre}
                        </Texto>
                    </View>
                    <Texto variante="cuerpoFuerte" color={consultar ? 'texto' : 'textoSobreAcentoSuave'}>{info.descripcion}</Texto>
                    <Texto color={consultar ? 'texto' : 'textoSobreAcentoSuave'}>{resultado.mensaje}</Texto>
                </Tarjeta>

                <Boton
                    texto={consultar ? 'Ir al inicio' : 'Ver mis ejercicios'}
                    icono="arrow-forward"
                    hint="Abre la pantalla de Inicio"
                    onPress={() => router.replace('/home')}
                />
                <Boton
                    variante="secundario"
                    texto="Repetir la valoración"
                    icono="refresh"
                    hint="Vuelve a mostrar las 7 preguntas"
                    onPress={() => { setResultado(null); setRespuestas({}); setErrores({}); }}
                />
            </Pantalla>
        );
    }

    return (
        <Pantalla ancho="normal">
            <Encabezado
                titulo="Valoración inicial"
                subtitulo="Responde con sinceridad. Así te mostraremos solo ejercicios seguros para ti."
            />

            <Texto variante="cuerpoFuerte" accessibilityLiveRegion="polite">
                Respondiste {respondidas} de {PREGUNTAS.length} preguntas
            </Texto>

            {PREGUNTAS.map((pregunta, i) => {
                const falta = !!errores.preguntas && typeof respuestas[pregunta.clave] !== 'boolean';
                return (
                    <Tarjeta key={pregunta.clave} style={falta ? { borderColor: p.peligro, borderWidth: 3 } : undefined}>
                        <View style={styles.filaIcono}>
                            <IconoCuadro nombre="help" color="rosa" tamano={36} />
                            <Texto variante="etiqueta" colorSeccion="rosa">Pregunta {i + 1} de {PREGUNTAS.length}</Texto>
                        </View>
                        <Texto variante="cuerpoFuerte">{pregunta.texto}</Texto>
                        <SiNo
                            pregunta={pregunta.texto}
                            valor={respuestas[pregunta.clave]}
                            onCambiar={(valor) => setRespuestas(r => ({ ...r, [pregunta.clave]: valor }))}
                            color="rosa"
                        />
                        {falta && (
                            <View style={styles.filaIcono}>
                                <Ionicons name="alert-circle" size={24} color={p.peligroTexto} />
                                <Texto variante="cuerpoFuerte" color="peligroTexto" style={{ flex: 1 }}>Falta esta respuesta</Texto>
                            </View>
                        )}
                    </Tarjeta>
                );
            })}

            {/* Escala de Berg: solo la registra un profesional o cuidador capacitado (RD03) */}
            <Casilla
                texto="Un profesional me hizo una prueba de equilibrio"
                marcada={conBerg}
                onCambiar={() => setConBerg(v => !v)}
                hint="Muestra los datos de la prueba para escribirlos"
            />

            {conBerg && (
                <Tarjeta>
                    <Campo
                        etiqueta="Puntaje total de la prueba"
                        // Ayuda para el profesional que captura el dato (RD03): única mención del nombre técnico
                        ayuda="Escala de Berg, de 0 a 56"
                        value={puntajeBerg}
                        onChangeText={setPuntajeBerg}
                        keyboardType="numeric"
                        maxLength={2}
                        placeholder="Ej. 42"
                        error={errores.puntaje}
                    />
                    <Campo
                        etiqueta="¿Quién te hizo la prueba?"
                        value={aplicador}
                        onChangeText={setAplicador}
                        placeholder="Nombre del fisioterapeuta o cuidador"
                        error={errores.aplicador}
                    />
                    <Campo
                        etiqueta="Fecha de la prueba (opcional)"
                        ayuda="Año-mes-día, por ejemplo 2026-03-15"
                        value={fechaBerg}
                        onChangeText={setFechaBerg}
                        placeholder="AAAA-MM-DD"
                        error={errores.fecha}
                    />
                    <Texto variante="secundario">
                        No intentes hacer esta prueba tú solo: incluye ejercicios de equilibrio que deben hacerse con supervisión.
                    </Texto>
                </Tarjeta>
            )}

            {errores.preguntas ? (
                <View style={styles.filaIcono} accessibilityRole="alert">
                    <Ionicons name="alert-circle" size={24} color={p.peligroTexto} />
                    <Texto variante="cuerpoFuerte" color="peligroTexto" style={{ flex: 1 }}>{errores.preguntas}</Texto>
                </View>
            ) : !completas ? (
                <Texto variante="secundario">Responde las {PREGUNTAS.length} preguntas para ver tu nivel.</Texto>
            ) : null}

            <Boton
                texto="Ver mi nivel"
                color="rosa"
                icono="checkmark-circle-outline"
                hint={completas ? 'Guarda tus respuestas y muestra tu nivel' : 'Te dirá qué preguntas faltan'}
                cargando={guardando}
                onPress={enviar}
            />
        </Pantalla>
    );
}

const styles = StyleSheet.create({
    centro: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: espacio.s, minHeight: 300 },
    filaIcono: { flexDirection: 'row', alignItems: 'center', gap: espacio.xs + 4 },
});
