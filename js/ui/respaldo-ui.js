// Tira de aviso de respaldo: no es modal ni roba el foco. La revisa main.js cada 5 s.
import { $, el, fijarTexto } from './dom.js';

const EXITO_MS = 2000;
const TEXTO_ERROR = 'No pudimos bajar el respaldo. Probá copiar el código desde Ajustes.';

// Pura: el texto de la tira según lo que dice infoRespaldo.
export function textoAviso(info) {
  if (!info || !info.ultimo) return 'Todavía no guardaste ningún respaldo.';
  const n = Math.max(1, Math.floor(Number(info.dias) || 0));
  return n === 1 ? 'Hace 1 día que no guardás un respaldo.' : `Hace ${n} días que no guardás un respaldo.`;
}

export function crearRespaldoUi(ctx, { bajar, guardar, ahora = () => Date.now() }) {
  const { juego, avisos } = ctx;
  const texto = el('span', { class: 'aviso-respaldo__texto' });
  const btnGuardar = el('button', { class: 'boton boton--primario', type: 'button' }, 'Guardar respaldo');
  const btnLuego = el('button', { class: 'boton', type: 'button' }, 'Más tarde');
  const icono = el('span', { class: 'aviso-respaldo__icono', 'aria-hidden': 'true' }, '↓');
  const raiz = el('div', { class: 'aviso-respaldo', role: 'status', 'aria-live': 'polite', hidden: true },
    icono,
    texto,
    el('div', { class: 'aviso-respaldo__botones' }, btnGuardar, btnLuego));
  document.body.append(raiz);

  let exito = false;
  // El atributo deja espacio abajo en los paneles mientras la tira está visible (cuidado.css).
  const poner = (visible) => {
    raiz.hidden = !visible;
    document.documentElement.toggleAttribute('data-aviso-respaldo', visible);
  };
  const esconder = () => poner(false);

  btnGuardar.addEventListener('click', () => {
    try {
      bajar();
    } catch {
      avisos.aviso(TEXTO_ERROR, 'error');
      return;
    }
    juego.marcarRespaldo(ahora());
    guardar();
    exito = true;
    fijarTexto(icono, '✓');
    raiz.classList.add('aviso-respaldo--ok');
    fijarTexto(texto, 'Respaldo guardado.');
    btnGuardar.hidden = true;
    btnLuego.hidden = true;
    setTimeout(() => {
      exito = false;
      esconder();
      raiz.classList.remove('aviso-respaldo--ok');
      fijarTexto(icono, '↓');
      btnGuardar.hidden = false;
      btnLuego.hidden = false;
    }, EXITO_MS);
  });
  btnLuego.addEventListener('click', () => {
    juego.posponerRespaldo(ahora());
    esconder();
  });

  function actualizar() {
    if (exito) return;
    const ocupado = !$('secuencia').hidden || $('dialogo').open;
    const info = juego.infoRespaldo(ahora());
    if (ocupado || !info.avisar) { esconder(); return; }
    fijarTexto(texto, textoAviso(info));
    poner(true);
  }

  return { actualizar };
}
