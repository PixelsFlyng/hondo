// C57: las partidas avanzadas de la simulación (antes, en y después del final, y a las 300 h) cargan,
// se juegan unos minutos y siguen válidas, con números legibles. Se generan con `node sim/partidas.js --salida tests/datos`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { deserializar, serializar, validarEstado } from '../js/nucleo/guardado.js';
import { crearJuego } from '../js/nucleo/juego.js';

const NOMBRES = ['antes', 'final', 'despues', '300h'];
const MALO = /NaN|Infinity|undefined/;

// Junta los textos y números rotos de lo que devuelve un info* (con tope de profundidad).
function rotos(valor, camino, salida, prof = 0) {
  if (prof > 8 || salida.length > 5) return salida;
  if (typeof valor === 'string') { if (MALO.test(valor)) salida.push(`${camino}: ${valor}`); }
  else if (typeof valor === 'number') { if (!Number.isFinite(valor)) salida.push(`${camino}: ${valor}`); }
  else if (valor && typeof valor === 'object') {
    for (const [k, v] of Object.entries(valor)) rotos(v, `${camino}.${k}`, salida, prof + 1);
  }
  return salida;
}

for (const nombre of NOMBRES) {
  test(`partida avanzada "${nombre}": carga, se juega 5 min y sigue válida`, () => {
    const url = new URL(`./datos/avanzada-${nombre}.json`, import.meta.url);
    assert.ok(existsSync(url), `falta tests/datos/avanzada-${nombre}.json: generalas con node sim/partidas.js --salida tests/datos`);
    const texto = readFileSync(url, 'utf8');
    const r = deserializar(texto);
    assert.equal(r.ok, true, r.motivo);

    let t = r.estado.guardadoEn || 0;
    const juego = crearJuego(r.estado, { ahora: () => t });
    for (let paso = 0; paso < 1500; paso++) {
      juego.avanzar(0.2);
      t += 200;
      if (paso % 5 === 0) juego.tocar();
      if (paso === 750) juego.aplicarAusencia(600);
    }
    const v = validarEstado(juego.estado);
    assert.equal(v.ok, true, v.campo || v.motivo);

    for (const f of ['infoHud', 'infoEstadisticas', 'infoBitacora', 'infoEncargos', 'infoMejoras']) {
      const malos = rotos(juego[f](), f, []);
      assert.deepEqual(malos, [], `${f} con números rotos`);
    }

    const inicio = performance.now();
    const otra = deserializar(serializar(juego.estado));
    const ms = performance.now() - inicio;
    assert.equal(otra.ok, true, otra.motivo);
    assert.ok(ms < 200, `guardar y cargar tardó ${ms.toFixed(1)} ms`);
  });
}
