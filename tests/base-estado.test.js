import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import {
  estadoNuevo, efectosNeutros, reglasNormales, CANT_CRIATURAS, TAM_ARRECIFE, PESTANAS,
} from '../js/nucleo/estado.js';
import { validarEstado } from '../js/nucleo/guardado.js';
import { azar, azarEntre, azarEntero, azarElegir, azarPonderado } from '../js/nucleo/azar.js';

const claves = (o) => Object.keys(o).sort();

test('estadoNuevo tiene la forma exacta', () => {
  const e = estadoNuevo(1000, 7);
  assert.deepEqual(claves(e), claves({
    version: 3, creadoEn: 0, guardadoEn: 0, azar: 0, luz: 0, luzPartida: 0, criaturas: 0, metros: 0, zona: 0,
    tiempoPartida: 0, combo: 0, comboEnfriar: 0, potenciadores: 0, eventos: 0, acumAuto: 0,
    perlas: 0, perlasCiclo: 0, emersionesCiclo: 0, arbol: 0, autos: 0, desafio: 0, desafiosHechos: 0,
    ecos: 0, ecosCiclo: 0, descensosCiclo: 0, abismo: 0, arrecife: 0, fragmentos: 0, fondos: 0,
    presion: 0, leviatan: 0, logros: 0, desbloqueos: 0, pistas: 0, stats: 0, ajustes: 0,
    mejoras: 0, habilidades: 0, guardian: 0, encargos: 0, bitacora: 0, secretos: 0, rarezas: 0, historial: 0,
    rarezaEspera: 0, respaldo: 0,
  }));
  assert.equal(e.version, 3);
  assert.deepEqual(e.respaldo, { ultimo: 0, desde: 1000, posponer: 0, jugado: 0, persistPedido: false });
  assert.equal(e.rarezaEspera, 0);
  assert.equal(e.ajustes.respaldoCada, 7);
  assert.deepEqual(claves(e.eventos), ['activos', 'proximoId', 'siguienteEn', 'siguienteEspecialEn']);
  assert.deepEqual(claves(e.autos), claves({
    compra: 0, toque: 0, arbol: 0, emerger: 0, emergerModo: 0, emergerValor: 0, descender: 0, descenderModo: 0, descenderValor: 0, habilidades: 0, mejoras: 0,
  }));
  assert.deepEqual(claves(e.stats), claves({
    tiempoJugado: 0, toques: 0, compras: 0, eventos: 0, emersiones: 0, descensos: 0, fondos: 0, mejorEmerger: 0, luzTotal: 0, zonaMax: 0,
    comboMax: 0, habilidades: 0, guardianes: 0, encargos: 0, rarezas: 0, mejorDescenso: 0, mejorFondo: 0, ciclo1: 0, ciclo2: 0,
  }));
  assert.deepEqual(claves(e.ajustes), claves({
    sonido: 0, vibracion: 0, notacion: 0, compraCantidad: 0, musica: 0, volEfectos: 0, volMusica: 0, contraste: 0,
    daltonico: 0, texto: 0, movimiento: 0, ahorro: 0, ahorroSugerido: 0, respaldoCada: 0,
  }));
  assert.deepEqual(claves(e.guardian), ['activo', 'escapado', 'espera', 'ultimo', 'vencidoMax']);
  assert.deepEqual(claves(e.historial), ['marcas', 'paso', 'puntos', 'siguienteEn']);
  assert.deepEqual(claves(e.encargos), ['descarteEn', 'lista', 'proximoId']);
  assert.deepEqual(e.habilidades, { carga: [0, 0, 0, 0], activa: [0, 0, 0, 0] });
  assert.equal(e.rarezas.length, CANT_CRIATURAS);
  assert.equal(validarEstado(e).ok, true);
  assert.deepEqual(claves(e.presion), ['actual', 'elegida', 'maxima']);
  assert.deepEqual(claves(e.arrecife), ['celdas', 'inventario']);
  assert.equal(e.criaturas.length, CANT_CRIATURAS);
  assert.equal(e.arrecife.celdas.length, TAM_ARRECIFE);
  assert.ok(e.luz instanceof D && e.stats.luzTotal instanceof D);
  assert.equal(e.desafio, null);
  assert.equal(e.azar, 7);
  assert.equal(e.creadoEn, 1000);
  assert.equal(PESTANAS.length, 7);
});

test('la semilla y los estados no se comparten', () => {
  assert.equal(estadoNuevo(5, 0).azar, 1);
  assert.equal(estadoNuevo(2 ** 32 * 3).azar, 1);
  assert.equal(estadoNuevo(1234567).azar, 1234567);
  const a = estadoNuevo(0, 1);
  const b = estadoNuevo(0, 1);
  a.criaturas[0] = 3;
  a.eventos.activos.push(1);
  assert.equal(b.criaturas[0], 0);
  assert.equal(b.eventos.activos.length, 0);
});

test('efectos y reglas neutros', () => {
  const ef = efectosNeutros();
  assert.equal(ef.prodMultCriatura.length, CANT_CRIATURAS);
  assert.ok(ef.prodMult.igual(1));
  assert.equal(ef.comboMax, 50);
  assert.deepEqual(ef.eventosTipos, ['destello']);
  const r = reglasNormales();
  assert.equal(r.toqueDaLuz, true);
  assert.equal(r.maxTipos, 0);
  assert.equal(claves(r).length, 13);
  assert.equal(r.mejorasActivas, true);
  assert.equal(r.eventoFrecuenciaMult, 1);
  assert.deepEqual(ef.sinergias, []);
  assert.equal(ef.frenesiPorSeg, 0);
  assert.equal(ef.guardianDanio, 1);
  assert.equal(ef.autoHabilidades, false);
});

test('azar es determinista y avanza el estado', () => {
  const a = estadoNuevo(0, 99);
  const b = estadoNuevo(0, 99);
  const sa = Array.from({ length: 20 }, () => azar(a));
  const sb = Array.from({ length: 20 }, () => azar(b));
  assert.deepEqual(sa, sb);
  assert.ok(sa.every((x) => x >= 0 && x < 1));
  assert.ok(new Set(sa).size > 15);
  assert.ok(a.azar > 0 && a.azar <= 0xFFFFFFFF);
  assert.notEqual(a.azar, 99);
});

test('azar con rangos', () => {
  const e = estadoNuevo(0, 5);
  const vistos = new Set();
  for (let i = 0; i < 300; i++) {
    const n = azarEntero(e, 3, 6);
    assert.ok(n >= 3 && n <= 6 && Number.isInteger(n));
    vistos.add(n);
    const r = azarEntre(e, 2, 4);
    assert.ok(r >= 2 && r < 4);
  }
  assert.equal(vistos.size, 4);
  assert.ok(['a', 'b'].includes(azarElegir(e, ['a', 'b'])));
  const cuentas = [0, 0, 0];
  for (let i = 0; i < 3000; i++) cuentas[azarPonderado(e, [0, 1, 3])]++;
  assert.equal(cuentas[0], 0);
  assert.ok(cuentas[2] > cuentas[1] * 2);
  assert.equal(azarPonderado(e, [0, 0]), 0);
});
