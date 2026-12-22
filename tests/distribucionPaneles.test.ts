import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cargarDistribucion, deltaEnPorcentaje, DISTRIBUCION_INICIAL, DISTRIBUCION_KEY, MINIMOS, moverSeparador, nuevaDistribucion, validarDistribucion} from '../src/distribucionPaneles';
import type {Proporciones} from '../src/distribucionPaneles';
const cerca=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('distribución inicial conserva proporción 27/38/35 y no comparte referencia',()=>{
 const p=nuevaDistribucion();assert.deepEqual(p,[27,38,35]);p[0]=0;assert.deepEqual(DISTRIBUCION_INICIAL,[27,38,35]);
});
test('primer separador cambia el cilindro y tapete sin cambiar estadísticas',()=>{
 const p=nuevaDistribucion();assert.deepEqual(moverSeparador(p,0,10),[37,28,35]);assert.deepEqual(p,nuevaDistribucion());
});
test('segundo separador cambia tapete y estadísticas sin cambiar cilindro',()=>{
 assert.deepEqual(moverSeparador(nuevaDistribucion(),1,-8),[27,30,43]);
});
test('mínimos se respetan al arrastrar hacia ambos extremos',()=>{
 for(const i of [0,1] as const)for(const delta of [-1000,1000]){
 const p=moverSeparador(nuevaDistribucion(),i,delta);
 assert.ok(p.every((v,j)=>v>=MINIMOS[j]-1e-8));cerca(p.reduce((a,b)=>a+b,0),100);
 assert.equal(p[i===0?2:0],DISTRIBUCION_INICIAL[i===0?2:0]);
 }
});
test('movimientos consecutivos mantienen el total y permiten volver a cargar la distribución',()=>{
 let p=nuevaDistribucion();
 for(let i=0;i<150;i++){p=moverSeparador(p,i%2===0?0:1,Math.sin(i)*12.761);cerca(p.reduce((a,b)=>a+b,0),100);assert.deepEqual(validarDistribucion(p),p);}
});
test('conversión de píxeles usa ancho disponible sin los separadores',()=>{
 cerca(deltaEnPorcentaje(100,1024),10);cerca(deltaEnPorcentaje(-50,1024),-5);
 assert.equal(deltaEnPorcentaje(50,24),0);assert.equal(deltaEnPorcentaje(50,0),0);
 assert.equal(deltaEnPorcentaje(Infinity,1024),0);
});
test('datos guardados inválidos o antiguos vuelven a valores iniciales',()=>{
 for(const v of [null,{},[30,30],[10,45,45],[30,30,30],[31.25,'43.75',25],[NaN,40,30],[Infinity,30,40]]){
  assert.deepEqual(validarDistribucion(v),nuevaDistribucion());
 }
});
test('localStorage ausente, corrupto o inaccesible no rompe la aplicación',()=>{
 for(const get of [()=>null,()=>'{mal',()=>{throw new Error('bloqueado');}])assert.deepEqual(cargarDistribucion(get),nuevaDistribucion());
 const p:Proporciones=[25,40,35];assert.deepEqual(cargarDistribucion(k=>{assert.equal(k,DISTRIBUCION_KEY);return JSON.stringify(p);}),p);
});
test('delta no finito no modifica las proporciones',()=>{
 const p=nuevaDistribucion();assert.deepEqual(moverSeparador(p,0,NaN),p);assert.deepEqual(moverSeparador(p,1,Infinity),p);
});
