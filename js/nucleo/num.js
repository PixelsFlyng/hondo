// Números no negativos grandes: mantisa en [1, 10) y exponente entero (|e| <= 1e15).
// Inmutables. Ninguna operación devuelve NaN ni Infinity: lo que se pasa del tope queda en el tope.

const MAX_E = 1e15;
const TEXTO_CANONICO = /^(?:0|[1-9](?:\.\d{1,17})?e(?:0|-?[1-9]\d{0,15}))$/;

function normalizar(m, e) {
  if (!(m > 0) || !Number.isFinite(m) || Number.isNaN(e)) return CERO;
  if (m < 1e-300) { m *= 1e300; e -= 300; }
  else if (m >= 1e300) { m /= 1e300; e += 300; }
  const s = Math.floor(Math.log10(m));
  m /= 10 ** s;
  e += s;
  if (m >= 10) { m /= 10; e += 1; }
  else if (m < 1) { m *= 10; e -= 1; }
  if (e > MAX_E) return TOPE;
  if (e < -MAX_E) return CERO;
  return new D(m, e, true);
}

export class D {
  constructor(m, e, _interno) {
    if (_interno !== true) {
      const d = normalizar(m, e);
      this.m = d.m;
      this.e = d.e;
    } else {
      this.m = m;
      this.e = e;
    }
    Object.freeze(this);
  }

  static de(x) {
    if (x instanceof D) return x;
    if (typeof x === 'number') {
      if (!Number.isFinite(x) || x < 0) throw new RangeError('Número no válido');
      return normalizar(x, 0);
    }
    if (typeof x === 'string') {
      const d = D.desdeTexto(x);
      if (d === null) throw new RangeError('Texto no válido');
      return d;
    }
    throw new RangeError('Valor no válido');
  }

  static desdeTexto(s) {
    if (typeof s !== 'string' || s.length > 40 || !TEXTO_CANONICO.test(s)) return null;
    if (s === '0') return CERO;
    const i = s.indexOf('e');
    const e = Number(s.slice(i + 1));
    if (Math.abs(e) > MAX_E) return null;
    return normalizar(Number(s.slice(0, i)), e);
  }

  static desdeLog10(x) {
    if (typeof x !== 'number' || !Number.isFinite(x)) throw new RangeError('Logaritmo no válido');
    if (x > MAX_E) return TOPE;
    if (x < -MAX_E) return CERO;
    const e = Math.floor(x);
    return normalizar(10 ** (x - e), e);
  }

  static max(a, b) { return D.de(a).cmp(b) >= 0 ? D.de(a) : D.de(b); }
  static min(a, b) { return D.de(a).cmp(b) <= 0 ? D.de(a) : D.de(b); }

  esCero() { return this.m === 0; }

  cmp(x) {
    const o = D.de(x);
    if (this.m === 0) return o.m === 0 ? 0 : -1;
    if (o.m === 0) return 1;
    if (this.e !== o.e) return this.e > o.e ? 1 : -1;
    if (this.m === o.m) return 0;
    return this.m > o.m ? 1 : -1;
  }
  mayor(x) { return this.cmp(x) > 0; }
  mayorIg(x) { return this.cmp(x) >= 0; }
  menor(x) { return this.cmp(x) < 0; }
  menorIg(x) { return this.cmp(x) <= 0; }
  igual(x) { return this.cmp(x) === 0; }

  sumar(x) {
    const o = D.de(x);
    if (o.m === 0) return this;
    if (this.m === 0) return o;
    const [g, c] = this.e >= o.e ? [this, o] : [o, this];
    const dif = g.e - c.e;
    if (dif > 17) return g;
    return normalizar(g.m + c.m / 10 ** dif, g.e);
  }

  restar(x) {
    const o = D.de(x);
    if (o.m === 0) return this;
    if (this.cmp(o) <= 0) return CERO;
    const dif = this.e - o.e;
    if (dif > 17) return this;
    return normalizar(this.m - o.m / 10 ** dif, this.e);
  }

  mult(x) {
    const o = D.de(x);
    if (this.m === 0 || o.m === 0) return CERO;
    return normalizar(this.m * o.m, this.e + o.e);
  }

  div(x) {
    const o = D.de(x);
    if (o.m === 0) throw new RangeError('División por cero');
    if (this.m === 0) return CERO;
    return normalizar(this.m / o.m, this.e - o.e);
  }

  pot(n) {
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) throw new RangeError('Exponente no válido');
    if (n === 0) return UNO;
    if (this.m === 0) return CERO;
    const le = this.e * n;
    if (le > MAX_E + 1) return TOPE;
    if (le < -MAX_E - 1) return CERO;
    if (Math.log10(this.m) * n < 300) {
      const ie = Math.floor(le);
      return normalizar(Math.pow(this.m, n) * 10 ** (le - ie), ie);
    }
    return D.desdeLog10(le + Math.log10(this.m) * n);
  }

  raiz() {
    if (this.m === 0) return CERO;
    const impar = Math.abs(this.e % 2) === 1;
    return normalizar(Math.sqrt(impar ? this.m * 10 : this.m), (impar ? this.e - 1 : this.e) / 2);
  }

  log10() {
    return this.m === 0 ? -Infinity : this.e + Math.log10(this.m);
  }

  piso() {
    if (this.m === 0 || this.e >= 17) return this;
    if (this.e < 0) return CERO;
    return normalizar(Math.floor(this.m * 10 ** this.e), 0);
  }

  aNumero() {
    if (this.m === 0) return 0;
    if (this.e > 308) return Number.MAX_VALUE;
    const v = Number(`${this.m}e${this.e}`);
    return Number.isFinite(v) ? v : Number.MAX_VALUE;
  }

  toString() {
    return this.m === 0 ? '0' : `${this.m}e${this.e}`;
  }

  toJSON() { return this.toString(); }
}

export const CERO = new D(0, 0, true);
export const UNO = new D(1, 0, true);
const TOPE = new D(9.99, MAX_E, true);
D.CERO = CERO;
D.UNO = UNO;
