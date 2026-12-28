import type {EstadoHistorial} from './historial';
import {ALCANCES_DATOS,COLUMNAS_VARIABLES,construirDataset} from './ingenieriaVariables';
import type {AlcanceDatos,FilaDatos,Variables,VariableId} from './ingenieriaVariables';
import {LOG_UNIFORME,BRIER_UNIFORME} from './validacionTemporal';

export const MINIMOS_ML={entrenamiento:150,validacion:40,prueba:40} as const;
export const CALENTAMIENTO_ML=20;
export const EPOCAS_ML=40;
const CLASES=37,TASA=.1,CLIP=4;
export const CANDIDATOS_ML=[
 {id:'uniforme',nombre:'Uniforme',detalle:'Referencia 1/37'},
 {id:'marginal',nombre:'Frecuencia suavizada',detalle:'Laplace α=10 por clase'},
 {id:'softmaxA',nombre:'Regresión softmax A',detalle:'Regularización L2 = 0,10'},
 {id:'softmaxB',nombre:'Regresión softmax B',detalle:'Regularización L2 = 0,50'},
] as const;
export type ModeloML=typeof CANDIDATOS_ML[number]['id'];
export type ConfigML={alcance:AlcanceDatos};
export const CONFIG_ML:ConfigML={alcance:2000};
export interface MetricasML{n:number;logLoss:number;brier:number}
export interface CandidatoML{modelo:ModeloML;metricas:MetricasML}
type Campo={id:VariableId;categorico:boolean;inicio:number;media:number;escala:number;activo:boolean};
export interface Preprocesador{campos:Campo[];dimension:number}
interface Vector{indices:number[];valores:number[]}
const categoricas=new Set<VariableId>(['lag1','lag2','lag3']);
const conocida=(v:number|null):v is number=>v!==null&&Number.isFinite(v);

/** Ajuste exclusivamente con filas del entrenamiento. Las 3 categorías de
 * número tienen 38 columnas (incluido ausente); cada otra variable tiene
 * una columna numérica y una de ausencia. No usa etiqueta ni metadatos. */
export type GrupoML=typeof COLUMNAS_VARIABLES[number]["grupo"];
export const GRUPOS_ML=[...new Set(COLUMNAS_VARIABLES.map(c=>c.grupo))];
export function ajustarPreprocesador(filas:readonly FilaDatos[],excluir?:GrupoML):Preprocesador{
 if(!filas.length||filas.some(f=>f.particion!=='entrenamiento'))throw Error('El preprocesador requiere únicamente entrenamiento.');
 let dimension=1; // intercepto
 const campos=COLUMNAS_VARIABLES.filter(c=>c.grupo!==excluir).map(({id})=>{
  const categorico=categoricas.has(id),inicio=dimension;
  dimension+=categorico?38:2;
  const xs=filas.map(f=>f.variables[id]).filter(conocida);
  const media=xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:0;
  const sd=xs.length?Math.sqrt(xs.reduce((s,x)=>s+(x-media)**2,0)/xs.length):0;
  return {id,categorico,inicio,media:categorico?0:media,escala:sd>1e-9&&!categorico?sd:1,activo:categorico||sd>1e-9};
 });
 return {campos,dimension};
}
export function codificarVariables(v:Variables,p:Preprocesador):Vector{
 const indices=[0],valores=[1];
 const poner=(i:number,x:number)=>{if(x!==0){indices.push(i);valores.push(x);}};
 for(const c of p.campos){
  const x=v[c.id];
  if(c.categorico){
   poner(c.inicio+(conocida(x)&&Number.isInteger(x)&&x>=0&&x<CLASES?x:CLASES),1);
  }else if(!conocida(x)){
   poner(c.inicio+1,1);
  }else if(c.activo){
   poner(c.inicio,Math.max(-CLIP,Math.min(CLIP,(x-c.media)/c.escala)));
  }
 }
 return {indices,valores};
}
type Ejemplo={x:Vector;y:number};
function puntuar(pesos:Float64Array,d:number,x:Vector,salida:Float64Array){
 for(let k=0;k<CLASES;k++){
  let z=0;const base=k*d;
  for(let j=0;j<x.indices.length;j++)z+=pesos[base+x.indices[j]]*x.valores[j];
  salida[k]=z;
 }
}
function normalizar(z:Float64Array){
 let max=-Infinity;for(const x of z)max=Math.max(max,x);
 let suma=0;for(let k=0;k<CLASES;k++){z[k]=Math.exp(z[k]-max);suma+=z[k];}
 for(let k=0;k<CLASES;k++)z[k]/=suma;
 return max+Math.log(suma);
}
/** Descenso de gradiente por lote completo, orden fijo y pesos iniciales cero.
 * No hay parada temprana, búsqueda de hiperparámetros ni actualización posterior. */
function entrenar(ejemplos:readonly Ejemplo[],d:number,lambda:number,progreso:()=>void){
 const w=new Float64Array(CLASES*d),g=new Float64Array(w.length),z=new Float64Array(CLASES);
 for(let ep=0;ep<EPOCAS_ML;ep++){
  g.fill(0);
  for(const {x,y} of ejemplos){
   puntuar(w,d,x,z);normalizar(z);
   for(let k=0;k<CLASES;k++){
    const error=z[k]-(k===y?1:0),base=k*d;
    for(let j=0;j<x.indices.length;j++)g[base+x.indices[j]]+=error*x.valores[j];
   }
  }
  for(let j=0;j<w.length;j++)w[j]-=TASA*(g[j]/ejemplos.length+(j%d===0?0:lambda*w[j]));
  progreso();
 }
 return w;
}
function evaluar(ejemplos:readonly Ejemplo[],p:(x:Vector,z:Float64Array)=>number|undefined):MetricasML{
 let log=0,brier=0;const z=new Float64Array(CLASES);
 for(const {x,y} of ejemplos){
  const logNorm=p(x,z);
  // Softmax usa resta del máximo antes de exp. El piso evita log(0).
  if(logNorm!==undefined&&!Number.isFinite(logNorm))throw Error('Entrenamiento no finito.');
  const py=z[y];log-=Math.log(Math.max(Number.MIN_VALUE,py));
  let suma=0;for(const a of z)suma+=a*a;
  brier+=Math.max(0,suma-2*py+1);
 }
 return {n:ejemplos.length,logLoss:log/ejemplos.length,brier:brier/ejemplos.length};
}
export interface ResultadoML{
 config:ConfigML;posiciones:number;huecos:number;excluidas:number;
 particiones:{entrenamiento:number;validacion:number;prueba:number};suficiente:boolean;
 dimension:number|null;candidatos:CandidatoML[];seleccion:ModeloML|null;
 prueba:MetricasML|null;referencia:MetricasML|null;mejoraLog:number|null;mejoraBrier:number|null;
}
export function evaluarAprendizaje(estado:EstadoHistorial,config:ConfigML=CONFIG_ML,progreso?:(hechas:number,total:number)=>void):ResultadoML{
 if(!ALCANCES_DATOS.includes(config.alcance))throw Error('Alcance inválido.');
 const d=construirDataset(estado,{alcance:config.alcance,minimoPrevias:CALENTAMIENTO_ML});
 const base={config:{...config},posiciones:d.posiciones,huecos:d.huecos,excluidas:d.excluidas,particiones:d.particiones};
 const suficiente=d.particiones.entrenamiento>=MINIMOS_ML.entrenamiento&&d.particiones.validacion>=MINIMOS_ML.validacion&&d.particiones.prueba>=MINIMOS_ML.prueba;
 if(!suficiente)return {...base,suficiente,dimension:null,candidatos:[],seleccion:null,prueba:null,referencia:null,mejoraLog:null,mejoraBrier:null};
 const train=d.filas.filter(f=>f.particion==='entrenamiento'),pre=ajustarPreprocesador(train);
 const codificar=(filas:readonly FilaDatos[])=>filas.map(f=>({x:codificarVariables(f.variables,pre),y:f.etiqueta}));
 const e=codificar(train),v=codificar(d.filas.filter(f=>f.particion==='validacion'));
 const conteos=new Float64Array(CLASES);for(const f of train)conteos[f.etiqueta]++;
 const marginal=conteos.map(n=>(n+10)/(train.length+CLASES*10));
 let hechas=0;const avanzar=()=>{hechas++;progreso?.(hechas,EPOCAS_ML*2);};
 const a=entrenar(e,pre.dimension,.1,avanzar),b=entrenar(e,pre.dimension,.5,avanzar);
 const uniforme=(n:number)=>({n,logLoss:LOG_UNIFORME,brier:BRIER_UNIFORME});
 const medir=(id:ModeloML,ej:readonly Ejemplo[]):MetricasML=>{
  if(id==='uniforme')return uniforme(ej.length);
  if(id==='marginal')return evaluar(ej,(_,z)=>{z.set(marginal);return undefined;});
  return evaluar(ej,(x,z)=>{puntuar(id==='softmaxA'?a:b,pre.dimension,x,z);return normalizar(z);});
 };
 const candidatos=CANDIDATOS_ML.map(c=>({modelo:c.id,metricas:medir(c.id,v)}));
 let elegido=candidatos[0];for(const c of candidatos.slice(1))if(c.metricas.logLoss<elegido.metricas.logLoss-1e-12)elegido=c;
 // La prueba se transforma y evalúa solo después de congelar la selección.
 const t=codificar(d.filas.filter(f=>f.particion==='prueba'));
 const prueba=medir(elegido.modelo,t),referencia=uniforme(t.length);
 return {...base,suficiente,dimension:pre.dimension,candidatos,seleccion:elegido.modelo,prueba,referencia,
  mejoraLog:referencia.logLoss-prueba.logLoss,mejoraBrier:referencia.brier-prueba.brier};
}
export type MensajeML={tipo:'progreso';hechas:number;total:number}|{tipo:'resultado';resultado:ResultadoML}|{tipo:'error';mensaje:string};
export interface SolicitudML{estado:EstadoHistorial;config:ConfigML}

export interface ResultadoImportancia{
 alcance:AlcanceDatos;entrenamiento:number;validacion:number;suficiente:boolean;
 completa:MetricasML|null;grupos:{grupo:GrupoML;variables:number;sinGrupo:MetricasML;deltaLog:number;deltaBrier:number}[];
}
export function evaluarImportancia(estado:EstadoHistorial,alcance:AlcanceDatos=2000,progreso?:(hechas:number,total:number)=>void):ResultadoImportancia{
 const d=construirDataset(estado,{alcance,minimoPrevias:CALENTAMIENTO_ML});
 const entrenamiento=d.filas.filter(f=>f.particion==='entrenamiento'),validacion=d.filas.filter(f=>f.particion==='validacion');
 const base={alcance,entrenamiento:entrenamiento.length,validacion:validacion.length};
 if(entrenamiento.length<MINIMOS_ML.entrenamiento||validacion.length<MINIMOS_ML.validacion)return {...base,suficiente:false,completa:null,grupos:[]};
 let hechas=0;const total=EPOCAS_ML*(GRUPOS_ML.length+1),avance=()=>{hechas++;progreso?.(hechas,total);};
 const evaluarGrupo=(excluir?:GrupoML)=>{
  const pre=ajustarPreprocesador(entrenamiento,excluir);
  const codificar=(f:readonly FilaDatos[])=>f.map(r=>({x:codificarVariables(r.variables,pre),y:r.etiqueta}));
  const pesos=entrenar(codificar(entrenamiento),pre.dimension,.1,avance);
  return evaluar(codificar(validacion),(x,z)=>{puntuar(pesos,pre.dimension,x,z);return normalizar(z);});
 };
 const completa=evaluarGrupo();
 const grupos=GRUPOS_ML.map(grupo=>{
  const sinGrupo=evaluarGrupo(grupo);
  return {grupo,variables:COLUMNAS_VARIABLES.filter(c=>c.grupo===grupo).length,sinGrupo,deltaLog:sinGrupo.logLoss-completa.logLoss,deltaBrier:sinGrupo.brier-completa.brier};
 });
 return {...base,suficiente:true,completa,grupos};
}
export type MensajeImportancia={tipo:'progreso';hechas:number;total:number}|{tipo:'resultado';resultado:ResultadoImportancia}|{tipo:'error';mensaje:string};

/** Evaluación exclusiva de filas nuevas ya observadas; no expone pesos ni
 * distribuciones por clase. El modelo se reconstruye con el entrenamiento fijo. */
export function medirModeloCongelado(fijo:EstadoHistorial,alcance:AlcanceDatos,modelo:ModeloML,objetivos:readonly FilaDatos[]):MetricasML{
 if(!objetivos.length||objetivos.some(f=>f.secuencia<fijo.siguienteSecuencia))throw Error('Se requieren objetivos posteriores al corte.');
 const train=construirDataset(fijo,{alcance,minimoPrevias:CALENTAMIENTO_ML}).filas.filter(f=>f.particion==='entrenamiento');
 if(train.length<MINIMOS_ML.entrenamiento)throw Error('Entrenamiento insuficiente.');
 if(modelo==='uniforme')return {n:objetivos.length,logLoss:LOG_UNIFORME,brier:BRIER_UNIFORME};
 const pre=ajustarPreprocesador(train),codificar=(f:readonly FilaDatos[])=>f.map(r=>({x:codificarVariables(r.variables,pre),y:r.etiqueta}));
 if(modelo==='marginal'){
  const conteos=new Float64Array(CLASES);for(const f of train)conteos[f.etiqueta]++;
  const marginal=conteos.map(n=>(n+10)/(train.length+CLASES*10));
  return evaluar(codificar(objetivos),(_,z)=>{z.set(marginal);return undefined;});
 }
 const w=entrenar(codificar(train),pre.dimension,modelo==='softmaxA'?.1:.5,()=>{});
 return evaluar(codificar(objetivos),(x,z)=>{puntuar(w,pre.dimension,x,z);return normalizar(z);});
}
