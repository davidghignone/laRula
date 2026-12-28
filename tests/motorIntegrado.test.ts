import {test} from 'node:test';import assert from 'node:assert/strict';
import type {EstadoHistorial} from '../src/historial';
import {congelarProtocolo,evaluarProspectiva} from '../src/evaluacionProspectiva';
import {resumirMotor} from '../src/motorIntegrado';
const e=(n:number):EstadoHistorial=>({version:2,sentidoProxima:'horario',siguienteSecuencia:n,historial:Array.from({length:n},(_,secuencia)=>({secuencia,numero:secuencia%2?7:22,sentido:'horario'}))});
const p=congelarProtocolo(e(320),500),r={protocolo:p,informe:null};
test('motor integrado diferencia ausencia, error, recopilación y bloque listo sin métricas',()=>{assert.equal(resumirMotor(e(320),null).estado,'sin-protocolo');assert.equal(resumirMotor(e(320),null,true).estado,'error');assert.equal(resumirMotor(e(500),r).estado,'recopilando');assert.equal(resumirMotor(e(820),r).estado,'listo');assert.equal(resumirMotor(e(820),r).deltaLog,null);});
test('motor muestra informe solo para bloque intacto y no ante correcciones',()=>{const cerrado={...r,informe:evaluarProspectiva(p,e(820))};assert.equal(resumirMotor(e(900),cerrado).estado,'cerrado');const a=e(900);a.historial[400].numero=36;const s=resumirMotor(a,cerrado);assert.equal(s.estado,'modificado');assert.equal(s.deltaLog,null);});
test('motor distingue informe cerrado insuficiente',()=>{const a=e(820);a.historial=a.historial.filter(t=>t.secuencia<320);const cerrado={...r,informe:evaluarProspectiva(p,a)};assert.equal(resumirMotor(a,cerrado).estado,'insuficiente');assert.equal(resumirMotor(a,cerrado).deltaLog,null);});
