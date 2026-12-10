import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const sw = readFileSync(join(RAIZ, 'sw.js'), 'utf8');
const bloque = sw.slice(sw.indexOf('const ARCHIVOS')).split('];')[0];
const lista = [...bloque.matchAll(/'([^']+)'/g)].map((m) => m[1]);

function archivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : [p];
  });
}

// Mientras la ola 2 no cree sus archivos, "todo lo de ARCHIVOS existe" falla: es esperado.
test('la versión del service worker es hondo-v4-1', () => {
  assert.match(sw, /const VERSION = 'hondo-v4-1';/);
});

test('todo archivo de js/ y styles/ está en ARCHIVOS', () => {
  for (const carpeta of ['js', 'styles']) {
    for (const f of archivos(join(RAIZ, carpeta))) {
      const rel = relative(RAIZ, f).replaceAll('\\', '/');
      assert.ok(lista.includes(rel), `falta en ARCHIVOS: ${rel}`);
    }
  }
});

test('todo lo de ARCHIVOS existe', () => {
  for (const a of lista) {
    if (a === './') continue;
    assert.ok(existsSync(join(RAIZ, a)), `no existe: ${a}`);
  }
});

test('ARCHIVOS no tiene repetidos', () => {
  assert.equal(new Set(lista).size, lista.length);
});

// S13: solo un cliente del propio origen, con exactamente { tipo: 'activar' }, activa.
test('el service worker ignora mensajes de otro origen o con otra forma', async () => {
  const vm = await import('node:vm');
  let activado = 0;
  let oyente;
  const self = {
    location: { origin: 'https://hondo.example' },
    skipWaiting: () => { activado++; },
    clients: { claim() {} },
    addEventListener: (t, f) => { if (t === 'message') oyente = f; },
  };
  vm.runInNewContext(sw, { self, URL, Request, caches: {}, fetch() {} });
  const propio = { url: 'https://hondo.example/index.html' };
  const ajeno = { url: 'https://otro.example/x' };
  const casos = [
    [{ tipo: 'activar' }, ajeno, 0], [{ tipo: 'activar' }, undefined, 0], [{ tipo: 'activar' }, { url: 5 }, 0],
    [{ tipo: 'activar', extra: 1 }, propio, 0], ['activar', propio, 0], [null, propio, 0], [{ tipo: {} }, propio, 0],
    [{ tipo: 'activar' }, propio, 1],
  ];
  for (const [data, source, esperado] of casos) {
    activado = 0;
    oyente({ data, source, origin: source === propio ? 'https://hondo.example' : 'https://otro.example' });
    assert.equal(activado, esperado, JSON.stringify(data));
  }
});
