import {useEffect,useMemo,useRef,useState} from 'react';
import type {EstadoHistorial} from './historial';
import {ALCANCES_VALIDACION,CONFIG_VALIDACION,dividirHistorial,MODELOS,MIN_ENTRENAMIENTO,MIN_VALIDACION,MIN_PRUEBA} from './validacionTemporal';
import type {AlcanceValidacion,MensajeValidacion,ResultadoValidacion} from './validacionTemporal';
const panel='rounded-2xl border border-gray-800 bg-gray-900 p-3 sm:p-4 min-w-0';
const control='rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100';
const fmt=(x:number|null,d=4)=>x===null?'—':x.toLocaleString('es-AR',{minimumFractionDigits:d,maximumFractionDigits:d});
const signo=(x:number|null)=>x===null?'—':(x>0?'+':'')+fmt(x);
const modeloNombre=(id:ResultadoValidacion['seleccion'])=>MODELOS.find(m=>m.id===id)?.nombre??'—';

export default function ValidacionTemporalPanel({estado}:{estado:EstadoHistorial}){
 const [alcance,setAlcance]=useState<AlcanceValidacion>(CONFIG_VALIDACION.alcance);
 const [resultado,setResultado]=useState<{estado:EstadoHistorial;alcance:AlcanceValidacion;datos:ResultadoValidacion}|null>(null);
 const [ejecutando,setEjecutando]=useState(false),[progreso,setProgreso]=useState(0),[error,setError]=useState('');
 const workerRef=useRef<Worker|null>(null);
 const particion=useMemo(()=>dividirHistorial(estado,alcance),[estado,alcance]);
 const r=resultado?.estado===estado&&resultado.alcance===alcance?resultado.datos:null;
 const tramos=[{nombre:'Entrenamiento',t:particion.entrenamiento,min:MIN_ENTRENAMIENTO,color:'bg-sky-800'},{nombre:'Validación',t:particion.validacion,min:MIN_VALIDACION,color:'bg-indigo-800'},{nombre:'Prueba reservada',t:particion.prueba,min:MIN_PRUEBA,color:'bg-slate-700'}];
 const listo=tramos.every(x=>x.t.conocidas>=x.min);
 useEffect(()=>{
  setEjecutando(false);setProgreso(0);setError('');setResultado(null);
  return()=>{workerRef.current?.terminate();workerRef.current=null;};
 },[estado,alcance]);
 const iniciar=()=>{
  if(workerRef.current||!listo)return;
  setError('');setResultado(null);setProgreso(0);
  try{
   const worker=new Worker(new URL('./validacionTemporal.worker.ts',import.meta.url),{type:'module'});
   workerRef.current=worker;setEjecutando(true);
   const finalizar=()=>{worker.terminate();if(workerRef.current===worker)workerRef.current=null;setEjecutando(false);};
   worker.onmessage=(e:MessageEvent<MensajeValidacion>)=>{
    if(workerRef.current!==worker)return;
    if(e.data.tipo==='progreso')setProgreso(e.data.hechas);
    else if(e.data.tipo==='resultado'){setResultado({estado,alcance,datos:e.data.resultado});finalizar();}
    else{setError(e.data.mensaje);finalizar();}
   };
   worker.onerror=()=>{if(workerRef.current!==worker)return;setError('No se pudo ejecutar la validación en segundo plano.');finalizar();};
   worker.postMessage({estado,config:{...CONFIG_VALIDACION,alcance}});
  }catch(e){workerRef.current?.terminate();workerRef.current=null;setEjecutando(false);setError(e instanceof Error?e.message:'No se pudo iniciar.');}
 };
 const cancelar=()=>{workerRef.current?.terminate();workerRef.current=null;setEjecutando(false);setError('Validación cancelada; no se muestran resultados parciales.');};
 return <section className={panel}>
  <div className="flex flex-wrap items-start justify-between gap-2">
   <div><h3 className="font-semibold">Validación temporal de modelos</h3><p className="text-xs text-slate-400 mt-1">Selección sobre validación y evaluación histórica reservada; se compara con la referencia uniforme. No se muestran estimaciones para futuras tiradas.</p></div>
   <label className="text-xs text-slate-400">Alcance <select className={control} disabled={ejecutando} value={alcance} onChange={e=>setAlcance(Number(e.target.value) as AlcanceValidacion)}>{ALCANCES_VALIDACION.map(n=><option value={n} key={n}>Últ. {n} posiciones</option>)}</select></label>
  </div>
  <div className="flex gap-1 h-3 rounded-lg overflow-hidden mt-4 bg-slate-950" aria-label="Partición cronológica 60%, 20%, 20%">
   {tramos.map(({nombre,t,color})=><div key={nombre} className={color} style={{flex:t.posiciones}}/>)}
  </div>
  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
   {tramos.map(({nombre,t,min})=><div key={nombre} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
    <div className="font-medium text-xs text-slate-300">{nombre}</div>
    <div className="text-lg font-semibold tabular-nums">{t.conocidas} <span className="text-xs text-slate-500">/ {t.posiciones}</span></div>
    <p className="text-[11px] text-slate-400">{t.posiciones?`#${t.inicio+1}–${t.fin}`:'Sin posiciones'} · {t.huecos} huecos</p>
    <p className="text-[11px] text-slate-400">Mínimo: {min} resultados</p>
   </div>)}
  </div>
  <div className="flex flex-wrap gap-2 mt-3 items-center">
   <button type="button" onClick={iniciar} disabled={!listo||ejecutando} className="rounded-lg bg-sky-800 hover:bg-sky-700 px-3 py-2 text-xs font-semibold disabled:opacity-40">Ejecutar validación</button>
   {ejecutando&&<button type="button" className={control} onClick={cancelar}>Cancelar</button>}
   {!listo&&<span className="text-xs text-slate-400">Muestra insuficiente en uno o más tramos.</span>}
  </div>
  {ejecutando&&<div className="mt-3 text-xs text-slate-300" role="status">Repitiendo el proceso bajo el modelo nulo · {progreso}/{CONFIG_VALIDACION.repeticiones}<progress className="block w-full h-2 accent-sky-400 mt-2" value={progreso} max={CONFIG_VALIDACION.repeticiones}/></div>}
  {error&&<p className="mt-2 text-xs text-amber-300" role="status">{error}</p>}
  {r?.suficiente&&<>
   <h4 className="font-medium text-sm mt-4">Selección en validación</h4>
   <p className="text-xs text-slate-400 mt-1">Cinco candidatos predefinidos, entrenados solo con el primer tramo. Menor log-loss es mejor. La prueba reservada no interviene en esta selección.</p>
   <div className="overflow-x-auto mt-2"><table className="w-full text-xs text-right whitespace-nowrap tabular-nums"><thead className="text-slate-400"><tr>{['Modelo','Resultados','Log-loss (nats)','Brier'].map(t=><th key={t} className="p-2 first:text-left">{t}</th>)}</tr></thead><tbody>
   {r.candidatos.map(c=><tr key={c.modelo} className="border-t border-slate-800"><th scope="row" className="p-2 text-left"><div>{modeloNombre(c.modelo)}{c.modelo===r.seleccion?' · Seleccionado':''}</div><div className="text-[10px] text-slate-400 font-normal">{MODELOS.find(m=>m.id===c.modelo)?.detalle}</div></th><td className="p-2">{c.metricas.n}</td><td className="p-2">{fmt(c.metricas.logLoss)}</td><td className="p-2">{fmt(c.metricas.brier)}</td></tr>)}
   </tbody></table></div>
   <h4 className="font-medium text-sm mt-4">Prueba reservada · {modeloNombre(r.seleccion)}</h4>
   <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-2">
    {([['Log-loss modelo',fmt(r.prueba?.logLoss??null)],['Log-loss uniforme',fmt(r.referencia?.logLoss??null)],['Δ log-loss',signo(r.mejoraLog)],['Δ Brier',signo(r.mejoraBrier)]] as const).map(([k,v])=><div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3" key={k}><div className="text-[11px] text-slate-400">{k}</div><div className="text-xl font-mono">{v}</div></div>)}
   </div>
   <p className="text-xs text-slate-400 mt-2">Δ = pérdida uniforme menos pérdida del modelo. Positivo significa menor pérdida estadística en esta prueba, no rentabilidad ni garantía de rendimiento futuro.</p>
   {r.nulo&&<div className="mt-3 rounded-lg bg-slate-950/60 border border-slate-800 p-3">
    <h4 className="font-medium text-sm">Referencia de simulación · Δ log-loss</h4>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2 text-xs">
     <div><div className="text-slate-400">Media bajo IID</div><strong>{fmt(r.nulo.media)}</strong></div>
     <div><div className="text-slate-400">Intervalo central 95%</div><strong>{fmt(r.nulo.inferior)} – {fmt(r.nulo.superior)}</strong></div>
     <div><div className="text-slate-400">p unilateral exploratorio</div><strong>{fmt(r.nulo.p,3)}</strong></div>
    </div>
    <p className="mt-2 text-xs text-slate-400">199 simulaciones repiten entrenamiento, selección y prueba, incluyendo los mismos huecos. Se evalúa solo la mejora de log-loss como contraste primario.</p>
   </div>}
  </>}
  <details className="mt-3 text-xs text-slate-400">
   <summary className="cursor-pointer text-slate-300 font-medium">Protocolo y limitaciones</summary>
   <p className="mt-2">División cronológica por posiciones 60/20/20; mínimos heurísticos de resultados conocidos. Modelos congelados después del entrenamiento, sin reajuste ni actualización durante validación o prueba. Las transiciones usan solo el resultado anterior conocido dentro del mismo tramo; un hueco o el inicio del tramo obliga a volver a la distribución marginal. Todos los modelos se evalúan sobre los mismos resultados.</p>
   <p className="mt-1">Log-loss es la pérdida logarítmica multiclase (logaritmo natural); Brier es la suma de los errores cuadráticos sobre 37 clases. Ninguno mide ganancias monetarias. La simulación supone tiradas independientes uniformes, no valida todas las formas de dependencia.</p>
   <p className="mt-1">La reserva histórica solo es independiente de la selección algorítmica de esta ejecución. Si ya se inspeccionó, o se cambian modelos o alcance tras verla, no es una prueba externa inédita; harían falta datos futuros nunca utilizados. No se generan pronósticos ni instrucciones de apuesta.</p>
  </details>
 </section>;
}
