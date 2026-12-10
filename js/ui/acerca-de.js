// Ajustes > Acerca de: privacidad y créditos, en la misma hoja inferior que la ficha. Todo texto va con textContent.
import { el, vaciar } from './dom.js';

export const VERSION_JUEGO = '4.1';

export const TEXTOS = {
  privacidad: {
    titulo: 'Tu partida es tuya',
    texto: 'Hondo guarda tu partida solo en este dispositivo, en el almacenamiento del navegador. No tiene cuentas, no manda nada a ningún servidor y no usa anuncios ni rastreadores. Si borrás los datos del navegador, la partida se borra: por eso conviene bajar un respaldo de vez en cuando.',
  },
  creditos: {
    titulo: 'Créditos y licencia',
    texto: 'Hondo es de El Señor de la Noche. © 2026, todos los derechos reservados. Los dibujos están hechos a mano en código, los sonidos y la música se generan en tu dispositivo con Web Audio, y las letras son las del sistema. No hay archivos de terceros.',
  },
};

function abrirHoja(clave) {
  const dialogo = document.getElementById('ficha');
  if (!dialogo || typeof dialogo.showModal !== 'function') return;
  const { titulo, texto } = TEXTOS[clave];
  const cerrar = el('button', { class: 'boton', type: 'button' }, 'Cerrar');
  cerrar.addEventListener('click', () => dialogo.close());
  vaciar(dialogo);
  dialogo.append(el('div', { class: 'ficha acerca-hoja' },
    el('h2', { id: 'ficha-titulo', class: 'ficha__titulo' }, titulo),
    el('p', { class: 'acerca-hoja__texto' }, texto),
    cerrar));
  if (!dialogo.open) dialogo.showModal();
  cerrar.focus();
}

function fila(clave, nombre) {
  const b = el('button', { class: 'fila-acerca', type: 'button' },
    el('span', null, nombre), el('span', { class: 'fila-acerca__flecha', 'aria-hidden': 'true' }, '›'));
  b.addEventListener('click', () => abrirHoja(clave));
  return b;
}

export function montarAcercaDe(raiz) {
  raiz.append(
    fila('privacidad', 'Privacidad'),
    fila('creditos', 'Créditos y licencia'),
    el('p', { class: 'etiqueta version' }, `Hondo · versión ${VERSION_JUEGO} · El Señor de la Noche`));
}
