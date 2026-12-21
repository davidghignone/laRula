import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  CalibracionElipse,
  Punto2D,
  detectarBolaYCero,
  detectarCartelGanador,
  deltaAngular,
  puntoEnElipse,
} from '../utils/visionTracker';
import { SentidoGiro } from '../utils/rouletteEngine';

export interface TelemetriaEnVivo {
  periodoBola: number | null;
  numeroBajoBola: number | null;
}

interface AutoVisionTrackerProps {
  ultimoGanador: number | null;
  sentidoRotor: SentidoGiro;
  periodoRotor: number;
  duracionVuelo: number;
  vozActiva: boolean;
  onToggleVoz: () => void;
  onChangeDuracionVuelo: (seg: number) => void;
  onUpdatePeriodoRotor: (seg: number) => void;
  onTelemetriaBola: (datos: TelemetriaEnVivo) => void;
  onForzarCalculoFisico: () => void;
  onDetectSentidoRotor: (sentido: SentidoGiro) => void;
  onNumeroGanadorDetectado: (numero: number) => void;
}

const PRESET_IMMERSIVE_640x360: CalibracionElipse = {
  centro: { x: 288, y: 165 },
  ejeTop: { x: 288, y: 34 },
  ejeRight: { x: 540, y: 165 },
};

export const AutoVisionTracker: React.FC<AutoVisionTrackerProps> = ({
  ultimoGanador,
  sentidoRotor,
  periodoRotor,
  duracionVuelo,
  vozActiva,
  onToggleVoz,
  onChangeDuracionVuelo,
  onUpdatePeriodoRotor,
  onTelemetriaBola,
  onForzarCalculoFisico,
  onDetectSentidoRotor,
  onNumeroGanadorDetectado,
}) => {
  const [capturando, setCapturando] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [calibrandoRotor, setCalibrandoRotor] = useState(false);

  const [calibracion, setCalibracion] = useState<CalibracionElipse | null>(() => {
    try {
      const saved = localStorage.getItem('larula_vision_cal_v4');
      return saved ? JSON.parse(saved) : PRESET_IMMERSIVE_640x360;
    } catch {
      return PRESET_IMMERSIVE_640x360;
    }
  });

  const [puntosTemp, setPuntosTemp] = useState<Punto2D[]>([]);
  const [radioCasilleros, setRadioCasilleros] = useState<number>(0.68);
  const [periodoBolaActual, setPeriodoBolaActual] = useState<number | null>(null);

  const [estadoTexto, setEstadoTexto] = useState<string>('Telemetría Bola + Rotor + Cartel Ganador');
  const [camaraActiva, setCamaraActiva] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const trackingRef = useRef({
    ultimoAnguloCero: null as number | null,
    ultimoTiempoCero: 0,
    acumuladoCero: 0,
    periodoRotorActual: periodoRotor,
    sentidoRotorActual: sentidoRotor,

    ultimoAnguloBola: null as number | null,
    ultimoTiempoBola: 0,
    acumuladoBola: 0,
    ultimoReporteBolaMs: 0,

    lecturasRecientes: [] as number[],
    ultimoDisparoGanadorMs: 0,
  });

  useEffect(() => {
    trackingRef.current.sentidoRotorActual = sentidoRotor;
  }, [sentidoRotor]);

  useEffect(() => {
    trackingRef.current.periodoRotorActual = periodoRotor;
  }, [periodoRotor]);

  useEffect(() => {
    if (calibracion) {
      localStorage.setItem('larula_vision_cal_v4', JSON.stringify(calibracion));
    }
  }, [calibracion]);

  const detenerCaptura = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCapturando(false);
    setPausado(false);
    setCamaraActiva(false);
    setPeriodoBolaActual(null);
    setEstadoTexto('Captura detenida');
  }, []);

  const iniciarCaptura = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 30 } },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      stream.getVideoTracks()[0].onended = () => detenerCaptura();
      setCapturando(true);
      setPausado(false);
      setEstadoTexto('Midiendo bola, rotor y ganador automáticamente...');
    } catch {
      setEstadoTexto('No se pudo iniciar la captura');
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'KeyL' || e.code === 'Space') {
        e.preventDefault();
        onForzarCalculoFisico();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onForzarCalculoFisico]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !calibrandoRotor) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const pt: Punto2D = {
      x: Math.round((e.clientX - rect.left) * scaleX),
      y: Math.round((e.clientY - rect.top) * scaleY),
    };

    const nuevos = [...puntosTemp, pt];
    if (nuevos.length === 1) {
      setPuntosTemp(nuevos);
      setEstadoTexto('Clic 2: Marcá el borde superior del carril de la bola (las 12)');
    } else if (nuevos.length === 2) {
      setPuntosTemp(nuevos);
      setEstadoTexto('Clic 3: Marcá el borde derecho del carril de la bola (las 3)');
    } else if (nuevos.length >= 3) {
      setCalibracion({
        centro: nuevos[0],
        ejeTop: nuevos[1],
        ejeRight: nuevos[2],
      });
      setPuntosTemp([]);
      setCalibrandoRotor(false);
      setPausado(false);
      setEstadoTexto('¡Carril de bola y rotor calibrados!');
    }
  };

  useEffect(() => {
    if (!capturando) return;
    let animId: number;
    let ultimoFrameMs = 0;

    const procesarFrame = (ahora: number) => {
      animId = requestAnimationFrame(procesarFrame);
      if (pausado) return;
      if (ahora - ultimoFrameMs < 40) return;
      ultimoFrameMs = ahora;

      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2) return;

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      if (calibrandoRotor) {
        puntosTemp.forEach((p, i) => {
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillText(`P${i + 1}`, p.x + 7, p.y);
        });
        return;
      }

      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const st = trackingRef.current;

      if (calibracion) {
        const lectura = detectarBolaYCero(imgData, calibracion, radioCasilleros, 1.0);
        const esPlanoAbierto = lectura.anguloCeroRad !== null;
        setCamaraActiva(esPlanoAbierto);

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const p = puntoEnElipse(calibracion, (i / 60) * Math.PI * 2, 1.0);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();

        ctx.strokeStyle = esPlanoAbierto ? 'rgba(74, 222, 128, 0.7)' : 'rgba(74, 222, 128, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const p = puntoEnElipse(calibracion, (i / 60) * Math.PI * 2, radioCasilleros);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();

        if (lectura.anguloCeroRad !== null) {
          if (st.ultimoAnguloCero !== null) {
            const dCero = deltaAngular(lectura.anguloCeroRad, st.ultimoAnguloCero);
            if (Math.abs(dCero) > 0.01 && Math.abs(dCero) < 0.8) {
              st.acumuladoCero += dCero;
              const nuevoSentido: SentidoGiro = dCero >= 0 ? 'horario' : 'antihorario';
              if (nuevoSentido !== st.sentidoRotorActual) {
                st.sentidoRotorActual = nuevoSentido;
                onDetectSentidoRotor(nuevoSentido);
              }

              if (Math.abs(st.acumuladoCero) >= Math.PI * 2) {
                if (st.ultimoTiempoCero > 0) {
                  const segVuelta = (ahora - st.ultimoTiempoCero) / 1000;
                  if (segVuelta >= 1.5 && segVuelta <= 6.5) {
                    const nuevoPeriodo = Number(segVuelta.toFixed(2));
                    st.periodoRotorActual = nuevoPeriodo;
                    onUpdatePeriodoRotor(nuevoPeriodo);
                  }
                }
                st.ultimoTiempoCero = ahora;
                st.acumuladoCero = 0;
              }
            }
          }
          st.ultimoAnguloCero = lectura.anguloCeroRad;

          const pc = puntoEnElipse(calibracion, lectura.anguloCeroRad, radioCasilleros);
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(pc.x, pc.y, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        if (lectura.anguloBolaRad !== null && esPlanoAbierto) {
          if (st.ultimoAnguloBola !== null) {
            const dBola = deltaAngular(lectura.anguloBolaRad, st.ultimoAnguloBola);
            if (Math.abs(dBola) > 0.04 && Math.abs(dBola) < 1.35) {
              st.acumuladoBola += dBola;
              if (Math.abs(st.acumuladoBola) >= Math.PI * 2) {
                if (st.ultimoTiempoBola > 0) {
                  const segVueltaBola = (ahora - st.ultimoTiempoBola) / 1000;
                  if (segVueltaBola >= 0.35 && segVueltaBola <= 1.95) {
                    const pBolaFix = Number(segVueltaBola.toFixed(2));
                    setPeriodoBolaActual(pBolaFix);
                    onTelemetriaBola({
                      periodoBola: pBolaFix,
                      numeroBajoBola: lectura.numeroBajoBola,
                    });
                  }
                }
                st.ultimoTiempoBola = ahora;
                st.acumuladoBola = 0;
              }
            }
          }
          st.ultimoAnguloBola = lectura.anguloBolaRad;
          st.ultimoReporteBolaMs = ahora;

          const pb = puntoEnElipse(calibracion, lectura.anguloBolaRad, 1.0);
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(pb.x, pb.y, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (ahora - st.ultimoReporteBolaMs > 1800 && periodoBolaActual !== null) {
          setPeriodoBolaActual(null);
          onTelemetriaBola({ periodoBola: null, numeroBajoBola: null });
        }
      }

      const cartel = detectarCartelGanador(imgData);
      if (cartel) {
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 2;
        ctx.strokeRect(cartel.box.x, cartel.box.y, cartel.box.w, cartel.box.h);
        ctx.fillStyle = '#22c55e';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText(`N° ${cartel.numero}`, cartel.box.x, cartel.box.y - 4);

        st.lecturasRecientes.push(cartel.numero);
        if (st.lecturasRecientes.length > 8) {
          st.lecturasRecientes.shift();
        }

        const repeticiones = st.lecturasRecientes.filter((n) => n === cartel.numero).length;
        if (repeticiones >= 4 && ahora - st.ultimoDisparoGanadorMs > 12000) {
          st.ultimoDisparoGanadorMs = ahora;
          st.lecturasRecientes = [];
          setEstadoTexto(`Ganador guardado auto: N° ${cartel.numero}`);
          onNumeroGanadorDetectado(cartel.numero);
        }
      } else if (st.lecturasRecientes.length > 0) {
        st.lecturasRecientes.shift();
      }
    };

    animId = requestAnimationFrame(procesarFrame);
    return () => cancelAnimationFrame(animId);
  }, [
    capturando,
    pausado,
    calibrandoRotor,
    calibracion,
    puntosTemp,
    radioCasilleros,
    periodoBolaActual,
    onUpdatePeriodoRotor,
    onDetectSentidoRotor,
    onNumeroGanadorDetectado,
    onTelemetriaBola,
  ]);

  return (
    <div className="w-full bg-gray-800 rounded-2xl p-3.5 shadow-2xl border border-gray-700 text-gray-100">
      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-cyan-400">
              Visión Física (Bola + Rotor + Ganador)
            </h3>
            {capturando && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  camaraActiva
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-gray-700 text-gray-400'
                }`}
              >
                {camaraActiva ? '● Activo' : 'Espera'}
              </span>
            )}
          </div>
          <p className="text-[11px] text-gray-400 mt-0.5">{estadoTexto}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleVoz}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
              vozActiva
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                : 'bg-gray-700 border-gray-600 text-gray-400'
            }`}
          >
            {vozActiva ? '🔊 Voz' : '🔇 Voz'}
          </button>

          {capturando && (
            <button
              type="button"
              onClick={() => setPausado((p) => !p)}
              className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-[11px] text-amber-300"
            >
              {pausado ? '▶' : '⏸'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setCalibrandoRotor(true);
              setPuntosTemp([]);
              setEstadoTexto('Clic 1: Marcá la base de la torre central');
            }}
            className="px-2.5 py-1 rounded-lg bg-gray-700 hover:bg-gray-600 text-[11px] text-gray-200"
          >
            Calibrar
          </button>

          {!capturando ? (
            <button
              type="button"
              onClick={iniciarCaptura}
              className="px-3 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-gray-950 font-semibold text-xs"
            >
              Capturar
            </button>
          ) : (
            <button
              type="button"
              onClick={detenerCaptura}
              className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs"
            >
              Detener
            </button>
          )}
        </div>
      </div>

      <video ref={videoRef} className="hidden" muted playsInline />
      <div className="relative w-full overflow-hidden rounded-xl border border-gray-700 bg-gray-950 mb-2">
        <canvas
          ref={canvasRef}
          width={640}
          height={360}
          onClick={handleCanvasClick}
          className="w-full h-auto block cursor-crosshair"
        />
        {!capturando && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-gray-500 pointer-events-none">
            Presioná "Capturar" para iniciar la telemetría
          </div>
        )}
      </div>

      <div className="grid grid-cols-4 gap-1.5 text-xs">
        <button
          type="button"
          onClick={onForzarCalculoFisico}
          className="p-1.5 rounded-xl bg-yellow-500 hover:bg-yellow-400 text-gray-950 font-bold text-left transition-colors shadow-md"
        >
          <span className="block text-[11px]">[L] Física</span>
          <span className="text-[10px] font-medium">
            Base ({ultimoGanador ?? '-'})
          </span>
        </button>

        <div className="p-1.5 rounded-xl bg-gray-900 border border-gray-700">
          <span className="text-gray-400 block text-[10px]">Bola / Rotor</span>
          <strong className="text-amber-300 font-mono text-[11px] block">
            {periodoBolaActual ? `${periodoBolaActual.toFixed(2)}s` : '--'} /{' '}
            <span className="text-emerald-400">
              {periodoRotor.toFixed(2)}s{sentidoRotor === 'horario' ? '↻' : '↺'}
            </span>
          </strong>
        </div>

        <div className="p-1.5 rounded-xl bg-gray-900 border border-gray-700">
          <label className="text-gray-400 block text-[10px]">Vuelo (s):</label>
          <input
            type="number"
            step="0.2"
            min="4.0"
            max="12.0"
            value={duracionVuelo}
            onChange={(e) => onChangeDuracionVuelo(parseFloat(e.target.value) || 7.8)}
            className="w-full mt-0.5 rounded bg-gray-800 border border-gray-600 px-1 py-0.5 text-white text-center text-[11px]"
          />
        </div>

        <div className="p-1.5 rounded-xl bg-gray-900 border border-gray-700">
          <label className="text-emerald-300 block text-[10px]">Radio 0:</label>
          <input
            type="number"
            step="0.02"
            min="0.50"
            max="0.90"
            value={radioCasilleros}
            onChange={(e) => setRadioCasilleros(parseFloat(e.target.value) || 0.68)}
            className="w-full mt-0.5 rounded bg-gray-800 border border-emerald-500/50 px-1 py-0.5 text-white text-center text-[11px]"
          />
        </div>
      </div>
    </div>
  );
};