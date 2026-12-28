export const SECCIONES = [
  {id:'cilindro',titulo:'Cilindro y tapete',corto:'Cilindro'},
  {id:'estadisticas',titulo:'Estadísticas',corto:'Estadíst.'},
  {id:'transiciones',titulo:'Transiciones',corto:'Transic.'},
  {id:'backtesting',titulo:'Backtesting',corto:'Backtest'},
  {id:'montecarlo',titulo:'Monte Carlo',corto:'Monte C.'},
  {id:'motor',titulo:'Motor estadístico',corto:'Motor'},
  {id:'sesiones',titulo:'Sesiones',corto:'Sesiones'},
] as const;
export type Seccion = typeof SECCIONES[number]['id'];
export const LATERAL_KEY='larula_menu_lateral_v1';
export function cargarLateral(getItem:(key:string)=>string|null):boolean{
  try{return getItem(LATERAL_KEY)==='true';}catch{return false;}
}
