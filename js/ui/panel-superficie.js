// Panel de la superficie (capa 1): emerger, árbol de mejoras y automatizaciones.
// Además exporta las piezas comunes que usan los demás paneles.
import { el, fijarTexto, fijarVar } from './dom.js';
import { formatearTiempo } from '../nucleo/formato.js';

// " · ~2 min 10 s" para el que falta; vacío si no hay estimación.
export function sufijoTiempo(t) {
  return typeof t === 'number' && Number.isFinite(t) && t > 0
    ? ` · ${t > 31536000 ? 'más de 1 año' : `~${formatearTiempo(t)}`}` : '';
}

const clamp01 = (x) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);

// Texto de un dato de la fachada: texto tal cual, números y D con el formato elegido.
export function aTexto(ctx, x) {
  if (x === null || x === undefined) return '';
  if (Array.isArray(x)) return x.map((y) => aTexto(ctx, y)).join(' ');
  if (typeof x === 'string') return x;
  if (typeof x === 'number' || typeof x.cmp === 'function') return ctx.fmt(x);
  return String(x);
}

// Resultado { ok, motivo? } de una acción: avisa el error (siempre como texto) y devuelve ok.
export function resolver(ctx, r, okTexto) {
  if (r && r.ok) {
    if (okTexto) ctx.avisos.aviso(okTexto, 'ok');
    return true;
  }
  ctx.sonido.tocar('error');
  ctx.avisos.aviso(r && r.motivo ? String(r.motivo) : 'No se pudo.', 'error');
  return false;
}

export function crearInterruptor(texto, alCambiar) {
  const estado = el('span', { class: 'interruptor__estado' });
  const boton = el('button', { class: 'interruptor', type: 'button', role: 'switch', 'aria-checked': false },
    el('span', { class: 'interruptor__texto' }, texto), estado,
    el('span', { class: 'interruptor__marca', 'aria-hidden': 'true' }));
  boton.addEventListener('click', () => alCambiar(boton.getAttribute('aria-checked') !== 'true'));
  return {
    raiz: boton,
    fijar(v) {
      boton.setAttribute('aria-checked', String(v));
      fijarTexto(estado, v ? 'Sí' : 'No');
    },
  };
}

// Caja de un reinicio de capa: requisito, barra y botón.
export function crearCajaCapa(titulo) {
  const requisito = el('p', { class: 'etiqueta' });
  const relleno = el('div', { class: 'barra__relleno' });
  const barra = el('div', { class: 'barra' }, relleno);
  const boton = el('button', { class: 'boton boton--primario', type: 'button' });
  const extra = el('div', { class: 'caja-capa__extra' });
  const raiz = el('div', { class: 'tarjeta caja-capa' }, el('h3', null, titulo), requisito, barra, boton, extra);
  return { raiz, requisito, relleno, barra, boton, extra };
}

export function pintarCaja(ctx, caja, { disponible, requisito, progreso, textoSi, textoNo }) {
  fijarTexto(caja.requisito, aTexto(ctx, requisito));
  fijarVar(caja.relleno, '--p', disponible ? 1 : clamp01(Number(progreso)));
  fijarTexto(caja.boton, disponible ? textoSi : textoNo);
  caja.boton.disabled = !disponible;
  caja.boton.classList.toggle('asequible', Boolean(disponible));
}

export function montarSuperficie(ctx, raiz) {
  const { juego, avisos } = ctx;

  // Emerger
  const caja = crearCajaCapa('Emerger');
  const btnAbandonar = el('button', { class: 'boton', type: 'button' }, 'Abandonar desafío');
  const avisoDesafio = el('p', { class: 'etiqueta' }, 'Estás en un desafío: emerger no da perlas.');
  caja.extra.append(avisoDesafio, btnAbandonar);

  caja.boton.addEventListener('click', async () => {
    const info = juego.infoEmerger();
    if (!info.disponible) return;
    const ok = await avisos.confirmar({
      titulo: 'Emerger',
      texto: `Volvés a la superficie: perdés la luz, las criaturas y la profundidad. Ganás ${ctx.fmt(info.ganancia)} perlas para siempre.`,
      aceptar: 'Emerger',
      cancelar: 'Quedarme',
    });
    if (!ok) return;
    const r = juego.emerger();
    if (resolver(ctx, r, `Volviste a la superficie. +${ctx.fmt(r.ganancia || info.ganancia)} perlas.`)) ctx.almacen.guardar(juego.estado);
  });
  btnAbandonar.addEventListener('click', async () => {
    const ok = await avisos.confirmar({
      titulo: 'Abandonar desafío',
      texto: 'Abandonás el desafío y volvés a tu partida. Lo permanente no se pierde.',
      aceptar: 'Abandonar',
      cancelar: 'Seguir',
    });
    if (ok) resolver(ctx, juego.abandonarDesafio());
  });

  // Árbol
  const nodos = new Map();      // id → botón
  const ultimo = new Map();     // id → info
  let seleccion = null;
  const grilla = el('div', { class: 'arbol', role: 'group', 'aria-label': 'Mejoras permanentes' });
  const perlasTxt = el('span', { class: 'cifra' });
  const dNombre = el('strong');
  const dNivel = el('span', { class: 'etiqueta cifra' });
  const dDesc = el('p', { class: 'etiqueta' });
  const dReq = el('p', { class: 'etiqueta' });
  const dComprar = el('button', { class: 'boton boton--primario', type: 'button' });
  const detalle = el('div', { class: 'tarjeta arbol__detalle', 'aria-live': 'polite' },
    el('div', { class: 'fila-entre' }, dNombre, dNivel), dDesc, dReq, dComprar);
  const vacioDetalle = el('p', { class: 'etiqueta' }, 'Tocá una mejora para ver qué hace.');

  const puedeComprar = (i) => i.costo !== null && i.costo !== undefined && i.asequible && (i.estado === 'disponible' || i.estado === 'comprado');

  function comprar(id) {
    const r = juego.comprarNodo(id);
    if (resolver(ctx, r)) {
      ctx.sonido.tocar('compra');
      ctx.vibracion.vibrar('compra');
    }
    actualizar();
  }
  function crearNodo(id) {
    const b = el('button', { class: 'nodo', type: 'button', 'aria-pressed': false, 'data-id': id },
      el('span', { class: 'nodo__nombre' }), el('span', { class: 'nodo__nivel cifra' }));
    b.addEventListener('click', () => {
      const i = ultimo.get(id);
      if (!i) return;
      if (seleccion === id && puedeComprar(i)) comprar(id);
      else { seleccion = id; actualizar(); }
    });
    nodos.set(id, b);
    grilla.append(b);
    return b;
  }
  dComprar.addEventListener('click', () => { if (seleccion) comprar(seleccion); });

  function actualizarArbol() {
    const lista = juego.infoArbol();
    const minFila = lista.reduce((m, i) => Math.min(m, i.fila), Infinity);
    const offCol = lista.some((i) => i.columna === 0) ? 1 : 0;
    const offFila = minFila === 0 ? 1 : 0;
    for (const i of lista) {
      ultimo.set(i.id, i);
      const b = nodos.get(i.id) || crearNodo(i.id);
      b.hidden = i.estado === 'oculto';
      const bloq = i.estado === 'bloqueado';
      b.className = `nodo nodo--${i.estado}${i.asequible && puedeComprar(i) ? ' asequible' : ''}`;
      b.setAttribute('aria-pressed', String(seleccion === i.id));
      fijarVar(b, '--fila', i.fila + offFila);
      fijarVar(b, '--col', i.columna + offCol);
      fijarTexto(b.firstChild, bloq ? '???' : i.nombre);
      fijarTexto(b.lastChild, bloq ? '' : `${i.nivel >= i.max ? '✓ ' : ''}${i.nivel}/${i.max}`);
    }
    fijarTexto(perlasTxt, ctx.fmt(juego.estado.perlas));
    const sel = seleccion && ultimo.get(seleccion);
    detalle.hidden = !sel || sel.estado === 'oculto';
    vacioDetalle.hidden = !detalle.hidden;
    if (detalle.hidden) return;
    const bloq = sel.estado === 'bloqueado';
    fijarTexto(dNombre, bloq ? '???' : sel.nombre);
    fijarTexto(dNivel, bloq ? '' : `Nivel ${sel.nivel}/${sel.max}`);
    fijarTexto(dDesc, bloq ? '' : sel.descripcion);
    dDesc.hidden = bloq;
    const req = Array.isArray(sel.requiere) ? sel.requiere.join(', ') : '';
    fijarTexto(dReq, req && sel.estado !== 'comprado' ? `Requiere: ${req}` : '');
    dReq.hidden = !dReq.textContent;
    if (sel.costo === null || sel.costo === undefined) {
      dComprar.hidden = bloq;
      dComprar.disabled = true;
      fijarTexto(dComprar, 'Al máximo');
    } else {
      dComprar.hidden = bloq;
      dComprar.disabled = !puedeComprar(sel);
      fijarTexto(dComprar, sel.asequible
        ? `Comprar por ${ctx.fmt(sel.costo)} perlas`
        : `Te faltan ${ctx.fmt(sel.costo.restar(juego.estado.perlas))} perlas${sufijoTiempo(sel.tiempo)}`);
    }
  }

  // Automatizaciones
  const filasAuto = new Map();
  const listaAuto = el('div', { class: 'lista-auto' });

  function crearFilaAuto(a) {
    const fila = { activo: false, valor: null };
    const inter = crearInterruptor(a.nombre, (v) => {
      const r = juego.fijarAuto(a.clave, v, fila.valor ? { modo: sel.value, numero: leerNumero() } : undefined);
      if (r && r.ok) actualizar();
    });
    const sel = el('select', { 'aria-label': `${a.nombre}: modo` },
      el('option', { value: 'tiempo' }, 'Por tiempo'), el('option', { value: 'ganancia' }, 'Por ganancia'));
    const entrada = el('input', { type: 'number', step: 'any', 'aria-label': `${a.nombre}: valor` });
    const unidad = el('span', { class: 'etiqueta' });
    const campos = el('div', { class: 'auto__valor' }, sel, entrada, unidad);
    const desc = el('p', { class: 'etiqueta' }, a.descripcion);
    const raizFila = el('div', { class: 'auto' }, inter.raiz, desc, campos);
    const leerNumero = () => {
      const n = Number(entrada.value);
      const v = fila.valor;
      if (!v || !Number.isFinite(n)) return v ? v.numero : 0;
      return Math.min(v.max, Math.max(v.min, n));
    };
    const enviar = () => {
      if (!fila.valor) return;
      const r = juego.fijarAuto(a.clave, fila.activo, { modo: sel.value, numero: leerNumero() });
      if (!r || !r.ok) ctx.sonido.tocar('error');
      actualizar();
    };
    sel.addEventListener('change', enviar);
    entrada.addEventListener('change', enviar);
    Object.assign(fila, { raiz: raizFila, inter, sel, entrada, unidad, campos });
    filasAuto.set(a.clave, fila);
    listaAuto.append(raizFila);
    return fila;
  }
  function actualizarAutos() {
    for (const a of juego.infoAutos()) {
      const fila = filasAuto.get(a.clave) || crearFilaAuto(a);
      fila.raiz.hidden = !a.desbloqueado;
      fila.activo = a.activo;
      fila.valor = a.valor;
      fila.inter.fijar(a.activo);
      fila.campos.hidden = !a.valor;
      if (!a.valor) continue;
      fila.entrada.min = String(a.valor.min);
      fila.entrada.max = String(a.valor.max);
      fijarTexto(fila.unidad, a.valor.unidad || '');
      if (document.activeElement !== fila.entrada) fila.entrada.value = String(a.valor.numero);
      if (document.activeElement !== fila.sel) fila.sel.value = a.valor.modo;
    }
  }

  raiz.append(
    caja.raiz,
    el('h3', { class: 'titulo-seccion' }, 'Mejoras permanentes'),
    el('p', { class: 'etiqueta' }, 'Perlas: ', perlasTxt),
    grilla, vacioDetalle, detalle,
    el('h3', { class: 'titulo-seccion' }, 'Automatizaciones'),
    listaAuto,
  );

  function actualizar() {
    const info = juego.infoEmerger();
    pintarCaja(ctx, caja, {
      disponible: info.disponible && !info.enDesafio,
      requisito: info.requisito,
      progreso: info.progreso,
      textoSi: `Emerger (+${ctx.fmt(info.ganancia)} perlas)`,
      textoNo: info.enDesafio ? 'Sin perlas en desafío' : 'Todavía no: seguí bajando un poco.',
    });
    caja.extra.hidden = !info.enDesafio;
    actualizarArbol();
    actualizarAutos();
  }
  actualizar();
  return { actualizar };
}
