// Tiempos a batir. Salen de lo que se tarda de verdad en cada nivel: su largo, los tramos que obligan a correr y lo que ahorran sus atajos.
// No miran enemigos ni récords. Medir con tools/bot/medallas.ts; la prueba está en tools/test/medallas.test.ts.
import { T } from '../sim/tuning.ts';
import { need, type Level } from '../sim/types.ts';

/** Segundos que se tarda en acabar con el gas puesto en `v`: salida en parado, tramos de velocidad obligada, placas de impulso y de freno pisadas enteras (cruzan toda la calzada) y, si se dan, los atajos `ids` por arriba. Con `salta`, las placas de freno se pasan por el aire. */
export function crucero(lv: Level, v: number, ids: readonly number[] = [], salta = false): number {
  const dt = 1 / 60, arriba = lv.atajos.filter((a) => ids.includes(a.id)), placas = lv.blocks.filter((b) => (b.surf === 'impulso' || (b.surf === 'freno' && !salta)) && (b.atajo ? ids.includes(b.atajo) : !arriba.some((a) => b.s1 > a.e && b.s0 < a.s1))); let s = 4, u = 0, gas = 50, t = 0;
  while (s < lv.length && t < 900) {
    let q = need(lv, s, v); for (const a of arriba) if (a.v && s > a.s0 - 150 && s < a.s1) q = Math.max(q, a.v); // a los de velocidad hay que llegar lanzado
    gas = q > gas ? Math.min(q, gas + (gas < T.vSoft ? T.thrustUp : T.thrustTop) * dt) : Math.max(q, gas - T.thrustDown * dt);
    const p = placas.find((b) => s >= b.s0 && s < b.s1)?.surf;
    if (p === 'impulso') u = Math.max(u, Math.min(T.vBoost, u + T.boostAccel * dt)); else if (p === 'freno' && u > T.vBrake) u = Math.max(T.vBrake, u - T.brakeDecel * dt);
    else u = u > gas ? Math.max(gas, u - (u > T.vSoft ? T.boostDecay : T.thrustDown) * dt) : Math.min(gas, u + T.follow * dt);
    s += u * dt; t += dt;
  }
  return t;
}

/** Ritmos en m/s. Bronce, algo menos del crucero de serie (60). Plata, deprisa por la ruta normal. Oro, uno menos de lo que la nave aún agarra entera (vSoft + 5): así, a 85 y con un atajo sobra medio segundo. */
export const RITMO = { bronce: 56, plata: 74, oro: 84 } as const;
/** Lo que cuenta, en segundos, donde no hay ni atajo ni freno que saltar: lo que da el atajo de un nivel cualquiera. */
const SIN_ATAJO = 0.65;

/** Lo que ahorra el atajo menos generoso del nivel a ritmo de oro; así vale cualquiera de ellos, y nunca hacen falta todos. Donde no hay (w1l2), saltarse las placas de freno. */
export function premio(lv: Level): number { const t = crucero(lv, RITMO.oro); return lv.atajos.length ? Math.min(...lv.atajos.map((a) => t - crucero(lv, RITMO.oro, [a.id]))) : Math.max(SIN_ATAJO, t - crucero(lv, RITMO.oro, [], true)); }
/** Con el manejo nuevo mandan las cuestas, los rebotes y el combustible, no un gas constante: medias de punta a punta. El bot hace 97 m/s de media con el gas en 95. */
const MEDIA = [97, 80, 62] as const;
/** Oro, plata y bronce, en segundos. Al oro no se llega solo con ir deprisa: falta la mitad de lo que da un atajo (la otra mitad es margen para equivocarse) o un segundo de turbo. */
export function medallas(lv: Level): [number, number, number] { let m = hechas.get(lv); if (!m) hechas.set(lv, (m = lv.perfil ? [lv.length / MEDIA[0], lv.length / MEDIA[1], lv.length / MEDIA[2]] : [crucero(lv, RITMO.oro) - premio(lv) / 2, crucero(lv, RITMO.plata) * 1.02, crucero(lv, RITMO.bronce) * 1.03])); return m; }
const hechas = new WeakMap<Level, [number, number, number]>();
/** Una medalla ganada no se pierde: si cambian los tiempos a batir, se queda la mejor. */
export const conserva = (ganada: number | undefined, nueva: number) => Math.max(ganada ?? 0, nueva) as 0 | 1 | 2 | 3 | 4;
