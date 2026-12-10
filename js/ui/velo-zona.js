// Transición de color al cambiar de zona o capa: un velo propio que anima solo opacity y transform.
// El único cambio de --zona-h (lo hace `aplicar`) ocurre en el pico, tapado por el velo.
import { fijarVar } from './dom.js';

export const ESPERA_MS = 4000;   // entre el fin de un velo y el próximo
export const PICO = 0.4;         // fracción de la duración en la que el velo está al máximo
const MISMO_INSTANTE_MS = 100;   // 'zona' y 'emerger' llegan juntos: el reinicio tiñe el velo de esa zona

// Pura. est = { corriendo, picoPasado, finEn }. Devuelve qué hacer con un cambio de zona.
export function planVelo(est, ahora, cambio = {}) {
  if (cambio.directo) return { accion: 'ahora' };
  if (est.corriendo) return { accion: est.picoPasado ? 'ahora' : 'destino' };
  const falta = ESPERA_MS - (ahora - est.finEn);
  if (falta > 0) return { accion: 'esperar', espera: falta };
  return { accion: 'empezar' };
}

function milisegundos(texto, def) {
  const t = String(texto).trim();
  const n = parseFloat(t);
  if (!Number.isFinite(n)) return def;
  return t.endsWith('ms') ? n : t.endsWith('s') ? n * 1000 : def;
}

export function crearVeloZona({ nodo, raiz, vista, aplicar, ahora = () => performance.now() }) {
  let duracion = 1100;
  let pico = 0.55;
  let colores = {};
  let claveVista = '';
  let corriendo = false;
  let picoPasado = false;
  let finEn = -Infinity;
  let destino = null;
  let pendiente = null;
  let anim = null;
  let tPico = 0;
  let tEspera = 0;
  let ultimoCambio = -Infinity;
  let reinicioEn = -Infinity;
  let reinicioColor = '';

  const claveActual = () => `${vista.reducido()}|${vista.ahorro()}`;
  // Una sola vez al crearse y cuando cambia la vista: nunca por cuadro.
  function leer() {
    const cs = getComputedStyle(raiz);
    duracion = Math.min(1500, Math.max(600, milisegundos(cs.getPropertyValue('--d-zona'), 1100)));
    const p = parseFloat(cs.getPropertyValue('--velo-zona-pico'));
    pico = Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0.55;
    colores = {
      perla: cs.getPropertyValue('--c-perla').trim(),
      eco: cs.getPropertyValue('--c-eco').trim(),
      fragmento: cs.getPropertyValue('--c-fragmento').trim(),
    };
    claveVista = claveActual();
  }
  leer();
  // La capa queda creada de antemano (opacity 0 desde el CSS): así el primer cuadro del velo no la crea.
  nodo.hidden = false;

  function detener() {
    clearTimeout(tPico);
    clearTimeout(tEspera);
    tPico = 0;
    tEspera = 0;
    if (anim) {
      anim.onfinish = null;
      anim.oncancel = null;
      anim.cancel();
      anim = null;
    }
    corriendo = false;
    picoPasado = false;
    destino = null;
    pendiente = null;
  }

  function terminar() {
    const d = destino;
    const falto = !picoPasado;
    clearTimeout(tPico);
    tPico = 0;
    anim = null;
    corriendo = false;
    picoPasado = false;
    destino = null;
    finEn = ahora();
    if (d && falto) aplicar(d.h, d.h2);
  }

  function empezar(h, h2, color) {
    if (typeof nodo.animate !== 'function') { aplicar(h, h2); return; }
    corriendo = true;
    picoPasado = false;
    destino = { h, h2 };
    fijarVar(nodo, '--velo-h', h);
    fijarVar(nodo, '--velo-color', color || '');
    anim = nodo.animate([
      { opacity: 0, transform: 'scale(1)', easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      { opacity: pico, offset: PICO, easing: 'ease-in' },
      { opacity: 0, transform: 'scale(1.15)' },
    ], { duration: duracion });
    anim.onfinish = terminar;
    anim.oncancel = terminar;
    tPico = setTimeout(() => {
      tPico = 0;
      picoPasado = true;
      if (destino) aplicar(destino.h, destino.h2);
    }, duracion * PICO);
  }

  const colorReciente = () => (ahora() - reinicioEn < MISMO_INSTANTE_MS ? reinicioColor : '');

  // opciones.directo: sin velo (arranque, ausencia). Con "reducir movimiento" o ahorro, siempre directo.
  function cambiar(hue, hue2, opciones = {}) {
    if (claveActual() !== claveVista) leer();
    if (opciones.directo || vista.reducido() || vista.ahorro()) {
      detener();
      aplicar(hue, hue2);
      return;
    }
    const t = ahora();
    ultimoCambio = t;
    const plan = planVelo({ corriendo, picoPasado, finEn }, t, opciones);
    if (plan.accion === 'ahora') aplicar(hue, hue2);
    else if (plan.accion === 'destino') destino = { h: hue, h2: hue2 };
    else if (plan.accion === 'empezar') empezar(hue, hue2, colorReciente());
    else {
      pendiente = { h: hue, h2: hue2, color: colorReciente() };
      if (!tEspera) {
        tEspera = setTimeout(() => {
          tEspera = 0;
          const p = pendiente;
          pendiente = null;
          if (!p) return;
          // Si en la espera se prendió reducir movimiento o el ahorro, va directo, sin velo.
          if (vista.reducido() || vista.ahorro()) aplicar(p.h, p.h2);
          else empezar(p.h, p.h2, p.color);
        }, plan.espera);
      }
    }
  }

  // El próximo velo (el de este mismo instante) usa el color de la moneda de la capa.
  function reinicio(clave) {
    const c = colores[clave];
    if (!c) return;
    reinicioEn = ahora();
    reinicioColor = c;
    if (ahora() - ultimoCambio >= MISMO_INSTANTE_MS) return;
    if (pendiente) pendiente.color = c;
    else if (corriendo && !picoPasado) fijarVar(nodo, '--velo-color', c);
  }

  // Corta el velo y deja puesto el último color pedido, para que nada quede viejo.
  function cancelar() {
    const ult = destino || pendiente;
    detener();
    if (ult) aplicar(ult.h, ult.h2);
  }

  return { cambiar, cancelar, reinicio };
}
