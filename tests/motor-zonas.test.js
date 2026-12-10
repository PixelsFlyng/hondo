import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { efectosNeutros, reglasNormales, TIPOS_DIBUJO } from '../js/nucleo/estado.js';
import { metrosDe, zonaDe, metrosDeZona, datosZona, MAX_ZONA } from '../js/nucleo/zonas.js';

const ef = efectosNeutros();
const reglas = reglasNormales();

test('zonas de 0 a 200: datos válidos, sin NaN ni Infinity', () => {
  let anterior = null;
  for (let z = 0; z <= 200; z++) {
    const d = datosZona(z);
    assert.deepEqual(Object.keys(d).sort(), ['criatura', 'hue', 'hue2', 'indice', 'nombre', 'semilla']);
    assert.equal(d.indice, z);
    assert.equal(typeof d.nombre, 'string');
    assert.ok(d.nombre.length > 0);
    assert.ok(Number.isInteger(d.hue) && d.hue >= 0 && d.hue < 360);
    assert.ok(Number.isInteger(d.hue2) && d.hue2 >= 0 && d.hue2 < 360);
    assert.ok(TIPOS_DIBUJO.includes(d.criatura));
    assert.ok(Number.isInteger(d.semilla) && d.semilla > 0 && d.semilla <= 0xffffffff);
    if (anterior) {
      assert.notEqual(d.nombre, anterior.nombre);
      assert.notEqual(d.hue, anterior.hue);
    }
    const m = metrosDeZona(z);
    assert.ok(Number.isFinite(m) && m >= 0);
    assert.equal(zonaDe(m), z);
    if (z > 0) {
      assert.ok(m > metrosDeZona(z - 1));
      assert.equal(zonaDe(m - 1e-6 * m), z - 1);
    }
    anterior = d;
  }
});

test('datosZona es determinista y aguanta valores raros', () => {
  assert.deepEqual(datosZona(37), datosZona(37));
  assert.equal(datosZona(-5).indice, 0);
  assert.equal(datosZona(NaN).indice, 0);
  assert.equal(datosZona(2.7).indice, 2);
  assert.ok(Number.isFinite(metrosDeZona(1e6)));
  assert.ok(Number.isFinite(metrosDeZona(MAX_ZONA)));
  assert.equal(zonaDe(-1), 0);
  assert.equal(zonaDe(NaN), 0);
  assert.ok(zonaDe(1e15) <= MAX_ZONA);
});

test('metrosDe es monótona, con tope y multiplicadores', () => {
  let prev = -1;
  for (const t of ['0', '1e0', '1e1', '1e3', '1e10', '1e100', '1e1000', '1e100000', '9.99e1000000000000000']) {
    const m = metrosDe(D.de(t), ef, reglas);
    assert.ok(Number.isFinite(m) && m >= 0 && m <= 1e15);
    assert.ok(m >= prev);
    prev = m;
  }
  const base = metrosDe(D.de(1e9), ef, reglas);
  assert.ok(Math.abs(metrosDe(D.de(1e9), { ...ef, metrosMult: 2 }, reglas) - 2 * base) < 1e-6);
  assert.ok(Math.abs(metrosDe(D.de(1e9), ef, { ...reglas, multMetros: 0.5 }) - base / 2) < 1e-6);
});
