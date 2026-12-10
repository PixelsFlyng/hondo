// Eventos tocables: destello con reloj propio y especiales por peso.
import { D } from './num.js';
import { MAX_EVENTOS_ACTIVOS } from './estado.js';
import { azar, azarEntre, azarElegir, azarPonderado } from './azar.js';
import { formatear, formatearTiempo } from './formato.js';
import { agregarPotenciador, prodPorSegundo, sumarLuz, valorToque } from './produccion.js';

export const TIPOS_EVENTO = Object.freeze({
  destello: Object.freeze({ nombre: 'Destello', toques: 1, piezas: 1, dura: 12, peso: 0 }),
  burbuja: Object.freeze({ nombre: 'Burbuja', toques: 1, piezas: 1, dura: 10, peso: 20 }),
  cardumen: Object.freeze({ nombre: 'Cardumen', toques: 8, piezas: 8, dura: 10, peso: 15 }),
  medusa: Object.freeze({ nombre: 'Medusa errante', toques: 5, piezas: 1, dura: 8, peso: 10 }),
  corriente: Object.freeze({ nombre: 'Corriente', toques: 1, piezas: 1, dura: 15, peso: 10 }),
  ballena: Object.freeze({ nombre: 'Ballena', toques: 3, piezas: 1, dura: 15, peso: 3 }),
  dorado: Object.freeze({ nombre: 'Pez dorado', toques: 1, piezas: 1, dura: 6, peso: 1 }),
});

export const DESTELLO_MIN = 30;
export const DESTELLO_MAX = 90;
export const ESPECIAL_MIN = 60;
export const ESPECIAL_MAX = 180;
const REINTENTO = 5;                     // s, si ya hay MAX_EVENTOS_ACTIVOS

const fmt = (estado, x) => formatear(x, estado.ajustes.notacion);
const tiempo = (s) => formatearTiempo(Math.round(s));

function crearEvento(estado, tipo, ef, sucesos) {
  const t = TIPOS_EVENTO[tipo];
  const ev = estado.eventos;
  const dir = azar(estado) < 0.5 ? 1 : -1;
  const duracion = t.dura * ef.eventoDuracion;
  const evento = {
    id: ev.proximoId, tipo, restante: duracion, duracion,
    toques: 0, necesarios: t.toques, piezas: t.piezas,
    x: dir === 1 ? azarEntre(estado, 0, 0.15) : azarEntre(estado, 0.85, 1),
    y: azarEntre(estado, 0.15, 0.85),
    dir,
  };
  ev.proximoId += 1;
  ev.activos.push(evento);
  sucesos.push({ tipo: 'evento-aparece', id: evento.id, evento: tipo });
}

export function actualizarEventos(estado, dt, ef, reglas, sucesos) {
  const ev = estado.eventos;
  for (const e of ev.activos) e.restante -= dt;
  const vivos = [];
  for (const e of ev.activos) {
    if (e.restante > 0) vivos.push(e);
    else sucesos.push({ tipo: 'evento-fin', id: e.id, evento: e.tipo, atrapado: false, recompensa: null });
  }
  ev.activos = vivos;
  if (!reglas.eventosActivos) return;
  const mult = Number.isFinite(reglas.eventoFrecuenciaMult) ? reglas.eventoFrecuenciaMult : 1;
  const frec = Math.max(ef.eventoFrecuencia * mult, 1e-3);

  ev.siguienteEn = Math.max(0, ev.siguienteEn - dt);
  if (ev.siguienteEn <= 0) {
    if (ev.activos.length >= MAX_EVENTOS_ACTIVOS) ev.siguienteEn = REINTENTO;
    else {
      if (ef.eventosTipos.includes('destello')) crearEvento(estado, 'destello', ef, sucesos);
      ev.siguienteEn = Math.min(1e5, azarEntre(estado, DESTELLO_MIN, DESTELLO_MAX) / frec);
    }
  }

  ev.siguienteEspecialEn = Math.max(0, ev.siguienteEspecialEn - dt);
  if (ev.siguienteEspecialEn <= 0) {
    const tipos = ef.eventosTipos.filter((t) => t !== 'destello' && Object.hasOwn(TIPOS_EVENTO, t));
    if (ev.activos.length >= MAX_EVENTOS_ACTIVOS) ev.siguienteEspecialEn = REINTENTO;
    else {
      if (tipos.length > 0) {
        const k = azarPonderado(estado, tipos.map((t) => TIPOS_EVENTO[t].peso));
        crearEvento(estado, tipos[k], ef, sucesos);
      }
      ev.siguienteEspecialEn = Math.min(1e5, azarEntre(estado, ESPECIAL_MIN, ESPECIAL_MAX) / frec);
    }
  }
}

// Crea ya un evento: uno especial al azar entre los destrabados, o un destello si no hay especiales.
export function invocarEvento(estado, ef, sucesos) {
  if (estado.eventos.activos.length >= MAX_EVENTOS_ACTIVOS) return false;
  const tipos = ef.eventosTipos.filter((t) => t !== 'destello' && Object.hasOwn(TIPOS_EVENTO, t));
  const tipo = tipos.length > 0 ? tipos[azarPonderado(estado, tipos.map((t) => TIPOS_EVENTO[t].peso))] : 'destello';
  crearEvento(estado, tipo, ef, sucesos);
  return true;
}

// Luz de s segundos de producción, con un mínimo en toques (para el arranque).
function lote(estado, segundos, ef, reglas) {
  const porProd = prodPorSegundo(estado, ef, reglas).mult(segundos);
  const porToques = valorToque(estado, ef, reglas, false).mult(segundos / 2.4);
  return D.max(porProd, porToques).mult(ef.eventoRecompensa);
}

function darLote(estado, segundos, ef, reglas, prefijo) {
  const luz = lote(estado, segundos, ef, reglas);
  sumarLuz(estado, luz);
  return { tipo: 'lote', texto: `${prefijo}: +${fmt(estado, luz)} de luz`, luz };
}

function potenciar(estado, tipo, mult, dura, ef) {
  const m = mult * ef.eventoRecompensa;
  return { m: fmt(estado, m), s: tiempo(agregarPotenciador(estado, tipo, m, dura, ef)) };
}

function comboAlMaximo(estado, dura, ef, reglas) {
  if (reglas.comboActivo) estado.combo = ef.comboMax;
  estado.comboEnfriar = ef.comboEspera;
  return dura > 0 ? tiempo(agregarPotenciador(estado, 'combo', 1, dura, ef)) : '';
}

function premioDestello(estado, ef, reglas) {
  const cual = azarElegir(estado, ['rafaga', 'lote', 'toque', 'combo']);
  if (cual === 'rafaga') {
    const p = potenciar(estado, 'prod', 5, 30, ef);
    return { tipo: 'rafaga', texto: `Ráfaga de producción: ×${p.m} durante ${p.s}` };
  }
  if (cual === 'lote') return darLote(estado, 120, ef, reglas, 'Lote de luz');
  if (cual === 'toque') {
    const p = potenciar(estado, 'toque', 10, 30, ef);
    return { tipo: 'toque', texto: `Toque potenciado: ×${p.m} durante ${p.s}` };
  }
  return { tipo: 'combo', texto: `Combo al máximo durante ${comboAlMaximo(estado, 20, ef, reglas)}` };
}

function premio(estado, tipo, ef, reglas) {
  switch (tipo) {
    case 'destello': return premioDestello(estado, ef, reglas);
    case 'burbuja': {
      const p = potenciar(estado, 'toque', 3, 30, ef);
      comboAlMaximo(estado, 0, ef, reglas);
      return { tipo: 'toque', texto: `Burbuja: toque ×${p.m} durante ${p.s} y combo al máximo` };
    }
    case 'medusa': {
      const p = potenciar(estado, 'prod', 3, 90, ef);
      return { tipo: 'rafaga', texto: `Medusa errante: producción ×${p.m} durante ${p.s}` };
    }
    case 'corriente': {
      const p = potenciar(estado, 'prod', 2, 120, ef);
      return { tipo: 'corriente', texto: `Corriente: producción ×${p.m} durante ${p.s}` };
    }
    case 'ballena': {
      if (ef.perlasEvento.esCero()) return darLote(estado, 600, ef, reglas, 'Ballena');
      const n = ef.perlasEvento.mult(ef.eventoRecompensa);
      estado.perlas = estado.perlas.sumar(n);
      estado.perlasCiclo = estado.perlasCiclo.sumar(n);
      return { tipo: 'perlas', texto: `Ballena: +${fmt(estado, n)} perlas` };
    }
    case 'dorado': {
      if (ef.ecosEvento.esCero()) return darLote(estado, 1800, ef, reglas, 'Pez dorado');
      const n = ef.ecosEvento.mult(ef.eventoRecompensa);
      estado.ecos = estado.ecos.sumar(n);
      estado.ecosCiclo = estado.ecosCiclo.sumar(n);
      return { tipo: 'ecos', texto: `Pez dorado: +${fmt(estado, n)} ecos` };
    }
    default: return null;
  }
}

export function tocarEvento(estado, id, ef, reglas, sucesos) {
  const activos = estado.eventos.activos;
  const k = activos.findIndex((e) => e.id === id);
  if (k < 0) return { ok: false, terminado: false, recompensa: null };
  const e = activos[k];
  e.toques += 1;
  const terminado = e.toques >= e.necesarios;
  let recompensa = null;
  if (e.tipo === 'cardumen') {
    recompensa = darLote(estado, 15, ef, reglas, `Pieza del cardumen ${e.toques}/${e.piezas}`);
    if (!terminado) sucesos.push({ tipo: 'recompensa', recompensa });
  } else if (terminado) {
    recompensa = premio(estado, e.tipo, ef, reglas);
  }
  if (terminado) {
    activos.splice(k, 1);
    estado.stats.eventos += 1;
    sucesos.push({ tipo: 'evento-fin', id: e.id, evento: e.tipo, atrapado: true, recompensa });
  }
  return { ok: true, terminado, recompensa };
}

// Sin juego activo (offline): los eventos en pantalla se van sin premio.
export function cerrarEventos(estado, sucesos) {
  for (const e of estado.eventos.activos) {
    sucesos.push({ tipo: 'evento-fin', id: e.id, evento: e.tipo, atrapado: false, recompensa: null });
  }
  estado.eventos.activos = [];
}
