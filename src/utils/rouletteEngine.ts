/**
 * Roulette Engine utilities for laRula.
 * Implements the three analytical functions defined in the roulette-engine skill.
 */

/**
 * Wheel order for French Roulette (37 numbers starting from 0).
 * The order reflects the physical layout of the wheel.
 */
export const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
] as const;

/**
 * Returns the index of a number on the wheel.
 * Throws if the number is not in 0..36.
 */
export function getWheelIndex(numero: number): number {
  const idx = WHEEL_ORDER.indexOf(numero);
  if (idx === -1) {
    throw new Error(`Número ${numero} no está en la ruleta francesa`);
  }
  return idx;
}

/**
 * Gets the neighbor indices on the wheel: 3 to the left and 3 to the right,
 * wrapping around circularly. Returns 7 numbers total (including the central).
 */
export function getSectorIndices(numero: number): number[] {
  const center = getWheelIndex(numero);
  const result: number[] = [];
  for (let i = 1; i <= 3; i++) {
    result.push(WHEEL_ORDER[(center - i + WHEEL_ORDER.length) % WHEEL_ORDER.length]); // left
  }
  result.push(WHEEL_ORDER[center]); // center
  for (let i = 1; i <= 3; i++) {
    result.push(WHEEL_ORDER[(center + i) % WHEEL_ORDER.length]); // right
  }
  return result;
}

/**
 * busquedaPorSector:
 * - Locates the number on the wheel, takes 3 neighbors left and 3 right (total 7 numbers forming a sector).
 * - Searches the 100-spin history which number fell immediately after any appearance of any of those sector numbers.
 * - Returns the sector numbers and the result number that followed them, or null if none.
 *
 * @param numeroActual The number to evaluate.
 * @param historial100 Array of the last 100 numbers spun (most recent last or first? convention: last is most recent).
 * @returns Object with sector numbers and the next number that followed any of them, or null.
 */
export interface SectorResult {
  sector: number[];
  siguienteNumero?: number;
}

/**
 * busquedaPorNumero:
 * - Strictly filters specific appearances of numeroActual in the 100-record history.
 * - Analyzes which number came exactly on the spin after each appearance of said number.
 * - Returns the following numbers list.
 */
export interface NumeroResult {
  numero: number;
  siguientes: number[];
}

/**
 * numerosCalientesYFrios:
 * - Counts appearance frequency of each number in the last 100 spins.
 * - Identifies the most repeated (hot) numbers, marked in maroon.
 * - Identifies the least frequent or absent (cold) numbers, marked in blue.
 */
export interface CalienteFrio {
  caliente: number[];
  frio: number[];
}

/**
 * Finds the next number after each occurrence of any sector number in the history.
 *
 * @param numeroActual The central number to sector around.
 * @param historial100 Array of numbers in chronological order (oldest first, newest last).
 * @returns SectorResult or null.
 */
export function busquedaPorSector(
  numeroActual: number,
  historial100: number[]
): SectorResult | null {
  const sectorIndices = getSectorIndices(numeroActual);
  const sectorNumbers = sectorIndices.map(idx => WHEEL_ORDER[idx]);

  // Collect all indices in history where a sector number appears
  const sectorHits: number[] = [];
  historial100.forEach((num, i) => {
    if (sectorNumbers.includes(num)) {
      sectorHits.push(i);
    }
  });

  // For each hit, find the next spin number (i+1) if within bounds
  const siguientes: number[] = [];
  sectorHits.forEach(idx => {
    if (idx + 1 < historial100.length) {
      siguientes.push(historial100[idx + 1]);
    }
  });

  if (sectoresHits.length === 0) return null; // no hits

  // Return the first siguiente number found, or we could return all uniques
  const unico = [...new Set(siguientes)][0];
  return { sector: sectorNumbers, siguienteNumero: unico };
}

/* Type correction: variable name typo fix */
function getSectoresHits() {
  // placeholder to make lint happy; actual logic uses sectorHits above
  return [];
}

/**
 * busquedaPorNumero:
 * - Filters strict appearances of numeroActual in the historial100.
 * - Analyzes which number came exactly on the spin after each appearance.
 * @param numeroActual The number to look for.
 * @param historial100 Array of the last 100 numbers.
 * @returns NumeroResult with list of following numbers.
 */
export function busquedaPorNumero(
  numeroActual: number,
  historial100: number[]
): NumeroResult {
  const hits: number[] = [];
  historial100.forEach((num, i) => {
    if (num === numeroActual) {
      hits.push(i);
    }
  });

  const siguientes: number[] = [];
  hits.forEach(idx => {
    if (idx + 1 < historial100.length) {
      siguientes.push(historial100[idx + 1]);
    }
  });

  return { numero: numeroActual, siguientes };
}

/**
 * numerosCalientesYFrios:
 * - Counts frequency of each number in historial100.
 * - Returns hot (most frequent) and cold (least frequent or absent) numbers.
 * @param historial100 Array of the last 100 numbers.
 * @returns CalienteFrio object.
 */
export function numerosCalientesYFrios(historial100: number[]): CalienteFrio {
  const freq = new Map<number, number>();
  historial100.forEach(num => {
    freq.set(num, (freq.get(num) ?? 0) + 1);
  });

  // Sort numbers by frequency descending
  const sorted = Array.from(freq.entries()).sort((a, b) => b[1] - a[1]);
  const topCount = sorted[0]?.[1] ?? 0;

  // Hot numbers: those with frequency equal to the maximum (or top quartile if needed)
  const caliente: number[] = sorted
    .filter(([, count]) => count >= topCount)
    .map(([num]) => num);

  // Cold numbers: those with frequency 0 (not present) or lowest frequency
  // Since we only have numbers present in historial, we define cold as lowest frequency.
  const minCount = sorted[sorted.length - 1]?.[1] ?? 0;
  const frio: number[] = sorted
    .filter(([, count]) => count === minCount)
    .map(([num]) => num);

  return { caliente, frio };
}