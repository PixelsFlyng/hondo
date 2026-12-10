// Habilidades activas: se cargan con el tiempo y con toques, y se usan cuando uno quiere.
import { CANT_HABILIDADES, IDS_HABILIDAD } from './estado.js';
import { sumarLuz, valorToque } from './produccion.js';
import { invocarEvento } from './eventos.js';
import { MAX_COMBO } from './motor.js';

export const AURA_MULT = 5;              // RITMO: producción mientras dura
export const FRENESI_TOQUES = 15;        // RITMO: toques automáticos por segundo
export const LLAMADO_MULT = 2;           // RITMO: premios de eventos
export const HONDURA_MULT = 1.25;        // RITMO: metros
export const CARGA_POR_TOQUE = 0.05;     // RITMO: s de recarga que adelanta cada toque
const MAX_ACTIVA = 3600;
const K_FRENESI = IDS_HABILIDAD.indexOf('frenesi');
const K_LLAMADO = IDS_HABILIDAD.indexOf('llamado');

function hab(id, nombre, descripcion, duracion, recarga, desbloqueada, pista) {
  return Object.freeze({ id, nombre, descripcion, duracion, recarga, desbloqueada, pista });
}

// En el orden de IDS_HABILIDAD. duracion y recarga en s.
export const HABILIDADES = Object.freeze([
  hab('aura', 'Aura', 'Toda la producción rinde ×5 por un rato.', 10, 300,   // RITMO
    (e) => e.stats.zonaMax >= 3, 'Bajá hasta la zona 3 para destrabarla.'),
  hab('frenesi', 'Frenesí', 'La criatura se toca sola 15 veces por segundo y el combo sube.', 10, 400,   // RITMO
    (e) => e.stats.zonaMax >= 8, 'Bajá hasta la zona 8 para destrabarla.'),
  hab('llamado', 'Llamado', 'Llama a algo que pasa nadando y lo que atrapes rinde el doble.', 20, 180,   // RITMO
    (e) => e.stats.emersiones >= 1, 'Emergé una vez para destrabarla.'),
  hab('hondura', 'Hondura', 'Bajás un 25 % más de metros mientras dura.', 20, 240,   // RITMO
    (e) => e.stats.emersiones >= 3, 'Emergé 3 veces para destrabarla.'),
]);

const esK = (k) => Number.isInteger(k) && k >= 0 && k < CANT_HABILIDADES;

export function duracionHabilidad(k, ef) {
  return Math.min(MAX_ACTIVA, HABILIDADES[k].duracion * Math.max(0, ef.habilidadDuracion));
}

function puedeUsar(estado, k, reglas) {
  const h = estado.habilidades;
  return reglas.habilidadesActivas && HABILIDADES[k].desbloqueada(estado) && h.carga[k] >= 1 && h.activa[k] <= 0;
}

function usar(estado, k, ef, reglas, sucesos, auto) {
  const h = HABILIDADES[k];
  const duracion = duracionHabilidad(k, ef);
  estado.habilidades.activa[k] = duracion;
  estado.habilidades.carga[k] = 0;
  estado.stats.habilidades += 1;
  sucesos.push({ tipo: 'habilidad', k, id: h.id, nombre: h.nombre, duracion, auto });
  if (k === K_LLAMADO && reglas.eventosActivos) invocarEvento(estado, ef, sucesos);
}

export function usarHabilidad(estado, k, ef, reglas, sucesos, auto = false) {
  if (!esK(k)) return { ok: false, motivo: 'Esa habilidad no existe.' };
  if (!reglas.habilidadesActivas) return { ok: false, motivo: 'Este desafío no deja usar habilidades.' };
  if (!HABILIDADES[k].desbloqueada(estado)) return { ok: false, motivo: 'Todavía no la destrabaste.' };
  if (estado.habilidades.activa[k] > 0) return { ok: false, motivo: 'Ya está andando.' };
  if (estado.habilidades.carga[k] < 1) return { ok: false, motivo: 'Todavía se está cargando.' };
  usar(estado, k, ef, reglas, sucesos, auto === true);
  return { ok: true };
}

// Toques del frenesí por segundo (no depende de que ef ya se haya recalculado).
export function toquesFrenesi(estado, ef) {
  if (!(estado.habilidades.activa[K_FRENESI] > 0)) return 0;
  return ef.frenesiPorSeg > 0 ? ef.frenesiPorSeg : FRENESI_TOQUES * ef.habilidadPotencia;
}

function frenesi(estado, t, ef, reglas) {
  const n = toquesFrenesi(estado, ef) * t;
  if (!(n > 0)) return;
  if (reglas.comboActivo) {
    estado.combo = Math.min(estado.combo + n, ef.comboMax, MAX_COMBO);
    estado.comboEnfriar = ef.comboEspera;
  }
  sumarLuz(estado, valorToque(estado, ef, reglas, true).mult(n));
}

export function actualizarHabilidades(estado, dt, ef, reglas, sucesos, offline = false) {
  if (!(dt > 0) || !Number.isFinite(dt)) return;
  const h = estado.habilidades;
  const activas = reglas.habilidadesActivas;
  HABILIDADES.forEach((hb, k) => {
    if (h.activa[k] > 0) {
      if (k === K_FRENESI && activas && !offline) frenesi(estado, Math.min(dt, h.activa[k]), ef, reglas);
      h.activa[k] = Math.max(0, h.activa[k] - dt);
      if (h.activa[k] === 0) sucesos.push({ tipo: 'habilidad-fin', k, id: hb.id });
    }
    if (!activas || h.carga[k] >= 1 || !hb.desbloqueada(estado)) return;
    h.carga[k] = Math.min(1, h.carga[k] + (dt / hb.recarga) * Math.max(0, ef.habilidadCarga));
    if (h.carga[k] >= 1 && !offline) sucesos.push({ tipo: 'habilidad-lista', k, id: hb.id, nombre: hb.nombre });
  });
  if (offline || !activas || !ef.autoHabilidades || !estado.autos.habilidades || !reglas.autosActivos) return;
  for (let k = 0; k < CANT_HABILIDADES; k++) {
    if (puedeUsar(estado, k, reglas)) usar(estado, k, ef, reglas, sucesos, true);
  }
}

// Cada toque a la criatura adelanta un poco la carga de las destrabadas.
export function cargarPorToque(estado, ef, reglas) {
  if (!reglas.habilidadesActivas) return;
  const h = estado.habilidades;
  HABILIDADES.forEach((hb, k) => {
    if (h.carga[k] >= 1 || !hb.desbloqueada(estado)) return;
    h.carga[k] = Math.min(1, h.carga[k] + (CARGA_POR_TOQUE / hb.recarga) * Math.max(0, ef.habilidadCarga));
  });
}

// Efectos de las activas, escalados por la potencia. La fachada la llama después de las mejoras.
export function aplicarHabilidades(ef, estado) {
  const a = estado.habilidades.activa;
  const p = Math.max(0, ef.habilidadPotencia);
  if (a[0] > 0) ef.prodMult = ef.prodMult.mult(1 + (AURA_MULT - 1) * p);
  if (a[1] > 0) ef.frenesiPorSeg = FRENESI_TOQUES * p;
  if (a[2] > 0) ef.eventoRecompensa *= 1 + (LLAMADO_MULT - 1) * p;
  if (a[3] > 0) ef.metrosMult *= 1 + (HONDURA_MULT - 1) * p;
}

export function infoHabilidades(estado, ef, reglas) {
  const h = estado.habilidades;
  const lista = HABILIDADES.map((hb, k) => {
    const desbloqueada = hb.desbloqueada(estado);
    return {
      k, id: hb.id,
      nombre: desbloqueada ? hb.nombre : '???',
      descripcion: desbloqueada ? hb.descripcion : '',
      desbloqueada,
      pista: desbloqueada ? '' : hb.pista,
      carga: h.carga[k],
      activa: h.activa[k],
      duracion: duracionHabilidad(k, ef),
      lista: puedeUsar(estado, k, reglas),
    };
  });
  return { visible: lista.some((x) => x.desbloqueada), bloqueadasPorReglas: !reglas.habilidadesActivas, lista };
}
