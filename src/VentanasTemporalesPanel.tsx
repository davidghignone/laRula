import {useMemo,useState} from 'react';
import type {EstadoHistorial} from './historial';
import type {FiltroSentido} from './estadistica';
import {compararVentanas,proporcion,diferencia,SECTORES_RUEDA} from './ventanasTemporales';
import type {ResumenVentana,VentanaTemporal} from './ventanasTemporales';

const panel='rounded-2xl border border-gray-800 bg-gray-900 p-3 sm:p-4 min-w-0';
const ctrl='rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100';
const td='p-2 whitespace-nowrap text-right tabular-nums';
const fmt=(v:number|null,d=2)=>v===null?'—':v.toLocaleString('es-AR',{minimumFractionDigits:d,maximumFractionDigits:d});
const pct=(v:number|null)=>v===null?'—':fmt(v*100,1)+'%';
const signo=(v:number|null,d=2)=>v===null?'—':(v>0?'+':'')+fmt(v,d);
const nombre=(v:VentanaTemporal)=>v==='todo'?'Histórico':`Últ. ${v}`;
const nums=Array.from({length:37},(_,n)=>n);
function Rango({v}:{v:ResumenVentana}){return <span title={`${v.posiciones} posiciones · ${v.conocidas} resultados · ${v.huecos} huecos`}>{v.posiciones?`#${v.inicio+1}–${v.fin}`:'—'}</span>;}
function SelectorNumero({etiqueta,valor,onChange}:{etiqueta:string;valor:number;onChange:(n:number)=>void}){
 return <label className="flex items-center gap-1 text-xs text-slate-400">{etiqueta}<select className={ctrl} value={valor} onChange={e=>onChange(Number(e.target.value))}>{nums.map(n=><option key={n} value={n}>{n}</option>)}</select></label>;
}
type Metrica='frecuencia'|'conteo'|'mediana'|'intervalos';
export default function VentanasTemporalesPanel({estado}:{estado:EstadoHistorial}){
 const [numero,setNumero]=useState(0),[origen,setOrigen]=useState(0),[destino,setDestino]=useState(0);
 const [sentido,setSentido]=useState<FiltroSentido>('todos');
 const [metrica,setMetrica]=useState<Metrica>('frecuencia');
 const [verTodos,setVerTodos]=useState(false);
 const ventanas=useMemo(()=>compararVentanas(estado,sentido),[estado,sentido]);
 const fin=estado.siguienteSecuencia;
 const celdaNumero=(v:ResumenVentana,n:number)=>{
  const p=v.perfiles[n];
  if(metrica==='conteo')return String(p.conteo);
  if(metrica==='mediana')return fmt(p.recurrencia.mediana,1);
  if(metrica==='intervalos')return String(p.recurrencia.n);
  return pct(p.frecuencia);
 };
 return <section className={panel}>
  <h3 className="font-semibold">Comparación de ventanas temporales</h3>
  <p className="text-xs text-slate-400 mt-1">Exploración descriptiva de diferentes escalas de la sesión activa. Las ventanas recientes se solapan y no son muestras independientes.</p>
  <div className="mt-3 space-y-1.5">
   {ventanas.map(({ventana,reciente:r})=><div key={ventana} className="flex gap-2 items-center text-xs">
    <span className="w-16 shrink-0 text-slate-300">{nombre(ventana)}</span>
    <div className="flex-1 bg-slate-950 border border-slate-800 rounded h-4 overflow-hidden flex justify-end">
      <div className="h-full bg-sky-900/80 flex items-center justify-end" style={{width:`${fin?100*r.posiciones/fin:0}%`}}><span className="sr-only">{r.posiciones} posiciones</span></div>
    </div><span className="w-[90px] shrink-0 text-right font-mono">{r.conocidas}/{r.posiciones}</span>
   </div>)}
   <p className="text-[11px] text-slate-400">La longitud representa posiciones dentro de la sesión; resultados conocidos / posiciones a la derecha.</p>
  </div>
  <div className="overflow-x-auto mt-3">
   <table className="w-full text-xs"><thead className="text-slate-400"><tr>{['Ventana','Rango','Posiciones','Resultados','Huecos','Pares válidos','Distancia media'].map(t=><th key={t} className={td+' first:text-left'}>{t}</th>)}</tr></thead><tbody>
    {ventanas.map(({ventana,reciente:r})=><tr key={ventana} className="border-t border-slate-800"><th scope="row" className={td+' text-left'}>{nombre(ventana)}</th><td className={td}><Rango v={r}/></td><td className={td}>{r.posiciones}</td><td className={td}>{r.conocidas}</td><td className={td}>{r.huecos}</td><td className={td}>{r.pares}</td><td className={td}>{fmt(r.distanciaMedia)}</td></tr>)}
   </tbody></table>
  </div>
  <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 mt-4">
   <div className="rounded-xl bg-slate-950/50 border border-slate-800 p-3 min-w-0">
    <div className="flex justify-between gap-2 flex-wrap"><h4 className="font-medium text-sm">Frecuencia y recurrencia</h4><SelectorNumero etiqueta="Número" valor={numero} onChange={setNumero}/></div>
    <div className="overflow-x-auto mt-2"><table className="w-full text-xs"><thead className="text-slate-400"><tr>{['Ventana','Conteo','Frec.','Intervalos','Mediana','CV','Inciertos'].map(t=><th key={t} className={td+' first:text-left'}>{t}</th>)}</tr></thead><tbody>
     {ventanas.map(({ventana,reciente:r})=>{const p=r.perfiles[numero];return <tr key={ventana} className="border-t border-slate-800"><th scope="row" className={td+' text-left'}>{nombre(ventana)}</th><td className={td}>{p.conteo}/{r.conocidas}</td><td className={td}>{pct(p.frecuencia)}</td><td className={td}>{p.recurrencia.n}</td><td className={td}>{fmt(p.recurrencia.mediana,1)}</td><td className={td}>{pct(p.recurrencia.cv)}</td><td className={td}>{p.inciertos}</td></tr>;})}
    </tbody></table></div>
    <p className="text-[11px] text-slate-400 mt-2">Δ mediano en tiradas. Los intervalos que cruzan huecos o límites no se contabilizan como completos. CV requiere al menos dos.</p>
   </div>
   <div className="rounded-xl bg-slate-950/50 border border-slate-800 p-3 min-w-0">
    <div className="flex flex-wrap justify-between gap-2"><h4 className="font-medium text-sm">Transiciones registradas</h4><select aria-label="Sentido del destino" className={ctrl} value={sentido} onChange={e=>setSentido(e.target.value as FiltroSentido)}><option value="todos">Ambos sentidos</option><option value="horario">Horario</option><option value="antihorario">Antihorario</option></select></div>
    <div className="flex gap-2 flex-wrap mt-2"><SelectorNumero etiqueta="Origen" valor={origen} onChange={setOrigen}/><SelectorNumero etiqueta="Destino" valor={destino} onChange={setDestino}/></div>
    <div className="overflow-x-auto mt-2"><table className="w-full text-xs"><thead className="text-slate-400"><tr>{['Ventana','Pares del filtro','Coincidencias','Total del origen','Frec. histórica'].map(t=><th key={t} className={td+' first:text-left'}>{t}</th>)}</tr></thead><tbody>
     {ventanas.map(({ventana,reciente:r})=><tr key={ventana} className="border-t border-slate-800"><th scope="row" className={td+' text-left'}>{nombre(ventana)}</th><td className={td}>{r.paresSentido}</td><td className={td}>{r.matriz[origen][destino]}</td><td className={td}>{r.origenes[origen]}</td><td className={td}>{pct(proporcion(r.matriz[origen][destino],r.origenes[origen]))}</td></tr>)}
    </tbody></table></div>
    <p className="text-[11px] text-slate-400 mt-2">Solo pares adyacentes dentro de la ventana; se filtra el sentido del destino sin crear adyacencias artificiales.</p>
   </div>
  </div>
  <div className="mt-4">
   <h4 className="font-medium text-sm">Distribución por sectores de rueda</h4>
   <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 my-2">
    {SECTORES_RUEDA.map((ns,i)=><div key={i} className="bg-slate-950/60 rounded p-2"><div className="text-xs font-semibold text-slate-300">Sector {i+1} · {ns.length}/37</div><p className="font-mono text-[10px] text-slate-400 break-words mt-1">{ns.join(' · ')}</p></div>)}
   </div>
   <div className="overflow-x-auto"><table className="w-full text-xs"><thead className="text-slate-400"><tr><th className={td+' text-left'}>Ventana</th>{SECTORES_RUEDA.map((_,i)=><th key={i} className={td}>Sector {i+1}</th>)}</tr></thead><tbody>{ventanas.map(({ventana,reciente:r})=><tr key={ventana} className="border-t border-slate-800"><th scope="row" className={td+' text-left'}>{nombre(ventana)}</th>{r.sectores.map(s=><td key={s.sector} className={td}>{s.conteo}/{r.conocidas} · {pct(s.frecuencia)}</td>)}</tr>)}</tbody></table></div>
  </div>
  <div className="mt-4 border-t border-slate-800 pt-3">
   <h4 className="font-medium text-sm">Comparación con el período anterior no solapado</h4>
   <p className="text-xs text-slate-400 mt-1">Compara cada ventana reciente con las mismas posiciones inmediatamente anteriores. Requiere ambas ventanas de longitud completa; los huecos se muestran y pueden limitar la interpretación.</p>
   <div className="overflow-x-auto mt-2"><table className="w-full text-xs"><thead className="text-slate-400"><tr>{['Ventana','Rango anterior','N anterior / reciente','Huecos ant. / rec.','Dif. números','Dif. sectores','Δ distancia','Δ frecuencia n.º '+numero].map(t=><th key={t} className={td+' first:text-left'}>{t}</th>)}</tr></thead><tbody>
    {ventanas.filter(v=>v.ventana!=='todo').map(({ventana,reciente:r,anterior:a,diferenciaNumeros,diferenciaSectores,diferenciaDistancia})=>{
     const delta=a?diferencia(r.perfiles[numero].frecuencia,a.perfiles[numero].frecuencia):null;
     return <tr key={ventana} className="border-t border-slate-800"><th scope="row" className={td+' text-left'}>{nombre(ventana)}</th><td className={td}>{a?<Rango v={a}/>: '—'}</td><td className={td}>{a?`${a.conocidas} / ${r.conocidas}`:'—'}</td><td className={td}>{a?`${a.huecos} / ${r.huecos}`:'—'}</td><td className={td}>{pct(diferenciaNumeros)}</td><td className={td}>{pct(diferenciaSectores)}</td><td className={td}>{signo(diferenciaDistancia)}</td><td className={td}>{delta===null?'—':`${signo(delta*100,1)} pp`}</td></tr>;
    })}
   </tbody></table></div>
   <p className="text-[11px] text-slate-400 mt-2">Diferencia de distribuciones: 0% idénticas, 100% sin coincidencia. Δ = reciente menos anterior; pp = puntos porcentuales. No implica significancia, independencia ni predicción.</p>
  </div>
  <div className="mt-4 border-t border-slate-800 pt-3">
   <div className="flex justify-between gap-2 flex-wrap"><button type="button" aria-expanded={verTodos} onClick={()=>setVerTodos(v=>!v)} className="font-medium text-sm text-sky-200">{verTodos?'▾':'▸'} Tabla comparativa de los 37 números</button>
   {verTodos&&<select aria-label="Métrica de tabla" className={ctrl} value={metrica} onChange={e=>setMetrica(e.target.value as Metrica)}><option value="frecuencia">Frecuencia</option><option value="conteo">Conteos</option><option value="mediana">Mediana de intervalos</option><option value="intervalos">Intervalos completos</option></select>}</div>
   {verTodos&&<div className="overflow-x-auto mt-2"><table className="w-full text-xs"><thead className="text-slate-400"><tr><th className={td+' text-left'}>N.º</th>{ventanas.map(v=><th key={v.ventana} className={td}>{nombre(v.ventana)}</th>)}</tr></thead><tbody>
    {nums.map(n=><tr key={n} className="border-t border-slate-800"><th scope="row" className={td+' text-left'}><button type="button" onClick={()=>setNumero(n)} className="rounded px-2 py-1 bg-slate-800">{n}</button></th>{ventanas.map(v=><td key={v.ventana} className={td}>{celdaNumero(v.reciente,n)}</td>)}</tr>)}
   </tbody></table></div>}
  </div>
 </section>;
}
