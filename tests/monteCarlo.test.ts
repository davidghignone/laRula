import { NUMEROS_PRUEBA } from './datosPrueba';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agregarTirada, borrarTirada, construirDesdeIniciales, estadoVacio, omitirTirada } from '../src/historial';
import { ejecutarBacktest, INDICADORES } from '../src/backtesting';
import { ajustarHolm, colasMonteCarlo, crearGenerador, cuantilOrdenado, ejecutarMonteCarlo, numeroUniforme, puntuacion, simularHistorial, LIMITE_TRABAJO } from '../src/monteCarlo';
import type { ConfigMonteCarlo } from '../src/monteCarlo';
const con=(...n:number[])=>n.reduce(agregarTirada,estadoVacio());
const config:ConfigMonteCarlo={minimoPrevias:0,ventana:'todo',modoSentido:'alternado',repeticiones:40,semilla:2026};

test('PRNG reproduce números con la misma semilla y cambia con semillas distintas',()=>{
  const a=crearGenerador(12),b=crearGenerador(12),c=crearGenerador(13);
  const aa=Array.from({length:100},()=>a()),bb=Array.from({length:100},()=>b()),cc=Array.from({length:100},()=>c());
  assert.deepEqual(aa,bb);assert.notDeepEqual(aa,cc);
  assert.ok(aa.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff));
});
test('rechazo evita el resto sesgado y conserva resultados válidos 0–36',()=>{
  const candidatos=[0xffffffff,36];assert.equal(numeroUniforme(()=>candidatos.shift()!),36);
  const r=crearGenerador(0);const nums=Array.from({length:1000},()=>numeroUniforme(r));
  assert.ok(nums.every(n=>n>=0&&n<=36));assert.equal(new Set(nums).size,37);
});
test('historial sintético conserva huecos, secuencias y sentidos sin mutar origen',()=>{
  const original=omitirTirada(borrarTirada(con(20,14,26,0,36),1));
  const antes=JSON.stringify(original);
  const sim=simularHistorial(original,crearGenerador(2026));
  assert.equal(sim.siguienteSecuencia,original.siguienteSecuencia);
  assert.equal(sim.sentidoProxima,original.sentidoProxima);
  assert.deepEqual(sim.historial.map(({secuencia,sentido})=>({secuencia,sentido})),original.historial.map(({secuencia,sentido})=>({secuencia,sentido})));
  assert.equal(JSON.stringify(original),antes);
});
test('cuantiles empíricos por rango y extremos',()=>{
  const v=Array.from({length:100},(_,i)=>i+1);
  assert.equal(cuantilOrdenado(v,.025),3);assert.equal(cuantilOrdenado(v,.975),98);
  assert.equal(cuantilOrdenado(v,0),1);assert.equal(cuantilOrdenado(v,1),100);
  assert.throws(()=>cuantilOrdenado([],0.5));
});
test('colas incluyen empates y aplican corrección +1 sin p cero',()=>{
  assert.deepEqual(colasMonteCarlo(2,[-3,-2,-1,0,1,2,3]),{extremosBilaterales:4,pBilateral:5/8,pSuperior:3/8});
  const p=colasMonteCarlo(9,[1,2,3]);assert.equal(p.pBilateral,1/4);assert.equal(p.pSuperior,1/4);
  assert.equal(colasMonteCarlo(0,[0,0,0]).pBilateral,1);
});
test('Holm respeta orden original, monotonicidad y límites',()=>{
  const p=ajustarHolm([.04,.01,.03,.001]);
  assert.deepEqual(p,[.06,.03,.06,.004]);
  assert.deepEqual(ajustarHolm([1,1]),[1,1]);
  assert.equal(ajustarHolm([.9,.8])[0],1);
});
test('scores se expresan en unidades exactas 1/37 para evitar errores de coma flotante',()=>{
  const r=ejecutarBacktest(con(20,14,20,14,20),config).resumen;
  for(const fila of r)assert.ok(Math.abs(puntuacion(fila)/37-fila.exceso)<1e-10);
});
test('ejecución completamente reproducible y sin modificar el historial',()=>{
  const e=con(...Array.from({length:70},(_,i)=>i%37)); const original=JSON.stringify(e);
  const a=ejecutarMonteCarlo(e,config),b=ejecutarMonteCarlo(e,config);
  assert.deepEqual(a,b);assert.equal(JSON.stringify(e),original);
  assert.notDeepEqual(a.distribuciones,ejecutarMonteCarlo(e,{...config,semilla:1}).distribuciones);
});
test('Monte Carlo replica las ocho métricas reales del motor y conserva denominadores',()=>{
  const e=borrarTirada(construirDesdeIniciales(NUMEROS_PRUEBA),100);const c={...config,ventana:50 as const,minimoPrevias:20};
  const a=ejecutarBacktest(e,c),m=ejecutarMonteCarlo(e,c);
  assert.equal(m.evaluadas,a.evaluadas);assert.equal(m.distribuciones.length,INDICADORES.length);
  for(let i=0;i<INDICADORES.length;i++){
    const r=a.resumen[i], f=m.distribuciones[i];
    assert.equal(f.indicador,r.indicador);assert.equal(f.activas,r.activas);assert.equal(f.coincidencias,r.coincidencias);assert.equal(f.esperadas,r.esperadas);
    assert.equal(f.observado,puntuacion(r)/37);
    assert.equal(f.simulados.length,c.repeticiones);
    assert.ok(f.pHolm>=f.pBilateral&&f.pHolm<=1);
  }
});
test('distribuciones ordenadas, intervalos y valores p acotados',()=>{
  const m=ejecutarMonteCarlo(con(20,14,20,14,20,26,20,26,1,2,3),config);
  for(const f of m.distribuciones){
    assert.ok(f.simulados.every((n,i)=>i===0||n>=f.simulados[i-1]));
    assert.ok(f.inferior<=f.superior);
    assert.ok(f.pBilateral>=1/(config.repeticiones+1)&&f.pBilateral<=1);
    assert.ok(f.pSuperior>=1/(config.repeticiones+1)&&f.pSuperior<=1);
  }
});
test('progreso informa cada lote en orden y termina en total',()=>{
  const v:number[]=[];
  ejecutarMonteCarlo(con(1,2,3,4),{...config,repeticiones:103},(hechas,total)=>{assert.equal(total,103);v.push(hechas);});
  assert.ok(v.every((n,i)=>i===0||n>v[i-1]));assert.equal(v.at(-1),103);
});
test('una sola tirada sin señales no produce falsa significación',()=>{
  const r=ejecutarMonteCarlo(con(1),config);
  for(const f of r.distribuciones){assert.equal(f.observado,0);assert.equal(f.pBilateral,1);assert.equal(f.pHolm,1);}
});
test('rechaza muestra sin evaluaciones, semilla y repeticiones inválidas',()=>{
  assert.throws(()=>ejecutarMonteCarlo(estadoVacio(),config),/No hay tiradas/);
  assert.throws(()=>ejecutarMonteCarlo(con(1),{...config,minimoPrevias:20}),/No hay tiradas/);
  for(const semilla of [-1,NaN,0x100000000,1.5])assert.throws(()=>crearGenerador(semilla));
  for(const repeticiones of [0,10001,1.5,NaN])assert.throws(()=>ejecutarMonteCarlo(con(1),{...config,repeticiones}));
});
test('límite de trabajo impide simulaciones desmesuradas antes de calcular',()=>{
  const historial=Array.from({length:LIMITE_TRABAJO/10000+1},(_,secuencia)=>({numero:0,sentido:'horario' as const,secuencia}));
  assert.throws(()=>ejecutarMonteCarlo({...estadoVacio(),historial,siguienteSecuencia:historial.length},{...config,repeticiones:10000}),/Demasiadas/);
});
