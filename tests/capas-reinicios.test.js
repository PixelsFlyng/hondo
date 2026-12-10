import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo, reglasNormales } from '../js/nucleo/estado.js';
import { metrosDeZona } from '../js/nucleo/zonas.js';
import { crearJuego } from '../js/nucleo/juego.js';
import { calcularEfectos, reglasActuales } from '../js/nucleo/efectos.js';
import { ZONA_EMERGER } from '../js/nucleo/emerger.js';
import { DESAFIOS, metaDesafio } from '../js/nucleo/desafios.js';
import { EMERSIONES_ABISMO, PERLAS_ABISMO } from '../js/nucleo/abismo.js';

function enZona(e, z) {
  e.zona = z;
  e.metros = metrosDeZona(z);
  e.luzPartida = D.de(1e12);
}
const juegoDe = (e) => crearJuego(e, { ahora: () => 0 });

test('emerger reinicia la partida y conserva perlas, logros y estadísticas', () => {
  const e = estadoNuevo(0, 1);
  enZona(e, ZONA_EMERGER + 3);
  e.luz = D.de(1e9);
  e.criaturas[0] = 50;
  e.combo = 20;
  e.potenciadores.push({ tipo: 'prod', mult: 2, restante: 10 });
  e.logros.push('primer-toque');
  e.stats.toques = 77;
  e.tiempoPartida = 900;
  const j = juegoDe(e);
  const sucesos = [];
  j.on('*', (s) => sucesos.push(s.tipo));
  const info = j.infoEmerger();
  assert.equal(info.disponible, true);
  const r = j.emerger();
  assert.equal(r.ok, true);
  assert.ok(r.ganancia.igual(info.ganancia));
  const d = j.estado;
  assert.ok(d.luz.esCero() && d.luzPartida.esCero());
  assert.deepEqual(d.criaturas, new Array(12).fill(0));
  assert.equal(d.metros, 0);
  assert.equal(d.zona, 0);
  assert.equal(d.combo, 0);
  assert.equal(d.potenciadores.length, 0);
  assert.ok(d.perlas.igual(r.ganancia));
  assert.deepEqual(d.logros, ['primer-toque']);
  assert.equal(d.stats.toques, 77);
  assert.equal(d.stats.emersiones, 1);
  assert.equal(d.stats.mejorEmerger, 900);
  assert.ok(sucesos.includes('emerger') && sucesos.includes('zona'));
});

test('no se emerge antes de la zona ni dentro de un desafío', () => {
  const e = estadoNuevo(0, 1);
  enZona(e, ZONA_EMERGER - 1);
  assert.equal(juegoDe(e).emerger().ok, false);
  const f = estadoNuevo(0, 1);
  enZona(f, ZONA_EMERGER + 1);
  f.desafio = 'oscuridad';
  assert.equal(juegoDe(f).emerger().ok, false);
});

test('al menos 6 desafíos con reglas distintas', () => {
  assert.ok(DESAFIOS.length >= 6);
  const vistas = new Set();
  for (const d of DESAFIOS) {
    const e = estadoNuevo(0, 1);
    e.desafio = d.id;
    const r = JSON.stringify(reglasActuales(e));
    assert.notEqual(r, JSON.stringify(reglasNormales()), d.id);
    vistas.add(r);
  }
  assert.equal(vistas.size, DESAFIOS.length);
});

test('entrar, abandonar y completar un desafío', () => {
  const e = estadoNuevo(0, 1);
  e.perlas = D.de(42);
  assert.equal(juegoDe(e).entrarDesafio('oscuridad').ok, false);   // todavía bloqueados
  e.stats.emersiones = 3;
  const j = juegoDe(e);
  assert.equal(j.entrarDesafio('oscuridad').ok, true);
  assert.equal(reglasActuales(j.estado).toqueDaLuz, false);
  assert.equal(j.entrarDesafio('calma').ok, false);                 // uno a la vez
  assert.equal(j.abandonarDesafio().ok, true);
  assert.equal(j.estado.desafio, null);
  assert.ok(j.estado.perlas.igual(42));                             // lo permanente no se pierde

  const toqueAntes = calcularEfectos(j.estado).toqueMult;
  j.entrarDesafio('oscuridad');
  const completos = [];
  j.on('desafio-completo', (s) => completos.push(s));
  enZona(j.estado, metaDesafio(j.estado, 'oscuridad'));
  j.avanzar(1);
  assert.equal(completos.length, 1);
  assert.equal(typeof completos[0].recompensa, 'string');
  assert.equal(j.estado.desafiosHechos.oscuridad, 1);
  assert.equal(j.estado.desafio, null);
  assert.ok(calcularEfectos(j.estado).toqueMult.mayor(toqueAntes));
  assert.ok(metaDesafio(j.estado, 'oscuridad') > DESAFIOS[0].metaBase);  // repetir pide más
});

test('descender reinicia perlas y árbol (salvo memoria) y da ecos', () => {
  const e = estadoNuevo(0, 1);
  e.emersionesCiclo = EMERSIONES_ABISMO;
  e.perlasCiclo = PERLAS_ABISMO.mult(4);
  e.perlas = D.de(500);
  e.arbol = { luz: 3, autocompra: 2 };
  const j = juegoDe(e);
  const info = j.infoAbismo();
  assert.equal(info.disponible, true);
  const r = j.descender();
  assert.equal(r.ok, true);
  assert.ok(j.estado.ecos.igual(info.ganancia) && j.estado.ecos.mayor(0));
  assert.ok(j.estado.perlas.esCero() && j.estado.perlasCiclo.esCero());
  assert.equal(j.estado.emersionesCiclo, 0);
  assert.deepEqual(j.estado.arbol, {});
  assert.equal(j.estado.stats.descensos, 1);

  const f = estadoNuevo(0, 1);
  f.emersionesCiclo = EMERSIONES_ABISMO;
  f.perlasCiclo = PERLAS_ABISMO;
  f.arbol = { luz: 3, autocompra: 2 };
  f.abismo = { memoria: 1 };
  juegoDe(f).descender();
  assert.deepEqual(f.arbol, { autocompra: 2 });
});

test('el arrecife: mover un coral cambia los efectos', () => {
  const e = estadoNuevo(0, 1);
  e.stats.descensos = 1;
  e.ecos = D.de(1000);
  const j = juegoDe(e);
  assert.equal(j.comprarCoral('farol').ok, true);
  assert.equal(j.comprarCoral('farol').ok, true);
  assert.equal(j.colocarCoral(0, 'farol').ok, false);              // esquina: no habilitada
  assert.equal(j.colocarCoral(6, 'farol').ok, true);
  assert.equal(j.colocarCoral(18, 'farol').ok, true);
  const separados = calcularEfectos(j.estado).prodMult;
  assert.equal(j.colocarCoral(18, null).ok, true);
  assert.equal(j.colocarCoral(7, 'farol').ok, true);               // ahora son vecinos
  const juntos = calcularEfectos(j.estado).prodMult;
  assert.ok(juntos.mayor(separados));
  const info = j.infoArrecife();
  assert.equal(info.celdas.length, 25);
  assert.equal(info.tipos.find((t) => t.tipo === 'farol').colocados, 2);
  assert.ok(info.tipos.length >= 6);
  assert.equal(typeof info.resumen, 'string');
});
