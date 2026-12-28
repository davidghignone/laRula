import {useEffect,useState} from 'react';
import type {EstadoHistorial} from './historial';
import {claveProspectiva,leerRegistro} from './evaluacionProspectiva';
import type {RegistroProspectivo} from './evaluacionProspectiva';
import {resumirMotor} from './motorIntegrado';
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
 return <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-2 py-1.5 mb-1 rounded-lg border border-slate-800 bg-slate-900 text-[11px] shrink-0">
  <strong className="text-slate-200">Motor inteligente</strong><span className="text-slate-400">{dato?r.mensaje:'Cargando estado…'}</span>
  {r.estado==='recopilando'&&<span className="font-mono text-slate-300">{r.posiciones}/{r.total}</span>}
  <button type="button" className="ml-auto rounded bg-slate-800 hover:bg-slate-700 px-2 py-1 text-sky-200" onClick={onAbrir}>Abrir motor ↗</button>
 </div>;
}
export default function MotorIntegradoPanel({estado,sesionId}:{estado:EstadoHistorial;sesionId:string}){
 const dato=useRegistro(sesionId),r=resumirMotor(estado,dato?.registro??null,dato?.error);
 return <section className="rounded-2xl border border-slate-700 bg-slate-900 p-3 sm:p-4">
  <div className="flex flex-wrap gap-2 items-start justify-between"><div><h2 className="text-lg font-semibold">Motor inteligente</h2><p className="text-xs text-slate-400">Seguimiento del protocolo y acceso al análisis histórico de la sesión.</p></div><span className="rounded bg-slate-800 px-2 py-1 text-xs">v3.0.0</span></div>
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-3">
   {([['Resultados conocidos',estado.historial.length],['Posiciones sin resultado',estado.siguienteSecuencia-estado.historial.length],['Bloque nuevo',r.posiciones+'/'+r.total],['Δ log-loss reservado',fmt(r.deltaLog)]] as const).map(([k,v])=><div key={k} className="border border-slate-800 rounded bg-slate-950/60 p-3"><div className="text-[11px] text-slate-400">{k}</div><strong className="text-lg tabular-nums">{v}</strong></div>)}
  </div>
  <p className="text-sm mt-3">{dato?r.mensaje:'Cargando estado…'} {r.estado==='cerrado'?'Una diferencia histórica no demuestra ventaja ni significación.':''}</p>
  <div className="flex flex-wrap gap-2 mt-3">
   {([['Evaluación nueva','motor-prospectiva'],['Modelos','motor-modelos'],['Importancia','motor-importancia'],['Dataset','motor-dataset'],['Cambios','motor-cambios']] as const).map(([k,id])=><button key={id} type="button" className="rounded border border-slate-700 px-2 py-1.5 text-xs text-sky-200 hover:bg-slate-800" onClick={()=>document.getElementById(id)?.scrollIntoView({block:'start',behavior:'smooth'})}>{k} ↓</button>)}
  </div>
 </section>;
}
