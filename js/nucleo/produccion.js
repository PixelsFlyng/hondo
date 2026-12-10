// Producción, toque, combo, potenciadores y suma de luz.
import { D } from './num.js';
import { MAX_POTENCIADORES, TIPOS_POTENCIADOR } from './estado.js';
import { CRIATURAS, multHitosD } from './criaturas.js';

// Bono por zona alcanzada: BONO_ZONA^√zona (crece como la luz, sin dispararse).
export const BONO_ZONA = 1.5;
export const DECAE_COMBO = 10;           // niveles por segundo
const MAX_MULT_POT = 1e6;
const MAX_RESTANTE_POT = 86400;

export function multZona(estado) {
  return estado.zona > 0 ? D.de(BONO_ZONA).pot(Math.sqrt(estado.zona)) : D.UNO;
}

export function multPotenciador(estado, tipo) {
  let m = 1;
  for (const p of estado.potenciadores) if (p.tipo === tipo && p.restante > 0) m *= p.mult;
  return m;
}

function factorComun(estado, ef, conPot) {
  const f = ef.prodMult.mult(multZona(estado));
  return conPot ? f.mult(multPotenciador(estado, 'prod')) : f;
}

// Sinergias: la criatura i rinde ×(1 + porUnidad × cantidad de `de`) por cada una que la tiene como `a`.
export function multSinergia(estado, i, ef) {
  let m = 1;
  for (const s of ef.sinergias) {
    if (s.a === i) m *= 1 + s.porUnidad * (estado.criaturas[s.de] || 0);
  }
  return m;
}

function prodDe(estado, i, cantidad, ef, reglas, comun) {
  if (cantidad <= 0) return D.CERO;
  const c = CRIATURAS[i];
  const p = c.prodBase.mult(cantidad).mult(multHitosD(cantidad, ef, reglas)).mult(ef.prodMultCriatura[i])
    .mult(comun).mult(multSinergia(estado, i, ef));
  return reglas.expProduccion !== 1 ? p.pot(reglas.expProduccion) : p;
}

export function prodCriatura(estado, i, ef, reglas) {
  return prodDe(estado, i, estado.criaturas[i], ef, reglas, factorComun(estado, ef, true));
}

// conPot = false: sin el potenciador 'prod' (para repartir el offline).
export function prodPorSegundo(estado, ef, reglas, conPot = true) {
  const comun = factorComun(estado, ef, conPot);
  let total = D.CERO;
  for (let i = 0; i < CRIATURAS.length; i++) {
    total = total.sumar(prodDe(estado, i, estado.criaturas[i], ef, reglas, comun));
  }
  return total;
}

// Lo que produce una unidad hoy (con 0 unidades, lo que produciría la primera).
export function prodUnidad(estado, i, ef, reglas) {
  const c = estado.criaturas[i];
  const comun = factorComun(estado, ef, true);
  return c > 0 ? prodDe(estado, i, c, ef, reglas, comun).div(c) : prodDe(estado, i, 1, ef, reglas, comun);
}

// Lo que suma comprar una más (incluye el salto de un hito).
export function prodMarginal(estado, i, ef, reglas) {
  const c = estado.criaturas[i];
  const comun = factorComun(estado, ef, true);
  return prodDe(estado, i, c + 1, ef, reglas, comun).restar(prodDe(estado, i, c, ef, reglas, comun));
}

export function multCombo(estado, ef, reglas) {
  if (!reglas.comboActivo) return 1;
  return 1 + Math.min(estado.combo, ef.comboMax) * ef.comboMultPorNivel;
}

export function valorToque(estado, ef, reglas, conCombo = true) {
  if (!reglas.toqueDaLuz) return D.CERO;
  const base = prodPorSegundo(estado, ef, reglas).mult(ef.toqueFraccionProd).sumar(1);
  const combo = conCombo ? multCombo(estado, ef, reglas) : 1;
  return base.mult(ef.toqueMult).mult(combo * multPotenciador(estado, 'toque'));
}

export function sumarLuz(estado, cantidad) {
  const c = D.de(cantidad);
  if (c.esCero()) return;
  estado.luz = estado.luz.sumar(c);
  estado.luzPartida = estado.luzPartida.sumar(c);
  estado.stats.luzTotal = estado.stats.luzTotal.sumar(c);
}

// Uno del mismo tipo renueva (el mayor mult y el mayor restante). Devuelve la duración aplicada.
export function agregarPotenciador(estado, tipo, mult, duracion, ef) {
  if (!TIPOS_POTENCIADOR.includes(tipo)) return 0;
  const m = Math.min(MAX_MULT_POT, Math.max(1, mult));
  const r = Math.min(MAX_RESTANTE_POT, Math.max(0, duracion * ef.potenciadorDuracion));
  const lista = estado.potenciadores;
  const p = lista.find((x) => x.tipo === tipo);
  if (p) {
    p.mult = Math.max(p.mult, m);
    p.restante = Math.max(p.restante, r);
  } else {
    if (lista.length >= MAX_POTENCIADORES) {
      let menor = 0;
      for (let k = 1; k < lista.length; k++) if (lista[k].restante < lista[menor].restante) menor = k;
      lista.splice(menor, 1);
    }
    lista.push({ tipo, mult: m, restante: r });
  }
  return r;
}

export function gastarPotenciadores(estado, dt) {
  for (const p of estado.potenciadores) p.restante = Math.max(0, p.restante - dt);
  estado.potenciadores = estado.potenciadores.filter((p) => p.restante > 0);
}
