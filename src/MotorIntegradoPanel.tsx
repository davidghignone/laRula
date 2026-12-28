import {useEffect,useMemo,useState} from 'react';
import type {EstadoHistorial} from './historial';
import {claveProspectiva,leerRegistro} from './evaluacionProspectiva';
import type {RegistroProspectivo} from './evaluacionProspectiva';
import {resumirMotor} from './motorIntegrado';
import {calcularMonitor,cargarPlegado,guardarPlegado,MIN_MONITOR} from './monitorInteligente';
const fmt=(v:number|null)=>v===null?'—':(v>0?'+':'')+v.toLocaleString('es-AR',{minimumFractionDigits:4,maximumFractionDigits:4});
function useRegistro(sesionId:string){
 const clave=claveProspectiva(sesionId);
 const [dato,setDato]=useState<{clave:string;registro:RegistroProspectivo|null;error:boolean}|null>(null);
 useEffect(()=>{
  const leer=()=>{try{setDato({clave,registro:leerRegistro(localStorage.getItem(clave)),error:false});}catch{setDato({clave,registro:null,error:true});}};
  leer();window.addEventListener('storage',leer);window.addEventListener('larula-protocolo-cambio',leer);
  return()=>{window.removeEventListener('storage',leer);window.removeEventListener('larula-protocolo-cambio',leer);};
 },[clave]);
 return dato?.clave===clave?dato:null;
}
export function MotorCompacto({estado,sesionId,onAbrir}:{estado:EstadoHistorial;sesionId:string;onAbrir:()=>void}){
 const dato=useRegistro(sesionId),r=resumirMotor(estado,dato?.registro??null,dato?.error);
 const [plegado,setPlegado]=useState(()=>{try{return cargarPlegado(window.localStorage);}catch{return false;}});
 const m=useMemo(()=>calcularMonitor(estado),[estado]);
 const pct=(x:number|null)=>x===null?'—':(x*100).toLocaleString('es-AR',{maximumFractionDigits:0})+'%';
 const cal=m.calidad==='vacio'?'Sin resultados':m.calidad==='insuficiente'?'Muestra corta':m.calidad==='huecos'?'Hay huecos':'Tramo sin huecos';
 const aviso=m.posiciones>0&&!m.ultimoConocido?'Última posición sin resultado':m.calidad==='insuficiente'?`Menos de ${MIN_MONITOR} conocidos`:null;
 const estadistica=m.conocidas>=MIN_MONITOR;
 const tarjetas=[
  {titulo:'Recurrencias',valor:estadistica?String(m.intervalos):'—',detalle:`${m.inciertos} intervalos inciertos`,ayuda:'Intervalos completos entre apariciones del mismo número, sin cruzar huecos.'},
  {titulo:'Transiciones',valor:estadistica?String(m.repetidas):'—',detalle:`${m.pares} pares conocidos`,ayuda:'Cantidad de pares distintos que ocurrieron al menos tres veces; no señala el próximo resultado.'},
  {titulo:'Frecuencias',valor:estadistica?m.distintos+'/37':'—',detalle:'números distintos',ayuda:'Cobertura observada de números, no probabilidades futuras.'},
  {titulo:'Sectores',valor:estadistica?m.sectores.join(' · '):'—',detalle:'conteos S1–S4',ayuda:'Cuatro sectores fijos en orden europeo desde el cero; no son sectores recomendados.'},
  {titulo:'Variación 50+50',valor:pct(m.cambioNumeros),detalle:m.cambioSectores===null?'requiere 100 sin huecos':'sectores '+pct(m.cambioSectores),ayuda:'Distancia de variación total entre dos distribuciones de 50 tiradas. No es un contraste de significación ni una alarma de cambio.'},
  {titulo:'Entropía',valor:estadistica&&m.entropia!==null?m.entropia.toLocaleString('es-AR',{maximumFractionDigits:2})+' bits':'—',detalle:'distribución histórica',ayuda:'Entropía Shannon de los resultados conocidos; no mide capacidad predictiva.'},
 ];
 const alternar=()=>{const nuevo=!plegado;setPlegado(nuevo);try{guardarPlegado(window.localStorage,nuevo);}catch{/* Preferencia opcional */}};
 return <section aria-label="Monitor inteligente" className="px-2 py-1.5 mb-1 rounded-lg border border-slate-800 bg-slate-900 text-[11px] shrink-0">
  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
   <strong className="text-slate-200">Monitor inteligente</strong>
   <span className="text-slate-300 tabular-nums">{m.total} resultados · {m.conocidas}/{m.posiciones} recientes</span>
   <span className={m.calidad==='completo'?'text-slate-400':'text-amber-300'}>{cal}{m.huecos?` · ${m.huecos} faltantes`:''}</span>
   {aviso&&<span className="text-amber-300">{aviso}</span>}
   <div className="ml-auto flex items-center gap-1">
    <button type="button" className="rounded bg-slate-800 hover:bg-slate-700 px-2 py-1 text-sky-200" aria-expanded={!plegado} onClick={alternar}>{plegado?'Mostrar ▾':'Ocultar ▴'}</button>
    <button type="button" className="rounded bg-slate-800 hover:bg-slate-700 px-2 py-1 text-sky-200" onClick={onAbrir}>Abrir motor ↗</button>
   </div>
  </div>
  {!plegado&&<>
   <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-1.5 mt-1.5">
    {tarjetas.map(t=><div key={t.titulo} title={t.ayuda} className="min-w-0 rounded border border-slate-800 bg-slate-950/60 px-2 py-1"><div className="text-[10px] text-slate-400">{t.titulo}</div><strong className="text-xs sm:text-sm text-slate-200 tabular-nums break-words">{t.valor}</strong><div className="text-[10px] text-slate-400">{t.detalle}</div></div>)}
   </div>
   <div className="flex flex-wrap items-center gap-x-2 mt-1.5 text-[10px] text-slate-400" role="status">
    <span>Últimas 100 posiciones · ambos sentidos · análisis descriptivo.</span>
    <span>{dato?r.mensaje:'Cargando evaluación…'}{r.estado==='recopilando'?` ${r.posiciones}/${r.total}`:''}</span>
    {r.estado==='cerrado'&&<span>Δ log-loss {fmt(r.deltaLog)} · prueba histórica.</span>}
    <span>Capacidad predictiva no demostrada.</span>
   </div>
  </>}
  {plegado&&<div className="text-[10px] text-slate-400">{dato?r.mensaje:'Cargando evaluación…'}{r.estado==='recopilando'?` ${r.posiciones}/${r.total}`:''}</div>}
 </section>;
}
export default function MotorIntegradoPanel({estado,sesionId}:{estado:EstadoHistorial;sesionId:string}){
 const dato=useRegistro(sesionId),r=resumirMotor(estado,dato?.registro??null,dato?.error);
 return <section className="rounded-2xl border border-slate-700 bg-slate-900 p-3 sm:p-4">
  <div className="flex flex-wrap gap-2 items-start justify-between"><div><h2 className="text-lg font-semibold">Motor inteligente</h2><p className="text-xs text-slate-400">Seguimiento del protocolo y acceso al análisis histórico de la sesión.</p></div><span className="rounded bg-slate-800 px-2 py-1 text-xs">v3.1.0</span></div>
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-3">
   {([['Resultados conocidos',estado.historial.length],['Posiciones sin resultado',estado.siguienteSecuencia-estado.historial.length],['Bloque nuevo',r.posiciones+'/'+r.total],['Δ log-loss reservado',fmt(r.deltaLog)]] as const).map(([k,v])=><div key={k} className="border border-slate-800 rounded bg-slate-950/60 p-3"><div className="text-[11px] text-slate-400">{k}</div><strong className="text-lg tabular-nums">{v}</strong></div>)}
  </div>
  <p className="text-sm mt-3">{dato?r.mensaje:'Cargando estado…'} {r.estado==='cerrado'?'Una diferencia histórica no demuestra ventaja ni significación.':''}</p>
  <div className="flex flex-wrap gap-2 mt-3">
   {([['Evaluación nueva','motor-prospectiva'],['Modelos','motor-modelos'],['Importancia','motor-importancia'],['Dataset','motor-dataset'],['Cambios','motor-cambios']] as const).map(([k,id])=><button key={id} type="button" className="rounded border border-slate-700 px-2 py-1.5 text-xs text-sky-200 hover:bg-slate-800" onClick={()=>document.getElementById(id)?.scrollIntoView({block:'start',behavior:'smooth'})}>{k} ↓</button>)}
  </div>
 </section>;
}
