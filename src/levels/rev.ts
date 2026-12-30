import { NUEVOS } from './nuevos/index.ts';
/** Versión de cada mapa (1 si no está). Al rehacer uno se sube (los de `nuevos/`, solos): su tiempo y su fantasma dejan de valer y la medalla se queda. */
export const REV: Record<string, number> = { w1l1: 2, w1l2: 3, w1l3: 3, w2l1: 3, w2l2: 3, w2l3: 3, w3l1: 3, w3l2: 3, w3l3: 3, w4l1: 3, w4l2: 3, w4l3: 3, w5l1: 3, w5l2: 3, w5l3: 3, w6l1: 3, w6l2: 3, w6l3: 3, w7l1: 3, w7l2: 3, w7l3: 3, w8l2: 2, w8l3: 2, w9l1: 2, w9l2: 2, w9l3: 2, w10l1: 2, w10l2: 2, w10l3: 2, w11l1: 2, w11l2: 2, w11l3: 2, w12l1: 2, w12l2: 2, w12l3: 2, w13l1: 2, w13l2: 2, w13l3: 2, w14l1: 2, w14l2: 2, w14l3: 2 };
export const rev = (id: string) => REV[id] ?? (NUEVOS[id] && /^w[1-7]l/.test(id) ? 2 : 1);
