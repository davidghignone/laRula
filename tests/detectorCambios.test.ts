import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {EstadoHistorial} from '../src/historial';
import {detectarCambios,CONFIG_CAMBIO,pPermutacion,agruparCambios,type PuntoCambio} from '../src/detectorCambios';
import {crearGenerador,numeroUniforme} from '../src/monteCarlo';
import {ROULETTE_WHEEL} from '../src/ruletaDatos';
const estado=(valores:(number|null)[]):EstadoHistorial=>({version:2,sentidoProxima:'horario',siguienteSecuencia:valores.length,
 historial:valores.flatMap((numero,secuencia)=>numero===null?[]:[{numero,secuencia,sentido:secuencia%2?'antihorario' as const:'horario' as const}])});
const config={...CONFIG_CAMBIO,ventana:30 as const,repeticiones:99};

test('vacío, huecos y tamaño insuficiente no producen p ni zonas',()=>{
 for(const e of [estado([]),estado([null,null]),estado(Array<number>(59).fill(0))]){
  const r=detectarCambios(e,config);assert.equal(r.pGlobal,null);assert.equal(r.umbral,null);assert.equal(r.puntos.length,0);assert.deepEqual(r.zonas,[]);
 }
});
test('dos ventanas exactas incluyen una frontera y no usan transición entre ventanas',()=>{
 const a=ROULETTE_WHEEL[0],b=ROULETTE_WHEEL[18];
 const r=detectarCambios(estado([...Array<number>(30).fill(a),...Array<number>(30).fill(b)]),config);
 assert.equal(r.puntos.length,1);const p=r.puntos[0];
 assert.equal(p.corte,30);assert.equal(p.diferenciaNumeros,1);assert.equal(p.diferenciaSectores,1);
 assert.equal(p.distanciaAntes,0);assert.equal(p.distanciaDespues,0);assert.equal(p.indice,2/3);
 assert.ok(p.pAjustado<=.05);
});
test('cambio artificial marcado cerca de frontera real: dos distribuciones incompatibles',()=>{
 const e=estado([...Array<number>(80).fill(0),...Array<number>(80).fill(ROULETTE_WHEEL[20])]);
 const r=detectarCambios(e,config);
 assert.ok(r.pGlobal!==null&&r.pGlobal<=.05);
 assert.ok(r.zonas.some(z=>Math.abs(z.pico.corte-80)<=r.paso));
 assert.equal(r.pGlobal,Math.min(...r.puntos.map(p=>p.pAjustado)));
});
test('secuencia constante tiene índice cero y p igual a 1, no alerta por empates',()=>{
 const r=detectarCambios(estado(Array<number>(100).fill(0)),config);
 assert.equal(r.pGlobal,1);assert.equal(r.umbral,0);assert.equal(r.zonas.length,0);
 assert.ok(r.puntos.every(p=>p.indice===0&&p.pAjustado===1));
});
test('no cruza huecos aunque haya suficientes resultados sumados',()=>{
 const r=detectarCambios(estado([...Array<number>(35).fill(0),null,...Array<number>(35).fill(1)]),config);
 assert.equal(r.conocidas,70);assert.equal(r.excluidas,70);assert.equal(r.puntos.length,0);
 assert.deepEqual(r.huecosRangos,[{inicio:35,fin:36}]);
});
test('segmentos separados mantienen sus fronteras y huecos de extremos',()=>{
 const e=estado([null,...Array<number>(70).fill(0),null,null,...Array<number>(68).fill(1),null]);
 const r=detectarCambios(e,config);
 assert.deepEqual(r.huecosRangos,[{inicio:0,fin:1},{inicio:71,fin:73},{inicio:141,fin:142}]);
 assert.ok(r.puntos.every(p=>(p.tramo===0&&p.corte>=31&&p.corte<=41)||(p.tramo===1&&p.corte>=103&&p.corte<=111)));
 assert.ok(r.puntos.some(p=>p.corte===41)&&r.puntos.some(p=>p.corte===111));
 assert.equal(r.zonas.length,0);
});
test('alcance limitado a posiciones, incluso historial disperso enorme',()=>{
 const e={...estado([1]),siguienteSecuencia:Number.MAX_SAFE_INTEGER};
 const r=detectarCambios(e,{...config,alcance:500});
 assert.equal(r.fin-r.inicio,500);assert.equal(r.conocidas,0);assert.equal(r.huecos,500);
 assert.deepEqual(r.huecosRangos,[{inicio:r.inicio,fin:r.fin}]);
});
test('permutación reproducible, sin mutar historial ni depender de próxima bola',()=>{
 const rng=crearGenerador(12345),e=estado(Array.from({length:190},()=>numeroUniforme(rng)));
 const copia=JSON.stringify(e),p:number[]=[];
 const a=detectarCambios(e,config,h=>p.push(h)),b=detectarCambios({...e,sentidoProxima:'antihorario'},config);
 assert.deepEqual(a,b);assert.equal(JSON.stringify(e),copia);
 assert.equal(p.at(-1),config.repeticiones);
 assert.ok(a.puntos.every(x=>x.indice>=0&&x.indice<=1&&x.pAjustado>=.01&&x.pAjustado<=1));
});
test('p de permutación usa corrección +1 y cuenta empates',()=>{
 assert.equal(pPermutacion(3,[0,1,2,3]),.4);
 assert.equal(pPermutacion(5,[0,1,2,3]),.2);
 assert.equal(pPermutacion(0,[0,1,2,3]),1);
});
test('agrupa únicamente fronteras contiguas significativas del mismo segmento',()=>{
 const p=(corte:number,tramo:number,pAjustado:number,indice:number):PuntoCambio=>({corte,tramo,pAjustado,indice,diferenciaNumeros:0,diferenciaSectores:0,distanciaAntes:0,distanciaDespues:0});
 const z=agruparCambios([p(10,0,.01,.2),p(15,0,.02,.4),p(20,0,.5,.1),p(25,0,.01,.3),p(30,1,.01,.2)]);
 assert.deepEqual(z.map(a=>[a.desde,a.hasta,a.pico.corte,a.cortes]),[[10,15,15,2],[25,25,25,1],[30,30,30,1]]);
});
test('rechaza parámetros inválidos',()=>{
 for(const c of [{...config,ventana:1},{...config,alcance:0},{...config,repeticiones:18},{...config,repeticiones:1000},{...config,semilla:-1}]){
  assert.throws(()=>detectarCambios(estado([]),c as typeof config));
 }
});
