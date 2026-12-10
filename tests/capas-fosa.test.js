import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo } from '../js/nucleo/estado.js';
import { validarEstado } from '../js/nucleo/guardado.js';
import { crearJuego } from '../js/nucleo/juego.js';
import { calcularEfectos, reglasActuales, tiposEventos } from '../js/nucleo/efectos.js';
import { DESCENSOS_FOSA, ECOS_FOSA, costoLeviatan, metaPresion, proximoHitoLeviatan } from '../js/nucleo/fosa.js';

const juegoDe = (e) => crearJuego(e, { ahora: () => 0 });

test('tocar fondo reinicia las capas 0 a 2 y da fragmentos', () => {
  const e = estadoNuevo(0, 1);
  e.descensosCiclo = DESCENSOS_FOSA;
  e.ecosCiclo = ECOS_FOSA.mult(9);
  e.ecos = D.de(77);
  e.perlas = D.de(5);
  e.abismo = { 'eco-luz': 3, 'auto-emerger': 1 };
  e.arrecife.celdas[12] = 'farol';
  e.desafiosHechos = { oscuridad: 2 };
  const j = juegoDe(e);
  assert.equal(j.infoFosa().disponible, true);
  const r = j.tocarFondo();
  assert.equal(r.ok, true);
  const d = j.estado;
  assert.ok(d.fragmentos.mayor(0));
  assert.ok(d.ecos.esCero() && d.ecosCiclo.esCero() && d.perlas.esCero());
  assert.equal(d.descensosCiclo, 0);
  assert.deepEqual(d.abismo, { 'auto-emerger': 1 });
  assert.ok(d.arrecife.celdas.every((c) => c === null));
  assert.deepEqual(d.desafiosHechos, { oscuridad: 2 });           // los premios de desafíos quedan
  assert.equal(d.stats.fondos, 1);
});

test('la presión empeora las reglas y sube los fragmentos', () => {
  const e = estadoNuevo(0, 1);
  e.fondos = 1;
  const normal = reglasActuales(e);
  e.presion.actual = 5;
  const dura = reglasActuales(e);
  assert.ok(dura.expProduccion < normal.expProduccion);
  assert.ok(dura.multCosto > normal.multCosto);
  const sin = calcularEfectos(e).fragmentosMult;
  e.presion.maxima = 5;
  assert.ok(calcularEfectos(e).fragmentosMult.mayor(sin));
  assert.ok(metaPresion(6) > metaPresion(5));
});

test('elegir presión: solo hasta la máxima superada + 1, y se aplica en la próxima partida', () => {
  const e = estadoNuevo(0, 1);
  const j = juegoDe(e);
  assert.equal(j.fijarPresion(1).ok, false);                       // sin la fosa
  e.fondos = 1;
  assert.equal(j.fijarPresion(2).ok, false);
  assert.equal(j.fijarPresion(1).ok, true);
  assert.equal(j.fijarPresion(1.5).ok, false);
  assert.equal(e.presion.actual, 0);
  e.stats.emersiones = 3;
  j.entrarDesafio('oscuridad');                                     // cualquier reinicio la aplica
  assert.equal(j.estado.presion.actual, 1);
  assert.equal(j.infoFosa().presion.maxElegible, 1);
});

test('superar la meta con presión destraba la siguiente', () => {
  const e = estadoNuevo(0, 1);
  e.fondos = 1;
  e.presion = { elegida: 1, actual: 1, maxima: 0 };
  e.zona = metaPresion(1);
  e.metros = 1e9;
  const j = juegoDe(e);
  j.avanzar(1);
  assert.equal(j.estado.presion.maxima, 1);
  assert.equal(j.infoFosa().presion.maxElegible, 2);
});

test('leviatán: niveles sin techo con costo finito', () => {
  const c = costoLeviatan(10000);
  assert.ok(c instanceof D && c.mayor(costoLeviatan(9999)));
  assert.ok(Math.abs(c.e) < 1e15);
  const e = estadoNuevo(0, 1);
  e.fondos = 1;
  e.leviatan = 10000;
  const ef = calcularEfectos(e);
  assert.ok(ef.prodMult.mayor(1) && ef.prodMult.e < 1e15);
  assert.equal(validarEstado(e).ok, true);
  assert.ok(proximoHitoLeviatan(10000).nivel > 10000);
});

test('alimentar al leviatán: uno o todo lo que alcance', () => {
  const e = estadoNuevo(0, 1);
  e.fondos = 1;
  e.fragmentos = D.de(1e6);
  const j = juegoDe(e);
  const niveles = [];
  j.on('leviatan', (s) => niveles.push(s.nivel));
  assert.deepEqual(j.alimentarLeviatan(false), { ok: true, niveles: 1 });
  const r = j.alimentarLeviatan(true);
  assert.equal(r.ok, true);
  assert.ok(r.niveles > 1);
  assert.equal(j.estado.leviatan, 1 + r.niveles);
  assert.ok(j.estado.fragmentos.menor(costoLeviatan(j.estado.leviatan)));
  assert.deepEqual(niveles, [1, 1 + r.niveles]);
  const info = j.infoFosa().leviatan;
  assert.equal(info.nivel, 1 + r.niveles);
  assert.ok(info.proximoHito.nivel > info.nivel);
});

test('los tipos de evento se suman con el avance (C24)', () => {
  const e = estadoNuevo(0, 1);
  assert.deepEqual(tiposEventos(e), ['destello']);
  e.stats.zonaMax = 4;
  e.stats.emersiones = 3;
  e.stats.descensos = 1;
  e.leviatan = 10;
  const t = tiposEventos(e);
  assert.deepEqual(t, ['destello', 'burbuja', 'cardumen', 'medusa', 'corriente', 'ballena', 'dorado']);
  const ef = calcularEfectos(e);
  assert.ok(ef.perlasEvento.mayor(0) && ef.ecosEvento.mayor(0));
});
