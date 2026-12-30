import { NUEVOS } from './nuevos/index.ts';
/** Versión de cada mapa (1 si no está). Al rehacer uno se sube (los de `nuevos/`, solos): su tiempo y su fantasma dejan de valer y la medalla se queda. */
export const REV: Record<string, number> = { w1l1: 2 };
export const rev = (id: string) => REV[id] ?? (NUEVOS[id] && /^w[1-7]l/.test(id) ? 2 : 1);
