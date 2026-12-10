// Ajustes de vista (contraste, paleta, texto, movimiento, ahorro) → atributos de <html>.
// Los resuelve assets/tokens.css. No toca nada al importarse.

export function crearVista(raiz = document.documentElement, mm = (typeof window !== 'undefined' ? window.matchMedia.bind(window) : null)) {
  let actual = null;

  function sistemaReduce() {
    try {
      return Boolean(mm && mm('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  const poner = (nombre, valor) => {
    if (valor === null) raiz.removeAttribute(nombre);
    else raiz.setAttribute(nombre, valor);
  };

  function aplicar(ajustes) {
    actual = ajustes;
    poner('data-contraste', ajustes.contraste ? 'alto' : null);
    poner('data-paleta', ajustes.daltonico ? 'daltonico' : null);
    poner('data-texto', String(ajustes.texto));
    poner('data-movimiento', ajustes.movimiento ? 'reducido' : null);
    poner('data-ahorro', ajustes.ahorro ? 'si' : null);
  }

  return {
    aplicar,
    reducido: () => Boolean(actual && actual.movimiento) || sistemaReduce(),
    ahorro: () => Boolean(actual && actual.ahorro),
  };
}
