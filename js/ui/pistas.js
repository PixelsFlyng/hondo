// Pistas de primera vez: una a la vez en #pista, sin frenar nada.
import { $, fijarTexto } from './dom.js';

const MAX_PISTAS = 200;
const SEGUNDOS_VISTA = 12;

const algunaCriatura = (e, n) => e.criaturas.some((c) => c >= n);
const cuenta = (m) => Object.keys(m).length;

// Orden = prioridad. `mostrar`: cuándo conviene decirla; `cumplida`: lo que enseña ya está hecho (permanente).
const PISTAS = [
  { id: 'tocar', texto: 'Tocá la criatura para juntar luz.',
    mostrar: () => true, cumplida: (e) => e.stats.toques >= 1 },
  { id: 'primera-criatura', texto: 'Con la luz podés sumar criaturas que brillan solas: mirá la pestaña Criaturas.',
    mostrar: (e) => e.stats.toques >= 3, cumplida: (e) => e.stats.compras >= 1 },
  { id: 'combo', texto: 'Tocá seguido y el combo te rinde más.',
    mostrar: (e) => e.stats.toques >= 8, cumplida: (e) => e.stats.toques >= 40 },
  { id: 'destello', texto: 'Cada tanto cruza un destello. Atrapalo antes de que se vaya.',
    mostrar: (e) => e.eventos.activos.length > 0, cumplida: (e) => e.stats.eventos >= 1 },
  { id: 'hito', texto: 'Con 10 criaturas de un mismo tipo, esa criatura rinde mucho más.',
    mostrar: (e) => algunaCriatura(e, 6), cumplida: (e) => algunaCriatura(e, 10) },
  { id: 'cantidades', texto: 'Con ×10, ×100 o Máx comprás de a muchas.',
    mostrar: (e) => e.stats.compras >= 5, cumplida: (e) => e.ajustes.compraCantidad !== 1 },
  { id: 'mejoras', texto: 'Hay mejoras que duran lo que dura esta bajada. Mirá cuál te conviene primero.',
    mostrar: (e, x) => x.mejorasVisibles === true, cumplida: (e) => e.mejoras.length >= 1 },
  { id: 'ficha', texto: 'Tocá el nombre de una criatura para ver su ficha y cómo potencia a las demás.',
    mostrar: (e, x) => x.mejorasVisibles === true && e.stats.compras >= 10, cumplida: () => false },
  { id: 'zona-nueva', texto: 'Seguís bajando: cada zona nueva cambia el color del mar.',
    mostrar: (e) => e.zona >= 1, cumplida: () => false },
  { id: 'habilidades', texto: 'Tocá una habilidad cuando esté cargada. Se recarga sola.',
    mostrar: (e, x) => x.habilidadVisible === true, cumplida: (e) => e.stats.habilidades >= 1 },
  { id: 'guardian', texto: 'Algo grande se acerca. Tocalo rápido para vencerlo. Si lo dejás pasar, no pasa nada.',
    mostrar: (e, x) => x.guardianActivo === true, cumplida: (e) => e.stats.guardianes >= 1 },
  { id: 'encargos', texto: 'Estos encargos se renuevan solos. Tocá uno completo para cobrar.',
    mostrar: (e, x) => x.encargosVisibles === true, cumplida: (e) => e.stats.encargos >= 1 },
  { id: 'bitacora', texto: 'Todo lo que encuentres queda anotado en la Bitácora.',
    mostrar: (e, x) => x.bitacoraDescubierta === true, cumplida: () => false },
  { id: 'rareza', texto: 'Algunas criaturas nacen distintas. Esas se quedan para siempre.',
    mostrar: (e) => e.stats.rarezas >= 1, cumplida: () => false },
  { id: 'emerger', texto: 'Cuando bajaste lo suficiente, podés emerger y volver más fuerte.',
    mostrar: (e, x) => x.emergerDisponible === true, cumplida: (e) => e.stats.emersiones >= 1 },
  { id: 'arbol', texto: 'Gastá tus perlas en el árbol de la pestaña Superficie.',
    mostrar: (e) => e.stats.emersiones >= 1 && e.perlas.mayor(0), cumplida: (e) => cuenta(e.arbol) >= 1 },
  { id: 'desafios', texto: 'Hay desafíos: reglas distintas y premios que no se pierden.',
    mostrar: (e) => e.stats.emersiones >= 3, cumplida: (e) => cuenta(e.desafiosHechos) >= 1 || e.desafio !== null },
  { id: 'nivel-desafio', texto: 'Podés repetir este desafío más difícil. El premio crece.',
    mostrar: (e, x) => x.desafioSuperado === true, cumplida: () => false },
  { id: 'autos-nuevas', texto: 'Hay automatizaciones nuevas en Superficie: prendelas y se encargan solas.',
    mostrar: (e, x) => x.autosNuevas === true, cumplida: (e) => e.autos.habilidades === true || e.autos.mejoras === true },
  { id: 'abismo', texto: 'Descendiste: en la pestaña Abismo gastás ecos en mejoras.',
    mostrar: (e) => e.stats.descensos >= 1, cumplida: (e) => cuenta(e.abismo) >= 1 },
  { id: 'arrecife', texto: 'En el arrecife, cada coral rinde según sus vecinos: probá cambiarlos de lugar.',
    mostrar: (e) => e.stats.descensos >= 1 && cuenta(e.abismo) >= 1, cumplida: (e) => e.arrecife.celdas.some((c) => c !== null) },
  { id: 'fosa', texto: 'Alimentá al leviatán con fragmentos en la pestaña Fosa.',
    mostrar: (e) => e.stats.fondos >= 1, cumplida: (e) => e.leviatan >= 1 },
];

// Pura. extra: { emergerDisponible, mejorasVisibles, habilidadVisible, guardianActivo, encargosVisibles,
// bitacoraDescubierta, desafioSuperado, autosNuevas } (todo bool, ausente = false). Salta las ya vistas y las ya cumplidas.
export function pistaActual(estado, extra = {}) {
  for (const p of PISTAS) {
    if (estado.pistas.includes(p.id) || p.cumplida(estado, extra)) continue;
    if (p.mostrar(estado, extra)) return { id: p.id, texto: p.texto };
  }
  return null;
}

export function pistaCumplida(estado, id, extra = {}) {
  const p = PISTAS.find((x) => x.id === id);
  return p ? p.cumplida(estado, extra) : false;
}

function marcarVista(estado, id) {
  if (!estado.pistas.includes(id) && estado.pistas.length < MAX_PISTAS) estado.pistas.push(id);
}

// Lo que la fachada sabe y las pistas necesitan; cada dato falla por separado y queda en falso.
function datosExtra(juego) {
  const dato = (f) => { try { return f() === true; } catch { return false; } };
  return {
    emergerDisponible: dato(() => juego.infoEmerger().disponible === true),
    mejorasVisibles: dato(() => juego.infoMejoras().estado === 'visible'),
    habilidadVisible: dato(() => juego.infoHabilidades().visible === true),
    guardianActivo: dato(() => juego.infoGuardian().activo !== null),
    encargosVisibles: dato(() => juego.infoEncargos().visible === true),
    bitacoraDescubierta: dato(() => juego.infoBitacora().descubiertas >= 1),
    desafioSuperado: dato(() => juego.infoDesafios().lista.some((d) => d.nivel >= 1)),
    autosNuevas: dato(() => juego.infoAutos().some((a) => (a.clave === 'habilidades' || a.clave === 'mejoras') && a.desbloqueado)),
  };
}

export function montarPistas(ctx) {
  const nodo = $('pista');
  let id = null;
  let desde = 0;

  function actualizar() {
    const { juego } = ctx;
    const estado = juego.estado;
    const extra = datosExtra(juego);
    const ahora = performance.now() / 1000;
    let p = pistaActual(estado, extra);
    if (id && (!p || p.id !== id)) {
      if (pistaCumplida(estado, id, extra)) marcarVista(estado, id);
      p = pistaActual(estado, extra);
      id = null;
    }
    if (p && id === null) { id = p.id; desde = ahora; }
    if (p && ahora - desde >= SEGUNDOS_VISTA) {
      marcarVista(estado, p.id);
      id = null;
      p = pistaActual(estado, extra);
      if (p) { id = p.id; desde = ahora; }
    }
    fijarTexto(nodo, p ? p.texto : '');
  }

  return { actualizar };
}
