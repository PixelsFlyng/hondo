import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { migrar } from '../js/nucleo/migracion.js';
import { deserializar, importarCodigo, serializar } from '../js/nucleo/guardado.js';

const leer = (n) => readFileSync(new URL(`./datos/${n}`, import.meta.url), 'utf8');
const V1 = leer('partida-v1.json');
const CODIGO = leer('codigo-v1.txt');

test('la partida v1 migra sin perder nada', () => {
  const r = deserializar(V1);
  assert.equal(r.ok, true);
  assert.equal(r.estado.version, 3);
  const a = JSON.parse(V1);
  const b = JSON.parse(serializar(r.estado));
  for (const k of Object.keys(a)) {
    if (k === 'version') continue;
    if (['autos', 'stats', 'ajustes'].includes(k)) {
      for (const c of Object.keys(a[k])) assert.deepEqual(b[k][c], a[k][c], `${k}.${c}`);
    } else {
      assert.deepEqual(b[k], a[k], k);
    }
  }
  assert.ok(Object.keys(r.estado.arbol).length > 0 && Object.keys(r.estado.abismo).length > 0);
  assert.ok(r.estado.perlas.mayor(0));
  assert.equal(r.estado.ajustes.musica, a.ajustes.sonido);
  assert.deepEqual(r.estado.mejoras, []);
  assert.deepEqual(r.estado.habilidades.carga, [0, 0, 0, 0]);
  assert.equal(r.estado.autos.habilidades, false);
  assert.equal(r.estado.stats.comboMax, 0);
  assert.equal(r.estado.guardian.activo, null);
  assert.equal(r.estado.historial.paso, 60);
});

test('el código HONDO1 de la v1 se importa igual', () => {
  assert.ok(CODIGO.trim().startsWith('HONDO1:'));
  const r = importarCodigo(CODIGO);
  assert.equal(r.ok, true);
  assert.equal(r.estado.version, 3);
  assert.equal(serializar(r.estado), serializar(deserializar(V1).estado));
});

test('la migración no cambia lo que recibe', () => {
  const d = JSON.parse(V1);
  const copia = JSON.stringify(d);
  migrar(d);
  assert.equal(JSON.stringify(d), copia);
});

test('versión desconocida o datos que no son un objeto dan null', () => {
  assert.equal(migrar({ ...JSON.parse(V1), version: 99 }), null);
  assert.equal(migrar({ ...JSON.parse(V1), version: 0 }), null);
  assert.equal(migrar(null), null);
  assert.equal(migrar([1]), null);
  const r = deserializar(JSON.stringify({ ...JSON.parse(V1), version: 99 }));
  assert.equal(r.ok, false);
  assert.equal(r.motivo, 'La partida es de una versión que no se reconoce.');
});

test('un campo raro en la v1 no se arregla: la validación lo rechaza', () => {
  const casos = [
    (d) => { d.stats.toques = -1; },
    (d) => { d.ajustes.sonido = 'si'; },
    (d) => { d.extra = 1; },
    (d) => { d.autos = 5; },
    (d) => { d.ajustes.texto = 9; },
    (d) => { d.mejoras = ['a', 'a']; },
    (d) => { d.stats.comboMax = -3; },
    (d) => { delete d.luz; },
  ];
  for (const romper of casos) {
    const d = JSON.parse(V1);
    romper(d);
    assert.equal(deserializar(JSON.stringify(d)).ok, false);
  }
});

const V2 = leer('partida-v2.json');
const CODIGO_V2 = leer('codigo-v2.txt');

test('la partida v2 migra a v3 sin perder nada', () => {
  const a = JSON.parse(V2);
  assert.equal(a.version, 2);
  const r = deserializar(V2);
  assert.equal(r.ok, true);
  assert.equal(r.estado.version, 3);
  const b = JSON.parse(serializar(r.estado));
  for (const k of Object.keys(a)) {
    if (k === 'version') continue;
    if (k === 'ajustes') {
      for (const c of Object.keys(a[k])) assert.deepEqual(b[k][c], a[k][c], `${k}.${c}`);
    } else {
      assert.deepEqual(b[k], a[k], k);
    }
  }
  assert.deepEqual(b.respaldo, { ultimo: 0, desde: 0, posponer: 0, jugado: 0, persistPedido: false });
  assert.equal(b.ajustes.respaldoCada, 7);
  assert.equal(b.rarezaEspera, 0);
  assert.ok(r.estado.stats.tiempoJugado > 0 && r.estado.logros.length > 0);
});

test('el código HONDO2 de la v2 se importa igual', () => {
  assert.ok(CODIGO_V2.trim().startsWith('HONDO2:'));
  const r = importarCodigo(CODIGO_V2);
  assert.equal(r.ok, true);
  assert.equal(r.estado.version, 3);
  assert.equal(serializar(r.estado), serializar(deserializar(V2).estado));
});

test('v1 migra en cadena a v3 y la v3 pasa tal cual', () => {
  const m = migrar(JSON.parse(V1));
  assert.equal(m.version, 3);
  assert.equal(m.respaldo.desde, 0);
  assert.equal(m.ajustes.respaldoCada, 7);
  const v3 = migrar(JSON.parse(V2));
  assert.equal(migrar(v3), v3);
  assert.equal(migrar({ ...v3, version: 4 }), null);
});

test('la migración v2 no cambia lo que recibe y no arregla campos raros', () => {
  const d = JSON.parse(V2);
  const copia = JSON.stringify(d);
  migrar(d);
  assert.equal(JSON.stringify(d), copia);
  for (const romper of [(x) => { x.stats.toques = -1; }, (x) => { x.ajustes = 5; }, (x) => { x.respaldo = { ultimo: 0 }; }]) {
    const e = JSON.parse(V2);
    romper(e);
    assert.equal(deserializar(JSON.stringify(e)).ok, false);
  }
});
