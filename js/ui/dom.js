// Armar el DOM sin innerHTML: todo texto va como nodo de texto.

const ATRIBUTO = /^(?:class|id|type|role|title|for|name|value|min|max|step|placeholder|accept|inputmode|readonly|tabindex|hidden|disabled|aria-[a-z]+|data-[a-z0-9-]+)$/;
const ETIQUETA = /^[a-z][a-z0-9-]*$/;

export function $(id) {
  const nodo = document.getElementById(id);
  if (!nodo) throw new Error(`Falta el elemento #${id}`);
  return nodo;
}

export function el(etiqueta, attrs, ...hijos) {
  if (!ETIQUETA.test(etiqueta)) throw new Error('Etiqueta no válida');
  const nodo = document.createElement(etiqueta);
  if (attrs) {
    for (const [nombre, valor] of Object.entries(attrs)) {
      if (!ATRIBUTO.test(nombre)) throw new Error(`Atributo no permitido: ${nombre}`);
      if (valor === null || valor === undefined) continue;
      if (typeof valor === 'boolean') {
        // aria-* necesita "false" explícito; el resto de los booleanos se ponen solo si son true
        if (nombre.startsWith('aria-')) nodo.setAttribute(nombre, String(valor));
        else if (valor) nodo.setAttribute(nombre, '');
      } else {
        nodo.setAttribute(nombre, String(valor));
      }
    }
  }
  for (const hijo of hijos) {
    if (hijo === null || hijo === undefined || hijo === false) continue;
    nodo.append(typeof hijo === 'object' ? hijo : String(hijo));
  }
  return nodo;
}

export function vaciar(nodo) {
  while (nodo.firstChild) nodo.removeChild(nodo.firstChild);
}

export function fijarTexto(nodo, texto) {
  const t = String(texto);
  if (nodo.textContent !== t) nodo.textContent = t;
}

export function fijarVar(nodo, nombre, valor) {
  const v = String(valor);
  if (nodo.style.getPropertyValue(nombre) !== v) nodo.style.setProperty(nombre, v);
}
