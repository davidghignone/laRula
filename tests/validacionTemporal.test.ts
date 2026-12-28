import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {EstadoHistorial} from '../src/historial';
import {dividirHistorial,validarTemporalmente,CONFIG_VALIDACION,LOG_UNIFORME,BRIER_UNIFORME,MODELOS} from '../src/validacionTemporal';
import {crearGenerador,numeroUniforme} from '../src/monteCarlo';
const estado=(valores:(number|null)[]):EstadoHistorial=>({version:2,sentidoProxima:'horario',siguienteSecuencia:valores.length,
 historial:valores.flatMap((numero,secuencia)=>numero===null?[]:[{numero,secuencia,sentido:secuencia%2?'antihorario' as const:'horario' as const}])});
const config={...CONFIG_VALIDACION,repeticiones:49};
const cerca=(a:number|null,b:number)=>assert.ok(a!==null&&Math.abs(a-b)<1e-10);
test('partición cronológica 60/20/20 por posiciones, incluso con huecos',()=>{
 const d=dividirHistorial(estado(Array.from({length:300},(_,i)=>i%10===0?null:i%37)),500);
 assert.deepEqual([d.entrenamiento.posiciones,d.validacion.posiciones,d.prueba.posiciones],[180,60,60]);
 assert.deepEqual([d.entrenamiento.conocidas,d.validacion.conocidas,d.prueba.conocidas],[162,54,54]);
 assert.equal(d.entrenamiento.fin,d.validacion.inicio);assert.equal(d.validacion.fin,d.prueba.inicio);
});
test('alcance no expande huecos, ni recorre historial disperso enorme',()=>{
 const e={...estado([0]),siguienteSecuencia:Number.MAX_SAFE_INTEGER};
 const d=dividirHistorial(e,500);assert.equal(d.prueba.fin,e.siguienteSecuencia);
 assert.equal(d.entrenamiento.inicio,e.siguienteSecuencia-500);assert.equal(d.entrenamiento.conocidas,0);
 const r=validarTemporalmente(e,{...config,alcance:500});assert.equal(r.suficiente,false);
});
test('vacío o tamaños insuficientes no producen selección ni p',()=>{
 for(const e of [estado([]),estado(Array<number>(100).fill(0)),estado([...Array<number>(200).fill(0),...Array<null>(50).fill(null)])]){
  const r=validarTemporalmente(e,config);assert.equal(r.suficiente,false);assert.equal(r.seleccion,null);assert.equal(r.prueba,null);assert.equal(r.nulo,null);assert.deepEqual(r.candidatos,[]);
 }
});
test('referencia uniforme usa log natural y Brier multiclase',()=>{
 const r=validarTemporalmente(estado(Array<number>(200).fill(0)),config);
 const u=r.candidatos.find(c=>c.modelo==='uniforme')!;
 assert.equal(u.metricas.logLoss,LOG_UNIFORME);assert.equal(u.metricas.brier,BRIER_UNIFORME);
 assert.equal(r.referencia?.logLoss,Math.log(37));assert.equal(r.referencia?.brier,36/37);
 assert.equal(r.candidatos.length,MODELOS.length);
});
test('cambiar resultados reservados no modifica selección o candidatos de validación',()=>{
 const base=Array<number>(200).fill(0);
 const a=validarTemporalmente(estado(base),config),b=validarTemporalmente(estado(base.map((n,i)=>i>=160?36:n)),config);
 assert.deepEqual(a.candidatos,b.candidatos);assert.equal(a.seleccion,b.seleccion);
 assert.notEqual(a.prueba?.logLoss,b.prueba?.logLoss);
 assert.ok(a.mejoraLog!>0&&b.mejoraLog!<0);
});
test('si todos los modelos entrenados empeoran en validación, elige referencia aunque la prueba favorezca otros',()=>{
 const r=validarTemporalmente(estado([...Array<number>(120).fill(0),...Array<number>(40).fill(36),...Array<number>(40).fill(0)]),config);
 assert.equal(r.seleccion,'uniforme');assert.equal(r.mejoraLog,0);assert.equal(r.mejoraBrier,0);
});
test('entrenamiento de frecuencia corresponde únicamente al primer tramo y suavizado',()=>{
 const e=estado([...Array<number>(120).fill(0),...Array<number>(40).fill(0),...Array<number>(40).fill(36)]);
 const r=validarTemporalmente(e,config),f=r.candidatos.find(c=>c.modelo==='frecuencia1')!;
 cerca(f.metricas.logLoss,-Math.log(121/157));
 const brier=(121/157)**2+36*(1/157)**2-2*(121/157)+1;
 cerca(f.metricas.brier,brier);
});
test('primer resultado y posteriores a huecos usan marginal, no transición entre tramos',()=>{
 const v=Array<number|null>(200).fill(0);v[125]=null;
 const r=validarTemporalmente(estado(v),config),m=r.candidatos.find(c=>c.modelo==='markov37')!;
 const marginal=121/157,condicional=(119+37*marginal)/(119+37);
 // 39 resultados de validación: inicio y posterior al hueco usan marginal.
 cerca(m.metricas.logLoss,(-2*Math.log(marginal)-37*Math.log(condicional))/39);
 assert.equal(m.metricas.n,39);
});
test('todos los candidatos usan mismos denominadores; no se publica prueba de los descartados',()=>{
 const e=estado(Array.from({length:250},(_,i)=>i%17===0?null:i%37));
 const r=validarTemporalmente(e,config);
 assert.ok(r.candidatos.every(c=>c.metricas.n===r.tramos.validacion.conocidas));
 assert.equal(r.prueba?.n,r.tramos.prueba.conocidas);assert.equal(r.referencia?.n,r.prueba?.n);
 assert.ok(r.candidatos.every(c=>!('prueba' in c)));
});
test('simulación reproducible, sin mutación y sentido próximo irrelevante',()=>{
 const rng=crearGenerador(63),e=estado(Array.from({length:230},(_,i)=>i%29===0?null:numeroUniforme(rng)));
 const antes=JSON.stringify(e),prog:number[]=[];
 const a=validarTemporalmente(e,config,h=>prog.push(h)),b=validarTemporalmente({...e,sentidoProxima:'antihorario'},config);
 assert.deepEqual(a,b);assert.equal(JSON.stringify(e),antes);assert.equal(prog.at(-1),config.repeticiones);
 assert.ok(a.nulo&&a.nulo.p>=.02&&a.nulo.p<=1&&a.nulo.inferior<=a.nulo.superior);
});
test('secuencia artificial concentrada muestra diferencia positiva sin usar test para seleccionar',()=>{
 const r=validarTemporalmente(estado(Array<number>(220).fill(0)),config);
 assert.ok(r.seleccion!=='uniforme');assert.ok(r.mejoraLog!>0);assert.ok(r.mejoraBrier!>0);
 assert.ok(r.nulo!.p<=.05);
});
test('rechaza configuraciones fuera de límites',()=>{
 for(const c of [{...config,alcance:0},{...config,repeticiones:18},{...config,repeticiones:1000},{...config,semilla:-1}])assert.throws(()=>validarTemporalmente(estado([]),c as typeof config));
});
