// Panel del abismo (capa 2): descenso, tienda de ecos y arrecife.
import { el, vaciar, fijarTexto } from './dom.js';
import { TAM_ARRECIFE, ARRECIFE_ANCHO } from '../nucleo/estado.js';
import { aTexto, resolver, crearCajaCapa, pintarCaja, sufijoTiempo } from './panel-superficie.js';

export function montarAbismo(ctx, raiz) {
  const { juego, avisos } = ctx;

  const bloqueo = el('p', { class: 'etiqueta' });
  const contenido = el('div');
  raiz.append(el('h3', { class: 'titulo-seccion titulo--eco' }, 'Abismo'), bloqueo, contenido);

  // Descenso
  const caja = crearCajaCapa('Descender');
  caja.raiz.classList.add('caja--eco');
  caja.boton.addEventListener('click', async () => {
    const info = juego.infoAbismo();
    if (!info.disponible) return;
    const ok = await avisos.confirmar({
      titulo: 'Descender',
      texto: `Volvés a empezar: perdés la luz, las criaturas, las perlas y el árbol de mejoras. Ganás ${ctx.fmt(info.ganancia)} ecos para siempre.`,
      aceptar: 'Descender', cancelar: 'Quedarme', peligro: true,
    });
    if (!ok) return;
    const r = juego.descender();
    if (resolver(ctx, r, `Descendiste. +${ctx.fmt(r.ganancia || info.ganancia)} ecos.`)) ctx.almacen.guardar(juego.estado);
  });

  // Tienda
  const ecosTxt = el('span', { class: 'cifra' });
  const tienda = el('div', { class: 'lista-tienda' });
  const filas = new Map();
  function crearFila(it) {
    const nombre = el('strong');
    const nivel = el('span', { class: 'etiqueta cifra' });
    const desc = el('p', { class: 'etiqueta' });
    const boton = el('button', { class: 'boton', type: 'button' });
    const raizF = el('div', { class: 'tarjeta' }, el('div', { class: 'fila-entre' }, nombre, nivel), desc, boton);
    boton.addEventListener('click', () => {
      if (resolver(ctx, juego.comprarAbismo(it.id))) { ctx.sonido.tocar('compra'); ctx.vibracion.vibrar('compra'); }
      actualizar();
    });
    const f = { raiz: raizF, nombre, nivel, desc, boton };
    filas.set(it.id, f);
    tienda.append(raizF);
    return f;
  }

  // Arrecife
  const celdasBtn = [];
  const grilla = el('div', { class: 'arrecife', role: 'group', 'aria-label': 'Arrecife' });
  const selector = el('div', { class: 'tarjeta selector', hidden: true });
  const resumen = el('p', { class: 'etiqueta' });
  const corales = el('div', { class: 'lista-tienda' });
  const tarjCoral = new Map();
  let abierta = null;        // índice de la celda con el selector abierto
  let firmaSelector = '';
  let ultimo = null;

  for (let i = 0; i < TAM_ARRECIFE; i += 1) {
    const b = el('button', { class: 'celda', type: 'button', 'data-i': i },
      el('span', { class: 'celda__tipo' }), el('span', { class: 'celda__bono cifra' }));
    b.addEventListener('click', () => {
      if (b.disabled) return;
      abierta = abierta === i ? null : i;
      actualizar();
    });
    celdasBtn.push(b);
    grilla.append(b);
  }

  const inicial = (t) => (t ? String(t.nombre || t.tipo).charAt(0).toUpperCase() : '');

  function colocar(indice, tipo) {
    if (resolver(ctx, juego.colocarCoral(indice, tipo))) ctx.sonido.tocar('boton');
    abierta = null;
    actualizar();
  }
  function cambiar(indice, tipo) {
    // Para cambiar un coral por otro, primero vuelve al inventario.
    const r = juego.colocarCoral(indice, null);
    if (r && r.ok) colocar(indice, tipo);
    else resolver(ctx, r);
  }

  function pintarSelector(info) {
    const celda = info.celdas[abierta];
    selector.hidden = !celda || !celda.habilitada;
    if (selector.hidden) { firmaSelector = ''; return; }
    const libres = info.tipos.filter((t) => t.libres > 0);
    const firma = `${abierta}|${celda.tipo}|${libres.map((t) => `${t.tipo}:${t.libres}`).join(',')}`;
    if (firma === firmaSelector) return;
    firmaSelector = firma;
    vaciar(selector);
    const ocupada = celda.tipo !== null && celda.tipo !== undefined;
    const actual = info.tipos.find((t) => t.tipo === celda.tipo);
    selector.append(el('strong', null, ocupada ? `Celda ocupada: ${actual ? actual.nombre : celda.tipo}` : 'Elegí un coral para esta celda'));
    if (ocupada) {
      const sacar = el('button', { class: 'boton', type: 'button' }, 'Sacar');
      sacar.addEventListener('click', () => colocar(abierta, null));
      selector.append(sacar);
    }
    if (!libres.length) selector.append(el('p', { class: 'etiqueta' }, 'No tenés corales libres. Comprá uno más abajo.'));
    for (const t of libres) {
      const idx = abierta;
      const b = el('button', { class: 'boton', type: 'button' }, `${ocupada ? 'Cambiar por ' : ''}${t.nombre} (${t.libres})`);
      b.addEventListener('click', () => (ocupada ? cambiar(idx, t.tipo) : colocar(idx, t.tipo)));
      selector.append(b);
    }
    const cerrar = el('button', { class: 'boton', type: 'button' }, 'Cerrar');
    cerrar.addEventListener('click', () => { abierta = null; actualizar(); });
    selector.append(cerrar);
  }

  function crearCoral(t) {
    const nombre = el('strong');
    const cant = el('span', { class: 'etiqueta cifra' });
    const desc = el('p', { class: 'etiqueta' });
    const boton = el('button', { class: 'boton', type: 'button' });
    const raizC = el('div', { class: 'tarjeta' }, el('div', { class: 'fila-entre' }, nombre, cant), desc, boton);
    boton.addEventListener('click', () => {
      if (resolver(ctx, juego.comprarCoral(t.tipo))) { ctx.sonido.tocar('compra'); ctx.vibracion.vibrar('compra'); }
      actualizar();
    });
    const c = { raiz: raizC, nombre, cant, desc, boton };
    tarjCoral.set(t.tipo, c);
    corales.append(raizC);
    return c;
  }

  contenido.append(
    caja.raiz,
    el('p', { class: 'etiqueta' }, 'Ecos: ', ecosTxt),
    el('h3', { class: 'titulo-seccion' }, 'Mejoras del abismo'), tienda,
    el('h3', { class: 'titulo-seccion' }, 'Arrecife'),
    el('p', { class: 'etiqueta' }, 'Cada coral rinde según sus vecinos y su lugar. Movelos gratis hasta que encajen.'),
    grilla, selector, resumen,
    el('h3', { class: 'titulo-seccion' }, 'Corales'), corales,
  );

  function actualizar() {
    const info = juego.infoAbismo();
    const bloqueado = info.estado !== 'visible';
    bloqueo.hidden = !bloqueado;
    contenido.hidden = bloqueado;
    fijarTexto(bloqueo, bloqueado ? `???  ${info.pista || ''}` : '');
    if (bloqueado) return;
    pintarCaja(ctx, caja, {
      disponible: info.disponible, requisito: info.requisito, progreso: info.progreso,
      textoSi: `Descender (+${ctx.fmt(info.ganancia)} ecos)`,
      textoNo: 'Todavía no: seguí emergiendo.',
    });
    fijarTexto(ecosTxt, ctx.fmt(info.ecos));
    for (const it of info.tienda) {
      const f = filas.get(it.id) || crearFila(it);
      fijarTexto(f.nombre, it.nombre);
      fijarTexto(f.nivel, `${it.nivel}/${it.max}`);
      fijarTexto(f.desc, it.descripcion);
      const max = it.costo === null || it.costo === undefined;
      f.boton.disabled = max || !it.asequible;
      f.raiz.classList.toggle('asequible', !max && it.asequible);
      fijarTexto(f.boton, max ? 'Al máximo' : it.asequible ? `Comprar por ${ctx.fmt(it.costo)} ecos` : `Te faltan ${ctx.fmt(it.costo.restar(juego.estado.ecos))} ecos${sufijoTiempo(it.tiempo)}`);
    }
    ultimo = juego.infoArrecife();
    for (let i = 0; i < TAM_ARRECIFE; i += 1) {
      const c = ultimo.celdas[i];
      const b = celdasBtn[i];
      if (!c) { b.hidden = true; continue; }
      const t = ultimo.tipos.find((x) => x.tipo === c.tipo);
      b.disabled = !c.habilitada;
      b.classList.toggle('celda--ocupada', Boolean(t));
      b.classList.toggle('celda--abierta', abierta === i);
      if (t) b.style.setProperty('--hue', String(t.hue)); else b.style.removeProperty('--hue');
      fijarTexto(b.firstChild, inicial(t));
      fijarTexto(b.lastChild, t && c.bono !== null && c.bono !== undefined ? aTexto(ctx, c.bono) : '');
      const fila = Math.floor(i / ARRECIFE_ANCHO) + 1;
      const col = (i % ARRECIFE_ANCHO) + 1;
      b.setAttribute('aria-label', !c.habilitada ? `Celda ${fila}, ${col}: bloqueada`
        : t ? `Celda ${fila}, ${col}: ${t.nombre}, bono ${aTexto(ctx, c.bono)}` : `Celda ${fila}, ${col}: vacía`);
    }
    pintarSelector(ultimo);
    fijarTexto(resumen, aTexto(ctx, ultimo.resumen));
    for (const t of ultimo.tipos) {
      const c = tarjCoral.get(t.tipo) || crearCoral(t);
      fijarTexto(c.nombre, t.nombre);
      fijarTexto(c.cant, `Libres ${t.libres} · en uso ${t.colocados}`);
      fijarTexto(c.desc, t.descripcion);
      c.boton.disabled = !t.asequible;
      c.raiz.classList.toggle('asequible', t.asequible);
      fijarTexto(c.boton, `Comprar por ${ctx.fmt(t.costo)} ecos${t.asequible ? '' : sufijoTiempo(t.tiempo)}`);
    }
  }
  actualizar();
  return { actualizar };
}
