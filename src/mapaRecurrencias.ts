import type { SerieHistorica } from './serieHistorica';

export type VistaHistorial = 'lineas' | 'mapa';
export const VISTA_HISTORIAL_KEY = 'larula_vista_grafico_v1';

export function cargarVistaHistorial(leer: (clave: string) => string | null): VistaHistorial {
  try { return leer(VISTA_HISTORIAL_KEY) === 'lineas' ? 'lineas' : 'mapa'; }
  catch { return 'mapa'; }
}

export interface BloqueRecurrencia {
  inicio: number;
  fin: number; // exclusivo
  conteos: number[];
  conocidas: number;
  faltantes: number;
}

/** Cada columna representa una o más posiciones consecutivas. No se crean
 * apariciones en posiciones perdidas. Coste acotado por registros + columnas,
 * incluso si una importación contiene enormes huecos. */
export function construirMapaRecurrencias(serie: SerieHistorica, maxColumnas: number) {
  const posiciones = Math.max(0, serie.fin - serie.inicio);
  const limite = Number.isFinite(maxColumnas) ? Math.max(1, Math.min(600, Math.floor(maxColumnas))) : 200;
  const paso = Math.max(1, Math.ceil(posiciones / limite));
  const bloques: BloqueRecurrencia[] = Array.from({length: Math.ceil(posiciones / paso)}, (_, i) => {
    const inicio = serie.inicio + i * paso;
    const fin = inicio + Math.min(paso, serie.fin - inicio);
    return { inicio, fin, conteos: Array<number>(37).fill(0), conocidas: 0, faltantes: fin - inicio };
  });
  const totales = Array<number>(37).fill(0);
  for (const punto of serie.puntos) {
    const bloque = bloques[Math.floor((punto.secuencia - serie.inicio) / paso)];
    if (!bloque) continue;
    bloque.conteos[punto.numero]++;
    bloque.conocidas++;
    bloque.faltantes--;
    totales[punto.numero]++;
  }
  return { inicio: serie.inicio, fin: serie.fin, posiciones, paso, bloques, totales };
}

export function filaEnFraccion(fraccion: number): number | null {
  if (!Number.isFinite(fraccion) || fraccion < 0 || fraccion >= 1) return null;
  return 36 - Math.floor(fraccion * 37);
}
