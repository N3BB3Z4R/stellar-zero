// Verificador de niveles. Uso: node tools/bot/run.ts [filtro] [--n 100] [--err 60] [--w hilos]. Con ANTES=1, el plan de cuando no había atajos, jugado con ellos puestos
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { attempt, planLevel, rng } from './plan.ts';
import { LEVELS } from '../../src/levels/index.ts';
import { T } from '../../src/sim/tuning.ts';
if (process.env.AJUSTE) Object.assign(T, JSON.parse(process.env.AJUSTE)); // AJUSTE='{"latAccel":180}' prueba otra física sin tocar el juego

const arg = (n: string, d: number) => { const i = process.argv.indexOf(n); return i > 0 ? +process.argv[i + 1] : d; };
if (!isMainThread) {
  const { mode, li, v, seeds, err } = workerData; const lv = LEVELS[li](); let far = 0;
  const liso = process.env.ANTES ? { ...lv, atajos: [], bIndex: lv.bIndex.map((q) => q.filter((i) => !lv.blocks[i]!.atajo)) } : lv; const p = planLevel(liso, v, mode === 'fast' ? 500 : 260, (s) => (far = s));
  if (mode === 'fast' || !p) parentPort!.postMessage({ li, mode, ok: !!p && p.end.done, far, fuel: p?.end.fuel, t: p?.end.t, shield: p?.end.shield, jumps: p?.end.jumps });
  else { const deaths: [number, number, number][] = []; let ok = 0; for (const s of seeds) { const st = attempt(lv, p, v, err / 1000, rng(s * 7919 + li)); if (st.done) ok++; else deaths.push([Math.round(st.s), st.dead, s]); } parentPort!.postMessage({ li, mode, ok: true, wins: ok, deaths, fuel: p.end.fuel, t: p.end.t, jumps: p.end.jumps }); }
} else {
  const filt = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '', N = arg('--n', 100), err = arg('--err', 60), CORES = arg('--w', 14), t0 = Date.now();
  const jobs: any[] = []; LEVELS.forEach((f, li) => { if (filt && !filt.split(',').some((q) => f().id.startsWith(q))) return; jobs.push({ mode: 'fast', li, v: 80 }); const parts = Math.min(N > 20 ? 8 : 4, N); for (let k = 0; k < parts; k++) jobs.push({ mode: 'safe', li, v: 60, err, seeds: Array.from({ length: Math.floor(N / parts) }, (_, i) => i * parts + k + 1) }); });
  const res: any[] = []; let live = 0;
  await new Promise<void>((done) => { const next = () => { if (!jobs.length && !live) return done(); while (live < CORES && jobs.length) { live++; const w = new Worker(new URL(import.meta.url), { workerData: jobs.shift(), execArgv: ['--no-warnings'] }); w.on('message', (m) => res.push(m)); w.on('error', (e) => { console.error(e); }); w.on('exit', () => { live--; next(); }); } }; next(); });
  let bad = 0;
  LEVELS.forEach((f, li) => {
    const r = res.filter((x) => x.li === li); if (!r.length) return; const lv = f(), fast = r.find((x) => x.mode === 'fast'), safe = r.filter((x) => x.mode === 'safe');
    const wins = safe.reduce((a, x) => a + (x.wins ?? 0), 0), tot = safe.reduce((a, x) => a + (x.wins ?? 0) + (x.deaths?.length ?? 0), 0), dead = safe.flatMap((x) => x.deaths ?? []).sort((a, b) => a[0] - b[0]);
    const f50 = 100 - (lv.length / 50) * lv.drain, f80 = 100 - (lv.length / 80) * lv.drain * 1.15, planned = safe.every((x) => x.ok), good = planned && wins >= 0.95 * tot && fast?.ok && f50 < 0 && f80 >= 15; if (!good) bad++;
    const at = (s: number) => `${s} (${[...lv.sections].reverse().find((q) => q.s <= s)?.name ?? '?'} +${Math.round(s - ([...lv.sections].reverse().find((q) => q.s <= s)?.s ?? 0))})`;
    console.log(`${good ? 'OK ' : 'MAL'} ${lv.id} ${lv.name} | ${Math.round(lv.length)} m ${safe[0]?.t?.toFixed(0) ?? '--'} s | segura: ${planned ? `${wins}/${tot}, saltos ${safe[0].jumps}` : `SIN PLAN, se atasca en ${at(Math.round(safe[0].far))}`} | 80 m/s: ${fast?.ok ? `sí, sobra ${fast.fuel.toFixed(0)}, escudo ${fast.shield}` : `NO, se atasca en ${at(Math.round(fast?.far ?? 0))}`} | sin celdas 50→${f50.toFixed(0)} 80→${f80.toFixed(0)}`);
    if (dead.length && process.argv.includes("--seeds")) console.log("     semillas: " + dead.map(([s, d, k]) => `${k}:${s}/${d}`).join(" "));
    if (dead.length) { const h = new Map<string, number>(); for (const [s] of dead) { const k = at(Math.round(s / 20) * 20); h.set(k, (h.get(k) ?? 0) + 1); } console.log('     muertes: ' + [...h].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${n}× ${k}`).join(', ')); }
  });
  console.log(`${bad ? bad + ' niveles por arreglar' : 'todo correcto'} en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
