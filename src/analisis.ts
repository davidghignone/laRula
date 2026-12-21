import { ROULETTE_WHEEL } from './ruletaDatos';
import type { EstadoHistorial } from './historial';

export function obtenerVecinos(numero: number, radio = 3) {
  const idx = ROULETTE_WHEEL.indexOf(numero);
  const total = ROULETTE_WHEEL.length;
  if (idx === -1) return { izquierda: [] as number[], derecha: [] as number[], todos: [] as number[] };

  const derecha: number[] = [];
  const izquierda: number[] = [];

  for (let i = 1; i <= radio; i++) {
    derecha.push(ROULETTE_WHEEL[((idx - i) % total + total) % total]);
    izquierda.push(ROULETTE_WHEEL[(idx + i) % total]);
  }

  return { derecha, izquierda, todos: [...derecha, ...izquierda] };
}

export function analizar({ historial, sentidoProxima, siguienteSecuencia }: EstadoHistorial) {
  const ultima = historial[historial.length - 1];
  const ultimo = ultima?.secuencia === siguienteSecuencia - 1 ? ultima.numero : null;
  const vecinos = ultimo !== null ? obtenerVecinos(ultimo, 3) : { derecha: [], izquierda: [], todos: [] };
  const vecinosSet = new Set(vecinos.todos);

  // 1. Calientes (5) y Fríos (5)
  const freqTotal = new Map<number, number>();
  for (let n = 0; n <= 36; n++) freqTotal.set(n, 0);
  for (const t of historial) {
    freqTotal.set(t.numero, (freqTotal.get(t.numero) ?? 0) + 1);
  }

  const ordenadosPorFreq = Array.from(freqTotal.entries()).sort((a, b) => b[1] - a[1]);
  const hayDatos = historial.length > 0;
  const calientes = hayDatos ? ordenadosPorFreq.slice(0, 5).map(([n]) => n) : [];
  const frios = hayDatos ? ordenadosPorFreq.slice(-5).map(([n]) => n) : [];
  const calientesSet = new Set(calientes);
  const friosSet = new Set(frios);

  // 2. Dorados: 3 o más veces en las últimas 20 tiradas
  const ultimas20 = historial.filter((t) => t.secuencia >= siguienteSecuencia - 20);
  const freq20 = new Map<number, number>();
  for (const t of ultimas20) {
    freq20.set(t.numero, (freq20.get(t.numero) ?? 0) + 1);
  }
  const dorados = Array.from(freq20.entries())
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .map(([n]) => n);
  const doradosSet = new Set(dorados);

  // 3. Transiciones en el MISMO sentido que la próxima bola
  const postUltimo = new Map<number, number>();
  const postVecinos = new Map<number, number>();

  if (ultimo !== null) {
    for (let i = 0; i < historial.length - 1; i++) {
      const origen = historial[i].numero;
      const siguiente = historial[i + 1];

      if (siguiente.secuencia !== historial[i].secuencia + 1 || siguiente.sentido !== sentidoProxima) continue;

      if (origen === ultimo) {
        postUltimo.set(siguiente.numero, (postUltimo.get(siguiente.numero) ?? 0) + 1);
      } else if (vecinosSet.has(origen)) {
        postVecinos.set(siguiente.numero, (postVecinos.get(siguiente.numero) ?? 0) + 1);
      }
    }
  }

  return {
    ultimo,
    vecinos,
    postUltimo,
    postVecinos,
    calientes,
    frios,
    calientesSet,
    friosSet,
    dorados,
    doradosSet,
    freqTotal,
    freq20,
  };
}
