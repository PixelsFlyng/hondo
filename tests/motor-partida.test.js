import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo, efectosNeutros, reglasNormales, MAX_EVENTOS_ACTIVOS } from '../js/nucleo/estado.js';
import { avanzar, avanzarOffline, tocar, sumarLuz } from '../js/nucleo/motor.js';
import { prodPorSegundo, valorToque, multCombo, agregarPotenciador } from '../js/nucleo/produccion.js';
import { TIPOS_EVENTO, actualizarEventos, tocarEvento } from '../js/nucleo/eventos.js';
import { validarEstado } from '../js/nucleo/guardado.js';

const ef = efectosNeutros();
const reglas = reglasNormales();
const nuevo = (semilla = 5) => estadoNuevo(0, semilla);

test('tocar suma luz, combo y stats', () => {
  const e = nuevo();
  const r = tocar(e, ef, reglas, []);
  assert.equal(r.ok, true);
  assert.equal(r.combo, 1);
  assert.equal(r.multCombo, 1.04);
  assert.ok(r.valor.igual(1.04));
  assert.ok(e.luz.igual(1.04) && e.luzPartida.igual(1.04) && e.stats.luzTotal.igual(1.04));
  assert.equal(e.stats.toques, 1);
  const sin = tocar(e, ef, { ...reglas, toqueDaLuz: false }, []);
  assert.ok(sin.valor.esCero());
  assert.equal(sin.combo, 2);
  assert.equal(e.stats.toques, 2);
  e.criaturas[0] = 100;
  const pps = prodPorSegundo(e, ef, reglas);
  assert.ok(valorToque(e, ef, reglas, false).igual(pps.mult(0.05).sumar(1)));
});

test('combo sube hasta el máximo y decae sin tocar', () => {
  const e = nuevo();
  for (let k = 0; k < 80; k++) tocar(e, ef, reglas, []);
  assert.equal(e.combo, ef.comboMax);
  assert.equal(multCombo(e, ef, reglas), 1 + 50 * 0.04);
  avanzar(e, 1, ef, reglas, []);
  assert.equal(e.combo, 50);                 // todavía dentro de comboEspera (1,5 s)
  avanzar(e, 1, ef, reglas, []);
  assert.ok(e.combo < 50 && e.combo > 40);
  for (let k = 0; k < 10; k++) avanzar(e, 1, ef, reglas, []);
  assert.equal(e.combo, 0);
  tocar(e, ef, { ...reglas, comboActivo: false }, []);
  assert.equal(e.combo, 0);
  assert.equal(multCombo(e, ef, { ...reglas, comboActivo: false }), 1);
});

test('el potenciador combo frena el decaimiento', () => {
  const e = nuevo();
  for (let k = 0; k < 30; k++) tocar(e, ef, reglas, []);
  agregarPotenciador(e, 'combo', 1, 20, ef);
  for (let k = 0; k < 10; k++) avanzar(e, 1, ef, reglas, []);
  assert.equal(e.combo, 30);
});

test('avanzar produce, cuenta tiempo y no acepta dt raros', () => {
  const e = nuevo();
  e.criaturas[0] = 10;
  const pps = prodPorSegundo(e, ef, reglas);
  avanzar(e, 1, ef, reglas, []);
  assert.ok(e.luz.igual(pps));
  assert.equal(e.stats.tiempoJugado, 1);
  assert.equal(e.tiempoPartida, 1);
  for (const dt of [0, -1, NaN, Infinity]) avanzar(e, dt, ef, reglas, []);
  assert.equal(e.stats.tiempoJugado, 1);
  avanzar(e, 5, ef, reglas, []);              // se corta a 1 s
  assert.equal(e.stats.tiempoJugado, 2);
});

test('potenciadores: renuevan con el mayor, se gastan y multiplican', () => {
  const e = nuevo();
  e.criaturas[0] = 10;
  const base = prodPorSegundo(e, ef, reglas);
  agregarPotenciador(e, 'prod', 5, 30, ef);
  agregarPotenciador(e, 'prod', 2, 60, ef);
  assert.deepEqual(e.potenciadores, [{ tipo: 'prod', mult: 5, restante: 60 }]);
  assert.ok(prodPorSegundo(e, ef, reglas).igual(base.mult(5)));
  for (let k = 0; k < 61; k++) avanzar(e, 1, ef, reglas, []);
  assert.equal(e.potenciadores.length, 0);
  agregarPotenciador(e, 'toque', 10, 30, { ...ef, potenciadorDuracion: 2 });
  assert.equal(e.potenciadores[0].restante, 60);
});

test('autotoque y autocompra (solo con autos activos)', () => {
  const e = nuevo();
  const efAuto = { ...ef, autotoquePorSeg: 10, autocompra: true, autocompraPorSeg: 2 };
  avanzar(e, 1, efAuto, reglas, []);
  assert.ok(e.luz.igual(10));
  assert.equal(e.stats.toques, 0);
  e.autos.compra = true;
  e.luz = D.de(1000);
  const s = [];
  avanzar(e, 1, efAuto, reglas, s);
  assert.equal(e.stats.compras, 2);
  assert.equal(s.filter((x) => x.tipo === 'compra').length, 2);
  const f = nuevo();
  f.autos.compra = true;
  f.luz = D.de(1000);
  avanzar(f, 1, efAuto, { ...reglas, autosActivos: false }, []);
  assert.equal(f.stats.compras, 0);
  assert.ok(f.luz.igual(1000));
});

test('avanzarOffline: eficiencia, potenciadores gastados, sin eventos ni combo', () => {
  const e = nuevo();
  e.criaturas[0] = 10;
  const pps = prodPorSegundo(e, ef, reglas);
  e.combo = 20;
  e.eventos.activos.push({ id: 9, tipo: 'destello', restante: 5, duracion: 12, toques: 0, necesarios: 1, piezas: 1, x: 0, y: 0.5, dir: 1 });
  const s = [];
  avanzarOffline(e, 100, ef, reglas, s);
  assert.ok(Math.abs(e.luz.div(pps.mult(50)).aNumero() - 1) < 1e-9);
  assert.equal(e.combo, 0);
  assert.equal(e.eventos.activos.length, 0);
  assert.deepEqual(s.filter((x) => x.tipo === 'evento-fin').map((x) => x.atrapado), [false]);
  assert.equal(e.stats.tiempoJugado, 0);
  assert.equal(e.tiempoPartida, 100);
  assert.equal(e.eventos.siguienteEn, 45);

  const f = nuevo();
  f.criaturas[0] = 10;
  agregarPotenciador(f, 'prod', 3, 50, ef);
  avanzarOffline(f, 100, { ...ef, eficienciaOffline: 1 }, reglas, []);
  assert.ok(Math.abs(f.luz.div(pps.mult(200)).aNumero() - 1) < 1e-9);   // 50 s ×3 + 50 s ×1
  assert.equal(f.potenciadores.length, 0);
  avanzarOffline(f, 1e9, ef, reglas, []);                              // tope 3600
  assert.equal(f.tiempoPartida, 3700);
});

test('profundidad: zonas nuevas, suceso zona y criatura, metros que no bajan', () => {
  const e = nuevo();
  const s = [];
  sumarLuz(e, D.de(1e9));
  avanzar(e, 1, ef, reglas, s);
  assert.ok(e.zona > 3);
  assert.equal(e.stats.zonaMax, e.zona);
  const zonas = s.filter((x) => x.tipo === 'zona');
  assert.equal(zonas.length, 1);
  assert.equal(zonas[0].zona, e.zona);
  assert.ok(zonas[0].nombre && Number.isInteger(zonas[0].hue));
  assert.ok(s.some((x) => x.tipo === 'criatura' && x.i === 3));
  const m = e.metros;
  avanzar(e, 1, { ...ef, metrosMult: 0.1 }, reglas, []);
  assert.equal(e.metros, m);
});

function correr(e, segundos, efx, s) {
  for (let k = 0; k < segundos * 5; k++) avanzar(e, 0.2, efx, reglas, s);
}

test('destello: primero a los 45 s, después cada 30 a 90 s, se va a los ~12 s', () => {
  const e = nuevo(11);
  const s = [];
  const apariciones = [];
  const fines = [];
  for (let k = 1; k <= 3000; k++) {
    avanzar(e, 0.2, ef, reglas, s);
    for (const x of s) {
      if (x.tipo === 'evento-aparece') apariciones.push([k * 0.2, x.id, x.evento]);
      if (x.tipo === 'evento-fin') fines.push([k * 0.2, x.id, x.atrapado]);
    }
    s.length = 0;
  }
  assert.ok(Math.abs(apariciones[0][0] - 45) < 0.3);
  assert.ok(apariciones.every((a) => a[2] === 'destello'));
  for (let k = 1; k < apariciones.length; k++) {
    const gap = apariciones[k][0] - apariciones[k - 1][0];
    assert.ok(gap >= 29.7 && gap <= 90.3, `intervalo ${gap}`);
  }
  for (const [t, id, atrapado] of fines) {
    const a = apariciones.find((x) => x[1] === id);
    assert.ok(Math.abs(t - a[0] - 12) < 0.5);
    assert.equal(atrapado, false);
  }
  assert.ok(apariciones.length >= 6);
});

test('tocar el destello da alguno de sus premios', () => {
  const vistos = new Set();
  for (let semilla = 1; semilla <= 40; semilla++) {
    const e = nuevo(semilla);
    e.criaturas[0] = 5;
    const s = [];
    correr(e, 46, ef, s);
    const ev = e.eventos.activos[0];
    assert.equal(ev.tipo, 'destello');
    const r = tocarEvento(e, ev.id, ef, reglas, s);
    assert.equal(r.ok, true);
    assert.equal(r.terminado, true);
    assert.ok(['rafaga', 'lote', 'toque', 'combo'].includes(r.recompensa.tipo));
    assert.ok(r.recompensa.texto.length > 0);
    vistos.add(r.recompensa.tipo);
    assert.equal(e.stats.eventos, 1);
    const fin = s.find((x) => x.tipo === 'evento-fin');
    assert.deepEqual(fin, { tipo: 'evento-fin', id: ev.id, evento: 'destello', atrapado: true, recompensa: r.recompensa });
    assert.equal(tocarEvento(e, ev.id, ef, reglas, s).ok, false);
    assert.equal(validarEstado(e).ok, true);
  }
  assert.equal(vistos.size, 4);
});

test('los 7 tipos aparecen filtrados por ef.eventosTipos, con su forma', () => {
  assert.deepEqual(Object.keys(TIPOS_EVENTO).sort(),
    ['ballena', 'burbuja', 'cardumen', 'corriente', 'destello', 'dorado', 'medusa']);
  const todos = { ...ef, eventosTipos: Object.keys(TIPOS_EVENTO), eventoFrecuencia: 20 };
  const vistos = new Map();
  const e = nuevo(9);
  const s = [];
  for (let k = 0; k < 20000; k++) {
    actualizarEventos(e, 1, todos, reglas, s);
    for (const ev of e.eventos.activos) vistos.set(ev.tipo, (vistos.get(ev.tipo) || 0) + 1);
    e.eventos.activos.length = 0;
    assert.ok(e.eventos.activos.length <= MAX_EVENTOS_ACTIVOS);
  }
  assert.equal(vistos.size, 7);
  assert.ok(vistos.get('burbuja') > vistos.get('ballena'));
  assert.ok(vistos.get('ballena') > vistos.get('dorado'));

  const solo = { ...ef, eventosTipos: ['destello', 'cardumen'], eventoFrecuencia: 20 };
  const f = nuevo(3);
  for (let k = 0; k < 2000; k++) {
    actualizarEventos(f, 1, solo, reglas, []);
    for (const ev of f.eventos.activos) {
      assert.ok(['destello', 'cardumen'].includes(ev.tipo));
      assert.ok(ev.x >= 0 && ev.x <= 1 && ev.y >= 0 && ev.y <= 1 && (ev.dir === 1 || ev.dir === -1));
    }
    f.eventos.activos.length = 0;
  }
  const g = nuevo(3);
  for (let k = 0; k < 500; k++) actualizarEventos(g, 1, todos, { ...reglas, eventosActivos: false }, []);
  assert.equal(g.eventos.activos.length, 0);
});

function conEvento(tipo, efx = ef) {
  const e = nuevo(4);
  e.criaturas[0] = 50;
  e.eventos.siguienteEspecialEn = 0.5;
  e.eventos.siguienteEn = 1e4;
  actualizarEventos(e, 1, { ...efx, eventosTipos: ['destello', tipo] }, reglas, []);
  return e;
}

test('cardumen: un premio por pieza y fin con la última', () => {
  const e = conEvento('cardumen');
  const ev = e.eventos.activos[0];
  assert.equal(ev.tipo, 'cardumen');
  const s = [];
  for (let k = 1; k <= 7; k++) {
    const r = tocarEvento(e, ev.id, ef, reglas, s);
    assert.equal(r.terminado, false);
    assert.equal(r.recompensa.tipo, 'lote');
  }
  assert.equal(s.filter((x) => x.tipo === 'recompensa').length, 7);
  const r = tocarEvento(e, ev.id, ef, reglas, s);
  assert.equal(r.terminado, true);
  assert.equal(s.filter((x) => x.tipo === 'evento-fin').length, 1);
  assert.equal(e.eventos.activos.length, 0);
});

test('medusa y ballena piden varios toques; ballena y dorado dan perlas y ecos', () => {
  const e = conEvento('medusa');
  const id = e.eventos.activos[0].id;
  for (let k = 0; k < 4; k++) assert.equal(tocarEvento(e, id, ef, reglas, []).terminado, false);
  const r = tocarEvento(e, id, ef, reglas, []);
  assert.equal(r.recompensa.tipo, 'rafaga');
  assert.equal(e.potenciadores[0].mult, 3);

  const efp = { ...ef, perlasEvento: D.de(40), ecosEvento: D.de(7), eventoRecompensa: 1.5 };
  const b = conEvento('ballena', efp);
  const bid = b.eventos.activos[0].id;
  let rb;
  for (let k = 0; k < 3; k++) rb = tocarEvento(b, bid, efp, reglas, []);
  assert.equal(rb.recompensa.tipo, 'perlas');
  assert.ok(b.perlas.igual(60) && b.perlasCiclo.igual(60));

  const d = conEvento('dorado', efp);
  const rd = tocarEvento(d, d.eventos.activos[0].id, efp, reglas, []);
  assert.equal(rd.recompensa.tipo, 'ecos');
  assert.ok(d.ecos.igual(10.5));
  const d0 = conEvento('dorado');
  const r0 = tocarEvento(d0, d0.eventos.activos[0].id, ef, reglas, []);
  assert.equal(r0.recompensa.tipo, 'lote');
  assert.ok(r0.recompensa.luz.mayor(0));
});

test('burbuja y corriente', () => {
  const e = conEvento('burbuja');
  const r = tocarEvento(e, e.eventos.activos[0].id, ef, reglas, []);
  assert.equal(r.recompensa.tipo, 'toque');
  assert.equal(e.combo, ef.comboMax);
  const c = conEvento('corriente');
  const rc = tocarEvento(c, c.eventos.activos[0].id, ef, reglas, []);
  assert.equal(rc.recompensa.tipo, 'corriente');
  assert.deepEqual(c.potenciadores, [{ tipo: 'prod', mult: 2, restante: 120 }]);
});
