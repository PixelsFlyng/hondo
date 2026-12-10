// Panel de ajustes: sonido, vibración, notación, vista, estadísticas y partida.
import { el } from './dom.js';
import { NOTACIONES, TAMANOS_TEXTO } from '../nucleo/estado.js';
import { crearInterruptor } from './panel-superficie.js';
import { montarEstadisticas } from './estadisticas.js';
import { montarPartida, montarAlmacenamiento, montarRespaldo } from './ajustes-partida.js';
import { montarAcercaDe } from './acerca-de.js';

const NOMBRE_NOTACION = { sufijos: 'Abreviada', cientifica: 'Científica' };
const NOMBRE_TEXTO = { 1: 'A', 2: 'A+', 3: 'A++' };

export function montarAjustes(ctx, raiz) {
  const { juego } = ctx;

  // Un deslizador de volumen (0 a 1) que aplica en vivo.
  function crearVolumen(etiqueta, clave, aplicar) {
    const rango = el('input', { class: 'deslizador', type: 'range', min: 0, max: 1, step: 0.05, 'aria-label': `Volumen de ${etiqueta}` });
    rango.addEventListener('input', () => {
      const v = Math.min(1, Math.max(0, Number(rango.value)));
      juego.fijarAjuste(clave, v);
      aplicar(v);
    });
    return {
      raiz: el('label', { class: 'campo-volumen' }, el('span', { class: 'etiqueta' }, 'Volumen'), rango),
      fijar(v) { if (document.activeElement !== rango) rango.value = String(v); },
    };
  }

  const interSonido = crearInterruptor('Efectos', (v) => {
    juego.fijarAjuste('sonido', v);
    ctx.sonido.fijar(v);
    if (v) {
      ctx.sonido.activar();
      ctx.sonido.tocar('boton');
    }
    actualizar();
  });
  const volEfectos = crearVolumen('efectos', 'volEfectos', (v) => ctx.sonido.volumen(v));
  const interMusica = crearInterruptor('Música', (v) => {
    juego.fijarAjuste('musica', v);
    if (v) ctx.musica.activar();   // dentro del clic: es el gesto que permite crear el audio
    ctx.musica.fijar(v);
    actualizar();
  });
  const volMusica = crearVolumen('música', 'volMusica', (v) => ctx.musica.volumen(v));
  const interVib = crearInterruptor('Vibración', (v) => {
    juego.fijarAjuste('vibracion', v);
    ctx.vibracion.fijar(v);
    if (v) ctx.vibracion.vibrar('toque');
    actualizar();
  });
  const botonesNot = NOTACIONES.map((n) => {
    const b = el('button', { class: 'chip', type: 'button', 'aria-pressed': false }, NOMBRE_NOTACION[n] || n);
    b.addEventListener('click', () => { juego.fijarAjuste('notacion', n); actualizar(); });
    return { n, b };
  });

  // Vista: cada cambio se aplica al instante.
  const aplicarVista = () => ctx.vista.aplicar(juego.estado.ajustes);
  const interruptorVista = (texto, clave) => crearInterruptor(texto, (v) => {
    juego.fijarAjuste(clave, v);
    aplicarVista();
    actualizar();
  });
  const interContraste = interruptorVista('Alto contraste', 'contraste');
  const interDalto = interruptorVista('Paleta para daltónicos', 'daltonico');
  const interMov = interruptorVista('Reducir movimiento', 'movimiento');
  const interAhorro = interruptorVista('Modo ahorro', 'ahorro');
  const botonesTexto = TAMANOS_TEXTO.map((n) => {
    const b = el('button', { class: 'chip', type: 'button', 'aria-pressed': false, 'aria-label': `Tamaño de texto ${NOMBRE_TEXTO[n]}` }, NOMBRE_TEXTO[n]);
    b.addEventListener('click', () => {
      juego.fijarAjuste('texto', n);
      aplicarVista();
      actualizar();
    });
    return { n, b };
  });

  const stats = el('div', { class: 'ajustes__estadisticas' });
  const partida = el('div', { class: 'ajustes__partida' });
  const estadisticas = montarEstadisticas(ctx, stats);
  const montada = montarPartida(ctx, partida);
  const almacenamiento = el('div', { class: 'ajustes__almacenamiento' });
  const respaldo = el('div', { class: 'ajustes__respaldo' });
  const almacenamientoMontado = montarAlmacenamiento(ctx, almacenamiento);
  const respaldoMontado = montarRespaldo(ctx, respaldo);
  const acerca = el('div', { class: 'ajustes__acerca' });
  montarAcercaDe(acerca);

  raiz.append(
    el('h3', { class: 'titulo-seccion' }, 'Sonido'),
    interSonido.raiz, volEfectos.raiz, interMusica.raiz, volMusica.raiz,
    el('h3', { class: 'titulo-seccion' }, 'Vibración'),
    interVib.raiz,
    el('h3', { class: 'titulo-seccion' }, 'Notación'),
    el('div', { class: 'campo' }, el('span', null, 'Notación de números'),
      el('div', { class: 'chips-fila', role: 'group', 'aria-label': 'Notación de números' }, ...botonesNot.map((x) => x.b))),
    el('h3', { class: 'titulo-seccion' }, 'Vista'),
    interContraste.raiz, interDalto.raiz,
    el('div', { class: 'campo' }, el('span', null, 'Tamaño de texto'),
      el('div', { class: 'chips-fila', role: 'group', 'aria-label': 'Tamaño de texto' }, ...botonesTexto.map((x) => x.b))),
    interMov.raiz, interAhorro.raiz,
    el('p', { class: 'etiqueta' }, 'Menos brillos y 30 cuadros por segundo. Gasta menos batería.'),
    el('h3', { class: 'titulo-seccion' }, 'Estadísticas'),
    stats,
    el('h3', { class: 'titulo-seccion' }, 'Partida'),
    partida,
    el('h3', { class: 'titulo-seccion' }, 'Almacenamiento'),
    almacenamiento,
    el('h3', { class: 'titulo-seccion' }, 'Respaldo'),
    respaldo,
    el('h3', { class: 'titulo-seccion' }, 'Acerca de'),
    acerca,
  );

  function actualizar() {
    const a = juego.estado.ajustes;
    interSonido.fijar(a.sonido);
    interMusica.fijar(a.musica);
    volEfectos.fijar(a.volEfectos);
    volMusica.fijar(a.volMusica);
    interVib.fijar(a.vibracion);
    interContraste.fijar(a.contraste);
    interDalto.fijar(a.daltonico);
    interMov.fijar(a.movimiento);
    interAhorro.fijar(a.ahorro);
    for (const { n, b } of botonesNot) b.setAttribute('aria-pressed', String(a.notacion === n));
    for (const { n, b } of botonesTexto) b.setAttribute('aria-pressed', String(a.texto === n));
    estadisticas.actualizar();
    montada.actualizar();
    almacenamientoMontado.actualizar();
    respaldoMontado.actualizar();
  }
  actualizar();
  return { actualizar };
}
