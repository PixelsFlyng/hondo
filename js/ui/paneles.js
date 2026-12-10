// Navegación entre pestañas y montaje de los paneles.
import { $, vaciar, fijarTexto } from './dom.js';
import { PESTANAS } from '../nucleo/estado.js';
import { montarSuperficie } from './panel-superficie.js';
import { montarDesafios } from './panel-desafios.js';
import { montarAbismo } from './panel-abismo.js';
import { montarFosa } from './panel-fosa.js';
import { montarLogros } from './panel-logros.js';
import { montarAjustes } from './panel-ajustes.js';

const MONTAR = {
  superficie: montarSuperficie,
  desafios: montarDesafios,
  abismo: montarAbismo,
  fosa: montarFosa,
  logros: montarLogros,
  ajustes: montarAjustes,
};

export function montarPaneles(ctx) {
  const { juego } = ctx;
  let activo = 'criaturas';
  let paneles = {};
  let previo = {};          // id → último estado de la pestaña
  let nuevas = new Set();   // pestañas recién destrabadas y todavía sin abrir
  let info = [];
  let visto = {};           // id → clave de novedades que ya se vio al visitar la pestaña
  let novedades = {};
  let ultimaNov = -Infinity;

  const tab = (id) => (id === 'ajustes' ? $('btn-ajustes') : $(`tab-${id}`));
  const etiquetas = {};
  for (const id of PESTANAS) if (id !== 'ajustes') etiquetas[id] = tab(id).textContent;

  function armar() {
    paneles = {};
    for (const id of Object.keys(MONTAR)) {
      const raiz = $(`panel-${id}`);
      vaciar(raiz);
      paneles[id] = MONTAR[id](ctx, raiz);
    }
    previo = {};
    nuevas = new Set();
    visto = {};
    ultimaNov = -Infinity;
  }

  // n y clave de una pestaña; acepta { n, clave } o un número.
  function novedadDe(id) {
    const v = novedades[id];
    if (v === null || v === undefined) return { n: 0, clave: '' };
    if (typeof v === 'number') return { n: v, clave: String(v) };
    return { n: Number(v.n) || 0, clave: String(v.clave === undefined ? v.n : v.clave) };
  }

  function leerNovedades() {
    const ahora = performance.now();
    if (ahora - ultimaNov < 500) return;
    ultimaNov = ahora;
    try { novedades = juego.infoNovedades() || {}; } catch { novedades = {}; }
  }

  function pintarPanelesYPestanas() {
    for (const id of PESTANAS) {
      $(`panel-${id}`).hidden = id !== activo;
      if (id === 'ajustes') $('btn-ajustes').setAttribute('aria-pressed', String(activo === 'ajustes'));
      else {
        const b = tab(id);
        b.setAttribute('aria-selected', String(id === activo));
        b.setAttribute('tabindex', id === activo ? '0' : '-1');
      }
    }
  }

  function irA(id) {
    if (!PESTANAS.includes(id)) return false;
    const i = info.find((x) => x.id === id);
    if (id !== 'criaturas' && id !== 'ajustes' && i) {
      if (i.estado === 'oculta') return false;
      if (i.estado === 'bloqueada') {
        ctx.avisos.aviso(i.pista || 'Todavía no se puede abrir.', 'info');
        return false;
      }
    }
    activo = id;
    nuevas.delete(id);
    visto[id] = novedadDe(id).clave;
    ctx.sonido.tocar('boton');
    pintarPanelesYPestanas();
    actualizar();
    return true;
  }

  function actualizar() {
    info = juego.infoPestanas();
    leerNovedades();
    if (activo !== 'ajustes') visto[activo] = novedadDe(activo).clave;
    for (const i of info) {
      if (i.id === 'ajustes') continue;
      const b = tab(i.id);
      if (previo[i.id] === 'bloqueada' && i.estado === 'visible' && i.id !== activo) nuevas.add(i.id);
      previo[i.id] = i.estado;
      b.hidden = i.estado === 'oculta';
      fijarTexto(b, i.estado === 'bloqueada' ? '???' : (etiquetas[i.id] || i.etiqueta || i.id));
      b.classList.toggle('pestana--nuevo', nuevas.has(i.id));
      b.classList.toggle('bloqueado', i.estado === 'bloqueada');
      const nombre = etiquetas[i.id] || i.id;
      const nov = novedadDe(i.id);
      const aviso = i.estado === 'visible' && i.id !== activo && nov.n > 0 && nov.clave !== visto[i.id];
      b.classList.toggle('pestana--aviso', aviso);
      if (i.estado === 'bloqueada') b.setAttribute('aria-label', 'Bloqueada');
      else if (nuevas.has(i.id)) b.setAttribute('aria-label', `${nombre} (nuevo)`);
      else if (aviso) b.setAttribute('aria-label', `${nombre} (hay novedades)`);
      else b.removeAttribute('aria-label');
    }
    const actual = info.find((x) => x.id === activo);
    if (actual && activo !== 'criaturas' && activo !== 'ajustes' && actual.estado !== 'visible') {
      activo = 'criaturas';
      pintarPanelesYPestanas();
    }
    const p = paneles[activo];
    if (p) p.actualizar();
  }

  function visibles() {
    return PESTANAS.filter((id) => {
      if (id === 'ajustes' || tab(id).hidden) return false;
      const i = info.find((x) => x.id === id);
      return !i || i.estado === 'visible';
    });
  }

  for (const id of PESTANAS) tab(id).addEventListener('click', () => (id === 'ajustes' && activo === 'ajustes' ? irA('criaturas') : irA(id)));
  $('pestanas').addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    const lista = visibles();
    const pos = lista.indexOf(activo);
    if (pos < 0 || !lista.length) return;
    const sig = lista[(pos + (ev.key === 'ArrowRight' ? 1 : lista.length - 1)) % lista.length];
    ev.preventDefault();
    if (irA(sig)) tab(sig).focus();
  });

  juego.on('estado-reemplazado', () => {
    activo = 'criaturas';
    armar();
    pintarPanelesYPestanas();
    actualizar();
  });

  armar();
  pintarPanelesYPestanas();
  actualizar();

  return { actualizar, panelActivo: () => activo, irA };
}
