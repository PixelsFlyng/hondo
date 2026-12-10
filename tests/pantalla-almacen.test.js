import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearAlmacen, AVISO_ROTA, AVISO_MIGRADA, AVISO_MIGRACION_FALLIDA, AVISO_ACTUALIZADA } from '../js/ui/almacen.js';
import { estadoNuevo } from '../js/nucleo/estado.js';
import { serializar } from '../js/nucleo/guardado.js';

function falso(inicial = {}, { lanzaGet = false, lanzaSet = false } = {}) {
  const m = new Map(Object.entries(inicial));
  return {
    m,
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem(k) { if (lanzaGet) throw new Error('bloqueado'); return m.has(k) ? m.get(k) : null; },
    setItem(k, v) { if (lanzaSet) throw new Error('lleno'); m.set(k, String(v)); },
    removeItem(k) { m.delete(k); },
  };
}
const rotas = (s) => [...s.m.keys()].filter((k) => k.startsWith('hondo:rota:'));

test('sin partida arranca una nueva sin aviso', () => {
  const r = crearAlmacen(falso()).cargar(1000);
  assert.equal(r.aviso, null);
  assert.equal(r.estado.creadoEn, 1000);
});

test('guardar y cargar una partida válida', () => {
  const s = falso();
  const a = crearAlmacen(s);
  const e = estadoNuevo(5000, 7);
  e.criaturas[0] = 3;
  assert.equal(a.guardar(e), true);
  const r = a.cargar(9000);
  assert.equal(r.aviso, null);
  assert.equal(r.estado.criaturas[0], 3);
  assert.equal(rotas(s).length, 0);
});

for (const [nombre, texto] of [
  ['JSON roto', '{no es json'],
  ['campos de otro tipo', JSON.stringify({ version: 3, luz: 5, criaturas: 'x' })],
  ['XSS', '<img src=x onerror=alert(1)>'],
  ['luz negativa', serializar(estadoNuevo(1, 1)).replace(/"luz":"0"/, '"luz":"-1e3"')],
]) {
  test(`partida dañada (${nombre}): copia aparte, estado nuevo y aviso`, () => {
    const s = falso({ 'hondo:partida:v2': texto });
    const r = crearAlmacen(s).cargar(2000);
    assert.equal(r.aviso, AVISO_ROTA);
    assert.equal(r.estado.creadoEn, 2000);
    assert.deepEqual(rotas(s), ['hondo:rota:2000']);
    assert.equal(s.m.get('hondo:rota:2000'), texto);
  });
}

test('las copias rotas no pasan de 3 y no se toca ninguna otra clave', () => {
  const s = falso({ 'hondo:partida:v2': 'roto', 'otra:cosa': 'x' });
  const a = crearAlmacen(s);
  for (let ms = 100; ms <= 500; ms += 100) {
    s.m.set('hondo:partida:v2', 'roto' + ms);
    a.cargar(ms);
  }
  assert.deepEqual(rotas(s).sort(), ['hondo:rota:300', 'hondo:rota:400', 'hondo:rota:500']);
  assert.equal(s.m.get('otra:cosa'), 'x');
});

test('getItem que lanza: no lanza, arranca nueva y no pisa lo guardado', () => {
  const s = falso({ 'hondo:partida:v2': 'lo-que-habia' }, { lanzaGet: true });
  const a = crearAlmacen(s);
  const r = a.cargar(3000);
  assert.ok(r.aviso);
  assert.equal(a.guardar(r.estado), false);
  assert.equal(s.m.get('hondo:partida:v2'), 'lo-que-habia');
});

test('setItem que lanza: guardar y respaldo dan false', () => {
  const a = crearAlmacen(falso({}, { lanzaSet: true }));
  assert.equal(a.guardar(estadoNuevo(1, 1)), false);
  assert.equal(a.guardarRespaldo('x'), false);
});

test('guardarRespaldo escribe en su clave', () => {
  const s = falso();
  assert.equal(crearAlmacen(s).guardarRespaldo('copia'), true);
  assert.equal(s.m.get('hondo:respaldo:v2'), 'copia');
});

const V1 = readFileSync(new URL('./datos/partida-v1.json', import.meta.url), 'utf8');

test('v1 sin v2: copia hondo:v1-original, migra, avisa y la clave v1 sigue', () => {
  const s = falso({ 'hondo:partida:v1': V1 });
  const r = crearAlmacen(s).cargar(5000);
  assert.equal(r.aviso, AVISO_MIGRADA);
  assert.equal(r.estado.version, 3);
  assert.equal(s.m.get('hondo:v1-original'), V1);
  assert.equal(s.m.get('hondo:partida:v1'), V1);
  assert.equal(rotas(s).length, 0);
  assert.equal(s.m.has('hondo:partida:v2'), false);
});

test('la copia v1-original se escribe una sola vez', () => {
  const s = falso({ 'hondo:partida:v1': V1, 'hondo:v1-original': 'la-primera' });
  crearAlmacen(s).cargar(5000);
  assert.equal(s.m.get('hondo:v1-original'), 'la-primera');
});

test('con v2 guardada, la v1 no se migra de nuevo', () => {
  const s = falso({ 'hondo:partida:v1': V1 });
  const a = crearAlmacen(s);
  const r = a.cargar(1);
  assert.equal(a.guardar(r.estado), true);
  const r2 = crearAlmacen(s).cargar(2);
  assert.equal(r2.aviso, null);
  assert.equal(s.m.get('hondo:partida:v1'), V1);
});

test('v1 rota: va a hondo:rota:*, partida nueva, aviso y la v1 intacta', () => {
  const rota = V1.replace('"zona":', '"zonaX":');
  const s = falso({ 'hondo:partida:v1': rota });
  const r = crearAlmacen(s).cargar(7000);
  assert.equal(r.aviso, AVISO_MIGRACION_FALLIDA);
  assert.equal(r.estado.creadoEn, 7000);
  assert.deepEqual(rotas(s), ['hondo:rota:7000']);
  assert.equal(s.m.get('hondo:partida:v1'), rota);
});

test('v1 con versión 99 o un campo raro: se trata como rota', () => {
  const d = JSON.parse(V1);
  for (const texto of [V1.replace('"version":1', '"version":99'), JSON.stringify({ ...d, stats: { ...d.stats, toques: -5 } })]) {
    const s = falso({ 'hondo:partida:v1': texto });
    assert.equal(crearAlmacen(s).cargar(1).aviso, AVISO_MIGRACION_FALLIDA);
    assert.equal(s.m.get('hondo:partida:v1'), texto);
  }
});

test('getItem que lanza al leer la v1: no pisa nada', () => {
  const s = falso({ 'hondo:partida:v1': V1 }, { lanzaGet: true });
  const a = crearAlmacen(s);
  assert.ok(a.cargar(1).aviso);
  assert.equal(a.guardar(estadoNuevo(1, 1)), false);
});

const V2 = readFileSync(new URL('./datos/partida-v2.json', import.meta.url), 'utf8');

test('v2 guardada: copia hondo:v2-original una sola vez, migra y avisa', () => {
  const s = falso({ 'hondo:partida:v2': V2 });
  const r = crearAlmacen(s).cargar(5000);
  assert.equal(r.aviso, AVISO_ACTUALIZADA);
  assert.equal(r.estado.version, 3);
  assert.equal(s.m.get('hondo:v2-original'), V2);
  assert.equal(s.m.get('hondo:partida:v2'), V2);
  assert.equal(rotas(s).length, 0);
  const s2 = falso({ 'hondo:partida:v2': V2, 'hondo:v2-original': 'la-primera' });
  crearAlmacen(s2).cargar(5000);
  assert.equal(s2.m.get('hondo:v2-original'), 'la-primera');
});

test('una vez guardada como v3, no vuelve a avisar ni a copiar', () => {
  const s = falso({ 'hondo:partida:v2': V2 });
  const a = crearAlmacen(s);
  assert.equal(a.guardar(a.cargar(1).estado), true);
  s.m.delete('hondo:v2-original');
  const r = crearAlmacen(s).cargar(2);
  assert.equal(r.aviso, null);
  assert.equal(s.m.has('hondo:v2-original'), false);
});

test('v2 rota: migración fallida, copia en rota y v2-original intactas', () => {
  const rota = V2.replace('"zona":', '"zonaX":');
  const s = falso({ 'hondo:partida:v2': rota });
  const r = crearAlmacen(s).cargar(7000);
  assert.equal(r.aviso, AVISO_MIGRACION_FALLIDA);
  assert.deepEqual(rotas(s), ['hondo:rota:7000']);
  assert.equal(s.m.get('hondo:v2-original'), rota);
  assert.equal(s.m.get('hondo:partida:v2'), rota);
});

test('v2 con getItem que lanza: no escribe ni pisa nada', () => {
  const s = falso({ 'hondo:partida:v2': V2 }, { lanzaGet: true });
  const a = crearAlmacen(s);
  assert.ok(a.cargar(1).aviso);
  assert.equal(s.m.has('hondo:v2-original'), false);
  assert.equal(a.guardar(estadoNuevo(1, 1)), false);
});

test('leerRespaldo devuelve la copia guardada o null', () => {
  const s = falso();
  const a = crearAlmacen(s);
  assert.equal(a.leerRespaldo(), null);
  a.guardarRespaldo('copia');
  assert.equal(a.leerRespaldo(), 'copia');
});
