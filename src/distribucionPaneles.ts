export type Proporciones = [number, number, number];
export type Separador = 0 | 1;
export const DISTRIBUCION_KEY = 'larula_distribucion_paneles_v2';
export const DISTRIBUCION_INICIAL: Proporciones = [27, 38, 35];
export const MINIMOS: Proporciones = [15, 28, 17];
export const ANCHO_SEPARADOR = 12;
export const nuevaDistribucion = ():Proporciones => [...DISTRIBUCION_INICIAL];

export function validarDistribucion(valor:unknown):Proporciones {
  if(!Array.isArray(valor)||valor.length!==3||!valor.every((n,i)=>typeof n==='number'&&Number.isFinite(n)&&n>=MINIMOS[i]-1e-8))return nuevaDistribucion();
  if(Math.abs(valor.reduce((a,b)=>a+b,0)-100)>0.0001)return nuevaDistribucion();
  return [valor[0],valor[1],valor[2]];
}
export function cargarDistribucion(getItem:(key:string)=>string|null):Proporciones {
  try {const raw=getItem(DISTRIBUCION_KEY);return raw===null?nuevaDistribucion():validarDistribucion(JSON.parse(raw));}
  catch{return nuevaDistribucion();}
}
/** Redistribuye exclusivamente los dos paneles adyacentes. Delta en puntos porcentuales. */
export function moverSeparador(p:Proporciones,i:Separador,delta:number):Proporciones {
  if(!Number.isFinite(delta))return [...p];
  const suma=p[i]+p[i+1];
  const izquierda=Math.max(MINIMOS[i],Math.min(suma-MINIMOS[i+1],p[i]+delta));
  const out:Proporciones=[...p];
  out[i]=izquierda;out[i+1]=suma-izquierda;
  return out;
}
export function deltaEnPorcentaje(deltaPx:number,anchoTotal:number):number {
  const util=anchoTotal-2*ANCHO_SEPARADOR;
  return Number.isFinite(deltaPx)&&Number.isFinite(util)&&util>0?deltaPx/util*100:0;
}

export const ALTURA_KEY = 'larula_altura_grafico_v1';
export const ALTURA_INICIAL = 18;
export const ALTURA_MINIMA = 15;
export const ALTURA_MAXIMA = 65;
export function limitarAltura(valor:number):number {
  return Number.isFinite(valor) ? Math.max(ALTURA_MINIMA, Math.min(ALTURA_MAXIMA, valor)) : ALTURA_INICIAL;
}
export function cargarAltura(getItem:(key:string)=>string|null):number {
  try {
    const raw=getItem(ALTURA_KEY);
    if(raw===null)return ALTURA_INICIAL;
    const valor:unknown=JSON.parse(raw);
    return typeof valor==='number'&&Number.isFinite(valor)&&valor>=ALTURA_MINIMA&&valor<=ALTURA_MAXIMA?valor:ALTURA_INICIAL;
  }catch{return ALTURA_INICIAL;}
}
export function moverAltura(inicio:number,deltaPx:number,altoTotal:number):number {
  const util=altoTotal-ANCHO_SEPARADOR;
  return Number.isFinite(deltaPx)&&Number.isFinite(util)&&util>0?limitarAltura(inicio-deltaPx/util*100):limitarAltura(inicio);
}
