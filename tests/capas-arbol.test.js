import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo } from '../js/nucleo/estado.js';
import { NODOS, autoArbol, comprarNodo, costoNodo, infoArbol } from '../js/nucleo/arbol.js';
import { calcularEfectos } from '../js/nucleo/efectos.js';

const OBLIGATORIOS = ['autocompra', 'autotoque', 'offline-4h', 'offline-8h', 'offline-eficiencia', 'toque', 'luz', 'ofertas',
  'combo', 'eventos', 'eventos-largos', 'perlas', 'hitos', 'semillero', 'auto-arbol'];

test('el árbol tiene al menos 15 nodos con los obligatorios, en 5 columnas', () => {
  assert.ok(NODOS.length >= 15);
  const ids = new Set(NODOS.map((n) => n.id));
  assert.equal(ids.size, NODOS.length);
  for (const id of OBLIGATORIOS) assert.ok(ids.has(id), id);
  for (const n of NODOS) {
    assert.ok(n.columna >= 0 && n.columna < 5);
    for (const r of n.requiere) assert.ok(ids.has(r));
  }
});

test('comprar respeta perlas, requisitos y máximo', () => {
  const e = estadoNuevo(0, 1);
  assert.equal(comprarNodo(e, 'luz').ok, false);          // sin perlas
  e.perlas = D.de(1e6);
  assert.equal(comprarNodo(e, 'toque').ok, false);        // requiere luz
  assert.equal(comprarNodo(e, 'luz').ok, true);
  assert.equal(comprarNodo(e, 'toque').ok, true);
  assert.equal(comprarNodo(e, '__proto__').ok, false);
  assert.equal(comprarNodo(e, 'no-existe').ok, false);
  e.arbol['offline-4h'] = 0;
  e.arbol.autocompra = 1;
  assert.equal(comprarNodo(e, 'offline-4h').ok, true);
  assert.equal(costoNodo(e, 'offline-4h'), null);         // máximo 1
  assert.equal(comprarNodo(e, 'offline-4h').ok, false);
});

test('los nodos cambian los efectos', () => {
  const e = estadoNuevo(0, 1);
  const antes = calcularEfectos(e);
  e.arbol = { luz: 2, toque: 1, autocompra: 1, autotoque: 1, 'offline-4h': 1, 'offline-8h': 1, combo: 2 };
  e.autos.toque = true;
  const ef = calcularEfectos(e);
  assert.ok(ef.prodMult.mayor(antes.prodMult));
  assert.ok(ef.toqueMult.mayor(antes.toqueMult));
  assert.equal(ef.autocompra, true);
  assert.ok(ef.autotoquePorSeg > 0);
  assert.equal(ef.topeOfflineHoras, antes.topeOfflineHoras + 12);
  assert.equal(ef.comboMax, antes.comboMax + 50);
  e.autos.toque = false;
  assert.equal(calcularEfectos(e).autotoquePorSeg, 0);    // el interruptor apaga el autotoque
});

test('infoArbol: estados, costos y forma', () => {
  const e = estadoNuevo(0, 1);
  e.perlas = D.de(5);
  const info = infoArbol(e);
  assert.equal(info.length, NODOS.length);
  const raiz = info.find((n) => n.id === 'luz');
  assert.equal(raiz.estado, 'disponible');
  assert.equal(raiz.asequible, true);
  assert.equal(info.find((n) => n.id === 'toque').estado, 'bloqueado');
  assert.equal(info.find((n) => n.id === 'combo').estado, 'oculto');
  for (const n of info) {
    assert.ok(n.costo === null || n.costo instanceof D);
    assert.ok(Array.isArray(n.requiere));
  }
});

test('la compra automática del árbol compra lo más barato que alcanza', () => {
  const e = estadoNuevo(0, 1);
  e.perlas = D.de(10);
  assert.ok(autoArbol(e) >= 2);
  assert.ok(e.arbol.luz >= 1);
  assert.ok(e.perlas.menor(10));
});
