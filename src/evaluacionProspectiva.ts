import type {EstadoHistorial,Tirada} from './historial';
import {validarEstado} from './historial';
import {ALCANCES_DATOS,construirDataset,MAX_ANTECEDENTES} from './ingenieriaVariables';
import type {AlcanceDatos} from './ingenieriaVariables';
import {evaluarAprendizaje,medirModeloCongelado,CANDIDATOS_ML,CALENTAMIENTO_ML} from './aprendizajeExperimental';
import type {ModeloML,MetricasML} from './aprendizajeExperimental';
import {LOG_UNIFORME,BRIER_UNIFORME} from './validacionTemporal';
export const HORIZONTE=500,MIN_NUEVAS=100;
export const PROTOCOLO_VERSION=1;
export interface ProtocoloProspectivo{version:1;creado:string;alcance:AlcanceDatos;modelo:ModeloML;fijo:EstadoHistorial}
export interface InformeProspectivo{posiciones:number;conocidas:number;excluidas:number;metricas:MetricasML|null;deltaLog:number|null;deltaBrier:number|null;bloque:Tirada[]}
export interface RegistroProspectivo{protocolo:ProtocoloProspectivo;informe:InformeProspectivo|null}
export const claveProspectiva=(sesion:string)=>'larula_prospectivo_v1_'+encodeURIComponent(sesion);
const mismos=(a:readonly Tirada[],b:readonly Tirada[])=>a.length===b.length&&a.every((x,i)=>x.secuencia===b[i].secuencia&&x.numero===b[i].numero&&x.sentido===b[i].sentido);
const tramo=(e:EstadoHistorial,a:number,b:number)=>e.historial.filter(t=>t.secuencia>=a&&t.secuencia<b);
const inicioFijo=(p:ProtocoloProspectivo)=>Math.max(0,p.fijo.siguienteSecuencia-p.alcance-MAX_ANTECEDENTES);
export function congelarProtocolo(e:EstadoHistorial,alcance:AlcanceDatos,fecha=new Date()):ProtocoloProspectivo{
 if(!ALCANCES_DATOS.includes(alcance)||e.siguienteSecuencia>Number.MAX_SAFE_INTEGER-HORIZONTE-1)throw Error('Alcance o secuencia inválidos.');
 const fijo=validarEstado({...e,historial:tramo(e,Math.max(0,e.siguienteSecuencia-alcance-MAX_ANTECEDENTES),e.siguienteSecuencia)});
 const r=evaluarAprendizaje(fijo,{alcance});
 if(!r.suficiente||!r.seleccion)throw Error('Muestra histórica insuficiente para congelar el protocolo.');
 return {version:1,creado:fecha.toISOString(),alcance,modelo:r.seleccion,fijo};
}
export function situacionProspectiva(p:ProtocoloProspectivo,e:EstadoHistorial){
 const corte=p.fijo.siguienteSecuencia,fin=corte+HORIZONTE;
 const intacto=e.siguienteSecuencia>=corte&&mismos(p.fijo.historial,tramo(e,inicioFijo(p),corte));
 const posiciones=intacto?Math.min(HORIZONTE,e.siguienteSecuencia-corte):0;
 return {intacto,posiciones,fin,conocidas:intacto?tramo(e,corte,Math.min(fin,e.siguienteSecuencia)).length:0,listo:intacto&&posiciones===HORIZONTE};
}
export function evaluarProspectiva(p:ProtocoloProspectivo,e:EstadoHistorial):InformeProspectivo{
 const s=situacionProspectiva(p,e);if(!s.listo)throw Error('El bloque fijo no está completo o el historial anterior cambió.');
 const corte=p.fijo.siguienteSecuencia,bloque=tramo(e,corte,s.fin);
 const contexto:EstadoHistorial={...e,siguienteSecuencia:s.fin,historial:tramo(e,Math.max(0,corte-MAX_ANTECEDENTES),s.fin)};
 const filas=construirDataset(contexto,{alcance:500,minimoPrevias:CALENTAMIENTO_ML}).filas;
 const base={posiciones:HORIZONTE,conocidas:bloque.length,excluidas:bloque.length-filas.length,bloque:bloque.map(t=>({...t}))};
 if(filas.length<MIN_NUEVAS)return {...base,metricas:null,deltaLog:null,deltaBrier:null};
 const metricas=medirModeloCongelado(p.fijo,p.alcance,p.modelo,filas);
 return {...base,metricas,deltaLog:LOG_UNIFORME-metricas.logLoss,deltaBrier:BRIER_UNIFORME-metricas.brier};
}
export function informeIntacto(r:RegistroProspectivo,e:EstadoHistorial){
 return !!r.informe&&situacionProspectiva(r.protocolo,e).listo&&mismos(r.informe.bloque,tramo(e,r.protocolo.fijo.siguienteSecuencia,r.protocolo.fijo.siguienteSecuencia+HORIZONTE));
}
/** Lectura estricta de estructura local. No autentica ni certifica datos editados externamente. */
export function leerRegistro(texto:string|null):RegistroProspectivo|null{
 if(texto===null)return null;
 const v=JSON.parse(texto) as RegistroProspectivo,p=v?.protocolo;
 if(!p||p.version!==1||!ALCANCES_DATOS.includes(p.alcance)||!CANDIDATOS_ML.some(c=>c.id===p.modelo)||typeof p.creado!=='string'||!Number.isFinite(Date.parse(p.creado)))throw Error('Protocolo inválido.');
 p.fijo=validarEstado(p.fijo);
 if(p.fijo.siguienteSecuencia>Number.MAX_SAFE_INTEGER-HORIZONTE-1||p.fijo.historial.some(t=>t.secuencia<inicioFijo(p)))throw Error('Corte del protocolo inválido.');
 const i=v.informe;
 if(i!==null){
  if(!i||!Array.isArray(i.bloque)||i.posiciones!==HORIZONTE||i.conocidas!==i.bloque.length||!Number.isInteger(i.excluidas)||i.excluidas<0||i.excluidas>i.conocidas)throw Error('Informe inválido.');
  const valido=validarEstado({...p.fijo,siguienteSecuencia:p.fijo.siguienteSecuencia+HORIZONTE,historial:i.bloque});
  if(valido.historial.some(t=>t.secuencia<p.fijo.siguienteSecuencia))throw Error('Bloque fuera de rango.');
  const n=i.conocidas-i.excluidas;
  if(n<MIN_NUEVAS){if(i.metricas!==null||i.deltaLog!==null||i.deltaBrier!==null)throw Error('Informe insuficiente inválido.');}
  else if(!i.metricas||i.metricas.n!==n||!Number.isFinite(i.metricas.logLoss)||i.metricas.logLoss<0||!Number.isFinite(i.metricas.brier)||i.metricas.brier<0||i.metricas.brier>2||i.deltaLog!==LOG_UNIFORME-i.metricas.logLoss||i.deltaBrier!==BRIER_UNIFORME-i.metricas.brier)throw Error('Métricas inválidas.');
 }
 return v;
}
export type SolicitudProspectiva={tipo:'congelar';estado:EstadoHistorial;alcance:AlcanceDatos}|{tipo:'evaluar';estado:EstadoHistorial;protocolo:ProtocoloProspectivo};
export type MensajeProspectiva={tipo:'congelado';protocolo:ProtocoloProspectivo}|{tipo:'evaluado';informe:InformeProspectivo}|{tipo:'error';mensaje:string};
