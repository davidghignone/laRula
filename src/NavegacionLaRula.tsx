import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { cargarLateral, LATERAL_KEY, SECCIONES } from './navegacion';
import type { Seccion } from './navegacion';

type IconoId=Seccion|'menu'|'chevron'|'contexto'|'invertir'|'info'|'cerrar';
export function Icono({id,className='w-5 h-5'}:{id:IconoId;className?:string}){
  const formas:Record<IconoId,ReactNode>={
    cilindro:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6m0 6v6M3 12h6m6 0h6M5.6 5.6l4.3 4.3m4.2 4.2 4.3 4.3m0-12.8-4.3 4.3m-4.2 4.2-4.3 4.3"/></>,
    estadisticas:<><path d="M4 4v16h17M8 16v-5m5 5V6m5 10v-8"/></>,
    transiciones:<><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M4 15h16M9 4v16m6-16v16"/><path d="M10 10h4v4h-4z" fill="currentColor" stroke="none"/></>,
    backtesting:<><path d="M3 12a9 9 0 1 1 3 6.7M3 5v7h7M12 7v5l4 2"/></>,
    montecarlo:<><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="7.5" cy="7.5" r="1" fill="currentColor"/><circle cx="16.5" cy="7.5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="7.5" cy="16.5" r="1" fill="currentColor"/><circle cx="16.5" cy="16.5" r="1" fill="currentColor"/></>,
    motor:<><path d="M9 3v4m6-4v4M9 17v4m6-4v4M3 9h4m-4 6h4m10-6h4m-4 6h4"/><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 12h4"/></>,
    sesiones:<><path d="M3 7h7l2 2h9v10H3zM3 7V5h7l2 2h7"/></>,
    menu:<><path d="M4 5h16M4 12h16M4 19h16"/></>,
    chevron:<path d="m6 9 6 6 6-6"/>,
    contexto:<><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="#111827"/><circle cx="16" cy="12" r="2" fill="#111827"/><circle cx="10" cy="17" r="2" fill="#111827"/></>,
    invertir:<><path d="M4 8h16l-4-4M20 16H4l4 4"/></>,
    info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/></>,
    cerrar:<path d="m6 6 12 12M18 6 6 18"/>,
  };
  return <svg className={`shrink-0 ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{formas[id]}</svg>;
}

interface DesplegableProps {
  id:string; abierto:boolean; onAlternar:()=>void; onCerrar:()=>void; etiqueta:string;
  disparador:ReactNode; children:ReactNode; ancho?:'normal'|'amplio';
}
export function Desplegable({id,abierto,onAlternar,onCerrar,etiqueta,disparador,children,ancho='normal'}:DesplegableProps){
  const contenedor=useRef<HTMLDivElement>(null);
  const boton=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(!abierto)return;
    const fuera=(e:PointerEvent)=>{if(e.target instanceof Node&&!contenedor.current?.contains(e.target))onCerrar();};
    const tecla=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();onCerrar();boton.current?.focus();}};
    document.addEventListener('pointerdown',fuera);
    document.addEventListener('keydown',tecla);
    return()=>{document.removeEventListener('pointerdown',fuera);document.removeEventListener('keydown',tecla);};
  },[abierto,onCerrar]);
  return <div className="relative shrink-0" ref={contenedor}>
    <button ref={boton} type="button" aria-label={etiqueta} title={etiqueta} aria-expanded={abierto} aria-controls={id}
      onClick={onAlternar} className={`h-9 flex items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-amber-300 ${abierto?'bg-amber-400/10 border-amber-400/50 text-amber-200':'bg-[#17212e] border-[#334154] text-slate-300 hover:text-white hover:border-slate-500'}`}>
      {disparador}
    </button>
    {abierto&&<div id={id} className={`fixed left-2 right-2 top-[6.5rem] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 z-40 max-h-[70vh] overflow-y-auto rounded-xl border border-slate-700 bg-[#151d2a] p-2 shadow-2xl ${ancho==='amplio'?'sm:w-[420px]':'sm:w-60'}`}>{children}</div>}
  </div>;
}

interface MarcoProps {
  vista:Seccion; onVista:(v:Seccion)=>void; entrada:ReactNode; direccion:ReactNode; contexto:ReactNode; estado:ReactNode; children:ReactNode;
}
export default function NavegacionLaRula({vista,onVista,entrada,direccion,contexto,estado,children}:MarcoProps){
  const [expandido,setExpandido]=useState(()=>cargarLateral(k=>window.localStorage.getItem(k)));
  useEffect(()=>{try{window.localStorage.setItem(LATERAL_KEY,String(expandido));}catch{/* preferencia opcional */}},[expandido]);

  const elegir=(id:Seccion)=>onVista(id);
  const logo=<img src="/logo-larula.webp" alt="La-Rula" className="w-11 h-11 object-contain shrink-0" width={44} height={44}/>;
  return <div className="flex h-screen supports-[height:100dvh]:h-[100dvh] w-full overflow-hidden bg-[#090e17] text-slate-100">
    <aside className={`hidden lg:flex flex-col shrink-0 border-r border-slate-800 bg-[#101723] transition-[width] duration-150 ${expandido?'w-[184px]':'w-[54px]'}`}>
      <button type="button" onClick={()=>setExpandido(v=>!v)} aria-label={expandido?'Plegar barra lateral':'Expandir barra lateral'} aria-expanded={expandido}
        className="h-[58px] flex items-center justify-center gap-2 border-b border-slate-800 text-slate-400 hover:text-amber-200 focus-visible:outline focus-visible:outline-amber-300"><Icono id="menu"/>{expandido&&<span className="text-xs font-semibold">Menú</span>}</button>
      <nav aria-label="Menú lateral" className="flex flex-col gap-1 p-1.5">
        {SECCIONES.map(s=><button key={s.id} type="button" aria-label={s.titulo} aria-current={vista===s.id?'page':undefined} title={s.titulo} onClick={()=>elegir(s.id)}
          className={`relative flex items-center gap-2.5 h-10 rounded-lg px-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-amber-300 ${vista===s.id?'bg-amber-400/10 text-amber-200 border border-amber-400/30':'text-slate-400 border border-transparent hover:bg-slate-800 hover:text-slate-100'} ${expandido?'':'justify-center'}`}>
          <Icono id={s.id}/>{expandido&&<span className="text-xs font-medium truncate">{s.titulo}</span>}
        </button>)}
      </nav>
    </aside>
    <div className="min-w-0 flex flex-1 flex-col overflow-hidden">
      <header className="relative z-30 flex flex-wrap lg:flex-nowrap items-center gap-x-2 gap-y-1.5 px-2.5 py-1.5 bg-[#101723] border-b border-slate-800 shrink-0 lg:min-h-[58px]">
        <div className="flex items-center gap-1 shrink-0 lg:mr-1" aria-label="La-Rula 3.0.0">
          {logo}<span className="hidden sm:inline font-bold tracking-tight text-sm whitespace-nowrap">La-Rula<span className="block text-[9px] font-normal text-slate-500">v3.0.0</span></span>
        </div>
        <nav aria-label="Navegación de cabecera" className="hidden lg:flex flex-1 min-w-0 items-center gap-0.5 overflow-x-auto">
          {SECCIONES.map(s=><button key={s.id} type="button" aria-label={s.titulo} aria-current={vista===s.id?'page':undefined} title={s.titulo} onClick={()=>elegir(s.id)}
            className={`flex items-center shrink-0 gap-1.5 h-9 px-2 rounded-md text-[11px] font-semibold focus-visible:outline focus-visible:outline-amber-300 ${vista===s.id?'text-amber-200 bg-amber-400/10':'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>
            <Icono id={s.id} className="w-[17px] h-[17px]"/><span className="hidden 2xl:inline whitespace-nowrap">{s.titulo}</span>
          </button>)}
        </nav>
        <div className="flex flex-1 lg:flex-none flex-wrap items-center justify-end gap-1.5 min-w-0">
          {entrada}{direccion}{contexto}
        </div>
      </header>
      {estado}
      <div className="flex flex-1 flex-col min-h-0 min-w-0 overflow-hidden p-2 gap-2">{children}</div>
      <nav aria-label="Navegación móvil" className="lg:hidden flex shrink-0 border-t border-slate-800 bg-[#101723] px-1 pt-1 pb-[max(4px,env(safe-area-inset-bottom))]">
        {SECCIONES.map(s=><button key={s.id} type="button" aria-label={s.titulo} aria-current={vista===s.id?'page':undefined} onClick={()=>elegir(s.id)}
          className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-[9px] font-medium focus-visible:outline focus-visible:outline-amber-300 ${vista===s.id?'text-amber-200 bg-amber-400/10':'text-slate-400 hover:text-white'}`}>
          <Icono id={s.id}/><span className="truncate w-full text-center">{s.corto}</span>
        </button>)}
      </nav>
    </div>
  </div>;
}
