import test from 'node:test';
import assert from 'node:assert/strict';
import { crearRafaga, crearEsquinas, esquinaDe, crearQuieto, esMadrugada, crearAcumulador } from '../js/ui/secretos-ui.js';
import { tonica, corte, notasDe, ESCALAS } from '../js/ui/musica.js';
import { valorParcial } from '../js/ui/avisos.js';
import { crearNadadores } from '../js/ui/nadadores.js';
import { D } from '../js/nucleo/num.js';

test('ráfaga: 7 toques en menos de 4 s la disparan; lentos, no', () => {
  const r = crearRafaga(7, 4000);
  for (let i = 0; i < 6; i++) assert.equal(r.toque(i * 500), false);
  assert.equal(r.toque(3000), true);
  const lenta = crearRafaga(7, 4000);
  const res = Array.from({ length: 10 }, (_, i) => lenta.toque(i * 1000));
  assert.ok(res.every((x) => !x));
});

test('esquinas: horario en menos de 5 s; antihorario o lento, no', () => {
  assert.equal(esquinaDe(10, 10, 300, 400), 0);
  assert.equal(esquinaDe(290, 10, 300, 400), 1);
  assert.equal(esquinaDe(290, 390, 300, 400), 2);
  assert.equal(esquinaDe(10, 390, 300, 400), 3);
  assert.equal(esquinaDe(150, 200, 300, 400), -1);
  const h = crearEsquinas();
  assert.equal(h.toque(0, 0), false);
  assert.equal(h.toque(1, 1000), false);
  assert.equal(h.toque(2, 2000), false);
  assert.equal(h.toque(3, 3000), true);
  const anti = crearEsquinas();
  assert.ok([3, 2, 1, 0].every((c, i) => !anti.toque(c, i * 100)));
  const lento = crearEsquinas();
  assert.ok([0, 1, 2, 3].every((c, i) => !lento.toque(c, i * 2000)));
  const desde2 = crearEsquinas();
  assert.ok(![2, 3, 0].some((c, i) => desde2.toque(c, i * 100)));
  assert.equal(desde2.toque(1, 400), true);
});

test('quieto: 180 s visibles; la actividad y la pestaña oculta lo frenan', () => {
  const q = crearQuieto(180);
  for (let i = 0; i < 179; i++) assert.equal(q.tick(true), false);
  assert.equal(q.tick(true), true);
  const q2 = crearQuieto(5);
  q2.tick(true); q2.tick(true); q2.actividad();
  for (let i = 0; i < 4; i++) assert.equal(q2.tick(true), false);
  const q3 = crearQuieto(3);
  for (let i = 0; i < 20; i++) assert.equal(q3.tick(false), false);
});

test('madrugada y ambiente', () => {
  assert.equal(esMadrugada(new Date(2026, 0, 1, 3, 30)), true);
  assert.equal(esMadrugada(new Date(2026, 0, 1, 4, 0)), false);
  const a = crearAcumulador(30);
  assert.equal(a.sumar(29), false);
  assert.equal(a.sumar(NaN), false);
  assert.equal(a.sumar(1), true);
});

test('música: tónica sube un paso de la pentatónica por zona dentro de la octava', () => {
  assert.equal(tonica(0), 110);
  assert.ok(tonica(1) > tonica(0));
  assert.ok(Math.abs(tonica(5) - tonica(0)) < 1e-9);
  for (let z = 0; z < 20; z++) assert.ok(tonica(z) >= 110 && tonica(z) < 220);
  assert.equal(tonica(-3) > 0, true);
  assert.equal(tonica(NaN), 110);
});

test('música: pasabajos de 900 a 350 Hz y escala por capa', () => {
  assert.equal(corte(0), 900);
  assert.equal(corte(40), 350);
  assert.equal(corte(1000), 350);
  assert.equal(notasDe(0, 0).length, ESCALAS[0].length);
  assert.equal(notasDe(0, 1).length, 6);
  assert.equal(notasDe(0, 2).length, 3);
  assert.equal(notasDe(0, 99).length, 3);
  const [t, q, o] = notasDe(0, 2);
  assert.ok(Math.abs(q / t - 2 ** (7 / 12)) < 1e-9 && Math.abs(o / t - 2) < 1e-9);
});

test('cuenta de ausencia: D en escala logarítmica, números lineales', () => {
  const v = D.de('1e12');
  assert.ok(valorParcial(v, 1) === v);
  const mitad = valorParcial(v, 0.5);
  assert.ok(Math.abs(mitad.e - 6) <= 0);
  assert.equal(valorParcial(100, 0.25), 25);
  assert.equal(valorParcial(100, 2), 100);
  assert.ok(valorParcial(D.de(0), 0.5).esCero());
});

test('nadadores: cantidad por calidad y apartarse del toque', () => {
  const n = crearNadadores();
  n.fijarZona({ criatura: 'medusa', semilla: 7 });
  assert.equal(n.lista.length, 14);
  n.fijarCalidad(1);
  assert.equal(n.lista.length, 5);
  n.fijarCalidad(0);
  assert.equal(n.lista.length, 3);
  n.fijarCalidad(2);
  n.actualizar(0.016, 1, 375, 700);
  const objetivo = n.lista[0];
  const apartadas = n.reaccionar(objetivo.x + 5, objetivo.y + 5);
  assert.ok(apartadas >= 1);
  const antes = Math.hypot(objetivo.ox, objetivo.oy);
  for (let i = 0; i < 30; i++) n.actualizar(0.016, 1 + i * 0.016, 375, 700);
  assert.ok(Math.hypot(objetivo.ox, objetivo.oy) > antes);
  assert.equal(n.reaccionar(NaN, 0), 0);
  // vuelven cuando pasa la espera
  for (let i = 0; i < 400; i++) n.actualizar(0.016, 2 + i * 0.016, 375, 700);
  assert.ok(Math.hypot(objetivo.ox, objetivo.oy) < 1);
});

test('nadadores: las criaturas compradas suman y respetan el tope', () => {
  const n = crearNadadores();
  n.fijarZona({ criatura: 'plancton', semilla: 1 });
  n.fijarCriaturas(Array(12).fill(1e9), Array(12).fill('pez'));
  assert.ok(n.lista.length > 14 && n.lista.length <= 14 + 40);
  n.fijarCalidad(0);
  assert.ok(n.lista.length <= 3 + 12); // al menos una por criatura comprada
});
