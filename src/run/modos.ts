// Los tres modos de un mapa: 0 Run, 1 Rush y 2 Three Lives. Qué cambia en cada uno, cuándo se abre y qué deja en la chapa del mapa. Solo cuentas: la vista y el juego preguntan aquí.
import type { RunRecord, Store } from '../ui/store.ts';

export type Modo = 0 | 1 | 2;
export const MODOS = [0, 1, 2] as const;
/** Con cuántas caídas vuelve Three Lives a la salida. */
export const VIDAS = 3;
/** Los enemigos de cada modo: cuánto aguantan y cuánto se juntan sus bandas. En Run, los de siempre. */
export const ENEMIGOS: Record<Modo, { dura: number; densidad: number }> = { 0: { dura: 1, densidad: 1 }, 1: { dura: 1.6, densidad: 1.35 }, 2: { dura: 1.6, densidad: 1.35 } };

type Guardado = Pick<Store, 'best' | 'rush' | 'tres' | 'alas'>;
/** Las marcas de ese modo, por mapa. Las de Run son las de siempre. */
export const marcas = (s: Guardado, m: Modo): Record<string, RunRecord> => (m === 1 ? s.rush : m === 2 ? s.tres : s.best);
/** Run está siempre; los otros dos se abren al acabar el de antes en ese mapa, sea como sea. Con «Abrir todos los mapas», también. */
export const modoAbierto = (s: Guardado & Pick<Store, 'settings'>, id: string, m: Modo): boolean => m === 0 || s.settings.abreTodos || !!marcas(s, (m - 1) as Modo)[id];
/** El modo que se quería o, si en ese mapa aún no se ha abierto, el más duro que lo esté. */
export function modoPara(s: Guardado & Pick<Store, 'settings'>, id: string, quiero: Modo): Modo { let m = quiero; while (m > 0 && !modoAbierto(s, id, m)) m = (m - 1) as Modo; return m; }

/** Lo que lleva puesto la chapa de un mapa: metal de la medalla (0 a 3), llamas por Rush, calavera por Three Lives y alas por acabar sin caerse, en cualquier modo. Una vuelta con ayudas no pone nada. */
export interface Chapa { medal: 0 | 1 | 2 | 3; rush: boolean; tres: boolean; alas: boolean }
const sello = (r: RunRecord | undefined) => !!r && !r.assisted;
export const chapaDe = (s: Guardado, id: string): Chapa => ({ medal: s.best[id]?.medal ?? 0, rush: sello(s.rush[id]), tres: sello(s.tres[id]), alas: s.alas.includes(id) });
export const completa = (c: Chapa) => c.medal === 3 && c.rush && c.tres && c.alas;

/** Acabar Rush sin caerse vale también por Three Lives: es lo mismo sin llegar a gastar una vida. Si no había marca suya o esta es mejor, se queda también ahí con su fantasma. */
export function tambienTres(s: Guardado, id: string, r: RunRecord) { const t = s.tres[id]; if (!t || t.retirada || t.assisted || r.time < t.time) s.tres[id] = { ...r, medal: 0 }; }
/** Las marcas de Rush de antes de esa regla no dicen si hubo caídas, pero su fantasma sí: guarda `s, x, y` cada décima, y al caer se para y vuelve al control. Si avanza siempre, no la hubo. Ante la duda (un caudillo que repite, un frenazo), que no. */
export function avanzaSiempre(g: ArrayLike<number> | undefined): boolean { if (!g || g.length < 90) return false; for (let i = 33; i < g.length; i += 3) if (!(g[i]! > g[i - 3]!)) return false; return true; }
export function repasa(s: Guardado) { for (const [id, r] of Object.entries(s.rush)) if (!r.assisted && !r.retirada && !s.tres[id] && avanzaSiempre(r.ghost)) tambienTres(s, id, r); }
