import { useEffect, useRef, useState } from 'react';
import type { EstadoHistorial } from './historial';
import { NOMBRES } from './backtesting';
import type { Indicador, ModoSentido, VentanaBacktest } from './backtesting';
import { CONFIG_INICIAL, LIMITE_TRABAJO } from './monteCarlo';
import type { ConfigMonteCarlo, DistribucionNula, MensajeMonteCarlo, ResultadoMonteCarlo } from './monteCarlo';

const panel='rounded-2xl border border-gray-800 bg-gray-900 p-4';
const control='block mt-1 px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-100 disabled:opacity-50';
const fmt=(n:number,d=2)=>n.toFixed(d).replace('.',',');
const pFmt=(n:number)=>n<.0001?n.toExponential(2):fmt(n,4);
const signo=(n:number)=>(n>0?'+':'')+fmt(n);
function Histograma({fila}:{fila:DistribucionNula}){
  // Eje incluye resultado real, cero y distribución simulada, incluso si el real es extremo.
  const min=Math.min(0,fila.observado,fila.simulados[0]);
  const max=Math.max(0,fila.observado,fila.simulados[fila.simulados.length-1]);
  const a=min===max?min-1:min, b=min===max?max+1:max;
  const nb=36, ancho=(b-a)/nb;
  const bins=Array<number>(nb).fill(0);
  for(const s of fila.simulados)bins[Math.min(nb-1,Math.max(0,Math.floor((s-a)/ancho)))]++;
  const pico=Math.max(1,...bins);
  const x=(n:number)=>48+(n-a)/(b-a)*704;
  const y=(n:number)=>184-n/pico*142;
  return <section className={panel}>
    <h2 className="font-semibold">Distribución bajo el azar · {NOMBRES[fila.indicador]}</h2>
    <div className="flex flex-wrap gap-4 text-xs mt-2"><span className="text-cyan-300">■ Simulaciones</span><span className="text-amber-300">━ Historial real: {signo(fila.observado)}</span><span className="text-gray-400">Sombreado: intervalo simulado del 95%</span></div>
    <div className="overflow-auto mt-2">
      <svg viewBox="0 0 780 230" className="w-full min-w-[570px]" role="img" aria-label="Histograma de diferencias simuladas y resultado real">
        <rect x={x(fila.inferior)} y="28" width={Math.max(1,x(fila.superior)-x(fila.inferior))} height="156" fill="#64748b" opacity=".18"/>
        {[0,.5,1].map(f=><g key={f}><line x1="48" x2="752" y1={y(f*pico)} y2={y(f*pico)} stroke="#374151"/><text x="42" y={y(f*pico)+4} fontSize="10" textAnchor="end" fill="#94a3b8">{Math.round(f*pico)}</text></g>)}
        {bins.map((n,i)=><rect key={i} x={x(a+i*ancho)+.7} y={y(n)} width={Math.max(.5,704/nb-1.4)} height={184-y(n)} rx="1" fill="#0891b2"><title>{fmt(a+i*ancho)} a {fmt(a+(i+1)*ancho)}: {n} simulaciones</title></rect>)}
        <line x1={x(0)} x2={x(0)} y1="25" y2="184" stroke="#94a3b8" strokeDasharray="4 4"/>
        <line x1={x(fila.observado)} x2={x(fila.observado)} y1="22" y2="184" stroke="#fbbf24" strokeWidth="2.5"/>
        {[0,.25,.5,.75,1].map(f=><text key={f} x={x(a+f*(b-a))} y="203" fontSize="10" textAnchor="middle" fill="#94a3b8">{fmt(a+f*(b-a),1)}</text>)}
        <text x="400" y="221" fontSize="11" textAnchor="middle" fill="#94a3b8">Observadas menos esperadas (coincidencias)</text>
      </svg>
    </div>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs mt-1">
      <div><div className="text-gray-400">Diferencia real</div><strong className="text-lg font-mono">{signo(fila.observado)}</strong></div>
      <div><div className="text-gray-400">Intervalo central 95%</div><strong className="text-lg font-mono">{fmt(fila.inferior)} a {fmt(fila.superior)}</strong></div>
      <div><div className="text-gray-400">p bilateral</div><strong className="text-lg font-mono">{pFmt(fila.pBilateral)}</strong></div>
      <div><div className="text-gray-400">p ajustado (Holm)</div><strong className="text-lg font-mono">{pFmt(fila.pHolm)}</strong></div>
    </div>
  </section>;
}
export default function MonteCarloPanel({estado}:{estado:EstadoHistorial}){
  const [config,setConfig]=useState<ConfigMonteCarlo>(CONFIG_INICIAL);
  const [resultado,setResultado]=useState<ResultadoMonteCarlo|null>(null);
  const [ejecutando,setEjecutando]=useState(false);
  const [hechas,setHechas]=useState(0);
  const [mensaje,setMensaje]=useState('');
  const [indicador,setIndicador]=useState<Indicador>('verde');
  const workerRef=useRef<Worker|null>(null);
  // Cancelar el cálculo al cambiar de historial o desmontar la pestaña.
  useEffect(()=>{
    setResultado(null);setEjecutando(false);setHechas(0);setMensaje('');
    return ()=>{workerRef.current?.terminate();workerRef.current=null;};
  },[estado]);
  const cambiar=(c:Partial<ConfigMonteCarlo>)=>{setConfig(prev=>({...prev,...c}));setResultado(null);setMensaje('');setHechas(0);};
  const iniciar=()=>{
    if(workerRef.current)return;
    setMensaje('');setResultado(null);setHechas(0);
    if(config.repeticiones*estado.historial.length>LIMITE_TRABAJO){setMensaje('Reducí la cantidad de simulaciones: el límite es de 5 millones de resultados generados.');return;}
    try {
      const worker=new Worker(new URL('./monteCarlo.worker.ts',import.meta.url),{type:'module'});
      workerRef.current=worker;setEjecutando(true);
      const finalizar=()=>{worker.terminate();workerRef.current=null;setEjecutando(false);};
      worker.onmessage=(e:MessageEvent<MensajeMonteCarlo>)=>{
        if(workerRef.current!==worker)return;
        const data=e.data;
        if(data.tipo==='progreso')setHechas(data.hechas);
        else if(data.tipo==='resultado'){setResultado(data.resultado);setHechas(data.resultado.config.repeticiones);finalizar();}
        else {setMensaje(data.mensaje);finalizar();}
      };
      worker.onerror=()=>{if(workerRef.current!==worker)return;setMensaje('No se pudo ejecutar el simulador en segundo plano. Revisá la consola del navegador.');finalizar();};
      worker.postMessage({estado,config});
    } catch(error){workerRef.current?.terminate();workerRef.current=null;setEjecutando(false);setMensaje(error instanceof Error?error.message:'Error al iniciar.');}
  };
  const cancelar=()=>{workerRef.current?.terminate();workerRef.current=null;setEjecutando(false);setMensaje('Simulación cancelada. No se publicaron resultados parciales.');};
  const fila=resultado?.distribuciones.find(f=>f.indicador===indicador);
  return <main className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1 pb-3">
    <section className={panel}>
      <h2 className="text-lg font-bold">Simulaciones Monte Carlo</h2>
      <p className="text-xs text-gray-400 mt-1">Genera historiales independientes uniformes del 0 al 36, conserva posiciones y sentidos registrados, y repite el backtesting completo.</p>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-4 text-xs text-gray-400">
        <label>Simulaciones<select className={control} value={config.repeticiones} disabled={ejecutando} onChange={e=>cambiar({repeticiones:Number(e.target.value)})}>{[100,500,1000,5000,10000].map(n=><option key={n} value={n}>{n.toLocaleString('es-AR')}</option>)}</select></label>
        <label>Semilla reproducible<input type="number" min="0" max="4294967295" step="1" className={control+' w-full'} value={Number.isNaN(config.semilla)?'':config.semilla} disabled={ejecutando} onChange={e=>cambiar({semilla:e.target.valueAsNumber})}/></label>
        <label>Ventana<select className={control} value={config.ventana} disabled={ejecutando} onChange={e=>cambiar({ventana:e.target.value==='todo'?'todo':Number(e.target.value) as VentanaBacktest})}>{['todo',50,100,200].map(v=><option key={v} value={v}>{v==='todo'?'Todo':`Últ. ${v}`}</option>)}</select></label>
        <label>Resultados previos mínimos<select className={control} value={config.minimoPrevias} disabled={ejecutando} onChange={e=>cambiar({minimoPrevias:Number(e.target.value)})}>{[0,20,50,100].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
        <label>Dirección<select className={control+' max-w-full'} value={config.modoSentido} disabled={ejecutando} onChange={e=>cambiar({modoSentido:e.target.value as ModoSentido})}><option value="alternado">Alternada</option><option value="registrado">Registrada (supuesto previo)</option></select></label>
      </div>
      <div className="flex flex-wrap gap-3 items-center mt-4">
        <button type="button" onClick={iniciar} disabled={ejecutando} className="rounded-xl bg-cyan-700 hover:bg-cyan-600 disabled:opacity-40 px-5 py-2 text-sm font-semibold">Ejecutar simulaciones</button>
        {ejecutando&&<button type="button" onClick={cancelar} className="rounded-xl border border-gray-600 px-4 py-2 text-sm">Cancelar</button>}
        <span className="text-xs text-gray-400">{estado.historial.length} resultados conocidos · {estado.siguienteSecuencia-estado.historial.length} huecos · {Math.max(0,config.repeticiones*estado.historial.length).toLocaleString('es-AR')} resultados a generar</span>
      </div>
      {(ejecutando||resultado)&&<div className="mt-3" role="status"><div className="flex justify-between text-xs text-gray-300 mb-1"><span>{ejecutando?'Simulando…':'Simulación completa'}</span><span>{hechas}/{config.repeticiones}</span></div><progress className="w-full h-2 accent-cyan-400" max={config.repeticiones} value={hechas}/></div>}
      {mensaje&&<p className="text-sm text-amber-300 mt-3" role="status">{mensaje}</p>}
      <p className="text-xs text-gray-400 mt-3">En modo registrado se presupone que la dirección era conocida antes. El modelo nulo condiciona los huecos y sentidos tal como fueron registrados.</p>
    </section>
    {resultado&&<>
      <section className={panel}>
        <div className="flex justify-between items-start gap-2 flex-wrap"><div><h2 className="font-semibold">Comparación de indicadores</h2><p className="text-xs text-gray-400 mt-1">{resultado.evaluadas} tiradas evaluadas · {resultado.config.repeticiones.toLocaleString('es-AR')} historiales · semilla {resultado.config.semilla}</p></div><span className="text-xs text-gray-400">Umbral exploratorio: 0,05</span></div>
        <div className="overflow-x-auto mt-3"><table className="w-full text-xs whitespace-nowrap text-right border-collapse">
          <thead className="text-gray-400"><tr>{['Indicador','Activas real','Coincidencias','Esperadas','Diferencia real','Intervalo nulo 95%','p bilateral','p Holm'].map(t=><th key={t} className="p-2 first:text-left">{t}</th>)}</tr></thead>
          <tbody>{resultado.distribuciones.map(f=><tr key={f.indicador} className={`border-t border-gray-800 ${indicador===f.indicador?'bg-gray-800/80':''}`}>
            <th className="p-2 text-left"><button type="button" aria-pressed={indicador===f.indicador} onClick={()=>setIndicador(f.indicador)} className="text-cyan-300 font-medium underline text-left">{NOMBRES[f.indicador]}</button></th>
            <td className="p-2">{f.activas}</td><td className="p-2">{f.coincidencias}</td><td className="p-2">{fmt(f.esperadas)}</td><td className="p-2">{signo(f.observado)}</td><td className="p-2">{fmt(f.inferior)} a {fmt(f.superior)}</td><td className="p-2">{pFmt(f.pBilateral)}</td><td className="p-2">{pFmt(f.pHolm)}</td>
          </tr>)}</tbody>
        </table></div>
        <p className="text-xs text-gray-400 mt-2">p bilateral: proporción corregida de simulaciones con una diferencia absoluta al menos tan extrema como la observada. p Holm ajusta las ocho comparaciones simultáneas; un resultado pequeño es evidencia contra este modelo nulo, no una probabilidad de ganar.</p>
      </section>
      {fila&&<><Histograma fila={fila}/><section className={panel}><h2 className="font-semibold">Cómo leer este resultado</h2><p className="text-sm text-gray-300 mt-2">En {fila.extremosBilaterales} de {resultado.config.repeticiones} simulaciones la distancia respecto de lo esperado fue al menos tan grande como la real. Con la corrección +1, p = ({fila.extremosBilaterales} + 1) / ({resultado.config.repeticiones} + 1) = {pFmt(fila.pBilateral)}.</p><p className="text-xs text-gray-400 mt-2">El intervalo de referencia contiene aproximadamente el 95% central de las diferencias simuladas; no es un intervalo de confianza para una probabilidad futura.</p></section></>}
    </>}
    <p className="text-xs text-amber-300 px-1 pb-3">El contraste presupone resultados IID uniformes y un patrón de disponibilidad/direcciones fijo e independiente de los números. Elegir ventanas, semillas o indicadores después de mirar resultados introduce selección adicional no corregida por Holm. Se necesita validación independiente; estos resultados no demuestran una ventaja de juego.</p>
  </main>;
}
