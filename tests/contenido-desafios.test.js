import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoNuevo, efectosNeutros, reglasNormales } from '../js/nucleo/estado.js';
import {
  DESAFIOS, entrarDesafio, revisarDesafio, aplicarPremiosDesafios, aplicarReglasDesafio,
  infoListaDesafios, metaDesafio, nivelEfectivo,
} from '../js/nucleo/desafios.js';
import { sumarCiclos, revisarHistorial, historialDeSucesos, infoEstadisticas } from '../js/nucleo/historial.js';

test('hay al menos 12 desafíos con ids únicos', () => {
  assert.ok(DESAFIOS.length >= 12);
  assert.equal(new Set(DESAFIOS.map((d) => d.id)).size, DESAFIOS.length);
});

test('superar el nivel 7 deja entrar al 8 y la meta sigue subiendo', () => {
  const e = estadoNuevo(0, 1);
  e.stats.emersiones = 5;
  e.desafiosHechos = { oscuridad: 7 };
  assert.equal(entrarDesafio(e, 'oscuridad', []).ok, true);
  e.zona = metaDesafio(e, 'oscuridad');
  const sucesos = [];
  assert.equal(revisarDesafio(e, sucesos), true);
  assert.equal(e.desafiosHechos.oscuridad, 8);
  const fin = sucesos.find((s) => s.tipo === 'desafio-completo');
  assert.equal(fin.nivel, 8);
  assert.equal(entrarDesafio(e, 'oscuridad', []).ok, true);
  assert.equal(metaDesafio(e, 'oscuridad'), 20 + 6 * 8);
});

test('el premio del nivel 50 es finito y mucho menor al lineal', () => {
  assert.equal(nivelEfectivo(5), 5);
  assert.ok(nivelEfectivo(50) < 12);
  for (const nivel of [5, 6, 20, 50, 1000]) {
    const e = estadoNuevo(0, 1);
    for (const d of DESAFIOS) e.desafiosHechos[d.id] = nivel;
    const ef = efectosNeutros();
    aplicarPremiosDesafios(ef, e);
    for (const [k, v] of Object.entries(ef)) {
      if (typeof v === 'number') assert.ok(Number.isFinite(v), `${k} con nivel ${nivel}`);
    }
    assert.ok(Number.isFinite(ef.toqueMult.aNumero()));
    assert.ok(ef.costoMult > 0);
  }
  const e5 = estadoNuevo(0, 1);
  const e50 = estadoNuevo(0, 1);
  e5.desafiosHechos = { 'marea-cara': 5 };
  e50.desafiosHechos = { 'marea-cara': 50 };
  const a = efectosNeutros(); const b = efectosNeutros();
  aplicarPremiosDesafios(a, e5); aplicarPremiosDesafios(b, e50);
  assert.ok(b.costoMult < a.costoMult && b.costoMult > 0.3);
});

test('los 4 desafíos nuevos cambian las reglas que dicen', () => {
  const reglasDe = (id) => {
    const e = estadoNuevo(0, 1);
    e.desafio = id;
    const r = reglasNormales();
    aplicarReglasDesafio(r, e);
    return r;
  };
  assert.equal(reglasDe('mar-pelado').mejorasActivas, false);
  assert.equal(reglasDe('manos-quietas').habilidadesActivas, false);
  const t = reglasDe('tormenta');
  assert.equal(t.eventoFrecuenciaMult, 3);
  assert.equal(t.multCosto, 10);
  assert.equal(t.comboActivo, false);
  const p = reglasDe('penumbra');
  assert.equal(p.toqueDaLuz, false);
  assert.equal(p.eventosActivos, false);
});

test('infoListaDesafios suma nivel y ya no hay superado del todo', () => {
  const e = estadoNuevo(0, 1);
  e.desafiosHechos = { oscuridad: 9 };
  const lista = infoListaDesafios(e);
  assert.equal(lista.length, DESAFIOS.length);
  const o = lista.find((x) => x.id === 'oscuridad');
  assert.equal(o.nivel, 9);
  assert.ok(o.meta.startsWith('Llegar a la zona'));
  assert.equal(lista.find((x) => x.id === 'calma').nivel, 0);
});

test('historial: 10.000 puntos quedan en 240 o menos y en orden', () => {
  const e = estadoNuevo(0, 1);
  for (let t = 1; t <= 10000 * 60; t += 30) {
    e.stats.tiempoJugado = t;
    e.stats.luzTotal = e.stats.luzTotal.sumar(5);
    revisarHistorial(e);
  }
  const h = e.historial;
  assert.ok(h.puntos.length <= 240 && h.puntos.length > 100);
  for (let i = 1; i < h.puntos.length; i++) assert.ok(h.puntos[i][0] > h.puntos[i - 1][0]);
  assert.ok(h.paso > 60);
});

test('historial: marcas y récords salen de los sucesos', () => {
  const e = estadoNuevo(0, 1);
  e.stats.tiempoJugado = 500;
  sumarCiclos(e, 400);
  historialDeSucesos(e, [{ tipo: 'emerger' }, { tipo: 'descenso' }, { tipo: 'zona' }]);
  assert.deepEqual(e.historial.marcas, [[500, 1], [500, 2]]);
  assert.equal(e.stats.mejorDescenso, 400);
  assert.equal(e.stats.ciclo1, 0);
  assert.equal(e.stats.ciclo2, 400);
  sumarCiclos(e, 100);
  historialDeSucesos(e, [{ tipo: 'descenso' }]);
  assert.equal(e.stats.mejorDescenso, 100);
  historialDeSucesos(e, [{ tipo: 'fondo' }]);
  assert.equal(e.stats.mejorFondo, 500);
  assert.equal(e.stats.ciclo2, 0);
  for (let i = 0; i < 300; i++) historialDeSucesos(e, [{ tipo: 'emerger' }]);
  assert.equal(e.historial.marcas.length, 240);
});

test('infoEstadisticas muestra una raya si todavía no hay récord', () => {
  const e = estadoNuevo(0, 1);
  const info = infoEstadisticas(e);
  assert.ok(info.records.length >= 5);
  assert.ok(info.records.every((r) => r.valor === '—'));
  e.stats.mejorEmerger = 125;
  assert.equal(infoEstadisticas(e).records[0].valor, '2 min 05 s');
});

test('Mar pelado achica la espera entre rarezas y el texto lo dice', () => {
  const d = DESAFIOS.find((x) => x.id === 'mar-pelado');
  assert.equal(d.premio(1), 'Espera entre rarezas −5 %');
  assert.equal(d.premio(100), 'Espera entre rarezas −20 %');
  const e = estadoNuevo(0, 1);
  e.desafiosHechos = { 'mar-pelado': 3 };
  const ef = efectosNeutros();
  aplicarPremiosDesafios(ef, e);
  assert.equal(ef.rarezaEsperaMult, 0.95 ** 3);
  assert.equal(ef.rarezaChance, 1);
});
