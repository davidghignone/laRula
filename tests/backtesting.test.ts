import { NUMEROS_PRUEBA } from './datosPrueba';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agregarTirada, borrarTirada, construirDesdeIniciales, estadoVacio, invertirSentidos, omitirTirada } from '../src/historial';
import { analizar } from '../src/analisis';
import { ejecutarBacktest, curvaAcumulada, INDICADORES, resumirIndicador } from '../src/backtesting';
import type { OpcionesBacktest, PasoBacktest, Indicador } from '../src/backtesting';

const con = (...n:number[]) => n.reduce(agregarTirada,estadoVacio());
const opciones:OpcionesBacktest = { minimoPrevias:0, ventana:'todo', modoSentido:'alternado' };
const orden = (n:number[])=>[...n].sort((a,b)=>a-b);

test('backtest vacío y sin datos devuelve tasas indefinidas y cero evaluadas',()=>{
  const d=ejecutarBacktest(estadoVacio(),opciones);
  assert.equal(d.evaluadas,0); assert.equal(d.huecos,0);
  for(const r of d.resumen){assert.equal(r.tasa,null);assert.equal(r.tasaEsperada,null);assert.equal(r.esperadas,0);}
});
test('primera tirada no contiene información futura ni señales',()=>{
  const p=ejecutarBacktest(con(20),opciones).pasos[0];
  assert.equal(p.previas,0);assert.equal(p.origen,null);
  for(const i of INDICADORES)assert.deepEqual(p.senales[i],[]);
});
test('no utiliza el resultado presente para crear su propia transición',()=>{
  const d=ejecutarBacktest(con(20,14,20,14),opciones);
  assert.deepEqual(d.pasos[1].senales.verde,[]);
  assert.deepEqual(d.pasos[3].senales.verde,[14]);
});
test('agregar datos futuros no altera pasos calculados previamente',()=>{
  const e=con(20,14,1,12,20,14,20);
  const f=agregarTirada(agregarTirada(e,14),35);
  const a=ejecutarBacktest(e,opciones), b=ejecutarBacktest(f,opciones);
  assert.deepEqual(b.pasos.slice(0,a.pasos.length),a.pasos);
});
test('cambiar el resultado objetivo no altera señales previas al objetivo',()=>{
  const a=ejecutarBacktest(con(20,14,20,14),opciones).pasos.at(-1)!;
  const b=ejecutarBacktest(con(20,14,20,36),opciones).pasos.at(-1)!;
  assert.deepEqual(a.senales,b.senales);assert.notEqual(a.resultado,b.resultado);
});
test('calentamiento usa número de resultados conocidos anteriores, no posiciones',()=>{
  const e=borrarTirada(con(1,2,3,4,5),1);
  const d=ejecutarBacktest(e,{...opciones,minimoPrevias:2});
  assert.equal(d.omitidasCalentamiento,2);assert.equal(d.evaluadas,2);
  assert.equal(d.pasos[0].previas,2);assert.equal(d.pasos[0].secuencia,3);
});
test('ventana evalúa únicamente sus posiciones y utiliza antecedentes anteriores',()=>{
  const e=con(...Array.from({length:60},(_,i)=>i%37));
  const a=ejecutarBacktest(e,opciones), b=ejecutarBacktest(e,{...opciones,ventana:50});
  assert.equal(b.evaluadas,50);assert.equal(b.pasos[0].previas,10);
  assert.deepEqual(b.pasos,a.pasos.slice(-50));
});
test('ventana con hueco no convierte posición perdida en resultado evaluado',()=>{
  const e=omitirTirada(borrarTirada(con(...Array.from({length:60},(_,i)=>i%37)),58));
  const d=ejecutarBacktest(e,{...opciones,ventana:50});
  assert.equal(d.posiciones,50);assert.equal(d.huecos,2);assert.equal(d.evaluadas,48);
});
test('no cruza hueco para origen ni dirección y no incorpora transiciones falsas',()=>{
  const e=borrarTirada(con(20,14,26,20,14),1);
  const d=ejecutarBacktest(e,opciones);
  const p=d.pasos.find(p=>p.secuencia===2)!;
  assert.equal(p.origen,null);assert.equal(p.sentidoUsado,null);assert.deepEqual(p.senales.verde,[]);
  assert.ok(!d.pasos.at(-1)!.senales.verde.includes(26));
});
test('modo alternado no utiliza dirección objetivo; registrado sí bajo supuesto explícito',()=>{
  const e=invertirSentidos(con(20,14,20,35),3);
  const a=ejecutarBacktest(e,opciones).pasos.at(-1)!;
  const b=ejecutarBacktest(e,{...opciones,modoSentido:'registrado'}).pasos.at(-1)!;
  assert.equal(a.sentidoUsado,'antihorario');assert.equal(b.sentidoUsado,'horario');
  assert.deepEqual(a.senales.verde,[14]);assert.deepEqual(b.senales.verde,[]);
});
test('indicadores exactos coinciden con analizar cada prefijo (dirección conocida)',()=>{
  const original=construirDesdeIniciales(NUMEROS_PRUEBA);
  const e=borrarTirada(omitirTirada(original),100);
  const d=ejecutarBacktest(e,{...opciones,modoSentido:'registrado'});
  for(const p of d.pasos){
    const a=analizar({...e,historial:e.historial.filter(t=>t.secuencia<p.secuencia),sentidoProxima:p.sentidoRegistrado,siguienteSecuencia:p.secuencia});
    assert.deepEqual(p.senales.verde,orden([...a.postUltimo.keys()]));
    assert.deepEqual(p.senales.verdeNeon,orden([...a.postUltimo].filter(([,n])=>n>=2).map(([n])=>n)));
    assert.deepEqual(p.senales.amarillo,orden([...a.postVecinos.keys()]));
    assert.deepEqual(p.senales.amarilloNeon,orden([...a.postVecinos].filter(([,n])=>n>=2).map(([n])=>n)));
    assert.deepEqual(p.senales.dorado,orden(a.dorados));
    assert.deepEqual(p.senales.calientes,a.calientes);assert.deepEqual(p.senales.frios,a.frios);
    assert.deepEqual(p.senales.union,orden([...new Set([...p.senales.verde,...p.senales.amarillo,...p.senales.dorado])]));
  }
});
test('oro no incluye la tirada actual ni expande sus últimas 20 posiciones',()=>{
  const e=con(12,12,12,...Array(17).fill(1),12,12);
  const d=ejecutarBacktest(e,opciones);
  assert.ok(!d.pasos[2].senales.dorado.includes(12));
  assert.ok(d.pasos[3].senales.dorado.includes(12));
  const gap=agregarTirada(omitirTirada(con(12,12,12,...Array(17).fill(1))),12);
  assert.ok(!ejecutarBacktest(gap,opciones).pasos.at(-1)!.senales.dorado.includes(12));
});
function paso(numeros:number[],resultado:number):PasoBacktest{
  const senales=Object.fromEntries(INDICADORES.map(i=>[i,i==='verde'?numeros:[]])) as Record<Indicador,number[]>;
  return { secuencia:0, resultado, previas:0, origen:0, sentidoUsado:'horario', sentidoRegistrado:'horario', senales };
}
test('referencia usa cobertura variable k/37 y excluye señal vacía del denominador',()=>{
  const p=[paso([1],1),paso([1,2,3,4],9),paso([],1)];
  const r=resumirIndicador(p,'verde');
  assert.equal(r.activas,2);assert.equal(r.sinSenal,1);assert.equal(r.coincidencias,1);assert.equal(r.fallos,1);
  assert.equal(r.tasa,.5);assert.ok(Math.abs(r.esperadas-5/37)<1e-12);
  assert.equal(r.tasaEsperada,r.esperadas/2);assert.equal(r.coberturaMedia,2.5);
});
test('cobertura completa tiene expectativa y coincidencia de 100%',()=>{
  const r=resumirIndicador([paso(Array.from({length:37},(_,n)=>n),36)],'verde');
  assert.equal(r.esperadas,1);assert.equal(r.coincidencias,1);assert.equal(r.exceso,0);
});
test('curva acumulada termina exactamente en el resumen e incluye tiradas inactivas',()=>{
  const d=ejecutarBacktest(construirDesdeIniciales(NUMEROS_PRUEBA),{...opciones,minimoPrevias:20});
  for(const r of d.resumen){
    const c=curvaAcumulada(d.pasos,r.indicador);
    assert.equal(c.length,d.pasos.length+1);assert.equal(c[0].esperado,0);
    const final=c.at(-1)!;assert.equal(final.observado,r.coincidencias);assert.equal(final.esperado,r.esperadas);assert.equal(final.activas,r.activas);
  }
});
test('los 231 números iniciales con calentamiento 20 generan 211 evaluaciones',()=>{
  const d=ejecutarBacktest(construirDesdeIniciales(NUMEROS_PRUEBA));
  assert.equal(d.evaluadas,211);assert.equal(d.omitidasCalentamiento,20);
  assert.equal(d.direccionesCoincidentes,211);assert.equal(d.direccionesComparables,211);
  for(const r of d.resumen){
    assert.equal(r.coincidencias+r.fallos+r.sinSenal,211);
    assert.ok(r.esperadas>=0&&r.esperadas<=r.activas);
  }
});
test('rechaza calentamiento inválido',()=>{
  assert.throws(()=>ejecutarBacktest(con(1),{...opciones,minimoPrevias:-1}));
});
