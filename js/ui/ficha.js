// Ficha de una criatura: hoja inferior con cantidad, producción, hitos, rarezas y sinergias.
import { el, vaciar } from './dom.js';
import { claseNumero, formatear, formatearEntero } from '../nucleo/formato.js';

const conCierre = new WeakSet();

function fila(nombre, valor) {
  return el('li', { class: 'fila-entre' }, el('span', { class: 'etiqueta' }, nombre), el('span', { class: `cifra ${claseNumero(valor)}`.trim() }, valor));
}

export function abrirFicha(ctx, i) {
  const dialogo = document.getElementById('ficha');
  if (!dialogo || typeof dialogo.showModal !== 'function') return;
  const { juego } = ctx;
  const info = juego.infoCriatura(i);
  if (!info || info.estado !== 'visible') return;
  const notacion = juego.estado.ajustes.notacion;

  const cerrar = el('button', { class: 'boton', type: 'button' }, 'Cerrar');
  cerrar.addEventListener('click', () => dialogo.close());

  const hito = info.proximoHito === null || info.proximoHito === undefined ? 'Sin más hitos' : `Próximo: ${info.proximoHito}`;
  const rarezas = Number(info.rarezas) || 0;
  const sinergias = Array.isArray(info.sinergias) ? info.sinergias : [];

  const cuerpo = el('div', { class: 'ficha' },
    el('h2', { id: 'ficha-titulo', class: 'ficha__titulo' }, info.nombre),
    el('p', { class: 'etiqueta' }, info.descripcion || ''),
    el('ul', { class: 'lista-limpia ficha__datos' },
      fila('Cantidad', formatear(info.cantidad, notacion)),
      fila('Producción', `${ctx.fmt(info.prodTotal)} luz/s`),
      fila('Hitos', `×${formatear(info.multHitos, notacion)} · ${hito}`),
      fila('Rarezas', rarezas > 0 ? formatearEntero(rarezas) : 'Ninguna todavía')),
    el('h3', { class: 'titulo-seccion' }, 'Sinergias'),
    sinergias.length
      ? el('ul', { class: 'lista-limpia ficha__sinergias' }, ...sinergias.map((s) => el('li', { class: `sinergia${s.activa ? ' sinergia--activa' : ''}` },
        el('span', { class: 'sinergia__marca', 'aria-hidden': 'true' }, s.activa ? '✓' : '·'),
        el('span', null, String(s.texto)),
        el('span', { class: 'etiqueta' }, s.activa ? 'Activa' : 'Sin activar'))))
      : el('p', { class: 'etiqueta' }, 'Todavía no tiene sinergias.'),
    cerrar);

  vaciar(dialogo);
  dialogo.append(cuerpo);
  if (!conCierre.has(dialogo)) {
    conCierre.add(dialogo);
    // Tocar afuera (el velo cuenta como el propio diálogo) cierra la hoja.
    dialogo.addEventListener('click', (ev) => { if (ev.target === dialogo) dialogo.close(); });
  }
  if (!dialogo.open) dialogo.showModal();
  cerrar.focus();
}
