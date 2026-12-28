import {evaluarImportancia} from './aprendizajeExperimental';
import type {MensajeImportancia} from './aprendizajeExperimental';
import type {EstadoHistorial} from './historial';
import type {AlcanceDatos} from './ingenieriaVariables';
const contexto=self as unknown as {onmessage:((e:MessageEvent<{estado:EstadoHistorial;alcance:AlcanceDatos}>)=>void)|null;postMessage:(mensaje:MensajeImportancia)=>void};
contexto.onmessage=({data})=>{
 try{contexto.postMessage({tipo:'resultado',resultado:evaluarImportancia(data.estado,data.alcance,(hechas,total)=>contexto.postMessage({tipo:'progreso',hechas,total}))});}
 catch(e){contexto.postMessage({tipo:'error',mensaje:e instanceof Error?e.message:'No se pudo completar el análisis.'});}
};
