/** Los parciales: cuánto se va por delante o por detrás de la mejor vuelta en un metro del mapa. Sin nada del navegador, para poder probarlo. */
/** Quien reaparece lo hace en el metro exacto del control; el fantasma guarda centímetros, y esto cubre el redondeo. */
const PELO = 0.05;
/** Segundo en que el fantasma (tríos metro, x, altura; diez por segundo) pasa por `m`. Si se cayó y volvió atrás vale la última vez; sin datos o si no llega, nada. */
export function pasaPor(g: ArrayLike<number> | null | undefined, m: number): number | undefined {
  for (let i = Math.floor((g?.length ?? 0) / 3) - 1; i > 0; i--) { const a = g![i * 3 - 3]!, b = g![i * 3]!; if (a < m - PELO && b >= m - PELO) return (i - 1 + Math.min(1, (m - a) / (b - a))) / 10; }
  return undefined;
}
/** Segundos de más (o de menos) en el metro `m`, para quien lleva `t` segundos y ya va por `s` a `v` m/s. */
export function parcial(g: ArrayLike<number> | null | undefined, m: number, t: number, s = m, v = 0): number | undefined {
  const f = pasaPor(g, m); return f === undefined ? undefined : t - (v > 1 ? Math.min(0.1, Math.max(0, (s - m) / v)) : 0) - f;
}
