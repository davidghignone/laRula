import { detectarCambios } from './detectorCambios';
import type { MensajeCambio, SolicitudCambio } from './detectorCambios';
const contexto=self as unknown as {
  onmessage:((evento:MessageEvent<SolicitudCambio>)=>void)|null;
  postMessage:(mensaje:MensajeCambio)=>void;
};
contexto.onmessage=({data})=>{
  try{
    const resultado=detectarCambios(data.estado,data.config,(hechas,total)=>contexto.postMessage({tipo:'progreso',hechas,total}));
    contexto.postMessage({tipo:'resultado',resultado});
  }catch(e){contexto.postMessage({tipo:'error',mensaje:e instanceof Error?e.message:'No se pudo analizar el historial.'});}
};
