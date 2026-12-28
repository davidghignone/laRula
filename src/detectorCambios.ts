import type { EstadoHistorial } from './historial';
import { ROULETTE_WHEEL } from './ruletaDatos';
import { crearGenerador } from './monteCarlo';

export const VENTANAS_CAMBIO = [30,50,100] as const;
export const ALCANCES_CAMBIO = [500,1000,2000] as const;
export type VentanaCambio = typeof VENTANAS_CAMBIO[number];
export type AlcanceCambio = typeof ALCANCES_CAMBIO[number];
export interface ConfigCambio { ventana:VentanaCambio; alcance:AlcanceCambio; repeticiones:number; semilla:number }
export const CONFIG_CAMBIO:ConfigCambio={ventana:50,alcance:2000,repeticiones:199,semilla:2026};
export const ALFA_CAMBIO=.05;
const indiceRueda=new Map(ROULETTE_WHEEL.map((n,i)=>[n,i]));
const sector=(n:number)=>Math.floor(indiceRueda.get(n)!*4/37);
const distancia=(a:number,b:number)=>{const d=Math.abs(indiceRueda.get(a)!-indiceRueda.get(b)!);return Math.min(d,37-d);};

interface Tramo { inicio:number; numeros:number[] }
export interface PuntoCambio {
  /** Frontera entre #corte y #corte+1, usando la numeración humana. */
  corte:number; tramo:number; diferenciaNumeros:number; diferenciaSectores:number;
  distanciaAntes:number; distanciaDespues:number; indice:number; pAjustado:number;
}
export interface ZonaCambio { desde:number; hasta:number; pico:PuntoCambio; cortes:number }
export interface ResultadoCambios {
  config:ConfigCambio; inicio:number; fin:number; conocidas:number; huecos:number; excluidas:number;
  segmentos:{inicio:number;fin:number}[]; huecosRangos:{inicio:number;fin:number}[];
  puntos:PuntoCambio[]; zonas:ZonaCambio[]; pGlobal:number|null; umbral:number|null; paso:number;
}
function preparar(estado:EstadoHistorial,alcance:number){
  const fin=estado.siguienteSecuencia,inicio=Math.max(0,fin-alcance);
  const tramos:Tramo[]=[];
  for(const t of estado.historial){
    if(t.secuencia<inicio||t.secuencia>=fin)continue;
    const ultimo=tramos[tramos.length-1];
    if(ultimo&&ultimo.inicio+ultimo.numeros.length===t.secuencia)ultimo.numeros.push(t.numero);
    else tramos.push({inicio:t.secuencia,numeros:[t.numero]});
  }
  const segmentos=tramos.map(t=>({inicio:t.inicio,fin:t.inicio+t.numeros.length}));
  const huecosRangos:{inicio:number;fin:number}[]=[];
  let cursor=inicio;
  for(const t of segmentos){if(t.inicio>cursor)huecosRangos.push({inicio:cursor,fin:t.inicio});cursor=t.fin;}
  if(cursor<fin)huecosRangos.push({inicio:cursor,fin});
  const conocidas=tramos.reduce((s,t)=>s+t.numeros.length,0);
  return {inicio,fin,conocidas,huecos:fin-inicio-conocidas,tramos,segmentos,huecosRangos};
}
function cortes(longitud:number,w:number,paso:number){
  if(longitud<2*w)return [];
  const r:number[]=[];
  for(let c=w;c<=longitud-w;c+=paso)r.push(c);
  if(r[r.length-1]!==longitud-w)r.push(longitud-w);
  return r;
}
function medir(numeros:readonly number[],c:number,w:number){
  const a=Array<number>(37).fill(0),b=Array<number>(37).fill(0);
  const sa=Array<number>(4).fill(0),sb=Array<number>(4).fill(0);
  let da=0,db=0;
  for(let j=0;j<w;j++){
    const ni=numeros[c-w+j],nd=numeros[c+j];
    a[ni]++;b[nd]++;sa[sector(ni)]++;sb[sector(nd)]++;
    if(j){da+=distancia(numeros[c-w+j-1],ni);db+=distancia(numeros[c+j-1],nd);}
  }
  const dn=a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0);
  const ds=sa.reduce((s,v,i)=>s+Math.abs(v-sb[i]),0);
  // Numerador entero de la media de TV de números, TV de sectores
  // y diferencia absoluta de distancia media / 18. Empates exactos.
  const entero=(dn+ds)*18*(w-1)+2*w*Math.abs(da-db);
  return {entero,diferenciaNumeros:dn/(2*w),diferenciaSectores:ds/(2*w),
    distanciaAntes:da/(w-1),distanciaDespues:db/(w-1),
    indice:entero/(3*2*w*18*(w-1))};
}
function aleatorioAcotado(rng:()=>number,m:number){
  const limite=Math.floor(0x100000000/m)*m;
  let x:number;do{x=rng();}while(x>=limite);return x%m;
}
function permutar(numeros:readonly number[],rng:()=>number){
  const a=[...numeros];
  for(let i=a.length-1;i>0;i--){const j=aleatorioAcotado(rng,i+1);[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
export function pPermutacion(observado:number,maximos:readonly number[]){
  return (1+maximos.filter(m=>m>=observado).length)/(maximos.length+1);
}
export function agruparCambios(puntos:readonly PuntoCambio[]):ZonaCambio[]{
  const zonas:ZonaCambio[]=[];
  let anterior:PuntoCambio|null=null;
  for(const p of puntos){
    if(p.pAjustado>ALFA_CAMBIO){anterior=null;continue;}
    if(anterior&&p.tramo===anterior.tramo){
      const z=zonas[zonas.length-1];z.hasta=p.corte;z.cortes++;if(p.indice>z.pico.indice)z.pico=p;
    }else zonas.push({desde:p.corte,hasta:p.corte,pico:p,cortes:1});
    anterior=p;
  }
  return zonas;
}

/** Exploración retrospectiva. Bajo el nulo, el orden de los resultados es
 * intercambiable dentro de cada segmento continuo, condicionado a sus conteos.
 * Se usa el máximo de todo el barrido por permutación para corregir la búsqueda. */
export function detectarCambios(estado:EstadoHistorial,config:ConfigCambio=CONFIG_CAMBIO,progreso?:(hechas:number,total:number)=>void):ResultadoCambios{
  if(!VENTANAS_CAMBIO.includes(config.ventana)||!ALCANCES_CAMBIO.includes(config.alcance))throw Error('Ventana o alcance inválidos.');
  if(!Number.isInteger(config.repeticiones)||config.repeticiones<19||config.repeticiones>999)throw Error('Permutaciones: 19 a 999.');
  const rng=crearGenerador(config.semilla),w=config.ventana,paso=Math.max(5,Math.floor(w/5));
  const {tramos,...base}=preparar(estado,config.alcance);
  const trabajos=tramos.map((t,i)=>({t,i,cortes:cortes(t.numeros.length,w,paso)})).filter(t=>t.cortes.length);
  const excluidas=base.conocidas-trabajos.reduce((s,t)=>s+t.t.numeros.length,0);
  const observado=trabajos.flatMap(({t,i,cortes:cs})=>cs.map(c=>({corte:t.inicio+c,tramo:i,...medir(t.numeros,c,w)})));
  if(!observado.length)return {...base,config:{...config},excluidas,puntos:[],zonas:[],pGlobal:null,umbral:null,paso};
  const maximos:number[]=[];
  for(let k=0;k<config.repeticiones;k++){
    let max=0;
    for(const {t,cortes:cs} of trabajos){
      const perm=permutar(t.numeros,rng);
      for(const c of cs)max=Math.max(max,medir(perm,c,w).entero);
    }
    maximos.push(max);
    if((k+1)%10===0||k+1===config.repeticiones)progreso?.(k+1,config.repeticiones);
  }
  const puntos=observado.map(({entero,...resto})=>({...resto,pAjustado:pPermutacion(entero,maximos)}));
  const maxReal=observado.reduce((s,p)=>Math.max(s,p.entero),0);
  const orden=[...maximos].sort((a,b)=>a-b);
  const umbral=orden[Math.ceil(.95*orden.length)-1]/(3*2*w*18*(w-1));
  return {...base,config:{...config},excluidas,puntos,zonas:agruparCambios(puntos),pGlobal:pPermutacion(maxReal,maximos),umbral,paso};
}
export type MensajeCambio={tipo:'progreso';hechas:number;total:number}|{tipo:'resultado';resultado:ResultadoCambios}|{tipo:'error';mensaje:string};
export interface SolicitudCambio{estado:EstadoHistorial;config:ConfigCambio}
