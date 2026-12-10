// Criaturas de ambiente: nadan en 2 o 3 capas de parallax y se apartan del toque. Solo calcula posiciones; las dibuja fondo.js.
import { TIPOS_DIBUJO } from '../nucleo/estado.js';

const TAU = Math.PI * 2;
const AMBIENTE = [3, 5, 14];    // por calidad (0 ahorro, 1 media, 2 normal)
const PROPIAS = [4, 8, 40];  // tope de criaturas compradas que nadan
const CAPAS = [0.4, 0.7, 1];    // profundidad de cada capa
const RADIO_TOQUE = 150;

// Azar con semilla propio de la interfaz (no toca el estado de la partida).
export function rng(semilla) {
  let a = semilla >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const tipoValido = (t) => (TIPOS_DIBUJO.includes(t) ? t : 'plancton');

export function crearNadadores() {
  let lista = [];
  let zona = { criatura: 'plancton', semilla: 1 };
  let calidad = 2;
  let cantidades = [];
  let dibujos = [];

  function reconstruir() {
    lista = [];
    const azarA = rng(zona.semilla ^ 0xa3b1e);
    for (let k = 0; k < AMBIENTE[calidad]; k++) {
      lista.push(nuevo(azarA, -1, tipoValido(zona.criatura), k));
    }
    const cuentas = cantidades.map((c) => (c > 0 ? Math.min(5, 1 + Math.floor(Math.log10(c + 1) * 2)) : 0));
    const total = cuentas.reduce((a, b) => a + b, 0);
    const f = total > PROPIAS[calidad] ? PROPIAS[calidad] / total : 1;
    cuentas.forEach((n, i) => {
      const cant = n === 0 ? 0 : Math.max(1, Math.floor(n * f));
      for (let k = 0; k < cant; k++) {
        const azar = rng((zona.semilla + Math.imul(i + 1, 2654435761) + k * 40503) >>> 0);
        lista.push(nuevo(azar, i, tipoValido(dibujos[i]), k));
      }
    });
  }

  function nuevo(azar, i, tipo, k) {
    const capa = CAPAS[(k + (i < 0 ? 0 : i)) % (calidad === 0 ? 2 : 3)];
    return {
      i, tipo, capa,
      alt: (i < 0 ? k : i) % 2 === 1,
      x0: azar(),
      y0: 0.08 + azar() * 0.84,
      vel: (8 + azar() * 16) * capa * (azar() < 0.5 ? -1 : 1),
      fase: azar() * TAU,
      x: -999, y: -999, ox: 0, oy: 0, tx: 0, ty: 0, espera: 0
    };
  }

  function fijarZona(z) {
    zona = { criatura: tipoValido(z && z.criatura), semilla: ((z && z.semilla) >>> 0) || 1 };
    reconstruir();
  }

  function fijarCriaturas(cant, dibs) {
    if (!Array.isArray(cant) || !Array.isArray(dibs)) return;
    cantidades = cant;
    dibujos = dibs;
    reconstruir();
  }

  function fijarCalidad(c) {
    const q = c === 0 || c === 1 ? c : 2;
    if (q === calidad) return;
    calidad = q;
    reconstruir();
  }

  function actualizar(dt, t, w, h) {
    const largo = w + 200;
    const k = Math.min(1, dt * 6);
    for (const n of lista) {
      if (n.espera > 0) n.espera -= dt;
      else { n.tx = 0; n.ty = 0; }
      n.ox += (n.tx - n.ox) * k;
      n.oy += (n.ty - n.oy) * k;
      n.x = ((((n.x0 * largo + n.vel * t) % largo) + largo) % largo) - 100;
      n.y = n.y0 * h + Math.sin(t * 0.6 + n.fase) * 10;
    }
  }

  // Aparta de (x, y) a las criaturas cercanas 30 a 60 px y devuelve cuántas se movieron.
  function reaccionar(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return 0;
    let cuenta = 0;
    for (const n of lista) {
      const dx = n.x + n.ox - x;
      const dy = n.y + n.oy - y;
      const d = Math.hypot(dx, dy);
      if (d > RADIO_TOQUE) continue;
      const dist = 30 + 30 * n.capa * (1 - d / RADIO_TOQUE);
      const m = d || 1;
      n.tx = (dx / m) * dist;
      n.ty = (dy / m) * dist;
      n.espera = 0.8;
      cuenta++;
    }
    return cuenta;
  }

  return {
    fijarZona, fijarCriaturas, fijarCalidad, actualizar, reaccionar,
    get lista() { return lista; }
  };
}
