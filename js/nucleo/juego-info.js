// Lo que la fachada le muestra a la interfaz (info*) y los desbloqueos de una sola vez.
import { CANT_CRIATURAS, PESTANAS } from './estado.js';
import { formatear } from './formato.js';
import { datosZona } from './zonas.js';
import { multCombo, prodPorSegundo } from './produccion.js';
import { infoCriatura } from './criaturas.js';
import { infoArbol as datosArbol } from './arbol.js';
import { infoMejoras } from './mejoras.js';
import { ZONA_EMERGER, emergerDisponible, gananciaPerlas, nivel, zonaFraccion } from './emerger.js';
import { EMERSIONES_DESAFIOS, desafioPorId, desafiosDesbloqueados, infoListaDesafios, metaDesafio } from './desafios.js';
import { EMERSIONES_ABISMO, abismoDesbloqueado, gananciaEcos, infoTienda, requisitoAbismo } from './abismo.js';
import { infoArrecife as datosArrecife } from './arrecife.js';
import {
  DESCENSOS_FOSA, fosaDesbloqueada, gananciaFragmentos, hitoLeviatan, infoLeviatan, maxElegible, requisitoFosa, textoPresion,
} from './fosa.js';

const ETIQUETAS = {
  criaturas: 'Criaturas', superficie: 'Superficie', desafios: 'Desafíos', abismo: 'Abismo',
  fosa: 'Fosa', logros: 'Bitácora', ajustes: 'Ajustes',
};
const PISTAS = {
  superficie: `Bajá hasta la zona ${ZONA_EMERGER + 1}.`,
  desafios: `Emergé ${EMERSIONES_DESAFIOS} veces.`,
  abismo: `Emergé ${EMERSIONES_ABISMO} veces para ver qué hay más abajo.`,
  fosa: `Descendé ${DESCENSOS_FOSA} veces para ver qué hay en el fondo.`,
};
// Cada capa se ve "???" cuando la anterior ya se ve.
const ANTERIOR = { superficie: 'criaturas', desafios: 'superficie', abismo: 'desafios', fosa: 'abismo' };

const fmtDe = (estado) => (x) => formatear(x, estado.ajustes.notacion);

function desbloqueada(estado, id) {
  switch (id) {
    case 'superficie': return Object.hasOwn(estado.desbloqueos, 'superficie') || estado.stats.emersiones > 0;
    case 'desafios': return desafiosDesbloqueados(estado);
    case 'abismo': return abismoDesbloqueado(estado);
    case 'fosa': return fosaDesbloqueada(estado);
    default: return true;
  }
}

export function estadoPestana(estado, id) {
  if (desbloqueada(estado, id)) return 'visible';
  return estadoPestana(estado, ANTERIOR[id]) === 'visible' ? 'bloqueada' : 'oculta';
}

export function infoPestanas(estado) {
  return PESTANAS.map((id) => {
    const est = estadoPestana(estado, id);
    return { id, estado: est, etiqueta: ETIQUETAS[id], pista: est === 'visible' ? '' : (PISTAS[id] || '') };
  });
}

export function infoHud(estado, ef, reglas) {
  const z = datosZona(estado.zona);
  const d = desafioPorId(estado.desafio);
  return {
    luz: estado.luz, prod: prodPorSegundo(estado, ef, reglas), metros: estado.metros,
    zona: estado.zona, nombreZona: z.nombre, hue: z.hue, hue2: z.hue2,
    combo: estado.combo, comboMax: ef.comboMax, multCombo: multCombo(estado, ef, reglas),
    potenciadores: estado.potenciadores.map((p) => ({ tipo: p.tipo, mult: p.mult, restante: p.restante })),
    perlas: desbloqueada(estado, 'superficie') ? estado.perlas : null,
    ecos: abismoDesbloqueado(estado) ? estado.ecos : null,
    fragmentos: fosaDesbloqueada(estado) ? estado.fragmentos : null,
    desafio: d ? { nombre: d.nombre, meta: `zona ${metaDesafio(estado, d.id) + 1}` } : null,
    presion: fosaDesbloqueada(estado) && estado.presion.actual > 0 ? estado.presion.actual : null,
    capa: capaMax(estado),
  };
}

// La capa más honda a la que se llegó alguna vez (0 a 3).
export function capaMax(estado) {
  const st = estado.stats;
  if (st.fondos > 0 || estado.fondos > 0) return 3;
  if (st.descensos > 0) return 2;
  return st.emersiones > 0 ? 1 : 0;
}

const TIEMPO_MAX = 1e15;

// s hasta juntar `costo` si la moneda entra a razón de ganancia / ciclo; 0 si ya alcanza, null sin ritmo.
export function tiempoMoneda(costo, tengo, ganancia, ciclo) {
  if (costo === null) return null;
  const falta = costo.restar(tengo);
  if (!falta.mayor(0)) return 0;
  if (ganancia.esCero() || !(ciclo > 0)) return null;
  const t = falta.mult(ciclo).div(ganancia).aNumero();
  return Number.isFinite(t) ? Math.min(TIEMPO_MAX, t) : TIEMPO_MAX;
}

const conTiempo = (x, moneda, ganancia, ciclo) => ({ ...x, tiempo: tiempoMoneda(x.costo, moneda, ganancia, ciclo) });

export function infoArbol(estado, ef) {
  const g = gananciaPerlas(estado, ef);
  return datosArbol(estado).map((n) => conTiempo(n, estado.perlas, g, estado.tiempoPartida));
}

export function infoEmerger(estado, ef) {
  const enDesafio = estado.desafio !== null;
  const llego = estado.zona >= ZONA_EMERGER;
  return {
    estado: estadoPestana(estado, 'superficie'),
    disponible: emergerDisponible(estado, ef),
    ganancia: gananciaPerlas(estado, ef),
    requisito: llego ? 'Cuanto más hondo bajes, más perlas.' : `Llegá a la zona ${ZONA_EMERGER + 1} (estás en la ${estado.zona + 1}).`,
    progreso: llego ? 1 : Math.min(1, zonaFraccion(estado.metros) / ZONA_EMERGER),
    enDesafio,
  };
}

const VALOR_MIN = 1;
const VALOR_MAX = 1e6;

function valorAuto(modo, numero, moneda) {
  return {
    modo, numero, min: VALOR_MIN, max: VALOR_MAX,
    unidad: modo === 'tiempo' ? 's de partida' : `% de las ${moneda} del ciclo`,
  };
}

export function autoDesbloqueado(estado, clave) {
  switch (clave) {
    case 'compra': return nivel(estado.arbol, 'autocompra') > 0;
    case 'toque': return nivel(estado.arbol, 'autotoque') > 0;
    case 'arbol': return nivel(estado.arbol, 'auto-arbol') > 0 || nivel(estado.abismo, 'auto-arbol') > 0;
    case 'emerger': return nivel(estado.abismo, 'auto-emerger') > 0;
    case 'descender': return hitoLeviatan(estado, 'auto-descender');
    case 'habilidades': return nivel(estado.arbol, 'instinto') > 0;
    case 'mejoras': return nivel(estado.arbol, 'corriente') > 0;
    default: return false;
  }
}

export const CLAVES_AUTO = ['compra', 'toque', 'arbol', 'emerger', 'descender', 'habilidades', 'mejoras'];
export const RANGO_AUTO = { min: VALOR_MIN, max: VALOR_MAX };

export function infoAutos(estado) {
  const a = estado.autos;
  const datos = {
    compra: ['Compra automática', 'Compra la criatura que más rinde.', null],
    toque: ['Toque automático', 'La criatura se toca sola.', null],
    arbol: ['Árbol automático', 'Compra la mejora más barata que alcance.', null],
    emerger: ['Emerger automático', 'Emerge solo según el tiempo o la ganancia.', valorAuto(a.emergerModo, a.emergerValor, 'perlas')],
    descender: ['Descender automático', 'Desciende solo según el tiempo o la ganancia.', valorAuto(a.descenderModo, a.descenderValor, 'ecos')],
    habilidades: ['Habilidades automáticas', 'Usa cada habilidad apenas está lista.', null],
    mejoras: ['Mejoras automáticas', 'Compra la mejora de partida más barata que alcance.', null],
  };
  return CLAVES_AUTO.map((clave) => ({
    clave, nombre: datos[clave][0], descripcion: datos[clave][1],
    desbloqueado: autoDesbloqueado(estado, clave), activo: a[clave], valor: datos[clave][2],
  }));
}

export function infoDesafios(estado) {
  return {
    estado: estadoPestana(estado, 'desafios'), pista: PISTAS.desafios,
    activo: estado.desafio, lista: infoListaDesafios(estado),
  };
}

export function infoAbismo(estado, ef) {
  const r = requisitoAbismo(estado);
  const ganancia = gananciaEcos(estado, ef);
  return {
    estado: estadoPestana(estado, 'abismo'), pista: PISTAS.abismo,
    disponible: estado.desafio === null && !ganancia.esCero(), ganancia,
    requisito: r.texto, progreso: r.cumple ? 1 : r.progreso, ecos: estado.ecos,
    tienda: infoTienda(estado).map((t) => conTiempo(t, estado.ecos, ganancia, estado.stats.ciclo1)),
  };
}

export function infoArrecife(estado, ef) {
  const a = datosArrecife(estado, estadoPestana(estado, 'abismo'), fmtDe(estado));
  const g = gananciaEcos(estado, ef);
  a.tipos = a.tipos.map((t) => conTiempo(t, estado.ecos, g, estado.stats.ciclo1));
  return a;
}

export function infoFosa(estado, ef) {
  const r = requisitoFosa(estado);
  const ganancia = gananciaFragmentos(estado, ef);
  const p = estado.presion;
  const t = textoPresion(p.elegida);
  return {
    estado: estadoPestana(estado, 'fosa'), pista: PISTAS.fosa,
    disponible: estado.desafio === null && !ganancia.esCero(), ganancia,
    requisito: r.texto, progreso: r.cumple ? 1 : r.progreso, fragmentos: estado.fragmentos,
    presion: {
      elegida: p.elegida, actual: p.actual, maxima: p.maxima, maxElegible: maxElegible(estado),
      efecto: t.efecto, recompensa: t.recompensa,
    },
    leviatan: conTiempo(infoLeviatan(estado, fmtDe(estado)), estado.fragmentos, ganancia, estado.stats.ciclo2),
  };
}

// Puntos de novedad de cada pestaña: n cosas para comprar o mirar; clave cambia cuando cambia ese conjunto.
export function infoNovedades(estado, ef, reglas) {
  const nada = { n: 0, clave: '' };
  const de = (ids) => ({ n: ids.length, clave: ids.join(',') });
  const visible = (id) => estadoPestana(estado, id) === 'visible';
  const asequibles = (lista, clave) => lista.filter((x) => x.asequible).map((x) => x[clave]);

  const criaturas = [];
  for (let i = 0; i < CANT_CRIATURAS; i++) if (infoCriatura(estado, i, ef, reglas).asequible) criaturas.push(`c${i}`);
  const mej = infoMejoras(estado, ef, reglas);
  if (mej.estado === 'visible') criaturas.push(...asequibles(mej.lista, 'id'));

  const sup = visible('superficie') ? asequibles(datosArbol(estado), 'id') : null;
  if (sup && emergerDisponible(estado, ef)) sup.push('emerger');

  let abi = null;
  if (visible('abismo')) {
    abi = [...asequibles(infoTienda(estado), 'id'), ...asequibles(datosArrecife(estado, 'visible', String).tipos, 'tipo')];
    if (estado.desafio === null && !gananciaEcos(estado, ef).esCero()) abi.push('descender');
  }
  let fos = null;
  if (visible('fosa')) {
    fos = [];
    if (infoLeviatan(estado, String).asequible) fos.push(`lev${estado.leviatan}`);
    if (estado.desafio === null && !gananciaFragmentos(estado, ef).esCero()) fos.push('fondo');
  }
  return {
    criaturas: de(criaturas),
    superficie: sup ? de(sup) : nada,
    desafios: visible('desafios') ? de(infoListaDesafios(estado).filter((d) => !d.hecho).map((d) => d.id)) : nada,
    abismo: abi ? de(abi) : nada,
    fosa: fos ? de(fos) : nada,
    logros: { n: estado.logros.length + estado.bitacora.length, clave: `${estado.logros.length}|${estado.bitacora.length}` },
  };
}

const NUEVOS_EVENTOS = {
  burbuja: 'Ahora también suben burbujas.',
  cardumen: 'Ahora también pasan cardúmenes: tocá cada pez.',
  medusa: 'Ahora también cruzan medusas errantes.',
  corriente: 'Ahora también hay corrientes.',
  ballena: 'Ahora también pasan ballenas: dan perlas.',
  dorado: 'Ahora también aparece el pez dorado: da ecos.',
};

// Lo grande que se destraba por primera vez: queda en estado.desbloqueos y sale una sola vez.
export function revisarDesbloqueos(estado, ef, sucesos) {
  const marcar = (clave, cumple, titulo, texto) => {
    if (!cumple || Object.hasOwn(estado.desbloqueos, clave)) return false;
    estado.desbloqueos[clave] = true;
    sucesos.push({ tipo: 'desbloqueo', clave, titulo, texto });
    return true;
  };
  let algo = false;
  algo = marcar('superficie', estado.zona >= ZONA_EMERGER || estado.stats.emersiones > 0,
    'Ya podés emerger', 'Mirá la pestaña Superficie: volvé arriba y ganá perlas para siempre.') || algo;
  algo = marcar('desafios', desafiosDesbloqueados(estado), 'Desafíos', 'Reglas distintas y premios que no se pierden.') || algo;
  algo = marcar('abismo', requisitoAbismo(estado).cumple || estado.stats.descensos > 0,
    'Algo más abajo', 'Se abrió la pestaña Abismo.') || algo;
  algo = marcar('fosa', requisitoFosa(estado).cumple || estado.stats.fondos > 0, 'El fondo', 'Se abrió la pestaña Fosa.') || algo;
  for (const tipo of ef.eventosTipos) {
    if (Object.hasOwn(NUEVOS_EVENTOS, tipo)) algo = marcar(`ev-${tipo}`, true, 'Nuevo evento', NUEVOS_EVENTOS[tipo]) || algo;
  }
  return algo;
}
