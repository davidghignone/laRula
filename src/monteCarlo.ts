import type { EstadoHistorial } from './historial';
import { ejecutarBacktest, INDICADORES } from './backtesting';
import type { Indicador, OpcionesBacktest, ResumenIndicador } from './backtesting';

export interface ConfigMonteCarlo extends OpcionesBacktest {
  repeticiones: number;
  semilla: number;
}
export interface DistribucionNula {
  indicador: Indicador;
  observado: number;
  coincidencias: number;
  esperadas: number;
  activas: number;
  mediaNula: number;
  inferior: number;
  superior: number;
  pBilateral: number;
  pSuperior: number;
  pHolm: number;
  extremosBilaterales: number;
  simulados: number[];
}
export interface ResultadoMonteCarlo {
  config: ConfigMonteCarlo;
  conocidas: number;
  posiciones: number;
  evaluadas: number;
  distribuciones: DistribucionNula[];
}
export const LIMITE_TRABAJO = 5_000_000;
export const CONFIG_INICIAL: ConfigMonteCarlo = { minimoPrevias:20, ventana:'todo', modoSentido:'alternado', repeticiones:1000, semilla:2026 };

/** PRNG reproducible de 32 bits, solo para simulaciones (no criptográfico). */
export function crearGenerador(semilla:number):()=>number {
  if(!Number.isInteger(semilla)||semilla<0||semilla>0xffffffff) throw new Error('La semilla debe ser un entero de 0 a 4294967295.');
  let s=semilla>>>0;
  return ()=>{
    s=(s+0x6D2B79F5)>>>0;
    let t=s;
    t=Math.imul(t^(t>>>15),t|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return (t^(t>>>14))>>>0;
  };
}
/** Rechazo para evitar sesgo de módulo al transformar 2^32 estados en 37 números. */
export function numeroUniforme(siguiente:()=>number):number {
  const limite=Math.floor(0x100000000/37)*37;
  let x:number;
  do { x=siguiente(); } while(x>=limite);
  return x%37;
}
/** Modelo nulo IID uniforme, condicionado a la disponibilidad y sentidos observados. */
export function simularHistorial(estado:EstadoHistorial,siguiente:()=>number):EstadoHistorial {
  return { ...estado, historial: estado.historial.map(t=>({...t,numero:numeroUniforme(siguiente)})) };
}
/** Diferencia en unidades 1/37; evita que redondeos rompan empates exactos. */
export const puntuacion = (r:ResumenIndicador):number => 37*r.coincidencias-Math.round(37*r.esperadas);

export function cuantilOrdenado(valores:number[], q:number):number {
  if(!valores.length) throw new Error('Distribución vacía.');
  const i=Math.min(valores.length-1,Math.max(0,Math.ceil(q*valores.length)-1));
  return valores[i];
}
/** Ajuste step-down de Holm de los valores p bilaterales, válido con dependencia entre indicadores. */
export function ajustarHolm(p:number[]):number[] {
  const orden=p.map((valor,i)=>({valor,i})).sort((a,b)=>a.valor-b.valor);
  const resultado=Array<number>(p.length).fill(1);
  let previo=0;
  orden.forEach(({valor,i},j)=>{
    previo=Math.max(previo,Math.min(1,valor*(p.length-j)));
    resultado[i]=previo;
  });
  return resultado;
}
export function colasMonteCarlo(observado:number, simulados:number[]) {
  if(!simulados.length) throw new Error('Se necesitan simulaciones.');
  let bilateral=0, superior=0;
  for(const s of simulados){
    if(Math.abs(s)>=Math.abs(observado)) bilateral++;
    if(s>=observado) superior++;
  }
  return { extremosBilaterales:bilateral, pBilateral:(bilateral+1)/(simulados.length+1), pSuperior:(superior+1)/(simulados.length+1) };
}
export function ejecutarMonteCarlo(estado:EstadoHistorial, config:ConfigMonteCarlo=CONFIG_INICIAL, progreso?:(hechas:number,total:number)=>void):ResultadoMonteCarlo {
  if(!Number.isInteger(config.repeticiones)||config.repeticiones<1||config.repeticiones>10000) throw new Error('Elegí entre 1 y 10.000 simulaciones.');
  if(config.repeticiones*estado.historial.length>LIMITE_TRABAJO) throw new Error('Demasiadas tiradas simuladas. Reducí la cantidad de simulaciones.');
  const siguiente=crearGenerador(config.semilla);
  const observado=ejecutarBacktest(estado,config);
  if(!observado.evaluadas) throw new Error('No hay tiradas evaluables con estos parámetros.');
  const distribuciones=INDICADORES.map(()=>[] as number[]);
  const intervalo=Math.max(1,Math.floor(config.repeticiones/100));
  for(let i=0;i<config.repeticiones;i++){
    const sim=ejecutarBacktest(simularHistorial(estado,siguiente),config);
    sim.resumen.forEach((r,j)=>distribuciones[j].push(puntuacion(r)));
    if((i+1)%intervalo===0||i+1===config.repeticiones) progreso?.(i+1,config.repeticiones);
  }
  const filas=observado.resumen.map((r,i):DistribucionNula=>{
    const enteros=distribuciones[i].sort((a,b)=>a-b);
    const score=puntuacion(r);
    const colas=colasMonteCarlo(score,enteros);
    return { indicador:r.indicador, observado:score/37, coincidencias:r.coincidencias, esperadas:r.esperadas, activas:r.activas,
      mediaNula:enteros.reduce((s,n)=>s+n,0)/(37*enteros.length), inferior:cuantilOrdenado(enteros,.025)/37,
      superior:cuantilOrdenado(enteros,.975)/37, ...colas,pHolm:1,simulados:enteros.map(n=>n/37) };
  });
  const ajustados=ajustarHolm(filas.map(f=>f.pBilateral));
  filas.forEach((f,i)=>{f.pHolm=ajustados[i];});
  return { config:{...config}, conocidas:estado.historial.length, posiciones:estado.siguienteSecuencia, evaluadas:observado.evaluadas, distribuciones:filas };
}
export type MensajeMonteCarlo =
  | { tipo:'progreso'; hechas:number; total:number }
  | { tipo:'resultado'; resultado:ResultadoMonteCarlo }
  | { tipo:'error'; mensaje:string };
export interface SolicitudMonteCarlo { estado:EstadoHistorial; config:ConfigMonteCarlo }
