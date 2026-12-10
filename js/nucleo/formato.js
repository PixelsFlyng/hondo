import { D } from './num.js';

export const SUFIJOS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

function aD(x) {
  if (x instanceof D) return x;
  return typeof x === 'number' && Number.isFinite(x) && x >= 0 ? D.de(x) : D.CERO;
}

function coma(s) {
  return s.replace('.', ',');
}

function cientifica(m, e) {
  let t = m.toFixed(2);
  if (t === '10.00') { t = '1.00'; e += 1; }
  return `${coma(t)}e${e}`;
}

export function formatear(x, notacion = 'sufijos') {
  const d = aD(x);
  if (d.esCero()) return '0';
  let { m, e } = d;
  if (e < 3) {
    const v = m * 10 ** e;
    if (v < 0.01) return '0';
    const s = v.toPrecision(3);
    if (Number(s) < 1000) {
      return coma(s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s);
    }
    m = 1;
    e = 3;
  }
  if (notacion === 'cientifica') return cientifica(m, e);
  let idx = Math.floor(e / 3);
  let mant = m * 10 ** (e - 3 * idx);
  let s = mant.toPrecision(3);
  if (Number(s) >= 1000) {
    idx += 1;
    s = '1.00';
  }
  if (idx >= SUFIJOS.length) return cientifica(m, e);
  return `${coma(s)} ${SUFIJOS[idx]}`;
}

export function formatearEntero(n) {
  const v = n instanceof D ? n.aNumero() : n;
  if (typeof v !== 'number' || !Number.isFinite(v)) return '0';
  const t = BigInt(Math.trunc(v)).toString();
  return t.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

// Clase de CSS según el largo del texto de un número: los muy largos se achican, nunca se parten.
export function claseNumero(texto) {
  const n = typeof texto === 'string' ? texto.length : 0;
  if (n >= 16) return 'num-xl';
  return n >= 11 ? 'num-largo' : '';
}

const dos = (n) => String(n).padStart(2, '0');

export function formatearTiempo(seg) {
  if (typeof seg !== 'number' || !Number.isFinite(seg) || seg <= 0) return '0 s';
  const t = Math.floor(seg);
  if (t < 60) return `${t} s`;
  if (t < 3600) return `${Math.floor(t / 60)} min ${dos(t % 60)} s`;
  if (t < 86400) return `${Math.floor(t / 3600)} h ${dos(Math.floor((t % 3600) / 60))} min`;
  return `${formatearEntero(Math.floor(t / 86400))} d ${Math.floor((t % 86400) / 3600)} h`;
}

export function formatearMetros(m, notacion = 'sufijos') {
  const d = aD(m);
  if (d.menor(1e6)) return `${formatearEntero(Math.floor(d.aNumero()))} m`;
  return `${formatear(d, notacion)} m`;
}

export function formatearMult(x, notacion = 'sufijos') {
  return `×${formatear(x, notacion)}`;
}
