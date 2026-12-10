// Secretos: algunos se descubren con gestos (los detecta la interfaz) y otros por el estado.
// Ninguno se explica en la interfaz; la pista es críptica y recién aparece con 3 descubiertos.

const MAX_SECRETOS = 50;

function s(id, nombre, pista, tipo, cumple) {
  return Object.freeze({ id, nombre, pista, tipo, ...(cumple ? { cumple } : {}) });
}

const capicua = (n) => {
  if (!(n >= 1e4 && n < 1e9)) return false;
  const t = String(n);
  return t === [...t].reverse().join('');
};

export const SECRETOS = Object.freeze([
  s('secreto-nombre', 'Llamar por el nombre', 'Algunas aguas responden si repetís su nombre.', 'interaccion'),
  s('secreto-quieto', 'El que espera', 'El mar se muestra cuando dejás de pedirle cosas.', 'interaccion'),
  s('secreto-mantener', 'Mano en el vidrio', 'A veces conviene no soltar.', 'interaccion'),
  s('secreto-madrugada', 'Hora de los insomnes', 'Hay una hora en que el fondo está despierto.', 'interaccion'),
  s('secreto-ambiente', 'Pastor de peces', 'Lo que nada alrededor también se deja mover.', 'interaccion'),
  s('secreto-esquinas', 'Vuelta al marco', 'Los bordes guardan un orden.', 'interaccion'),
  s('secreto-espejo', 'Mismo número', 'Cinco iguales hacen un reflejo.', 'nucleo',
    (e) => e.criaturas[0] >= 7 && e.criaturas.slice(0, 5).every((c) => c === e.criaturas[0])),
  s('secreto-cuatro', 'Cuatro a la vez', 'Todo encendido, aunque sea un instante.', 'nucleo',
    (e) => e.habilidades.activa.every((a) => a > 0)),
  s('secreto-austero', 'Hondo sin ayudas', 'Se puede bajar con las manos vacías.', 'nucleo',
    (e) => e.zona >= 20 && e.mejoras.length === 0 && e.desafio === null),
  s('secreto-perfecto', 'Sin una gota de apuro', 'Hay victorias que se ganan sobrando tiempo.', 'nucleo'),
  s('secreto-gemelas', 'Dos iguales', 'Lo raro, repetido, se vuelve señal.', 'nucleo',
    (e) => e.rarezas.some((r) => r >= 2)),
  s('secreto-capicua', 'De ida y vuelta', 'Hay cifras que se leen igual desde cualquier orilla.', 'nucleo',
    (e) => capicua(Math.floor(e.luz.aNumero()))),
]);

export const SECRETOS_INTERACCION = Object.freeze(SECRETOS.filter((x) => x.tipo === 'interaccion').map((x) => x.id));

const POR_ID = new Map(SECRETOS.map((x) => [x.id, x]));

function agregar(estado, id, sucesos) {
  if (estado.secretos.includes(id) || estado.secretos.length >= MAX_SECRETOS) return false;
  estado.secretos.push(id);
  sucesos.push({ tipo: 'secreto', id, nombre: POR_ID.get(id).nombre });
  return true;
}

export function descubrirSecreto(estado, id, sucesos) {
  if (typeof id !== 'string' || !SECRETOS_INTERACCION.includes(id)) return { ok: false, nuevo: false };
  return { ok: true, nuevo: agregar(estado, id, sucesos) };
}

// Una vez por segundo: los que se leen del estado.
export function revisarSecretos(estado, sucesos) {
  for (const x of SECRETOS) {
    if (x.cumple && !estado.secretos.includes(x.id) && x.cumple(estado)) agregar(estado, x.id, sucesos);
  }
}

export function secretosDeSucesos(estado, lista, sucesos) {
  for (const su of lista) {
    if (su.tipo === 'guardian-fin' && su.vencido === true && su.fraccion > 0.8) agregar(estado, 'secreto-perfecto', sucesos);
  }
}
