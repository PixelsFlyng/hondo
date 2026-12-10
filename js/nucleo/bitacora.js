// Bitácora: diario de campo que se completa solo al descubrir cosas, y fragmentos de la historia.
import { CRIATURAS } from './criaturas.js';
import { TIPOS_EVENTO } from './eventos.js';
import { SECRETOS } from './secretos.js';
import { ENTRADAS, FRAGMENTOS, GRUPOS_BITACORA, ZONAS_ENTRADA } from './bitacora-datos.js';

const MAX_BITACORA = 400;
const MIN_SECRETOS_PISTA = 3;

const ENTRADA_POR_ID = new Map(ENTRADAS.map((x) => [x.id, x]));
const GRUPO_POR_ID = new Map(GRUPOS_BITACORA.map((g) => [g.id, g]));
const IDS_POR_GRUPO = new Map(GRUPOS_BITACORA.map((g) => [g.id, ENTRADAS.filter((x) => x.grupo === g.id).map((x) => x.id)]));

const completo = (tengo, grupo) => IDS_POR_GRUPO.get(grupo).every((id) => tengo.has(id));

function descubrir(estado, tengo, id, sucesos) {
  if (tengo.has(id) || estado.bitacora.length >= MAX_BITACORA) return;
  const x = ENTRADA_POR_ID.get(id);
  if (!x) return;
  estado.bitacora.push(id);
  tengo.add(id);
  sucesos.push({ tipo: 'bitacora', id, grupo: x.grupo, nombre: x.nombre });
  if (completo(tengo, x.grupo)) {
    const g = GRUPO_POR_ID.get(x.grupo);
    sucesos.push({ tipo: 'grupo-bitacora', grupo: g.id, nombre: g.nombre, bono: g.bono });
  }
}

// Una vez por segundo: lo que se lee del estado.
export function revisarBitacora(estado, sucesos) {
  const tengo = new Set(estado.bitacora);
  const zmax = Math.max(estado.stats.zonaMax, estado.zona);
  CRIATURAS.forEach((c, i) => {
    if (estado.criaturas[i] > 0) descubrir(estado, tengo, `cr-${c.id}`, sucesos);
    if (estado.rarezas[i] > 0) descubrir(estado, tengo, `rz-${c.id}`, sucesos);
  });
  for (const z of ZONAS_ENTRADA) if (zmax >= z) descubrir(estado, tengo, `zn-${z}`, sucesos);
  for (const t of Object.keys(TIPOS_EVENTO)) {
    const visto = Object.hasOwn(estado.desbloqueos, `ev-${t}`) || (t === 'destello' && estado.stats.eventos >= 1);
    if (visto) descubrir(estado, tengo, `ev-${t}`, sucesos);
  }
  for (const x of SECRETOS) if (estado.secretos.includes(x.id)) descubrir(estado, tengo, `sc-${x.id.slice(8)}`, sucesos);
  for (const fr of FRAGMENTOS) {
    if (tengo.has(fr.id) || estado.bitacora.length >= MAX_BITACORA || !fr.cuando(estado)) continue;
    estado.bitacora.push(fr.id);
    tengo.add(fr.id);
    sucesos.push({ tipo: 'fragmento', id: fr.id, titulo: fr.titulo, texto: fr.texto });
  }
}

// Eventos que se ven y guardianes que se vencen.
export function bitacoraDeSucesos(estado, lista, sucesos) {
  const tengo = new Set(estado.bitacora);
  for (const s of lista) {
    if (s.tipo === 'guardian-fin' && s.vencido === true) descubrir(estado, tengo, `gd-${s.guardian}`, sucesos);
    else if (s.tipo === 'evento-aparece' || (s.tipo === 'evento-fin' && s.atrapado)) descubrir(estado, tengo, `ev-${s.evento}`, sucesos);
  }
}

export function aplicarBitacora(ef, estado) {
  const tengo = new Set(estado.bitacora);
  for (const g of GRUPOS_BITACORA) if (completo(tengo, g.id)) g.aplicar(ef);
}

export function infoBitacora(estado) {
  const tengo = new Set(estado.bitacora);
  const grupos = GRUPOS_BITACORA.map((g) => {
    const entradas = ENTRADAS.filter((x) => x.grupo === g.id).map((x) => {
      const descubierta = tengo.has(x.id);
      return {
        id: x.id, nombre: descubierta ? x.nombre : '???', texto: descubierta ? x.texto : '',
        descubierta, rara: g.id === 'rarezas' || g.id === 'secretos',
      };
    });
    const n = entradas.filter((x) => x.descubierta).length;
    return { id: g.id, nombre: g.nombre, total: entradas.length, descubiertas: n, completo: n === entradas.length, bono: g.bono, entradas };
  });
  const faltante = SECRETOS.find((x) => !estado.secretos.includes(x.id));
  return {
    total: ENTRADAS.length,
    descubiertas: grupos.reduce((a, g) => a + g.descubiertas, 0),
    pistaSecreta: estado.secretos.length >= MIN_SECRETOS_PISTA && faltante ? faltante.pista : null,
    fragmentosTotal: FRAGMENTOS.length,
    grupos,
    fragmentos: FRAGMENTOS.filter((fr) => tengo.has(fr.id)).map((fr) => ({ id: fr.id, titulo: fr.titulo, texto: fr.texto })),
  };
}
