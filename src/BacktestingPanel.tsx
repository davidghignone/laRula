import { useMemo, useState } from 'react';
import type { EstadoHistorial } from './historial';
import { ejecutarBacktest, curvaAcumulada, NOMBRES, INDICADORES } from './backtesting';
import type { Indicador, ModoSentido, VentanaBacktest, OpcionesBacktest, PasoBacktest } from './backtesting';

const panel = 'rounded-2xl border border-gray-800 bg-gray-900 p-4';
const boton = (activo:boolean) => `px-3 py-1.5 rounded-lg text-xs font-medium border focus-visible:outline focus-visible:outline-cyan-400 ${activo?'bg-cyan-950 border-cyan-500 text-cyan-200':'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700'}`;
const num = (v:number|null, dec=2) => v===null?'—':v.toFixed(dec).replace('.',',');
const pct = (v:number|null) => v===null?'—':num(v*100)+'%';
const signo = (v:number) => (v>0?'+':'')+num(v);
const ventanas: VentanaBacktest[] = ['todo',50,100,200];
const colores: Record<Indicador,string> = {verde:'#16a34a',verdeNeon:'#39ff14',amarillo:'#ca8a04',amarilloNeon:'#ffff00',dorado:'#f59e0b',calientes:'#ef4444',frios:'#60a5fa',union:'#c084fc'};

function Metrica({titulo,valor,detalle}:{titulo:string;valor:string|number;detalle?:string}) {
  return <div className={panel}><div className="text-xs text-gray-400">{titulo}</div><div className="font-mono text-2xl text-white font-semibold mt-1">{valor}</div>{detalle&&<div className="text-xs text-gray-400 mt-1">{detalle}</div>}</div>;
}

function Curva({pasos,indicador}:{pasos:PasoBacktest[];indicador:Indicador}) {
  const datos=useMemo(()=>curvaAcumulada(pasos,indicador),[pasos,indicador]);
  const ultimo=datos[datos.length-1];
  const max=Math.max(1,ultimo.observado,ultimo.esperado);
  const x=(n:number)=>48+n/Math.max(1,pasos.length)*704;
  const y=(n:number)=>207-n/max*170;
  // Dibujar un máximo de ~1200 puntos para mantener ágil el gráfico.
  const salto=Math.max(1,Math.ceil(datos.length/1200));
  const puntos=datos.filter((_,i)=>i%salto===0||i===datos.length-1);
  const linea=(tipo:'observado'|'esperado')=>puntos.map((p,i)=>`${i?'L':'M'} ${x(p.evaluadas)} ${y(p[tipo])}`).join(' ');
  return <div className={panel}>
    <h2 className="font-semibold">Coincidencias acumuladas · {NOMBRES[indicador]}</h2>
    <div className="flex gap-4 flex-wrap text-xs mt-2"><span className="text-cyan-300">━ Observadas: {ultimo.observado}</span><span className="text-amber-300">┄ Esperadas por azar: {num(ultimo.esperado)}</span></div>
    {pasos.length===0?<p className="text-gray-400 text-sm py-10 text-center">No hay tiradas evaluables con estos parámetros.</p>:
      <div className="overflow-x-auto mt-2"><svg viewBox="0 0 780 248" className="w-full min-w-[560px]" role="img" aria-label="Comparación acumulada de coincidencias observadas y esperadas">
        {[0,.25,.5,.75,1].map(f=><g key={f}><line x1="48" x2="752" y1={y(f*max)} y2={y(f*max)} stroke="#374151"/><text x="41" y={y(f*max)+4} fontSize="10" fill="#9ca3af" textAnchor="end">{num(f*max,1)}</text></g>)}
        {[0,.25,.5,.75,1].map(f=><text key={f} x={x(Math.round(f*pasos.length))} y="225" fontSize="10" textAnchor="middle" fill="#9ca3af">{Math.round(f*pasos.length)}</text>)}
        <path d={linea('esperado')} fill="none" stroke="#fbbf24" strokeWidth="2" strokeDasharray="6 4"/>
        <path d={linea('observado')} fill="none" stroke="#22d3ee" strokeWidth="2.5"/>
        <text x="400" y="243" fontSize="10" textAnchor="middle" fill="#9ca3af">Tiradas evaluadas (incluidas las que no tienen señal)</text>
      </svg></div>}
    <p className="text-xs text-gray-400">La distancia entre las líneas es una diferencia descriptiva, no una prueba de significación.</p>
  </div>;
}

function Registro({pasos,indicador}:{pasos:PasoBacktest[];indicador:Indicador}) {
  const [pagina,setPagina]=useState(0);
  const [soloActivas,setSoloActivas]=useState(false);
  const [seleccion,setSeleccion]=useState<number|null>(null);
  const lista=pasos.filter(p=>!soloActivas||p.senales[indicador].length>0);
  const totalPaginas=Math.max(1,Math.ceil(lista.length/25));
  const actual=Math.min(pagina,totalPaginas-1);
  const filas=lista.slice(actual*25,actual*25+25);
  const detalle=seleccion===null?undefined:pasos.find(p=>p.secuencia===seleccion);
  return <section className={panel}>
    <div className="flex justify-between flex-wrap gap-2 items-center mb-3">
      <div><h2 className="font-semibold">Auditoría de tiradas</h2><p className="text-xs text-gray-400">Cada fila fue calculada antes de incorporar su resultado. Elegí una fila para inspeccionarla.</p></div>
      <label className="flex items-center gap-2 text-xs text-gray-300"><input type="checkbox" checked={soloActivas} onChange={e=>{setSoloActivas(e.target.checked);setPagina(0);}}/> Solo con señal</label>
    </div>
    {detalle&&<div className="rounded-xl bg-gray-950 border border-gray-700 p-3 mb-3">
      <div className="flex gap-3 flex-wrap items-center"><strong className="text-sm">Tirada #{detalle.secuencia+1}</strong><span className="text-xs text-gray-400">Origen: {detalle.origen??'desconocido'} · {detalle.previas} resultados previos · resultado real: {detalle.resultado}</span></div>
      <div className="flex flex-wrap gap-1 mt-2">{detalle.senales[indicador].length?detalle.senales[indicador].map(n=><span className={`rounded text-xs font-mono px-2 py-1 ${n===detalle.resultado?'bg-cyan-700 text-white':'bg-gray-800 text-gray-300'}`} key={n}>{n}</span>):<span className="text-xs text-gray-400">Sin números resaltados en este indicador.</span>}</div>
    </div>}
    <div className="overflow-x-auto">
      <table className="w-full text-xs border-collapse text-left whitespace-nowrap">
        <thead className="text-gray-400"><tr>{['Tirada','Datos previos','Origen','Sentido usado','Sentido real','Resultado','Números resaltados','Esperado','Evaluación'].map(h=><th key={h} className="px-2 py-2">{h}</th>)}</tr></thead>
        <tbody>{filas.map(p=>{const k=p.senales[indicador].length;const hit=p.senales[indicador].includes(p.resultado);
          return <tr key={p.secuencia} className="border-t border-gray-800 hover:bg-gray-800">
            <td className="p-2"><button className="text-cyan-300 underline" type="button" onClick={()=>setSeleccion(p.secuencia)}>#{p.secuencia+1}</button></td>
            <td className="p-2">{p.previas}</td><td className="p-2">{p.origen??'—'}</td><td className="p-2">{p.sentidoUsado??'—'}</td><td className="p-2">{p.sentidoRegistrado}</td><td className="p-2 font-mono font-bold">{p.resultado}</td>
            <td className="p-2 font-mono">{k}</td><td className="p-2">{pct(k/37)}</td><td className={`p-2 ${!k?'text-gray-400':hit?'text-cyan-300':'text-gray-300'}`}>{!k?'Sin señal':hit?'Coincidencia':'No coincidió'}</td>
          </tr>;})}</tbody>
      </table>
      {!filas.length&&<p className="py-6 text-center text-sm text-gray-400">No hay filas para mostrar.</p>}
    </div>
    <div className="flex justify-between items-center mt-3 text-xs"><button type="button" disabled={actual===0} onClick={()=>setPagina(actual-1)} className="px-3 py-1 rounded bg-gray-800 disabled:opacity-40">Anterior</button><span className="text-gray-400">Página {actual+1}/{totalPaginas} · {lista.length} tiradas</span><button type="button" disabled={actual+1>=totalPaginas} onClick={()=>setPagina(actual+1)} className="px-3 py-1 rounded bg-gray-800 disabled:opacity-40">Siguiente</button></div>
  </section>;
}

export default function Backtesting({estado}:{estado:EstadoHistorial}) {
  const [ventana,setVentana]=useState<VentanaBacktest>('todo');
  const [minimoPrevias,setMinimo]=useState(20);
  const [modoSentido,setModo]=useState<ModoSentido>('alternado');
  const [indicador,setIndicador]=useState<Indicador>('verde');
  const opciones:OpcionesBacktest={ventana,minimoPrevias,modoSentido};
  const datos=useMemo(()=>ejecutarBacktest(estado,{ventana,minimoPrevias,modoSentido}),[estado,ventana,minimoPrevias,modoSentido]);
  const seleccionado=datos.resumen.find(r=>r.indicador===indicador)!;
  return <main className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1 pb-3">
    <section className={panel}>
      <h2 className="text-lg font-bold">Backtesting histórico</h2>
      <p className="text-xs text-gray-400 mt-1">Reproduce cada tirada con información anterior y compara coincidencias contra una ruleta uniforme.</p>
      <div className="flex flex-wrap items-end justify-between gap-3 mt-4">
        <div><div className="text-xs text-gray-400 mb-1">Ventana evaluada</div><div className="flex flex-wrap gap-1">{ventanas.map(v=><button type="button" key={v} aria-pressed={ventana===v} onClick={()=>setVentana(v)} className={boton(ventana===v)}>{v==='todo'?'Todo':`Últ. ${v}`}</button>)}</div></div>
        <label className="text-xs text-gray-400">Mínimo de resultados previos<select className="block mt-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-white" value={minimoPrevias} onChange={e=>setMinimo(Number(e.target.value))}>{[0,20,50,100].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
        <label className="text-xs text-gray-400">Dirección para las señales<select className="block mt-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-white" value={modoSentido} onChange={e=>setModo(e.target.value as ModoSentido)}><option value="alternado">Alternar desde la previa</option><option value="registrado">Registrada (supuesto conocido antes)</option></select></label>
      </div>
      <div className="mt-3 text-xs text-gray-400">{modoSentido==='alternado'?'Usa la dirección opuesta a la última tirada consecutiva; si no se conoce, no genera señales de transición.':'Usa la dirección registrada de la tirada evaluada como si hubiera sido conocida antes. Es una comparación retrospectiva condicionada, no una reconstrucción verificada.'} Las tiradas fuera de la ventana sirven como antecedentes; no se evalúan.</div>
    </section>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <Metrica titulo="Tiradas evaluadas" valor={datos.evaluadas} detalle={`${datos.posiciones} posiciones en ventana`}/>
      <Metrica titulo="Sin resultado" valor={datos.huecos} detalle="No se evalúan ni unen pares"/>
      <Metrica titulo="Excluidas por calentamiento" valor={datos.omitidasCalentamiento} detalle={`Mínimo: ${opciones.minimoPrevias} previas`}/>
      <Metrica titulo="Dirección usada = registrada" valor={`${datos.direccionesCoincidentes}/${datos.direccionesComparables}`} detalle="No incluye dirección desconocida"/>
    </div>
    <section className={panel}>
      <h2 className="font-semibold">Comparación de indicadores</h2>
      <p className="text-xs text-gray-400 mt-1">Esperadas = suma de k/37 para cada tirada activa. k es la cantidad de números distintos resaltados.</p>
      <div className="overflow-x-auto mt-3"><table className="w-full text-xs whitespace-nowrap text-right border-collapse">
        <thead className="text-gray-400"><tr>{['Indicador','Activas','Sin señal','Con coincidencia','Sin coincidencia','Observado %','Esperado %','Esperadas','Diferencia'].map(t=><th key={t} className="p-2 first:text-left">{t}</th>)}</tr></thead>
        <tbody>{datos.resumen.map(r=><tr key={r.indicador} className={`border-t border-gray-800 ${indicador===r.indicador?'bg-gray-800/80':'hover:bg-gray-800/50'}`}>
          <th className="text-left p-2 font-medium"><button type="button" onClick={()=>setIndicador(r.indicador)} aria-pressed={indicador===r.indicador} className="flex gap-2 items-center text-left"><span className="w-2.5 h-2.5 rounded-sm" style={{background:colores[r.indicador]}}/>{NOMBRES[r.indicador]}</button></th>
          <td className="p-2">{r.activas}</td><td className="p-2">{r.sinSenal}</td><td className="p-2">{r.coincidencias}</td><td className="p-2">{r.fallos}</td><td className="p-2">{pct(r.tasa)}</td><td className="p-2">{pct(r.tasaEsperada)}</td><td className="p-2">{num(r.esperadas)}</td><td className="p-2">{signo(r.exceso)}</td>
        </tr>)}</tbody></table></div>
      <p className="text-xs text-gray-400 mt-2">Las tasas se calculan sobre las tiradas con señal. Las señales pueden superponerse; la unión cuenta cada número una sola vez.</p>
    </section>
    <div className="flex flex-wrap items-center gap-2"><label className="text-xs text-gray-400">Indicador <select value={indicador} onChange={e=>setIndicador(e.target.value as Indicador)} className="ml-2 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-white">{INDICADORES.map(i=><option key={i} value={i}>{NOMBRES[i]}</option>)}</select></label><span className="text-xs text-gray-400">Cobertura media: {num(seleccionado.coberturaMedia)} números por tirada activa.</span></div>
    <Curva pasos={datos.pasos} indicador={indicador}/>
    <Registro key={`${ventana}-${minimoPrevias}-${modoSentido}-${indicador}`} pasos={datos.pasos} indicador={indicador}/>
    <p className="text-xs text-amber-300 px-1 pb-3">Un exceso de coincidencias puede ser azar, especialmente con muestras pequeñas, indicadores superpuestos y parámetros elegidos tras ver los datos. No demuestra una ventaja predictiva. Los sentidos iniciales son inferidos y las correcciones históricas no reproducen necesariamente lo que se conocía en tiempo real.</p>
  </main>;
}
