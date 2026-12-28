import type {EstadoHistorial} from './historial';
import {HORIZONTE,situacionProspectiva,informeIntacto} from './evaluacionProspectiva';
import type {RegistroProspectivo} from './evaluacionProspectiva';
export type EstadoMotor='sin-protocolo'|'recopilando'|'listo'|'cerrado'|'insuficiente'|'modificado'|'error';
export interface ResumenMotor{estado:EstadoMotor;mensaje:string;posiciones:number;total:number;deltaLog:number|null;deltaBrier:number|null}
export function resumirMotor(e:EstadoHistorial,r:RegistroProspectivo|null,error=false):ResumenMotor{
 const base={posiciones:0,total:HORIZONTE,deltaLog:null,deltaBrier:null};
 if(error)return {...base,estado:'error',mensaje:'No se pudo leer el protocolo local.'};
 if(!r)return {...base,estado:'sin-protocolo',mensaje:'Sin protocolo de evaluación nuevo.'};
 const s=situacionProspectiva(r.protocolo,e),datos={...base,posiciones:s.posiciones};
 if(!s.intacto||(r.informe&&!informeIntacto(r,e)))return {...datos,estado:'modificado',mensaje:'Historial modificado: informe no verificable.'};
 if(r.informe){
  if(!r.informe.metricas)return {...datos,estado:'insuficiente',mensaje:'Bloque cerrado con muestra insuficiente.'};
  return {...datos,estado:'cerrado',mensaje:'Bloque histórico nuevo evaluado.',deltaLog:r.informe.deltaLog,deltaBrier:r.informe.deltaBrier};
 }
 if(s.listo)return {...datos,estado:'listo',mensaje:'Bloque completo. Pendiente de evaluación.'};
 return {...datos,estado:'recopilando',mensaje:'Recopilando datos posteriores al corte.'};
}
