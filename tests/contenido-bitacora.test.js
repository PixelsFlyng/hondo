import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoNuevo, efectosNeutros } from '../js/nucleo/estado.js';
import { D } from '../js/nucleo/num.js';
import { CRIATURAS } from '../js/nucleo/criaturas.js';
import { ENTRADAS, FRAGMENTOS, GRUPOS_BITACORA } from '../js/nucleo/bitacora-datos.js';
import { revisarBitacora, bitacoraDeSucesos, aplicarBitacora, infoBitacora } from '../js/nucleo/bitacora.js';
import { SECRETOS, SECRETOS_INTERACCION, descubrirSecreto, revisarSecretos, secretosDeSucesos } from '../js/nucleo/secretos.js';
import { LOGROS } from '../js/nucleo/logros.js';

const ID = /^[a-z][a-z0-9-]{0,31}$/;

test('hay al menos 50 entradas y 20 fragmentos, con ids únicos y válidos', () => {
  assert.ok(ENTRADAS.length >= 50);
  assert.ok(FRAGMENTOS.length >= 20);
  const ids = [...ENTRADAS, ...FRAGMENTOS].map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, ID);
  for (const x of ENTRADAS) {
    assert.ok(x.nombre && x.texto, x.id);
    assert.ok(GRUPOS_BITACORA.some((g) => g.id === x.grupo));
  }
  for (const f of FRAGMENTOS) assert.ok(f.titulo && f.texto);
});

test('con criaturas y zona alta se descubren las que corresponden', () => {
  const e = estadoNuevo(0, 1);
  e.criaturas[0] = 5;
  e.criaturas[3] = 1;
  e.stats.zonaMax = 30;
  const sucesos = [];
  revisarBitacora(e, sucesos);
  for (const id of ['cr-plancton', 'cr-linterna', 'zn-5', 'zn-25', 'fr-01', 'fr-04']) assert.ok(e.bitacora.includes(id), id);
  assert.ok(!e.bitacora.includes('cr-medusa'));
  assert.ok(!e.bitacora.includes('zn-50'));
  assert.ok(sucesos.some((s) => s.tipo === 'bitacora' && s.id === 'cr-plancton'));
  assert.ok(sucesos.some((s) => s.tipo === 'fragmento' && s.id === 'fr-01'));
  const n = sucesos.length;
  revisarBitacora(e, sucesos);
  assert.equal(sucesos.length, n);
  assert.equal(new Set(e.bitacora).size, e.bitacora.length);
});

test('un grupo completo emite y da su bono', () => {
  const e = estadoNuevo(0, 1);
  const ef0 = efectosNeutros();
  aplicarBitacora(ef0, e);
  assert.ok(ef0.prodMult.igual(1));
  e.criaturas = e.criaturas.map(() => 1);
  const sucesos = [];
  revisarBitacora(e, sucesos);
  const g = sucesos.filter((s) => s.tipo === 'grupo-bitacora');
  assert.equal(g.length, 1);
  assert.equal(g[0].grupo, 'criaturas');
  const ef = efectosNeutros();
  aplicarBitacora(ef, e);
  assert.ok(ef.prodMult.mayor(1));
  assert.equal(infoBitacora(e).grupos.find((x) => x.id === 'criaturas').completo, true);
});

test('guardianes y eventos se descubren por sucesos', () => {
  const e = estadoNuevo(0, 1);
  const sucesos = [];
  bitacoraDeSucesos(e, [
    { tipo: 'guardian-fin', guardian: 'anguilon', vencido: false },
    { tipo: 'guardian-fin', guardian: 'serpiente', vencido: true },
    { tipo: 'evento-fin', evento: 'ballena', atrapado: true },
    { tipo: 'evento-fin', evento: 'dorado', atrapado: false },
    { tipo: 'guardian-fin', guardian: 'inventado', vencido: true },
  ], sucesos);
  assert.deepEqual([...e.bitacora].sort(), ['ev-ballena', 'gd-serpiente']);
});

test('la pista secreta aparece recién con 3 secretos', () => {
  const e = estadoNuevo(0, 1);
  assert.equal(infoBitacora(e).pistaSecreta, null);
  e.secretos = ['secreto-nombre', 'secreto-quieto'];
  assert.equal(infoBitacora(e).pistaSecreta, null);
  e.secretos.push('secreto-mantener');
  assert.equal(typeof infoBitacora(e).pistaSecreta, 'string');
  const info = infoBitacora(e);
  assert.equal(info.total, ENTRADAS.length);
  assert.equal(info.fragmentosTotal, FRAGMENTOS.length);
  assert.equal(info.grupos.reduce((a, g) => a + g.total, 0), ENTRADAS.length);
  const noDesc = info.grupos[0].entradas.find((x) => !x.descubierta);
  assert.equal(noDesc.nombre, '???');
});

test('hay 12 secretos con ids únicos y un logro oculto cada uno', () => {
  assert.equal(SECRETOS.length, 12);
  assert.equal(new Set(SECRETOS.map((s) => s.id)).size, 12);
  assert.equal(SECRETOS_INTERACCION.length, 6);
  for (const s of SECRETOS) {
    const logro = LOGROS.find((l) => l.id === s.id);
    assert.ok(logro && logro.oculto, s.id);
    assert.match(s.id, ID);
  }
});

test('descubrirSecreto solo acepta los de interacción', () => {
  const e = estadoNuevo(0, 1);
  const sucesos = [];
  assert.deepEqual(descubrirSecreto(e, 'secreto-nombre', sucesos), { ok: true, nuevo: true });
  assert.deepEqual(descubrirSecreto(e, 'secreto-nombre', sucesos), { ok: true, nuevo: false });
  assert.equal(descubrirSecreto(e, 'secreto-espejo', sucesos).ok, false);
  assert.equal(descubrirSecreto(e, '__proto__', sucesos).ok, false);
  assert.equal(descubrirSecreto(e, 7, sucesos).ok, false);
  assert.deepEqual(e.secretos, ['secreto-nombre']);
  assert.equal(sucesos.length, 1);
});

test('los secretos de núcleo salen del estado y de los sucesos', () => {
  const e = estadoNuevo(0, 1);
  revisarSecretos(e, []);
  assert.deepEqual(e.secretos, []);
  e.criaturas = e.criaturas.map((_, i) => (i < 5 ? 8 : 0));
  e.habilidades.activa = [1, 1, 1, 1];
  e.zona = 20;
  e.rarezas[2] = 2;
  e.luz = D.de(12321);
  const sucesos = [];
  revisarSecretos(e, sucesos);
  for (const id of ['secreto-espejo', 'secreto-cuatro', 'secreto-austero', 'secreto-gemelas', 'secreto-capicua']) {
    assert.ok(e.secretos.includes(id), id);
  }
  secretosDeSucesos(e, [{ tipo: 'guardian-fin', vencido: true, fraccion: 0.5 }], sucesos);
  assert.ok(!e.secretos.includes('secreto-perfecto'));
  secretosDeSucesos(e, [{ tipo: 'guardian-fin', vencido: true, fraccion: 0.9 }], sucesos);
  assert.ok(e.secretos.includes('secreto-perfecto'));
});

test('la bitácora cubre una entrada por criatura y por rareza', () => {
  for (const c of CRIATURAS) {
    assert.ok(ENTRADAS.some((x) => x.id === `cr-${c.id}`));
    assert.ok(ENTRADAS.some((x) => x.id === `rz-${c.id}`));
  }
});
