import type { Kit, Viaje } from '../run/fisica.ts';
export type Surf = 'normal' | 'impulso' | 'escarcha' | 'iman' | 'resonante' | 'brasa' | 'cristal' | 'freno';

/** Movimiento a compás. `beats` es el periodo en pulsos; `phase` 0..1. */
export interface Motion { axis: 'x' | 'y'; amp: number; beats: number; phase: number; shape: 'sine' | 'dwell' | 'press' }
/** Disparadores. collapse: cae `delay` s después de pisarlo. arrive: llega a su sitio cuando la nave está a `dist` m. */
export interface Trigger { type: 'collapse' | 'arrive'; delay?: number; dist?: number; dur?: number; from?: [number, number] }

/** Sólido en coordenadas de pista: s adelante, x derecha, y arriba. La cara superior puede ir inclinada. */
export interface Block {
  id: number; s0: number; s1: number; x0: number; x1: number;
  y0: number; y1: number; th: number; surf: Surf;
  role: 'floor' | 'wall' | 'roof' | 'rock' | 'press' | 'crane' | 'gate' | 'pillar';
  motion?: Motion; trigger?: Trigger;
  /** piso de la rejilla: solo cambia el color y el metal de la cubierta */ lvl?: number;
  /** número del atajo al que pertenece: no es ruta normal */ atajo?: number;
}
export interface Blade { id: number; s: number; x: number; y: number; r0: number; r1: number; n: number; w: number; beats: number; phase: number; dir: 1 | -1 }
export interface Cell { id: number; s: number; x: number; y: number; risky: boolean }
export interface Wind { s0: number; s1: number; vx: number }
export interface CurveKey { s: number; yaw: number; pitch: number; roll: number; /** metros de desplazamiento lateral repartidos por el tramo que acaba en esta clave: separa entrada y salida de un bucle */ drift?: number }
export interface Section { s: number; name: string; rest: boolean }
export interface Scene { s: number; kind: string; x: number; y: number; scale: number; yaw: number }

/** Tramo que exige velocidad: entre s0 y s1 hay que ir a `v` m/s o el hueco del final no se cruza. */
export interface Sprint { s0: number; /** borde del hueco */ e: number; s1: number; v: number }

/** Atajo: la rampa empieza en s0 y despega en `e` (`k`, donde empieza la cuesta); la ruta alta acaba en s1, en el bloque `fin`. `v`: velocidad que hay que traer, 0 si la rampa ya impulsa. x e y, el pie de la rampa. */
export interface Atajo { id: number; clase: string; s0: number; k: number; e: number; s1: number; x: number; y: number; v: number; fin: number }

export interface Level {
  sprints: Sprint[]; atajos: Atajo[];
  id: string; world: number; index: number; name: string; hint: string;
  g: number; bpm: number; length: number; drain: number;
  blocks: Block[]; blades: Blade[]; cells: Cell[]; winds: Wind[];
  curve: CurveKey[]; sections: Section[]; scene: Scene[];
  /** cubos espaciales de 16 m para búsquedas */
  bIndex: Int32Array[]; bladeIndex: Int32Array[]; cellIndex: Int32Array[]; killY: Float32Array;
}

export interface Input { dir: number; jump: boolean; thr: number; turbo?: boolean; /** salto warp, solo en La Huida */ warp?: boolean }

export type SimEvent =
  | { t: 'jump'; q: number; chain: number } | { t: 'land'; v: number; surf: Surf; id: number }
  | { t: 'graze'; side: number } | { t: 'near'; side: number } | { t: 'cell'; id: number }
  | { t: 'crash' } | { t: 'fall' } | { t: 'boost' } | { t: 'brake' } | { t: 'shatter'; id: number } | { t: 'collapse'; id: number }
  | { t: 'arrive'; id: number } | { t: 'finish' } | { t: 'lowfuel' } | { t: 'empty' } | { t: 'tilt'; side: number } | { t: 'ember' } | { t: 'turbo' } | { t: 'bigland'; air: number }
  | { t: 'atajo'; id: number; /** false al subir la rampa, true al pisar la última pieza */ fin: boolean }
  /** solo en La Huida */ | { t: 'aire' } | { t: 'burbuja' } | { t: 'warp' | 'cable'; s: number } | { t: 'llega'; k: 'warp' | 'cable' } | { t: 'ariete'; /** como en `rotos` */ id: number };

export interface State {
  t: number; s: number; x: number; y: number; vx: number; vy: number; v: number; thr: number;
  fuel: number; shield: number;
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
  /** Mejoras de La Huida; en los mapas sueltos no existe nada de esto. */ kit?: Kit; aire?: number; regen?: number; cables?: number; viaje?: Viaje | null; viajeT?: number; arietes?: number; /** obstáculos reventados: el número del bloque, o -1 menos el del aspa */ rotos?: ReadonlyArray<number>;
}

/** Velocidad que pide la pista en `s`, si pide más de `v`. */
export const need = (lv: Level, s: number, v: number) => { for (const q of lv.sprints) if (s >= q.s0 && s < q.s1 && q.v > v) return q.v; return v; };
