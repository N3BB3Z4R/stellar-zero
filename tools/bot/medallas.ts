// Mide los tiempos a batir: qué marca el bot en cada nivel por la ruta normal, con un atajo y con todos, y qué medalla le toca.
// Uso: node tools/bot/medallas.ts [filtro: w1l3,w2] [--v 60,80,90] [--ruta 0,1,-1] [--n 6] [--err 60] [--w hilos]   (ruta: 0 normal, n por el atajo n, -1 por todos)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { attempt, planLevel, rng, search, via } from './plan.ts';
import { LEVELS } from '../../src/levels/index.ts';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1]! : d; };
if (!isMainThread) {
  const { li, v, ruta, n, err } = workerData as { li: number; v: number; ruta: number; n: number; err: number }, lv = LEVELS[li]!(); let far = 0; via.id = ruta;
  const p = planLevel(lv, v, 260, (s) => (far = s)), T: number[] = [], F: number[] = [], hechos: number[] = [], cae: string[] = [];
  if (p) for (let k = 1; k <= n; k++) {
    // quien falla el atajo cae a la calzada y sigue por ella hasta el final
    via.id = ruta; const r = rng(k * 7919 + li); let logrados = 0, visto = 0, sale = false; const mira = (q: { atajo: number }) => { if (q.atajo < 0 && q.atajo !== visto) { visto = q.atajo; logrados++; } };
    let e = attempt(lv, p, v, err / 1000, r, mira, undefined, (q) => { if (!ruta || q.mode === 1 || q.atajo <= 0 || lv.blocks[q.ground]?.atajo) return false; const a = lv.atajos[q.atajo - 1]!; return (sale = q.s > a.e); });
    if (sale && !e.dead) { via.id = 0; const p0 = search(lv, e, v, 6000, 120, null); if (p0) e = attempt(lv, p0, v, err / 1000, r, mira, e); }
    if (e.done) { T.push(e.t); F.push(e.fuel); hechos.push(logrados); } else cae.push(`${Math.round(e.s)}/${e.dead}`);
  }
  T.sort((a, b) => a - b); parentPort!.postMessage({ li, v, ruta, ok: !!p && p.end.done, far: Math.round(far), t: p?.end.t, fuel: p?.end.fuel, T, F, hechos, cae });
} else {
  const f = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '', W = +arg('--w', '6'), n = +arg('--n', '6'), err = +arg('--err', '60'), V = arg('--v', '60,80,90').split(',').map(Number), R = arg('--ruta', '0,1').split(',').map(Number), t0 = Date.now(), jobs: any[] = []; let live = 0;
  LEVELS.forEach((q, li) => { const lv = q(); if (f && !f.split(',').some((z) => lv.id.startsWith(z))) return; for (const v of V) for (const ruta of R) if (ruta <= lv.atajos.length && (ruta >= 0 || lv.atajos.length > 1)) jobs.push({ li, v, ruta, n, err }); });
  await new Promise<void>((done) => { const next = () => { if (!jobs.length && !live) return done(); while (live < W && jobs.length) { live++; const w = new Worker(new URL(import.meta.url), { workerData: jobs.shift(), execArgv: ['--no-warnings'] }); w.on('message', (m) => { const lv = LEVELS[m.li]!(); console.log(`${lv.id} v${m.v} ruta ${m.ruta} | ${m.ok ? `plan ${m.t.toFixed(2)} s, sobra ${m.fuel.toFixed(0)}` : `SIN PLAN, atasco en ${m.far}`} | ±${err} ms: llegan ${m.T.length}/${n}, ${m.T.length ? `${m.T[0].toFixed(2)} · ${m.T[m.T.length >> 1].toFixed(2)} · ${m.T[m.T.length - 1].toFixed(2)} s` : '—'}, sobra ${m.F.length ? Math.min(...m.F).toFixed(0) : '—'}${m.ruta ? `, atajos ${m.hechos.join('')}` : ''}${m.cae.length ? ` | caen en ${m.cae.join(' ')}` : ''} | ${((Date.now() - t0) / 1000).toFixed(0)} s`); }); w.on('error', (e) => console.error(e)); w.on('exit', () => { live--; next(); }); } }; next(); });
  console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
