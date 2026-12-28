import { useMemo, useState } from 'react';
import type { EstadoHistorial } from './historial';
import { NUMEROS, type FiltroSentido } from './estadistica';
import { fraccionX, type VentanaGrafico } from './serieHistorica';
import { calcularRecurrencias, transicionesRepetidas } from './recurrencias';

const control = 'rounded border border-slate-600 bg-slate-900 text-slate-200 px-1 py-1 text-[11px] max-w-full';
function SelectorVentana({valor, cambiar}: {valor: VentanaGrafico; cambiar: (v: VentanaGrafico) => void}) {
  return <select aria-label="Ventana histórica" className={control} value={valor}
    onChange={e => cambiar(e.target.value === 'todo' ? 'todo' : Number(e.target.value) as VentanaGrafico)}>
    <option value={50}>Últimas 50</option><option value={100}>Últimas 100</option>
    <option value={200}>Últimas 200</option><option value="todo">Todo</option>
  </select>;
}

export function RecurrenciasPanel({estado}: {estado: EstadoHistorial}) {
  const [ventana, setVentana] = useState<VentanaGrafico>(200);
  const [seleccion, setSeleccion] = useState<number[]>([1, 10, 22]);
  const [numero, setNumero] = useState(0);
  const datos = useMemo(() => calcularRecurrencias(estado, ventana), [estado, ventana]);
  const filas = datos.filas.filter(f => !seleccion.length || seleccion.includes(f.numero));
  const x = (seq: number) => 3 + fraccionX(seq, datos.inicio, datos.fin) * 294;
  return <div className="space-y-1.5 text-[10px] text-slate-300">
    <div className="flex flex-wrap items-center gap-1">
      <SelectorVentana valor={ventana} cambiar={setVentana}/>
      <select aria-label="Número a visualizar" className={control} value={numero} onChange={e => setNumero(Number(e.target.value))}>
        {NUMEROS.map(n => <option key={n} value={n}>{n}</option>)}
      </select>
      <button type="button" className={control} disabled={seleccion.includes(numero)} onClick={() => setSeleccion(v => [...v,numero].sort((a,b)=>a-b))}>+ Ver</button>
      <button type="button" className={control} onClick={() => setSeleccion([])}>Todos</button>
    </div>
    <div className="flex flex-wrap gap-1" aria-label="Números seleccionados">
      {seleccion.map(n => <button type="button" key={n} className="rounded bg-slate-700 px-1.5 py-0.5 font-mono" aria-label={`Quitar ${n} de la selección`} onClick={() => setSeleccion(v => v.filter(a => a !== n))}>{n} ×</button>)}
    </div>
    <div className="flex justify-between text-slate-400"><span>{datos.puntos.length} resultados · {datos.faltantes} huecos</span><span>Antiguo → reciente</span></div>
    <div className="max-h-52 overflow-y-auto space-y-1">
      {filas.map(f => <div key={f.numero} className="rounded bg-slate-950/60 px-1.5 py-1">
        <div className="flex gap-2 items-center">
          <strong className="font-mono w-5 shrink-0 text-slate-100">{f.numero}</strong>
          <svg className="flex-1 min-w-0 h-4" viewBox="0 0 300 16" preserveAspectRatio="none" role="img" aria-label={`Apariciones del ${f.numero}: ${f.apariciones.length}`}>
            <path d="M3 8H297" stroke="#475569"/>
            {datos.huecos.map(h => {
              const paso = datos.fin-datos.inicio <= 1 ? 294 : 294/(datos.fin-datos.inicio-1);
              const izq = Math.max(0,x(h.inicio)-paso/2);
              const der = Math.min(300,x(h.fin-1)+paso/2);
              return <rect key={h.inicio} x={izq} y={0} width={Math.max(1,der-izq)} height={16} fill="#a16207" opacity={.4}/>;
            })}
            {f.apariciones.map(seq => <line key={seq} x1={x(seq)} x2={x(seq)} y1={2} y2={14} stroke="#cbd5e1" strokeWidth={2} vectorEffect="non-scaling-stroke"/>)}
          </svg>
          <span className="shrink-0 tabular-nums">{f.apariciones.length}×</span>
        </div>
        <div className="pl-7 font-mono text-slate-300 break-words">
          Δ: {f.intervalos.slice(-6).join(' · ') || '—'} <span className="text-slate-500">({f.intervalos.length} medidos{f.inciertos ? `, ${f.inciertos} inciertos` : ''})</span>
        </div>
      </div>)}
    </div>
    <p className="text-slate-400">Δ = tiradas entre apariciones completas; ámbar = huecos. Hasta 6 intervalos recientes. No predice la próxima tirada.</p>
  </div>;
}

export function TransicionesRepetidasPanel({estado}: {estado: EstadoHistorial}) {
  const [origen, setOrigen] = useState<number|'todos'>('todos');
  const [sentido, setSentido] = useState<FiltroSentido>('todos');
  const [ventana, setVentana] = useState<VentanaGrafico>('todo');
  const filas = useMemo(() => transicionesRepetidas(estado, ventana, sentido, origen), [estado, ventana, sentido, origen]);
  return <div className="space-y-1.5 text-[10px] text-slate-300">
    <div className="flex flex-wrap gap-1">
      <SelectorVentana valor={ventana} cambiar={setVentana}/>
      <select aria-label="Origen de la transición" className={control} value={origen} onChange={e=>setOrigen(e.target.value==='todos'?'todos':Number(e.target.value))}>
        <option value="todos">Todos los orígenes</option>{NUMEROS.map(n=><option key={n} value={n}>Origen {n}</option>)}
      </select>
      <select aria-label="Sentido registrado del destino" className={control} value={sentido} onChange={e=>setSentido(e.target.value as FiltroSentido)}>
        <option value="todos">Ambos sentidos</option><option value="horario">Horario</option><option value="antihorario">Antihorario</option>
      </select>
    </div>
    <p className="text-slate-400">{filas.length} pares con 3+ coincidencias observadas</p>
    {filas.length===0?<p className="text-slate-500">Sin pares con ese criterio.</p>:
      <div className="max-h-40 overflow-y-auto">
        <table className="w-full text-left tabular-nums">
          <thead className="sticky top-0 bg-slate-800 text-slate-400"><tr><th className="p-1">Par</th><th className="p-1">Veces / total</th><th className="p-1 text-right">Histórica</th></tr></thead>
          <tbody>{filas.map(f=><tr key={`${f.origen}-${f.destino}`} className="border-t border-slate-700">
            <td className="p-1 font-mono text-slate-100">{f.origen} → {f.destino}</td>
            <td className="p-1">{f.coincidencias} / {f.totalOrigen}</td>
            <td className="p-1 text-right">{(100*f.frecuencia).toLocaleString('es-AR',{maximumFractionDigits:1})}%</td>
          </tr>)}</tbody>
        </table>
      </div>}
    <p className="text-slate-400">Pares consecutivos conocidos; no cruza huecos. Frecuencias pasadas, no probabilidades futuras.</p>
  </div>;
}
