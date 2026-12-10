// Genera partidas avanzadas (texto de serializar) con la simulación. No se publica.
// node sim/partidas.js --salida <carpeta> [--horas 300] [--semilla 1]
// La carpeta tiene que existir y estar dentro de app/ o de proceso/pruebas/tmp/.
import { existsSync, statSync, writeFileSync } from 'node:fs';
import { resolve, sep, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serializar } from '../js/nucleo/guardado.js';
import { simular } from './simular.js';

const APP = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TMP = resolve(APP, '..', 'proceso', 'pruebas', 'tmp');
const FINAL = 'fr-24';          // la última entrada de la bitácora
const DESPUES_H = 20;            // horas que se siguen simulando después del final

const dentro = (ruta, base) => ruta === base || ruta.startsWith(base + sep);

export function carpetaValida(salida) {
  if (typeof salida !== 'string' || salida === '') return null;
  const ruta = resolve(salida);
  if (!dentro(ruta, APP) && !dentro(ruta, TMP)) return null;
  return existsSync(ruta) && statSync(ruta).isDirectory() ? ruta : null;
}

// Devuelve { antes, final, despues, g300 } (textos) o { error }.
export function generar({ horas = 300, semilla = 1 } = {}) {
  let antes = null;       // última foto antes del final
  let final = null;
  let tFinal = null;
  let despues = null;
  let juegoVivo = null;
  simular({
    horas, modo: 'mixto', semilla,
    observar: (juego, t) => {
      juegoVivo = juego;
      const e = juego.estado;
      if (final === null) {
        if (e.bitacora.includes(FINAL)) { final = serializar(e); tFinal = t; } else antes = serializar(e);
      } else if (despues === null && t - tFinal >= DESPUES_H * 3600) {
        despues = serializar(e);
      }
    },
  });
  if (final === null || antes === null) return { error: `no llegó ${FINAL} en ${horas} h` };
  const g300 = serializar(juegoVivo.estado); // el estado vivo, ya en la hora final
  return { antes, final, despues: despues ?? g300, g300 };
}

function leerArgs(argv) {
  const a = { salida: null, horas: 300, semilla: 1 };
  for (let k = 0; k < argv.length; k += 2) {
    if (argv[k] === '--salida') a.salida = argv[k + 1];
    else if (argv[k] === '--horas') a.horas = Number(argv[k + 1]);
    else if (argv[k] === '--semilla') a.semilla = Number(argv[k + 1]);
    else throw new Error('Uso: node sim/partidas.js --salida <carpeta> [--horas 300] [--semilla 1]');
  }
  if (!(a.horas > 0 && a.horas <= 1000) || !Number.isInteger(a.semilla)) throw new Error('Horas o semilla inválidas.');
  return a;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let args;
  let carpeta;
  try {
    args = leerArgs(process.argv.slice(2));
    carpeta = carpetaValida(args.salida);
    if (!carpeta) throw new Error('La carpeta de salida tiene que existir y estar dentro de app/ o de proceso/pruebas/tmp/.');
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  const r = generar(args);
  if (r.error) {
    console.error(r.error);
    process.exit(1);
  }
  for (const [nombre, texto] of [['antes', r.antes], ['final', r.final], ['despues', r.despues], ['300h', r.g300]]) {
    writeFileSync(join(carpeta, `avanzada-${nombre}.json`), texto);
  }
  console.log(`Partidas guardadas en ${carpeta}`);
}
