import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo, efectosNeutros, reglasNormales } from '../js/nucleo/estado.js';
import {
  PREFIJO_CODIGO, PREFIJOS_ACEPTADOS, LARGO_MAX_CODIGO, serializar, deserializar, validarEstado, exportarCodigo, importarCodigo,
} from '../js/nucleo/guardado.js';
import { avanzar, tocar } from '../js/nucleo/motor.js';

const MOTIVOS = [
  'El código está vacío o es demasiado largo.', 'No es un código de Hondo.', 'El código está dañado.',
  'La partida del código tiene datos inválidos.',
];

function jugado() {
  const e = estadoNuevo(1700000000000, 42);
  const ef = efectosNeutros();
  const reglas = reglasNormales();
  for (let k = 0; k < 300; k++) { tocar(e, ef, reglas, []); avanzar(e, 0.5, ef, reglas, []); }
  e.luz = D.de('1.5e1000');
  e.perlas = D.de(123);
  e.arbol = { 'autocompra': 1, 'toque-x': 3 };
  e.desbloqueos = { superficie: true };
  e.arrecife.celdas[12] = 'farol';
  e.arrecife.inventario = { farol: 2 };
  e.logros = ['primer-toque'];
  e.desafio = 'sin-hitos';
  e.potenciadores.push({ tipo: 'prod', mult: 5, restante: 12.5 });
  e.ajustes.compraCantidad = 'max';
  e.ajustes.notacion = 'cientifica';
  return e;
}

// Cada campo nuevo de la v2 con un valor que no debe pasar.
function camposMalos(base) {
  const m = (obj) => codigoDe({ ...base, ...obj });
  const g = (c) => ({ ...base.guardian, ...c });
  const enc = { id: 1, tipo: 'tocar', meta: 10, base: 0, premio: 60, avisado: false };
  const e = (lista) => ({ ...base.encargos, lista });
  const h = (c) => ({ ...base.historial, ...c });
  return [
    m({ mejoras: ['uno', 'uno'] }), m({ mejoras: ['__proto__'] }), m({ mejoras: [5] }),
    m({ mejoras: Array.from({ length: 201 }, (_, k) => `m${k}`) }),
    m({ habilidades: { carga: [0, 0, 0, 2], activa: [0, 0, 0, 0] } }),
    m({ habilidades: { carga: [0, 0, 0, 0], activa: [0, 0, 0, -1] } }),
    m({ habilidades: { carga: [0, 0, 0], activa: [0, 0, 0, 0] } }),
    m({ habilidades: { carga: [0, 0, 0, 'x'], activa: [0, 0, 0, 0] } }),
    m({ guardian: g({ escapado: -1 }) }), m({ guardian: g({ espera: 1e9 }) }), m({ guardian: g({ ultimo: 1.5 }) }),
    m({ guardian: g({ activo: { tipo: 'anguilon', zona: 10, vida: 1, vidaMax: 2, restante: 5, duracion: 10 } }) }),
    m({ encargos: e([{ ...enc, tipo: 'volar' }]) }), m({ encargos: e([{ ...enc, meta: 0 }]) }),
    m({ encargos: e([{ ...enc, premio: 1e9 }]) }), m({ encargos: e([{ ...enc, id: 0 }]) }),
    m({ encargos: e([enc, enc, enc, enc]) }), m({ encargos: { ...base.encargos, proximoId: 0 } }),
    m({ bitacora: ['a', 'a'] }), m({ bitacora: ['<img src=x>'] }), m({ secretos: ['b', 'b'] }),
    m({ secretos: Array.from({ length: 51 }, (_, k) => `s${k}`) }),
    m({ rarezas: base.rarezas.slice(1) }), m({ rarezas: base.rarezas.map((x, i) => (i === 0 ? -1 : x)) }),
    m({ historial: h({ puntos: [[1]] }) }),
    m({ historial: h({ puntos: Array.from({ length: 241 }, () => [1, 1]) }) }),
    m({ historial: h({ puntos: [[-1, 1]] }) }), m({ historial: h({ marcas: [[1, 4]] }) }),
    m({ historial: h({ paso: 0 }) }),
    m({ stats: { ...base.stats, comboMax: -1 } }), m({ stats: { ...base.stats, rarezas: 1.5 } }),
    m({ stats: { ...base.stats, ciclo1: 'x' } }),
    m({ ajustes: { ...base.ajustes, volMusica: 2 } }), m({ ajustes: { ...base.ajustes, volEfectos: -0.1 } }),
    m({ ajustes: { ...base.ajustes, texto: 4 } }), m({ ajustes: { ...base.ajustes, movimiento: 'si' } }),
    m({ autos: { ...base.autos, habilidades: 1 } }),
  ];
}

const datos = (e) => JSON.parse(serializar(e));
const codigoDe = (obj) => PREFIJO_CODIGO + Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');

test('ida y vuelta de un estado nuevo y de uno jugado', () => {
  const e = estadoNuevo(1000, 7);
  const r = deserializar(serializar(e));
  assert.equal(r.ok, true);
  assert.deepEqual(r.estado, e);
  assert.ok(r.estado.luz instanceof D);
  const j = jugado();
  j.eventos.activos.push({ id: 3, tipo: 'destello', restante: 4, duracion: 12, toques: 0, necesarios: 1, piezas: 1, x: 0.1, y: 0.5, dir: 1 });
  assert.equal(validarEstado(j).ok, true);
  const t = serializar(j);
  assert.deepEqual(JSON.parse(t).eventos.activos, []);
  assert.equal(j.eventos.activos.length, 1);
  const v = deserializar(t);
  assert.equal(v.ok, true);
  assert.equal(serializar(v.estado), t);
  assert.ok(v.estado.luz.igual(j.luz));
});

test('código de exportación: ida y vuelta, con espacios alrededor', () => {
  const j = jugado();
  const c = exportarCodigo(j);
  assert.ok(c.startsWith(PREFIJO_CODIGO));
  assert.match(c.slice(PREFIJO_CODIGO.length), /^[A-Za-z0-9_-]+$/);
  const r = importarCodigo(`  ${c}\n`);
  assert.equal(r.ok, true);
  assert.equal(serializar(r.estado), serializar(j));
});

test('S1: códigos maliciosos o rotos se rechazan sin lanzar', () => {
  const base = datos(jugado());
  const casos = [
    '', '   ', null, 42, {}, '<img src=x onerror=alert(1)>', 'HONDO1:', 'HONDO1:basura!!', 'HONDO1:a',
    'HONDO1:////', 'HONDO1:' + 'A'.repeat(LARGO_MAX_CODIGO), 'x'.repeat(500 * 1024),
    'HONDO1:' + Buffer.from('{"version":1', 'utf8').toString('base64url'),
    'HONDO1:' + Buffer.from([0xff, 0xfe, 0xfd]).toString('base64url'),
    codigoDe({ ...base, luz: '-1e3' }),
    codigoDe({ ...base, luz: 'NaN' }),
    codigoDe({ ...base, luz: '1e99999999999999999' }),
    codigoDe({ ...base, luz: 5 }),
    codigoDe({ ...base, metros: 1e999 }),
    codigoDe({ ...base, metros: -1 }),
    codigoDe({ ...base, criaturas: base.criaturas.slice(0, 11) }),
    codigoDe({ ...base, criaturas: base.criaturas.map((x, i) => (i === 0 ? 1.5 : x)) }),
    codigoDe({ ...base, zona: '3' }),
    codigoDe({ ...base, version: 99 }),
    codigoDe({ ...base, extra: 1 }),
    codigoDe((({ luz, ...resto }) => resto)(base)),
    codigoDe({ ...base, arbol: { constructor: 1 } }),
    codigoDe({ ...base, arbol: { 'Mal-Id': 1 } }),
    codigoDe({ ...base, desbloqueos: { superficie: 'si' } }),
    codigoDe({ ...base, ajustes: { ...base.ajustes, notacion: '<script>' } }),
    codigoDe({ ...base, logros: ['<img src=x onerror=alert(1)>'] }),
    codigoDe({ ...base, eventos: { ...base.eventos, activos: [{ id: 1 }] } }),
    codigoDe({ ...base, potenciadores: Array(9).fill({ tipo: 'prod', mult: 2, restante: 1 }) }),
    codigoDe({ ...base, arbol: Object.fromEntries(Array.from({ length: 201 }, (_, k) => [`n${k}`, 1])) }),
    ...camposMalos(base),
    codigoDe([1, 2, 3]),
    codigoDe('texto'),
  ];
  // __proto__ como clave propia (JSON.parse la crea así).
  const conProto = JSON.stringify(base).replace('"arbol":{', '"arbol":{"__proto__":{"x":1},');
  casos.push(PREFIJO_CODIGO + Buffer.from(conProto, 'utf8').toString('base64url'));
  casos.push(PREFIJO_CODIGO + Buffer.from(`{"__proto__":{"admin":true},${JSON.stringify(base).slice(1)}`).toString('base64url'));
  for (const c of casos) {
    const r = importarCodigo(c);
    assert.equal(r.ok, false, `debió rechazar: ${String(c).slice(0, 60)}`);
    assert.ok(MOTIVOS.includes(r.motivo), r.motivo);
    assert.equal(r.estado, undefined);
  }
  assert.equal({}.admin, undefined);
  assert.equal(importarCodigo('<img src=x onerror=alert(1)>').motivo, 'No es un código de Hondo.');
  assert.equal(importarCodigo('x'.repeat(500 * 1024)).motivo, 'El código está vacío o es demasiado largo.');
  assert.equal(importarCodigo('HONDO1:basura!!').motivo, 'El código está dañado.');
  assert.equal(importarCodigo(codigoDe({ ...base, luz: '-1e3' })).motivo, 'La partida del código tiene datos inválidos.');
});

test('S2: deserializar rechaza localStorage roto o de otro tipo', () => {
  const base = datos(jugado());
  for (const t of ['{roto', '', 'null', '[]', '"hola"', '123', undefined, JSON.stringify({ ...base, luz: 5 }),
    JSON.stringify({ ...base, stats: { ...base.stats, toques: -3 } }), 'x'.repeat(LARGO_MAX_CODIGO + 1)]) {
    const r = deserializar(t);
    assert.equal(r.ok, false);
    assert.equal(typeof r.motivo, 'string');
  }
});

test('validarEstado detecta NaN, Infinity, negativos y D falsos', () => {
  const malos = [
    (e) => { e.metros = NaN; },
    (e) => { e.tiempoPartida = Infinity; },
    (e) => { e.combo = -1; },
    (e) => { e.luz = 5; },
    (e) => { e.perlas = { m: 1, e: 2 }; },
    (e) => { e.criaturas[3] = 0.5; },
    (e) => { e.stats.toques = 1.5; },
    (e) => { e.eventos.activos = [1, 2, 3, 4]; },
    (e) => { e.autos.extra = true; },
  ];
  for (const romper of malos) {
    const e = estadoNuevo(0, 1);
    romper(e);
    const r = validarEstado(e);
    assert.equal(r.ok, false);
    assert.ok(r.campo.length > 0);
  }
  const e = estadoNuevo(0, 1);
  e.metros = NaN;
  assert.equal(validarEstado(e).campo, 'metros');
  const f = estadoNuevo(0, 1);
  f.criaturas[3] = -1;
  assert.equal(validarEstado(f).campo, 'criaturas.3');
});

test('v2: ida y vuelta con los campos nuevos y guardián activo', () => {
  const e = jugado();
  e.mejoras = ['uno', 'dos'];
  e.habilidades = { carga: [0.5, 1, 0, 0.25], activa: [0, 12, 0, 0] };
  e.encargos.lista = [{ id: 1, tipo: 'comprar', meta: 20, base: 3, premio: 90, avisado: true }];
  e.encargos.proximoId = 2;
  e.rarezas[3] = 2;
  e.bitacora = ['a-1'];
  e.secretos = ['s-1'];
  e.historial = { puntos: [[0, 0], [60, 1.5]], marcas: [[60, 1]], paso: 60, siguienteEn: 120 };
  e.guardian.activo = { tipo: 'serpiente', zona: 14, vida: 50, vidaMax: 100, restante: 20, duracion: 30 };
  assert.equal(validarEstado(e).ok, true);
  const t = serializar(e);
  const d = JSON.parse(t);
  assert.equal(d.guardian.activo, null);
  assert.equal(d.guardian.escapado, 14);
  assert.equal(e.guardian.activo.zona, 14);
  const r = deserializar(t);
  assert.equal(r.ok, true);
  assert.deepEqual(r.estado.mejoras, ['uno', 'dos']);
  assert.deepEqual(r.estado.habilidades.carga, [0.5, 1, 0, 0.25]);
  assert.equal(r.estado.guardian.escapado, 14);
});

test('v2: un guardián activo en el texto se rechaza; en memoria se acepta', () => {
  const e = jugado();
  e.guardian.activo = { tipo: 'ojo-hondo', zona: 20, vida: 1, vidaMax: 2, restante: 5, duracion: 10 };
  assert.equal(validarEstado(e).ok, true);
  assert.equal(deserializar(JSON.stringify(e)).ok, false);
  e.guardian.activo.tipo = 'dragon';
  assert.equal(validarEstado(e).ok, false);
});

test('v3: código HONDO3 y los HONDO2 y HONDO1 viejos se importan', () => {
  assert.equal(PREFIJO_CODIGO, 'HONDO3:');
  assert.deepEqual(PREFIJOS_ACEPTADOS, ['HONDO1:', 'HONDO2:', 'HONDO3:']);
  const j = jugado();
  assert.equal(importarCodigo(exportarCodigo(j)).ok, true);
  const viejo = { ...datos(j), version: 1 };
  for (const k of ['mejoras', 'habilidades', 'guardian', 'encargos', 'bitacora', 'secretos', 'rarezas', 'historial']) delete viejo[k];
  delete viejo.autos.habilidades;
  delete viejo.autos.mejoras;
  for (const k of ['comboMax', 'habilidades', 'guardianes', 'encargos', 'rarezas', 'mejorDescenso', 'mejorFondo', 'ciclo1', 'ciclo2']) delete viejo.stats[k];
  for (const k of ['musica', 'volEfectos', 'volMusica', 'contraste', 'daltonico', 'texto', 'movimiento', 'ahorro', 'ahorroSugerido']) delete viejo.ajustes[k];
  const r = importarCodigo('HONDO1:' + Buffer.from(JSON.stringify(viejo), 'utf8').toString('base64url'));
  assert.equal(r.ok, true);
  assert.equal(r.estado.version, 3);
  assert.equal(r.estado.ajustes.musica, viejo.ajustes.sonido);
});

test('v3: los campos nuevos se validan con rango', () => {
  const malos = [
    (e) => { e.ajustes.respaldoCada = 5; },
    (e) => { e.respaldo.ultimo = -1; },
    (e) => { e.respaldo.persistPedido = 'si'; },
    (e) => { e.respaldo.desde = 9e15; },
    (e) => { e.respaldo.posponer = NaN; },
    (e) => { e.respaldo.jugado = -3; },
    (e) => { e.rarezaEspera = -1; },
    (e) => { delete e.respaldo; },
  ];
  for (const rompe of malos) {
    const e = jugado();
    rompe(e);
    assert.equal(validarEstado(e).ok, false);
    assert.equal(deserializar(JSON.stringify(e)).ok, false);
  }
  const e = jugado();
  e.ajustes.respaldoCada = 0;
  assert.equal(validarEstado(e).ok, true);
});
