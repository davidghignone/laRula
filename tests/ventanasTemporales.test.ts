import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {EstadoHistorial} from '../src/historial';
import {compararVentanas,resumirVentana,distanciaDistribuciones,proporcion,diferencia,SECTORES_RUEDA} from '../src/ventanasTemporales';
import {calcularEstadisticas,calcularMatriz} from '../src/estadistica';
import {ROULETTE_WHEEL} from '../src/ruletaDatos';
const estado=(valores:(number|null)[]):EstadoHistorial=>({version:2,sentidoProxima:'horario',siguienteSecuencia:valores.length,
 historial:valores.flatMap((numero,secuencia)=>numero===null?[]:[{numero,secuencia,sentido:secuencia%2?'antihorario' as const:'horario' as const}])});
test('las cinco ventanas cuentan posiciones y no se expanden para cubrir huecos',()=>{
 const e=estado(Array.from({length:250},(_,i)=>i%10===0?null:i%37));
 const v=compararVentanas(e);
 assert.deepEqual(v.map(x=>x.ventana),[20,50,100,200,'todo']);
 assert.deepEqual(v.map(x=>x.reciente.posiciones),[20,50,100,200,250]);
 assert.deepEqual(v.map(x=>x.reciente.huecos),[2,5,10,20,25]);
 assert.deepEqual(v.map(x=>x.reciente.conocidas),[18,45,90,180,225]);
});
test('ventanas cortas históricas coinciden sin inventar un período anterior',()=>{
 const v=compararVentanas(estado([0,1,null,0]));
 for(const x of v){assert.equal(x.reciente.posiciones,4);assert.equal(x.anterior,null);assert.equal(x.diferenciaNumeros,null);}
});
test('comparación no solapada usa misma longitud y límites exactos',()=>{
 const v=compararVentanas(estado(Array<number>(230).fill(3)));
 for(const x of v.slice(0,3)){
  assert.ok(x.anterior);assert.equal(x.anterior.fin,x.reciente.inicio);
  assert.equal(x.anterior.posiciones,x.reciente.posiciones);
  assert.equal(x.diferenciaNumeros,0);assert.equal(x.diferenciaSectores,0);assert.equal(x.diferenciaDistancia,0);
 }
 assert.equal(v[3].anterior,null);assert.equal(v[4].anterior,null);
});
test('distribuciones distintas y sectores conservan denominadores',()=>{
 const a=ROULETTE_WHEEL[0],b=ROULETTE_WHEEL[18];
 const v=compararVentanas(estado([...Array<number>(20).fill(a),...Array<number>(20).fill(b)]))[0];
 assert.equal(v.diferenciaNumeros,1);assert.equal(v.diferenciaSectores,1);assert.equal(v.diferenciaDistancia,0);
 assert.equal(v.reciente.perfiles[b].frecuencia,1);assert.equal(v.anterior?.perfiles[b].frecuencia,0);
});
test('cero es resultado válido; intervalo en hueco se marca incierto y se excluye',()=>{
 const r=resumirVentana(estado([0,1,0,null,0,0,1,0]),0,8);
 assert.equal(r.perfiles[0].conteo,5);assert.equal(r.perfiles[0].recurrencia.n,3);
 assert.equal(r.perfiles[0].recurrencia.media,5/3);assert.equal(r.perfiles[0].inciertos,1);
 assert.equal(r.pares,5);
});
test('intervalos y pares no cruzan límites de ventana',()=>{
 const r=resumirVentana(estado([2,0,2,0,2,0]),2,5);
 assert.equal(r.perfiles[2].recurrencia.n,1);assert.equal(r.perfiles[2].recurrencia.media,2);
 assert.equal(r.perfiles[0].recurrencia.n,0);assert.equal(r.pares,2);
 assert.equal(r.matriz[0][2],1);assert.equal(r.matriz[2][0],1);
});
test('sentido de destino filtra exclusivamente las transiciones y no fabrica pares',()=>{
 const e=estado([3,17,3,17,null,17,3,17]);
 const a=resumirVentana(e,0,8,'horario'),b=resumirVentana(e,0,8,'antihorario'),t=resumirVentana(e,0,8);
 assert.equal(a.paresSentido+b.paresSentido,t.pares);
 assert.equal(a.matriz[3][17],0);assert.equal(b.matriz[3][17],3);
 assert.deepEqual(a.perfiles,t.perfiles);assert.equal(a.distanciaMedia,t.distanciaMedia);
});
test('ventanas coinciden con motor original de frecuencia y matrices',()=>{
 const e=estado(Array.from({length:234},(_,i)=>i%13===0?null:i%37));
 for(const x of compararVentanas(e,'horario')){
  const a=calcularEstadisticas(e,x.ventana,'todos'),b=calcularMatriz(e,x.ventana,'horario');
  assert.deepEqual(x.reciente.perfiles.map(p=>p.conteo),a.frecuencias.map(p=>p.conteo));
  assert.deepEqual(x.reciente.matriz,b.matriz);assert.deepEqual(x.reciente.origenes,b.totalesFila);
 }
});
test('sectores particionan la rueda sin inventar ni duplicar casilleros',()=>{
 assert.deepEqual(SECTORES_RUEDA.map(s=>s.length),[10,9,9,9]);
 assert.equal(new Set(SECTORES_RUEDA.flat()).size,37);
 const r=resumirVentana(estado([...ROULETTE_WHEEL,null]),0,38);
 assert.deepEqual(r.sectores.map(s=>s.conteo),[10,9,9,9]);
 assert.equal(r.sectores.reduce((s,x)=>s+x.conteo,0),r.conocidas);
});
test('muestra vacía y huecos completos conservan null para tasas y diferencias',()=>{
 for(const e of [estado([]),estado(Array<null>(50).fill(null))]){
  const v=compararVentanas(e);
  assert.ok(v.every(x=>x.reciente.distanciaMedia===null&&x.reciente.perfiles.every(f=>f.frecuencia===null)&&x.diferenciaNumeros===null));
 }
});
test('distancia de distribuciones es simétrica y diferencia firmada no inventa datos',()=>{
 assert.equal(distanciaDistribuciones([.75,.25],[.25,.75]),.5);
 assert.equal(distanciaDistribuciones([.25,.75],[.75,.25]),.5);
 assert.equal(distanciaDistribuciones([null,0],[.5,.5]),null);
 assert.equal(distanciaDistribuciones([],[]),null);
 assert.equal(proporcion(0,0),null);assert.equal(proporcion(0,1),0);
 assert.equal(diferencia(null,1),null);assert.equal(diferencia(1,2),-1);
});
test('historial disperso enorme mantiene límites y no itera posiciones perdidas',()=>{
 const e={...estado([0]),siguienteSecuencia:Number.MAX_SAFE_INTEGER};
 const v=compararVentanas(e);
 assert.equal(v[0].reciente.posiciones,20);assert.equal(v[0].reciente.huecos,20);
 assert.equal(v[4].reciente.conocidas,1);
 assert.equal(v[4].reciente.huecos,Number.MAX_SAFE_INTEGER-1);
});
