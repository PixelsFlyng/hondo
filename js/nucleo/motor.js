// El paso de la partida: producción, combo, eventos, autos y profundidad.
import { CRIATURAS, comprarCantidad, maxAsequible, mejorCompra } from './criaturas.js';
import {
  DECAE_COMBO, gastarPotenciadores, multCombo, multPotenciador, prodPorSegundo, sumarLuz, valorToque,
} from './produccion.js';
import { datosZona, metrosDe, zonaDe } from './zonas.js';
import { actualizarEventos, cerrarEventos } from './eventos.js';

export { sumarLuz } from './produccion.js';
export { mejorCompra } from './criaturas.js';

export const MAX_COMBO = 1e6;
const MAX_ACUM_AUTO = 1e6;
const MAX_TIEMPO_PARTIDA = 1e11;
const VUELTAS_AUTOCOMPRA = 50;

function autocompra(estado, dt, ef, reglas, sucesos) {
  if (!reglas.autosActivos || !ef.autocompra || !estado.autos.compra) return;
  estado.acumAuto = Math.min(MAX_ACUM_AUTO, estado.acumAuto + Math.max(0, ef.autocompraPorSeg) * dt);
  for (let v = 0; v < VUELTAS_AUTOCOMPRA && estado.acumAuto >= 1; v++) {
    const i = mejorCompra(estado, ef, reglas);
    if (i < 0) {
      estado.acumAuto = Math.min(estado.acumAuto, 1);   // no se junta mientras no alcanza
      return;
    }
    // Con muchas compras pendientes (offline), compra de a tandas.
    const pendientes = Math.floor(estado.acumAuto);
    const n = Math.min(pendientes, Math.max(1, Math.ceil(pendientes / VUELTAS_AUTOCOMPRA)), maxAsequible(estado, i, ef, reglas));
    const r = comprarCantidad(estado, i, Math.max(1, n), ef, reglas, sucesos);
    if (!r.ok) return;
    estado.acumAuto -= r.compradas;
  }
}

function autotoque(estado, dt, ef, reglas) {
  if (!reglas.autosActivos || !(ef.autotoquePorSeg > 0)) return;
  sumarLuz(estado, valorToque(estado, ef, reglas, false).mult(ef.autotoquePorSeg * dt));
}

function enfriarCombo(estado, dt, ef, reglas) {
  if (!reglas.comboActivo) {
    estado.combo = 0;
    estado.comboEnfriar = 0;
    return;
  }
  if (estado.potenciadores.some((p) => p.tipo === 'combo' && p.restante > 0)) {
    estado.combo = Math.min(estado.combo, ef.comboMax, MAX_COMBO);
    return;
  }
  let decae = dt;
  if (estado.comboEnfriar > 0) {
    decae = Math.max(0, dt - estado.comboEnfriar);
    estado.comboEnfriar = Math.max(0, estado.comboEnfriar - dt);
  }
  estado.combo = Math.max(0, Math.min(estado.combo - DECAE_COMBO * decae, ef.comboMax, MAX_COMBO));
}

// Metros desde la luz de la partida (nunca bajan) y zona nueva con sus sucesos.
export function actualizarProfundidad(estado, ef, reglas, sucesos) {
  const m = metrosDe(estado.luzPartida, ef, reglas);
  if (m > estado.metros) estado.metros = m;
  const z = zonaDe(estado.metros);
  if (z <= estado.zona) return;
  const antes = estado.zona;
  estado.zona = z;
  if (z > estado.stats.zonaMax) estado.stats.zonaMax = z;
  const d = datosZona(z);
  sucesos.push({ tipo: 'zona', zona: z, nombre: d.nombre, hue: d.hue, hue2: d.hue2 });
  CRIATURAS.forEach((c, i) => {
    if (estado.criaturas[i] === 0 && c.zonaDesbloqueo > antes && c.zonaDesbloqueo <= z) {
      sucesos.push({ tipo: 'criatura', i, nombre: c.nombre });
    }
  });
}

function sumarTiempo(estado, dt) {
  estado.tiempoPartida = Math.min(MAX_TIEMPO_PARTIDA, estado.tiempoPartida + dt);
}

export function avanzar(estado, dt, ef, reglas, sucesos) {
  if (!(dt > 0 && Number.isFinite(dt))) return;
  const paso = Math.min(dt, 1);
  sumarLuz(estado, prodPorSegundo(estado, ef, reglas).mult(paso));
  autotoque(estado, paso, ef, reglas);
  enfriarCombo(estado, paso, ef, reglas);
  gastarPotenciadores(estado, paso);
  actualizarEventos(estado, paso, ef, reglas, sucesos);
  autocompra(estado, paso, ef, reglas, sucesos);
  actualizarProfundidad(estado, ef, reglas, sucesos);
  sumarTiempo(estado, paso);
  estado.stats.tiempoJugado += paso;
}

// Sin eventos ni combo; la producción rinde ef.eficienciaOffline y los potenciadores se gastan.
export function avanzarOffline(estado, dt, ef, reglas, sucesos) {
  if (!(dt > 0 && Number.isFinite(dt))) return;
  const paso = Math.min(dt, 3600);
  cerrarEventos(estado, sucesos);
  estado.combo = 0;
  estado.comboEnfriar = 0;
  let tPot = 0;
  for (const p of estado.potenciadores) if (p.tipo === 'prod') tPot = Math.max(tPot, Math.min(p.restante, paso));
  const segundos = paso + (multPotenciador(estado, 'prod') - 1) * tPot;
  const prod = prodPorSegundo(estado, ef, reglas, false);
  sumarLuz(estado, prod.mult(segundos * Math.max(0, ef.eficienciaOffline)));
  autotoque(estado, paso, ef, reglas);
  gastarPotenciadores(estado, paso);
  autocompra(estado, paso, ef, reglas, sucesos);
  actualizarProfundidad(estado, ef, reglas, sucesos);
  sumarTiempo(estado, paso);
}

export function tocar(estado, ef, reglas, sucesos) {
  if (reglas.comboActivo) {
    estado.combo = Math.min(estado.combo + 1, ef.comboMax, MAX_COMBO);
    estado.comboEnfriar = ef.comboEspera;
  } else {
    estado.combo = 0;
    estado.comboEnfriar = 0;
  }
  const valor = valorToque(estado, ef, reglas, true);
  sumarLuz(estado, valor);
  estado.stats.toques += 1;
  return { ok: true, valor, combo: estado.combo, multCombo: multCombo(estado, ef, reglas) };
}
