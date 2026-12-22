import { NUMEROS_PRUEBA } from './datosPrueba';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agregarTirada, borrarTirada, construirDesdeIniciales, estadoVacio, omitirTirada, invertirSentidos } from '../src/historial';
import { calcularEstadisticas, calcularMatriz, seleccionarVentana, frecuenciaCondicional, REFERENCIA_UNIFORME } from '../src/estadistica';

const con = (...numeros: number[]) => numeros.reduce(agregarTirada, estadoVacio());
test('ventana corta recorta posiciones, no datos filtrados', () => {
  const e=con(...Array.from({length:60},(_,i)=>i%37));
  const v=seleccionarVentana(e,20);
  assert.equal(v.inicio,40); assert.equal(v.fin,60); assert.equal(v.conocidas,20);
  assert.equal(v.tiradas[0].secuencia,40);
  assert.equal(calcularEstadisticas(e,20,'horario').n,10);
});
test('ventana mayor al historial usa solo posiciones existentes', () => {
  const v=seleccionarVentana(con(1,2,3),200);
  assert.equal(v.posiciones,3); assert.equal(v.inicio,0);
});
test('ventana todo incluye huecos iniciales, centrales y finales', () => {
  const e=omitirTirada(borrarTirada(borrarTirada(con(0,1,2,3),0),2));
  const v=seleccionarVentana(e,'todo');
  assert.equal(v.posiciones,5); assert.equal(v.conocidas,2); assert.equal(v.huecos,3);
});
test('hueco en las últimas 20 no amplía la ventana', () => {
  const e=borrarTirada(con(...Array.from({length:25},(_,i)=>i)),23);
  const v=seleccionarVentana(e,20);
  assert.equal(v.inicio,5); assert.equal(v.conocidas,19); assert.equal(v.huecos,1);
});
test('estadísticas distribuyen 37 números y la suma coincide con la muestra', () => {
  const d=calcularEstadisticas(con(0,36,36,12),'todo','todos');
  assert.equal(d.frecuencias.length,37); assert.equal(d.frecuencias[0].conteo,1);
  assert.equal(d.frecuencias[36].proporcion,.5);
  assert.equal(d.frecuencias.reduce((a,x)=>a+x.conteo,0),d.n);
  assert.equal(d.esperado,4/37);
  assert.ok(Math.abs(d.frecuencias.reduce((a,x)=>a+(x.proporcion??0),0)-1)<1e-12);
});
test('muestra vacía no presenta porcentajes falsos ni divide por cero', () => {
  const d=calcularEstadisticas(estadoVacio(),20,'todos');
  assert.equal(d.n,0); assert.equal(d.esperado,0);
  assert.ok(d.frecuencias.every(x=>x.proporcion===null&&x.diferencia===null));
});
test('solo huecos no producen ceros tratados como resultados', () => {
  const d=calcularEstadisticas(omitirTirada(omitirTirada(estadoVacio())),'todo','todos');
  assert.equal(d.posiciones,2); assert.equal(d.huecos,2); assert.equal(d.n,0);
});
test('dirección filtrada usa denominador de la muestra filtrada', () => {
  const e=con(0,12,0,36);
  const d=calcularEstadisticas(e,'todo','horario');
  assert.equal(d.n,2); assert.equal(d.frecuencias[0].proporcion,1);
  assert.equal(d.frecuencias[12].proporcion,0);
  assert.equal(d.horario,2); assert.equal(d.antihorario,2);
});
test('referencia uniforme y diferencia están en unidades de proporción', () => {
  const d=calcularEstadisticas(con(...Array.from({length:37},(_,n)=>n)),'todo','todos');
  assert.equal(d.esperado,1); assert.equal(REFERENCIA_UNIFORME,1/37);
  assert.ok(d.frecuencias.every(x=>x.diferencia===0));
});
test('matriz general incluye todos los pares adyacentes y repetidos', () => {
  const m=calcularMatriz(con(20,14,20,14,14),'todo','todos');
  assert.equal(m.matriz.length,37); assert.ok(m.matriz.every(f=>f.length===37));
  assert.equal(m.total,4); assert.equal(m.matriz[20][14],2); assert.equal(m.matriz[14][14],1);
  assert.equal(m.celdasOcupadas,3);
  assert.equal(m.totalesFila[20],2); assert.equal(m.totalesColumna[14],3);
});
test('matrices por sentido separan por destino sin fabricar adyacencias', () => {
  const e=con(20,14,26,17);
  const h=calcularMatriz(e,'todo','horario');
  const a=calcularMatriz(e,'todo','antihorario');
  assert.equal(h.total,1); assert.equal(h.matriz[14][26],1); assert.equal(h.matriz[20][26],0);
  assert.equal(a.total,2); assert.equal(a.matriz[20][14],1); assert.equal(a.matriz[26][17],1);
  assert.equal(h.paresValidos,3);
});
test('matriz no cruza huecos de tiradas borradas o perdidas', () => {
  let e=borrarTirada(con(20,14,26),1);
  e=agregarTirada(omitirTirada(e),12);
  const m=calcularMatriz(e,'todo','todos');
  assert.equal(m.total,0); assert.equal(m.matriz[20][26],0); assert.equal(m.matriz[26][12],0);
});
test('ambos extremos deben estar dentro de la ventana temporal', () => {
  const e=con(...Array.from({length:25},(_,i)=>i));
  const m=calcularMatriz(e,20,'todos');
  assert.equal(m.total,19); assert.equal(m.matriz[4][5],0); assert.equal(m.matriz[5][6],1);
});
test('frecuencia por fila utiliza la cantidad de transiciones del origen', () => {
  const m=calcularMatriz(con(20,14,20,26,20,14),'todo','todos');
  assert.equal(frecuenciaCondicional(m,20,14),2/3);
  assert.equal(frecuenciaCondicional(m,20,26),1/3);
  assert.equal(frecuenciaCondicional(m,20,0),0);
  assert.equal(frecuenciaCondicional(m,0,20),null);
});
test('matrices parciales suman la matriz general inicial y sus márgenes', () => {
  const e=construirDesdeIniciales(NUMEROS_PRUEBA);
  const g=calcularMatriz(e,'todo','todos'), h=calcularMatriz(e,'todo','horario'), a=calcularMatriz(e,'todo','antihorario');
  assert.equal(g.total,230); assert.equal(h.total+a.total,g.total);
  assert.equal(g.totalesFila.reduce((s,n)=>s+n,0),g.total);
  assert.equal(g.totalesColumna.reduce((s,n)=>s+n,0),g.total);
  for(let i=0;i<37;i++) for(let j=0;j<37;j++) assert.equal(h.matriz[i][j]+a.matriz[i][j],g.matriz[i][j]);
});
test('invertir sentidos cambia matrices parciales, no la general ni frecuencias totales', () => {
  const e=con(1,2,3,4); const inversa=invertirSentidos(e);
  assert.deepEqual(calcularMatriz(e,'todo','horario').matriz,calcularMatriz(inversa,'todo','antihorario').matriz);
  assert.deepEqual(calcularMatriz(e,'todo','todos').matriz,calcularMatriz(inversa,'todo','todos').matriz);
});
test('estado vacío tiene matriz válida y ningún porcentaje de fila', () => {
  const m=calcularMatriz(estadoVacio(),'todo','todos');
  assert.equal(m.total,0); assert.equal(m.celdasOcupadas,0);
  assert.equal(frecuenciaCondicional(m,0,0),null);
});
