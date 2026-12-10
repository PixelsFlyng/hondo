// Mejoras de la partida: tarjetas de una sola compra, ordenadas por costo. Se pierden al emerger.
import { el, fijarTexto } from './dom.js';
import { formatearTiempo } from '../nucleo/formato.js';
import { resolver } from './panel-superficie.js';

export function montarMejoras(ctx, raiz) {
  const { juego } = ctx;
  const tarjetas = new Map();   // id → { li, nombre, efecto, costo, tiempo, boton }
  const chips = new Map();      // id → chip de la tira de compradas
  let orden = '';

  const vacio = el('p', { class: 'etiqueta' }, 'Todavía no hay nada para ver. Seguí sumando criaturas.');
  const reglas = el('p', { class: 'etiqueta mejoras__reglas' }, 'Ahora no se pueden comprar mejoras.');
  const lista = el('ul', { class: 'lista-limpia mejoras' });
  const tira = el('div', { class: 'mejoras__tira', role: 'list', 'aria-label': 'Mejoras compradas' });
  const tituloTira = el('h3', { class: 'titulo-seccion' }, 'Comprada');
  raiz.append(
    el('h3', { class: 'titulo-seccion' }, 'De la partida'),
    el('p', { class: 'etiqueta mejoras__fija' }, 'Estas mejoras se pierden al emerger.'),
    vacio, reglas, lista, tituloTira, tira);

  function crear(m) {
    const nombre = el('strong', { class: 'mejora__nombre' });
    const efecto = el('span', { class: 'mejora__efecto etiqueta' });
    const costo = el('span', { class: 'mejora__costo cifra' });
    const tiempo = el('span', { class: 'mejora__tiempo etiqueta' });
    const boton = el('button', { class: 'mejora', type: 'button' }, nombre, efecto, costo, tiempo);
    boton.addEventListener('click', () => {
      const r = juego.comprarMejora(m.id);
      if (resolver(ctx, r)) {
        ctx.sonido.tocar('compra');
        ctx.vibracion.vibrar('compra');
        const b = boton.getBoundingClientRect();
        const destino = document.getElementById('luz-valor');
        if (destino && ctx.fx && ctx.fx.chispas) {
          const d = destino.getBoundingClientRect();
          ctx.fx.chispas(b.left + b.width / 2, b.top + b.height / 2, d.left + d.width / 2, d.top + d.height / 2);
        }
      }
      actualizar();
    });
    const li = el('li', null, boton);
    const t = { li, nombre, efecto, costo, tiempo, boton };
    tarjetas.set(m.id, t);
    return t;
  }

  function chip(m) {
    let c = chips.get(m.id);
    if (!c) {
      c = el('span', { class: 'mejora-comprada', role: 'listitem', title: m.descripcion || '' }, '✓ ', m.nombre);
      chips.set(m.id, c);
    }
    return c;
  }

  function actualizar() {
    const info = juego.infoMejoras();
    const oculta = info.estado !== 'visible';
    vacio.hidden = !oculta;
    reglas.hidden = oculta || !info.bloqueadaPorReglas;
    lista.hidden = oculta;
    tira.hidden = oculta;
    tituloTira.hidden = oculta;
    if (oculta) return;

    const pendientes = info.lista.filter((m) => m.estado !== 'comprada');
    const compradas = info.lista.filter((m) => m.estado === 'comprada');
    for (const m of pendientes) {
      const t = tarjetas.get(m.id) || crear(m);
      const bloq = m.estado === 'bloqueada';
      const puede = !bloq && m.asequible && !info.bloqueadaPorReglas;
      fijarTexto(t.nombre, bloq ? '???' : m.nombre);
      fijarTexto(t.efecto, bloq ? (m.pista || '') : m.descripcion);
      fijarTexto(t.costo, bloq ? '' : puede ? `Comprar por ${ctx.fmt(m.costo)} luz` : `${ctx.fmt(m.costo)} luz`);
      fijarTexto(t.tiempo, !bloq && !m.asequible && m.tiempo !== null && m.tiempo !== undefined ? `~${formatearTiempo(m.tiempo)}` : '');
      t.boton.disabled = !puede;
      t.boton.classList.toggle('asequible', puede);
      t.boton.classList.toggle('bloqueado', bloq);
    }
    const claves = `${pendientes.map((m) => m.id).join(',')}|${compradas.map((m) => m.id).join(',')}`;
    if (claves !== orden) {
      orden = claves;
      lista.replaceChildren(...pendientes.map((m) => tarjetas.get(m.id).li));
      tira.replaceChildren(...compradas.map(chip));
    }
    fijarTexto(tituloTira, `Comprada · ${info.compradas} de ${info.total}`);
    tituloTira.hidden = compradas.length === 0;
    tira.hidden = compradas.length === 0;
  }

  actualizar();
  return { actualizar };
}
