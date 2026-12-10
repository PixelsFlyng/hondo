// Tira de encargos sobre el mar: chips de 44 px con mini barra; completo, "Cobrar"; mantener apretado abre el detalle.
import { $, el, vaciar, fijarTexto, fijarVar } from './dom.js';

const PRESION_LARGA = 500; // ms para abrir el detalle
const SALIDA = 300;        // ms de la animación de cobro

export function crearEncargosUi(ctx) {
  const { juego, fx, sonido } = ctx;
  const raiz = $('encargos');
  const chips = new Map(); // id → { nodo, texto, premio, relleno, completo }
  let detalleId = null;
  let detalle = null;
  let primera = true;
  let largo = false;

  function centroDe(nodo) {
    const r = nodo.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function cobrar(id, nodo) {
    const r = juego.cobrarEncargo(id);
    if (!r.ok) {
      ctx.avisos.aviso(r.motivo || 'No se pudo cobrar.', 'error');
      sonido.tocar('error');
      return;
    }
    const de = centroDe(nodo);
    const hasta = centroDe($('luz-valor'));
    fx.chispas(de.x, de.y, hasta.x, hasta.y, { cantidad: 8 });
    nodo.classList.add('sale');
    actualizar();
  }

  function descartar(id) {
    const r = juego.descartarEncargo(id);
    if (!r.ok) {
      ctx.avisos.aviso(r.motivo || 'No se pudo descartar.', 'error');
      return;
    }
    cerrarDetalle();
    actualizar();
  }

  function cerrarDetalle() {
    detalleId = null;
    if (detalle) { detalle.remove(); detalle = null; }
  }

  function armarChip(e) {
    const texto = el('span', { class: 'encargo__texto' });
    const premio = el('span', { class: 'encargo__premio cifra' });
    const relleno = el('span', { class: 'encargo__relleno' });
    const nodo = el('button', { type: 'button', class: 'encargo' },
      texto, premio, el('span', { class: 'encargo__barra', 'aria-hidden': 'true' }, relleno));
    const c = { nodo, texto, premio, relleno, completo: false, id: e.id };
    let timer = null;
    const soltar = () => { clearTimeout(timer); timer = null; };
    nodo.addEventListener('pointerdown', () => {
      largo = false;
      soltar();
      timer = setTimeout(() => { largo = true; abrirDetalle(c.id); }, PRESION_LARGA);
    });
    for (const tipo of ['pointerup', 'pointerleave', 'pointercancel']) nodo.addEventListener(tipo, soltar);
    nodo.addEventListener('contextmenu', (ev) => { ev.preventDefault(); abrirDetalle(c.id); });
    nodo.addEventListener('click', () => {
      if (largo) { largo = false; return; }
      if (c.completo) cobrar(c.id, nodo);
      else abrirDetalle(c.id);
    });
    if (!primera) nodo.classList.add('entra');
    return c;
  }

  function abrirDetalle(id) {
    if (detalleId === id) { cerrarDetalle(); return; }
    cerrarDetalle(); // otro encargo: se rearma
    detalleId = id;
    dibujarDetalle(juego.infoEncargos());
  }

  function dibujarDetalle(info) {
    const e = info.lista.find((x) => x.id === detalleId);
    if (!e) { cerrarDetalle(); return; }
    if (!detalle) {
      // Se arma una sola vez por encargo: después solo se actualizan textos y disabled (conserva clic y foco).
      detalle = el('div', { class: 'encargo-detalle', role: 'group', 'aria-label': 'Detalle del encargo' });
      const texto = el('p', { class: 'encargo-detalle__texto' });
      const dato = el('p', { class: 'encargo-detalle__dato' });
      const boton = el('button', { type: 'button', class: 'boton' });
      const cerrar = el('button', { type: 'button', class: 'boton' }, 'Cerrar');
      const idActual = detalleId;
      boton.addEventListener('click', () => descartar(idActual));
      cerrar.addEventListener('click', cerrarDetalle);
      detalle.append(texto, dato, el('div', { class: 'encargo-detalle__botones' }, boton, cerrar));
      detalle._p = { texto, dato, boton };
      raiz.append(detalle);
    }
    const { texto, dato, boton } = detalle._p;
    fijarTexto(texto, e.texto);
    fijarTexto(dato, `${ctx.fmt(e.actual)} de ${ctx.fmt(e.meta)} · Premio: ${e.premio}`);
    fijarTexto(boton, info.puedeDescartar ? 'Descartar (gratis)' : `Podés descartar otro en ${Math.ceil(info.descarteEn)} s`);
    boton.disabled = !info.puedeDescartar;
  }

  function actualizar() {
    const info = juego.infoEncargos();
    raiz.hidden = !info.visible;
    if (!info.visible) return;
    const vistos = new Set();
    info.lista.forEach((e, k) => {
      vistos.add(e.id);
      let c = chips.get(e.id);
      if (!c) {
        c = armarChip(e);
        chips.set(e.id, c);
        raiz.insertBefore(c.nodo, raiz.children[k] || null);
      }
      c.completo = e.completo;
      fijarTexto(c.texto, e.completo ? 'Cobrar' : e.texto);
      fijarTexto(c.premio, e.premio);
      fijarVar(c.relleno, '--p', Math.max(0, Math.min(1, e.progreso)).toFixed(3));
      c.nodo.classList.toggle('completo', e.completo);
      c.nodo.setAttribute('aria-label', e.completo ? `Cobrar: ${e.texto}. Premio ${e.premio}` : `${e.texto}. Premio ${e.premio}`);
    });
    for (const [id, c] of chips) {
      if (vistos.has(id)) continue;
      chips.delete(id);
      c.nodo.classList.add('sale');
      setTimeout(() => c.nodo.remove(), SALIDA);
    }
    if (detalleId !== null) dibujarDetalle(info);
    primera = false;
  }

  juego.on('estado-reemplazado', () => {
    for (const c of chips.values()) c.nodo.remove();
    chips.clear();
    cerrarDetalle();
    primera = true;
    actualizar();
  });
  actualizar();

  return { actualizar };
}
