// Qué le hace a un mapa cada rasgo de una nave: el robot planea con ella a fondo y repite con ±60 ms de error. No toca el juego: cambia la tabla de física dentro de cada hilo.
// Uso: node tools/bot/naves.ts [variantes: giro+,vuelo+] [--li 1,4,7, los de ?nivel=] [--n 10] [--err 60] [--w 14] [--tope 40]   (tope: segundos por hilo; lo que no llega, se dice)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { TODOS } from '../../src/levels/index.ts';
import { kitDe } from '../../src/run/mods.ts';
import { newState } from '../../src/sim/sim.ts';
import { T } from '../../src/sim/tuning.ts';
import type { State } from '../../src/sim/types.ts';
import { attempt, rng, search } from './plan.ts';
type Rasgo = { tope?: number; giro?: number; vuelo?: number; bote?: number; agarre?: number };
export const RASGOS: Record<string, Rasgo> = {
  serie: {}, 'tope+4': { tope: 1.04 }, 'tope+8': { tope: 1.08 }, 'giro+15': { giro: 1.15 }, 'giro-12': { giro: 0.88 }, 'vuelo-5': { vuelo: 0.95 }, 'vuelo+5': { vuelo: 1.05 }, 'vuelo+10': { vuelo: 1.1 }, 'bote+15': { bote: 1.15 }, 'bote-15': { bote: 0.85 },
};
const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1]! : d; };
if (!isMainThread) {
  const { li, q, n, err, tope } = workerData, lv = TODOS[li]!(), R = RASGOS[q]!, M = T as unknown as Record<string, number>, por = (k: number, ...l: string[]) => { for (const c of l) M[c]! *= k; }, t0 = Date.now();
  if (R.tope) por(R.tope, 'vMax', 'vTurbo', 'm2Motor'); if (R.giro) por(R.giro, 'latV', 'latAccel', 'latRelease', 'latAir', 'm2LatMin'); if (R.bote) por(R.bote, 'bounceE', 'bounceEResonant');
  const K = R.vuelo || R.agarre ? { ...kitDe({}), vuelo: R.vuelo ?? 1, agarre: R.agarre ?? 1, escudo: 0, regen: 0 } : null, pon = (st: State) => { if (K && !st.kit) { st.kit = K; st.aire = 0; } return st; };
  let far = 0, p = null as ReturnType<typeof search>; for (const w of [90, 200, 400]) { if ((Date.now() - t0) / 1000 > tope / 2) break; p = search(lv, pon(newState(lv)), T.vMax, 15 * 400, w, null, (s) => (far = Math.max(far, s))); if (p?.end.done) break; }
  let cae = 0, hechos = 0; if (p?.end.done) for (let k = 1; k <= n && (Date.now() - t0) / 1000 < tope; k++) { hechos++; if (!attempt(lv, p, T.vMax, err / 1000, rng(k * 7919 + li), pon, pon(newState(lv))).done) cae++; }
  parentPort!.postMessage({ li, id: lv.id, q, ok: !!p?.end.done, far: Math.round((far / lv.length) * 100), t: p?.end.t, fuel: p?.end.fuel, cae, hechos, seg: (Date.now() - t0) / 1000 });
} else {
  const f = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2].split(',') : null, L = arg('--li', '1,4,7,10,13,16,28,34,37,42,45,49').split(',').map(Number), n = +arg('--n', '10'), err = +arg('--err', '60'), W = +arg('--w', '14'), tope = +arg('--tope', '40'), t0 = Date.now(), jobs: any[] = [], res: any[] = []; let live = 0;
  for (const q of Object.keys(RASGOS)) if (!f || q === 'serie' || f.some((x) => q.startsWith(x))) for (const li of L) jobs.push({ li, q, n, err, tope });
  await new Promise<void>((done) => { const next = () => { if (!jobs.length && !live) return done(); while (live < W && jobs.length) { live++; const w = new Worker(new URL(import.meta.url), { workerData: jobs.shift(), execArgv: ['--no-warnings'] }); w.on('message', (m) => { res.push(m); console.log(m.q, m.id, m.ok ? `${m.t.toFixed(1)} s · sobra ${m.fuel.toFixed(0)} · cae ${m.cae}/${m.hechos}` : `NO, llega al ${m.far} %`, `(${m.seg.toFixed(0)} s)`); }); w.on('error', (e) => console.error(e)); w.on('exit', () => { live--; next(); }); } }; next(); });
  const S = (li: number) => res.find((r) => r.q === 'serie' && r.li === li); console.log('\nrasgo      acaba  tiempo   caídas (serie)');
  for (const q of Object.keys(RASGOS)) { const r = res.filter((x) => x.q === q); if (!r.length) continue; const a = r.filter((x) => x.ok && S(x.li)?.ok); const dt = a.reduce((z, x) => z + (x.t / S(x.li).t - 1), 0) / a.length, c = a.reduce((z, x) => z + x.cae, 0), c0 = a.reduce((z, x) => z + S(x.li).cae, 0); console.log(q.padEnd(10), `${r.filter((x) => x.ok).length}/${r.length}`.padEnd(6), `${(dt * 100).toFixed(1)} %`.padEnd(8), `${c} (${c0}) de ${a.reduce((z, x) => z + x.hechos, 0)}`); }
  console.log(`en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
