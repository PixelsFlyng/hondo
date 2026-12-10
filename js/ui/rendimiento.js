// Cuadros por segundo: baja la calidad del fondo y los efectos si el aparato no da, y con la mínima
// sugiere el modo ahorro. Con el modo ahorro dibuja a 30 fps con la calidad 0.
// Baja rápido (1 s lento por escalón). Subir es una prueba: tras un rato holgado sube un escalón y, si en los
// primeros segundos ya va lento, vuelve atrás en el acto. Cada vez que baja de un escalón al que había subido,
// la próxima prueba espera 4 veces más (10 s, 40 s, 160 s, tope 10 min): así no sube y baja en ciclos.
// Con vsync los cuadros no pasan de 60 fps, así que no hay otra forma de saber si sobra margen.
const MUESTRAS = 60;            // cuadros para el fps que se muestra
const VENTANA = 20;             // cuadros del promedio que decide
const LENTO_MS = 20;            // promedio de cuadro lento (menos de 50 fps)
const HOLGADO_MS = 17.5;        // promedio de cuadro holgado (unos 57 fps o más)
const BAJAR_MS = 1000;          // tiempo seguido lento antes de bajar un escalón
const SUBIR_MS = 10000;         // tiempo seguido holgado antes de la primera prueba de subir
const SUBIR_MAX_MS = 600000;
const ESPERA_FACTOR = 4;        // cuánto más espera la próxima prueba tras bajar de un escalón subido
const PRUEBA_MS = 3000;         // tras subir, lo que dura la prueba
const SALTO_MS = 250;           // un hueco así (pestaña oculta, pausa) no cuenta
const CALIDAD_MAX = 2;
const CUADRO_AHORRO_MS = 1000 / 30 - 2;
const TEXTO_SUGERENCIA = 'El juego va un poco lento. ¿Probás el modo ahorro?';

export function crearRendimiento({ fondo, fx, avisos, juego, vista }) {
  const intervalos = [];
  let suma = 0;
  let previo = 0;
  let ultimoDibujo = 0;
  let lentoDesde = 0;
  let holgadoDesde = 0;
  let esperaSubir = SUBIR_MS;
  let subio = false;
  let probandoHasta = 0;
  let calidadAuto = CALIDAD_MAX;
  let aplicada = -1;
  const dibujados = [];

  function fijarCalidad(c) {
    if (c === aplicada) return;
    aplicada = c;
    fondo.fijarCalidad(c);
    fx.fijarCalidad(c);
  }

  function medir(ms) {
    intervalos.push(ms);
    suma += ms;
    if (intervalos.length > VENTANA) suma -= intervalos.shift();
  }

  // Tras un cambio de calidad se mide de cero: los cuadros viejos son de la otra calidad.
  function cambiar(c) {
    calidadAuto = c;
    intervalos.length = 0;
    suma = 0;
    lentoDesde = 0;
    holgadoDesde = 0;
  }

  function sugerir() {
    const aj = juego.estado.ajustes;
    if (aj.ahorro || aj.ahorroSugerido) return;
    juego.fijarAjuste('ahorroSugerido', true);
    avisos.sugerir(TEXTO_SUGERENCIA, 'Activar', () => {
      juego.fijarAjuste('ahorro', true);
      vista.aplicar(juego.estado.ajustes);
    });
  }

  function revisar(ahora) {
    if (intervalos.length < VENTANA) return;
    const prom = suma / intervalos.length;
    if (prom > LENTO_MS) {
      holgadoDesde = 0;
      const fallaPrueba = ahora < probandoHasta;
      if (lentoDesde === 0) lentoDesde = ahora;
      if (!fallaPrueba && ahora - lentoDesde < BAJAR_MS) return;
      if (calidadAuto > 0) {
        if (subio) esperaSubir = Math.min(SUBIR_MAX_MS, esperaSubir * ESPERA_FACTOR);
        subio = false;
        probandoHasta = 0;
        cambiar(calidadAuto - 1);
      } else {
        lentoDesde = 0;
        sugerir();
      }
      return;
    }
    lentoDesde = 0;
    if (prom > HOLGADO_MS || calidadAuto >= CALIDAD_MAX) {
      holgadoDesde = 0;
      return;
    }
    if (holgadoDesde === 0) holgadoDesde = ahora;
    if (ahora - holgadoDesde < esperaSubir) return;
    subio = true;
    probandoHasta = ahora + PRUEBA_MS;
    cambiar(calidadAuto + 1);
  }

  // Devuelve false si este cuadro no se dibuja.
  function cuadro(ahora) {
    const ms = previo > 0 ? ahora - previo : 0;
    previo = ahora;
    const ahorro = juego.estado.ajustes.ahorro === true;
    if (ms > 0 && ms < SALTO_MS && !ahorro) {
      medir(ms);
      revisar(ahora);
    } else if (ms >= SALTO_MS) {
      lentoDesde = 0;
      holgadoDesde = 0;
    }
    fijarCalidad(ahorro ? 0 : calidadAuto);
    if (ahorro && ahora - ultimoDibujo < CUADRO_AHORRO_MS) return false;
    ultimoDibujo = ahora;
    dibujados.push(ahora);
    if (dibujados.length > MUESTRAS) dibujados.shift();
    return true;
  }

  function fps() {
    if (dibujados.length < 2) return 0;
    const ms = dibujados[dibujados.length - 1] - dibujados[0];
    return ms > 0 ? ((dibujados.length - 1) * 1000) / ms : 0;
  }

  return { cuadro, fps, calidad: () => aplicada };
}
