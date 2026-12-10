// Partida en localStorage: cargar con validación, guardar y respaldo. Nunca lanza.
import { estadoNuevo } from '../nucleo/estado.js';
import { serializar, deserializar } from '../nucleo/guardado.js';

const CLAVE_PARTIDA = 'hondo:partida:v2';
const CLAVE_RESPALDO = 'hondo:respaldo:v2';
const CLAVE_V1 = 'hondo:partida:v1'; // la partida de la versión anterior: no se borra nunca
const CLAVE_V1_COPIA = 'hondo:v1-original';
const CLAVE_V2_COPIA = 'hondo:v2-original'; // la partida v2 tal cual estaba antes de pasar a v3: no se borra nunca
const PREFIJO_ROTA = 'hondo:rota:';
const MAX_ROTAS = 3;

export const AVISO_ROTA = 'La partida guardada estaba dañada: guardé una copia aparte y arranqué una nueva.';
export const AVISO_MIGRADA = 'Tu partida pasó a la versión nueva. Guardé una copia de la anterior por las dudas.';
export const AVISO_ACTUALIZADA = 'Actualizamos tu partida. Hicimos una copia por las dudas.';
export const AVISO_MIGRACION_FALLIDA = 'No pudimos actualizar tu partida. La guardamos aparte y arrancamos de cero.';
export const AVISO_ILEGIBLE = 'No se pudo leer la partida guardada en este navegador: arranqué una nueva sin pisar la anterior.';

export function crearAlmacen(storage) {
  // Si no se pudo leer, no se escribe encima: lo que haya guardado sigue a salvo.
  let noPisar = false;

  function escribir(clave, texto) {
    try {
      storage.setItem(clave, texto);
      return true;
    } catch {
      return false;
    }
  }

  function clavesRotas() {
    const claves = [];
    try {
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (typeof k === 'string' && k.startsWith(PREFIJO_ROTA)) claves.push(k);
      }
    } catch {
      return [];
    }
    return claves.sort((a, b) => Number(a.slice(PREFIJO_ROTA.length)) - Number(b.slice(PREFIJO_ROTA.length)));
  }

  function guardarRota(texto, ahoraMs) {
    let ms = Math.floor(Number(ahoraMs)) || Date.now();
    while (clavesRotas().includes(PREFIJO_ROTA + ms)) ms += 1;
    escribir(PREFIJO_ROTA + ms, texto);
    const todas = clavesRotas();
    // Se borran solo las claves propias más viejas.
    for (const k of todas.slice(0, Math.max(0, todas.length - MAX_ROTAS))) {
      try {
        storage.removeItem(k);
      } catch {
        // si no se puede borrar, queda
      }
    }
  }

  function cargar(ahoraMs) {
    let texto;
    try {
      texto = storage.getItem(CLAVE_PARTIDA);
    } catch {
      noPisar = true;
      return { estado: estadoNuevo(ahoraMs), aviso: AVISO_ILEGIBLE };
    }
    let migrada = false;
    let deV2 = false;
    if (typeof texto === 'string') {
      // Si es una partida v2, la copia textual va antes de migrar y se escribe una sola vez.
      try {
        if (JSON.parse(texto)?.version === 2) {
          deV2 = true;
          if (storage.getItem(CLAVE_V2_COPIA) === null) escribir(CLAVE_V2_COPIA, texto);
        }
      } catch {
        // si no parsea, lo maneja la validación de abajo
      }
    }
    if (texto === null || texto === undefined) {
      try {
        texto = storage.getItem(CLAVE_V1);
      } catch {
        noPisar = true;
        return { estado: estadoNuevo(ahoraMs), aviso: AVISO_ILEGIBLE };
      }
      if (texto === null || texto === undefined) return { estado: estadoNuevo(ahoraMs), aviso: null };
      migrada = true;
      // La copia textual va antes de migrar y se escribe una sola vez.
      try {
        if (storage.getItem(CLAVE_V1_COPIA) === null && typeof texto === 'string') escribir(CLAVE_V1_COPIA, texto);
      } catch {
        // sin copia no se pierde nada: la clave v1 sigue intacta
      }
    }

    let r = null;
    try {
      r = typeof texto === 'string' ? deserializar(texto) : null;
    } catch {
      r = null;
    }
    if (r && r.ok) return { estado: r.estado, aviso: migrada ? AVISO_MIGRADA : deV2 ? AVISO_ACTUALIZADA : null };

    guardarRota(typeof texto === 'string' ? texto : '', ahoraMs);
    return { estado: estadoNuevo(ahoraMs), aviso: migrada || deV2 ? AVISO_MIGRACION_FALLIDA : AVISO_ROTA };
  }

  function guardar(estado) {
    if (noPisar) return false;
    try {
      estado.guardadoEn = Date.now();
      return escribir(CLAVE_PARTIDA, serializar(estado));
    } catch {
      return false;
    }
  }

  function guardarRespaldo(texto) {
    if (typeof texto !== 'string') return false;
    return escribir(CLAVE_RESPALDO, texto);
  }

  // La copia guardada antes de importar o reiniciar, o null si no hay (o no se puede leer).
  function leerRespaldo() {
    try {
      const t = storage.getItem(CLAVE_RESPALDO);
      return typeof t === 'string' ? t : null;
    } catch {
      return null;
    }
  }

  return { cargar, guardar, guardarRespaldo, leerRespaldo };
}
