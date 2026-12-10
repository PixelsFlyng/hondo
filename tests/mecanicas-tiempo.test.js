import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo, efectosNeutros, reglasNormales, MAX_EVENTOS_ACTIVOS } from '../js/nucleo/estado.js';
import { prodPorSegundo } from '../js/nucleo/produccion.js';
import { CRIATURAS, costoCriatura, infoCriatura, mejorCompra, tiempoHasta } from '../js/nucleo/criaturas.js';
import { mejorCompra as mejorCompraMotor } from '../js/nucleo/motor.js';
import { infoMejoras } from '../js/nucleo/mejoras.js';
import { actualizarEventos, invocarEvento } from '../js/nucleo/eventos.js';

const reglas = reglasNormales();

test('tiempo: lo que falta dividido la producción; 0 si alcanza; null sin producción', () => {
  const e = estadoNuevo(0, 1);
  assert.equal(infoCriatura(e, 0, efectosNeutros(), reglas).tiempo, null);
  e.criaturas[0] = 10;
  const ef = efectosNeutros();
  const prod = prodPorSegundo(e, ef, reglas);
  const costo = costoCriatura(e, 1, 1, ef, reglas);
  e.luz = D.de(40);
  const t = infoCriatura(e, 1, ef, reglas).tiempo;
  assert.ok(Math.abs(t - costo.restar(40).div(prod).aNumero()) < 1e-9);
  e.luz = costo;
  assert.equal(infoCriatura(e, 1, ef, reglas).tiempo, 0);
  assert.equal(tiempoHasta(e, costo.mult(2), D.CERO), null);
});

test('rinde: solo con ef.marcarMejor, y marca la más rendidora aunque no alcance la luz', () => {
  const e = estadoNuevo(0, 1);
  e.criaturas[0] = 30;
  e.criaturas[1] = 2;
  const ef = efectosNeutros();
  assert.ok(CRIATURAS.every((_, i) => infoCriatura(e, i, ef, reglas).rinde === false));
  ef.marcarMejor = true;
  const marcadas = CRIATURAS.map((_, i) => infoCriatura(e, i, ef, reglas).rinde);
  assert.equal(marcadas.filter(Boolean).length, 1);
  assert.equal(marcadas.indexOf(true), mejorCompra(e, ef, reglas, false));
  assert.equal(mejorCompra(e, ef, reglas), -1, 'sin luz no hay asequible');
});

test('mejorCompra sigue exportada desde motor.js', () => {
  assert.equal(mejorCompraMotor, mejorCompra);
});

test('infoMejoras: tiempo de las no compradas', () => {
  const e = estadoNuevo(0, 1);
  e.criaturas[0] = 10;
  e.stats.compras = 3;
  const info = infoMejoras(e, efectosNeutros(), reglas);
  const m = info.lista.find((x) => x.id === 'plancton-1');
  assert.ok(m.tiempo > 0);
  assert.equal(m.asequible, false);
});

test('eventos: invocarEvento crea uno ya (especial si hay) y respeta el máximo', () => {
  const e = estadoNuevo(0, 1);
  const s = [];
  assert.equal(invocarEvento(e, efectosNeutros(), s), true);
  assert.equal(s[0].evento, 'destello');
  const ef = { ...efectosNeutros(), eventosTipos: ['destello', 'burbuja'] };
  invocarEvento(e, ef, s);
  assert.equal(s[1].evento, 'burbuja');
  while (e.eventos.activos.length < MAX_EVENTOS_ACTIVOS) invocarEvento(e, ef, s);
  assert.equal(invocarEvento(e, ef, s), false);
});

test('eventos: reglas.eventoFrecuenciaMult acorta la espera', () => {
  const espera = (mult) => {
    const e = estadoNuevo(0, 4);
    e.eventos.siguienteEn = 0;
    actualizarEventos(e, 0.01, efectosNeutros(), { ...reglas, eventoFrecuenciaMult: mult }, []);
    return e.eventos.siguienteEn;
  };
  assert.ok(Math.abs(espera(2) - espera(1) / 2) < 1e-9);
});
