// Cómo juega la simulación: lo que haría alguien atento, con todo lo de la v2. No se publica.
const ESPERA_EVENTO = 2;             // s hasta atrapar cada evento
const CAIDA_RITMO = 0.85;            // reinicia cuando la ganancia por segundo cae a este tanto del mejor
const DESAFIO_MAX = 900;             // s antes de abandonar un desafío
const REPETIR_DESAFIO = 3600;        // s entre intentos de subir de nivel un desafío ya superado
const PRESION_CADA = 1200;           // s entre intentos de la próxima presión

// reloj: { t(), tActivo() }; accion(): marca que pasó algo; m: las métricas de simular.js.
export function crearEstrategia(juego, { reloj, accion, m }) {
  const est = () => juego.estado;
  const t = () => reloj.t();
  const pendientes = new Map();
  let manual = false;
  // Ritmo de cada capa: mejor ganancia por segundo desde que empezó su ciclo.
  const ritmo = { emerger: { desde: 0, mejor: 0, tp: 0 }, abismo: { desde: 0, mejor: 0 }, fosa: { desde: 0, mejor: 0 } };
  const conviene = (r, ganancia, ciclo, duracion = t() - r.desde) => {
    const dur = Math.max(1, duracion);
    const v = ganancia.aNumero() / dur;
    if (v > r.mejor) r.mejor = v;
    return ganancia.mayorIg(ciclo) || (dur > 60 && v < CAIDA_RITMO * r.mejor);
  };
  const reiniciado = (r) => { r.desde = t(); r.mejor = 0; };

  juego.on('evento-aparece', (s) => pendientes.set(s.id, t()));
  juego.on('evento-fin', (s) => pendientes.delete(s.id));
  juego.on('emerger', () => { if (!manual) m.autoEmersiones++; reiniciado(ritmo.emerger); });
  juego.on('descenso', () => reiniciado(ritmo.abismo));
  juego.on('fondo', () => { reiniciado(ritmo.abismo); reiniciado(ritmo.fosa); });

  function comprarCriaturas() {
    const infos = [];
    for (let i = 0; i < 12; i++) infos.push(juego.infoCriatura(i));
    for (let k = 0; k < 40; k++) {
      let mejor = -1;
      let rel = -1;
      for (const c of infos) {
        if (!c.asequible) continue;
        const r = c.prodUnidad.div(c.costo).aNumero();
        if (r > rel) { rel = r; mejor = c.i; }
      }
      if (mejor < 0 || !juego.comprarCriatura(mejor).ok) break;
      infos[mejor] = juego.infoCriatura(mejor);
      for (const c of infos) c.asequible = c.asequible && est().luz.mayorIg(c.costo);
    }
  }

  function comprarBarato(lista, comprar) {
    for (let k = 0; k < 30; k++) {
      let mejor = null;
      for (const x of lista()) if (x.asequible && x.costo && (!mejor || x.costo.menor(mejor.costo))) mejor = x;
      if (!mejor || !comprar(mejor).ok) break;
      accion();
    }
  }

  const autoActivo = (clave) => {
    const a = juego.infoAutos().find((x) => x.clave === clave);
    return Boolean(a && a.desbloqueado && a.activo);
  };

  // v2: mejoras de partida, habilidades, encargos y guardián.
  function mejoras() {
    if (autoActivo('mejoras')) return;
    const info = juego.infoMejoras();
    if (info.estado !== 'visible' || info.bloqueadaPorReglas) return;
    comprarBarato(() => juego.infoMejoras().lista, (x) => juego.comprarMejora(x.id));
  }

  function habilidades() {
    if (autoActivo('habilidades')) return;
    for (const h of juego.infoHabilidades().lista) if (h.lista) juego.usarHabilidad(h.k);
  }

  function encargos() {
    for (const e of juego.infoEncargos().lista) if (e.completo && juego.cobrarEncargo(e.id).ok) accion();
  }

  // Un toque: al guardián si hay, si no a la criatura.
  function tocar() {
    if (est().guardian.activo !== null) juego.golpearGuardian();
    else juego.tocar();
  }

  // Presión: cada tanto, una partida con la próxima presión (sin reinicios solos) hasta superarla,
  // 10 min o 2 min sin poder hacer nada.
  let intento = false;
  let ultimoIntento = -Infinity;
  function presion(p, inactivo) {
    const e = est();
    if (!intento) {
      if (t() - ultimoIntento < PRESION_CADA || e.desafio !== null || !juego.infoEmerger().disponible) return;
      juego.fijarPresion(p.maxElegible);
      for (const clave of ['emerger', 'descender']) juego.fijarAuto(clave, false);
      manual = true;
      juego.emerger();
      manual = false;
      intento = true;
      return;
    }
    if (p.maxima >= p.elegida || e.tiempoPartida > 600 || inactivo > 120) {
      juego.fijarPresion(0);
      for (const clave of ['emerger', 'descender']) juego.fijarAuto(clave, true);
      intento = false;
      ultimoIntento = t();
      // Sale de la partida con presión en el acto: seguirla sin la presión elegida no rinde.
      if (juego.infoEmerger().disponible) {
        manual = true;
        juego.emerger();
        manual = false;
      }
    }
  }

  function atraparEventos() {
    for (const [id, desde] of pendientes) {
      if (t() - desde < ESPERA_EVENTO) continue;
      for (let k = 0; k < 10; k++) {
        const r = juego.tocarEvento(id);
        if (!r.ok || r.terminado) break;
      }
    }
  }

  function gastarEcos() {
    comprarBarato(() => juego.infoAbismo().tienda, (x) => juego.comprarAbismo(x.id));
    comprarBarato(() => juego.infoArrecife().tipos, (c) => juego.comprarCoral(c.tipo));
    for (const c of juego.infoArrecife().tipos) {
      for (let k = 0; k < c.libres; k++) {
        const libre = juego.infoArrecife().celdas.find((x) => x.habilitada && x.tipo === null);
        if (!libre) return;
        juego.colocarCoral(libre.indice, c.tipo);
      }
    }
  }

  // Desafíos: cada uno una vez al principio de una partida; después, cada tanto, subir de nivel el más bajo.
  // Un intento por nivel; se abandona si se estanca.
  const probados = new Set();
  let ultimaRepeticion = 0;
  function desafios(e, inactivo) {
    const de = juego.infoDesafios();
    if (de.estado !== 'visible') return;
    if (de.activo === null && e.tiempoPartida < 5) {
      const libres = de.lista.filter((x) => !probados.has(`${x.id}:${x.nivel}`));
      let d = libres.find((x) => !x.hecho);
      if (!d && t() - ultimaRepeticion >= REPETIR_DESAFIO && libres.length > 0) {
        d = libres.reduce((a, b) => (b.nivel < a.nivel ? b : a));
        ultimaRepeticion = t();
      }
      if (d && juego.entrarDesafio(d.id).ok) { probados.add(`${d.id}:${d.nivel}`); accion(); }
    } else if (de.activo !== null && (e.tiempoPartida > DESAFIO_MAX || inactivo > 120)) {
      if (juego.abandonarDesafio().ok) accion();
    }
  }

  // Cada segundo; lo que cambia despacio, cada 5 s (lento).
  function jugar(lento, inactivo) {
    const e = est();
    if (e.ajustes.compraCantidad !== 1) juego.fijarAjuste('compraCantidad', 1);
    mejoras();
    // Con la compra automática prendida, compra el juego (como haría quien juega).
    if (!e.autos.compra || !juego.infoAutos()[0].desbloqueado) comprarCriaturas();
    atraparEventos();
    habilidades();
    encargos();
    if (lento) {
      for (const a of juego.infoAutos()) {
        if (!a.desbloqueado || a.activo || (intento && a.valor)) continue;
        juego.fijarAuto(a.clave, true, a.valor ? { modo: 'ganancia', numero: 100 } : undefined);
      }
      if (!autoActivo('arbol')) comprarBarato(() => juego.infoArbol(), (n) => juego.comprarNodo(n.id));
    }
    if (m.fin1 !== null && m.partida2 === null && e.zona >= m.zona1 && e.stats.emersiones === 1) m.partida2 = t() - m.fin1;

    const ab = juego.infoAbismo();
    if (lento && ab.estado === 'visible') gastarEcos();
    const fo = juego.infoFosa();
    if (lento && fo.estado === 'visible') {
      if (fo.leviatan.asequible && juego.alimentarLeviatan(true).ok) accion();
      presion(fo.presion, inactivo);
    }
    if (intento) return;

    const em = juego.infoEmerger();
    if (em.disponible && m.emerger1 === null) m.emerger1 = t();
    if (e.tiempoPartida < ritmo.emerger.tp) ritmo.emerger.mejor = 0;
    ritmo.emerger.tp = e.tiempoPartida;
    if (em.disponible && conviene(ritmo.emerger, em.ganancia, e.perlasCiclo.mayor(0) ? e.perlasCiclo : em.ganancia, e.tiempoPartida)) {
      if (m.fin1 === null) { m.fin1 = t(); m.zona1 = e.zona; }
      manual = true;
      juego.emerger();
      manual = false;
    }
    if (ab.disponible && conviene(ritmo.abismo, ab.ganancia, e.ecosCiclo.mayor(0) ? e.ecosCiclo : ab.ganancia)) juego.descender();
    if (fo.disponible && conviene(ritmo.fosa, fo.ganancia, e.fragmentos.mayor(0) ? e.fragmentos : fo.ganancia)) juego.tocarFondo();
    desafios(est(), inactivo);
  }

  return { jugar, tocar };
}
