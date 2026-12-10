// Los 6 secretos de interacción: los detecta la interfaz y le avisa al núcleo con descubrirSecreto(id). Sin pistas en pantalla.
import { $ } from './dom.js';

const LADO_ESQUINA = 60;       // px de cada esquina de #escena
const VENTANA_ESQUINAS = 5000; // ms para recorrer las 4
const MANTENER_MS = 4000;
const QUIETO_S = 180;
const AMBIENTE_META = 30;

// ---- Detectores puros (se prueban en tests/escena-secretos.test.js) ----

// n toques seguidos dentro de una ventana de ventanaMs.
export function crearRafaga(n, ventanaMs) {
  let marcas = [];
  return {
    toque(ahora) {
      marcas.push(ahora);
      while (marcas.length && ahora - marcas[0] > ventanaMs) marcas.shift();
      if (marcas.length < n) return false;
      marcas = [];
      return true;
    }
  };
}

// Esquina de (x, y) dentro de un rectángulo w × h: 0 arriba-izquierda, 1 arriba-derecha, 2 abajo-derecha, 3 abajo-izquierda; -1 ninguna.
export function esquinaDe(x, y, w, h, lado = LADO_ESQUINA) {
  const izq = x >= 0 && x < lado;
  const der = x <= w && x > w - lado;
  const arriba = y >= 0 && y < lado;
  const abajo = y <= h && y > h - lado;
  if (arriba && izq) return 0;
  if (arriba && der) return 1;
  if (abajo && der) return 2;
  if (abajo && izq) return 3;
  return -1;
}

// Las 4 esquinas en sentido horario (empezando por cualquiera) en menos de ventanaMs.
export function crearEsquinas(ventanaMs = VENTANA_ESQUINAS) {
  let racha = [];
  return {
    toque(esquina, ahora) {
      if (esquina < 0) return false;
      const ult = racha[racha.length - 1];
      if (ult && ult.c === esquina) return false;
      if (ult && esquina === (ult.c + 1) % 4) racha.push({ c: esquina, t: ahora });
      else racha = [{ c: esquina, t: ahora }];
      if (racha.length < 4) return false;
      const rapido = ahora - racha[racha.length - 4].t < ventanaMs;
      racha = [];
      return rapido;
    }
  };
}

// limiteS segundos visibles sin actividad.
export function crearQuieto(limiteS) {
  let seg = 0;
  return {
    tick(visible) {
      if (!visible) return false;
      seg += 1;
      if (seg < limiteS) return false;
      seg = 0;
      return true;
    },
    actividad() { seg = 0; }
  };
}

export const esMadrugada = (fecha) => fecha.getHours() === 3;

export function crearAcumulador(meta) {
  let total = 0;
  return {
    sumar(n) {
      total += Number.isFinite(n) ? n : 0;
      return total >= meta;
    }
  };
}

// ---- Cableado ----

export function montarSecretos(ctx) {
  const { juego, fondo } = ctx;
  const escena = $('escena');
  const criatura = $('criatura');
  const nombreZona = $('zona-nombre');
  const hechos = new Set();
  const rafaga = crearRafaga(7, 4000);
  const esquinas = crearEsquinas();
  const quieto = crearQuieto(QUIETO_S);
  const ambiente = crearAcumulador(AMBIENTE_META);

  function descubrir(id) {
    if (hechos.has(id)) return;
    hechos.add(id);
    juego.descubrirSecreto(id);
  }

  nombreZona.addEventListener('pointerdown', () => {
    if (rafaga.toque(performance.now())) descubrir('secreto-nombre');
  });

  let timerMantener = null;
  const soltar = () => { clearTimeout(timerMantener); timerMantener = null; };
  criatura.addEventListener('pointerdown', () => {
    if (esMadrugada(new Date())) descubrir('secreto-madrugada');
    soltar();
    timerMantener = setTimeout(() => descubrir('secreto-mantener'), MANTENER_MS);
  });
  for (const tipo of ['pointerup', 'pointercancel', 'pointerleave']) criatura.addEventListener(tipo, soltar);

  // En captura: cuentan aunque el toque caiga sobre otro elemento.
  escena.addEventListener('pointerdown', (ev) => {
    const r = escena.getBoundingClientRect();
    const c = esquinaDe(ev.clientX - r.left, ev.clientY - r.top, r.width, r.height);
    if (esquinas.toque(c, performance.now())) descubrir('secreto-esquinas');
  }, true);

  const actividad = () => quieto.actividad();
  document.addEventListener('pointerdown', actividad, true);
  document.addEventListener('keydown', actividad, true);
  setInterval(() => {
    if (quieto.tick(document.visibilityState === 'visible')) descubrir('secreto-quieto');
  }, 1000);

  // hud.js llama a fondo.reaccionar en cada toque: se suma lo que se apartó.
  const reaccionar = fondo.reaccionar;
  fondo.reaccionar = (x, y) => {
    const n = reaccionar(x, y);
    if (ambiente.sumar(n)) descubrir('secreto-ambiente');
    return n;
  };

  juego.on('estado-reemplazado', () => hechos.clear());
  return { actualizar() {} };
}
