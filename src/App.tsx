import React, { useState, useMemo, useEffect, useRef } from 'react';

import { NUMEROS_INICIALES, ROULETTE_WHEEL } from './ruletaDatos';
import { analizar } from './analisis';
import Laboratorio from './Laboratorio';
import MotorEstadisticoPanel from './MotorEstadisticoPanel';
import {MotorCompacto} from './MotorIntegradoPanel';
import Backtesting from './BacktestingPanel';
import MonteCarloPanel from './MonteCarloPanel';
import SesionesPanel, { BarraContexto } from './SesionesPanel';
import PanelesRedimensionables from './PanelesRedimensionables';
import GraficoHistorial from './GraficoHistorial';
import NavegacionLaRula, { Desplegable, Icono } from './NavegacionLaRula';
import type { Seccion } from './navegacion';
import { HistorialAdaptable, TarjetaPlegable, useTarjetasPlegadas } from './EstadisticasLaterales';
import { RecurrenciasPanel, TransicionesRepetidasPanel } from './PatronesHistoricos';
import { nombreExportacion } from './recurrencias';
import type { TarjetaId } from './preferenciasEstadisticas';
import { cargarColeccion, guardarColeccion, importarDatos, exportarColeccion, sesionActiva, seleccionarSesion, nuevaSesion, editarSesion, eliminarSesion, modificarHistorial, registrarCambio, anularCambioPendiente, observarRebote } from './sesiones';
import type { TipoCambio, Rebote } from './sesiones';
import type { EstadoHistorial } from './historial';
import {
  agregarTirada, borrarTirada, cambiarSentidoProxima,
  construirDesdeIniciales, corregirUltima, deshacerUltima, estadoVacio,
  invertirSentidos,
  omitirTirada, parsearNumeroManual, puedeDeshacer,
} from './historial';

const NUMEROS_ROJOS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

const FILAS_TABLERO = [
  [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36],
  [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35],
  [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34],
];

const colorTextoRuleta = (n: number) => {
  if (n === 0) return 'text-emerald-500';
  return NUMEROS_ROJOS.has(n) ? 'text-red-500' : 'text-neutral-200';
};

export default function App() {
  // La colección guarda sesiones, historial y contexto en una sola escritura.
  const [cargaInicial] = useState(() => cargarColeccion({
    getItem: (key) => window.localStorage.getItem(key),
  }));
  const [coleccion, setColeccion] = useState(cargaInicial.coleccion);
  const sesion = sesionActiva(coleccion);
  const estado = sesion.estado;
  const setEstado = (fn: (e: EstadoHistorial) => EstadoHistorial) =>
    setColeccion(prev => modificarHistorial(prev, fn));
  const { historial, sentidoProxima, siguienteSecuencia } = estado;
  const [bloqueoGuardado, setBloqueoGuardado] = useState(cargaInicial.error);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState('');
  const archivoRef = useRef<HTMLInputElement>(null);
  const huecos = siguienteSecuencia - historial.length;
  const ultimoConocido = puedeDeshacer(estado);

  const [vista, setVista] = useState<Seccion>('cilindro');
  const [menuAbierto,setMenuAbierto]=useState<'acciones'|'contexto'|null>(null);
  const [inputVal, setInputVal] = useState<string>('');
  const [corrigiendo, setCorrigiendo] = useState<boolean>(false);
  const [modalHistorial, setModalHistorial] = useState<boolean>(false);
  const [numeroMarcado, setNumeroMarcado] = useState<number | null>(null);
  const [numeroHover, setNumeroHover] = useState<number | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const { plegadas, alternar } = useTarjetasPlegadas();
  const alternarTarjeta = (id:TarjetaId) => { setNumeroHover(null); alternar(id); };

  // Al pasar el mouse marca temporalmente todos los iguales; si no hay hover mantiene el clicado
  const numeroActivo = numeroHover !== null ? numeroHover : numeroMarcado;

  useEffect(() => {
    if (bloqueoGuardado) return;
    try {
      guardarColeccion({ setItem: (key, value) => window.localStorage.setItem(key, value) }, coleccion);
      setErrorGuardado(null);
    } catch {
      setErrorGuardado('No se pudo guardar en el navegador. Exportá el JSON para conservar los cambios.');
    }
  }, [coleccion, bloqueoGuardado]);

  const analisis = useMemo(() => analizar(estado), [estado]);

  const getEstiloNumero = (n: number) => {
    const cVerde = analisis.postUltimo.get(n) ?? 0;
    const cAmarillo = analisis.postVecinos.get(n) ?? 0;
    const esDorado = analisis.doradosSet.has(n);
    const esCaliente = analisis.calientesSet.has(n);
    const esFrio = analisis.friosSet.has(n);
    const esUltimo = analisis.ultimo === n;
    const esMarcado = numeroActivo === n;

    let bg = n === 0 ? '#14532d' : NUMEROS_ROJOS.has(n) ? '#451a1a' : '#1f2937';
    let text = '#e5e7eb';
    let border = '#374151';
    let glow = 'none';
    let etiqueta = '';

    if (esCaliente) {
      bg = '#dc2626';
      text = '#ffffff';
      border = '#fca5a5';
      etiqueta = 'Caliente';
    } else if (esFrio) {
      bg = '#2563eb';
      text = '#ffffff';
      border = '#93c5fd';
      etiqueta = 'Frío';
    }

    if (esDorado) {
      bg = '#f59e0b';
      text = '#111827';
      border = '#fef08a';
      glow = '0 0 12px rgba(250, 204, 21, 0.85)';
      etiqueta = `Dorado (${analisis.freq20.get(n)}x en últ. 20)`;
    }

    if (cAmarillo === 1) {
      bg = '#ca8a04';
      text = '#111827';
      border = '#fef08a';
      etiqueta = 'Post-vecino (1x)';
    } else if (cAmarillo >= 2) {
      bg = '#ffff00';
      text = '#000000';
      border = '#ffffff';
      glow = '0 0 12px #ffff00';
      etiqueta = `Post-vecino (${cAmarillo}x chillón)`;
    }

    if (cVerde === 1) {
      bg = '#16a34a';
      text = '#ffffff';
      border = '#86efac';
      etiqueta = 'Post-último (1x)';
    } else if (cVerde >= 2) {
      bg = '#39ff14';
      text = '#000000';
      border = '#ffffff';
      glow = '0 0 14px #39ff14';
      etiqueta = `Post-último (${cVerde}x chillón)`;
    }

    if (esDorado && (cVerde > 0 || cAmarillo > 0)) {
      border = '#facc15';
    }

    if (esMarcado) {
      border = '#ffffff';
      glow = '0 0 16px rgba(255, 255, 255, 0.9)';
    }

    return {
      bg,
      text,
      border,
      glow,
      etiqueta,
      cVerde,
      cAmarillo,
      esDorado,
      esCaliente,
      esFrio,
      esUltimo,
      esMarcado,
    };
  };

  const agregarNumero = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parsearNumeroManual(inputVal);
    if (num === null) {
      setMensaje('Ingresá un número entero entre 0 y 36.');
      return;
    }
    if (corrigiendo && !ultimoConocido) {
      setMensaje('La última tirada no está registrada. Añadí una nueva tirada.');
      setCorrigiendo(false);
      return;
    }
    if (!corrigiendo && siguienteSecuencia >= Number.MAX_SAFE_INTEGER - 1) {
      setMensaje('Límite de secuencia alcanzado.');
      return;
    }
    setEstado(prev => corrigiendo ? corregirUltima(prev, num) : agregarTirada(prev, num));
    setCorrigiendo(false);
    setMensaje('');
    setInputVal('');
    inputRef.current?.focus();
  };

  const deshacerUltimo = () => {
    setEstado(deshacerUltima);
    setCorrigiendo(false);
    setMensaje('');
    inputRef.current?.focus();
  };

  const borrarPorSecuencia = (secuencia: number) => {
    setEstado(prev => borrarTirada(prev, secuencia));
    setCorrigiendo(false);
    setNumeroHover(null);
    setMensaje('Tirada eliminada; se conserva el hueco en la secuencia.');
    inputRef.current?.focus();
  };

  const limpiarInterfaz = () => {
    setCorrigiendo(false);
    setNumeroMarcado(null);
    setNumeroHover(null);
    setInputVal('');
  };

  const borrarTodo = () => {
    if (!window.confirm('¿Borrar el historial y las observaciones de la sesión activa? Las demás sesiones se conservan.')) return;
    setColeccion(prev => modificarHistorial(prev,e=>estadoVacio(e.sentidoProxima),true));
    limpiarInterfaz();
    setMensaje('Historial vacío.');
    inputRef.current?.focus();
  };

  const cargarIniciales = () => {
    if (!window.confirm('¿Reemplazar el historial y contexto de la sesión activa por los números iniciales?')) return;
    setColeccion(prev => modificarHistorial(prev,()=>construirDesdeIniciales(),true));
    setBloqueoGuardado(null);
    limpiarInterfaz();
    setMensaje('Historial inicial cargado.');
    inputRef.current?.focus();
  };

  const invertirTodosLosSentidos = () => {
    if (!window.confirm('¿Invertir todos los sentidos del historial de esta sesión? La próxima bola no cambia.')) return;
    setEstado(prev => invertirSentidos(prev));
  };
  const invertirSentidoPorSecuencia = (secuencia: number) =>
    setEstado(prev => invertirSentidos(prev, secuencia));

  const registrarHueco = () => {
    if (siguienteSecuencia >= Number.MAX_SAFE_INTEGER - 1) {
      setMensaje('Límite de secuencia alcanzado.');
      return;
    }
    setEstado(omitirTirada);
    setCorrigiendo(false);
    setMensaje('Tirada no observada registrada. No se unen resultados a través del hueco.');
    inputRef.current?.focus();
  };

  const descargarHistorial = () => {
    const blob = new Blob([exportarColeccion(coleccion)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreExportacion();
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const leerHistorial = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    try {
      const nuevo = importarDatos(await archivo.text());
      if(nuevo.tipo==='coleccion'){
        if (!window.confirm(`¿Reemplazar TODA la colección actual por las ${nuevo.coleccion.sesiones.length} sesiones del archivo? Exportá tu respaldo primero.`)) return;
        setColeccion(nuevo.coleccion);
      } else {
        if (!window.confirm(`¿Importar las ${nuevo.estado.historial.length} tiradas como una sesión independiente?`)) return;
        setColeccion(prev=>nuevaSesion(prev,`Historial importado ${prev.siguienteId}`,'',nuevo.estado));
      }
      setBloqueoGuardado(null);
      limpiarInterfaz();
      setMensaje('Datos importados correctamente.');
      inputRef.current?.focus();
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'No se pudo importar el archivo.');
    }
  };

  const cambiarSesion = (id:number)=>{
    setColeccion(prev=>seleccionarSesion(prev,id));limpiarInterfaz();setModalHistorial(false);setMensaje('');inputRef.current?.focus();
  };
  const crearSesion = ()=>{
    const nombre=window.prompt('Nombre de la nueva sesión',`Sesión ${coleccion.siguienteId}`);
    if(nombre===null)return;
    if(!nombre.trim()||nombre.length>100){setMensaje('Ingresá un nombre de 1 a 100 caracteres.');return;}
    setColeccion(prev=>nuevaSesion(prev,nombre));limpiarInterfaz();setModalHistorial(false);setMensaje('Nueva sesión vacía. La anterior se conserva.');inputRef.current?.focus();
  };
  const cambiarContexto=(tipo:TipoCambio)=>{
    setColeccion(prev=>registrarCambio(prev,tipo));inputRef.current?.focus();
  };
  const anularContexto=(tipo:TipoCambio)=>{
    setColeccion(prev=>anularCambioPendiente(prev,tipo));inputRef.current?.focus();
  };
  const registrarRebote=(seq:number,r:Rebote|null)=>setColeccion(prev=>observarRebote(prev,seq,r));
  const quitarSesion=(id:number)=>{
    const elegida=coleccion.sesiones.find(s=>s.id===id);
    if(!elegida||!window.confirm(`¿Eliminar la sesión "${elegida.nombre}" y sus observaciones? Esta acción no se puede deshacer sin un respaldo.`))return;
    setColeccion(prev=>eliminarSesion(prev,id));limpiarInterfaz();setModalHistorial(false);
  };

  const toggleMarcarNumero = (num: number) => {
    setNumeroMarcado((prev) => (prev === num ? null : num));
  };

  const postUltimoLista = Array.from(analisis.postUltimo.entries()).sort((a, b) => b[1] - a[1]);
  const postVecinosLista = Array.from(analisis.postVecinos.entries()).sort((a, b) => b[1] - a[1]);
  const muestraPostUltimo = postUltimoLista.reduce((total, [, conteo]) => total + conteo, 0);
  const muestraPostVecinos = postVecinosLista.reduce((total, [, conteo]) => total + conteo, 0);

  const listaCompleta = [...historial].reverse();
  const secuenciasRegistradas = new Set(historial.map(t => t.secuencia));

  const cerrarMenu=()=>setMenuAbierto(null);
  const ejecutarAccion=(fn:()=>void)=>{cerrarMenu();fn();};
  const botonAccion="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-amber-300";
  return (
    <NavegacionLaRula vista={vista} onVista={seccion=>{setVista(seccion);setNumeroHover(null);cerrarMenu();}}
      entrada={(
        <div className="flex items-center gap-1 shrink-0">
          <form onSubmit={agregarNumero} className="flex items-center gap-1">
            <input ref={inputRef} autoFocus type="number" min={0} max={36} step={1} required aria-label={corrigiendo?'Número para corregir última tirada':'Número de ruleta'} value={inputVal}
              onChange={e=>setInputVal(e.target.value)} placeholder="0–36"
              className={`w-[58px] sm:w-[70px] h-9 px-1 rounded-lg bg-[#090e17] border text-sm text-center font-mono text-white focus:outline-none ${corrigiendo?'border-amber-400':'border-slate-600 focus:border-emerald-400'}`}/>
            <button type="submit" className={`h-9 px-2.5 rounded-lg text-xs font-bold whitespace-nowrap ${corrigiendo?'bg-amber-400 hover:bg-amber-300 text-gray-950':'bg-emerald-500 hover:bg-emerald-400 text-gray-950'}`}>{corrigiendo?'Guardar':'Añadir'}</button>
          </form>
          <Desplegable id="menu-acciones" abierto={menuAbierto==='acciones'} onAlternar={()=>setMenuAbierto(v=>v==='acciones'?null:'acciones')} onCerrar={cerrarMenu}
            etiqueta="Más acciones del historial" disparador={<Icono id="chevron" className="w-4 h-4"/>}>
            <button type="button" className={botonAccion} disabled={!ultimoConocido} onClick={()=>ejecutarAccion(()=>{setCorrigiendo(c=>!c);inputRef.current?.focus();})}>{corrigiendo?'Cancelar corrección':'Corregir último'}</button>
            <button type="button" className={botonAccion} disabled={!ultimoConocido} onClick={()=>ejecutarAccion(deshacerUltimo)}>Deshacer</button>
            <button type="button" className={botonAccion} onClick={()=>ejecutarAccion(registrarHueco)}>Tirada perdida</button>
            <button type="button" className={botonAccion} disabled={historial.length===0} onClick={()=>ejecutarAccion(invertirTodosLosSentidos)}>Invertir sentidos del historial…</button>
            <div className="my-1 border-t border-slate-700"/>
            <button type="button" className={botonAccion} onClick={()=>ejecutarAccion(cargarIniciales)}>Cargar {NUMEROS_INICIALES.length}</button>
            <button type="button" className={botonAccion} onClick={()=>ejecutarAccion(()=>archivoRef.current?.click())}>Importar JSON</button>
            <button type="button" className={botonAccion} onClick={()=>ejecutarAccion(descargarHistorial)}>Exportar JSON</button>
            <div className="my-1 border-t border-slate-700"/>
            <button type="button" disabled={siguienteSecuencia===0} className="w-full rounded-lg px-3 py-2 text-left text-xs text-red-300 hover:bg-red-900/30 disabled:opacity-40" onClick={()=>ejecutarAccion(borrarTodo)}>Borrar todo</button>
          </Desplegable>
          <input ref={archivoRef} type="file" accept=".json,application/json" onChange={leerHistorial} className="hidden"/>
        </div>
      )}
      direccion={(
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" onClick={()=>setEstado(cambiarSentidoProxima)} aria-label={`Próxima bola: ${sentidoProxima}. Cambiar sentido`} title={`Próxima bola: ${sentidoProxima}. Cambiar sentido`}
            className={`h-9 flex items-center gap-1 px-2 rounded-lg text-xs font-semibold border whitespace-nowrap ${sentidoProxima==='horario'?'bg-emerald-500/10 border-emerald-500/50 text-emerald-300':'bg-sky-500/10 border-sky-500/50 text-sky-300'}`}>
            <span className="hidden xl:inline text-[10px] font-normal opacity-80">Próxima</span><span>{sentidoProxima==='horario'?'↻ Horario':'↺ Antihorario'}</span>
          </button>

        </div>
      )}
      contexto={(
        <div className="flex items-center gap-1 shrink-0">
          {numeroMarcado!==null&&<button type="button" onClick={()=>setNumeroMarcado(null)} className="rounded-lg px-2 h-9 bg-slate-700 text-xs font-mono" title="Liberar número fijado" aria-label={`Liberar marca ${numeroMarcado}`}>{numeroMarcado} ×</button>}
          <Desplegable id="menu-contexto" abierto={menuAbierto==='contexto'} onAlternar={()=>setMenuAbierto(v=>v==='contexto'?null:'contexto')} onCerrar={cerrarMenu} etiqueta="Contexto de sesión y detalles del historial" ancho="amplio"
            disparador={<><Icono id="contexto" className="w-4 h-4"/><span className="hidden xl:inline">Contexto</span></>}>
            <div className="px-2 py-2 mb-1 rounded-lg bg-[#0c1320] text-xs text-slate-400">
              <div className="font-semibold text-slate-200 mb-1 break-words">{sesion.nombre}{sesion.mesa?` · ${sesion.mesa}`:''}</div>
              Último: <strong className="text-white font-mono">{analisis.ultimo??'—'}</strong> · {historial.length} tiradas registradas{huecos>0?` · ${huecos} sin resultado`:''}
            </div>
            <BarraContexto coleccion={coleccion} onSeleccionar={id=>ejecutarAccion(()=>cambiarSesion(id))} onNueva={()=>ejecutarAccion(crearSesion)} onCambio={cambiarContexto} onAnular={anularContexto} onRebote={(seq,r)=>{registrarRebote(seq,r);inputRef.current?.focus();}}/>
          </Desplegable>
        </div>
      )}
      estado={(bloqueoGuardado||errorGuardado||mensaje||(huecos>0&&!ultimoConocido))?(
        <div className="flex items-start gap-2 px-3 py-1.5 bg-amber-950/30 border-b border-amber-900/50 text-[11px] text-amber-200 shrink-0" role="status" aria-live="polite">
          <Icono id="info" className="w-4 h-4"/>
          <span className="flex-1">{[bloqueoGuardado,errorGuardado,mensaje,huecos>0&&!ultimoConocido?'Último resultado desconocido: señales post-último y post-vecinos pausadas.':null].filter(Boolean).join(' · ')}</span>
          {mensaje&&<button type="button" onClick={()=>setMensaje('')} aria-label="Cerrar mensaje"><Icono id="cerrar" className="w-4 h-4"/></button>}
        </div>
      ):null}
    >
      <div className={vista === 'estadisticas' || vista === 'transiciones' ? 'flex flex-1 min-h-0 flex-col' : 'hidden'}>
        <Laboratorio estado={estado} vista={vista === 'transiciones' ? 'transiciones' : 'estadisticas'} />
      </div>

      {vista === 'backtesting' && <Backtesting estado={estado} />}
      {vista === 'motor' && <MotorEstadisticoPanel key={sesion.id} estado={estado} sesionId={String(sesion.id)} />}
      {vista === 'montecarlo' && <MonteCarloPanel estado={estado} />}
      {vista === 'sesiones' && <SesionesPanel key={sesion.id} coleccion={coleccion} onSeleccionar={cambiarSesion} onNueva={crearSesion}
        onEditar={(n,m)=>setColeccion(prev=>editarSesion(prev,n,m))} onEliminar={quitarSesion} onRebote={registrarRebote} />}

      {/* Área principal redimensionable: los tres contenidos conservan su lógica. */}
      <div className={vista === 'cilindro' ? 'flex flex-col flex-1 min-h-0 min-w-0' : 'hidden'}>
        {vista==='cilindro'&&<MotorCompacto key={sesion.id} estado={estado} sesionId={String(sesion.id)} onAbrir={()=>{setVista('motor');setNumeroHover(null);cerrarMenu();}}/>}
        <PanelesRedimensionables
          grafico={<GraficoHistorial key={sesion.id} estado={estado} numeroActivo={numeroActivo} onHover={setNumeroHover} onMarcar={toggleMarcarNumero} />}
          cilindro={(
            <div className="flex flex-1 min-w-0 min-h-[280px] lg:min-h-0 items-center justify-center p-3 overflow-hidden">
              <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet" className="w-full max-w-full aspect-square lg:h-full lg:max-h-full min-w-0 min-h-0">
                <circle cx="200" cy="200" r="192" fill="#0b1220" stroke="#334155" strokeWidth="2" />
                <circle cx="200" cy="200" r="122" fill="#0f172a" stroke="#1e293b" strokeWidth="2" />

                {ROULETTE_WHEEL.map((num, idx) => {
                  const total = ROULETTE_WHEEL.length;
                  const a0 = ((idx - 0.5) / total) * Math.PI * 2 - Math.PI / 2;
                  const a1 = ((idx + 0.5) / total) * Math.PI * 2 - Math.PI / 2;
                  const rOut = 186;
                  const rIn = 128;

                  const x1 = 200 + rOut * Math.cos(a0);
                  const y1 = 200 + rOut * Math.sin(a0);
                  const x2 = 200 + rOut * Math.cos(a1);
                  const y2 = 200 + rOut * Math.sin(a1);
                  const x3 = 200 + rIn * Math.cos(a1);
                  const y3 = 200 + rIn * Math.sin(a1);
                  const x4 = 200 + rIn * Math.cos(a0);
                  const y4 = 200 + rIn * Math.sin(a0);

                  const aMid = (idx / total) * Math.PI * 2 - Math.PI / 2;
                  const rText = 157;
                  const tx = 200 + rText * Math.cos(aMid);
                  const ty = 200 + rText * Math.sin(aMid);

                  const st = getEstiloNumero(num);
                  const esVecinoRef = analisis.vecinos.todos.includes(num);

                  return (
                    <g
                      key={num}
                      onClick={() => toggleMarcarNumero(num)}
                      onMouseEnter={() => setNumeroHover(num)}
                      onMouseLeave={() => setNumeroHover(null)}
                      className="cursor-pointer"
                    >
                      <path
                        d={`M ${x1} ${y1} A ${rOut} ${rOut} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${rIn} ${rIn} 0 0 0 ${x4} ${y4} Z`}
                        fill={st.bg}
                        stroke={
                          st.esMarcado
                            ? '#ffffff'
                            : st.esUltimo
                            ? '#ffffff'
                            : esVecinoRef
                            ? '#fde047'
                            : st.border
                        }
                        strokeWidth={st.esMarcado ? 3.5 : st.esUltimo ? 2.8 : esVecinoRef ? 1.8 : 0.9}
                      />
                      <text
                        x={tx}
                        y={ty}
                        fill={st.text}
                        fontSize="12"
                        fontWeight="bold"
                        textAnchor="middle"
                        dominantBaseline="central"
                      >
                        {num}
                      </text>
                    </g>
                  );
                })}

                <text x="200" y="182" fill="#9ca3af" fontSize="12" textAnchor="middle">
                  ÚLTIMO NÚMERO
                </text>
                <text x="200" y="218" fill="#ffffff" fontSize="42" fontWeight="bold" textAnchor="middle">
                  {analisis.ultimo ?? '-'}
                </text>
                <text
                  x="200"
                  y="244"
                  fill={sentidoProxima === 'horario' ? '#34d399' : '#38bdf8'}
                  fontSize="13"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {sentidoProxima === 'horario' ? '↻ HORARIO' : '↺ ANTIHORARIO'}
                </text>
              </svg>
            </div>
          )}
          tapete={(
            <div className="flex flex-col flex-1 min-w-0 min-h-0 p-3 lg:p-4 [container-type:inline-size]">
              <div className="text-[10px] text-gray-500 mb-3">Hover o clic para marcar todos</div>
              <div
                className="grid gap-1 w-full min-w-[345px] my-auto"
                style={{ gridTemplateColumns: 'minmax(26px, 1.2fr) repeat(12, minmax(0, 1fr))' }}
              >
                {(() => {
                  const st0 = getEstiloNumero(0);
                  return (
                    <button
                      type="button"
                      onClick={() => toggleMarcarNumero(0)}
                      onMouseEnter={() => setNumeroHover(0)}
                      onMouseLeave={() => setNumeroHover(null)}
                      className="row-span-3 rounded-xl flex flex-col items-center justify-center font-bold text-lg relative border-2 cursor-pointer"
                      style={{
                        backgroundColor: st0.bg,
                        color: st0.text,
                        borderColor: st0.esMarcado || st0.esUltimo ? '#ffffff' : st0.border,
                        boxShadow: st0.glow,
                      }}
                      title={`0 — ${st0.etiqueta || 'Normal'}`}
                    >
                      <span>0</span>
                      {st0.esDorado && <span className="text-[10px]">★</span>}
                    </button>
                  );
                })()}

                {FILAS_TABLERO.map((fila, fIdx) =>
                  fila.map((num) => {
                    const st = getEstiloNumero(num);
                    return (
                      <button
                        type="button"
                        key={`${fIdx}-${num}`}
                        onClick={() => toggleMarcarNumero(num)}
                        onMouseEnter={() => setNumeroHover(num)}
                        onMouseLeave={() => setNumeroHover(null)}
                        className="h-14 rounded-lg flex flex-col items-center justify-center font-bold text-sm relative border-2 transition-transform cursor-pointer"
                        style={{
                          height: 'clamp(42px, 10cqw, 88px)',
                          backgroundColor: st.bg,
                          color: st.text,
                          borderColor: st.esMarcado || st.esUltimo ? '#ffffff' : st.border,
                          boxShadow: st.glow,
                        }}
                        title={`${num} — ${st.etiqueta || 'Normal'}`}
                      >
                        <span>{num}</span>
                        <div className="flex gap-0.5 text-[8px] leading-none mt-0.5">
                          {st.cVerde > 0 && <span className="font-mono">V{st.cVerde}</span>}
                          {st.cAmarillo > 0 && <span className="font-mono">A{st.cAmarillo}</span>}
                          {st.esDorado && <span>★</span>}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
          estadisticas={(
            <div className="p-2.5 flex flex-col gap-2 min-w-0 lg:h-full lg:min-h-0 lg:flex-1">
          <div className={`flex flex-col gap-2 min-w-0 shrink-0 ${plegadas.historial?'lg:overflow-auto lg:min-h-0 lg:shrink':'lg:max-h-[calc(50%_-_4px)] lg:overflow-y-auto'}`}>
          <TarjetaPlegable id="recurrencias" titulo="Recurrencias históricas" plegada={!!plegadas.recurrencias} onAlternar={()=>alternarTarjeta('recurrencias')}
            className="bg-gray-800/80 p-2 border-slate-600 shrink-0" claseTitulo="text-[10px] text-slate-200">
            <RecurrenciasPanel estado={estado}/>
          </TarjetaPlegable>
          <TarjetaPlegable id="transicionesRepetidas" titulo="Transiciones repetidas (3+)" plegada={!!plegadas.transicionesRepetidas} onAlternar={()=>alternarTarjeta('transicionesRepetidas')}
            className="bg-gray-800/80 p-2 border-slate-600 shrink-0" claseTitulo="text-[10px] text-slate-200">
            <TransicionesRepetidasPanel estado={estado}/>
          </TarjetaPlegable>
          <TarjetaPlegable id="postUltimo" titulo={`Post-${analisis.ultimo ?? '-'} (${sentidoProxima})`} plegada={!!plegadas.postUltimo} onAlternar={()=>alternarTarjeta('postUltimo')}
            className="bg-gray-800/80 p-2 border-green-500/40 shrink-0" claseTitulo="text-[10px] text-green-400"
            extra={<span className="text-[9px] text-gray-400 shrink-0" title="Cantidad de transiciones válidas observadas; 2+ = chillón">n = {muestraPostUltimo}</span>}>
            <div className="flex flex-wrap gap-1">
              {postUltimoLista.length > 0 ? (
                postUltimoLista.map(([num, count]) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => toggleMarcarNumero(num)}
                    onMouseEnter={() => setNumeroHover(num)}
                    onMouseLeave={() => setNumeroHover(null)}
                    className="px-1.5 py-0.5 rounded text-[11px] font-bold font-mono cursor-pointer"
                    style={{
                      backgroundColor: count >= 2 ? '#39ff14' : '#16a34a',
                      color: count >= 2 ? '#000000' : '#ffffff',
                      boxShadow: count >= 2 ? '0 0 8px #39ff14' : 'none',
                    }}
                  >
                    {num} ({count}x)
                  </button>
                ))
              ) : (
                <span className="text-[11px] text-gray-500">Sin repeticiones</span>
              )}
            </div>
          </TarjetaPlegable>

          <TarjetaPlegable id="postVecinos" titulo={`Post-6 Vecinos (${sentidoProxima})`} plegada={!!plegadas.postVecinos} onAlternar={()=>alternarTarjeta('postVecinos')}
            className="bg-gray-800/80 p-2 border-yellow-400/40 shrink-0" claseTitulo="text-[10px] text-yellow-300"
            extra={<span className="text-[9px] text-gray-400 shrink-0" title="Cantidad de transiciones válidas observadas; 2+ = chillón">n = {muestraPostVecinos}</span>}>
            <div className="flex flex-wrap gap-1">
              {postVecinosLista.length > 0 ? (
                postVecinosLista.map(([num, count]) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => toggleMarcarNumero(num)}
                    onMouseEnter={() => setNumeroHover(num)}
                    onMouseLeave={() => setNumeroHover(null)}
                    className="px-1.5 py-0.5 rounded text-[11px] font-bold font-mono cursor-pointer"
                    style={{
                      backgroundColor: count >= 2 ? '#ffff00' : '#ca8a04',
                      color: '#000000',
                      boxShadow: count >= 2 ? '0 0 8px #ffff00' : 'none',
                    }}
                  >
                    {num} ({count}x)
                  </button>
                ))
              ) : (
                <span className="text-[11px] text-gray-500">Sin repeticiones</span>
              )}
            </div>
          </TarjetaPlegable>

          <TarjetaPlegable id="dorados" titulo="★ Dorados (3+ en últ. 20)" plegada={!!plegadas.dorados} onAlternar={()=>alternarTarjeta('dorados')}
            className="bg-gray-800/80 p-2 border-amber-400/60 shrink-0" claseTitulo="text-[10px] text-amber-300">
            <div className="flex flex-wrap gap-1">
              {analisis.dorados.length > 0 ? (
                analisis.dorados.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => toggleMarcarNumero(num)}
                    onMouseEnter={() => setNumeroHover(num)}
                    onMouseLeave={() => setNumeroHover(null)}
                    className="px-1.5 py-0.5 rounded text-[11px] font-bold font-mono bg-amber-500 text-gray-950 border border-yellow-200 cursor-pointer"
                  >
                    {num} ({analisis.freq20.get(num)}x)
                  </button>
                ))
              ) : (
                <span className="text-[11px] text-gray-500">Ninguno llega a 3</span>
              )}
            </div>
          </TarjetaPlegable>

          <div className="grid grid-cols-2 gap-1.5 shrink-0 items-start">
            <TarjetaPlegable id="calientes" titulo="5 Calientes" plegada={!!plegadas.calientes} onAlternar={()=>alternarTarjeta('calientes')}
              className="bg-gray-800/80 p-2 border-red-500/40" claseTitulo="text-[9px] text-red-400">
              <div className="flex flex-wrap gap-1">
                {analisis.calientes.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => toggleMarcarNumero(n)}
                    onMouseEnter={() => setNumeroHover(n)}
                    onMouseLeave={() => setNumeroHover(null)}
                    className="px-1 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold font-mono cursor-pointer"
                  >
                    {n} ({analisis.freqTotal.get(n)})
                  </button>
                ))}
              </div>
            </TarjetaPlegable>

            <TarjetaPlegable id="frios" titulo="5 Fríos" plegada={!!plegadas.frios} onAlternar={()=>alternarTarjeta('frios')}
              className="bg-gray-800/80 p-2 border-blue-500/40" claseTitulo="text-[9px] text-blue-400">
              <div className="flex flex-wrap gap-1">
                {analisis.frios.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => toggleMarcarNumero(n)}
                    onMouseEnter={() => setNumeroHover(n)}
                    onMouseLeave={() => setNumeroHover(null)}
                    className="px-1 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold font-mono cursor-pointer"
                  >
                    {n} ({analisis.freqTotal.get(n)})
                  </button>
                ))}
              </div>
            </TarjetaPlegable>
          </div>
          </div>

          <TarjetaPlegable id="historial" titulo={`Historial (${historial.length})`} plegada={!!plegadas.historial} onAlternar={()=>alternarTarjeta('historial')}
            className={`bg-[#121212] p-2 border-neutral-800 ${plegadas.historial?'shrink-0':'h-[280px] shrink-0 lg:h-auto lg:min-h-0 lg:flex-1'}`}
            claseTitulo="text-[10px] text-neutral-300"
            acciones={<button type="button" onClick={()=>setModalHistorial(true)} className="shrink-0 text-[10px] text-cyan-300 font-mono hover:text-cyan-100 focus-visible:outline focus-visible:outline-cyan-400">Abrir todo ↗</button>}>
            <HistorialAdaptable tiradas={listaCompleta} secuencias={secuenciasRegistradas} numeroActivo={numeroActivo}
              ultimoConocido={ultimoConocido} onMarcar={toggleMarcarNumero} onHover={setNumeroHover} onBorrar={borrarPorSecuencia} colorTexto={colorTextoRuleta}/>
          </TarjetaPlegable>
        </div>
          )}
          leyenda={(
            <div className="bg-gray-900 border border-gray-800 rounded-xl px-2.5 py-1.5 shrink-0 flex flex-wrap items-center justify-between gap-1 text-[10px]">
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-gray-300">
              <span><strong className="text-green-400">■</strong> Post-último</span>
              <span><strong style={{ color: '#39ff14' }}>■</strong> Post-último (2+)</span>
              <span><strong className="text-yellow-500">■</strong> Post-vecino</span>
              <span><strong style={{ color: '#ffff00' }}>■</strong> Post-vecino (2+)</span>
              <span><strong className="text-amber-400">★</strong> Dorado (3+/20)</span>
              <span><strong className="text-red-400">■</strong> Caliente</span>
              <span><strong className="text-blue-400">■</strong> Frío</span>
            </div>
            <div className="text-gray-400 font-mono">
              Vecinos de {analisis.ultimo ?? '-'}:{' '}
              <strong className="text-yellow-300">
                {analisis.vecinos.izquierda.join(', ') || '-'}
              </strong>
              {' | '}
              <strong className="text-yellow-300">
                {analisis.vecinos.derecha.join(', ') || '-'}
              </strong>
            </div>
          </div>
          )}
        />
      </div>

      {/* Cuadro modal con TODO el historial sin scroll interno */}
      {modalHistorial && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setModalHistorial(false)}
        >
          <div
            className="bg-[#121212] border border-neutral-700 rounded-2xl p-5 w-full max-w-6xl max-h-[95vh] flex flex-col gap-3 shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-3">
              <div>
                <h2 className="text-base font-bold text-white">
                  Historial completo ({historial.length} números)
                </h2>
                <p className="text-xs text-neutral-400">
                  Hover: resalta todos los iguales · Clic izquierdo: fijar marca · Clic derecho: borrar · Doble clic: cambiar sentido (↻/↺) · Punto ámbar: hueco antes de esa tirada
                </p>
              </div>
              <div className="flex items-center gap-2">
                {numeroMarcado !== null && (
                  <button
                    type="button"
                    onClick={() => setNumeroMarcado(null)}
                    className="px-3 py-1.5 rounded-xl bg-white/20 border border-white/60 text-white text-xs font-mono hover:bg-white/30"
                  >
                    Limpiar marca ({numeroMarcado})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModalHistorial(false)}
                  className="px-3.5 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-neutral-600 text-white text-xs font-bold"
                >
                  Cerrar ✕
                </button>
              </div>
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-12 lg:grid-cols-[repeat(18,minmax(0,1fr))] gap-1">
              {listaCompleta.map((t, i) => {
                const esUltimo = i === 0 && ultimoConocido;
                const marcado = numeroActivo === t.numero;
                const hayHuecoAntes = t.secuencia > 0 && !secuenciasRegistradas.has(t.secuencia - 1);
                return (
                  <button
                    key={`modal-${t.secuencia}-${t.numero}`}
                    type="button"
                    onClick={() => toggleMarcarNumero(t.numero)}
                    onMouseEnter={() => setNumeroHover(t.numero)}
                    onMouseLeave={() => setNumeroHover(null)}
                    onDoubleClick={() => invertirSentidoPorSecuencia(t.secuencia)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      borrarPorSecuencia(t.secuencia);
                    }}
                    className={`h-8 flex items-center justify-center gap-0.5 text-xs font-mono rounded border transition-colors cursor-pointer ${
                      marcado
                        ? 'bg-white/85 border-white text-black font-bold'
                        : esUltimo
                        ? 'bg-white/35 border-white/80 text-white font-bold'
                        : 'bg-[#181818] border-[#2f2f2f]'
                    } ${marcado || esUltimo ? '' : colorTextoRuleta(t.numero)}`}
                  >
                    <span>{t.numero}</span>{hayHuecoAntes && <span className="text-amber-400" aria-label="Hueco previo">·</span>}
                    <span className="text-[9px] opacity-60">
                      {t.sentido === 'horario' ? '↻' : '↺'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </NavegacionLaRula>
  );
}
