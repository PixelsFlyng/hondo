// Panel de criaturas: selector de cantidad y una fila por criatura (se crean una vez, se actualizan).
import { el, fijarTexto, vaciar } from './dom.js';
import { CANT_CRIATURAS, CANTIDADES_COMPRA } from '../nucleo/estado.js';
import { claseNumero, formatear } from '../nucleo/formato.js';
import { sufijoTiempo } from './panel-superficie.js';
import { montarMejoras } from './panel-mejoras.js';
import { abrirFicha } from './ficha.js';

const ETIQUETA_CANTIDAD = { 1: '×1', 10: '×10', 100: '×100', max: 'Máx' };

export function crearTienda(ctx) {
  const { juego, fx, sonido, vibracion } = ctx;
  const panel = document.getElementById('panel-criaturas');
  let botonesCantidad = [];
  let filas = [];
  let vista = 'criaturas';
  let mejoras = null;
  let btnVistaC = null;
  let btnVistaM = null;
  let contC = null;
  let contM = null;

  function fijarVista(v) {
    vista = v;
    ctx.sonido.tocar('boton');
    actualizar();
  }

  function comprar(i, boton) {
    const r = juego.comprarCriatura(i);
    if (!r.ok) {
      sonido.tocar('error');
      return;
    }
    sonido.tocar('compra');
    vibracion.vibrar('compra');
    const b = boton.getBoundingClientRect();
    fx.estallido(b.left + b.width / 2, b.top + b.height / 2, { cantidad: 6, hue: juego.infoCriatura(i).hue });
    const luz = document.getElementById('luz-valor');
    if (luz && fx.chispas) {
      const d = luz.getBoundingClientRect();
      fx.chispas(b.left + b.width / 2, b.top + b.height / 2, d.left + d.width / 2, d.top + d.height / 2, { hue: juego.infoCriatura(i).hue });
    }
    actualizar();
  }

  function armar() {
    vaciar(panel);
    botonesCantidad = CANTIDADES_COMPRA.map((v) => {
      const b = el('button', { class: 'boton', type: 'button', 'aria-pressed': false }, ETIQUETA_CANTIDAD[v]);
      b.addEventListener('click', () => {
        juego.fijarAjuste('compraCantidad', v);
        sonido.tocar('boton');
        actualizar();
      });
      return b;
    });
    const grupo = el('div', { id: 'compra-cantidad', class: 'compra-cantidad', role: 'group', 'aria-label': 'Cantidad a comprar' }, ...botonesCantidad);
    const lista = el('ul', { class: 'lista-limpia criaturas-lista' });
    filas = [];
    for (let i = 0; i < CANT_CRIATURAS; i++) {
      const f = {
        nombre: el('button', { class: 'fila__nombre fila__ficha', type: 'button' }),
        rinde: el('span', { class: 'chip-rinde', hidden: true }, 'Rinde más'),
        cant: el('span', { class: 'fila__cant cifra' }),
        prod: el('span', { class: 'fila__prod etiqueta' }),
        hito: el('span', { class: 'fila__hito etiqueta' }),
        compra: el('span', { class: 'fila__compra' }),
        costo: el('span', { class: 'fila__costo cifra' }),
      };
      f.boton = el('button', { class: 'boton boton--primario fila__boton', type: 'button' }, f.compra, f.costo);
      f.boton.addEventListener('click', () => comprar(i, f.boton));
      f.nombre.addEventListener('click', () => abrirFicha(ctx, i));
      f.li = el('li', { class: 'fila tarjeta', hidden: true },
        el('div', { class: 'fila__cabeza' }, f.nombre, f.rinde, f.cant),
        f.prod, f.hito, f.boton);
      lista.append(f.li);
      filas.push(f);
    }
    btnVistaC = el('button', { class: 'chip', type: 'button', 'aria-pressed': true }, 'Criaturas');
    btnVistaM = el('button', { class: 'chip', type: 'button', 'aria-pressed': false, hidden: true }, 'Mejoras');
    btnVistaC.addEventListener('click', () => fijarVista('criaturas'));
    btnVistaM.addEventListener('click', () => fijarVista('mejoras'));
    const conmutador = el('div', { class: 'conmutador', role: 'group', 'aria-label': 'Qué comprar' }, btnVistaC, btnVistaM);
    contC = el('div', { class: 'tienda__criaturas' }, grupo, lista);
    contM = el('div', { class: 'tienda__mejoras', hidden: true });
    mejoras = montarMejoras(ctx, contM);
    vista = 'criaturas';
    panel.append(conmutador, contC, contM);
    actualizar();
  }

  function actualizarFila(i, f) {
    const info = juego.infoCriatura(i);
    const estado = juego.estado;
    f.li.hidden = info.estado === 'oculta';
    if (f.li.hidden) return;
    const bloqueada = info.estado === 'bloqueada';
    f.li.classList.toggle('bloqueado', bloqueada);
    f.boton.hidden = bloqueada;
    f.nombre.disabled = bloqueada;
    f.rinde.hidden = bloqueada || !info.rinde;
    f.cant.hidden = bloqueada;
    f.hito.hidden = bloqueada;
    if (bloqueada) {
      fijarTexto(f.nombre, '???');
      fijarTexto(f.prod, info.pista || '');
      return;
    }
    fijarTexto(f.nombre, info.nombre);
    const cantTxt = formatear(info.cantidad, estado.ajustes.notacion);
    fijarTexto(f.cant, cantTxt);
    const claseCant = `fila__cant cifra ${claseNumero(cantTxt)}`.trim();
    if (f.cant.className !== claseCant) f.cant.className = claseCant;
    fijarTexto(f.prod, `${ctx.fmt(info.prodTotal)} luz/s · ${Math.round(info.porcentaje * 100)} %`);
    const hito = info.proximoHito === null ? 'Sin más hitos' : `Hito en ${info.proximoHito}`;
    fijarTexto(f.hito, info.multHitos > 1 ? `${hito} · hoy ×${formatear(info.multHitos, estado.ajustes.notacion)}` : hito);
    const puede = info.asequible && !info.bloqueadaPorReglas;
    f.boton.disabled = !puede;
    f.li.classList.toggle('asequible', puede);
    fijarTexto(f.compra, info.bloqueadaPorReglas ? 'No disponible ahora' : `Comprar ${info.compra}`);
    fijarTexto(f.costo, info.bloqueadaPorReglas ? '' : info.asequible
      ? `${ctx.fmt(info.costo)} luz`
      : `Te faltan ${ctx.fmt(info.costo.restar(estado.luz))} luz${sufijoTiempo(info.tiempo)}`);
  }

  function actualizar() {
    const hayMejoras = juego.infoMejoras().estado === 'visible';
    if (!hayMejoras && vista === 'mejoras') vista = 'criaturas';
    btnVistaM.hidden = !hayMejoras;
    btnVistaC.setAttribute('aria-pressed', String(vista === 'criaturas'));
    btnVistaM.setAttribute('aria-pressed', String(vista === 'mejoras'));
    contC.hidden = vista !== 'criaturas';
    contM.hidden = vista !== 'mejoras';
    if (vista === 'mejoras') mejoras.actualizar();
    const sel = juego.estado.ajustes.compraCantidad;
    CANTIDADES_COMPRA.forEach((v, k) => {
      const activo = String(v) === String(sel);
      if (botonesCantidad[k].getAttribute('aria-pressed') !== String(activo)) {
        botonesCantidad[k].setAttribute('aria-pressed', String(activo));
      }
    });
    filas.forEach((f, i) => actualizarFila(i, f));
  }

  armar();
  return { actualizar, armar };
}
