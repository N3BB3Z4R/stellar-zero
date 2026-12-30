// Regla del trazado en el tubo: ningún cambio de placa obligado pide más del 60 % del tiempo que hay desde que se ve. Uso: node tools/bot/cambios.ts   (y tools/test/tubo.test.ts)
// Se corre el mapa rodando, sin saltar ni cruzar, con una nave que de lado solo da el 60 %. Primero, todos los sitios donde puede estar; después, para cada muro y cada final de placa, si desde
// cualquiera de ellos, 2,5 s antes y con 0,1 s de reacción, aún se llega al lado bueno. Las muelas no cuentan (se mueven) y los muros de menos de 4 m tampoco (se saltan).
import { T } from '../../src/sim/tuning.ts'; import { VUELTA, arrastre, cerrado } from '../../src/sim/tubo.ts'; import type { Level } from '../../src/sim/types.ts';
const N = 176, C = VUELTA / N, PARTE = 0.6, VISTA = 2.5, REACCION = 0.1;
/** De lado a esa velocidad, en m/s. */
export const lado = (v: number) => Math.max(T.m2LatMin, T.latV - Math.max(0, v - T.vSoft - 5) * T.m2LatPierde) * T.tuboLat;
export function cambios(lv: Level, v: number): { s: number; de: number[]; que: string }[] {
  const ds = (C * v) / (lado(v) * PARTE); let a = 0; while (!cerrado(lv, a) && a < lv.length) a += 4; let z = a; while (cerrado(lv, z)) z += 4; const M = Math.floor((z - a) / ds), D = new Float64Array(M + 1), S = (i: number) => a + i * ds;
  for (let i = 1; i <= M; i++) D[i] = D[i - 1]! + (arrastre(lv, S(i)) * ds) / v;
  // dónde se puede estar: en cada metro, por gajos de medio metro que giran con el tubo
  const ok: Uint8Array[] = Array.from({ length: M + 1 }, () => new Uint8Array(N)), pinta = (q: Uint8Array, x0: number, x1: number, d: number, k: number) => { for (let j = Math.ceil((x0 - d) / C); j <= Math.floor((x1 - d) / C); j++) q[((j % N) + N) % N] = k; };
  for (let i = 0; i <= M; i++) { const s = S(i), f = new Uint8Array(N); for (const b of lv.blocks) if (b.role === 'floor' && !b.motion && s >= b.s0 - 0.1 && s <= b.s1 + 0.1) pinta(f, b.x0, b.x1, D[i]!, 1); const r = Math.ceil(1.2 / C); for (let j = 0; j < N; j++) { let h = 1; for (let k = -r; k <= r; k++) h &= f[(j + k + N) % N]!; ok[i]![j] = h; } for (const b of lv.blocks) if (b.role === 'wall' && !b.motion && b.th >= 4 && s > b.s0 - 3 && s < b.s1 + 3) pinta(ok[i]!, b.x0 - 2, b.x1 + 2, D[i]!, 0); }
  const paso = (q: Uint8Array, m: Uint8Array) => { const o = new Uint8Array(N); for (let j = 0; j < N; j++) o[j] = m[j]! && (q[j]! | q[(j + 1) % N]! | q[(j + N - 1) % N]!) ? 1 : 0; return o; }, gr = (j: number, i: number) => Math.round(((((j * C + D[i]!) / VUELTA) % 1) + 1) % 1 * 360);
  const R = [ok[0]!]; for (let i = 1; i <= M; i++) { const q = paso(R[i - 1]!, ok[i]!); R.push(q); if (!q.some(Boolean)) return [{ s: Math.round(S(i)), de: [], que: 'no se pasa' }]; }
  const mal: { s: number; de: number[]; que: string }[] = [], E = new Map<number, string>(); for (const b of lv.blocks) if (!b.motion && (b.role === 'wall' ? b.th >= 4 : b.role === 'floor')) { const s = b.role === 'wall' ? b.s1 : b.s1; if (s > a + VISTA * v && s < z - 20) E.set(Math.round(s), b.role === 'wall' ? 'muro' : 'placa'); }
  // desde dónde se llega vivo al metro `s`, mirando desde el paso `i0`
  const vale = (s: number, i0: number) => { let i = Math.min(M, Math.ceil((s + 6 - a) / ds)), q = ok[i]!; const quieta = Math.ceil((REACCION * v) / ds); while (i > i0) { i--; if (i < i0 + quieta) { const o = new Uint8Array(N); for (let j = 0; j < N; j++) o[j] = q[j]! & ok[i]![j]!; q = o; } else q = paso(q, ok[i]!); } return q; };
  let antes = 0; for (const [s, que] of [...E].sort((p, q) => p[0] - q[0])) { // quien ya estaba perdido por el peligro anterior se cuenta allí, no dos veces
    const i0 = Math.max(0, Math.floor((s - VISTA * v - a) / ds)), q = vale(s, i0), p = antes + 6 > S(i0) ? vale(antes, i0) : R[i0]!, de: number[] = []; for (let j = 0; j < N; j++) if (R[i0]![j] && p[j] && !q[j]) de.push(gr(j, i0)); if (de.length) mal.push({ s, de: [Math.min(...de), Math.max(...de)], que }); antes = s; }
  return mal;
}
if (process.argv[1]?.replace(/\\/g, '/').endsWith('bot/cambios.ts')) { const { tuboPrueba } = await import('../../src/levels/prueba-tubo.ts'), lv = tuboPrueba(); for (const v of [60, 80, 110]) { const m = cambios(lv, v); console.log(`${v} m/s: ${m.length ? m.map((q) => { const z = [...lv.sections].reverse().find((y) => y.s <= q.s)!; return `${q.que} en ${z.name} +${Math.round(q.s - z.s)} (m ${q.s}) desde ${q.de.join('-')}°`; }).join('; ') : 'todo a tiempo'}`); } }
