// Un fichero por mapa nuevo o rehecho, para poder hacer varios a la vez: cada uno toca el suyo y, si lo tiene, su decorado (src/decorado/<id>.ts).
import type { Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';
import w1l2 from './w1l2.ts';
import w1l3 from './w1l3.ts';
import w2l1 from './w2l1.ts';
import w2l2 from './w2l2.ts';
import w2l3 from './w2l3.ts';
import w3l1 from './w3l1.ts';
import w3l2 from './w3l2.ts';
import w3l3 from './w3l3.ts';
import w4l1 from './w4l1.ts';
import w4l2 from './w4l2.ts';
import w4l3 from './w4l3.ts';
import w5l1 from './w5l1.ts';
import w5l2 from './w5l2.ts';
import w5l3 from './w5l3.ts';
import w6l1 from './w6l1.ts';
import w6l2 from './w6l2.ts';
import w6l3 from './w6l3.ts';
import w7l1 from './w7l1.ts';
import w7l2 from './w7l2.ts';
import w7l3 from './w7l3.ts';
import w8l2 from './w8l2.ts';
import w8l3 from './w8l3.ts';
import w9l1 from './w9l1.ts';
import w9l2 from './w9l2.ts';
import w9l3 from './w9l3.ts';
import w10l1 from './w10l1.ts';
import w10l2 from './w10l2.ts';
import w10l3 from './w10l3.ts';
import w11l1 from './w11l1.ts';
import w11l2 from './w11l2.ts';
import w11l3 from './w11l3.ts';
import w12l1 from './w12l1.ts';
import w12l2 from './w12l2.ts';
import w12l3 from './w12l3.ts';
import w13l1 from './w13l1.ts';
import w13l2 from './w13l2.ts';
import w13l3 from './w13l3.ts';
import w14l1 from './w14l1.ts';
import w14l2 from './w14l2.ts';
import w14l3 from './w14l3.ts';
export const NUEVOS: Record<string, (() => Level) | null> = { w1l2, w1l3, w2l1, w2l2, w2l3, w3l1, w3l2, w3l3, w4l1, w4l2, w4l3, w5l1, w5l2, w5l3, w6l1, w6l2, w6l3, w7l1, w7l2, w7l3, w8l2, w8l3, w9l1, w9l2, w9l3, w10l1, w10l2, w10l3, w11l1, w11l2, w11l3, w12l1, w12l2, w12l3, w13l1, w13l2, w13l3, w14l1, w14l2, w14l3 };
/** El mapa rehecho, si ya lo está; si no, el de antes. */
export const rehecho = (id: string, antes: () => Level) => NUEVOS[id] ?? antes;
const recta = (id: string, name: string, world: number, canta: number) => NUEVOS[id] ?? (() => new Kit({ id, world, index: +id.at(-1)! - 1, name, hint: '', g: 38, bpm: 120, m2: true, canta }).m('00000*60').build());
/** Los de los mundos 8 a 11, en su orden. Mientras el mundo no tenga su propio aspecto (`world`), van con el del 8. */
export const POR_VENIR: (() => Level)[] = [recta('w8l2', 'Horquillas', 7, 7), recta('w8l3', 'Riada', 7, 7), recta('w9l1', 'Mar de fondo', 7, 8), recta('w9l2', 'Rompiente', 7, 8), recta('w9l3', 'El Ojo', 7, 8), recta('w10l1', 'Cola', 7, 9), recta('w10l2', 'Desenganche', 7, 9), recta('w10l3', 'El Acorazado', 7, 9), recta('w11l1', 'La Boca', 7, 10), recta('w11l2', 'Las Muelas', 7, 10), recta('w11l3', 'El Corazón', 7, 10)];
/** Selva y Luna: primero su muestra (39 y 40) y después sus seis mapas. */
export const SELVA_LUNA: (() => Level)[] = [recta('w12l1', 'Dosel', 11, 11), recta('w12l2', 'Tronco hueco', 11, 11), recta('w12l3', 'La serpiente', 11, 11), recta('w13l1', 'Mar de la Tranquilidad', 12, 12), recta('w13l2', 'Tubos de lava', 12, 12), recta('w13l3', 'La catapulta', 12, 12)];
/** Bosque blanco: su muestra es la 47 y estos, 48 a 50. */
export const BOSQUE: (() => Level)[] = [recta('w14l1', 'Primera huella', 13, 13), recta('w14l2', 'Lago negro', 13, 13), recta('w14l3', 'Alud', 13, 13)];
