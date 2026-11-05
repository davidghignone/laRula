import React, { useState, useEffect } from 'react';
import { WheelDiagram } from './components/WheelDiagram';
import { NumberInput } from './components/NumberInput';
import { AnalysisPanel } from './components/AnalysisPanel';
import {
  encolarNumero,
  obtenerHistorial,
  limpiarHistorial,
} from './utils/scraperSync';
import {
  getSectorIndices,
  numerosCalientesYFrios,
} from './utils/rouletteEngine';

// NÚMERO INICIAL DE DEMOSTRACIÓN
const NUMEROS_INICIALES: number[] = [17, 34, 5, 22, 11, 29, 8, 15, 3, 36];

export default function App() {
  const [historial, setHistorial] = useState<number[]>([]);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [sector, setSector] = useState<number[]>([]);
  const [hotNumbers, setHotNumbers] = useState<number[]>([]);
  const [coldNumbers, setColdNumbers] = useState<number[]>([]);
  const [inputValue, setInputValue] = useState<number>(0);

  // Cargar números iniciales al montar (simula scraper sync)
  useEffect(() => {
    NUMEROS_INICIALES.forEach(num => {
      setHistorial(prev => {
        const nuevo = [...encolarNumero(num, prev)];
        return nuevo;
      });
    });
    // Recalcular análisis después de cargar
    if (historial.length > 0) {
      const { caliente, frio } = numerosCalientesYFrios(historial);
      setHotNumbers(caliente);
      setColdNumbers(frio);
    }
  }, []);

  // Actualizar análisis cuando el historial cambia
  useEffect(() => {
    if (historial.length > 0) {
      const { caliente, frio } = numerosCalientesYFrios(historial);
      setHotNumbers(caliente);
      setColdNumbers(frio);
    }
  }, [historial]);

  // Cuando cambia el highlight, calcular sector usando el motor de ruleta
  useEffect(() => {
    if (highlight !== null) {
      setSector(getSectorIndices(highlight));
    }
  }, [highlight]);

  const handleAddNumber = (numero: number) => {
    setHistorial(prev => {
      const nuevo = [...encolarNumero(numero, prev)];
      setInputValue(0);
      return nuevo;
    });
    setHighlight(numero);

    // Recalcular sector usando la función del motor
    setSector(getSectorIndices(numero));

    // Recalcular análisis (hot/cold) con el nuevo historial
    const { caliente, frio } = numerosCalientesYFrios(historial);
    setHotNumbers(caliente);
    setColdNumbers(frio);
  };

  const handleClear = () => {
    limpiarHistorial();
    setHistorial([]);
    setHighlight(null);
    setSector([]);
    setHotNumbers([]);
    setColdNumbers([]);
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 p-6 flex flex-col items-center gap-8">
      <h1 className="text-4xl font-extrabold tracking-wider">laRula</h1>
      <p className="text-lg">Ruleta Francesa - Análisis y Estadísticas</p>

      {/* Fila superior: diagrama + panel */}
      <div className="flex gap-8">

        {/* Panel de la ruleta (izquierda) */}
        <div className="w-[440px] bg-gray-800 rounded-2xl p-8 shadow-3xl">
          <WheelDiagram
            highlight={highlight}
            hotNumbers={hotNumbers}
            coldNumbers={coldNumbers}
            sector={sector}
            onNumberClick={(numero) => setHighlight(numero)}
          />
        </div>

        {/* Panel de análisis (derecha) */}
        <AnalysisPanel
          historial={historial}
          hotNumbers={hotNumbers}
          coldNumbers={coldNumbers}
          sector={sector}
          highlight={highlight}
          onClearHistorial={handleClear}
        />

      </div>

      {/* Fila inferior: entrada de números */}
      <div className="flex gap-4 w-full max-w-2xl">
        <NumberInput
          value={inputValue}
          onChange={(num) => setInputValue(num)}
          onSubmit={handleAddNumber}
        />
        <button
          onClick={() => handleAddNumber(0)}
          className="hidden"
        />
        <button
          onClick={handleClear}
          className="px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-medium transition-colors"
          title="Limpiar todo"
        >
          Limpiar historial
        </button>
      </div>
    </div>
  );
}