import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {EstadoHistorial} from '../src/historial';
import {COLUMNAS_VARIABLES,construirDataset} from '../src/ingenieriaVariables';
import type {FilaDatos,Variables} from '../src/ingenieriaVariables';
import {ajustarPreprocesador,codificarVariables,evaluarAprendizaje,CANDIDATOS_ML,EPOCAS_ML} from '../src/aprendizajeExperimental';
import {LOG_UNIFORME,BRIER_UNIFORME} from '../src/validacionTemporal';
import {crearGenerador,numeroUniforme} from '../src/monteCarlo';
const estado=(valores:(number|null)[]):EstadoHistorial=>({version:2,sentidoProxima:'horario',siguienteSecuencia:valores.length,historial:valores.flatMap((numero,secuencia)=>numero===null?[]:[{numero,secuencia,sentido:secuencia%2?'antihorario' as const:'horario' as const}])});
const config={alcance:500} as const;
const vacias=()=>Object.fromEntries(COLUMNAS_VARIABLES.map(c=>[c.id,null])) as Variables;
const fila=(variables:Variables,etiqueta=0):FilaDatos=>({secuencia:0,particion:'entrenamiento',etiqueta,variables});
const cerca=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-10,`${a} vs ${b}`);
const serie=Array.from({length:320},(_,i)=>i%2?7:22);
test('preprocesador ajusta solo con entrenamiento y rechaza mezcla de etapas',()=>{
 const f=fila({...vacias(),conocidas20:10});
 assert.throws(()=>ajustarPreprocesador([]));
 assert.throws(()=>ajustarPreprocesador([f,{...f,particion:'validacion'}]));
 assert.throws(()=>ajustarPreprocesador([{...f,particion:'prueba'}]));
 const p=ajustarPreprocesador([f,fila({...vacias(),conocidas20:20})]);
 const c=p.campos.find(c=>c.id==='conocidas20')!;assert.equal(c.media,15);assert.equal(c.escala,5);assert.equal(p.dimension,167);
});
test('retardos son categorías sin orden, cero y ausente son columnas distintas',()=>{
 const p=ajustarPreprocesador([fila(vacias())]),c=p.campos.find(c=>c.id==='lag1')!;
 const a=codificarVariables({...vacias(),lag1:0},p),b=codificarVariables({...vacias(),lag1:36},p),n=codificarVariables(vacias(),p);
 assert.ok(a.indices.includes(c.inicio));assert.ok(b.indices.includes(c.inicio+36));assert.ok(n.indices.includes(c.inicio+37));
 assert.equal(a.valores[a.indices.indexOf(c.inicio)],1);assert.equal(b.valores[b.indices.indexOf(c.inicio+36)],1);
});
test('escalado congelado, recorte y valores ausentes no se confunden',()=>{
 const p=ajustarPreprocesador([fila({...vacias(),conocidas20:0}),fila({...vacias(),conocidas20:2})]);
 const c=p.campos.find(c=>c.id==='conocidas20')!;
 const a=codificarVariables({...vacias(),conocidas20:1000},p),b=codificarVariables(vacias(),p),m=codificarVariables({...vacias(),conocidas20:1},p);
 assert.equal(a.valores[a.indices.indexOf(c.inicio)],4);assert.ok(b.indices.includes(c.inicio+1));assert.ok(!m.indices.includes(c.inicio+1));assert.ok(!m.indices.includes(c.inicio));
 assert.equal(c.media,1);
});
test('constantes y variables totalmente ausentes no crean escalas gigantes',()=>{
 const p=ajustarPreprocesador([fila({...vacias(),conocidas20:20}),fila({...vacias(),conocidas20:20})]);
 const c=p.campos.find(c=>c.id==='conocidas20')!,n=p.campos.find(c=>c.id==='cambioTV30')!;
 assert.equal(c.activo,false);assert.equal(n.activo,false);
 const x=codificarVariables({...vacias(),conocidas20:0,cambioTV30:1},p);assert.ok(!x.indices.includes(c.inicio)&&!x.indices.includes(n.inicio));
 assert.ok(x.valores.every(Number.isFinite));
});
test('etiqueta, secuencia y partición no forman parte de la entrada',()=>{
 const a=fila({...vacias(),lag1:8,conocidas20:20}),b={...a,secuencia:999,etiqueta:36};
 assert.deepEqual(ajustarPreprocesador([a]),ajustarPreprocesador([b]));
 assert.deepEqual(codificarVariables(a.variables,ajustarPreprocesador([a])),codificarVariables(b.variables,ajustarPreprocesador([b])));
});
test('muestra insuficiente no entrena ni informa métricas',()=>{
 for(const e of [estado([]),estado(serie.slice(0,100)),{...estado([0]),siguienteSecuencia:Number.MAX_SAFE_INTEGER}]){
  const r=evaluarAprendizaje(e,config,()=>assert.fail('no debe entrenar'));
  assert.equal(r.suficiente,false);assert.equal(r.seleccion,null);assert.equal(r.prueba,null);assert.deepEqual(r.candidatos,[]);
 }
});
test('cuatro candidatos, mismas filas, referencia uniforme exacta y progreso completo',()=>{
 const progreso:number[]=[];
 const r=evaluarAprendizaje(estado(serie),config,(n,total)=>{assert.equal(total,EPOCAS_ML*2);progreso.push(n);});
 assert.equal(r.suficiente,true);assert.equal(r.candidatos.length,CANDIDATOS_ML.length);
 assert.deepEqual(r.particiones,{entrenamiento:172,validacion:64,prueba:64});
 assert.ok(r.candidatos.every(c=>c.metricas.n===64&&Number.isFinite(c.metricas.logLoss)&&c.metricas.brier>=0&&c.metricas.brier<=2));
 assert.equal(r.candidatos[0].metricas.logLoss,LOG_UNIFORME);assert.equal(r.referencia?.brier,BRIER_UNIFORME);
 assert.equal(r.prueba?.n,64);assert.deepEqual(progreso,Array.from({length:EPOCAS_ML*2},(_,i)=>i+1));
 assert.equal(r.dimension,167);
});
test('cambiar todas las etiquetas reservadas altera evaluación pero no selección ni validación',()=>{
 const a=evaluarAprendizaje(estado(serie),config);
 const b=evaluarAprendizaje(estado(serie.map((n,i)=>i>=256?36:n)),config);
 assert.deepEqual(a.candidatos,b.candidatos);assert.equal(a.seleccion,b.seleccion);
 assert.notEqual(a.prueba?.logLoss,b.prueba?.logLoss);
});
test('aprende una secuencia artificial alternante sin deducir resultados de la ruleta real',()=>{
 const r=evaluarAprendizaje(estado(serie),config);
 assert.ok(r.candidatos.find(c=>c.modelo==='softmaxA')!.metricas.logLoss<r.candidatos[0].metricas.logLoss);
 assert.ok(r.mejoraLog!>0);assert.equal(r.seleccion,r.candidatos.reduce((a,b)=>b.metricas.logLoss<a.metricas.logLoss-1e-12?b:a).modelo);
 cerca(r.mejoraLog!,LOG_UNIFORME-r.prueba!.logLoss);cerca(r.mejoraBrier!,BRIER_UNIFORME-r.prueba!.brier);
});
test('ejecución determinista, no muta el historial y no retorna pesos ni probabilidades',()=>{
 const e=estado(serie),copia=structuredClone(e),a=evaluarAprendizaje(e,config),b=evaluarAprendizaje(e,config);
 assert.deepEqual(a,b);assert.deepEqual(e,copia);
 assert.deepEqual(Object.keys(a).sort(),['config','posiciones','huecos','excluidas','particiones','suficiente','dimension','candidatos','seleccion','prueba','referencia','mejoraLog','mejoraBrier'].sort());
 assert.ok(a.candidatos.every(c=>Object.keys(c).length===2));
});
test('huecos y calentamiento conservan exactamente particiones y denominadores de v2.5',()=>{
 const e=estado(Array.from({length:450},(_,i)=>i%11===0?null:i%37));
 const d=construirDataset(e,{alcance:500,minimoPrevias:20}),r=evaluarAprendizaje(e,config);
 assert.deepEqual(r.particiones,d.particiones);assert.equal(r.huecos,d.huecos);assert.equal(r.excluidas,d.excluidas);
 assert.ok(r.suficiente);assert.equal(r.prueba?.n,d.particiones.prueba);
});
test('alcance inválido se rechaza',()=>assert.throws(()=>evaluarAprendizaje(estado(serie),{alcance:17 as 500})));
test('marginal usa exclusivamente conteos del entrenamiento y Laplace 10',()=>{
 const a=Array<number>(320).fill(5);
 const r=evaluarAprendizaje(estado(a),config),m=r.candidatos.find(c=>c.modelo==='marginal')!;
 const den=172+370,p=182/den;
 cerca(m.metricas.logLoss,-Math.log(p));cerca(m.metricas.brier,p*p+36*(10/den)**2-2*p+1);
});

test('control sintético IID fijo: puede seleccionar uniforme y reportar diferencia cero',()=>{
 const rng=crearGenerador(2026);
 const r=evaluarAprendizaje(estado(Array.from({length:2000},()=>numeroUniforme(rng))),{alcance:2000});
 assert.equal(r.seleccion,'uniforme');assert.equal(r.mejoraLog,0);assert.equal(r.mejoraBrier,0);
});
