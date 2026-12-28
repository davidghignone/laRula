export const TARJETAS = ['postUltimo','postVecinos','dorados','calientes','frios','recurrencias','transicionesRepetidas','historial'] as const;
export type TarjetaId = typeof TARJETAS[number];
export type TarjetasPlegadas = Partial<Record<TarjetaId,boolean>>;
export const PLEGADAS_KEY = 'larula_tarjetas_plegadas_v1';

export function cargarPlegadas(getItem:(key:string)=>string|null):TarjetasPlegadas {
  try{
    const raw=getItem(PLEGADAS_KEY);
    if(raw===null)return {};
    const v:unknown=JSON.parse(raw);
    if(!v||typeof v!=='object'||Array.isArray(v))return {};
    const objeto=v as Record<string,unknown>;
    const salida:TarjetasPlegadas={};
    for(const id of TARJETAS)if(objeto[id]===true)salida[id]=true;
    return salida;
  }catch{return {};}
}
export function alternarPlegada(prev:TarjetasPlegadas,id:TarjetaId):TarjetasPlegadas{
  const siguiente={...prev};
  if(siguiente[id])delete siguiente[id];else siguiente[id]=true;
  return siguiente;
}
export const COLUMNAS_HISTORIAL=12;
export const ALTO_FILA=22;
export const SEPARACION_FILA=2;
export function filasVisibles(alto:number):number{
  if(!Number.isFinite(alto)||alto<=0)return 1;
  return Math.max(1,Math.floor((alto+SEPARACION_FILA)/(ALTO_FILA+SEPARACION_FILA)));
}
export function capacidadHistorial(alto:number):number {
  return filasVisibles(alto)*COLUMNAS_HISTORIAL;
}
