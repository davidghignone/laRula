import {test} from 'node:test';
import assert from 'node:assert/strict';
import {alternarPlegada,cargarPlegadas,capacidadHistorial,filasVisibles,PLEGADAS_KEY,TARJETAS} from '../src/preferenciasEstadisticas';

test('por defecto todas las tarjetas de estadísticas están abiertas',()=>{
 assert.deepEqual(cargarPlegadas(()=>null),{});
});
test('plegar y desplegar tarjetas son operaciones independientes e inmutables',()=>{
 const inicial={};
 const a=alternarPlegada(inicial,'dorados');
 const b=alternarPlegada(a,'historial');
 assert.deepEqual(inicial,{});
 assert.deepEqual(a,{dorados:true});
 assert.deepEqual(b,{dorados:true,historial:true});
 assert.deepEqual(alternarPlegada(b,'dorados'),{historial:true});
});
test('se pueden guardar las seis tarjetas plegadas y restaurarlas individualmente',()=>{
 const p=TARJETAS.reduce((prev,id)=>alternarPlegada(prev,id),{});
 const restaurado=cargarPlegadas(k=>{assert.equal(k,PLEGADAS_KEY);return JSON.stringify(p);});
 assert.deepEqual(restaurado,p);
 for(const id of TARJETAS) assert.equal(restaurado[id],true);
 assert.equal(alternarPlegada(restaurado,'calientes').calientes,undefined);
});
test('preferencia inválida, corrupta o bloqueada no impide mostrar estadísticas',()=>{
 for(const raw of ['null','[]','true','"x"','{mal'])assert.deepEqual(cargarPlegadas(()=>raw),{});
 assert.deepEqual(cargarPlegadas(()=>{throw new Error('bloqueado');}),{});
 assert.deepEqual(cargarPlegadas(()=>JSON.stringify({dorados:true,frio:true,historial:false,frios:'true'})),{dorados:true});
});
test('el historial aumenta su capacidad cuando aumenta la altura y conserva 12 columnas',()=>{
 assert.equal(filasVisibles(22),1);
 assert.equal(filasVisibles(46),2);
 assert.equal(capacidadHistorial(168),84);
 assert.equal(capacidadHistorial(334),168);
 assert.ok(capacidadHistorial(500)>capacidadHistorial(334));
});
test('altura inválida o mínima conserva una fila de respaldo',()=>{
 for(const h of [0,-10,NaN,Infinity])assert.equal(capacidadHistorial(h),12);
});
