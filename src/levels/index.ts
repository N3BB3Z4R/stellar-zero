import type { Level } from '../sim/types.ts';
import { w1l1, w1l2, w1l3 } from './w1.ts';
import { w2l1, w2l2, w2l3 } from './w2.ts';
import { w3l1, w3l2, w3l3 } from './w3.ts';
import { w4l1, w4l2, w4l3 } from './w4.ts';
import { w5l1, w5l2, w5l3 } from './w5.ts';
import { w6l1, w6l2, w6l3 } from './w6.ts';
import { w7l1, w7l2, w7l3 } from './w7.ts';
import { w8l1 } from './w8.ts';
import { escudoPrueba } from './prueba-escudo.ts';
import { oleadaPrueba } from './prueba-oleada.ts';
import { olasPrueba } from './prueba-olas.ts';
import { jefePrueba } from './prueba-jefe.ts';
import { tuboPrueba } from './prueba-tubo.ts';
import { convoyPrueba } from './prueba-convoy.ts';
import { selvaPrueba } from './prueba-selva.ts';
import { lunaPrueba } from './prueba-luna.ts';
import { nievePrueba } from './prueba-nieve.ts';
import { POR_VENIR, rehecho, SELVA_LUNA, BOSQUE } from './nuevos/index.ts';
export const LEVELS: (() => Level)[] = [w1l1, rehecho('w1l2', w1l2), rehecho('w1l3', w1l3), rehecho('w2l1', w2l1), rehecho('w2l2', w2l2), rehecho('w2l3', w2l3), rehecho('w3l1', w3l1), rehecho('w3l2', w3l2), rehecho('w3l3', w3l3), rehecho('w4l1', w4l1), rehecho('w4l2', w4l2), rehecho('w4l3', w4l3), rehecho('w5l1', w5l1), rehecho('w5l2', w5l2), rehecho('w5l3', w5l3), rehecho('w6l1', w6l1), rehecho('w6l2', w6l2), rehecho('w6l3', w6l3), rehecho('w7l1', w7l1), rehecho('w7l2', w7l2), rehecho('w7l3', w7l3)];
// Lo que va detrás de los 21 primeros, mapas nuevos y muestras. No se reordena: su sitio es su número en ?nivel=.
export const TALLER: (() => Level)[] = [w8l1, escudoPrueba, oleadaPrueba, olasPrueba, jefePrueba, tuboPrueba, convoyPrueba, ...POR_VENIR, selvaPrueba, lunaPrueba, ...SELVA_LUNA, nievePrueba, ...BOSQUE]; // 27, el convoy; 28 y 29, w8l2 y w8l3; 30 a 38, los mundos 9 a 11; 39 y 40, muestras de Selva y Luna; 41 a 46, sus mapas; 47, muestra del Bosque blanco, y 48 a 50, los suyos
/** Todos, por su número de siempre: el de `?nivel=`, el de los retos y el de las partidas guardadas. El orden en que se juegan está en `viaje.ts`. */
export const TODOS: (() => Level)[] = [...LEVELS, ...TALLER];
