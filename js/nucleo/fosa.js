// Capa 3: tocar fondo, presión (reglas más duras que rinden más) y el leviatán (sin techo).
import { D } from './num.js';
import { TAM_ARRECIFE } from './estado.js';
import { formatear } from './formato.js';
import { reiniciarPartida } from './emerger.js';
import { TIENDA_CONSERVADA, reiniciarCapa1 } from './abismo.js';

export const DESCENSOS_FOSA = 5;
export const ECOS_FOSA = D.de(1e5);
// Fragmentos = FRAG_BASE × (ecos del ciclo / ECOS_FOSA)^FRAG_EXP.
const FRAG_BASE = 5;
const FRAG_EXP = 0.5;
// Presión P: producción ^(PRES_EXP^P), costos × PRES_COSTO^P; meta: zona PRES_ZONA + PRES_PASO × P.
const PRES_EXP = 0.98;
const PRES_COSTO = 3;
const PRES_ZONA = 30;
const PRES_PASO = 6;
const PRES_FRAG = 1.5;        // fragmentos × PRES_FRAG por cada presión superada
export const PRESION_MAX = 1e6;
// Leviatán: costo LEV_BASE × LEV_RAZON^nivel; producción × LEV_PROD^nivel; un hito cada 10 niveles.
const LEV_BASE = D.de(5);
const LEV_RAZON = 1.3;
const LEV_PROD = 1.5;
export const LEVIATAN_MAX = 1e7;

export const HITOS_LEVIATAN = Object.freeze([
  { nivel: 10, clave: 'dorado', texto: 'Aparece el pez dorado, que da ecos.' },
  { nivel: 20, clave: 'auto-descender', texto: 'Descender automático.' },
  { nivel: 30, clave: 'offline', texto: '+8 h de tope mientras no estás.' },
  { nivel: 40, clave: 'eventos', texto: 'Eventos ×2 más seguidos.' },
]);
const HITO_EXTRA = 'Fragmentos ×2.';

export function fosaDesbloqueada(estado) {
  return estado.fondos > 0 || Object.hasOwn(estado.desbloqueos, 'fosa');
}

export const hitoLeviatan = (estado, clave) => {
  const h = HITOS_LEVIATAN.find((x) => x.clave === clave);
  return Boolean(h) && estado.leviatan >= h.nivel;
};

export function requisitoFosa(estado) {
  const d = Math.min(1, estado.descensosCiclo / DESCENSOS_FOSA);
  const e = Math.min(1, estado.ecosCiclo.sumar(1).log10() / ECOS_FOSA.sumar(1).log10());
  const n = estado.ajustes.notacion;
  return {
    cumple: estado.descensosCiclo >= DESCENSOS_FOSA && estado.ecosCiclo.mayorIg(ECOS_FOSA),
    progreso: (d + e) / 2,
    texto: `Descendé ${DESCENSOS_FOSA} veces (${Math.min(estado.descensosCiclo, DESCENSOS_FOSA)}) y juntá ${formatear(ECOS_FOSA, n)} ecos en este ciclo (${formatear(estado.ecosCiclo, n)}).`,
  };
}

export function gananciaFragmentos(estado, ef) {
  if (!requisitoFosa(estado).cumple) return D.CERO;
  return estado.ecosCiclo.div(ECOS_FOSA).pot(FRAG_EXP).mult(FRAG_BASE).mult(ef.fragmentosMult).piso();
}

export function tocarFondo(estado, ef, sucesos) {
  if (estado.desafio !== null) return { ok: false, motivo: 'Estás en un desafío: abandonalo o superalo primero.' };
  const ganancia = gananciaFragmentos(estado, ef);
  if (ganancia.esCero()) return { ok: false, motivo: 'Todavía no: seguí descendiendo.' };
  estado.fragmentos = estado.fragmentos.sumar(ganancia);
  estado.fondos += 1;
  estado.stats.fondos += 1;
  estado.ecos = D.CERO;
  estado.ecosCiclo = D.CERO;
  estado.descensosCiclo = 0;
  const abismo = {};
  for (const id of TIENDA_CONSERVADA) if (Object.hasOwn(estado.abismo, id)) abismo[id] = estado.abismo[id];
  estado.abismo = abismo;
  estado.arrecife = { celdas: new Array(TAM_ARRECIFE).fill(null), inventario: {} };
  reiniciarCapa1(estado);
  reiniciarPartida(estado, sucesos);
  sucesos.push({ tipo: 'fondo', ganancia });
  return { ok: true, ganancia };
}

// Presión
export const metaPresion = (p) => PRES_ZONA + PRES_PASO * p;
export const maxElegible = (estado) => Math.min(PRESION_MAX, estado.presion.maxima + 1);

export function fijarPresion(estado, p) {
  if (!fosaDesbloqueada(estado)) return { ok: false, motivo: 'Todavía no se puede.' };
  if (!Number.isInteger(p) || p < 0 || p > maxElegible(estado)) return { ok: false, motivo: 'Esa presión no se puede elegir.' };
  estado.presion.elegida = p;
  return { ok: true };
}

// Si se llegó a la meta con la presión actual, se destraba la siguiente. Devuelve la nueva máxima o 0.
export function revisarPresion(estado) {
  const p = estado.presion.actual;
  if (p < 1 || p <= estado.presion.maxima || estado.desafio !== null) return 0;
  if (estado.zona < metaPresion(p)) return 0;
  estado.presion.maxima = p;
  return p;
}

export function aplicarPresion(reglas, estado) {
  const p = estado.presion.actual;
  if (p < 1) return;
  reglas.expProduccion *= PRES_EXP ** p;
  reglas.multCosto *= Math.min(1e300, PRES_COSTO ** p);
}

export function textoPresion(p) {
  if (p < 1) return { efecto: 'Sin cambios.', recompensa: 'Nada extra.' };
  return {
    efecto: `Producción ^${formatear(PRES_EXP ** p)} y costos ×${formatear(Math.min(1e300, PRES_COSTO ** p))}.`,
    recompensa: `Llegá a la zona ${metaPresion(p) + 1} para destrabar la presión ${p + 1}: fragmentos ×${formatear(PRES_FRAG)} por cada presión superada.`,
  };
}

// Leviatán
export const costoLeviatan = (n) => LEV_BASE.mult(D.de(LEV_RAZON).pot(n)).piso();

function costoNiveles(n, k) {
  return costoLeviatan(n).mult(D.de(LEV_RAZON).pot(k).restar(1).div(LEV_RAZON - 1));
}

export function alimentarLeviatan(estado, todo, sucesos) {
  const n = estado.leviatan;
  if (!fosaDesbloqueada(estado) || n >= LEVIATAN_MAX) return { ok: false, niveles: 0 };
  let k = 1;
  if (todo) {
    const x = estado.fragmentos.mult(LEV_RAZON - 1).div(costoLeviatan(n)).sumar(1);
    k = Math.max(1, Math.min(LEVIATAN_MAX - n, Math.floor(x.log10() / Math.log10(LEV_RAZON))));
    while (k > 1 && costoNiveles(n, k).mayor(estado.fragmentos)) k--;
  }
  const costo = costoNiveles(n, k);
  if (estado.fragmentos.menor(costo)) return { ok: false, niveles: 0 };
  estado.fragmentos = estado.fragmentos.restar(costo);
  estado.leviatan = n + k;
  sucesos.push({ tipo: 'leviatan', nivel: estado.leviatan });
  return { ok: true, niveles: k };
}

export function proximoHitoLeviatan(n) {
  const h = HITOS_LEVIATAN.find((x) => x.nivel > n);
  if (h) return { nivel: h.nivel, texto: h.texto };
  const sig = (Math.floor(n / 10) + 1) * 10;
  return sig > LEVIATAN_MAX ? null : { nivel: sig, texto: HITO_EXTRA };
}

export function aplicarFosa(ef, estado) {
  const n = estado.leviatan;
  if (n > 0) ef.prodMult = ef.prodMult.mult(D.de(LEV_PROD).pot(n));
  const ultimo = HITOS_LEVIATAN[HITOS_LEVIATAN.length - 1].nivel;
  const extras = n > ultimo ? Math.floor(n / 10) - ultimo / 10 : 0;
  let frag = D.de(PRES_FRAG).pot(estado.presion.maxima);
  if (extras > 0) frag = frag.mult(D.de(2).pot(extras));
  ef.fragmentosMult = ef.fragmentosMult.mult(frag);
  if (hitoLeviatan(estado, 'offline')) ef.topeOfflineHoras += 8;
  if (hitoLeviatan(estado, 'eventos')) ef.eventoFrecuencia *= 2;
  // Los fragmentos sin gastar empujan la producción y los ecos.
  if (!estado.fragmentos.esCero()) {
    const f = estado.fragmentos.sumar(1);
    ef.prodMult = ef.prodMult.mult(f.pot(0.3));
    ef.ecosMult = ef.ecosMult.mult(f.pot(0.2));
  }
}

export function infoLeviatan(estado, fmt) {
  const n = estado.leviatan;
  const costo = costoLeviatan(n);
  return {
    nivel: n, costo, asequible: fosaDesbloqueada(estado) && n < LEVIATAN_MAX && estado.fragmentos.mayorIg(costo),
    bono: `Producción ×${fmt(D.de(LEV_PROD).pot(n))}`,
    proximoHito: proximoHitoLeviatan(n),
  };
}
