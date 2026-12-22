import { useEffect, useRef, useState } from 'react';
import type { ReactNode, PointerEvent, KeyboardEvent } from 'react';
import { ALTURA_INICIAL, ALTURA_KEY, ALTURA_MAXIMA, ALTURA_MINIMA, cargarAltura, limitarAltura, moverAltura, ANCHO_SEPARADOR, cargarDistribucion, deltaEnPorcentaje, DISTRIBUCION_KEY, MINIMOS, moverSeparador, nuevaDistribucion } from './distribucionPaneles';
import type { Proporciones, Separador } from './distribucionPaneles';

type PanelId=0|1|2|3;
interface Props { cilindro:ReactNode; tapete:ReactNode; estadisticas:ReactNode; grafico:ReactNode; leyenda:ReactNode }
const nombres=['Cilindro','Tapete de apuestas','Estadísticas e historial','Gráfico histórico'];
type Arrastre={ id:Separador; puntero:number; x:number; ancho:number; inicio:Proporciones };
export default function PanelesRedimensionables({cilindro,tapete,estadisticas,grafico,leyenda}:Props){
  const [proporciones,setProporciones]=useState(()=>cargarDistribucion(key=>window.localStorage.getItem(key)));
  const [altura,setAltura]=useState(()=>cargarAltura(key=>window.localStorage.getItem(key)));
  const [arrastreAltura,setArrastreAltura]=useState(false);
  const dragAltura=useRef<{puntero:number;y:number;alto:number;inicio:number}|null>(null);
  const [maximizado,setMaximizado]=useState<PanelId|null>(null);
  const [arrastrando,setArrastrando]=useState<Separador|null>(null);
  const [aviso,setAviso]=useState('');
  const grid=useRef<HTMLDivElement|null>(null);
  const drag=useRef<Arrastre|null>(null);
  useEffect(()=>{
    try{window.localStorage.setItem(DISTRIBUCION_KEY,JSON.stringify(proporciones));window.localStorage.setItem(ALTURA_KEY,JSON.stringify(altura));setAviso('');}
    catch{setAviso('No se pudo guardar la distribución; sigue disponible en esta visita.');}
  },[proporciones,altura]);
  const cancelar=()=>{drag.current=null;setArrastrando(null);dragAltura.current=null;setArrastreAltura(false);};
  const comenzar=(e:PointerEvent<HTMLDivElement>,id:Separador)=>{
    if(e.button!==0||drag.current||dragAltura.current||maximizado!==null||!grid.current)return;
    const ancho=grid.current.getBoundingClientRect().width;
    if(ancho<=2*ANCHO_SEPARADOR)return;
    e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
    drag.current={id,puntero:e.pointerId,x:e.clientX,ancho,inicio:[...proporciones]};setArrastrando(id);
  };
  const mover=(e:PointerEvent<HTMLDivElement>)=>{
    const d=drag.current;if(!d||d.puntero!==e.pointerId)return;
    setProporciones(moverSeparador(d.inicio,d.id,deltaEnPorcentaje(e.clientX-d.x,d.ancho)));
  };
  const terminar=(e:PointerEvent<HTMLDivElement>)=>{
    if(drag.current?.puntero!==e.pointerId)return;
    cancelar();if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const teclado=(e:KeyboardEvent<HTMLDivElement>,i:Separador)=>{
    let delta:number|undefined;
    if(e.key==='ArrowLeft')delta=e.shiftKey?-5:-1;
    if(e.key==='ArrowRight')delta=e.shiftKey?5:1;
    if(e.key==='Home')delta=-100;
    if(e.key==='End')delta=100;
    if(delta===undefined)return;
    e.preventDefault();setProporciones(prev=>moverSeparador(prev,i,delta!));
  };
  const reset=()=>{cancelar();setMaximizado(null);setProporciones(nuevaDistribucion());setAltura(ALTURA_INICIAL);};
  const alternarMax=(id:PanelId)=>{cancelar();setMaximizado(v=>v===id?null:id);};
  const separador=(i:Separador)=>{
    const valor=i===0?proporciones[0]:proporciones[0]+proporciones[1];
    const min=i===0?MINIMOS[0]:proporciones[0]+MINIMOS[1];
    const max=i===0?proporciones[0]+proporciones[1]-MINIMOS[1]:100-MINIMOS[2];
    return <div style={{gridColumn:i===0?2:4,gridRow:i===0?1:"1 / 4"}} role="separator" tabIndex={0} aria-label={`Ajustar ancho entre ${nombres[i]} y ${nombres[i+1]}`}
      aria-orientation="vertical" aria-valuemin={min} aria-valuemax={max} aria-valuenow={valor}
      className={`${maximizado!==null?'hidden':'hidden lg:flex'} cursor-col-resize items-center justify-center select-none touch-none outline-none focus-visible:bg-cyan-900/50 group`}
      onPointerDown={e=>comenzar(e,i)} onPointerMove={mover} onPointerUp={terminar} onPointerCancel={terminar}
      onLostPointerCapture={e=>{if(drag.current?.puntero===e.pointerId)cancelar();}}
      onKeyDown={e=>teclado(e,i)} title="Arrastrar para ajustar el ancho">
      <div className={`w-1 h-14 rounded-full transition-colors ${arrastrando===i?'bg-cyan-400':'bg-gray-700 group-hover:bg-cyan-400 group-focus-visible:bg-cyan-400'}`}/>
    </div>;
  };
  const separadorAltura=<div role="separator" tabIndex={0} aria-label="Ajustar altura del gráfico"
    aria-orientation="horizontal" aria-valuemin={ALTURA_MINIMA} aria-valuemax={ALTURA_MAXIMA} aria-valuenow={altura}
    style={{gridColumn:'1 / 4',gridRow:2}}
    className={`${maximizado!==null?'hidden':'hidden lg:flex'} cursor-row-resize items-center justify-center select-none touch-none outline-none focus-visible:bg-cyan-900/50 group`}
    title="Arrastrá hacia arriba para ampliar el gráfico"
    onPointerDown={e=>{
      if(e.button!==0||drag.current||dragAltura.current||!grid.current||maximizado!==null)return;
      const alto=grid.current.getBoundingClientRect().height;if(alto<=ANCHO_SEPARADOR)return;
      e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
      dragAltura.current={puntero:e.pointerId,y:e.clientY,alto,inicio:altura};setArrastreAltura(true);
    }}
    onPointerMove={e=>{const d=dragAltura.current;if(d?.puntero===e.pointerId)setAltura(moverAltura(d.inicio,e.clientY-d.y,d.alto));}}
    onPointerUp={e=>{if(dragAltura.current?.puntero===e.pointerId){cancelar();if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}}}
    onPointerCancel={e=>{if(dragAltura.current?.puntero===e.pointerId)cancelar();}}
    onLostPointerCapture={e=>{if(dragAltura.current?.puntero===e.pointerId)cancelar();}}
    onKeyDown={e=>{
      const paso=e.shiftKey?5:1;
      if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
      e.preventDefault();setAltura(a=>limitarAltura(e.key==='Home'?ALTURA_MINIMA:e.key==='End'?ALTURA_MAXIMA:a+(e.key==='ArrowUp'?paso:-paso)));
    }}>
    <div className={`h-1 w-14 rounded-full transition-colors ${arrastreAltura?'bg-cyan-400':'bg-gray-700 group-hover:bg-cyan-400 group-focus-visible:bg-cyan-400'}`}/>
  </div>;
  const posiciones=[{gridColumn:1,gridRow:1},{gridColumn:3,gridRow:1},{gridColumn:5,gridRow:'1 / 4'},{gridColumn:'1 / 4',gridRow:3}];
  const panel=(id:PanelId,contenido:ReactNode)=> <section aria-label={nombres[id]}
    style={maximizado===null?posiciones[id]:{gridColumn:1,gridRow:1}}
    className={`${maximizado!==null&&maximizado!==id?'hidden':'flex'} min-w-0 min-h-0 flex-col rounded-2xl bg-gray-900 border border-gray-800 overflow-hidden lg:h-full ${id===3?'h-[220px] shrink-0':''}`}>
      <div className="shrink-0 bg-gray-900 border-b border-gray-800 px-3 py-1.5 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-gray-300 truncate">{nombres[id]}</span>
        <button type="button" onClick={()=>alternarMax(id)} aria-pressed={maximizado===id}
          className="shrink-0 rounded px-2 py-1 text-xs text-gray-300 bg-gray-800 hover:bg-cyan-900 focus-visible:outline focus-visible:outline-cyan-400"
          title={maximizado===id?'Volver a cuatro paneles':`Ampliar ${nombres[id]}`}>{maximizado===id?'Restaurar ↙':'Ampliar ↗'}</button>
      </div>
      <div className={`flex flex-col min-w-0 flex-1 ${id===0?'min-h-[280px] lg:min-h-0':'min-h-0'} overflow-auto`}>{contenido}</div>
    </section>;
  const columnas=maximizado===null
    ? `minmax(0,${proporciones[0]}fr) ${ANCHO_SEPARADOR}px minmax(0,${proporciones[1]}fr) ${ANCHO_SEPARADOR}px minmax(0,${proporciones[2]}fr)`
    : 'minmax(0,1fr)';
  const filas=maximizado===null?
    `minmax(0,${100-altura}fr) ${ANCHO_SEPARADOR}px minmax(125px,${altura}fr)`:'minmax(0,1fr)';
  return <div className="flex flex-col flex-1 min-h-0 min-w-0 gap-2 overflow-y-auto lg:overflow-hidden">
    <div className="flex items-center justify-between shrink-0 gap-2 flex-wrap">
      <span className="text-xs text-gray-400 hidden lg:inline">Arrastrá los separadores para ajustar ancho y altura.</span>
      {aviso&&<span className="text-xs text-amber-300" role="status">{aviso}</span>}
      <button type="button" onClick={reset} className="ml-auto text-xs rounded-lg border border-gray-700 bg-gray-800 px-3 py-1.5 text-gray-300 hover:bg-gray-700">Restablecer distribución</button>
    </div>
    <div ref={grid} className="flex flex-col gap-2 lg:grid lg:gap-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden" style={{gridTemplateColumns:columnas,gridTemplateRows:filas}}>
      {panel(0,cilindro)}{separador(0)}{panel(1,tapete)}{separadorAltura}{panel(3,grafico)}{separador(1)}{panel(2,estadisticas)}
    </div>
    <div className="shrink-0">{leyenda}</div>
  </div>;
}
