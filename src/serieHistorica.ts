import type { EstadoHistorial, Tirada } from './historial';

export type VentanaGrafico = 50 | 100 | 200 | 'todo';
export interface HuecoGrafico { inicio:number; fin:number; cantidad:number }
export interface SerieHistorica {
  inicio:number;
  fin:number; // exclusivo
  puntos:Tirada[];
  segmentos:Tirada[][];
  huecos:HuecoGrafico[];
  faltantes:number;
}

/** Recorta posiciones reales y separa segmentos; jamás inventa resultados en huecos. */
export function construirSerie(estado:EstadoHistorial, ventana:VentanaGrafico):SerieHistorica {
  const fin=estado.siguienteSecuencia;
  const inicio=ventana==='todo'?0:Math.max(0,fin-ventana);
  const puntos=estado.historial.filter(t=>t.secuencia>=inicio&&t.secuencia<fin);
  const segmentos:Tirada[][]=[];
  let segmento:Tirada[]=[];
  for(const punto of puntos){
    if(segmento.length&&punto.secuencia!==segmento[segmento.length-1].secuencia+1){
      segmentos.push(segmento);segmento=[];
    }
    segmento.push(punto);
  }
  if(segmento.length)segmentos.push(segmento);
  const huecos:HuecoGrafico[]=[];
  let cursor=inicio;
  for(const p of puntos){
    if(p.secuencia>cursor)huecos.push({inicio:cursor,fin:p.secuencia,cantidad:p.secuencia-cursor});
    cursor=p.secuencia+1;
  }
  if(cursor<fin)huecos.push({inicio:cursor,fin,cantidad:fin-cursor});
  return {inicio,fin,puntos,segmentos,huecos,faltantes:fin-inicio-puntos.length};
}
export function fraccionX(secuencia:number,inicio:number,fin:number):number {
  return fin-inicio<=1?0.5:(secuencia-inicio)/(fin-inicio-1);
}
export function secuenciaEnFraccion(fraccion:number,inicio:number,fin:number):number|null {
  if(fin<=inicio||!Number.isFinite(fraccion)||fraccion<0||fraccion>1)return null;
  return inicio+Math.round(fraccion*(fin-inicio-1));
}
