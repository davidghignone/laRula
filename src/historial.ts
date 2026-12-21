import { NUMEROS_INICIALES } from './ruletaDatos';

export type SentidoGiro = 'horario' | 'antihorario';
export interface Tirada {
  numero: number;
  sentido: SentidoGiro;
  /** Posición cronológica original, desde 0. Los huecos no se renumeran. */
  secuencia: number;
}
export interface EstadoHistorial {
  version: 2;
  historial: Tirada[];
  sentidoProxima: SentidoGiro;
  siguienteSecuencia: number;
}
export const STORAGE_KEY = 'larula_historial_manual_v2';
export const LEGACY_KEY = 'larula_historial_manual_v1';

export const esNumeroRuleta = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 36;
const esSentido = (s: unknown): s is SentidoGiro => s === 'horario' || s === 'antihorario';
const esObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const esSecuencia = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

export const opuesto = (s: SentidoGiro): SentidoGiro => s === 'horario' ? 'antihorario' : 'horario';

export function parsearNumeroManual(texto: string): number | null {
  const limpio = texto.trim();
  if (!/^\d{1,2}$/.test(limpio)) return null;
  const n = Number(limpio);
  return esNumeroRuleta(n) ? n : null;
}

export function estadoVacio(sentidoProxima: SentidoGiro = 'horario'): EstadoHistorial {
  return { version: 2, historial: [], sentidoProxima, siguienteSecuencia: 0 };
}

export function construirDesdeIniciales(
  numeros: readonly number[] = NUMEROS_INICIALES,
  sentidoUltima: SentidoGiro = 'antihorario'
): EstadoHistorial {
  const historial = [...numeros].reverse().map((numero, secuencia) => {
    if (!esNumeroRuleta(numero)) throw new Error('Número inicial inválido.');
    return { numero, secuencia, sentido: (numeros.length - 1 - secuencia) % 2 === 0 ? sentidoUltima : opuesto(sentidoUltima) };
  });
  return { version: 2, historial, sentidoProxima: historial.length ? opuesto(sentidoUltima) : 'horario', siguienteSecuencia: historial.length };
}

/** Valida completamente antes de aceptar. El formato v1 es un array cronológico. */
export function validarEstado(valor: unknown): EstadoHistorial {
  const legado = Array.isArray(valor);
  if (!legado && (!esObjeto(valor) || valor.version !== 2 || !Array.isArray(valor.historial))) {
    throw new Error('Formato JSON desconocido. Se esperaba una copia v2 o un historial v1.');
  }
  const registros: unknown[] = legado ? valor : (valor as Record<string, unknown>).historial as unknown[];
  let anterior = -1;
  const historial = registros.map((t, i): Tirada => {
    if (!esObjeto(t) || !esNumeroRuleta(t.numero) || !esSentido(t.sentido)) {
      throw new Error(`Tirada ${i + 1}: número o sentido inválido.`);
    }
    const secuencia = legado ? i : t.secuencia;
    if (!esSecuencia(secuencia) || secuencia <= anterior) {
      throw new Error(`Tirada ${i + 1}: secuencia inválida o fuera de orden.`);
    }
    anterior = secuencia;
    return { numero: t.numero, sentido: t.sentido, secuencia };
  });
  if (legado) {
    return { version: 2, historial, siguienteSecuencia: historial.length,
      sentidoProxima: historial.length ? opuesto(historial[historial.length - 1].sentido) : 'horario' };
  }
  const v = valor as Record<string, unknown>;
  if (!esSentido(v.sentidoProxima) || !esSecuencia(v.siguienteSecuencia) ||
      v.siguienteSecuencia <= anterior || v.siguienteSecuencia >= Number.MAX_SAFE_INTEGER) {
    throw new Error('Sentido de próxima bola o siguiente secuencia inválidos.');
  }
  return { version: 2, historial, sentidoProxima: v.sentidoProxima, siguienteSecuencia: v.siguienteSecuencia };
}

export function importarJSON(texto: string): EstadoHistorial {
  let valor: unknown;
  try { valor = JSON.parse(texto); } catch { throw new Error('El archivo no contiene JSON válido.'); }
  return validarEstado(valor);
}
export const exportarJSON = (estado: EstadoHistorial): string => JSON.stringify(estado, null, 2);

export interface Almacen { getItem(key: string): string | null; setItem(key: string, value: string): void }
export interface ResultadoCarga { estado: EstadoHistorial; error: string | null }
export function cargarEstado(almacen: Pick<Almacen, 'getItem'>): ResultadoCarga {
  try {
    const actual = almacen.getItem(STORAGE_KEY);
    if (actual !== null) return { estado: importarJSON(actual), error: null };
    const legado = almacen.getItem(LEGACY_KEY);
    if (legado !== null) return { estado: importarJSON(legado), error: null };
    return { estado: construirDesdeIniciales(), error: null };
  } catch (error) {
    // No restaurar los iniciales ni sobrescribir datos dañados silenciosamente.
    const detalle = error instanceof Error ? error.message : 'Error desconocido';
    return { estado: estadoVacio(), error: `No se pudo recuperar el historial: ${detalle}. Los datos anteriores no se han borrado. Importá una copia o cargá los iniciales para reactivar el guardado.` };
  }
}
export function guardarEstado(almacen: Pick<Almacen, 'setItem'>, estado: EstadoHistorial): void {
  almacen.setItem(STORAGE_KEY, exportarJSON(estado));
}

export function cambiarSentidoProxima(estado: EstadoHistorial): EstadoHistorial {
  return { ...estado, sentidoProxima: opuesto(estado.sentidoProxima) };
}

export function agregarTirada(estado: EstadoHistorial, numero: number): EstadoHistorial {
  if (!esNumeroRuleta(numero)) throw new Error('El número debe ser un entero entre 0 y 36.');
  if (estado.siguienteSecuencia >= Number.MAX_SAFE_INTEGER - 1) throw new Error('Límite de secuencia alcanzado.');
  return { ...estado, historial: [...estado.historial, { numero, sentido: estado.sentidoProxima, secuencia: estado.siguienteSecuencia }],
    siguienteSecuencia: estado.siguienteSecuencia + 1, sentidoProxima: opuesto(estado.sentidoProxima) };
}

export function puedeDeshacer(estado: EstadoHistorial): boolean {
  return estado.historial[estado.historial.length - 1]?.secuencia === estado.siguienteSecuencia - 1;
}
export function corregirUltima(estado: EstadoHistorial, numero: number): EstadoHistorial {
  if (!esNumeroRuleta(numero)) throw new Error('El número debe ser un entero entre 0 y 36.');
  if (!puedeDeshacer(estado)) return estado;
  const ultima = estado.historial[estado.historial.length - 1];
  return { ...estado, historial: [...estado.historial.slice(0, -1), { ...ultima, numero }] };
}
export function deshacerUltima(estado: EstadoHistorial): EstadoHistorial {
  if (!puedeDeshacer(estado)) return estado;
  const ultima = estado.historial[estado.historial.length - 1];
  return { ...estado, historial: estado.historial.slice(0, -1), siguienteSecuencia: ultima.secuencia, sentidoProxima: ultima.sentido };
}
/** Clic derecho: el resultado era una tirada real, pero ya no conocemos su número. */
export function borrarTirada(estado: EstadoHistorial, secuencia: number): EstadoHistorial {
  return { ...estado, historial: estado.historial.filter((t) => t.secuencia !== secuencia) };
}
/** Registrar una tirada no observada (sin inventar un número). */
export function omitirTirada(estado: EstadoHistorial): EstadoHistorial {
  if (estado.siguienteSecuencia >= Number.MAX_SAFE_INTEGER - 1) throw new Error('Límite de secuencia alcanzado.');
  return { ...estado, siguienteSecuencia: estado.siguienteSecuencia + 1, sentidoProxima: opuesto(estado.sentidoProxima) };
}
export function invertirSentidos(estado: EstadoHistorial, secuencia?: number): EstadoHistorial {
  return { ...estado, historial: estado.historial.map(t => secuencia === undefined || t.secuencia === secuencia
    ? { ...t, sentido: opuesto(t.sentido) } : t) };
}
