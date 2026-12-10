// Engancha los sistemas de la v2 al paso, al segundo y a cada tanda de sucesos de la fachada.
import { MAX_COMBO } from './motor.js';
import { actualizarHabilidades } from './habilidades.js';
import { actualizarGuardian, revisarGuardian } from './guardianes.js';
import { autoMejoras } from './mejoras.js';
import { rarezasDeSucesos } from './rarezas.js';
import { actualizarEncargos, revisarEncargos } from './encargos.js';
import { bitacoraDeSucesos, revisarBitacora } from './bitacora.js';
import { revisarSecretos, secretosDeSucesos } from './secretos.js';
import { historialDeSucesos, revisarHistorial, sumarCiclos } from './historial.js';

// Sucesos que cambian los efectos: la fachada recalcula ef después de verlos.
const CAMBIAN_EF = new Set(['mejora', 'habilidad', 'habilidad-fin', 'rareza', 'guardian-fin', 'grupo-bitacora', 'desafio-completo']);

export function recordCombo(estado) {
  if (estado.combo > estado.stats.comboMax) estado.stats.comboMax = Math.min(MAX_COMBO, estado.combo);
}

// Después de cada paso del motor (activo u offline).
export function pasoSistemas(estado, dt, ef, reglas, sucesos, offline = false) {
  actualizarHabilidades(estado, dt, ef, reglas, sucesos, offline);
  actualizarGuardian(estado, dt, ef, reglas, sucesos, offline);
  actualizarEncargos(estado, dt);
  sumarCiclos(estado, dt);
  recordCombo(estado);
}

// Una vez por segundo, antes de los logros. Devuelve true si cambió algo que mueve los efectos.
export function segundoSistemas(estado, ef, reglas, sucesos, ausencia = false) {
  const compradas = autoMejoras(estado, ef, reglas, sucesos);
  if (!ausencia) revisarGuardian(estado, ef, reglas, sucesos);
  revisarEncargos(estado, ef, reglas, sucesos);
  revisarBitacora(estado, sucesos);
  revisarSecretos(estado, sucesos);
  revisarHistorial(estado);
  return compradas > 0;
}

// Lo que sale de los sucesos nuevos (desde el índice `desde`): rarezas, bitácora, secretos e historial.
// Lo derivado se suma al final de la misma tanda. Devuelve true si hay que recalcular los efectos.
export function procesarSucesos(estado, ef, sucesos, desde) {
  if (sucesos.length <= desde) return false;
  const nuevos = sucesos.slice(desde);
  for (const r of rarezasDeSucesos(estado, nuevos, ef)) sucesos.push(r);
  const derivados = [];
  bitacoraDeSucesos(estado, nuevos, derivados);
  secretosDeSucesos(estado, nuevos, derivados);
  historialDeSucesos(estado, nuevos);
  for (const d of derivados) sucesos.push(d);
  for (let k = desde; k < sucesos.length; k++) if (CAMBIAN_EF.has(sucesos[k].tipo)) return true;
  return false;
}
