// Capa 2: descender (reinicia la partida y la capa 1) y la tienda de ecos.
import { D } from './num.js';
import { formatear } from './formato.js';
import { nivel, reiniciarPartida } from './emerger.js';
import { NODOS_AUTOMATICOS } from './arbol.js';

export const EMERSIONES_ABISMO = 8;
export const PERLAS_ABISMO = D.de(1.5e5);
// Ecos = ECOS_BASE × (perlas del ciclo / PERLAS_ABISMO)^ECOS_EXP.
const ECOS_BASE = 20;
const ECOS_EXP = 0.7;

function item(id, nombre, descripcion, max, base, razon) {
  return Object.freeze({ id, nombre, descripcion, max, costoBase: D.de(base), razon });
}

export const TIENDA = Object.freeze([
  item('auto-emerger', 'Marea propia', 'Desbloquea emerger automático.', 1, 1, 1),
  item('eco-luz', 'Eco de luz', 'Producción ×3 por nivel.', 20, 1, 1.5),
  item('eco-perlas', 'Nácar', 'Perlas ×1,5 por nivel.', 15, 2, 1.6),
  item('memoria', 'Memoria', 'Al descender conservás las automatizaciones del árbol; con el nivel 2, el árbol entero.', 2, 2, 3),
  item('celdas', 'Arrecife ancho', 'Más casillas para el arrecife.', 3, 3, 4),
  item('zona-inicial', 'Corriente abajo', 'Cada partida arranca 2 zonas más abajo por nivel.', 5, 2, 3),
  item('auto-arbol', 'Raíz del abismo', 'Desbloquea la compra automática del árbol.', 1, 4, 1),
  item('eco-eventos', 'Mar revuelto', 'Eventos 20 % más seguidos y premios 20 % más grandes por nivel.', 10, 2, 2),
  item('eco-offline', 'Sueño profundo', 'Mientras no estás: +25 % de eficiencia y +4 h de tope por nivel.', 2, 2, 3),
]);

// Lo que sobrevive a tocar fondo.
export const TIENDA_CONSERVADA = Object.freeze(['auto-emerger', 'memoria', 'auto-arbol']);

const POR_ID = new Map(TIENDA.map((t) => [t.id, t]));

export function abismoDesbloqueado(estado) {
  return estado.stats.descensos > 0 || Object.hasOwn(estado.desbloqueos, 'abismo');
}

export function requisitoAbismo(estado) {
  const e = Math.min(1, estado.emersionesCiclo / EMERSIONES_ABISMO);
  const p = Math.min(1, estado.perlasCiclo.sumar(1).log10() / PERLAS_ABISMO.sumar(1).log10());
  return {
    cumple: estado.emersionesCiclo >= EMERSIONES_ABISMO && estado.perlasCiclo.mayorIg(PERLAS_ABISMO),
    progreso: (e + p) / 2,
    texto: `Emergé ${EMERSIONES_ABISMO} veces (${Math.min(estado.emersionesCiclo, EMERSIONES_ABISMO)}) y juntá ${formatear(PERLAS_ABISMO, estado.ajustes.notacion)} perlas en este ciclo (${formatear(estado.perlasCiclo, estado.ajustes.notacion)}).`,
  };
}

export function gananciaEcos(estado, ef) {
  if (!requisitoAbismo(estado).cumple) return D.CERO;
  return estado.perlasCiclo.div(PERLAS_ABISMO).pot(ECOS_EXP).mult(ECOS_BASE).mult(ef.ecosMult).piso();
}

export function descender(estado, ef, sucesos) {
  if (estado.desafio !== null) return { ok: false, motivo: 'Estás en un desafío: abandonalo o superalo primero.' };
  const ganancia = gananciaEcos(estado, ef);
  if (ganancia.esCero()) return { ok: false, motivo: 'Todavía no: seguí emergiendo.' };
  estado.ecos = estado.ecos.sumar(ganancia);
  estado.ecosCiclo = estado.ecosCiclo.sumar(ganancia);
  estado.descensosCiclo += 1;
  estado.stats.descensos += 1;
  reiniciarCapa1(estado);
  reiniciarPartida(estado, sucesos);
  sucesos.push({ tipo: 'descenso', ganancia });
  return { ok: true, ganancia };
}

// Perlas y árbol (salvo lo que conserva la memoria).
export function reiniciarCapa1(estado) {
  estado.perlas = D.CERO;
  estado.perlasCiclo = D.CERO;
  estado.emersionesCiclo = 0;
  const memoria = nivel(estado.abismo, 'memoria');
  if (memoria >= 2) return;
  const arbol = {};
  if (memoria === 1) for (const id of NODOS_AUTOMATICOS) if (Object.hasOwn(estado.arbol, id)) arbol[id] = estado.arbol[id];
  estado.arbol = arbol;
}

export function costoAbismo(estado, id) {
  const t = POR_ID.get(id);
  const n = nivel(estado.abismo, id);
  return n >= t.max ? null : D.max(D.UNO, t.costoBase.mult(D.de(t.razon).pot(n)).piso());
}

export function comprarAbismo(estado, id) {
  const t = typeof id === 'string' ? POR_ID.get(id) : undefined;
  if (!t) return { ok: false, motivo: 'Esa mejora no existe.' };
  if (!abismoDesbloqueado(estado)) return { ok: false, motivo: 'Todavía no se puede.' };
  const costo = costoAbismo(estado, id);
  if (costo === null) return { ok: false, motivo: 'Ya está al máximo.' };
  if (estado.ecos.menor(costo)) return { ok: false, motivo: 'No te alcanzan los ecos.' };
  estado.ecos = estado.ecos.restar(costo);
  estado.abismo[id] = nivel(estado.abismo, id) + 1;
  return { ok: true };
}

export function infoTienda(estado) {
  return TIENDA.map((t) => {
    const costo = costoAbismo(estado, t.id);
    return {
      id: t.id, nombre: t.nombre, descripcion: t.descripcion, nivel: nivel(estado.abismo, t.id), max: t.max,
      costo, asequible: costo !== null && estado.ecos.mayorIg(costo),
    };
  });
}

export function aplicarAbismo(ef, estado) {
  const a = (id) => nivel(estado.abismo, id);
  if (a('eco-luz') > 0) ef.prodMult = ef.prodMult.mult(D.de(3).pot(a('eco-luz')));
  if (a('eco-perlas') > 0) ef.perlasMult = ef.perlasMult.mult(D.de(1.5).pot(a('eco-perlas')));
  ef.eventoFrecuencia *= 1 + 0.2 * a('eco-eventos');
  ef.eventoRecompensa *= 1 + 0.2 * a('eco-eventos');
  ef.eficienciaOffline += 0.25 * a('eco-offline');
  ef.topeOfflineHoras += 4 * a('eco-offline');
  // Los ecos sin gastar también empujan la producción.
  if (!estado.ecos.esCero()) ef.prodMult = ef.prodMult.mult(estado.ecos.sumar(1).pot(0.3));
}
