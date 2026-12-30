// Que la ola no tape lo que hay que decidir: cuánto se asoma la cámara y dónde van los mástiles de luz. Lo comprueba tools/bot/crestas.ts.
import type { Block, Level } from '../sim/types.ts';
import { alto, olaEn } from '../sim/ola.ts';
import { topAt } from '../sim/sim.ts';
/** Lo más que sube la cámara, en metros. */ export const TOPE = 4;
/** Metros que tiene que subir la cámara, que va a `cam` del suelo de la nave, para ver la pista de los dos segundos siguientes. Sin memoria: depende del metro, de la hora y de la velocidad. */
export function asoma(lv: Level, s: number, t: number, v: number, cam: number): number {
  const n = 14, d = Math.min(210, Math.max(110, v * 2.05)) / n, Y: number[] = []; let pide = 0; for (let i = 0; i <= n; i++) Y.push(alto(lv, s, t, s + 6 + i * d));
  // la visual más empinada que roza una cresta y llega al suelo de detrás
  for (let j = n; j > 0; j--) for (let i = 0; i < j; i++) { const a = 14 + i * d, b = 14 + j * d; pide = Math.max(pide, (Y[i]! * b - Y[j]! * a) / (b - a)); }
  const k = Math.min(1, Math.max(0, pide + 0.3 - cam) / TOPE); return TOPE * k * (2 - k);
}
/** Donde lo que se pisa cambia: tras un hueco (S) o al pasar de un carril a otro (M). `a` es lo primero que se pisa después, de `x0` a `x1`. */
export interface Paso { s: number; a: number; y: number; x0: number; x1: number; k: 'S' | 'M' }
/** Lo que se pisa seguro en un metro: en una marea, solo el carril firme. */
export function firmes(lv: Level, F: Block[], s: number): Block[] { const m = lv.mareas?.find((q) => s > q.s0 && s < q.s1); return F.filter((b) => s >= b.s0 && s < b.s1 && (!m || b.seco || (m.piso !== undefined && b.y0 < m.piso))); }
export const suelos = (lv: Level) => lv.blocks.filter((b) => b.role === 'floor' && !b.trigger && !b.motion);
export function pasos(lv: Level): Paso[] {
  const F = suelos(lv), D: Paso[] = [], pon = (s: number, a: number, L: Block[], k: 'S' | 'M') => { const y = Math.max(...L.map((b) => topAt(b, a))), Q = L.filter((b) => Math.abs(topAt(b, a) - y) < 0.5); if (olaEn(lv, a)) D.push({ s, a, y, x0: Math.min(...Q.map((b) => b.x0)), x1: Math.max(...Q.map((b) => b.x1)), k }); }; let u = firmes(lv, F, 1);
  for (let s = 2; s < lv.length - 60; s++) {
    let f = firmes(lv, F, s); if (!f.length) { let e = s; while (e < lv.length - 60 && !(f = firmes(lv, F, e)).length) e++; if (f.length && e - s < 100) pon(s, e, f, 'S'); s = e; u = f; continue; }
    // cambia de lado: sale un carril nuevo que antes no se pisaba, o se corta el que se llevaba
    const x = (L: Block[]) => [Math.min(...L.map((b) => b.x0)), Math.max(...L.map((b) => b.x1))] as const, [a0, a1] = x(f), [b0, b1] = x(u); if (a1 - a0 < 13 && (a0 > b0 + 1 || a1 < b1 - 1)) pon(s, s, f, 'M'); u = f;
  }
  return D;
}
/** Alto del mástil: más, cuanto mayor es la ola que podría taparlo. */ export const mastil = (lv: Level, s: number) => 12 + (olaEn(lv, s)?.amp ?? 0) * 0.55;
