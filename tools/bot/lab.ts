// Banco de pruebas de motivos: tasa de fallo de cada pieza repetida. Uso: node tools/bot/lab.ts [filtro] [--n 48] [--g 38]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { attempt, planLevel, rng } from './plan.ts';
import { Builder } from '../../src/levels/builder.ts';
import { MOTIFS } from './motifs.ts';

const arg = (n: string, d: number) => { const i = process.argv.indexOf(n); return i > 0 ? +process.argv[i + 1] : d; };
const REPS = 4;
function make(name: string, g: number) {
  const b = new Builder({ world: 0, g, bpm: 110, id: 'lab', index: 0, name, hint: '' });
  b.floor(200, -1, 1); const at: number[] = [];
  for (let i = 0; i < REPS; i++) { at.push(b.s); MOTIFS[name](b); }
  b.floor(300, -1, 1); return { lv: b.build(), at };
}
if (!isMainThread) {
  const { name, g, seeds } = workerData; const { lv, at } = make(name, g); let far = 0;
  const p = planLevel(lv, 60, 260, (s) => (far = s));
  if (!p || !p.end.done) parentPort!.postMessage({ name, stuck: Math.round(far - 200) });
  else { const d: string[] = []; let ok = 0; for (const s of seeds) { const st = attempt(lv, p, 60, 0.06, rng(s * 7919)); if (st.done) ok++; else { let i = at.length - 1; while (i > 0 && at[i] > st.s) i--; d.push(`${s}:${i}+${Math.round(st.s - at[i])}`); } } parentPort!.postMessage({ name, ok, d }); }
} else {
  const filt = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '', N = arg('--n', 48), g = arg('--g', 38);
  const names = Object.keys(MOTIFS).filter((n) => new RegExp(filt).test(n));
  const jobs: any[] = []; for (const name of names) for (let k = 0; k < 2; k++) jobs.push({ name, g, seeds: Array.from({ length: N / 2 }, (_, i) => i * 2 + k + 1) });
  const res: any[] = []; let live = 0;
  await new Promise<void>((done) => { const next = () => { if (!jobs.length && !live) return done(); while (live < 12 && jobs.length) { live++; const w = new Worker(new URL(import.meta.url), { workerData: jobs.shift(), execArgv: ['--no-warnings'] }); w.on('message', (m) => res.push(m)); w.on('error', (e) => console.error(e)); w.on('exit', () => { live--; next(); }); } }; next(); });
  for (const n of names) { const r = res.filter((x) => x.name === n); const stuck = r.find((x) => x.stuck !== undefined); console.log(stuck ? `${n}: SIN PLAN en +${stuck.stuck}` : `${n}: ${r.reduce((a, x) => a + x.ok, 0)}/${N} ${r.flatMap((x) => x.d).slice(0, 6).join(' ')}`); }
}
