import { NUMEROS_PRUEBA } from './datosPrueba';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agregarTirada, borrarTirada, construirDesdeIniciales, corregirUltima, deshacerUltima, estadoVacio, omitirTirada, guardarEstado, STORAGE_KEY } from '../src/historial';
import { analizar } from '../src/analisis';
import { cargarColeccion, guardarColeccion, importarDatos, exportarColeccion, sesionActiva, seleccionarSesion, nuevaSesion, editarSesion, eliminarSesion, modificarHistorial, registrarCambio, anularCambioPendiente, observarRebote, contextoEn, resumirSegmentos, crearColeccion, validarColeccion, SESIONES_KEY } from '../src/sesiones';
const con=(...ns:number[])=>ns.reduce(agregarTirada,estadoVacio());
const memoria=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};};
const agregar=(c:ReturnType<typeof crearColeccion>,n:number)=>modificarHistorial(c,e=>agregarTirada(e,n));
test('migración conserva exactamente el historial v2 y deja contexto sin registrar',()=>{
 const m=memoria();const e=construirDesdeIniciales(NUMEROS_PRUEBA);guardarEstado(m,e);const carga=cargarColeccion(m);
 assert.equal(carga.error,null);assert.deepEqual(sesionActiva(carga.coleccion).estado,e);
 assert.deepEqual(sesionActiva(carga.coleccion).cambios,[]);assert.deepEqual(contextoEn(sesionActiva(carga.coleccion)),{crupier:null,bola:null});
 guardarColeccion(m,carga.coleccion);assert.equal(m.getItem(STORAGE_KEY),JSON.stringify(e,null,2));
 assert.deepEqual(cargarColeccion(m).coleccion,carga.coleccion);
});
test('migración conserva historial vacío y próxima dirección elegida',()=>{
 const m=memoria();guardarEstado(m,estadoVacio('antihorario'));
 assert.deepEqual(sesionActiva(cargarColeccion(m).coleccion).estado,estadoVacio('antihorario'));
});
test('nueva sesión empieza vacía y no modifica sesión anterior',()=>{
 let c=crearColeccion(con(20,14));c=nuevaSesion(c,'Otra mesa','mesa A');
 assert.equal(sesionActiva(c).estado.historial.length,0);
 c=agregar(c,36);assert.deepEqual(c.sesiones[0].estado,con(20,14));
 assert.deepEqual(sesionActiva(seleccionarSesion(c,1)).estado,con(20,14));
});
test('los análisis no crean una transición entre sesiones',()=>{
 let c=crearColeccion(con(20,14,20));c=nuevaSesion(c,'B');c=agregar(c,14);
 assert.equal(analizar(sesionActiva(c).estado).postUltimo.size,0);
});
test('registro de cambio es efectivo solo desde próxima posición, no retroactivo',()=>{
 let c=crearColeccion(con(20,14));c=registrarCambio(c,'crupier');c=registrarCambio(c,'bola');
 assert.equal(contextoEn(sesionActiva(c),1).crupier,null);
 assert.equal(contextoEn(sesionActiva(c),2).crupier?.ordinal,1);
 assert.equal(contextoEn(sesionActiva(c),2).bola?.ordinal,1);
 c=agregar(c,36);assert.equal(contextoEn(sesionActiva(c),2).crupier?.ordinal,1);
});
test('registro duplicado en la misma posición no crea un turno duplicado',()=>{
 let c=crearColeccion();c=registrarCambio(c,'crupier');c=registrarCambio(c,'crupier');
 assert.equal(sesionActiva(c).cambios.length,1);c=agregar(c,5);c=registrarCambio(c,'crupier');
 assert.equal(contextoEn(sesionActiva(c)).crupier?.ordinal,2);
});
test('anular cambio pendiente no borra cambios históricos ni el otro tipo',()=>{
 let c=registrarCambio(crearColeccion(),'crupier');c=agregar(c,7);c=registrarCambio(c,'crupier');c=registrarCambio(c,'bola');
 c=anularCambioPendiente(c,'crupier');
 assert.equal(contextoEn(sesionActiva(c)).crupier?.ordinal,1);assert.equal(contextoEn(sesionActiva(c)).bola?.ordinal,1);
 assert.equal(sesionActiva(c).cambios.length,2);
});
test('segmentos separan límites de crupier y bola sin perder huecos ni resultados',()=>{
 let c=crearColeccion(con(20,14));c=registrarCambio(c,'crupier');c=agregar(c,26);c=modificarHistorial(c,omitirTirada);c=registrarCambio(c,'bola');c=agregar(c,36);
 const s=sesionActiva(c),r=resumirSegmentos(s);
 assert.deepEqual(r.map(x=>[x.inicio,x.fin,x.crupier,x.bola,x.n,x.huecos]),[[0,2,null,null,2,0],[2,4,1,null,1,1],[4,5,1,1,1,0]]);
 assert.equal(r.reduce((n,x)=>n+x.n,0),s.estado.historial.length);
});
test('rebote se vincula a posición concreta, reemplaza la anotación y se puede quitar',()=>{
 let c=crearColeccion(con(20,14));c=observarRebote(c,0,'alto');c=observarRebote(c,0,'bajo');
 assert.deepEqual(sesionActiva(c).observaciones,[{secuencia:0,rebote:'bajo'}]);
 c=observarRebote(c,0,null);assert.deepEqual(sesionActiva(c).observaciones,[]);
 c=observarRebote(c,10,'alto');assert.deepEqual(sesionActiva(c).observaciones,[]);
});
test('rebote no cambia señales ni resultados del motor',()=>{
 const c=crearColeccion(con(20,14,20));const antes=analizar(sesionActiva(c).estado);
 const d=observarRebote(registrarCambio(c,'bola'),1,'alto');
 assert.deepEqual(analizar(sesionActiva(d).estado),antes);
});
test('resumen de segmentos cuenta solo observaciones registradas',()=>{
 let c=crearColeccion(con(1,2,3,4));c=observarRebote(c,0,'alto');c=observarRebote(c,1,'bajo');
 const [r]=resumirSegmentos(sesionActiva(c));
 assert.equal(r.alto,1);assert.equal(r.bajo,1);assert.equal(r.medio,0);assert.equal(r.n-r.alto-r.bajo-r.medio,2);
});
test('corrección del número mantiene observación; borrar resultado quita observación y conserva hueco',()=>{
 let c=observarRebote(crearColeccion(con(1,2)),1,'alto');c=modificarHistorial(c,e=>corregirUltima(e,3));
 assert.equal(sesionActiva(c).observaciones.length,1);
 c=modificarHistorial(c,e=>borrarTirada(e,1));
 assert.equal(sesionActiva(c).observaciones.length,0);assert.equal(sesionActiva(c).estado.siguienteSecuencia,2);
});
test('deshacer limpia contexto posterior a la posición válida y anotación retirada',()=>{
 let c=registrarCambio(crearColeccion(con(1)),'bola');c=agregar(c,2);c=observarRebote(c,1,'alto');c=registrarCambio(c,'bola');
 c=modificarHistorial(c,deshacerUltima);
 assert.equal(sesionActiva(c).estado.siguienteSecuencia,1);assert.equal(sesionActiva(c).observaciones.length,0);
 assert.equal(sesionActiva(c).cambios.length,1);assert.equal(sesionActiva(c).cambios[0].desde,1);
 assert.deepEqual(validarColeccion(c),c);
});
test('reinicio explícito borra solo contexto de sesión activa, conserva demás sesiones',()=>{
 let c=registrarCambio(crearColeccion(con(1,2)),'bola');c=nuevaSesion(c,'B');c=agregar(c,3);c=observarRebote(c,0,'medio');c=registrarCambio(c,'crupier');
 c=modificarHistorial(c,()=>estadoVacio(),true);
 assert.equal(sesionActiva(c).cambios.length,0);assert.equal(sesionActiva(c).observaciones.length,0);assert.equal(c.sesiones[0].cambios.length,1);
});
test('colección completa ida y vuelta JSON y localStorage conserva sesión activa y contexto',()=>{
 let c=crearColeccion(con(1,2));c=registrarCambio(c,'crupier');c=nuevaSesion(c,'Mesa 2','B');c=registrarCambio(c,'bola');c=agregar(c,36);c=observarRebote(c,0,'alto');
 assert.deepEqual(importarDatos(exportarColeccion(c)),{tipo:'coleccion',coleccion:c});const m=memoria();guardarColeccion(m,c);assert.deepEqual(cargarColeccion(m).coleccion,c);
});
test('importar historial antiguo conserva su formato y permite una sesión adicional',()=>{
 const d=importarDatos(JSON.stringify(con(1,2)));assert.equal(d.tipo,'historial');
 if(d.tipo==='historial'){const c=nuevaSesion(crearColeccion(con(7)),'Importado','',d.estado);assert.deepEqual(c.sesiones[0].estado,con(7));assert.deepEqual(sesionActiva(c).estado,con(1,2));}
});
test('validador rechaza cambios fuera de rango, ids duplicados, rebotes en huecos y formato incorrecto',()=>{
 const c=crearColeccion(con(1,2));const s=c.sesiones[0];
 for(const valor of [{...c,activaId:20},{...c,sesiones:[s,s]},{...c,sesiones:[{...s,cambios:[{desde:3,tipo:'bola',ordinal:1}]}]},{...c,sesiones:[{...s,observaciones:[{secuencia:6,rebote:'alto'}]}]},{...c,sesiones:[{...s,cambios:[{desde:0,tipo:'bola',ordinal:2}]}]}])assert.throws(()=>validarColeccion(valor));
});
test('colección corrupta se reporta y no se sustituye por legado automáticamente',()=>{
 const m=memoria();guardarEstado(m,con(1,2));m.setItem(SESIONES_KEY,'{mal');
 const carga=cargarColeccion(m);assert.ok(carga.error);assert.equal(m.getItem(SESIONES_KEY),'{mal');
});
test('edición y eliminación de sesión no alteran datos de otras; no se elimina última sesión',()=>{
 let c=crearColeccion(con(1));c=nuevaSesion(c,'B');c=editarSesion(c,'Nueva B','Mesa 2');assert.equal(sesionActiva(c).mesa,'Mesa 2');
 c=eliminarSesion(c,2);assert.equal(c.activaId,1);assert.deepEqual(sesionActiva(c).estado,con(1));assert.equal(eliminarSesion(c,1),c);
});
