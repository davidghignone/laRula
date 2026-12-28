import {useEffect,useRef,useState} from 'react';
import type {EstadoHistorial} from './historial';
import {ALCANCES_DATOS,MINIMOS_DATOS,CONFIG_DATOS,COLUMNAS_VARIABLES,datasetCSV,datasetJSON,nombreDataset} from './ingenieriaVariables';
import type {AlcanceDatos,MinimoDatos,DatasetDatos,MensajeDatos,VariableId} from './ingenieriaVariables';
const panel='rounded-2xl border border-gray-800 bg-gray-900 p-3 sm:p-4 min-w-0';
const control='rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100';
const fmt=(x:number|null)=>x===null?'—':x.toLocaleString('es-AR',{maximumFractionDigits:3});
const grupos=[...new Set(COLUMNAS_VARIABLES.map(c=>c.grupo))];

export default function IngenieriaVariablesPanel({estado}:{estado:EstadoHistorial}){
 const [alcance,setAlcance]=useState<AlcanceDatos>(CONFIG_DATOS.alcance),[minimo,setMinimo]=useState<MinimoDatos>(CONFIG_DATOS.minimoPrevias);
 const [resultado,setResultado]=useState<{estado:EstadoHistorial;alcance:AlcanceDatos;minimo:MinimoDatos;datos:DatasetDatos}|null>(null);
 const [ejecutando,setEjecutando]=useState(false),[error,setError]=useState('');
 const [grupo,setGrupo]=useState<typeof grupos[number]>('Muestra');
 const [verCalidad,setVerCalidad]=useState(false);
 const workerRef=useRef<Worker|null>(null);
 const r=resultado?.estado===estado&&resultado.alcance===alcance&&resultado.minimo===minimo?resultado.datos:null;
 useEffect(()=>{
  setResultado(null);setEjecutando(false);setError('');
  return()=>{workerRef.current?.terminate();workerRef.current=null;};
 },[estado,alcance,minimo]);
 const generar=()=>{
  if(workerRef.current)return;
  setError('');setResultado(null);
  try{
   const worker=new Worker(new URL('./ingenieriaVariables.worker.ts',import.meta.url),{type:'module'});
   workerRef.current=worker;setEjecutando(true);
   const terminar=()=>{worker.terminate();if(workerRef.current===worker)workerRef.current=null;setEjecutando(false);};
   worker.onmessage=(e:MessageEvent<MensajeDatos>)=>{
    if(workerRef.current!==worker)return;
    if(e.data.tipo==='resultado')setResultado({estado,alcance,minimo,datos:e.data.resultado});else setError(e.data.mensaje);
    terminar();
   };
   worker.onerror=()=>{if(workerRef.current!==worker)return;setError('No se pudo preparar el dataset en segundo plano.');terminar();};
   worker.postMessage({estado,config:{alcance,minimoPrevias:minimo}});
  }catch(e){workerRef.current?.terminate();workerRef.current=null;setEjecutando(false);setError(e instanceof Error?e.message:'No se pudo iniciar.');}
 };
 const cancelar=()=>{workerRef.current?.terminate();workerRef.current=null;setEjecutando(false);setError('Generación cancelada.');};
 const descargar=(tipo:'csv'|'json')=>{
  if(!r||!r.filas.length)return;
  const blob=new Blob([tipo==='csv'?datasetCSV(r):datasetJSON(r)],{type:tipo==='csv'?'text/csv;charset=utf-8':'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=nombreDataset(tipo);document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const visibles=COLUMNAS_VARIABLES.filter(c=>c.grupo===grupo);
 const faltantes=r?.calidad.reduce((s,c)=>s+c.faltantes,0)??0;
 const calidad=(id:VariableId)=>r?.calidad.find(c=>c.id===id)?.faltantes??0;
 return <section className={panel}>
  <div className="flex flex-wrap items-start justify-between gap-2">
   <div><h3 className="font-semibold">Ingeniería de características</h3><p className="text-xs text-slate-400 mt-1">Dataset retrospectivo: 29 variables calculadas antes de cada resultado histórico. Sin datos de la tirada objetivo en sus características.</p></div>
   <div className="flex flex-wrap gap-2">
    <label className="text-xs text-slate-400">Objetivos <select className={control} disabled={ejecutando} value={alcance} onChange={e=>setAlcance(Number(e.target.value) as AlcanceDatos)}>{ALCANCES_DATOS.map(n=><option key={n} value={n}>Últ. {n} posiciones</option>)}</select></label>
    <label className="text-xs text-slate-400">Antecedentes mínimos <select className={control} disabled={ejecutando} value={minimo} onChange={e=>setMinimo(Number(e.target.value) as MinimoDatos)}>{MINIMOS_DATOS.map(n=><option key={n} value={n}>{n} conocidos</option>)}</select></label>
   </div>
  </div>
  <div className="flex flex-wrap gap-2 mt-3 items-center">
   <button type="button" className="rounded-lg bg-sky-800 hover:bg-sky-700 px-3 py-2 text-xs font-semibold disabled:opacity-40" onClick={generar} disabled={ejecutando}>Generar dataset</button>
   {ejecutando&&<><button type="button" className={control} onClick={cancelar}>Cancelar</button><span className="text-xs text-slate-400" role="status">Preparando datos…</span></>}
   <button type="button" className={control+' disabled:opacity-40'} disabled={!r?.filas.length} onClick={()=>descargar('csv')}>Exportar dataset CSV</button>
   <button type="button" className={control+' disabled:opacity-40'} disabled={!r?.filas.length} onClick={()=>descargar('json')}>Exportar dataset JSON</button>
  </div>
  {error&&<p className="text-xs text-amber-300 mt-2" role="status">{error}</p>}
  {r&&<>
   <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-3">
    {([['Filas generadas',r.filas.length],['Variables',COLUMNAS_VARIABLES.length],['Objetivos sin resultado',r.huecos],['Excluidas por calentamiento',r.excluidas]] as const).map(([k,v])=><div className="rounded-lg bg-slate-950/60 border border-slate-800 p-3" key={k}><div className="text-[11px] text-slate-400">{k}</div><div className="text-xl font-semibold tabular-nums">{v}</div></div>)}
   </div>
   <p className="text-xs text-slate-400 mt-2">{r.posiciones? `Objetivos #${r.inicio+1}–#${r.fin}` : "Sin posiciones"} · {r.conocidas} conocidos · {faltantes} valores ausentes de {r.filas.length*COLUMNAS_VARIABLES.length} celdas de variables.</p>
   <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
    {([['Entrenamiento',r.particiones.entrenamiento],['Validación',r.particiones.validacion],['Prueba',r.particiones.prueba]] as const).map(([k,v])=><div key={k} className="rounded bg-slate-950/60 p-2"><div className="text-slate-400">{k}</div><strong>{v} filas</strong></div>)}
   </div>
   <div className="flex flex-wrap gap-2 items-center justify-between mt-4"><h4 className="text-sm font-medium">Vista previa · últimas cinco filas históricas del dataset</h4>
    <select className={control} aria-label="Grupo de variables" value={grupo} onChange={e=>setGrupo(e.target.value as typeof grupo)}>{grupos.map(g=><option key={g} value={g}>{g}</option>)}</select>
   </div>
   {!r.filas.length?<p className="mt-2 text-xs text-slate-400">No hay objetivos con suficientes antecedentes.</p>:<div className="overflow-x-auto mt-2"><table className="w-full text-xs text-right tabular-nums whitespace-nowrap"><thead className="text-slate-400"><tr><th className="p-2">Posición</th><th className="p-2">Partición</th>{visibles.map(c=><th key={c.id} className="p-2" title={c.descripcion}>{c.id}</th>)}<th className="p-2">Etiqueta observada</th></tr></thead><tbody>
    {r.filas.slice(-5).map(f=><tr className="border-t border-slate-800" key={f.secuencia}><td className="p-2">{f.secuencia+1}</td><td className="p-2">{f.particion}</td>{visibles.map(c=><td className="p-2" key={c.id}>{fmt(f.variables[c.id])}</td>)}<td className="p-2">{f.etiqueta}</td></tr>)}
   </tbody></table></div>}
   <button type="button" className="mt-4 text-sm text-sky-200 font-medium" aria-expanded={verCalidad} onClick={()=>setVerCalidad(v=>!v)}>{verCalidad?'▾':'▸'} Diccionario y calidad de variables</button>
   {verCalidad&&<div className="overflow-x-auto mt-2"><table className="w-full text-xs"><thead className="text-slate-400 text-left"><tr><th className="p-2">Variable</th><th className="p-2">Descripción</th><th className="p-2 text-right">Ausentes</th></tr></thead><tbody>
    {COLUMNAS_VARIABLES.map(c=><tr className="border-t border-slate-800" key={c.id}><th className="p-2 text-left font-mono font-medium" scope="row">{c.id}</th><td className="p-2">{c.descripcion}</td><td className="p-2 text-right whitespace-nowrap">{calidad(c.id)}/{r.filas.length}</td></tr>)}
   </tbody></table></div>}
  </>}
  <details className="text-xs text-slate-400 mt-3"><summary className="cursor-pointer font-medium text-slate-300">Método y datos ausentes</summary>
   <p className="mt-2">Cada fila tiene una etiqueta histórica 0–36 y variables extraídas exclusivamente de las 200 posiciones previas como máximo. Se conserva el contexto previo al alcance seleccionado de los objetivos. No se usa el número objetivo, su sentido ni observaciones de crupier, bola o rebote de esa tirada. Los retardos usan posiciones exactas; no se sustituyen huecos por otro número. Los cambios de 30+30 requieren 60 resultados continuos previos.</p>
   <p className="mt-1">La partición cronológica 60/20/20 se asigna por posición antes de excluir objetivos sin antecedentes. El CSV usa secuencia desde cero, separador coma y celdas ausentes vacías; el JSON conserva null y el diccionario. No se imputan datos, ajustan escaladores, entrenan modelos ni calculan resultados futuros. Cualquier transformación aprendida debe ajustarse solo en entrenamiento.</p>
  </details>
 </section>;
}
