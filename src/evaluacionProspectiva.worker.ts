import {congelarProtocolo,evaluarProspectiva} from './evaluacionProspectiva';
import type {SolicitudProspectiva,MensajeProspectiva} from './evaluacionProspectiva';
const ctx=self as unknown as {onmessage:((e:MessageEvent<SolicitudProspectiva>)=>void)|null;postMessage:(m:MensajeProspectiva)=>void};
ctx.onmessage=({data})=>{try{if(data.tipo==='congelar')ctx.postMessage({tipo:'congelado',protocolo:congelarProtocolo(data.estado,data.alcance)});else ctx.postMessage({tipo:'evaluado',informe:evaluarProspectiva(data.protocolo,data.estado)});}catch(e){ctx.postMessage({tipo:'error',mensaje:e instanceof Error?e.message:'Error de evaluación.'});}};
