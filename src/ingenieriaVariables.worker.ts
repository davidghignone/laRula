import {construirDataset} from './ingenieriaVariables';
import type {MensajeDatos,SolicitudDatos} from './ingenieriaVariables';
const contexto=self as unknown as {onmessage:((e:MessageEvent<SolicitudDatos>)=>void)|null;postMessage:(mensaje:MensajeDatos)=>void};
contexto.onmessage=({data})=>{
 try{contexto.postMessage({tipo:'resultado',resultado:construirDataset(data.estado,data.config)});}
 catch(e){contexto.postMessage({tipo:'error',mensaje:e instanceof Error?e.message:'No se pudo preparar el dataset.'});}
};
