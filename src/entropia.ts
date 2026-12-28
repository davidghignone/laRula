import type {EstadoHistorial} from './historial';
import {crearGenerador,numeroUniforme,ajustarHolm,cuantilOrdenado} from './monteCarlo';

export const ALCANCES_ENTROPIA=[200,500,1000,2000] as const;
export type AlcanceEntropia=typeof ALCANCES_ENTROPIA[number];
export interface ConfigEntropia{alcance:AlcanceEntropia;repeticiones:number;semilla:number}
export const CONFIG_ENTROPIA:ConfigEntropia={alcance:2000,repeticiones:199,semilla:2026};
export const ENTROPIA_MAXIMA=Math.log2(37);
export const MIN_MUESTRA_ENTROPIA=30;
export const MAX_RETARDO=10;

export function entropiaShannon(conteos:readonly number[]):number|null{
 const n=conteos.reduce((s,c)=>s+c,0);
 if(n===0)return null;
 return conteos.reduce((s,c)=>c>0?s-(c/n)*Math.log2(c/n):s,0);
}
export function entropiasPares(matriz:readonly (readonly number[])[]){
 const origen=matriz.map(f=>f.reduce((s,n)=>s+n,0));
 const destino=Array<number>(matriz[0]?.length??0).fill(0);
 for(const f of matriz)f.forEach((n,i)=>{destino[i]+=n;});
 const n=origen.reduce((s,c)=>s+c,0);
 const hx=entropiaShannon(origen),hy=entropiaShannon(destino),hxy=entropiaShannon(matriz.flat());
 return {n,hx,hy,hxy,condicional:hxy===null||hx===null?null:Math.max(0,hxy-hx),
 mutua:hxy===null||hx===null||hy===null?null:Math.max(0,hx+hy-hxy)};
}
/** Correlación phi (Pearson binaria) de dos indicadores 1–18. */
export function correlacionBinaria(a:number,b:number,c:number,d:number):number|null{
 const denom=Math.sqrt((a+b)*(c+d)*(a+c)*(b+d));
 return denom?Math.max(-1,Math.min(1,(a*d-b*c)/denom)):null;
}
function preparar(estado:EstadoHistorial,alcance:AlcanceEntropia){
 const fin=estado.siguienteSecuencia,inicio=Math.max(0,fin-alcance);
 const tramos:number[][]=[];
 let previa:number|null=null;
 let conocidas=0;
 for(const t of estado.historial){
  if(t.secuencia<inicio||t.secuencia>=fin)continue;
  if(previa===null||t.secuencia!==previa+1)tramos.push([]);
  tramos[tramos.length-1].push(t.numero);previa=t.secuencia;conocidas++;
 }
 return {inicio,fin,conocidas,huecos:fin-inicio-conocidas,tramos};
}

export function medirEntropia(tramos:readonly (readonly number[])[]){
 const conteos=Array<number>(37).fill(0);
 const matriz=Array.from({length:37},()=>Array<number>(37).fill(0));
 const cruces=Array.from({length:MAX_RETARDO},()=>[0,0,0,0]);
 for(const t of tramos){
  for(let i=0;i<t.length;i++){
   conteos[t[i]]++;
   if(i)matriz[t[i-1]][t[i]]++;
   const x=t[i]>=1&&t[i]<=18?1:0;
   for(let k=1;k<=MAX_RETARDO&&i+k<t.length;k++){
    const y=t[i+k]>=1&&t[i+k]<=18?1:0;
    cruces[k-1][x*2+y]++;
   }
  }
 }
 const conocidas=conteos.reduce((s,n)=>s+n,0),h=entropiaShannon(conteos),pares=entropiasPares(matriz);
 const retardos=cruces.map(([a,b,c,d],i)=>({retardo:i+1,n:a+b+c+d,r:correlacionBinaria(a,b,c,d)}));
 const estimables=retardos.filter(r=>r.n>=MIN_MUESTRA_ENTROPIA&&r.r!==null);
 const maximo=estimables.length?Math.max(...estimables.map(r=>Math.abs(r.r!))):null;
 return {conocidas,h,normalizada:h===null?null:h/ENTROPIA_MAXIMA,pares,retardos,maximo};
}
export type MetricasEntropia=ReturnType<typeof medirEntropia>;
export interface ContrasteEntropia{
 id:'entropia'|'mutua'|'autocorrelacion'; observado:number; mediaNula:number; inferior:number; superior:number; p:number; pAjustado:number;
}
export interface ResultadoEntropia{
 config:ConfigEntropia;inicio:number;fin:number;conocidas:number;huecos:number;segmentos:number;
 metricas:MetricasEntropia;contrastes:ContrasteEntropia[];
}
export function pEmpirico(observado:number,nulos:readonly number[],cola:'inferior'|'superior'){
 // Tolerancia para empates por el orden de sumas en aritmética flotante.
 const extremos=nulos.filter(v=>cola==='inferior'?v<=observado+1e-12:v>=observado-1e-12).length;
 return (1+extremos)/(nulos.length+1);
}
export function analizarEntropia(estado:EstadoHistorial,config:ConfigEntropia=CONFIG_ENTROPIA,progreso?:(hechas:number,total:number)=>void):ResultadoEntropia{
 if(!ALCANCES_ENTROPIA.includes(config.alcance))throw Error('Alcance inválido.');
 if(!Number.isInteger(config.repeticiones)||config.repeticiones<19||config.repeticiones>999)throw Error('Simulaciones: 19 a 999.');
 const rng=crearGenerador(config.semilla),{tramos,...base}=preparar(estado,config.alcance);
 const metricas=medirEntropia(tramos);
 const pruebas:{id:ContrasteEntropia['id'];observado:number;cola:'inferior'|'superior';simulados:number[];extraer:(m:MetricasEntropia)=>number}[]=[];
 if(metricas.h!==null&&metricas.conocidas>=MIN_MUESTRA_ENTROPIA)pruebas.push({id:'entropia',observado:metricas.h,cola:'inferior',simulados:[],extraer:m=>m.h!});
 if(metricas.pares.mutua!==null&&metricas.pares.n>=MIN_MUESTRA_ENTROPIA)pruebas.push({id:'mutua',observado:metricas.pares.mutua,cola:'superior',simulados:[],extraer:m=>m.pares.mutua!});
 // El máximo explora todos los retardos elegibles por tamaño. Si una secuencia
 // simulada no tiene variación binaria utilizable, no presenta correlación medible.
 if(metricas.maximo!==null)pruebas.push({id:'autocorrelacion',observado:metricas.maximo,cola:'superior',simulados:[],extraer:m=>m.maximo??0});
 if(pruebas.length)for(let k=0;k<config.repeticiones;k++){
  const sim=medirEntropia(tramos.map(t=>t.map(()=>numeroUniforme(rng))));
  pruebas.forEach(p=>p.simulados.push(p.extraer(sim)));
  if((k+1)%10===0||k+1===config.repeticiones)progreso?.(k+1,config.repeticiones);
 }
 const contrastes=pruebas.map(p=>{
  const orden=[...p.simulados].sort((a,b)=>a-b);
  return {id:p.id,observado:p.observado,mediaNula:orden.reduce((s,n)=>s+n,0)/orden.length,
   inferior:cuantilOrdenado(orden,.025),superior:cuantilOrdenado(orden,.975),p:pEmpirico(p.observado,orden,p.cola),pAjustado:1};
 });
 // Familia fija de tres pruebas; las no disponibles cuentan como p=1.
 const ajustados=ajustarHolm([...contrastes.map(c=>c.p),...Array<number>(3-contrastes.length).fill(1)]);
 contrastes.forEach((c,i)=>{c.pAjustado=ajustados[i];});
 return {...base,segmentos:tramos.length,config:{...config},metricas,contrastes};
}
export type MensajeEntropia={tipo:'progreso';hechas:number;total:number}|{tipo:'resultado';resultado:ResultadoEntropia}|{tipo:'error';mensaje:string};
export interface SolicitudEntropia{estado:EstadoHistorial;config:ConfigEntropia}
