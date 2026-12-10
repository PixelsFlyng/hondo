// Datos de la bitácora: grupos con su bono, entradas del diario de campo y fragmentos de la historia.
// Solo textos y reglas de descubrimiento; la lógica está en bitacora.js.
import { CRIATURAS } from './criaturas.js';
import { TIPOS_EVENTO } from './eventos.js';
import { TIPOS_GUARDIAN } from './estado.js';
import { SECRETOS } from './secretos.js';

// RITMO: los bonos de los grupos completos son chicos a propósito.
export const GRUPOS_BITACORA = Object.freeze([
  { id: 'criaturas', nombre: 'Criaturas', bono: 'Producción +3 %', aplicar: (ef) => { ef.prodMult = ef.prodMult.mult(1.03); } },
  { id: 'zonas', nombre: 'Zonas', bono: 'Metros +3 %', aplicar: (ef) => { ef.metrosMult *= 1.03; } },
  { id: 'eventos', nombre: 'Eventos', bono: 'Premio de eventos +5 %', aplicar: (ef) => { ef.eventoRecompensa *= 1.05; } },
  { id: 'guardianes', nombre: 'Guardianes', bono: 'Tiempo contra guardianes +10 %', aplicar: (ef) => { ef.guardianTiempo *= 1.1; } },
  { id: 'rarezas', nombre: 'Rarezas', bono: 'Chance de rareza +10 %', aplicar: (ef) => { ef.rarezaChance *= 1.1; } },
  { id: 'secretos', nombre: 'Secretos', bono: 'Premio de encargos +10 %', aplicar: (ef) => { ef.encargoPremio *= 1.1; } },
]);

const TEXTO_CRIATURA = {
  plancton: 'Se prende al rozarlo y se apaga si lo mirás fijo. Mejor dejarlo en paz y esperar.',
  camaron: 'Su nube de luz no espanta a nadie: llama a los curiosos. Es un mal engaño y funciona.',
  medusa: 'Late cada cuatro segundos. Después de un rato uno respira al mismo ritmo sin darse cuenta.',
  linterna: 'Siempre nada de a dos: uno alumbra y el otro se deja alumbrar.',
  'calamar-vidrio': 'Solo se lo ve cuando se asusta. Entonces brilla, y ahí uno nota que estaba todo el tiempo.',
  sifonoforo: 'Parece un solo bicho y son miles. Ninguno sabe que es parte de algo más largo.',
  'pez-vibora': 'Los colmillos asustan; los puntos de la panza, no. Es de los que mira antes de decidir.',
  'pulpo-dumbo': 'Aletea como quien saluda. Nunca devolvió un saludo, pero tampoco se fue.',
  rape: 'Su caña se prende sola, de a ratos. Dicen que depende del ánimo.',
  'tiburon-duende': 'Tan viejo que no se apura por nada. Llegó a este lugar antes que la profundidad.',
  ctenoforo: 'Los peines de luz corren en una dirección, nunca en la contraria. Nadie supo explicar por qué.',
  'calamar-colosal': 'Un ojo del tamaño de una pelota, siempre abierto, mirando hacia abajo, hacia donde todos van.',
};

const TEXTO_RAREZA = {
  plancton: 'Una mota que brilla en un color que no existe a esta profundidad.',
  camaron: 'Su nube de luz dibuja una forma casi reconocible.',
  medusa: 'Late a destiempo, como si escuchara otra música.',
  linterna: 'Esta lleva la lámpara del lado equivocado y alumbra mejor.',
  'calamar-vidrio': 'Es tan transparente que ni el brillo se le nota; se lo adivina.',
  sifonoforo: 'Una cadena que se cierra sobre sí misma, sin principio ni fin.',
  'pez-vibora': 'Tiene un diente de luz de más. Lo cuida como un secreto.',
  'pulpo-dumbo': 'Una de sus orejas es de otro color, y se nota que le gusta.',
  rape: 'Su caña se prende en el momento justo, siempre.',
  'tiburon-duende': 'Se ríe, o algo parecido. Es difícil asegurarlo.',
  ctenoforo: 'Corre sus peines en las dos direcciones a la vez.',
  'calamar-colosal': 'Cierra el ojo cuando lo mirás. Por cortesía.',
};

const ZONAS = [
  [5, 'El agua pierde el celeste. Lo que queda es un azul con memoria.'],
  [10, 'Ya no llega el sol. La luz que ves la fabrica el lugar.'],
  [25, 'Los sonidos cambian: todo suena más cerca y más lejos al mismo tiempo.'],
  [50, 'A medio camino, nadie sabe de qué. Se sigue.'],
  [100, 'Cien capas. Alguien las contó antes, o las inventó. Da igual: están.'],
  [200, 'Hay una calma que no se parece al descanso. Se parece a que te estén esperando.'],
  [400, 'El mar se vuelve espeso, casi sólido. Las criaturas nadan más despacio, como en un sueño.'],
  [800, 'Pasaste el lugar donde terminan los mapas. Lo que sigue lo dibuja quien lo recorre.'],
  [1500, 'Aquí la oscuridad es una compañía, no una falta.'],
  [3000, 'Un fondo que parece un cielo al revés.'],
];

const EVENTOS = {
  destello: 'Una chispa que cruza sin avisar. Es la primera señal de que el mar te está mirando.',
  burbuja: 'Sube, tímida, con algo adentro. Si la rompés, te lo da.',
  cardumen: 'Ocho peces que van por un solo camino. Hay que alcanzarlos de a uno.',
  medusa: 'Pasa errante, sin dirección, y se deja tocar solo por quien insiste.',
  corriente: 'Una vena de agua tibia en medio del frío. Conviene dejarse llevar.',
  ballena: 'Su canto se siente en los huesos antes que en los oídos. Paga bien a quien se queda.',
  dorado: 'Un solo destello dorado, tan breve que parece mentira. Se lo recuerda toda la vida.',
};

const GUARDIANES = {
  anguilon: ['Anguilón', 'Una anguila larguísima que vigila el paso. No muerde: cansa.'],
  'pulpo-sombra': ['Pulpo sombra', 'Se confunde con lo oscuro. Solo se lo ve cuando decide dejarse ver.'],
  'medusa-reina': ['Medusa reina', 'Corona de luz fría. Pide tiempo y paciencia antes que fuerza.'],
  'cangrejo-farol': ['Cangrejo farol', 'Carga un farol viejo sobre el caparazón. Nadie sabe quién se lo dio.'],
  serpiente: ['Serpiente de fondo', 'Dibuja ochos en el agua. Si la seguís con la vista, te marea.'],
  'ojo-hondo': ['Ojo hondo', 'Un ojo sin cuerpo. Solo observa, y a veces eso es lo más difícil de vencer.'],
};

const TEXTO_SECRETO = {
  'secreto-nombre': 'Hay lugares que responden cuando los nombrás. Hay que decirlo rápido, con cariño.',
  'secreto-quieto': 'Cuando no hacés nada, el mar hace algo por vos.',
  'secreto-mantener': 'Quedarse es una forma de tocar.',
  'secreto-madrugada': 'De noche, el fondo y vos están despiertos a la vez.',
  'secreto-ambiente': 'Los que nadan alrededor se apartan con el roce, y vuelven.',
  'secreto-esquinas': 'Los cuatro bordes del marco se saludan si los visitás en orden.',
  'secreto-espejo': 'Cinco iguales: un reflejo que se queda.',
  'secreto-cuatro': 'Todo encendido, por un instante.',
  'secreto-austero': 'Se llega hondo con las manos vacías, si uno quiere.',
  'secreto-perfecto': 'Ganar sobrándote el tiempo es una forma de respeto.',
  'secreto-gemelas': 'Dos veces lo raro, y deja de ser casualidad.',
  'secreto-capicua': 'Un número que se lee igual de los dos lados.',
};

const entrada = (id, grupo, nombre, texto) => Object.freeze({ id, grupo, nombre, texto });

export const ENTRADAS = Object.freeze([
  ...CRIATURAS.map((c) => entrada(`cr-${c.id}`, 'criaturas', c.nombre, TEXTO_CRIATURA[c.id])),
  ...ZONAS.map(([z, t]) => entrada(`zn-${z}`, 'zonas', `Zona ${z}`, t)),
  ...Object.keys(TIPOS_EVENTO).map((t) => entrada(`ev-${t}`, 'eventos', TIPOS_EVENTO[t].nombre, EVENTOS[t])),
  ...TIPOS_GUARDIAN.map((g) => entrada(`gd-${g}`, 'guardianes', GUARDIANES[g][0], GUARDIANES[g][1])),
  ...CRIATURAS.map((c) => entrada(`rz-${c.id}`, 'rarezas', `${c.nombre} rara`, TEXTO_RAREZA[c.id])),
  ...SECRETOS.map((x) => entrada(`sc-${x.id.slice(8)}`, 'secretos', x.nombre, TEXTO_SECRETO[x.id])),
]);

export const ZONAS_ENTRADA = Object.freeze(ZONAS.map(([z]) => z));

const zmax = (e) => Math.max(e.stats.zonaMax, e.zona);

// Historia: en orden. Cada una aparece al llegar a su hito; ninguna explica cómo se juega.
function f(id, titulo, texto, cuando) { return Object.freeze({ id, titulo, texto, cuando }); }

// RITMO: los hitos reparten un fragmento por tramo de unas 5 h hasta zona ~3.000 (C49).
export const FRAGMENTOS = Object.freeze([
  f('fr-01', 'Primera nota', 'Anoto esto porque nadie me va a creer. Hoy el agua tenía luz propia, abajo, como si alguien hubiera dejado una vela encendida.', (e) => zmax(e) >= 1),
  f('fr-02', 'El peso del azul', 'Bajar no cuesta tanto. Lo difícil es acordarse, mientras tanto, de por qué empecé.', (e) => zmax(e) >= 5),
  f('fr-03', 'Una costumbre', 'Le hablo a lo que brilla. No contesta, pero se queda cerca, y entre estar solo y estar cerca de algo, elegí lo segundo.', (e) => zmax(e) >= 10),
  f('fr-04', 'Cuaderno mojado', 'La tinta se corre. Escribo más grande. Las palabras importantes caben igual.', (e) => zmax(e) >= 20),
  f('fr-05', 'Volver a respirar', 'Subí un rato. El aire me pareció prestado. Abajo, en cambio, todo lo que tengo es mío.', (e) => e.stats.emersiones >= 1),
  f('fr-06', 'Quién cuenta', 'Llevo la cuenta de las capas por costumbre. Alguien tuvo que contar las primeras, antes que yo.', (e) => zmax(e) >= 40),
  f('fr-07', 'Rutina', 'Subir, respirar, volver a bajar. Ya no sé si es un trabajo o una manera de rezar.', (e) => e.stats.emersiones >= 10),
  f('fr-08', 'Lo que dejó la marea', 'Encontré una linterna de mano, de las viejas. Estaba prendida. No supe de quién era, pero la guardé.', (e) => zmax(e) >= 75),
  f('fr-09', 'Más hondo todavía', 'Hay un suelo debajo del suelo. Bajé y no me sorprendió. Lo raro habría sido que se terminara.', (e) => e.stats.descensos >= 1),
  f('fr-10', 'Mapa', 'Dibujé el camino de ida. Al mirarlo entendí que ya no lo dibujaba para volver.', (e) => zmax(e) >= 150),
  f('fr-11', 'Hermano', 'Yo tenía un hermano que bajaba antes que yo. Nunca lo vi hacerlo: me enteraba porque la luz quedaba más lejos.', (e) => e.stats.descensos >= 10),
  f('fr-12', 'Silencio', 'Hay lugares donde el silencio tiene forma. Hoy entré en uno y me abrigó.', (e) => zmax(e) >= 300),
  f('fr-13', 'El fondo, de verdad', 'Toqué fondo y no era roca. Era blando, como apoyarse en alguien que estaba esperando.', (e) => e.stats.fondos >= 1),
  f('fr-14', 'Lo que no se cuenta', 'Me preguntan cuánto falta. No sé a qué se refieren: ¿a llegar, o a dejar de querer llegar?', (e) => e.stats.descensos >= 40),
  f('fr-15', 'La lista', 'Hice una lista de lo que me falta: abrigo, sol, el ruido de la cocina. Después la tiré. Lo que falta no se anota.', (e) => zmax(e) >= 500),
  f('fr-16', 'Algo respira', 'Algo enorme respira más abajo. No me da miedo. Respira al compás de mi propia espalda.', (e) => e.leviatan >= 5),
  f('fr-17', 'Casa', 'Llamé "casa" al fondo. Lo dije sin pensar, como se dice de un lugar al que uno vuelve.', (e) => e.stats.fondos >= 5),
  f('fr-18', 'Carta sin dirección', 'Le escribí a mi hermano. Doblé la hoja y la solté. El agua la llevó hacia abajo, que era el único camino que conocía.', (e) => zmax(e) >= 800),
  f('fr-19', 'Presión', 'Todo aprieta. Pero abrazar también aprieta, y a nadie se le ocurre quejarse.', (e) => e.presion.maxima >= 5),
  f('fr-20', 'Nombre', 'Le puse nombre al gigante. No lo escribo: es solo suyo y mío.', (e) => e.leviatan >= 25),
  f('fr-21', 'Lo que vi en una burbuja', 'En una burbuja vi una cara. Era la mía, más chica, mirando hacia arriba.', (e) => zmax(e) >= 1500),
  f('fr-22', 'Dos linternas', 'Ahora tengo dos linternas encendidas: la que encontré y la que traje. Nunca supe cuál era la de él.', (e) => e.stats.fondos >= 15),
  f('fr-23', 'Tarde', 'Entendí tarde. No bajé a buscarlo. Bajé porque se estaba apagando lo único que me dejó: la costumbre de mirar hacia abajo y encontrar luz.', (e) => zmax(e) >= 2500),
  f('fr-24', 'Hondo', 'Lo que buscaba estaba en lo que hacía mientras buscaba: las criaturas, el gigante, cada chispa. Era la manera en que lo recordaba. Apagué la linterna. El mar siguió encendido.', (e) => zmax(e) >= 3000 || e.leviatan >= 100),
]);
