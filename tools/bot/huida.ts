// Las mejoras de movimiento no estropean ningún mapa. Uso: node tools/bot/huida.ts [filtro] [--w hilos]
//   1) con cada mejora puesta al máximo, el bot acaba el mapa  2) desde cualquier punto, al salir del warp o del cable se puede seguir
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LEVELS } from '../../src/levels/index.ts';
import { type Equipo, kitDe, maximo, type ModId } from '../../src/run/mods.ts';
import { cloneState, newState, step } from '../../src/sim/sim.ts';
import type { Input, Level, State } from '../../src/sim/types.ts';
import { attempt, gas, rng, search, TICK } from './plan.ts';

const PRUEBAS: ModId[] = ['salto', 'turbina', 'iman', 'burbuja', 'cable', 'warp'];
const pon = (st: State, e: Equipo) => { st.kit = kitDe(e); st.cables = e.cable ?? 0; st.aire = st.kit.saltos; st.shield = 3 + st.kit.escudo; return st; };
/** Deja correr el viaje y dice si después se puede jugar otros 4 s. */
function sigue(lv: Level, st: State, v: number): string { const i: Input = { dir: 0, jump: false, thr: 0 }; for (let n = 0; n < 200 && st.viaje; n++) step(lv, st, i); if (st.done) return ''; if (st.dead) return 'muere al salir'; const s = cloneState(st); const p = search(lv, s, v, 60, 90, null) ?? search(lv, s, v, 60, 260, null); return p ? '' : 'sin salida'; }
if (!isMainThread) {
  const { li, m } = workerData as { li: number; m: ModId }, lv = LEVELS[li]!(), e: Equipo = { [m]: maximo(m) }, v = 62, t0 = Date.now(); const p = search(lv, pon(newState(lv), e), v, 15 * 400, 120, null); const mal: string[] = []; let n = 0, ok = !!p && p.end.done, humano = 0;
  if (p && (m === 'salto' || m === 'turbina')) for (let k = 1; k <= 4; k++) if (attempt(lv, p, v, 0.06, rng(k * 7919 + li), (st) => { if (!st.kit) pon(st, e); }).done) humano++;
  if (p && (m === 'warp' || m === 'cable')) for (let q = 1; q <= maximo(m); q++) { const st = pon(newState(lv), { [m]: q }), i: Input = { dir: 0, jump: false, thr: 0 }; let sig = 40; for (let k = 0; k < p.n * TICK && !st.dead && !st.done; k++) { const t = Math.floor(k / TICK); i.dir = p.dir[t]!; i.jump = !!p.jump[t]; gas(lv, st, v, i); if (st.s > sig && st.s < lv.length - 60) { sig += m === 'warp' ? 31 : 47; const c = cloneState(st); n++; if (m === 'warp') { step(lv, c, { ...i, warp: true }); const r = sigue(lv, c, v); if (r) mal.push(`${Math.round(st.s)}→${Math.round(c.s)} n${q} ${r}`); } else { c.x += 40; c.mode = 1; c.vy = -20; c.jumped = true; c.coyote = 0; for (let z = 0; z < 900 && !c.dead && !c.viaje; z++) step(lv, c, { dir: 0, jump: false, thr: 0 }); const r = c.viaje ? sigue(lv, c, v) : c.dead ? 'no recoge' : ''; if (r) mal.push(`${Math.round(st.s)}→${Math.round(c.s)} ${r}`); } } step(lv, st, i); } }
  parentPort!.postMessage({ li, m, ok, n, mal, humano, ms: Date.now() - t0 });
} else {
  const f = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '', W = process.argv.includes('--w') ? +process.argv[process.argv.indexOf('--w') + 1]! : 8, t0 = Date.now(), jobs: { li: number; m: ModId }[] = [], res: any[] = []; LEVELS.forEach((q, li) => { if (!f || q().id.startsWith(f)) for (const m of PRUEBAS) jobs.push({ li, m }); }); let live = 0;
  await new Promise<void>((done) => { const next = () => { if (!jobs.length && !live) return done(); while (live < W && jobs.length) { live++; const w = new Worker(new URL(import.meta.url), { workerData: jobs.shift(), execArgv: ['--no-warnings'] }); w.on('message', (m) => res.push(m)); w.on('error', (e) => console.error(e)); w.on('exit', () => { live--; next(); }); } }; next(); });
  let mal = 0; LEVELS.forEach((q, li) => { const r = res.filter((x) => x.li === li); if (!r.length) return; console.log(q().id.padEnd(5), PRUEBAS.map((m) => { const x = r.find((y) => y.m === m); if (!x) return m + ' ¿?'; const falla = !x.ok || x.mal.length; if (falla) mal++; return `${m} ${x.ok ? 'acaba' : 'NO ACABA'}${x.n ? ` ${x.n - x.mal.length}/${x.n}` : ''}${m === 'salto' || m === 'turbina' ? ` ${x.humano}/4` : ''}`; }).join(' · ')); for (const x of r) if (x.mal.length) console.log('      ', x.m, x.mal.slice(0, 8).join(' | ')); });
  console.log(mal ? `${mal} por mirar` : 'todo correcto', `en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
