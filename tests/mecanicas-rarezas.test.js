import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoNuevo, efectosNeutros, CANT_CRIATURAS } from '../js/nucleo/estado.js';
import {
  aplicarRarezas, bonoColeccion, criaturaAlAzar, darRareza, esperaRareza, rarezaLista, rarezasDeSucesos, totalRarezas, PRIMERA, PISO_ESPERA, TOPE_CHANCE, ULTIMA_DESDE,
} from '../js/nucleo/rarezas.js';

const compras = (n) => Array.from({ length: n }, (_, k) => ({ tipo: 'compra', i: k % CANT_CRIATURAS, cantidad: 1 }));

// Una partida con todas las criaturas, jugando de a 10 min con 500 compras cada vez.
function jugar(semilla, horas) {
  const e = estadoNuevo(0, semilla);
  e.criaturas.fill(1);
  const ef = efectosNeutros();
  for (let s = 0; s < horas * 3600; s += 600) {
    e.stats.tiempoJugado = s;
    rarezasDeSucesos(e, compras(500), ef);
  }
  return e;
}

test('rarezas: misma semilla, mismas rarezas; otra semilla, otras', () => {
  const a = jugar(42, 50);
  const b = jugar(42, 50);
  assert.deepEqual([...a.rarezas], [...b.rarezas]);
  assert.equal(a.azar, b.azar);
  assert.notDeepEqual([...jugar(43, 50).rarezas], [...a.rarezas]);
});

test('rarezas: la espera frena aunque haya millones de compras', () => {
  const e = estadoNuevo(0, 5);
  e.criaturas.fill(1);
  e.stats.tiempoJugado = PRIMERA - 1;
  assert.equal(rarezaLista(e), false, 'antes de la primera espera, nada');
  assert.equal(rarezasDeSucesos(e, compras(5000), efectosNeutros()).length, 0);
  e.stats.tiempoJugado = PRIMERA;
  const nuevos = rarezasDeSucesos(e, compras(20000), efectosNeutros());
  assert.equal(nuevos.length, 1, 'una sola por espera');
  assert.equal(e.rarezaEspera, PRIMERA + esperaRareza(1));
  assert.equal(rarezasDeSucesos(e, compras(20000), efectosNeutros()).length, 0);
  assert.ok(esperaRareza(40) > esperaRareza(10) && esperaRareza(10) > esperaRareza(0));
  // 50 h jugadas: decenas, no miles, y la colección sigue incompleta.
  const p = jugar(7, 50);
  const total = totalRarezas(p);
  assert.ok(total >= 10 && total <= 60, `total ${total}`);
});

test('rarezas: rarezaChance tiene tope', () => {
  // Con chance ×1e9 o ×3 el resultado es el mismo: el tope es 3.
  const correr = (mult) => {
    const e = estadoNuevo(0, 8);
    e.criaturas.fill(1);
    e.stats.tiempoJugado = PRIMERA;
    const ef = { ...efectosNeutros(), rarezaChance: mult };
    rarezasDeSucesos(e, compras(300), ef);
    return { azar: e.azar, r: [...e.rarezas] };
  };
  assert.deepEqual(correr(1e9), correr(TOPE_CHANCE));
  const e = estadoNuevo(0, 8);
  e.criaturas.fill(1);
  e.stats.tiempoJugado = PRIMERA;
  assert.equal(rarezasDeSucesos(e, compras(5000), { ...efectosNeutros(), rarezaChance: 0 }).length, 0);
});

test('rarezas: rarezaEsperaMult achica la espera, con piso', () => {
  const espera = (mult) => {
    const e = estadoNuevo(0, 3);
    e.criaturas.fill(1);
    e.stats.tiempoJugado = PRIMERA;
    darRareza(e, 0, 'compra', [], { ...efectosNeutros(), rarezaEsperaMult: mult });
    return e.rarezaEspera - PRIMERA;
  };
  assert.equal(espera(1), esperaRareza(1));
  assert.equal(espera(0.8), esperaRareza(1) * 0.8);
  assert.equal(espera(0), esperaRareza(1) * PISO_ESPERA);
  assert.equal(espera(5), esperaRareza(1));
  assert.equal(espera(NaN), esperaRareza(1));
  const e = estadoNuevo(0, 3);
  e.criaturas.fill(1);
  darRareza(e, 0, 'guardian', []);
  assert.equal(e.rarezaEspera, esperaRareza(1), 'sin efectos, espera entera');
});

test('rarezas: elige entre las que se tienen y, con la colección avanzada, prefiere las repetidas', () => {
  const e = estadoNuevo(0, 3);
  assert.equal(criaturaAlAzar(e), -1);
  e.criaturas[4] = 2;
  assert.equal(criaturaAlAzar(e), 4);
  e.criaturas.fill(1);
  for (let i = 0; i < 11; i++) e.rarezas[i] = 1;
  // Con 11 rarezas, la que completa la colección todavía no puede salir.
  for (let k = 0; k < 500; k++) assert.notEqual(criaturaAlAzar(e), 11);
  e.criaturas.fill(0);
  e.criaturas[11] = 1;
  assert.equal(criaturaAlAzar(e), -1, 'si solo se tiene la que falta, nada');
  // Con ULTIMA_DESDE rarezas ya puede, pero pesa menos que una repetida.
  e.criaturas.fill(1);
  e.rarezas[0] = ULTIMA_DESDE;
  let ultima = 0;
  for (let k = 0; k < 4000; k++) if (criaturaAlAzar(e) === 11) ultima++;
  assert.ok(ultima > 0 && ultima < 4000 / 12, `la que falta salió ${ultima} de 4000`);
});

test('rarezas: eventos atrapados dan rareza de una criatura que se tiene; sin atrapar, nunca', () => {
  const e = estadoNuevo(0, 9);
  e.criaturas[3] = 1;
  e.stats.tiempoJugado = PRIMERA;
  const ef = { ...efectosNeutros(), rarezaChance: 1000 };
  const fin = (atrapado) => Array.from({ length: 200 }, (_, id) => ({ tipo: 'evento-fin', id, evento: 'destello', atrapado, recompensa: null }));
  assert.equal(rarezasDeSucesos(e, fin(false), ef).length, 0);
  const nuevos = rarezasDeSucesos(e, fin(true), ef);
  assert.equal(nuevos.length, 1);
  assert.deepEqual(nuevos[0], { tipo: 'rareza', i: 3, nombre: nuevos[0].nombre, origen: 'evento', total: 1 });
  assert.equal(e.rarezas[3], 1);
  assert.equal(e.stats.rarezas, 1);
});

test('rarezas: darRareza suma, emite y valida el índice', () => {
  const e = estadoNuevo(0, 1);
  const s = [];
  assert.equal(darRareza(e, 2, 'compra', s), true);
  assert.equal(darRareza(e, 2, 'guardian', s), true);
  assert.equal(darRareza(e, 99, 'compra', s), false);
  assert.equal(darRareza(e, -1, 'compra', s), false);
  assert.equal(s.length, 2);
  assert.equal(s[1].total, 2);
  assert.equal(totalRarezas(e), 2);
});

test('rarezas: el bono crece con la colección', () => {
  const e = estadoNuevo(0, 1);
  const medir = () => {
    const ef = efectosNeutros();
    aplicarRarezas(ef, e);
    return { global: ef.prodMult.aNumero(), c0: ef.prodMultCriatura[0].aNumero() };
  };
  const cero = medir();
  assert.deepEqual(cero, { global: 1, c0: 1 });
  e.rarezas[0] = 1;
  const uno = medir();
  e.rarezas[0] = 3;
  e.rarezas[5] = 2;
  const cinco = medir();
  assert.ok(uno.global > cero.global && cinco.global > uno.global);
  assert.ok(uno.c0 > 1 && cinco.c0 > uno.c0);
  assert.ok(bonoColeccion(e) > 0);
});

test('rarezas: el bono rinde cada vez menos y nunca pasa ×1,5 por criatura ni ×2 por colección', () => {
  const e = estadoNuevo(0, 1);
  const medir = (r0, resto) => {
    e.rarezas.fill(resto);
    e.rarezas[0] = r0;
    const ef = efectosNeutros();
    aplicarRarezas(ef, e);
    return { global: ef.prodMult.aNumero(), c0: ef.prodMultCriatura[0].aNumero() };
  };
  const a = medir(1, 0).c0 - 1;
  const b = medir(2, 0).c0 - medir(1, 0).c0;
  const c = medir(3, 0).c0 - medir(2, 0).c0;
  assert.ok(a > b && b > c, 'decreciente');
  const tope = medir(1e6, 1e6);
  assert.ok(tope.c0 <= 1.5 && tope.c0 > 1.49, `criatura ×${tope.c0}`);
  assert.ok(tope.global <= 2 && tope.global > 1.99, `colección ×${tope.global}`);
  assert.ok(bonoColeccion(e) <= 100);
});
