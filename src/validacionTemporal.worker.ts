import {validarTemporalmente} from './validacionTemporal';
import type {MensajeValidacion,SolicitudValidacion} from './validacionTemporal';
const contexto=self as unknown as{onmessage:((e:MessageEvent<SolicitudValidacion>)=>void)|null;postMessage:(mensaje:MensajeValidacion)=>void};
contexto.onmessage=({data})=>{
 try{const resultado=validarTemporalmente(data.estado,data.config,(hechas,total)=>contexto.postMessage({tipo:'progreso',hechas,total}));contexto.postMessage({tipo:'resultado',resultado});}
 catch(e){contexto.postMessage({tipo:'error',mensaje:e instanceof Error?e.message:'No se pudo completar la validación.'});}
};
