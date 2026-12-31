import type { Kit, Viaje } from '../run/fisica.ts'; import type { Agua, Aro, Barrido, Cubierta, Hueco, Marea, Ola } from './ola.ts'; import type { Doblez, Rama } from './rama.ts'; import type { Flecha, Giro, Tubo } from './tubo.ts'; import type { Vagon } from './vagon.ts'; import type { Crater } from './crater.ts'; import type { Marcha, Tramo } from './gravedad.ts'; import type { Surco } from './nieve.ts';
export type Surf = 'normal' | 'impulso' | 'escarcha' | 'iman' | 'resonante' | 'brasa' | 'cristal' | 'freno' | 'escudo' | 'nieve' | 'hielo';

/** Movimiento a compás. `beats` es el periodo en pulsos; `phase` 0..1. */
export interface Motion { axis: 'x' | 'y'; amp: number; beats: number; phase: number; shape: 'sine' | 'dwell' | 'press' | /** roca que gotea del techo: cuelga, cae a peso, se queda media vuelta clavada y se deshace */ 'gota' }
/** Disparadores. collapse: cae `delay` s después de pisarlo. arrive: llega a su sitio cuando la nave está a `dist` m. losa: al llegar la nave a `dist` m se suelta, baja `dy` m en `dur` s con lo que lleve encima y se deshace a los `delay` s. */
export interface Trigger { type: 'collapse' | 'arrive' | 'losa' | 'duelo'; /** solo en `duelo`, que es un tramo que existe si el caudillo ha caído: cuánto se hunde al pisarlo */ dy?: number; delay?: number; dist?: number; dur?: number; from?: [number, number]; /** arrive: el golpe espera al pulso siguiente */ pulso?: boolean; /** solo dibujo: metro de la nave desde el que se ve */ ve?: number; /** lo tira el taladro de ese ataque, no el que lo pisa */ ataque?: number; /** losa suelta que sube y lanza: sin ladeo, sin sirena y sin mover la cámara */ maza?: boolean }

/** Sólido en coordenadas de pista: s adelante, x derecha, y arriba. La cara superior puede ir inclinada. */
export interface Block {
  id: number; s0: number; s1: number; x0: number; x1: number;
  y0: number; y1: number; th: number; surf: Surf;
  role: 'floor' | 'wall' | 'roof' | 'rock' | 'press' | 'crane' | 'gate' | 'pillar';
  motion?: Motion; trigger?: Trigger;
  /** piso de la rejilla: solo cambia el color y el metal de la cubierta */ lvl?: number;
  /** número del atajo al que pertenece: no es ruta normal */ atajo?: number; /** vehículo del convoy al que pertenece */ vagon?: number; /** rama que se dobla a la que pertenece */ rama?: number; /** hoja que rebota: a cuántos m/s lanza */ hoja?: number; /** cráter del que es suelo */ crater?: number; /** la marea no se lo traga: carril firme */ seco?: boolean; /** de qué parece la losa, sin cambiar cómo se conduce */ firme?: 'hielo'; /** lo dibuja el decorado de su mapa (src/decorado), no la pista */ propio?: boolean; /** cinta que lleva de lado, en m/s: a la derecha, positivo */ cinta?: number;
  /** Va flotando (Riada): al caer encima se hunde y vuelve justo cuando toca rebotar, y el bote a compás devuelve más. */ flota?: boolean;
}
export interface Blade { id: number; s: number; x: number; y: number; r0: number; r1: number; n: number; w: number; beats: number; phase: number; dir: 1 | -1; /** la dibuja el decorado de su mapa */ propio?: boolean }
export interface Cell { id: number; s: number; x: number; y: number; risky: boolean }
export interface Wind { s0: number; s1: number; vx: number }
export interface CurveKey { s: number; yaw: number; pitch: number; roll: number; /** metros de desplazamiento lateral repartidos por el tramo que acaba en esta clave: separa entrada y salida de un bucle */ drift?: number; /** en este metro la pista da un salto de tantos metros en el mundo, girando `vira` grados: lo recorre la terraza que resbala con la nave encima (Curve.trineo) */ salto?: number; vira?: number; /** metros que mide la terraza */ terraza?: number }
export interface Section { s: number; name: string; rest: boolean }
export interface Scene { s: number; kind: string; x: number; y: number; scale: number; yaw: number }

/** Tramo que exige velocidad: entre s0 y s1 hay que ir a `v` m/s o el hueco del final no se cruza. */
export interface Sprint { s0: number; /** borde del hueco */ e: number; s1: number; v: number }

/** Atajo: la rampa empieza en s0 y despega en `e` (`k`, donde empieza la cuesta); la ruta alta acaba en s1, en el bloque `fin`. `v`: velocidad que hay que traer, 0 si la rampa ya impulsa. x e y, el pie de la rampa. */
export interface Atajo { id: number; clase: string; s0: number; k: number; e: number; s1: number; x: number; y: number; v: number; fin: number }

/** Lo que la pista dibujada hace sentir a la nave en el manejo nuevo, cada 4 m: seno del cabeceo, su giro en vertical (rad/m; negativo, cresta) y la curva (rad/m; positiva, a la derecha), ya rebajada por el peralte. */
export interface Perfil { sen: Float32Array; kv: Float32Array; ky: Float32Array }
/** Ataque de una oleada sobre la pista: la zona que rompe o barre y por qué lado viene. `bloques`, el suelo que tira el taladro. */
interface Golpea { id: number; s0: number; s1: number; x0: number; x1: number; y: number; lado: -1 | 1; bloques?: number[] }
export interface AtaqueOleada extends Golpea { k: 'taladro' | 'embestida' | 'barrera' }
/** Gesto del caudillo en su duelo (ver sim/duelo.ts): de qué asalto es, si la barra va alta y dónde caen las bombas ([metro, x]). */
export interface AtaqueDuelo extends Golpea { k: 'zarpazo' | 'lluvia' | 'pisoton'; asalto: number; alta?: boolean; bombas?: [number, number][] }
export type Ataque = AtaqueOleada | AtaqueDuelo;
/** Con lo que se le pega: núcleo (dispara al cogerlo), placa (le tira encima la trampa, que cuelga en `cae` = [metro, x]) y corazón. `quita`, trozos de vida; `tras`, ataque que, si nos da, lo apaga. */
export interface Arma { id: number; k: 'nucleo' | 'placa' | 'corazon'; s: number; x: number; y: number; quita: number; tras?: number; cae?: [number, number] }
/** De qué mundo es el caudillo y la trampa, entre qué metros va, cuántos gestos hace, dónde empieza cada fase, dónde se decide si cae, entre qué metros va el remate y las armas. */
export interface Duelo { jefe: number; trampa: number; /** dónde espera sentado antes de saltar: metro y altura sobre la pista */ trono?: { s: number; y: number }; /** a cuántos metros del duelo entra en escena (420), solo para la vista */ entra?: number; /** entre qué metros se acerca a la nave, solo para la vista */ acerca?: [number, number]; s0: number; s1: number; n: number; fases: number[]; decide: number; /** metros en que empieza y acaba, y altura a la que se cae después */ remate: [number, number, number]; /** por dónde se vuelve a la fase 2 si le faltan golpes: metro, altura y metros de suelo entero; lo calcula build() */ entrada?: [number, number, number]; armas: Arma[] }
export interface Level {
  /** Si está, los enemigos atacan la pista. Por orden de metro. */ oleadas?: Ataque[];
  /** Duelo contra el caudillo: ver sim/duelo.ts. Sus golpes van en `oleadas`. */ duelo?: Duelo;
  /** Si está, el nivel usa el manejo nuevo. */ perfil?: Perfil;
  /** Mar bajo la pista y tramos en que se la traga a compás. Ver ola.ts. */ olas?: Ola[]; mareas?: Marea[]; /** Tramos bajo el agua y sus aros de burbujas. */ aguas?: Agua[]; aros?: Aro[]; /** Olas de lado y cubiertas que se inclinan. */ barridos?: Barrido[]; cubiertas?: Cubierta[]; /** El peso cambia por tramos y a compás. Ver gravedad.ts. */ gravedad?: Tramo[];
  /** Tramos en que la pista se enrolla y se corre por dentro. Ver tubo.ts. */ tubos?: Tubo[]; giros?: Giro[]; flechas?: Flecha[]; /** Vehículos en marcha que hacen de pista. Ver vagon.ts. */ vagones?: Vagon[]; /** Ramas que se doblan y te lanzan. Ver rama.ts. */ ramas?: Rama[]; /** Medias cañas en curva. Ver crater.ts. */ crateres?: Crater[]; /** convoy: tramos en que no pasa nada del borde de la carretera, porque la pista cruza por dentro de algo; dos como mucho */ libres?: [number, number][];
  /** Torre que cae con la nave encima: qué metros son su fachada. Ver track/vuelca.ts. */ vuelca?: { s0: number; s1: number };
  /** Caminos de nieve pisada; vacío, solo nieve y hielo. Ver nieve.ts. */ surcos?: Surco[];
  sprints: Sprint[]; atajos: Atajo[]; /** tramo en que la pista son las placas del lomo del leviatán */ lomo?: [number, number];
  /** Metros de los puntos de control puestos a mano; sin ellos los reparte `gates()`. */ controles?: number[]; /** Consejos de manejo y el metro en que salen: los textos, en i18n. */ avisos?: { s: number; k: string }[]; /** sin la gesta de su mundo ni el carguero: el mapa tiene su propia imagen */ sinGesta?: boolean; /** Mapas por dentro de algo: el carguero de `fx/spectacle.ts` no pasa. */ sinCarguero?: boolean;
  /** Metros de las puertas de La Huida puestas a mano; sin ellos, se busca un sitio. */ puertas?: number[];
  /** Tramos en que nada cruza por delante de la pista: ni pórticos, ni colosos, ni piezas cercanas, ni bandas. */ /** de aquí a allí no crece ningún tronco del mundo: se abre un valle */ vacio?: [number, number]; claros?: [number, number][];
  id: string; world: number; index: number; name: string; hint: string; /** canción, si no es la de su mundo */ canta?: number;
  g: number; bpm: number; length: number; drain: number;
  blocks: Block[]; blades: Blade[]; cells: Cell[]; winds: Wind[];
  curve: CurveKey[]; sections: Section[]; scene: Scene[];
  /** cubos espaciales de 16 m para búsquedas */
  bIndex: Int32Array[]; bladeIndex: Int32Array[]; cellIndex: Int32Array[]; killY: Float32Array;
}

export interface Input { dir: number; jump: boolean; thr: number; turbo?: boolean; /** salto warp, solo en La Huida */ warp?: boolean }

export type SimEvent =
  | { t: 'jump'; q: number; chain: number } | { t: 'land'; v: number; surf: Surf; id: number }
  | { t: 'graze'; side: number; /** puntos de escudo que quita */ n: number } | { t: 'near'; side: number } | { t: 'cell'; id: number } /** vuelve una placa del escudo: con esta van `n` */ | { t: 'placa'; n: number }
  | { t: 'crash' } | { t: 'fall' } | { t: 'boost' } | { t: 'brake' } | { t: 'shatter'; id: number } | { t: 'collapse'; id: number }
  | { t: 'arrive'; id: number } | { t: 'finish' } /** un ataque de la oleada: avisa, golpea, nos da */ | { t: 'aviso' | 'ataca' | 'alcanza'; id: number } | { t: 'lowfuel' } | { t: 'empty' } | { t: 'tilt'; side: number } | { t: 'ember' } | { t: 'turbo' } | { t: 'bigland'; air: number }
  /** solo manejo nuevo: rozar el canto, despegar en una cresta, empezar a derrapar y soltar el derrape */ | { t: 'labio'; id: number } | { t: 'cresta' } | { t: 'derrape'; side: number } | { t: 'empuje'; n: number }
  /** el duelo: se coge un arma; se decide si cae; si no, la nave salta `ds` metros y `dy` de alto a la fase 2 */ | { t: 'arma'; id: number } | { t: 'desenlace'; cae: boolean } | { t: 'bucle'; ds: number; dy: number }
  /** el mar abre un hueco delante */ | { t: 'marea'; s: number } /** cruza un aro de burbujas; se levanta una ola de lado */ | { t: 'aro' | 'barre'; id: number } /** cruza una línea y va a cambiar el peso */ | { t: 'gravedad'; i: number }
  /** un vehículo del convoy avisa de que va a moverse */ | { t: 'vagon'; id: number }
  /** se pisa una rama, que baja `d` metros; la rama te lanza, con su nota; una hoja te lanza */ | { t: 'rama'; id: number; d: number } | { t: 'lanza'; id: number; q: number; v: number } | { t: 'hoja'; id: number }
  /** en el tubo: rebote a compás que va a cruzar, y paso por el centro */ | { t: 'cruza' } | { t: 'cruce' } /** entra en un cráter, sale volando de él */ | { t: 'crater'; id: number } | { t: 'borde'; v: number }
  | { t: 'atajo'; id: number; /** false al subir la rampa, true al pisar la última pieza */ fin: boolean }
  /** solo en La Huida */ | { t: 'aire' } | { t: 'warp' | 'cable'; s: number } | { t: 'llega'; k: 'warp' | 'cable' } | { t: 'ariete'; /** como en `rotos` */ id: number };

export interface State {
  t: number; s: number; x: number; y: number; vx: number; vy: number; v: number; thr: number;
  fuel: number; /** de 0 a 100, y más con las mejoras de La Huida */ shield: number; /** pasos de 1/120 s desde que toca recuperar una placa; negativo, lo que falta para empezar */ calma: number;
  mode: 0 | 1 | 2; // 0 suelo, 1 aire, 2 botecito
  bt: number; bdur: number; impact: number; resonant: boolean;
  airT: number; commitT: number; commitVx: number; coyote: number; jumpT: number; jumped: boolean; cut: boolean; slip: boolean;
  tiltT: number; tiltSide: number; prevJump: boolean; pressAge: number;
  surf: Surf; ground: number; chain: number; best: number; support: number;
  grazeCd: number; emberT: number; lowWarned: boolean;
  /** segundos que quedan de salida suave tras reaparecer */ sale?: number;
  dead: 0 | 1 | 2 | 3; // 1 choque, 2 caída, 3 sin combustible
  turbo: boolean; done: boolean; jumps: number; nears: number;
  /** atajo en curso (n), ya hecho (-n) o ninguno (0). Solo informa: no cambia la física */ atajo: number;
  /** [id, tiempo] de tramos pisados o activados; se comparte entre copias y nunca se muta */
  marks: ReadonlyArray<readonly [number, number]>; cells: ReadonlyArray<number>;
  /** ataques ya empezados (ver src/sim/oleada.ts), segundos de tregua al reaparecer y, con los enemigos apagados, nada de nada */ oleadas?: ReadonlyArray<readonly [number, number, number, boolean]>; paz?: number; mansos?: boolean;
  /** lo que flota y acaba de recibir el golpe: bloque, segundo y lo que dura el botecito */ hund?: readonly [number, number, number];
  /** el duelo: [arma cogida, cuándo]; -1, ha caído; -2, le faltan golpes. Se cambia entero, nunca se muta */ duelo?: ReadonlyArray<readonly [number, number]>; /** trozos que se le quitaron en las vueltas de antes, y cuántas van */ dano?: number; vueltas?: number;
  /** huecos que el mar ha abierto delante; se cambia entero, nunca se muta */ marea?: ReadonlyArray<Hueco>; /** olas de lado en marcha: cuál y cuándo se levantó */ barre?: ReadonlyArray<readonly [number, number]>;
  /** ramas que aún se mecen; se cambia entero, nunca se muta */ ramas?: ReadonlyArray<Doblez>; /** tramo de gravedad en curso */ grav?: Marcha;
  /** veces que ha pasado por el centro del tubo */ cruces?: number; /** cráter que pisa o del que viene volando, y velocidad a lo ancho que le dan curva y pared */ crater?: number; vaiven?: number;
  /** surco en el que va, o -1: solo en mapas con nieve */ surco?: number;
  /** derrape en curso: segundos cargados y lado */ der?: number; derL?: number;
  /** Mejoras de La Huida; en los mapas sueltos no existe nada de esto. */ kit?: Kit; aire?: number; cables?: number; viaje?: Viaje | null; viajeT?: number; arietes?: number; /** obstáculos reventados: el número del bloque, o -1 menos el del aspa */ rotos?: ReadonlyArray<number>;
}

/** Velocidad que pide la pista en `s`, si pide más de `v`. */
export const need = (lv: Level, s: number, v: number) => { for (const q of lv.sprints) if (s >= q.s0 && s < q.s1 && q.v > v) return q.v; return v; };
