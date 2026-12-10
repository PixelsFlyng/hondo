const VERSION = 'hondo-v4-1';

const ARCHIVOS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'styles/base.css',
  'styles/pantalla.css',
  'styles/ambiente.css',
  'styles/paneles.css',
  'styles/escena.css',
  'styles/colecciones.css',
  'styles/cuidado.css',
  'assets/tokens.css',
  'assets/icono.svg',
  'assets/icono-32.png',
  'assets/icono-128.png',
  'assets/icono-192.png',
  'assets/icono-512.png',
  'assets/icono-maskable-512.png',
  'assets/icono-apple-180.png',
  'js/main.js',
  'js/nucleo/num.js',
  'js/nucleo/formato.js',
  'js/nucleo/azar.js',
  'js/nucleo/estado.js',
  'js/nucleo/migracion.js',
  'js/nucleo/criaturas.js',
  'js/nucleo/zonas.js',
  'js/nucleo/produccion.js',
  'js/nucleo/motor.js',
  'js/nucleo/eventos.js',
  'js/nucleo/guardado.js',
  'js/nucleo/logros.js',
  'js/nucleo/efectos.js',
  'js/nucleo/emerger.js',
  'js/nucleo/arbol.js',
  'js/nucleo/desafios.js',
  'js/nucleo/abismo.js',
  'js/nucleo/arrecife.js',
  'js/nucleo/fosa.js',
  'js/nucleo/objetivos.js',
  'js/nucleo/juego.js',
  'js/nucleo/juego-info.js',
  'js/nucleo/mejoras.js',
  'js/nucleo/mejoras-datos.js',
  'js/nucleo/habilidades.js',
  'js/nucleo/guardianes.js',
  'js/nucleo/rarezas.js',
  'js/nucleo/encargos.js',
  'js/nucleo/bitacora.js',
  'js/nucleo/bitacora-datos.js',
  'js/nucleo/secretos.js',
  'js/nucleo/historial.js',
  'js/nucleo/sistemas.js',
  'js/nucleo/juego-extra.js',
  'js/nucleo/respaldo.js',
  'js/ui/dom.js',
  'js/ui/almacen.js',
  'js/ui/hud.js',
  'js/ui/tienda.js',
  'js/ui/eventos-ui.js',
  'js/ui/reacciones.js',
  'js/ui/fondo.js',
  'js/ui/fx.js',
  'js/ui/sonido.js',
  'js/ui/avisos.js',
  'js/ui/paneles.js',
  'js/ui/panel-superficie.js',
  'js/ui/panel-desafios.js',
  'js/ui/panel-abismo.js',
  'js/ui/panel-fosa.js',
  'js/ui/panel-logros.js',
  'js/ui/panel-ajustes.js',
  'js/ui/pistas.js',
  'js/ui/vista.js',
  'js/ui/nadadores.js',
  'js/ui/musica.js',
  'js/ui/habilidades-ui.js',
  'js/ui/guardian-ui.js',
  'js/ui/encargos-ui.js',
  'js/ui/secuencia.js',
  'js/ui/secretos-ui.js',
  'js/ui/rendimiento.js',
  'js/ui/ficha.js',
  'js/ui/panel-mejoras.js',
  'js/ui/panel-bitacora.js',
  'js/ui/ajustes-partida.js',
  'js/ui/estadisticas.js',
  'js/ui/velo-zona.js',
  'js/ui/persistencia.js',
  'js/ui/respaldo-ui.js',
  'js/ui/acerca-de.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(
        claves
          .filter((k) => k.startsWith('hondo-') && k !== VERSION)
          .map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(responder(req));
});

async function responder(req) {
  const guardada = await caches.match(req);
  if (guardada) return guardada;
  try {
    const resp = await fetch(req);
    if (resp.ok && resp.type === 'basic') {
      const copia = resp.clone();
      caches.open(VERSION).then((cache) => cache.put(req, copia));
    }
    return resp;
  } catch (err) {
    if (req.mode === 'navigate') {
      const inicio = await caches.match('index.html');
      if (inicio) return inicio;
    }
    throw err;
  }
}

// Solo un cliente de este mismo origen puede pedir la activación, y solo con { tipo: 'activar' }.
self.addEventListener('message', (event) => {
  if (event.origin && event.origin !== self.location.origin) return;
  const src = event.source;
  if (!src || typeof src.url !== 'string' || new URL(src.url).origin !== self.location.origin) return;
  const d = event.data;
  if (d && typeof d === 'object' && Object.keys(d).length === 1 && d.tipo === 'activar') {
    self.skipWaiting();
  }
});
