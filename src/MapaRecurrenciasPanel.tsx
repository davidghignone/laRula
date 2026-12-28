import { useMemo } from 'react';
import type { MouseEvent } from 'react';
import type { SerieHistorica } from './serieHistorica';
import { construirMapaRecurrencias, filaEnFraccion } from './mapaRecurrencias';

interface Props {
  serie: SerieHistorica;
  ancho: number;
  alto: number;
  numeroActivo: number | null;
  onMarcar: (numero: number) => void;
}

const COLOR_1 = '#38bdf8';
const COLOR_2 = '#67e8f9';
const COLOR_3 = '#f0f9ff';
const color = (n: number) => n === 1 ? COLOR_1 : n === 2 ? COLOR_2 : COLOR_3;

export default function MapaRecurrencias({serie, ancho, alto, numeroActivo, onMarcar}: Props) {
  const izquierda = 26, derecha = Math.max(izquierda + 1, ancho - 35);
  const arriba = 8, abajo = Math.max(arriba + 1, alto - 17);
  const anchura = derecha - izquierda, altura = abajo - arriba;
  const fila = altura / 37;
  const columnas = Math.max(1, Math.floor(anchura / 2));
  const mapa = useMemo(() => construirMapaRecurrencias(serie, columnas), [serie, columnas]);
  const x = (s: number) => izquierda + (s - mapa.inicio) / Math.max(1, mapa.posiciones) * anchura;
  const y = (n: number) => arriba + (36 - n) * fila;
  const etiquetas = fila >= 11 ? 1 : fila >= 6 ? 2 : 6;
  const seleccionar = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.height || !rect.width) return;
    const px = (e.clientX - rect.left) * ancho / rect.width;
    if (px < 0 || px > ancho) return;
    const n = filaEnFraccion(((e.clientY - rect.top) * alto / rect.height - arriba) / altura);
    if (n !== null) onMarcar(n);
  };
  if (!mapa.posiciones) return <div className="absolute inset-0 grid place-items-center text-xs text-gray-500">Sin posiciones registradas en esta ventana.</div>;
  return <svg viewBox={`0 0 ${ancho} ${alto}`} className="absolute inset-0 block h-full w-full cursor-pointer" role="img"
    aria-label="Mapa histórico de recurrencias del 0 al 36. Cada fila representa un número; el tiempo avanza de izquierda a derecha. Los totales se muestran a la derecha cuando hay espacio."
    onClick={seleccionar}>
    <rect x={izquierda} y={arriba} width={anchura} height={altura} fill="#0b1220"/>
    {Array.from({length:37}, (_, n) => <g key={n}>
      <rect x={izquierda} y={y(n)} width={anchura} height={fila} fill={n % 2 ? '#162131' : '#101a28'}/>
      {(n % etiquetas === 0 || n === 36 || n === numeroActivo) && <text x={izquierda-5} y={y(n)+fila/2} dominantBaseline="central" textAnchor="end" fill={n===numeroActivo?'#f8fafc':'#a6b5c8'} fontSize={Math.min(10,Math.max(6,fila*.84))}>{n}</text>}
      {(fila >= 9 || n===numeroActivo) && <text x={derecha+5} y={y(n)+fila/2} dominantBaseline="central" fontSize={Math.min(10,Math.max(6,fila*.84))} fill="#a6b5c8">{mapa.totales[n]}</text>}
    </g>)}
    {mapa.bloques.map(b => {
      const anchoBloque = Math.max(0, x(b.fin)-x(b.inicio));
      return <g key={b.inicio}>
        {b.faltantes>0&&<rect x={x(b.inicio)} y={arriba} width={anchoBloque} height={altura}
          fill="#f59e0b" opacity={.08+.22*b.faltantes/(b.fin-b.inicio)}/>}
        {b.conteos.map((cantidad,n)=>cantidad>0?<rect key={n} x={x(b.inicio)} y={y(n)+fila*.1}
          width={Math.max(.45,anchoBloque-Math.min(.7,anchoBloque*.1))} height={fila*.8}
          fill={color(cantidad)}><title>{`Número ${n} · ${cantidad} aparición(es) · tirada(s) #${b.inicio+1}–${b.fin} · ${b.faltantes} sin resultado`}</title></rect>:null)}
        {b.faltantes>0&&<rect x={x(b.inicio)} y={arriba-4} width={anchoBloque} height={3} fill="#fbbf24"/>}
      </g>;
    })}
    {numeroActivo !== null && <g pointerEvents="none">
      <rect x={izquierda-.5} y={y(numeroActivo)} width={anchura+1} height={fila} stroke="#f8fafc" strokeWidth=".8" fill="none"/>
    </g>}
    <text x={izquierda} y={alto-4} fontSize="9" fill="#94a3b8">#{mapa.inicio+1}</text>
    <text x={derecha} y={alto-4} textAnchor="end" fontSize="9" fill="#94a3b8">#{mapa.fin}</text>
    {anchura>170&&<text x={(izquierda+derecha)/2} y={alto-4} textAnchor="middle" fill="#94a3b8" fontSize="9">{mapa.paso===1?'1 posición / columna':`Hasta ${mapa.paso} posiciones / columna`}</text>}
  </svg>;
}
