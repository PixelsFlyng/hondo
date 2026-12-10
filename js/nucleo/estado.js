import { D } from './num.js';

export const VERSION_GUARDADO = 3;
export const RESPALDO_CADA = [0, 3, 7, 14]; // días entre avisos de respaldo; 0 = nunca
export const CANT_CRIATURAS = 12;
export const ARRECIFE_ANCHO = 5;
export const ARRECIFE_ALTO = 5;
export const TAM_ARRECIFE = 25;
export const MAX_EVENTOS_ACTIVOS = 3;
export const MAX_POTENCIADORES = 8;
export const TIPOS_POTENCIADOR = ['prod', 'toque', 'combo'];
export const NOTACIONES = ['sufijos', 'cientifica'];
export const CANTIDADES_COMPRA = [1, 10, 100, 'max'];
export const MODOS_AUTO = ['tiempo', 'ganancia'];
export const TIPOS_DIBUJO = ['plancton', 'medusa', 'pez', 'calamar', 'sifonoforo', 'ctenoforo', 'anguila', 'rape'];
export const CANT_HABILIDADES = 4;
export const IDS_HABILIDAD = ['aura', 'frenesi', 'llamado', 'hondura'];
export const TIPOS_GUARDIAN = ['anguilon', 'pulpo-sombra', 'medusa-reina', 'cangrejo-farol', 'serpiente', 'ojo-hondo'];
export const TIPOS_ENCARGO = ['tocar', 'comprar', 'eventos', 'zona', 'habilidad', 'mejora'];
export const MAX_ENCARGOS = 3;
export const TAMANOS_TEXTO = [1, 2, 3];
export const MAX_PUNTOS = 240;
export const PESTANAS = ['criaturas', 'superficie', 'desafios', 'abismo', 'fosa', 'logros', 'ajustes'];

export function estadoNuevo(ahoraMs, semilla) {
  const azar = (semilla === undefined || semilla === null
    ? (ahoraMs % 2 ** 32) >>> 0
    : semilla >>> 0) || 1;
  return {
    version: VERSION_GUARDADO,
    creadoEn: ahoraMs,
    guardadoEn: ahoraMs,
    azar,
    luz: D.CERO,
    luzPartida: D.CERO,
    criaturas: new Array(CANT_CRIATURAS).fill(0),
    metros: 0,
    zona: 0,
    tiempoPartida: 0,
    combo: 0,
    comboEnfriar: 0,
    potenciadores: [],
    eventos: { siguienteEn: 45, siguienteEspecialEn: 150, proximoId: 1, activos: [] },
    acumAuto: 0,
    perlas: D.CERO,
    perlasCiclo: D.CERO,
    emersionesCiclo: 0,
    arbol: {},
    autos: {
      compra: false, toque: false, arbol: false,
      emerger: false, emergerModo: 'ganancia', emergerValor: 2,
      descender: false, descenderModo: 'ganancia', descenderValor: 2,
      habilidades: false, mejoras: false,
    },
    mejoras: [],
    habilidades: { carga: new Array(CANT_HABILIDADES).fill(0), activa: new Array(CANT_HABILIDADES).fill(0) },
    guardian: { activo: null, escapado: 0, vencidoMax: 0, ultimo: 0, espera: 0 },
    encargos: { lista: [], proximoId: 1, descarteEn: 0 },
    bitacora: [],
    secretos: [],
    rarezas: new Array(CANT_CRIATURAS).fill(0),
    rarezaEspera: 0,
    respaldo: { ultimo: 0, desde: ahoraMs, posponer: 0, jugado: 0, persistPedido: false },
    historial: { puntos: [], marcas: [], paso: 60, siguienteEn: 60 },
    desafio: null,
    desafiosHechos: {},
    ecos: D.CERO,
    ecosCiclo: D.CERO,
    descensosCiclo: 0,
    abismo: {},
    arrecife: { celdas: new Array(TAM_ARRECIFE).fill(null), inventario: {} },
    fragmentos: D.CERO,
    fondos: 0,
    presion: { elegida: 0, actual: 0, maxima: 0 },
    leviatan: 0,
    logros: [],
    desbloqueos: {},
    pistas: [],
    stats: {
      tiempoJugado: 0, toques: 0, compras: 0, eventos: 0, emersiones: 0,
      descensos: 0, fondos: 0, mejorEmerger: 0, luzTotal: D.CERO, zonaMax: 0,
      comboMax: 0, habilidades: 0, guardianes: 0, encargos: 0, rarezas: 0,
      mejorDescenso: 0, mejorFondo: 0, ciclo1: 0, ciclo2: 0,
    },
    ajustes: {
      sonido: true, vibracion: true, notacion: 'sufijos', compraCantidad: 1,
      musica: true, volEfectos: 0.8, volMusica: 0.5, contraste: false, daltonico: false,
      texto: 1, movimiento: false, ahorro: false, ahorroSugerido: false, respaldoCada: 7,
    },
  };
}

export function efectosNeutros() {
  return {
    prodMult: D.UNO,
    prodMultCriatura: new Array(CANT_CRIATURAS).fill(D.UNO),
    toqueMult: D.UNO,
    toqueFraccionProd: 0.05,
    comboMax: 50,
    comboMultPorNivel: 0.04,
    comboEspera: 1.5,
    costoMult: 1,
    razonCostoMenos: 0,
    hitoMult: 2,
    metrosMult: 1,
    eventosTipos: ['destello'],
    eventoFrecuencia: 1,
    eventoDuracion: 1,
    eventoRecompensa: 1,
    potenciadorDuracion: 1,
    autotoquePorSeg: 0,
    autocompra: false,
    autocompraPorSeg: 1,
    eficienciaOffline: 0.5,
    topeOfflineHoras: 8,
    perlasEvento: D.CERO,
    ecosEvento: D.CERO,
    perlasMult: D.UNO,
    ecosMult: D.UNO,
    fragmentosMult: D.UNO,
    sinergias: [],
    rarezaChance: 1,
    rarezaEsperaMult: 1,
    habilidadCarga: 1,
    habilidadDuracion: 1,
    habilidadPotencia: 1,
    autoHabilidades: false,
    autoMejoras: false,
    marcarMejor: false,
    guardianDanio: 1,
    guardianTiempo: 1,
    guardianPremio: 1,
    encargoPremio: 1,
    frenesiPorSeg: 0,
  };
}

export function reglasNormales() {
  return {
    toqueDaLuz: true,
    razonCostoExtra: 0,
    multCosto: 1,
    maxTipos: 0,
    hitosActivos: true,
    expProduccion: 1,
    eventosActivos: true,
    comboActivo: true,
    autosActivos: true,
    multMetros: 1,
    mejorasActivas: true,
    habilidadesActivas: true,
    eventoFrecuenciaMult: 1,
  };
}
