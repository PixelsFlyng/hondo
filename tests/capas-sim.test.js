import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simular } from '../sim/simular.js';

test('tramo corto de simulación: la primera emersión llega entre los 10 y los 25 min', () => {
  const inicio = Date.now();
  const m = simular({ horas: 0.45, modo: 'activo', semilla: 3 });
  assert.ok(m.emerger1 !== null, 'nunca se pudo emerger');
  assert.ok(m.emerger1 >= 600 && m.emerger1 <= 1500, `emerger-1 a los ${m.emerger1} s`);
  assert.ok(m.numeros, `números inválidos en ${m.campo}`);
  assert.ok(Date.now() - inicio < 15000);
});
