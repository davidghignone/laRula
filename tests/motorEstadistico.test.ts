import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import type {EstadoHistorial} from '../src/historial';
import {construirPerfil, resumirIntervalos, distanciaCircular, correlacion, matrizCorrelaciones, perfilTransiciones, VARIABLES} from '../src/motorEstadistico';
import {ROULETTE_WHEEL} from '../src/ruletaDatos';
const estado=(valores:(number|null)[]):EstadoHistorial=>({version:2,sentidoProxima:'horario',siguienteSecuencia:valores.length,
 historial:valores.flatMap((numero,secuencia)=>numero===null?[]:[{numero,secuencia,sentido:secuencia%2?'antihorario' as const:'horario' as const}])});
const cercano=(a:number|null,b:number)=>assert.ok(a!==null&&Math.abs(a-b)<1e-10);

test('intervalos vacíos y de un solo resultado no simulan dispersión',()=>{
 assert.deepEqual(resumirIntervalos([]),{n:0,media:null,mediana:null,desviacion:null,cv:null,minimo:null,maximo:null});
 assert.deepEqual(resumirIntervalos([7]),{n:1,media:7,mediana:7,desviacion:null,cv:null,minimo:7,maximo:7});
});
test('media mediana desviación muestral y coeficiente de variación',()=>{
 const r=resumirIntervalos([5,1,3,7]);
 assert.equal(r.n,4);assert.equal(r.media,4);assert.equal(r.mediana,4);
 cercano(r.desviacion,Math.sqrt(20/3));cercano(r.cv,Math.sqrt(20/3)/4);
 assert.equal(r.minimo,1);assert.equal(r.maximo,7);
 assert.equal(resumirIntervalos([2,2,2]).desviacion,0);
 assert.equal(resumirIntervalos([1,8,9]).mediana,8);
});
test('perfil conserva 37 filas, el cero y denominadores de ventanas y sentidos',()=>{
 const p=construirPerfil(estado([22,...Array<number>(98).fill(1),null,0,22]));
 assert.equal(p.filas.length,37);assert.equal(p.conocidas,101);assert.equal(p.posiciones,102);assert.equal(p.huecos,1);
 assert.deepEqual(p.muestras,{total:101,v20:19,v50:49,v100:99,horario:51,antihorario:50});
 assert.equal(p.filas[22].total.conteo,2);assert.equal(p.filas[22].v100.conteo,1);
 assert.equal(p.filas[0].horario.conteo,1);assert.equal(p.filas[1].dorado,true);
 assert.equal(p.filas.reduce((s,f)=>s+f.total.conteo,0),101);
});
test('recurrencias excluyen huecos incluso al construir perfil conjunto',()=>{
 const p=construirPerfil(estado([10,1,10,null,10,10]));
 assert.deepEqual(p.filas[10].intervalos,[2,1]);assert.equal(p.filas[10].inciertos,1);
 assert.equal(p.filas[10].recurrencia.media,1.5);
 assert.equal(p.pares,3);
});
test('distancia circular usa orden de rueda, frontera circular y mínimo',()=>{
 const a=ROULETTE_WHEEL[0],b=ROULETTE_WHEEL[36],c=ROULETTE_WHEEL[18];
 assert.equal(distanciaCircular(a,b),1);assert.equal(distanciaCircular(a,c),18);assert.equal(distanciaCircular(a,a),0);
 assert.equal(distanciaCircular(-1,0),null);
 const p=construirPerfil(estado([a,b,null,c,a]));
 assert.equal(p.pares,2);assert.equal(p.distanciaMedia,9.5);
 assert.equal(p.filas[a].sector,3);
});
test('Pearson perfecto positivo y negativo, simetría y pares completos',()=>{
 assert.deepEqual(correlacion([1,2,3],[2,4,6]),{n:3,r:1});
 assert.deepEqual(correlacion([1,2,3],[6,4,2]),{n:3,r:-1});
 const a=[1,2,null,3],b=[3,1,6,2];
 cercano(correlacion(a,b).r,-.5);
 assert.equal(correlacion(a,b).n,3);
 assert.deepEqual(correlacion(a,b),correlacion(b,a));
});
test('Pearson no fabrica correlaciones para constantes o insuficientes',()=>{
 assert.deepEqual(correlacion([1,1,1],[1,2,3]),{n:3,r:null});
 assert.deepEqual(correlacion([.1,.1,.1],[1,2,3]),{n:3,r:null});
 assert.deepEqual(correlacion([1,null,2],[1,2,3]),{n:2,r:null});
 assert.deepEqual(correlacion([1,Infinity,3],[1,2,3]),{n:2,r:null});
});
test('matriz vacía o solo huecos no simula frecuencias ni correlaciones',()=>{
 for(const e of [estado([]),estado([null,null])]){
  const p=construirPerfil(e);
  assert.equal(p.filas[0].total.proporcion,null);assert.equal(p.distanciaMedia,null);
  const m=matrizCorrelaciones(p.filas);
  assert.equal(m.length,VARIABLES.length);
  assert.ok(m.every(f=>f.every(c=>c.r===null&&c.n===0)));
 }
});
test('matriz simétrica y usa denominador de casos por par',()=>{
 const p=construirPerfil(estado([0,1,2,0,1,0,1,2,0,2,1,2]));
 const m=matrizCorrelaciones(p.filas);
 assert.equal(m[0][0].n,37);cercano(m[0][0].r,1);
 assert.equal(m[0][6].n,3);
 for(let i=0;i<m.length;i++)for(let j=0;j<m.length;j++)assert.deepEqual(m[i][j],m[j][i]);
});
test('transiciones y vecinos tienen denominadores propios y no cruzan huecos',()=>{
 const origen=0,vecino=ROULETTE_WHEEL[1];
 const e=estado([origen,17,vecino,17,origen,null,17,origen,17]);
 const t=perfilTransiciones(e,origen,'todos');
 assert.equal(t.totalDirectas,2);assert.equal(t.filas[17].directas,2);
 assert.ok(t.totalVecinos>=1);assert.ok(t.filas[17].vecinos>=1);
 assert.equal(t.filas.reduce((s,f)=>s+f.vecinos,0),t.totalVecinos);
 const h=perfilTransiciones(e,origen,'horario'),a=perfilTransiciones(e,origen,'antihorario');
 assert.equal(h.totalDirectas+a.totalDirectas,t.totalDirectas);
 assert.equal(h.totalVecinos+a.totalVecinos,t.totalVecinos);
});
test('perfil descriptivo no depende del selector de próxima bola',()=>{
 const e=estado([3,17,3,17]);
 assert.deepEqual(construirPerfil(e),construirPerfil({...e,sentidoProxima:'antihorario'}));
});
test('nombres de módulos raíz son únicos sin importar mayúsculas y extensión TS/TSX',()=>{
 const archivos=readdirSync(new URL('../src/',import.meta.url)).filter(n=>/\.tsx?$/.test(n)&&!n.endsWith('.d.ts'));
 const bases=archivos.map(n=>n.replace(/\.tsx?$/,'').toLowerCase());
 assert.equal(new Set(bases).size,bases.length,'Renombrar componentes visuales con el sufijo Panel para evitar conflicto en macOS.');
});
