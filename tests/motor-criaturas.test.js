import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo, efectosNeutros, reglasNormales, TIPOS_DIBUJO } from '../js/nucleo/estado.js';
import {
  CRIATURAS, costoCriatura, maxAsequible, cantidadCompra, comprarCriatura, multHitos, proximoHito,
  infoCriatura, criaturaDesbloqueada,
} from '../js/nucleo/criaturas.js';
import { prodCriatura, prodPorSegundo } from '../js/nucleo/produccion.js';

const ef = efectosNeutros();
const reglas = reglasNormales();
const nuevo = () => estadoNuevo(0, 3);

test('12 criaturas con datos válidos y costos crecientes', () => {
  assert.equal(CRIATURAS.length, 12);
  const ids = new Set();
  CRIATURAS.forEach((c, i) => {
    assert.match(c.id, /^[a-z][a-z0-9-]{0,31}$/);
    ids.add(c.id);
    assert.ok(c.nombre && c.descripcion);
    assert.ok(TIPOS_DIBUJO.includes(c.dibujo));
    assert.ok(c.hue >= 0 && c.hue < 360);
    if (i > 0) {
      assert.ok(c.costoBase.mayor(CRIATURAS[i - 1].costoBase));
      assert.ok(c.zonaDesbloqueo >= CRIATURAS[i - 1].zonaDesbloqueo);
    }
  });
  assert.equal(ids.size, 12);
});

test('costo exponencial y serie geométrica', () => {
  const e = nuevo();
  const c1 = costoCriatura(e, 0, 1, ef, reglas);
  assert.ok(c1.igual(10));
  e.criaturas[0] = 1;
  assert.ok(Math.abs(costoCriatura(e, 0, 1, ef, reglas).aNumero() - 11.5) < 1e-9);
  e.criaturas[0] = 0;
  // ×10 = suma de las 10 siguientes
  let suma = D.CERO;
  for (let k = 0; k < 10; k++) {
    e.criaturas[0] = k;
    suma = suma.sumar(costoCriatura(e, 0, 1, ef, reglas));
  }
  e.criaturas[0] = 0;
  assert.ok(Math.abs(costoCriatura(e, 0, 10, ef, reglas).div(suma).aNumero() - 1) < 1e-9);
  // costoMult, multCosto y razonCostoExtra encarecen; razonCostoMenos abarata con tope 1,03
  assert.ok(costoCriatura(e, 0, 1, { ...ef, costoMult: 2 }, reglas).igual(20));
  assert.ok(costoCriatura(e, 0, 1, ef, { ...reglas, multCosto: 3 }).igual(30));
  e.criaturas[0] = 10;
  const normal = costoCriatura(e, 0, 1, ef, reglas);
  assert.ok(costoCriatura(e, 0, 1, ef, { ...reglas, razonCostoExtra: 0.1 }).mayor(normal));
  const barato = costoCriatura(e, 0, 1, { ...ef, razonCostoMenos: 5 }, reglas);
  assert.ok(Math.abs(barato.aNumero() - 10 * 1.03 ** 10) < 1e-6);
});

test('compra ×1, ×10, ×100 y Máx', () => {
  const e = nuevo();
  e.zona = 50;
  e.luz = D.de('1e300');
  const s = [];
  assert.equal(comprarCriatura(e, 0, 1, ef, reglas, s).compradas, 1);
  assert.equal(comprarCriatura(e, 0, 10, ef, reglas, s).compradas, 10);
  assert.equal(comprarCriatura(e, 0, 100, ef, reglas, s).compradas, 100);
  assert.equal(e.criaturas[0], 111);
  assert.equal(e.stats.compras, 111);
  const max = maxAsequible(e, 1, ef, reglas);
  assert.ok(max > 100);
  const r = comprarCriatura(e, 1, 'max', ef, reglas, s);
  assert.equal(r.compradas, max);
  assert.ok(costoCriatura(e, 1, 1, ef, reglas).mayor(e.luz));
  assert.deepEqual(s.filter((x) => x.tipo === 'compra').map((x) => x.cantidad), [1, 10, 100, max]);
});

test('maxAsequible es exacto y Máx compra al menos 1', () => {
  const e = nuevo();
  for (const luz of [0, 9, 10, 21.5, 1e3, 1e6, 1e20]) {
    e.luz = D.de(luz);
    const n = maxAsequible(e, 0, ef, reglas);
    if (n > 0) assert.ok(costoCriatura(e, 0, n, ef, reglas).menorIg(e.luz));
    assert.ok(costoCriatura(e, 0, n + 1, ef, reglas).mayor(e.luz));
  }
  e.luz = D.de(5);
  assert.equal(cantidadCompra(e, 0, 'max', ef, reglas), 1);
  const r = comprarCriatura(e, 0, 'max', ef, reglas, []);
  assert.equal(r.ok, false);
  assert.ok(r.motivo);
  e.luz = D.de('1e1000');
  const n = maxAsequible(e, 0, ef, reglas);
  assert.ok(n > 16000 && costoCriatura(e, 0, n, ef, reglas).menorIg(e.luz));
  e.luz = D.de('1e100000');
  assert.equal(maxAsequible(e, 0, ef, reglas), 1e6);
});

test('no compra sin luz, bloqueada o con índice inválido', () => {
  const e = nuevo();
  const s = [];
  assert.equal(comprarCriatura(e, 0, 1, ef, reglas, s).ok, false);
  e.luz = D.de(1e20);
  assert.equal(comprarCriatura(e, 11, 1, ef, reglas, s).ok, false);
  assert.equal(comprarCriatura(e, 12, 1, ef, reglas, s).ok, false);
  assert.equal(comprarCriatura(e, -1, 1, ef, reglas, s).ok, false);
  assert.equal(comprarCriatura(e, 'x', 1, ef, reglas, s).ok, false);
  assert.equal(s.length, 0);
  assert.ok(e.luz.igual(1e20));
});

test('hitos: multiplican y emiten un suceso con el más alto cruzado', () => {
  assert.equal(proximoHito(0), 10);
  assert.equal(proximoHito(10), 25);
  assert.equal(proximoHito(199), 200);
  assert.equal(proximoHito(200), 300);
  assert.equal(proximoHito(1e9), null);
  assert.equal(multHitos(9, ef, reglas), 1);
  assert.equal(multHitos(10, ef, reglas), 2);
  assert.equal(multHitos(200, ef, reglas), 64);
  assert.equal(multHitos(300, ef, reglas), 128);
  assert.equal(multHitos(300, ef, { ...reglas, hitosActivos: false }), 1);
  assert.ok(Number.isFinite(multHitos(1e9, ef, reglas)));

  const e = nuevo();
  e.luz = D.de(1e10);
  const s = [];
  comprarCriatura(e, 0, 1, ef, reglas, s);
  const antes = prodCriatura(e, 0, ef, reglas);
  comprarCriatura(e, 0, 10, ef, reglas, s);
  const hitos = s.filter((x) => x.tipo === 'hito');
  assert.deepEqual(hitos, [{ tipo: 'hito', i: 0, cantidad: 10, mult: 2 }]);
  assert.ok(Math.abs(prodCriatura(e, 0, ef, reglas).div(antes).aNumero() - 22) < 1e-9);
  s.length = 0;
  comprarCriatura(e, 0, 100, ef, reglas, s);          // 11 → 111: cruza 25, 50 y 100
  assert.deepEqual(s.filter((x) => x.tipo === 'hito'), [{ tipo: 'hito', i: 0, cantidad: 100, mult: 8 }]);
  s.length = 0;
  comprarCriatura(e, 1, 10, ef, { ...reglas, hitosActivos: false }, s);
  assert.equal(s.filter((x) => x.tipo === 'hito').length, 0);
});

test('maxTipos bloquea tipos nuevos', () => {
  const e = nuevo();
  e.zona = 50;
  e.luz = D.de(1e30);
  const r2 = { ...reglas, maxTipos: 2 };
  assert.ok(comprarCriatura(e, 0, 1, ef, r2, []).ok);
  assert.ok(comprarCriatura(e, 1, 1, ef, r2, []).ok);
  const r = comprarCriatura(e, 2, 1, ef, r2, []);
  assert.equal(r.ok, false);
  assert.equal(infoCriatura(e, 2, ef, r2).bloqueadaPorReglas, true);
  assert.equal(infoCriatura(e, 2, ef, r2).asequible, false);
  assert.ok(comprarCriatura(e, 0, 1, ef, r2, []).ok);
});

test('infoCriatura: visible, bloqueada con pista y oculta', () => {
  const e = nuevo();
  const visibles = CRIATURAS.filter((c) => c.zonaDesbloqueo === 0).length;
  const info = CRIATURAS.map((_, i) => infoCriatura(e, i, ef, reglas));
  info.forEach((x, i) => assert.equal(x.estado, i < visibles ? 'visible' : i === visibles ? 'bloqueada' : 'oculta'));
  assert.match(info[visibles].pista, /^Aparece a los .+ m$/);
  assert.equal(info[0].pista, '');
  const campos = ['i', 'id', 'nombre', 'descripcion', 'dibujo', 'hue', 'estado', 'pista', 'cantidad', 'compra',
    'costo', 'asequible', 'prodUnidad', 'prodTotal', 'porcentaje', 'proximoHito', 'multHitos', 'bloqueadaPorReglas',
    'tiempo', 'rinde', 'rarezas', 'sinergias'];
  assert.deepEqual(Object.keys(info[0]).sort(), campos.sort());
  assert.equal(info[0].asequible, false);
  e.luz = D.de(1000);
  e.ajustes.compraCantidad = 10;
  const x = infoCriatura(e, 0, ef, reglas);
  assert.equal(x.compra, 10);
  assert.equal(x.asequible, true);
  assert.ok(x.prodUnidad.igual(0.5));
  comprarCriatura(e, 0, 10, ef, reglas, []);
  comprarCriatura(e, 1, 1, ef, reglas, []);
  const a = infoCriatura(e, 0, ef, reglas);
  const b = infoCriatura(e, 1, ef, reglas);
  assert.ok(Math.abs(a.porcentaje + b.porcentaje - 1) < 1e-9);
  assert.ok(a.prodTotal.sumar(b.prodTotal).igual(prodPorSegundo(e, ef, reglas)));
});

test('criaturaDesbloqueada: por zona o si ya tiene', () => {
  const e = nuevo();
  assert.equal(criaturaDesbloqueada(e, 11), false);
  e.criaturas[11] = 1;
  assert.equal(criaturaDesbloqueada(e, 11), true);
  e.criaturas[11] = 0;
  e.zona = CRIATURAS[11].zonaDesbloqueo;
  assert.equal(criaturaDesbloqueada(e, 11), true);
});
