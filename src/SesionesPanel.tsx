import { useState } from 'react';
import { contextoEn, resumirSegmentos, sesionActiva } from './sesiones';
import type { ColeccionSesiones, Rebote, TipoCambio } from './sesiones';
const panel='rounded-2xl border border-gray-800 bg-gray-900 p-4';
const btn='rounded-lg border border-gray-700 bg-gray-800 px-2.5 py-1.5 text-xs hover:bg-gray-700 disabled:opacity-40';
const etiqueta=(tipo:TipoCambio,n:number|null)=>n===null?'Sin registrar':`${tipo==='crupier'?'Turno':'Bola'} ${n}`;
export function BarraContexto({coleccion,onSeleccionar,onNueva,onCambio,onAnular,onRebote}:{coleccion:ColeccionSesiones;onSeleccionar:(id:number)=>void;onNueva:()=>void;onCambio:(t:TipoCambio)=>void;onAnular:(t:TipoCambio)=>void;onRebote:(seq:number,r:Rebote|null)=>void}){
  const s=sesionActiva(coleccion), next=s.estado.siguienteSecuencia;
  const ctx=contextoEn(s);
  const ultima=s.estado.historial[s.estado.historial.length-1];
  const sec=ultima&&ultima.secuencia===next-1?ultima.secuencia:null;
  const observado=s.observaciones.find(o=>o.secuencia===sec)?.rebote??null;
  return <div className="flex flex-wrap gap-x-4 gap-y-2 items-center rounded-xl bg-gray-900 border border-gray-800 px-3 py-2 shrink-0 text-xs">
    <div className="flex flex-wrap gap-1.5 items-center">
      <label htmlFor="sesion-activa" className="text-gray-400">Sesión</label>
      <select id="sesion-activa" className="bg-gray-800 border border-gray-700 rounded-md px-2 py-1 max-w-[180px]" value={s.id} onChange={e=>onSeleccionar(Number(e.target.value))}>{coleccion.sesiones.map(x=><option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
      <button type="button" className={btn} onClick={onNueva}>+ Sesión</button>
    </div>
    {(['crupier','bola'] as const).map(tipo=>{
      const e=ctx[tipo],pendiente=e?.desde===next;
      return <div key={tipo} className="flex flex-wrap gap-1.5 items-center">
        <span className="text-gray-400">{tipo==='crupier'?'Crupier':'Bola'}: <strong className="text-gray-100">{etiqueta(tipo,e?.ordinal??null)}</strong>{e&&<span> · {next-e.desde} posiciones</span>}</span>
        <button type="button" disabled={pendiente} className={btn} onClick={()=>onCambio(tipo)} title="Marca el cambio desde la próxima tirada">{e?'Cambio':'Registrar'}</button>
        {pendiente&&<button type="button" className={btn} onClick={()=>onAnular(tipo)} title="Anular cambio todavía sin tiradas">↶</button>}
      </div>;
    })}
    <div className="flex flex-wrap items-center gap-1">
      <span className="text-gray-400">Rebote observado {sec===null?'—':`#${sec+1}`}:</span>
      {(['bajo','medio','alto'] as const).map(r=><button type="button" key={r} className={`${btn} ${observado===r?'border-cyan-400 text-cyan-200':''}`} disabled={sec===null} aria-pressed={observado===r} onClick={()=>sec!==null&&onRebote(sec,observado===r?null:r)}>{r==='bajo'?'Poco':r==='medio'?'Medio':'Mucho'}</button>)}
    </div>
  </div>;
}
function Editar({nombre,mesa,onGuardar}:{nombre:string;mesa:string;onGuardar:(nombre:string,mesa:string)=>void}){
  const [n,setN]=useState(nombre),[m,setM]=useState(mesa);
  return <form className="flex flex-wrap gap-2 items-end" onSubmit={e=>{e.preventDefault();if(n.trim())onGuardar(n,m);}}>
    <label className="text-xs text-gray-400">Nombre<input required maxLength={100} className="block bg-gray-800 border border-gray-700 rounded px-3 py-2 text-white" value={n} onChange={e=>setN(e.target.value)}/></label>
    <label className="text-xs text-gray-400">Mesa / ruleta (alias opcional)<input maxLength={100} className="block bg-gray-800 border border-gray-700 rounded px-3 py-2 text-white" value={m} onChange={e=>setM(e.target.value)}/></label>
    <button type="submit" className={btn}>Guardar nombre y mesa</button>
  </form>;
}
export default function SesionesPanel({coleccion,onSeleccionar,onNueva,onEditar,onEliminar,onRebote}:{coleccion:ColeccionSesiones;onSeleccionar:(id:number)=>void;onNueva:()=>void;onEditar:(n:string,m:string)=>void;onEliminar:(id:number)=>void;onRebote:(seq:number,r:Rebote|null)=>void}){
  const s=sesionActiva(coleccion),segmentos=resumirSegmentos(s);
  const [pagina,setPagina]=useState(0);
  const lista=[...s.estado.historial].reverse(),pags=Math.max(1,Math.ceil(lista.length/30)),p=Math.min(pagina,pags-1);
  const obs=new Map(s.observaciones.map(o=>[o.secuencia,o.rebote]));
  return <main className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1 pb-3">
    <section className={panel}>
      <div className="flex justify-between items-center flex-wrap gap-2"><div><h2 className="font-semibold text-lg">Sesiones y contexto</h2><p className="text-xs text-gray-400">Historiales independientes por mesa o período de observación.</p></div><button type="button" onClick={onNueva} className={btn}>+ Nueva sesión</button></div>
      <div className="overflow-x-auto mt-3"><table className="w-full text-xs text-left whitespace-nowrap"><thead className="text-gray-400"><tr>{['Sesión','Mesa','Creada','Resultados','Huecos','Acción'].map(t=><th className="p-2" key={t}>{t}</th>)}</tr></thead><tbody>{coleccion.sesiones.map(x=><tr key={x.id} className={`border-t border-gray-800 ${s.id===x.id?'bg-gray-800/70':''}`}><td className="p-2">{x.nombre}{s.id===x.id?' (activa)':''}</td><td className="p-2">{x.mesa||'—'}</td><td className="p-2">{new Date(x.creada).toLocaleDateString('es-AR')}</td><td className="p-2">{x.estado.historial.length}</td><td className="p-2">{x.estado.siguienteSecuencia-x.estado.historial.length}</td><td className="p-2 flex gap-2"><button title="Abrir sesión" className={btn} type="button" disabled={x.id===s.id} onClick={()=>onSeleccionar(x.id)}>Abrir</button><button className={btn} type="button" disabled={coleccion.sesiones.length===1} onClick={()=>onEliminar(x.id)}>Eliminar</button></td></tr>)}</tbody></table></div>
    </section>
    <section className={panel}><h2 className="font-semibold mb-3">Datos de la sesión activa</h2><Editar key={`${s.id}:${s.nombre}:${s.mesa}`} nombre={s.nombre} mesa={s.mesa} onGuardar={onEditar}/></section>
    <section className={panel}><h2 className="font-semibold">Segmentos de contexto</h2><p className="text-xs text-gray-400 mt-1">Cada cambio registrado divide el historial; los tramos previos desconocidos no se etiquetan a posteriori.</p>
      <div className="overflow-x-auto mt-3"><table className="w-full text-xs text-left whitespace-nowrap"><thead className="text-gray-400"><tr>{['Posiciones','Crupier','Bola','Resultados','Huecos','Rebote poco','Medio','Mucho','Sin observar'].map(t=><th key={t} className="p-2">{t}</th>)}</tr></thead><tbody>{segmentos.map(x=><tr key={x.inicio} className="border-t border-gray-800"><td className="p-2">{x.inicio+1}–{x.fin}</td><td className="p-2">{etiqueta('crupier',x.crupier)}</td><td className="p-2">{etiqueta('bola',x.bola)}</td><td className="p-2">{x.n}</td><td className="p-2">{x.huecos}</td><td className="p-2">{x.bajo}</td><td className="p-2">{x.medio}</td><td className="p-2">{x.alto}</td><td className="p-2">{x.n-x.bajo-x.medio-x.alto}</td></tr>)}</tbody></table></div>
      {!segmentos.length&&<p className="text-sm text-gray-400 py-3">Sin tiradas todavía.</p>}
    </section>
    <section className={panel}><h2 className="font-semibold">Observaciones por tirada</h2><p className="text-xs text-gray-400 mt-1">Podés corregir una anotación después. Las categorías son visuales, no mediciones de peso.</p>
      <div className="overflow-x-auto mt-3"><table className="w-full text-xs text-left whitespace-nowrap"><thead className="text-gray-400"><tr>{['Posición','Número','Crupier','Bola','Rebote observado'].map(t=><th className="p-2" key={t}>{t}</th>)}</tr></thead><tbody>{lista.slice(p*30,p*30+30).map(t=>{const ctx=contextoEn(s,t.secuencia);return <tr key={t.secuencia} className="border-t border-gray-800"><td className="p-2">{t.secuencia+1}</td><td className="p-2 font-mono">{t.numero}</td><td className="p-2">{etiqueta('crupier',ctx.crupier?.ordinal??null)}</td><td className="p-2">{etiqueta('bola',ctx.bola?.ordinal??null)}</td><td className="p-2"><select aria-label={`Rebote de tirada ${t.secuencia+1}`} className="bg-gray-800 border border-gray-700 rounded px-2 py-1" value={obs.get(t.secuencia)??''} onChange={e=>onRebote(t.secuencia,e.target.value?e.target.value as Rebote:null)}><option value="">Sin observar</option><option value="bajo">Poco</option><option value="medio">Medio</option><option value="alto">Mucho</option></select></td></tr>;})}</tbody></table></div>
      <div className="flex justify-between mt-3"><button className={btn} disabled={p===0} onClick={()=>setPagina(p-1)} type="button">Anterior</button><span className="text-xs text-gray-400">Página {p+1}/{pags}</span><button className={btn} disabled={p+1>=pags} onClick={()=>setPagina(p+1)} type="button">Siguiente</button></div>
    </section>
    <p className="text-xs text-gray-400">Las demás pestañas utilizan exclusivamente la sesión activa completa. Los cambios de crupier o bola son registros descriptivos; no alteran las señales ni demuestran dependencia física de los resultados.</p>
  </main>;
}
