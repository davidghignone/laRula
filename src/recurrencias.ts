import type { EstadoHistorial } from './historial';
import { calcularMatriz, NUMEROS, type FiltroSentido, type Ventana } from './estadistica';
import { construirSerie, type VentanaGrafico } from './serieHistorica';

/** Distancias entre apariciones observadas; un hueco hace incierto el intervalo. */
export function calcularRecurrencias(estado: EstadoHistorial, ventana: VentanaGrafico) {
  const serie = construirSerie(estado, ventana);
  const filas = NUMEROS.map(numero => ({
    numero,
    apariciones: [] as number[],
    intervalos: [] as number[],
    inciertos: 0,
  }));
  for (const segmento of serie.segmentos) {
    const anteriores = new Map<number, number>();
    for (const t of segmento) {
      const fila = filas[t.numero];
      const anterior = anteriores.get(t.numero);
      if (anterior !== undefined) fila.intervalos.push(t.secuencia - anterior);
      else if (fila.apariciones.length) fila.inciertos++;
      fila.apariciones.push(t.secuencia);
      anteriores.set(t.numero, t.secuencia);
    }
  }
  return { ...serie, filas };
}

export function transicionesRepetidas(
  estado: EstadoHistorial, ventana: Ventana, sentido: FiltroSentido,
  origen: number | 'todos' = 'todos',
) {
  const m = calcularMatriz(estado, ventana, sentido);
  return NUMEROS.flatMap(a => origen === 'todos' || origen === a
    ? NUMEROS.filter(b => m.matriz[a][b] >= 3).map(b => ({
      origen: a, destino: b, coincidencias: m.matriz[a][b],
      totalOrigen: m.totalesFila[a], frecuencia: m.matriz[a][b] / m.totalesFila[a],
    })) : []);
}

/** Fecha y hora LOCAL del equipo, sin caracteres inválidos en nombres de archivo. */
export function nombreExportacion(fecha = new Date()): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `la-rula-sesiones-${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}_${dos(fecha.getHours())}-${dos(fecha.getMinutes())}-${dos(fecha.getSeconds())}.json`;
}
