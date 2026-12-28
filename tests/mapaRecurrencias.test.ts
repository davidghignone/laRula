import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { EstadoHistorial } from '../src/historial';
import { construirSerie } from '../src/serieHistorica';
import { construirMapaRecurrencias, filaEnFraccion, cargarVistaHistorial, VISTA_HISTORIAL_KEY } from '../src/mapaRecurrencias';

function estado(valores: (number|null)[]): EstadoHistorial {
  return {version:2,sentidoProxima:'horario',siguienteSecuencia:valores.length,
    historial:valores.flatMap((numero,secuencia)=>numero===null?[]:[{numero,secuencia,sentido:'horario' as const}])};
}
test('mapa de posiciones individuales conserva cronología, cero y repeticiones',()=>{
  const m=construirMapaRecurrencias(construirSerie(estado([22,10,22,0]),'todo'),20);
  assert.equal(m.paso,1);
  assert.deepEqual(m.bloques.map(b=>b.conteos.findIndex(c=>c>0)),[22,10,22,0]);
  assert.equal(m.totales[22],2);assert.equal(m.totales[0],1);
  assert.equal(m.totales.length,37);
});
test('agrupación mantiene conteos de tres o más y último bloque parcial',()=>{
  const m=construirMapaRecurrencias(construirSerie(estado([22,22,22,22,1,10,10,10,0]),'todo'),2);
  assert.equal(m.paso,5);assert.equal(m.bloques.length,2);
  assert.equal(m.bloques[0].conteos[22],4);assert.equal(m.bloques[1].conteos[10],3);
  assert.equal(m.bloques[1].fin-m.bloques[1].inicio,4);
  assert.equal(m.totales.reduce((a,b)=>a+b,0),9);
});
test('huecos separados del número cero y del conteo de apariciones',()=>{
  const m=construirMapaRecurrencias(construirSerie(estado([null,0,22,null,null,22,null]),'todo'),3);
  assert.deepEqual(m.bloques.map(b=>b.faltantes),[1,2,1]);
  assert.deepEqual(m.bloques.map(b=>b.conocidas),[2,1,0]);
  assert.equal(m.totales[0],1);assert.equal(m.totales[22],2);
});
test('la ventana se recorta por posiciones y no por cantidad de resultados',()=>{
  const valores=[22,...Array<number>(48).fill(1),null,10,0];
  const m=construirMapaRecurrencias(construirSerie(estado(valores),50),100);
  assert.equal(m.inicio,2);assert.equal(m.fin,52);assert.equal(m.posiciones,50);
  assert.equal(m.totales[22],0);assert.equal(m.totales[10],1);assert.equal(m.totales[0],1);
  assert.equal(m.bloques[47].faltantes,1);
});
test('historial vacío, huecos completos y una sola posición',()=>{
  const v=construirMapaRecurrencias(construirSerie(estado([]),'todo'),100);
  assert.equal(v.bloques.length,0);
  const h=construirMapaRecurrencias(construirSerie(estado([null,null]),'todo'),100);
  assert.equal(h.bloques.length,2);assert.ok(h.bloques.every(b=>b.faltantes===1&&b.conocidas===0));
  const u=construirMapaRecurrencias(construirSerie(estado([36]),'todo'),100);
  assert.equal(u.bloques.length,1);assert.equal(u.bloques[0].conteos[36],1);
});
test('historial disperso enorme limita columnas sin recorrer posiciones perdidas',()=>{
  const e:EstadoHistorial={...estado([22]),siguienteSecuencia:Number.MAX_SAFE_INTEGER};
  const m=construirMapaRecurrencias(construirSerie(e,'todo'),100);
  assert.ok(m.bloques.length<=100);
  assert.equal(m.bloques.at(-1)?.fin,e.siguienteSecuencia);
  assert.equal(m.bloques.reduce((a,b)=>a+b.faltantes,0),e.siguienteSecuencia-1);
  assert.equal(m.totales[22],1);
});
test('límites inválidos y máximos mantienen bloques acotados',()=>{
  const s=construirSerie(estado(Array<number>(999).fill(1)),'todo');
  for(const max of [0,-2,NaN,Infinity,10000]){
    const m=construirMapaRecurrencias(s,max);
    assert.ok(m.bloques.length>=1&&m.bloques.length<=600);
    assert.equal(m.totales[1],999);
  }
});
test('selección de fila usa 36 arriba, 0 abajo y excluye coordenadas externas',()=>{
  assert.equal(filaEnFraccion(0),36);assert.equal(filaEnFraccion(.5),18);
  assert.equal(filaEnFraccion(.99999),0);
  for(const p of [-.01,1,NaN,Infinity])assert.equal(filaEnFraccion(p),null);
});
test('vista se recupera por clave propia y los fallos no impiden abrir el mapa',()=>{
  assert.equal(cargarVistaHistorial(k=>{assert.equal(k,VISTA_HISTORIAL_KEY);return 'lineas'}),'lineas');
  for(const valor of [null,'mapa','xxx'])assert.equal(cargarVistaHistorial(()=>valor),'mapa');
  assert.equal(cargarVistaHistorial(()=>{throw Error('sin almacenamiento')}),'mapa');
});
