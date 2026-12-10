// Profundidad y zonas sin fin: metros, nombres y paletas.
import { TIPOS_DIBUJO } from './estado.js';

// metros = METROS_K × L², con L = log10(1 + luzPartida). Las zonas se reparten en
// (L − L_INICIO)² / L2_POR_ZONA: al principio, cuando la luz crece más rápido, quedan más separadas.
export const METROS_K = 10;
export const L_INICIO = 2.4;
export const L2_POR_ZONA = 6.5;
export const MAX_METROS = 1e15;
export const MAX_ZONA = 1e9;

export function metrosDe(luzPartida, ef, reglas) {
  const l = luzPartida.sumar(1).log10();
  const m = METROS_K * l * l * ef.metrosMult * reglas.multMetros;
  return Number.isFinite(m) && m > 0 ? Math.min(MAX_METROS, m) : 0;
}

export function metrosDeZona(z) {
  const n = Math.min(MAX_ZONA, Math.max(0, Math.floor(Number(z) || 0)));
  if (n === 0) return 0;
  const l = L_INICIO + Math.sqrt(n * L2_POR_ZONA);
  return METROS_K * l * l;
}

export function zonaDe(metros) {
  if (!(metros > 0)) return 0;
  const m = Math.min(MAX_METROS, metros);
  const sobre = Math.sqrt(m / METROS_K) - L_INICIO;
  if (sobre <= 0) return 0;
  let z = Math.min(MAX_ZONA, Math.floor((sobre * sobre) / L2_POR_ZONA));
  // Corrige el redondeo para que sean inversas exactas.
  if (z > 0 && metrosDeZona(z) > m) z--;
  if (z < MAX_ZONA && metrosDeZona(z + 1) <= m) z++;
  return z;
}

const LUGARES = [
  'Jardín', 'Bosque', 'Fosa', 'Pradera', 'Cañón', 'Cueva', 'Llanura', 'Corriente',
  'Arrecife', 'Grieta', 'Valle', 'Bahía', 'Sima', 'Pozo', 'Bruma', 'Catedral',
  'Laberinto', 'Mar', 'Velo', 'Hondonada', 'Cornisa', 'Planicie', 'Garganta', 'Cripta',
];
const DE_QUE = [
  'de medusas', 'sin eco', 'de sifonóforos', 'del silencio', 'de luz fría', 'de sal negra',
  'de las linternas', 'sin fondo', 'de cristal', 'de los ecos', 'de nieve marina', 'de plancton',
  'de las sombras', 'de agua quieta', 'sin nombre', 'de los colosos', 'de faroles', 'de humo frío',
  'de las anguilas', 'de coral dormido', 'del último azul', 'de burbujas lentas', 'de los susurros', 'de tinta',
];

// Mezcla entera determinista (uint32 ≠ 0).
function semillaDe(z) {
  let h = Math.imul(z ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) || 1;
}

// Pasos coprimos con 24: dos zonas seguidas nunca comparten lugar ni complemento.
function nombreDe(z) {
  if (z === 0) return 'Aguas someras';
  const vuelta = Math.floor(z / LUGARES.length);
  const lugar = LUGARES[(z * 7) % LUGARES.length];
  const deQue = DE_QUE[(z * 11 + vuelta * 5) % DE_QUE.length];
  return `${lugar} ${deQue}`;
}

export function datosZona(z) {
  const n = Math.min(MAX_ZONA, Math.max(0, Math.floor(Number(z) || 0)));
  const hue = (180 + n * 37) % 360;
  return {
    indice: n,
    nombre: nombreDe(n),
    hue,
    hue2: (hue + 40) % 360,
    criatura: TIPOS_DIBUJO[(n * 3 + 1) % TIPOS_DIBUJO.length],
    semilla: semillaDe(n),
  };
}
