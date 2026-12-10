// Secuencia del reinicio (emerger, descenso, fondo): 3 s como máximo; se saltea con un toque o con Escape.
import { $, el, vaciar, fijarTexto } from './dom.js';
import { formatearMetros } from '../nucleo/formato.js';

const DURACION = 3000;
const DURACION_REDUCIDA = 1000;
const CUENTA = [1100, 2300]; // ms en que el contador de profundidad corre hacia 0
const CAPAS = {
  emerger: { clase: 'perla', titulo: 'Volviste a la superficie', unidad: 'perlas' },
  descenso: { clase: 'esencia', titulo: 'Descendiste', unidad: 'ecos' },
  fondo: { clase: 'abismo', titulo: 'Tocaste fondo', unidad: 'fragmentos' }
};

const reducido = (ctx) => (ctx.vista && typeof ctx.vista.reducido === 'function')
  ? ctx.vista.reducido()
  : document.documentElement.getAttribute('data-movimiento') === 'reducido';

export function crearSecuencia(ctx) {
  const { juego, fondo } = ctx;
  const raiz = $('secuencia');
  let timer = null;
  let raf = 0;
  let activa = false;
  let metrosPrevios = 0; // el último valor visto antes de que el reinicio lo ponga en 0

  function terminar() {
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    timer = null;
    activa = false;
    raiz.hidden = true;
    raiz.className = '';
    vaciar(raiz);
  }

  function correrProfundidad(nodo, desde, t0) {
    const paso = (ahora) => {
      if (!activa) return;
      const p = Math.min(1, Math.max(0, (ahora - t0 - CUENTA[0]) / (CUENTA[1] - CUENTA[0])));
      fijarTexto(nodo, formatearMetros(desde * (1 - p), juego.estado.ajustes.notacion));
      if (ahora - t0 < CUENTA[1]) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
  }

  function iniciar(tipo, ganancia) {
    const capa = CAPAS[tipo];
    terminar();
    const corta = reducido(ctx);
    const profundidad = el('p', { class: 'sec__profundidad cifra' }, formatearMetros(metrosPrevios, juego.estado.ajustes.notacion));
    vaciar(raiz);
    raiz.append(
      el('div', { class: 'sec__pulso' }),
      el('div', { class: 'sec__subida' }),
      profundidad,
      el('p', { class: 'sec__titulo' }, capa.titulo),
      el('p', { class: 'sec__ganancia cifra' }, `+${ctx.fmt(ganancia)} ${capa.unidad}`));
    raiz.className = `sec sec--${capa.clase}${corta ? ' sec--corta' : ''}`;
    raiz.hidden = false;
    activa = true;
    fondo.pulso(1);
    if (!corta && metrosPrevios > 0) correrProfundidad(profundidad, metrosPrevios, performance.now());
    timer = setTimeout(terminar, corta ? DURACION_REDUCIDA : DURACION);
  }

  raiz.addEventListener('pointerdown', terminar);
  document.addEventListener('keydown', (ev) => { if (activa && ev.key === 'Escape') terminar(); });
  for (const tipo of Object.keys(CAPAS)) {
    juego.on(tipo, (s) => { if (!s.ausencia) iniciar(tipo, s.ganancia); });
  }
  juego.on('estado-reemplazado', terminar);

  function actualizar() {
    if (activa) return;
    const m = juego.infoHud().metros;
    const n = typeof m === 'number' ? m : m.aNumero();
    metrosPrevios = Number.isFinite(n) ? n : 0;
  }

  return { actualizar, terminar };
}
