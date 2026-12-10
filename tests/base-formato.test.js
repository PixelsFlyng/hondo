import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import {
  formatear, formatearEntero, formatearTiempo, formatearMetros, formatearMult, claseNumero,
} from '../js/nucleo/formato.js';

test('menores de 1000', () => {
  assert.equal(formatear(0), '0');
  assert.equal(formatear(0.5), '0,5');
  assert.equal(formatear(12.34), '12,3');
  assert.equal(formatear(999), '999');
  assert.equal(formatear(1), '1');
  assert.equal(formatear(100), '100');
  assert.equal(formatear(0.001), '0');
});

test('sufijos y bordes', () => {
  assert.equal(formatear(1000), '1,00 K');
  assert.equal(formatear(999.999), '1,00 K');
  assert.equal(formatear(1234), '1,23 K');
  assert.equal(formatear(12.3e6), '12,3 M');
  assert.equal(formatear(123e9), '123 B');
  assert.equal(formatear(999999), '1,00 M');
  assert.equal(formatear(D.desdeTexto('4.56e33')), '4,56 Dc');
  assert.equal(formatear(D.desdeTexto('9.999e32')), '1,00 Dc');
});

test('científica desde 1e36 y por ajuste', () => {
  assert.equal(formatear(D.desdeTexto('1e33')), '1,00 Dc');
  assert.equal(formatear(D.desdeTexto('9.999e35')), '1,00e36');
  assert.equal(formatear(D.desdeTexto('1e36')), '1,00e36');
  assert.equal(formatear(D.desdeTexto('1.23e45')), '1,23e45');
  assert.equal(formatear(D.desdeLog10(1000)), '1,00e1000');
  assert.equal(formatear(1234, 'cientifica'), '1,23e3');
  assert.equal(formatear(999.999, 'cientifica'), '1,00e3');
  assert.equal(formatear(12, 'cientifica'), '12');
});

test('entradas raras no rompen', () => {
  assert.equal(formatear(NaN), '0');
  assert.equal(formatear(-5), '0');
  assert.equal(formatear(Infinity), '0');
  assert.match(formatear(D.desdeLog10(1e16)), /^\d,\d\de1000000000000000$/);
});

test('formatearEntero', () => {
  assert.equal(formatearEntero(12345), '12.345');
  assert.equal(formatearEntero(0), '0');
  assert.equal(formatearEntero(999), '999');
  assert.equal(formatearEntero(1234567.9), '1.234.567');
  assert.equal(formatearEntero(NaN), '0');
  assert.equal(formatearEntero(-1500), '-1.500');
});

test('formatearTiempo', () => {
  assert.equal(formatearTiempo(45), '45 s');
  assert.equal(formatearTiempo(200), '3 min 20 s');
  assert.equal(formatearTiempo(2 * 3600 + 5 * 60), '2 h 05 min');
  assert.equal(formatearTiempo(3 * 86400 + 4 * 3600), '3 d 4 h');
  assert.equal(formatearTiempo(-5), '0 s');
  assert.equal(formatearTiempo(NaN), '0 s');
  assert.equal(formatearTiempo(Infinity), '0 s');
  assert.equal(formatearTiempo(0), '0 s');
});

test('formatearMetros y formatearMult', () => {
  assert.equal(formatearMetros(1234), '1.234 m');
  assert.equal(formatearMetros(0), '0 m');
  assert.equal(formatearMetros(2.5e6), '2,50 M m');
  assert.equal(formatearMult(2), '×2');
  assert.equal(formatearMult(1.5), '×1,5');
  assert.equal(formatearMult(1.234e6), '×1,23 M');
});

test('valores extremos: nunca NaN, Infinity ni undefined', () => {
  const MALO = /NaN|Infinity|undefined|null|\[object/;
  const valores = [0, -0, 1e-9, 0.004, 1e300, 1.7976931348623157e308, D.de(1e300), D.desdeTexto('1e3000'), D.desdeLog10(5000), D.desdeLog10(123456),
    NaN, Infinity, -Infinity, -5, null, undefined, 'x', {}, 999.9999, 999999.5];
  for (const v of valores) {
    for (const notacion of ['sufijos', 'cientifica']) {
      for (const f of [formatear, formatearMetros, formatearMult]) {
        const t = f(v, notacion);
        assert.equal(typeof t, 'string');
        assert.ok(!MALO.test(t), `${f.name}(${String(v)}) = ${t}`);
      }
    }
    assert.ok(!MALO.test(formatearEntero(v)));
    assert.ok(!MALO.test(formatearTiempo(v)));
  }
});

test('notación científica y sufijos en los bordes', () => {
  assert.equal(formatear(D.desdeTexto('1e3000'), 'sufijos'), '1,00e3000');
  assert.equal(formatear(D.desdeTexto('9.999e35'), 'sufijos'), '1,00e36');
  assert.equal(formatear(1e300, 'cientifica'), '1,00e300');
  assert.equal(formatear(999999, 'sufijos'), '1,00 M');
  assert.equal(formatear(-0.0001), '0');
});

test('claseNumero: los largos se achican según el largo del texto', () => {
  assert.equal(claseNumero('3,42 K'), '');
  assert.equal(claseNumero('1,74e198 luz'), 'num-largo');
  assert.equal(claseNumero('1,00e3000 luz/s'), 'num-largo');
  assert.equal(claseNumero('1,00e300000 luz · 12 d'), 'num-xl');
  assert.equal(claseNumero(undefined), '');
});
