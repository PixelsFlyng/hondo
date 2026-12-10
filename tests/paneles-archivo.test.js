import test from 'node:test';
import assert from 'node:assert/strict';
import { revisarArchivo, revisarTexto, MAX_ARCHIVO, bajarPartida } from '../js/ui/ajustes-partida.js';
import { importarCodigo, exportarCodigo } from '../js/nucleo/guardado.js';
import { estadoNuevo } from '../js/nucleo/estado.js';
import { ventana } from '../js/ui/estadisticas.js';

const ok = { name: 'hondo-partida-2026-11-17.txt', size: 1200, type: 'text/plain' };

test('un .txt normal pasa, con tipo vacío también', () => {
  assert.equal(revisarArchivo(ok).ok, true);
  assert.equal(revisarArchivo({ ...ok, type: '' }).ok, true);
});

test('archivo vacío, de más de 1 MB, .png o con otro tipo se rechazan con motivo', () => {
  for (const f of [
    { ...ok, size: 0 },
    { ...ok, size: MAX_ARCHIVO + 1 },
    { ...ok, name: 'foto.png', type: 'image/png' },
    { ...ok, name: 'partida.png' },
    { ...ok, type: 'image/png' },
    { ...ok, size: NaN },
    null,
    'texto',
  ]) {
    const r = revisarArchivo(f);
    assert.equal(r.ok, false);
    assert.ok(r.motivo);
  }
  assert.equal(revisarArchivo({ ...ok, size: MAX_ARCHIVO }).ok, true);
});

test('un binario (caracteres de control) o un texto vacío se rechazan', () => {
  assert.equal(revisarTexto('HONDO2:abc').ok, true);
  assert.equal(revisarTexto('HONDO2:abc\r\n\tfin').ok, true);
  assert.equal(revisarTexto('PNG\u0000\u0001\u0002').ok, false);
  assert.equal(revisarTexto('   \n').ok, false);
  assert.equal(revisarTexto(42).ok, false);
});

test('un .txt válido con HTML adentro pasa la revisión y lo rechaza importar', () => {
  const html = '<img src=x onerror=alert(1)>';
  assert.equal(revisarTexto(html).ok, true);
  const r = importarCodigo(html);
  assert.equal(r.ok, false);
  assert.ok(r.motivo);
  assert.doesNotMatch(String(r.motivo), /<img/);
});

test('el código de una partida nueva viaja por un .txt y se importa', () => {
  const codigo = exportarCodigo(estadoNuevo(0, 7));
  assert.equal(revisarTexto(codigo).ok, true);
  assert.equal(importarCodigo(codigo).ok, true);
});

test('el archivo de bajarPartida tiene el código HONDO3, pasa revisarArchivo y se importa', async () => {
  const codigo = exportarCodigo(estadoNuevo(0, 7));
  const juego = { exportar: () => codigo };
  const a = { remove() {}, click() {} };
  const doc = { createElement: () => a, body: { append() {} } };
  const url = [];
  const crear = URL.createObjectURL;
  URL.createObjectURL = (b) => { url.push(b); return crear.call(URL, b); };
  try {
    bajarPartida(juego, new Date(2026, 0, 5), doc);
  } finally {
    URL.createObjectURL = crear;
  }
  assert.equal(a.download, 'hondo-respaldo-2026-01-05.txt');
  const blob = url[0];
  assert.equal(blob.type, 'text/plain');
  assert.equal(revisarArchivo({ name: a.download, size: blob.size, type: blob.type }).ok, true);
  const texto = await blob.text();
  assert.ok(texto.startsWith('HONDO3:'));
  assert.equal(texto, codigo);
  assert.equal(importarCodigo(texto).ok, true);
});

test('bajarPartida lanza si el navegador falla y no deja la URL sin revocar', () => {
  const juego = { exportar: () => 'HONDO3:x' };
  const doc = { createElement: () => { throw new Error('no'); }, body: { append() {} } };
  assert.throws(() => bajarPartida(juego, new Date(2026, 0, 5), doc));
});

test('la ventana del gráfico recorta por tiempo y no rompe sin datos', () => {
  assert.deepEqual(ventana([], [], 3600).puntos, []);
  const puntos = [[0, 1], [1800, 2], [4000, 3], [7200, 4]];
  const v = ventana(puntos, [[100, 1], [5000, 2]], 3600);
  assert.equal(v.t1, 7200);
  assert.deepEqual(v.puntos.map((p) => p[0]), [4000, 7200]);
  assert.deepEqual(v.marcas, [[5000, 2]]);
  assert.equal(ventana(puntos, [], Infinity).puntos.length, 4);
});
