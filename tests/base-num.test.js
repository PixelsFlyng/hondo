import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';

const t = (x) => D.de(x).toString();

test('normaliza y da texto canónico', () => {
  assert.equal(t(0), '0');
  assert.equal(t(1500), '1.5e3');
  assert.equal(t(0.2), '2e-1');
  assert.equal(t(1), '1e0');
  assert.equal(D.de(12345).m, 1.2345);
});

test('valores de 1e1000 y 1e15000', () => {
  const a = D.desdeLog10(1000);
  assert.equal(a.e, 1000);
  assert.equal(a.mult(a).e, 2000);
  assert.equal(D.desdeLog10(15000).e, 15000);
  assert.equal(a.sumar(a).toString(), '2e1000');
  assert.equal(a.div(a).toString(), '1e0');
});

test('suma con exponentes lejanos devuelve el mayor', () => {
  const g = D.desdeTexto('1e100');
  assert.ok(g.sumar(1).igual(g));
  assert.ok(D.de(1).sumar(g).igual(g));
  assert.equal(D.de(0.5).sumar(0.25).toString(), '7.5e-1');
});

test('restar no baja de cero', () => {
  assert.ok(D.de(3).restar(5).esCero());
  assert.ok(D.de(5).restar(5).esCero());
  assert.equal(D.de(5).restar(2).toString(), '3e0');
  assert.ok(D.de(5).restar(D.desdeTexto('1e50')).esCero());
});

test('pot y raiz', () => {
  const g = D.desdeTexto('1e100').pot(0.8);
  assert.equal(g.e, 80);
  assert.ok(Math.abs(g.m - 1) < 1e-9);
  assert.equal(D.de(2).pot(10).toString(), '1.024e3');
  assert.equal(D.de(7).pot(0).toString(), '1e0');
  assert.equal(D.de(1.15).pot(10000).e, Math.floor(10000 * Math.log10(1.15)));
  assert.equal(D.de(100).raiz().toString(), '1e1');
  assert.equal(D.de(1000).raiz().e, 1);
  assert.ok(Math.abs(D.de(1000).raiz().m - Math.sqrt(10)) < 1e-12);
  assert.equal(D.desdeTexto('1e-3').raiz().e, -2);
});

test('nada da NaN ni Infinity y el tope se respeta', () => {
  const tope = D.desdeLog10(1e16);
  assert.equal(tope.e, 1e15);
  assert.ok(Number.isFinite(tope.m));
  assert.equal(tope.mult(tope).e, 1e15);
  assert.equal(D.de(10).pot(1e308).e, 1e15);
  assert.ok(D.de(10).pot(1e308).mayor(1));
  assert.equal(D.de(2).pot(1e308).e, 1e15);
  assert.ok(D.CERO.pot(3).esCero());
  assert.throws(() => D.de(1).div(0), RangeError);
  assert.throws(() => D.de(NaN), RangeError);
  assert.throws(() => D.de(-1), RangeError);
  assert.throws(() => D.de(Infinity), RangeError);
  assert.throws(() => D.desdeLog10(NaN), RangeError);
  assert.ok(Number.isFinite(tope.aNumero()));
  assert.equal(tope.aNumero(), Number.MAX_VALUE);
});

test('desdeTexto rechaza lo inválido', () => {
  for (const s of ['-1e3', 'NaN', '1e99999999999999999', 'abc', '', '1e', 'e3', '10e1', '0.5e1', '1e1e1', ' 1e3', '1e2000000000000000', 42, null]) {
    assert.equal(D.desdeTexto(s), null, String(s));
  }
  assert.equal(D.desdeTexto('0').toString(), '0');
  assert.equal(D.desdeTexto('9.99e1000').toString(), '9.99e1000');
});

test('ida y vuelta texto, D, texto', () => {
  for (const s of ['0', '1e0', '1.5e3', '2e-1', '9.99e1000', '1.2345678901234567e-300', '4.2e999999999999999']) {
    assert.equal(D.desdeTexto(s).toString(), s);
  }
  const d = D.de(123456789);
  assert.equal(JSON.stringify({ d }), '{"d":"1.23456789e8"}');
  assert.ok(D.desdeTexto(d.toString()).igual(d));
});

test('comparaciones, max, min, piso y aNumero', () => {
  assert.equal(D.de(5).cmp(7), -1);
  assert.equal(D.de(0).cmp(0), 0);
  assert.equal(D.de(0).cmp(1e-9), -1);
  assert.ok(D.desdeLog10(500).mayor(D.desdeLog10(499)));
  assert.ok(D.de(3).mayorIg(3) && D.de(3).menorIg(3) && !D.de(3).menor(3));
  assert.equal(D.max(2, 9).toString(), '9e0');
  assert.equal(D.min(2, 9).toString(), '2e0');
  assert.equal(D.de(12.9).piso().toString(), '1.2e1');
  assert.ok(D.de(0.9).piso().esCero());
  assert.equal(D.de(1234.5).aNumero(), 1234.5);
  assert.equal(D.de(1e-320).aNumero() > 0, true);
  assert.equal(D.de(1000).log10(), 3);
  assert.equal(D.CERO.log10(), -Infinity);
});

test('es inmutable', () => {
  const a = D.de(5);
  assert.throws(() => { 'use strict'; a.m = 9; }, TypeError);
});
