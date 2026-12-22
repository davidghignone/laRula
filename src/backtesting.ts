import type { EstadoHistorial, SentidoGiro, Tirada } from './historial';
import { opuesto } from './historial';
import { obtenerVecinos } from './analisis';
import { NUMEROS } from './estadistica';

export const INDICADORES = ['verde','verdeNeon','amarillo','amarilloNeon','dorado','calientes','frios','union'] as const;
export type Indicador = typeof INDICADORES[number];
export type ModoSentido = 'alternado' | 'registrado';
export type VentanaBacktest = 'todo' | 50 | 100 | 200;
export interface OpcionesBacktest {
  minimoPrevias: number;
  ventana: VentanaBacktest;
  modoSentido: ModoSentido;
}
export const OPCIONES_INICIALES: OpcionesBacktest = { minimoPrevias: 20, ventana: 'todo', modoSentido: 'alternado' };
export interface PasoBacktest {
  secuencia: number;
  resultado: number;
  previas: number;
  origen: number | null;
  sentidoUsado: SentidoGiro | null;
  sentidoRegistrado: SentidoGiro;
  senales: Record<Indicador, number[]>;
}
export interface ResumenIndicador {
  indicador: Indicador;
  evaluadas: number;
  activas: number;
  coincidencias: number;
  fallos: number;
  sinSenal: number;
  esperadas: number;
  exceso: number;
  tasa: number | null;
  tasaEsperada: number | null;
  coberturaMedia: number | null;
}
export const NOMBRES: Record<Indicador, string> = {
  verde:'Post-último (1+)', verdeNeon:'Post-último (2+)', amarillo:'Post-6 vecinos (1+)', amarilloNeon:'Post-6 vecinos (2+)',
  dorado:'Dorados', calientes:'5 Calientes', frios:'5 Fríos', union:'Unión verde + amarillo + dorado',
};
const matrizVacia = () => Array.from({length:37}, () => Array<number>(37).fill(0));
const unir = (...listas: number[][]) => [...new Set(listas.flat())].sort((a,b)=>a-b);

/**
 * Walk-forward. En cada posición se consultan solo contadores de tiradas previas.
 * Se actualizan después de evaluar el resultado actual. La dirección registrada
 * es una covariable conocida de antemano solo bajo el supuesto explícito de ese modo.
 */
export function ejecutarBacktest(estado: EstadoHistorial, opciones: OpcionesBacktest = OPCIONES_INICIALES) {
  if (!Number.isSafeInteger(opciones.minimoPrevias) || opciones.minimoPrevias < 0) throw new Error('Mínimo previo inválido.');
  const inicio = opciones.ventana === 'todo' ? 0 : Math.max(0, estado.siguienteSecuencia - opciones.ventana);
  const matrices = { horario: matrizVacia(), antihorario: matrizVacia() };
  const acumuladas = Array<number>(37).fill(0);
  let recientes: Tirada[] = [];
  let anterior: Tirada | undefined;
  const pasos: PasoBacktest[] = [];
  let omitidasCalentamiento = 0;
  let conocidasEnVentana = 0;
  let previas = 0;
  for (const actual of estado.historial) {
    const consecutiva = anterior !== undefined && anterior.secuencia + 1 === actual.secuencia;
    const origen = consecutiva && anterior ? anterior.numero : null;
    const sentidoUsado = opciones.modoSentido === 'registrado' ? actual.sentido :
      consecutiva && anterior ? opuesto(anterior.sentido) : null;
    recientes = recientes.filter(t => t.secuencia >= actual.secuencia - 20);
    if (actual.secuencia >= inicio) {
      conocidasEnVentana++;
      if (previas < opciones.minimoPrevias) omitidasCalentamiento++;
      else {
        const verdeConteos = origen !== null && sentidoUsado !== null ? matrices[sentidoUsado][origen] : Array<number>(37).fill(0);
        const vecinos = origen !== null && sentidoUsado !== null ? obtenerVecinos(origen).todos : [];
        const amarilloConteos = NUMEROS.map(n => sentidoUsado === null ? 0 : vecinos.reduce((s,v)=>s+matrices[sentidoUsado][v][n],0));
        const conteos20 = Array<number>(37).fill(0);
        for (const t of recientes) conteos20[t.numero]++;
        // Igual orden y desempate que el motor principal de la v1.2.
        const orden = [...NUMEROS].sort((a,b)=>acumuladas[b]-acumuladas[a]);
        const verde = NUMEROS.filter(n=>verdeConteos[n]>0);
        const amarillo = NUMEROS.filter(n=>amarilloConteos[n]>0);
        const dorado = NUMEROS.filter(n=>conteos20[n]>=3);
        const senales: Record<Indicador, number[]> = {
          verde, verdeNeon: verde.filter(n=>verdeConteos[n]>=2),
          amarillo, amarilloNeon: amarillo.filter(n=>amarilloConteos[n]>=2),
          dorado, calientes: previas ? orden.slice(0,5) : [], frios: previas ? orden.slice(-5) : [],
          union: unir(verde,amarillo,dorado),
        };
        pasos.push({ secuencia: actual.secuencia, resultado: actual.numero, previas, origen, sentidoUsado, sentidoRegistrado: actual.sentido, senales });
      }
    }
    // No utilizar esta transición para pronosticar el propio resultado.
    if (consecutiva && anterior) matrices[actual.sentido][anterior.numero][actual.numero]++;
    acumuladas[actual.numero]++;
    recientes.push(actual);
    anterior = actual;
    previas++;
  }
  const resumen = INDICADORES.map(indicador => resumirIndicador(pasos,indicador));
  const posiciones = estado.siguienteSecuencia - inicio;
  return { pasos, resumen, posiciones, conocidasEnVentana, huecos: posiciones - conocidasEnVentana, omitidasCalentamiento,
    evaluadas: pasos.length, direccionesComparables: pasos.filter(p=>p.sentidoUsado!==null).length,
    direccionesCoincidentes: pasos.filter(p=>p.sentidoUsado!==null&&p.sentidoUsado===p.sentidoRegistrado).length };
}

/** Denominador principal: tiradas con señal no vacía. Las demás no son fallos. */
export function resumirIndicador(pasos: PasoBacktest[], indicador: Indicador): ResumenIndicador {
  let activas = 0, coincidencias = 0, esperadas = 0, cubiertos = 0;
  for (const p of pasos) {
    const numeros = p.senales[indicador];
    if (!numeros.length) continue;
    activas++;
    cubiertos += numeros.length;
    esperadas += numeros.length / 37;
    if (numeros.includes(p.resultado)) coincidencias++;
  }
  return { indicador, evaluadas: pasos.length, activas, coincidencias, fallos: activas-coincidencias,
    sinSenal: pasos.length-activas, esperadas, exceso: coincidencias-esperadas,
    tasa: activas ? coincidencias/activas : null,
    tasaEsperada: activas ? esperadas/activas : null, coberturaMedia: activas ? cubiertos/activas : null };
}
export function curvaAcumulada(pasos: PasoBacktest[], indicador: Indicador) {
  let observado=0, esperado=0, activas=0;
  return [{ evaluadas:0, observado, esperado, activas }, ...pasos.map((p,i)=>{
    const numeros=p.senales[indicador];
    if (numeros.length) {
      activas++;
      esperado += numeros.length/37;
      if(numeros.includes(p.resultado)) observado++;
    }
    return { evaluadas:i+1, observado, esperado, activas };
  })];
}
