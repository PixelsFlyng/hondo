// Pasa partidas de versiones anteriores a la forma actual. Trabaja sobre datos de texto (JSON).
// Solo suma lo que falta con sus valores iniciales: no inventa progreso ni arregla campos raros
// (los rechaza la validación de guardado.js).
import { CANT_CRIATURAS, CANT_HABILIDADES, VERSION_GUARDADO } from './estado.js';

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const ceros = (n) => new Array(n).fill(0);

// Copia `base` y le suma cada clave de `extra` que no tenga. Si no es un objeto, lo devuelve igual.
function completar(base, extra) {
  if (!esObjeto(base)) return base;
  const r = { ...base };
  for (const [k, v] of Object.entries(extra)) {
    if (!Object.hasOwn(r, k)) r[k] = v;
  }
  return r;
}

function deV1(d) {
  const nuevo = {
    mejoras: [],
    habilidades: { carga: ceros(CANT_HABILIDADES), activa: ceros(CANT_HABILIDADES) },
    guardian: { activo: null, escapado: 0, vencidoMax: 0, ultimo: 0, espera: 0 },
    encargos: { lista: [], proximoId: 1, descarteEn: 0 },
    bitacora: [],
    secretos: [],
    rarezas: ceros(CANT_CRIATURAS),
    historial: { puntos: [], marcas: [], paso: 60, siguienteEn: 60 },
  };
  const r = completar(d, nuevo);
  r.version = 2;
  r.autos = completar(d.autos, { habilidades: false, mejoras: false });
  r.stats = completar(d.stats, {
    comboMax: 0, habilidades: 0, guardianes: 0, encargos: 0, rarezas: 0,
    mejorDescenso: 0, mejorFondo: 0, ciclo1: 0, ciclo2: 0,
  });
  const aj = d.ajustes;
  r.ajustes = completar(aj, {
    musica: esObjeto(aj) ? aj.sonido : true,
    volEfectos: 0.8, volMusica: 0.5, contraste: false, daltonico: false,
    texto: 1, movimiento: false, ahorro: false, ahorroSugerido: false,
  });
  return r;
}

function deV2(d) {
  const r = completar(d, { rarezaEspera: 0, respaldo: { ultimo: 0, desde: 0, posponer: 0, jugado: 0, persistPedido: false } });
  r.ajustes = completar(d.ajustes, { respaldoCada: 7 });
  r.version = VERSION_GUARDADO;
  return r;
}

// datos: objeto leído de JSON. Devuelve la versión actual, o null si no se reconoce.
export function migrar(datos) {
  if (!esObjeto(datos)) return null;
  if (datos.version === VERSION_GUARDADO) return datos;
  if (datos.version === 2) return deV2(datos);
  if (datos.version === 1) return deV2(deV1(datos));
  return null;
}
