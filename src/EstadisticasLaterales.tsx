import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Tirada } from './historial';
import { alternarPlegada, cargarPlegadas, PLEGADAS_KEY, capacidadHistorial, filasVisibles, ALTO_FILA, SEPARACION_FILA, COLUMNAS_HISTORIAL } from './preferenciasEstadisticas';
import type { TarjetaId } from './preferenciasEstadisticas';

export function useTarjetasPlegadas(){
  const [plegadas,setPlegadas]=useState(()=>cargarPlegadas(k=>window.localStorage.getItem(k)));
  useEffect(()=>{
    try{window.localStorage.setItem(PLEGADAS_KEY,JSON.stringify(plegadas));}catch{/* Preferencia visual: permanece en memoria. */}
  },[plegadas]);
  return {plegadas,alternar:(id:TarjetaId)=>setPlegadas(prev=>alternarPlegada(prev,id))};
}

interface TarjetaProps {
  id:TarjetaId; titulo:ReactNode; plegada:boolean; onAlternar:()=>void;
  className?:string; claseTitulo?:string; extra?:ReactNode; acciones?:ReactNode; children:ReactNode;
}
export function TarjetaPlegable({id,titulo,plegada,onAlternar,className='',claseTitulo='',extra,acciones,children}:TarjetaProps){
  const panelId=`estadisticas-contenido-${id}`;
  return <section className={`rounded-xl border flex flex-col min-w-0 ${className}`}>
    <div className="flex items-center gap-1 shrink-0 min-w-0">
      <button type="button" aria-expanded={!plegada} aria-controls={panelId} onClick={onAlternar}
        className={`flex flex-1 min-w-0 items-center justify-between gap-1 rounded text-left focus-visible:outline focus-visible:outline-cyan-400 p-0.5 ${claseTitulo}`}
        title={plegada?'Mostrar contenido':'Ocultar contenido'}>
        <span className="min-w-0 font-bold uppercase">{titulo}</span>
        <span aria-hidden="true" className="shrink-0 text-gray-400 text-[11px]">{plegada?'▸':'▾'}</span>
      </button>
      {extra}
      {acciones}
    </div>
    <div id={panelId} className={plegada?'hidden':id==='historial'?'flex flex-1 flex-col min-h-0 mt-1':'mt-1'}>
      {!plegada&&children}
    </div>
  </section>;
}

interface HistorialProps {
  tiradas:readonly Tirada[]; secuencias:ReadonlySet<number>; numeroActivo:number|null; ultimoConocido:boolean;
  onMarcar:(n:number)=>void; onHover:(n:number|null)=>void; onBorrar:(secuencia:number)=>void; colorTexto:(n:number)=>string;
}
export function HistorialAdaptable({tiradas,secuencias,numeroActivo,ultimoConocido,onMarcar,onHover,onBorrar,colorTexto}:HistorialProps){
  const ref=useRef<HTMLDivElement>(null);
  const [alto,setAlto]=useState(168);
  useEffect(()=>{
    const el=ref.current;if(!el)return;
    const medir=()=>{const h=el.clientHeight;if(h>0)setAlto(h);};
    medir();
    if(typeof ResizeObserver==='undefined'){window.addEventListener('resize',medir);return()=>window.removeEventListener('resize',medir);}
    const observador=new ResizeObserver(medir);observador.observe(el);return()=>observador.disconnect();
  },[]);
  const visibles=tiradas.slice(0,capacidadHistorial(alto));
  const filas= Math.min(filasVisibles(alto),Math.ceil(visibles.length/COLUMNAS_HISTORIAL));
  // Las filas aprovechan el alto sobrante sin deformarse si hay pocos resultados.
  const altoFila=Math.max(ALTO_FILA,Math.min(32,Math.floor((alto-(filas-1)*SEPARACION_FILA)/Math.max(1,filas))));
  return <div ref={ref} className="flex-1 min-h-0 overflow-hidden" aria-label={`Mostrando ${visibles.length} de ${tiradas.length} resultados más recientes`}>
    {visibles.length===0?<p className="text-xs text-neutral-500">Cargá tu primer número arriba (0-36) y apretá Enter.</p>:
      <div className="grid grid-cols-12 gap-[2px]" style={{gridAutoRows:`${altoFila}px`}}>
        {visibles.map((t,i)=>{
          const esUltimo=i===0&&ultimoConocido;
          const marcado=numeroActivo===t.numero;
          const hayHuecoAntes=t.secuencia>0&&!secuencias.has(t.secuencia-1);
          return <button key={t.secuencia} type="button" onClick={()=>onMarcar(t.numero)}
            onMouseEnter={()=>onHover(t.numero)} onMouseLeave={()=>onHover(null)}
            onContextMenu={e=>{e.preventDefault();onBorrar(t.secuencia);}}
            title={`Tirada #${t.secuencia+1}: ${t.numero}${hayHuecoAntes?' · Hueco previo':''}`}
            className={`min-w-0 flex items-center justify-center text-[10px] font-mono rounded-[2px] border transition-colors cursor-pointer ${marcado?'bg-white/80 border-white text-black font-bold':esUltimo?'bg-white/40 border-white/80 text-white':i<12?'bg-transparent border-transparent':'bg-[#181818] border-[#2f2f2f]'} ${marcado||esUltimo?'':colorTexto(t.numero)}`}>
            {t.numero}{hayHuecoAntes&&<span className="text-amber-400 text-[8px]" aria-label="Hueco previo">·</span>}
          </button>;
        })}
      </div>}
  </div>;
}
