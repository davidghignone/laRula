import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  SentidoGiro,
  predecirImpactoKinematico,
  PrediccionCinematica,
} from '../utils/rouletteEngine';

interface SpinTimerProps {
  sentidoRotor: SentidoGiro;
  ultimoGanador: number | null;
  onPrediccionLista: (casilleroImpacto: number, detalle: PrediccionCinematica) => void;
}

export const SpinTimer: React.FC<SpinTimerProps> = ({
  sentidoRotor,
  ultimoGanador,
  onPrediccionLista,
}) => {
  const [rotorTaps, setRotorTaps] = useState<number[]>([]);
  const [periodoRotorSeg, setPeriodoRotorSeg] = useState<number>(3.4);

  const [ballTaps, setBallTaps] = useState<number[]>([]);
  const [tiemposCapturados, setTiemposCapturados] = useState<[number, number, number] | null>(null);
  const [numeroRef, setNumeroRef] = useState<string>('');
  const [periodoCritico, setPeriodoCritico] = useState<number>(1.38);
  const [ultimaPrediccion, setUltimaPrediccion] = useState<PrediccionCinematica | null>(null);

  const refInput = useRef<HTMLInputElement>(null);

  const registrarToqueRotor = useCallback(() => {
    const ahora = performance.now();
    setRotorTaps((prev) => {
      const recientes = prev.filter((t) => ahora - t < 8000);
      const nuevos = [...recientes, ahora].slice(-4);

      if (nuevos.length >= 2) {
        const intervalos: number[] = [];
        for (let i = 1; i < nuevos.length; i++) {
          intervalos.push((nuevos[i] - nuevos[i - 1]) / 1000);
        }
        const promedio = intervalos.reduce((a, b) => a + b, 0) / intervalos.length;
        if (promedio >= 1.2 && promedio <= 7.0) {
          setPeriodoRotorSeg(Number(promedio.toFixed(3)));
        }
      }
      return nuevos;
    });
  }, []);

  const registrarToqueBola = useCallback(() => {
    const ahora = performance.now();
    setBallTaps((prev) => {
      const recientes = prev.length > 0 && ahora - prev[prev.length - 1] > 4000 ? [] : prev;
      const nuevos = [...recientes, ahora];

      if (nuevos.length === 3) {
        setTiemposCapturados([nuevos[0], nuevos[1], nuevos[2]]);
        setNumeroRef('');
        // Enfoca el input para escribir el N° que pasó en el 3° toque sin usar el mouse
        setTimeout(() => refInput.current?.focus(), 10);
        return [];
      }
      return nuevos;
    });
  }, []);

  const calcularConReferencia = (valorStr: string) => {
    if (!tiemposCapturados) return;
    const refNum = parseInt(valorStr, 10);
    if (isNaN(refNum) || refNum < 0 || refNum > 36) return;

    const pred = predecirImpactoKinematico(
      tiemposCapturados[0],
      tiemposCapturados[1],
      tiemposCapturados[2],
      periodoRotorSeg,
      refNum,
      sentidoRotor,
      periodoCritico
    );

    if (pred) {
      setUltimaPrediccion(pred);
      onPrediccionLista(pred.casilleroImpacto, pred);
      setTiemposCapturados(null);
      refInput.current?.blur();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'KeyR') {
        e.preventDefault();
        registrarToqueRotor();
      } else if (e.code === 'Space') {
        e.preventDefault();
        registrarToqueBola();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [registrarToqueRotor, registrarToqueBola]);

  const rpmRotor = (60 / periodoRotorSeg).toFixed(1);

  return (
    <div className="w-full bg-gray-800 rounded-2xl p-5 shadow-2xl border border-gray-700 text-gray-100">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-bold text-emerald-400">
            Cronómetro Cinemático en Vivo
          </h3>
          <p className="text-xs text-gray-400">
            1) Medí rotor con [R] • 2) Medí 3 cruces con [Espacio] • 3) Ingresá el N° en las 12
          </p>
        </div>

        <span className="px-3 py-1 rounded-lg bg-gray-900 border border-gray-700 text-xs font-mono text-emerald-300">
          Rotor: {periodoRotorSeg.toFixed(2)}s ({rpmRotor} RPM)
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <button
          type="button"
          onClick={registrarToqueRotor}
          className="flex flex-col items-start justify-between p-3 rounded-xl bg-gray-900/80 border border-gray-600 hover:border-emerald-400 transition-colors text-left"
        >
          <span className="text-[11px] font-semibold uppercase text-emerald-400">
            [R] • Velocidad Rotor
          </span>
          <span className="text-xs text-gray-300 mt-1">
            Pulsá cuando el <strong>0</strong> cruza las 12
          </span>
          <span className="text-[11px] text-gray-500 mt-1">
            Marcas: {rotorTaps.length}/4
          </span>
        </button>

        <button
          type="button"
          onClick={registrarToqueBola}
          className="flex flex-col items-start justify-between p-3 rounded-xl bg-gray-900/80 border border-yellow-500/60 hover:border-yellow-400 transition-colors text-left"
        >
          <span className="text-[11px] font-semibold uppercase text-yellow-400">
            [Espacio] • Cronometrar Bola
          </span>
          <span className="text-xs text-gray-300 mt-1">
            3 toques al cruzar la bola por las 12
          </span>
          <div className="flex items-center gap-1.5 mt-2">
            {[1, 2, 3].map((paso) => (
              <span
                key={paso}
                className={`w-5 h-1.5 rounded-full ${
                  ballTaps.length >= paso || tiemposCapturados ? 'bg-yellow-400' : 'bg-gray-700'
                }`}
              />
            ))}
            <span className="text-[11px] text-gray-400 ml-1">
              {tiemposCapturados ? '¡Listo!' : `${ballTaps.length}/3`}
            </span>
          </div>
        </button>

        <div
          className={`flex flex-col justify-between p-3 rounded-xl border transition-colors gap-2 ${
            tiemposCapturados
              ? 'bg-yellow-500/15 border-yellow-400'
              : 'bg-gray-900/80 border-gray-700'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-medium text-yellow-300">
              {tiemposCapturados ? '→ N° visto en 3° toque:' : 'N° en las 12:'}
            </label>
            <input
              ref={refInput}
              type="number"
              min="0"
              max="36"
              value={numeroRef}
              placeholder="0-36"
              onChange={(e) => setNumeroRef(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  calcularConReferencia(numeroRef);
                }
              }}
              className="w-16 rounded-lg border border-yellow-400/70 bg-gray-800 px-2 py-1 text-xs text-center text-white outline-none focus:ring-2 focus:ring-yellow-400"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] text-gray-400">
              Caída (seg/vuelta):
            </label>
            <input
              type="number"
              step="0.02"
              min="1.0"
              max="2.0"
              value={periodoCritico}
              onChange={(e) => setPeriodoCritico(parseFloat(e.target.value) || 1.38)}
              className="w-16 rounded-lg border border-gray-600 bg-gray-800 px-2 py-1 text-xs text-center text-white outline-none focus:border-yellow-400"
            />
          </div>
        </div>
      </div>

      {ultimaPrediccion && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-700/80 text-xs">
          <span>
            Impacto proyectado:{' '}
            <strong className="text-yellow-400 text-sm">
              N° {ultimaPrediccion.casilleroImpacto}
            </strong>
            {ultimoGanador !== null && (
              <span className="text-gray-400 ml-2">
                (Último ganador cargado: <strong className="text-white">{ultimoGanador}</strong>)
              </span>
            )}
          </span>
          <span className="text-gray-400">
            Caída en <strong>{ultimaPrediccion.tiempoHastaCaidaSeg}s</strong> (+
            {ultimaPrediccion.casillerosRecorridosRotor} cas.)
          </span>
        </div>
      )}
    </div>
  );
};