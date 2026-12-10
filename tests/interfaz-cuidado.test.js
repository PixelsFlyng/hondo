import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { crearPersistencia } from '../js/ui/persistencia.js';
import { planVelo, crearVeloZona, ESPERA_MS } from '../js/ui/velo-zona.js';
import { nombreRespaldo, textoHace } from '../js/ui/ajustes-partida.js';
import { textoAviso } from '../js/ui/respaldo-ui.js';

// Juego de mentira: guarda si ya se pidió.
function juegoFalso() {
  const j = { pedido: false, marcas: 0 };
  j.infoRespaldo = () => ({ persistPedido: j.pedido });
  j.marcarPersistencia = () => { j.pedido = true; j.marcas++; };
  return j;
}
const espera = () => new Promise((r) => setImmediate(r));

test('persistencia sin navigator.storage: sin-soporte, marca el pedido y no rompe', async () => {
  const juego = juegoFalso();
  const p = crearPersistencia({ almacenamiento: undefined, juego });
  await p.revisar();
  assert.equal(p.estado(), 'sin-soporte');
  await p.alGuardar();
  assert.equal(juego.marcas, 1);
  assert.equal((await p.pedir()), 'sin-soporte');
});

test('persistencia con persist que tira o devuelve false: negada, un solo pedido', async () => {
  for (const persist of [async () => { throw new Error('no'); }, async () => false, () => { throw new Error('sync'); }]) {
    const juego = juegoFalso();
    let pedidos = 0;
    const alm = { persisted: async () => false, persist: () => { pedidos++; return persist(); } };
    const p = crearPersistencia({ almacenamiento: alm, juego });
    await p.alGuardar();
    assert.equal(p.estado(), 'negada');
    await p.alGuardar();
    await p.alGuardar();
    assert.equal(pedidos, 1);
    assert.equal(juego.marcas, 1);
  }
});

test('persistencia: persist que tarda más del tope cuenta como negada', async () => {
  const juego = juegoFalso();
  const alm = { persisted: async () => false, persist: () => new Promise(() => {}) };
  const p = crearPersistencia({ almacenamiento: alm, juego, tope: 20 });
  await p.alGuardar();
  assert.equal(p.estado(), 'negada');
});

test('persistencia: dos alGuardar seguidos piden una sola vez; si ya estaba protegida no pide', async () => {
  const juego = juegoFalso();
  let pedidos = 0;
  const alm = { persisted: async () => false, persist: async () => { pedidos++; return true; } };
  const p = crearPersistencia({ almacenamiento: alm, juego });
  await Promise.all([p.alGuardar(), p.alGuardar()]);
  assert.equal(pedidos, 1);
  assert.equal(p.estado(), 'protegida');

  const juego2 = juegoFalso();
  let pedidos2 = 0;
  const p2 = crearPersistencia({ almacenamiento: { persisted: async () => true, persist: async () => { pedidos2++; return true; } }, juego: juego2 });
  await p2.alGuardar();
  assert.equal(pedidos2, 0);
  assert.equal(p2.estado(), 'protegida');
  assert.equal(juego2.marcas, 1);
});

test('persistencia: con persistPedido ya marcado no hace nada; pedir() una a la vez', async () => {
  const juego = juegoFalso();
  juego.pedido = true;
  let pedidos = 0;
  let soltar;
  const alm = { persisted: async () => false, persist: () => { pedidos++; return new Promise((r) => { soltar = r; }); } };
  const p = crearPersistencia({ almacenamiento: alm, juego });
  await p.alGuardar();
  assert.equal(pedidos, 0);
  const a = p.pedir();
  const b = p.pedir();
  await espera();
  assert.equal(pedidos, 1);
  soltar(true);
  await a;
  await b;
  assert.equal(p.estado(), 'protegida');
});

test('persistencia: guardado fallido pasa a sin-espacio y vuelve; avisa a los oyentes', () => {
  const p = crearPersistencia({ almacenamiento: undefined, juego: juegoFalso() });
  const vistos = [];
  p.onCambio((e) => vistos.push(e));
  p.fallaGuardado(true);
  assert.equal(p.estado(), 'sin-espacio');
  p.fallaGuardado(true);
  p.fallaGuardado(false);
  assert.equal(p.estado(), 'riesgo');
  assert.deepEqual(vistos, ['sin-espacio', 'riesgo']);
});

test('nombreRespaldo con fechas de un dígito y textos de tiempo', () => {
  assert.equal(nombreRespaldo(new Date(2026, 0, 5)), 'hondo-respaldo-2026-01-05.txt');
  assert.equal(nombreRespaldo(new Date(2026, 10, 17)), 'hondo-respaldo-2026-11-17.txt');
  assert.equal(textoHace(0), 'menos de un minuto');
  assert.equal(textoHace(-5), 'menos de un minuto');
  assert.equal(textoHace(NaN), 'menos de un minuto');
  assert.equal(textoHace(5 * 60000), '5 minutos');
  assert.equal(textoHace(2 * 3600000), '2 horas');
  assert.equal(textoHace(3 * 86400000), '3 días');
  assert.equal(textoHace(86400000), '1 día');
});

test('textoAviso: nunca hubo respaldo, un día y varios', () => {
  assert.equal(textoAviso({ ultimo: 0, dias: 9 }), 'Todavía no guardaste ningún respaldo.');
  assert.equal(textoAviso({ ultimo: 5, dias: 1 }), 'Hace 1 día que no guardás un respaldo.');
  assert.equal(textoAviso({ ultimo: 5, dias: 8 }), 'Hace 8 días que no guardás un respaldo.');
  assert.equal(textoAviso(null), 'Todavía no guardaste ningún respaldo.');
});

test('planVelo: empezar, destino, ahora y esperar 4 s', () => {
  const quieto = { corriendo: false, picoPasado: false, finEn: -Infinity };
  assert.equal(planVelo(quieto, 1000).accion, 'empezar');
  assert.equal(planVelo({ ...quieto, corriendo: true }, 1000).accion, 'destino');
  assert.equal(planVelo({ ...quieto, corriendo: true, picoPasado: true }, 1000).accion, 'ahora');
  assert.equal(planVelo(quieto, 1000, { directo: true }).accion, 'ahora');
  const recien = { ...quieto, finEn: 10000 };
  const p = planVelo(recien, 11000);
  assert.equal(p.accion, 'esperar');
  assert.equal(p.espera, ESPERA_MS - 1000);
  assert.equal(planVelo(recien, 10000 + ESPERA_MS).accion, 'empezar');
});

// Velo con dobles: reloj y temporizadores controlados.
function armarVelo(vista = { reducido: () => false, ahorro: () => false }) {
  const estilos = {
    '--d-zona': '1000ms', '--velo-zona-pico': '0.5', '--c-perla': '#fff', '--c-eco': '#0f0', '--c-fragmento': '#00f',
  };
  globalThis.getComputedStyle = () => ({ getPropertyValue: (n) => estilos[n] || '' });
  const anims = [];
  const props = {};
  const nodo = {
    hidden: true,
    style: { getPropertyValue: (n) => props[n] || '', setProperty: (n, v) => { if (v === '') delete props[n]; else props[n] = v; } },
    animate(frames, op) { const a = { frames, op }; anims.push(a); return a; },
  };
  const aplicados = [];
  let t = 0;
  const velo = crearVeloZona({ nodo, raiz: {}, vista, aplicar: (h, h2) => aplicados.push([h, h2]), ahora: () => t });
  return { velo, nodo, anims, props, aplicados, avanzar(ms) { t += ms; mock.timers.tick(ms); }, fin() { anims.at(-1).onfinish(); } };
}

test('velo: un cambio anima una vez y aplica una sola vez, en el pico', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const v = armarVelo();
    v.velo.cambiar(200, 240);
    assert.equal(v.anims.length, 1);
    assert.equal(v.nodo.hidden, false);
    assert.deepEqual(v.aplicados, []);
    assert.equal(v.anims[0].op.duration, 1000);
    assert.equal(v.anims[0].frames[1].opacity, 0.5);
    v.velo.cambiar(210, 250);   // mientras corre: solo cambia el destino
    assert.equal(v.anims.length, 1);
    v.avanzar(400);
    assert.deepEqual(v.aplicados, [[210, 250]]);
    v.avanzar(600);
    v.fin();
    assert.equal(v.nodo.hidden, false);   // la capa queda creada, invisible por opacity 0
    assert.equal(v.aplicados.length, 1);
  } finally {
    mock.timers.reset();
  }
});

test('velo: dentro de los 4 s espera y después anima con lo último; cambio tras el pico es directo', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const v = armarVelo();
    v.velo.cambiar(100, 140);
    v.avanzar(1000);
    v.fin();
    v.avanzar(500);
    v.velo.cambiar(110, 150);
    v.velo.cambiar(120, 160);
    assert.equal(v.anims.length, 1);
    v.avanzar(ESPERA_MS - 500);
    assert.equal(v.anims.length, 2);
    v.avanzar(400);
    assert.deepEqual(v.aplicados.at(-1), [120, 160]);
    v.velo.cambiar(130, 170);   // el pico ya pasó: se aplica en el acto
    assert.deepEqual(v.aplicados.at(-1), [130, 170]);
    assert.equal(v.anims.length, 2);
  } finally {
    mock.timers.reset();
  }
});

test('velo: con reducir movimiento o ahorro cambia directo, sin velo; y el reinicio usa el color de la moneda', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const v = armarVelo({ reducido: () => true, ahorro: () => false });
    v.velo.cambiar(50, 90);
    assert.deepEqual(v.aplicados, [[50, 90]]);
    assert.equal(v.anims.length, 0);

    const w = armarVelo();
    w.velo.cambiar(60, 100);          // la zona llega antes que el suceso de emerger
    w.velo.reinicio('perla');
    assert.equal(w.props['--velo-color'], '#fff');
    w.avanzar(1000);
    w.fin();
    w.avanzar(ESPERA_MS);
    w.velo.cambiar(70, 110);          // un cambio común no hereda el color
    assert.equal(w.props['--velo-color'], undefined);
  } finally {
    mock.timers.reset();
    delete globalThis.getComputedStyle;
  }
});
