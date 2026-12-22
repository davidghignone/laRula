import { cargarEstado, estadoVacio, validarEstado } from './historial';
import type { Almacen, EstadoHistorial } from './historial';

export type TipoCambio='crupier'|'bola';
export type Rebote='bajo'|'medio'|'alto';
export interface CambioContexto { desde:number; tipo:TipoCambio; ordinal:number }
export interface Observacion { secuencia:number; rebote:Rebote }
export interface Sesion {
  id:number; nombre:string; mesa:string; creada:string;
  estado:EstadoHistorial; cambios:CambioContexto[]; observaciones:Observacion[];
}
export interface ColeccionSesiones { formato:'larula-sesiones'; version:1; activaId:number; siguienteId:number; sesiones:Sesion[] }
export const SESIONES_KEY='larula_sesiones_v1';
const objeto=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
const entero=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const tipoValido=(v:unknown):v is TipoCambio=>v==='crupier'||v==='bola';
const reboteValido=(v:unknown):v is Rebote=>v==='bajo'||v==='medio'||v==='alto';
const texto=(v:unknown,max=100):v is string=>typeof v==='string'&&v.length<=max;
function nombreValido(v:unknown):v is string{return texto(v)&&v.trim().length>0;}
export function crearColeccion(estado=estadoVacio(), nombre='Historial anterior', creada=new Date().toISOString()):ColeccionSesiones {
  return {formato:'larula-sesiones',version:1,activaId:1,siguienteId:2,sesiones:[{id:1,nombre,mesa:'',creada,estado,cambios:[],observaciones:[]}]};
}
export function sesionActiva(c:ColeccionSesiones):Sesion { return c.sesiones.find(s=>s.id===c.activaId)!; }
export function actualizarSesion(c:ColeccionSesiones, fn:(s:Sesion)=>Sesion):ColeccionSesiones {
  return {...c,sesiones:c.sesiones.map(s=>s.id===c.activaId?fn(s):s)};
}
export function seleccionarSesion(c:ColeccionSesiones,id:number):ColeccionSesiones {
  return c.sesiones.some(s=>s.id===id)?{...c,activaId:id}:c;
}
export function nuevaSesion(c:ColeccionSesiones,nombre:string,mesa='',estado=estadoVacio(),creada=new Date().toISOString()):ColeccionSesiones {
  if(!nombreValido(nombre)||!texto(mesa))throw new Error('Nombre o mesa inválidos (máximo 100 caracteres).');
  const id=c.siguienteId;
  if(id>=Number.MAX_SAFE_INTEGER-1)throw new Error('Límite de sesiones alcanzado.');
  return {...c,activaId:id,siguienteId:id+1,sesiones:[...c.sesiones,{id,nombre:nombre.trim(),mesa:mesa.trim(),creada,estado,cambios:[],observaciones:[]}]};
}
export function editarSesion(c:ColeccionSesiones,nombre:string,mesa:string):ColeccionSesiones {
  if(!nombreValido(nombre)||!texto(mesa))throw new Error('Nombre o mesa inválidos.');
  return actualizarSesion(c,s=>({...s,nombre:nombre.trim(),mesa:mesa.trim()}));
}
export function eliminarSesion(c:ColeccionSesiones,id:number):ColeccionSesiones {
  if(c.sesiones.length===1||!c.sesiones.some(s=>s.id===id))return c;
  const sesiones=c.sesiones.filter(s=>s.id!==id);
  return {...c,sesiones,activaId:c.activaId===id?sesiones[0].id:c.activaId};
}
/** Las operaciones del historial conservan solo eventos aún válidos. Reset explícito limpia todo el contexto. */
export function modificarHistorial(c:ColeccionSesiones,fn:(e:EstadoHistorial)=>EstadoHistorial,reiniciar=false):ColeccionSesiones {
  return actualizarSesion(c,s=>{
    const estado=fn(s.estado);
    if(reiniciar)return {...s,estado,cambios:[],observaciones:[]};
    const conocidas=new Set(estado.historial.map(t=>t.secuencia));
    return {...s,estado,cambios:s.cambios.filter(e=>e.desde<=estado.siguienteSecuencia),observaciones:s.observaciones.filter(o=>conocidas.has(o.secuencia))};
  });
}
/** Efectivo desde la próxima posición, nunca reetiqueta datos antiguos. */
export function registrarCambio(c:ColeccionSesiones,tipo:TipoCambio):ColeccionSesiones {
  return actualizarSesion(c,s=>{
    const desde=s.estado.siguienteSecuencia;
    if(s.cambios.some(e=>e.tipo===tipo&&e.desde===desde))return s;
    const ordinal=s.cambios.reduce((n,e)=>e.tipo===tipo?Math.max(n,e.ordinal):n,0)+1;
    return {...s,cambios:[...s.cambios,{desde,tipo,ordinal}]};
  });
}
export function anularCambioPendiente(c:ColeccionSesiones,tipo:TipoCambio):ColeccionSesiones {
  return actualizarSesion(c,s=>({...s,cambios:s.cambios.filter(e=>e.tipo!==tipo||e.desde!==s.estado.siguienteSecuencia)}));
}
/** Clasificación visual de una tirada conocida; no estima masa, velocidad ni una característica física permanente. */
export function observarRebote(c:ColeccionSesiones,secuencia:number,rebote:Rebote|null):ColeccionSesiones {
  return actualizarSesion(c,s=>{
    if(!s.estado.historial.some(t=>t.secuencia===secuencia))return s;
    const observaciones=s.observaciones.filter(o=>o.secuencia!==secuencia);
    if(rebote!==null)observaciones.push({secuencia,rebote});
    return {...s,observaciones:observaciones.sort((a,b)=>a.secuencia-b.secuencia)};
  });
}
export function contextoEn(s:Sesion,secuencia=s.estado.siguienteSecuencia){
  let crupier:CambioContexto|null=null,bola:CambioContexto|null=null;
  for(const e of s.cambios){if(e.desde>secuencia)break;if(e.tipo==='crupier')crupier=e;else bola=e;}
  return {crupier,bola};
}
export interface Segmento { inicio:number; fin:number; crupier:number|null; bola:number|null; n:number; huecos:number; bajo:number; medio:number; alto:number }
export function resumirSegmentos(s:Sesion):Segmento[]{
  const finSesion=s.estado.siguienteSecuencia;
  const limites=[...new Set([0,...s.cambios.map(e=>e.desde).filter(n=>n<finSesion),finSesion])].sort((a,b)=>a-b);
  const obs=new Map(s.observaciones.map(o=>[o.secuencia,o.rebote]));
  let indice=0;
  return limites.slice(0,-1).map((inicio,i)=>{
    const fin=limites[i+1],ctx=contextoEn(s,inicio);
    const r:Segmento={inicio,fin,crupier:ctx.crupier?.ordinal??null,bola:ctx.bola?.ordinal??null,n:0,huecos:0,bajo:0,medio:0,alto:0};
    while(indice<s.estado.historial.length&&s.estado.historial[indice].secuencia<fin){
      const t=s.estado.historial[indice++];r.n++;
      const rebote=obs.get(t.secuencia);if(rebote)r[rebote]++;
    }
    r.huecos=fin-inicio-r.n;return r;
  });
}
export function validarColeccion(valor:unknown):ColeccionSesiones {
  if(!objeto(valor)||valor.formato!=='larula-sesiones'||valor.version!==1||!Array.isArray(valor.sesiones)||!valor.sesiones.length||!entero(valor.activaId)||!entero(valor.siguienteId))throw new Error('Formato de sesiones inválido.');
  const activaId=valor.activaId, siguienteId=valor.siguienteId;
  const ids=new Set<number>();
  const sesiones=valor.sesiones.map((v:unknown):Sesion=>{
    if(!objeto(v)||!entero(v.id)||v.id===0||ids.has(v.id)||!nombreValido(v.nombre)||!texto(v.mesa)||typeof v.creada!=='string'||!Number.isFinite(Date.parse(v.creada))||!Array.isArray(v.cambios)||!Array.isArray(v.observaciones))throw new Error('Sesión inválida.');
    ids.add(v.id);const estado=validarEstado(v.estado);
    let anterior=-1;const ordinales={crupier:0,bola:0};const posiciones=new Set<string>();
    const cambios=v.cambios.map((e:unknown):CambioContexto=>{
      if(!objeto(e)||!entero(e.desde)||e.desde<anterior||e.desde>estado.siguienteSecuencia||!tipoValido(e.tipo)||!entero(e.ordinal)||e.ordinal!==ordinales[e.tipo]+1||posiciones.has(e.tipo+':'+e.desde))throw new Error('Cambio de contexto inválido.');
      anterior=e.desde;ordinales[e.tipo]=e.ordinal;posiciones.add(e.tipo+':'+e.desde);
      return {desde:e.desde,tipo:e.tipo,ordinal:e.ordinal};
    });
    const conocidas=new Set(estado.historial.map(t=>t.secuencia));let previa=-1;
    const observaciones=v.observaciones.map((o:unknown):Observacion=>{
      if(!objeto(o)||!entero(o.secuencia)||o.secuencia<=previa||!conocidas.has(o.secuencia)||!reboteValido(o.rebote))throw new Error('Observación inválida.');
      previa=o.secuencia;return {secuencia:o.secuencia,rebote:o.rebote};
    });
    return {id:v.id,nombre:v.nombre,mesa:v.mesa,creada:v.creada,estado,cambios,observaciones};
  });
  if(!ids.has(activaId)||[...ids].some(id=>id>=siguienteId))throw new Error('Identificadores inválidos.');
  return {formato:'larula-sesiones',version:1,activaId,siguienteId,sesiones};
}
export function importarDatos(textoJSON:string):{tipo:'coleccion';coleccion:ColeccionSesiones}|{tipo:'historial';estado:EstadoHistorial}{
  let v:unknown;
  try{v=JSON.parse(textoJSON);}catch{throw new Error('El archivo no contiene JSON válido.');}
  if(objeto(v)&&v.formato==='larula-sesiones')return {tipo:'coleccion',coleccion:validarColeccion(v)};
  return {tipo:'historial',estado:validarEstado(v)};
}
export const exportarColeccion=(c:ColeccionSesiones)=>JSON.stringify(c,null,2);
export function cargarColeccion(almacen:Pick<Almacen,'getItem'>):{coleccion:ColeccionSesiones;error:string|null}{
  try{
    const actual=almacen.getItem(SESIONES_KEY);
    if(actual!==null){const d=importarDatos(actual);if(d.tipo!=='coleccion')throw new Error('Formato de colección incorrecto.');return {coleccion:d.coleccion,error:null};}
    const legado=cargarEstado(almacen);
    return {coleccion:crearColeccion(legado.estado),error:legado.error};
  }catch(error){return {coleccion:crearColeccion(),error:'No se pudo recuperar la colección. No se sobrescribirá. Importá un respaldo o cargá los iniciales para reactivar el guardado.'};}
}
export function guardarColeccion(almacen:Pick<Almacen,'setItem'>,c:ColeccionSesiones){almacen.setItem(SESIONES_KEY,exportarColeccion(c));}
