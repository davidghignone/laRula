import React from 'react';

interface BettingBoardProps {
  highlight?: number | null;
  hotNumbers?: number[];
  coldNumbers?: number[];
  heatmap?: Record<number, number>;
  onNumberClick?: (numero: number) => void;
}

const RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

// Filas exactas del tablero de apuestas (de arriba hacia abajo)
const BOARD_ROWS = [
  [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36],
  [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35],
  [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34],
];

export const BettingBoard: React.FC<BettingBoardProps> = ({
  highlight,
  hotNumbers = [],
  coldNumbers = [],
  heatmap = {},
  onNumberClick,
}) => {
  const renderCell = (num: number, isZero = false) => {
    const isRed = RED_NUMBERS.has(num);
    const isHot = hotNumbers.includes(num);
    const isCold = coldNumbers.includes(num);
    const heatOpacity = heatmap[num];
    const isPredicted = heatOpacity !== undefined;
    const isHighlighted = highlight === num;

    // Color del número idéntico a WheelDiagram.tsx
    let textColor = isRed ? '#ef4444' : '#ffffff';
    if (isZero) textColor = '#4ade80';

    // Color de fondo reservado para estados estadísticos (misma prioridad que WheelDiagram)
    let cellFill = 'transparent';
    if (isHot) {
      cellFill = 'rgba(225, 29, 72, 0.6)'; // Granate/Rojo (Caliente)
    } else if (isCold) {
      cellFill = 'rgba(37, 99, 235, 0.6)'; // Azul (Frío)
    } else if (isPredicted) {
      cellFill = `rgba(234, 179, 8, ${heatOpacity})`; // Amarillo predictivo Monte Carlo
    } else if (isZero) {
      cellFill = 'rgba(34, 197, 94, 0.15)'; // Verde base sutil para el 0
    }

    return (
      <button
        key={num}
        type="button"
        onClick={() => onNumberClick && onNumberClick(num)}
        style={{
          backgroundColor: cellFill,
          color: textColor,
        }}
        className={`relative flex items-center justify-center text-sm sm:text-base border border-gray-700 transition-all duration-300 select-none hover:brightness-125 ${
          isZero ? 'row-span-3 rounded-l-xl h-full' : 'h-11'
        } ${
          isHighlighted
            ? 'brightness-150 font-bold ring-1 ring-gray-300 border-gray-300 z-10'
            : 'font-medium'
        }`}
        title={[
          `Número ${num}`,
          isHot ? '• Caliente' : '',
          isCold ? '• Frío' : '',
          isPredicted ? `• Zona Monte Carlo (${Math.round(heatOpacity * 100)}%)` : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {num}
      </button>
    );
  };

  return (
    <div className="w-full bg-gray-800 rounded-2xl p-4 sm:p-5 shadow-2xl border border-gray-700">
      {/* Leyenda alineada con los colores de la ruleta */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs text-gray-300">
        <span className="font-semibold text-gray-200 tracking-wide uppercase">
          Tablero de Apuestas
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-sm border border-gray-600"
              style={{ backgroundColor: 'rgba(225, 29, 72, 0.6)' }}
            />
            Calientes
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-sm border border-gray-600"
              style={{ backgroundColor: 'rgba(37, 99, 235, 0.6)' }}
            />
            Fríos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-sm border border-gray-600"
              style={{ backgroundColor: 'rgba(234, 179, 8, 0.7)' }}
            />
            Zonas Predichas
          </span>
        </div>
      </div>

      {/* Grilla del paño */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[560px] grid grid-cols-[44px_repeat(12,minmax(0,1fr))_48px] bg-gray-900/70 border border-gray-700 rounded-xl overflow-hidden">
          {/* Casillero 0 (ocupa las 3 filas) */}
          {renderCell(0, true)}

          {/* Filas de números 1-36 + columnas 2 TO 1 */}
          {BOARD_ROWS.map((row, rowIdx) => (
            <React.Fragment key={`row-${rowIdx}`}>
              {row.map((num) => renderCell(num))}
              <div className="h-11 border border-gray-700 flex items-center justify-center text-[11px] font-semibold text-gray-400 tracking-tighter">
                2<span className="text-[8px] mx-0.5">TO</span>1
              </div>
            </React.Fragment>
          ))}

          {/* Fila de Docenas */}
          <div className="col-start-2 col-span-4 h-9 border border-gray-700 flex items-center justify-center text-xs font-semibold text-gray-300">
            1<sup className="text-[9px] ml-0.5">ST</sup>&nbsp;12
          </div>
          <div className="col-span-4 h-9 border border-gray-700 flex items-center justify-center text-xs font-semibold text-gray-300">
            2<sup className="text-[9px] ml-0.5">ND</sup>&nbsp;12
          </div>
          <div className="col-span-4 h-9 border border-gray-700 flex items-center justify-center text-xs font-semibold text-gray-300">
            3<sup className="text-[9px] ml-0.5">RD</sup>&nbsp;12
          </div>

          {/* Fila de Suertes Sencillas */}
          <div className="col-start-2 col-span-2 h-9 border border-gray-700 flex items-center justify-center text-xs font-semibold text-gray-300">
            1-18
          </div>
          <div className="col-span-2 h-9 border border-gray-700 flex items-center justify-center text-xs font-semibold text-gray-300">
            EVEN
          </div>
          <div className="col-span-2 h-9 border border-gray-700 flex items-center justify-center">
            <span className="w-6 h-3.5 bg-red-500/80 [clip-path:polygon(50%_0%,100%_50%,50%_100%,0%_50%)]" />
          </div>
          <div className="col-span-2 h-9 border border-gray-700 flex items-center justify-center">
            <span className="w-6 h-3.5 bg-gray-200/80 [clip-path:polygon(50%_0%,100%_50%,50%_100%,0%_50%)]" />
          </div>
          <div className="col-span-2 h-9 border border-gray-700 flex items-center justify-center text-xs font-semibold text-gray-300">
            ODD
          </div>
          <div className="col-span-2 h-9 border border-gray-700 flex items-center justify-center text-xs font-semibold text-gray-300">
            19-36
          </div>
        </div>
      </div>
    </div>
  );
};