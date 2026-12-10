// Mejoras de partida (una sola compra, se pierden al emerger): datos.
import { D } from './num.js';
import { CRIATURAS, SINERGIAS, textoSinergia } from './criaturas.js';

export { SINERGIAS } from './criaturas.js';

export const GRUPOS_MEJORA = ['criatura', 'toque', 'sinergia', 'eventos', 'habilidad'];

const NIVELES_CRIATURA = [
  { cantidad: 10, mult: 2, costo: 1e5 },     // RITMO: costo = costoBase × costo
  { cantidad: 50, mult: 3, costo: 1e9 },     // RITMO
];
const COSTO_SINERGIA = 1e7;                 // RITMO: × el costoBase mayor de las dos
const CANT_SINERGIA = 25;                   // RITMO: cuántas de `de` hacen falta para verla

// Dos nombres por criatura, en el orden de CRIATURAS.
const NOMBRES_CRIATURA = [
  ['Chispa doble', 'Marea de chispas'],
  ['Nube espesa', 'Farol de feria'],
  ['Latido fuerte', 'Corazón de vidrio'],
  ['Lámpara nueva', 'Faro de bolsillo'],
  ['Vidrio pulido', 'Cristal vivo'],
  ['Cadena larga', 'Colonia sin fin'],
  ['Colmillos de luz', 'Panza estrellada'],
  ['Orejas brillantes', 'Aleteo de luz'],
  ['Caña afinada', 'Carnada de sol'],
  ['Paciencia vieja', 'Rosa encendido'],
  ['Peines finos', 'Arcoíris lento'],
  ['Ojo abierto', 'Mirada del fondo'],
];

const NOMBRES_SINERGIA = [
  'Banquete de motas', 'Nube y latido', 'Lámparas en fila', 'Reflejo en el vidrio',
  'Cadena transparente', 'Señuelo largo', 'Persecución', 'Orejas atentas',
  'Carnada compartida', 'Paso lento', 'Peine del gigante', 'El ojo que enciende',
];

function mejora(id, nombre, descripcion, grupo, costo, condicion, pista, aplicar, criaturas = []) {
  return Object.freeze({
    id, nombre, descripcion, grupo, costo: D.de(costo), condicion, pista, aplicar, criaturas: Object.freeze(criaturas),
  });
}

function mejorasDeCriatura() {
  const lista = [];
  CRIATURAS.forEach((c, i) => {
    NIVELES_CRIATURA.forEach((n, k) => {
      lista.push(mejora(
        `${c.id}-${k + 1}`, NOMBRES_CRIATURA[i][k], `${c.nombre} rinde ×${n.mult}.`, 'criatura',
        c.costoBase.mult(n.costo),
        (estado) => estado.criaturas[i] >= n.cantidad,
        `Mejorá ${c.nombre} a ${n.cantidad} para verla.`,
        (ef) => { ef.prodMultCriatura[i] = ef.prodMultCriatura[i].mult(n.mult); },
        [i],
      ));
    });
  });
  return lista;
}

// Las sinergias no tocan ef acá: aplicarMejoras (mejoras.js) carga ef.sinergias con las compradas.
function mejorasDeSinergia() {
  return SINERGIAS.map((s, k) => {
    const de = CRIATURAS[s.de];
    const a = CRIATURAS[s.a];
    return mejora(
      s.mejora, NOMBRES_SINERGIA[k], `${textoSinergia(s)}.`, 'sinergia',
      D.max(de.costoBase, a.costoBase).mult(COSTO_SINERGIA),
      (estado) => estado.criaturas[s.de] >= CANT_SINERGIA && estado.criaturas[s.a] >= 1,
      `Juntá ${CANT_SINERGIA} ${de.nombre} y conseguí ${a.nombre} para verla.`,
      () => {},
      [s.de, s.a],
    );
  });
}

const OTRAS = [
  // Toque
  mejora('dedos-de-luz', 'Dedos de luz', 'Cada toque rinde ×2.', 'toque', 100,   // RITMO
    (e) => e.stats.toques >= 30, 'Tocá la criatura 30 veces para verla.',
    (ef) => { ef.toqueMult = ef.toqueMult.mult(2); }),
  mejora('toque-hondo', 'Toque hondo', 'Cada toque suma un 3 % más de tu producción.', 'toque', 1e12,   // RITMO
    (e) => e.stats.toques >= 300, 'Tocá la criatura 300 veces para verla.',
    (ef) => { ef.toqueFraccionProd += 0.03; }),
  mejora('combo-largo', 'Combo largo', 'El combo llega 25 niveles más alto.', 'toque', 1e14,   // RITMO
    (e) => e.stats.comboMax >= 40, 'Llegá a un combo de 40 para verla.',
    (ef) => { ef.comboMax += 25; }),
  mejora('toque-brillante', 'Toque brillante', 'Cada toque rinde ×3.', 'toque', 1e18,   // RITMO
    (e) => e.stats.toques >= 3000, 'Tocá la criatura 3000 veces para verla.',
    (ef) => { ef.toqueMult = ef.toqueMult.mult(3); }),
  // Eventos
  mejora('cebo', 'Cebo', 'Lo que atrapás rinde un 50 % más.', 'eventos', 1e9,   // RITMO
    (e) => e.stats.eventos >= 1, 'Atrapá algo que pase para verla.',
    (ef) => { ef.eventoRecompensa *= 1.5; }),
  mejora('senuelo', 'Señuelo', 'Lo que pasa nadando aparece un 25 % más seguido.', 'eventos', 1e12,   // RITMO
    (e) => e.stats.eventos >= 5, 'Atrapá 5 cosas que pasen para verla.',
    (ef) => { ef.eventoFrecuencia *= 1.25; }),
  mejora('agua-quieta', 'Agua quieta', 'Lo que pasa nadando se queda un 50 % más.', 'eventos', 1e15,   // RITMO
    (e) => e.stats.eventos >= 15, 'Atrapá 15 cosas que pasen para verla.',
    (ef) => { ef.eventoDuracion *= 1.5; }),
  // Habilidades
  mejora('pulso-rapido', 'Pulso rápido', 'Las habilidades cargan un 50 % más rápido.', 'habilidad', 1e7,   // RITMO
    (e) => e.stats.habilidades >= 1, 'Usá una habilidad para verla.',
    (ef) => { ef.habilidadCarga *= 1.5; }),
  mejora('eco-largo', 'Eco largo', 'Las habilidades duran un 50 % más.', 'habilidad', 1e10,   // RITMO
    (e) => e.stats.habilidades >= 5, 'Usá habilidades 5 veces para verla.',
    (ef) => { ef.habilidadDuracion *= 1.5; }),
  mejora('fuerza-honda', 'Fuerza honda', 'Las habilidades rinden un 25 % más.', 'habilidad', 1e13,   // RITMO
    (e) => e.stats.habilidades >= 15, 'Usá habilidades 15 veces para verla.',
    (ef) => { ef.habilidadPotencia *= 1.25; }),
];

export const MEJORAS = Object.freeze([...mejorasDeCriatura(), ...mejorasDeSinergia(), ...OTRAS]);
export const MEJORA_POR_ID = new Map(MEJORAS.map((m) => [m.id, m]));
