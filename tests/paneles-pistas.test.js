import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoNuevo } from '../js/nucleo/estado.js';
import { pistaActual } from '../js/ui/pistas.js';

test('en un juego nuevo la pista es tocar la criatura', () => {
  const p = pistaActual(estadoNuevo(0, 1), { emergerDisponible: false });
  assert.equal(p.id, 'tocar');
  assert.match(p.texto, /Tocá/);
});

test('al cumplirse lo que enseña, cambia', () => {
  const e = estadoNuevo(0, 1);
  e.stats.toques = 5;
  const p = pistaActual(e, {});
  assert.notEqual(p.id, 'tocar');
  assert.equal(p.id, 'primera-criatura');
  e.stats.compras = 1;
  assert.equal(pistaActual(e, {}), null);
});

test('una pista vista no vuelve', () => {
  const e = estadoNuevo(0, 1);
  e.pistas.push('tocar');
  assert.equal(pistaActual(e, {}), null);
});

test('la de emerger sale solo cuando está disponible', () => {
  const e = estadoNuevo(0, 1);
  e.stats.toques = 100;
  e.stats.compras = 10;
  e.ajustes.compraCantidad = 10;
  assert.equal(pistaActual(e, { emergerDisponible: false }), null);
  assert.equal(pistaActual(e, { emergerDisponible: true }).id, 'emerger');
});

test('sin extra no lanza', () => {
  assert.doesNotThrow(() => pistaActual(estadoNuevo(0, 1)));
});

test('cada sistema nuevo tiene su pista y se cumple', () => {
  const base = () => {
    const e = estadoNuevo(0, 1);
    e.stats.toques = 100;
    e.stats.compras = 10;
    e.ajustes.compraCantidad = 10;
    e.pistas.push('hito', 'zona-nueva');
    return e;
  };
  const casos = [
    ['mejoras', { mejorasVisibles: true }, (e) => e.mejoras.push('mejora-a')],
    ['habilidades', { habilidadVisible: true }, (e) => { e.stats.habilidades = 1; }],
    ['guardian', { guardianActivo: true }, (e) => { e.stats.guardianes = 1; }],
    ['encargos', { encargosVisibles: true }, (e) => { e.stats.encargos = 1; }],
    ['bitacora', { bitacoraDescubierta: true }, null],
    ['nivel-desafio', { desafioSuperado: true }, null],
    ['autos-nuevas', { autosNuevas: true }, (e) => { e.autos.habilidades = true; }],
  ];
  for (const [id, extra, cumplir] of casos) {
    const e = base();
    const p = pistaActual(e, extra);
    assert.equal(p && p.id, id, `pista ${id}`);
    assert.ok(p.texto.length > 10);
    if (cumplir) {
      cumplir(e);
      assert.notEqual((pistaActual(e, extra) || {}).id, id, `${id} se cumple`);
    }
  }
  const e = base();
  e.stats.rarezas = 1;
  assert.equal(pistaActual(e, {}).id, 'rareza');
});

test('una pista nueva ya vista no vuelve', () => {
  const e = estadoNuevo(0, 1);
  e.stats.toques = 100;
  e.stats.compras = 10;
  e.ajustes.compraCantidad = 10;
  e.pistas.push('hito', 'zona-nueva', 'mejoras');
  assert.equal(pistaActual(e, { mejorasVisibles: true }).id, 'ficha');
  e.pistas.push('ficha');
  assert.equal(pistaActual(e, { mejorasVisibles: true }), null);
});
