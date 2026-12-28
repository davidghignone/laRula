import { useMemo, useState } from 'react';
import DetectorCambiosPanel from './DetectorCambiosPanel';
import VentanasTemporalesPanel from './VentanasTemporalesPanel';
import EntropiaPanel from './EntropiaPanel';
import ValidacionTemporalPanel from './ValidacionTemporalPanel';
import IngenieriaVariablesPanel from './IngenieriaVariablesPanel';
import AprendizajeExperimentalPanel from './AprendizajeExperimentalPanel';
import ImportanciaVariablesPanel from './ImportanciaVariablesPanel';
import EvaluacionProspectivaPanel from './EvaluacionProspectivaPanel';
import MotorIntegradoPanel from './MotorIntegradoPanel';
import type { EstadoHistorial } from './historial';
import type { FiltroSentido } from './estadistica';
import { construirPerfil, matrizCorrelaciones, perfilTransiciones, VARIABLES } from './motorEstadistico';

const panel='rounded-2xl border border-gray-800 bg-gray-900 p-3 sm:p-4 min-w-0';
const select='rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-xs text-slate-100';
const fmt=(n:number|null,d=2)=>n===null?'—':n.toLocaleString('es-AR',{maximumFractionDigits:d,minimumFractionDigits:d});
const pct=(n:number|null)=>n===null?'—':fmt(n*100,1)+'%';
const celda='py-2 px-2 text-right whitespace-nowrap';
const numeros=Array.from({length:37},(_,n)=>n);

export default function MotorEstadisticoPanel({estado,sesionId}:{estado:EstadoHistorial;sesionId:string}){
  const [numero,setNumero]=useState(0);
  const [origen,setOrigen]=useState(0);
  const [sentido,setSentido]=useState<FiltroSentido>('todos');
  const perfil=useMemo(()=>construirPerfil(estado),[estado]);
  const matriz=useMemo(()=>matrizCorrelaciones(perfil.filas),[perfil]);
  const trans=useMemo(()=>perfilTransiciones(estado,origen,sentido),[estado,origen,sentido]);
  const f=perfil.filas[numero],r=f.recurrencia;
  const resumen=[
    ['Resultados',perfil.conocidas],['Posiciones sin resultado',perfil.huecos],
    ['Pares adyacentes conocidos',perfil.pares],['Distancia circular media',fmt(perfil.distanciaMedia)],
  ] as const;
  const metricas=[
    ['Intervalos completos',r.n],['Intervalos inciertos',f.inciertos],['Media',fmt(r.media)],
    ['Mediana',fmt(r.mediana)],['Desv. muestral',fmt(r.desviacion)],['Coef. variación',pct(r.cv)],
    ['Mínimo',r.minimo??'—'],['Máximo',r.maximo??'—'],
  ] as const;
  // Histograma agrupado: categorías fijas, sin estimar intervalos no observados.
  const grupos=[{nombre:'1–5',min:1,max:5},{nombre:'6–10',min:6,max:10},{nombre:'11–20',min:11,max:20},{nombre:'21–40',min:21,max:40},{nombre:'41–80',min:41,max:80},{nombre:'81+',min:81,max:Infinity}];
  const hist=grupos.map(g=>({...g,n:f.intervalos.filter(i=>i>=g.min&&i<=g.max).length}));
  return <main className="flex-1 min-h-0 overflow-y-auto space-y-3 pb-3 pr-1">
    <MotorIntegradoPanel estado={estado} sesionId={sesionId}/>
    <div id="motor-prospectiva"><EvaluacionProspectivaPanel estado={estado} sesionId={sesionId}/></div>
    <section className={panel}>
      <h2 className="text-lg font-semibold">Motor estadístico</h2>
      <p className="text-xs text-slate-400 mt-1">Exploración multivariable de la sesión activa. No genera pronósticos ni recomendaciones de apuesta.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-3">
        {resumen.map(([t,v])=><div key={t} className="rounded-lg bg-slate-950/60 border border-slate-800 p-3">
          <div className="text-[11px] text-slate-400">{t}</div><div className="text-xl font-semibold tabular-nums">{v}</div>
        </div>)}
      </div>
      <p className="mt-2 text-xs text-slate-400">Las ventanas cuentan posiciones; las proporciones usan resultados conocidos. Las distancias omiten huecos.</p>
    </section>
    <div id="motor-cambios"><DetectorCambiosPanel estado={estado}/></div>
    <VentanasTemporalesPanel estado={estado}/>
    <EntropiaPanel estado={estado}/>
    <ValidacionTemporalPanel estado={estado}/>
    <div id="motor-dataset"><IngenieriaVariablesPanel estado={estado}/></div>
    <div id="motor-modelos"><AprendizajeExperimentalPanel estado={estado}/></div>
    <div id="motor-importancia"><ImportanciaVariablesPanel estado={estado}/></div>
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
      <section className={panel}>
        <div className="flex items-center justify-between gap-2 mb-3"><h3 className="font-semibold">Laboratorio de recurrencias</h3>
          <label className="text-xs text-slate-400 flex items-center gap-2">Número <select className={select} value={numero} onChange={e=>setNumero(Number(e.target.value))}>{numeros.map(n=><option key={n} value={n}>{n}</option>)}</select></label>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {metricas.map(([t,v])=><div className="rounded bg-slate-950/60 p-2" key={t}><div className="text-[10px] text-slate-400">{t}</div><strong className="font-mono text-sm">{v}</strong></div>)}
        </div>
        <h4 className="mt-4 mb-2 text-xs text-slate-300">Distribución de intervalos completos</h4>
        <div className="space-y-1.5">
          {hist.map(g=><div key={g.nombre} className="flex items-center gap-2 text-xs">
            <span className="w-12 shrink-0 text-slate-400">{g.nombre}</span><div className="flex-1 bg-slate-800 rounded h-3 overflow-hidden"><div className="h-full bg-sky-500" style={{width:`${r.n?100*g.n/r.n:0}%`}}/></div><span className="w-9 text-right font-mono">{g.n}</span>
          </div>)}
        </div>
        <p className="text-xs text-slate-400 mt-3">Últimos intervalos medidos (antiguo → reciente): <span className="font-mono text-slate-200">{f.intervalos.slice(-12).join(' · ')||'—'}</span></p>
        <p className="text-[11px] text-slate-500 mt-1">La desviación y el CV requieren al menos dos intervalos. Los que cruzan huecos no se miden; la muestra completa puede estar sesgada por límites y faltantes.</p>
      </section>
      <section className={panel}>
        <h3 className="font-semibold mb-3">Perfil de frecuencias · {numero}</h3>
        <div className="space-y-2">
          {([['Total',f.total],['Últimas 20',f.v20],['Últimas 50',f.v50],['Últimas 100',f.v100],['Horario',f.horario],['Antihorario',f.antihorario]] as const).map(([t,v])=><div className="grid grid-cols-[100px_1fr_78px] items-center gap-2 text-xs" key={t}>
            <span className="text-slate-400">{t}</span><div className="relative bg-slate-800 rounded h-3 overflow-hidden"><div className="absolute inset-y-0 w-px bg-slate-300 z-10" style={{left:`${100/37}%`}}/><div className="h-full bg-sky-600" style={{width:`${(v.proporcion??0)*100}%`}}/></div><span className="text-right font-mono">{v.conteo}/{v.muestra} · {pct(v.proporcion)}</span>
          </div>)}
        </div>
        <p className="text-[11px] text-slate-400 mt-3">Marca clara: referencia uniforme de 1/37 (2,70%). Las muestras recientes se solapan con la total.</p>
        <div className="mt-3 text-xs text-slate-300">Apariciones del sector de 7 casilleros centrado en {numero}: <strong>{f.sector}/{perfil.conocidas}</strong> · referencia uniforme: 7/37.</div>
      </section>
    </div>
    <section className={panel}>
      <h3 className="font-semibold">Matriz de correlaciones</h3>
      <p className="text-xs text-slate-400 mt-1 mb-3">Pearson entre perfiles de los 37 números. Cada celda muestra r y cantidad de números con ambos datos (n); no son tiradas. Es descriptiva: no prueba independencia ni significancia.</p>
      <div className="overflow-x-auto"><table className="w-full text-center text-xs border-separate border-spacing-1">
        <thead><tr><th scope="col" className="text-left text-slate-400">Variable</th>{VARIABLES.map(v=><th key={v.id} scope="col" className="min-w-[66px] text-slate-400 font-medium whitespace-nowrap">{v.etiqueta}</th>)}</tr></thead>
        <tbody>{matriz.map((fila,i)=><tr key={VARIABLES[i].id}><th scope="row" className="text-left whitespace-nowrap text-slate-400 font-medium">{VARIABLES[i].etiqueta}</th>{fila.map((c,j)=><td key={VARIABLES[j].id} className="rounded p-1.5 tabular-nums text-slate-100" style={{background:c.r===null?'#1e293b':c.r<0?`rgba(234,88,12,${.15+.65*Math.abs(c.r)})`:`rgba(8,145,178,${.15+.65*Math.abs(c.r)})`}}><div>{fmt(c.r)}</div><div className="text-[10px] text-slate-300">n={c.n}</div></td>)}</tr>)}</tbody>
      </table></div>
      <div className="flex gap-3 text-xs text-slate-400 mt-2"><span className="text-cyan-300">■ Positiva</span><span className="text-orange-300">■ Negativa</span><span>— Sin estimación</span></div>
    </section>
    <section className={panel}>
      <h3 className="font-semibold mb-2">Perfiles por número</h3>
      <div className="overflow-x-auto"><table className="w-full text-xs tabular-nums">
        <thead className="text-slate-400"><tr>{['N.º','Total','20','50','100','Intervalos','Media Δ','Mediana Δ','Desv. Δ','CV','Inciertos'].map(t=><th key={t} className={celda}>{t}</th>)}</tr></thead>
        <tbody>{perfil.filas.map(p=><tr key={p.numero} className="border-t border-slate-800">
          <th scope="row" className={celda}><button type="button" onClick={()=>setNumero(p.numero)} className={`rounded px-2 py-1 font-mono ${numero===p.numero?'bg-sky-900':'bg-slate-800'}`}>{p.numero}</button></th>
          {[p.total,p.v20,p.v50,p.v100].map((v,i)=><td key={i} className={celda}>{v.conteo}/{v.muestra}</td>)}
          <td className={celda}>{p.recurrencia.n}</td><td className={celda}>{fmt(p.recurrencia.media)}</td><td className={celda}>{fmt(p.recurrencia.mediana)}</td><td className={celda}>{fmt(p.recurrencia.desviacion)}</td><td className={celda}>{pct(p.recurrencia.cv)}</td><td className={celda}>{p.inciertos}</td>
        </tr>)}</tbody>
      </table></div>
    </section>
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Transiciones observadas</h3>
        <div className="flex gap-2 flex-wrap"><label className="text-xs text-slate-400">Origen <select className={select} value={origen} onChange={e=>setOrigen(Number(e.target.value))}>{numeros.map(n=><option key={n} value={n}>{n}</option>)}</select></label>
          <select className={select} aria-label="Sentido registrado del destino" value={sentido} onChange={e=>setSentido(e.target.value as FiltroSentido)}><option value="todos">Ambos sentidos</option><option value="horario">Horario</option><option value="antihorario">Antihorario</option></select></div>
      </div>
      <p className="text-xs text-slate-400 my-2">Pares válidos desde {origen}: {trans.totalDirectas}. Desde sus seis vecinos: {trans.totalVecinos}. Se muestran en orden numérico, sin jerarquía predictiva.</p>
      <div className="overflow-x-auto"><table className="w-full text-xs tabular-nums"><thead className="text-slate-400"><tr><th className={celda}>Destino</th><th className={celda}>Directas</th><th className={celda}>Frecuencia histórica</th><th className={celda}>Desde vecinos</th><th className={celda}>Frecuencia histórica</th></tr></thead><tbody>
        {trans.filas.map(t=><tr key={t.numero} className="border-t border-slate-800"><th scope="row" className={celda}>{t.numero}</th><td className={celda}>{t.directas}</td><td className={celda}>{pct(trans.totalDirectas?t.directas/trans.totalDirectas:null)}</td><td className={celda}>{t.vecinos}</td><td className={celda}>{pct(trans.totalVecinos?t.vecinos/trans.totalVecinos:null)}</td></tr>)}
      </tbody></table></div>
    </section>
  </main>;
}
