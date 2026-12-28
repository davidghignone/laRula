import {useEffect,useRef,useState} from 'react';
import type {EstadoHistorial} from './historial';
import {ALCANCES_DATOS} from './ingenieriaVariables';
import type {AlcanceDatos} from './ingenieriaVariables';
import type {MensajeImportancia,ResultadoImportancia} from './aprendizajeExperimental';
const fmt=(x:number)=>x.toLocaleString('es-AR',{minimumFractionDigits:4,maximumFractionDigits:4});
export default function ImportanciaVariablesPanel({estado}:{estado:EstadoHistorial}){
 const [alcance,setAlcance]=useState<AlcanceDatos>(2000),[resultado,setResultado]=useState<{estado:EstadoHistorial;alcance:AlcanceDatos;datos:ResultadoImportancia}|null>(null);
 const [ocupado,setOcupado]=useState(false),[progreso,setProgreso]=useState({hechas:0,total:1}),[error,setError]=useState('');
 const ref=useRef<Worker|null>(null);
 const r=resultado?.estado===estado&&resultado.alcance===alcance?resultado.datos:null;
 useEffect(()=>{setResultado(null);setOcupado(false);setError('');setProgreso({hechas:0,total:1});return()=>{ref.current?.terminate();ref.current=null;};},[estado,alcance]);
 const iniciar=()=>{
  if(ref.current)return;setResultado(null);setError('');setProgreso({hechas:0,total:1});
  try{
   const w=new Worker(new URL('./importanciaVariables.worker.ts',import.meta.url),{type:'module'});ref.current=w;setOcupado(true);
   const terminar=()=>{w.terminate();ref.current=null;setOcupado(false);};
   w.onmessage=(e:MessageEvent<MensajeImportancia>)=>{if(ref.current!==w)return;if(e.data.tipo==='progreso')setProgreso(e.data);else{if(e.data.tipo==='resultado')setResultado({estado,alcance,datos:e.data.resultado});else setError(e.data.mensaje);terminar();}};
   w.onerror=()=>{if(ref.current!==w)return;setError('Error del proceso en segundo plano.');terminar();};w.postMessage({estado,alcance});
  }catch(e){ref.current?.terminate();ref.current=null;setOcupado(false);setError(e instanceof Error?e.message:'Error al iniciar.');}
 };
 return <section className="rounded-2xl border border-gray-800 bg-gray-900 p-3 sm:p-4 min-w-0">
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Importancia de variables</h3><p className="text-xs text-slate-400">Ablación por grupo: diferencia de pérdida al retirar un grupo y volver a entrenar.</p></div><label className="text-xs">Alcance <select disabled={ocupado} value={alcance} onChange={e=>setAlcance(Number(e.target.value) as AlcanceDatos)} className="bg-slate-950 rounded border border-slate-700 p-1">{ALCANCES_DATOS.map(n=><option key={n} value={n}>{n} posiciones</option>)}</select></label></div>
  <div className="flex items-center gap-2 mt-3"><button type="button" disabled={ocupado} onClick={iniciar} className="rounded bg-sky-800 px-3 py-2 text-xs disabled:opacity-40">Analizar grupos</button>{ocupado&&<button type="button" onClick={()=>{ref.current?.terminate();ref.current=null;setOcupado(false);setError('Análisis cancelado.');}} className="rounded border border-slate-700 px-2 py-2 text-xs">Cancelar</button>}</div>
  {ocupado&&<div className="text-xs mt-2" role="status">Procesando {progreso.hechas}/{progreso.total}<progress className="block w-full h-2 mt-1 accent-sky-400" value={progreso.hechas} max={progreso.total}/></div>}
  {error&&<p className="mt-2 text-xs text-amber-300" role="status">{error}</p>}
  {r&&<><p className="text-xs text-slate-400 mt-3">{r.entrenamiento} filas de entrenamiento · {r.validacion} de validación</p>{!r.suficiente?<p className="text-sm text-amber-300 mt-2">Muestra insuficiente (mínimo 150 / 40).</p>:<>
   <p className="text-sm mt-2">Modelo completo: log-loss {fmt(r.completa!.logLoss)} · Brier {fmt(r.completa!.brier)}</p>
   <div className="overflow-x-auto mt-2"><table className="w-full text-xs whitespace-nowrap tabular-nums text-right"><thead className="text-slate-400"><tr>{['Grupo','Variables','Log-loss sin grupo','Δ log-loss','Δ Brier'].map(t=><th className="p-2 first:text-left" key={t}>{t}</th>)}</tr></thead><tbody>{[...r.grupos].sort((a,b)=>b.deltaLog-a.deltaLog).map(g=><tr key={g.grupo} className="border-t border-slate-800"><th scope="row" className="p-2 text-left">{g.grupo}</th><td className="p-2">{g.variables}</td><td className="p-2">{fmt(g.sinGrupo.logLoss)}</td><td className="p-2">{g.deltaLog>0?'+':''}{fmt(g.deltaLog)}</td><td className="p-2">{g.deltaBrier>0?'+':''}{fmt(g.deltaBrier)}</td></tr>)}</tbody></table></div>
   <p className="text-xs text-slate-400 mt-2">Δ positivo: retirar el grupo empeoró la pérdida en esta validación. Δ negativo: mejoró al retirarlo. No significa causalidad ni capacidad de generalizar.</p>
  </>}</>}
  <details className="mt-3 text-xs text-slate-400"><summary>Protocolo y límites</summary><p className="mt-2">Softmax A fijo (L2 0,1, 40 épocas), modelo completo y ocho ablaciones. Se vuelven a ajustar preprocesador y pesos solo en entrenamiento. Todos se comparan sobre las mismas filas de validación. No se consulta la prueba reservada, no se seleccionan variables automáticamente ni se calculan p-valores. Los grupos correlacionados pueden sustituirse; las diferencias no son efectos causales.</p></details>
 </section>;
}
