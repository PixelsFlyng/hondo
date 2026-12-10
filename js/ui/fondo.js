// Fondo del mar: degradé por zona, rayos, nieve marina, criaturas nadando y la criatura central.
// Todo con trazos y gradientes en un canvas 2D; solo dibuja cuando le llaman dibujar().
import { rng, tipoValido, crearNadadores } from './nadadores.js';

const TAU = Math.PI * 2;
const MAX_NIEVE = 120;
const FACTOR_NIEVE = [0.3, 0.6, 1]; // por calidad (0 ahorro, 1 media, 2 normal)
const TRANSICION = 1.1; // s que tarda la paleta en cambiar de zona (igual que --d-zona)

const hsl = (h, s, l, a = 1) => `hsla(${Math.round(((h % 360) + 360) % 360)}, ${s}%, ${l}%, ${a})`;
const finito = (n, def) => (Number.isFinite(n) ? n : def);
const movimientoReducido = () => document.documentElement.getAttribute('data-movimiento') === 'reducido';

function halo(ctx, r, h, a) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, hsl(h, 90, 65, a));
  g.addColorStop(1, hsl(h, 90, 60, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
}

function punto(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function tentaculos(ctx, n, x0, x1, y0, largo, t, f, h, grosor) {
  ctx.lineWidth = grosor;
  ctx.lineCap = 'round';
  ctx.strokeStyle = hsl(h, 85, 70, 0.55);
  for (let k = 0; k < n; k++) {
    const x = n === 1 ? x0 : x0 + ((x1 - x0) * k) / (n - 1);
    ctx.beginPath();
    ctx.moveTo(x, y0);
    for (let s = 1; s <= 8; s++) {
      const p = s / 8;
      ctx.lineTo(x + Math.sin(t * 2 + f + k + p * 5) * 0.18 * p, y0 + largo * p);
    }
    ctx.stroke();
  }
}

// Cada figura se dibuja en un espacio de radio ~1, mirando hacia la derecha.
const FIGURAS = {
  plancton(ctx, t, h, h2, f) {
    halo(ctx, 1.4, h, 0.25);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + t * 0.4 + f;
      const r = 0.3 + (((k * 37) % 10) / 10) * 0.6;
      punto(ctx, Math.cos(a) * r, Math.sin(a * 1.2) * r, 0.1 + (k % 2) * 0.05, hsl(k % 2 ? h : h2, 90, 78, 0.9));
    }
  },
  medusa(ctx, t, h, h2, f) {
    halo(ctx, 2.2, h, 0.3);
    ctx.save();
    ctx.scale(1, 1 + 0.08 * Math.sin(t * 2 + f));
    const g = ctx.createLinearGradient(0, -1, 0, 0.3);
    g.addColorStop(0, hsl(h, 85, 70, 0.6));
    g.addColorStop(1, hsl(h2, 85, 55, 0.25));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-1, 0.1);
    ctx.bezierCurveTo(-1, -1.15, 1, -1.15, 1, 0.1);
    ctx.quadraticCurveTo(0, 0.35, -1, 0.1);
    ctx.fill();
    ctx.lineWidth = 0.05;
    ctx.strokeStyle = hsl(h, 90, 80, 0.85);
    ctx.stroke();
    ctx.restore();
    tentaculos(ctx, 5, -0.7, 0.7, 0.2, 1.6, t, f, h2, 0.05);
  },
  pez(ctx, t, h, h2, f) {
    halo(ctx, 1.9, h, 0.2);
    const g = ctx.createLinearGradient(0, -0.5, 0, 0.5);
    g.addColorStop(0, hsl(h, 80, 66, 0.85));
    g.addColorStop(1, hsl(h2, 70, 40, 0.7));
    ctx.fillStyle = g;
    const cola = Math.sin(t * 5 + f) * 0.35;
    ctx.beginPath();
    ctx.moveTo(-0.85, 0);
    ctx.lineTo(-1.6, -0.5 + cola);
    ctx.lineTo(-1.6, 0.5 + cola);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, 1, 0.5, 0, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 0.04;
    ctx.strokeStyle = hsl(h, 95, 82, 0.8);
    ctx.beginPath();
    ctx.moveTo(-0.5, 0.05);
    ctx.quadraticCurveTo(0, 0.25, 0.5, 0.05);
    ctx.stroke();
    punto(ctx, 0.55, -0.1, 0.08, hsl(h2, 100, 90));
  },
  calamar(ctx, t, h, h2, f) {
    halo(ctx, 2, h, 0.22);
    const g = ctx.createLinearGradient(-0.2, 0, 1.2, 0);
    g.addColorStop(0, hsl(h2, 70, 45, 0.7));
    g.addColorStop(1, hsl(h, 85, 70, 0.9));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(1.3, 0);
    ctx.quadraticCurveTo(0.6, -0.65, -0.2, -0.4);
    ctx.lineTo(-0.2, 0.4);
    ctx.quadraticCurveTo(0.6, 0.65, 1.3, 0);
    ctx.fill();
    ctx.save();
    ctx.rotate(Math.PI / 2);
    ctx.translate(0, 0.2);
    tentaculos(ctx, 6, -0.3, 0.3, 0, 1.6, t, f, h, 0.06);
    ctx.restore();
    punto(ctx, 0.15, -0.2, 0.07, hsl(h, 100, 92));
  },
  sifonoforo(ctx, t, h, h2, f) {
    halo(ctx, 2.2, h, 0.18);
    ctx.lineWidth = 0.05;
    ctx.strokeStyle = hsl(h2, 80, 70, 0.5);
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const x = 1.2 - k * 0.3;
      const y = Math.sin(t * 1.5 + k * 0.6 + f) * 0.3;
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let k = 0; k < 10; k++) {
      const x = 1.2 - k * 0.3;
      const y = Math.sin(t * 1.5 + k * 0.6 + f) * 0.3;
      punto(ctx, x, y, k === 0 ? 0.3 : 0.2 - k * 0.01, hsl(k % 2 ? h : h2, 85, 70, 0.8));
    }
  },
  ctenoforo(ctx, t, h, h2, f) {
    halo(ctx, 2, h, 0.2);
    ctx.fillStyle = hsl(h, 70, 60, 0.2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.7, 1, 0, 0, TAU);
    ctx.fill();
    for (let k = 0; k < 8; k++) {
      for (let j = 0; j < 10; j++) {
        const y = -0.9 + j * 0.2;
        const x = ((k - 3.5) / 3.5) * 0.65 * Math.sqrt(Math.max(0, 1 - y * y));
        punto(ctx, x, y, 0.045, hsl(h + j * 25 + t * 80 + f * 10, 95, 72, 0.9));
      }
    }
    tentaculos(ctx, 2, -0.3, 0.3, 1, 1.2, t, f, h2, 0.035);
  },
  anguila(ctx, t, h, h2, f) {
    halo(ctx, 2.4, h, 0.16);
    ctx.lineCap = 'round';
    for (let k = 0; k < 24; k++) {
      const p = k / 24;
      const x = 1.8 - p * 3.6;
      const x2 = 1.8 - ((k + 1) / 24) * 3.6;
      const y = Math.sin(x * 2.2 - t * 3 + f) * 0.25;
      const y2 = Math.sin(x2 * 2.2 - t * 3 + f) * 0.25;
      ctx.lineWidth = 0.3 * (1 - p) + 0.04;
      ctx.strokeStyle = hsl(h + p * 40, 85, 66, 0.9 - p * 0.4);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    punto(ctx, 1.7, Math.sin(3.74 - t * 3 + f) * 0.25 - 0.05, 0.06, hsl(h2, 100, 92));
  },
  rape(ctx, t, h, h2, f) {
    halo(ctx, 2.2, h2, 0.15);
    const g = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
    g.addColorStop(0, hsl(h, 40, 30, 0.95));
    g.addColorStop(1, hsl(h, 50, 14, 0.95));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 0.9, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 0.04;
    ctx.strokeStyle = hsl(h, 80, 70, 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.35, 0.3);
    for (let k = 0; k < 6; k++) ctx.lineTo(0.35 + k * 0.1 + 0.05, 0.3 + (k % 2 ? 0.12 : -0.02));
    ctx.stroke();
    const bal = Math.sin(t * 1.2 + f) * 0.1;
    ctx.beginPath();
    ctx.moveTo(0.5, -0.7);
    ctx.quadraticCurveTo(1, -1.6 + bal, 1.6, -1.1 + bal);
    ctx.stroke();
    ctx.save();
    ctx.translate(1.6, -1.1 + bal);
    halo(ctx, 0.7, h2, 0.55 + 0.25 * Math.sin(t * 3 + f));
    punto(ctx, 0, 0, 0.1, hsl(h2, 100, 92));
    ctx.restore();
    punto(ctx, 0.4, -0.15, 0.09, hsl(h2, 100, 90));
  }
};

export function crearFondo(canvas) {
  const ctx = canvas.getContext('2d');
  const reducido = () => movimientoReducido() || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let w = 1;
  let h = 1;
  let dpr = 1;
  let t = 0;
  // paleta: la actual se acerca a la de la zona por el camino corto del círculo
  let hue = 180;
  let hue2 = 220;
  let desde = [180, 220];
  let hasta = [180, 220];
  let avance = 1;
  let zona = { indice: 0, criatura: 'plancton', semilla: 1 };
  let centro = { x: 0, y: 0, radio: 90 };
  let centroFijado = false;
  let pulsoVal = 0;
  let nieve = [];
  let calidad = 2;
  const nad = crearNadadores();

  const mezclar = (a, b, e) => a + (((b - a + 540) % 360) - 180) * e;

  function armarNieve() {
    const n = Math.min(Math.floor(MAX_NIEVE * FACTOR_NIEVE[calidad] * (reducido() ? 0.5 : 1)), Math.floor((w * h) / 3500));
    const azar = rng(zona.semilla ^ 0x5eed);
    nieve = [];
    for (let k = 0; k < n; k++) {
      nieve.push({ x: azar() * w, y: azar() * h, tam: 0.6 + azar() * 1.2, fase: azar() * TAU });
    }
  }

  function redimensionar() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = Math.max(1, window.innerWidth);
    h = Math.max(1, window.innerHeight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    if (!centroFijado) centro = { x: w / 2, y: h * 0.45, radio: Math.min(w * 0.28, 120) };
    armarNieve();
  }

  // directo: sin fundido (movimiento reducido o ahorro).
  function fijarZona(z, directo = false) {
    if (!z || typeof z !== 'object') return;
    desde = [hue, hue2];
    hasta = [finito(z.hue, hue), finito(z.hue2, hue2)];
    avance = 0;
    const primera = directo || (zona.indice === 0 && t === 0);
    if (primera) { desde = hasta; avance = 1; hue = hasta[0]; hue2 = hasta[1]; }
    zona = { indice: finito(z.indice, 0), criatura: tipoValido(z.criatura), semilla: (z.semilla >>> 0) || 1 };
    nad.fijarZona(zona);
    armarNieve();
  }

  function fijarCriaturas(cantidades, dibujos) {
    nad.fijarCriaturas(cantidades, dibujos);
  }

  // 2 normal, 1 la mitad, 0 ahorro.
  function fijarCalidad(c) {
    const q = c === 0 || c === 1 ? c : 2;
    if (q === calidad) return;
    calidad = q;
    nad.fijarCalidad(q);
    armarNieve();
  }

  function reaccionar(x, y) {
    return nad.reaccionar(x, y);
  }

  function fijarCentro(x, y, radio) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    centro = { x, y, radio: Math.max(20, finito(radio, 90)) };
    centroFijado = true;
  }

  function pulso(fuerza) {
    pulsoVal = Math.max(pulsoVal, Math.min(1, Math.max(0, finito(fuerza, 0))));
  }

  function figura(tipo, x, y, esc, voltear, alfa, h1, h2b, fase) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(voltear ? -esc : esc, esc);
    ctx.globalAlpha = alfa;
    FIGURAS[tipo](ctx, t, h1, h2b, fase);
    ctx.restore();
  }

  function dibujarNieve(desdeTier, hastaTier) {
    const tamTier = [0.55, 0.8, 1.1];
    for (let tier = desdeTier; tier <= hastaTier; tier++) {
      const z = [0.3, 0.6, 1][tier];
      ctx.fillStyle = hsl(hue, 70, 80, 0.12 + 0.26 * z);
      ctx.beginPath();
      for (let k = tier; k < nieve.length; k += 3) {
        const p = nieve[k];
        const x = p.x + Math.sin(t * 0.5 + p.fase) * 8 * z;
        ctx.moveTo(x + p.tam * tamTier[tier], p.y);
        ctx.arc(x, p.y, p.tam * tamTier[tier], 0, TAU);
      }
      ctx.fill();
    }
  }

  function dibujar(dt) {
    if (!ctx) return;
    dt = Math.min(0.1, Math.max(0, finito(dt, 0)));
    t += dt;
    if (avance < 1) {
      avance = Math.min(1, avance + dt / TRANSICION);
      const e = avance * avance * (3 - 2 * avance);
      hue = mezclar(desde[0], hasta[0], e);
      hue2 = mezclar(desde[1], hasta[1], e);
    }
    pulsoVal = Math.max(0, pulsoVal - dt * 3);
    for (const p of nieve) {
      p.y += (6 + ((p.tam * 8) | 0)) * dt;
      if (p.y > h + 4) { p.y = -4; }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // la luminosidad alterna de a poco entre zonas para que no se repitan igual al dar la vuelta
    const lum = 10 + (Math.floor(zona.indice / 10) % 2) * 3;
    const fondo = ctx.createLinearGradient(0, 0, 0, h);
    fondo.addColorStop(0, hsl(hue, 45, lum));
    fondo.addColorStop(1, hsl(hue, 55, 3));
    ctx.fillStyle = fondo;
    ctx.fillRect(0, 0, w, h);

    // rayos tenues que se apagan con la profundidad
    const alfaRayo = Math.max(0.02, 0.08 - zona.indice * 0.002);
    const rayo = ctx.createLinearGradient(0, 0, 0, h * 0.6);
    rayo.addColorStop(0, hsl(hue, 80, 70, alfaRayo));
    rayo.addColorStop(1, hsl(hue, 80, 70, 0));
    ctx.fillStyle = rayo;
    for (let k = 0; k < (calidad === 0 ? 0 : 3); k++) {
      const x = w * (0.2 + 0.3 * k) + Math.sin(t * 0.1 + k * 2) * w * 0.05;
      ctx.beginPath();
      ctx.moveTo(x - 20, 0);
      ctx.lineTo(x + 20, 0);
      ctx.lineTo(x + 150, h * 0.6);
      ctx.lineTo(x - 90, h * 0.6);
      ctx.closePath();
      ctx.fill();
    }

    dibujarNieve(0, 1);
    ctx.globalCompositeOperation = 'lighter';
    nad.actualizar(dt, t, w, h);
    for (const n of nad.lista) {
      if (calidad < 2) { // calidad baja: solo un halo en vez de la figura entera
        const h1 = n.alt ? hue2 : hue;
        ctx.save();
        ctx.translate(n.x + n.ox, n.y + n.oy);
        ctx.scale(9 + 13 * n.capa, 9 + 13 * n.capa);
        ctx.globalAlpha = 0.18 + 0.32 * n.capa;
        halo(ctx, 1.6, h1, 0.3);
        ctx.restore();
        continue;
      }
      figura(n.tipo, n.x + n.ox, n.y + n.oy, 9 + 13 * n.capa, n.vel < 0, 0.18 + 0.32 * n.capa,
        n.alt ? hue2 : hue, n.alt ? hue : hue2, n.fase);
    }

    // criatura central: respira siempre y late con cada toque
    const respira = 1 + 0.03 * Math.sin((t * TAU) / 3.2);
    const esc = centro.radio * 0.55 * respira * (1 + 0.12 * pulsoVal);
    ctx.save();
    ctx.translate(centro.x, centro.y);
    halo(ctx, centro.radio * (1.6 + 0.5 * pulsoVal), hue, 0.22 + 0.4 * pulsoVal);
    ctx.restore();
    figura(zona.criatura, centro.x, centro.y, esc, false, 0.95, hue, hue2, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    dibujarNieve(2, 2);
  }

  nad.fijarZona(zona);
  redimensionar();
  return { fijarZona, fijarCriaturas, fijarCentro, pulso, dibujar, redimensionar, reaccionar, fijarCalidad };
}
