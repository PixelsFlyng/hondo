import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo, efectosNeutros, reglasNormales, IDS_HABILIDAD } from '../js/nucleo/estado.js';
import {
  HABILIDADES, AURA_MULT, actualizarHabilidades, aplicarHabilidades, cargarPorToque, infoHabilidades, usarHabilidad,
} from '../js/nucleo/habilidades.js';

const reglas = reglasNormales();
const nuevo = () => {
  const e = estadoNuevo(0, 3);
  e.stats.zonaMax = 10;
  e.stats.emersiones = 5;
  return e;
};
const tipos = (s) => s.map((x) => x.tipo);

test('habilidades: 4 en el orden de IDS_HABILIDAD', () => {
  assert.deepEqual(HABILIDADES.map((h) => h.id), IDS_HABILIDAD);
  for (const h of HABILIDADES) assert.ok(h.duracion > 0 && h.recarga > 0 && h.pista.length > 0);
});

test('habilidades: se cargan con el tiempo y con toques; avisa una vez al llenarse', () => {
  const e = nuevo();
  const ef = efectosNeutros();
  const s = [];
  actualizarHabilidades(e, HABILIDADES[0].recarga / 2, ef, reglas, s);
  assert.ok(Math.abs(e.habilidades.carga[0] - 0.5) < 1e-9);
  const antes = e.habilidades.carga[0];
  cargarPorToque(e, ef, reglas);
  assert.ok(e.habilidades.carga[0] > antes);
  actualizarHabilidades(e, HABILIDADES[0].recarga, ef, reglas, s);
  assert.equal(e.habilidades.carga[0], 1);
  assert.equal(s.filter((x) => x.tipo === 'habilidad-lista' && x.k === 0).length, 1);
  actualizarHabilidades(e, 10, ef, reglas, s);
  assert.equal(s.filter((x) => x.tipo === 'habilidad-lista' && x.k === 0).length, 1);
});

test('habilidades: bloqueadas no cargan ni se usan', () => {
  const e = estadoNuevo(0, 3);
  actualizarHabilidades(e, 1000, efectosNeutros(), reglas, []);
  assert.deepEqual(e.habilidades.carga, [0, 0, 0, 0]);
  e.habilidades.carga[0] = 1;
  assert.equal(usarHabilidad(e, 0, efectosNeutros(), reglas, []).motivo, 'Todavía no la destrabaste.');
  const info = infoHabilidades(e, efectosNeutros(), reglas);
  assert.equal(info.visible, false);
  assert.equal(info.lista.length, 4);
  assert.equal(info.lista[0].nombre, '???');
});

test('habilidades: usar sin carga falla; con carga dura lo que dice y vuelve a cargarse', () => {
  const e = nuevo();
  const ef = efectosNeutros();
  const s = [];
  assert.equal(usarHabilidad(e, 0, ef, reglas, s).ok, false);
  for (const k of [-1, 4, 1.5, '0', null]) assert.equal(usarHabilidad(e, k, ef, reglas, s).motivo, 'Esa habilidad no existe.');
  e.habilidades.carga[0] = 1;
  assert.deepEqual(usarHabilidad(e, 0, ef, reglas, s), { ok: true });
  const dura = HABILIDADES[0].duracion;
  assert.deepEqual(s.at(-1), { tipo: 'habilidad', k: 0, id: 'aura', nombre: 'Aura', duracion: dura, auto: false });
  assert.equal(e.habilidades.activa[0], dura);
  assert.equal(e.habilidades.carga[0], 0);
  assert.equal(e.stats.habilidades, 1);
  assert.equal(usarHabilidad(e, 0, ef, reglas, s).ok, false);
  const ef2 = efectosNeutros();
  aplicarHabilidades(ef2, e);
  assert.ok(ef2.prodMult.igual(AURA_MULT));
  for (let t = 0; t < dura; t++) actualizarHabilidades(e, 1, ef, reglas, s);
  assert.equal(e.habilidades.activa[0], 0);
  assert.equal(s.filter((x) => x.tipo === 'habilidad-fin').length, 1);
  assert.ok(e.habilidades.carga[0] > 0);
  const ef3 = efectosNeutros();
  aplicarHabilidades(ef3, e);
  assert.ok(ef3.prodMult.igual(1));
});

test('habilidades: frenesí toca solo (sube luz y combo); llamado invoca un evento; hondura sube metros', () => {
  const e = nuevo();
  const ef = efectosNeutros();
  const s = [];
  e.habilidades.carga = [1, 1, 1, 1];
  usarHabilidad(e, 1, ef, reglas, s);
  aplicarHabilidades(ef, e);
  assert.ok(ef.frenesiPorSeg > 0);
  actualizarHabilidades(e, 1, ef, reglas, s);
  assert.ok(e.combo > 0);
  assert.ok(e.luz.mayor(0));
  usarHabilidad(e, 2, ef, reglas, s);
  assert.ok(tipos(s).includes('evento-aparece'));
  usarHabilidad(e, 3, ef, reglas, s);
  const ef2 = efectosNeutros();
  aplicarHabilidades(ef2, e);
  assert.ok(ef2.metrosMult > 1 && ef2.eventoRecompensa > 1);
});

test('habilidades: auto con los tres flags la usa sola; con uno apagado, no; nunca en ausencia', () => {
  const prep = () => {
    const e = nuevo();
    e.habilidades.carga = [1, 0, 0, 0];
    e.autos.habilidades = true;
    const ef = efectosNeutros();
    ef.autoHabilidades = true;
    return { e, ef };
  };
  let { e, ef } = prep();
  const s = [];
  actualizarHabilidades(e, 0.1, ef, reglas, s);
  assert.ok(e.habilidades.activa[0] > 0);
  assert.equal(s.find((x) => x.tipo === 'habilidad').auto, true);
  ({ e, ef } = prep());
  e.autos.habilidades = false;
  actualizarHabilidades(e, 0.1, ef, reglas, []);
  assert.equal(e.habilidades.activa[0], 0);
  ({ e, ef } = prep());
  ef.autoHabilidades = false;
  actualizarHabilidades(e, 0.1, ef, reglas, []);
  assert.equal(e.habilidades.activa[0], 0);
  ({ e, ef } = prep());
  actualizarHabilidades(e, 0.1, ef, { ...reglas, autosActivos: false }, []);
  assert.equal(e.habilidades.activa[0], 0);
  ({ e, ef } = prep());
  const so = [];
  actualizarHabilidades(e, 3600, ef, reglas, so, true);
  assert.equal(e.habilidades.activa[0], 0);
  assert.ok(!tipos(so).includes('habilidad-lista'));
});

test('habilidades: reglas.habilidadesActivas = false no carga ni deja usar', () => {
  const e = nuevo();
  const r = { ...reglas, habilidadesActivas: false };
  actualizarHabilidades(e, 1000, efectosNeutros(), r, []);
  cargarPorToque(e, efectosNeutros(), r);
  assert.deepEqual(e.habilidades.carga, [0, 0, 0, 0]);
  e.habilidades.carga[0] = 1;
  assert.match(usarHabilidad(e, 0, efectosNeutros(), r, []).motivo, /desafío/);
  const info = infoHabilidades(e, efectosNeutros(), r);
  assert.equal(info.bloqueadasPorReglas, true);
  assert.equal(info.lista[0].lista, false);
});

test('infoHabilidades: forma del contrato', () => {
  const e = nuevo();
  e.habilidades.carga[0] = 1;
  e.luz = D.de(10);
  const info = infoHabilidades(e, efectosNeutros(), reglas);
  assert.equal(info.visible, true);
  assert.deepEqual(Object.keys(info.lista[0]).sort(),
    ['k', 'id', 'nombre', 'descripcion', 'desbloqueada', 'pista', 'carga', 'activa', 'duracion', 'lista'].sort());
  assert.equal(info.lista[0].lista, true);
  assert.equal(info.lista[1].lista, false);
});
