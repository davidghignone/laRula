import { useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import type { EstadoHistorial, Tirada } from './historial';
import { construirSerie, fraccionX, secuenciaEnFraccion } from './serieHistorica';
import type { VentanaGrafico } from './serieHistorica';
import MapaRecurrencias from './MapaRecurrenciasPanel';
import { cargarVistaHistorial, VISTA_HISTORIAL_KEY } from './mapaRecurrencias';
import type { VistaHistorial } from './mapaRecurrencias';

interface Props {
  estado:EstadoHistorial;
  numeroActivo:number|null;
  onHover:(numero:number|null)=>void;
  onMarcar:(numero:number)=>void;
}
export default function GraficoHistorial({estado,numeroActivo,onHover,onMarcar}:Props){
  const [vista,setVista]=useState<VistaHistorial>(()=>cargarVistaHistorial(k=>window.localStorage.getItem(k)));
  useEffect(()=>{try{window.localStorage.setItem(VISTA_HISTORIAL_KEY,vista);}catch{/* preferencia opcional */}},[vista]);
  const [ventana,setVentana]=useState<VentanaGrafico>('todo');
  const [dimension,setDimension]=useState({w:640,h:120});
  const [hover,setHover]=useState<Tirada|null>(null);
  const contenedor=useRef<HTMLDivElement>(null);
  const serie=useMemo(()=>construirSerie(estado,ventana),[estado,ventana]);
  const porSecuencia=useMemo(()=>new Map(serie.puntos.map(t=>[t.secuencia,t])),[serie]);
  useEffect(()=>{
    const el=contenedor.current;if(!el)return;
    const medir=()=>{const rect=el.getBoundingClientRect();if(rect.width>0&&rect.height>0)setDimension({w:rect.width,h:rect.height});};
    medir();
    const observer=new ResizeObserver(medir);observer.observe(el);return()=>observer.disconnect();
  },[]);
  const {w,h}=dimension;
  const izquierda=29,derecha=Math.max(izquierda+1,w-12),arriba=8,abajo=Math.max(arriba+1,h-18);
  const x=(s:number)=>izquierda+(derecha-izquierda)*fraccionX(s,serie.inicio,serie.fin);
  const y=(n:number)=>abajo-(abajo-arriba)*n/36;
  const obtenerPunto=(e:MouseEvent<SVGSVGElement>)=>{
    const r=e.currentTarget.getBoundingClientRect();
    if(!r.width||!r.height)return null;
    const px=(e.clientX-r.left)*w/r.width,py=(e.clientY-r.top)*h/r.height;
    if(py<arriba-5||py>abajo+5)return null;
    const sec=secuenciaEnFraccion((px-izquierda)/(derecha-izquierda),serie.inicio,serie.fin);
    return sec===null?null:porSecuencia.get(sec)??null;
  };
  const limpiar=()=>{setHover(null);onHover(null);};
  const detalle=hover&&porSecuencia.get(hover.secuencia)===hover?hover:null;
  const cantidadTicks=Math.max(2,Math.min(9,Math.floor((derecha-izquierda)/70)));
  const ticks=Array.from(new Set(Array.from({length:cantidadTicks},(_,i)=>serie.inicio+Math.round(i*Math.max(0,serie.fin-serie.inicio-1)/(cantidadTicks-1))))).filter(s=>s<serie.fin);
  const etiquetas=h>=110?[0,9,18,27,36]:[0,18,36];
  return <div className="flex flex-col flex-1 min-w-0 min-h-0 px-2 pb-1">
    <div className="shrink-0 flex items-center gap-2 text-[10px] text-gray-400 py-0.5 flex-wrap">
      <div className="inline-flex rounded border border-gray-700 overflow-hidden" role="group" aria-label="Vista del historial">
        <button type="button" aria-pressed={vista==='mapa'} onClick={()=>{limpiar();setVista('mapa');}} className={`px-1.5 py-0.5 ${vista==='mapa'?'bg-sky-900 text-sky-100':'bg-gray-800 text-gray-300'}`}>Mapa</button>
        <button type="button" aria-pressed={vista==='lineas'} onClick={()=>{limpiar();setVista('lineas');}} className={`px-1.5 py-0.5 ${vista==='lineas'?'bg-sky-900 text-sky-100':'bg-gray-800 text-gray-300'}`}>Líneas</button>
      </div>
      <label className="flex items-center gap-1">Historial
        <select aria-label="Ventana del gráfico" value={ventana} onChange={e=>{limpiar();setVentana(e.target.value==='todo'?'todo':Number(e.target.value) as VentanaGrafico);}}
          className="bg-gray-800 text-gray-200 border border-gray-700 rounded px-1 py-0.5">
          <option value="50">Últimas 50</option><option value="100">Últimas 100</option><option value="200">Últimas 200</option><option value="todo">Todo</option>
        </select>
      </label>
      {vista==='mapa'?<>
        <span className="text-sky-400">■ 1</span><span className="text-cyan-300">■ 2</span><span className="text-slate-50">■ 3+ apariciones/col.</span>
        <label className="flex items-center gap-1">Marcar <select aria-label="Número para marcar" value={numeroActivo??''}
          className="bg-gray-800 text-gray-200 border border-gray-700 rounded px-1 py-0.5" onChange={e=>{if(e.target.value!=='')onMarcar(Number(e.target.value));else if(numeroActivo!==null)onMarcar(numeroActivo);}}>
          <option value="">Ninguno</option>{Array.from({length:37},(_,n)=><option key={n} value={n}>{n}</option>)}
        </select></label>
      </>:<><span className="text-sky-300">1–18</span><span className="text-violet-300">19–36</span><span className="text-emerald-400">0 aparte</span></>}
      {serie.faltantes>0&&<span className="text-amber-300 tabular-nums" title="Posiciones sin resultado registrado: las zonas ámbar no son resultados.">⚠ {serie.faltantes} sin resultado</span>}
      <span className="ml-auto tabular-nums">{detalle?`Tirada #${detalle.secuencia+1}: ${detalle.numero}`:numeroActivo!==null?`Marcado: ${numeroActivo}`:`${serie.puntos.length} resultados`}</span>
    </div>
    <div ref={contenedor} className="relative flex-1 min-h-[65px] min-w-0">
      {vista==='mapa'?<MapaRecurrencias serie={serie} ancho={w} alto={h} numeroActivo={numeroActivo} onMarcar={onMarcar}/>:
      !serie.puntos.length?<div className="absolute inset-0 flex items-center justify-center text-xs text-gray-500">{serie.faltantes?`${serie.faltantes} posiciones sin resultado registrado en esta ventana.`:'Sin resultados registrados en esta ventana.'}</div>:
      <svg viewBox={`0 0 ${w} ${h}`} className="block w-full h-full absolute inset-0" role="img" aria-label="Gráfico histórico de resultados de ruleta, de más antiguo a más reciente"
        onMouseMove={e=>{const p=obtenerPunto(e);setHover(p);onHover(p?.numero??null);}}
        onMouseLeave={limpiar} onClick={e=>{const p=obtenerPunto(e);if(p)onMarcar(p.numero);}}>
        <rect x={izquierda} y={arriba} width={derecha-izquierda} height={y(18.5)-arriba} fill="#8b5cf6" opacity=".10"/>
        <rect x={izquierda} y={y(18.5)} width={derecha-izquierda} height={y(.5)-y(18.5)} fill="#38bdf8" opacity=".09"/>
        <line x1={izquierda} x2={derecha} y1={y(18.5)} y2={y(18.5)} stroke="#94a3b8" strokeDasharray="4 3" opacity=".85"/>
        {etiquetas.map(n=><g key={n}><line x1={izquierda} x2={derecha} y1={y(n)} y2={y(n)} stroke={n===0?'#10b981':'#334155'} strokeWidth="1" opacity=".75"/><text x={izquierda-5} y={y(n)+3} textAnchor="end" fontSize="9" fill="#94a3b8">{n}</text></g>)}
        {ticks.map(s=><g key={s}><line x1={x(s)} x2={x(s)} y1={arriba} y2={abajo} stroke="#334155" opacity=".45"/><text x={x(s)} y={h-4} textAnchor={s===serie.inicio?'start':s===serie.fin-1?'end':'middle'} fontSize="9" fill="#94a3b8">{s+1}</text></g>)}
        {serie.huecos.map(g=>{
          const izq=g.inicio===serie.inicio?izquierda:x(g.inicio-.5);
          const der=g.fin===serie.fin?derecha:x(g.fin-.5);
          const ancho=Math.max(0,der-izq);
          return <g key={g.inicio}>
            <title>{`Tiradas #${g.inicio+1} a #${g.fin}: ${g.cantidad} sin resultado registrado`}</title>
            <rect x={izq} y={arriba} width={ancho} height={abajo-arriba} fill="#f59e0b" opacity=".12" stroke="#f59e0b" strokeDasharray="3 3"/>
            {ancho>=70&&<text x={(izq+der)/2} y={(arriba+abajo)/2+3} textAnchor="middle" fontSize="10" fill="#fbbf24">{g.cantidad} sin resultado</text>}
          </g>;
        })}
        {serie.segmentos.map(seg=><polyline key={seg[0].secuencia} points={seg.map(p=>`${x(p.secuencia)},${y(p.numero)}`).join(' ')} fill="none" stroke="#94a3b8" strokeWidth="1.15" strokeLinejoin="round" opacity=".88"/>)}
        {serie.puntos.map(p=><circle key={p.secuencia} cx={x(p.secuencia)} cy={y(p.numero)} r={serie.puntos.length>150?1.4:2.2} fill={p.numero===0?'#34d399':'#cbd5e1'}/>)}
        {numeroActivo!==null&&<g pointerEvents="none">
          <line x1={izquierda} x2={derecha} y1={y(numeroActivo)} y2={y(numeroActivo)} stroke="#f8fafc" opacity=".55" strokeDasharray="3 3"/>
          {serie.puntos.filter(p=>p.numero===numeroActivo).map(p=><circle key={p.secuencia} cx={x(p.secuencia)} cy={y(p.numero)} r="4" fill="#f8fafc" stroke="#111827" strokeWidth="1.2"/>)}
        </g>}
      </svg>}
    </div>
  </div>;
}
