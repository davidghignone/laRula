import { ejecutarMonteCarlo } from './monteCarlo';
import type { MensajeMonteCarlo, SolicitudMonteCarlo } from './monteCarlo';

// Tipo local compatible con los proyectos Vite que usan lib DOM en tsconfig.
const contexto = self as unknown as {
  onmessage: ((evento: MessageEvent<SolicitudMonteCarlo>)=>void) | null;
  postMessage: (mensaje: MensajeMonteCarlo)=>void;
};
contexto.onmessage=({data})=>{
  try {
    const resultado=ejecutarMonteCarlo(data.estado,data.config,(hechas,total)=>contexto.postMessage({tipo:'progreso',hechas,total}));
    contexto.postMessage({tipo:'resultado',resultado});
  } catch(error) {
    contexto.postMessage({tipo:'error',mensaje:error instanceof Error?error.message:'Error en la simulación.'});
  }
};
