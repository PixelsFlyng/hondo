// Métodos de la fachada para los sistemas de la v2. `x` es el interno de juego.js:
// { estado, ef, reglas (getters al día después de cache()), cache(), accion(fn, cambia) }.
import { formatear } from './formato.js';
import { comprarMejora, infoMejoras } from './mejoras.js';
import { infoHabilidades, usarHabilidad } from './habilidades.js';
import { golpearGuardian, infoGuardian, reintentarGuardian } from './guardianes.js';
import { cobrarEncargo, descartarEncargo, infoEncargos } from './encargos.js';
import { infoBitacora } from './bitacora.js';
import { descubrirSecreto } from './secretos.js';
import { infoEstadisticas } from './historial.js';
import { infoNovedades } from './juego-info.js';
import { infoRespaldo, iniciarRespaldo, marcarPersistencia, marcarRespaldo, posponerRespaldo } from './respaldo.js';

export function metodosExtra(x) {
  // Lectura con ef y reglas al día.
  const leer = (fn) => () => {
    x.cache();
    return fn(x.estado, x.ef, x.reglas);
  };
  // Los efectos que cambian (mejora, habilidad, guardián vencido) los detecta la fachada por sus sucesos.
  const hacer = (fn) => x.accion(fn, false);

  return {
    infoMejoras: leer(infoMejoras),
    comprarMejora: (id) => hacer((s) => comprarMejora(x.estado, id, x.ef, x.reglas, s)),
    infoHabilidades: leer(infoHabilidades),
    usarHabilidad: (k) => hacer((s) => usarHabilidad(x.estado, k, x.ef, x.reglas, s, false)),
    infoGuardian: leer(infoGuardian),
    golpearGuardian: () => hacer((s) => golpearGuardian(x.estado, x.ef, x.reglas, s)),
    reintentarGuardian: () => hacer((s) => reintentarGuardian(x.estado, x.ef, x.reglas, s)),
    infoEncargos: leer(infoEncargos),
    cobrarEncargo: (id) => hacer((s) => cobrarEncargo(x.estado, id, x.ef, x.reglas, s)),
    descartarEncargo: (id) => hacer(() => descartarEncargo(x.estado, id, x.reglas)),
    infoBitacora: () => infoBitacora(x.estado),
    descubrirSecreto: (id) => hacer((s) => descubrirSecreto(x.estado, id, s)),
    infoEstadisticas: () => infoEstadisticas(x.estado, (v) => formatear(v, x.estado.ajustes.notacion)),
    infoNovedades: leer(infoNovedades),
    // Respaldo: sin sucesos, la hora llega siempre de afuera.
    infoRespaldo: (ahoraMs) => infoRespaldo(x.estado, ahoraMs),
    iniciarRespaldo: (ahoraMs) => iniciarRespaldo(x.estado, ahoraMs),
    marcarRespaldo: (ahoraMs) => marcarRespaldo(x.estado, ahoraMs),
    posponerRespaldo: (ahoraMs) => posponerRespaldo(x.estado, ahoraMs),
    marcarPersistencia: () => marcarPersistencia(x.estado),
  };
}
