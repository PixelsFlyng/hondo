import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { PESTANAS, estadoNuevo } from '../js/nucleo/estado.js';
import { metrosDeZona } from '../js/nucleo/zonas.js';
import { crearJuego } from '../js/nucleo/juego.js';
import { ZONA_EMERGER } from '../js/nucleo/emerger.js';

const juegoDe = (e = estadoNuevo(0, 1)) => crearJuego(e, { ahora: () => 123 });

test('aplicarAusencia: negativo o roto cuenta 0 y lo enorme llega al tope', () => {
  const j = juegoDe();
  for (const s of [-5, NaN, Infinity, -Infinity, 'x', undefined]) {
    const r = j.aplicarAusencia(s);
    assert.equal(r.segundos, 0);
    assert.ok(r.luz.esCero());
  }
  const e = estadoNuevo(0, 1);
  e.criaturas[0] = 10;
  const r = juegoDe(e).aplicarAusencia(1e9);
  assert.equal(r.tope, 8 * 3600);
  assert.equal(r.segundos, 8 * 3600);
  assert.equal(r.segundosReales, 1e9);
  assert.ok(r.luz.mayor(0));
  for (const k of ['metros', 'zonas', 'compras', 'emersiones', 'logros']) assert.ok(Number.isFinite(r[k]), k);
});

test('importar algo inválido no cambia nada; uno válido reemplaza y avisa', () => {
  const e = estadoNuevo(0, 1);
  e.perlas = D.de(9);
  const j = juegoDe(e);
  const antes = j.serializar();
  let reemplazos = 0;
  j.on('estado-reemplazado', () => reemplazos++);
  for (const c of ['', 'basura', '<img src=x onerror=alert(1)>', 'HONDO1:%%%', 'HONDO1:' + 'A'.repeat(500000)]) {
    const r = j.importar(c);
    assert.equal(r.ok, false);
    assert.equal(typeof r.motivo, 'string');
  }
  assert.equal(j.serializar(), antes);
  assert.equal(j.estado, e);
  assert.equal(reemplazos, 0);
  const codigo = j.exportar();
  j.reiniciarTodo();
  assert.ok(j.estado.perlas.esCero());
  assert.equal(j.estado.creadoEn, 123);
  assert.equal(j.importar(codigo).ok, true);
  assert.ok(j.estado.perlas.igual(9));
  assert.equal(reemplazos, 2);
});

test('reiniciarTodo conserva los ajustes', () => {
  const j = juegoDe();
  j.fijarAjuste('sonido', false);
  j.fijarAjuste('notacion', 'cientifica');
  j.reiniciarTodo();
  assert.equal(j.estado.ajustes.sonido, false);
  assert.equal(j.estado.ajustes.notacion, 'cientifica');
});

test('fijarAjuste y fijarAuto validan lo que llega', () => {
  const j = juegoDe();
  assert.equal(j.fijarAjuste('sonido', 'si').ok, false);
  assert.equal(j.fijarAjuste('__proto__', true).ok, false);
  assert.equal(j.fijarAjuste('compraCantidad', 'max').ok, true);
  assert.equal(j.fijarAjuste('compraCantidad', 7).ok, false);
  assert.equal(j.fijarAuto('compra', true).ok, false);              // no desbloqueado
  j.estado.abismo['auto-emerger'] = 1;
  assert.equal(j.fijarAuto('emerger', true, { modo: 'tiempo', numero: 1e12 }).ok, true);
  assert.equal(j.estado.autos.emergerModo, 'tiempo');
  assert.ok(j.estado.autos.emergerValor <= 1e6);
  assert.equal(j.fijarAuto('emerger', true, { modo: 'otro', numero: 5 }).ok, false);
  assert.equal(j.fijarAuto('emerger', true, { modo: 'tiempo', numero: NaN }).ok, false);
  const a = j.infoAutos().find((x) => x.clave === 'emerger');
  assert.equal(a.desbloqueado, true);
  assert.equal(a.activo, true);
  assert.equal(a.valor.modo, 'tiempo');
});

test('proximoObjetivo nunca es null y el progreso queda en [0, 1]', () => {
  const casos = [estadoNuevo(0, 1)];
  const a = estadoNuevo(0, 1);
  a.criaturas = [18, 9, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  a.zona = 3;
  a.metros = metrosDeZona(3) + 1;
  casos.push(a);
  const b = estadoNuevo(0, 1);
  b.stats.emersiones = 5;
  b.desafio = 'calma';
  casos.push(b);
  const c = estadoNuevo(0, 1);
  c.stats.emersiones = 50;
  c.stats.descensos = 2;
  c.zona = 1e6;
  c.metros = 1e15;
  c.criaturas = new Array(12).fill(1e9);
  casos.push(c);
  for (const e of casos) {
    const o = juegoDe(e).proximoObjetivo();
    assert.ok(o && typeof o.texto === 'string' && o.texto.length > 0);
    assert.ok(o.progreso >= 0 && o.progreso <= 1, o.texto);
  }
});

test('pestañas: siempre las fijas, cada capa ??? cuando se ve la anterior', () => {
  const e = estadoNuevo(0, 1);
  const j = juegoDe(e);
  const estados = () => Object.fromEntries(j.infoPestanas().map((p) => [p.id, p.estado]));
  assert.deepEqual(j.infoPestanas().map((p) => p.id), PESTANAS);
  assert.deepEqual(estados(), {
    criaturas: 'visible', superficie: 'bloqueada', desafios: 'oculta', abismo: 'oculta',
    fosa: 'oculta', logros: 'visible', ajustes: 'visible',
  });
  assert.ok(j.infoPestanas().find((p) => p.id === 'superficie').pista.length > 0);
  e.stats.emersiones = 1;
  assert.equal(estados().superficie, 'visible');
  assert.equal(estados().desafios, 'bloqueada');
  e.stats.emersiones = 3;
  assert.equal(estados().abismo, 'bloqueada');
  e.stats.descensos = 1;
  assert.equal(estados().fosa, 'bloqueada');
  assert.equal(j.infoHud().ecos instanceof D, true);
  assert.equal(j.infoHud().fragmentos, null);
});

test('los desbloqueos salen una sola vez y un oyente que falla no corta a los demás', () => {
  const e = estadoNuevo(0, 1);
  e.zona = ZONA_EMERGER;
  e.metros = metrosDeZona(ZONA_EMERGER);
  const j = juegoDe(e);
  const vistos = [];
  const error = console.error;
  console.error = () => {};
  try {
    j.on('*', () => { throw new Error('falla'); });
    j.on('desbloqueo', (s) => vistos.push(s.clave));
    j.avanzar(1);
    j.avanzar(1);
  } finally {
    console.error = error;
  }
  assert.deepEqual(vistos, ['superficie']);
  assert.equal(e.desbloqueos.superficie, true);
});

test('avanzar ignora dt inválido y parte los pasos largos', () => {
  const e = estadoNuevo(0, 1);
  e.criaturas[0] = 5;
  const j = juegoDe(e);
  for (const dt of [0, -1, NaN, Infinity, 'x']) j.avanzar(dt);
  assert.equal(e.stats.tiempoJugado, 0);
  j.avanzar(2.5);
  assert.ok(Math.abs(e.stats.tiempoJugado - 2.5) < 1e-9);
  assert.ok(e.luz.mayor(0));
  e.stats.toques = 5000;                   // logros nuevos a mitad de un paso largo
  j.avanzar(5);
  assert.ok(e.logros.includes('toques-1000'));
  assert.ok(Math.abs(e.stats.tiempoJugado - 7.5) < 1e-9);
});
