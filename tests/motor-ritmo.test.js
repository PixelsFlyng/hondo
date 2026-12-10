// Ritmo de la primera partida con efectos y reglas neutros y una estrategia simple:
// 5 toques/s, cada 1 s compra la criatura asequible con mejor relación producción/costo
// hasta que no alcance, y atrapa cada evento a los 2 s.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoNuevo, efectosNeutros, reglasNormales } from '../js/nucleo/estado.js';
import { avanzar, tocar, mejorCompra } from '../js/nucleo/motor.js';
import { comprarCantidad, criaturaDesbloqueada } from '../js/nucleo/criaturas.js';
import { tocarEvento } from '../js/nucleo/eventos.js';
import { validarEstado } from '../js/nucleo/guardado.js';

const ef = efectosNeutros();
const reglas = reglasNormales();
const PASO = 0.2;

function simular(semilla, minutos) {
  const e = estadoNuevo(0, semilla);
  const s = [];
  const nacido = new Map();
  const r = { primeraCompra: null, todas: null, zonas: [], brechaMax: 0, logLuz: [], validas: true };
  let ultimaVez = 0;
  const pasos = Math.round((minutos * 60) / PASO);
  for (let k = 1; k <= pasos; k++) {
    const t = k * PASO;
    avanzar(e, PASO, ef, reglas, s);
    tocar(e, ef, reglas, s);
    for (const x of s) {
      if (x.tipo === 'evento-aparece') nacido.set(x.id, t);
      if (x.tipo === 'zona') r.zonas.push(t);
    }
    s.length = 0;
    for (const ev of [...e.eventos.activos]) {
      if (t - nacido.get(ev.id) < 2) continue;
      for (let n = 0; n < 20 && !tocarEvento(e, ev.id, ef, reglas, s).terminado; n++);
    }
    s.length = 0;
    if (k % 5 === 0) {
      if (mejorCompra(e, ef, reglas) >= 0) {
        if (t <= 2400) r.brechaMax = Math.max(r.brechaMax, t - ultimaVez);
        ultimaVez = t;
      }
      let i;
      for (let n = 0; n < 500 && (i = mejorCompra(e, ef, reglas)) >= 0; n++) {
        comprarCantidad(e, i, 1, ef, reglas, s);
        if (r.primeraCompra === null) r.primeraCompra = t;
      }
      s.length = 0;
      if (r.todas === null && e.criaturas.every((_, j) => criaturaDesbloqueada(e, j))) r.todas = t;
    }
    if (k % 300 === 0) {
      r.validas &&= validarEstado(e).ok;
      if (k % 4500 === 0) r.logLuz.push(e.luzPartida.log10());
    }
  }
  return r;
}

test('ritmo de la primera partida (3 semillas, 60 min)', () => {
  for (const semilla of [1, 7, 23]) {
    const r = simular(semilla, 60);
    assert.ok(r.validas, `estado inválido (semilla ${semilla})`);
    assert.ok(r.primeraCompra !== null && r.primeraCompra < 15, `primera compra ${r.primeraCompra}`);
    // Zonas: cada 1 a 3 min al principio (ninguna espera de más de 3,5 min en los primeros 15).
    const tiempos = [0, ...r.zonas];
    for (let k = 1; k < tiempos.length && tiempos[k] <= 900; k++) {
      assert.ok(tiempos[k] - tiempos[k - 1] <= 210, `zona ${k} tardó ${tiempos[k] - tiempos[k - 1]} s`);
    }
    const en30 = r.zonas.filter((t) => t <= 1800).length;
    assert.ok(1800 / en30 >= 60 && 1800 / en30 <= 180, `${en30} zonas en 30 min`);
    assert.ok(r.todas !== null && r.todas >= 25 * 60 && r.todas <= 45 * 60, `12 criaturas a los ${r.todas} s`);
    assert.ok(r.brechaMax <= 90, `brecha sin poder comprar de ${r.brechaMax} s`);
    // La luz sigue creciendo (cada 15 min).
    for (let k = 1; k < r.logLuz.length; k++) assert.ok(r.logLuz[k] > r.logLuz[k - 1] + 0.3);
  }
});
