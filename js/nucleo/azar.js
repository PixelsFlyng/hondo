// mulberry32 sobre estado.azar (uint32): cada llamada lo avanza.

export function azar(estado) {
  const a = (estado.azar + 0x6D2B79F5) >>> 0 || 1;
  estado.azar = a;
  let t = Math.imul(a ^ (a >>> 15), a | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function azarEntre(estado, min, max) {
  return min + azar(estado) * (max - min);
}

export function azarEntero(estado, min, max) {
  return min + Math.floor(azar(estado) * (max - min + 1));
}

export function azarElegir(estado, lista) {
  return lista[Math.floor(azar(estado) * lista.length)];
}

export function azarPonderado(estado, pesos) {
  let total = 0;
  for (const p of pesos) if (p > 0) total += p;
  const r = azar(estado) * total;
  if (total <= 0) return 0;
  let acum = 0;
  for (let i = 0; i < pesos.length; i++) {
    if (pesos[i] > 0) acum += pesos[i];
    if (r < acum) return i;
  }
  return pesos.length - 1;
}
