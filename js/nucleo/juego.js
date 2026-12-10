// Fachada: lo único que usan la interfaz y la simulación. Reparte los sucesos y cachea ef y reglas.
import { D } from './num.js';
import { CANTIDADES_COMPRA, IDS_HABILIDAD, MODOS_AUTO, NOTACIONES, RESPALDO_CADA, TAMANOS_TEXTO, estadoNuevo } from './estado.js';
import { exportarCodigo, importarCodigo, serializar } from './guardado.js';
import * as criaturas from './criaturas.js';
import { datosZona } from './zonas.js';
import * as motor from './motor.js';
import { tocarEvento } from './eventos.js';
import { LOGROS, revisarLogros } from './logros.js';
import { calcularEfectos, reglasActuales } from './efectos.js';
import { emerger, emergerDisponible, gananciaPerlas } from './emerger.js';
import { autoArbol, comprarNodo } from './arbol.js';
import { abandonarDesafio, entrarDesafio, revisarDesafio } from './desafios.js';
import { comprarAbismo, descender, gananciaEcos } from './abismo.js';
import { colocarCoral, comprarCoral } from './arrecife.js';
import { alimentarLeviatan, fijarPresion, revisarPresion, tocarFondo } from './fosa.js';
import { proximoObjetivo } from './objetivos.js';
import * as info from './juego-info.js';
import { cargarPorToque } from './habilidades.js';
import { pasoSistemas, procesarSucesos, recordCombo, segundoSistemas } from './sistemas.js';
import { metodosExtra } from './juego-extra.js';

const MAX_AVANZAR = 3600;          // s por llamada; lo más largo va por aplicarAusencia
const MAX_TRAMOS_AUSENCIA = 600;
const TRAMO_MIN = 60;
const NOMBRE_LOGRO = new Map(LOGROS.map((l) => [l.id, l.nombre]));
// En la ausencia no se reparten los sucesos de cada compra; de zona, reinicios y rarezas, solo el último.
const SIN_AUSENCIA = new Set(['compra', 'hito', 'criatura', 'recompensa', 'mejora', 'habilidad', 'habilidad-lista', 'habilidad-fin', 'bitacora']);
const ULTIMO_AUSENCIA = new Set(['zona', 'emerger', 'descenso', 'fondo', 'rareza']);
const esBool = (v) => typeof v === 'boolean';
const esVolumen = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;
const AJUSTES_VALIDOS = {
  sonido: esBool, vibracion: esBool, musica: esBool, contraste: esBool, daltonico: esBool,
  movimiento: esBool, ahorro: esBool, ahorroSugerido: esBool, volEfectos: esVolumen, volMusica: esVolumen,
  texto: (v) => TAMANOS_TEXTO.includes(v), notacion: (v) => NOTACIONES.includes(v),
  compraCantidad: (v) => CANTIDADES_COMPRA.includes(v), respaldoCada: (v) => RESPALDO_CADA.includes(v),
};

export function crearJuego(estadoInicial, { ahora }) {
  let estado = estadoInicial;
  let ef = null;
  let reglas = null;
  let acum = 0;
  const oyentes = new Map();

  function cache() {
    if (ef === null) {
      reglas = reglasActuales(estado);
      ef = calcularEfectos(estado, reglas);
    }
  }
  const invalidar = () => { ef = null; };

  function emitir(sucesos) {
    for (const s of sucesos) {
      for (const tipo of [s.tipo, '*']) {
        const lista = oyentes.get(tipo);
        if (!lista) continue;
        for (const fn of [...lista]) {
          try {
            fn(s);
          } catch (e) {
            console.error(e);
          }
        }
      }
    }
  }

  // Rarezas, bitácora, secretos e historial de los sucesos nuevos; si mueven los efectos, invalida.
  function procesar(sucesos, desde) {
    cache();
    if (procesarSucesos(estado, ef, sucesos, desde)) invalidar();
  }

  // Corre una acción con ef y reglas al día, reparte sus sucesos y, si cambió algo, invalida el caché.
  function accion(fn, cambia = true) {
    cache();
    const sucesos = [];
    const r = fn(sucesos);
    if (cambia && (!r || r.ok !== false)) invalidar();
    procesar(sucesos, 0);
    emitir(sucesos);
    return r;
  }

  function autoCapa(activo, desbloqueado, modo, valor, ganancia, ciclo) {
    if (!activo || !desbloqueado || ganancia.esCero()) return false;
    if (modo === 'tiempo') return estado.tiempoPartida >= valor;
    return ganancia.mayorIg(ciclo.mult(valor / 100));
  }

  // Una vez por segundo: autos de las capas, metas, sistemas de la v2, desbloqueos y logros.
  function porSegundo(sucesos, ausencia = false) {
    invalidar();
    cache();
    const a = estado.autos;
    if (reglas.autosActivos) {
      if (a.arbol && info.autoDesbloqueado(estado, 'arbol') && autoArbol(estado) > 0) { invalidar(); cache(); }
      if (emergerDisponible(estado, ef) && autoCapa(a.emerger, info.autoDesbloqueado(estado, 'emerger'), a.emergerModo,
        a.emergerValor, gananciaPerlas(estado, ef), estado.perlasCiclo)) {
        emerger(estado, ef, sucesos);
        invalidar(); cache();
      }
      if (estado.desafio === null && autoCapa(a.descender, info.autoDesbloqueado(estado, 'descender'), a.descenderModo,
        a.descenderValor, gananciaEcos(estado, ef), estado.ecosCiclo)) {
        descender(estado, ef, sucesos);
        invalidar(); cache();
      }
    }
    if (revisarDesafio(estado, sucesos)) { invalidar(); cache(); }
    if (revisarPresion(estado) > 0) {
      sucesos.push({ tipo: 'desbloqueo', clave: 'presion', titulo: 'Presión superada', texto: `Ya podés elegir presión ${estado.presion.maxima + 1}.` });
      invalidar(); cache();
    }
    if (segundoSistemas(estado, ef, reglas, sucesos, ausencia)) { invalidar(); cache(); }
    info.revisarDesbloqueos(estado, ef, sucesos);
    const nuevos = revisarLogros(estado);
    for (const id of nuevos) sucesos.push({ tipo: 'logro', id, nombre: NOMBRE_LOGRO.get(id) || id });
    if (nuevos.length > 0) invalidar();
  }

  const on = (tipo, fn) => {
    if (typeof fn !== 'function') return;
    if (!oyentes.has(tipo)) oyentes.set(tipo, new Set());
    oyentes.get(tipo).add(fn);
  };
  const off = (tipo, fn) => { oyentes.get(tipo)?.delete(fn); };

  function avanzar(dt) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    let resto = Math.min(dt, MAX_AVANZAR);
    const sucesos = [];
    while (resto > 1e-9) {
      const paso = Math.min(1, resto);
      resto -= paso;
      cache();
      const desde = sucesos.length;
      motor.avanzar(estado, paso, ef, reglas, sucesos);
      pasoSistemas(estado, paso, ef, reglas, sucesos);
      acum += paso;
      if (acum >= 1) {
        acum -= Math.floor(acum);
        porSegundo(sucesos);
      }
      procesar(sucesos, desde);
    }
    emitir(sucesos);
  }

  function aplicarAusencia(seg) {
    cache();
    const reales = Number.isFinite(seg) && seg > 0 ? seg : 0;
    const tope = ef.topeOfflineHoras * 3600;
    const segundos = Math.min(reales, tope);
    const antes = {
      luz: estado.stats.luzTotal, metros: estado.metros, zona: estado.zona,
      compras: estado.stats.compras, emersiones: estado.stats.emersiones, logros: estado.logros.length,
    };
    const sucesos = [];
    if (segundos > 0) {
      // Las habilidades activas se apagan antes: si no, su efecto valdría para todo el primer tramo.
      const activa = estado.habilidades.activa;
      activa.forEach((s, k) => {
        if (s > 0) {
          activa[k] = 0;
          sucesos.push({ tipo: 'habilidad-fin', k, id: IDS_HABILIDAD[k] });
        }
      });
      procesar(sucesos, 0);
      const tramos = Math.min(MAX_TRAMOS_AUSENCIA, Math.max(1, Math.ceil(segundos / TRAMO_MIN)));
      const paso = segundos / tramos;
      for (let k = 0; k < tramos; k++) {
        cache();
        const desde = sucesos.length;
        motor.avanzarOffline(estado, paso, ef, reglas, sucesos);
        pasoSistemas(estado, paso, ef, reglas, sucesos, true);
        porSegundo(sucesos, true);
        procesar(sucesos, desde);
      }
    }
    const ultimo = new Map();
    let perlas = D.CERO;
    let encargos = 0;
    let rarezas = 0;
    sucesos.forEach((s, k) => {
      ultimo.set(s.tipo, k);
      if (s.tipo === 'emerger') perlas = perlas.sumar(s.ganancia);
      else if (s.tipo === 'encargo-listo') encargos++;
      else if (s.tipo === 'rareza') rarezas++;
    });
    const visibles = sucesos.filter((s, k) => !SIN_AUSENCIA.has(s.tipo) && (!ULTIMO_AUSENCIA.has(s.tipo) || ultimo.get(s.tipo) === k));
    for (const s of visibles) s.ausencia = true;
    emitir(visibles);
    const emersiones = estado.stats.emersiones - antes.emersiones;
    return {
      perlas, encargos, rarezas,
      segundosReales: reales, segundos, tope,
      luz: estado.stats.luzTotal.restar(antes.luz),
      metros: emersiones > 0 ? 0 : Math.max(0, estado.metros - antes.metros),
      zonas: Math.max(0, estado.zona - antes.zona),
      compras: estado.stats.compras - antes.compras,
      emersiones,
      logros: estado.logros.length - antes.logros,
    };
  }

  function fijarAuto(clave, activo, valor) {
    if (!info.CLAVES_AUTO.includes(clave) || typeof activo !== 'boolean') return { ok: false, motivo: 'Dato inválido.' };
    if (!info.autoDesbloqueado(estado, clave)) return { ok: false, motivo: 'Todavía no está desbloqueado.' };
    if (valor !== undefined && (clave === 'emerger' || clave === 'descender')) {
      if (!valor || !MODOS_AUTO.includes(valor.modo) || typeof valor.numero !== 'number' || !Number.isFinite(valor.numero)) {
        return { ok: false, motivo: 'Dato inválido.' };
      }
      estado.autos[`${clave}Modo`] = valor.modo;
      estado.autos[`${clave}Valor`] = Math.min(info.RANGO_AUTO.max, Math.max(info.RANGO_AUTO.min, valor.numero));
    }
    estado.autos[clave] = activo;
    invalidar();
    return { ok: true };
  }

  function fijarAjuste(clave, valor) {
    if (!Object.hasOwn(AJUSTES_VALIDOS, clave) || !AJUSTES_VALIDOS[clave](valor)) return { ok: false, motivo: 'Dato inválido.' };
    estado.ajustes[clave] = valor;
    return { ok: true };
  }

  function reemplazar(nuevo) {
    estado = nuevo;
    acum = 0;
    invalidar();
    emitir([{ tipo: 'estado-reemplazado' }]);
  }

  const juego = {
    get estado() { return estado; },
    on, off, avanzar, aplicarAusencia,
    tocar: () => accion((s) => {
      const r = motor.tocar(estado, ef, reglas, s);
      cargarPorToque(estado, ef, reglas);
      recordCombo(estado);
      return r;
    }, false),
    comprarCriatura: (i) => accion((s) => criaturas.comprarCriatura(estado, i, estado.ajustes.compraCantidad, ef, reglas, s), false),
    infoCriatura: (i) => { cache(); return criaturas.infoCriatura(estado, i, ef, reglas); },
    datosZona: (z) => datosZona(z),
    tocarEvento: (id) => accion((s) => {
      const r = tocarEvento(estado, id, ef, reglas, s);
      if (r.recompensa && (r.recompensa.tipo === 'perlas' || r.recompensa.tipo === 'ecos')) invalidar();
      return r;
    }, false),
    infoHud: () => { cache(); return info.infoHud(estado, ef, reglas); },
    proximoObjetivo: () => proximoObjetivo(estado),
    infoPestanas: () => info.infoPestanas(estado),
    // capa 1
    infoEmerger: () => { cache(); return info.infoEmerger(estado, ef); },
    emerger: () => accion((s) => emerger(estado, ef, s)),
    infoArbol: () => { cache(); return info.infoArbol(estado, ef); },
    comprarNodo: (id) => accion(() => comprarNodo(estado, id)),
    infoAutos: () => info.infoAutos(estado),
    fijarAuto,
    // desafíos
    infoDesafios: () => info.infoDesafios(estado),
    entrarDesafio: (id) => accion((s) => entrarDesafio(estado, id, s)),
    abandonarDesafio: () => accion((s) => abandonarDesafio(estado, s)),
    // capa 2
    infoAbismo: () => { cache(); return info.infoAbismo(estado, ef); },
    descender: () => accion((s) => descender(estado, ef, s)),
    comprarAbismo: (id) => accion(() => comprarAbismo(estado, id)),
    infoArrecife: () => { cache(); return info.infoArrecife(estado, ef); },
    comprarCoral: (tipo) => accion(() => comprarCoral(estado, tipo)),
    colocarCoral: (indice, tipo) => accion(() => colocarCoral(estado, indice, tipo)),
    // capa 3
    infoFosa: () => { cache(); return info.infoFosa(estado, ef); },
    tocarFondo: () => accion((s) => tocarFondo(estado, ef, s)),
    fijarPresion: (p) => accion(() => fijarPresion(estado, p)),
    alimentarLeviatan: (todo) => accion((s) => alimentarLeviatan(estado, todo === true, s)),
    // ajustes y guardado
    fijarAjuste,
    exportar: () => exportarCodigo(estado),
    serializar: () => serializar(estado),
    importar(codigo) {
      const r = importarCodigo(codigo);
      if (!r.ok) return { ok: false, motivo: r.motivo };
      reemplazar(r.estado);
      return { ok: true };
    },
    reiniciarTodo() {
      const ajustes = { ...estado.ajustes };
      const nuevo = estadoNuevo(ahora());
      nuevo.ajustes = ajustes;
      reemplazar(nuevo);
    },
  };
  const interno = {
    get estado() { return estado; },
    get ef() { return ef; },
    get reglas() { return reglas; },
    cache, accion,
  };
  return Object.assign(juego, metodosExtra(interno));
}
