import React, { useState } from 'react';
import {
  SentidoGiro,
  ObservacionCamaraLenta,
  calcularSaltoFisico,
} from '../utils/rouletteEngine';

interface SlowMoCalibratorProps {
  sentidoActual: SentidoGiro;
  onChangeSentido: (sentido: SentidoGiro) => void;
  observaciones: ObservacionCamaraLenta[];
  onAddObservacion: (obs: ObservacionCamaraLenta) => void;
  onClearObservaciones: () => void;
  onProbarImpacto: (casilleroImpacto: number) => void;
}

export const SlowMoCalibrator: React.FC<SlowMoCalibratorProps> = ({
  sentidoActual,
  onChangeSentido,
  observaciones,
  onAddObservacion,
  onClearObservaciones,
  onProbarImpacto,
}) => {
  const [impactoStr, setImpactoStr] = useState('');
  const [finalStr, setFinalStr] = useState('');
  const [autoAlternar, setAutoAlternar] = useState(true);

  const impacto = parseInt(impactoStr, 10);
  const final = parseInt(finalStr, 10);
  const esValido =
    impactoStr !== '' &&
    finalStr !== '' &&
    impacto >= 0 &&
    impacto <= 36 &&
    final >= 0 &&
    final <= 36;

  const handleGuardarMuestra = (e: React.FormEvent) => {
    e.preventDefault();
    if (!esValido) return;

    const saltoCalculado = calcularSaltoFisico(impacto, final, sentidoActual);

    onAddObservacion({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      impacto,
      final,
      sentidoRotor: sentidoActual,
      saltoCalculado,
    });

    setImpactoStr('');
    setFinalStr('');

    if (autoAlternar) {
      onChangeSentido(sentidoActual === 'horario' ? 'antihorario' : 'horario');
    }
  };

  const saltoPromedio =
    observaciones.length > 0
      ? (
          observaciones.reduce((acc, o) => acc + o.saltoCalculado, 0) /
          observaciones.length
        ).toFixed(1)
      : null;

  return (
    <div className="w-full bg-gray-800 rounded-2xl p-5 shadow-2xl border border-gray-700 text-gray-100">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-bold text-gray-100">
            Calibrador Físico (Cámara Lenta)
          </h3>
          <p className="text-xs text-gray-400">
            Registrá dónde cayó la bola y dónde frenó para entrenar el rebote real
          </p>
        </div>

        {/* Selector de sentido del cilindro */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onChangeSentido(sentidoActual === 'horario' ? 'antihorario' : 'horario')
            }
            className="px-3 py-1.5 rounded-lg bg-gray-900 border border-gray-600 hover:border-yellow-400 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <span>{sentidoActual === 'horario' ? '↻' : '↺'}</span>
            <span>
              Rotor: {sentidoActual === 'horario' ? 'Horario' : 'Antihorario'}
            </span>
          </button>

          <label className="flex items-center gap-1.5 text-xs text-gray-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoAlternar}
              onChange={(e) => setAutoAlternar(e.target.checked)}
              className="rounded border-gray-600 bg-gray-900 text-yellow-500 focus:ring-0"
            />
            Auto-alternar
          </label>
        </div>
      </div>

      {/* Formulario de carga rápida */}
      <form onSubmit={handleGuardarMuestra} className="flex flex-wrap items-end gap-3 mb-4">
        <div>
          <label className="block text-[11px] text-gray-400 mb-1">
            1. Cayó en (0-36)
          </label>
          <input
            type="number"
            min="0"
            max="36"
            value={impactoStr}
            onChange={(e) => setImpactoStr(e.target.value)}
            placeholder="Ej: 17"
            className="w-28 rounded-xl border border-gray-600 bg-gray-900/70 px-3 py-2 text-sm text-white outline-none focus:border-yellow-400"
          />
        </div>

        <div>
          <label className="block text-[11px] text-gray-400 mb-1">
            2. Frenó en (0-36)
          </label>
          <input
            type="number"
            min="0"
            max="36"
            value={finalStr}
            onChange={(e) => setFinalStr(e.target.value)}
            placeholder="Ej: 25"
            className="w-28 rounded-xl border border-gray-600 bg-gray-900/70 px-3 py-2 text-sm text-white outline-none focus:border-yellow-400"
          />
        </div>

        <button
          type="submit"
          disabled={!esValido}
          className="px-4 py-2 rounded-xl bg-yellow-500 hover:bg-yellow-400 text-gray-950 font-semibold text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Guardar muestra
        </button>

        {impactoStr !== '' && impacto >= 0 && impacto <= 36 && (
          <button
            type="button"
            onClick={() => onProbarImpacto(impacto)}
            className="px-3 py-2 rounded-xl bg-gray-700 hover:bg-gray-600 text-xs font-medium text-gray-200 transition-colors"
          >
            Simular caída en {impacto}
          </button>
        )}
      </form>

      {/* Resumen estadístico de calibración */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-700/80 text-xs">
        <div className="flex items-center gap-4">
          <span className="text-gray-400">
            Muestras guardadas:{' '}
            <strong className="text-white">{observaciones.length}</strong>
          </span>
          {saltoPromedio !== null && (
            <span className="text-gray-400">
              Arrastre medio:{' '}
              <strong className="text-yellow-400">
                {Number(saltoPromedio) >= 0 ? `+${saltoPromedio}` : saltoPromedio}{' '}
                casilleros
              </strong>
            </span>
          )}
        </div>

        {observaciones.length > 0 && (
          <button
            type="button"
            onClick={onClearObservaciones}
            className="text-rose-400 hover:text-rose-300 underline"
          >
            Borrar calibración
          </button>
        )}
      </div>

      {/* Últimas 6 observaciones cargadas */}
      {observaciones.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {observaciones.slice(-6).reverse().map((obs) => (
            <span
              key={obs.id}
              className="px-2 py-1 rounded-md bg-gray-900 border border-gray-700 text-[11px] text-gray-300"
            >
              {obs.sentidoRotor === 'horario' ? '↻' : '↺'} {obs.impacto}→{obs.final}{' '}
              <strong className="text-yellow-400">
                ({obs.saltoCalculado >= 0 ? `+${obs.saltoCalculado}` : obs.saltoCalculado})
              </strong>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};