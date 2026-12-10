// Historial: puntos del gráfico de luz, marcas de reinicios, récords y tiempos de cada ciclo.
import { MAX_PUNTOS } from './estado.js';
import { formatearEntero, formatearTiempo } from './formato.js';

const CAPA_POR_SUCESO = { emerger: 1, descenso: 2, fondo: 3 };

export function sumarCiclos(estado, dt) {
  if (!(dt > 0)) return;
  estado.stats.ciclo1 += dt;
  estado.stats.ciclo2 += dt;
}

const log10Luz = (d) => (d.e >= 15 ? d.e + Math.log10(d.m) : Math.log10(1 + d.aNumero()));

// Una vez por segundo: suma un punto cada `paso` s; al llenarse, deja uno de cada dos y duplica el paso.
export function revisarHistorial(estado) {
  const st = estado.stats;
  const h = estado.historial;
  if (estado.combo > st.comboMax) st.comboMax = estado.combo;
  if (st.tiempoJugado < h.siguienteEn) return;
  h.puntos.push([st.tiempoJugado, log10Luz(st.luzTotal)]);
  if (h.puntos.length >= MAX_PUNTOS) {
    h.puntos = h.puntos.filter((_, i) => i % 2 === 0);
    h.paso = Math.min(h.paso * 2, 1e9);
  }
  h.siguienteEn = st.tiempoJugado + h.paso;
}

const mejorar = (actual, nuevo) => (nuevo > 0 && (actual === 0 || nuevo < actual) ? nuevo : actual);

export function historialDeSucesos(estado, lista) {
  const st = estado.stats;
  const marcas = estado.historial.marcas;
  for (const s of lista) {
    const capa = Object.hasOwn(CAPA_POR_SUCESO, s.tipo) ? CAPA_POR_SUCESO[s.tipo] : 0;
    if (capa === 0) continue;
    marcas.push([st.tiempoJugado, capa]);
    if (marcas.length > MAX_PUNTOS) marcas.shift();
    if (capa === 2) {
      st.mejorDescenso = mejorar(st.mejorDescenso, st.ciclo1);
      st.ciclo1 = 0;
    } else if (capa === 3) {
      st.mejorFondo = mejorar(st.mejorFondo, st.ciclo2);
      st.ciclo1 = 0;
      st.ciclo2 = 0;
    }
  }
}

const tiempoORaya = (s) => (s > 0 ? formatearTiempo(s) : '—');

export function infoEstadisticas(estado, fmt = formatearEntero) {
  const st = estado.stats;
  const zona = Math.max(st.zonaMax, estado.zona);
  return {
    records: [
      { nombre: 'Emerger más rápido', valor: tiempoORaya(st.mejorEmerger) },
      { nombre: 'Descender más rápido', valor: tiempoORaya(st.mejorDescenso) },
      { nombre: 'Tocar fondo más rápido', valor: tiempoORaya(st.mejorFondo) },
      { nombre: 'Mayor combo', valor: st.comboMax > 0 ? fmt(st.comboMax) : '—' },
      { nombre: 'Zona más honda', valor: zona > 0 ? fmt(zona + 1) : '—' },
    ],
    puntos: estado.historial.puntos.map((p) => [p[0], p[1]]),
    marcas: estado.historial.marcas.map((m) => [m[0], m[1]]),
  };
}
