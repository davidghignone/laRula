import { ROULETTE_WHEEL, SentidoGiro } from './rouletteEngine';

export interface Punto2D {
  x: number;
  y: number;
}

export interface CalibracionElipse {
  centro: Punto2D;
  ejeTop: Punto2D;   // Borde superior del carril (12 en punto)
  ejeRight: Punto2D; // Borde derecho del carril (3 en punto)
}

export interface LecturaFrame {
  anguloBolaRad: number | null;
  anguloCeroRad: number | null;
  numeroBajoBola: number | null;
}

/**
 * Convierte un ángulo normalizado [0, 2π) a coordenadas (x, y) sobre la elipse calibrada,
 * escalado por `radioFactor` (1.0 = carril de la bola, ~0.68 = anillo de casilleros).
 */
export function puntoEnElipse(
  cal: CalibracionElipse,
  anguloRad: number,
  radioFactor: number = 1.0
): Punto2D {
  const vxTop = {
    x: cal.ejeTop.x - cal.centro.x,
    y: cal.ejeTop.y - cal.centro.y,
  };
  const vxRight = {
    x: cal.ejeRight.x - cal.centro.x,
    y: cal.ejeRight.y - cal.centro.y,
  };

  const cosA = Math.cos(anguloRad);
  const sinA = Math.sin(anguloRad);

  return {
    x: Math.round(cal.centro.x + (vxTop.x * cosA + vxRight.x * sinA) * radioFactor),
    y: Math.round(cal.centro.y + (vxTop.y * cosA + vxRight.y * sinA) * radioFactor),
  };
}

/**
 * Analiza los anillos calibrados sobre el ImageData del canvas
 * para detectar la posición angular de la bola (blanco) y del 0 (verde).
 */
export function detectarBolaYCero(
  imageData: ImageData,
  cal: CalibracionElipse,
  radioCasilleros: number = 0.68,
  radioBola: number = 1.0
): LecturaFrame {
  const { data, width, height } = imageData;
  const muestras = 180;

  let mejorScoreBola = 0;
  let anguloBolaRad: number | null = null;

  let mejorScoreCero = 0;
  let anguloCeroRad: number | null = null;

  const radiosBandaBola = [
    radioBola - 0.04,
    radioBola - 0.02,
    radioBola,
    radioBola + 0.02,
    radioBola + 0.04,
  ];

  const radiosBandaCero = [
    radioCasilleros - 0.04,
    radioCasilleros,
    radioCasilleros + 0.04,
  ];

  for (let i = 0; i < muestras; i++) {
    const angulo = (i / muestras) * Math.PI * 2;

    // 1. Muestreo en BANDA en el carril exterior (Bola blanca)
    for (const rFactor of radiosBandaBola) {
      const pBola = puntoEnElipse(cal, angulo, rFactor);
      if (pBola.x >= 2 && pBola.x < width - 2 && pBola.y >= 2 && pBola.y < height - 2) {
        const idx = (pBola.y * width + pBola.x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        const brillo = (r + g + b) / 3;
        const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));

        if (brillo > 175 && maxDiff < 45) {
          const idxIzq = (pBola.y * width + (pBola.x - 2)) * 4;
          const idxDer = (pBola.y * width + (pBola.x + 2)) * 4;
          const brilloVecinos =
            (data[idxIzq] + data[idxIzq + 1] + data[idxIzq + 2] +
             data[idxDer] + data[idxDer + 1] + data[idxDer + 2]) / 6;

          const contrasteLocal = brillo - brilloVecinos;
          const score = brillo + contrasteLocal * 1.5 - maxDiff;

          if (score > mejorScoreBola) {
            mejorScoreBola = score;
            anguloBolaRad = angulo;
          }
        }
      }
    }

    // 2. Muestreo en BANDA en el anillo interior (Casillero verde del 0)
    for (const rCero of radiosBandaCero) {
      const pCero = puntoEnElipse(cal, angulo, rCero);
      if (pCero.x >= 0 && pCero.x < width && pCero.y >= 0 && pCero.y < height) {
        const idx = (pCero.y * width + pCero.x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        const dominanciaVerde = g - Math.max(r, b);
        if (g > 75 && dominanciaVerde > 22) {
          if (dominanciaVerde > mejorScoreCero) {
            mejorScoreCero = dominanciaVerde;
            anguloCeroRad = angulo;
          }
        }
      }
    }
  }

  let numeroBajoBola: number | null = null;
  if (anguloBolaRad !== null && anguloCeroRad !== null) {
    const total = ROULETTE_WHEEL.length;
    let diff = (anguloBolaRad - anguloCeroRad) % (Math.PI * 2);
    if (diff < 0) diff += Math.PI * 2;
    const idxNumero = Math.round((diff / (Math.PI * 2)) * total) % total;
    numeroBajoBola = ROULETTE_WHEEL[idxNumero];
  }

  return {
    anguloBolaRad,
    anguloCeroRad,
    numeroBajoBola,
  };
}

/**
 * Calcula la diferencia angular con signo en [-π, +π]
 */
export function deltaAngular(anguloActual: number, anguloAnterior: number): number {
  let diff = anguloActual - anguloAnterior;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function inferirSentido(velAngularRadSeg: number): SentidoGiro {
  return velAngularRadSeg >= 0 ? 'horario' : 'antihorario';
}

const NUMEROS_ROJOS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

let plantillasNumerosCache: Record<number, Uint8Array> | null = null;

export interface ResultadoCartelGanador {
  numero: number;
  box: { x: number; y: number; w: number; h: number };
}

/**
 * Pre-renderiza los números 0..36 en una grilla binaria de 24x18 px
 * una sola vez para comparar dígitos sin consumo de CPU.
 */
function obtenerPlantillasNumeros(): Record<number, Uint8Array> {
  if (plantillasNumerosCache) return plantillasNumerosCache;

  const W = 24;
  const H = 18;
  const offCanvas = document.createElement('canvas');
  offCanvas.width = 64;
  offCanvas.height = 40;
  const ctx = offCanvas.getContext('2d');
  const cache: Record<number, Uint8Array> = {};

  if (!ctx) return cache;

  for (let num = 0; num <= 36; num++) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 64, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = '300 26px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), 32, 20);

    const img = ctx.getImageData(0, 0, 64, 40).data;
    let minX = 64, maxX = 0, minY = 40, maxY = 0;
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 64; x++) {
        if (img[(y * 64 + x) * 4] > 120) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const bw = Math.max(1, maxX - minX + 1);
    const bh = Math.max(1, maxY - minY + 1);
    const grid = new Uint8Array(W * H);

    for (let gy = 0; gy < H; gy++) {
      for (let gx = 0; gx < W; gx++) {
        const sx = Math.min(63, minX + Math.floor((gx / W) * bw));
        const sy = Math.min(39, minY + Math.floor((gy / H) * bh));
        grid[gy * W + gx] = img[(sy * 64 + sx) * 4] > 120 ? 1 : 0;
      }
    }
    cache[num] = grid;
  }

  plantillasNumerosCache = cache;
  return cache;
}

/**
 * Localiza el cartel central con borde amarillo dorado que muestra el número ganador
 * al finalizar la bola y reconoce el dígito automáticamente.
 */
export function detectarCartelGanador(
  imageData: ImageData
): ResultadoCartelGanador | null {
  const { data, width, height } = imageData;

  const xIni = Math.floor(width * 0.43);
  const xFin = Math.floor(width * 0.57);
  const yIni = Math.floor(height * 0.47);
  const yFin = Math.floor(height * 0.66);

  let bMinX = width, bMaxX = 0, bMinY = height, bMaxY = 0;
  let pixelesDorados = 0;

  for (let y = yIni; y < yFin; y++) {
    for (let x = xIni; x < xFin; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      if (r > 165 && g > 135 && b < 135 && r - b > 65 && g - b > 40) {
        pixelesDorados++;
        if (x < bMinX) bMinX = x;
        if (x > bMaxX) bMaxX = x;
        if (y < bMinY) bMinY = y;
        if (y > bMaxY) bMaxY = y;
      }
    }
  }

  const boxW = bMaxX - bMinX;
  const boxH = bMaxY - bMinY;

  if (pixelesDorados < 20 || boxW < 18 || boxW > 95 || boxH < 18 || boxH > 95) {
    return null;
  }

  const inMinX = bMinX + 3;
  const inMaxX = bMaxX - 3;
  const inMinY = bMinY + 3;
  const inMaxY = bMaxY - 3;

  let sumaR = 0, sumaG = 0, sumaB = 0, countFondo = 0;
  let wMinX = width, wMaxX = 0, wMinY = height, wMaxY = 0;
  let pixelesBlancos = 0;

  for (let y = inMinY; y <= inMaxY; y++) {
    for (let x = inMinX; x <= inMaxX; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const brillo = (r + g + b) / 3;

      if (brillo > 170 && Math.abs(r - b) < 50) {
        pixelesBlancos++;
        if (x < wMinX) wMinX = x;
        if (x > wMaxX) wMaxX = x;
        if (y < wMinY) wMinY = y;
        if (y > wMaxY) wMaxY = y;
      } else {
        sumaR += r;
        sumaG += g;
        sumaB += b;
        countFondo++;
      }
    }
  }

  if (countFondo === 0 || pixelesBlancos < 8) return null;

  const avgR = sumaR / countFondo;
  const avgG = sumaG / countFondo;
  const avgB = sumaB / countFondo;

  if (avgG > avgR + 15 && avgG > avgB + 15) {
    return { numero: 0, box: { x: bMinX, y: bMinY, w: boxW, h: boxH } };
  }

  const esRojo = avgR > avgG + 25 && avgR > avgB + 25;

  const W = 24;
  const H = 18;
  const dw = Math.max(1, wMaxX - wMinX + 1);
  const dh = Math.max(1, wMaxY - wMinY + 1);
  const capturaGrid = new Uint8Array(W * H);

  for (let gy = 0; gy < H; gy++) {
    for (let gx = 0; gx < W; gx++) {
      const sx = wMinX + Math.floor((gx / W) * dw);
      const sy = wMinY + Math.floor((gy / H) * dh);
      const idx = (sy * width + sx) * 4;
      const brillo = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
      capturaGrid[gy * W + gx] = brillo > 170 ? 1 : 0;
    }
  }

  const plantillas = obtenerPlantillasNumeros();
  let mejorNum = -1;
  let mejorSimilitud = -1;

  for (let num = 1; num <= 36; num++) {
    if (NUMEROS_ROJOS.has(num) !== esRojo) continue;

    const tpl = plantillas[num];
    if (!tpl) continue;

    let coincidencias = 0;
    for (let i = 0; i < W * H; i++) {
      if (capturaGrid[i] === tpl[i]) coincidencias++;
    }

    if (coincidencias > mejorSimilitud) {
      mejorSimilitud = coincidencias;
      mejorNum = num;
    }
  }

  if (mejorNum === -1 || mejorSimilitud < W * H * 0.50) return null;

  return {
    numero: mejorNum,
    box: { x: bMinX, y: bMinY, w: boxW, h: boxH },
  };
}

/**
 * Lee automáticamente los números de la ventana "Estadísticas -> ÚLTIMAS 500"
 * ubicada a la derecha de la pantalla y los devuelve en orden cronológico
 * (del más antiguo al más reciente).
 */
export interface CalibracionStats {
  primeraCeldaGrilla: Punto2D; // Centro de la celda arriba-izquierda de la grilla (fila 1, col 1)
  ultimaCeldaGrilla: Punto2D;  // Centro de la celda abajo-derecha de la grilla (fila 14, col 11)
}

export interface LecturaStatsDetalle {
  numerosCronologicos: number[];
  celdasLeidas: { x: number; y: number; valor: number }[];
}

let plantillasStatsCache: Record<number, Uint8Array> | null = null;

function obtenerPlantillasStats(): Record<number, Uint8Array> {
  if (plantillasStatsCache) return plantillasStatsCache;

  const W = 16;
  const H = 14;
  const offCanvas = document.createElement('canvas');
  offCanvas.width = 40;
  offCanvas.height = 28;
  const ctx = offCanvas.getContext('2d');
  const cache: Record<number, Uint8Array> = {};

  if (!ctx) return cache;

  for (let num = 0; num <= 36; num++) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 40, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = '500 15px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), 20, 14);

    const img = ctx.getImageData(0, 0, 40, 28).data;
    let minX = 40, maxX = 0, minY = 28, maxY = 0;
    for (let y = 0; y < 28; y++) {
      for (let x = 0; x < 40; x++) {
        if (img[(y * 40 + x) * 4] > 110) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const bw = Math.max(1, maxX - minX + 1);
    const bh = Math.max(1, maxY - minY + 1);
    const grid = new Uint8Array(W * H);

    for (let gy = 0; gy < H; gy++) {
      for (let gx = 0; gx < W; gx++) {
        const sx = Math.min(39, minX + Math.floor((gx / W) * bw));
        const sy = Math.min(27, minY + Math.floor((gy / H) * bh));
        grid[gy * W + gx] = img[(sy * 40 + sx) * 4] > 110 ? 1 : 0;
      }
    }
    cache[num] = grid;
  }

  plantillasStatsCache = cache;
  return cache;
}

/**
 * Lee los números de la grilla "Estadísticas -> ÚLTIMAS 500" usando las 2 esquinas
 * calibradas (o el encuadre por defecto) y devuelve tanto los números en orden
 * cronológico como las coordenadas leídas para verificarlas en pantalla.
 */
export function leerGrillaEstadisticas500(
  imageData: ImageData,
  calStats?: CalibracionStats | null
): LecturaStatsDetalle {
  const { data, width, height } = imageData;
  const plantillas = obtenerPlantillasStats();
  const W = 16;
  const H = 14;

  // Escala desde el canvas de preview (640x360) al canvas HD (1280x720)
  const sxFactor = width / 640;
  const syFactor = height / 360;

  const p1 = calStats
    ? { x: calStats.primeraCeldaGrilla.x * sxFactor, y: calStats.primeraCeldaGrilla.y * syFactor }
    : { x: width * 0.711, y: height * 0.408 };

  const p2 = calStats
    ? { x: calStats.ultimaCeldaGrilla.x * sxFactor, y: calStats.ultimaCeldaGrilla.y * syFactor }
    : { x: width * 0.874, y: height * 0.865 };

  const dx = (p2.x - p1.x) / 10; // 11 columnas -> 10 espacios entre centros
  const dy = (p2.y - p1.y) / 13; // 14 filas -> 13 espacios entre centros
  const halfW = Math.max(4, Math.floor(dx * 0.36));
  const halfH = Math.max(4, Math.floor(dy * 0.34));

  const leerCeldaCentrada = (cx: number, cy: number): number | null => {
    const x0 = Math.round(cx - halfW);
    const x1 = Math.round(cx + halfW);
    const y0 = Math.round(cy - halfH);
    const y1 = Math.round(cy + halfH);

    let gCount = 0;
    let rCount = 0;
    let wCount = 0;
    let minX = x1, maxX = x0, minY = y1, maxY = y0;

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (x < 0 || x >= width || y < 0 || y >= height) continue;
        const idx = (y * width + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const luma = (r + g + b) / 3;

        const esVerde = g > 85 && g > r * 1.35 && g > b * 1.3;
        const esRojo = r > 105 && r > g * 1.45 && r > b * 1.45;
        const esBlanco = luma > 105 && Math.abs(r - b) < 32 && !esVerde && !esRojo;

        if (esVerde || esRojo || esBlanco) {
          if (esVerde) gCount++;
          else if (esRojo) rCount++;
          else wCount++;

          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const totalPix = gCount + rCount + wCount;
    if (totalPix < 3) return null;

    if (gCount >= 3 && gCount >= rCount && gCount >= wCount) {
      return 0;
    }

    const esNumeroRojo = rCount > wCount;
    const dw = Math.max(1, maxX - minX + 1);
    const dh = Math.max(1, maxY - minY + 1);
    const grid = new Uint8Array(W * H);

    for (let gy = 0; gy < H; gy++) {
      for (let gx = 0; gx < W; gx++) {
        const sx = minX + Math.floor((gx / W) * dw);
        const sy = minY + Math.floor((gy / H) * dh);
        const idx = (sy * width + sx) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const luma = (r + g + b) / 3;
        const activo = esNumeroRojo
          ? r > 105 && r > g * 1.4
          : luma > 105 && Math.abs(r - b) < 32;
        grid[gy * W + gx] = activo ? 1 : 0;
      }
    }

    let mejorNum = -1;
    let mejorScore = -1;
    for (let num = 1; num <= 36; num++) {
      if (NUMEROS_ROJOS.has(num) !== esNumeroRojo) continue;
      const tpl = plantillas[num];
      if (!tpl) continue;

      let hits = 0;
      for (let i = 0; i < W * H; i++) {
        if (grid[i] === tpl[i]) hits++;
      }
      if (hits > mejorScore) {
        mejorScore = hits;
        mejorNum = num;
      }
    }

    return mejorScore >= W * H * 0.45 ? mejorNum : null;
  };

  const celdasLeidas: { x: number; y: number; valor: number }[] = [];
  const filaSuperior: number[] = [];

  // 1. Fila superior destacada (está ~1.55 filas por encima de la primera fila de la grilla)
  const topY = p1.y - dy * 1.55;
  const topDx = dx * 0.92;
  for (let c = 0; c < 12; c++) {
    const cx = p1.x + c * topDx;
    const val = leerCeldaCentrada(cx, topY);
    if (val !== null) {
      filaSuperior.push(val);
      celdasLeidas.push({ x: cx / sxFactor, y: topY / syFactor, valor: val });
    }
  }

  // 2. Grilla principal de 14 filas x 11 columnas
  const grilla: number[] = [];
  for (let r = 0; r < 14; r++) {
    for (let c = 0; c < 11; c++) {
      const cx = p1.x + c * dx;
      const cy = p1.y + r * dy;
      const val = leerCeldaCentrada(cx, cy);
      if (val !== null) {
        grilla.push(val);
        celdasLeidas.push({ x: cx / sxFactor, y: cy / syFactor, valor: val });
      }
    }
  }

  // Invertimos para devolver del más antiguo al más reciente
  const numerosCronologicos = [...filaSuperior, ...grilla].reverse();
  return { numerosCronologicos, celdasLeidas };
}