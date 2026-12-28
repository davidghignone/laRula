import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {EstadoHistorial} from '../src/historial';
import {construirDataset,CONFIG_DATOS,COLUMNAS_VARIABLES,datasetCSV,datasetJSON,nombreDataset,type ConfigDatos} from '../src/ingenieriaVariables';
const estado=(valores:(number|null)[]):EstadoHistorial=>({version:2,sentidoProxima:'horario',siguienteSecuencia:valores.length,historial:valores.flatMap((numero,secuencia)=>numero===null?[]:[{numero,secuencia,sentido:secuencia%2?'antihorario' as const:'horario' as const}])});
const config:ConfigDatos={alcance:500,minimoPrevias:0};
const fila=(e:EstadoHistorial,n:number)=>construirDataset(e,config).filas.find(f=>f.secuencia===n)!;
test('29 variables únicas; primera etiqueta no participa en características',()=>{
 const r=construirDataset(estado([0]),config),v=r.filas[0].variables;
 assert.equal(COLUMNAS_VARIABLES.length,29);assert.equal(new Set(COLUMNAS_VARIABLES.map(c=>c.id)).size,29);
 assert.deepEqual(Object.keys(v),COLUMNAS_VARIABLES.map(c=>c.id));
 assert.equal(v.lag1,null);assert.equal(v.entropia50,null);assert.equal(v.conocidas200,0);assert.equal(r.filas[0].etiqueta,0);
});
test('alterar número y sentido del objetivo no cambia sus variables',()=>{
 const a=estado(Array.from({length:120},(_,i)=>i%37)),b=structuredClone(a);
 b.historial[100].numero=36;b.historial[100].sentido='antihorario';b.sentidoProxima='antihorario';
 assert.deepEqual(fila(a,100).variables,fila(b,100).variables);
 assert.notEqual(fila(a,100).etiqueta,fila(b,100).etiqueta);
});
test('agregar futuro conserva características de objetivos anteriores',()=>{
 const a=Array.from({length:75},(_,i)=>i%37),b=[...a,0,0,0,22,22,22];
 const r=construirDataset(estado(a),config),s=construirDataset(estado(b),config);
 for(const f of r.filas)assert.deepEqual(f.variables,s.filas.find(x=>x.secuencia===f.secuencia)?.variables);
});
test('calentamiento cuenta conocidos en máximo 200 posiciones',()=>{
 const a=estado([...Array<number>(25).fill(1),...Array<null>(201).fill(null),0,5]);
 const r=construirDataset(a,CONFIG_DATOS);
 assert.equal(r.filas.length,5);assert.equal(r.excluidas,22);assert.equal(r.huecos,201);
 assert.equal(fila(a,227).variables.conocidas200,1);
});
test('retardos exactos distinguen cero de hueco y no inventan transición',()=>{
 const v=fila(estado([0,5,null,1]),3).variables;
 assert.equal(v.lag1,null);assert.equal(v.lag2,5);assert.equal(v.lag3,0);assert.equal(v.sentidoLag1,null);
 assert.equal(v.freqUltimo20,null);assert.equal(v.pares200,1);assert.equal(v.paresOrigenUltimo200,null);
});
test('intervalos y sucesores no cruzan huecos y usan solo pares previos',()=>{
 const v=fila(estado([8,1,8,null,8,2,8,8,35]),8).variables;
 assert.equal(v.intervalosUltimo200,3);assert.equal(v.mediaIntervalos200,5/3);assert.equal(v.medianaIntervalos200,2);
 assert.equal(v.pares200,5);assert.equal(v.paresOrigenUltimo200,3);
 assert.ok(Math.abs(v.entropiaSucesores200!-Math.log2(3))<1e-12);
 assert.equal(v.freqUltimo20,5/7);assert.equal(v.huecos200,1);
});
test('entropía marginal y condicional de secuencia alternante conocida',()=>{
 const v=fila(estado([0,32,0,32,5]),4).variables;
 assert.equal(v.entropia50,1);assert.ok(Math.abs(v.entropiaCondicional100!)<1e-12);assert.equal(v.distanciaMedia50,1);
 assert.equal(v.proporcionCero50,.5);assert.equal(v.proporcionBajos50,0);assert.equal(v.proporcionHorario50,.5);
});
test('comparación de cambios exige 60 resultados consecutivos anteriores',()=>{
 const a:(number|null)[]=[...Array<number>(30).fill(0),...Array<number>(30).fill(1),5];
 const v=fila(estado(a),60).variables;
 assert.equal(v.cambioTV30,1);assert.equal(v.cambioDistancia30,0);
 assert.equal(fila(estado(a),59).variables.cambioTV30,null);
 a[25]=null;assert.equal(fila(estado(a),60).variables.cambioTV30,null);
});
test('alcance de objetivos conserva antecedentes anteriores al tramo elegido',()=>{
 const r=construirDataset(estado(Array.from({length:550},(_,i)=>i%37)),config);
 assert.equal(r.inicio,50);assert.equal(r.filas.length,500);assert.equal(r.filas[0].variables.conocidas200,50);
 assert.equal(r.filas[0].variables.lag1,49%37);assert.deepEqual(r.particiones,{entrenamiento:300,validacion:100,prueba:100});
});
test('particiones por posición antes de omitir huecos y calentamiento',()=>{
 const a=Array<number|null>(100).fill(7);a[60]=null;a[82]=null;
 const r=construirDataset(estado(a),{...config,minimoPrevias:20});
 assert.deepEqual(r.particiones,{entrenamiento:40,validacion:19,prueba:19});
 assert.equal(r.corteA,60);assert.equal(r.corteB,80);
 assert.equal(r.conocidas,r.filas.length+r.excluidas);assert.equal(r.posiciones,r.conocidas+r.huecos);
});
test('dataset vacío, disperso o sin conocidos conserva calidad y ausencia',()=>{
 for(const e of [estado([]),estado([null,null]),{...estado([0]),siguienteSecuencia:Number.MAX_SAFE_INTEGER}]){
  const r=construirDataset(e,config);assert.equal(r.filas.length,0);assert.ok(r.calidad.every(c=>c.faltantes===0));
  assert.ok(r.posiciones<=500);assert.equal(r.huecos,r.posiciones);
 }
});
test('CSV y JSON preservan orden, ceros y ausentes; fecha local en nombre',()=>{
 const r=construirDataset(estado([0,1]),config),csv=datasetCSV(r),[h,a,b]=csv.trimEnd().split('\n').map(s=>s.split(','));
 assert.equal(h.length,32);assert.equal(a.length,h.length);assert.equal(b.length,h.length);
 assert.equal(a[h.indexOf('lag1')],'');assert.equal(b[h.indexOf('lag1')],'0');assert.equal(a.at(-1),'0');
 const json=JSON.parse(datasetJSON(r));assert.equal(json.formato,'larula-dataset');assert.deepEqual(json.filas,r.filas);
 assert.equal(json.columnas.length,29);assert.equal(r.calidad.find(c=>c.id==='lag1')?.faltantes,1);
 assert.equal(nombreDataset('csv',new Date(2026,11,28,9,5,2)),'la-rula-dataset-2026-12-28_09-05-02.csv');
});
test('configuración de alcance o calentamiento inválida se rechaza',()=>{
 for(const c of [{...config,alcance:0},{...config,minimoPrevias:21}])assert.throws(()=>construirDataset(estado([0]),c as ConfigDatos));
});
