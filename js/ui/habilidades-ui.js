// Botones de habilidad a la derecha de la criatura: anillo de carga, estados y cuenta de segundos.
import { $, el, fijarTexto, fijarVar } from './dom.js';

const ICONOS = ['✦', '≋', '◎', '◒']; // aura, frenesí, llamado, hondura (por posición)
const CANTIDAD = 4;

export function crearHabilidadesUi(ctx) {
  const { juego, sonido } = ctx;
  const raiz = $('habilidades');
  const criatura = $('criatura');
  const botones = [];

  for (let k = 0; k < CANTIDAD; k++) {
    const icono = el('span', { class: 'hab__icono', 'aria-hidden': 'true' }, ICONOS[k]);
    const centro = el('span', { class: 'hab__centro' }, icono);
    const nodo = el('button', { type: 'button', class: 'hab', 'data-k': String(k), hidden: true }, centro);
    nodo.classList.add(`hab--${k + 1}`);
    nodo.addEventListener('click', () => usar(k));
    raiz.append(nodo);
    botones.push({ nodo, icono, estado: '' });
  }

  function usar(k) {
    const r = juego.usarHabilidad(k);
    if (r.ok) return;
    sonido.tocar('error');
    if (r.motivo) ctx.avisos.aviso(r.motivo, 'info');
  }

  function actualizar() {
    const info = juego.infoHabilidades();
    raiz.hidden = !info.visible || info.bloqueadasPorReglas;
    if (raiz.hidden) {
      criatura.removeAttribute('data-halo');
      return;
    }
    const activas = [];
    info.lista.forEach((h, k) => {
      const b = botones[k];
      if (!b) return;
      b.nodo.hidden = !h.desbloqueada;
      if (!h.desbloqueada) return;
      const activa = h.activa > 0;
      const estado = activa ? 'activa' : h.lista ? 'lista' : 'cargando';
      const carga = activa ? Math.min(1, h.activa / Math.max(1, h.duracion)) : Math.max(0, Math.min(1, h.carga));
      fijarVar(b.nodo, '--c', carga.toFixed(3));
      if (b.estado !== estado) {
        b.estado = estado;
        b.nodo.setAttribute('data-estado', estado);
      }
      fijarTexto(b.icono, activa ? String(Math.ceil(h.activa)) : ICONOS[k]);
      const texto = activa ? `Activa ${Math.ceil(h.activa)} s` : h.lista ? 'Lista' : `Cargando ${Math.floor(carga * 100)} %`;
      b.nodo.setAttribute('aria-label', `${h.nombre}. ${texto}`);
      b.nodo.title = `${h.nombre}: ${h.descripcion}`;
      if (activa) activas.push(k + 1);
    });
    const halo = activas.join(' ');
    if ((criatura.getAttribute('data-halo') || '') !== halo) {
      if (halo) criatura.setAttribute('data-halo', halo);
      else criatura.removeAttribute('data-halo');
    }
  }

  juego.on('estado-reemplazado', actualizar);
  actualizar();
  return { actualizar };
}
