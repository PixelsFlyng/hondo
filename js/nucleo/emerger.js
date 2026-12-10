// Capa 1: emerger (primer reinicio) y el reinicio de la partida que usan todas las capas.
import { D } from './num.js';
import { CANT_CRIATURAS, CANT_HABILIDADES, IDS_HABILIDAD } from './estado.js';
import { L_INICIO, L2_POR_ZONA, METROS_K, datosZona, metrosDeZona } from './zonas.js';
import { cerrarEventos } from './eventos.js';
import { GUARDIANES } from './guardianes.js';

export const ZONA_EMERGER = 16;
// Perlas = PERLAS_BASE × (metros / metros de la zona de emerger)^PERLAS_EXP: crecen con la profundidad.
const PERLAS_BASE = 8;
const PERLAS_EXP = 1;
const METROS_EMERGER = metrosDeZona(ZONA_EMERGER);
const SEMILLERO_CANTIDAD = 10;
const GUARDIAN_POR_ID = new Map(GUARDIANES.map((g) => [g.id, g]));

// Nivel de un id en un mapa del estado (arbol, abismo, desafiosHechos...). Desconocido → 0.
export function nivel(mapa, id) {
  return Object.hasOwn(mapa, id) ? mapa[id] : 0;
}

// Zona con decimales según los metros (para barras de progreso).
export function zonaFraccion(metros) {
  const l = Math.sqrt(Math.max(0, metros) / METROS_K);
  return l > L_INICIO ? ((l - L_INICIO) ** 2) / L2_POR_ZONA : 0;
}

export function gananciaPerlas(estado, ef) {
  if (estado.zona < ZONA_EMERGER) return D.CERO;
  return D.de(estado.metros / METROS_EMERGER).pot(PERLAS_EXP).mult(PERLAS_BASE).mult(ef.perlasMult).piso();
}

export function emergerDisponible(estado, ef) {
  return estado.desafio === null && !gananciaPerlas(estado, ef).esCero();
}

// Vuelve la capa 0 a como arranca una partida, con los bonos de inicio.
export function reiniciarPartida(estado, sucesos) {
  cerrarEventos(estado, sucesos);
  estado.luz = D.CERO;
  estado.luzPartida = D.CERO;
  estado.criaturas = new Array(CANT_CRIATURAS).fill(0);
  estado.metros = 0;
  estado.zona = 0;
  estado.tiempoPartida = 0;
  estado.combo = 0;
  estado.comboEnfriar = 0;
  estado.potenciadores = [];
  estado.acumAuto = 0;
  // v2: las mejoras de partida se pierden, el guardián se va (sin premio) y las habilidades se apagan (la carga queda).
  estado.mejoras = [];
  const g = estado.guardian;
  if (g.activo !== null) {
    const a = g.activo;
    g.activo = null;
    sucesos.push({ tipo: 'guardian-fin', guardian: a.tipo, nombre: GUARDIAN_POR_ID.get(a.tipo)?.nombre || '???', zona: a.zona, vencido: false, premio: null, fraccion: 0 });
  }
  g.ultimo = 0;
  estado.habilidades.activa.forEach((s, k) => {
    if (s > 0) sucesos.push({ tipo: 'habilidad-fin', k, id: IDS_HABILIDAD[k] });
  });
  estado.habilidades.activa = new Array(CANT_HABILIDADES).fill(0);
  // Semillero (árbol): 10 de cada una de las primeras nivel + 1 criaturas.
  const semillero = nivel(estado.arbol, 'semillero');
  for (let i = 0; i < Math.min(CANT_CRIATURAS, semillero > 0 ? semillero + 1 : 0); i++) {
    estado.criaturas[i] = SEMILLERO_CANTIDAD;
  }
  // Zona inicial (tienda del abismo): 2 zonas por nivel.
  const z = nivel(estado.abismo, 'zona-inicial') * 2;
  if (z > 0) {
    estado.zona = z;
    estado.metros = metrosDeZona(z);
    if (z > estado.stats.zonaMax) estado.stats.zonaMax = z;
  }
  estado.presion.actual = estado.fondos > 0 ? estado.presion.elegida : 0;
  const d = datosZona(estado.zona);
  sucesos.push({ tipo: 'zona', zona: estado.zona, nombre: d.nombre, hue: d.hue, hue2: d.hue2 });
}

export function emerger(estado, ef, sucesos) {
  if (estado.desafio !== null) return { ok: false, motivo: 'Estás en un desafío: abandonalo o superalo primero.' };
  const ganancia = gananciaPerlas(estado, ef);
  if (ganancia.esCero()) return { ok: false, motivo: 'Todavía no: seguí bajando un poco.' };
  estado.perlas = estado.perlas.sumar(ganancia);
  estado.perlasCiclo = estado.perlasCiclo.sumar(ganancia);
  estado.emersionesCiclo += 1;
  estado.stats.emersiones += 1;
  const t = estado.tiempoPartida;
  if (t > 0 && (estado.stats.mejorEmerger === 0 || t < estado.stats.mejorEmerger)) estado.stats.mejorEmerger = t;
  reiniciarPartida(estado, sucesos);
  sucesos.push({ tipo: 'emerger', ganancia });
  return { ok: true, ganancia };
}
