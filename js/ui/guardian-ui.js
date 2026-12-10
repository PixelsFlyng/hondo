// Guardián en pantalla: silueta por tipo, barra de vida y de tiempo. Se vence tocando; ignorarlo no frena nada.
import { $, el, fijarTexto, fijarVar } from './dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const HUE_GUARDIAN = 20;
const SALIDA = 600; // ms que tarda en irse hacia arriba

// Siluetas en un cuadro de 100 × 100: [etiqueta, atributos]. Rellenas con el color del guardián o solo trazo.
const FORMAS = {
  anguilon: [
    ['path', { d: 'M4 58 C22 22 40 92 60 52 S86 34 96 44 L96 58 C86 56 76 72 60 68 S22 100 4 62 Z' }],
    ['circle', { cx: '88', cy: '47', r: '3', class: 'ojo' }]
  ],
  'pulpo-sombra': [
    ['ellipse', { cx: '50', cy: '36', rx: '30', ry: '26' }],
    ['path', { d: 'M24 52 C10 70 22 90 12 96 M38 58 C34 76 44 88 36 98 M62 58 C66 76 56 88 64 98 M76 52 C90 70 78 90 88 96', class: 'trazo' }],
    ['circle', { cx: '40', cy: '36', r: '4', class: 'ojo' }], ['circle', { cx: '60', cy: '36', r: '4', class: 'ojo' }]
  ],
  'medusa-reina': [
    ['path', { d: 'M12 56 C12 8 88 8 88 56 Q50 68 12 56 Z' }],
    ['path', { d: 'M28 62 C22 78 34 88 26 98 M42 64 C38 80 48 90 42 98 M58 64 C62 80 52 90 58 98 M72 62 C78 78 66 88 74 98', class: 'trazo' }],
    ['path', { d: 'M30 14 L38 4 L46 14 L54 4 L62 14 L70 4 L74 16', class: 'trazo' }]
  ],
  'cangrejo-farol': [
    ['ellipse', { cx: '50', cy: '66', rx: '28', ry: '18' }],
    ['path', { d: 'M24 62 C6 56 4 36 16 30 M76 62 C94 56 96 36 84 30 M30 80 L20 94 M44 84 L40 98 M56 84 L60 98 M70 80 L80 94', class: 'trazo' }],
    ['path', { d: 'M50 48 C50 30 62 22 66 12', class: 'trazo' }],
    ['circle', { cx: '66', cy: '10', r: '7', class: 'ojo' }]
  ],
  serpiente: [
    ['path', { d: 'M10 80 C10 40 50 70 52 40 S38 10 70 14 S92 40 86 60', class: 'trazo ancho' }],
    ['circle', { cx: '88', cy: '62', r: '7' }], ['circle', { cx: '90', cy: '60', r: '2', class: 'ojo' }]
  ],
  'ojo-hondo': [
    ['path', { d: 'M4 50 Q50 -8 96 50 Q50 108 4 50 Z' }],
    ['circle', { cx: '50', cy: '50', r: '20', class: 'ojo' }], ['circle', { cx: '50', cy: '50', r: '9' }]
  ]
};

function armarSilueta(tipo) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'guardian__svg');
  for (const [etiqueta, attrs] of FORMAS[tipo]) {
    const nodo = document.createElementNS(SVG_NS, etiqueta);
    for (const [k, v] of Object.entries(attrs)) nodo.setAttribute(k, v);
    svg.append(nodo);
  }
  return svg;
}

export function crearGuardianUi(ctx) {
  const { juego, fx, sonido } = ctx;
  const raiz = $('guardian');
  const escena = $('escena');
  const nombre = el('p', { class: 'guardian__nombre' });
  const vida = el('div', { class: 'guardian__barra', role: 'progressbar', 'aria-label': 'Vida del guardián', 'aria-valuemin': '0', 'aria-valuemax': '100' },
    el('div', { class: 'guardian__vida' }));
  const tiempo = el('div', { class: 'guardian__tiempo', 'aria-hidden': 'true' }, el('div', { class: 'guardian__resto' }));
  const cuerpo = el('button', { type: 'button', class: 'guardian__cuerpo', 'aria-label': 'Golpear al guardián' });
  const pista = el('p', { class: 'guardian__pista' }, 'Tocá, tocá, tocá');
  const reintento = el('button', { type: 'button', class: 'boton guardian__reintento', hidden: true });
  let tipoActual = null;
  let saliendo = null;
  let ultimoFin = null;

  raiz.append(vida, nombre, cuerpo, tiempo, pista, reintento);

  // También lo llama el toque de la criatura central (hud.js): con guardián, ese toque va al guardián.
  function golpear(x, y) {
    const r = juego.golpearGuardian();
    if (!r.ok) return false;
    cuerpo.classList.add('golpe');
    setTimeout(() => cuerpo.classList.remove('golpe'), 90);
    fx.estallido(x, y, { cantidad: 5, hue: HUE_GUARDIAN });
    sonido.tocar('toque', { combo: 0 });
    actualizar();
    return true;
  }

  cuerpo.addEventListener('pointerdown', (ev) => golpear(ev.clientX, ev.clientY));
  cuerpo.addEventListener('click', (ev) => {
    if (ev.detail !== 0) return; // el toque ya se contó en pointerdown
    const r = cuerpo.getBoundingClientRect();
    golpear(r.left + r.width / 2, r.top + r.height / 2);
  });
  reintento.addEventListener('click', () => {
    const r = juego.reintentarGuardian();
    if (!r.ok && r.motivo) ctx.avisos.aviso(r.motivo, 'info');
    actualizar();
  });

  // Con guardián: silueta, nombre, barras y pista. Solo con la opción de reintentar: nada de eso.
  function mostrarPartes(si) {
    for (const n of [vida, nombre, cuerpo, tiempo, pista]) n.hidden = !si;
  }

  function ocultar() {
    clearTimeout(saliendo);
    saliendo = null;
    tipoActual = null;
    raiz.classList.remove('se-va', 'entra', 'con-guardian');
    escena.classList.remove('con-guardian');
    cuerpo.replaceChildren();
  }

  function mostrar(a) {
    if (saliendo) ocultar();
    raiz.hidden = false;
    raiz.classList.add('con-guardian');
    escena.classList.add('con-guardian');
    if (tipoActual !== a.guardian) {
      cuerpo.replaceChildren(Object.hasOwn(FORMAS, a.guardian) ? armarSilueta(a.guardian) : armarSilueta('ojo-hondo'));
      tipoActual = a.guardian;
      raiz.classList.remove('entra');
      void raiz.offsetWidth; // reinicia el temblor de entrada
      raiz.classList.add('entra');
    }
    fijarTexto(nombre, `Guardián de ${a.nombre}`);
    const pv = Math.max(0, Math.min(1, a.vida / Math.max(1e-9, a.vidaMax)));
    const pt = Math.max(0, Math.min(1, a.restante / Math.max(1e-9, a.duracion)));
    fijarVar(vida.firstChild, '--p', pv.toFixed(3));
    vida.setAttribute('aria-valuenow', String(Math.round(pv * 100)));
    fijarVar(tiempo.firstChild, '--p', pt.toFixed(3));
  }

  function actualizar() {
    const info = juego.infoGuardian();
    if (info.activo) {
      reintento.hidden = true;
      raiz.classList.remove('solo-reintento');
      mostrarPartes(true);
      mostrar(info.activo);
      return;
    }
    // sin guardián: si estaba, se va hacia arriba (o estalla si lo vencieron)
    if (tipoActual && !saliendo) {
      if (ultimoFin && ultimoFin.vencido) {
        ocultar();
        raiz.hidden = true;
      } else {
        raiz.classList.add('se-va');
        saliendo = setTimeout(() => { ocultar(); actualizar(); }, SALIDA);
      }
    }
    if (saliendo) return;
    const re = info.reintento;
    raiz.classList.toggle('solo-reintento', Boolean(re));
    raiz.hidden = !re;
    reintento.hidden = !re;
    mostrarPartes(false);
    if (re) {
      fijarTexto(reintento, `Reintentar (${ctx.fmt(re.costo)} luz)`);
      reintento.disabled = !re.asequible;
    }
  }

  juego.on('guardian-aparece', () => { ultimoFin = null; actualizar(); });
  juego.on('guardian-fin', (s) => { ultimoFin = s; actualizar(); });
  juego.on('estado-reemplazado', () => { ultimoFin = null; ocultar(); raiz.hidden = true; actualizar(); });
  actualizar();
  return { actualizar, golpear };
}
