import {analizarEntropia} from './entropia';
import type {MensajeEntropia,SolicitudEntropia} from './entropia';
const contexto=self as unknown as {onmessage:((evento:MessageEvent<SolicitudEntropia>)=>void)|null;postMessage:(mensaje:MensajeEntropia)=>void};
contexto.onmessage=({data})=>{
 try{const resultado=analizarEntropia(data.estado,data.config,(hechas,total)=>contexto.postMessage({tipo:'progreso',hechas,total}));contexto.postMessage({tipo:'resultado',resultado});}
 catch(e){contexto.postMessage({tipo:'error',mensaje:e instanceof Error?e.message:'No se pudo analizar la entropía.'});}
};
