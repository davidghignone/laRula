import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {EstadoHistorial} from '../src/historial';
import {construirSerie,fraccionX,secuenciaEnFraccion} from '../src/serieHistorica';
import {ALTURA_INICIAL,ALTURA_KEY,cargarAltura,limitarAltura,moverAltura} from '../src/distribucionPaneles';
const estado:EstadoHistorial={version:2,sentidoProxima:'horario',siguienteSecuencia:105,historial:[
  {secuencia:0,numero:8,sentido:'horario'},
  {secuencia:1,numero:0,sentido:'antihorario'},
  {secuencia:53,numero:12,sentido:'horario'},
  {secuencia:54,numero:8,sentido:'antihorario'},
  {secuencia:55,numero:12,sentido:'horario'},
  {secuencia:103,numero:7,sentido:'antihorario'}
]};
test('serie completa es cronológica, conserva 0 y repeticiones',()=>{
  const s=construirSerie(estado,'todo');
  assert.deepEqual(s.puntos.map(t=>t.numero),[8,0,12,8,12,7]);
  assert.equal(s.inicio,0);assert.equal(s.fin,105);
});
test('serie interrumpe líneas en huecos y conserva hueco final',()=>{
  const s=construirSerie(estado,'todo');
  assert.deepEqual(s.segmentos.map(seg=>seg.map(t=>t.secuencia)),[[0,1],[53,54,55],[103]]);
  assert.equal(s.fin,105);
});
test('ventana cuenta posiciones y no expande huecos',()=>{
  const s=construirSerie(estado,50);
  assert.equal(s.inicio,55);assert.deepEqual(s.puntos.map(t=>t.secuencia),[55,103]);
});
test('ventana 200 mayor al historial empieza en cero',()=>assert.equal(construirSerie(estado,200).inicio,0));
test('estado vacío y solo huecos no inventan puntos',()=>{
  for(const fin of [0,15]){
    const s=construirSerie({...estado,historial:[],siguienteSecuencia:fin},'todo');
    assert.deepEqual(s.puntos,[]);assert.deepEqual(s.segmentos,[]);
  }
});
test('coordenadas de eje X respetan secuencias y el caso de un único resultado',()=>{
  assert.equal(fraccionX(5,5,6),.5);assert.equal(secuenciaEnFraccion(.5,5,6),5);
  assert.equal(fraccionX(6,5,8),.5);assert.equal(secuenciaEnFraccion(.5,5,8),6);
  assert.equal(secuenciaEnFraccion(-.1,5,8),null);assert.equal(secuenciaEnFraccion(0,0,0),null);
});
test('altura por defecto 18%, almacenamiento y validación robusta',()=>{
  assert.equal(ALTURA_INICIAL,18);
  assert.equal(cargarAltura(k=>{assert.equal(k,ALTURA_KEY);return '40';}),40);
  for(const raw of [null,'-1','70','"40"','{}','mal'])assert.equal(cargarAltura(()=>raw),18);
  assert.equal(cargarAltura(()=>{throw Error('sin permisos');}),18);
});
test('arrastre hacia arriba agranda, hacia abajo achica y respeta límites',()=>{
  assert.equal(moverAltura(18,-100,1012),28);
  assert.equal(moverAltura(28,100,1012),18);
  assert.equal(moverAltura(18,1000,1012),15);
  assert.equal(moverAltura(18,-1000,1012),65);
  assert.equal(moverAltura(18,10,12),18);
  assert.equal(limitarAltura(NaN),18);
});
test('huecos visibles informan rangos y cantidad sin inventar puntos',()=>{
 const s=construirSerie(estado,'todo');
 assert.deepEqual(s.huecos,[{inicio:2,fin:53,cantidad:51},{inicio:56,fin:103,cantidad:47},{inicio:104,fin:105,cantidad:1}]);
 assert.equal(s.faltantes,99);
});
test('huecos iniciales y finales se recortan en la ventana',()=>{
 const s=construirSerie(estado,50);
 assert.deepEqual(s.huecos,[{inicio:56,fin:103,cantidad:47},{inicio:104,fin:105,cantidad:1}]);
 assert.equal(s.faltantes,48);
 const vacio=construirSerie({...estado,historial:[],siguienteSecuencia:100},50);
 assert.deepEqual(vacio.huecos,[{inicio:50,fin:100,cantidad:50}]);
 assert.equal(vacio.faltantes,50);
});
test('ventana del caso reportado: 100 posiciones y 86 resultados conserva 14 huecos',()=>{
 const historial=Array.from({length:100},(_,i)=>({secuencia:230+i,numero:i%37,sentido:'horario' as const})).filter(t=>t.secuencia<267||t.secuencia>=281);
 const s=construirSerie({...estado,historial,siguienteSecuencia:330},100);
 assert.equal(s.puntos.length,86);
 assert.equal(s.faltantes,14);
 assert.equal(s.segmentos.length,2);
 assert.deepEqual(s.huecos,[{inicio:267,fin:281,cantidad:14}]);
});
