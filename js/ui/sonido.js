// Sonido sintetizado con Web Audio (sin archivos) y vibración. Todo falla en silencio si el aparato no lo tiene.

const GANANCIA_MAX = 0.25; // ningún sonido pasa de acá
const VOCES_MAX = 3;       // si no, se descartan los de toque

export function crearSonido() {
  let encendido = true;
  let ctx = null;
  let master = null;
  let voces = []; // instantes en que terminan los sonidos en curso
  let vol = 0.8;  // volumen de los efectos (0 a 1)

  function activar() {
    if (!encendido) return;
    try {
      if (!ctx) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return;
        ctx = new Ctor();
        master = ctx.createGain();
        master.gain.value = vol;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch {
      ctx = null;
    }
  }

  function fijar(on) {
    // No crea el contexto: eso lo hace activar(), desde un gesto del usuario.
    encendido = Boolean(on);
    if (!encendido && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
    if (encendido && ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  // Una nota con envolvente: ataque corto y caída exponencial.
  function nota(tipo, freq, inicio, dur, vol, extra) {
    const e = extra || {};
    const t0 = ctx.currentTime + inicio;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = tipo;
    osc.frequency.setValueAtTime(freq, t0);
    if (e.freqFin) osc.frequency.exponentialRampToValueAtTime(e.freqFin, t0 + (e.rampa || dur));
    const ataque = e.ataque || 0.008;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.min(vol, GANANCIA_MAX), t0 + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let salida = osc;
    if (e.filtro) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(e.filtro[0], t0);
      f.frequency.exponentialRampToValueAtTime(e.filtro[1], t0 + dur);
      osc.connect(f);
      salida = f;
    }
    salida.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  const SONIDOS = {
    toque: (o) => {
      const k = 2 ** (Math.min(12, Math.max(0, o.combo | 0)) / 12);
      nota('sine', 520 * k, 0, 0.09, 0.12, { freqFin: 780 * k, rampa: 0.03 });
    },
    compra: () => { nota('sine', 440, 0, 0.08, 0.12); nota('sine', 660, 0.08, 0.1, 0.12); },
    hito: () => [523, 659, 784].forEach((f, k) => nota('triangle', f, k * 0.09, 0.14, 0.12)),
    zona: () => [220, 277, 330].forEach((f) => nota('sine', f, 0, 1.9, 0.09, { ataque: 0.4 })),
    evento: () => { nota('sine', 1200, 0, 0.12, 0.1); nota('sine', 1200, 0.2, 0.12, 0.035); nota('sine', 1200, 0.4, 0.12, 0.012); },
    recompensa: () => [523, 659, 784, 1047].forEach((f, k) => nota('sine', f, k * 0.08, 0.12, 0.11)),
    logro: () => { nota('triangle', 880, 0, 0.25, 0.1); nota('triangle', 1320, 0.1, 0.25, 0.1); },
    reinicio: () => nota('triangle', 200, 0, 1.2, 0.12, { freqFin: 1600, filtro: [500, 4000], ataque: 0.1 }),
    desbloqueo: () => { nota('triangle', 392, 0, 0.2, 0.1); nota('triangle', 587, 0.12, 0.3, 0.1); },
    error: () => nota('sine', 180, 0, 0.12, 0.1),
    boton: () => nota('sine', 600, 0, 0.04, 0.05),
    'habilidad-lista': () => nota('triangle', 988, 0, 0.12, 0.09),
    habilidad: () => nota('sine', 330, 0, 0.2, 0.11, { freqFin: 660 }),
    'guardian-vencido': () => {
      [392, 494, 587, 784].forEach((f, k) => nota('sine', f, k * 0.1, 0.18, 0.1));
      [523, 659, 784].forEach((f) => nota('sine', f, 0.45, 1, 0.08, { ataque: 0.05 }));
    },
    'guardian-se-va': () => nota('sine', 330, 0, 0.4, 0.08, { freqFin: 262 }),
    encargo: () => { nota('sine', 660, 0, 0.07, 0.1); nota('sine', 880, 0.07, 0.07, 0.1); },
    rareza: () => {
      [1047, 1319, 1568, 1976, 2349].forEach((f, k) => {
        nota('triangle', f, k * 0.12, 0.25, 0.09);
        nota('triangle', f, k * 0.12 + 0.3, 0.2, 0.03);
      });
    },
    secreto: () => {
      [523, 659, 784, 659].forEach((f, k) => nota('sine', f, k * 0.11, 0.2, 0.07));
      nota('sine', 900, 0.45, 0.8, 0.03, { freqFin: 1800, filtro: [800, 3000], ataque: 0.2 });
    },
    mejora: () => { nota('sine', 523, 0, 0.06, 0.08); nota('sine', 784, 0.06, 0.08, 0.08); }
  };
  // Cuánto ocupa cada sonido en la cuenta de voces (s). Los demás, 0,4.
  const DURACIONES = { zona: 1.9, reinicio: 1.2, 'guardian-vencido': 1.5, rareza: 1.5, secreto: 1.3 };

  // 0 a 1; si el contexto todavía no existe, queda guardado para cuando lo cree activar().
  function volumen(v) {
    vol = Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
    if (master) master.gain.value = vol;
  }

  function tocar(nombre, opciones) {
    if (!encendido || !ctx || !master) return;
    if (!Object.hasOwn(SONIDOS, nombre)) return;
    try {
      if (ctx.state === 'suspended') ctx.resume();
      const ahora = ctx.currentTime;
      voces = voces.filter((fin) => fin > ahora);
      if (nombre === 'toque' && voces.length >= VOCES_MAX) return;
      SONIDOS[nombre](opciones || {});
      voces.push(ahora + (Object.hasOwn(DURACIONES, nombre) ? DURACIONES[nombre] : 0.4));
    } catch {
      // sin audio, sin drama
    }
  }

  return { activar, fijar, tocar, volumen };
}

const PATRONES = {
  toque: 8,
  compra: 15,
  hito: [20, 40, 20],
  evento: [30, 40, 30],
  logro: [25, 40, 25, 40, 50],
  reinicio: 60,
  habilidad: 20,
  guardian: [30, 40, 30, 40, 60],
  rareza: [15, 30, 15],
  encargo: 15
};

export function crearVibracion() {
  let encendido = true;
  return {
    fijar(on) { encendido = Boolean(on); },
    vibrar(nombre) {
      if (!encendido || !Object.hasOwn(PATRONES, nombre)) return;
      try {
        if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
        // Chrome bloquea (y avisa en consola) vibrar antes del primer gesto.
        if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
        navigator.vibrate(PATRONES[nombre]);
      } catch {
        // iOS y otros: no vibran
      }
    }
  };
}
