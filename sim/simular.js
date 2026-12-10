// Simulación sin interfaz del ritmo (C7, C8, C20, C25, C26, C49, C51, C52, C54). No se publica.
// node sim/simular.js --horas 6 --modo activo|mixto [--semilla n] [--detalle]
import { pathToFileURL } from 'node:url';
import { estadoNuevo } from '../js/nucleo/estado.js';
import { validarEstado } from '../js/nucleo/guardado.js';
import { crearJuego } from '../js/nucleo/juego.js';
import { LOGROS } from '../js/nucleo/logros.js';
import { ENTRADAS, FRAGMENTOS } from '../js/nucleo/bitacora-datos.js';
import { crearEstrategia } from './estrategia.js';

const TOTAL_BITACORA = ENTRADAS.length + FRAGMENTOS.length;

const PASO = 0.2;
const BLOQUE_MIXTO = 3600;
const ARRANQUE = 600;                // s de los primeros minutos (C26)
const TRAMO_METAS = 36000;           // 10 h
const HORA = 3600;

const fmt = (x, d = 1) => x.toFixed(d).replace('.', ',');

// Lo que cuenta como meta nueva de largo plazo (C49): crece alguno de estos.
const metas = (e) => [e.logros.length, e.bitacora.length, Object.values(e.desafiosHechos).reduce((a, b) => a + b, 0),
  Math.floor(e.leviatan / 10), e.presion.maxima];

export function simular({ horas, modo = 'activo', semilla = 1, detalle = false, observar = null }) {
  let t = 0;
  let tActivo = 0;
  const juego = crearJuego(estadoNuevo(0, semilla), { ahora: () => t * 1000 });
  const est = () => juego.estado;
  const m = {
    emerger1: null, fin1: null, zona1: null, partida2: null, abismo1: null, fosa1: null,
    brecha: 0, brechaEn: '', numeros: true, campo: '', autoEmersiones: 0, novedades: [], lineas: [],
    primeraCompra: null, huecoArranque: 0, metasTramos: [],
    rareza1: null, coleccion: null, porHora: [],   // porHora[h]: { metas, rarezas } al cumplirse la hora h
  };
  let ultimaAccion = 0;
  let novedadHora = false;
  const accion = () => { ultimaAccion = tActivo; };
  const estrategia = crearEstrategia(juego, { reloj: { t: () => t }, accion, m });

  for (const tipo of ['compra', 'desbloqueo', 'descenso', 'fondo', 'desafio-completo', 'emerger', 'mejora', 'encargo-cobrado']) juego.on(tipo, accion);
  juego.on('descenso', () => { if (m.abismo1 === null) m.abismo1 = t; });
  juego.on('fondo', () => { if (m.fosa1 === null) m.fosa1 = t; });
  for (const tipo of ['leviatan', 'logro', 'bitacora', 'fragmento', 'desafio-completo']) juego.on(tipo, () => { novedadHora = true; });
  juego.on('desbloqueo', (s) => { if (s.clave === 'presion') novedadHora = true; });

  // C26: el hueco más largo sin algo nuevo en los primeros minutos.
  let ultimaNovedad = 0;
  const novedad = () => {
    if (t > ARRANQUE) return;
    m.huecoArranque = Math.max(m.huecoArranque, t - ultimaNovedad);
    ultimaNovedad = t;
  };
  for (const tipo of ['compra', 'mejora', 'desbloqueo', 'zona', 'criatura', 'logro', 'habilidad-lista', 'encargo-listo']) juego.on(tipo, novedad);
  juego.on('compra', () => { if (m.primeraCompra === null) m.primeraCompra = t; });
  juego.on('rareza', () => { if (m.rareza1 === null) m.rareza1 = tActivo; });

  let zonaRecord = 0;
  let metasAntes = metas(est());

  function validar() {
    const r = validarEstado(est());
    if (!r.ok && m.numeros) { m.numeros = false; m.campo = r.campo || r.motivo; }
  }

  function foto() {
    const e = est();
    m.porHora.push({ metas: metas(e), rarezas: e.stats.rarezas });
    if (m.coleccion === null && e.rarezas.every((r) => r >= 1)) m.coleccion = t;
  }

  function cierreTramo() {
    const ahora = metas(est());
    m.metasTramos.push(ahora.some((v, k) => v > metasAntes[k]));
    metasAntes = ahora;
  }

  function linea() {
    const e = est();
    const f = (x) => x.toString().replace(/(\.\d{2})\d*/, '$1');
    m.lineas.push(`${fmt(t / 3600)} h · zona ${e.zona}/${e.stats.zonaMax} · emer ${e.stats.emersiones} · desc ${e.stats.descensos} · fondo ${e.stats.fondos}`
      + ` · perlas ${f(e.perlas)}/${f(e.perlasCiclo)} · ecos ${f(e.ecos)}/${f(e.ecosCiclo)} · frag ${f(e.fragmentos)} · lev ${e.leviatan} · pres ${e.presion.maxima} · logros ${e.logros.length}`
      + ` · desaf ${Object.values(e.desafiosHechos).reduce((a, b) => a + b, 0)} · bit ${e.bitacora.length} · mej ${e.mejoras.length} · guard ${e.stats.guardianes}`
      + ` · enc ${e.stats.encargos} · rar ${e.stats.rarezas}/${e.rarezas.filter((r) => r > 0).length}`);
  }

  const total = horas * 3600;
  let enBloque = 0;
  let pasos = 0;
  let tramo = 1;
  let arranqueCerrado = false;
  let hora = 0;
  while (t < total) {
    if (modo === 'mixto' && enBloque >= BLOQUE_MIXTO) {
      juego.aplicarAusencia(BLOQUE_MIXTO);
      t += BLOQUE_MIXTO;
      enBloque = 0;
      ultimaAccion = tActivo;
      validar();
    } else {
      juego.avanzar(PASO);
      estrategia.tocar();
      t += PASO;
      tActivo += PASO;
      enBloque += PASO;
      pasos++;
      if (pasos % 5 === 0) {
        if (est().stats.zonaMax > zonaRecord) { zonaRecord = est().stats.zonaMax; novedadHora = true; }
        estrategia.jugar(pasos % 25 === 0, tActivo - ultimaAccion);
        if (tActivo - ultimaAccion > m.brecha) {
          const e = est();
          m.brecha = tActivo - ultimaAccion;
          m.brechaEn = `${fmt(t / 3600)} h, zona ${e.zona}${e.desafio ? `, desafío ${e.desafio}` : ''}${e.presion.actual ? `, presión ${e.presion.actual}` : ''}`;
        }
      }
      if (pasos % 300 === 0) {
        validar();
        if (observar) observar(juego, t);
      }
      if (detalle && pasos % Math.round(detalle * 300) === 0) linea();
      if (pasos % 18000 === 0) {
        if (m.fosa1 !== null && t - m.fosa1 >= 3600) m.novedades.push(novedadHora);
        novedadHora = false;
      }
    }
    if (!arranqueCerrado && t >= ARRANQUE) {
      arranqueCerrado = true;
      m.huecoArranque = Math.max(m.huecoArranque, ARRANQUE - ultimaNovedad);
    }
    while (t >= hora * HORA && hora * HORA <= total) {
      foto();
      hora++;
    }
    while (t >= tramo * TRAMO_METAS && tramo * TRAMO_METAS <= total) {
      cierreTramo();
      tramo++;
    }
  }
  validar();
  if (detalle) linea();
  const e = est();
  const pend = [];
  if (e.logros.length < LOGROS.length) pend.push(`logros ${e.logros.length}/${LOGROS.length}`);
  if (e.bitacora.length < TOTAL_BITACORA) pend.push(`bitácora ${e.bitacora.length}/${TOTAL_BITACORA}`);
  m.pendiente = pend.length ? pend.join(', ') : 'nada';
  return m;
}

// Tramos de `paso` horas (hasta `hasta`) en los que no creció ninguno de los valores de `de`.
function sinAvance(porHora, paso, de, hasta) {
  const sin = [];
  for (let a = 0; a + paso <= hasta && a + paso < porHora.length; a += paso) {
    const x = de(porHora[a]);
    const y = de(porHora[a + paso]);
    if (!y.some((v, k) => v > x[k])) sin.push(`${a}-${a + paso} h`);
  }
  return sin;
}

// Lo que se exige según cuánto se simuló.
export function evaluar(m, { horas, modo }) {
  const checks = [];
  const add = (nombre, valor, ok, rango) => checks.push({ nombre, valor, ok, rango });
  if (horas * 3600 >= ARRANQUE) {
    add('arranque', `hueco ${Math.round(m.huecoArranque)} s, 1.ª compra ${m.primeraCompra === null ? 'nunca' : `${fmt(m.primeraCompra)} s`}`,
      m.huecoArranque <= 45 && m.primeraCompra !== null && m.primeraCompra < 20, 'hueco ≤ 45 s, 1.ª compra < 20 s');
  }
  add('emerger-1', m.emerger1 === null ? 'nunca' : `${fmt(m.emerger1 / 60)} min`, m.emerger1 !== null && m.emerger1 >= 600 && m.emerger1 <= 1500, '10 a 25 min');
  if (horas >= 1) {
    const r = m.partida2 === null || m.fin1 === null ? null : m.partida2 / m.fin1;
    add('partida-2/1', r === null ? 'sin dato' : fmt(r, 2), r !== null && r < 0.5, '< 0,5');
  }
  if (modo === 'activo' && horas >= 5) {
    add('abismo-1', m.abismo1 === null ? 'nunca' : `${fmt(m.abismo1 / 3600, 2)} h`, m.abismo1 !== null && m.abismo1 >= 7200 && m.abismo1 <= 18000, '2 a 5 h');
  }
  if (modo === 'activo' || horas >= 6) add('brecha-max', `${Math.round(m.brecha)} s (${m.brechaEn})`, m.brecha <= 180, '≤ 180 s');
  if (modo === 'activo' && m.abismo1 !== null) add('auto-emerger', `${m.autoEmersiones} veces`, m.autoEmersiones > 0, '> 0 después de descender');
  if (modo === 'mixto' && horas >= 30) {
    add('fosa-1', m.fosa1 === null ? 'nunca' : `${fmt(m.fosa1 / 3600, 2)} h`, m.fosa1 !== null && m.fosa1 >= 54000 && m.fosa1 < 108000, '15 a 30 h');
    const con = m.novedades.filter(Boolean).length;
    add('novedades', `${con}/${m.novedades.length} h`, con === m.novedades.length, 'algo nuevo cada hora activa');
  }
  if (modo === 'mixto' && horas >= 100) {
    const con = m.metasTramos.filter(Boolean).length;
    const tramos = m.metasTramos.map((x, k) => (x ? null : `${k * 10}-${k * 10 + 10} h`)).filter(Boolean);
    add('metas-10h', `${con}/${m.metasTramos.length} tramos${tramos.length ? ` (sin metas: ${tramos.join(', ')})` : ''}`,
      m.metasTramos.length > 0 && con === m.metasTramos.length, 'una meta nueva cada 10 h');
  }
  if (horas >= 1) {
    add('rareza-1', m.rareza1 === null ? 'nunca' : `${fmt(m.rareza1 / 60)} min activos`, m.rareza1 !== null && m.rareza1 <= 3600, '≤ 60 min activos');
  }
  if (modo === 'mixto' && horas >= 100) {
    const h = m.porHora;
    const suma = (k) => h[k].metas.reduce((a, b) => a + b, 0);
    const temprana = (suma(50) - suma(20)) / 30;
    const tardia = (suma(100) - suma(50)) / 50;
    const r = temprana > 0 ? tardia / temprana : Infinity;
    add('metas-ritmo', `${fmt(tardia, 2)}/h de 50 a 100 h, ${fmt(temprana, 2)}/h de 20 a 50 h (×${fmt(r, 2)})`, r <= 2, '50-100 h ≤ 2 × 20-50 h');
    const sin = sinAvance(h, 10, (x) => [x.rarezas], 100);
    add('rarezas-10h', sin.length ? `sin rareza: ${sin.join(', ')}` : 'una o más en cada tramo', sin.length === 0, 'al menos una cada 10 h');
    add('coleccion', m.coleccion === null ? 'no se completó' : `${fmt(m.coleccion / 3600)} h`, m.coleccion === null || m.coleccion >= 216000, '≥ 60 h o sin completar');
  }
  if (modo === 'mixto' && horas >= 300) {
    const sin = sinAvance(m.porHora, 25, (x) => x.metas, 300);
    add('metas-25h', sin.length ? `sin metas: ${sin.join(', ')}` : 'una o más en cada tramo', sin.length === 0, 'una meta nueva cada 25 h');
    add('pendiente', m.pendiente, m.pendiente !== 'nada', 'queda algo sin completar');
  }
  add('numeros', m.numeros ? 'ok' : `falló en ${m.campo}`, m.numeros, 'sin NaN ni Infinity');
  return checks;
}

function leerArgs(argv) {
  const a = { horas: 6, modo: 'activo', semilla: 1, detalle: false };
  for (let k = 0; k < argv.length; k++) {
    const v = argv[k + 1];
    if (argv[k] === '--horas') { a.horas = Number(v); k++; }
    else if (argv[k] === '--modo') { a.modo = v; k++; }
    else if (argv[k] === '--semilla') { a.semilla = Number(v); k++; }
    else if (argv[k] === '--detalle') { a.detalle = Number(v) || 60; k++; }
  }
  if (!(a.horas > 0 && a.horas <= 1000) || !['activo', 'mixto'].includes(a.modo) || !Number.isInteger(a.semilla)) {
    throw new Error('Uso: node sim/simular.js --horas <h> --modo activo|mixto [--semilla n] [--detalle]');
  }
  return a;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let args;
  try {
    args = leerArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  const inicio = Date.now();
  const m = simular(args);
  const checks = evaluar(m, args);
  if (args.detalle) for (const l of m.lineas) console.log(l);
  console.log(`Simulación: ${args.horas} h, ${args.modo}, semilla ${args.semilla} (${fmt((Date.now() - inicio) / 1000)} s)`);
  for (const c of checks) console.log(`${c.ok ? 'ok   ' : 'FALLA'} ${c.nombre}: ${c.valor} (${c.rango})`);
  process.exit(checks.every((c) => c.ok) ? 0 : 1);
}
