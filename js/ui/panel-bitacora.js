// Bitácora: casilleros por grupo, entrada al tocar, fragmentos en orden y pista de secretos.
import { el, fijarTexto } from './dom.js';

export function montarBitacora(ctx, raiz) {
  const { juego } = ctx;
  const grupos = new Map();     // id → { sec, titulo, bono, grilla, casilleros: Map }
  const vistas = new Set();     // entradas que ya se miraron (o ya estaban al abrir)
  let primera = true;
  let seleccion = null;         // { grupo, id }
  let cantFragmentos = 0;

  const total = el('p', { class: 'bitacora__total' });
  const intro = el('p', { class: 'etiqueta' }, 'Todo lo que encuentres queda anotado acá.');
  const vacio = el('p', { class: 'etiqueta bitacora__vacio' }, 'Todavía no viste nada. Bajá.');
  const pista = el('p', { class: 'bitacora__pista' });
  const eNombre = el('strong');
  const eTexto = el('p');
  const entrada = el('div', { class: 'tarjeta bitacora__entrada', 'aria-live': 'polite', hidden: true }, eNombre, eTexto);
  const contGrupos = el('div', { class: 'bitacora__grupos' });
  const tituloFrag = el('h3', { class: 'titulo-seccion' }, 'Fragmentos');
  const listaFrag = el('ol', { class: 'lista-limpia fragmentos' });
  raiz.append(total, intro, vacio, pista, entrada, contGrupos, tituloFrag, listaFrag);

  function crearGrupo(g) {
    const titulo = el('h3', { class: 'titulo-seccion' });
    const bono = el('p', { class: 'etiqueta' });
    const grilla = el('ul', { class: 'lista-limpia casilleros' });
    const sec = el('section', { class: 'bitacora__grupo', 'aria-label': g.nombre }, titulo, bono, grilla);
    const obj = { sec, titulo, bono, grilla, casilleros: new Map() };
    grupos.set(g.id, obj);
    contGrupos.append(sec);
    return obj;
  }

  function crearCasillero(obj, g, e) {
    const nombre = el('span', { class: 'casillero__nombre' });
    const boton = el('button', { class: 'casillero', type: 'button' }, nombre);
    boton.addEventListener('click', () => {
      const actual = juego.infoBitacora().grupos.find((x) => x.id === g.id);
      const en = actual && actual.entradas.find((x) => x.id === e.id);
      if (!en || !en.descubierta) return;
      vistas.add(`${g.id}/${e.id}`);
      seleccion = { grupo: g.id, id: e.id };
      ctx.sonido.tocar('boton');
      actualizar();
    });
    const li = el('li', null, boton);
    obj.grilla.append(li);
    const c = { boton, nombre };
    obj.casilleros.set(e.id, c);
    return c;
  }

  function actualizar() {
    const info = juego.infoBitacora();
    const completa = info.total > 0 && info.descubiertas >= info.total;
    fijarTexto(total, completa ? `${info.descubiertas} de ${info.total} · Completo` : `${info.descubiertas} de ${info.total}`);
    total.classList.toggle('bitacora__total--completo', completa);
    vacio.hidden = info.descubiertas > 0;
    intro.hidden = info.descubiertas > 0;
    fijarTexto(pista, info.pistaSecreta ? `Pista: ${info.pistaSecreta}` : '');
    pista.hidden = !info.pistaSecreta;

    let sel = null;
    for (const g of info.grupos) {
      const obj = grupos.get(g.id) || crearGrupo(g);
      obj.sec.hidden = g.id === 'secretos' && g.descubiertas === 0;
      obj.sec.classList.toggle('bitacora__grupo--completo', g.completo);
      fijarTexto(obj.titulo, `${g.nombre} · ${g.descubiertas} de ${g.total}`);
      fijarTexto(obj.bono, g.completo ? `Grupo completo: ${g.bono} permanente` : `Al completarlo: ${g.bono}`);
      for (const e of g.entradas) {
        const c = obj.casilleros.get(e.id) || crearCasillero(obj, g, e);
        const clave = `${g.id}/${e.id}`;
        if (primera && e.descubierta) vistas.add(clave);
        const nuevo = e.descubierta && !vistas.has(clave);
        fijarTexto(c.nombre, e.descubierta ? e.nombre : '???');
        c.boton.classList.toggle('casillero--oculto', !e.descubierta);
        c.boton.classList.toggle('casillero--rara', e.descubierta && e.rara);
        c.boton.classList.toggle('casillero--nuevo', nuevo);
        c.boton.setAttribute('aria-pressed', String(Boolean(seleccion && seleccion.grupo === g.id && seleccion.id === e.id)));
        c.boton.setAttribute('aria-label', e.descubierta ? `${e.nombre}${e.rara ? ' (rara)' : ''}${nuevo ? ' (nueva)' : ''}` : 'Sin descubrir');
        if (seleccion && seleccion.grupo === g.id && seleccion.id === e.id && e.descubierta) sel = e;
      }
    }
    primera = false;
    entrada.hidden = !sel;
    if (sel) {
      fijarTexto(eNombre, sel.nombre);
      fijarTexto(eTexto, sel.texto);
    }

    const frag = info.fragmentos;
    tituloFrag.hidden = frag.length === 0;
    listaFrag.hidden = frag.length === 0;
    fijarTexto(tituloFrag, `Fragmentos · ${frag.length} de ${info.fragmentosTotal}`);
    for (; cantFragmentos < frag.length; cantFragmentos += 1) {
      const f = frag[cantFragmentos];
      listaFrag.append(el('li', { class: 'fragmento' }, el('strong', null, f.titulo), el('p', null, f.texto)));
    }
  }

  actualizar();
  return { actualizar };
}
