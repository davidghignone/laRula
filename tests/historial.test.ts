import { NUMEROS_INICIALES } from '../src/ruletaDatos';
import { NUMEROS_PRUEBA } from './datosPrueba';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  agregarTirada, borrarTirada, cambiarSentidoProxima, cargarEstado, construirDesdeIniciales,
  corregirUltima, deshacerUltima, estadoVacio, exportarJSON, guardarEstado, importarJSON,
  invertirSentidos, LEGACY_KEY, omitirTirada, parsearNumeroManual, puedeDeshacer,
  STORAGE_KEY, validarEstado,
} from '../src/historial';
import { analizar, obtenerVecinos } from '../src/analisis';

function memoria() {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
}
const conNumeros = (...numeros: number[]) => numeros.reduce(agregarTirada, estadoVacio());

test('primera ejecución conserva los números iniciales configurados, incluso si están vacíos', () => {
  const { estado, error } = cargarEstado(memoria());
  assert.equal(error, null);
  assert.equal(estado.historial.length, NUMEROS_INICIALES.length);
  assert.deepEqual(estado.historial.map(t=>t.numero), [...NUMEROS_INICIALES].reverse());
  assert.equal(estado.siguienteSecuencia, NUMEROS_INICIALES.length);
  assert.equal(estado.sentidoProxima, 'horario');
  if(estado.historial.length) assert.equal(estado.historial.at(-1)?.sentido,'antihorario');
  for (let i = 1; i < estado.historial.length; i++) assert.notEqual(estado.historial[i].sentido, estado.historial[i - 1].sentido);
});

test('regresión fija de las 231 tiradas originales conserva extremos y alternancia', () => {
  const estado=construirDesdeIniciales(NUMEROS_PRUEBA);
  assert.equal(estado.historial.length,231);
  assert.equal(estado.historial[0].numero,16);
  assert.deepEqual(estado.historial.at(-1), { numero:20,sentido:'antihorario',secuencia:230 });
  assert.equal(estado.sentidoProxima,'horario');
  for (let i=1;i<estado.historial.length;i++) assert.notEqual(estado.historial[i].sentido,estado.historial[i-1].sentido);
});

test('borrar todo persiste vacío y no recarga los iniciales', () => {
  const storage = memoria();
  guardarEstado(storage, construirDesdeIniciales(NUMEROS_PRUEBA));
  guardarEstado(storage, estadoVacio('antihorario'));
  assert.deepEqual(cargarEstado(storage).estado, estadoVacio('antihorario'));
});

test('sentido manual se conserva tras recarga aunque no cambie el historial', () => {
  const storage = memoria();
  const estado = cambiarSentidoProxima(conNumeros(20, 14));
  guardarEstado(storage, estado);
  assert.deepEqual(cargarEstado(storage).estado, estado);
});

test('migración v1 conserva registros, orden y sentido; no elimina la copia anterior', () => {
  const storage = memoria();
  const datos = [{ numero: 20, sentido: 'horario' }, { numero: 0, sentido: 'antihorario' }];
  storage.setItem(LEGACY_KEY, JSON.stringify(datos));
  const { estado } = cargarEstado(storage);
  assert.deepEqual(estado.historial, datos.map((t, secuencia) => ({ ...t, secuencia })));
  assert.equal(estado.sentidoProxima, 'horario');
  guardarEstado(storage, estado);
  assert.equal(storage.getItem(LEGACY_KEY), JSON.stringify(datos));
  assert.deepEqual(cargarEstado(storage).estado, estado);
});

test('v1 vacío también se migra sin cargar la lista inicial', () => {
  const storage = memoria();
  storage.setItem(LEGACY_KEY, '[]');
  assert.deepEqual(cargarEstado(storage).estado, estadoVacio());
});

test('v2 tiene prioridad incluso si está vacío', () => {
  const storage = memoria();
  storage.setItem(LEGACY_KEY, '[{"numero":12,"sentido":"horario"}]');
  guardarEstado(storage, estadoVacio());
  assert.deepEqual(cargarEstado(storage).estado, estadoVacio());
});

test('JSON corrupto o almacenamiento inaccesible devuelve error sin modificar datos', () => {
  const storage = memoria();
  storage.setItem(STORAGE_KEY, '{mal');
  const carga = cargarEstado(storage);
  assert.ok(carga.error);
  assert.deepEqual(carga.estado, estadoVacio());
  assert.equal(storage.getItem(STORAGE_KEY), '{mal');
  assert.ok(cargarEstado({ getItem: () => { throw new Error('sin permiso'); } }).error);
});

test('guardar informa fallos de localStorage, no los silencia', () => {
  assert.throws(() => guardarEstado({ setItem: () => { throw new Error('cuota'); } }, estadoVacio()), /cuota/);
});

test('valida manualmente enteros 0-36 sin truncar decimales ni exponentes', () => {
  for (const entrada of ['', ' ', '-1', '37', '3.5', '1e1', '3abc', 'NaN', 'Infinity', '+3']) assert.equal(parsearNumeroManual(entrada), null);
  for (const n of [0, 1, 36]) assert.equal(parsearNumeroManual(String(n)), n);
  assert.throws(() => agregarTirada(estadoVacio(), 3.5));
  assert.throws(() => corregirUltima(conNumeros(1), 37));
});

test('importación rechaza número, sentido, esquema y secuencias inválidos', () => {
  const bueno = conNumeros(1, 2);
  for (const invalido of [
    null, {}, { version: 99 }, [{ numero: '1', sentido: 'horario' }],
    [{ numero: 37, sentido: 'horario' }], [{ numero: 0, sentido: 'otro' }],
    { ...bueno, sentidoProxima: 'otro' }, { ...bueno, siguienteSecuencia: 1 },
    { ...bueno, historial: [...bueno.historial].reverse() },
    { ...bueno, historial: [{ ...bueno.historial[0], secuencia: -1 }] },
    { ...bueno, historial: [{ ...bueno.historial[0], secuencia: 0.5 }] },
    { ...bueno, historial: [bueno.historial[0], bueno.historial[0]] },
  ]) assert.throws(() => validarEstado(invalido));
  assert.throws(() => importarJSON('no-json'));
  assert.deepEqual(bueno, conNumeros(1, 2));
});

test('añadir alterna la próxima dirección; corregir conserva posición y sentido', () => {
  const estado = conNumeros(20, 14);
  const corregido = corregirUltima(estado, 26);
  assert.equal(corregido.sentidoProxima, estado.sentidoProxima);
  assert.deepEqual(corregido.historial[1], { ...estado.historial[1], numero: 26 });
  assert.equal(estado.historial[1].numero, 14);
});

test('deshacer restaura la dirección de la tirada retirada y permite volver a ingresarla', () => {
  const estado = conNumeros(20, 14);
  const deshecho = deshacerUltima(estado);
  assert.equal(deshecho.sentidoProxima, estado.historial[1].sentido);
  assert.deepEqual(agregarTirada(deshecho, 14), estado);
});

test('invertir todo o una sola tirada nunca modifica el sentido próximo ni las secuencias', () => {
  const estado = conNumeros(20, 14);
  const ambos = invertirSentidos(estado);
  assert.equal(ambos.sentidoProxima, estado.sentidoProxima);
  assert.deepEqual(invertirSentidos(ambos), estado);
  const uno = invertirSentidos(estado, 1);
  assert.deepEqual(uno.historial[0], estado.historial[0]);
  assert.notEqual(uno.historial[1].sentido, estado.historial[1].sentido);
  assert.equal(uno.sentidoProxima, estado.sentidoProxima);
});

test('borrar una tirada intermedia no genera transiciones falsas', () => {
  const estado = conNumeros(20, 14, 26, 20);
  const borrado = borrarTirada(estado, 1);
  assert.deepEqual(borrado.historial.map(t => t.secuencia), [0, 2, 3]);
  assert.equal(analizar(borrado).postUltimo.get(26), undefined);
  assert.equal(borrado.siguienteSecuencia, 4);
});

test('transiciones reales se cuentan según el sentido de destino, incluidos vecinos', () => {
  const estado = conNumeros(20, 14, 1, 12, 20, 14, 20);
  // La próxima es antihoraria: 20→14 dos veces y vecino 1→12 una vez.
  const a = analizar(estado);
  assert.equal(a.postUltimo.get(14), 2);
  assert.equal(a.postVecinos.get(12), 1);
  assert.equal(analizar(cambiarSentidoProxima(estado)).postUltimo.size, 0);
});

test('hueco al final desactiva post-último y post-vecinos hasta un nuevo resultado', () => {
  const estado = conNumeros(20, 14, 20);
  const faltante = borrarTirada(estado, 2);
  assert.equal(analizar(faltante).ultimo, null);
  assert.equal(analizar(faltante).postUltimo.size, 0);
  assert.equal(analizar(faltante).postVecinos.size, 0);
  assert.equal(puedeDeshacer(faltante), false);
  assert.equal(deshacerUltima(faltante), faltante);
  assert.equal(corregirUltima(faltante, 0), faltante);
  const nuevo = agregarTirada(faltante, 20);
  assert.equal(analizar(nuevo).ultimo, 20);
  assert.equal(nuevo.historial.at(-1)?.secuencia, 3);
});

test('tirada perdida ocupa una posición y alterna dirección', () => {
  const estado = conNumeros(20);
  const omitida = omitirTirada(estado);
  assert.equal(omitida.siguienteSecuencia, 2);
  assert.equal(omitida.sentidoProxima, 'horario');
  assert.equal(analizar(omitida).ultimo, null);
  const siguiente = agregarTirada(omitida, 20);
  assert.equal(analizar(siguiente).postUltimo.size, 0);
});

test('dorados cuentan >=3 en las últimas 20 posiciones reales; huecos no expanden la ventana', () => {
  const estado = conNumeros(12, 12, 12, ...Array(17).fill(1));
  assert.equal(analizar(estado).doradosSet.has(12), true);
  const omitida = omitirTirada(estado);
  assert.equal(analizar(omitida).freq20.get(12), 2);
  assert.equal(analizar(omitida).doradosSet.has(12), false);
});

test('exportación/importación preservan huecos, próxima dirección y orden exactamente', () => {
  const estado = cambiarSentidoProxima(borrarTirada(omitirTirada(conNumeros(20, 1, 0)), 1));
  assert.deepEqual(importarJSON(exportarJSON(estado)), estado);
  assert.deepEqual(importarJSON(exportarJSON(estadoVacio('antihorario'))), estadoVacio('antihorario'));
});

test('vecinos europeos con continuidad circular y frecuencia histórica inicial sin cambios', () => {
  assert.deepEqual(obtenerVecinos(0).todos, [26, 3, 35, 32, 15, 19]);
  const a = analizar(construirDesdeIniciales(NUMEROS_PRUEBA));
  assert.equal(a.freqTotal.get(12), 13);
  assert.deepEqual([...a.postUltimo].sort((x,y) => x[0]-y[0]), [[14,3],[17,1],[26,1],[31,1],[35,1]]);
  assert.equal(a.calientes.length, 5);
  assert.equal(a.frios.length, 5);
  assert.equal(analizar(estadoVacio()).calientes.length, 0);
});
