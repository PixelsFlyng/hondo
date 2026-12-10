// Panel de desafíos: reglas distintas con premios permanentes.
import { el, fijarTexto, fijarVar } from './dom.js';
import { aTexto, resolver } from './panel-superficie.js';

export function montarDesafios(ctx, raiz) {
  const { juego, avisos } = ctx;
  const tarjetas = new Map();
  const bloqueo = el('p', { class: 'etiqueta' });
  const intro = el('p', { class: 'etiqueta' }, 'Reglas distintas, premios que no se pierden. Entrar reinicia tu partida como al emerger, pero sin ganar perlas. Podés repetir cada desafío más difícil: el premio crece.');
  const lista = el('div', { class: 'lista-desafios' });
  raiz.append(el('h3', { class: 'titulo-seccion' }, 'Desafíos'), bloqueo, intro, lista);

  function crear(d) {
    const nombre = el('strong');
    const marca = el('span', { class: 'etiqueta' });
    const reglas = el('p');
    const meta = el('p', { class: 'etiqueta' });
    const premio = el('p', { class: 'etiqueta' });
    const relleno = el('div', { class: 'barra__relleno' });
    const barra = el('div', { class: 'barra' }, relleno);
    const boton = el('button', { class: 'boton', type: 'button' });
    const raizT = el('div', { class: 'tarjeta desafio' }, el('div', { class: 'fila-entre' }, nombre, marca), reglas, meta, premio, barra, boton);
    boton.addEventListener('click', async () => {
      const t = tarjetas.get(d.id);
      if (t && t.activo) {
        const ok = await avisos.confirmar({
          titulo: 'Abandonar desafío',
          texto: 'Abandonás el desafío y volvés a tu partida. Lo permanente no se pierde.',
          aceptar: 'Abandonar', cancelar: 'Seguir',
        });
        if (ok) resolver(ctx, juego.abandonarDesafio());
      } else {
        const ok = await avisos.confirmar({
          titulo: 'Empezar desafío',
          texto: 'Se reinicia la partida como al emerger, sin ganar perlas. Lo permanente no se pierde.',
          aceptar: 'Empezar', cancelar: 'Mejor no',
        });
        if (ok) resolver(ctx, juego.entrarDesafio(d.id));
      }
      actualizar();
    });
    const t = { raiz: raizT, nombre, marca, reglas, meta, premio, relleno, barra, boton, activo: false };
    tarjetas.set(d.id, t);
    lista.append(raizT);
    return t;
  }

  function actualizar() {
    const info = juego.infoDesafios();
    const bloqueado = info.estado !== 'visible';
    bloqueo.hidden = !bloqueado;
    fijarTexto(bloqueo, bloqueado ? `???  ${info.pista || ''}` : '');
    intro.hidden = bloqueado;
    lista.hidden = bloqueado;
    if (bloqueado) return;
    for (const d of info.lista) {
      const t = tarjetas.get(d.id) || crear(d);
      t.activo = info.activo === d.id;
      fijarTexto(t.nombre, d.nombre);
      const nivel = Number(d.nivel) || 0;
      fijarTexto(t.marca, nivel > 0 ? `✓ Nivel ${nivel}` : '');
      fijarTexto(t.reglas, aTexto(ctx, d.reglas));
      fijarTexto(t.meta, `Meta: ${aTexto(ctx, d.meta)}`);
      fijarTexto(t.premio, `Premio del nivel ${nivel + 1}: ${aTexto(ctx, d.recompensa)}`);
      const conBarra = t.activo && d.progreso !== null && d.progreso !== undefined;
      t.barra.hidden = !conBarra;
      if (conBarra) fijarVar(t.relleno, '--p', Math.min(1, Math.max(0, Number(d.progreso) || 0)));
      t.raiz.classList.toggle('desafio--activo', t.activo);
      fijarTexto(t.boton, t.activo ? 'Abandonar' : nivel > 0 ? 'Subir de nivel' : 'Empezar');
      t.boton.disabled = info.activo !== null && info.activo !== undefined && !t.activo;
    }
  }
  actualizar();
  return { actualizar };
}
