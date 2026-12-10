// Próximo objetivo (C3): el más cercano entre hitos, criaturas, zonas y la próxima capa. Nunca null.
import { formatear, formatearMetros } from './formato.js';
import { CRIATURAS, criaturaDesbloqueada, proximoHito } from './criaturas.js';
import { metrosDeZona } from './zonas.js';
import { ZONA_EMERGER, zonaFraccion } from './emerger.js';
import { EMERSIONES_DESAFIOS, desafioPorId, metaDesafio } from './desafios.js';
import { abismoDesbloqueado, requisitoAbismo } from './abismo.js';
import { fosaDesbloqueada, requisitoFosa } from './fosa.js';
import { MEJORAS } from './mejoras-datos.js';
import { estadoMejora, mejorasDesbloqueadas } from './mejoras.js';
import { GUARDIAN_CADA } from './guardianes.js';

const ZONA_AVISO_GUARDIAN = 5;   // desde acá se anuncia el guardián más cercano

const acotar = (x) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);

export function proximoObjetivo(estado) {
  const nota = estado.ajustes.notacion;
  const d = desafioPorId(estado.desafio);
  if (d) {
    const meta = metaDesafio(estado, d.id);
    return { texto: `${d.nombre}: llegá a la zona ${meta + 1}`, progreso: acotar(zonaFraccion(estado.metros) / meta) };
  }

  const candidatos = [];
  // Hito de cantidad más cerca.
  estado.criaturas.forEach((c, i) => {
    const h = c > 0 ? proximoHito(c) : null;
    if (h) candidatos.push({ texto: `Hito de ${CRIATURAS[i].nombre}: ${formatear(c, nota)}/${formatear(h, nota)}`, progreso: c / h });
  });
  // Próxima criatura.
  const k = CRIATURAS.findIndex((_, i) => !criaturaDesbloqueada(estado, i));
  if (k >= 0) {
    const m = metrosDeZona(CRIATURAS[k].zonaDesbloqueo);
    candidatos.push({ texto: `Próxima criatura: a los ${formatearMetros(m, nota)}`, progreso: estado.metros / m });
  }
  // Próxima zona.
  const m0 = metrosDeZona(estado.zona);
  const m1 = metrosDeZona(estado.zona + 1);
  candidatos.push({ texto: `Zona ${estado.zona + 2}: a los ${formatearMetros(m1, nota)}`, progreso: (estado.metros - m0) / (m1 - m0) });
  // Próxima capa.
  const capa = proximaCapa(estado);
  if (capa) candidatos.push(capa);
  // v2: la mejora de partida más barata y el guardián más cercano, si no los muestra ya un encargo.
  const encargos = new Set(estado.encargos.lista.map((e) => e.tipo));
  if (!encargos.has('mejora')) {
    const m = proximaMejora(estado);
    if (m) candidatos.push(m);
  }
  if (!encargos.has('zona')) {
    const g = proximoGuardian(estado);
    if (g) candidatos.push(g);
  }

  let mejor = null;
  for (const c of candidatos) {
    c.progreso = acotar(c.progreso);
    if (c.progreso < 1 && (!mejor || c.progreso > mejor.progreso)) mejor = c;
  }
  return mejor || { texto: 'Seguí bajando', progreso: 0 };
}

function proximaMejora(estado) {
  if (!mejorasDesbloqueadas(estado)) return null;
  let mejor = null;
  for (const m of MEJORAS) {
    if ((!mejor || m.costo.menor(mejor.costo)) && estadoMejora(estado, m) === 'disponible') mejor = m;
  }
  if (!mejor || estado.luz.mayorIg(mejor.costo)) return null;
  return { texto: `Mejora: ${mejor.nombre}`, progreso: estado.luz.div(mejor.costo).aNumero() };
}

function proximoGuardian(estado) {
  if (estado.stats.zonaMax < ZONA_AVISO_GUARDIAN || estado.guardian.activo !== null) return null;
  const z = Math.max(estado.guardian.ultimo, Math.floor(estado.zona / GUARDIAN_CADA) * GUARDIAN_CADA) + GUARDIAN_CADA;
  return { texto: `Guardián: zona ${z + 1}`, progreso: (zonaFraccion(estado.metros) - (z - GUARDIAN_CADA)) / GUARDIAN_CADA };
}

function proximaCapa(estado) {
  if (estado.stats.emersiones === 0) {
    return { texto: `Emerger: llegá a la zona ${ZONA_EMERGER + 1}`, progreso: estado.metros / metrosDeZona(ZONA_EMERGER) };
  }
  if (estado.stats.emersiones < EMERSIONES_DESAFIOS) {
    return { texto: `Emergé ${estado.stats.emersiones}/${EMERSIONES_DESAFIOS} veces`, progreso: estado.stats.emersiones / EMERSIONES_DESAFIOS };
  }
  if (!abismoDesbloqueado(estado)) {
    const r = requisitoAbismo(estado);
    return { texto: `Más abajo: ${Math.floor(r.progreso * 100)} %`, progreso: r.progreso };
  }
  if (!fosaDesbloqueada(estado) && estado.stats.descensos > 0) {
    const r = requisitoFosa(estado);
    return { texto: `El fondo: ${Math.floor(r.progreso * 100)} %`, progreso: r.progreso };
  }
  return null;
}
