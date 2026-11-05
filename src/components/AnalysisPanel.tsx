/**
 * AnalysisPanel - Panel lateral que muestra los resultados analíticos:
 * - Números calientes (marcados en granate)
 * - Números fríos (marcados en azul)
 * - Resultado del sector actual
 * - Historial de los últimos números
 */
import React from 'react';
import { numerosCalientesYFrios } from '../utils/rouletteEngine';
import { obtenerHistorial, limpiarHistorial } from '../utils/scraperSync';

interface AnalysisPanelProps {
  /** Historial de los últimos números (máx 100) */
  historial: number[];
  /** Números calientes detectados */
  hotNumbers?: number[];
  /** Números fríos detectados */
  coldNumbers?: number[];
  /** Sector actual resaltado (arreglo de 7 números) */
  sector?: number[];
  /** Número resaltado recientemente */
  highlight?: number;
  /** Callback para limpiar historial */
  onClearHistorial?: () => void;
}

export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({
  historial,
  hotNumbers,
  coldNumbers,
  sector,
  highlight,
  onClearHistorial,
}) => {
  const [hot, setHot] = React.useState<number[]>([]);
  const [cold, setCold] = React.useState<number[]>([]);

  // Calcular hot/cold desde el historial si no se proporcionan
  React.useEffect(() => {
    if (historial.length > 0) {
      const { caliente, frio } = numerosCalientesYFrios(historial);
      setHot(caliente);
      setCold(frio);
    }
  }, [historial]);

  return (
    <div className="w-80 bg-gray-800 text-gray-100 p-8 rounded-2xl shadow-2xl border border-gray-700 max-w-sm">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-xl font-bold">Análisis Estadístico</h2>
        <button
          onClick={onClearHistorial}
          className="p-2 rounded-md hover:bg-gray-600 transition-colors text-gray-300"
          title="Limpiar historial"
        >
          ✕
        </button>
      </div>

      {/* Números calientes */}
      <div className="mb-6">
        <h3 className="text-sm font-medium text-maroon-400 mb-2">Calientes</h3>
        <div className="space-y-1">
          {hotNumbers?.length > 0 ? hotNumbers : hot.map(num => (
            <span
              key={num}
              className="inline-flex items-center px-2.5 py-1 rounded-md bg-maroon-200/30 text-maroon-300 text-xs font-medium"
            >
              {num}
            </span>
          )) || (
            <p className="text-gray-400 text-sm">Ningún dato</p>
          )}
        </div>
      </div>

      {/* Números fríos */}
      <div>
        <h3 className="text-sm font-medium text-blue-400 mb-2">Fríos</h3>
        <div className="space-y-1">
          {coldNumbers?.length > 0 ? coldNumbers : cold.map(num => (
            <span
              key={num}
              className="inline-flex items-center px-2.5 py-1 rounded-md bg-blue-200/30 text-blue-300 text-xs font-medium"
            >
              {num}
            </span>
          )) || (
            <p className="text-gray-400 text-sm">Ningún dato</p>
          )}
        </div>
      </div>

      {/* Sector actual */}
      {sector && sector.length > 0 && (
        <div className="mt-8 pt-8 border-t border-gray-700">
          <h3 className="text-sm font-medium text-yellow-400 mb-2">Sector Resaltado</h3>
          <p className="text-xs text-gray-300">
            {sector.length} números: {sector.map(n => `${n} `).join('-')}
          </p>
        </div>
      )}

      {/* Historial */}
      <div className="mt-8 pt-8 border-t border-gray-700">
        <h3 className="text-sm font-medium text-gray-400 mb-2">Historial (últimos 10)</h3>
        <div className="flex flex-wrap gap-2">
          {historial.slice(-10).map(num => (
            <span
              key={num}
              className="inline-flex items-center px-2.5 py-1 rounded-md bg-gray-700 text-gray-200 text-xs"
            >
              {num}
            </span>
          ))}
        </div>
      </div>

      {/* Botones de acción */}
      <div className="mt-8 pt-8 border-t border-gray-700">
        <button
          onClick={onClearHistorial}
          className="w-full px-4 py-2 rounded-md bg-red-600/20 text-red-300 text-sm font-medium hover:bg-red-600/30 transition-colors"
          title="Limpiar historial"
        >
          Limpiar historial
        </button>
      </div>
    </div>
  );
};