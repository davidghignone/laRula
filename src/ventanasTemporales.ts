import type { EstadoHistorial } from './historial';
import type { FiltroSentido } from './estadistica';
import { NUMEROS } from './estadistica';
import { ROULETTE_WHEEL } from './ruletaDatos';
import { resumirIntervalos, distanciaCircular } from './motorEstadistico';

export const VENTANAS_TEMPORALES=[20,50,100,200,'todo'] as const;
export type VentanaTemporal=typeof VENTANAS_TEMPORALES[number];
export const SECTORES_RUEDA=Array.from({length:4},(_,s)=>ROULETTE_WHEEL.filter((_,i)=>Math.floor(i*4/37)===s));
const sectores=new Map(SECTORES_RUEDA.flatMap((ns,i)=>ns.map(n=>[n,i] as const)));
export const proporcion=(n:number,d:number):number|null=>d>0?n/d:null;
export const diferencia=(a:number|null,b:number|null):number|null=>a===null||b===null?null:a-b;

export function resumirVentana(estado:EstadoHistorial,inicio:number,fin:number,sentido:FiltroSentido='todos'){
  const tiradas=estado.historial.filter(t=>t.secuencia>=inicio&&t.secuencia<fin);
  const conteos=Array<number>(37).fill(0),sector=Array<number>(4).fill(0);
  const intervalos=Array.from({length:37},()=>[] as number[]);
  const inciertos=Array<number>(37).fill(0),previos=Array<number|null>(37).fill(null);
  const vistos=Array<boolean>(37).fill(false);
  const matriz=Array.from({length:37},()=>Array<number>(37).fill(0));
  const origenes=Array<number>(37).fill(0);
  let pares=0,paresSentido=0,sumaDistancia=0;
  for(let i=0;i<tiradas.length;i++){
    const t=tiradas[i],anterior=tiradas[i-1];
    conteos[t.numero]++;sector[sectores.get(t.numero)!]++;
    if(anterior&&t.secuencia===anterior.secuencia+1){
      pares++;sumaDistancia+=distanciaCircular(anterior.numero,t.numero)!;
      if(sentido==='todos'||t.sentido===sentido){matriz[anterior.numero][t.numero]++;origenes[anterior.numero]++;paresSentido++;}
    }else previos.fill(null);
    const previo=previos[t.numero];
    if(previo!==null)intervalos[t.numero].push(t.secuencia-previo);
    else if(vistos[t.numero])inciertos[t.numero]++;
    previos[t.numero]=t.secuencia;vistos[t.numero]=true;
  }
  const conocidas=tiradas.length;
  return {inicio,fin,posiciones:fin-inicio,conocidas,huecos:fin-inicio-conocidas,pares,paresSentido,
    distanciaMedia:proporcion(sumaDistancia,pares),
    perfiles:NUMEROS.map(n=>({numero:n,conteo:conteos[n],frecuencia:proporcion(conteos[n],conocidas),
      recurrencia:resumirIntervalos(intervalos[n]),inciertos:inciertos[n]})),
    sectores:sector.map((conteo,i)=>({sector:i,conteo,frecuencia:proporcion(conteo,conocidas)})),
    matriz,origenes};
}

export type ResumenVentana=ReturnType<typeof resumirVentana>;
/** Variación total (0–1) entre distribuciones normalizadas. */
export function distanciaDistribuciones(a:readonly (number|null)[],b:readonly (number|null)[]):number|null{
  if(a.length!==b.length||!a.length||a.some(n=>n===null)||b.some(n=>n===null))return null;
  return Math.min(1,a.reduce<number>((s,n,i)=>s+Math.abs(n!-b[i]!),0)/2);
}

/** Las ventanas recientes se solapan. La comparación anterior solo usa dos
 * tramos de igual longitud, sin solapamiento, e informa sus huecos por separado. */
export function compararVentanas(estado:EstadoHistorial,sentido:FiltroSentido='todos'){
  const fin=estado.siguienteSecuencia;
  return VENTANAS_TEMPORALES.map(ventana=>{
    const inicio=ventana==='todo'?0:Math.max(0,fin-ventana);
    const reciente=resumirVentana(estado,inicio,fin,sentido);
    const anterior=ventana!=='todo'&&inicio>=ventana?resumirVentana(estado,inicio-ventana,inicio,sentido):null;
    return {ventana,reciente,anterior,
      diferenciaNumeros:anterior?distanciaDistribuciones(reciente.perfiles.map(f=>f.frecuencia),anterior.perfiles.map(f=>f.frecuencia)):null,
      diferenciaSectores:anterior?distanciaDistribuciones(reciente.sectores.map(f=>f.frecuencia),anterior.sectores.map(f=>f.frecuencia)):null,
      diferenciaDistancia:anterior?diferencia(reciente.distanciaMedia,anterior.distanciaMedia):null};
  });
}
