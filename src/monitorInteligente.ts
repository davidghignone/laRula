import type {EstadoHistorial} from './historial';
import {resumirVentana,distanciaDistribuciones} from './ventanasTemporales';
import {entropiaShannon} from './entropia';

export const VENTANA_MONITOR=100;
export const MIN_MONITOR=30;
export const PREF_MONITOR='larula_monitor_plegado_v1';
export type CalidadMonitor='vacio'|'insuficiente'|'huecos'|'completo';
/** Resumen descriptivo. No calcula la próxima bola, no ordena números
 * por posibilidad de salir y no convierte diferencias en alarmas predictivas. */
export function calcularMonitor(estado:EstadoHistorial){
 const fin=estado.siguienteSecuencia,inicio=Math.max(0,fin-VENTANA_MONITOR);
 // Limitar el historial una vez, luego reutilizar el analizador previo.
 const tramo:EstadoHistorial={...estado,historial:estado.historial.filter(t=>t.secuencia>=inicio&&t.secuencia<fin)};
 const s=resumirVentana(tramo,inicio,fin);
 const calidad:CalidadMonitor=s.conocidas===0?'vacio':s.conocidas<MIN_MONITOR?'insuficiente':s.huecos?'huecos':'completo';
 const intervalos=s.perfiles.reduce((n,p)=>n+p.recurrencia.n,0);
 const inciertos=s.perfiles.reduce((n,p)=>n+p.inciertos,0);
 const repetidas=s.matriz.reduce((n,f)=>n+f.filter(c=>c>=3).length,0);
 const distintos=s.perfiles.filter(p=>p.conteo>0).length;
 const entropia=entropiaShannon(s.perfiles.map(p=>p.conteo));
 const ultimoConocido=fin>0&&tramo.historial[tramo.historial.length-1]?.secuencia===fin-1;
 // Dos bloques no solapados y completos de 50. Si falta una posición
 // se oculta la variación en lugar de comparar muestras incompletas.
 let cambioNumeros:number|null=null,cambioSectores:number|null=null;
 if(s.posiciones===100&&s.huecos===0){
  const a=resumirVentana(tramo,inicio,inicio+50),b=resumirVentana(tramo,inicio+50,fin);
  cambioNumeros=distanciaDistribuciones(a.perfiles.map(p=>p.frecuencia),b.perfiles.map(p=>p.frecuencia));
  cambioSectores=distanciaDistribuciones(a.sectores.map(p=>p.frecuencia),b.sectores.map(p=>p.frecuencia));
 }
 return {total:estado.historial.length,posiciones:s.posiciones,conocidas:s.conocidas,huecos:s.huecos,calidad,
  ultimoConocido,intervalos,inciertos,pares:s.pares,repetidas,distintos,entropia,sectores:s.sectores.map(p=>p.conteo),
  cambioNumeros,cambioSectores};
}
export function cargarPlegado(almacen:{getItem(k:string):string|null}):boolean{
 try{return almacen.getItem(PREF_MONITOR)==='1';}catch{return false;}
}
export function guardarPlegado(almacen:{setItem(k:string,v:string):void},plegado:boolean):boolean{
 try{almacen.setItem(PREF_MONITOR,plegado?'1':'0');return true;}catch{return false;}
}
