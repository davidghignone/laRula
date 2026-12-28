import {useEffect,useRef,useState} from 'react';
import type {EstadoHistorial} from './historial';
import {ALCANCES_DATOS} from './ingenieriaVariables';
import type {AlcanceDatos} from './ingenieriaVariables';
import {CONFIG_ML,MINIMOS_ML,CALENTAMIENTO_ML,EPOCAS_ML,CANDIDATOS_ML} from './aprendizajeExperimental';
import type {MensajeML,ResultadoML} from './aprendizajeExperimental';
const panel='rounded-2xl border border-gray-800 bg-gray-900 p-3 sm:p-4 min-w-0';
const control='rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100';
const fmt=(n:number|null)=>n===null?'—':n.toLocaleString('es-AR',{minimumFractionDigits:4,maximumFractionDigits:4});
const delta=(n:number|null)=>n===null?'—':(n>0?'+':'')+fmt(n);
const nombre=(id:ResultadoML['seleccion'])=>CANDIDATOS_ML.find(c=>c.id===id)?.nombre??'—';
export default function AprendizajeExperimentalPanel({estado}:{estado:EstadoHistorial}){
 const [alcance,setAlcance]=useState<AlcanceDatos>(CONFIG_ML.alcance);
 const [resultado,setResultado]=useState<{estado:EstadoHistorial;alcance:AlcanceDatos;datos:ResultadoML}|null>(null);
 const [ejecutando,setEjecutando]=useState(false),[progreso,setProgreso]=useState(0),[error,setError]=useState('');
 const workerRef=useRef<Worker|null>(null);
 const r=resultado?.estado===estado&&resultado.alcance===alcance?resultado.datos:null;
 useEffect(()=>{
  setResultado(null);setEjecutando(false);setProgreso(0);setError('');
  return()=>{workerRef.current?.terminate();workerRef.current=null;};
 },[estado,alcance]);
 const iniciar=()=>{
  if(workerRef.current)return;
  setResultado(null);setError('');setProgreso(0);
  try{
   const worker=new Worker(new URL('./aprendizajeExperimental.worker.ts',import.meta.url),{type:'module'});
   workerRef.current=worker;setEjecutando(true);
   const finalizar=()=>{worker.terminate();if(workerRef.current===worker)workerRef.current=null;setEjecutando(false);};
   worker.onmessage=(e:MessageEvent<MensajeML>)=>{
    if(workerRef.current!==worker)return;
    if(e.data.tipo==='progreso')setProgreso(e.data.hechas);
    else if(e.data.tipo==='resultado'){setResultado({estado,alcance,datos:e.data.resultado});finalizar();}
    else{setError(e.data.mensaje);finalizar();}
   };
   worker.onerror=()=>{if(workerRef.current!==worker)return;setError('No se pudo ejecutar el entrenamiento en segundo plano.');finalizar();};
   worker.postMessage({estado,config:{alcance}});
  }catch(e){workerRef.current?.terminate();workerRef.current=null;setEjecutando(false);setError(e instanceof Error?e.message:'No se pudo iniciar.');}
 };
 const cancelar=()=>{workerRef.current?.terminate();workerRef.current=null;setEjecutando(false);setError('Experimento cancelado; no se muestran resultados parciales.');};
 return <section className={panel}>
  <div className="flex flex-wrap justify-between items-start gap-2">
   <div><h3 className="font-semibold">Machine Learning experimental</h3><p className="text-xs text-slate-400 mt-1">Comparación histórica de modelos multiclase usando las 29 variables causales del dataset. No genera pronósticos de tiradas futuras.</p></div>
   <label className="text-xs text-slate-400">Alcance <select className={control} value={alcance} disabled={ejecutando} onChange={e=>setAlcance(Number(e.target.value) as AlcanceDatos)}>{ALCANCES_DATOS.map(n=><option key={n} value={n}>Últ. {n} posiciones</option>)}</select></label>
  </div>
  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
   {([['Variables originales','29'],['Clases','37'],['Candidatos','4'],['Calentamiento',CALENTAMIENTO_ML+' conocidos']] as const).map(([k,v])=><div className="rounded border border-slate-800 bg-slate-950/60 p-2.5" key={k}><div className="text-[11px] text-slate-400">{k}</div><strong className="text-lg tabular-nums">{v}</strong></div>)}
  </div>
  <div className="flex flex-wrap gap-2 items-center mt-3">
   <button type="button" disabled={ejecutando} className="rounded-lg bg-sky-800 hover:bg-sky-700 px-3 py-2 text-xs font-semibold disabled:opacity-40" onClick={iniciar}>Entrenar y evaluar</button>
   {ejecutando&&<button type="button" className={control} onClick={cancelar}>Cancelar</button>}
   <span className="text-xs text-slate-400">Mínimos de filas: {MINIMOS_ML.entrenamiento} / {MINIMOS_ML.validacion} / {MINIMOS_ML.prueba}.</span>
  </div>
  {ejecutando&&<div className="text-xs mt-3 text-slate-300" role="status">{progreso===0?'Preparando dataset y preprocesador…':progreso===EPOCAS_ML*2?'Evaluando resultados históricos…':`Entrenamiento · ${progreso}/${EPOCAS_ML*2} épocas`}<progress className="block w-full h-2 mt-2 accent-sky-400" value={progreso} max={EPOCAS_ML*2}/></div>}
  {error&&<p className="text-xs mt-2 text-amber-300" role="status">{error}</p>}
  {r&&<>
   <div className="grid grid-cols-3 gap-2 mt-3">
    {([['Entrenamiento','entrenamiento'],['Validación','validacion'],['Prueba reservada','prueba']] as const).map(([label,k])=><div key={k} className="rounded-lg border border-slate-800 bg-slate-950/60 p-2"><div className="text-xs text-slate-400">{label}</div><strong className="text-lg tabular-nums">{r.particiones[k]}</strong><p className="text-[11px] text-slate-400">Mín. {MINIMOS_ML[k]} · {r.particiones[k]>=MINIMOS_ML[k]?'Suficiente':'Insuficiente'}</p></div>)}
   </div>
   <p className="text-xs text-slate-400 mt-2">{r.posiciones} posiciones · {r.huecos} huecos · {r.excluidas} excluidas por calentamiento.</p>
   {!r.suficiente?<p className="text-sm text-amber-300 mt-3">Muestra insuficiente: no se entrenó ningún modelo.</p>:<>
    <h4 className="text-sm font-medium mt-4">Comparación en validación</h4>
    <p className="text-xs text-slate-400 mt-1">{r.dimension} columnas codificadas (incluido intercepto). Se elige el menor log-loss en este tramo, no en prueba.</p>
    <div className="overflow-x-auto mt-2"><table className="w-full text-xs tabular-nums whitespace-nowrap text-right">
     <thead className="text-slate-400"><tr>{['Modelo','Muestra','Log-loss (nats)','Brier'].map(t=><th className="p-2 first:text-left" key={t}>{t}</th>)}</tr></thead>
     <tbody>{r.candidatos.map(c=><tr key={c.modelo} className="border-t border-slate-800"><th scope="row" className="p-2 text-left">{nombre(c.modelo)}{c.modelo===r.seleccion?' · Seleccionado':''}<div className="font-normal text-[11px] text-slate-400">{CANDIDATOS_ML.find(m=>m.id===c.modelo)?.detalle}</div></th><td className="p-2">{c.metricas.n}</td><td className="p-2">{fmt(c.metricas.logLoss)}</td><td className="p-2">{fmt(c.metricas.brier)}</td></tr>)}</tbody>
    </table></div>
    <h4 className="text-sm font-medium mt-4">Evaluación reservada · {nombre(r.seleccion)}</h4>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-2">
     {([['Log-loss modelo',fmt(r.prueba?.logLoss??null)],['Log-loss uniforme',fmt(r.referencia?.logLoss??null)],['Δ log-loss',delta(r.mejoraLog)],['Δ Brier',delta(r.mejoraBrier)]] as const).map(([k,v])=><div key={k} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3"><div className="text-[11px] text-slate-400">{k}</div><strong className="font-mono text-lg">{v}</strong></div>)}
    </div>
    <p className="text-xs text-slate-400 mt-2">Δ positivo: menor pérdida histórica que el uniforme; no implica significación, rentabilidad o generalización. Si el uniforme fue elegido, no se seleccionó ningún modelo que lo mejorara en validación.</p>
   </>}
  </>}
  <details className="text-xs text-slate-400 mt-3"><summary className="cursor-pointer font-medium text-slate-300">Método, controles y limitaciones</summary>
   <p className="mt-2">Partición por posiciones 60/20/20, con {CALENTAMIENTO_ML} resultados anteriores conocidos en 200 posiciones como mínimo. Retardos 1–3 se codifican como categorías, incluido ausente. Resto: estandarización con media y desviación poblacional de entrenamiento, recorte ±4, imputación a media (cero estandarizado) e indicador de ausencia; columnas constantes numéricas quedan desactivadas. Se excluyen etiqueta y metadatos de la entrada.</p>
   <p className="mt-1">Dos regresiones logísticas multiclase softmax, inicialización cero, {EPOCAS_ML} épocas de lote completo, tasa 0,1, regularización L2 de 0,1 y 0,5 sin penalizar interceptos. Se comparan con uniforme y frecuencia suavizada. La selección se congela antes de evaluar la prueba; no se reajusta. Los antecedentes ya observados pueden actualizar las características de filas siguientes, sin actualizar pesos.</p>
   <p className="mt-1">Solo se presentan métricas agregadas de resultados históricos. No hay contraste de significación ni simulación nula para estos modelos en esta versión. Reutilizar la misma prueba para tomar decisiones de diseño deja de ser una evaluación independiente. Una ruleta ideal independiente mantiene probabilidad 1/37 por número.</p>
  </details>
 </section>;
}
