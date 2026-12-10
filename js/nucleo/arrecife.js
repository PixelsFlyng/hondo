// Arrecife (capa 2): grilla de 5×5 donde los corales rinden según su lugar y sus vecinos.
import { D } from './num.js';
import { ARRECIFE_ANCHO, ARRECIFE_ALTO, TAM_ARRECIFE } from './estado.js';
import { CRIATURAS } from './criaturas.js';
import { nivel } from './emerger.js';

const RAZON_CORAL = 2;
const POTENCIA_ABANICO = 0.5;

function coral(tipo, nombre, descripcion, base, hue) {
  return Object.freeze({ tipo, nombre, descripcion, costoBase: D.de(base), hue });
}

export const CORALES = Object.freeze([
  coral('farol', 'Coral farol', 'Producción +50 %, y 50 % más por cada vecino ocupado (arriba, abajo y a los costados).', 1, 48),
  coral('abanico', 'Abanico', 'No rinde solo: los corales pegados (arriba, abajo y a los costados) rinden 50 % más.', 3, 290),
  coral('ancla', 'Ancla', 'Toque +200 %; en el borde del arrecife, +500 %.', 2, 200),
  coral('perla', 'Coral perla', 'Perlas +20 %, y 30 % más por cada coral farol vecino.', 3, 330),
  coral('estrella', 'Estrella', 'Producción +40 % por cada tipo distinto en su fila y su columna.', 5, 160),
  coral('madre', 'Coral madre', 'Producción +200 % a dos criaturas: cuáles depende de la casilla.', 8, 100),
]);

const POR_TIPO = new Map(CORALES.map((c) => [c.tipo, c]));
export const coralPorTipo = (t) => (typeof t === 'string' ? POR_TIPO.get(t) : undefined);

const fila = (i) => Math.floor(i / ARRECIFE_ANCHO);
const columna = (i) => i % ARRECIFE_ANCHO;
const esBorde = (i) => fila(i) === 0 || columna(i) === 0 || fila(i) === ARRECIFE_ALTO - 1 || columna(i) === ARRECIFE_ANCHO - 1;

// Centro de 3×3; la tienda suma las cruces, el resto de los bordes y las esquinas.
export function celdaHabilitada(estado, i) {
  if (!Number.isInteger(i) || i < 0 || i >= TAM_ARRECIFE) return false;
  const f = fila(i);
  const c = columna(i);
  const bordeF = f === 0 || f === ARRECIFE_ALTO - 1;
  const bordeC = c === 0 || c === ARRECIFE_ANCHO - 1;
  if (!bordeF && !bordeC) return true;
  const n = nivel(estado.abismo, 'celdas');
  if (bordeF && bordeC) return n >= 3;
  if (f === 2 || c === 2) return n >= 1;
  return n >= 2;
}

function vecinos(i) {
  const f = fila(i);
  const c = columna(i);
  const r = [];
  if (f > 0) r.push(i - ARRECIFE_ANCHO);
  if (f < ARRECIFE_ALTO - 1) r.push(i + ARRECIFE_ANCHO);
  if (c > 0) r.push(i - 1);
  if (c < ARRECIFE_ANCHO - 1) r.push(i + 1);
  return r;
}

// Las dos criaturas que potencia un coral madre en la casilla i.
export function parMadre(i) {
  const k = (fila(i) + columna(i)) % 6;
  return [2 * k, 2 * k + 1];
}

const colocadoEn = (estado, i) => (celdaHabilitada(estado, i) ? estado.arrecife.celdas[i] : null);

// Bono de cada casilla: { tipo, efecto: 'prod'|'toque'|'perlas'|'criaturas'|'potencia', suma }.
// Dentro de cada efecto los bonos se suman (×(1 + Σ)): el lugar importa, pero no se dispara.
export function bonosArrecife(estado) {
  const tipoEn = (i) => {
    const t = colocadoEn(estado, i);
    return coralPorTipo(t) ? t : null;
  };
  return estado.arrecife.celdas.map((_, i) => {
    const t = tipoEn(i);
    if (!t) return null;
    const vec = vecinos(i);
    const f = 1 + POTENCIA_ABANICO * vec.filter((v) => tipoEn(v) === 'abanico').length;
    switch (t) {
      case 'farol': return { tipo: t, efecto: 'prod', suma: (0.5 + 0.5 * vec.filter((v) => tipoEn(v) !== null).length) * f };
      case 'ancla': return { tipo: t, efecto: 'toque', suma: (esBorde(i) ? 5 : 2) * f };
      case 'perla': return { tipo: t, efecto: 'perlas', suma: (0.2 + 0.3 * vec.filter((v) => tipoEn(v) === 'farol').length) * f };
      case 'estrella': {
        const tipos = new Set();
        for (let k = 0; k < TAM_ARRECIFE; k++) {
          if (k !== i && (fila(k) === fila(i) || columna(k) === columna(i)) && tipoEn(k)) tipos.add(tipoEn(k));
        }
        return { tipo: t, efecto: 'prod', suma: 0.4 * tipos.size * f };
      }
      case 'madre': return { tipo: t, efecto: 'criaturas', suma: 2 * f, par: parMadre(i) };
      default: return { tipo: t, efecto: 'potencia', suma: POTENCIA_ABANICO };
    }
  });
}

// Totales por efecto: { prod, toque, perlas, criaturas: Map(i → suma) }.
export function totalesArrecife(estado) {
  const tot = { prod: 0, toque: 0, perlas: 0, criaturas: new Map() };
  for (const b of bonosArrecife(estado)) {
    if (!b) continue;
    if (b.efecto === 'criaturas') for (const k of b.par) tot.criaturas.set(k, (tot.criaturas.get(k) || 0) + b.suma);
    else if (b.efecto !== 'potencia') tot[b.efecto] += b.suma;
  }
  return tot;
}

export function aplicarArrecife(ef, estado) {
  const tot = totalesArrecife(estado);
  if (tot.prod > 0) ef.prodMult = ef.prodMult.mult(1 + tot.prod);
  if (tot.toque > 0) ef.toqueMult = ef.toqueMult.mult(1 + tot.toque);
  if (tot.perlas > 0) ef.perlasMult = ef.perlasMult.mult(1 + tot.perlas);
  if (tot.criaturas.size > 0) {
    ef.prodMultCriatura = ef.prodMultCriatura.slice();
    for (const [k, suma] of tot.criaturas) ef.prodMultCriatura[k] = ef.prodMultCriatura[k].mult(1 + suma);
  }
}

function colocados(estado, tipo) {
  let n = 0;
  for (const c of estado.arrecife.celdas) if (c === tipo) n++;
  return n;
}

export function costoCoral(estado, tipo) {
  const c = POR_TIPO.get(tipo);
  const total = nivel(estado.arrecife.inventario, tipo) + colocados(estado, tipo);
  return c.costoBase.mult(D.de(RAZON_CORAL).pot(total)).piso();
}

export function comprarCoral(estado, tipo) {
  if (!coralPorTipo(tipo)) return { ok: false, motivo: 'Ese coral no existe.' };
  const costo = costoCoral(estado, tipo);
  if (estado.ecos.menor(costo)) return { ok: false, motivo: 'No te alcanzan los ecos.' };
  const inv = estado.arrecife.inventario;
  if (nivel(inv, tipo) >= 1e9) return { ok: false, motivo: 'Ya no entran más.' };
  estado.ecos = estado.ecos.restar(costo);
  inv[tipo] = nivel(inv, tipo) + 1;
  return { ok: true };
}

// tipo null devuelve el coral de la casilla al inventario; si había otro, se cambian.
export function colocarCoral(estado, indice, tipo) {
  if (!celdaHabilitada(estado, indice)) return { ok: false, motivo: 'Esa casilla todavía no se puede usar.' };
  const celdas = estado.arrecife.celdas;
  const inv = estado.arrecife.inventario;
  const antes = celdas[indice];
  if (tipo === null) {
    if (antes === null) return { ok: true };
    celdas[indice] = null;
    if (coralPorTipo(antes)) inv[antes] = nivel(inv, antes) + 1;
    return { ok: true };
  }
  if (!coralPorTipo(tipo)) return { ok: false, motivo: 'Ese coral no existe.' };
  if (antes === tipo) return { ok: true };
  if (nivel(inv, tipo) < 1) return { ok: false, motivo: 'No te quedan corales de ese tipo.' };
  inv[tipo] = nivel(inv, tipo) - 1;
  if (inv[tipo] === 0) delete inv[tipo];
  if (antes !== null && coralPorTipo(antes)) inv[antes] = nivel(inv, antes) + 1;
  celdas[indice] = tipo;
  return { ok: true };
}

const NOMBRE_EFECTO = { prod: 'Producción', toque: 'Toque', perlas: 'Perlas' };

export function infoArrecife(estado, estadoPestana, fmt) {
  const bonos = bonosArrecife(estado);
  const celdas = estado.arrecife.celdas.map((t, i) => {
    const b = bonos[i];
    return {
      indice: i, tipo: celdaHabilitada(estado, i) ? t : null, habilitada: celdaHabilitada(estado, i),
      bono: b ? `+${fmt(Math.round(b.suma * 100))} %` : null,
    };
  });
  const tipos = CORALES.map((c) => {
    const costo = costoCoral(estado, c.tipo);
    return {
      tipo: c.tipo, nombre: c.nombre, descripcion: c.descripcion, costo,
      asequible: estado.ecos.mayorIg(costo),
      libres: nivel(estado.arrecife.inventario, c.tipo), colocados: colocados(estado, c.tipo), hue: c.hue,
    };
  });
  const tot = totalesArrecife(estado);
  const partes = Object.keys(NOMBRE_EFECTO).filter((k) => tot[k] > 0).map((k) => `${NOMBRE_EFECTO[k]} ×${fmt(1 + tot[k])}`);
  for (const [k, suma] of tot.criaturas) partes.push(`${CRIATURAS[k].nombre} ×${fmt(1 + suma)}`);
  return {
    estado: estadoPestana, ancho: ARRECIFE_ANCHO, alto: ARRECIFE_ALTO, celdas, tipos,
    resumen: partes.length ? partes.join(' · ') : 'Colocá corales en el arrecife para que rindan.',
  };
}
