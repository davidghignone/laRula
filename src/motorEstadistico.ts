import type { EstadoHistorial } from './historial';
import { calcularEstadisticas, calcularMatriz, NUMEROS, type FiltroSentido } from './estadistica';
import { calcularRecurrencias } from './recurrencias';
import { obtenerVecinos } from './analisis';
import { ROULETTE_WHEEL } from './ruletaDatos';

export function resumirIntervalos(intervalos: readonly number[]) {
  const n = intervalos.length;
  if (!n) return { n, media:null, mediana:null, desviacion:null, cv:null, minimo:null, maximo:null };
  const orden = [...intervalos].sort((a,b)=>a-b);
  const media = intervalos.reduce((s,v)=>s+v,0)/n;
  const medio = Math.floor(n/2);
  const mediana = n%2 ? orden[medio] : orden[medio-1]/2 + orden[medio]/2;
  // Desviación muestral: un solo intervalo no permite estimar dispersión.
  const desviacion = n<2 ? null : Math.sqrt(intervalos.reduce((s,v)=>s+(v-media)**2,0)/(n-1));
  return {n,media,mediana,desviacion,cv:desviacion!==null&&media>0?desviacion/media:null,
    minimo:orden[0],maximo:orden[n-1]};
}

export function distanciaCircular(a:number,b:number):number|null {
  const i=ROULETTE_WHEEL.indexOf(a),j=ROULETTE_WHEEL.indexOf(b);
  if(i<0||j<0)return null;
  const d=Math.abs(i-j);
  return Math.min(d, ROULETTE_WHEEL.length-d);
}

/** Perfil descriptivo por número. Ventanas por posiciones, porcentajes por resultados conocidos.
 * No utiliza el sentido de la próxima bola ni asigna puntuaciones predictivas. */
export function construirPerfil(estado:EstadoHistorial) {
  const total=calcularEstadisticas(estado,'todo','todos');
  const v20=calcularEstadisticas(estado,20,'todos');
  const v50=calcularEstadisticas(estado,50,'todos');
  const v100=calcularEstadisticas(estado,100,'todos');
  const horario=calcularEstadisticas(estado,'todo','horario');
  const antihorario=calcularEstadisticas(estado,'todo','antihorario');
  const recurrencias=calcularRecurrencias(estado,'todo');
  const frecuencia=(m:typeof total,n:number)=>({conteo:m.frecuencias[n].conteo,muestra:m.n,proporcion:m.frecuencias[n].proporcion});
  const filas=NUMEROS.map(numero=>({
    numero,
    total:frecuencia(total,numero), v20:frecuencia(v20,numero), v50:frecuencia(v50,numero), v100:frecuencia(v100,numero),
    horario:frecuencia(horario,numero), antihorario:frecuencia(antihorario,numero),
    recurrencia:resumirIntervalos(recurrencias.filas[numero].intervalos),
    inciertos:recurrencias.filas[numero].inciertos,
    intervalos:recurrencias.filas[numero].intervalos,
    dorado:v20.frecuencias[numero].conteo>=3,
    sector: [numero,...obtenerVecinos(numero).todos].reduce((s,n)=>s+total.frecuencias[n].conteo,0),
  }));
  let pares=0,sumaDistancia=0;
  for(let i=1;i<estado.historial.length;i++){
    const a=estado.historial[i-1],b=estado.historial[i];
    if(b.secuencia!==a.secuencia+1)continue;
    const d=distanciaCircular(a.numero,b.numero);
    if(d!==null){pares++;sumaDistancia+=d;}
  }
  return {filas,posiciones:total.posiciones,conocidas:total.n,huecos:total.huecos,pares,
    distanciaMedia:pares?sumaDistancia/pares:null,
    muestras:{total:total.n,v20:v20.n,v50:v50.n,v100:v100.n,horario:horario.n,antihorario:antihorario.n}};
}

export type PerfilNumero=ReturnType<typeof construirPerfil>['filas'][number];
export const VARIABLES = [
  {id:'total',etiqueta:'Frec. total',leer:(f:PerfilNumero)=>f.total.proporcion},
  {id:'v20',etiqueta:'Frec. 20',leer:(f:PerfilNumero)=>f.v20.proporcion},
  {id:'v50',etiqueta:'Frec. 50',leer:(f:PerfilNumero)=>f.v50.proporcion},
  {id:'v100',etiqueta:'Frec. 100',leer:(f:PerfilNumero)=>f.v100.proporcion},
  {id:'horario',etiqueta:'Horario',leer:(f:PerfilNumero)=>f.horario.proporcion},
  {id:'antihorario',etiqueta:'Antihorario',leer:(f:PerfilNumero)=>f.antihorario.proporcion},
  {id:'media',etiqueta:'Media Δ',leer:(f:PerfilNumero)=>f.recurrencia.media},
  {id:'cv',etiqueta:'CV Δ',leer:(f:PerfilNumero)=>f.recurrencia.cv},
] as const;

/** Correlación de Pearson por casos completos. No se imputan datos ausentes.
 * Mínimo 3 pares y variación en ambas series; no se calcula significancia. */
export function correlacion(a:readonly (number|null)[], b:readonly (number|null)[]) {
  const pares:[number,number][]=[];
  for(let i=0;i<Math.min(a.length,b.length);i++){
    const x=a[i],y=b[i];
    if(x!==null&&y!==null&&Number.isFinite(x)&&Number.isFinite(y))pares.push([x,y]);
  }
  const n=pares.length;
  if(n<3)return {n,r:null};
  const mx=pares.reduce((s,p)=>s+p[0],0)/n,my=pares.reduce((s,p)=>s+p[1],0)/n;
  let xx=0,yy=0,xy=0;
  for(const [x,y] of pares){xx+=(x-mx)**2;yy+=(y-my)**2;xy+=(x-mx)*(y-my);}
  if(xx===0||yy===0||pares.every(p=>p[0]===pares[0][0])||pares.every(p=>p[1]===pares[0][1]))return {n,r:null};
  return {n,r:Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy)))};
}

export function matrizCorrelaciones(filas:readonly PerfilNumero[]) {
  const datos=VARIABLES.map(v=>filas.map(v.leer));
  return datos.map(a=>datos.map(b=>correlacion(a,b)));
}

/** Distribución retrospectiva de sucesores de un origen elegido manualmente y sus vecinos. */
export function perfilTransiciones(estado:EstadoHistorial,origen:number,sentido:FiltroSentido){
  const m=calcularMatriz(estado,'todo',sentido);
  const vecinos=obtenerVecinos(origen).todos;
  const totalDirectas=m.totalesFila[origen]??0;
  const totalVecinos=vecinos.reduce((s,n)=>s+m.totalesFila[n],0);
  const filas=NUMEROS.map(numero=>({numero,directas:m.matriz[origen]?.[numero]??0,
    vecinos:vecinos.reduce((s,n)=>s+m.matriz[n][numero],0)}));
  return {totalDirectas,totalVecinos,filas};
}
