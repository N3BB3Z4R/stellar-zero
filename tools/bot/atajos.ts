// Mide los atajos: segundos que ahorran frente al mismo piloto por la ruta normal, acierto con ±60 ms y qué les pasa a los que fallan.
// Uso: node tools/bot/atajos.ts [filtro: w1l3,w2] [--n 40] [--err 60] [--w hilos] [--ver] (con --ver, el recorrido planeado)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { attempt, rng, salida, search, via, type Path } from './plan.ts';
import { LEVELS } from '../../src/levels/index.ts';

const arg = (n: string, d: number) => { const i = process.argv.indexOf(n); return i > 0 ? +process.argv[i + 1]! : d; };
if (!isMainThread) {
  const { li, id, v, err, seeds, modo } = workerData, lv = LEVELS[li]!(), a = lv.atajos[id - 1]!, st = salida(lv, a, v); via.fin = Math.min(lv.length - 1, a.s1 + 330); let far = 0; const H = Math.ceil((via.fin - st.s) / (v / 15)) + 60, t0 = st.t;
  via.id = modo === 'normal' ? 0 : id; const p: Path | null = search(lv, st, v, H, 260, null, (s) => (far = s));
  const out: any = { li, id, v, modo, ok: !!p && p.end.s >= via.fin - 1, far: Math.round(far), t: p ? p.end.t - t0 - (p.end.s - via.fin) / p.end.v : 0, hecho: p?.end.atajo === -id, esc: p?.end.shield, wins: 0, vivos: 0, n: 0, cae: [] as string[], dt: 0 };
  if (p && workerData.ver) out.ver = Array.from(p.ss, (s, i) => `${s.toFixed(0)}:${p.xs[i]!.toFixed(0)},${p.ys[i]!.toFixed(1)}${p.jump[i] ? 'J' : ''}`).join(' ');
  if (p) for (const s of seeds) { let hecho = false, sale = -1; const r = rng(s * 7919 + li + id * 31); let e = attempt(lv, p, v, err / 1000, r, (q) => { if (q.atajo === -id) hecho = true; }, st, (q) => modo !== 'normal' && !hecho && q.mode !== 1 && q.s > a.e && !lv.blocks[q.ground]?.atajo && (sale = q.s) > 0);
    if (sale > 0 && !e.dead) { via.id = 0; const p2 = search(lv, e, v, H, 260, null); if (p2) e = attempt(lv, p2, v, err / 1000, r, undefined, e); via.id = id; } /* ha caído: a partir de ahí, ruta normal */
     out.n++; if (hecho) { out.wins++; if (!e.dead) out.dt += e.t - t0 - (e.s - via.fin) / e.v; } if (!e.dead) out.vivos++; else out.cae.push(`${s}:${Math.round(e.s)}/${e.dead}${hecho ? 'h' : ''}`); if (!hecho && modo !== 'normal') (out.sale ??= []).push(Math.round(sale)); }
  parentPort!.postMessage(out);
} else {
  const filt = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '', N = arg('--n', 40), err = arg('--err', 60), W = arg('--w', 14), t0 = Date.now(), jobs: any[] = [], res: any[] = []; let live = 0;
  LEVELS.forEach((f, li) => { const lv = f(); if (filt && !filt.split(',').some((q) => lv.id.startsWith(q))) return; for (const a of lv.atajos) { const S = (k: number, n: number) => Array.from({ length: Math.floor(n / 2) }, (_, i) => i * 2 + k + 1), ver = process.argv.includes('--ver'); for (const k of [0, 1]) { jobs.push({ li, id: a.id, v: 60, err, modo: 'atajo', seeds: S(k, N), ver: ver && !k }); } jobs.push({ li, id: a.id, v: 60, err, modo: 'normal', seeds: S(0, N) }, { li, id: a.id, v: 80, err, modo: 'atajo', seeds: S(0, N) }, { li, id: a.id, v: 80, err, modo: 'normal', seeds: [] }); } });
  await new Promise<void>((done) => { const next = () => { if (!jobs.length && !live) return done(); while (live < W && jobs.length) { live++; const w = new Worker(new URL(import.meta.url), { workerData: jobs.shift(), execArgv: ['--no-warnings'] }); w.on('message', (m) => res.push(m)); w.on('error', (e) => console.error(e)); w.on('exit', () => { live--; next(); }); } }; next(); });
  LEVELS.forEach((f, li) => { const lv = f(); for (const a of lv.atajos) {
    const g = (v: number, modo: string) => res.filter((r) => r.li === li && r.id === a.id && r.v === v && r.modo === modo); if (!res.some((r) => r.li === li)) continue; const h = g(60, 'atajo'), n6 = g(60, 'normal')[0], h8 = g(80, 'atajo')[0], n8 = g(80, 'normal')[0], sum = (k: string) => h.reduce((q, r) => q + r[k], 0), W6 = sum('wins'), T6 = sum('n');
    let hol = 1e9, en = 0; for (const b of lv.blocks) if (b.atajo === a.id && b.s0 >= a.e) for (const q of lv.blocks) if (!q.atajo && q.s1 > b.s0 - 4 && q.s0 < b.s1 + 4 && q.x1 > b.x0 - 1.7 && q.x0 < b.x1 + 1.7) { const z = Math.min(b.y0, b.y1) - b.th - Math.max(q.y0, q.y1) - (q.motion?.axis === 'y' ? q.motion.amp : 0); if (z < hol) { hol = z; en = b.s0; } }
    console.log(`${lv.id} #${a.id} ${a.clase} rampa ${Math.round(a.s0)}, labio ${Math.round(a.e)}, fin ${Math.round(a.s1)} de ${Math.round(lv.length)} | ahorra a 60: ${h[0].ok && h[0].hecho && n6.ok ? (n6.t - h[0].t).toFixed(2) : `NO (${h[0].ok ? 'no lo coge' : 'atasco en ' + h[0].far}${n6.ok ? '' : ', normal atasco en ' + n6.far})`} s, a 80: ${h8.ok && h8.hecho && n8.ok ? (n8.t - h8.t).toFixed(2) : `NO (${h8.ok ? 'no lo coge' : 'atasco en ' + h8.far}${n8.ok ? '' : ', normal atasco en ' + n8.far})`} s | acierto ${W6}/${T6} (${Math.round((100 * W6) / Math.max(1, T6))} %), a 80 ${h8.wins}/${h8.n} | muertes ${T6 - sum('vivos')}, a 80 ${h8.n - h8.vivos}, normal ${n6.n - n6.vivos}/${n6.n} | holgura ${hol.toFixed(1)} m en ${Math.round(en)}`);
    const c = h.flatMap((r) => r.cae), c8 = h8.cae; if (c.length || c8.length) console.log(`     caídas: ${c.join(' ')} | a 80: ${c8.join(' ')}`); const sl = [...h, h8].flatMap((r) => r.sale ?? []).sort((p: number, q: number) => p - q); if (sl.length) console.log('     fallan y tocan calzada en: ' + sl.join(' ')); const ver = h.find((r) => r.ver); if (ver) console.log('     ' + ver.ver);
  } });
  console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
