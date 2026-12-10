// Música ambiental con Web Audio, sin archivos. El AudioContext se crea solo en activar() (dentro de un gesto).

const BASE = 110;                  // Hz, la tónica de la zona 1
const FUNDIDO = 2.4;               // s de fundido de entrada, salida y cambio de zona
const GANANCIA_MAX = 0.08;
const FACTOR_GUARDIAN = 0.6;       // la música baja 40 % con un guardián
const PASOS_TONICA = [0, 2, 4, 7, 9]; // una pentatónica: la tónica sube un paso por zona dentro de una octava
// Por capa de reinicio: mayor pentatónica, menor pentatónica con la quinta aumentada agregada, y sin tercera.
export const ESCALAS = [[0, 2, 4, 7, 9], [0, 3, 5, 6, 7, 10], [0, 7, 12]];

const entero = (n) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);

export function tonica(zona) {
  return BASE * 2 ** (PASOS_TONICA[entero(zona) % PASOS_TONICA.length] / 12);
}

// El pasabajos se cierra con la profundidad: de 900 a 350 Hz.
export function corte(zona) {
  return 900 - 550 * Math.min(1, entero(zona) / 40);
}

export function notasDe(zona, capa) {
  const escala = ESCALAS[Math.min(ESCALAS.length - 1, entero(capa))];
  const t = tonica(zona);
  return escala.map((s) => t * 2 ** (s / 12));
}

export function crearMusica() {
  let ctx = null;
  let salida = null;      // ganancia general (fundidos y volumen)
  let pad = [];           // los 3 osciladores del colchón
  let filtro = null;
  let ruido = null;       // ganancia del ruido rosa (solo en la capa 2)
  let eco = null;
  let latido = null;      // ganancia del pulso grave del guardián
  let timerNota = null;
  let timerLatido = null;
  let encendido = true;
  let suspendida = false;
  let hayGuardian = false;
  let vol = 0.5;
  let zona = 0;
  let capa = 0;

  const objetivo = () => (encendido && !suspendida ? GANANCIA_MAX * vol * (hayGuardian ? FACTOR_GUARDIAN : 1) : 0);
  const hacia = (param, v, seg = FUNDIDO) => param.setTargetAtTime(v, ctx.currentTime, seg / 3);

  function ruidoRosa() {
    const largo = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, largo, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0; let b1 = 0; let b2 = 0;
    for (let i = 0; i < largo; i++) {
      const b = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + b * 0.099046;
      b1 = 0.963 * b1 + b * 0.2965164;
      b2 = 0.57 * b2 + b * 1.0526913;
      d[i] = (b0 + b1 + b2 + b * 0.1848) * 0.2;
    }
    const fuente = ctx.createBufferSource();
    fuente.buffer = buf;
    fuente.loop = true;
    return fuente;
  }

  function armar() {
    salida = ctx.createGain();
    salida.gain.value = 0;
    salida.connect(ctx.destination);

    filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = corte(zona);
    const padGain = ctx.createGain();
    padGain.gain.value = 0.6;
    filtro.connect(padGain);
    padGain.connect(salida);
    const t = tonica(zona);
    pad = [-5, 0, 4].map((cents) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = t;
      o.detune.value = cents;
      o.connect(filtro);
      o.start();
      return o;
    });
    // el pasabajos respira con un LFO lento
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.05;
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    lfoGain.connect(filtro.frequency);
    lfo.start();

    // eco de las notas sueltas
    eco = ctx.createDelay(1);
    eco.delayTime.value = 0.45;
    const realim = ctx.createGain();
    realim.gain.value = 0.35;
    eco.connect(realim);
    realim.connect(eco);
    eco.connect(salida);

    const fuenteRuido = ruidoRosa();
    const pasa = ctx.createBiquadFilter();
    pasa.type = 'lowpass';
    pasa.frequency.value = 200;
    ruido = ctx.createGain();
    ruido.gain.value = capa >= 2 ? 0.25 : 0;
    fuenteRuido.connect(pasa);
    pasa.connect(ruido);
    ruido.connect(salida);
    fuenteRuido.start();

    latido = ctx.createGain();
    latido.gain.value = 0;
    const grave = ctx.createOscillator();
    grave.frequency.value = 55;
    grave.connect(latido);
    latido.connect(salida);
    grave.start();
  }

  function notaSuelta() {
    if (!ctx || !encendido || suspendida || ctx.state !== 'running') return;
    const notas = notasDe(zona, capa);
    const f = notas[Math.floor(Math.random() * notas.length)] * (Math.random() < 0.5 ? 2 : 4);
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.5, t0 + 1);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 4);
    o.connect(g);
    g.connect(salida);
    g.connect(eco);
    o.start(t0);
    o.stop(t0 + 4.1);
  }

  function programarNota() {
    clearTimeout(timerNota);
    timerNota = null;
    if (!ctx || !encendido || suspendida) return;
    timerNota = setTimeout(() => { notaSuelta(); programarNota(); }, 4000 + Math.random() * 5000);
  }

  function pulso() {
    if (!ctx || ctx.state !== 'running') return;
    const t0 = ctx.currentTime;
    latido.gain.cancelScheduledValues(t0);
    latido.gain.setValueAtTime(0.0001, t0);
    latido.gain.linearRampToValueAtTime(0.7, t0 + 0.05);
    latido.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
  }

  function activar() {
    if (!encendido) return;
    try {
      if (!ctx) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return;
        ctx = new Ctor();
        armar();
        programarNota();
        if (hayGuardian && !timerLatido) timerLatido = setInterval(pulso, 1200);
      }
      if (ctx.state === 'suspended' && !suspendida) ctx.resume();
      hacia(salida.gain, objetivo());
    } catch {
      ctx = null;
    }
  }

  // Prender o apagar desde Ajustes. No crea el contexto: eso lo hace activar() dentro de un gesto.
  function fijar(on) {
    encendido = Boolean(on);
    if (!ctx) return;
    hacia(salida.gain, objetivo());
    if (encendido && !suspendida) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      programarNota();
    } else {
      clearTimeout(timerNota);
      timerNota = null;
      if (!encendido) setTimeout(() => { if (!encendido && ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }, FUNDIDO * 1000 + 300);
    }
  }

  function volumen(v) {
    vol = Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
    if (ctx) hacia(salida.gain, objetivo(), 0.3);
  }

  function fijarZona(z, c) {
    zona = entero(z);
    capa = entero(c);
    if (!ctx) return;
    const t = tonica(zona);
    for (const o of pad) hacia(o.frequency, t);
    hacia(filtro.frequency, corte(zona));
    hacia(ruido.gain, capa >= 2 ? 0.25 : 0);
  }

  function guardian(on) {
    hayGuardian = Boolean(on);
    clearInterval(timerLatido);
    timerLatido = null;
    if (hayGuardian && ctx) {
      pulso();
      timerLatido = setInterval(pulso, 1200);
    }
    if (ctx) hacia(salida.gain, objetivo(), 1);
  }

  // Con la pestaña oculta se suspende el contexto.
  function suspender(on) {
    suspendida = Boolean(on);
    if (!ctx) return;
    if (suspendida) {
      clearTimeout(timerNota);
      timerNota = null;
      ctx.suspend().catch(() => {});
    } else if (encendido) {
      ctx.resume().catch(() => {});
      hacia(salida.gain, objetivo());
      programarNota();
    }
  }

  const info = () => ({ sonando: Boolean(ctx) && encendido && !suspendida && ctx.state === 'running', zona, capa });

  return { activar, fijar, volumen, fijarZona, guardian, suspender, info };
}
