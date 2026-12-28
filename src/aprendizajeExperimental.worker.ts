import {evaluarAprendizaje} from './aprendizajeExperimental';
import type {MensajeML,SolicitudML} from './aprendizajeExperimental';
const contexto=self as unknown as {onmessage:((e:MessageEvent<SolicitudML>)=>void)|null;postMessage:(mensaje:MensajeML)=>void};
contexto.onmessage=({data})=>{
 try{contexto.postMessage({tipo:'resultado',resultado:evaluarAprendizaje(data.estado,data.config,(hechas,total)=>contexto.postMessage({tipo:'progreso',hechas,total}))});}
 catch(e){contexto.postMessage({tipo:'error',mensaje:e instanceof Error?e.message:'No se pudo completar el experimento.'});}
};
