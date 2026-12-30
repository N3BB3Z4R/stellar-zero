// Paisaje de los mundos 9 a 14, uno por fichero. Cada uno recibe el taller de `vistas.ts`, coloca lo suyo leyendo la curva del nivel y devuelve lo que se mueve en función del metro de la nave.
import type * as THREE from 'three/webgpu';
import type { Taller } from '../caida.ts';
import { marejada, PIEZAS_MAREJADA } from './marejada.ts';
import { convoy, PIEZAS_CONVOY } from './convoy.ts';
import { garganta, PIEZAS_GARGANTA } from './garganta.ts';
import { selva, PIEZAS_SELVA } from './selva.ts';
import { luna, PIEZAS_LUNA } from './luna.ts';
import { nieve, PIEZAS_NIEVE } from './nieve.ts';
export type Mueve = (s: number, seg: number, cam: THREE.Vector3) => void;
export type Mundo = (t: Taller) => Mueve | void;
/** Por orden, desde el mundo 9. */
export const MUNDOS: Mundo[] = [marejada, convoy, garganta, selva, luna, nieve];
/** Modelos que se cargan con cada uno (`arte/models/<nombre>.glb`). */
export const PIEZAS_MUNDOS: string[][] = [PIEZAS_MAREJADA, PIEZAS_CONVOY, PIEZAS_GARGANTA, PIEZAS_SELVA, PIEZAS_LUNA, PIEZAS_NIEVE];
