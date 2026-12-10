// Reglas del aviso de respaldo y de la persistencia. Puro: la hora llega siempre como parámetro (ms).
export const DIA_MS = 86400000;
export const POSPONER_DIAS = 3;
export const MIN_JUGADO = 1800;   // s: no avisa en la primera media hora
export const MIN_PROGRESO = 600;  // s jugados desde el último respaldo

const horaValida = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

// Si nunca hubo respaldo, cuenta desde la primera vez que se abre.
export function iniciarRespaldo(estado, ahoraMs) {
  const r = estado.respaldo;
  if (horaValida(ahoraMs) && r.ultimo === 0 && r.desde === 0) r.desde = ahoraMs;
}

export function marcarRespaldo(estado, ahoraMs) {
  if (!horaValida(ahoraMs)) return;
  const r = estado.respaldo;
  r.ultimo = ahoraMs;
  r.posponer = 0;
  r.jugado = estado.stats.tiempoJugado;
}

export function posponerRespaldo(estado, ahoraMs) {
  if (horaValida(ahoraMs)) estado.respaldo.posponer = ahoraMs + POSPONER_DIAS * DIA_MS;
}

export function marcarPersistencia(estado) {
  estado.respaldo.persistPedido = true;
}

export function infoRespaldo(estado, ahoraMs) {
  const r = estado.respaldo;
  const cada = estado.ajustes.respaldoCada;
  const base = { avisar: false, dias: 0, ultimo: r.ultimo, cada, persistPedido: r.persistPedido };
  if (!horaValida(ahoraMs)) return base;
  const ref = Math.max(r.ultimo, r.desde);
  if (ref <= 0 || ahoraMs < ref) return base;
  const dias = Math.floor((ahoraMs - ref) / DIA_MS);
  const jugado = estado.stats.tiempoJugado;
  const avisar = cada > 0
    && ahoraMs - ref >= cada * DIA_MS
    && ahoraMs >= r.posponer
    && jugado >= MIN_JUGADO
    && jugado - r.jugado >= MIN_PROGRESO
    && estado.guardian.activo === null;
  return { ...base, avisar, dias };
}
