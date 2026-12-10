// Panel de la fosa (capa 3): tocar fondo, presión y leviatán.
import { el, fijarTexto } from './dom.js';
import { formatearEntero } from '../nucleo/formato.js';
import { aTexto, resolver, crearCajaCapa, pintarCaja, sufijoTiempo } from './panel-superficie.js';

export function montarFosa(ctx, raiz) {
  const { juego, avisos } = ctx;

  const bloqueo = el('p', { class: 'etiqueta' });
  const contenido = el('div');
  raiz.append(el('h3', { class: 'titulo-seccion titulo--fragmento' }, 'Fosa'), bloqueo, contenido);

  const caja = crearCajaCapa('Tocar fondo');
  caja.raiz.classList.add('caja--fragmento');
  caja.boton.addEventListener('click', async () => {
    const info = juego.infoFosa();
    if (!info.disponible) return;
    const ok = await avisos.confirmar({
      titulo: 'Tocar fondo',
      texto: `Volvés a empezar desde la superficie: perdés la luz, las criaturas, las perlas, los ecos, los corales y las mejoras del abismo. Ganás ${ctx.fmt(info.ganancia)} fragmentos para siempre.`,
      aceptar: 'Tocar fondo', cancelar: 'Quedarme', peligro: true,
    });
    if (!ok) return;
    const r = juego.tocarFondo();
    if (resolver(ctx, r, `Tocaste fondo. +${ctx.fmt(r.ganancia || info.ganancia)} fragmentos.`)) ctx.almacen.guardar(juego.estado);
  });

  // Presión
  const fragTxt = el('span', { class: 'cifra' });
  const presValor = el('strong', { class: 'cifra presion__valor', 'aria-live': 'polite' });
  const presEfecto = el('p', { class: 'etiqueta' });
  const presPremio = el('p', { class: 'etiqueta' });
  const presMax = el('p', { class: 'etiqueta' });
  const menos = el('button', { class: 'boton-icono', type: 'button', 'aria-label': 'Bajar la presión' }, '−');
  const mas = el('button', { class: 'boton-icono', type: 'button', 'aria-label': 'Subir la presión' }, '+');
  let elegida = 0;
  let maxElegible = 0;
  const fijar = (p) => {
    const v = Math.min(maxElegible, Math.max(0, p));
    if (juego.fijarPresion(v)) actualizar();
  };
  menos.addEventListener('click', () => fijar(elegida - 1));
  mas.addEventListener('click', () => fijar(elegida + 1));

  // Leviatán
  const levTitulo = el('strong');
  const levBono = el('p', { class: 'etiqueta' });
  const levHito = el('p', { class: 'etiqueta' });
  const alimentar = el('button', { class: 'boton boton--primario', type: 'button' });
  const alimentarTodo = el('button', { class: 'boton', type: 'button' }, 'Alimentar todo');
  const alimentarCon = (todo) => {
    const r = juego.alimentarLeviatan(todo);
    if (r && r.ok && r.niveles > 0) ctx.avisos.aviso(`El leviatán creció ${r.niveles} ${r.niveles === 1 ? 'nivel' : 'niveles'}.`, 'ok');
    else ctx.sonido.tocar('error');
    actualizar();
  };
  alimentar.addEventListener('click', () => alimentarCon(false));
  alimentarTodo.addEventListener('click', () => alimentarCon(true));

  contenido.append(
    caja.raiz,
    el('p', { class: 'etiqueta' }, 'Fragmentos: ', fragTxt),
    el('h3', { class: 'titulo-seccion' }, 'Presión'),
    el('p', { class: 'etiqueta' }, 'Se elige antes de cada partida: más presión empeora las reglas y rinde más fragmentos.'),
    el('div', { class: 'tarjeta presion' },
      el('div', { class: 'presion__ctrl' }, menos, presValor, mas), presEfecto, presPremio, presMax),
    el('h3', { class: 'titulo-seccion' }, 'Leviatán'),
    el('div', { class: 'tarjeta' }, levTitulo, levBono, levHito,
      el('div', { class: 'fila-botones' }, alimentar, alimentarTodo)),
  );

  function actualizar() {
    const info = juego.infoFosa();
    const bloqueado = info.estado !== 'visible';
    bloqueo.hidden = !bloqueado;
    contenido.hidden = bloqueado;
    fijarTexto(bloqueo, bloqueado ? `???  ${info.pista || ''}` : '');
    if (bloqueado) return;
    pintarCaja(ctx, caja, {
      disponible: info.disponible, requisito: info.requisito, progreso: info.progreso,
      textoSi: `Tocar fondo (+${ctx.fmt(info.ganancia)} fragmentos)`,
      textoNo: 'Todavía no: seguí descendiendo.',
    });
    fijarTexto(fragTxt, ctx.fmt(info.fragmentos));
    const p = info.presion;
    elegida = p.elegida;
    maxElegible = p.maxElegible;
    fijarTexto(presValor, `Presión ${p.elegida}`);
    menos.disabled = p.elegida <= 0;
    mas.disabled = p.elegida >= p.maxElegible;
    fijarTexto(presEfecto, `Efecto: ${aTexto(ctx, p.efecto)}`);
    fijarTexto(presPremio, `Premio: ${aTexto(ctx, p.recompensa)}`);
    fijarTexto(presMax, `Mayor presión superada: ${p.maxima}`);
    const l = info.leviatan;
    fijarTexto(levTitulo, `Leviatán · nivel ${formatearEntero(l.nivel)}`);
    fijarTexto(levBono, `Bono: ${aTexto(ctx, l.bono)}`);
    fijarTexto(levHito, l.proximoHito ? `Próximo hito, nivel ${formatearEntero(l.proximoHito.nivel)}: ${l.proximoHito.texto}` : '');
    levHito.hidden = !l.proximoHito;
    fijarTexto(alimentar, `Alimentar (${ctx.fmt(l.costo)})${l.asequible ? '' : sufijoTiempo(l.tiempo)}`);
    alimentar.disabled = !l.asequible;
    alimentarTodo.disabled = !l.asequible;
    alimentar.classList.toggle('asequible', Boolean(l.asequible));
  }
  actualizar();
  return { actualizar };
}
