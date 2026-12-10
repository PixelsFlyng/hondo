// Pestaña Bitácora: conmutador Bitácora | Logros. En Logros, filtros por categoría y los ocultos como "???".
import { el, fijarTexto, fijarVar } from './dom.js';
import { formatearMult } from '../nucleo/formato.js';
import * as logros from '../nucleo/logros.js';
import { montarBitacora } from './panel-bitacora.js';

const { LOGROS, bonoLogros } = logros;

// CATEGORIAS puede ser una lista de ids o de { id, nombre }: se normaliza.
function categorias() {
  const crudas = Array.isArray(logros.CATEGORIAS) ? logros.CATEGORIAS : [];
  const lista = crudas.map((c) => (typeof c === 'string' ? { id: c, nombre: c } : { id: c.id, nombre: c.nombre || c.id }));
  if (!lista.length) {
    const ids = [...new Set(LOGROS.map((l) => l.categoria).filter(Boolean))];
    for (const id of ids) lista.push({ id, nombre: id });
  }
  return lista;
}

export function montarLogros(ctx, raiz) {
  const { juego } = ctx;
  const cats = categorias();
  let vista = 'bitacora';
  let filtro = 'todos';

  const btnBit = el('button', { class: 'chip', type: 'button', 'aria-pressed': true }, 'Bitácora');
  const btnLog = el('button', { class: 'chip', type: 'button', 'aria-pressed': false }, 'Logros');
  const contBit = el('div', { class: 'vista-bitacora' });
  const bitacora = montarBitacora(ctx, contBit);

  const resumen = el('p', { class: 'logros__resumen' });
  const relleno = el('div', { class: 'barra__relleno' });
  const barra = el('div', { class: 'barra', role: 'presentation' }, relleno);
  const chips = [{ id: 'todos', nombre: 'Todos' }, ...cats].map((c) => {
    const b = el('button', { class: 'chip', type: 'button', 'aria-pressed': c.id === 'todos' }, c.nombre);
    b.addEventListener('click', () => { filtro = c.id; ctx.sonido.tocar('boton'); actualizar(); });
    return { c, b };
  });
  const filtros = el('div', { class: 'chips-fila', role: 'group', 'aria-label': 'Categorías' }, ...chips.map((x) => x.b));
  const grilla = el('ul', { class: 'lista-limpia logros' });
  const items = LOGROS.map((l) => {
    const nombre = el('strong');
    const desc = el('span', { class: 'etiqueta' });
    const marca = el('span', { class: 'logro__marca', 'aria-hidden': 'true' });
    const li = el('li', { class: 'logro' }, marca, el('div', { class: 'logro__texto' }, nombre, desc));
    grilla.append(li);
    return { l, li, nombre, desc, marca, hecho: null };
  });
  const contLog = el('div', { class: 'vista-logros', hidden: true }, resumen, barra, filtros, grilla);

  function fijarVista(v) {
    vista = v;
    ctx.sonido.tocar('boton');
    actualizar();
  }
  btnBit.addEventListener('click', () => fijarVista('bitacora'));
  btnLog.addEventListener('click', () => fijarVista('logros'));
  raiz.append(el('div', { class: 'conmutador', role: 'group', 'aria-label': 'Bitácora o logros' }, btnBit, btnLog), contBit, contLog);

  function actualizarLogros() {
    const estado = juego.estado;
    const tengo = new Set(estado.logros);
    const completo = LOGROS.length > 0 && tengo.size >= LOGROS.length;
    resumen.classList.toggle('logros__resumen--completo', completo);
    fijarTexto(resumen, `${tengo.size} de ${LOGROS.length}${completo ? ' · Completo' : ''} · producción ${formatearMult(bonoLogros(estado), estado.ajustes.notacion)}`);
    fijarVar(relleno, '--p', LOGROS.length ? tengo.size / LOGROS.length : 0);
    for (const { c, b } of chips) {
      const delGrupo = items.filter((it) => c.id === 'todos' || it.l.categoria === c.id);
      const hechos = delGrupo.filter((it) => tengo.has(it.l.id)).length;
      fijarTexto(b, c.id === 'todos' ? c.nombre : `${c.nombre} ${hechos}/${delGrupo.length}`);
      b.setAttribute('aria-pressed', String(filtro === c.id));
    }
    for (const it of items) {
      const hecho = tengo.has(it.l.id);
      it.li.hidden = filtro !== 'todos' && it.l.categoria !== filtro;
      if (it.hecho === hecho) continue;
      it.hecho = hecho;
      const secreto = it.l.oculto && !hecho;
      fijarTexto(it.nombre, secreto ? '???' : it.l.nombre);
      fijarTexto(it.desc, secreto ? `Logro secreto. ${it.l.pista || 'Seguí explorando.'}` : it.l.descripcion);
      fijarTexto(it.marca, hecho ? '✓' : '');
      it.li.classList.toggle('logro--hecho', hecho);
      it.li.classList.toggle('bloqueado', secreto);
      it.li.setAttribute('aria-label', `${secreto ? 'Logro secreto' : it.l.nombre}: ${hecho ? 'conseguido' : 'pendiente'}`);
    }
  }

  function actualizar() {
    btnBit.setAttribute('aria-pressed', String(vista === 'bitacora'));
    btnLog.setAttribute('aria-pressed', String(vista === 'logros'));
    contBit.hidden = vista !== 'bitacora';
    contLog.hidden = vista !== 'logros';
    if (vista === 'bitacora') bitacora.actualizar();
    else actualizarLogros();
  }
  actualizar();
  return { actualizar };
}
