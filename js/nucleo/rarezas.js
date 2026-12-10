// Rarezas: versiones brillantes de las criaturas que quedan para siempre. Azar con semilla del estado.
// La frecuencia la marca una espera en tiempo jugado (estado.rarezaEspera), no el volumen de compras.
import { CANT_CRIATURAS } from './estado.js';
import { azar, azarPonderado } from './azar.js';
import { CRIATURAS } from './criaturas.js';

export const CHANCE_COMPRA = 0.002;      // RITMO: por cada compra, pasada la espera
export const CHANCE_EVENTO = 0.05;       // RITMO: por cada evento atrapado, pasada la espera
export const TOPE_CHANCE = 3;            // ef.rarezaChance nunca multiplica más que esto
export const PRIMERA = 900;              // RITMO: s jugados antes de que pueda salir la primera
export const ESPERA_BASE = 1200;         // RITMO: s jugados entre una rareza y la siguiente...
export const K_ESPERA = 10;              // RITMO: ...que crecen ×(1 + total / K_ESPERA)
export const PISO_ESPERA = 0.8;          // ef.rarezaEsperaMult nunca achica la espera más que esto
export const K_NUEVA = 0.1;              // RITMO: una criatura sin rareza pesa 1 / (1 + K × distintas)
export const ULTIMA_DESDE = 36;          // RITMO: la que completa la colección no sale antes de tener tantas
export const TOPE_CRIATURA = 0.5;        // esa criatura rinde ×(1 + 0,5 × r / (r + 3)): nunca más de ×1,5
export const K_CRIATURA = 3;
export const TOPE_COLECCION = 1;         // la producción rinde ×(1 + total / (total + 24)): nunca más de ×2
export const K_COLECCION = 24;
const MAX_RAREZAS = 1e9;

export function totalRarezas(estado) {
  let n = 0;
  for (const r of estado.rarezas) n += r;
  return n;
}

const decreciente = (n, tope, k) => (n > 0 ? tope * (n / (n + k)) : 0);

// Para "Bonus por colección: +{x} %".
export function bonoColeccion(estado) {
  return Math.round(decreciente(totalRarezas(estado), TOPE_COLECCION, K_COLECCION) * 100);
}

export function esperaRareza(total) {
  return ESPERA_BASE * (1 + total / K_ESPERA);
}

// Multiplicador de la espera entre rarezas, entre PISO_ESPERA y 1.
export function multEspera(ef) {
  const m = ef ? ef.rarezaEsperaMult : 1;
  return Number.isFinite(m) ? Math.min(1, Math.max(PISO_ESPERA, m)) : 1;
}

// Una criatura que se tenga, al azar; -1 si no hay ninguna. Las que todavía no tienen rareza
// pesan menos a medida que la colección avanza, y la última espera a ULTIMA_DESDE: completarla lleva meses.
export function criaturaAlAzar(estado) {
  let distintas = 0;
  for (const r of estado.rarezas) if (r > 0) distintas++;
  const ultima = distintas === CANT_CRIATURAS - 1 && totalRarezas(estado) < ULTIMA_DESDE;
  const nueva = ultima ? 0 : 1 / (1 + K_NUEVA * distintas);
  const tenidas = [];
  const pesos = [];
  estado.criaturas.forEach((c, i) => {
    const p = estado.rarezas[i] > 0 ? 1 : nueva;
    if (c > 0 && p > 0) { tenidas.push(i); pesos.push(p); }
  });
  return tenidas.length > 0 ? tenidas[azarPonderado(estado, pesos)] : -1;
}

// Si ya pasó la espera desde la última rareza. Los guardianes (que llegan después de emerger) no esperan la primera.
export function rarezaLista(estado, primera = PRIMERA) {
  return estado.stats.tiempoJugado >= Math.max(primera, estado.rarezaEspera);
}

export function darRareza(estado, i, origen, sucesos, ef) {
  if (!Number.isInteger(i) || i < 0 || i >= CANT_CRIATURAS || estado.rarezas[i] >= MAX_RAREZAS) return false;
  estado.rarezas[i] += 1;
  estado.stats.rarezas += 1;
  const total = totalRarezas(estado);
  estado.rarezaEspera = estado.stats.tiempoJugado + esperaRareza(total) * multEspera(ef);
  sucesos.push({ tipo: 'rareza', i, nombre: CRIATURAS[i].nombre, origen, total });
  return true;
}

// Revisa una tanda de sucesos y devuelve los de rareza nuevos (la fachada los suma a la tanda).
export function rarezasDeSucesos(estado, lista, ef) {
  const nuevos = [];
  const mult = Math.min(Math.max(0, ef.rarezaChance), TOPE_CHANCE);
  for (const s of lista) {
    if (!rarezaLista(estado)) break;
    let chance = 0;
    if (s.tipo === 'compra') chance = CHANCE_COMPRA;
    else if (s.tipo === 'evento-fin' && s.atrapado === true) chance = CHANCE_EVENTO;
    if (chance > 0 && azar(estado) < chance * mult) {
      const i = criaturaAlAzar(estado);
      if (i >= 0) darRareza(estado, i, s.tipo === 'compra' ? 'compra' : 'evento', nuevos, ef);
    }
  }
  return nuevos;
}

export function aplicarRarezas(ef, estado) {
  estado.rarezas.forEach((r, i) => {
    if (r > 0) ef.prodMultCriatura[i] = ef.prodMultCriatura[i].mult(1 + decreciente(r, TOPE_CRIATURA, K_CRIATURA));
  });
  const total = totalRarezas(estado);
  if (total > 0) ef.prodMult = ef.prodMult.mult(1 + decreciente(total, TOPE_COLECCION, K_COLECCION));
}
