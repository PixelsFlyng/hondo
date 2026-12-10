// Criaturas de luz: datos, costos, compra e hitos de cantidad.
import { D } from './num.js';
import { CANT_CRIATURAS, CANTIDADES_COMPRA } from './estado.js';
import { formatearMetros } from './formato.js';
import { prodCriatura, prodMarginal, prodPorSegundo, prodUnidad } from './produccion.js';
import { metrosDeZona } from './zonas.js';

export const RAZON_BASE = 1.15;
export const RAZON_MIN = 1.03;
export const MAX_CANTIDAD = 1e9;
export const MAX_COMPRA = 1e6;
const HITOS_FIJOS = [10, 25, 50, 100, 150, 200];

function criatura(id, nombre, descripcion, dibujo, hue, costoBase, prodBase, zonaDesbloqueo) {
  return Object.freeze({
    id, nombre, descripcion, dibujo, hue,
    costoBase: D.de(costoBase), prodBase: D.de(prodBase), zonaDesbloqueo,
  });
}

// Cada una cuesta unas 14 veces la anterior y produce unas 9 veces más; ritmo medido en proceso/notas/M2.md.
// (id, nombre, descripción, dibujo, hue, costoBase, prodBase, zonaDesbloqueo)
export const CRIATURAS = Object.freeze([
  criatura('plancton', 'Plancton chispa', 'Motas que se encienden cuando las rozás.', 'plancton', 185, 10, 0.5, 0),
  criatura('camaron', 'Camarón farol', 'Escupe una nube de luz para despistar.', 'pez', 20, 140, 4.5, 0),
  criatura('medusa', 'Medusa lunar', 'Late despacio, como un corazón de vidrio.', 'medusa', 205, 2e3, 41, 0),
  criatura('linterna', 'Pez linterna', 'Lleva su propia lámpara colgando.', 'pez', 55, 2.7e4, 360, 1),
  criatura('calamar-vidrio', 'Calamar de vidrio', 'Tan transparente que solo se le ve el brillo.', 'calamar', 170, 3.8e5, 3.3e3, 2),
  criatura('sifonoforo', 'Sifonóforo', 'Una colonia larguísima que brilla en cadena.', 'sifonoforo', 280, 5.4e6, 3e4, 3),
  criatura('pez-vibora', 'Pez víbora', 'Colmillos de aguja y puntos de luz en la panza.', 'anguila', 120, 7.5e7, 2.7e5, 4),
  criatura('pulpo-dumbo', 'Pulpo dumbo', 'Nada aleteando con dos orejas redondas.', 'calamar', 330, 1.1e9, 2.4e6, 6),
  criatura('rape', 'Rape abisal', 'Pesca con una caña que se prende sola.', 'rape', 40, 1.5e10, 2.2e7, 8),
  criatura('tiburon-duende', 'Tiburón duende', 'Viejo, rosado y paciente.', 'pez', 350, 2.1e11, 1.9e8, 11),
  criatura('ctenoforo', 'Ctenóforo', 'Peines de luz que corren como un arcoíris.', 'ctenoforo', 255, 2.9e12, 1.7e9, 14),
  criatura('calamar-colosal', 'Calamar colosal', 'Un ojo del tamaño de una pelota mirando el fondo.', 'calamar', 300, 4e13, 1.6e10, 18),
]);

// Una sinergia por criatura como `de` (y cada una es `a` de otra): la activa la mejora `mejora`.
// Viven acá y no en mejoras-datos.js para que criaturas.js no la importe (sería un import circular).
export const SINERGIAS = Object.freeze(CRIATURAS.map((c, de) => Object.freeze({
  de,
  a: (de + 1) % CANT_CRIATURAS,
  porUnidad: de < 6 ? 0.01 : 0.02,       // RITMO
  mejora: `lazo-${c.id}`,
})));

// Con estado, las criaturas que todavía no aparecieron salen como "???".
export function textoSinergia(s, estado = null) {
  const nombre = (i) => (estado === null || criaturaDesbloqueada(estado, i) ? CRIATURAS[i].nombre : '???');
  return `Cada ${nombre(s.de)} suma ${Math.round(s.porUnidad * 100)} % a ${nombre(s.a)}`;
}

const esIndice = (i) => Number.isInteger(i) && i >= 0 && i < CANT_CRIATURAS;

export function razonCosto(ef, reglas) {
  return Math.max(RAZON_MIN, RAZON_BASE + reglas.razonCostoExtra - ef.razonCostoMenos);
}

export function criaturaDesbloqueada(estado, i) {
  if (!esIndice(i)) return false;
  return estado.criaturas[i] > 0 || estado.zona >= CRIATURAS[i].zonaDesbloqueo;
}

function tiposConCantidad(estado) {
  let n = 0;
  for (const c of estado.criaturas) if (c > 0) n++;
  return n;
}

export function bloqueadaPorReglas(estado, i, reglas) {
  return reglas.maxTipos > 0 && estado.criaturas[i] === 0 && tiposConCantidad(estado) >= reglas.maxTipos;
}

function puedeComprar(estado, i, reglas) {
  return criaturaDesbloqueada(estado, i) && !bloqueadaPorReglas(estado, i, reglas);
}

// Costo de la próxima unidad (con todos los multiplicadores).
function costoUno(estado, i, ef, reglas) {
  const r = razonCosto(ef, reglas);
  const mult = Math.max(ef.costoMult * reglas.multCosto, 1e-9);
  return CRIATURAS[i].costoBase.mult(D.de(r).pot(estado.criaturas[i])).mult(mult);
}

// Costo de las próximas n: serie geométrica costoUno × (r^n − 1) / (r − 1).
export function costoCriatura(estado, i, n, ef, reglas) {
  if (!esIndice(i) || !Number.isFinite(n) || n < 1) return D.CERO;
  const r = razonCosto(ef, reglas);
  const serie = D.de(r).pot(Math.floor(n)).restar(1).div(r - 1);
  return costoUno(estado, i, ef, reglas).mult(serie);
}

export function maxAsequible(estado, i, ef, reglas) {
  if (!esIndice(i) || !puedeComprar(estado, i, reglas)) return 0;
  const tope = Math.min(MAX_COMPRA, MAX_CANTIDAD - estado.criaturas[i]);
  if (tope < 1) return 0;
  const uno = costoUno(estado, i, ef, reglas);
  if (estado.luz.menor(uno)) return 0;
  const r = razonCosto(ef, reglas);
  const x = estado.luz.mult(r - 1).div(uno).sumar(1);
  let n = Math.min(tope, Math.max(1, Math.floor(x.log10() / Math.log10(r))));
  // Corrige el redondeo de los logaritmos.
  for (let k = 0; k < 3 && n > 1 && costoCriatura(estado, i, n, ef, reglas).mayor(estado.luz); k++) n--;
  for (let k = 0; k < 3 && n < tope && costoCriatura(estado, i, n + 1, ef, reglas).menorIg(estado.luz); k++) n++;
  return costoCriatura(estado, i, n, ef, reglas).mayor(estado.luz) ? 0 : n;
}

export function cantidadCompra(estado, i, modo, ef, reglas) {
  if (!esIndice(i)) return 0;
  const tope = Math.max(0, MAX_CANTIDAD - estado.criaturas[i]);
  if (modo === 'max') return Math.min(tope, Math.max(1, maxAsequible(estado, i, ef, reglas)));
  const n = CANTIDADES_COMPRA.includes(modo) ? modo : 1;
  return Math.min(tope, n);
}

function cantHitos(cantidad) {
  if (cantidad < 10) return 0;
  if (cantidad < 200) return HITOS_FIJOS.filter((h) => cantidad >= h).length;
  return HITOS_FIJOS.length + Math.floor((cantidad - 200) / 100);
}

export function proximoHito(cantidad) {
  const c = Math.max(0, Math.floor(cantidad));
  const h = c < 200 ? HITOS_FIJOS.find((x) => x > c) : (Math.floor(c / 100) + 1) * 100;
  return h > MAX_CANTIDAD ? null : h;
}

// El hito más alto ya alcanzado (0 si ninguno).
function hitoAlcanzado(cantidad) {
  if (cantidad >= 200) return Math.floor(cantidad / 100) * 100;
  let h = 0;
  for (const x of HITOS_FIJOS) if (cantidad >= x) h = x;
  return h;
}

export function multHitosD(cantidad, ef, reglas) {
  if (!reglas.hitosActivos) return D.UNO;
  const k = cantHitos(cantidad);
  return k === 0 ? D.UNO : D.de(ef.hitoMult).pot(k);
}

export function multHitos(cantidad, ef, reglas) {
  return multHitosD(cantidad, ef, reglas).aNumero();
}

export function comprarCriatura(estado, i, modo, ef, reglas, sucesos) {
  if (!esIndice(i)) return { ok: false, compradas: 0, motivo: 'Esa criatura no existe.' };
  return comprarCantidad(estado, i, cantidadCompra(estado, i, modo, ef, reglas), ef, reglas, sucesos);
}

// Compra exactamente n (la usan comprarCriatura y la autocompra).
export function comprarCantidad(estado, i, n, ef, reglas, sucesos) {
  if (!esIndice(i)) return { ok: false, compradas: 0, motivo: 'Esa criatura no existe.' };
  if (!criaturaDesbloqueada(estado, i)) return { ok: false, compradas: 0, motivo: 'Todavía no apareció.' };
  if (bloqueadaPorReglas(estado, i, reglas)) {
    return { ok: false, compradas: 0, motivo: 'Este desafío no deja sumar otro tipo.' };
  }
  if (!Number.isInteger(n) || n < 1 || n > MAX_CANTIDAD - estado.criaturas[i]) {
    return { ok: false, compradas: 0, motivo: 'Ya no entran más.' };
  }
  const costo = costoCriatura(estado, i, n, ef, reglas);
  if (estado.luz.menor(costo)) return { ok: false, compradas: 0, motivo: 'No te alcanza la luz.' };
  const antes = estado.criaturas[i];
  estado.luz = estado.luz.restar(costo);
  estado.criaturas[i] = antes + n;
  estado.stats.compras += n;
  sucesos.push({ tipo: 'compra', i, cantidad: n });
  // Un solo suceso por compra con el hito más alto cruzado y el multiplicador que sumó.
  const cruzados = cantHitos(antes + n) - cantHitos(antes);
  if (cruzados > 0 && reglas.hitosActivos) {
    sucesos.push({ tipo: 'hito', i, cantidad: hitoAlcanzado(antes + n), mult: D.de(ef.hitoMult).pot(cruzados).aNumero() });
  }
  return { ok: true, compradas: n };
}

// La criatura que más producción suma por luz gastada; -1 si no hay.
// soloAsequibles = false: la más rendidora aunque todavía no alcance la luz.
export function mejorCompra(estado, ef, reglas, soloAsequibles = true) {
  let mejor = -1;
  let mejorRel = null;
  for (let i = 0; i < CRIATURAS.length; i++) {
    if (!puedeComprar(estado, i, reglas)) continue;
    const costo = costoCriatura(estado, i, 1, ef, reglas);
    if (costo.esCero() || (soloAsequibles && estado.luz.menor(costo))) continue;
    const rel = prodMarginal(estado, i, ef, reglas).div(costo);
    if (mejorRel === null || rel.mayor(mejorRel)) {
      mejor = i;
      mejorRel = rel;
    }
  }
  return mejor;
}

// Segundos hasta juntar `costo` al ritmo `prod` (D): 0 si ya alcanza, null sin producción.
export function tiempoHasta(estado, costo, prod) {
  if (estado.luz.mayorIg(costo)) return 0;
  if (prod.esCero()) return null;
  return Math.min(1e15, costo.restar(estado.luz).div(prod).aNumero());
}

export function infoCriatura(estado, i, ef, reglas) {
  if (!esIndice(i)) return null;
  const c = CRIATURAS[i];
  const cantidad = estado.criaturas[i];
  const visible = criaturaDesbloqueada(estado, i);
  let est = 'visible';
  if (!visible) {
    const proxima = estado.criaturas.findIndex((_, k) => !criaturaDesbloqueada(estado, k));
    est = proxima === i ? 'bloqueada' : 'oculta';
  }
  const porReglas = bloqueadaPorReglas(estado, i, reglas);
  const compra = cantidadCompra(estado, i, estado.ajustes.compraCantidad, ef, reglas);
  const costo = costoCriatura(estado, i, Math.max(1, compra), ef, reglas);
  const prodTotal = prodCriatura(estado, i, ef, reglas);
  const total = prodPorSegundo(estado, ef, reglas);
  const pista = est === 'bloqueada'
    ? `Aparece a los ${formatearMetros(metrosDeZona(c.zonaDesbloqueo), estado.ajustes.notacion)}`
    : '';
  return {
    i, id: c.id, nombre: c.nombre, descripcion: c.descripcion, dibujo: c.dibujo, hue: c.hue,
    estado: est, pista, cantidad, compra, costo,
    asequible: visible && !porReglas && compra >= 1 && estado.luz.mayorIg(costo),
    prodUnidad: prodUnidad(estado, i, ef, reglas),
    prodTotal,
    porcentaje: total.esCero() ? 0 : Math.min(1, prodTotal.div(total).aNumero()),
    proximoHito: proximoHito(cantidad),
    multHitos: multHitos(cantidad, ef, reglas),
    bloqueadaPorReglas: porReglas,
    tiempo: tiempoHasta(estado, costo, total),
    rinde: ef.marcarMejor === true && visible && mejorCompra(estado, ef, reglas, false) === i,
    rarezas: estado.rarezas[i] || 0,
    sinergias: !visible ? [] : SINERGIAS.filter((s) => s.de === i || s.a === i)
      .map((s) => ({ texto: textoSinergia(s, estado), activa: estado.mejoras.includes(s.mejora) })),
  };
}
