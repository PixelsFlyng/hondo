// Mejoras de partida: compra, automatización, efectos e info para la interfaz.
import { SINERGIAS, criaturaDesbloqueada, tiempoHasta } from './criaturas.js';
import { prodPorSegundo } from './produccion.js';
import { MEJORAS, MEJORA_POR_ID } from './mejoras-datos.js';

export const COMPRAS_PARA_MEJORAS = 1000;    // RITMO: compras de criaturas (de siempre) para ver la tienda
const MAX_AUTO = 10;

export function mejorasDesbloqueadas(estado) {
  return estado.stats.compras >= COMPRAS_PARA_MEJORAS || estado.mejoras.length > 0;
}

export function estadoMejora(estado, m) {
  if (estado.mejoras.includes(m.id)) return 'comprada';
  return m.condicion(estado) ? 'disponible' : 'bloqueada';
}

function comprar(estado, m, sucesos, auto) {
  estado.luz = estado.luz.restar(m.costo);
  estado.mejoras.push(m.id);
  sucesos.push({ tipo: 'mejora', id: m.id, nombre: m.nombre, auto });
}

export function comprarMejora(estado, id, ef, reglas, sucesos) {
  const m = typeof id === 'string' ? MEJORA_POR_ID.get(id) : undefined;
  if (!m) return { ok: false, motivo: 'Esa mejora no existe.' };
  if (!reglas.mejorasActivas) return { ok: false, motivo: 'Este desafío no deja comprar mejoras.' };
  const est = estadoMejora(estado, m);
  if (est === 'comprada') return { ok: false, motivo: 'Ya la tenés.' };
  if (est === 'bloqueada' || !mejorasDesbloqueadas(estado)) return { ok: false, motivo: 'Todavía no está a la vista.' };
  if (estado.luz.menor(m.costo)) return { ok: false, motivo: 'No te alcanza la luz.' };
  comprar(estado, m, sucesos, false);
  return { ok: true };
}

// Compra sola la más barata que alcance, hasta MAX_AUTO por llamada. Devuelve cuántas compró.
export function autoMejoras(estado, ef, reglas, sucesos) {
  if (!ef.autoMejoras || !estado.autos.mejoras || !reglas.autosActivos || !reglas.mejorasActivas) return 0;
  if (!mejorasDesbloqueadas(estado)) return 0;
  let n = 0;
  while (n < MAX_AUTO) {
    let elegida = null;
    for (const m of MEJORAS) {
      if (estado.luz.menor(m.costo) || (elegida !== null && m.costo.mayorIg(elegida.costo))) continue;
      if (estadoMejora(estado, m) === 'disponible') elegida = m;
    }
    if (elegida === null) break;
    comprar(estado, elegida, sucesos, true);
    n++;
  }
  return n;
}

// Aplica las compradas y carga ef.sinergias con las activas (la fachada la llama si reglas.mejorasActivas).
export function aplicarMejoras(ef, estado) {
  const compradas = new Set(estado.mejoras);
  for (const id of compradas) MEJORA_POR_ID.get(id)?.aplicar(ef, estado);
  for (const s of SINERGIAS) {
    if (compradas.has(s.mejora)) ef.sinergias.push({ de: s.de, a: s.a, porUnidad: s.porUnidad });
  }
}

export function infoMejoras(estado, ef, reglas) {
  const prod = prodPorSegundo(estado, ef, reglas);
  const visible = mejorasDesbloqueadas(estado);
  const lista = MEJORAS.map((m) => {
    const est = estadoMejora(estado, m);
    const oculta = est === 'bloqueada';
    // La pista no nombra criaturas que todavía no aparecieron.
    const conocida = m.criaturas.every((i) => criaturaDesbloqueada(estado, i));
    return {
      id: m.id,
      nombre: oculta ? '???' : m.nombre,
      descripcion: oculta ? '' : m.descripcion,
      grupo: m.grupo,
      estado: est,
      pista: oculta ? (conocida ? m.pista : 'Seguí bajando para verla.') : '',
      costo: m.costo,
      asequible: visible && est === 'disponible' && reglas.mejorasActivas && estado.luz.mayorIg(m.costo),
      tiempo: est === 'comprada' ? null : tiempoHasta(estado, m.costo, prod),
    };
  });
  lista.sort((a, b) => (a.estado === 'comprada') - (b.estado === 'comprada') || a.costo.cmp(b.costo));
  return {
    estado: visible ? 'visible' : 'oculta',
    bloqueadaPorReglas: !reglas.mejorasActivas,
    compradas: lista.filter((x) => x.estado === 'comprada').length,
    total: MEJORAS.length,
    lista,
  };
}
