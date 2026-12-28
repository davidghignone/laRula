import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {EstadoHistorial} from '../src/historial';
import {analizarEntropia,entropiaShannon,entropiasPares,correlacionBinaria,medirEntropia,pEmpirico,CONFIG_ENTROPIA,ENTROPIA_MAXIMA} from '../src/entropia';
import {crearGenerador,numeroUniforme} from '../src/monteCarlo';
const estado=(valores:(number|null)[]):EstadoHistorial=>({version:2,sentidoProxima:'horario',siguienteSecuencia:valores.length,
 historial:valores.flatMap((numero,secuencia)=>numero===null?[]:[{numero,secuencia,sentido:secuencia%2?'antihorario' as const:'horario' as const}])});
const config={...CONFIG_ENTROPIA,repeticiones:99};
const cerca=(a:number|null,b:number)=>assert.ok(a!==null&&Math.abs(a-b)<1e-10);
test('Shannon distingue vacío, constante y uniforme de 37 categorías',()=>{
 assert.equal(entropiaShannon([]),null);assert.equal(entropiaShannon([0,0]),null);
 assert.equal(entropiaShannon([0,33,0]),0);cerca(entropiaShannon([2,2]),1);
 cerca(entropiaShannon(Array<number>(37).fill(3)),ENTROPIA_MAXIMA);
});
test('entropía condicional e información mutua de pares deterministas e independientes',()=>{
 let p=entropiasPares([[5,0],[0,5]]);
 assert.equal(p.n,10);cerca(p.condicional,0);cerca(p.mutua,1);
 p=entropiasPares([[5,5],[5,5]]);cerca(p.condicional,1);cerca(p.mutua,0);
 p=entropiasPares([[0,0],[0,0]]);assert.equal(p.condicional,null);assert.equal(p.mutua,null);
});
test('identidades de entropía usan la misma muestra de pares',()=>{
 const p=entropiasPares([[3,1],[2,4]]);
 cerca(p.condicional,p.hxy!-p.hx!);cerca(p.mutua,p.hy!-p.condicional!);
});
test('correlación binaria perfecta positiva, negativa, nula e indefinida',()=>{
 assert.equal(correlacionBinaria(10,0,0,10),1);
 assert.equal(correlacionBinaria(0,10,10,0),-1);
 assert.equal(correlacionBinaria(5,5,5,5),0);
 assert.equal(correlacionBinaria(10,0,0,0),null);
});
test('cero es categoría válida y se incluye en complemento de 1–18',()=>{
 const m=medirEntropia([[0,1,0,1,0,1]]);
 cerca(m.h,1);assert.equal(m.pares.n,5);cerca(m.pares.condicional,0);
 cerca(m.retardos[0].r,-1);cerca(m.retardos[1].r,1);assert.equal(m.maximo,null);
});
test('pares por retardo nunca atraviesan huecos incluso si extremos serían conocidos',()=>{
 const r=analizarEntropia(estado([0,1,null,0,1,0]),config);
 assert.equal(r.conocidas,5);assert.equal(r.huecos,1);assert.equal(r.segmentos,2);
 assert.equal(r.metricas.pares.n,3);
 assert.deepEqual(r.metricas.retardos.slice(0,4).map(x=>x.n),[3,1,0,0]);
});
test('ventana reciente cuenta posiciones y no rellena ni extiende huecos',()=>{
 const r=analizarEntropia(estado([...Array<number>(30).fill(0),...Array<null>(180).fill(null),1]),{...config,alcance:200});
 assert.equal(r.inicio,11);assert.equal(r.fin,211);assert.equal(r.conocidas,20);assert.equal(r.huecos,180);
 assert.equal(r.metricas.pares.n,18);assert.equal(r.contrastes.length,0);
});
test('vacío y huecos completos no generan métricas o valores p falsos',()=>{
 for(const e of [estado([]),estado([null,null])]){
  const r=analizarEntropia(e,config);assert.equal(r.metricas.h,null);assert.equal(r.metricas.pares.mutua,null);assert.equal(r.metricas.maximo,null);assert.deepEqual(r.contrastes,[]);
 }
});
test('constante muestra baja dispersión, no inventa autocorrelación',()=>{
 const r=analizarEntropia(estado(Array<number>(100).fill(0)),config);
 assert.equal(r.metricas.h,0);assert.equal(r.metricas.normalizada,0);
 assert.equal(r.metricas.pares.condicional,0);assert.equal(r.metricas.maximo,null);
 assert.ok(r.metricas.retardos.every(p=>p.r===null));
 assert.equal(r.contrastes.find(p=>p.id==='entropia')?.p,.01);
 assert.equal(r.contrastes.find(p=>p.id==='entropia')?.pAjustado,.03);
 assert.ok(!r.contrastes.some(p=>p.id==='autocorrelacion'));
});
test('alternancia sintética larga produce autocorrelación extrema y contraste ajustado',()=>{
 const e=estado(Array.from({length:220},(_,i)=>i%2?1:0));
 const r=analizarEntropia(e,config);
 assert.equal(r.metricas.maximo,1);
 assert.equal(r.metricas.retardos[0].r,-1);
 assert.ok(r.contrastes.find(p=>p.id==='autocorrelacion')!.pAjustado<=.05);
 assert.equal(r.contrastes.length,3);
});
test('simulación reproducible preserva datos, tamaños y no depende de sentido próximo',()=>{
 const rng=crearGenerador(381),e=estado(Array.from({length:250},(_,i)=>i%23===0?null:numeroUniforme(rng)));
 const antes=JSON.stringify(e),prog:number[]=[];
 const a=analizarEntropia(e,config,h=>prog.push(h)),b=analizarEntropia({...e,sentidoProxima:'antihorario'},config);
 assert.deepEqual(a,b);assert.equal(JSON.stringify(e),antes);assert.equal(prog.at(-1),config.repeticiones);
 assert.ok(a.contrastes.every(c=>c.p>=.01&&c.pAjustado>=c.p&&c.pAjustado<=1&&c.inferior<=c.superior));
});
test('colas empíricas corrigen +1 y consideran empates',()=>{
 assert.equal(pEmpirico(1,[0,1,2,3],'inferior'),.6);
 assert.equal(pEmpirico(1,[0,1,2,3],'superior'),.8);
 assert.equal(pEmpirico(5,[0,1,2,3],'superior'),.2);
});
test('recorte enorme disperso y parámetros inválidos',()=>{
 const e={...estado([1]),siguienteSecuencia:Number.MAX_SAFE_INTEGER};
 const r=analizarEntropia(e,config);assert.equal(r.conocidas,0);assert.equal(r.huecos,config.alcance);
 for(const c of [{...config,alcance:0},{...config,repeticiones:0},{...config,repeticiones:1000},{...config,semilla:-1}])assert.throws(()=>analizarEntropia(e,c as typeof config));
});
