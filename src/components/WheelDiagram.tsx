import React from 'react';

const NUMBERS = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];

interface WheelDiagramProps {
  highlight?: number | null;
  hotNumbers?: number[];
  coldNumbers?: number[];
  heatmap?: Record<number, number>;
  onNumberClick?: (numero: number) => void;
}

function describeArc(x: number, y: number, innerRadius: number, outerRadius: number, startAngle: number, endAngle: number) {
  const polarToCartesian = (centerX: number, centerY: number, radius: number, angleInDegrees: number) => {
    const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
    return { x: centerX + (radius * Math.cos(angleInRadians)), y: centerY + (radius * Math.sin(angleInRadians)) };
  }
  const startOuter = polarToCartesian(x, y, outerRadius, endAngle);
  const endOuter = polarToCartesian(x, y, outerRadius, startAngle);
  const startInner = polarToCartesian(x, y, innerRadius, endAngle);
  const endInner = polarToCartesian(x, y, innerRadius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

  return [
    "M", startOuter.x, startOuter.y,
    "A", outerRadius, outerRadius, 0, largeArcFlag, 0, endOuter.x, endOuter.y,
    "L", endInner.x, endInner.y,
    "A", innerRadius, innerRadius, 0, largeArcFlag, 1, startInner.x, startInner.y,
    "Z"
  ].join(" ");
}

export const WheelDiagram: React.FC<WheelDiagramProps> = ({ highlight, hotNumbers = [], coldNumbers = [], heatmap = {}, onNumberClick }) => {
  const size = 420;
  const center = size / 2;
  const outerRadius = 190;
  const innerRadius = 135;
  const angleStep = 360 / 37;

  return (
    <div className="relative w-full aspect-square flex items-center justify-center mb-4">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full drop-shadow-2xl">
        {NUMBERS.map((numero, idx) => {
          const startAngle = idx * angleStep;
          const endAngle = (idx + 1) * angleStep;
          const midAngle = startAngle + (angleStep / 2);
          const textRadius = innerRadius + ((outerRadius - innerRadius) / 2);
          const textX = center + textRadius * Math.cos((midAngle - 90) * Math.PI / 180);
          const textY = center + textRadius * Math.sin((midAngle - 90) * Math.PI / 180);

          const isHighlighted = highlight === numero;
          const isZero = numero === 0;

          // CORRECCIÓN: Prioridad 1 (Calientes), Prioridad 2 (Fríos), Prioridad 3 (Mapa de Calor Amarillo)
          let segmentFill = 'transparent'; 
          if (hotNumbers.includes(numero)) {
            segmentFill = 'rgba(225, 29, 72, 0.6)'; // Granate/Rojo (Caliente)
          } else if (coldNumbers.includes(numero)) {
            segmentFill = 'rgba(37, 99, 235, 0.6)'; // Azul (Frío)
          } else if (heatmap[numero] !== undefined) {
            segmentFill = `rgba(234, 179, 8, ${heatmap[numero]})`; // Amarillo predictivo
          } else if (isZero) {
            segmentFill = 'rgba(34, 197, 94, 0.15)'; // Verde base para el 0
          }

          const isRed = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36].includes(numero);
          let textColor = isRed ? '#ef4444' : '#ffffff';
          if (isZero) textColor = '#4ade80';

          return (
            <g key={numero} className="cursor-pointer" onClick={() => onNumberClick && onNumberClick(numero)}>
              <path
                d={describeArc(center, center, innerRadius, outerRadius, startAngle, endAngle)}
                fill={segmentFill}
                stroke="#374151"
                strokeWidth="1"
                className={`transition-all duration-300 ${isHighlighted ? 'brightness-150 stroke-gray-300' : ''}`}
              />
              <text
                x={textX}
                y={textY}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="14"
                fill={textColor}
                transform={`rotate(${midAngle}, ${textX}, ${textY})`} 
                className={isHighlighted ? 'font-bold' : ''}
              >
                {numero}
              </text>
              {isZero && <path d={describeArc(center, center, outerRadius + 2, outerRadius + 8, startAngle, endAngle)} fill="#22c55e" />}
            </g>
          );
        })}
      </svg>
    </div>
  );
};