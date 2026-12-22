import { useMemo, useState } from 'react';
import type { EstadoHistorial } from './historial';
import { ROULETTE_WHEEL } from './ruletaDatos';
import { calcularEstadisticas, calcularMatriz, frecuenciaCondicional, NUMEROS, REFERENCIA_UNIFORME } from './estadistica';
import type { Ventana, FiltroSentido, MatrizTransiciones } from './estadistica';

export type VistaLaboratorio = 'estadisticas' | 'transiciones';
type Orden = 'numero' | 'cilindro';
const ventanas: Ventana[] = [20, 50, 100, 200, 'todo'];
const sentidos: FiltroSentido[] = ['todos', 'horario', 'antihorario'];
const nombresSentido = { todos: 'Ambos sentidos', horario: '↻ Horario', antihorario: '↺ Antihorario' };
const porcentaje = (n: number | null) => n === null ? '—' : (n * 100).toFixed(2).replace('.', ',') + '%';
const decimal = (n: number) => n.toFixed(2).replace('.', ',');
const panel = 'rounded-2xl border border-gray-800 bg-gray-900 p-4';
const boton = (activo: boolean) => `px-3 py-1.5 text-xs font-medium border rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400 ${activo ? 'bg-cyan-950 border-cyan-500 text-cyan-200' : 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700'}`;

function Metrica({ titulo, valor, detalle }: { titulo: string; valor: string | number; detalle?: string }) {
  return <div className={panel}>
    <div className="text-xs text-gray-400">{titulo}</div>
    <div className="font-mono text-2xl font-semibold text-white mt-1">{valor}</div>
    {detalle && <div className="text-xs text-gray-400 mt-1">{detalle}</div>}
  </div>;
}

function GraficoFrecuencias({ datos, orden }: { datos: ReturnType<typeof calcularEstadisticas>; orden: number[] }) {
  const [seleccion, setSeleccion] = useState<number | null>(null);
  const max = Math.max(1, datos.esperado, ...datos.frecuencias.map(f => f.conteo));
  const escala = 156 / max;
  const yEsperado = 188 - datos.esperado * escala;
  const elegido = seleccion === null ? null : datos.frecuencias[seleccion];
  return <section className={panel} aria-label="Gráfico de frecuencias">
    <div className="flex flex-wrap justify-between gap-2 items-start">
      <div><h2 className="font-semibold text-white">Distribución de frecuencias</h2><p className="text-xs text-gray-400">Conteos observados y referencia uniforme (n/37).</p></div>
      <span className="text-xs text-amber-300">┄ Esperado: {decimal(datos.esperado)}</span>
    </div>
    {datos.n === 0 ? <p className="py-16 text-sm text-center text-gray-400">No hay resultados conocidos para estos filtros.</p> :
      <div className="overflow-x-auto mt-3">
        <svg viewBox="0 0 780 222" className="w-full min-w-[640px]" role="img" aria-label="Frecuencia por número del 0 al 36">
          {[0, .25, .5, .75, 1].map(fraccion => {
            const y = 188 - fraccion * 156;
            return <g key={fraccion}><line x1="30" x2="770" y1={y} y2={y} stroke="#334155" /><text x="25" y={y + 3} textAnchor="end" fontSize="9" fill="#94a3b8">{decimal(max * fraccion)}</text></g>;
          })}
          {orden.map((numero, i) => {
            const f = datos.frecuencias[numero]; const x = 34 + i * 19.8; const h = f.conteo * escala;
            return <g key={numero} onMouseEnter={() => setSeleccion(numero)} onClick={() => setSeleccion(numero)} className="cursor-pointer">
              <title>{numero}: {f.conteo} de {datos.n} ({porcentaje(f.proporcion)})</title>
              <rect x={x - 1} y="25" width="17" height="181" fill="transparent" />
              <rect x={x} y={188 - Math.max(1,h)} width="14" height={Math.max(1,h)} rx="2" fill={seleccion === numero ? '#f8fafc' : '#22d3ee'} opacity={f.conteo === 0 ? .25 : .85} />
              {f.conteo > 0 && <text x={x+7} y={181-h} fontSize="9" textAnchor="middle" fill="#cbd5e1">{f.conteo}</text>}
              <text x={x+7} y="203" fontSize="10" textAnchor="middle" fill="#cbd5e1">{numero}</text>
            </g>;
          })}
          <line x1="30" x2="770" y1={yEsperado} y2={yEsperado} stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="5 4" pointerEvents="none"/>
        </svg>
      </div>}
    <div className="mt-2 text-xs text-gray-300 min-h-5" aria-live="polite">{elegido ? `Número ${elegido.numero}: ${elegido.conteo}/${datos.n} · ${porcentaje(elegido.proporcion)}` : 'Pasá el cursor o hacé clic en una barra para ver sus datos.'}</div>
  </section>;
}

function MapaCilindro({ datos }: { datos: ReturnType<typeof calcularEstadisticas> }) {
  const [numero, setNumero] = useState<number | null>(null);
  const max = Math.max(1, ...datos.frecuencias.map(f => f.conteo));
  const actual = numero === null ? null : datos.frecuencias[numero];
  const punto = (r: number, a: number) => `${160+r*Math.cos(a)} ${160+r*Math.sin(a)}`;
  return <section className={panel}>
    <h2 className="font-semibold text-white">Mapa de calor del cilindro</h2>
    <p className="text-xs text-gray-400">Intensidad relativa al máximo de la muestra.</p>
    <svg viewBox="0 0 320 320" className="w-full max-w-[340px] mx-auto mt-3" role="img" aria-label="Frecuencias en orden físico del cilindro europeo">
      <circle cx="160" cy="160" r="151" fill="#0f172a" stroke="#334155" />
      {ROULETTE_WHEEL.map((n, i) => {
        const a = (i-.5)*2*Math.PI/37-Math.PI/2;
        const b = (i+.5)*2*Math.PI/37-Math.PI/2;
        const medio = (a+b)/2; const c=datos.frecuencias[n].conteo; const t=c/max;
        const color = c ? `rgb(${Math.round(24+10*t)},${Math.round(50+161*t)},${Math.round(70+168*t)})` : '#1f2937';
        return <g key={n} className="cursor-pointer" onMouseEnter={() => setNumero(n)} onClick={() => setNumero(n)}>
          <title>{n}: {c} apariciones</title>
          <path d={`M ${punto(148,a)} A 148 148 0 0 1 ${punto(148,b)} L ${punto(109,b)} A 109 109 0 0 0 ${punto(109,a)} Z`} fill={color} stroke={numero === n ? 'white' : '#0f172a'} strokeWidth={numero === n ? 2 : 1}/>
          <text x={160+128*Math.cos(medio)} y={160+128*Math.sin(medio)} dominantBaseline="central" textAnchor="middle" fontSize="10" fontWeight="bold" fill={t>.55?'#082f49':'white'}>{n}</text>
        </g>;
      })}
      <text x="160" y="139" textAnchor="middle" fill="#94a3b8" fontSize="11">{actual ? `NÚMERO ${actual.numero}` : 'MUESTRA'}</text>
      <text x="160" y="177" textAnchor="middle" fill="#f8fafc" fontSize="34" fontWeight="bold">{actual ? actual.conteo : datos.n}</text>
      <text x="160" y="198" textAnchor="middle" fill="#94a3b8" fontSize="11">{actual ? porcentaje(actual.proporcion) : 'RESULTADOS'}</text>
    </svg>
    <div className="flex items-center justify-between text-xs text-gray-400"><span>0 apariciones</span><div className="h-2 w-24 rounded bg-gradient-to-r from-gray-800 to-cyan-400"/><span>{datos.n ? max : 0} apariciones</span></div>
  </section>;
}

function TablaFrecuencias({ datos, orden }: { datos: ReturnType<typeof calcularEstadisticas>; orden: number[] }) {
  return <section className={panel}>
    <h2 className="font-semibold text-white mb-3">Detalle de los 37 números</h2>
    <div className="overflow-auto max-h-[340px]">
      <table className="w-full text-xs text-left border-collapse">
        <thead className="sticky top-0 bg-gray-900 text-gray-400"><tr>{['Número','Conteo','Frecuencia','Esperado','Diferencia (pp)'].map(t=><th key={t} className="py-2 px-2 text-right first:text-left whitespace-nowrap">{t}</th>)}</tr></thead>
        <tbody>{orden.map(n => { const f=datos.frecuencias[n]; return <tr key={n} className="border-t border-gray-800 hover:bg-gray-800/60">
          <th scope="row" className="py-1.5 px-2 font-mono text-white">{n}</th>
          <td className="text-right px-2 font-mono">{f.conteo}</td><td className="text-right px-2 font-mono">{porcentaje(f.proporcion)}</td>
          <td className="text-right px-2 font-mono">{decimal(f.esperado)}</td>
          <td className="text-right px-2 font-mono">{f.diferencia === null ? '—' : (f.diferencia>0?'+':'')+decimal(f.diferencia*100)}</td>
        </tr>; })}</tbody>
      </table>
    </div>
  </section>;
}

function Matriz({ datos, orden }: { datos: MatrizTransiciones; orden: number[] }) {
  const [modo, setModo] = useState<'conteo' | 'frecuencia'>('conteo');
  const [celda, setCelda] = useState<{ origen: number; destino: number } | null>(null);
  const [origen, setOrigen] = useState(20);
  const max = Math.max(1, ...datos.matriz.flat());
  const valor = (a: number, b: number) => modo === 'conteo' ? datos.matriz[a][b] : frecuenciaCondicional(datos,a,b);
  const seleccionado = celda ? datos.matriz[celda.origen][celda.destino] : null;
  return <>
    <section className={panel}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div><h2 className="font-semibold text-white">Matriz de transiciones · 37 × 37</h2><p className="text-xs text-gray-400">Filas = origen · columnas = resultado siguiente. Elegí una celda para inspeccionarla.</p></div>
        <div className="flex gap-1"><button type="button" aria-pressed={modo==='conteo'} className={boton(modo==='conteo')} onClick={()=>setModo('conteo')}>Conteo</button><button type="button" aria-pressed={modo==='frecuencia'} className={boton(modo==='frecuencia')} onClick={()=>setModo('frecuencia')}>Frecuencia por fila</button></div>
      </div>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_250px] gap-4 mt-4">
        <div className="overflow-auto max-h-[620px]">
          <table className="border-separate border-spacing-px text-[10px] font-mono min-w-max" aria-label="Matriz de transiciones">
            <thead className="sticky top-0 z-20 bg-gray-900"><tr><th className="sticky left-0 z-30 bg-gray-900 w-9" scope="col">A→B</th>{orden.map(n=><th key={n} scope="col" className="min-w-[25px] text-cyan-200">{n}</th>)}<th scope="col" className="px-2">n</th></tr></thead>
            <tbody>{orden.map(a=><tr key={a}><th scope="row" className="sticky left-0 z-10 bg-gray-900 text-cyan-200">{a}</th>
              {orden.map(b=>{
                const v=valor(a,b); const c=datos.matriz[a][b]; const t=modo==='conteo' ? c/max : v??0;
                const activo=celda?.origen===a&&celda.destino===b;
                return <td key={b} className="p-0"><button type="button" aria-pressed={activo} title={`${a} → ${b}: ${c}/${datos.totalesFila[a]}`} aria-label={`De ${a} a ${b}: ${c} de ${datos.totalesFila[a]}`} onClick={()=>{setCelda({origen:a,destino:b});setOrigen(a);}} className="h-6 min-w-[25px] px-0.5 rounded-sm outline-cyan-400 focus-visible:outline focus-visible:outline-2" style={{background:c?`rgba(8,145,178,${.2+t*.8})`:'#1f2937',color:c?'#fff':'#94a3b8',boxShadow:activo?'inset 0 0 0 2px white':undefined}}>
                  {modo==='conteo'?(c||'·'):v===null?'—':c?Math.round(v*100)+'%':'·'}
                </button></td>;
              })}
              <td className="px-2 text-right text-gray-300">{datos.totalesFila[a]}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <aside className="rounded-xl border border-gray-700 bg-gray-950/50 p-3 h-fit">
          <h3 className="text-sm font-semibold text-white">Detalle de celda</h3>
          {celda ? <><p className="text-2xl font-mono text-cyan-300 mt-3">{celda.origen} → {celda.destino}</p><dl className="text-xs space-y-2 mt-3">
            <div className="flex justify-between gap-2"><dt className="text-gray-400">Veces que salió {celda.destino} después del {celda.origen}</dt><dd>{seleccionado}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-gray-400">Resultados registrados después del {celda.origen}</dt><dd>{datos.totalesFila[celda.origen]}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-gray-400">Porcentaje histórico</dt><dd>{porcentaje(frecuenciaCondicional(datos,celda.origen,celda.destino))}</dd></div>
          </dl></> : <p className="text-xs text-gray-400 mt-3">Seleccioná una celda para consultar el conteo y su denominador.</p>}
          <p className="text-xs text-amber-300 mt-4">Las filas con pocos datos son inestables. Una celda vacía no significa que el resultado sea imposible.</p>
        </aside>
      </div>
    </section>
    <section className={panel}>
      <div className="flex items-center gap-3 flex-wrap"><h2 className="font-semibold text-white">Detalle por origen</h2><label className="text-xs text-gray-400 flex items-center gap-2">Número <select value={origen} onChange={e=>setOrigen(Number(e.target.value))} className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-white">{NUMEROS.map(n=><option key={n} value={n}>{n}</option>)}</select></label><span className="text-xs text-gray-400">n = {datos.totalesFila[origen]} transiciones</span></div>
      <div className="grid grid-cols-5 sm:grid-cols-9 lg:grid-cols-[repeat(19,minmax(0,1fr))] gap-1.5 mt-3">
        {orden.map(n=><button type="button" key={n} onClick={()=>setCelda({origen,destino:n})} className="rounded bg-gray-800 border border-gray-700 px-1 py-2 text-center hover:border-cyan-400"><span className="block font-mono text-sm text-white">{n}</span><span className="block text-[10px] text-gray-400">{datos.matriz[origen][n]}×</span></button>)}
      </div>
    </section>
  </>;
}

export default function Laboratorio({ estado, vista }: { estado: EstadoHistorial; vista: VistaLaboratorio }) {
  const [ventana, setVentana] = useState<Ventana>('todo');
  const [sentido, setSentido] = useState<FiltroSentido>('todos');
  const [orden, setOrden] = useState<Orden>('numero');
  const datos = useMemo(()=>calcularEstadisticas(estado,ventana,sentido),[estado,ventana,sentido]);
  const matriz = useMemo(()=>calcularMatriz(estado,ventana,sentido),[estado,ventana,sentido]);
  const ordenNumeros = orden==='numero'?NUMEROS:ROULETTE_WHEEL;
  return <main className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1 pb-3">
    <section className={panel}>
      <div className="flex flex-wrap justify-between gap-3 items-center">
        <div><h2 className="text-lg font-bold text-white">{vista==='estadisticas'?'Estadísticas históricas':'Transiciones históricas'}</h2><p className="text-xs text-gray-400">Análisis descriptivo de resultados observados.</p></div>
        <div className="flex gap-1 flex-wrap" aria-label="Ventana de análisis">{ventanas.map(v=><button key={v} type="button" className={boton(ventana===v)} aria-pressed={ventana===v} onClick={()=>setVentana(v)}>{v==='todo'?'Todo':`Últ. ${v}`}</button>)}</div>
      </div>
      <div className="mt-3 flex gap-2 flex-wrap justify-between">
        <div className="flex flex-wrap gap-1" aria-label="Filtro de sentido">{sentidos.map(s=><button type="button" key={s} className={boton(sentido===s)} aria-pressed={sentido===s} onClick={()=>setSentido(s)}>{nombresSentido[s]}</button>)}</div>
        <div className="flex gap-1"><button type="button" className={boton(orden==='numero')} onClick={()=>setOrden('numero')} aria-pressed={orden==='numero'}>Orden numérico</button><button type="button" className={boton(orden==='cilindro')} onClick={()=>setOrden('cilindro')} aria-pressed={orden==='cilindro'}>Orden cilindro</button></div>
      </div>
      <p className="mt-3 text-xs text-gray-400">{datos.posiciones} posiciones cronológicas · {datos.conocidas} conocidas · {datos.huecos} sin resultado · ↻ {datos.horario} · ↺ {datos.antihorario}. {vista==='transiciones'?'El sentido filtra la tirada de destino. Ambos extremos deben estar dentro de la ventana.':'El sentido filtra los resultados conocidos después de recortar la ventana.'}</p>
    </section>
    {vista==='estadisticas'? <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Metrica titulo="Tamaño de muestra" valor={datos.n} detalle={nombresSentido[sentido]}/>
        <Metrica titulo="Posiciones sin resultado" valor={datos.huecos}/>
        <Metrica titulo="Conteo esperado por número" valor={decimal(datos.esperado)} detalle="Ruleta uniforme"/>
        <Metrica titulo="Frecuencia teórica" valor={porcentaje(REFERENCIA_UNIFORME)} detalle="Referencia, no predicción"/>
      </div>
      <div className="grid xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
        <GraficoFrecuencias datos={datos} orden={ordenNumeros}/><MapaCilindro datos={datos}/>
      </div>
      <TablaFrecuencias datos={datos} orden={ordenNumeros}/>
    </>: <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Metrica titulo="Transiciones de la muestra" valor={matriz.total} detalle={nombresSentido[sentido]}/>
        <Metrica titulo="Pares consecutivos conocidos" valor={matriz.paresValidos} detalle="Antes del filtro de sentido"/>
        <Metrica titulo="Celdas observadas" valor={`${matriz.celdasOcupadas}/1369`}/>
        <Metrica titulo="Cobertura de la matriz" valor={porcentaje(matriz.celdasOcupadas/1369)} detalle="Combinaciones observadas"/>
      </div>
      <Matriz datos={matriz} orden={ordenNumeros}/>
    </>}
    <p className="text-xs text-gray-400 px-1 pb-2">Las frecuencias históricas no demuestran capacidad predictiva. En una ruleta equilibrada, cada número tiene una probabilidad de 1/37 por tirada, independientemente de los resultados anteriores.</p>
  </main>;
}
