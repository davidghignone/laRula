import React, { useState, useMemo } from 'react';
import {
  calcularMejorSectorVecinos,
  simularRiesgoJugada,
} from '../utils/rouletteEngine';

interface AnalysisPanelProps {
  historial: number[];
  hotNumbers?: number[];
  coldNumbers?: number[];
  heatmap?: Record<number, number>;
  highlight?: number | null;
  onClearHistorial?: () => void;
}

export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({
  historial,
  hotNumbers = [],
  coldNumbers = [],
  heatmap = {},
  highlight,
}) => {
  const [radioVecinos, setRadioVecinos] = useState<number>(3);

  const prediccionesHeatmap = Object.keys(heatmap).map(Number);

  const sectorSugerido = useMemo(() => {
    return calcularMejorSectorVecinos(heatmap, radioVecinos);
  }, [heatmap, radioVecinos]);

  const riesgoSector = useMemo(() => {
    if (!sectorSugerido) return null;
    return simularRiesgoJugada(
      sectorSugerido.numerosCubiertos,
      100, // Bankroll base de referencia (100 fichas)
      1,   // 1 ficha por número
      30,  // Objetivo +30 fichas
      30,  // Horizonte de 30 giros
      5000
    );
  }, [sectorSugerido]);

  return (
    <div className="w-80 bg-gray-800 text-gray-100 p-8 rounded-2xl shadow-2xl border border-gray-700 max-w-sm">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold">Análisis Estadístico</h2>
      </div>

      {/* Jugada rápida de Vecinos */}
      {sectorSugerido && highlight !== null && (
        <div className="mb-6 p-4 rounded-xl bg-yellow-500/15 border border-yellow-400/70">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-yellow-400">
              Jugada Rápida (Racetrack)
            </span>
            <div className="flex gap-1">
              {[2, 3, 4].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRadioVecinos(r)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                    radioVecinos === r
                      ? 'bg-yellow-400 text-gray-950'
                      : 'bg-gray-900 text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  ±{r}
                </button>
              ))}
            </div>
          </div>

          <div className="text-lg font-extrabold text-white mb-1">
            N° {sectorSugerido.numeroCentral}{' '}
            <span className="text-sm font-semibold text-yellow-300">
              + {sectorSugerido.radioVecinos} vecinos ({sectorSugerido.totalFichas} fichas)
            </span>
          </div>

          <p className="text-[11px] text-gray-300 mb-2">
            Concentra el{' '}
            <strong className="text-yellow-300">
              {sectorSugerido.concentracionRelativa}%
            </strong>{' '}
            de la densidad Monte Carlo
          </p>

          <div className="flex flex-wrap gap-1 mb-3">
            {sectorSugerido.numerosCubiertos.map((num) => (
              <span
                key={`sec-${num}`}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                  num === sectorSugerido.numeroCentral
                    ? 'bg-yellow-400 text-gray-950'
                    : 'bg-gray-900/90 text-yellow-200 border border-yellow-500/30'
                }`}
              >
                {num}
              </span>
            ))}
          </div>

          {riesgoSector && (
            <div className="pt-2 border-t border-yellow-500/20 text-[11px] space-y-1 text-gray-300">
              <div className="flex justify-between">
                <span>Éxito (+30 fichas):</span>
                <strong className="text-emerald-400">{riesgoSector.probabilidadExito}%</strong>
              </div>
              <div className="flex justify-between">
                <span>Riesgo de quiebra:</span>
                <strong className="text-rose-400">{riesgoSector.probabilidadQuiebra}%</strong>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mb-6">
        <h3 className="text-sm font-medium text-maroon-400 mb-2">Calientes</h3>
        <div className="flex flex-wrap gap-2">
          {hotNumbers.length > 0 ? hotNumbers.map(num => (
            <span key={`hot-${num}`} className="inline-flex items-center px-2.5 py-1 rounded-md bg-maroon-200/30 text-maroon-300 text-xs font-medium">{num}</span>
          )) : <p className="text-gray-400 text-sm">Ningún dato</p>}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-medium text-blue-400 mb-2">Fríos</h3>
        <div className="flex flex-wrap gap-2">
          {coldNumbers.length > 0 ? coldNumbers.map(num => (
            <span key={`cold-${num}`} className="inline-flex items-center px-2.5 py-1 rounded-md bg-blue-200/30 text-blue-300 text-xs font-medium">{num}</span>
          )) : <p className="text-gray-400 text-sm">Ningún dato</p>}
        </div>
      </div>

      {prediccionesHeatmap.length > 0 && highlight !== null && (
        <div className="mt-6 pt-6 border-t border-gray-700">
          <h3 className="text-sm font-medium text-yellow-400 mb-2">Zonas Predichas post "{highlight}"</h3>
          <div className="flex flex-wrap gap-2">
            {prediccionesHeatmap.map(num => (
              <span key={`pred-${num}`} className="inline-flex items-center px-2.5 py-1 rounded-md bg-yellow-400/20 text-yellow-300 text-xs font-medium">
                {num}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 pt-6 border-t border-gray-700">
        <h3 className="text-sm font-medium text-gray-400 mb-2">Historial (últimos 10)</h3>
        <div className="flex flex-wrap gap-2">
          {[...historial].slice(-10).reverse().map((num, idx) => (
            <span key={`hist-${num}-${idx}`} className="inline-flex items-center px-2.5 py-1 rounded-md bg-gray-700 text-gray-200 text-xs">
              {num}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};