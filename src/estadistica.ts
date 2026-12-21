import type { EstadoHistorial, SentidoGiro } from './historial';

export type Ventana = 20 | 50 | 100 | 200 | 'todo';
export type FiltroSentido = SentidoGiro | 'todos';
export const NUMEROS = Array.from({ length: 37 }, (_, n) => n);
export const REFERENCIA_UNIFORME = 1 / 37;

/** Ventana definida por posiciones reales, no por cantidad de resultados conocidos. */
export function seleccionarVentana(estado: EstadoHistorial, ventana: Ventana) {
  const fin = estado.siguienteSecuencia;
  const inicio = ventana === 'todo' ? 0 : Math.max(0, fin - ventana);
  const tiradas = estado.historial.filter(t => t.secuencia >= inicio && t.secuencia < fin);
  return { inicio, fin, posiciones: fin - inicio, conocidas: tiradas.length,
    huecos: fin - inicio - tiradas.length, tiradas };
}

export function calcularEstadisticas(estado: EstadoHistorial, ventana: Ventana, sentido: FiltroSentido) {
  const tramo = seleccionarVentana(estado, ventana);
  const muestra = tramo.tiradas.filter(t => sentido === 'todos' || t.sentido === sentido);
  const n = muestra.length;
  const conteos = Array<number>(37).fill(0);
  for (const t of muestra) conteos[t.numero]++;
  const esperado = n * REFERENCIA_UNIFORME;
  const frecuencias = NUMEROS.map(numero => ({
    numero,
    conteo: conteos[numero],
    proporcion: n ? conteos[numero] / n : null,
    esperado,
    diferencia: n ? conteos[numero] / n - REFERENCIA_UNIFORME : null,
  }));
  return { ...tramo, n, sentido, esperado, frecuencias,
    horario: tramo.tiradas.filter(t => t.sentido === 'horario').length,
    antihorario: tramo.tiradas.filter(t => t.sentido === 'antihorario').length };
}

export function calcularMatriz(estado: EstadoHistorial, ventana: Ventana, sentido: FiltroSentido) {
  const tramo = seleccionarVentana(estado, ventana);
  const matriz = Array.from({ length: 37 }, () => Array<number>(37).fill(0));
  const totalesFila = Array<number>(37).fill(0);
  const totalesColumna = Array<number>(37).fill(0);
  let paresValidos = 0;
  let total = 0;
  for (let i = 1; i < tramo.tiradas.length; i++) {
    const origen = tramo.tiradas[i - 1];
    const destino = tramo.tiradas[i];
    // No cruzar huecos ni el límite de la ventana. Filtrar el DESTINO,
    // nunca filtrar las tiradas primero, pues se fabricarían adyacencias.
    if (destino.secuencia !== origen.secuencia + 1) continue;
    paresValidos++;
    if (sentido !== 'todos' && destino.sentido !== sentido) continue;
    matriz[origen.numero][destino.numero]++;
    totalesFila[origen.numero]++;
    totalesColumna[destino.numero]++;
    total++;
  }
  const celdasOcupadas = matriz.reduce((s, fila) => s + fila.filter(c => c > 0).length, 0);
  return { ...tramo, sentido, matriz, totalesFila, totalesColumna, paresValidos, total, celdasOcupadas };
}

export type MatrizTransiciones = ReturnType<typeof calcularMatriz>;
export function frecuenciaCondicional(m: MatrizTransiciones, origen: number, destino: number): number | null {
  const n = m.totalesFila[origen];
  return n ? m.matriz[origen][destino] / n : null;
}
