// Estadísticas: filas, récords y un gráfico de la luz en el tiempo (canvas, escala logarítmica).
import { el, fijarTexto } from './dom.js';
import { claseNumero, formatearEntero, formatearTiempo } from '../nucleo/formato.js';

const RANGOS = [['1 h', 3600], ['24 h', 86400], ['Todo', Infinity]];
const ALTO = 160;

// Pura: recorta puntos y marcas a la ventana de los últimos `seg` segundos jugados.
export function ventana(puntos, marcas, seg) {
  if (!puntos.length) return { puntos: [], marcas: [], t0: 0, t1: 0 };
  const t1 = puntos[puntos.length - 1][0];
  const t0 = Number.isFinite(seg) ? Math.max(puntos[0][0], t1 - seg) : puntos[0][0];
  return { puntos: puntos.filter((p) => p[0] >= t0), marcas: marcas.filter((m) => m[0] >= t0 && m[0] <= t1), t0, t1 };
}

export function montarEstadisticas(ctx, raiz) {
  const { juego } = ctx;
  let rango = 2;
  let firma = '';

  const filas = [
    ['Tiempo jugado', (s) => formatearTiempo(s.tiempoJugado)],
    ['Toques', (s) => formatearEntero(s.toques)],
    ['Compras', (s) => formatearEntero(s.compras)],
    ['Eventos atrapados', (s) => formatearEntero(s.eventos)],
    ['Veces que emergiste', (s) => formatearEntero(s.emersiones)],
    ['Veces que descendiste', (s) => formatearEntero(s.descensos)],
    ['Veces que tocaste fondo', (s) => formatearEntero(s.fondos)],
    ['Mejor tiempo hasta emerger', (s) => (s.mejorEmerger > 0 ? formatearTiempo(s.mejorEmerger) : '—')],
    ['Luz total', (s) => ctx.fmt(s.luzTotal)],
  ].map(([nombre, f]) => {
    const valor = el('span', { class: 'cifra' });
    return { f, valor, li: el('li', { class: 'fila-entre' }, el('span', null, nombre), valor) };
  });

  const listaRecords = el('ul', { class: 'lista-limpia estadisticas' });
  const vacioGrafico = el('p', { class: 'etiqueta' }, 'Todavía no hay datos para el gráfico.');
  const canvas = el('canvas', { class: 'grafico', role: 'img', 'aria-label': 'Gráfico de progreso' });
  const botones = RANGOS.map(([texto], k) => {
    const b = el('button', { class: 'chip', type: 'button', 'aria-pressed': k === rango }, texto);
    b.addEventListener('click', () => { rango = k; firma = ''; actualizar(); });
    return b;
  });

  raiz.append(
    el('ul', { class: 'lista-limpia estadisticas' }, ...filas.map((x) => x.li)),
    el('h3', { class: 'titulo-seccion' }, 'Progreso'),
    el('div', { class: 'chips-fila', role: 'group', 'aria-label': 'Rango del gráfico' }, ...botones),
    vacioGrafico, canvas,
    el('h3', { class: 'titulo-seccion' }, 'Récords'),
    listaRecords);

  function color(nombre, defecto) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
    return v || defecto;
  }

  function dibujar(info) {
    const w = Math.max(200, Math.round(canvas.clientWidth));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(ALTO * dpr);
    const g = canvas.getContext('2d');
    if (!g) return;
    g.scale(dpr, dpr);
    g.clearRect(0, 0, w, ALTO);
    const v = ventana(info.puntos, info.marcas, RANGOS[rango][1]);
    if (v.puntos.length < 2) return;
    let ymin = Infinity;
    let ymax = -Infinity;
    for (const p of v.puntos) { ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); }
    if (ymax - ymin < 1) ymax = ymin + 1;
    const dt = Math.max(1, v.t1 - v.t0);
    const x = (t) => 4 + ((t - v.t0) / dt) * (w - 8);
    const y = (val) => ALTO - 6 - ((val - ymin) / (ymax - ymin)) * (ALTO - 12);
    const capas = [null, color('--c-perla', '#f2e9ff'), color('--c-eco', '#7bf4b8'), color('--c-fragmento', '#ff9fd0')];
    g.lineWidth = 1;
    for (const [t, capa] of v.marcas) {
      g.strokeStyle = capas[capa] || capas[1];
      g.beginPath();
      g.moveTo(x(t), 0);
      g.lineTo(x(t), ALTO);
      g.stroke();
    }
    g.strokeStyle = color('--c-luz', '#ffe08a');
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.beginPath();
    v.puntos.forEach((p, k) => (k ? g.lineTo(x(p[0]), y(p[1])) : g.moveTo(x(p[0]), y(p[1]))));
    g.stroke();
    canvas.setAttribute('aria-label', `Gráfico de progreso: ${v.puntos.length} puntos en ${formatearTiempo(v.t1 - v.t0)} de juego, ${v.marcas.length} reinicios.`);
  }

  function actualizar() {
    const e = juego.estado;
    for (const f of filas) {
      const t = f.f(e.stats);
      fijarTexto(f.valor, t);
      const clase = `cifra ${claseNumero(t)}`.trim();
      if (f.valor.className !== clase) f.valor.className = clase;
    }
    botones.forEach((b, k) => b.setAttribute('aria-pressed', String(k === rango)));
    // Solo se arma lo caro si el panel se ve.
    if (!raiz.offsetParent) return;
    const info = juego.infoEstadisticas();
    listaRecords.replaceChildren(...info.records.map((r) => el('li', { class: 'fila-entre' },
      el('span', null, String(r.nombre)), el('span', { class: 'cifra' }, String(r.valor)))));
    const n = info.puntos.length;
    vacioGrafico.hidden = n >= 2;
    canvas.hidden = n < 2;
    const ultimo = n ? info.puntos[n - 1] : [0, 0];
    const nueva = `${n}|${ultimo[0]}|${info.marcas.length}|${rango}|${Math.round(canvas.clientWidth)}`;
    if (nueva === firma || n < 2) return;
    firma = nueva;
    dibujar(info);
  }

  actualizar();
  return { actualizar };
}
