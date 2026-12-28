import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {EstadoHistorial} from '../src/historial';
import {evaluarImportancia,evaluarAprendizaje,GRUPOS_ML,EPOCAS_ML} from '../src/aprendizajeExperimental';
const e=(n=320):EstadoHistorial=>({version:2,sentidoProxima:'horario',siguienteSecuencia:n,historial:Array.from({length:n},(_,secuencia)=>({secuencia,numero:secuencia%2?7:22,sentido:'horario'}))});
test('ablación usa todas las familias, mismo denominador y diferencias correctas',()=>{
 let ultimo=0;const r=evaluarImportancia(e(),500,(n,t)=>{assert.equal(t,9*EPOCAS_ML);ultimo=n;});
 assert.equal(ultimo,9*EPOCAS_ML);assert.equal(r.grupos.length,GRUPOS_ML.length);assert.equal(r.grupos.reduce((s,g)=>s+g.variables,0),29);
 for(const g of r.grupos){assert.equal(g.sinGrupo.n,r.validacion);assert.equal(g.deltaLog,g.sinGrupo.logLoss-r.completa!.logLoss);assert.equal(g.deltaBrier,g.sinGrupo.brier-r.completa!.brier);}
 assert.deepEqual(r.completa,evaluarAprendizaje(e(),{alcance:500}).candidatos.find(x=>x.modelo==='softmaxA')!.metricas);
});
test('ablación no depende de etiquetas del tramo de prueba',()=>{const a=e(),b=structuredClone(a);b.historial.filter(t=>t.secuencia>=256).forEach(t=>t.numero=36);assert.deepEqual(evaluarImportancia(a,500),evaluarImportancia(b,500));});
test('ablación insuficiente no entrena ni reporta diferencias',()=>{const r=evaluarImportancia(e(50),500,()=>assert.fail());assert.equal(r.suficiente,false);assert.equal(r.completa,null);assert.deepEqual(r.grupos,[]);});
