import type {EstadoHistorial,Tirada} from './historial';
import {ROULETTE_WHEEL} from './ruletaDatos';
import {entropiaShannon} from './entropia';
import {resumirIntervalos,distanciaCircular} from './motorEstadistico';

export const ALCANCES_DATOS=[500,1000,2000] as const;
export const MINIMOS_DATOS=[0,20,50,100] as const;
export type AlcanceDatos=typeof ALCANCES_DATOS[number];
export type MinimoDatos=typeof MINIMOS_DATOS[number];
export interface ConfigDatos{alcance:AlcanceDatos;minimoPrevias:MinimoDatos}
export const CONFIG_DATOS:ConfigDatos={alcance:2000,minimoPrevias:20};
export const VERSION_ESQUEMA=1;
export const MAX_ANTECEDENTES=200;
export const COLUMNAS_VARIABLES=[
 {id:'conocidas20',descripcion:'Resultados conocidos en 20 posiciones previas',grupo:'Muestra'},
 {id:'conocidas50',descripcion:'Resultados conocidos en 50 posiciones previas',grupo:'Muestra'},
 {id:'conocidas100',descripcion:'Resultados conocidos en 100 posiciones previas',grupo:'Muestra'},
 {id:'conocidas200',descripcion:'Resultados conocidos en 200 posiciones previas',grupo:'Muestra'},
 {id:'huecos200',descripcion:'Posiciones sin resultado en el tramo previo disponible (máx. 200)',grupo:'Muestra'},
 {id:'lag1',descripcion:'Número a una posición atrás, categoría 0–36',grupo:'Contexto'},
 {id:'lag2',descripcion:'Número a dos posiciones atrás, categoría 0–36',grupo:'Contexto'},
 {id:'lag3',descripcion:'Número a tres posiciones atrás, categoría 0–36',grupo:'Contexto'},
 {id:'sentidoLag1',descripcion:'Sentido registrado previo inmediato: horario=1, antihorario=0',grupo:'Contexto'},
 {id:'freqUltimo20',descripcion:'Frecuencia histórica del resultado previo inmediato en 20 posiciones',grupo:'Frecuencias'},
 {id:'freqUltimo50',descripcion:'Frecuencia histórica del resultado previo inmediato en 50 posiciones',grupo:'Frecuencias'},
 {id:'freqUltimo100',descripcion:'Frecuencia histórica del resultado previo inmediato en 100 posiciones',grupo:'Frecuencias'},
 {id:'freqUltimo200',descripcion:'Frecuencia histórica del resultado previo inmediato en 200 posiciones',grupo:'Frecuencias'},
 {id:'proporcionCero50',descripcion:'Proporción de ceros en las 50 posiciones previas',grupo:'Frecuencias'},
 {id:'proporcionBajos50',descripcion:'Proporción de resultados 1–18 en las 50 posiciones previas',grupo:'Frecuencias'},
 {id:'proporcionHorario50',descripcion:'Proporción de sentido horario conocido en las 50 posiciones previas',grupo:'Frecuencias'},
 {id:'intervalosUltimo200',descripcion:'Cantidad de intervalos completos del resultado previo inmediato en 200 posiciones',grupo:'Recurrencia'},
 {id:'mediaIntervalos200',descripcion:'Media de intervalos completos del resultado previo inmediato',grupo:'Recurrencia'},
 {id:'medianaIntervalos200',descripcion:'Mediana de intervalos completos del resultado previo inmediato',grupo:'Recurrencia'},
 {id:'cvIntervalos200',descripcion:'CV muestral de intervalos del resultado previo inmediato',grupo:'Recurrencia'},
 {id:'pares200',descripcion:'Pares adyacentes conocidos en las 200 posiciones previas',grupo:'Transiciones'},
 {id:'paresOrigenUltimo200',descripcion:'Transiciones observadas desde el número previo inmediato en el tramo de 200',grupo:'Transiciones'},
 {id:'entropiaSucesores200',descripcion:'Entropía de sucesores históricos del número previo inmediato (bits)',grupo:'Transiciones'},
 {id:'sectorUltimo100',descripcion:'Proporción observada en el sector fijo del número previo inmediato, últimas 100',grupo:'Cilindro'},
 {id:'distanciaMedia50',descripcion:'Distancia circular media de pares adyacentes en 50 posiciones',grupo:'Cilindro'},
 {id:'entropia50',descripcion:'Entropía marginal Shannon de 50 posiciones previas (bits)',grupo:'Información'},
 {id:'entropiaCondicional100',descripcion:'Entropía condicional de pares adyacentes previos de 100 posiciones (bits)',grupo:'Información'},
 {id:'cambioTV30',descripcion:'Variación total entre dos tramos contiguos completos previos de 30 resultados',grupo:'Cambios'},
 {id:'cambioDistancia30',descripcion:'Diferencia firmada de distancia media entre los mismos tramos de 30',grupo:'Cambios'},
] as const;
export type VariableId=typeof COLUMNAS_VARIABLES[number]['id'];
export type Variables=Record<VariableId,number|null>;
export type ParticionDatos='entrenamiento'|'validacion'|'prueba';
export interface FilaDatos{secuencia:number;particion:ParticionDatos;variables:Variables;etiqueta:number}
const indice=new Map(ROULETTE_WHEEL.map((n,i)=>[n,i]));
const sector=(n:number)=>Math.floor(indice.get(n)!*4/37);
const prop=(n:number,d:number)=>d?n/d:null;
const conteos=(t:readonly Tirada[])=>{const r=Array<number>(37).fill(0);for(const a of t)r[a.numero]++;return r;};
function pares(t:readonly Tirada[]){
 let n=0,suma=0;
 for(let i=1;i<t.length;i++)if(t[i].secuencia===t[i-1].secuencia+1){n++;suma+=distanciaCircular(t[i-1].numero,t[i].numero)!;}
 return {n,media:prop(suma,n)};
}
function condicional(t:readonly Tirada[]){
 // Mapa disperso de pares para evitar una matriz densa por fila.
 const origen=Array<number>(37).fill(0),conjuntos=new Map<number,number>();
 for(let i=1;i<t.length;i++){
  const a=t[i-1],b=t[i];if(b.secuencia!==a.secuencia+1)continue;
  origen[a.numero]++;
  const k=a.numero*37+b.numero;conjuntos.set(k,(conjuntos.get(k)??0)+1);
 }
 const hxy=entropiaShannon([...conjuntos.values()]),hx=entropiaShannon(origen);
 return hxy===null||hx===null?null:Math.max(0,hxy-hx);
}
function cambios(t:readonly Tirada[],objetivo:number){
 const tramo=t.filter(x=>x.secuencia>=objetivo-60);
 if(tramo.length!==60||tramo[0].secuencia!==objetivo-60||tramo[59].secuencia!==objetivo-1)return {tv:null,distancia:null};
 const a=tramo.slice(0,30),b=tramo.slice(30);
 const ca=conteos(a),cb=conteos(b);
 return {tv:ca.reduce((s,n,i)=>s+Math.abs(n-cb[i]),0)/60,distancia:pares(b).media!-pares(a).media!};
}

/** Todas las características derivan exclusivamente de resultados
 * con secuencia < objetivo, en un máximo de 200 posiciones previas. */
function extraer(antecedentes:readonly Tirada[],objetivo:number):Variables{
 const ult=(n:number)=>antecedentes.filter(t=>t.secuencia>=objetivo-n);
 const v20=ult(20),v50=ult(50),v100=ult(100),v200=antecedentes;
 const porSec=new Map(v200.map(t=>[t.secuencia,t]));
 const previo=porSec.get(objetivo-1),ultimo=previo?.numero??null;
 const frecuencia=(t:readonly Tirada[])=>ultimo===null?null:prop(t.filter(x=>x.numero===ultimo).length,t.length);
 const intervalos:number[]=[],sucesores=Array<number>(37).fill(0);
 let encontrado:number|null=null,ns=0;
 if(ultimo!==null)for(let i=0;i<v200.length;i++){
  const t=v200[i],a=v200[i-1];
  if(!a||t.secuencia!==a.secuencia+1)encontrado=null;
  if(a&&t.secuencia===a.secuencia+1&&a.numero===ultimo){sucesores[t.numero]++;ns++;}
  if(t.numero===ultimo){if(encontrado!==null)intervalos.push(t.secuencia-encontrado);encontrado=t.secuencia;}
 }
 const r=resumirIntervalos(intervalos),c=cambios(v200,objetivo);
 return {
  conocidas20:v20.length,conocidas50:v50.length,conocidas100:v100.length,conocidas200:v200.length,
  huecos200:Math.min(MAX_ANTECEDENTES,objetivo)-v200.length,
  lag1:ultimo,lag2:porSec.get(objetivo-2)?.numero??null,lag3:porSec.get(objetivo-3)?.numero??null,
  sentidoLag1:previo?(previo.sentido==='horario'?1:0):null,
  freqUltimo20:frecuencia(v20),freqUltimo50:frecuencia(v50),freqUltimo100:frecuencia(v100),freqUltimo200:frecuencia(v200),
  proporcionCero50:prop(v50.filter(t=>t.numero===0).length,v50.length),
  proporcionBajos50:prop(v50.filter(t=>t.numero>=1&&t.numero<=18).length,v50.length),
  proporcionHorario50:prop(v50.filter(t=>t.sentido==='horario').length,v50.length),
  intervalosUltimo200:ultimo===null?null:r.n,mediaIntervalos200:r.media,medianaIntervalos200:r.mediana,cvIntervalos200:r.cv,
  pares200:pares(v200).n,paresOrigenUltimo200:ultimo===null?null:ns,entropiaSucesores200:ultimo===null?null:entropiaShannon(sucesores),
  sectorUltimo100:ultimo===null?null:prop(v100.filter(t=>sector(t.numero)===sector(ultimo)).length,v100.length),
  distanciaMedia50:pares(v50).media,entropia50:entropiaShannon(conteos(v50)),entropiaCondicional100:condicional(v100),
  cambioTV30:c.tv,cambioDistancia30:c.distancia
 };
}
export function construirDataset(estado:EstadoHistorial,config:ConfigDatos=CONFIG_DATOS){
 if(!ALCANCES_DATOS.includes(config.alcance)||!MINIMOS_DATOS.includes(config.minimoPrevias))throw Error('Configuración de dataset inválida.');
 const fin=estado.siguienteSecuencia,inicio=Math.max(0,fin-config.alcance),posiciones=fin-inicio;
 const corteA=inicio+Math.floor(posiciones*.6),corteB=inicio+Math.floor(posiciones*.8);
 // Incluye contexto anterior al alcance de objetivos, sin renumerar posiciones.
 const t=estado.historial.filter(x=>x.secuencia>=Math.max(0,inicio-MAX_ANTECEDENTES)&&x.secuencia<fin);
 const filas:FilaDatos[]=[];let excluidas=0,conocidas=0,izq=0;
 for(let i=0;i<t.length;i++){
  const objetivo=t[i];if(objetivo.secuencia<inicio)continue;
  conocidas++;
  while(izq<i&&t[izq].secuencia<objetivo.secuencia-MAX_ANTECEDENTES)izq++;
  const anteriores=t.slice(izq,i);
  if(anteriores.length<config.minimoPrevias){excluidas++;continue;}
  const particion:ParticionDatos=objetivo.secuencia<corteA?'entrenamiento':objetivo.secuencia<corteB?'validacion':'prueba';
  filas.push({secuencia:objetivo.secuencia,particion,variables:extraer(anteriores,objetivo.secuencia),etiqueta:objetivo.numero});
 }
 const calidad=COLUMNAS_VARIABLES.map(c=>({id:c.id,faltantes:filas.filter(f=>f.variables[c.id]===null).length}));
 const particiones={entrenamiento:filas.filter(f=>f.particion==='entrenamiento').length,validacion:filas.filter(f=>f.particion==='validacion').length,prueba:filas.filter(f=>f.particion==='prueba').length};
 return {esquema:VERSION_ESQUEMA,config:{...config},inicio,fin,posiciones,conocidas,huecos:posiciones-conocidas,excluidas,
  corteA,corteB,particiones,calidad,filas};
}
export type DatasetDatos=ReturnType<typeof construirDataset>;
export function datasetCSV(d:DatasetDatos){
 const columnas=['secuencia','particion',...COLUMNAS_VARIABLES.map(c=>c.id),'etiqueta'];
 return [columnas.join(','),...d.filas.map(f=>[f.secuencia,f.particion,...COLUMNAS_VARIABLES.map(c=>f.variables[c.id]??''),f.etiqueta].join(','))].join('\n')+'\n';
}
export function datasetJSON(d:DatasetDatos){
 return JSON.stringify({formato:'larula-dataset',...d,columnas:COLUMNAS_VARIABLES,nota:'Variables previas a cada etiqueta histórica. Partición por posiciones; no se aplican transformaciones aprendidas.'},null,2);
}
export function nombreDataset(extension:'csv'|'json',fecha=new Date()){
 const p=(n:number)=>String(n).padStart(2,'0');
 return `la-rula-dataset-${fecha.getFullYear()}-${p(fecha.getMonth()+1)}-${p(fecha.getDate())}_${p(fecha.getHours())}-${p(fecha.getMinutes())}-${p(fecha.getSeconds())}.${extension}`;
}
export type MensajeDatos={tipo:'resultado';resultado:DatasetDatos}|{tipo:'error';mensaje:string};
export interface SolicitudDatos{estado:EstadoHistorial;config:ConfigDatos}
