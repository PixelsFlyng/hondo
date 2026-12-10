// Bonos (ef) y castigos (reglas) que salen de todas las capas. La fachada los recalcula una vez por segundo.
import { D } from './num.js';
import { efectosNeutros, reglasNormales } from './estado.js';
import { bonoLogros } from './logros.js';
import { gananciaPerlas } from './emerger.js';
import { aplicarArbol } from './arbol.js';
import { aplicarPremiosDesafios, aplicarReglasDesafio, desafiosDesbloqueados } from './desafios.js';
import { aplicarAbismo, gananciaEcos } from './abismo.js';
import { aplicarArrecife } from './arrecife.js';
import { aplicarFosa, aplicarPresion, hitoLeviatan } from './fosa.js';
import { aplicarMejoras } from './mejoras.js';
import { aplicarRarezas } from './rarezas.js';
import { aplicarGuardianes } from './guardianes.js';
import { aplicarBitacora } from './bitacora.js';
import { aplicarHabilidades } from './habilidades.js';

const PERLAS_EXP = 0.15;            // bono de las perlas sin gastar: (1 + perlas)^PERLAS_EXP
const FRACCION_EVENTO = 0.1;        // ballena y pez dorado: 10 % de la ganancia del reinicio

// Tipos de evento que van apareciendo con el avance (orden de aparición).
export function tiposEventos(estado) {
  const t = ['destello'];
  if (estado.stats.zonaMax >= 2) t.push('burbuja');
  if (estado.stats.zonaMax >= 4) t.push('cardumen');
  if (estado.stats.emersiones >= 1) t.push('medusa');
  if (desafiosDesbloqueados(estado)) t.push('corriente');
  if (estado.stats.descensos >= 1) t.push('ballena');
  if (hitoLeviatan(estado, 'dorado')) t.push('dorado');
  return t;
}

export function calcularEfectos(estado, reglas = reglasActuales(estado)) {
  const ef = efectosNeutros();
  aplicarArbol(ef, estado);
  if (!estado.perlas.esCero()) ef.prodMult = ef.prodMult.mult(estado.perlas.sumar(1).pot(PERLAS_EXP));
  aplicarPremiosDesafios(ef, estado);
  aplicarAbismo(ef, estado);
  aplicarArrecife(ef, estado);
  aplicarFosa(ef, estado);
  if (reglas.mejorasActivas) aplicarMejoras(ef, estado);
  aplicarRarezas(ef, estado);
  aplicarGuardianes(ef, estado);
  aplicarBitacora(ef, estado);
  ef.prodMult = ef.prodMult.mult(bonoLogros(estado));
  ef.eventosTipos = tiposEventos(estado);
  if (!estado.autos.toque) ef.autotoquePorSeg = 0;
  if (ef.eventosTipos.includes('ballena')) {
    ef.perlasEvento = D.max(D.UNO, gananciaPerlas(estado, ef).mult(FRACCION_EVENTO).piso());
  }
  if (ef.eventosTipos.includes('dorado')) {
    ef.ecosEvento = D.max(D.UNO, gananciaEcos(estado, ef).mult(FRACCION_EVENTO).piso());
  }
  // Al final: las habilidades activas escalan lo anterior.
  aplicarHabilidades(ef, estado);
  return ef;
}

export function reglasActuales(estado) {
  const reglas = reglasNormales();
  aplicarReglasDesafio(reglas, estado);
  aplicarPresion(reglas, estado);
  return reglas;
}
