/**
 * WheelDiagram - Componente que muestra el diagrama circular de la ruleta francesa.
 * Muestra los 37 números en su orden físico de la rueda, con estados visuales
 * condicionales (amarillo para sector, rojo para número directo, granate para caliente, azul para frío).
 */
import React, { useState } from 'react';

const NUMBERS = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];

interface WheelDiagramProps {
  /** Número actualmente seleccionado/resultante (highlight) */
  highlight?: number;
  /** Números calientes (frecuencia alta) - se marcan en granate */
  hotNumbers?: number[];
  /** Números fríos (frecuencia baja/ausentes) - se marcan en azul */
  coldNumbers?: number[];
  /** Sector resaltado (arreglo de 7 números) - se marcan en amarillo */
  sector?: number[];
  /** Callback cuando se hace clic en un número */
  onNumberClick?: (numero: number) => void;
}

const getColorForNumber = (
  numero: number,
  hotNumbers: number[],
  coldNumbers: number[],
  sector: number[]
): 'default' | 'hot' | 'cold' | 'sector' => {
  if (sector && sector.includes(numero)) return 'sector';
  if (hotNumbers && hotNumbers.includes(numero)) return 'hot';
  if (coldNumbers && coldNumbers.includes(numero)) return 'cold';
  return 'default';
};

export const WheelDiagram: React.FC<WheelDiagramProps> = ({
  highlight,
  hotNumbers = [],
  coldNumbers = [],
  sector = [],
  onNumberClick,
}) => {
  const size = 420;
  const padding = 50;
  const radius = size / 2 - padding;

  // Ángulos para cada número (circular, 0 en la posición superior)
  const angleStep = (2 * Math.PI) / 37;

  return (
    <div className="relative w-[420px] h-[420px] mb-8">
      {/* Borde exterior de la ruleta */}
      <div className="absolute inset-0 border-4 border-gray-300 rounded-full shadow-2xl outline outline-2 outline-offset-2 outline-gray-300"></div>

      {/* Números en el círculo */}
      {NUMBERS.map((numero, idx) => {
        const angle = idx * angleStep - Math.PI / 2; // Rotar para que 0 esté arriba
        const x = radius * 0.7 * Math.cos(angle);
        const y = radius * 0.7 * Math.sin(angle);

        const numberColor = getColorForNumber(
          numero,
          hotNumbers,
          coldNumbers,
          sector
        );

        const textColor = numberColor === 'sector'
          ? 'yellow'
          : numberColor === 'hot'
          ? 'maroon'
          : numberColor === 'cold'
          ? 'blue'
          : 'gray-800';

        const bgClass = numberColor === 'sector'
          ? 'bg-yellow-100/60'
          : numberColor === 'hot'
          ? 'bg-maroon-100/60'
          : numberColor === 'cold'
          ? 'bg-blue-100/60'
          : 'bg-gray-100/60';

        const borderClass = numberColor === 'sector'
          ? 'border-yellow-400'
          : numberColor === 'hot'
          ? 'border-maroon-400'
          : numberColor === 'cold'
          ? 'border-blue-400'
          : 'border-transparent';

        const isHighlighted = highlight === numero;

        return (
          <g
            key={numero}
            className="cursor-pointer"
            transform={`translate(${size / 2}px, ${size / 2}px) translate(${x}px, ${y}px) rotate(${angle}rad)`}
            onClick={() => onNumberClick && onNumberClick(numero)}
            title={`Número ${numero}`}          
          >
            <circle
              cx="0"
              cy="0"
              r="20"
              className={[
                bgClass,
                borderClass,
                isHighlighted && 'ring-3 ring-primary-500 ring-offset-gray-100',
                'transition-all duration-300 ease-in-out',
              ].join(' ')}
            />
            <text
              x="0"
              y="7"
              textAnchor="middle"
              fontSize="12"
              className={[
                textColor,
                isHighlighted && 'font-bold',
                'select-none',
                'transition-colors',
              ].join(' ')}
            >
              {numero}
            </text>
          </g>
        );
      })}

      {/* Centro de la ruleta */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-16 h-16 rounded-full bg-gray-800 text-3xl font-extrabold text-white flex items-center justify-center">
          0
        </div>
      </div>
    </div>
  );
};