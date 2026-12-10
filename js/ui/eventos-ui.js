// Eventos tocables: un botón por evento (por pieza en el cardumen) que cruza la escena.
import { $, el, fijarTexto, fijarVar } from './dom.js';

const ETIQUETAS = {
  destello: 'destello', burbuja: 'burbuja', cardumen: 'pez del cardumen', medusa: 'medusa',
  corriente: 'corriente', ballena: 'ballena', dorado: 'pez dorado',
};

export function crearEventosUi(ctx) {
  const { juego, fx, sonido, vibracion } = ctx;
  const capa = $('capa-eventos');
  const nodos = new Map(); // clave "id:pieza" → { nodo, n }
  const posiciones = new Map(); // id → { x, y } en píxeles de la ventana
  const ultimo = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

  // El rect se guarda y se refresca solo al cambiar el tamaño o al hacer scroll (evita forzar layout por cuadro).
  let rectCapa = capa.getBoundingClientRect();
  const medir = () => { rectCapa = capa.getBoundingClientRect(); };
  new ResizeObserver(medir).observe(capa);
  window.addEventListener('resize', medir, { passive: true });
  window.addEventListener('scroll', medir, { passive: true });

  const atrapadas = new Map(); // id del cardumen → Set de piezas ya atrapadas

  function piezasDe(ev) {
    if (ev.tipo !== 'cardumen') return 1;
    return Math.max(1, ev.necesarios || 1);
  }

  function atrapar(ev, j, x, y) {
    ultimo.x = x;
    ultimo.y = y;
    const r = juego.tocarEvento(ev.id);
    if (r.ok && ev.tipo === 'cardumen') {
      if (!atrapadas.has(ev.id)) atrapadas.set(ev.id, new Set());
      atrapadas.get(ev.id).add(j);
      const clave = `${ev.id}:${j}`;
      nodos.get(clave)?.nodo.remove();
      nodos.delete(clave);
    }
    if (r.ok && !r.terminado) {
      fx.estallido(x, y, { cantidad: 4 });
      sonido.tocar('boton');
      vibracion.vibrar('toque');
    }
  }

  function crearNodo(ev, j) {
    const n = el('span', { class: 'evento__n cifra', hidden: true });
    const nodo = el('button', { class: `evento evento--${ev.tipo}`, type: 'button', 'aria-label': `Atrapar ${ETIQUETAS[ev.tipo]}` }, n);
    const evento = { id: ev.id, tipo: ev.tipo };
    nodo.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      atrapar(evento, j, e.clientX, e.clientY);
    });
    nodo.addEventListener('click', (e) => {
      if (e.detail !== 0) return;
      const r = nodo.getBoundingClientRect();
      atrapar(evento, j, r.left + r.width / 2, r.top + r.height / 2);
    });
    capa.append(nodo);
    return { nodo, n };
  }

  function actualizar() {
    const activos = juego.estado.eventos.activos;
    const vistos = new Set();
    const ids = new Set();
    if (activos.length > 0) {
      const rect = rectCapa;
      for (const ev of activos) {
        if (!Object.hasOwn(ETIQUETAS, ev.tipo)) continue;
        ids.add(ev.id);
        const t = Math.max(0, Math.min(1, 1 - ev.restante / Math.max(0.001, ev.duracion)));
        const total = piezasDe(ev);
        const hechas = atrapadas.get(ev.id);
        let primera = true;
        for (let j = 0; j < total; j++) {
          if (hechas?.has(j)) continue;
          const clave = `${ev.id}:${j}`;
          vistos.add(clave);
          let p = nodos.get(clave);
          if (!p) {
            p = crearNodo(ev, j);
            nodos.set(clave, p);
          }
          const sentido = ev.dir >= 0 ? 1 : -1;
          let px = ev.x + (sentido > 0 ? 1 - ev.x : -ev.x) * t - sentido * (j % 4) * 0.07;
          let py = ev.y + Math.sin(t * 9 + ev.id + j * 1.7) * 0.04 + (Math.floor(j / 4) - 0.5) * 0.08;
          px = Math.max(0.06, Math.min(0.94, px));
          py = Math.max(0.1, Math.min(0.9, py));
          fijarVar(p.nodo, '--px', (px * rect.width).toFixed(1));
          fijarVar(p.nodo, '--py', (py * rect.height).toFixed(1));
          if (primera) {
            posiciones.set(ev.id, { x: rect.left + px * rect.width, y: rect.top + py * rect.height });
            primera = false;
          }
          const faltan = ev.tipo !== 'cardumen' && ev.necesarios > 1 ? ev.necesarios - ev.toques : 0;
          p.n.hidden = faltan <= 0;
          if (faltan > 0) fijarTexto(p.n, faltan);
        }
      }
    }
    for (const [clave, p] of nodos) {
      if (!vistos.has(clave)) {
        p.nodo.remove();
        nodos.delete(clave);
      }
    }
    for (const id of posiciones.keys()) if (!ids.has(id)) posiciones.delete(id);
    for (const id of atrapadas.keys()) if (!ids.has(id)) atrapadas.delete(id);
  }

  function reiniciar() {
    atrapadas.clear();
    for (const p of nodos.values()) p.nodo.remove();
    nodos.clear();
    posiciones.clear();
  }

  // La posición queda disponible hasta el próximo cuadro, para los sucesos que llegan al terminar.
  function posicion(id) {
    return posiciones.get(id) || { x: ultimo.x, y: ultimo.y };
  }

  return { actualizar, reiniciar, posicion };
}
