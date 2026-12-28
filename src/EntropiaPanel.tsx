import {useEffect,useState} from 'react';
import type {EstadoHistorial} from './historial';
import {ALCANCES_ENTROPIA,CONFIG_ENTROPIA,ENTROPIA_MAXIMA,MIN_MUESTRA_ENTROPIA} from './entropia';
import type {AlcanceEntropia,MensajeEntropia,ResultadoEntropia} from './entropia';

const panel='rounded-2xl border border-gray-800 bg-gray-900 p-3 sm:p-4 min-w-0';
const control='rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100';
const fmt=(n:number|null,d=3)=>n===null?'—':n.toLocaleString('es-AR',{minimumFractionDigits:d,maximumFractionDigits:d});
const nombres={entropia:'Entropía marginal (bits)',mutua:'Información mutua (bits)',autocorrelacion:'Máximo |r| en retardos 1–10'} as const;

function Retardos({r}:{r:ResultadoEntropia}){
 return <div className="mt-4">
  <h4 className="font-medium text-sm">Autocorrelación por retardo</h4>
  <p className="text-xs text-slate-400 mt-1">Correlación de la categoría 1–18 frente a 0 y 19–36; no usa el valor numérico arbitrario de cada casillero. Los pares deben estar en un mismo tramo continuo.</p>
  <div className="overflow-x-auto mt-2">
   <svg viewBox="0 0 650 188" className="w-full min-w-[340px] block" role="img" aria-label="Autocorrelación binaria de retardos 1 a 10, escala de menos uno a uno">
    {[1,.5,0,-.5,-1].map(v=><g key={v}><line x1="37" x2="634" y1={82-65*v} y2={82-65*v} stroke={v===0?'#94a3b8':'#334155'} strokeDasharray={v===0?'':'3 3'}/><text x="30" y={85-65*v} textAnchor="end" fill="#94a3b8" fontSize="10">{v}</text></g>)}
    {r.metricas.retardos.map((p,i)=>{const x=53+i*59;return <g key={p.retardo}>
     {p.r!==null?<rect x={x} y={Math.min(82,82-65*p.r)} width="28" height={Math.abs(65*p.r)} fill={p.n>=MIN_MUESTRA_ENTROPIA?'#38bdf8':'#64748b'}/>:<text x={x+14} y="85" textAnchor="middle" fill="#94a3b8" fontSize="10">—</text>}
     <text x={x+14} y="161" textAnchor="middle" fill="#cbd5e1" fontSize="10">{p.retardo}</text><text x={x+14} y="174" textAnchor="middle" fill="#94a3b8" fontSize="9">n={p.n}</text>
     <title>{`Retardo ${p.retardo} · r=${fmt(p.r)} · ${p.n} pares`}</title>
    </g>;})}
   </svg>
  </div>
  <p className="text-[11px] text-slate-400">Gris: menos de 30 pares. —: correlación sin estimación por ausencia de variación o pares. El contraste conjunto usa el máximo absoluto entre retardos con al menos 30 pares.</p>
 </div>;
}

export default function EntropiaPanel({estado}:{estado:EstadoHistorial}){
 const [alcance,setAlcance]=useState<AlcanceEntropia>(CONFIG_ENTROPIA.alcance);
 const [intento,setIntento]=useState(0),[progreso,setProgreso]=useState(0);
 const [respuesta,setRespuesta]=useState<{estado:EstadoHistorial;alcance:AlcanceEntropia;intento:number;resultado:ResultadoEntropia|null;error:string}|null>(null);
 const actual=respuesta?.estado===estado&&respuesta.alcance===alcance&&respuesta.intento===intento?respuesta:null;
 const r=actual?.resultado;
 useEffect(()=>{
  let activo=true;let worker:Worker|null=null;
  setProgreso(0);
  const publicar=(resultado:ResultadoEntropia|null,error='')=>{if(!activo)return;setRespuesta({estado,alcance,intento,resultado,error});worker?.terminate();};
  try{
   worker=new Worker(new URL('./entropia.worker.ts',import.meta.url),{type:'module'});
   worker.onmessage=(e:MessageEvent<MensajeEntropia>)=>{if(!activo)return;if(e.data.tipo==='progreso')setProgreso(e.data.hechas);else if(e.data.tipo==='resultado')publicar(e.data.resultado);else publicar(null,e.data.mensaje);};
   worker.onerror=()=>publicar(null,'No se pudo ejecutar el análisis en segundo plano.');
   worker.postMessage({estado,config:{...CONFIG_ENTROPIA,alcance}});
  }catch(e){publicar(null,e instanceof Error?e.message:'No se pudo iniciar el análisis.');}
  return()=>{activo=false;worker?.terminate();};
 },[estado,alcance,intento]);
 return <section className={panel}>
  <div className="flex flex-wrap items-start justify-between gap-2">
   <div><h3 className="font-semibold">Entropía y dependencia temporal</h3><p className="text-xs text-slate-400 mt-1">Métricas descriptivas frente a un modelo IID uniforme, con igual cantidad de resultados y mismos huecos.</p></div>
   <label className="text-xs text-slate-400">Alcance <select className={control} value={alcance} onChange={e=>setAlcance(Number(e.target.value) as AlcanceEntropia)}>{ALCANCES_ENTROPIA.map(n=><option key={n} value={n}>Últ. {n} posiciones</option>)}</select></label>
  </div>
  {!actual&&<div className="text-xs text-slate-300 mt-3" role="status">Simulando referencia · {progreso}/{CONFIG_ENTROPIA.repeticiones}<progress className="block w-full h-2 accent-sky-400 mt-2" value={progreso} max={CONFIG_ENTROPIA.repeticiones}/></div>}
  {actual?.error&&<div className="text-xs text-amber-300 mt-3" role="alert">{actual.error} <button type="button" className={control} onClick={()=>setIntento(v=>v+1)}>Reintentar</button></div>}
  {r&&<>
   <p className="mt-3 text-xs text-slate-400">{r.conocidas} resultados · {r.huecos} huecos · {r.segmentos} tramos continuos · {r.metricas.pares.n} pares adyacentes.</p>
   <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-2">
    {([['Shannon marginal',fmt(r.metricas.h),'bits · máximo '+fmt(ENTROPIA_MAXIMA)],['Entropía condicional',fmt(r.metricas.pares.condicional),'bits · H(destino | origen)'],['Información mutua',fmt(r.metricas.pares.mutua),'bits · adyacencias'],['Máx. |autocorrelación|',fmt(r.metricas.maximo),'retardos con muestra suficiente']] as const).map(([k,v,sub])=><div key={k} className="rounded-lg bg-slate-950/60 border border-slate-800 p-3"><div className="text-xs text-slate-400">{k}</div><div className="font-semibold text-xl tabular-nums">{v}</div><div className="text-[10px] text-slate-500">{sub}</div></div>)}
   </div>
   {r.metricas.normalizada!==null&&<div className="mt-3">
    <div className="flex justify-between text-xs text-slate-400"><span>Entropía observada / máximo teórico</span><span>{fmt(r.metricas.normalizada*100,1)}%</span></div>
    <div className="h-2 rounded bg-slate-800 mt-1 overflow-hidden"><div className="bg-sky-500 h-full" style={{width:`${Math.min(100,100*r.metricas.normalizada)}%`}}/></div>
    <p className="text-[11px] text-slate-500 mt-1">No es un porcentaje de aleatoriedad ni de capacidad predictiva.</p>
   </div>}
   <Retardos r={r}/>
   <h4 className="font-medium text-sm mt-4">Comparación con el modelo uniforme</h4>
   <p className="text-xs text-slate-400 mt-1">Mínimo de 30 resultados o pares para contrastar. Resultados ajustados por Holm para una familia de tres pruebas (las no disponibles cuentan como p=1); el máximo de autocorrelación incluye la búsqueda de retardos.</p>
   {r.contrastes.length===0?<p className="text-sm text-slate-400 mt-3">Muestra insuficiente para los contrastes. No se ha estimado un valor p.</p>:
    <div className="overflow-x-auto mt-2"><table className="w-full text-xs text-right whitespace-nowrap tabular-nums"><thead className="text-slate-400"><tr>{['Métrica','Observada','Media nula','Intervalo central 95%','p','p Holm'].map(t=><th key={t} className="p-2 first:text-left">{t}</th>)}</tr></thead><tbody>{r.contrastes.map(c=><tr key={c.id} className="border-t border-slate-800"><th scope="row" className="p-2 text-left font-medium">{nombres[c.id]}</th><td className="p-2">{fmt(c.observado)}</td><td className="p-2">{fmt(c.mediaNula)}</td><td className="p-2">{fmt(c.inferior)}–{fmt(c.superior)}</td><td className="p-2">{fmt(c.p)}</td><td className="p-2">{fmt(c.pAjustado)}</td></tr>)}</tbody></table></div>}
  </>}
  <details className="text-xs text-slate-400 mt-3">
   <summary className="cursor-pointer font-medium text-slate-300">Cómo interpretar las métricas</summary>
   <p className="mt-2">Shannon mide dispersión de frecuencias. Entropía condicional e información mutua usan los mismos pares adyacentes: H(Y|X)=H(X,Y)−H(X); I=H(Y)−H(Y|X). Los estimadores de frecuencias tienen sesgo en muestras cortas; comparación por simulación con las mismas posiciones conocidas.</p>
   <p className="mt-1">Referencia IID uniforme de {CONFIG_ENTROPIA.repeticiones} simulaciones con semilla fija. Colas: entropía baja, información mutua alta y máximo absoluto de autocorrelación alto. El intervalo central del 95% es descriptivo de la simulación y no el criterio exacto del contraste. Un p ajustado pequeño indica incompatibilidad exploratoria con ese nulo; no distingue por sí solo sesgo marginal, dependencia o cambios de distribución. Un p alto no prueba aleatoriedad. Probar varios alcances o sesiones añade comparaciones no ajustadas.</p>
   <p className="mt-1">Este análisis no permite anticipar la siguiente tirada.</p>
  </details>
 </section>;
}
