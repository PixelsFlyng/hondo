// Almacenamiento persistente (navigator.storage): se pide una sola vez, después de un toque, y nunca más solo.
// Todo en try/catch y con tope de tiempo: un navegador raro no puede romper el juego.
const TOPE_MS = 5000;

export function crearPersistencia({
  almacenamiento = typeof navigator !== 'undefined' ? navigator.storage : undefined,
  juego,
  tope = TOPE_MS,
  ahora = () => Date.now(),
} = {}) {
  let base = 'riesgo';
  let sinEspacio = false;
  let enCurso = false;
  const oyentes = [];

  const soporta = () => {
    try {
      return !!almacenamiento && typeof almacenamiento.persist === 'function' && typeof almacenamiento.persisted === 'function';
    } catch {
      return false;
    }
  };
  const estado = () => (sinEspacio ? 'sin-espacio' : base);
  const avisar = () => {
    for (const fn of oyentes) {
      try { fn(estado()); } catch { /* un oyente roto no frena a los demás */ }
    }
  };
  function poner(nuevo) {
    if (base === nuevo) return;
    base = nuevo;
    avisar();
  }
  const marcar = () => {
    try { juego.marcarPersistencia(); } catch { /* sin partida que marcar */ }
  };

  // Nunca rechaza: { ok, valor }. Si la promesa no responde en `tope` ms, cuenta como fallida.
  function conTope(fn) {
    return new Promise((resolver) => {
      let listo = false;
      let t = 0;
      const fin = (r) => {
        if (listo) return;
        listo = true;
        clearTimeout(t);
        resolver(r);
      };
      t = setTimeout(() => fin({ ok: false }), tope);
      try {
        Promise.resolve(fn()).then((valor) => fin({ ok: true, valor }), () => fin({ ok: false }));
      } catch {
        fin({ ok: false });
      }
    });
  }

  async function solicitar() {
    const r = await conTope(() => almacenamiento.persist());
    poner(r.ok && r.valor === true ? 'protegida' : 'negada');
  }

  // Al arrancar: solo mira cómo está, no pide nada.
  async function revisar() {
    if (!soporta()) { poner('sin-soporte'); return; }
    const r = await conTope(() => almacenamiento.persisted());
    if (r.ok && r.valor === true) poner('protegida');
  }

  // Después de un guardado exitoso (y de un toque). Un solo pedido en la vida de la partida.
  function alGuardar() {
    if (enCurso) return Promise.resolve();
    let info = null;
    try { info = juego.infoRespaldo(ahora()); } catch { return Promise.resolve(); }
    if (!info || info.persistPedido) return Promise.resolve();
    marcar();
    if (!soporta()) { poner('sin-soporte'); return Promise.resolve(); }
    enCurso = true;
    return (async () => {
      const p = await conTope(() => almacenamiento.persisted());
      if (p.ok && p.valor === true) poner('protegida');
      else await solicitar();
    })().catch(() => {}).finally(() => { enCurso = false; });
  }

  // El botón "Pedir protección" de Ajustes.
  async function pedir() {
    if (enCurso) return estado();
    if (!soporta()) { poner('sin-soporte'); return estado(); }
    enCurso = true;
    marcar();
    try { await solicitar(); } catch { poner('negada'); } finally { enCurso = false; }
    return estado();
  }

  function fallaGuardado(falla) {
    const nuevo = !!falla;
    if (nuevo === sinEspacio) return;
    sinEspacio = nuevo;
    avisar();
  }

  function onCambio(fn) {
    if (typeof fn === 'function') oyentes.push(fn);
  }

  return { alGuardar, pedir, estado, onCambio, fallaGuardado, revisar };
}
