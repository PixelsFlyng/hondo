import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo, efectosNeutros, reglasNormales } from '../js/nucleo/estado.js';
import { prodCriatura } from '../js/nucleo/produccion.js';
import { MEJORAS, GRUPOS_MEJORA } from '../js/nucleo/mejoras-datos.js';
import {
  COMPRAS_PARA_MEJORAS, aplicarMejoras, autoMejoras, comprarMejora, estadoMejora, infoMejoras, mejorasDesbloqueadas,
} from '../js/nucleo/mejoras.js';

const reglas = reglasNormales();
const nuevo = () => {
  const e = estadoNuevo(0, 7);
  e.stats.compras = COMPRAS_PARA_MEJORAS;
  return e;
};

test('mejoras: al menos 40, ids únicos y válidos, grupos y costos', () => {
  assert.ok(MEJORAS.length >= 40);
  const ids = new Set(MEJORAS.map((m) => m.id));
  assert.equal(ids.size, MEJORAS.length);
  for (const m of MEJORAS) {
    assert.match(m.id, /^[a-z][a-z0-9-]{0,31}$/);
    assert.ok(!['constructor', 'prototype', '__proto__'].includes(m.id));
    assert.ok(GRUPOS_MEJORA.includes(m.grupo));
    assert.ok(m.costo instanceof D && !m.costo.esCero());
    assert.ok(m.nombre.length > 0 && m.descripcion.length > 0 && m.pista.length > 0);
  }
  for (const g of GRUPOS_MEJORA) assert.ok(MEJORAS.some((m) => m.grupo === g), g);
});

test('mejoras: se ven desde COMPRAS_PARA_MEJORAS compras', () => {
  const e = estadoNuevo(0, 7);
  assert.equal(mejorasDesbloqueadas(e), false);
  assert.equal(infoMejoras(e, efectosNeutros(), reglas).estado, 'oculta');
  e.stats.compras = COMPRAS_PARA_MEJORAS;
  assert.equal(mejorasDesbloqueadas(e), true);
});

test('mejoras: bloqueada no se compra; comprar resta luz y emite; sin luz, motivo', () => {
  const e = nuevo();
  const ef = efectosNeutros();
  e.luz = D.de(1e6);
  const s = [];
  assert.equal(comprarMejora(e, 'plancton-1', ef, reglas, s).ok, false);
  assert.equal(s.length, 0);
  e.criaturas[0] = 10;
  const m = MEJORAS.find((x) => x.id === 'plancton-1');
  assert.equal(estadoMejora(e, m), 'disponible');
  assert.deepEqual(comprarMejora(e, 'plancton-1', ef, reglas, s), { ok: true });
  assert.ok(e.luz.igual(D.de(1e6).restar(m.costo)));
  assert.deepEqual(e.mejoras, ['plancton-1']);
  assert.deepEqual(s, [{ tipo: 'mejora', id: 'plancton-1', nombre: m.nombre, auto: false }]);
  assert.equal(comprarMejora(e, 'plancton-1', ef, reglas, s).motivo, 'Ya la tenés.');
  e.luz = D.CERO;
  e.stats.toques = 30;
  assert.equal(comprarMejora(e, 'dedos-de-luz', ef, reglas, s).motivo, 'No te alcanza la luz.');
});

test('mejoras: ids raros y reglas.mejorasActivas = false se rechazan', () => {
  const e = nuevo();
  e.luz = D.de(1e9);
  e.criaturas[0] = 10;
  for (const id of ['__proto__', 'constructor', 'nada', 5, null, undefined, {}]) {
    const r = comprarMejora(e, id, efectosNeutros(), reglas, []);
    assert.equal(r.ok, false);
    assert.equal(r.motivo, 'Esa mejora no existe.');
  }
  const r = comprarMejora(e, 'plancton-1', efectosNeutros(), { ...reglas, mejorasActivas: false }, []);
  assert.equal(r.ok, false);
  assert.match(r.motivo, /desafío/);
  assert.deepEqual(e.mejoras, []);
});

test('infoMejoras: por costo, compradas al final y bloqueadas como ???', () => {
  const e = nuevo();
  e.criaturas[0] = 10;
  e.luz = D.de(1e6);
  comprarMejora(e, 'plancton-1', efectosNeutros(), reglas, []);
  const info = infoMejoras(e, efectosNeutros(), reglas);
  assert.equal(info.total, MEJORAS.length);
  assert.equal(info.compradas, 1);
  assert.equal(info.lista.length, MEJORAS.length);
  const ult = info.lista.at(-1);
  assert.equal(ult.id, 'plancton-1');
  assert.equal(ult.estado, 'comprada');
  const resto = info.lista.slice(0, -1);
  for (let k = 1; k < resto.length; k++) assert.ok(resto[k - 1].costo.menorIg(resto[k].costo));
  const bloq = resto.find((x) => x.estado === 'bloqueada');
  assert.equal(bloq.nombre, '???');
  assert.equal(bloq.descripcion, '');
  assert.ok(bloq.pista.length > 0);
  // La pista no nombra criaturas que todavía no aparecieron.
  const colosal = info.lista.find((x) => x.id === 'calamar-colosal-1');
  assert.equal(colosal.pista, 'Seguí bajando para verla.');
});

test('mejoras de criatura: con 50 y sus dos mejoras, rinde ×6', () => {
  const e = nuevo();
  e.criaturas[0] = 50;
  const antes = prodCriatura(e, 0, efectosNeutros(), reglas);
  e.mejoras = ['plancton-1', 'plancton-2'];
  const ef = efectosNeutros();
  aplicarMejoras(ef, e);
  assert.ok(Math.abs(prodCriatura(e, 0, ef, reglas).div(antes).aNumero() - 6) < 1e-9);
});

test('mejoras de toque, eventos y habilidades cambian sus efectos', () => {
  const e = nuevo();
  e.mejoras = ['dedos-de-luz', 'toque-hondo', 'combo-largo', 'cebo', 'senuelo', 'agua-quieta', 'pulso-rapido', 'eco-largo', 'fuerza-honda'];
  const ef = efectosNeutros();
  aplicarMejoras(ef, e);
  const n = efectosNeutros();
  assert.ok(ef.toqueMult.igual(2));
  assert.ok(ef.toqueFraccionProd > n.toqueFraccionProd);
  assert.ok(ef.comboMax > n.comboMax);
  assert.ok(ef.eventoRecompensa > 1 && ef.eventoFrecuencia > 1 && ef.eventoDuracion > 1);
  assert.ok(ef.habilidadCarga > 1 && ef.habilidadDuracion > 1 && ef.habilidadPotencia > 1);
});

test('autoMejoras: con los tres flags compra la más barata; con uno apagado, nada', () => {
  const prender = (e, ef) => { e.autos.mejoras = true; ef.autoMejoras = true; };
  const e = nuevo();
  e.criaturas[0] = 10;
  e.stats.toques = 30;
  e.luz = D.de(150);
  const ef = efectosNeutros();
  prender(e, ef);
  const s = [];
  assert.equal(autoMejoras(e, ef, { ...reglas, autosActivos: false }, s), 0);
  e.autos.mejoras = false;
  assert.equal(autoMejoras(e, ef, reglas, s), 0);
  prender(e, ef);
  assert.equal(autoMejoras(e, ef, reglas, s), 1);
  assert.deepEqual(e.mejoras, ['dedos-de-luz']);
  assert.equal(s[0].auto, true);
  e.luz = D.de(1e9);
  const n = autoMejoras(e, ef, reglas, s);
  assert.ok(n >= 1 && n <= 10);
  assert.ok(e.mejoras.includes('plancton-1'));
});
