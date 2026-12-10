// Desafíos: partidas con reglas cambiadas y premios permanentes (sobreviven a todas las capas).
// Se repiten sin techo: la meta sube con cada vez y el premio, pasado el nivel 5, crece más despacio.
import { D } from './num.js';
import { formatear } from './formato.js';
import { nivel, reiniciarPartida, zonaFraccion } from './emerger.js';
import { PISO_ESPERA } from './rarezas.js';

export const EMERSIONES_DESAFIOS = 3;
const NIVEL_LINEAL = 5;       // hasta acá el premio crece parejo
const PASO_META = 6;          // zonas más por cada vez que se superó

// Nivel que cuenta para el premio: parejo hasta NIVEL_LINEAL y logarítmico después.
export function nivelEfectivo(n) {
  return n <= NIVEL_LINEAL ? n : NIVEL_LINEAL + Math.log(1 + (n - NIVEL_LINEAL));
}

function desafio(id, nombre, reglas, metaBase, premio, aplicarReglas, aplicarPremio) {
  return Object.freeze({ id, nombre, reglas, metaBase, premio, aplicarReglas, aplicarPremio });
}

const pct = (x) => Math.round((x - 1) * 100);

// RITMO: las metas base y los premios. premio(n): texto del total con n (nivel efectivo) superados.
export const DESAFIOS = Object.freeze([
  desafio('oscuridad', 'Oscuridad', 'Tocar no da luz.', 20,
    (n) => `Toque ×${formatear(3 ** n)}`,
    (r) => { r.toqueDaLuz = false; },
    (ef, n) => { ef.toqueMult = ef.toqueMult.mult(D.de(3).pot(n)); }),
  desafio('marea-cara', 'Marea cara', 'Los costos crecen mucho más rápido.', 20,
    (n) => `Costos −${Math.round((1 - 0.95 ** n) * 100)} %`,
    (r) => { r.razonCostoExtra += 0.07; },
    (ef, n) => { ef.costoMult *= 0.95 ** n; }),
  desafio('pocos', 'Pocos y buenos', 'Solo podés tener 4 tipos de criaturas.', 18,
    (n) => `Hitos +${formatear(0.25 * n)}`,
    (r) => { r.maxTipos = 4; },
    (ef, n) => { ef.hitoMult += 0.25 * n; }),
  desafio('sin-hitos', 'Sin hitos', 'Los hitos de cantidad no multiplican.', 20,
    (n) => `Producción ×${formatear(2 ** n)}`,
    (r) => { r.hitosActivos = false; },
    (ef, n) => { ef.prodMult = ef.prodMult.mult(D.de(2).pot(n)); }),
  desafio('agua-densa', 'Agua densa', 'La producción queda elevada a 0,8.', 18,
    (n) => `Perlas ×${formatear(1.5 ** n)}`,
    (r) => { r.expProduccion *= 0.8; },
    (ef, n) => { ef.perlasMult = ef.perlasMult.mult(D.de(1.5).pot(n)); }),
  desafio('calma', 'Calma chicha', 'No hay eventos ni combo.', 22,
    (n) => `Eventos +${Math.round(25 * n)} %`,
    (r) => { r.eventosActivos = false; r.comboActivo = false; },
    (ef, n) => { ef.eventoFrecuencia *= 1 + 0.25 * n; ef.eventoRecompensa *= 1 + 0.25 * n; }),
  desafio('a-mano', 'A mano', 'No anda ninguna automatización.', 22,
    (n) => `Tope offline +${formatear(2 * n)} h`,
    (r) => { r.autosActivos = false; },
    (ef, n) => { ef.topeOfflineHoras += 2 * n; }),
  desafio('poca-luz', 'Poca hondura', 'Bajás la mitad de metros.', 16,
    (n) => `Metros ×${formatear(1.1 ** n)}`,
    (r) => { r.multMetros *= 0.5; },
    (ef, n) => { ef.metrosMult *= 1.1 ** n; }),
  desafio('mar-pelado', 'Mar pelado', 'No se pueden comprar mejoras de partida.', 20,
    (n) => `Espera entre rarezas −${Math.round((1 - Math.max(PISO_ESPERA, 0.95 ** n)) * 100)} %`,
    (r) => { r.mejorasActivas = false; },
    (ef, n) => { ef.rarezaEsperaMult *= 0.95 ** n; }),
  desafio('manos-quietas', 'Manos quietas', 'Las habilidades no cargan ni se usan.', 20,
    (n) => `Carga de habilidades +${pct(1.1 ** n)} %`,
    (r) => { r.habilidadesActivas = false; },
    (ef, n) => { ef.habilidadCarga *= 1.1 ** n; }),
  desafio('tormenta', 'Tormenta', 'Hay muchos más eventos, todo cuesta diez veces más y no hay combo.', 24,
    (n) => `Eventos duran +${pct(1.1 ** n)} %`,
    (r) => { r.eventoFrecuenciaMult *= 3; r.multCosto *= 10; r.comboActivo = false; },
    (ef, n) => { ef.eventoDuracion *= 1.1 ** n; }),
  desafio('penumbra', 'Penumbra', 'Tocar no da luz y no hay eventos.', 22,
    (n) => `Premio de guardianes ×${formatear(1.15 ** n)}`,
    (r) => { r.toqueDaLuz = false; r.eventosActivos = false; },
    (ef, n) => { ef.guardianPremio *= 1.15 ** n; }),
]);

const POR_ID = new Map(DESAFIOS.map((d) => [d.id, d]));

export const desafioPorId = (id) => (typeof id === 'string' ? POR_ID.get(id) : undefined);
export const desafiosDesbloqueados = (estado) => estado.stats.emersiones >= EMERSIONES_DESAFIOS;

export function metaDesafio(estado, id) {
  return POR_ID.get(id).metaBase + PASO_META * nivel(estado.desafiosHechos, id);
}

export function entrarDesafio(estado, id, sucesos) {
  const d = desafioPorId(id);
  if (!d) return { ok: false, motivo: 'Ese desafío no existe.' };
  if (!desafiosDesbloqueados(estado)) return { ok: false, motivo: 'Todavía no hay desafíos.' };
  if (estado.desafio !== null) return { ok: false, motivo: 'Ya estás en un desafío.' };
  estado.desafio = d.id;
  reiniciarPartida(estado, sucesos);
  return { ok: true };
}

export function abandonarDesafio(estado, sucesos) {
  if (estado.desafio === null) return { ok: false, motivo: 'No estás en un desafío.' };
  estado.desafio = null;
  reiniciarPartida(estado, sucesos);
  return { ok: true };
}

// Si se llegó a la meta del activo: premio, reinicio y suceso. Devuelve true si se completó.
export function revisarDesafio(estado, sucesos) {
  const d = desafioPorId(estado.desafio);
  if (!d) return false;
  if (estado.zona < metaDesafio(estado, d.id)) return false;
  const n = nivel(estado.desafiosHechos, d.id) + 1;
  estado.desafiosHechos[d.id] = n;
  estado.desafio = null;
  reiniciarPartida(estado, sucesos);
  sucesos.push({ tipo: 'desafio-completo', id: d.id, nombre: d.nombre, recompensa: d.premio(nivelEfectivo(n)), nivel: n });
  return true;
}

export function aplicarReglasDesafio(reglas, estado) {
  const d = desafioPorId(estado.desafio);
  if (d) d.aplicarReglas(reglas);
}

export function aplicarPremiosDesafios(ef, estado) {
  for (const d of DESAFIOS) {
    const n = nivel(estado.desafiosHechos, d.id);
    if (n > 0) d.aplicarPremio(ef, nivelEfectivo(n));
  }
}

export function infoListaDesafios(estado) {
  return DESAFIOS.map((d) => {
    const n = nivel(estado.desafiosHechos, d.id);
    const meta = metaDesafio(estado, d.id);
    const activo = estado.desafio === d.id;
    return {
      id: d.id, nombre: d.nombre, reglas: d.reglas, nivel: n,
      meta: `Llegar a la zona ${meta + 1}`,
      recompensa: n > 0 ? `${d.premio(nivelEfectivo(n + 1))} (ahora: ${d.premio(nivelEfectivo(n))})` : d.premio(1),
      hecho: n > 0,
      progreso: activo ? Math.min(1, zonaFraccion(estado.metros) / meta) : null,
    };
  });
}
