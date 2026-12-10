// Logros: lógica pura. Las condiciones leen solo campos del estado.
import { D } from './num.js';
import { SECRETOS } from './secretos.js';
import { ENTRADAS, FRAGMENTOS } from './bitacora-datos.js';

export const BONO_POR_LOGRO = 0.02;
const MAX_LOGROS = 500;

export const CATEGORIAS = Object.freeze([
  { id: 'primeros', nombre: 'Primeros pasos' },
  { id: 'criaturas', nombre: 'Criaturas' },
  { id: 'profundidad', nombre: 'Profundidad' },
  { id: 'eventos', nombre: 'Eventos' },
  { id: 'luz', nombre: 'Luz' },
  { id: 'reinicios', nombre: 'Reinicios' },
  { id: 'desafios', nombre: 'Desafíos' },
  { id: 'maestria', nombre: 'Maestría' },
  { id: 'coleccion', nombre: 'Colección' },
  { id: 'constancia', nombre: 'Constancia' },
  { id: 'secretos', nombre: 'Secretos' },
]);

const st = (e) => e.stats;
const mejor = (e) => e.criaturas.reduce((m, c) => (c > m ? c : m), 0);
const todas = (e, n) => e.criaturas.every((c) => c >= n);
const cuenta = (m) => Object.keys(m).length;
const zonaMax = (e) => Math.max(e.stats.zonaMax, e.zona);
const nivelMax = (e) => Object.values(e.desafiosHechos).reduce((m, n) => (n > m ? n : m), 0);
const sumaNiveles = (e) => Object.values(e.desafiosHechos).reduce((a, n) => a + n, 0);
const horas = (e, h) => st(e).tiempoJugado >= h * 3600;

function l(categoria, id, nombre, descripcion, cumple, pista) {
  return { id, nombre, descripcion, oculto: false, categoria, cumple, ...(pista ? { pista } : {}) };
}
function oculto(categoria, id, nombre, descripcion, pista, cumple) {
  return { id, nombre, descripcion, oculto: true, categoria, pista, cumple };
}

const DESCRIPCION_SECRETO = {
  'secreto-nombre': 'Repetiste el nombre de una zona hasta que respondió.',
  'secreto-quieto': 'Esperaste tres minutos sin tocar nada.',
  'secreto-mantener': 'Mantuviste apretada a la criatura sin soltarla.',
  'secreto-madrugada': 'Tocaste la criatura en plena madrugada.',
  'secreto-ambiente': 'Apartaste a treinta criaturas del ambiente en una sola sesión.',
  'secreto-esquinas': 'Recorriste las cuatro esquinas en orden.',
  'secreto-espejo': 'Juntaste la misma cantidad de las cinco primeras criaturas.',
  'secreto-cuatro': 'Tuviste las cuatro habilidades encendidas a la vez.',
  'secreto-austero': 'Llegaste a la zona 20 sin una sola mejora de partida.',
  'secreto-perfecto': 'Venciste a un guardián con tiempo de sobra.',
  'secreto-gemelas': 'Conseguiste dos rarezas de la misma criatura.',
  'secreto-capicua': 'Tu luz fue un número capicúa.',
};

export const LOGROS = [
  // primeros pasos
  l('primeros', 'primer-toque', 'Primera chispa', 'Tocá la criatura por primera vez.', (e) => st(e).toques >= 1),
  l('primeros', 'toques-100', 'Pulso firme', 'Tocá 100 veces.', (e) => st(e).toques >= 100),
  l('primeros', 'toques-1000', 'Dedo luminoso', 'Tocá 1.000 veces.', (e) => st(e).toques >= 1000),
  l('primeros', 'toques-10000', 'Latido incansable', 'Tocá 10.000 veces.', (e) => st(e).toques >= 10000),
  l('primeros', 'primera-compra', 'Compañía', 'Sumá tu primera criatura.', (e) => st(e).compras >= 1),
  l('primeros', 'compras-100', 'Cardumen', 'Hacé 100 compras de criaturas.', (e) => st(e).compras >= 100),
  l('primeros', 'compras-1000', 'Marea viva', 'Hacé 1.000 compras de criaturas.', (e) => st(e).compras >= 1000),
  // criaturas
  l('criaturas', 'mismas-10', 'Pequeño grupo', 'Tené 10 criaturas de un mismo tipo.', (e) => mejor(e) >= 10),
  l('criaturas', 'mismas-50', 'Colonia', 'Tené 50 criaturas de un mismo tipo.', (e) => mejor(e) >= 50),
  l('criaturas', 'mismas-100', 'Enjambre', 'Tené 100 criaturas de un mismo tipo.', (e) => mejor(e) >= 100),
  l('criaturas', 'mismas-250', 'Nube viva', 'Tené 250 criaturas de un mismo tipo.', (e) => mejor(e) >= 250),
  l('criaturas', 'mismas-1000', 'Océano de uno', 'Tené 1.000 criaturas de un mismo tipo.', (e) => mejor(e) >= 1000),
  l('criaturas', 'mismas-5000', 'Un mar de lo mismo', 'Tené 5.000 criaturas de un mismo tipo.', (e) => mejor(e) >= 5000),
  l('criaturas', 'todas-1', 'Vecindario completo', 'Tené al menos una de cada criatura.', (e) => todas(e, 1)),
  l('criaturas', 'todas-10', 'Todos por igual', 'Tené 10 de cada criatura.', (e) => todas(e, 10)),
  l('criaturas', 'todas-100', 'Mar poblado', 'Tené 100 de cada criatura.', (e) => todas(e, 100)),
  l('criaturas', 'todas-250', 'Mar rebosante', 'Tené 250 de cada criatura.', (e) => todas(e, 250)),
  // profundidad
  l('profundidad', 'zona-5', 'Aguas azules', 'Llegá a la zona 5.', (e) => zonaMax(e) >= 5),
  l('profundidad', 'zona-10', 'Bajando', 'Llegá a la zona 10.', (e) => zonaMax(e) >= 10),
  l('profundidad', 'zona-25', 'Sin luz del sol', 'Llegá a la zona 25.', (e) => zonaMax(e) >= 25),
  l('profundidad', 'zona-50', 'Mitad del camino', 'Llegá a la zona 50.', (e) => zonaMax(e) >= 50),
  l('profundidad', 'zona-100', 'Cien capas de mar', 'Llegá a la zona 100.', (e) => zonaMax(e) >= 100),
  l('profundidad', 'zona-200', 'Donde nadie baja', 'Llegá a la zona 200.', (e) => zonaMax(e) >= 200),
  l('profundidad', 'zona-400', 'Más allá del mapa', 'Llegá a la zona 400.', (e) => zonaMax(e) >= 400),
  l('profundidad', 'zona-600', 'Silencio espeso', 'Llegá a la zona 600.', (e) => zonaMax(e) >= 600),
  l('profundidad', 'zona-1000', 'Mil capas', 'Llegá a la zona 1.000.', (e) => zonaMax(e) >= 1000),
  l('profundidad', 'zona-1500', 'Costumbre de oscuridad', 'Llegá a la zona 1.500.', (e) => zonaMax(e) >= 1500),
  l('profundidad', 'zona-2000', 'Casi un cielo', 'Llegá a la zona 2.000.', (e) => zonaMax(e) >= 2000),
  l('profundidad', 'zona-3000', 'Lo más hondo', 'Llegá a la zona 3.000.', (e) => zonaMax(e) >= 3000),
  // combo y eventos
  l('eventos', 'combo-50', 'Ritmo perfecto', 'Llevá el combo a 50.', (e) => e.combo >= 50),
  l('eventos', 'combo-100', 'Sin soltar', 'Llevá el combo a 100.', (e) => st(e).comboMax >= 100),
  l('eventos', 'evento-1', 'Atrapaste uno', 'Atrapá tu primer evento.', (e) => st(e).eventos >= 1),
  l('eventos', 'evento-10', 'Buen ojo', 'Atrapá 10 eventos.', (e) => st(e).eventos >= 10),
  l('eventos', 'evento-100', 'Cazador de destellos', 'Atrapá 100 eventos.', (e) => st(e).eventos >= 100),
  l('eventos', 'evento-500', 'Red infalible', 'Atrapá 500 eventos.', (e) => st(e).eventos >= 500),
  l('eventos', 'evento-1000', 'Nada se te escapa', 'Atrapá 1.000 eventos.', (e) => st(e).eventos >= 1000),
  // luz total
  l('luz', 'luz-1e6', 'Millonario de luz', 'Juntá un millón de luz en total.', (e) => st(e).luzTotal.mayorIg(1e6)),
  l('luz', 'luz-1e12', 'Faro', 'Juntá un billón de luz en total.', (e) => st(e).luzTotal.mayorIg(1e12)),
  l('luz', 'luz-1e30', 'Estrella submarina', 'Juntá 1e30 de luz en total.', (e) => st(e).luzTotal.mayorIg(1e30)),
  l('luz', 'luz-1e60', 'Constelación', 'Juntá 1e60 de luz en total.', (e) => st(e).luzTotal.mayorIg(1e60)),
  l('luz', 'luz-1e100', 'Más allá de los números', 'Juntá 1e100 de luz en total.', (e) => st(e).luzTotal.mayorIg(1e100)),
  l('luz', 'luz-1e200', 'Sol propio', 'Juntá 1e200 de luz en total.', (e) => st(e).luzTotal.mayorIg(D.de('1e200'))),
  // reinicios
  l('reinicios', 'emerger-1', 'A respirar', 'Emergé por primera vez.', (e) => st(e).emersiones >= 1),
  l('reinicios', 'emerger-5', 'Va y viene', 'Emergé 5 veces.', (e) => st(e).emersiones >= 5),
  l('reinicios', 'emerger-25', 'Marea alta', 'Emergé 25 veces.', (e) => st(e).emersiones >= 25),
  l('reinicios', 'emerger-100', 'Siempre de vuelta', 'Emergé 100 veces.', (e) => st(e).emersiones >= 100),
  l('reinicios', 'emerger-500', 'Pulmones de ballena', 'Emergé 500 veces.', (e) => st(e).emersiones >= 500),
  l('reinicios', 'emerger-1000', 'Mareas sin cuenta', 'Emergé 1.000 veces.', (e) => st(e).emersiones >= 1000),
  l('reinicios', 'descenso-1', 'Más hondo', 'Descendé por primera vez.', (e) => st(e).descensos >= 1),
  l('reinicios', 'descenso-5', 'Buzo', 'Descendé 5 veces.', (e) => st(e).descensos >= 5),
  l('reinicios', 'descenso-25', 'Habitante del abismo', 'Descendé 25 veces.', (e) => st(e).descensos >= 25),
  l('reinicios', 'descenso-100', 'Vecino del abismo', 'Descendé 100 veces.', (e) => st(e).descensos >= 100),
  l('reinicios', 'abismo-compra', 'Primer eco', 'Comprá algo en la tienda del abismo.', (e) => cuenta(e.abismo) >= 1),
  l('reinicios', 'arrecife-1', 'Jardinero', 'Colocá tu primer coral.', (e) => e.arrecife.celdas.some((c) => c !== null)),
  l('reinicios', 'arrecife-lleno', 'Arrecife completo', 'Llená todo el arrecife.', (e) => e.arrecife.celdas.every((c) => c !== null)),
  l('reinicios', 'fondo-1', 'Fondo', 'Tocá fondo por primera vez.', (e) => st(e).fondos >= 1),
  l('reinicios', 'fondo-5', 'Sin salida', 'Tocá fondo 5 veces.', (e) => st(e).fondos >= 5),
  l('reinicios', 'fondo-25', 'Hogar en la fosa', 'Tocá fondo 25 veces.', (e) => st(e).fondos >= 25),
  l('reinicios', 'fondo-100', 'Raíz del mar', 'Tocá fondo 100 veces.', (e) => st(e).fondos >= 100),
  l('reinicios', 'presion-1', 'Bajo presión', 'Superá una meta con presión 1.', (e) => e.presion.maxima >= 1),
  l('reinicios', 'presion-5', 'Aplastante', 'Llegá a presión 5.', (e) => e.presion.maxima >= 5),
  l('reinicios', 'presion-10', 'Casco de acero', 'Llegá a presión 10.', (e) => e.presion.maxima >= 10),
  l('reinicios', 'presion-50', 'Ni un hueco de aire', 'Llegá a presión 50.', (e) => e.presion.maxima >= 50),
  l('reinicios', 'leviatan-1', 'Despertó', 'Alimentá al leviatán.', (e) => e.leviatan >= 1),
  l('reinicios', 'leviatan-10', 'Apetito creciente', 'Subí al leviatán al nivel 10.', (e) => e.leviatan >= 10),
  l('reinicios', 'leviatan-100', 'Gigante', 'Subí al leviatán al nivel 100.', (e) => e.leviatan >= 100),
  l('reinicios', 'leviatan-250', 'Más grande que el mar', 'Subí al leviatán al nivel 250.', (e) => e.leviatan >= 250),
  // desafíos
  l('desafios', 'desafio-1', 'Reglas nuevas', 'Superá un desafío.', (e) => cuenta(e.desafiosHechos) >= 1),
  l('desafios', 'desafio-3', 'Cabeza dura', 'Superá 3 desafíos.', (e) => cuenta(e.desafiosHechos) >= 3),
  l('desafios', 'desafio-6', 'Maestro de desafíos', 'Superá 6 desafíos.', (e) => cuenta(e.desafiosHechos) >= 6),
  l('desafios', 'desafio-12', 'Colección de reglas', 'Superá los 12 desafíos distintos.', (e) => cuenta(e.desafiosHechos) >= 12),
  l('desafios', 'desafio-nivel-5', 'Una vez más', 'Llevá un desafío al nivel 5.', (e) => nivelMax(e) >= 5),
  l('desafios', 'desafio-nivel-10', 'Terquedad', 'Llevá un desafío al nivel 10.', (e) => nivelMax(e) >= 10),
  l('desafios', 'desafio-suma-50', 'Sin descanso', 'Sumá 50 niveles entre todos los desafíos.', (e) => sumaNiveles(e) >= 50),
  // maestría: habilidades, guardianes, encargos y mejoras
  l('maestria', 'habilidad-1', 'Primer destello propio', 'Usá una habilidad.', (e) => st(e).habilidades >= 1),
  l('maestria', 'habilidad-100', 'Manos sueltas', 'Usá 100 habilidades.', (e) => st(e).habilidades >= 100),
  l('maestria', 'habilidad-1000', 'Pulso de la marea', 'Usá 1.000 habilidades.', (e) => st(e).habilidades >= 1000),
  l('maestria', 'guardian-1', 'Cara a cara', 'Vencé a un guardián.', (e) => st(e).guardianes >= 1),
  l('maestria', 'guardian-10', 'Llave de paso', 'Vencé a 10 guardianes.', (e) => st(e).guardianes >= 10),
  l('maestria', 'guardian-50', 'Vigilante de vigilantes', 'Vencé a 50 guardianes.', (e) => st(e).guardianes >= 50),
  l('maestria', 'guardian-200', 'Nadie pasa sin saludar', 'Vencé a 200 guardianes.', (e) => st(e).guardianes >= 200),
  l('maestria', 'encargo-1', 'Mandado cumplido', 'Cobrá un encargo.', (e) => st(e).encargos >= 1),
  l('maestria', 'encargo-25', 'De confianza', 'Cobrá 25 encargos.', (e) => st(e).encargos >= 25),
  l('maestria', 'encargo-100', 'Mano derecha', 'Cobrá 100 encargos.', (e) => st(e).encargos >= 100),
  l('maestria', 'encargo-500', 'Libreta llena', 'Cobrá 500 encargos.', (e) => st(e).encargos >= 500),
  l('maestria', 'mejora-1', 'Un empujón', 'Comprá una mejora de partida.', (e) => e.mejoras.length >= 1),
  l('maestria', 'mejora-10', 'Bien equipado', 'Tené 10 mejoras en una misma partida.', (e) => e.mejoras.length >= 10),
  l('maestria', 'mejora-25', 'Taller completo', 'Tené 25 mejoras en una misma partida.', (e) => e.mejoras.length >= 25),
  l('maestria', 'mejora-40', 'Hasta el último tornillo', 'Tené 40 mejoras en una misma partida.', (e) => e.mejoras.length >= 40),
  // colección: rarezas y bitácora
  l('coleccion', 'rareza-1', 'Algo distinto', 'Conseguí tu primera rareza.', (e) => st(e).rarezas >= 1),
  l('coleccion', 'rareza-5', 'Ojo para lo raro', 'Conseguí 5 rarezas.', (e) => st(e).rarezas >= 5),
  l('coleccion', 'rareza-20', 'Vitrina', 'Conseguí 20 rarezas.', (e) => st(e).rarezas >= 20),
  l('coleccion', 'rareza-50', 'Museo del mar', 'Conseguí 50 rarezas.', (e) => st(e).rarezas >= 50),
  l('coleccion', 'rarezas-todas', 'Una de cada una', 'Tené una rareza de cada criatura.', (e) => e.rarezas.every((r) => r >= 1)),
  l('coleccion', 'bitacora-10', 'Primeras notas', 'Descubrí 10 páginas de la bitácora.', (e) => e.bitacora.length >= 10),
  l('coleccion', 'bitacora-30', 'Cuaderno de campo', 'Descubrí 30 páginas de la bitácora.', (e) => e.bitacora.length >= 30),
  l('coleccion', 'bitacora-60', 'Casi entero', 'Descubrí 60 páginas de la bitácora.', (e) => e.bitacora.length >= 60),
  l('coleccion', 'bitacora-todo', 'Bitácora completa', 'Descubrí todas las páginas de la bitácora.',
    (e) => e.bitacora.length >= ENTRADAS.length + FRAGMENTOS.length),
  l('coleccion', 'logros-50', 'Medio centenar', 'Conseguí 50 logros.', (e) => e.logros.length >= 50),
  // constancia
  l('constancia', 'tiempo-1h', 'Una hora de mar', 'Jugá una hora en total.', (e) => horas(e, 1)),
  l('constancia', 'tiempo-5h', 'Tarde entera', 'Jugá 5 horas en total.', (e) => horas(e, 5)),
  l('constancia', 'tiempo-24h', 'Un día entero', 'Jugá 24 horas en total.', (e) => horas(e, 24)),
  l('constancia', 'tiempo-50h', 'Medio centenar de horas', 'Jugá 50 horas en total.', (e) => horas(e, 50)),
  l('constancia', 'tiempo-100h', 'Cien horas de mar', 'Jugá 100 horas en total.', (e) => horas(e, 100)),
  // secretos
  oculto('secretos', 'secreto-rapido', 'Sin escalas', 'Emergé en menos de 15 minutos.', 'Hay quien llega más rápido.',
    (e) => st(e).mejorEmerger > 0 && st(e).mejorEmerger <= 900),
  oculto('secretos', 'secreto-paciente', 'Paciencia de ballena', 'Jugá 10 horas en total.', 'Algunos tesoros llevan tiempo.',
    (e) => horas(e, 10)),
  oculto('secretos', 'secreto-devoto', 'Devoción', 'Tocá 100.000 veces.', 'Tocar, tocar y tocar.',
    (e) => st(e).toques >= 100000),
  oculto('secretos', 'secreto-fondo-mar', 'El último rincón', 'Llegá a la zona 300.', 'Hay un lugar al que casi nadie llega.',
    (e) => zonaMax(e) >= 300),
  oculto('secretos', 'secreto-coleccion', 'Coleccionista', 'Conseguí 30 logros.', 'Los logros llaman a otros logros.',
    (e) => e.logros.length >= 30),
  oculto('secretos', 'secreto-presion', 'Imparable', 'Llegá a presión 25.', 'Todo tiene un límite, ¿o no?',
    (e) => e.presion.maxima >= 25),
  oculto('secretos', 'secreto-leviatan', 'Dueño de la fosa', 'Subí al leviatán al nivel 1.000.', 'Algo enorme sigue creciendo.',
    (e) => e.leviatan >= 1000),
  // uno por cada secreto del juego
  ...SECRETOS.map((x) => oculto('secretos', x.id, x.nombre, DESCRIPCION_SECRETO[x.id], x.pista, (e) => e.secretos.includes(x.id))),
];

// Agrega a estado.logros los que se cumplen y no estaban; devuelve los ids nuevos.
export function revisarLogros(estado) {
  const nuevos = [];
  const tengo = new Set(estado.logros);
  for (const logro of LOGROS) {
    if (tengo.has(logro.id)) continue;
    if (estado.logros.length >= MAX_LOGROS) break;
    if (!logro.cumple(estado)) continue;
    estado.logros.push(logro.id);
    tengo.add(logro.id);
    nuevos.push(logro.id);
  }
  return nuevos;
}

export function bonoLogros(estado) {
  return D.de(1 + BONO_POR_LOGRO).pot(estado.logros.length);
}
