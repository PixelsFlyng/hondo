import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoNuevo, efectosNeutros, reglasNormales, CANT_CRIATURAS } from '../js/nucleo/estado.js';
import { prodCriatura } from '../js/nucleo/produccion.js';
import { infoCriatura } from '../js/nucleo/criaturas.js';
import { MEJORAS, SINERGIAS } from '../js/nucleo/mejoras-datos.js';
import { aplicarMejoras, estadoMejora } from '../js/nucleo/mejoras.js';

const reglas = reglasNormales();

test('sinergias: 12, cada criatura es `de` y `a` una vez, con su mejora del grupo sinergia', () => {
  assert.equal(SINERGIAS.length, CANT_CRIATURAS);
  for (let i = 0; i < CANT_CRIATURAS; i++) {
    assert.equal(SINERGIAS.filter((s) => s.de === i).length, 1, `de ${i}`);
    assert.equal(SINERGIAS.filter((s) => s.a === i).length, 1, `a ${i}`);
  }
  for (const s of SINERGIAS) {
    assert.notEqual(s.de, s.a);
    assert.ok(s.porUnidad > 0);
    const m = MEJORAS.find((x) => x.id === s.mejora);
    assert.ok(m, s.mejora);
    assert.equal(m.grupo, 'sinergia');
  }
});

test('sinergias: con la mejora, la producción de `a` sube con la cantidad de `de`', () => {
  for (const s of SINERGIAS) {
    const e = estadoNuevo(0, 1);
    e.criaturas[s.a] = 5;
    e.criaturas[s.de] = 40;
    const sin = prodCriatura(e, s.a, efectosNeutros(), reglas);
    const m = MEJORAS.find((x) => x.id === s.mejora);
    assert.equal(estadoMejora(e, m), 'disponible');
    e.mejoras = [s.mejora];
    const ef = efectosNeutros();
    aplicarMejoras(ef, e);
    assert.deepEqual(ef.sinergias, [{ de: s.de, a: s.a, porUnidad: s.porUnidad }]);
    const con = prodCriatura(e, s.a, ef, reglas);
    assert.ok(Math.abs(con.div(sin).aNumero() - (1 + s.porUnidad * 40)) < 1e-9);
    e.criaturas[s.de] = 80;
    const mas = prodCriatura(e, s.a, ef, reglas);
    assert.ok(mas.mayor(con));
  }
});

test('sinergias: van antes del exponente de las reglas', () => {
  const s = SINERGIAS[0];
  const e = estadoNuevo(0, 1);
  e.criaturas[s.a] = 5;
  e.criaturas[s.de] = 100;
  e.mejoras = [s.mejora];
  const ef = efectosNeutros();
  aplicarMejoras(ef, e);
  const r = { ...reglas, expProduccion: 0.5 };
  const lleno = prodCriatura(e, s.a, ef, reglas);
  assert.ok(Math.abs(prodCriatura(e, s.a, ef, r).aNumero() - Math.sqrt(lleno.aNumero())) < 1e-6);
});

test('infoCriatura: lista sus sinergias (como `de` y como `a`) y marca la activa', () => {
  const e = estadoNuevo(0, 1);
  e.zona = 30;
  const info = infoCriatura(e, 1, efectosNeutros(), reglas);
  assert.equal(info.sinergias.length, 2);
  for (const x of info.sinergias) {
    assert.match(x.texto, /^Cada .+ suma \d+ % a .+$/);
    assert.equal(x.activa, false);
  }
  const s = SINERGIAS.find((x) => x.de === 1);
  e.mejoras = [s.mejora];
  assert.equal(infoCriatura(e, 1, efectosNeutros(), reglas).sinergias.filter((x) => x.activa).length, 1);
});

test('infoCriatura: no nombra criaturas que todavía no aparecieron', () => {
  const e = estadoNuevo(0, 1);
  const info = infoCriatura(e, 0, efectosNeutros(), reglas);
  const colosal = info.sinergias.find((x) => x.texto.startsWith('Cada ???'));
  assert.ok(colosal);
  assert.deepEqual(infoCriatura(e, 11, efectosNeutros(), reglas).sinergias, []);
});
