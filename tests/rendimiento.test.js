import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo } from '../js/nucleo/estado.js';
import { metrosDeZona } from '../js/nucleo/zonas.js';
import { crearJuego } from '../js/nucleo/juego.js';
import { COMPRAS_PARA_MEJORAS } from '../js/nucleo/mejoras.js';
import { crearRendimiento } from '../js/ui/rendimiento.js';

function armar() {
  const sugerencias = [];
  const ajustes = { ahorro: false, ahorroSugerido: false };
  const juego = { estado: { ajustes }, fijarAjuste: (k, v) => { ajustes[k] = v; } };
  const r = crearRendimiento({
    fondo: { fijarCalidad() {} }, fx: { fijarCalidad() {} },
    avisos: { sugerir: (t) => sugerencias.push(t) }, juego, vista: { aplicar() {} },
  });
  let t = 1000;
  // Corre cuadros de `ms` durante `seg` segundos y devuelve la calidad.
  const correr = (ms, seg) => {
    for (let k = 0; k < (seg * 1000) / ms; k++) { t += ms; r.cuadro(t); }
    return r.calidad();
  };
  return { r, correr, sugerencias };
}

test('rendimiento: con 30 fps baja de 2 a 0 en pocos segundos y sugiere el ahorro', () => {
  const { r, correr, sugerencias } = armar();
  assert.equal(correr(16.7, 2), 2);
  let seg = 0;
  while (r.calidad() > 0 && seg < 30) { correr(33, 0.5); seg += 0.5; }
  assert.equal(r.calidad(), 0);
  assert.ok(seg <= 5, `tardó ${seg} s`);
  correr(33, 3);
  assert.equal(sugerencias.length, 1);
});

test('rendimiento: un cuadro lento suelto o una pausa no bajan la calidad', () => {
  const { correr } = armar();
  correr(16.7, 2);
  correr(300, 0.3);
  correr(40, 0.1);
  assert.equal(correr(16.7, 5), 2);
});

// Un equipo que con CPU 4× da 22 fps en calidad 2, 38 en 1 y 59 en 0 (lo que midió el probador en P2).
const LENTO_4X = [17, 26, 45]; // ms por cuadro según la calidad (0, 1, 2)

// Corre `seg` segundos con cuadros que dependen de la calidad; cuenta subidas y tiempo en cuadros lentos.
function conEquipo(r, ms, seg, t0) {
  let t = t0;
  let subidas = 0;
  let lentoMs = 0;
  let previa = r.calidad();
  while (t < t0 + seg * 1000) {
    const dt = ms[Math.max(0, r.calidad())];
    t += dt;
    if (dt > 20) lentoMs += dt;
    r.cuadro(t);
    if (r.calidad() > previa) subidas++;
    previa = r.calidad();
  }
  return { t, subidas, lentoMs };
}

test('rendimiento: un equipo que no aguanta no sube y baja en ciclos (P2)', () => {
  const { r } = armar();
  const { t } = conEquipo(r, LENTO_4X, 5, 1000);
  assert.equal(r.calidad(), 0, 'baja a 0 en 5 s');
  const medio = conEquipo(r, LENTO_4X, 30, t);
  assert.ok(medio.subidas <= 1, `en los 30 s siguientes subió ${medio.subidas} veces`);
  const resto = conEquipo(r, LENTO_4X, 270, medio.t);
  const subidas = medio.subidas + resto.subidas;
  const lentoMs = medio.lentoMs + resto.lentoMs;
  assert.ok(subidas <= 3, `subió ${subidas} veces en 5 min`);
  assert.ok(lentoMs <= 2000, `${Math.round(lentoMs)} ms en cuadros lentos por las pruebas en 5 min`);
  assert.equal(r.calidad(), 0);
});

test('rendimiento: la prueba de subir vuelve atrás en menos de un segundo', () => {
  const { r, correr } = armar();
  correr(30, 2);
  assert.equal(correr(30, 2), 0);
  assert.equal(correr(16.7, 8), 0, 'no sube enseguida');
  assert.equal(correr(16.7, 3), 1, 'prueba subir a los ~10 s holgado');
  assert.equal(correr(26, 0.7), 0, 'si no aguanta, vuelve en el acto');
  assert.equal(correr(16.7, 30), 0, 'la próxima prueba espera 4 veces más');
  assert.equal(correr(16.7, 12), 1);
});

test('rendimiento: un equipo que aguanta vuelve a la calidad 2 tras un rato lento', () => {
  const { correr } = armar();
  correr(30, 3);
  assert.equal(correr(30, 2), 0);
  assert.equal(correr(16.7, 25), 2, 'sube de a un escalón y las pruebas pasan');
  assert.equal(correr(16.7, 60), 2);
});

test('ausencia: las habilidades activas se apagan antes de los tramos', () => {
  const partida = () => {
    const e = estadoNuevo(0, 7);
    e.zona = 12;
    e.metros = metrosDeZona(12);
    e.stats.zonaMax = 12;
    e.stats.compras = COMPRAS_PARA_MEJORAS + 10;
    e.stats.tiempoJugado = 4000;
    e.stats.emersiones = 4;
    e.criaturas[0] = 60;
    e.criaturas[1] = 30;
    e.luz = D.de(1e15);
    e.habilidades.carga[0] = 1;
    return crearJuego(e, { ahora: () => 0 });
  };
  const con = partida();
  const sin = partida();
  assert.equal(con.usarHabilidad(0).ok, true);
  assert.ok(con.estado.habilidades.activa[0] > 0);
  const rc = con.aplicarAusencia(600);
  const rs = sin.aplicarAusencia(600);
  assert.deepEqual(con.estado.habilidades.activa, [0, 0, 0, 0]);
  // Sin el arreglo, el aura ×5 del primer tramo daba un 36 % más; queda la diferencia chica del logro y la bitácora.
  assert.ok(rs.luz.mult(1.05).mayor(rc.luz), 'el aura no rinde en la ausencia');
});
