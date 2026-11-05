/**
 * Scraper Sync utility for laRula.
 * Manages a FIFO queue of the last 100 numbers captured from the active Chrome window.
 * Synchronizes events in real time to the global React state to automatically trigger
 * analytical functions (busquedaPorSector, busquedaPorNumero, numerosCalientesYFrios).
 */

// Internal FIFO store for the last 100 numbers
const fifo: number[] = [];
const MAX_SIZE = 100;

/**
 * Add a new number to the FIFO queue. If the queue exceeds MAX_SIZE, the oldest is removed.
 * Returns the updated queue.
 */
export function encolarNumero(numero: number): number[] {
  if (fifo.length >= MAX_SIZE) {
    fifo.shift(); // remove oldest
  }
  fifo.push(numero);
  return [...fifo]; // return copy
}

/**
 * Get the current FIFO queue (copy). Represents the last up-to 100 numbers.
 */
export function obtenerHistorial(): number[] {
  return [...fifo];
}

/**
 * Clear the FIFO queue.
 */
export function limpiarHistorial(): void {
  fifo.length = 0;
}

/**
 * Set the entire queue to a new array (useful for initial sync).
 * @param nuevaLista Array of numbers to set.
 */
export function sincronizarHistorial(nuevaLista: number[]): void {
  fifo.length = 0;
  nuevaLista.forEach(num => encolarNumero(num));
}

/**
 * Returns the current size of the queue.
 */
export function obtenerTamanio(): number {
  return fifo.length;
}