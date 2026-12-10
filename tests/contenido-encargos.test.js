import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoNuevo, efectosNeutros, reglasNormales, TIPOS_ENCARGO } from '../js/nucleo/estado.js';
import {
  encargosDesbloqueados, revisarEncargos, cobrarEncargo, descartarEncargo, actualizarEncargos,
  contarListos, infoEncargos,
} from '../js/nucleo/encargos.js';

function partida(semilla = 7) {
  const e = estadoNuevo(0, semilla);
  e.stats.compras = 20;
  e.stats.zonaMax = 6;
  e.zona = 6;
  e.criaturas[0] = 10;
  return e;
}
const tipos = (e) => e.encargos.lista.map((x) => x.tipo);

test('no hay encargos hasta pasados los primeros minutos', () => {
  const e = estadoNuevo(0, 1);
  assert.equal(encargosDesbloqueados(e), false);
  revisarEncargos(e, efectosNeutros(), reglasNormales(), []);
  assert.equal(e.encargos.lista.length, 0);
  assert.equal(infoEncargos(e, efectosNeutros(), reglasNormales()).visible, false);
});

test('siempre hay 3 encargos de tipos distintos y válidos', () => {
  const e = partida();
  revisarEncargos(e, efectosNeutros(), reglasNormales(), []);
  assert.equal(e.encargos.lista.length, 3);
  assert.equal(new Set(tipos(e)).size, 3);
  for (const t of tipos(e)) assert.ok(TIPOS_ENCARGO.includes(t));
});

test('solo salen tipos que se pueden hacer ahora', () => {
  const e = estadoNuevo(0, 3);
  e.stats.compras = 10;
  const reglas = { ...reglasNormales(), eventosActivos: false, habilidadesActivas: false, mejorasActivas: false };
  revisarEncargos(e, efectosNeutros(), reglas, []);
  assert.ok(e.encargos.lista.length >= 1);
  for (const t of tipos(e)) assert.ok(['tocar', 'comprar', 'zona'].includes(t), t);
});

test('un encargo completo avisa una sola vez', () => {
  const e = partida();
  const sucesos = [];
  revisarEncargos(e, efectosNeutros(), reglasNormales(), sucesos);
  e.stats.toques += 1e6; e.stats.compras += 1e6; e.stats.eventos += 1e6; e.stats.habilidades += 1e6;
  revisarEncargos(e, efectosNeutros(), reglasNormales(), sucesos);
  revisarEncargos(e, efectosNeutros(), reglasNormales(), sucesos);
  const avisos = sucesos.filter((s) => s.tipo === 'encargo-listo');
  assert.ok(avisos.length >= 1);
  assert.equal(new Set(avisos.map((a) => a.id)).size, avisos.length);
});

test('cobrar uno completo da luz y pone otro al toque; uno incompleto no se cobra', () => {
  const e = partida();
  const ef = efectosNeutros();
  const reglas = reglasNormales();
  revisarEncargos(e, ef, reglas, []);
  const id = e.encargos.lista[0].id;
  assert.equal(cobrarEncargo(e, id, ef, reglas, []).ok, false);
  assert.equal(cobrarEncargo(e, 999, ef, reglas, []).ok, false);
  assert.equal(cobrarEncargo(e, '1', ef, reglas, []).ok, false);
  e.encargos.lista[0].avisado = true;
  assert.equal(contarListos(e), 1);
  const sucesos = [];
  const antes = e.luz;
  const r = cobrarEncargo(e, id, ef, reglas, sucesos);
  assert.equal(r.ok, true);
  assert.ok(e.luz.mayor(antes));
  assert.equal(e.stats.encargos, 1);
  assert.equal(e.encargos.lista.length, 3);
  assert.ok(!e.encargos.lista.some((x) => x.id === id));
  assert.equal(new Set(tipos(e)).size, 3);
  assert.deepEqual(sucesos.map((s) => s.tipo), ['encargo-cobrado']);
});

test('descartar respeta la espera', () => {
  const e = partida();
  revisarEncargos(e, efectosNeutros(), reglasNormales(), []);
  const id = e.encargos.lista[1].id;
  assert.equal(descartarEncargo(e, id).ok, true);
  assert.equal(e.encargos.lista.length, 3);
  assert.ok(e.encargos.descarteEn > 0);
  assert.equal(infoEncargos(e, efectosNeutros(), reglasNormales()).puedeDescartar, false);
  assert.equal(descartarEncargo(e, e.encargos.lista[0].id).ok, false);
  actualizarEncargos(e, 1000);
  assert.equal(e.encargos.descarteEn, 0);
  assert.equal(descartarEncargo(e, e.encargos.lista[0].id).ok, true);
});

test('misma semilla, mismos encargos', () => {
  const a = partida(11);
  const b = partida(11);
  revisarEncargos(a, efectosNeutros(), reglasNormales(), []);
  revisarEncargos(b, efectosNeutros(), reglasNormales(), []);
  assert.deepEqual(a.encargos.lista, b.encargos.lista);
});

test('un encargo de zona o mejora se reajusta si la partida se reinicia', () => {
  const e = partida();
  e.mejoras = ['a', 'b'];
  const ef = efectosNeutros();
  const reglas = reglasNormales();
  for (let i = 0; i < 5 && !tipos(e).includes('zona'); i++) {
    e.encargos.lista = [];
    revisarEncargos(e, ef, reglas, []);
  }
  const z = e.encargos.lista.find((x) => x.tipo === 'zona');
  assert.ok(z);
  assert.ok(z.meta > e.zona);
  e.zona = 0;
  revisarEncargos(e, ef, reglas, []);
  const z2 = e.encargos.lista.find((x) => x.tipo === 'zona');
  assert.ok(z2.meta <= 12, 'la meta vuelve a estar cerca');
});

test('infoEncargos tiene la forma de la fachada', () => {
  const e = partida();
  revisarEncargos(e, efectosNeutros(), reglasNormales(), []);
  const info = infoEncargos(e, efectosNeutros(), reglasNormales());
  assert.equal(info.visible, true);
  assert.equal(info.lista.length, 3);
  for (const x of info.lista) {
    assert.ok(x.texto && x.premio.startsWith('+'));
    assert.ok(x.progreso >= 0 && x.progreso <= 1);
    assert.equal(x.completo, false);
  }
});

test('no se ofrece un encargo de mejoras antes de que exista la tienda', () => {
  const e = partida();
  e.stats.compras = 20;
  for (let i = 0; i < 20; i++) {
    e.encargos.lista = [];
    revisarEncargos(e, efectosNeutros(), reglasNormales(), []);
    assert.ok(!tipos(e).includes('mejora'));
  }
  e.stats.compras = 1000;
  e.encargos.lista = [];
  let visto = false;
  for (let i = 0; i < 40 && !visto; i++) {
    e.encargos.lista = [];
    revisarEncargos(e, efectosNeutros(), reglasNormales(), []);
    visto = tipos(e).includes('mejora');
  }
  assert.ok(visto);
});

test('un encargo que un desafio vuelve imposible se cambia por otro', () => {
  const e = partida();
  e.stats.compras = 1000;
  e.encargos.lista = [{ id: 90, tipo: 'mejora', meta: 5, base: 2, premio: 6, avisado: false },
    { id: 91, tipo: 'eventos', meta: 3, base: 0, premio: 8, avisado: false },
    { id: 92, tipo: 'habilidad', meta: 1, base: 0, premio: 6, avisado: false }];
  e.encargos.proximoId = 100;
  const reglas = { ...reglasNormales(), mejorasActivas: false, eventosActivos: false, habilidadesActivas: false };
  revisarEncargos(e, efectosNeutros(), reglas, []);
  for (const t of tipos(e)) assert.ok(['tocar', 'comprar', 'zona'].includes(t), t);
  assert.equal(new Set(tipos(e)).size, tipos(e).length);
});
