import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../js/nucleo/num.js';
import { estadoNuevo } from '../js/nucleo/estado.js';
import { metrosDeZona } from '../js/nucleo/zonas.js';
import { crearJuego } from '../js/nucleo/juego.js';
import { validarEstado } from '../js/nucleo/guardado.js';
import { ZONA_EMERGER } from '../js/nucleo/emerger.js';
import { COMPRAS_PARA_MEJORAS } from '../js/nucleo/mejoras.js';
import { SECRETOS_INTERACCION } from '../js/nucleo/secretos.js';

function enZona(e, z) {
  e.zona = z;
  e.metros = metrosDeZona(z);
  e.stats.zonaMax = Math.max(e.stats.zonaMax, z);
  e.luzPartida = D.de(1e12);
}
const juegoDe = (e = estadoNuevo(0, 1)) => crearJuego(e, { ahora: () => 0 });
const anotar = (j) => {
  const vistos = [];
  j.on('*', (s) => vistos.push(s));
  return vistos;
};

// Una partida con todo a la vista: mejoras, habilidades, encargos, guardián.
function partidaLlena() {
  const e = estadoNuevo(0, 7);
  enZona(e, 12);
  e.stats.compras = COMPRAS_PARA_MEJORAS + 10;
  e.stats.tiempoJugado = 4000;
  e.stats.emersiones = 4;
  e.criaturas[0] = 60;
  e.criaturas[1] = 30;
  e.luz = D.de(1e15);
  return e;
}

test('fachada v2: cada método nuevo existe y devuelve su forma', () => {
  const j = juegoDe(partidaLlena());
  const m = j.infoMejoras();
  assert.equal(m.estado, 'visible');
  assert.ok(m.total >= 40 && Array.isArray(m.lista));
  for (const x of m.lista) for (const k of ['id', 'nombre', 'descripcion', 'grupo', 'estado', 'pista', 'costo', 'asequible', 'tiempo']) assert.ok(k in x, k);
  const h = j.infoHabilidades();
  assert.equal(h.lista.length, 4);
  assert.equal(h.visible, true);
  for (const x of h.lista) for (const k of ['k', 'id', 'nombre', 'desbloqueada', 'carga', 'activa', 'duracion', 'lista']) assert.ok(k in x, k);
  const g = j.infoGuardian();
  assert.ok('activo' in g && 'reintento' in g);
  j.avanzar(1.5);
  const en = j.infoEncargos();
  assert.equal(en.visible, true);
  assert.equal(en.lista.length, 3);
  assert.equal(new Set(en.lista.map((x) => x.tipo)).size, 3);
  const b = j.infoBitacora();
  assert.ok(b.total >= 50 && b.grupos.length > 0 && b.descubiertas > 0);
  const st = j.infoEstadisticas();
  assert.ok(Array.isArray(st.records) && Array.isArray(st.puntos) && Array.isArray(st.marcas));
  const n = j.infoNovedades();
  for (const k of ['criaturas', 'superficie', 'desafios', 'abismo', 'fosa', 'logros']) {
    assert.equal(typeof n[k].n, 'number', k);
    assert.equal(typeof n[k].clave, 'string', k);
  }
  assert.ok(n.criaturas.n > 0);
  assert.equal(j.infoHud().capa, 1);
  assert.equal(j.infoPestanas().find((x) => x.id === 'logros').etiqueta, 'Bitácora');
  const claves = j.infoAutos().map((a) => a.clave);
  assert.ok(claves.includes('habilidades') && claves.includes('mejoras'));
  for (const x of j.infoArbol()) assert.ok('tiempo' in x);
  for (const x of j.infoAbismo().tienda) assert.ok('tiempo' in x);
  for (const x of j.infoArrecife().tipos) assert.ok('tiempo' in x);
  assert.ok('tiempo' in j.infoFosa().leviatan);
  assert.equal(validarEstado(j.estado).ok, true);
});

test('comprar una mejora, usar una habilidad, golpear al guardián y cobrar un encargo', () => {
  const j = juegoDe(partidaLlena());
  const vistos = anotar(j);
  const prod0 = j.infoHud().prod;
  const m = j.infoMejoras().lista.find((x) => x.estado === 'disponible' && x.grupo === 'criatura');
  assert.equal(j.comprarMejora(m.id).ok, true);
  assert.ok(j.infoHud().prod.mayor(prod0), 'la mejora sube la producción en el acto');
  assert.equal(j.comprarMejora(m.id).ok, false);
  assert.equal(j.comprarMejora('__proto__').ok, false);

  j.estado.habilidades.carga[0] = 1;
  const antes = j.infoHud().prod;
  assert.equal(j.usarHabilidad(0).ok, true);
  assert.ok(j.infoHud().prod.mayor(antes), 'el aura se aplica en el acto');
  assert.equal(j.usarHabilidad(0).ok, false);
  assert.equal(j.usarHabilidad(9).ok, false);
  assert.ok(vistos.some((s) => s.tipo === 'habilidad' && s.auto === false));

  j.avanzar(1.5);   // aparece el guardián de la zona 10
  const g = j.infoGuardian().activo;
  assert.ok(g, 'hay guardián');
  let r;
  for (let k = 0; k < 500 && j.infoGuardian().activo; k++) r = j.golpearGuardian();
  assert.equal(r.vencido, true);
  assert.ok(vistos.some((s) => s.tipo === 'guardian-fin' && s.vencido));
  assert.ok(j.estado.bitacora.includes(`gd-${g.guardian}`), 'la bitácora lo anota');

  const e = j.infoEncargos().lista[0];
  assert.equal(j.cobrarEncargo(e.id).ok, e.completo);
  j.estado.stats.toques += 1e6;
  j.estado.stats.compras += 1e6;
  j.avanzar(1);
  const listo = j.infoEncargos().lista.find((x) => x.completo);
  assert.ok(listo, 'un encargo completo');
  const luz = j.estado.luz;
  assert.equal(j.cobrarEncargo(listo.id).ok, true);
  assert.ok(j.estado.luz.mayor(luz));
  assert.equal(j.infoEncargos().lista.length, 3, 'aparece otro en el acto');
  const otro = j.infoEncargos().lista[0];
  assert.equal(j.descartarEncargo(otro.id).ok, true);
  assert.equal(j.descartarEncargo(j.infoEncargos().lista[0].id).ok, false, 'el segundo descarte espera');
});

test('secretos: solo los de interacción se descubren desde la interfaz y dan logro al segundo', () => {
  const j = juegoDe();
  assert.equal(j.descubrirSecreto('secreto-espejo').ok, false);
  assert.equal(j.descubrirSecreto('inventado').ok, false);
  const r = j.descubrirSecreto(SECRETOS_INTERACCION[0]);
  assert.deepEqual(r, { ok: true, nuevo: true });
  assert.equal(j.descubrirSecreto(SECRETOS_INTERACCION[0]).nuevo, false);
  j.avanzar(1.1);
  assert.ok(j.estado.logros.includes(SECRETOS_INTERACCION[0]));
});

test('emerger vacía las mejoras, despide al guardián y apaga las habilidades (la carga queda)', () => {
  const e = partidaLlena();
  enZona(e, ZONA_EMERGER + 4);
  const j = juegoDe(e);
  const vistos = anotar(j);
  const m = j.infoMejoras().lista.find((x) => x.estado === 'disponible');
  assert.equal(j.comprarMejora(m.id).ok, true);
  j.avanzar(1.5);
  assert.ok(j.estado.guardian.activo, 'hay guardián');
  j.estado.habilidades.carga = [1, 0.5, 0.3, 0];
  assert.equal(j.usarHabilidad(0).ok, true);
  assert.equal(j.emerger().ok, true);
  const s = j.estado;
  assert.deepEqual(s.mejoras, []);
  assert.equal(s.guardian.activo, null);
  assert.equal(s.guardian.ultimo, 0);
  assert.deepEqual(s.habilidades.activa, [0, 0, 0, 0]);
  assert.deepEqual(s.habilidades.carga.slice(1), [0.5, 0.3, 0]);
  assert.ok(vistos.some((x) => x.tipo === 'guardian-fin' && !x.vencido));
  assert.ok(vistos.some((x) => x.tipo === 'habilidad-fin' && x.k === 0));
  assert.equal(validarEstado(s).ok, true);
});

test('ausencia: lo que se emite lleva ausencia: true y el resumen suma perlas, encargos y rarezas', () => {
  const e = partidaLlena();
  e.arbol = { luz: 1, autocompra: 1 };
  e.autos.compra = true;
  e.guardian.activo = { tipo: 'anguilon', zona: 10, vida: 5, vidaMax: 20, restante: 10, duracion: 20 };
  e.guardian.ultimo = 10;
  const j = juegoDe(e);
  const vistos = anotar(j);
  const r = j.aplicarAusencia(3 * 3600);
  assert.ok(r.perlas instanceof D);
  assert.ok(Number.isInteger(r.encargos) && r.encargos >= 0);
  assert.ok(Number.isInteger(r.rarezas) && r.rarezas >= 0);
  assert.ok(r.luz.mayor(0));
  assert.ok(vistos.length > 0);
  for (const s of vistos) assert.equal(s.ausencia, true, s.tipo);
  assert.ok(vistos.some((s) => s.tipo === 'guardian-fin' && !s.vencido), 'el guardián se fue');
  assert.equal(j.estado.guardian.escapado, 10);
  assert.ok(!vistos.some((s) => s.tipo === 'habilidad-lista'), 'en la ausencia no avisa habilidades');
  assert.equal(validarEstado(j.estado).ok, true);
});

test('fijarAjuste acepta los ajustes nuevos y rechaza lo inválido', () => {
  const j = juegoDe();
  const ok = [['musica', false], ['contraste', true], ['daltonico', true], ['movimiento', true], ['ahorro', true],
    ['ahorroSugerido', true], ['volEfectos', 0], ['volMusica', 1], ['volEfectos', 0.35], ['texto', 3]];
  for (const [k, v] of ok) {
    assert.equal(j.fijarAjuste(k, v).ok, true, `${k}=${v}`);
    assert.equal(j.estado.ajustes[k], v);
  }
  const malos = [['volEfectos', 1.5], ['volMusica', -0.1], ['volEfectos', NaN], ['volMusica', '0.5'], ['texto', 4],
    ['texto', '2'], ['musica', 'si'], ['contraste', 1], ['ahorro', null], ['__proto__', true], ['inventado', true]];
  for (const [k, v] of malos) assert.equal(j.fijarAjuste(k, v).ok, false, `${k}=${String(v)}`);
  assert.equal(j.estado.ajustes.volEfectos, 0.35);
  assert.equal(validarEstado(j.estado).ok, true);
});

test('con Instinto y el auto prendido, las habilidades se usan solas; sin el auto, no', () => {
  const e = partidaLlena();
  e.arbol = { luz: 1, toque: 1, autotoque: 1, instinto: 1 };
  e.habilidades.carga = [1, 1, 1, 1];
  const j = juegoDe(e);
  const vistos = anotar(j);
  j.avanzar(0.5);
  assert.ok(!vistos.some((s) => s.tipo === 'habilidad'), 'apagado no la usa');
  assert.equal(j.fijarAuto('habilidades', true).ok, true);
  j.avanzar(0.5);
  assert.ok(vistos.some((s) => s.tipo === 'habilidad' && s.auto === true));
  assert.equal(juegoDe().fijarAuto('habilidades', true).ok, false, 'sin Instinto no se destraba');
});

test('Ojo de buzo marca la compra más rendidora; tocar carga habilidades y guarda el combo máximo', () => {
  const e = partidaLlena();
  const j = juegoDe(e);
  assert.ok(!Array.from({ length: 12 }, (_, i) => j.infoCriatura(i)).some((c) => c.rinde));
  e.arbol.ojo = 1;
  const j2 = juegoDe(e);
  assert.equal(Array.from({ length: 12 }, (_, i) => j2.infoCriatura(i)).filter((c) => c.rinde).length, 1);
  const carga = j2.estado.habilidades.carga[0];
  for (let k = 0; k < 20; k++) j2.tocar();
  assert.ok(j2.estado.habilidades.carga[0] > carga);
  assert.ok(j2.estado.stats.comboMax >= 20);
});

test('las rarezas, la bitácora y el historial salen de los sucesos de cada tanda', () => {
  const e = partidaLlena();
  e.stats.tiempoJugado = 0;
  e.historial.siguienteEn = 0;
  const j = juegoDe(e);
  j.avanzar(2.5);
  assert.ok(j.estado.historial.puntos.length > 0, 'punto del gráfico');
  enZona(j.estado, ZONA_EMERGER + 1);
  j.emerger();
  assert.equal(j.estado.historial.marcas.at(-1)[1], 1, 'marca de emerger');
  for (let k = 0; k < 3000; k++) j.comprarCriatura(0);
  assert.equal(validarEstado(j.estado).ok, true);
});
