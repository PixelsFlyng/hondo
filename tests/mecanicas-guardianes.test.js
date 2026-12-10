import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo, efectosNeutros, reglasNormales, TIPOS_GUARDIAN } from '../js/nucleo/estado.js';
import {
  GUARDIANES, actualizarGuardian, aplicarGuardianes, costoReintento, golpearGuardian, infoGuardian,
  reintentarGuardian, revisarGuardian,
} from '../js/nucleo/guardianes.js';

const reglas = reglasNormales();
const ef = efectosNeutros();
const enZona = (z) => {
  const e = estadoNuevo(0, 5);
  e.zona = z;
  e.stats.zonaMax = z;
  e.criaturas[0] = 20;
  e.criaturas[1] = 5;
  return e;
};
const vencer = (e, s) => {
  let r;
  for (let k = 0; k < 1000 && e.guardian.activo; k++) r = golpearGuardian(e, ef, reglas, s);
  return r;
};

test('guardianes: uno por tipo, con nombre y descripción', () => {
  assert.deepEqual(GUARDIANES.map((g) => g.id), TIPOS_GUARDIAN);
  for (const g of GUARDIANES) assert.ok(g.nombre.length > 0 && g.descripcion.length > 0);
});

test('guardianes: no antes de la zona 10; aparece al llegar, con vida y tiempo', () => {
  const e = enZona(9);
  assert.equal(revisarGuardian(e, ef, reglas, []), false);
  e.zona = 10;
  e.stats.zonaMax = 10;
  const s = [];
  assert.equal(revisarGuardian(e, ef, reglas, s), true);
  assert.deepEqual(s, [{ tipo: 'guardian-aparece', guardian: 'anguilon', nombre: GUARDIANES[0].nombre, zona: 10 }]);
  const a = e.guardian.activo;
  assert.equal(a.zona, 10);
  assert.ok(a.vida === a.vidaMax && a.vidaMax > 0);
  assert.ok(a.restante === a.duracion && a.duracion > 0);
  assert.equal(e.guardian.ultimo, 10);
  assert.equal(revisarGuardian(e, ef, reglas, []), false);
  const info = infoGuardian(e, ef, reglas);
  assert.equal(info.activo.zona, 10);
  assert.equal(info.reintento, null);
});

test('guardianes: si se salta zonas, aparece en el múltiplo más hondo', () => {
  const e = enZona(37);
  const s = [];
  revisarGuardian(e, ef, reglas, s);
  assert.equal(e.guardian.activo.zona, 30);
  assert.equal(e.guardian.activo.tipo, TIPOS_GUARDIAN[2]);
});

test('guardianes: ignorarlo deja escapado, espera y no baja nada', () => {
  const e = enZona(10);
  e.luz = D.de(12345);
  revisarGuardian(e, ef, reglas, []);
  const antes = { luz: e.luz, criaturas: [...e.criaturas], stats: JSON.stringify(e.stats) };
  const s = [];
  for (let t = 0; t < 30; t++) actualizarGuardian(e, 1, ef, reglas, s);
  assert.equal(e.guardian.activo, null);
  assert.equal(e.guardian.escapado, 10);
  assert.ok(e.guardian.espera > 0);
  const fin = s.find((x) => x.tipo === 'guardian-fin');
  assert.deepEqual(fin, { tipo: 'guardian-fin', guardian: 'anguilon', nombre: GUARDIANES[0].nombre, zona: 10, vencido: false, premio: null, fraccion: 0 });
  assert.ok(e.luz.igual(antes.luz));
  assert.deepEqual(e.criaturas, antes.criaturas);
  assert.equal(JSON.stringify(e.stats), antes.stats);
  // Durante la espera no aparece otro, aunque pase a la zona 20.
  e.zona = 20;
  e.stats.zonaMax = 20;
  assert.equal(revisarGuardian(e, ef, reglas, []), false);
});

test('guardianes: en la ausencia se va sin vencer', () => {
  const e = enZona(10);
  revisarGuardian(e, ef, reglas, []);
  const s = [];
  actualizarGuardian(e, 3600, ef, reglas, s, true);
  assert.equal(e.guardian.activo, null);
  assert.equal(e.guardian.escapado, 10);
  assert.equal(s[0].vencido, false);
});

test('guardianes: vencerlo en zona nueva sube vencidoMax, da luz y el bono permanente', () => {
  const e = enZona(10);
  revisarGuardian(e, ef, reglas, []);
  const s = [];
  const r = vencer(e, s);
  assert.deepEqual(r, { ok: true, vencido: true, danio: 1 });
  assert.equal(e.guardian.vencidoMax, 10);
  assert.equal(e.stats.guardianes, 1);
  assert.ok(e.luz.mayor(0));
  const fin = s.find((x) => x.tipo === 'guardian-fin');
  assert.equal(fin.vencido, true);
  assert.match(fin.premio, /para siempre/);
  assert.ok(fin.fraccion > 0 && fin.fraccion <= 1);
  const e1 = efectosNeutros();
  aplicarGuardianes(e1, e);
  assert.ok(e1.prodMult.mayor(1));
  e.guardian.vencidoMax = 50;
  const e2 = efectosNeutros();
  aplicarGuardianes(e2, e);
  assert.ok(e2.prodMult.mayor(e1.prodMult));
  assert.equal(golpearGuardian(e, ef, reglas, []).ok, false);
});

test('guardianes: vencer uno ya vencido da una rareza', () => {
  const e = enZona(10);
  e.guardian.vencidoMax = 20;
  revisarGuardian(e, ef, reglas, []);
  const s = [];
  vencer(e, s);
  const rareza = s.find((x) => x.tipo === 'rareza');
  assert.equal(rareza.origen, 'guardian');
  assert.ok(e.criaturas[rareza.i] > 0);
  assert.equal(e.stats.rarezas, 1);
  assert.equal(e.guardian.vencidoMax, 20);
});

test('guardianes: el autotoque le hace un daño chico', () => {
  const e = enZona(10);
  revisarGuardian(e, ef, reglas, []);
  const conAuto = { ...efectosNeutros(), autotoquePorSeg: 4 };
  const vida = e.guardian.activo.vida;
  actualizarGuardian(e, 1, conAuto, reglas, []);
  assert.ok(e.guardian.activo.vida < vida && e.guardian.activo.vida > vida - 2);
});

test('guardianes: el reintento cobra y lo trae; sin luz, no', () => {
  const e = enZona(10);
  revisarGuardian(e, ef, reglas, []);
  for (let t = 0; t < 30; t++) actualizarGuardian(e, 1, ef, reglas, []);
  const costo = costoReintento(e, ef, reglas);
  assert.ok(costo.mayor(0));
  assert.equal(infoGuardian(e, ef, reglas).reintento.zona, 10);
  assert.equal(infoGuardian(e, ef, reglas).reintento.asequible, false);
  assert.equal(reintentarGuardian(e, ef, reglas, []).motivo, 'No te alcanza la luz.');
  e.luz = costo.mult(2);
  const s = [];
  assert.deepEqual(reintentarGuardian(e, ef, reglas, s), { ok: true });
  assert.ok(e.luz.igual(costo.mult(2).restar(costo)));
  assert.equal(e.guardian.activo.zona, 10);
  assert.equal(s[0].tipo, 'guardian-aparece');
  vencer(e, []);
  assert.equal(e.guardian.escapado, 0);
  assert.equal(reintentarGuardian(e, ef, reglas, []).ok, false);
});

test('guardianes: otra partida (ultimo = 0) lo vuelve a traer al pasar por la zona', () => {
  const e = enZona(10);
  revisarGuardian(e, ef, reglas, []);
  vencer(e, []);
  e.guardian.ultimo = 0;
  e.guardian.espera = 0;
  assert.equal(revisarGuardian(e, ef, reglas, []), true);
});

test('guardianes: un escapado que no es múltiplo de 10 (partida editada) igual trae un tipo válido', () => {
  for (const z of [5, 15, 999]) {
    const e = enZona(z);
    e.guardian.escapado = z;
    e.luz = D.de(1e12);
    const s = [];
    assert.equal(reintentarGuardian(e, ef, reglas, s).ok, true);
    assert.ok(TIPOS_GUARDIAN.includes(e.guardian.activo.tipo));
    assert.ok(typeof s[0].nombre === 'string' && s[0].nombre !== '???');
  }
});

test('guardianes: uno más hondo saca el reintento del que se escapó', () => {
  const e = enZona(10);
  const s = [];
  revisarGuardian(e, ef, reglas, s);
  actualizarGuardian(e, 1000, ef, reglas, s);
  assert.equal(e.guardian.escapado, 10);
  e.guardian.espera = 0;
  e.zona = 20;
  e.stats.zonaMax = 20;
  assert.equal(revisarGuardian(e, ef, reglas, s), true);
  assert.equal(e.guardian.escapado, 0);
  vencer(e, s);
  assert.equal(infoGuardian(e, ef, reglas).reintento, null);
});
