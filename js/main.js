// Arranque, bucle, guardado, visibilidad y service worker. Todo dentro de un try: nunca pantalla en blanco.
const INTERVALO_GUARDADO_MS = 10000;
const DT_MAX = 0.25;
const CADA_ESCENA = 0.15;   // s entre actualizaciones de encargos, habilidades, guardián y secuencia

function mostrarErrorArranque() {
  const caja = document.getElementById('error-arranque');
  if (!caja) return;
  caja.hidden = false;
  document.getElementById('btn-recargar')?.addEventListener('click', () => location.reload());
}

async function arrancar() {
  // Import dinámico: si falta o falla un módulo, cae al mismo mensaje de error.
  const [dom, estadoMod, formato, almacenMod, juegoMod, hudMod, tiendaMod, eventosMod, reaccionesMod,
    fondoMod, fxMod, sonidoMod, avisosMod, panelesMod, pistasMod, vistaMod, musicaMod, encargosMod,
    habilidadesMod, guardianMod, secuenciaMod, secretosMod, rendimientoMod, persistenciaMod, respaldoMod,
    partidaMod] = await Promise.all([
    import('./ui/dom.js'), import('./nucleo/estado.js'), import('./nucleo/formato.js'),
    import('./ui/almacen.js'), import('./nucleo/juego.js'), import('./ui/hud.js'),
    import('./ui/tienda.js'), import('./ui/eventos-ui.js'), import('./ui/reacciones.js'),
    import('./ui/fondo.js'), import('./ui/fx.js'), import('./ui/sonido.js'),
    import('./ui/avisos.js'), import('./ui/paneles.js'), import('./ui/pistas.js'),
    import('./ui/vista.js'), import('./ui/musica.js'), import('./ui/encargos-ui.js'),
    import('./ui/habilidades-ui.js'), import('./ui/guardian-ui.js'), import('./ui/secuencia.js'),
    import('./ui/secretos-ui.js'), import('./ui/rendimiento.js'), import('./ui/persistencia.js'),
    import('./ui/respaldo-ui.js'), import('./ui/ajustes-partida.js'),
  ]);
  const { $ } = dom;
  const { CANT_CRIATURAS } = estadoMod;
  const { formatear, formatearEntero, formatearTiempo, formatearMetros } = formato;

  // Si el navegador no deja leer localStorage, se juega sin guardar (el almacén avisa).
  let storage;
  try {
    storage = window.localStorage;
  } catch {
    const falla = () => { throw new Error('localStorage no disponible'); };
    storage = { getItem: falla, setItem: falla, removeItem: falla };
  }
  const almacen = almacenMod.crearAlmacen(storage);
  const { estado, aviso } = almacen.cargar(Date.now());
  const juego = juegoMod.crearJuego(estado, { ahora: () => Date.now() });
  juego.iniciarRespaldo(Date.now());
  const aj = () => juego.estado.ajustes;

  const vista = vistaMod.crearVista();
  vista.aplicar(aj());
  const fondo = fondoMod.crearFondo($('fondo'));
  const fx = fxMod.crearFx($('fx'));
  const sonido = sonidoMod.crearSonido();
  const vibracion = sonidoMod.crearVibracion();
  const avisos = avisosMod.crearAvisos();
  // activar() de la música no hace nada si antes se apagó con fijar(false): al activarla desde un gesto
  // (el primer toque o el interruptor de Ajustes) se prende primero, así crea el AudioContext en ese gesto.
  const musicaBase = musicaMod.crearMusica();
  const musica = {
    ...musicaBase,
    activar() {
      musicaBase.fijar(true);
      musicaBase.activar();
    },
  };

  const ctx = {
    juego, avisos, sonido, vibracion, musica, fx, fondo, vista,
    almacen: { guardar: almacen.guardar, guardarRespaldo: almacen.guardarRespaldo, leerRespaldo: almacen.leerRespaldo },
    fmt: (x) => formatear(x, juego.estado.ajustes.notacion),
    persistencia: persistenciaMod.crearPersistencia({ juego }),
  };
  const { persistencia } = ctx;
  persistencia.revisar();
  let huboToque = false;   // el almacenamiento persistente se pide recién después de un toque
  document.addEventListener('pointerdown', () => { huboToque = true; }, { once: true, capture: true });

  const hud = hudMod.crearHud(ctx);
  const tienda = tiendaMod.crearTienda(ctx);
  const eventosUi = eventosMod.crearEventosUi(ctx);
  const guardianUi = guardianMod.crearGuardianUi(ctx);
  ctx.golpearGuardian = guardianUi.golpear;
  const escena = [
    encargosMod.crearEncargosUi(ctx), habilidadesMod.crearHabilidadesUi(ctx),
    guardianUi, secuenciaMod.crearSecuencia(ctx), secretosMod.montarSecretos(ctx),
  ];
  reaccionesMod.crearReacciones(ctx, { posicionEvento: eventosUi.posicion });
  const paneles = panelesMod.montarPaneles(ctx);
  const pistas = pistasMod.montarPistas(ctx);
  const rendimiento = rendimientoMod.crearRendimiento({ fondo, fx, avisos, juego, vista });

  const dibujos = Array.from({ length: CANT_CRIATURAS }, (_, i) => juego.infoCriatura(i).dibujo);
  let criaturasVistas = '';
  function sincronizarCriaturas() {
    const clave = juego.estado.criaturas.join(',');
    if (clave === criaturasVistas) return;
    criaturasVistas = clave;
    fondo.fijarCriaturas(juego.estado.criaturas.slice(), dibujos);
  }
  // Ajustes que viven fuera del núcleo (audio, vibración, vista): se aplican cuando cambian.
  let ajustesVistos = '';
  function sincronizarAjustes() {
    const a = aj();
    const clave = [a.sonido, a.vibracion, a.musica, a.volEfectos, a.volMusica, a.contraste, a.daltonico,
      a.texto, a.movimiento, a.ahorro].join('|');
    if (clave === ajustesVistos) return;
    ajustesVistos = clave;
    sonido.fijar(a.sonido);
    sonido.volumen(a.volEfectos);
    vibracion.fijar(a.vibracion);
    musicaBase.fijar(a.musica);
    musica.volumen(a.volMusica);
    vista.aplicar(a);
  }

  function redimensionar() {
    fondo.redimensionar();
    fx.redimensionar();
    hud.centrar();
  }
  window.addEventListener('resize', redimensionar);
  redimensionar();
  hud.reiniciar();
  sincronizarCriaturas();
  sincronizarAjustes();
  musica.fijarZona(juego.estado.zona, juego.infoHud().capa);
  // El aviso de la carga (migrada, dañada, ilegible) va en un cartel con botón: un aviso suelto
  // se pierde entre los logros que llegan en el primer segundo.
  const esVersionNueva = aviso === almacenMod.AVISO_MIGRADA || aviso === almacenMod.AVISO_ACTUALIZADA;
  if (aviso) avisos.mostrarAusencia(esVersionNueva ? 'Versión nueva' : 'Tu partida', [aviso]);

  // Aviso de respaldo: se revisa cada 5 s, no por cuadro.
  const respaldoUi = respaldoMod.crearRespaldoUi(ctx, { bajar: () => partidaMod.bajarPartida(juego), guardar });
  setInterval(() => {
    if (!document.hidden) respaldoUi.actualizar();
  }, 5000);

  // Guardado
  let avisoGuardado = false;
  function guardar() {
    if (almacen.guardar(juego.estado)) {
      persistencia.fallaGuardado(false);
      if (huboToque) persistencia.alGuardar();
      return;
    }
    persistencia.fallaGuardado(true);
    if (avisoGuardado) return;
    avisoGuardado = true;
    avisos.aviso('No se pudo guardar la partida en este navegador.', 'error');
  }

  // Ausencia: las cifras cuentan de 0 al valor (avisos.mostrarAusencia).
  const plural = (n, uno, varios) => (n === 1 ? uno : varios);
  const conPunto = (f) => (x) => `${f(x)}.`;
  function mostrarAusencia(res) {
    if (!res || res.segundosReales < 60) return;
    const nota = () => juego.estado.ajustes.notacion;
    const lineas = [`Estuviste fuera ${formatearTiempo(res.segundosReales)}.`];
    if (res.segundos < res.segundosReales - 1) {
      lineas.push(`Las criaturas trabajaron hasta el límite de ${formatear(res.tope / 3600)} h. Con mejoras se estira.`);
    }
    if (!res.luz.esCero()) lineas.push({ antes: 'Las criaturas juntaron', valor: res.luz, fmt: ctx.fmt, despues: 'luz.' });
    if (res.perlas && !res.perlas.esCero()) lineas.push({ antes: 'Ganaste', valor: res.perlas, fmt: ctx.fmt, despues: 'perlas.' });
    if (res.metros > 0) lineas.push({ antes: 'Bajaste', valor: res.metros, fmt: conPunto((m) => formatearMetros(m, nota())) });
    if (res.zonas > 0) lineas.push({ antes: 'Pasaste', valor: res.zonas, fmt: formatearEntero, despues: plural(res.zonas, 'zona.', 'zonas.') });
    if (res.compras > 0) lineas.push(`Se compraron ${formatearEntero(res.compras)} criaturas solas.`);
    if (res.emersiones > 0) lineas.push(`Emergiste ${res.emersiones} ${plural(res.emersiones, 'vez', 'veces')} solo.`);
    if (res.encargos > 0) lineas.push({ antes: 'Completaste', valor: res.encargos, fmt: formatearEntero, despues: plural(res.encargos, 'encargo.', 'encargos.') });
    if (res.rarezas > 0) lineas.push({ antes: 'Encontraste', valor: res.rarezas, fmt: formatearEntero, despues: plural(res.rarezas, 'rareza.', 'rarezas.') });
    if (res.logros > 0) lineas.push(`Conseguiste ${res.logros} ${plural(res.logros, 'logro', 'logros')}.`);
    avisos.mostrarAusencia('Mientras no estabas', lineas);
  }
  mostrarAusencia(juego.aplicarAusencia((Date.now() - juego.estado.guardadoEn) / 1000));

  // Bucle
  let raf = 0;
  let previo = 0;
  let dtDibujo = 0;
  const cada = { tienda: 0, escena: 0, paneles: 0, pistas: 0, criaturas: 0 };
  const toca = (clave, dt, intervalo) => {
    cada[clave] += dt;
    if (cada[clave] < intervalo) return false;
    cada[clave] = 0;
    return true;
  };
  function cuadro(ahora) {
    raf = requestAnimationFrame(cuadro);
    const dt = Math.min(DT_MAX, Math.max(0, (ahora - previo) / 1000));
    previo = ahora;
    juego.avanzar(dt);
    hud.actualizar();
    eventosUi.actualizar();
    if (toca('tienda', dt, 0.2) && paneles.panelActivo() === 'criaturas') tienda.actualizar();
    if (toca('escena', dt, CADA_ESCENA)) for (const pieza of escena) pieza.actualizar();
    if (toca('paneles', dt, 0.25)) {
      paneles.actualizar();
      sincronizarAjustes();
    }
    if (toca('pistas', dt, 1)) pistas.actualizar();
    if (toca('criaturas', dt, 0.5)) sincronizarCriaturas();
    // Los cuadros que se saltean (modo ahorro) suman su tiempo al próximo dibujo.
    dtDibujo = Math.min(DT_MAX, dtDibujo + dt);
    if (!rendimiento.cuadro(ahora)) return;
    fondo.dibujar(dtDibujo);
    fx.dibujar(dtDibujo);
    dtDibujo = 0;
  }
  function retomar() {
    cancelAnimationFrame(raf);
    previo = performance.now();
    raf = requestAnimationFrame(cuadro);
  }
  retomar();

  // Ocultar: guardar, anotar la hora, callar la música y cortar el bucle. Volver: aplicar la ausencia y retomar.
  let ocultoEn = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      guardar();
      ocultoEn = Date.now();
      musica.suspender(true);
      cancelAnimationFrame(raf);
      raf = 0;
      return;
    }
    musica.suspender(false);
    if (!ocultoEn) return;
    const seg = (Date.now() - ocultoEn) / 1000;
    ocultoEn = 0;
    if (seg > 1) mostrarAusencia(juego.aplicarAusencia(seg));
    retomar();
  });
  window.addEventListener('pagehide', guardar);
  setInterval(() => {
    if (!document.hidden) guardar();
  }, INTERVALO_GUARDADO_MS);

  juego.on('estado-reemplazado', () => {
    juego.iniciarRespaldo(Date.now());
    tienda.armar();
    eventosUi.reiniciar();
    hud.reiniciar();
    criaturasVistas = '';
    sincronizarCriaturas();
    sincronizarAjustes();
    guardar();
  });

  // El audio solo arranca dentro de un gesto. Los efectos, con el primero; la música, con el primero
  // en que esté prendida (puede venir prendida de una partida importada).
  const primerGesto = () => sonido.activar();
  document.addEventListener('pointerdown', primerGesto, { once: true, capture: true });
  document.addEventListener('keydown', primerGesto, { once: true, capture: true });
  let musicaLista = false;
  const gestoMusica = () => {
    if (musicaLista || !aj().musica) return;
    musicaLista = true;
    musica.activar();
  };
  document.addEventListener('pointerdown', gestoMusica, { capture: true });
  document.addEventListener('keydown', gestoMusica, { capture: true });

  registrarServiceWorker(avisos, () => guardar());
}

function registrarServiceWorker(avisos, guardar) {
  if (!('serviceWorker' in navigator)) return;
  const teniaControlador = !!navigator.serviceWorker.controller;
  let recargado = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!teniaControlador || recargado) return;
    recargado = true;
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then((registro) => {
    const ofrecer = () => {
      if (!registro.waiting || !navigator.serviceWorker.controller) return;
      avisos.versionNueva(() => {
        guardar();
        registro.waiting.postMessage({ tipo: 'activar' });
      });
    };
    ofrecer();
    registro.addEventListener('updatefound', () => {
      const nuevo = registro.installing;
      if (!nuevo) return;
      nuevo.addEventListener('statechange', () => {
        if (nuevo.state === 'installed') ofrecer();
      });
    });
  }).catch(() => {
    // sin service worker el juego anda igual, solo que no queda offline
  });
}

arrancar().catch(() => {
  console.error('Hondo: no se pudo arrancar.');
  mostrarErrorArranque();
});
