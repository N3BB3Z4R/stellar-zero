/** Dificultad de cada mapa, de uno a cinco galones en el selector. Una línea por mundo, en el orden del menú. Por ahora es la curva que se busca, no una medida. */
export type Galones = 1 | 2 | 3 | 4 | 5;
export const DIFICULTAD: Record<string, Galones> = {
  /*  1 */ w1l1: 1, w1l2: 1, w1l3: 2,
  /*  2 */ w2l1: 1, w2l2: 2, w2l3: 2,
  /*  3 */ w3l1: 2, w3l2: 2, w3l3: 3,
  /*  4 */ w12l1: 2, w12l2: 2, w12l3: 3,
  /*  5 */ w4l1: 2, w4l2: 3, w4l3: 3,
  /*  6 */ w5l1: 2, w5l2: 3, w5l3: 3,
  /*  7 */ w14l1: 2, w14l2: 3, w14l3: 4,
  /*  8 */ w6l1: 3, w6l2: 3, w6l3: 4,
  /*  9 */ w13l1: 3, w13l2: 3, w13l3: 4,
  /* 10 */ w7l1: 3, w7l2: 4, w7l3: 4,
  /* 11 */ w8l1: 3, w8l2: 4, w8l3: 4,
  /* 12 */ w9l1: 3, w9l2: 4, w9l3: 5,
  /* 13 */ w10l1: 4, w10l2: 4, w10l3: 5,
  /* 14 */ w11l1: 4, w11l2: 5, w11l3: 5,
};
