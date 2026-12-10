// Efectos encima de todo: números flotantes, partículas, ondas, chispas, cruces y destellos. Solo dibuja cuando le llaman dibujar().

const TAU = Math.PI * 2;
const TOPE_PARTICULAS = [40, 75, 150]; // por calidad (0 ahorro, 1 media, 2 normal)
const FACTOR_CANTIDAD = [0.34, 0.6, 1];
const MAX_NUMEROS = 30;
const MAX_ONDAS = 10;
const MAX_CHISPAS = 40;
const TAMANOS = { chico: 14, normal: 20, grande: 30 };
const IRIDISCENTE = ['#ffe08a', '#ff9fd0', '#a9a0ff', '#7bf4b8', '#ffe08a'];

const finito = (n, def) => (Number.isFinite(n) ? n : def);

export function crearFx(canvas) {
  const ctx = canvas.getContext('2d');
  const raiz = typeof document !== 'undefined' ? document.documentElement : null;
  const reducido = () => (raiz && raiz.getAttribute('data-movimiento') === 'reducido')
    || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let calidad = 2;
  let w = 1;
  let h = 1;
  let dpr = 1;
  let fuente = null;
  let colorLuz = null;
  let sucio = false; // hay algo dibujado que limpiar
  const particulas = [];
  const numeros = [];
  const ondas = [];
  const chispasL = [];
  const cruces = [];
  const flashes = [];

  const tope = () => Math.floor(TOPE_PARTICULAS[calidad] * (reducido() ? 0.5 : 1));
  const factor = () => FACTOR_CANTIDAD[calidad] * (reducido() ? 0.5 : 1);

  // Se leen una sola vez, de los tokens del diseño.
  function leerTokens() {
    if (fuente) return;
    const css = getComputedStyle(document.documentElement);
    fuente = css.getPropertyValue('--fuente-num').trim() || 'sans-serif';
    colorLuz = css.getPropertyValue('--luz').trim() || '#ffe08a';
  }

  const color = (hue, l = 72) => (Number.isFinite(hue) ? `hsl(${Math.round(hue)}, 85%, ${l}%)` : colorLuz);

  function redimensionar() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = Math.max(1, window.innerWidth);
    h = Math.max(1, window.innerHeight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    sucio = false;
  }

  function fijarCalidad(c) {
    calidad = c === 0 || c === 1 ? c : 2;
  }

  function numero(x, y, texto, opciones) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    leerTokens();
    const o = opciones || {};
    if (numeros.length >= MAX_NUMEROS) numeros.shift();
    numeros.push({
      x, y,
      texto: String(texto).slice(0, 24),
      tam: TAMANOS[o.tam] || TAMANOS.normal,
      color: color(o.hue),
      edad: 0,
      vida: 0.7,
      deriva: (Math.random() - 0.5) * 24
    });
  }

  function estallido(x, y, opciones) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    leerTokens();
    const o = opciones || {};
    const n = Math.min(40, Math.max(1, Math.round(finito(o.cantidad, 6) * factor())));
    const max = tope();
    for (let k = 0; k < n; k++) {
      if (particulas.length >= max) particulas.shift();
      const a = Math.random() * TAU;
      const v = 40 + Math.random() * 120;
      particulas.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 20,
        r: 1.5 + Math.random() * 2.5,
        edad: 0,
        vida: 0.5 + Math.random() * 0.5,
        color: color(o.hue, 70 + Math.random() * 15)
      });
    }
  }

  function onda(x, y, hue) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    leerTokens();
    if (ondas.length >= MAX_ONDAS) ondas.shift();
    ondas.push({ x, y, edad: 0, vida: 0.4, color: color(hue) });
  }

  // Chispas que viajan de (x0, y0) a (x1, y1) en 400 ms (por ejemplo, del botón de compra al contador).
  function chispas(x0, y0, x1, y1, opciones) {
    if (![x0, y0, x1, y1].every(Number.isFinite)) return;
    leerTokens();
    const o = opciones || {};
    const n = Math.min(12, Math.max(2, Math.round(finito(o.cantidad, 6) * FACTOR_CANTIDAD[calidad])));
    for (let k = 0; k < n; k++) {
      if (chispasL.length >= MAX_CHISPAS) chispasL.shift();
      chispasL.push({
        x0, y0, x1: x1 + (Math.random() - 0.5) * 24, y1: y1 + (Math.random() - 0.5) * 12,
        arco: (Math.random() - 0.5) * 60, edad: -k * 0.03, vida: 0.4,
        r: 1.5 + Math.random() * 1.5, color: color(o.hue, 75)
      });
    }
  }

  // Onda de luz que cruza la pantalla de izquierda a derecha en 600 ms.
  function cruce(hue) {
    leerTokens();
    if (cruces.length >= 3) cruces.shift();
    cruces.push({ edad: 0, vida: 0.6, color: color(hue, 78) });
  }

  // 'rareza': borde iridiscente de 500 ms. 'blanco': fundido blanco azulado de 800 ms.
  function flash(tipo) {
    if (tipo !== 'rareza' && tipo !== 'blanco') return;
    if (flashes.length >= 3) flashes.shift();
    flashes.push({ tipo, edad: 0, vida: reducido() ? 0.25 : tipo === 'rareza' ? 0.5 : 0.8 });
  }

  function avanzar(lista, dt) {
    for (let k = lista.length - 1; k >= 0; k--) {
      lista[k].edad += dt;
      if (lista[k].edad >= lista[k].vida) lista.splice(k, 1);
    }
  }

  function dibujarFlashes() {
    const corto = reducido();
    for (const f of flashes) {
      const p = f.edad / f.vida;
      ctx.globalAlpha = 1 - p;
      if (f.tipo === 'blanco') {
        ctx.fillStyle = 'rgb(205, 232, 255)';
        ctx.fillRect(0, 0, w, h);
      } else if (corto) {
        ctx.globalAlpha = 0.25 * (1 - p);
        ctx.fillStyle = '#ff9fd0';
        ctx.fillRect(0, 0, w, h);
      } else {
        const g = ctx.createLinearGradient(0, 0, w, h);
        IRIDISCENTE.forEach((c, i) => g.addColorStop(i / (IRIDISCENTE.length - 1), c));
        ctx.lineWidth = 18;
        ctx.strokeStyle = g;
        ctx.strokeRect(0, 0, w, h);
      }
    }
  }

  function dibujarCruces() {
    const corto = reducido();
    for (const c of cruces) {
      const p = c.edad / c.vida;
      if (corto) {
        ctx.globalAlpha = 0.18 * (1 - p);
        ctx.fillStyle = c.color;
        ctx.fillRect(0, 0, w, h);
        continue;
      }
      const x = -60 + (w + 120) * p;
      const g = ctx.createLinearGradient(x - 60, 0, x + 60, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, c.color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.55 * Math.sin(p * Math.PI);
      ctx.fillStyle = g;
      ctx.fillRect(x - 60, 0, 120, h);
    }
  }

  function dibujar(dt) {
    if (!ctx) return;
    dt = Math.min(0.1, Math.max(0, finito(dt, 0)));
    const hayAlgo = particulas.length || numeros.length || ondas.length || chispasL.length || cruces.length || flashes.length;
    if (!hayAlgo && !sucio) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    sucio = Boolean(hayAlgo);
    if (!hayAlgo) return;

    avanzar(flashes, dt);
    avanzar(cruces, dt);
    dibujarFlashes();
    dibujarCruces();

    for (let k = ondas.length - 1; k >= 0; k--) {
      const o = ondas[k];
      o.edad += dt;
      if (o.edad >= o.vida) { ondas.splice(k, 1); continue; }
      const p = o.edad / o.vida;
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = o.color;
      ctx.lineWidth = 3 * (1 - p) + 0.5;
      ctx.beginPath();
      ctx.arc(o.x, o.y, 8 + 62 * p, 0, TAU);
      ctx.stroke();
    }

    for (let k = particulas.length - 1; k >= 0; k--) {
      const q = particulas[k];
      q.edad += dt;
      if (q.edad >= q.vida) { particulas.splice(k, 1); continue; }
      q.vy += 90 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      ctx.globalAlpha = 1 - q.edad / q.vida;
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.r, 0, TAU);
      ctx.fill();
    }

    for (let k = chispasL.length - 1; k >= 0; k--) {
      const c = chispasL[k];
      c.edad += dt;
      if (c.edad >= c.vida) { chispasL.splice(k, 1); continue; }
      if (c.edad < 0) continue;
      const p = c.edad / c.vida;
      const e = 1 - (1 - p) * (1 - p);
      ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(c.x0 + (c.x1 - c.x0) * e + c.arco * Math.sin(p * Math.PI), c.y0 + (c.y1 - c.y0) * e, c.r, 0, TAU);
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = numeros.length - 1; k >= 0; k--) {
      const n = numeros[k];
      n.edad += dt;
      if (n.edad >= n.vida) { numeros.splice(k, 1); continue; }
      const p = n.edad / n.vida;
      const sube = 60 * (1 - (1 - p) * (1 - p));
      ctx.globalAlpha = p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4;
      ctx.font = `800 ${n.tam}px ${fuente}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.strokeText(n.texto, n.x + n.deriva * p, n.y - sube);
      ctx.fillStyle = n.color;
      ctx.fillText(n.texto, n.x + n.deriva * p, n.y - sube);
    }
    ctx.globalAlpha = 1;
  }

  redimensionar();
  return { numero, estallido, onda, chispas, cruce, flash, fijarCalidad, dibujar, redimensionar };
}
