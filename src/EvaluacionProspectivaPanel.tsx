import {useEffect,useRef,useState} from 'react';
import type {EstadoHistorial} from './historial';
import {ALCANCES_DATOS} from './ingenieriaVariables';
import type {AlcanceDatos} from './ingenieriaVariables';
import {HORIZONTE,MIN_NUEVAS,claveProspectiva,leerRegistro,situacionProspectiva,informeIntacto} from './evaluacionProspectiva';
import type {RegistroProspectivo,SolicitudProspectiva,MensajeProspectiva} from './evaluacionProspectiva';
import {CANDIDATOS_ML} from './aprendizajeExperimental';
const fmt=(x:number|null)=>x===null?'—':x.toLocaleString('es-AR',{minimumFractionDigits:4,maximumFractionDigits:4});
export default function EvaluacionProspectivaPanel({estado,sesionId}:{estado:EstadoHistorial;sesionId:string}){
 const [alcance,setAlcance]=useState<AlcanceDatos>(2000),[registro,setRegistro]=useState<RegistroProspectivo|null>(null);
 const [ocupado,setOcupado]=useState(false),[error,setError]=useState(''),[cargado,setCargado]=useState(false);
 const ref=useRef<Worker|null>(null),clave=claveProspectiva(sesionId);
 useEffect(()=>{setRegistro(null);setCargado(false);setError('');try{setRegistro(leerRegistro(localStorage.getItem(clave)));setCargado(true);}catch(e){setError(e instanceof Error?e.message:'No se pudo leer el protocolo.');}},[clave]);
 useEffect(()=>{setOcupado(false);return()=>{ref.current?.terminate();ref.current=null;};},[estado,clave]);
 const guardar=(r:RegistroProspectivo)=>{localStorage.setItem(clave,JSON.stringify(r));setRegistro(r);window.dispatchEvent(new Event("larula-protocolo-cambio"));};
 const iniciar=(solicitud:SolicitudProspectiva)=>{
  if(ref.current||!cargado)return;setError('');
  try{
   const w=new Worker(new URL('./evaluacionProspectiva.worker.ts',import.meta.url),{type:'module'});ref.current=w;setOcupado(true);
   const terminar=()=>{w.terminate();ref.current=null;setOcupado(false);};
   w.onmessage=(e:MessageEvent<MensajeProspectiva>)=>{if(ref.current!==w)return;try{
    if(e.data.tipo==='congelado')guardar({protocolo:e.data.protocolo,informe:null});
    else if(e.data.tipo==='evaluado'&&registro)guardar({...registro,informe:e.data.informe});
    else if(e.data.tipo==='error')setError(e.data.mensaje);
   }catch(e){setError(e instanceof Error?e.message:'No se pudo guardar el protocolo.');}finally{terminar();}};
   w.onerror=()=>{if(ref.current!==w)return;setError('Error del proceso en segundo plano.');terminar();};w.postMessage(solicitud);
  }catch(e){ref.current?.terminate();ref.current=null;setOcupado(false);setError(e instanceof Error?e.message:'Error al iniciar.');}
 };
 const s=registro?situacionProspectiva(registro.protocolo,estado):null;
 const valido=registro?informeIntacto(registro,estado):false;
 const informe=valido?registro?.informe:null;
 const exportar=()=>{if(!registro)return;const blob=new Blob([JSON.stringify(registro,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='larula-protocolo-'+registro.protocolo.creado.replace(/[:.]/g,'-')+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 return <section className="rounded-2xl border border-gray-800 bg-gray-900 p-3 sm:p-4 min-w-0">
  <h3 className="font-semibold">Evaluación con datos nuevos</h3><p className="text-xs text-slate-400 mt-1">Congelar un protocolo y evaluar las siguientes 500 posiciones una sola vez, después de completar el bloque.</p>
  {!registro&&<div className="flex flex-wrap items-center gap-2 mt-3"><select aria-label="Alcance de entrenamiento" className="bg-slate-950 border border-slate-700 rounded p-1 text-xs" value={alcance} disabled={ocupado} onChange={e=>setAlcance(Number(e.target.value) as AlcanceDatos)}>{ALCANCES_DATOS.map(n=><option key={n} value={n}>{n} posiciones</option>)}</select><button type="button" disabled={!cargado||ocupado} onClick={()=>iniciar({tipo:'congelar',estado,alcance})} className="rounded bg-sky-800 px-3 py-2 text-xs disabled:opacity-40">Congelar protocolo</button></div>}
  {registro&&s&&<>
   <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
    {([['Modelo congelado',CANDIDATOS_ML.find(c=>c.id===registro.protocolo.modelo)?.nombre??'—'],['Corte',registro.protocolo.fijo.siguienteSecuencia],['Posiciones nuevas',s.posiciones+' / '+HORIZONTE],['Conocidas nuevas',s.conocidas]] as const).map(([k,v])=><div key={k} className="rounded border border-slate-800 bg-slate-950/60 p-2"><div className="text-[11px] text-slate-400">{k}</div><strong className="text-sm">{v}</strong></div>)}
   </div>
   <progress className="block w-full h-2 mt-3 accent-sky-400" value={s.posiciones} max={HORIZONTE}/>
   {!s.intacto?<p className="text-xs text-amber-300 mt-2">El historial de referencia cambió. No se admite la evaluación.</p>:registro.informe&&!valido?<p className="text-xs text-amber-300 mt-2">El bloque evaluado cambió; se ocultan sus métricas.</p>:!s.listo?<p className="text-xs text-slate-400 mt-2">Faltan {HORIZONTE-s.posiciones} posiciones. No se muestran métricas parciales.</p>:!registro.informe?<button type="button" disabled={ocupado} onClick={()=>iniciar({tipo:'evaluar',estado,protocolo:registro.protocolo})} className="mt-3 rounded bg-sky-800 px-3 py-2 text-xs disabled:opacity-40">Evaluar bloque reservado</button>:null}
   {informe&&<div className="mt-3 border border-slate-800 rounded p-3"><h4 className="text-sm font-semibold">Informe cerrado</h4><p className="text-xs text-slate-400">{informe.conocidas} conocidos · {informe.excluidas} excluidos · mínimo {MIN_NUEVAS}</p>{informe.metricas?<div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">{([['Log-loss',informe.metricas.logLoss],['Brier',informe.metricas.brier],['Δ log-loss',informe.deltaLog],['Δ Brier',informe.deltaBrier]] as const).map(([k,v])=><div key={k}><div className="text-xs text-slate-400">{k}</div><strong className="font-mono">{fmt(v)}</strong></div>)}</div>:<p className="text-xs text-amber-300 mt-2">Muestra insuficiente. Informe sin métricas.</p>}</div>}
   <div className="flex flex-wrap gap-2 mt-3"><button type="button" onClick={exportar} className="rounded border border-slate-700 px-2 py-1 text-xs">Exportar protocolo / informe</button><button type="button" disabled={ocupado} className="rounded border border-slate-700 text-xs px-2 py-1" onClick={()=>{if(window.confirm('¿Descartar el protocolo de esta sesión? Exportá una copia antes. Reiniciarlo no hace inéditos los datos ya observados.'))try{localStorage.removeItem(clave);setRegistro(null);setError('');window.dispatchEvent(new Event("larula-protocolo-cambio"));}catch{setError('No se pudo eliminar.');}}}>Descartar protocolo</button></div>
  </>}
  {ocupado&&<div className="flex gap-2 items-center mt-2 text-xs" role="status">Procesando en segundo plano… <button type="button" className="border border-slate-700 rounded px-2 py-1" onClick={()=>{ref.current?.terminate();ref.current=null;setOcupado(false);}}>Cancelar</button></div>}
  {error&&<p className="text-xs text-amber-300 mt-2" role="status">{error}</p>}
  {!cargado&&error&&<p className="text-xs text-slate-400 mt-1">No se sobrescribe automáticamente un registro que no pudo leerse.</p>}
  <details className="mt-3 text-xs text-slate-400"><summary>Protocolo y límites</summary><p className="mt-2">Se preserva el tramo histórico relevante y el candidato seleccionado mediante validación v2.6. No se reentrena con el bloque nuevo: se reconstruye el modelo determinista del entrenamiento congelado. Se evalúan exactamente las primeras 500 posiciones posteriores, con mínimo 100 filas elegibles. Se guarda por sesión en este navegador. Un resultado cerrado no se recalcula al añadir más tiradas. No hay garantía criptográfica de inmutabilidad, ni prueba de significación; el usuario debe registrar datos realmente nuevos sin selección retrospectiva.</p></details>
 </section>;
}
