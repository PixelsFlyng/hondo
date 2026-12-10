// Árbol de mejoras permanentes (se paga con perlas).
import { D } from './num.js';
import { nivel } from './emerger.js';

function nodo(id, nombre, descripcion, fila, columna, max, base, razon, requiere) {
  return Object.freeze({ id, nombre, descripcion, fila, columna, max, costoBase: D.de(base), razon, requiere });
}

// Grilla de 5 columnas (fila y columna desde 0).
export const NODOS = Object.freeze([
  nodo('luz', 'Luz interior', 'Producción ×3 por nivel.', 0, 2, 12, 1, 5, []),
  nodo('toque', 'Toque firme', 'Cada toque rinde ×2 por nivel.', 1, 0, 10, 1, 4, ['luz']),
  nodo('semillero', 'Semillero', 'Cada partida arranca con 10 de las primeras criaturas (una más por nivel).', 1, 1, 8, 2, 3, ['luz']),
  nodo('autocompra', 'Manos solas', 'Compra criaturas sola: 1 por segundo, el doble por nivel.', 1, 2, 5, 3, 3, ['luz']),
  nodo('ofertas', 'Marea baja', 'Las criaturas cuestan 10 % menos por nivel.', 1, 3, 15, 2, 2.5, ['luz']),
  nodo('perlas', 'Ostras', 'Ganás ×1,5 perlas por nivel al emerger.', 1, 4, 10, 3, 4, ['luz']),
  nodo('combo', 'Ritmo', 'El combo llega 25 niveles más alto por nivel.', 2, 0, 6, 2, 2.5, ['toque']),
  nodo('autotoque', 'Pulso propio', 'La criatura se toca sola: 2 toques por segundo por nivel.', 2, 1, 5, 4, 3, ['toque']),
  nodo('hitos', 'Hitos brillantes', 'Cada hito de cantidad multiplica 0,5 más.', 2, 2, 4, 5, 4, ['semillero']),
  nodo('eventos', 'Mar movido', 'Los eventos aparecen 25 % más seguido por nivel.', 2, 3, 5, 3, 2.5, ['ofertas']),
  nodo('profundidad', 'Lastre', 'Bajás 5 % más metros por nivel.', 2, 4, 10, 5, 3, ['perlas']),
  nodo('faro', 'Faro', 'Cada toque suma 2 % más de la producción por nivel.', 3, 0, 5, 4, 3, ['combo']),
  nodo('offline-eficiencia', 'Sueño liviano', 'Mientras no estás, las criaturas rinden 10 % más por nivel.', 3, 1, 5, 3, 2.5, ['autotoque']),
  nodo('offline-4h', 'Marea larga', 'El tope de tiempo fuera sube 4 h.', 3, 2, 1, 10, 1, ['autocompra']),
  nodo('eventos-largos', 'Agua lenta', 'Los eventos duran 25 % más por nivel.', 3, 3, 4, 3, 2.5, ['eventos']),
  nodo('potenciadores', 'Eco largo', 'Los premios con tiempo duran 25 % más por nivel.', 3, 4, 4, 4, 2.5, ['profundidad']),
  nodo('offline-8h', 'Marea eterna', 'El tope de tiempo fuera sube 8 h más.', 4, 2, 1, 200, 1, ['offline-4h']),
  nodo('auto-arbol', 'Raíces', 'Desbloquea la compra automática de este árbol.', 4, 3, 1, 2000, 1, ['offline-8h']),
  // v2
  nodo('ojo', 'Ojo de buzo', 'Marca la criatura que más rinde por lo que cuesta.', 0, 1, 1, 2, 1, ['luz']),   // RITMO
  nodo('mar-de-fondo', 'Mar de fondo', 'Las habilidades se cargan 20 % más rápido por nivel.', 0, 3, 5, 6, 3, ['luz']),   // RITMO
  nodo('instinto', 'Instinto', 'Las habilidades se usan solas apenas están listas.', 4, 1, 1, 60, 1, ['autotoque']),   // RITMO
  nodo('corriente', 'Corriente propia', 'Compra sola las mejoras de partida más baratas.', 4, 4, 1, 120, 1, ['autocompra']),   // RITMO
]);

// Los que se conservan al descender con la primera mejora de memoria.
export const NODOS_AUTOMATICOS = Object.freeze([
  'autocompra', 'autotoque', 'offline-eficiencia', 'offline-4h', 'offline-8h', 'auto-arbol', 'instinto', 'corriente',
]);

const POR_ID = new Map(NODOS.map((n) => [n.id, n]));

export function costoNodo(estado, id) {
  const n = POR_ID.get(id);
  if (!n) return null;
  const nv = nivel(estado.arbol, id);
  return nv >= n.max ? null : D.max(D.UNO, n.costoBase.mult(D.de(n.razon).pot(nv)).piso());
}

// 'comprado' (nivel ≥ 1), 'disponible', 'bloqueado' (se ve ???) u 'oculto'.
function estadoNodo(estado, n, memo) {
  if (memo.has(n.id)) return memo.get(n.id);
  let r = nivel(estado.arbol, n.id) > 0 ? 'comprado' : 'disponible';
  if (r !== 'comprado') {
    for (const req of n.requiere) {
      const e = estadoNodo(estado, POR_ID.get(req), memo);
      if (e === 'oculto' || e === 'bloqueado') { r = 'oculto'; break; }
      if (e === 'disponible') r = 'bloqueado';
    }
  }
  memo.set(n.id, r);
  return r;
}

export function comprarNodo(estado, id) {
  const n = typeof id === 'string' ? POR_ID.get(id) : undefined;
  if (!n) return { ok: false, motivo: 'Esa mejora no existe.' };
  const est = estadoNodo(estado, n, new Map());
  if (est === 'oculto' || est === 'bloqueado') return { ok: false, motivo: 'Todavía no se puede comprar.' };
  const costo = costoNodo(estado, id);
  if (costo === null) return { ok: false, motivo: 'Ya está al máximo.' };
  if (estado.perlas.menor(costo)) return { ok: false, motivo: 'No te alcanzan las perlas.' };
  estado.perlas = estado.perlas.restar(costo);
  estado.arbol[id] = nivel(estado.arbol, id) + 1;
  return { ok: true };
}

// Compra automática: lo más barato que alcance, varias veces.
export function autoArbol(estado, vueltas = 20) {
  let compras = 0;
  for (let v = 0; v < vueltas; v++) {
    const memo = new Map();
    let mejor = null;
    let mejorCosto = null;
    for (const n of NODOS) {
      const est = estadoNodo(estado, n, memo);
      if (est === 'oculto' || est === 'bloqueado') continue;
      const c = costoNodo(estado, n.id);
      if (c === null || estado.perlas.menor(c)) continue;
      if (mejorCosto === null || c.menor(mejorCosto)) { mejor = n; mejorCosto = c; }
    }
    if (!mejor || !comprarNodo(estado, mejor.id).ok) break;
    compras++;
  }
  return compras;
}

export function infoArbol(estado) {
  const memo = new Map();
  return NODOS.map((n) => {
    const est = estadoNodo(estado, n, memo);
    const costo = costoNodo(estado, n.id);
    return {
      id: n.id, nombre: n.nombre, descripcion: n.descripcion,
      nivel: nivel(estado.arbol, n.id), max: n.max, costo,
      asequible: costo !== null && est !== 'oculto' && est !== 'bloqueado' && estado.perlas.mayorIg(costo),
      estado: est,
      requiere: n.requiere.map((r) => POR_ID.get(r).nombre),
      fila: n.fila, columna: n.columna,
    };
  });
}

export function aplicarArbol(ef, estado) {
  const a = (id) => nivel(estado.arbol, id);
  if (a('luz') > 0) ef.prodMult = ef.prodMult.mult(D.de(3).pot(a('luz')));
  if (a('toque') > 0) ef.toqueMult = ef.toqueMult.mult(D.de(2).pot(a('toque')));
  if (a('autocompra') > 0) {
    ef.autocompra = true;
    ef.autocompraPorSeg = 2 ** (a('autocompra') - 1);
  }
  ef.costoMult *= 0.9 ** a('ofertas');
  if (a('perlas') > 0) ef.perlasMult = ef.perlasMult.mult(D.de(1.5).pot(a('perlas')));
  ef.comboMax += 25 * a('combo');
  ef.autotoquePorSeg += 2 * a('autotoque');
  ef.hitoMult += 0.5 * a('hitos');
  ef.eventoFrecuencia *= 1 + 0.25 * a('eventos');
  ef.metrosMult *= 1 + 0.05 * a('profundidad');
  ef.toqueFraccionProd += 0.02 * a('faro');
  ef.eficienciaOffline += 0.1 * a('offline-eficiencia');
  ef.topeOfflineHoras += 4 * a('offline-4h') + 8 * a('offline-8h');
  ef.eventoDuracion *= 1 + 0.25 * a('eventos-largos');
  ef.potenciadorDuracion *= 1 + 0.25 * a('potenciadores');
  ef.marcarMejor = ef.marcarMejor || a('ojo') > 0;
  ef.habilidadCarga *= 1 + 0.2 * a('mar-de-fondo');
  ef.autoHabilidades = ef.autoHabilidades || a('instinto') > 0;
  ef.autoMejoras = ef.autoMejoras || a('corriente') > 0;
}
