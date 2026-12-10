// Sucesos de la partida → avisos, sonido, vibración y efectos.
import { formatear } from '../nucleo/formato.js';

export function crearReacciones(ctx, { posicionEvento }) {
  const { juego, avisos, sonido, vibracion, fx } = ctx;
  const fmt = ctx.fmt;
  let ultimoHito = 0;

  const centro = () => {
    const r = document.getElementById('criatura').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  function hito(s) {
    const info = juego.infoCriatura(s.i);
    const titulo = `${info.nombre} ×${formatear(s.mult, juego.estado.ajustes.notacion)}`;
    const ahora = performance.now();
    // Si caen varios hitos juntos (compra ×100), solo el primero ocupa el centro: los demás van como aviso.
    if (ahora - ultimoHito < 1500) avisos.aviso(`¡Hito! ${titulo}`, 'ok');
    else avisos.anuncio(titulo, `¡Hito! Llegaste a ${formatear(s.cantidad)}`, info.hue);
    ultimoHito = ahora;
    fx.cruce();
    sonido.tocar('hito');
    vibracion.vibrar('hito');
  }

  function eventoFin(s) {
    const p = posicionEvento(s.id);
    if (s.atrapado && s.recompensa) {
      avisos.aviso(s.recompensa.texto, 'ok');
      sonido.tocar('recompensa');
      vibracion.vibrar('evento');
      fx.estallido(p.x, p.y, { cantidad: 12 });
    } else if (!s.atrapado && s.evento === 'destello') {
      avisos.aviso('Se te escapó. Ya vendrá otro.', 'info');
    }
  }

  // La secuencia (secuencia.js) muestra el título y la ganancia en pantalla; acá, el aviso para lectores de pantalla,
  // el sonido y la onda. Si salió de una ausencia, solo el aviso.
  function reinicio(s, titulo, unidad) {
    avisos.aviso(`${titulo}: +${fmt(s.ganancia)} ${unidad}`, 'ok');
    if (s.ausencia) return;
    sonido.tocar('reinicio');
    vibracion.vibrar('reinicio');
    const c = centro();
    fx.onda(c.x, c.y);
    refrescarMusica();
  }

  const musica = () => ctx.musica || null;
  function refrescarMusica() {
    const m = musica();
    if (m) m.fijarZona(juego.estado.zona, juego.infoHud().capa);
  }

  const posDe = (id) => {
    const n = document.getElementById(id);
    if (!n) return centro();
    const r = n.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  // Un tono (matiz) por habilidad, el de su --hab-n.
  const HUE_HAB = [199, 45, 150, 330];
  function habilidad(s) {
    if (s.ausencia) return;
    const n = document.querySelector(`#habilidades [data-k="${Number(s.k) | 0}"]`);
    const b = n ? n.getBoundingClientRect() : null;
    const c = centro();
    const hue = HUE_HAB[Number(s.k) | 0];
    if (b) fx.onda(b.left + b.width / 2, b.top + b.height / 2, hue);
    switch (Number(s.k) | 0) {
      case 0: fx.estallido(c.x, c.y, { cantidad: 10, hue }); break;
      case 1: fx.estallido(c.x, c.y - 60, { cantidad: 16, hue }); break;
      case 2: [0, 120, 240].forEach((ms) => setTimeout(() => fx.onda(c.x, c.y, hue), ms)); break;
      default: fx.onda(c.x, c.y, hue); fx.estallido(c.x, c.y, { cantidad: 6, hue });
    }
    sonido.tocar('habilidad');
    vibracion.vibrar('habilidad');
  }

  function guardianFin(s) {
    const m = musica();
    if (m) m.guardian(false);
    if (s.ausencia) return;
    if (s.vencido) {
      const g = posDe('guardian');
      const l = posDe('luz-valor');
      fx.estallido(g.x, g.y, { cantidad: 24, hue: 20 });
      fx.chispas(g.x, g.y, l.x, l.y, { cantidad: 10, hue: 20 });
      avisos.aviso(`¡Lo venciste!${s.premio ? ` Premio: ${s.premio}` : ''}`, 'ok');
      sonido.tocar('guardian-vencido');
      vibracion.vibrar('guardian');
    } else {
      avisos.aviso('Se fue. No pasó nada.', 'info');
      sonido.tocar('guardian-se-va');
    }
  }

  juego.on('hito', hito);
  juego.on('criatura', (s) => avisos.anuncio('Nueva criatura', s.nombre));
  // El suceso `zona` también sale en cada reinicio: solo se anuncia si la zona subió.
  let ultimaZona = juego.estado.zona;
  juego.on('zona', (s) => {
    const subio = s.zona > ultimaZona;
    ultimaZona = s.zona;
    if (!subio) return;
    avisos.anuncio('Zona nueva', s.nombre, s.hue);
    sonido.tocar('zona');
  });
  juego.on('estado-reemplazado', () => { ultimaZona = juego.estado.zona; });
  juego.on('evento-aparece', () => {
    sonido.tocar('evento');
    vibracion.vibrar('evento');
  });
  juego.on('evento-fin', eventoFin);
  juego.on('recompensa', (s) => {
    const p = posicionEvento(null);
    const r = s.recompensa;
    fx.numero(p.x, p.y, r.luz ? '+' + fmt(r.luz) : r.texto, { tam: 'chico' });
    sonido.tocar('recompensa');
  });
  juego.on('logro', (s) => {
    avisos.aviso(`Conseguido: ${s.nombre}`, 'logro');
    sonido.tocar('logro');
    vibracion.vibrar('logro');
  });
  juego.on('desbloqueo', (s) => {
    avisos.anuncio(s.titulo, s.texto);
    sonido.tocar('desbloqueo');
  });
  juego.on('emerger', (s) => reinicio(s, 'Volviste a la superficie', 'perlas'));
  juego.on('descenso', (s) => reinicio(s, 'Descendiste', 'ecos'));
  juego.on('fondo', (s) => reinicio(s, 'Tocaste fondo', 'fragmentos'));
  juego.on('desafio-completo', (s) => {
    const premio = typeof s.recompensa === 'string' ? `Premio: ${s.recompensa}` : undefined;
    const nivel = Number.isFinite(s.nivel) && s.nivel > 0 ? ` · Nivel ${s.nivel}` : '';
    avisos.anuncio('Desafío superado', premio ? `${s.nombre}${nivel} · ${premio}` : `${s.nombre}${nivel}`);
  });
  juego.on('leviatan', (s) => avisos.aviso(`El leviatán llegó al nivel ${s.nivel}`, 'ok'));

  // v2
  juego.on('mejora', (s) => {
    if (s.auto) return;
    const c = centro();
    const l = posDe('luz-valor');
    fx.chispas(c.x, c.y, l.x, l.y, { cantidad: 3 });
    sonido.tocar('mejora');
  });
  juego.on('habilidad', habilidad);
  juego.on('habilidad-lista', (s) => { if (!s.ausencia) sonido.tocar('habilidad-lista'); });
  juego.on('guardian-aparece', (s) => {
    const m = musica();
    if (m && !s.ausencia) m.guardian(true);
  });
  juego.on('guardian-fin', guardianFin);
  juego.on('encargo-listo', (s) => { if (!s.ausencia) sonido.tocar('encargo'); });
  juego.on('encargo-cobrado', (s) => {
    avisos.aviso(`Completo: ${s.premio}`, 'ok');
    if (s.ausencia) return;
    sonido.tocar('encargo');
    vibracion.vibrar('encargo');
  });
  juego.on('rareza', (s) => {
    avisos.aviso(`¡${s.nombre} brillante!`, 'rareza');
    if (s.ausencia) return;
    fx.flash('rareza');
    sonido.tocar('rareza');
    vibracion.vibrar('rareza');
  });
  juego.on('bitacora', () => avisos.aviso('Nueva entrada en la bitácora', 'info'));
  juego.on('fragmento', () => avisos.aviso('Encontraste un fragmento.', 'info'));
  juego.on('grupo-bitacora', (s) => avisos.anuncio('Grupo completo', `${s.bono} permanente`));
  juego.on('secreto', (s) => {
    avisos.aviso('Secreto descubierto', 'secreto');
    if (!s.ausencia) sonido.tocar('secreto');
  });

  // La música sigue a la profundidad y a la capa.
  juego.on('zona', refrescarMusica);
  juego.on('estado-reemplazado', () => {
    const m = musica();
    if (m) m.guardian(false);
    refrescarMusica();
  });
  refrescarMusica();
}
