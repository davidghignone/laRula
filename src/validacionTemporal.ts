import type {EstadoHistorial,Tirada} from './historial';
import {crearGenerador,numeroUniforme,cuantilOrdenado} from './monteCarlo';

export const ALCANCES_VALIDACION=[500,1000,2000] as const;
export type AlcanceValidacion=typeof ALCANCES_VALIDACION[number];
export interface ConfigValidacion{alcance:AlcanceValidacion;repeticiones:number;semilla:number}
export const CONFIG_VALIDACION:ConfigValidacion={alcance:2000,repeticiones:199,semilla:2026};
export const MIN_ENTRENAMIENTO=100,MIN_VALIDACION=30,MIN_PRUEBA=30;
export const LOG_UNIFORME=Math.log(37),BRIER_UNIFORME=36/37;
export const MODELOS=[
 {id:'uniforme',nombre:'Uniforme',detalle:'Referencia 1/37'},
 {id:'frecuencia1',nombre:'Frecuencia suavizada A',detalle:'Laplace α=1 por número'},
 {id:'frecuencia10',nombre:'Frecuencia suavizada B',detalle:'Laplace α=10 por número'},
 {id:'markov37',nombre:'Transición suavizada A',detalle:'Prior marginal, fuerza 37'},
 {id:'markov148',nombre:'Transición suavizada B',detalle:'Prior marginal, fuerza 148'},
] as const;
export type ModeloId=typeof MODELOS[number]['id'];
interface Tramo{inicio:number;fin:number;posiciones:number;conocidas:number;huecos:number;tiradas:Tirada[]}
export interface ResumenTramo{inicio:number;fin:number;posiciones:number;conocidas:number;huecos:number}
export interface MetricasValidacion{n:number;logLoss:number|null;brier:number|null}
export interface FilaValidacion{modelo:ModeloId;metricas:MetricasValidacion}
export interface ResultadoValidacion{
 config:ConfigValidacion; tramos:{entrenamiento:ResumenTramo;validacion:ResumenTramo;prueba:ResumenTramo};
 suficiente:boolean; seleccion:ModeloId|null; candidatos:FilaValidacion[];
 prueba:MetricasValidacion|null; referencia:MetricasValidacion|null; mejoraLog:number|null; mejoraBrier:number|null;
 nulo:{media:number;inferior:number;superior:number;p:number}|null;
}
export function dividirHistorial(estado:EstadoHistorial,alcance:AlcanceValidacion){
 const fin=estado.siguienteSecuencia,inicio=Math.max(0,fin-alcance),n=fin-inicio;
 const a=inicio+Math.floor(n*.6),b=inicio+Math.floor(n*.8);
 const tramo=(i:number,f:number):Tramo=>{
  const tiradas=estado.historial.filter(t=>t.secuencia>=i&&t.secuencia<f);
  return {inicio:i,fin:f,posiciones:f-i,conocidas:tiradas.length,huecos:f-i-tiradas.length,tiradas};
 };
 return {entrenamiento:tramo(inicio,a),validacion:tramo(a,b),prueba:tramo(b,fin)};
}

interface Distribucion{p:number[];cuadrados:number}
interface Modelo{marginal:Distribucion;porOrigen:Distribucion[]|null}
const distribucion=(p:number[]):Distribucion=>({p,cuadrados:p.reduce((s,n)=>s+n*n,0)});
const uniforme=distribucion(Array<number>(37).fill(1/37));

/** Entrena los cinco candidatos únicamente con el primer tramo.
 * La transición usa un prior marginal suavizado y retrocede a ese prior si
 * el origen no está disponible, sin crear pares artificiales. */
function entrenar(tiradas:readonly Tirada[]):Record<ModeloId,Modelo>{
 const conteos=Array<number>(37).fill(0);
 const matriz=Array.from({length:37},()=>Array<number>(37).fill(0));
 const totales=Array<number>(37).fill(0);
 for(let i=0;i<tiradas.length;i++){
  const t=tiradas[i];conteos[t.numero]++;
  if(i&&t.secuencia===tiradas[i-1].secuencia+1){const a=tiradas[i-1].numero;matriz[a][t.numero]++;totales[a]++;}
 }
 const marginal=(alpha:number)=>distribucion(conteos.map(c=>(c+alpha)/(tiradas.length+37*alpha)));
 const m1=marginal(1),m10=marginal(10);
 const transicion=(fuerza:number):Modelo=>({marginal:m1,porOrigen:matriz.map((fila,i)=>distribucion(fila.map((c,n)=>(c+fuerza*m1.p[n])/(totales[i]+fuerza))))});
 return {uniforme:{marginal:uniforme,porOrigen:null},frecuencia1:{marginal:m1,porOrigen:null},frecuencia10:{marginal:m10,porOrigen:null},markov37:transicion(37),markov148:transicion(148)};
}
/** Pérdidas propias multiclase; solo se exponen agregados históricos.
 * El primer resultado de cada tramo y los posteriores a huecos usan
 * marginal: ninguna transición usa resultados de otro tramo. */
function evaluar(modelo:Modelo,tiradas:readonly Tirada[]):MetricasValidacion{
 if(!tiradas.length)return {n:0,logLoss:null,brier:null};
 if(modelo.marginal===uniforme)return {n:tiradas.length,logLoss:LOG_UNIFORME,brier:BRIER_UNIFORME};
 let log=0,brier=0;
 for(let i=0;i<tiradas.length;i++){
  const t=tiradas[i],anterior=tiradas[i-1];
  const d=modelo.porOrigen&&anterior&&t.secuencia===anterior.secuencia+1?modelo.porOrigen[anterior.numero]:modelo.marginal;
  const p=d.p[t.numero];log-=Math.log(p);brier+=d.cuadrados-2*p+1;
 }
 return {n:tiradas.length,logLoss:log/tiradas.length,brier:brier/tiradas.length};
}

function ejecutarSeparado(tramos:ReturnType<typeof dividirHistorial>){
 const modelos=entrenar(tramos.entrenamiento.tiradas);
 const candidatos=MODELOS.map(m=>({modelo:m.id,metricas:evaluar(modelos[m.id],tramos.validacion.tiradas)}));
 // Selección por log-loss exclusivamente en validación. Empates con tolerancia:
 // conservar el primero, comenzando por la referencia uniforme.
 let elegido=candidatos[0];
 for(const c of candidatos.slice(1)){
  if(c.metricas.logLoss!<elegido.metricas.logLoss!-1e-12)elegido=c;
 }
 const prueba=evaluar(modelos[elegido.modelo],tramos.prueba.tiradas);
 const referencia=evaluar(modelos.uniforme,tramos.prueba.tiradas);
 return {seleccion:elegido.modelo,candidatos,prueba,referencia,
  mejoraLog:referencia.logLoss!-prueba.logLoss!,mejoraBrier:referencia.brier!-prueba.brier!};
}
const resumen=({inicio,fin,posiciones,conocidas,huecos}:Tramo):ResumenTramo=>({inicio,fin,posiciones,conocidas,huecos});
export function validarTemporalmente(estado:EstadoHistorial,config:ConfigValidacion=CONFIG_VALIDACION,progreso?:(hechas:number,total:number)=>void):ResultadoValidacion{
 if(!ALCANCES_VALIDACION.includes(config.alcance))throw Error('Alcance inválido.');
 if(!Number.isInteger(config.repeticiones)||config.repeticiones<19||config.repeticiones>999)throw Error('Simulaciones: 19 a 999.');
 const rng=crearGenerador(config.semilla),d=dividirHistorial(estado,config.alcance);
 const tramos={entrenamiento:resumen(d.entrenamiento),validacion:resumen(d.validacion),prueba:resumen(d.prueba)};
 const suficiente=d.entrenamiento.conocidas>=MIN_ENTRENAMIENTO&&d.validacion.conocidas>=MIN_VALIDACION&&d.prueba.conocidas>=MIN_PRUEBA;
 const base={config:{...config},tramos,suficiente};
 if(!suficiente)return {...base,seleccion:null,candidatos:[],prueba:null,referencia:null,mejoraLog:null,mejoraBrier:null,nulo:null};
 const observado=ejecutarSeparado(d);
 const simulados:number[]=[];
 const simTramo=(t:Tramo):Tramo=>({...t,tiradas:t.tiradas.map(x=>({...x,numero:numeroUniforme(rng)}))});
 for(let k=0;k<config.repeticiones;k++){
  // Repite TODA la selección y prueba bajo IID uniforme, conservando
  // exactamente los límites, huecos y tamaños de cada tramo.
  const sim=ejecutarSeparado({entrenamiento:simTramo(d.entrenamiento),validacion:simTramo(d.validacion),prueba:simTramo(d.prueba)});
  simulados.push(sim.mejoraLog);
  if((k+1)%10===0||k+1===config.repeticiones)progreso?.(k+1,config.repeticiones);
 }
 const orden=[...simulados].sort((a,b)=>a-b);
 const p=(1+orden.filter(n=>n>=observado.mejoraLog-1e-12).length)/(orden.length+1);
 return {...base,...observado,nulo:{media:orden.reduce((s,n)=>s+n,0)/orden.length,
  inferior:cuantilOrdenado(orden,.025),superior:cuantilOrdenado(orden,.975),p}};
}
export type MensajeValidacion={tipo:'progreso';hechas:number;total:number}|{tipo:'resultado';resultado:ResultadoValidacion}|{tipo:'error';mensaje:string};
export interface SolicitudValidacion{estado:EstadoHistorial;config:ConfigValidacion}
