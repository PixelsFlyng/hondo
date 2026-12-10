// Avisos (toasts), anuncios grandes y diálogos. Todo el texto entra con textContent (dom.js).
import { $, el, vaciar, fijarVar, fijarTexto } from './dom.js';
import { D } from '../nucleo/num.js';

const MAX_AVISOS = 3;
const DURACION_AVISO = 3500;
const DURACION_ANUNCIO = 2500;
const DURACION_SUGERENCIA = 12000;
const MAX_COLA_ANUNCIOS = 5;
const TIPOS = ['info', 'ok', 'error', 'logro', 'rareza', 'secreto'];
const ENTRADA_LINEA = 120; // ms entre una línea y la siguiente
const DURACION_CUENTA = 700;

const reducido = () => document.documentElement.getAttribute('data-movimiento') === 'reducido'
  || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);

// Valor intermedio de la cuenta: los D suben en escala logarítmica, los números en lineal.
export function valorParcial(valor, p) {
  if (p >= 1) return valor;
  if (valor instanceof D) {
    if (valor.esCero()) return valor;
    return D.desdeLog10((valor.e + Math.log10(valor.m)) * Math.max(0, p));
  }
  return valor * Math.max(0, p);
}

export function crearAvisos() {
  const contAvisos = $('avisos');
  const contAnuncio = $('anuncio');
  const dialogo = $('dialogo');
  const colaAnuncios = [];
  let anuncioActivo = false;
  let cola = Promise.resolve(); // un diálogo a la vez

  function quitar(nodo) {
    nodo.classList.add('saliendo');
    setTimeout(() => nodo.remove(), 250);
  }

  function aviso(texto, tipo) {
    const t = TIPOS.includes(tipo) ? tipo : 'info';
    const nodo = el('p', { class: `aviso aviso--${t}` }, String(texto));
    // Debajo del HUD, que cambia de alto según el ancho y las monedas.
    const hud = $('hud');
    if (hud) fijarVar(contAvisos, '--avisos-top', `${Math.ceil(hud.getBoundingClientRect().bottom) + 8}px`);
    contAvisos.append(nodo);
    const visibles = contAvisos.querySelectorAll('.aviso:not(.aviso--fijo):not(.saliendo)');
    if (visibles.length > MAX_AVISOS) quitar(visibles[0]);
    setTimeout(() => quitar(nodo), DURACION_AVISO);
  }

  function siguienteAnuncio() {
    const a = colaAnuncios.shift();
    if (!a) { anuncioActivo = false; return; }
    anuncioActivo = true;
    const caja = el('div', { class: 'anuncio__caja' },
      el('p', { class: 'anuncio__titulo' }, a.titulo),
      a.subtitulo ? el('p', { class: 'anuncio__subtitulo' }, a.subtitulo) : null);
    if (Number.isFinite(a.hue)) fijarVar(caja, '--anuncio-h', Math.round(a.hue));
    vaciar(contAnuncio);
    contAnuncio.append(caja);
    setTimeout(() => {
      caja.classList.add('saliendo');
      setTimeout(() => { caja.remove(); siguienteAnuncio(); }, 300);
    }, DURACION_ANUNCIO);
  }

  function anuncio(titulo, subtitulo, hue) {
    if (colaAnuncios.length >= MAX_COLA_ANUNCIOS) colaAnuncios.shift();
    colaAnuncios.push({ titulo: String(titulo), subtitulo: subtitulo ? String(subtitulo) : '', hue });
    if (!anuncioActivo) siguienteAnuncio();
  }

  // Una línea es un texto o { antes, valor: D|número, fmt, despues } (el número cuenta de 0 al valor).
  function armarLinea(l) {
    if (l && typeof l === 'object') {
      const cifra = el('span', { class: 'cifra ausencia__cifra' });
      const fmt = typeof l.fmt === 'function' ? l.fmt : (x) => String(Math.floor(x instanceof D ? x.aNumero() : x));
      const mostrar = (p) => fijarTexto(cifra, fmt(valorParcial(l.valor, p)));
      mostrar(1);
      return { li: el('li', null, l.antes ? `${l.antes} ` : null, cifra, l.despues ? ` ${l.despues}` : null), mostrar };
    }
    return { li: el('li', null, String(l)), mostrar: null };
  }

  // Las líneas entran de a una y los números cuentan; un toque lo acelera todo. Con movimiento reducido, de una.
  function animarLineas(items) {
    if (!items.length) return;
    if (reducido()) return;
    let acelerado = false;
    const terminar = [];
    items.forEach((it, k) => {
      it.li.classList.add('ausencia__linea');
      if (it.mostrar) it.mostrar(0);
      const entrar = () => {
        if (!it.li.isConnected || it.li.classList.contains('entra')) return;
        it.li.classList.add('entra');
        if (!it.mostrar) return;
        const t0 = performance.now();
        const paso = (ahora) => {
          if (!it.li.isConnected) return;
          const p = acelerado ? 1 : Math.min(1, (ahora - t0) / DURACION_CUENTA);
          it.mostrar(p);
          if (p < 1) requestAnimationFrame(paso);
        };
        requestAnimationFrame(paso);
      };
      terminar.push(entrar);
      setTimeout(entrar, k * ENTRADA_LINEA);
    });
    const corte = new AbortController();
    dialogo.addEventListener('close', () => corte.abort(), { once: true });
    dialogo.addEventListener('pointerdown', () => {
      acelerado = true;
      terminar.forEach((f) => f());
    }, { once: true, signal: corte.signal });
  }

  // Abre el diálogo con el contenido y los botones; resuelve con el valor del botón (o false si se cierra con Escape).
  function abrir(titulo, texto, lineas, botones) {
    return new Promise((resolver) => {
      const previo = document.activeElement;
      let valor = false;
      vaciar(dialogo);
      const cierre = (v) => () => { valor = v; dialogo.close(); };
      const nodos = botones.map((b) => {
        const clases = `boton ${b.clase || ''}`.trim();
        const btn = el('button', { type: 'button', class: clases }, b.texto);
        btn.addEventListener('click', cierre(b.valor));
        return btn;
      });
      const items = Array.isArray(lineas) ? lineas.map(armarLinea) : [];
      dialogo.append(el('div', { class: 'dialogo__cuerpo' },
        el('h2', { class: 'dialogo__titulo' }, String(titulo)),
        texto ? el('p', { class: 'dialogo__texto' }, String(texto)) : null,
        items.length ? el('ul', { class: 'dialogo__lineas lista-limpia' }, ...items.map((it) => it.li)) : null,
        el('div', { class: 'dialogo__botones' }, ...nodos)));
      dialogo.addEventListener('close', () => {
        vaciar(dialogo);
        if (previo && typeof previo.focus === 'function' && document.contains(previo)) previo.focus();
        resolver(valor);
      }, { once: true });
      dialogo.showModal();
      nodos[nodos.length - 1].focus();
      animarLineas(items);
    });
  }

  const enCola = (fn) => {
    const p = cola.then(fn);
    cola = p.catch(() => {});
    return p;
  };

  function confirmar(opciones) {
    const o = opciones || {};
    return enCola(() => abrir(o.titulo || '', o.texto, o.lineas, [
      { texto: o.cancelar || 'Cancelar', valor: false },
      { texto: o.aceptar || 'Aceptar', valor: true, clase: o.peligro ? 'boton--peligro' : 'boton--primario' }
    ]));
  }

  function mostrarAusencia(titulo, lineas) {
    return enCola(() => abrir(titulo, '', lineas, [{ texto: 'Seguir', valor: true, clase: 'boton--primario' }])).then(() => undefined);
  }

  function versionNueva(alActualizar) {
    if (contAvisos.querySelector('.aviso--fijo')) return;
    const boton = el('button', { type: 'button', class: 'boton boton--primario' }, 'Actualizar');
    boton.addEventListener('click', () => {
      boton.disabled = true;
      if (typeof alActualizar === 'function') alActualizar();
    });
    contAvisos.append(el('div', { class: 'aviso aviso--fijo aviso--info' },
      el('span', null, 'Hay una versión nueva'), boton));
  }

  // Aviso con un botón de acción ("Activar") y uno para dejarlo pasar. Se va solo a los 12 s.
  function sugerir(texto, boton, alAceptar) {
    const t = String(texto);
    for (const previo of contAvisos.querySelectorAll('.aviso--sugerencia')) {
      if (previo.dataset.texto === t) return;
    }
    const aceptar = el('button', { type: 'button', class: 'boton boton--primario' }, String(boton));
    const cerrar = el('button', { type: 'button', class: 'boton' }, 'Ahora no');
    const nodo = el('div', { class: 'aviso aviso--fijo aviso--info aviso--sugerencia', 'data-texto': t },
      el('span', null, t), aceptar, cerrar);
    aceptar.addEventListener('click', () => {
      quitar(nodo);
      if (typeof alAceptar === 'function') alAceptar();
    });
    cerrar.addEventListener('click', () => quitar(nodo));
    contAvisos.append(nodo);
    setTimeout(() => quitar(nodo), DURACION_SUGERENCIA);
  }

  return { aviso, anuncio, confirmar, mostrarAusencia, sugerir, versionNueva };
}
