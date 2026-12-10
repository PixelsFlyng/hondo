import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoNuevo } from '../js/nucleo/estado.js';
import {
  DIA_MS, MIN_JUGADO, MIN_PROGRESO, infoRespaldo, iniciarRespaldo, marcarPersistencia, marcarRespaldo, posponerRespaldo,
} from '../js/nucleo/respaldo.js';
import { crearJuego } from '../js/nucleo/juego.js';

const T0 = 1e12;
// Un estado en el que corresponde avisar: 8 días desde el inicio, 40 min jugados.
function listo() {
  const e = estadoNuevo(T0, 1);
  e.stats.tiempoJugado = 2400;
  return e;
}
const ahora = T0 + 8 * DIA_MS;

test('avisa cuando se cumplen todas las condiciones', () => {
  const r = infoRespaldo(listo(), ahora);
  assert.equal(r.avisar, true);
  assert.equal(r.dias, 8);
  assert.equal(r.cada, 7);
  assert.equal(r.ultimo, 0);
  assert.equal(r.persistPedido, false);
});

test('cada condición por separado la apaga', () => {
  const casos = {
    'nunca': (e) => { e.ajustes.respaldoCada = 0; },
    'sin referencia': (e) => { e.respaldo.desde = 0; },
    'todavía no pasó el plazo': (e) => { e.respaldo.desde = ahora - 6 * DIA_MS; },
    'pospuesto': (e) => { e.respaldo.posponer = ahora + 1; },
    'primera media hora': (e) => { e.stats.tiempoJugado = MIN_JUGADO - 1; },
    'sin progreso desde el último': (e) => { e.respaldo.jugado = e.stats.tiempoJugado - MIN_PROGRESO + 1; },
    'guardián activo': (e) => { e.guardian.activo = { tipo: 'ojo-hondo', zona: 1 }; },
  };
  for (const [nombre, f] of Object.entries(casos)) {
    const e = listo();
    f(e);
    assert.equal(infoRespaldo(e, ahora).avisar, false, nombre);
  }
});

test('los límites exactos cuentan: justo el plazo y justo los mínimos avisan', () => {
  const e = listo();
  e.stats.tiempoJugado = MIN_JUGADO;
  assert.equal(infoRespaldo(e, T0 + 7 * DIA_MS).avisar, true);
  assert.equal(infoRespaldo(e, T0 + 7 * DIA_MS - 1).avisar, false);
  e.respaldo.posponer = T0 + 7 * DIA_MS;
  assert.equal(infoRespaldo(e, T0 + 7 * DIA_MS).avisar, true);
  e.respaldo.jugado = MIN_JUGADO - MIN_PROGRESO;
  assert.equal(infoRespaldo(e, T0 + 7 * DIA_MS).avisar, true);
});

test('con un último respaldo, cuenta desde ahí y "nunca hubo" se distingue', () => {
  const e = listo();
  marcarRespaldo(e, T0 + 2 * DIA_MS);
  const r = infoRespaldo(e, ahora);
  assert.equal(r.ultimo, T0 + 2 * DIA_MS);
  assert.equal(r.dias, 6);
  assert.equal(r.avisar, false);
  assert.equal(e.respaldo.jugado, 2400);
});

test('un reloj que vuelve atrás no avisa ni da días negativos', () => {
  const e = listo();
  e.respaldo.ultimo = ahora + DIA_MS;
  const r = infoRespaldo(e, ahora);
  assert.equal(r.avisar, false);
  assert.equal(r.dias, 0);
});

test('un ahoraMs inválido se ignora en todas las funciones', () => {
  for (const malo of [NaN, Infinity, -1, '5', null, undefined]) {
    const e = listo();
    const antes = JSON.stringify(e.respaldo);
    iniciarRespaldo(e, malo);
    marcarRespaldo(e, malo);
    posponerRespaldo(e, malo);
    assert.equal(JSON.stringify(e.respaldo), antes);
    assert.equal(infoRespaldo(e, malo).avisar, false);
  }
});

test('iniciarRespaldo es idempotente y solo fija si no hay nada', () => {
  const e = estadoNuevo(T0, 1);
  e.respaldo.desde = 0;
  iniciarRespaldo(e, 500);
  iniciarRespaldo(e, 900);
  assert.equal(e.respaldo.desde, 500);
  const f = estadoNuevo(T0, 1);
  f.respaldo.desde = 0;
  f.respaldo.ultimo = 40;
  iniciarRespaldo(f, 500);
  assert.equal(f.respaldo.desde, 0);
});

test('posponer calla 3 días y marcar lo limpia', () => {
  const e = listo();
  posponerRespaldo(e, ahora);
  assert.equal(e.respaldo.posponer, ahora + 3 * DIA_MS);
  assert.equal(infoRespaldo(e, ahora + 3 * DIA_MS - 1).avisar, false);
  assert.equal(infoRespaldo(e, ahora + 3 * DIA_MS).avisar, true);
  marcarRespaldo(e, ahora);
  assert.equal(e.respaldo.posponer, 0);
});

test('marcarPersistencia y la fachada', () => {
  const e = estadoNuevo(T0, 1);
  e.respaldo.desde = 0;
  const j = crearJuego(e, { ahora: () => 0 });
  assert.equal(j.infoRespaldo(T0).persistPedido, false);
  j.marcarPersistencia();
  assert.equal(j.infoRespaldo(T0).persistPedido, true);
  j.iniciarRespaldo(T0);
  assert.equal(j.estado.respaldo.desde, T0);
  j.posponerRespaldo(T0);
  assert.equal(j.estado.respaldo.posponer, T0 + 3 * DIA_MS);
  j.marcarRespaldo(T0 + 1);
  assert.equal(j.estado.respaldo.ultimo, T0 + 1);
  assert.equal(j.fijarAjuste('respaldoCada', 14).ok, true);
  assert.equal(j.fijarAjuste('respaldoCada', 5).ok, false);
  assert.equal(marcarPersistencia.length, 1);
});
