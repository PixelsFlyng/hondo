// HUD, objetivo, combo, potenciadores y la criatura central (el toque).
import { $, el, fijarTexto, fijarVar } from './dom.js';
import { formatearMetros, formatearMult } from '../nucleo/formato.js';
import { crearVeloZona } from './velo-zona.js';

const ETIQUETA_POT = { prod: 'Producción', toque: 'Toque', combo: 'Combo' };

export function crearHud(ctx) {
  const { juego, fondo, fx, sonido, vibracion } = ctx;
  const e = {
    luz: $('luz-valor'), prod: $('prod-valor'), metros: $('metros-valor'), zona: $('zona-nombre'),
    perlas: $('perlas-caja'), perlasV: $('perlas-valor'),
    ecos: $('ecos-caja'), ecosV: $('ecos-valor'),
    fragmentos: $('fragmentos-caja'), fragmentosV: $('fragmentos-valor'),
    desafio: $('desafio-caja'), desafioV: $('desafio-texto'),
    presion: $('presion-caja'), presionV: $('presion-valor'),
    objetivoTexto: $('objetivo-texto'), objetivoBarra: $('objetivo-barra'),
    combo: $('combo'), comboV: $('combo-valor'),
    potenciadores: $('potenciadores'), criatura: $('criatura'),
  };
  const pool = [];

  function moneda(caja, valor, info) {
    caja.hidden = info === null || info === undefined;
    if (!caja.hidden) fijarTexto(valor, ctx.fmt(info));
  }

  // Lo que antes hacía fijarZona: lo llama el velo en el pico de la transición, o en el acto si es directo.
  const raiz = document.documentElement;
  let zonaD = null;
  let forzarDirecto = false;
  function aplicarZona() {
    if (!zonaD) return;
    fijarVar(raiz, '--zona-h', zonaD.hue);
    fijarVar(raiz, '--zona-h2', zonaD.hue2);
    fondo.fijarZona(zonaD, forzarDirecto || ctx.vista.reducido() || ctx.vista.ahorro());
  }
  const velo = crearVeloZona({ nodo: $('velo-zona'), raiz, vista: ctx.vista, aplicar: aplicarZona });

  function fijarZona(z, directo = false) {
    zonaD = juego.datosZona(z);
    forzarDirecto = directo;
    velo.cambiar(zonaD.hue, zonaD.hue2, { directo });
  }

  function actualizarPotenciadores(lista) {
    lista.forEach((p, i) => {
      if (!pool[i]) {
        pool[i] = el('span', { class: 'potenciador' });
        e.potenciadores.append(pool[i]);
      }
      const n = pool[i];
      n.hidden = false;
      const clase = `potenciador potenciador--${ETIQUETA_POT[p.tipo] ? p.tipo : 'prod'}`;
      if (n.className !== clase) n.className = clase;
      const seg = Math.ceil(p.restante);
      const nombre = ETIQUETA_POT[p.tipo] || 'Bono';
      fijarTexto(n, p.tipo === 'combo' ? `${nombre} sin caída · ${seg} s` : `${nombre} ${formatearMult(p.mult)} · ${seg} s`);
    });
    for (let i = lista.length; i < pool.length; i++) pool[i].hidden = true;
  }

  function actualizar() {
    const info = juego.infoHud();
    const nota = juego.estado.ajustes.notacion;
    fijarTexto(e.luz, ctx.fmt(info.luz));
    fijarTexto(e.prod, ctx.fmt(info.prod));
    fijarTexto(e.metros, formatearMetros(info.metros, nota));
    fijarTexto(e.zona, `· Zona ${info.zona + 1} · ${info.nombreZona}`);
    moneda(e.perlas, e.perlasV, info.perlas);
    moneda(e.ecos, e.ecosV, info.ecos);
    moneda(e.fragmentos, e.fragmentosV, info.fragmentos);
    e.desafio.hidden = !info.desafio;
    if (info.desafio) fijarTexto(e.desafioV, `Desafío: ${info.desafio.nombre} · ${info.desafio.meta}`);
    e.presion.hidden = info.presion === null || info.presion === undefined;
    if (!e.presion.hidden) fijarTexto(e.presionV, `Presión ${info.presion}`);

    const o = juego.proximoObjetivo();
    fijarTexto(e.objetivoTexto, o.texto);
    fijarVar(e.objetivoBarra, '--p', Math.max(0, Math.min(1, o.progreso)).toFixed(3));

    e.combo.hidden = !(info.combo > 0);
    if (!e.combo.hidden) {
      fijarTexto(e.comboV, `Combo ${formatearMult(info.multCombo)}`);
      fijarVar(e.combo, '--combo-p', (info.combo / Math.max(1, info.comboMax)).toFixed(2));
    }
    actualizarPotenciadores(info.potenciadores);
  }

  function centrar() {
    const r = e.criatura.getBoundingClientRect();
    fondo.fijarCentro(r.left + r.width / 2, r.top + r.height / 2, Math.min(r.width, r.height) / 2);
  }

  function tocar(x, y) {
    // Con un guardián en pantalla, tocar la criatura lo golpea a él (como en la simulación).
    if (ctx.golpearGuardian && ctx.golpearGuardian(x, y)) {
      vibracion.vibrar('toque');
      return;
    }
    const r = juego.tocar();
    if (!r.ok) return;
    const jx = x + (Math.random() - 0.5) * 36;
    fx.numero(jx, y - 10, '+' + ctx.fmt(r.valor), { tam: r.combo >= 25 ? 'grande' : 'normal' });
    fx.estallido(x, y, { cantidad: 4 + Math.min(4, Math.floor(r.combo / 10)) });
    fondo.pulso(Math.min(1, 0.4 + r.combo / Math.max(1, juego.infoHud().comboMax)));
    sonido.tocar('toque', { combo: r.combo });
    vibracion.vibrar('toque');
  }

  // pointerdown: responde al instante y cada dedo cuenta. El click solo vale si viene del teclado.
  e.criatura.addEventListener('pointerdown', (ev) => tocar(ev.clientX, ev.clientY));
  e.criatura.addEventListener('click', (ev) => {
    if (ev.detail !== 0) return;
    const r = e.criatura.getBoundingClientRect();
    tocar(r.left + r.width / 2, r.top + r.height / 2);
  });
  // Un toque en cualquier parte de la escena aparta a las criaturas de ambiente cercanas (pasivo: no frena nada).
  $('escena').addEventListener('pointerdown', (ev) => fondo.reaccionar(ev.clientX, ev.clientY), { passive: true });
  juego.on('zona', (s) => fijarZona(s.zona, Boolean(s.ausencia)));
  // Un reinicio de capa tiñe el velo con el color de su moneda.
  for (const [suceso, moneda] of [['emerger', 'perla'], ['descenso', 'eco'], ['fondo', 'fragmento']]) {
    juego.on(suceso, (s) => { if (!s.ausencia) velo.reinicio(moneda); });
  }
  window.addEventListener('resize', centrar);
  if (typeof ResizeObserver === 'function') new ResizeObserver(centrar).observe(e.criatura);

  function reiniciar() {
    fijarZona(juego.estado.zona, true);
    centrar();
    actualizar();
  }

  return { actualizar, reiniciar, centrar };
}
