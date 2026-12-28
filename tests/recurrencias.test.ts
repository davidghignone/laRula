import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularRecurrencias, transicionesRepetidas, nombreExportacion } from '../src/recurrencias';
import type { EstadoHistorial } from '../src/historial';

function estado(valores: (number|null)[]): EstadoHistorial {
  return {version:2, sentidoProxima:'horario', siguienteSecuencia:valores.length,
    historial:valores.flatMap((numero,secuencia)=>numero===null?[]:[{numero,secuencia,sentido:secuencia%2===0?'horario' as const:'antihorario' as const}])};
}
test('recurrencias miden distancias por posición, incluidos consecutivos y cero',()=>{
  const r=calcularRecurrencias(estado([22,0,22,22,1,0,22]),'todo');
  assert.equal(r.filas.length,37);
  assert.deepEqual(r.filas[22].apariciones,[0,2,3,6]);
  assert.deepEqual(r.filas[22].intervalos,[2,1,3]);
  assert.deepEqual(r.filas[0].intervalos,[4]);
  assert.deepEqual(r.filas[1].intervalos,[]);
});
test('no considera completo un intervalo que cruza una tirada perdida',()=>{
  const r=calcularRecurrencias(estado([10,10,null,10,1,10,null,10]),'todo');
  assert.deepEqual(r.filas[10].intervalos,[1,2]);
  assert.equal(r.filas[10].inciertos,2);
  assert.equal(r.faltantes,2);
});
test('ventana corta no toma apariciones anteriores ni alarga por huecos',()=>{
  const e=estado([22,...Array<number>(48).fill(1),22,null,22,22]);
  const r=calcularRecurrencias(e,50);
  assert.equal(r.inicio,3);
  assert.deepEqual(r.filas[22].apariciones,[49,51,52]);
  assert.deepEqual(r.filas[22].intervalos,[1]);
  assert.equal(r.filas[22].inciertos,1);
});
test('sin datos o solo huecos no inventa apariciones ni intervalos',()=>{
  for(const e of [estado([]),estado([null,null])]){
    const r=calcularRecurrencias(e,'todo');
    assert.ok(r.filas.every(f=>f.apariciones.length===0&&f.intervalos.length===0));
    assert.deepEqual(transicionesRepetidas(e,'todo','todos'),[]);
  }
});
test('transiciones repetidas incluyen exactamente tres y usan denominador del origen',()=>{
  const e=estado([3,17,3,17,3,17,3,1,3,2,3]);
  const filas=transicionesRepetidas(e,'todo','todos',3);
  assert.deepEqual(filas,[{origen:3,destino:17,coincidencias:3,totalOrigen:5,frecuencia:3/5}]);
});
test('transiciones por sentido filtran destino sin crear pares artificiales',()=>{
  const e=estado([3,17,3,17,3,17,3,1]);
  assert.equal(transicionesRepetidas(e,'todo','antihorario',3).length,1);
  assert.equal(transicionesRepetidas(e,'todo','horario',3).length,0);
});
test('transiciones no cruzan huecos y necesitan ambos extremos en la ventana',()=>{
  const e=estado([3,17,3,null,17,3,17]);
  assert.equal(transicionesRepetidas(e,'todo','todos',3).length,0);
  const e2=estado([3,17,...Array<number>(50).fill(1),3,17,3,17]);
  assert.equal(transicionesRepetidas(e2,'todo','todos',3).length,1);
  assert.equal(transicionesRepetidas(e2,50,'todos',3).length,0);
});
test('exportación usa hora local con ceros y segundos, compatible con nombres de archivo',()=>{
  assert.equal(nombreExportacion(new Date(2026,0,2,3,4,5)),'la-rula-sesiones-2026-01-02_03-04-05.json');
  assert.equal(nombreExportacion(new Date(2026,11,27,23,59,59)),'la-rula-sesiones-2026-12-27_23-59-59.json');
});
