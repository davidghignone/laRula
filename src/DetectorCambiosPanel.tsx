import { useEffect, useState } from 'react';
import type { EstadoHistorial } from './historial';
import { ALCANCES_CAMBIO, CONFIG_CAMBIO, VENTANAS_CAMBIO } from './detectorCambios';
import type { AlcanceCambio, MensajeCambio, ResultadoCambios, VentanaCambio } from './detectorCambios';

const panel='rounded-2xl border border-gray-800 bg-gray-900 p-3 sm:p-4 min-w-0';
const control='rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100';
const fmt=(n:number,d=2)=>n.toLocaleString('es-AR',{minimumFractionDigits:d,maximumFractionDigits:d});
const pct=(n:number)=>fmt(n*100,1)+'%';

function GraficoCambios({r}:{r:ResultadoCambios}){
  const x=(n:number)=>42+((n-r.inicio)/Math.max(1,r.fin-r.inicio))*706;
  const y=(n:number)=>166-n*144;
  const grupos=r.segmentos.map((_,i)=>r.puntos.filter(p=>p.tramo===i)).filter(p=>p.length);
  return <div className="overflow-x-auto">
    <svg viewBox="0 0 778 195" className="block w-full min-w-[420px]" role="img" aria-label="Índice de diferencia histórica por frontera; huecos separados, zonas señaladas y referencia de permutación">
      <rect x="42" y="22" width="706" height="144" fill="#0b1220"/>
      {[0,.25,.5,.75,1].map(v=><g key={v}><line x1="42" x2="748" y1={y(v)} y2={y(v)} stroke="#334155"/><text x="35" y={y(v)+3} fontSize="9" textAnchor="end" fill="#94a3b8">{fmt(v,2)}</text></g>)}
      {r.huecosRangos.map(h=><rect key={h.inicio} x={x(h.inicio)} y="22" width={Math.max(.6,x(h.fin)-x(h.inicio))} height="144" fill="#f59e0b" opacity=".19"/>)}
      {r.zonas.map(z=><rect key={z.desde} x={x(z.desde)} y="22" width={Math.max(2,x(z.hasta)-x(z.desde))} height="144" fill="#cbd5e1" opacity=".13"/>)}
      {r.umbral!==null&&<g><line x1="42" x2="748" y1={y(r.umbral)} y2={y(r.umbral)} stroke="#a5b4fc" strokeDasharray="4 4"/><text x="746" y={Math.max(12,y(r.umbral)-4)} textAnchor="end" fontSize="9" fill="#a5b4fc">Referencia nula 95%</text></g>}
      {grupos.map(g=><polyline key={g[0].tramo} points={g.map(p=>`${x(p.corte)},${y(p.indice)}`).join(' ')} fill="none" stroke="#38bdf8" strokeWidth="1.5"/>)}
      {r.puntos.map(p=><circle key={p.corte} cx={x(p.corte)} cy={y(p.indice)} r={p.pAjustado<=.05?3:1.5} fill={p.pAjustado<=.05?'#e2e8f0':'#38bdf8'}><title>{`Frontera #${p.corte} · índice ${fmt(p.indice,3)} · p ajustado ${fmt(p.pAjustado,3)}`}</title></circle>)}
      <text x="42" y="183" fill="#94a3b8" fontSize="10">Desde #{r.inicio+1}</text><text x="748" y="183" textAnchor="end" fill="#94a3b8" fontSize="10">Hasta #{r.fin}</text>
    </svg>
  </div>;
}
export default function DetectorCambiosPanel({estado}:{estado:EstadoHistorial}){
  const [ventana,setVentana]=useState<VentanaCambio>(CONFIG_CAMBIO.ventana);
  const [alcance,setAlcance]=useState<AlcanceCambio>(CONFIG_CAMBIO.alcance);
  const [intento,setIntento]=useState(0);
  const [progreso,setProgreso]=useState(0);
  const [respuesta,setRespuesta]=useState<{estado:EstadoHistorial;ventana:VentanaCambio;alcance:AlcanceCambio;intento:number;resultado:ResultadoCambios|null;error:string}|null>(null);
  const actual=respuesta?.estado===estado&&respuesta.ventana===ventana&&respuesta.alcance===alcance&&respuesta.intento===intento?respuesta:null;
  const r=actual?.resultado;
  useEffect(()=>{
    let activo=true;
    let worker:Worker|null=null;
    setProgreso(0);
    const publicar=(resultado:ResultadoCambios|null,error='')=>{
      if(!activo)return;
      setRespuesta({estado,ventana,alcance,intento,resultado,error});
      worker?.terminate();
    };
    try{
      worker=new Worker(new URL('./detectorCambios.worker.ts',import.meta.url),{type:'module'});
      worker.onmessage=(e:MessageEvent<MensajeCambio>)=>{
        if(!activo)return;
        if(e.data.tipo==='progreso')setProgreso(e.data.hechas);
        else if(e.data.tipo==='resultado')publicar(e.data.resultado);
        else publicar(null,e.data.mensaje);
      };
      worker.onerror=()=>publicar(null,'No se pudo ejecutar el detector en segundo plano.');
      worker.postMessage({estado,config:{...CONFIG_CAMBIO,ventana,alcance}});
    }catch(e){publicar(null,e instanceof Error?e.message:'No se pudo iniciar el detector.');}
    return()=>{activo=false;worker?.terminate();};
  },[estado,ventana,alcance,intento]);
  return <section className={panel}>
    <div className="flex items-start justify-between gap-3 flex-wrap">
      <div><h3 className="font-semibold">Detección de cambios estadísticos</h3><p className="text-xs text-slate-400 mt-1">Compara dos ventanas consecutivas de resultados conocidos. No requiere información del crupier.</p></div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <label className="text-slate-400">Cada lado <select className={control} value={ventana} onChange={e=>setVentana(Number(e.target.value) as VentanaCambio)}>{VENTANAS_CAMBIO.map(n=><option key={n} value={n}>{n} tiradas</option>)}</select></label>
        <label className="text-slate-400">Alcance <select className={control} value={alcance} onChange={e=>setAlcance(Number(e.target.value) as AlcanceCambio)}>{ALCANCES_CAMBIO.map(n=><option key={n} value={n}>Últ. {n}</option>)}</select></label>
      </div>
    </div>
    {!actual&&<div className="my-3 text-xs text-slate-300" role="status">Analizando historial · {progreso}/{CONFIG_CAMBIO.repeticiones} permutaciones<progress className="block w-full h-2 accent-sky-400 mt-2" value={progreso} max={CONFIG_CAMBIO.repeticiones}/></div>}
    {actual?.error&&<div className="text-xs text-amber-300 mt-3" role="alert">{actual.error} <button type="button" className={control} onClick={()=>setIntento(v=>v+1)}>Reintentar</button></div>}
    {r&&<>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-3">
        {([['Resultados en alcance',r.conocidas],['Fronteras evaluadas',r.puntos.length],['Zonas de cambio',r.puntos.length?r.zonas.length:'—'],['p global',r.pGlobal===null?'—':fmt(r.pGlobal,3)]] as const).map(([k,v])=><div className="rounded-lg bg-slate-950/60 p-3 border border-slate-800" key={k}><div className="text-[11px] text-slate-400">{k}</div><div className="font-semibold text-xl tabular-nums">{v}</div></div>)}
      </div>
      <p className="text-xs text-slate-400 mt-2">{r.huecos} posiciones sin resultado · {r.excluidas} resultados en segmentos demasiado cortos · paso de exploración: {r.paso} posiciones (incluye el último corte posible de cada segmento).</p>
      {r.puntos.length===0?<p className="text-sm text-slate-300 my-3">No hay un tramo continuo de al menos {2*ventana} resultados para comparar dos ventanas. No se ha realizado una prueba.</p>:<>
        <GraficoCambios r={r}/>
        <div className="flex flex-wrap gap-3 text-xs text-slate-400"><span className="text-sky-300">■ Índice de diferencia</span><span className="text-indigo-300">┄ Referencia nula</span><span>■ Zonas señaladas</span><span className="text-amber-300">■ Huecos</span></div>
        {r.zonas.length===0?<p className="text-xs text-slate-300 mt-3">No se detectaron diferencias que superen el criterio ajustado de 0,05. No demuestra estabilidad ni independencia.</p>:
          <div className="overflow-x-auto mt-3"><table className="w-full text-xs tabular-nums whitespace-nowrap"><thead className="text-slate-400"><tr>{['Fronteras aproximadas','Pico entre tiradas','Dif. números','Dif. sectores','Dist. media antes → después','p ajustado'].map(t=><th key={t} className="p-2 text-right first:text-left">{t}</th>)}</tr></thead><tbody>{r.zonas.map(z=><tr key={z.desde} className="border-t border-slate-800"><td className="p-2">#{z.desde}–#{z.hasta}</td><td className="p-2 text-right">#{z.pico.corte} / #{z.pico.corte+1}</td><td className="p-2 text-right">{pct(z.pico.diferenciaNumeros)}</td><td className="p-2 text-right">{pct(z.pico.diferenciaSectores)}</td><td className="p-2 text-right">{fmt(z.pico.distanciaAntes,1)} → {fmt(z.pico.distanciaDespues,1)}</td><td className="p-2 text-right">{fmt(z.pico.pAjustado,3)}</td></tr>)}</tbody></table></div>}
      </>}
    </>}
    <details className="mt-3 text-xs text-slate-400">
      <summary className="cursor-pointer font-medium text-slate-300">Método e interpretación</summary>
      <p className="mt-2">Índice de 0 a 1: media de tres diferencias normalizadas (distribución de 37 números, distribución de cuatro sectores fijos del cilindro y distancia circular media). Los sectores tienen 10, 9, 9 y 9 casilleros en orden de rueda. No se cruzan huecos; el análisis es retrospectivo y utiliza ambos lados de cada corte.</p>
      <p className="mt-1">Referencia: {CONFIG_CAMBIO.repeticiones} permutaciones reproducibles del orden dentro de cada segmento, manteniendo sus conteos. Se compara cada frontera con los máximos simulados del barrido completo; p ajustado ≤ 0,05 señala diferencias exploratorias. La línea del 95% es orientativa, no el criterio exacto con empates.</p>
      <p className="mt-1">El nulo supone orden intercambiable dentro de los tramos. Cambiar parámetros repetidamente añade comparaciones no ajustadas. No identifica causas, no demuestra capacidad predictiva ni estima probabilidades futuras.</p>
    </details>
  </section>;
}
