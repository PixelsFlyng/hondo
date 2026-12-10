// Guardianes: cada 10 zonas aparece uno que se vence tocándolo a tiempo. Irse nunca quita nada.
import { D } from './num.js';
import { TIPOS_GUARDIAN } from './estado.js';
import { formatear, formatearMult } from './formato.js';
import { CRIATURAS } from './criaturas.js';
import { prodPorSegundo, sumarLuz, valorToque } from './produccion.js';
import { criaturaAlAzar, darRareza, rarezaLista } from './rarezas.js';
import { toquesFrenesi } from './habilidades.js';

export const GUARDIAN_CADA = 10;         // zonas entre guardianes
const VIDA_BASE = 20;                    // RITMO: golpes del primero
const VIDA_POR_GUARDIAN = 2;             // RITMO: golpes de más por cada 10 zonas
const VIDA_TOPE = 120;                   // RITMO
const DURACION = 20;                     // RITMO: s para vencerlo
const ESPERA = 300;                      // RITMO: s hasta que pueda aparecer otro
const DANIO_AUTO = 0.1;                  // RITMO: daño de cada toque automático
const PREMIO_PROD = 0.02;                // RITMO: producción ×(1 + 0,02) por cada 10 zonas de la más honda vencida
const PREMIO_LUZ_SEG = 10;               // RITMO: luz del premio, en s de producción
const REINTENTO_SEG = 30;                // RITMO: costo del reintento, en s de producción
const COSTO_MIN = 100;
const MAX_ZONA = 1e9;

const DATOS = {
  anguilon: ['Anguilón', 'Una anguila larga como un tren, con faroles en el lomo.'],
  'pulpo-sombra': ['Pulpo sombra', 'Tiñe el agua de negro y espera adentro.'],
  'medusa-reina': ['Medusa reina', 'Arrastra una corona de tentáculos encendidos.'],
  'cangrejo-farol': ['Cangrejo farol', 'Camina el fondo con una pinza que alumbra.'],
  serpiente: ['Serpiente de las grietas', 'Sale de las grietas cuando nadie mira.'],
  'ojo-hondo': ['Ojo hondo', 'Nadie sabe de quién es ese ojo. Mira.'],
};

export const GUARDIANES = Object.freeze(TIPOS_GUARDIAN.map((id) => Object.freeze({
  id, nombre: DATOS[id][0], descripcion: DATOS[id][1],
})));
const POR_ID = new Map(GUARDIANES.map((g) => [g.id, g]));
const nombreDe = (tipo) => POR_ID.get(tipo)?.nombre || '???';

// Siempre un tipo válido, aunque la zona no sea múltiplo de 10 (una partida importada a mano).
function tipoDeZona(zona) {
  const n = TIPOS_GUARDIAN.length;
  const k = Math.floor(zona / GUARDIAN_CADA) - 1;
  return TIPOS_GUARDIAN[((k % n) + n) % n];
}

function multPremio(vencidoMax, ef) {
  return D.de(1 + PREMIO_PROD * Math.max(0, ef.guardianPremio)).pot(Math.floor(vencidoMax / GUARDIAN_CADA));
}

function textoPremio(estado, zona, ef) {
  const v = estado.guardian.vencidoMax;
  if (zona <= v) return 'Una criatura brillante';
  const salto = multPremio(zona, ef).div(multPremio(v, ef));
  return `Producción ${formatearMult(salto, estado.ajustes.notacion)} para siempre`;
}

function aparecer(estado, zona, ef, sucesos) {
  const g = estado.guardian;
  const golpes = Math.min(VIDA_TOPE, VIDA_BASE + (VIDA_POR_GUARDIAN * zona) / GUARDIAN_CADA);
  const vidaMax = Math.min(1e15, Math.max(1, golpes / Math.max(ef.guardianDanio, 1e-3)));
  const duracion = Math.min(600, Math.max(1, DURACION * ef.guardianTiempo));
  const tipo = tipoDeZona(zona);
  g.activo = { tipo, zona, vida: vidaMax, vidaMax, restante: duracion, duracion };
  g.ultimo = Math.max(g.ultimo, zona);
  // Uno más hondo reemplaza al que se escapó: el reintento ya no daría nada mejor.
  if (zona > g.escapado) g.escapado = 0;
  sucesos.push({ tipo: 'guardian-aparece', guardian: tipo, nombre: nombreDe(tipo), zona });
}

// Una vez por segundo y nunca en la ausencia.
export function revisarGuardian(estado, ef, reglas, sucesos) {
  const g = estado.guardian;
  if (g.activo !== null || g.espera > 0 || estado.stats.zonaMax < GUARDIAN_CADA) return false;
  const zona = Math.min(MAX_ZONA, Math.floor(estado.zona / GUARDIAN_CADA) * GUARDIAN_CADA);
  if (zona < GUARDIAN_CADA || zona <= g.ultimo) return false;
  aparecer(estado, zona, ef, sucesos);
  return true;
}

function irse(estado, sucesos) {
  const g = estado.guardian;
  const a = g.activo;
  g.activo = null;
  g.escapado = a.zona;
  g.espera = ESPERA;
  sucesos.push({ tipo: 'guardian-fin', guardian: a.tipo, nombre: nombreDe(a.tipo), zona: a.zona, vencido: false, premio: null, fraccion: 0 });
}

function vencer(estado, ef, reglas, sucesos) {
  const g = estado.guardian;
  const a = g.activo;
  const fmt = (x) => formatear(x, estado.ajustes.notacion);
  g.activo = null;
  g.espera = ESPERA;
  estado.stats.guardianes += 1;
  const porProd = prodPorSegundo(estado, ef, reglas).mult(PREMIO_LUZ_SEG);
  const luz = D.max(porProd, valorToque(estado, ef, reglas, false).mult(PREMIO_LUZ_SEG)).mult(Math.max(0, ef.guardianPremio));
  sumarLuz(estado, luz);
  let premio = `+${fmt(luz)} de luz`;
  if (a.zona > g.vencidoMax) {
    premio = `${textoPremio(estado, a.zona, ef)} y ${premio}`;
    g.vencidoMax = a.zona;
  } else {
    const i = rarezaLista(estado, 0) ? criaturaAlAzar(estado) : -1;
    if (i >= 0 && darRareza(estado, i, 'guardian', sucesos, ef)) premio = `¡${CRIATURAS[i].nombre} brillante! y ${premio}`;
  }
  if (a.zona === g.escapado) g.escapado = 0;
  sucesos.push({
    tipo: 'guardian-fin', guardian: a.tipo, nombre: nombreDe(a.tipo), zona: a.zona, vencido: true,
    premio, fraccion: a.duracion > 0 ? Math.min(1, a.restante / a.duracion) : 0,
  });
}

export function actualizarGuardian(estado, dt, ef, reglas, sucesos, offline = false) {
  if (!(dt > 0) || !Number.isFinite(dt)) return;
  const g = estado.guardian;
  g.espera = Math.max(0, g.espera - dt);
  const a = g.activo;
  if (a === null) return;
  if (offline) {
    irse(estado, sucesos);
    return;
  }
  const auto = (reglas.autosActivos ? Math.max(0, ef.autotoquePorSeg) : 0) + toquesFrenesi(estado, ef);
  if (auto > 0) {
    a.vida = Math.max(0, a.vida - auto * DANIO_AUTO * dt);
    if (a.vida <= 0) {
      vencer(estado, ef, reglas, sucesos);
      return;
    }
  }
  a.restante = Math.max(0, a.restante - dt);
  if (a.restante <= 0) irse(estado, sucesos);
}

export function golpearGuardian(estado, ef, reglas, sucesos) {
  const a = estado.guardian.activo;
  if (a === null) return { ok: false, vencido: false, danio: 0, motivo: 'No hay ningún guardián.' };
  const danio = Math.min(1, a.vida);
  a.vida = Math.max(0, a.vida - 1);
  if (a.vida > 0) return { ok: true, vencido: false, danio };
  vencer(estado, ef, reglas, sucesos);
  return { ok: true, vencido: true, danio };
}

export function costoReintento(estado, ef, reglas) {
  return D.max(D.de(COSTO_MIN), prodPorSegundo(estado, ef, reglas).mult(REINTENTO_SEG)).piso();
}

export function reintentarGuardian(estado, ef, reglas, sucesos) {
  const g = estado.guardian;
  if (g.activo !== null) return { ok: false, motivo: 'Ya hay un guardián acá.' };
  if (!(g.escapado > 0)) return { ok: false, motivo: 'No hay ningún guardián para reintentar.' };
  const costo = costoReintento(estado, ef, reglas);
  if (estado.luz.menor(costo)) return { ok: false, motivo: 'No te alcanza la luz.' };
  estado.luz = estado.luz.restar(costo);
  aparecer(estado, g.escapado, ef, sucesos);
  return { ok: true };
}

// Premio permanente: producción por cada 10 zonas de la más honda vencida.
export function aplicarGuardianes(ef, estado) {
  if (estado.guardian.vencidoMax >= GUARDIAN_CADA) ef.prodMult = ef.prodMult.mult(multPremio(estado.guardian.vencidoMax, ef));
}

export function infoGuardian(estado, ef, reglas) {
  const g = estado.guardian;
  const a = g.activo;
  if (a !== null) {
    return {
      activo: {
        guardian: a.tipo, nombre: nombreDe(a.tipo), zona: a.zona, vida: a.vida, vidaMax: a.vidaMax,
        restante: a.restante, duracion: a.duracion, premio: textoPremio(estado, a.zona, ef),
      },
      reintento: null,
    };
  }
  if (!(g.escapado > 0)) return { activo: null, reintento: null };
  const costo = costoReintento(estado, ef, reglas);
  return { activo: null, reintento: { zona: g.escapado, costo, asequible: estado.luz.mayorIg(costo) } };
}
