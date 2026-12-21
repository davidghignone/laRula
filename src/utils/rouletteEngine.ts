// ¡ESTA ES LA LÍNEA QUE FALTABA! Define el orden físico de la rueda.
export const ROULETTE_WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];

/**
 * Calcula un mapa de calor predictivo buscando qué números salieron 
 * INMEDIATAMENTE DESPUÉS del último número ingresado.
 * Retorna un objeto donde la clave es el número de ruleta y el valor es su opacidad.
 */
export function calcularMapaDeCalor(ultimoNumero: number, historial: number[]): Record<number, number> {
  const hijos: number[] = [];
  
  for (let i = 0; i < historial.length - 1; i++) {
    if (historial[i] === ultimoNumero) {
      hijos.push(historial[i + 1]);
    }
  }

  const heatmap: Record<number, number> = {};
  const total = ROULETTE_WHEEL.length;

  hijos.forEach((hijo) => {
    const index = ROULETTE_WHEEL.indexOf(hijo);
    if (index === -1) return;

    heatmap[hijo] = Math.max(heatmap[hijo] || 0, 1.0);

    const v1Izq = ROULETTE_WHEEL[(index - 1 + total) % total];
    const v1Der = ROULETTE_WHEEL[(index + 1) % total];
    heatmap[v1Izq] = Math.max(heatmap[v1Izq] || 0, 0.85);
    heatmap[v1Der] = Math.max(heatmap[v1Der] || 0, 0.85);

    const v2Izq = ROULETTE_WHEEL[(index - 2 + total) % total];
    const v2Der = ROULETTE_WHEEL[(index + 2) % total];
    heatmap[v2Izq] = Math.max(heatmap[v2Izq] || 0, 0.60);
    heatmap[v2Der] = Math.max(heatmap[v2Der] || 0, 0.60);
  });

  return heatmap;
}

/**
 * 3. Números Calientes y Fríos:
 * Cuenta frecuencias y determina los de mayor y menor aparición.
 * Por defecto analiza las últimas 50 tiradas y devuelve un top 5.
 */
export function numerosCalientesYFrios(historial: number[], topLimit: number = 5, maxTiradas: number = 50) {
  const counts = new Map<number, number>();
  
  ROULETTE_WHEEL.forEach((num) => counts.set(num, 0));
  
  const ultimasTiradas = historial.slice(-maxTiradas);

  ultimasTiradas.forEach((num) => {
    counts.set(num, (counts.get(num) ?? 0) + 1);
  });

  const sorted = Array.from(counts.entries()).sort((a, b) => {
    const freqDiff = b[1] - a[1];
    if (freqDiff !== 0) return freqDiff;
    
    const ultimaAparicionA = historial.lastIndexOf(a[0]);
    const ultimaAparicionB = historial.lastIndexOf(b[0]);
    return ultimaAparicionB - ultimaAparicionA; 
  });

  return {
    caliente: sorted.slice(0, topLimit).map(([num]) => num),
    frio: sorted.slice(-topLimit).reverse().map(([num]) => num)
  };
}

export interface MonteCarloHeatmapOptions {
  iteraciones?: number;
  pesoHistorial?: number; // Qué tanto pesa el historial vs el azar puro (0 a 1)
  umbralOpacidad?: number; // Opacidad mínima para mostrar en el mapa
}

/**
 * Genera el mapa de calor mediante simulación de Monte Carlo sobre una
 * matriz de transición suavizada por vecindad física en el cilindro.
 */
export function calcularMapaDeCalorMonteCarlo(
  ultimoNumero: number,
  historial: number[],
  options: MonteCarloHeatmapOptions = {}
): Record<number, number> {
  const {
    iteraciones = 10000,
    pesoHistorial = 0.35,
    umbralOpacidad = 0.25,
  } = options;

  const total = ROULETTE_WHEEL.length;
  const weights = new Array<number>(total).fill((1 - pesoHistorial) / total);

  // 1. Extraer transiciones observadas post `ultimoNumero`
  const hijos: number[] = [];
  for (let i = 0; i < historial.length - 1; i++) {
    if (historial[i] === ultimoNumero) {
      hijos.push(historial[i + 1]);
    }
  }

  // 2. Incorporar peso empírico con dispersión física (kernel gaussiano en rueda)
  if (hijos.length > 0) {
    const pesoPorMuestra = pesoHistorial / hijos.length;
    const dispersion = [
      { offset: 0, factor: 0.44 },
      { offset: 1, factor: 0.20 },
      { offset: 2, factor: 0.08 },
    ];

    hijos.forEach((hijo) => {
      const idx = ROULETTE_WHEEL.indexOf(hijo);
      if (idx === -1) return;

      dispersion.forEach(({ offset, factor }) => {
        if (offset === 0) {
          weights[idx] += pesoPorMuestra * factor;
        } else {
          const izq = (idx - offset + total) % total;
          const der = (idx + offset) % total;
          weights[izq] += pesoPorMuestra * factor;
          weights[der] += pesoPorMuestra * factor;
        }
      });
    });
  }

  // 3. Construir CDF (Función de Distribución Acumulada) para muestreo inverso
  const sumaTotal = weights.reduce((acc, w) => acc + w, 0);
  const cdf = new Array<number>(total);
  let acumulado = 0;
  for (let i = 0; i < total; i++) {
    acumulado += weights[i] / sumaTotal;
    cdf[i] = acumulado;
  }

  // 4. Correr N iteraciones de Monte Carlo
  const conteoSimulado = new Array<number>(total).fill(0);
  for (let sim = 0; sim < iteraciones; sim++) {
    const r = Math.random();
    // Búsqueda sobre la CDF
    let idxSeleccionado = total - 1;
    for (let i = 0; i < total; i++) {
      if (r <= cdf[i]) {
        idxSeleccionado = i;
        break;
      }
    }
    conteoSimulado[idxSeleccionado]++;
  }

  // 5. Normalizar frecuencias simuladas a opacidades compatibles con WheelDiagram
  const maxHits = Math.max(...conteoSimulado);
  const minHits = Math.min(...conteoSimulado);
  const heatmap: Record<number, number> = {};

  for (let i = 0; i < total; i++) {
    const norm = maxHits === minHits ? 0 : (conteoSimulado[i] - minHits) / (maxHits - minHits);
    if (norm >= umbralOpacidad) {
      heatmap[ROULETTE_WHEEL[i]] = Number(norm.toFixed(2));
    }
  }

  return heatmap;
}

export interface ResultadoSimulacionBanca {
  probabilidadExito: number;     // % de sesiones que alcanzan el objetivo
  probabilidadQuiebra: number;   // % de sesiones que pierden el bankroll
  balancePromedioFinal: number;
  drawdownMaximoPromedio: number;
}

export function simularRiesgoJugada(
  numerosApostados: number[],
  bankrollInicial: number = 100,
  fichaPorNumero: number = 1,
  objetivoGanancia: number = 30,
  maxGirosPorSesion: number = 30,
  simulaciones: number = 5000
): ResultadoSimulacionBanca {
  if (numerosApostados.length === 0) {
    return { probabilidadExito: 0, probabilidadQuiebra: 0, balancePromedioFinal: bankrollInicial, drawdownMaximoPromedio: 0 };
  }

  const apuestaTotalPorGiro = numerosApostados.length * fichaPorNumero;
  const setApostados = new Set(numerosApostados);
  const meta = bankrollInicial + objetivoGanancia;

  let exitos = 0;
  let quiebras = 0;
  let sumaBalances = 0;
  let sumaDrawdowns = 0;

  for (let s = 0; s < simulaciones; s++) {
    let saldo = bankrollInicial;
    let picoMaximo = bankrollInicial;
    let maxDrawdown = 0;

    for (let g = 0; g < maxGirosPorSesion; g++) {
      if (saldo < apuestaTotalPorGiro) {
        quiebras++;
        break;
      }

      saldo -= apuestaTotalPorGiro;
      const numeroSalido = ROULETTE_WHEEL[Math.floor(Math.random() * 37)];

      if (setApostados.has(numeroSalido)) {
        saldo += fichaPorNumero * 36; // Pago pleno estándar (35:1 + ficha)
      }

      if (saldo > picoMaximo) picoMaximo = saldo;
      const dd = picoMaximo - saldo;
      if (dd > maxDrawdown) maxDrawdown = dd;

      if (saldo >= meta) {
        exitos++;
        break;
      }
    }

    sumaBalances += saldo;
    sumaDrawdowns += maxDrawdown;
  }

  return {
    probabilidadExito: Number(((exitos / simulaciones) * 100).toFixed(1)),
    probabilidadQuiebra: Number(((quiebras / simulaciones) * 100).toFixed(1)),
    balancePromedioFinal: Number((sumaBalances / simulaciones).toFixed(2)),
    drawdownMaximoPromedio: Number((sumaDrawdowns / simulaciones).toFixed(2)),
  };
}

export type SentidoGiro = 'horario' | 'antihorario';

export interface MuestraRebote {
  /** Desplazamiento en casilleros respecto al punto de impacto (positivo = en sentido del rotor) */
  saltoCasilleros: number;
  /** Peso o frecuencia observada de ese salto */
  peso: number;
}

/**
 * Perfil inicial de rebote (scatter) tras tocar los deflectores/rotor.
 * Luego lo vamos a reemplazar con tus mediciones reales de cámara lenta.
 */
export const PERFIL_REBOTE_BASE: MuestraRebote[] = [
  { saltoCasilleros: -4, peso: 4 },
  { saltoCasilleros: -2, peso: 8 },
  { saltoCasilleros: -1, peso: 12 },
  { saltoCasilleros: 0,  peso: 18 },
  { saltoCasilleros: 1,  peso: 22 },
  { saltoCasilleros: 2,  peso: 25 },
  { saltoCasilleros: 3,  peso: 20 },
  { saltoCasilleros: 4,  peso: 15 },
  { saltoCasilleros: 5,  peso: 10 },
  { saltoCasilleros: 7,  peso: 6 },
  { saltoCasilleros: 9,  peso: 3 },
];

/**
 * Simula mediante Monte Carlo dónde termina frenando la bola luego de
 * caer en `casilleroImpacto`, considerando el sentido de giro del rotor.
 */
export function simularCaidaFisicaMonteCarlo(
  casilleroImpacto: number,
  sentidoRotor: SentidoGiro = 'horario',
  perfilRebote: MuestraRebote[] = PERFIL_REBOTE_BASE,
  iteraciones: number = 10000,
  umbralOpacidad: number = 0.25
): Record<number, number> {
  const total = ROULETTE_WHEEL.length;
  const idxImpacto = ROULETTE_WHEEL.indexOf(casilleroImpacto);
  if (idxImpacto === -1 || perfilRebote.length === 0) return {};

  // 1. Armar CDF del perfil de rebote
  const sumaPesos = perfilRebote.reduce((acc, m) => acc + m.peso, 0);
  const cdf: number[] = [];
  let acumulado = 0;
  for (const muestra of perfilRebote) {
    acumulado += muestra.peso / sumaPesos;
    cdf.push(acumulado);
  }

  // 2. Correr N simulaciones de rebote físico
  const conteo = new Array<number>(total).fill(0);
  const direccion = sentidoRotor === 'horario' ? 1 : -1;

  for (let i = 0; i < iteraciones; i++) {
    const r = Math.random();
    let salto = perfilRebote[perfilRebote.length - 1].saltoCasilleros;

    for (let j = 0; j < cdf.length; j++) {
      if (r <= cdf[j]) {
        salto = perfilRebote[j].saltoCasilleros;
        break;
      }
    }

    // Calculamos el casillero final en el cilindro físico
    const idxFinal = (((idxImpacto + salto * direccion) % total) + total) % total;
    conteo[idxFinal]++;
  }

  // 3. Normalizar a opacidades para WheelDiagram y BettingBoard
  const maxHits = Math.max(...conteo);
  const heatmap: Record<number, number> = {};

  for (let i = 0; i < total; i++) {
    if (maxHits === 0) continue;
    const norm = conteo[i] / maxHits;
    if (norm >= umbralOpacidad) {
      heatmap[ROULETTE_WHEEL[i]] = Number(norm.toFixed(2));
    }
  }

  return heatmap;
}

export interface ObservacionCamaraLenta {
  id: string;
  impacto: number;
  final: number;
  sentidoRotor: SentidoGiro;
  saltoCalculado: number;
}

/**
 * Calcula cuántos casilleros se desplazó la bola respecto al punto de caída,
 * tomando como positivo el sentido en el que giraba el cilindro.
 */
export function calcularSaltoFisico(
  casilleroImpacto: number,
  casilleroFinal: number,
  sentidoRotor: SentidoGiro
): number {
  const total = ROULETTE_WHEEL.length;
  const idxImpacto = ROULETTE_WHEEL.indexOf(casilleroImpacto);
  const idxFinal = ROULETTE_WHEEL.indexOf(casilleroFinal);
  if (idxImpacto === -1 || idxFinal === -1) return 0;

  const direccion = sentidoRotor === 'horario' ? 1 : -1;
  // Distancia modular con signo en rango [-18, +18]
  let diff = ((idxFinal - idxImpacto) * direccion) % total;
  if (diff < 0) diff += total;
  if (diff > Math.floor(total / 2)) diff -= total;

  return diff;
}

/**
 * Convierte tus observaciones de cámara lenta en un perfil de rebote listo
 * para alimentar `simularCaidaFisicaMonteCarlo`.
 */
export function construirPerfilDesdeObservaciones(
  observaciones: ObservacionCamaraLenta[]
): MuestraRebote[] {
  if (observaciones.length === 0) return PERFIL_REBOTE_BASE;

  const conteos = new Map<number, number>();
  for (const obs of observaciones) {
    conteos.set(obs.saltoCalculado, (conteos.get(obs.saltoCalculado) || 0) + 1);
  }

  return Array.from(conteos.entries())
    .map(([saltoCasilleros, peso]) => ({ saltoCasilleros, peso }))
    .sort((a, b) => a.saltoCasilleros - b.saltoCasilleros);
}

export interface PrediccionCinematica {
  casilleroImpacto: number;
  tiempoHastaCaidaSeg: number;
  casillerosRecorridosRotor: number;
  velocidadBolaVueltasSeg: number;
  velocidadRotorVueltasSeg: number;
}

/**
 * Calcula dónde caerá la bola usando 3 marcas de tiempo de vuelta (t0, t1, t2),
 * la velocidad del rotor y el número del cilindro que pasaba por la marca (12 en punto)
 * en el instante del tercer toque (t2).
 */
export function predecirImpactoKinematico(
  t0Ms: number,
  t1Ms: number,
  t2Ms: number,
  periodoRotorSeg: number,
  numeroReferenciaEnT2: number,
  sentidoRotor: SentidoGiro,
  periodoCriticoCaidaSeg: number = 1.38 // Tiempo por vuelta al que la bola cae del carril
): PrediccionCinematica | null {
  const dt1 = (t1Ms - t0Ms) / 1000; // Duración vuelta 1 (seg)
  const dt2 = (t2Ms - t1Ms) / 1000; // Duración vuelta 2 (seg)

  if (dt1 <= 0.2 || dt2 <= 0.2 || periodoRotorSeg <= 0.5) return null;

  const total = ROULETTE_WHEEL.length;
  const idxRef = ROULETTE_WHEEL.indexOf(numeroReferenciaEnT2);
  if (idxRef === -1) return null;

  // Velocidades angulares medias en cada vuelta (vueltas/seg)
  const w1 = 1 / dt1;
  const w2 = 1 / dt2;
  const wCritica = 1 / periodoCriticoCaidaSeg;

  // Desaceleración angular (vueltas/seg²)
  const dtMedio = (dt1 + dt2) / 2;
  const desaceleracion = Math.max(0.035, (w1 - w2) / dtMedio);

  // Tiempo restante desde t2 hasta alcanzar la velocidad crítica de caída
  const tiempoHastaCaidaSeg = Math.max(0.4, (w2 - wCritica) / desaceleracion);

  // Vueltas que da la bola hasta caer y su fracción final respecto a la marca (12 en punto)
  const vueltasRestantesBola = Math.max(
    0,
    w2 * tiempoHastaCaidaSeg - 0.5 * desaceleracion * tiempoHastaCaidaSeg * tiempoHastaCaidaSeg
  );
  const fraccionVueltaBola = vueltasRestantesBola % 1;

  // Casilleros que gira el rotor durante ese tiempo
  const velocidadRotorVueltasSeg = 1 / periodoRotorSeg;
  const vueltasRotor = velocidadRotorVueltasSeg * tiempoHastaCaidaSeg;

  // Como la bola y el rotor van en sentidos opuestos, sus desplazamientos se suman
  const desplazamientoTotalCasilleros = Math.round(
    (vueltasRotor + fraccionVueltaBola) * total
  );

  const direccion = sentidoRotor === 'horario' ? 1 : -1;
  const idxImpacto =
    (((idxRef + desplazamientoTotalCasilleros * direccion) % total) + total) % total;

  return {
    casilleroImpacto: ROULETTE_WHEEL[idxImpacto],
    tiempoHastaCaidaSeg: Number(tiempoHastaCaidaSeg.toFixed(2)),
    casillerosRecorridosRotor: desplazamientoTotalCasilleros,
    velocidadBolaVueltasSeg: Number(w2.toFixed(2)),
    velocidadRotorVueltasSeg: Number(velocidadRotorVueltasSeg.toFixed(2)),
  };
}

export interface JugadaVecinosSugerida {
  numeroCentral: number;
  radioVecinos: number;
  numerosCubiertos: number[];
  totalFichas: number;
  concentracionRelativa: number; // % de peso del heatmap concentrado en ese sector
}

/**
 * Encuentra el sector contiguo en el cilindro (número central + N vecinos a cada lado)
 * que concentra mayor peso predictivo en el heatmap de Monte Carlo.
 */
export function calcularMejorSectorVecinos(
  heatmap: Record<number, number>,
  radioVecinos: number = 3
): JugadaVecinosSugerida | null {
  const entradas = Object.entries(heatmap);
  if (entradas.length === 0) return null;

  const sumaTotalHeatmap = entradas.reduce((acc, [, val]) => acc + val, 0);
  if (sumaTotalHeatmap === 0) return null;

  const total = ROULETTE_WHEEL.length;
  let mejorCentro = ROULETTE_WHEEL[0];
  let mejorPuntaje = -1;
  let mejoresNumeros: number[] = [];

  for (let idx = 0; idx < total; idx++) {
    let puntajeSector = 0;
    const cubiertos: number[] = [];

    for (let offset = -radioVecinos; offset <= radioVecinos; offset++) {
      const idxVecino = (((idx + offset) % total) + total) % total;
      const num = ROULETTE_WHEEL[idxVecino];
      cubiertos.push(num);
      puntajeSector += heatmap[num] || 0;
    }

    if (puntajeSector > mejorPuntaje) {
      mejorPuntaje = puntajeSector;
      mejorCentro = ROULETTE_WHEEL[idx];
      mejoresNumeros = cubiertos;
    }
  }

  return {
    numeroCentral: mejorCentro,
    radioVecinos,
    numerosCubiertos: mejoresNumeros,
    totalFichas: radioVecinos * 2 + 1,
    concentracionRelativa: Math.round((mejorPuntaje / sumaTotalHeatmap) * 100),
  };
}

/**
 * Versión rápida para cámaras con cortes frecuentes (Immersive Roulette):
 * proyecta la caída usando 1 sola vuelta completa (t0 y t1) y la desaceleración
 * física característica del carril (~0.085 vueltas/seg²).
 */
/**
 * Proyecta el casillero de impacto en 1 solo toque (tecla L) desde el instante
 * en que la crupier suelta la bola desde `ultimoNumeroGanador`.
 */
export function predecirImpactoPorLanzamiento(
  ultimoNumeroGanador: number,
  periodoRotorSeg: number,
  sentidoRotor: SentidoGiro,
  duracionVueloSeg: number = 7.8,
  vueltasTipicasBola: number = 11.5
): PrediccionCinematica | null {
  const total = ROULETTE_WHEEL.length;
  const idxSalida = ROULETTE_WHEEL.indexOf(ultimoNumeroGanador);
  if (idxSalida === -1 || periodoRotorSeg <= 0.5) return null;

  const velocidadRotorVueltasSeg = 1 / periodoRotorSeg;
  const vueltasRotor = velocidadRotorVueltasSeg * duracionVueloSeg;
  const fraccionVueltaBola = vueltasTipicasBola % 1;

  // El rotor y la bola giran en sentidos opuestos, por lo que sus desplazamientos se suman
  const desplazamientoTotalCasilleros = Math.round(
    (vueltasRotor + fraccionVueltaBola) * total
  );

  const direccion = sentidoRotor === 'horario' ? 1 : -1;
  const idxImpacto =
    (((idxSalida + desplazamientoTotalCasilleros * direccion) % total) + total) % total;

  return {
    casilleroImpacto: ROULETTE_WHEEL[idxImpacto],
    tiempoHastaCaidaSeg: Number(duracionVueloSeg.toFixed(2)),
    casillerosRecorridosRotor: desplazamientoTotalCasilleros,
    velocidadBolaVueltasSeg: Number((vueltasTipicasBola / duracionVueloSeg).toFixed(2)),
    velocidadRotorVueltasSeg: Number(velocidadRotorVueltasSeg.toFixed(2)),
  };
}

export interface RegistroAcierto {
  numeroPredicho: number;
  vecinosPredichos: number[];
  numeroReal: number;
  aciertoPleno: boolean;
  aciertoSector: boolean;
  distanciaCasilleros: number;
  timestamp: number;
}

/**
 * Evalúa si el número real cayó en el pleno predicho o dentro de sus ±3 vecinos
 * y calcula la distancia mínima en casilleros sobre el cilindro europeo.
 */
export function evaluarPrediccion(
  numeroCentral: number,
  numeroReal: number,
  radioVecinos: number = 3
): RegistroAcierto | null {
  const total = ROULETTE_WHEEL.length;
  const idxPred = ROULETTE_WHEEL.indexOf(numeroCentral);
  const idxReal = ROULETTE_WHEEL.indexOf(numeroReal);

  if (idxPred === -1 || idxReal === -1) return null;

  const vecinosPredichos: number[] = [];
  for (let offset = -radioVecinos; offset <= radioVecinos; offset++) {
    const idx = (((idxPred + offset) % total) + total) % total;
    vecinosPredichos.push(ROULETTE_WHEEL[idx]);
  }

  const diffDirecta = Math.abs(idxReal - idxPred);
  const distanciaCasilleros = Math.min(diffDirecta, total - diffDirecta);

  return {
    numeroPredicho: numeroCentral,
    vecinosPredichos,
    numeroReal,
    aciertoPleno: numeroCentral === numeroReal,
    aciertoSector: distanciaCasilleros <= radioVecinos,
    distanciaCasilleros,
    timestamp: Date.now(),
  };
}

export interface PrediccionFisicaCompleta {
  casilleroCaida: number;      // Dónde cae la bola antes de rebotar
  casilleroFinal: number;      // Dónde frena tras aplicar el Calibrador Físico
  arrastreCalibrado: number;   // Casilleros medios de rebote del calibrador
  tiempoRestanteSeg: number;
  fuente: 'bola+rotor+calibrador' | 'rotor+calibrador';
}

export interface AnalisisPostNumero {
  numeroReferencia: number;
  totalApariciones: number;
  numerosSiguientes: number[];     // Todos los que salieron después en el historial
  sectorSugeridoCentro: number;    // Centro del sector donde más se repiten
  referenciasEnSector: number[];   // Ej: [33, 14, 24]
  vecinosSector: number[];         // Los 7 números del sector sugerido
  porcentajeConcentracion: number; // % de veces que cayó ahí tras ese número
}

/**
 * Calcula el sector de caída combinando:
 * 1) Velocidad angular real de la bola (si está girando en pista)
 * 2) Velocidad angular real del rotor
 * 3) Arrastre/rebote promedio registrado en el Calibrador Cámara Lenta
 */
export function calcularPrediccionFisicaCompleta(
  numeroBajoBolaActual: number | null,
  ultimoGanador: number | null,
  periodoBolaSeg: number | null,
  periodoRotorSeg: number,
  sentidoRotor: SentidoGiro,
  duracionVueloDefault: number,
  observaciones: ObservacionCamaraLenta[]
): PrediccionFisicaCompleta | null {
  const total = ROULETTE_WHEEL.length;
  const perfil = construirPerfilDesdeObservaciones(observaciones);

  // Calculamos el arrastre promedio registrado en el calibrador físico
  const obsMismoSentido = observaciones.filter((o) => o.sentido === sentidoRotor);
  const muestraObs = obsMismoSentido.length > 0 ? obsMismoSentido : observaciones;
  const arrastreCalibrado =
    muestraObs.length > 0
      ? Math.round(
          muestraObs.reduce((acc, o) => {
            const iC = ROULETTE_WHEEL.indexOf(o.casilleroCaida);
            const iF = ROULETTE_WHEEL.indexOf(o.casilleroFinal);
            if (iC === -1 || iF === -1) return acc;
            let diff = iF - iC;
            if (diff > total / 2) diff -= total;
            if (diff < -total / 2) diff += total;
            return acc + diff;
          }, 0) / muestraObs.length
        )
      : Math.round(perfil.mediaRebote || 0);

  const dirRotor = sentidoRotor === 'horario' ? 1 : -1;

  // CASO A: La bola está girando y tenemos lectura en vivo de su velocidad y posición
  if (
    numeroBajoBolaActual !== null &&
    periodoBolaSeg !== null &&
    periodoBolaSeg >= 0.35 &&
    periodoBolaSeg <= 1.85
  ) {
    const idxBase = ROULETTE_WHEEL.indexOf(numeroBajoBolaActual);
    if (idxBase !== -1) {
      const omegaBola = (Math.PI * 2) / periodoBolaSeg;
      const omegaRotor = (Math.PI * 2) / Math.max(1.5, periodoRotorSeg);
      // Umbral típico de caída de la bola (~1.48s por vuelta)
      const omegaCaida = (Math.PI * 2) / 1.48;
      // Desaceleración típica de la bola en pista
      const desaceleracion = 1.85;

      const tiempoRestanteSeg = Math.max(
        0.5,
        Math.min(8.0, (omegaBola - omegaCaida) / desaceleracion)
      );

      const radRecorridosBola = ((omegaBola + omegaCaida) / 2) * tiempoRestanteSeg;
      const radRecorridosRotor = omegaRotor * tiempoRestanteSeg;

      // Como bola y rotor giran en sentidos opuestos, sus desplazamientos relativos se suman
      const casillerosRelativos = Math.round(
        ((radRecorridosBola + radRecorridosRotor) / (Math.PI * 2)) * total
      );

      const idxCaida =
        (((idxBase - dirRotor * casillerosRelativos) % total) + total) % total;
      const casilleroCaida = ROULETTE_WHEEL[idxCaida];

      const idxFinal = (((idxCaida + arrastreCalibrado) % total) + total) % total;
      const casilleroFinal = ROULETTE_WHEEL[idxFinal];

      return {
        casilleroCaida,
        casilleroFinal,
        arrastreCalibrado,
        tiempoRestanteSeg: Number(tiempoRestanteSeg.toFixed(1)),
        fuente: 'bola+rotor+calibrador',
      };
    }
  }

  // CASO B: Entre tiros (pre-predicción con velocidad del rotor + calibrador físico)
  if (ultimoGanador !== null) {
    const base = predecirImpactoPorLanzamiento(
      ultimoGanador,
      periodoRotorSeg,
      sentidoRotor,
      duracionVueloDefault
    );
    if (base) {
      const idxCaida = ROULETTE_WHEEL.indexOf(base.casilleroImpacto);
      const idxFinal = (((idxCaida + arrastreCalibrado) % total) + total) % total;
      return {
        casilleroCaida: base.casilleroImpacto,
        casilleroFinal: ROULETTE_WHEEL[idxFinal],
        arrastreCalibrado,
        tiempoRestanteSeg: duracionVueloDefault,
        fuente: 'rotor+calibrador',
      };
    }
  }

  return null;
}

/**
 * Busca todas las apariciones previas de `numeroReferencia` en el historial,
 * analiza qué números salieron inmediatamente después y detecta si se agrupan
 * en un sector específico del cilindro (ej: tras el 13 salieron 33, 14, 24).
 */
export function analizarSecuenciaPostNumero(
  historial: number[],
  numeroReferencia: number | null,
  radioVecinos: number = 3
): AnalisisPostNumero | null {
  if (numeroReferencia === null || historial.length < 4) return null;

  const numerosSiguientes: number[] = [];
  // Recorremos hasta length - 2 porque el último elemento es el recién salido
  for (let i = 0; i < historial.length - 1; i++) {
    if (historial[i] === numeroReferencia) {
      numerosSiguientes.push(historial[i + 1]);
    }
  }

  if (numerosSiguientes.length === 0) return null;

  const total = ROULETTE_WHEEL.length;
  let mejorCentro = numerosSiguientes[numerosSiguientes.length - 1];
  let mejorConteo = -1;
  let mejoresRefs: number[] = [];

  for (const centroCandidato of ROULETTE_WHEEL) {
    const idxCentro = ROULETTE_WHEEL.indexOf(centroCandidato);
    const refsEnEsteSector: number[] = [];

    for (const numSig of numerosSiguientes) {
      const idxSig = ROULETTE_WHEEL.indexOf(numSig);
      if (idxSig === -1) continue;
      const diff = Math.abs(idxSig - idxCentro);
      const dist = Math.min(diff, total - diff);
      if (dist <= radioVecinos) {
        refsEnEsteSector.push(numSig);
      }
    }

    if (refsEnEsteSector.length > mejorConteo) {
      mejorConteo = refsEnEsteSector.length;
      mejorCentro = centroCandidato;
      mejoresRefs = refsEnEsteSector;
    }
  }

  const idxMejor = ROULETTE_WHEEL.indexOf(mejorCentro);
  const vecinosSector: number[] = [];
  for (let offset = -radioVecinos; offset <= radioVecinos; offset++) {
    const idx = (((idxMejor + offset) % total) + total) % total;
    vecinosSector.push(ROULETTE_WHEEL[idx]);
  }

  return {
    numeroReferencia,
    totalApariciones: numerosSiguientes.length,
    numerosSiguientes,
    sectorSugeridoCentro: mejorCentro,
    referenciasEnSector: Array.from(new Set(mejoresRefs)),
    vecinosSector,
    porcentajeConcentracion: Math.round((mejorConteo / numerosSiguientes.length) * 100),
  };
}