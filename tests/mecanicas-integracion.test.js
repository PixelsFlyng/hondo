// Los cinco sistemas juntos, como los va a enganchar la fachada: sin NaN ni Infinity y el estado siempre válido.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo, efectosNeutros, reglasNormales } from '../js/nucleo/estado.js';
import { validarEstado } from '../js/nucleo/guardado.js';
import { avanzar, avanzarOffline, tocar } from '../js/nucleo/motor.js';
import { comprarCantidad, mejorCompra } from '../js/nucleo/criaturas.js';
import { tocarEvento } from '../js/nucleo/eventos.js';
import { aplicarMejoras, autoMejoras } from '../js/nucleo/mejoras.js';
import { actualizarHabilidades, aplicarHabilidades, cargarPorToque } from '../js/nucleo/habilidades.js';
import { actualizarGuardian, aplicarGuardianes, golpearGuardian, revisarGuardian } from '../js/nucleo/guardianes.js';
import { aplicarRarezas, rarezasDeSucesos } from '../js/nucleo/rarezas.js';

function efectos(e) {
  const ef = efectosNeutros();
  ef.autocompra = true;
  ef.autotoquePorSeg = 2;
  ef.autoMejoras = true;
  ef.autoHabilidades = true;
  ef.eventosTipos = ['destello', 'burbuja', 'cardumen', 'medusa'];
  aplicarMejoras(ef, e);
  aplicarRarezas(ef, e);
  aplicarGuardianes(ef, e);
  aplicarHabilidades(ef, e);
  return ef;
}

test('2.000 pasos con todo prendido: estado válido, sin NaN ni Infinity', () => {
  const e = estadoNuevo(0, 11);
  e.stats.emersiones = 5;
  e.autos.compra = true;
  e.autos.mejoras = true;
  e.autos.habilidades = true;
  const reglas = reglasNormales();
  const vistos = new Set();
  for (let paso = 0; paso < 2000; paso++) {
    const ef = efectos(e);
    const s = [];
    avanzar(e, 1, ef, reglas, s);
    actualizarHabilidades(e, 1, ef, reglas, s, false);
    actualizarGuardian(e, 1, ef, reglas, s, false);
    for (let t = 0; t < 5; t++) {
      tocar(e, ef, reglas, s);
      cargarPorToque(e, ef, reglas);
      if (e.guardian.activo) golpearGuardian(e, ef, reglas, s);
    }
    for (const ev of [...e.eventos.activos]) {
      for (let t = 0; t < ev.necesarios; t++) tocarEvento(e, ev.id, ef, reglas, s);
    }
    for (let n = 0, i; n < 20 && (i = mejorCompra(e, ef, reglas)) >= 0; n++) comprarCantidad(e, i, 1, ef, reglas, s);
    autoMejoras(e, ef, reglas, s);
    revisarGuardian(e, ef, reglas, s);
    s.push(...rarezasDeSucesos(e, s, ef));
    for (const x of s) vistos.add(x.tipo);
    if (paso % 250 === 0) {
      const r = validarEstado(e);
      assert.equal(r.ok, true, `paso ${paso}: ${r.campo}`);
    }
  }
  // Una ausencia larga en el medio no rompe nada y el guardián se va.
  const ef = efectos(e);
  const s = [];
  avanzarOffline(e, 3600, ef, reglasNormales(), s);
  actualizarHabilidades(e, 3600, ef, reglasNormales(), s, true);
  actualizarGuardian(e, 3600, ef, reglasNormales(), s, true);
  assert.equal(e.guardian.activo, null);
  const r = validarEstado(e);
  assert.equal(r.ok, true, r.campo);
  assert.ok(Number.isFinite(e.luz.log10()) && e.luz.mayor(D.CERO));
  for (const t of ['mejora', 'habilidad', 'habilidad-fin', 'guardian-aparece', 'guardian-fin']) assert.ok(vistos.has(t), t);
  assert.ok(e.mejoras.length > 10);
  assert.ok(e.zona >= 10);
});
