// Guardado: serializar, validar campo por campo (lista de permitidos) y códigos de exportación.
import { D } from './num.js';
import {
  CANT_CRIATURAS, CANT_HABILIDADES, CANTIDADES_COMPRA, MAX_ENCARGOS, MAX_EVENTOS_ACTIVOS, MAX_POTENCIADORES,
  MAX_PUNTOS, MODOS_AUTO, NOTACIONES, TAM_ARRECIFE, TAMANOS_TEXTO, TIPOS_ENCARGO, TIPOS_GUARDIAN,
  RESPALDO_CADA, TIPOS_POTENCIADOR, VERSION_GUARDADO,
} from './estado.js';
import { TIPOS_EVENTO } from './eventos.js';
import { migrar } from './migracion.js';

export const PREFIJO_CODIGO = 'HONDO3:';
export const PREFIJOS_ACEPTADOS = ['HONDO1:', 'HONDO2:', 'HONDO3:'];
export const LARGO_MAX_CODIGO = 400000;

const MAX_CLAVES_MAPA = 200;
const CONTADOR = 1e15;
const RE_ID = /^[a-z][a-z0-9-]{0,31}$/;
const RE_BASE64URL = /^[A-Za-z0-9_-]+$/;
const PROHIBIDOS = new Set(['constructor', 'prototype', '__proto__']);

const M_DANADA = 'La partida está dañada.';
const M_DATOS = 'La partida tiene datos inválidos.';
const M_VERSION = 'La partida es de una versión que no se reconoce.';

class Invalido extends Error {
  constructor() {
    super('invalido');
    this.ruta = '';
  }
}
const falla = () => { throw new Invalido(); };

// Cada validador recibe (valor, modo) y devuelve una copia limpia; si no valida, lanza Invalido.
// modo 'texto': lo que viene de JSON (los D como texto canónico); 'memoria': un estado vivo.
const num = (min, max) => (v) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : falla());
const ent = (min, max) => (v) => (Number.isInteger(v) && v >= min && v <= max ? v : falla());
const bool = (v) => (typeof v === 'boolean' ? v : falla());
const uno = (lista) => (v) => (lista.includes(v) ? v : falla());
const esId = (v) => typeof v === 'string' && RE_ID.test(v) && !PROHIBIDOS.has(v);
const id = (v) => (esId(v) ? v : falla());
const nulo = (f) => (v, modo) => (v === null ? null : f(v, modo));

function dec(v, modo) {
  if (modo === 'texto') return (typeof v === 'string' && D.desdeTexto(v)) || falla();
  const ok = v instanceof D && Number.isInteger(v.e) && Math.abs(v.e) <= 1e15
    && (v.m === 0 ? v.e === 0 : v.m >= 1 && v.m < 10);
  return ok ? v : falla();
}

function esObjeto(v) {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
  const p = Object.getPrototypeOf(v);
  return p === Object.prototype || p === null;
}

function conRuta(clave, fn) {
  try {
    return fn();
  } catch (e) {
    if (e instanceof Invalido) e.ruta = e.ruta ? `${clave}.${e.ruta}` : String(clave);
    throw e;
  }
}

const arr = (min, max, f) => (v, modo) => {
  if (!Array.isArray(v) || v.length < min || v.length > max) falla();
  return v.map((x, k) => conRuta(k, () => f(x, modo)));
};
const fijo = (largo, f) => arr(largo, largo, f);
const sinRepetidos = (f) => (v, modo) => {
  const r = f(v, modo);
  if (new Set(r).size !== r.length) falla();
  return r;
};
// Lista de largo fijo con un validador por posición.
const tupla = (...fs) => (v, modo) => {
  if (!Array.isArray(v) || v.length !== fs.length) falla();
  return v.map((x, k) => conRuta(k, () => fs[k](x, modo)));
};

const obj = (campos) => {
  const claves = Object.keys(campos);
  return (v, modo) => {
    if (!esObjeto(v) || Object.keys(v).length !== claves.length) falla();
    const r = {};
    for (const k of claves) {
      if (!Object.hasOwn(v, k)) falla();
      r[k] = conRuta(k, () => campos[k](v[k], modo));
    }
    return r;
  };
};

const mapa = (f) => (v, modo) => {
  if (!esObjeto(v)) falla();
  const claves = Object.keys(v);
  if (claves.length > MAX_CLAVES_MAPA) falla();
  const r = {};
  for (const k of claves) {
    if (!esId(k)) falla();
    r[k] = conRuta(k, () => f(v[k], modo));
  }
  return r;
};

const EVENTO = obj({
  id: ent(1, Number.MAX_SAFE_INTEGER), tipo: uno(Object.keys(TIPOS_EVENTO)),
  restante: num(0, 1e5), duracion: num(0, 1e5), toques: ent(0, 1e4), necesarios: ent(1, 1e4),
  piezas: ent(1, 1e4), x: num(0, 1), y: num(0, 1), dir: uno([1, -1]),
});

const GUARDIAN = obj({
  tipo: uno(TIPOS_GUARDIAN), zona: ent(1, 1e9), vida: num(0, 1e15), vidaMax: num(Number.MIN_VALUE, 1e15),
  restante: num(0, 600), duracion: num(1, 600),
});

const ENCARGO = obj({
  id: ent(1, Number.MAX_SAFE_INTEGER), tipo: uno(TIPOS_ENCARGO), meta: num(1, 1e15), base: num(0, 1e15),
  premio: num(1, 86400), avisado: bool,
});

const ESTADO = obj({
  version: uno([VERSION_GUARDADO]),
  creadoEn: num(0, 8.64e15),
  guardadoEn: num(0, 8.64e15),
  azar: ent(1, 4294967295),
  luz: dec,
  luzPartida: dec,
  criaturas: fijo(CANT_CRIATURAS, ent(0, 1e9)),
  metros: num(0, 1e15),
  zona: ent(0, 1e9),
  tiempoPartida: num(0, 1e11),
  combo: num(0, 1e6),
  comboEnfriar: num(0, 1e6),
  potenciadores: arr(0, MAX_POTENCIADORES, obj({
    tipo: uno(TIPOS_POTENCIADOR), mult: num(1, 1e6), restante: num(0, 86400),
  })),
  eventos: obj({
    siguienteEn: num(0, 1e5),
    siguienteEspecialEn: num(0, 1e5),
    proximoId: ent(1, Number.MAX_SAFE_INTEGER),
    // En el guardado van siempre vacíos; en memoria, los que están en pantalla.
    activos: (v, modo) => (modo === 'texto' ? fijo(0, EVENTO)(v, modo) : arr(0, MAX_EVENTOS_ACTIVOS, EVENTO)(v, modo)),
  }),
  acumAuto: num(0, 1e6),
  perlas: dec,
  perlasCiclo: dec,
  emersionesCiclo: ent(0, CONTADOR),
  arbol: mapa(ent(0, 1e7)),
  autos: obj({
    compra: bool, toque: bool, arbol: bool,
    emerger: bool, emergerModo: uno(MODOS_AUTO), emergerValor: num(0, 1e9),
    descender: bool, descenderModo: uno(MODOS_AUTO), descenderValor: num(0, 1e9),
    habilidades: bool, mejoras: bool,
  }),
  mejoras: sinRepetidos(arr(0, 200, id)),
  habilidades: obj({ carga: fijo(CANT_HABILIDADES, num(0, 1)), activa: fijo(CANT_HABILIDADES, num(0, 3600)) }),
  guardian: obj({
    // En el guardado nunca hay uno activo (serializar lo pasa a `escapado`); en memoria, puede haberlo.
    activo: (v, modo) => (modo === 'texto' ? (v === null ? null : falla()) : nulo(GUARDIAN)(v, modo)),
    escapado: ent(0, 1e9), vencidoMax: ent(0, 1e9), ultimo: ent(0, 1e9), espera: num(0, 1e5),
  }),
  encargos: obj({
    lista: arr(0, MAX_ENCARGOS, ENCARGO), proximoId: ent(1, Number.MAX_SAFE_INTEGER), descarteEn: num(0, 1e5),
  }),
  bitacora: sinRepetidos(arr(0, 400, id)),
  secretos: sinRepetidos(arr(0, 50, id)),
  rarezas: fijo(CANT_CRIATURAS, ent(0, 1e9)),
  rarezaEspera: num(0, CONTADOR),
  respaldo: obj({
    ultimo: num(0, 8.64e15), desde: num(0, 8.64e15), posponer: num(0, 8.64e15),
    jugado: num(0, CONTADOR), persistPedido: bool,
  }),
  historial: obj({
    puntos: arr(0, MAX_PUNTOS, tupla(num(0, CONTADOR), num(0, 1e16))),
    marcas: arr(0, MAX_PUNTOS, tupla(num(0, CONTADOR), ent(1, 3))),
    paso: num(1, 1e9),
    siguienteEn: num(0, CONTADOR),
  }),
  desafio: nulo(id),
  desafiosHechos: mapa(ent(0, 1e7)),
  ecos: dec,
  ecosCiclo: dec,
  descensosCiclo: ent(0, CONTADOR),
  abismo: mapa(ent(0, 1e7)),
  arrecife: obj({ celdas: fijo(TAM_ARRECIFE, nulo(id)), inventario: mapa(ent(0, 1e9)) }),
  fragmentos: dec,
  fondos: ent(0, CONTADOR),
  presion: obj({ elegida: ent(0, 1e6), actual: ent(0, 1e6), maxima: ent(0, 1e6) }),
  leviatan: ent(0, 1e7),
  logros: arr(0, 500, id),
  desbloqueos: mapa(uno([true])),
  pistas: arr(0, 200, id),
  stats: obj({
    tiempoJugado: num(0, CONTADOR), toques: ent(0, CONTADOR), compras: ent(0, CONTADOR),
    eventos: ent(0, CONTADOR), emersiones: ent(0, CONTADOR), descensos: ent(0, CONTADOR),
    fondos: ent(0, CONTADOR), mejorEmerger: num(0, CONTADOR), luzTotal: dec, zonaMax: ent(0, 1e9),
    comboMax: num(0, 1e6), habilidades: ent(0, CONTADOR), guardianes: ent(0, CONTADOR),
    encargos: ent(0, CONTADOR), rarezas: ent(0, CONTADOR),
    mejorDescenso: num(0, CONTADOR), mejorFondo: num(0, CONTADOR), ciclo1: num(0, CONTADOR), ciclo2: num(0, CONTADOR),
  }),
  ajustes: obj({
    sonido: bool, vibracion: bool, notacion: uno(NOTACIONES), compraCantidad: uno(CANTIDADES_COMPRA),
    musica: bool, volEfectos: num(0, 1), volMusica: num(0, 1), contraste: bool, daltonico: bool,
    texto: uno(TAMANOS_TEXTO), movimiento: bool, ahorro: bool, ahorroSugerido: bool, respaldoCada: uno(RESPALDO_CADA),
  }),
});

export function serializar(estado) {
  const g = estado.guardian;
  // Un guardián en pantalla no se guarda: su zona queda como escapado para poder reintentarlo.
  const guardian = g && g.activo ? { ...g, activo: null, escapado: g.activo.zona } : g;
  return JSON.stringify({ ...estado, guardian, eventos: { ...estado.eventos, activos: [] } });
}

// error: 'json' (texto roto) o 'datos' (no valida).
function leer(texto) {
  if (typeof texto !== 'string' || texto.length === 0 || texto.length > LARGO_MAX_CODIGO) {
    return { ok: false, error: 'json', motivo: M_DANADA };
  }
  let datos;
  try {
    datos = JSON.parse(texto);
  } catch {
    return { ok: false, error: 'json', motivo: M_DANADA };
  }
  if (!esObjeto(datos)) return { ok: false, error: 'datos', motivo: M_DATOS };
  const migrado = migrar(datos);
  if (migrado === null) return { ok: false, error: 'datos', motivo: M_VERSION };
  try {
    return { ok: true, estado: ESTADO(migrado, 'texto') };
  } catch (e) {
    if (e instanceof Invalido) return { ok: false, error: 'datos', motivo: M_DATOS };
    throw e;
  }
}

export function deserializar(texto) {
  const r = leer(texto);
  return r.ok ? { ok: true, estado: r.estado } : { ok: false, motivo: r.motivo };
}

// Sobre un estado en memoria. `campo` dice dónde falló (para tests y simulación).
export function validarEstado(estado) {
  try {
    ESTADO(estado, 'memoria');
    return { ok: true };
  } catch (e) {
    if (e instanceof Invalido) return { ok: false, motivo: M_DATOS, campo: e.ruta };
    throw e;
  }
}

function aBase64url(bytes) {
  let bin = '';
  for (let k = 0; k < bytes.length; k += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(k, k + 0x8000));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64url(texto) {
  const b64 = texto.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
  return bytes;
}

export function exportarCodigo(estado) {
  return PREFIJO_CODIGO + aBase64url(new TextEncoder().encode(serializar(estado)));
}

export function importarCodigo(codigo) {
  if (typeof codigo !== 'string' || codigo.length > LARGO_MAX_CODIGO || codigo.trim() === '') {
    return { ok: false, motivo: 'El código está vacío o es demasiado largo.' };
  }
  const c = codigo.trim();
  const prefijo = PREFIJOS_ACEPTADOS.find((p) => c.startsWith(p));
  if (!prefijo) return { ok: false, motivo: 'No es un código de Hondo.' };
  const cuerpo = c.slice(prefijo.length);
  const danado = { ok: false, motivo: 'El código está dañado.' };
  if (!RE_BASE64URL.test(cuerpo) || cuerpo.length % 4 === 1) return danado;
  let texto;
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(deBase64url(cuerpo));
  } catch {
    return danado;
  }
  const r = leer(texto);
  if (r.ok) return { ok: true, estado: r.estado };
  return r.error === 'json' ? danado : { ok: false, motivo: 'La partida del código tiene datos inválidos.' };
}
