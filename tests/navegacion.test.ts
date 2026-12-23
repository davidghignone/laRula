import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SECCIONES,LATERAL_KEY,cargarLateral} from '../src/navegacion';
test('los tres menús comparten las seis secciones sin duplicados',()=>{
 assert.deepEqual(SECCIONES.map(s=>s.id),['cilindro','estadisticas','transiciones','backtesting','montecarlo','sesiones']);
 assert.equal(new Set(SECCIONES.map(s=>s.id)).size,6);
 assert.ok(SECCIONES.every(s=>s.titulo&&s.corto));
});
test('barra lateral plegada por defecto y lectura de preferencia robusta',()=>{
 assert.equal(cargarLateral(k=>{assert.equal(k,LATERAL_KEY);return 'true';}),true);
 for(const v of [null,'false','{}','1','mal'])assert.equal(cargarLateral(()=>v),false);
 assert.equal(cargarLateral(()=>{throw Error('bloqueado');}),false);
});
