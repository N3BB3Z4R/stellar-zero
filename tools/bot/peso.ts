// La nave que crece no estropea ningún mapa: el robot lo acaba sin nada, con la más pesada y con la más ligera. Uso: node tools/bot/peso.ts [filtro] [--n 24] [--err 60] [--w 14] [--v 80,110]
//   pesada: todo lo que pesa, arrastra o resbala al máximo y nada que ayude · ligera: las alas al máximo, pero sin contar con sus saltos de más
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LEVELS } from '../../src/levels/index.ts';
import type { Kit } from '../../src/run/fisica.ts';
import { kitDe } from '../../src/run/mods.ts';
import { newState } from '../../src/sim/sim.ts';
import type { State } from '../../src/sim/types.ts';
import { attempt, rng, search } from './plan.ts';
const PESADA = { enjambre: 3, lanza: 3, minas: 3, onda: 3, canon: 3, arco: 3, burbuja: 3 }, NAVES: Record<string, Kit | null> = { nada: null, pesada: { ...kitDe(PESADA), escudo: 0, regen: 0 }, ligera: { ...kitDe({ salto: 3 }), saltos: 0 } };
const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1]! : d; };
if (!isMainThread) {
  const { li, q, v, n, err } = workerData, lv = LEVELS[li]!(), K = NAVES[q]!, pon = (st: State) => { if (K && !st.kit) { st.kit = K; st.aire = 0; } return st; }; let far = 0, p = null as ReturnType<typeof search>;
  for (const w of [160, 400, 900]) { p = search(lv, pon(newState(lv)), v, 15 * 400, w, null, (s) => (far = Math.max(far, s))); if (p?.end.done) break; }
  let cae = 0; const donde: number[] = []; if (p?.end.done) for (let k = 1; k <= n; k++) { const st = attempt(lv, p, v, err / 1000, rng(k * 7919 + li), pon, pon(newState(lv))); if (!st.done) { cae++; donde.push(Math.round(st.s / 20) * 20); } }
  parentPort!.postMessage({ li, q, v, ok: !!p?.end.done, far: Math.round(far), fuel: p?.end.fuel, t: p?.end.t, cae, donde });
} else {
  const f = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2].split(',') : null, n = +arg('--n', '24'), err = +arg('--err', '60'), W = +arg('--w', '14'), V = arg('--v', '80,110').split(',').map(Number), t0 = Date.now(), jobs: any[] = [], res: any[] = [];
  LEVELS.forEach((l, li) => { if (!f || f.some((x) => l().id.startsWith(x))) for (const v of V) for (const q of Object.keys(NAVES)) jobs.push({ li, q, v, n, err }); }); let live = 0;
  await new Promise<void>((done) => { const next = () => { if (!jobs.length && !live) return done(); while (live < W && jobs.length) { live++; const w = new Worker(new URL(import.meta.url), { workerData: jobs.shift(), execArgv: ['--no-warnings'] }); w.on('message', (m) => res.push(m)); w.on('error', (e) => console.error(e)); w.on('exit', () => { live--; next(); }); } }; next(); });
  let mal = 0; const S: Record<string, number> = {}; LEVELS.forEach((l, li) => { for (const v of V) { const r = Object.keys(NAVES).map((q) => res.find((x) => x.li === li && x.q === q && x.v === v)); if (!r[0]) continue; if (r[0].ok && r.some((x) => !x.ok)) mal++;
    console.log(l().id, String(v).padStart(3), r.map((x) => { S[`${x.q} ${v}`] = (S[`${x.q} ${v}`] ?? 0) + x.cae; return `${x.q} ${x.ok ? `${x.t.toFixed(1)} s, sobra ${x.fuel.toFixed(0)}, cae ${x.cae}/${n}` : `NO (${x.far})`}`; }).join(' · '), r.slice(1).filter((x) => x.cae > r[0].cae + n * 0.12).map((x) => `!! ${x.q}: ${[...new Set(x.donde)].slice(0, 6)}`).join(' ')); } });
  console.log(S, mal ? `${mal} MAPAS QUE SOLO SE ACABAN SIN NADA` : 'todo lo que se acaba sin nada se acaba con todo', `en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
