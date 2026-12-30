// Fusiones de La Huida: dos piezas concretas al tamaño 3 se funden en una sola. Aquí está qué sale de qué y cuándo; cómo dispara, en armas.ts, y cómo se monta, en piezas.ts.
// De mods.ts solo se usan tipos: es mods.ts quien lee estas tablas.
import type { Equipo, ModId } from './mods.ts';

export type FusionId = 'juicio' | 'tormenta' | 'cometa';
/** Las dos piezas de las que sale cada una. */
export const FUSION: Record<FusionId, readonly [ModId, ModId]> = { juicio: ['lanza', 'canon'], tormenta: ['arco', 'onda'], cometa: ['ariete', 'turbina'] };
export const FUSIONES = Object.keys(FUSION) as FusionId[];
/** Tamaño que hay que tener en las dos, y lo que cuenta la fusión para el armazón: lo mismo que ellas juntas. */
export const PIDE = 3, CUENTA = 6;
export const esFusion = (id: string): id is FusionId => id in FUSION;
/** La que se puede hacer ya con lo que se lleva, o null. Con varias, la primera de la lista. */
export const posible = (e: Equipo): FusionId | null => FUSIONES.find((f) => !e[f] && FUSION[f].every((m) => (e[m] ?? 0) >= PIDE)) ?? null;
/** La fusión ya hecha que se ha tragado esa pieza. */
export const dentro = (e: Equipo, id: ModId): FusionId | null => FUSIONES.find((f) => e[f] && FUSION[f].includes(id)) ?? null;
/** La otra mitad y lo que saldría, si ya se lleva puesta: para planear la partida desde la carta. */
export const mitad = (e: Equipo, id: ModId): { con: ModId; da: FusionId } | null => { for (const f of FUSIONES) { const k = FUSION[f].indexOf(id); if (k < 0 || e[f]) continue; const con = FUSION[f][1 - k]!; return e[con] ? { con, da: f } : null; } return null; };
/** El equipo con las dos de origen fuera y la nueva puesta. */
export const funde = (e: Equipo, id: FusionId): Equipo => { const r = { ...e, [id]: 1 }; for (const m of FUSION[id]) delete r[m]; return r; };
/** ¿Tiene sentido este equipo? Una fusión y una de sus mitades a la vez, no. */
export const cuadra = (e: Equipo) => FUSIONES.every((f) => !e[f] || FUSION[f].every((m) => !e[m]));

/** Juicio: segundos entre disparos, lo que tarda en cargar y en apagarse, alcance, medio ancho y daño. */
export const JUICIO = { cada: 1.4, carga: 0.55, dura: 0.42, alcance: 160, ancho: 5, dano: 75, empuje: 11 } as const;
/** Tormenta: radio de la descarga de un rebote perfecto y su daño; a cuántos salta entre rebotes y cada cuánto. */
export const TORMENTA = { radio: 45, dano: 30, saltos: 6, cada: 1.6 } as const;
