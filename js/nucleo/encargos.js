// Encargos: hasta 3 metas cortas de tipos distintos, escaladas al progreso. Se cobran con luz.
import { D } from './num.js';
import { MAX_ENCARGOS, TIPOS_ENCARGO, reglasNormales } from './estado.js';
import { azarEntero, azarElegir } from './azar.js';
import { formatear, formatearEntero, formatearTiempo } from './formato.js';
import { prodPorSegundo, sumarLuz, valorToque } from './produccion.js';
import { mejorasDesbloqueadas } from './mejoras.js';

// RITMO: cuándo aparecen, cuánto piden y cuánto pagan.
const COMPRAS_MIN = 10;
const SEGUNDOS_MIN = 180;
const ZONA_HABILIDADES = 3;       // la primera habilidad se destraba en esa zona
const TOPE_MEJORAS = 30;          // no se piden más mejoras que las que existen
const ESPERA_DESCARTE = 120;      // s
const PREMIO_S = { tocar: 3, comprar: 3, eventos: 8, zona: 4, habilidad: 6, mejora: 6 };
const MAX_PREMIO = 86400;

const escala = (estado) => 1 + Math.sqrt(estado.stats.tiempoJugado / 3600);
const nivelEsc = (estado) => Math.floor(escala(estado));

export function encargosDesbloqueados(estado) {
  return estado.stats.compras >= COMPRAS_MIN || estado.stats.tiempoJugado >= SEGUNDOS_MIN;
}

function hayHabilidades(estado, reglas) {
  return reglas.habilidadesActivas && Math.max(estado.stats.zonaMax, estado.zona) >= ZONA_HABILIDADES;
}
function hayMejoras(estado, reglas) {
  return reglas.mejorasActivas && mejorasDesbloqueadas(estado) && estado.mejoras.length < TOPE_MEJORAS - 3;
}

function posibles(estado, reglas) {
  return TIPOS_ENCARGO.filter((t) => {
    if (t === 'eventos') return reglas.eventosActivos;
    if (t === 'habilidad') return hayHabilidades(estado, reglas);
    if (t === 'mejora') return hayMejoras(estado, reglas);
    return true;
  });
}

// Lo que ya se hizo respecto de la meta.
function actualDe(estado, e) {
  switch (e.tipo) {
    case 'tocar': return estado.stats.toques - e.base;
    case 'comprar': return estado.stats.compras - e.base;
    case 'eventos': return estado.stats.eventos - e.base;
    case 'habilidad': return estado.stats.habilidades - e.base;
    case 'zona': return estado.zona;
    default: return estado.mejoras.length;
  }
}

// Uno que se avisó como listo queda listo aunque la zona o las mejoras se reinicien.
const estaCompleto = (estado, e) => e.avisado || actualDe(estado, e) >= e.meta;

function crear(estado, tipo, id) {
  const k = nivelEsc(estado);
  const s = estado.stats;
  let base = 0;
  let meta = 1;
  if (tipo === 'tocar') { base = s.toques; meta = 10 * azarEntero(estado, 10, 20) * k; }
  else if (tipo === 'comprar') { base = s.compras; meta = 5 * azarEntero(estado, 3, 6) * k; }
  else if (tipo === 'eventos') { base = s.eventos; meta = azarEntero(estado, 2, 4) * k; }
  else if (tipo === 'habilidad') { base = s.habilidades; meta = azarEntero(estado, 1, 2) * k; }
  else if (tipo === 'zona') { base = estado.zona; meta = base + azarEntero(estado, 3, 6) * k; }
  else { base = estado.mejoras.length; meta = base + azarEntero(estado, 1, 3); }
  const premio = Math.min(MAX_PREMIO, Math.max(1, Math.round(PREMIO_S[tipo] * (1 + 0.25 * (k - 1)))));
  return { id, tipo, meta, base, premio, avisado: false };
}

// Un tipo que no esté en la lista; si se puede, distinto de `evitar`.
function elegirTipo(estado, reglas, evitar) {
  const usados = estado.encargos.lista.map((e) => e.tipo);
  const libres = posibles(estado, reglas).filter((t) => !usados.includes(t));
  const otros = libres.filter((t) => t !== evitar);
  const lista = otros.length > 0 ? otros : libres;
  return lista.length > 0 ? azarElegir(estado, lista) : null;
}

function agregar(estado, reglas, evitar) {
  const tipo = elegirTipo(estado, reglas, evitar);
  if (tipo === null) return false;
  const enc = estado.encargos;
  enc.lista.push(crear(estado, tipo, enc.proximoId));
  enc.proximoId += 1;
  return true;
}

function completarLista(estado, reglas, evitar) {
  while (estado.encargos.lista.length < MAX_ENCARGOS && agregar(estado, reglas, evitar));
}

function luzDe(estado, e, ef, reglas) {
  const porProd = prodPorSegundo(estado, ef, reglas).mult(e.premio);
  const porToques = valorToque(estado, ef, reglas, false).mult(e.premio / 2.4);
  return D.max(porProd, porToques).mult(ef.encargoPremio);
}

const textoLuz = (estado, luz) => `+${formatear(luz, estado.ajustes.notacion)} de luz`;

function textoDe(e) {
  const cant = e.tipo === 'mejora' ? e.meta - e.base : e.meta;
  const n = formatearEntero(cant);
  const uno = cant === 1;
  switch (e.tipo) {
    case 'tocar': return uno ? 'Tocá 1 vez' : `Tocá ${n} veces`;
    case 'comprar': return uno ? 'Comprá 1 criatura' : `Comprá ${n} criaturas`;
    case 'eventos': return uno ? 'Atrapá 1 evento' : `Atrapá ${n} eventos`;
    case 'zona': return `Llegá a la zona ${formatearEntero(e.meta + 1)}`;
    case 'habilidad': return uno ? 'Usá 1 habilidad' : `Usá ${n} habilidades`;
    default: return uno ? 'Comprá 1 mejora' : `Comprá ${n} mejoras`;
  }
}

// Una vez por segundo: reajusta, completa la lista y avisa los que quedaron listos.
export function revisarEncargos(estado, ef, reglas, sucesos) {
  if (!encargosDesbloqueados(estado)) return;
  for (const e of estado.encargos.lista) {
    if (e.avisado) continue;
    const reinicio = (e.tipo === 'zona' && estado.zona < e.base) || (e.tipo === 'mejora' && estado.mejoras.length < e.base);
    if (reinicio) Object.assign(e, crear(estado, e.tipo, e.id));
  }
  // Uno sin avisar cuyo tipo ya no se puede hacer (un desafío, o la tienda todavía cerrada) se cambia por otro.
  const lista = estado.encargos.lista;
  for (let i = lista.length - 1; i >= 0; i--) {
    const e = lista[i];
    if (e.avisado || posibles(estado, reglas).includes(e.tipo)) continue;
    lista.splice(i, 1);
    const tipo = elegirTipo(estado, reglas, e.tipo);
    if (tipo !== null) lista.splice(i, 0, crear(estado, tipo, e.id));
  }
  completarLista(estado, reglas, null);
  for (const e of estado.encargos.lista) {
    if (e.avisado || actualDe(estado, e) < e.meta) continue;
    e.avisado = true;
    sucesos.push({ tipo: 'encargo-listo', id: e.id, texto: textoDe(e) });
  }
}

export function actualizarEncargos(estado, dt) {
  const enc = estado.encargos;
  if (enc.descarteEn > 0) enc.descarteEn = Math.max(0, enc.descarteEn - dt);
}

export function contarListos(estado) {
  return estado.encargos.lista.filter((e) => estaCompleto(estado, e)).length;
}

const buscar = (estado, id) => (Number.isInteger(id) ? estado.encargos.lista.findIndex((e) => e.id === id) : -1);

export function cobrarEncargo(estado, id, ef, reglas, sucesos) {
  const k = buscar(estado, id);
  if (k < 0) return { ok: false, motivo: 'Ese encargo ya no está.' };
  const e = estado.encargos.lista[k];
  if (!estaCompleto(estado, e)) return { ok: false, motivo: 'Todavía no está listo.' };
  const luz = luzDe(estado, e, ef, reglas);
  sumarLuz(estado, luz);
  estado.stats.encargos += 1;
  estado.encargos.lista.splice(k, 1);
  completarLista(estado, reglas, e.tipo);
  const premio = textoLuz(estado, luz);
  sucesos.push({ tipo: 'encargo-cobrado', id: e.id, premio });
  return { ok: true, premio };
}

export function descartarEncargo(estado, id, reglas = reglasNormales()) {
  const k = buscar(estado, id);
  if (k < 0) return { ok: false, motivo: 'Ese encargo ya no está.' };
  const enc = estado.encargos;
  if (enc.descarteEn > 0) return { ok: false, motivo: `Podés descartar otro en ${formatearTiempo(enc.descarteEn)}.` };
  const [e] = enc.lista.splice(k, 1);
  enc.descarteEn = ESPERA_DESCARTE;
  completarLista(estado, reglas, e.tipo);
  return { ok: true };
}

export function infoEncargos(estado, ef, reglas) {
  const enc = estado.encargos;
  const visible = encargosDesbloqueados(estado);
  return {
    visible,
    puedeDescartar: enc.descarteEn === 0 && enc.lista.length > 0,
    descarteEn: enc.descarteEn,
    lista: visible ? enc.lista.map((e) => {
      const completo = estaCompleto(estado, e);
      const actual = completo ? e.meta : Math.max(0, actualDe(estado, e));
      return {
        id: e.id, tipo: e.tipo, texto: textoDe(e), actual, meta: e.meta,
        progreso: Math.min(1, actual / e.meta), completo, premio: textoLuz(estado, luzDe(estado, e, ef, reglas)),
      };
    }) : [],
  };
}
