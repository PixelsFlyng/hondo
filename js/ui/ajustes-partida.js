// Partida: copiar código, descargar .txt, cargar desde archivo, importar código y reiniciar todo; además
// los bloques de almacenamiento y respaldo.
// El contenido de un archivo es hostil: acá solo se descartan los que no son texto; el resto lo valida importar().
import { el, fijarTexto } from './dom.js';
import { importarCodigo, deserializar, exportarCodigo } from '../nucleo/guardado.js';

export const MAX_ARCHIVO = 1024 * 1024;
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

// Pura: mira solo los datos del archivo, antes de leerlo.
export function revisarArchivo(archivo) {
  const a = archivo && typeof archivo === 'object' ? archivo : {};
  if (typeof a.size !== 'number' || !Number.isFinite(a.size) || a.size <= 0) return { ok: false, motivo: 'El archivo está vacío.' };
  if (a.size > MAX_ARCHIVO) return { ok: false, motivo: 'El archivo es muy grande.' };
  if (typeof a.name !== 'string' || !/\.txt$/i.test(a.name)) return { ok: false, motivo: 'Tiene que ser un archivo .txt.' };
  if (a.type !== '' && a.type !== 'text/plain') return { ok: false, motivo: 'No es un archivo de texto.' };
  return { ok: true };
}

// Pura: mira el texto ya leído (los binarios traen caracteres de control).
export function revisarTexto(texto) {
  if (typeof texto !== 'string' || texto.trim() === '') return { ok: false, motivo: 'El archivo está vacío.' };
  if (texto.length > MAX_ARCHIVO) return { ok: false, motivo: 'El archivo es muy grande.' };
  if (CONTROL.test(texto)) return { ok: false, motivo: 'No es un archivo de texto.' };
  return { ok: true };
}

const dos = (n) => String(n).padStart(2, '0');
// Pura: nombre fijo que no sale de ningún dato de la partida.
export const nombreRespaldo = (fecha) =>
  `hondo-respaldo-${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}.txt`;

// Baja el código de la partida (solo juego.exportar(), text/plain). Lanza si algo falla.
export function bajarPartida(juego, fecha = new Date(), doc = globalThis.document) {
  const url = URL.createObjectURL(new Blob([juego.exportar()], { type: 'text/plain' }));
  try {
    const a = doc.createElement('a');
    a.href = url;
    a.download = nombreRespaldo(fecha);
    doc.body.append(a);
    a.click();
    a.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

// Pura: "hace {tiempo}" para Ajustes. Un reloj que fue hacia atrás cuenta como recién.
export function textoHace(ms) {
  const min = Math.floor(Math.max(0, Number(ms) || 0) / 60000);
  if (min < 1) return 'menos de un minuto';
  if (min < 60) return min === 1 ? '1 minuto' : `${min} minutos`;
  const h = Math.floor(min / 60);
  if (h < 24) return h === 1 ? '1 hora' : `${h} horas`;
  const d = Math.floor(h / 24);
  return d === 1 ? '1 día' : `${d} días`;
}

export const TEXTO_ALMACEN = {
  protegida: 'Tu partida está protegida.',
  riesgo: 'El navegador podría borrarla si se queda sin espacio.',
  negada: 'El navegador no dio la protección. Descargá un respaldo de vez en cuando.',
  'sin-soporte': 'Tu navegador no lo permite. Descargá un respaldo de vez en cuando.',
  'sin-espacio': 'No se pudo guardar la partida en este navegador. Descargá un respaldo.',
};
const SIN_BOTON = new Set(['protegida', 'sin-soporte', 'sin-espacio']);
const OPCIONES_RESPALDO = [[3, '3 días'], [7, '7 días'], [14, '14 días'], [0, 'Nunca']];

// Bloque "Almacenamiento": ícono y texto por estado (nunca solo color) y el botón para pedir protección.
export function montarAlmacenamiento(ctx, raiz) {
  const { persistencia } = ctx;
  const icono = el('span', { class: 'estado-icono', 'aria-hidden': 'true' });
  const texto = el('p', { class: 'estado-texto' });
  const boton = el('button', { class: 'boton', type: 'button' }, 'Pedir protección');
  const tarjeta = el('div', { class: 'tarjeta estado-almacen', role: 'status' }, el('div', { class: 'estado-fila' }, icono, texto), boton);
  raiz.append(tarjeta);
  boton.addEventListener('click', async () => {
    boton.disabled = true;
    try { await persistencia.pedir(); } finally { boton.disabled = false; }
    actualizar();
  });
  function actualizar() {
    const e = persistencia ? persistencia.estado() : 'sin-soporte';
    const clase = `tarjeta estado-almacen estado-almacen--${e}`;
    if (tarjeta.className !== clase) tarjeta.className = clase;
    fijarTexto(icono, e === 'protegida' ? '✓' : '!');
    fijarTexto(texto, TEXTO_ALMACEN[e] || TEXTO_ALMACEN.riesgo);
    boton.hidden = SIN_BOTON.has(e);
  }
  if (persistencia) persistencia.onCambio(actualizar);
  actualizar();
  return { actualizar };
}

// Bloque "Respaldo": cuándo fue el último y cada cuánto recordarlo.
export function montarRespaldo(ctx, raiz) {
  const { juego } = ctx;
  const linea = el('p', { class: 'etiqueta' });
  const botones = OPCIONES_RESPALDO.map(([n, nombre]) => {
    const b = el('button', { class: 'chip chip--segmento', type: 'button', 'aria-pressed': false }, nombre);
    b.addEventListener('click', () => { juego.fijarAjuste('respaldoCada', n); actualizar(); });
    return { n, b };
  });
  raiz.append(linea,
    el('div', { class: 'campo' }, el('span', null, 'Recordarme cada:'),
      el('div', { class: 'segmentos', role: 'group', 'aria-label': 'Recordarme cada' }, ...botones.map((x) => x.b))));
  function actualizar() {
    const info = juego.infoRespaldo(Date.now());
    fijarTexto(linea, info.ultimo > 0 ? `Último respaldo: hace ${textoHace(Date.now() - info.ultimo)}` : 'Todavía no hiciste uno');
    for (const { n, b } of botones) b.setAttribute('aria-pressed', String(info.cada === n));
  }
  actualizar();
  return { actualizar };
}

export function montarPartida(ctx, raiz) {
  const { juego, avisos, almacen } = ctx;

  const error = el('div', { class: 'tarjeta tarjeta--error', role: 'alert', hidden: true });
  const mostrarError = (motivo) => {
    error.replaceChildren(el('strong', null, 'Ese archivo no sirve. No se tocó tu partida.'), el('p', { class: 'etiqueta' }, motivo || ''));
    error.hidden = false;
    ctx.sonido.tocar('error');
  };

  // Reemplaza la partida con respaldo previo. Devuelve { ok, motivo? }.
  async function reemplazar(codigo) {
    const valido = importarCodigo(codigo);
    if (!valido.ok) return { ok: false, motivo: valido.motivo || '' };
    const ok = await avisos.confirmar({
      titulo: 'Importar partida',
      texto: 'Se va a reemplazar tu partida actual. Antes guardamos una copia por las dudas.',
      aceptar: 'Importar', cancelar: 'Cancelar', peligro: true,
    });
    if (!ok) return { ok: false, cancelado: true };
    if (!almacen.guardarRespaldo(juego.serializar())) {
      avisos.aviso('No se pudo guardar la copia de seguridad, así que no se importó nada.', 'error');
      return { ok: false, cancelado: true };
    }
    const r = juego.importar(codigo);
    if (r && r.ok) {
      almacen.guardar(juego.estado);
      return { ok: true };
    }
    return { ok: false, motivo: r && r.motivo ? String(r.motivo) : '' };
  }

  // Copiar
  const salida = el('textarea', { class: 'codigo', readonly: true, 'aria-label': 'Código de tu partida', placeholder: 'Tu código aparece acá.' });
  salida.spellcheck = false;
  const btnCopiar = el('button', { class: 'boton boton--primario', type: 'button' }, 'Copiar código');
  btnCopiar.addEventListener('click', async () => {
    salida.value = juego.exportar();
    salida.select();
    try {
      await navigator.clipboard.writeText(salida.value);
      juego.marcarRespaldo(Date.now());
      avisos.aviso('Código copiado.', 'ok');
    } catch {
      salida.select();
      avisos.aviso('No se pudo copiar solo. Seleccioná el código y copialo a mano.', 'info');
    }
  });

  // Descargar
  const btnBajar = el('button', { class: 'boton', type: 'button' }, 'Descargar partida (.txt)');
  btnBajar.addEventListener('click', () => {
    try {
      bajarPartida(juego);
      juego.marcarRespaldo(Date.now());
    } catch {
      avisos.aviso('No pudimos bajar el respaldo. Probá copiar el código desde Ajustes.', 'error');
    }
  });

  // Cargar desde archivo
  const archivo = el('input', { id: 'archivo-partida', type: 'file', accept: '.txt,text/plain', hidden: true, 'aria-label': 'Archivo de partida' });
  const btnArchivo = el('button', { class: 'boton', type: 'button' }, 'Cargar desde archivo');
  btnArchivo.addEventListener('click', () => archivo.click());
  archivo.addEventListener('change', async () => {
    const f = archivo.files && archivo.files[0];
    archivo.value = '';
    error.hidden = true;
    if (!f) return;
    const previo = revisarArchivo({ name: f.name, size: f.size, type: f.type });
    if (!previo.ok) { mostrarError(previo.motivo); return; }
    let texto;
    try { texto = await f.text(); } catch { mostrarError('No se pudo leer.'); return; }
    const t = revisarTexto(texto);
    if (!t.ok) { mostrarError(t.motivo); return; }
    const r = await reemplazar(texto.trim());
    if (r.ok) avisos.aviso('Partida cargada.', 'ok');
    else if (!r.cancelado) mostrarError(r.motivo);
  });

  // Importar código
  const entrada = el('textarea', { class: 'codigo', 'aria-label': 'Código para importar', placeholder: 'Pegá acá el código de tu partida.' });
  entrada.spellcheck = false;
  const btnImportar = el('button', { class: 'boton', type: 'button' }, 'Importar');
  btnImportar.addEventListener('click', async () => {
    const codigo = entrada.value.trim();
    if (!codigo) { avisos.aviso('Pegá primero el código de tu partida.', 'error'); return; }
    error.hidden = true;
    const r = await reemplazar(codigo);
    if (r.ok) avisos.aviso('Partida importada.', 'ok');
    else if (!r.cancelado) {
      ctx.sonido.tocar('error');
      avisos.aviso(`Ese código no sirve. No se tocó tu partida.${r.motivo ? ` ${r.motivo}` : ''}`, 'error');
    }
  });

  // Reiniciar
  const btnReiniciar = el('button', { class: 'boton boton--peligro', type: 'button' }, 'Reiniciar todo');
  btnReiniciar.addEventListener('click', async () => {
    const uno = await avisos.confirmar({
      titulo: 'Reiniciar todo',
      texto: '¿Reiniciar todo? Se borra TODA tu partida: perlas, logros y estadísticas incluidos.',
      aceptar: 'Reiniciar', cancelar: 'Mejor no', peligro: true,
    });
    if (!uno) return;
    const dos2 = await avisos.confirmar({
      titulo: 'Última vez',
      texto: '¿Seguro? Se borra todo menos los ajustes. Esto no se puede deshacer.',
      aceptar: 'Sí, borrar todo', cancelar: 'Cancelar', peligro: true,
    });
    if (!dos2) return;
    if (!almacen.guardarRespaldo(juego.serializar())) {
      avisos.aviso('No se pudo guardar la copia de seguridad, así que no se reinició nada.', 'error');
      return;
    }
    juego.reiniciarTodo();
    almacen.guardar(juego.estado);
  });

  // Recuperar: carga la copia guardada antes de importar o reiniciar; la partida de ahora pasa a ser la copia (reversible).
  const btnRecuperar = el('button', { class: 'boton', type: 'button' }, 'Recuperar la partida anterior');
  const textoCopia = () => (almacen.leerRespaldo ? almacen.leerRespaldo() : null);
  const hayCopia = () => {
    const t = textoCopia();
    const r = t === null ? null : deserializar(t);
    return r && r.ok ? r : null;
  };
  btnRecuperar.addEventListener('click', async () => {
    const copia = hayCopia();
    if (!copia) { avisos.aviso('No hay una partida anterior para recuperar.', 'info'); actualizar(); return; }
    const ok = await avisos.confirmar({
      titulo: 'Recuperar la partida anterior',
      texto: 'Se va a cargar la partida que tenías antes de importar o reiniciar. La que tenés ahora queda guardada como copia, así podés volver.',
      aceptar: 'Recuperar', cancelar: 'Cancelar', peligro: true,
    });
    if (!ok) return;
    if (!almacen.guardarRespaldo(juego.serializar())) {
      avisos.aviso('No se pudo guardar la copia de la partida actual, así que no se recuperó nada.', 'error');
      return;
    }
    const r = juego.importar(exportarCodigo(copia.estado));
    if (r && r.ok) {
      almacen.guardar(juego.estado);
      avisos.aviso('Partida recuperada.', 'ok');
    } else {
      avisos.aviso('No se pudo recuperar la partida anterior.', 'error');
    }
    actualizar();
  });

  raiz.append(
    el('p', { class: 'etiqueta' }, 'Copiá el código o bajá un archivo y guardalo donde quieras. Es tu partida.'),
    salida,
    el('div', { class: 'fila-botones' }, btnCopiar, btnBajar),
    el('h3', { class: 'titulo-seccion' }, 'Cargar partida'),
    el('div', { class: 'fila-botones' }, btnArchivo, archivo),
    error,
    el('p', { class: 'etiqueta' }, 'O pegá acá el código de tu partida.'),
    entrada, btnImportar,
    el('h3', { class: 'titulo-seccion' }, 'Zona de peligro'),
    btnReiniciar,
    btnRecuperar);

  function actualizar() {
    if (!raiz.hidden && raiz.offsetParent && salida.value === '') salida.value = juego.exportar();
    btnRecuperar.hidden = textoCopia() === null;
  }
  return { actualizar };
}
