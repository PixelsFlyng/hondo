import test from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo } from '../js/nucleo/estado.js';
import { LOGROS, CATEGORIAS, BONO_POR_LOGRO, revisarLogros, bonoLogros } from '../js/nucleo/logros.js';

// Ids de la v1: no se pierden nunca (las partidas guardadas los tienen).
const IDS_V1 = [
  'primer-toque', 'toques-100', 'toques-1000', 'toques-10000', 'primera-compra', 'compras-100', 'compras-1000',
  'mismas-10', 'mismas-50', 'mismas-100', 'mismas-250', 'mismas-1000', 'todas-1', 'todas-10', 'todas-100',
  'zona-5', 'zona-10', 'zona-25', 'zona-50', 'zona-100', 'zona-200', 'combo-50', 'evento-1', 'evento-10', 'evento-100',
  'luz-1e6', 'luz-1e12', 'luz-1e30', 'luz-1e100', 'emerger-1', 'emerger-5', 'emerger-25', 'emerger-100',
  'desafio-1', 'desafio-3', 'desafio-6', 'descenso-1', 'descenso-5', 'descenso-25', 'abismo-compra', 'arrecife-1',
  'arrecife-lleno', 'fondo-1', 'fondo-5', 'fondo-25', 'presion-1', 'presion-5', 'presion-10', 'leviatan-1',
  'leviatan-10', 'leviatan-100', 'tiempo-1h', 'tiempo-24h', 'secreto-rapido', 'secreto-paciente', 'secreto-devoto',
  'secreto-fondo-mar', 'secreto-coleccion', 'secreto-presion', 'secreto-leviatan',
];

test('hay al menos 100 logros con ids únicos y válidos', () => {
  assert.ok(LOGROS.length >= 100);
  const ids = new Set(LOGROS.map((l) => l.id));
  assert.equal(ids.size, LOGROS.length);
  for (const l of LOGROS) {
    assert.match(l.id, /^[a-z][a-z0-9-]{0,31}$/);
    assert.ok(!['constructor', 'prototype', '__proto__'].includes(l.id));
    assert.ok(l.nombre && l.descripcion);
  }
});

test('conserva todos los ids de la v1 y cada logro tiene una categoría', () => {
  for (const id of IDS_V1) assert.ok(LOGROS.some((l) => l.id === id), id);
  const cats = new Set(CATEGORIAS.map((c) => c.id));
  for (const c of CATEGORIAS) assert.ok(c.nombre);
  for (const l of LOGROS) assert.ok(cats.has(l.categoria), l.id);
  for (const c of CATEGORIAS) assert.ok(LOGROS.some((l) => l.categoria === c.id), c.id);
});

test('al menos 19 ocultos, todos con pista', () => {
  const ocultos = LOGROS.filter((l) => l.oculto);
  assert.ok(ocultos.length >= 19);
  for (const l of ocultos) assert.ok(l.pista);
});

test('con una partida nueva ninguna condición se cumple ni lanza', () => {
  const e = estadoNuevo(0, 1);
  for (const l of LOGROS) assert.equal(l.cumple(e), false, l.id);
  assert.deepEqual(revisarLogros(e), []);
});

test('revisarLogros agrega los nuevos y no repite', () => {
  const e = estadoNuevo(0, 1);
  e.stats.toques = 150;
  e.stats.compras = 1;
  const primero = revisarLogros(e);
  assert.deepEqual(primero.sort(), ['primer-toque', 'primera-compra', 'toques-100'].sort());
  assert.deepEqual(e.logros.sort(), primero.sort());
  assert.deepEqual(revisarLogros(e), []);
  assert.equal(e.logros.length, 3);
});

test('las condiciones de capas altas se cumplen con el estado correcto', () => {
  const e = estadoNuevo(0, 1);
  e.stats.luzTotal = D.de('1e40');
  e.stats.zonaMax = 60;
  e.criaturas = e.criaturas.map(() => 12);
  e.arrecife.celdas = e.arrecife.celdas.map(() => 'farol');
  e.desafiosHechos = { a: 1, b: 1, c: 1 };
  e.leviatan = 12;
  const nuevos = revisarLogros(e);
  for (const id of ['luz-1e30', 'zona-50', 'todas-10', 'arrecife-lleno', 'desafio-3', 'leviatan-10']) {
    assert.ok(nuevos.includes(id), id);
  }
  assert.ok(!nuevos.includes('luz-1e100'));
});

test('bonoLogros es (1 + bono) ^ cantidad', () => {
  const e = estadoNuevo(0, 1);
  assert.ok(bonoLogros(e).igual(1));
  e.logros = ['a', 'b', 'c', 'd', 'e'];
  const esperado = (1 + BONO_POR_LOGRO) ** 5;
  assert.ok(Math.abs(bonoLogros(e).aNumero() - esperado) < 1e-9);
});
