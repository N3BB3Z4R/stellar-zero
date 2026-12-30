// Robot de las ramas: salta cuando devuelven, con el error que se le diga, y rueda recto por lo demás. Uso: node tools/bot/ramas.ts [--v 80,95,110] [--tabla]
//   `--tabla`: altura y vuelo de cada salto según cuándo se pulse. Sin ella, la muestra 39 jugada por el robot de siempre, con y sin error.
import { blockOffset, motionOffset, newState, step, topAt } from '../../src/sim/sim.ts'; import { doblez, empuje } from '../../src/sim/rama.ts'; import { T } from '../../src/sim/tuning.ts'; import { Kit } from '../../src/levels/kit.ts'; import { selvaPrueba } from '../../src/levels/prueba-selva.ts';
import { attempt, planLevel, rng } from './plan.ts'; import type { Block, Input, Level, SimEvent, State } from '../../src/sim/types.ts';
const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1]! : d; };
/** Rueda a `v` y salta en cada rama `sesgo()` segundos después de que devuelva. Un sesgo de 9, nunca. */
export function compasea(l: Level, st: State, v: number, sesgo: () => number, fin = 1e9, ev: SimEvent[] | null = null): State {
  const inp: Input = { dir: 0, jump: false, thr: 0 }; let cual = -1, cuando = 0;
  while (!st.dead && !st.done && st.s < fin && st.t < 200) {
    inp.thr = v >= 110 ? 1 : Math.abs(v - st.thr) < 0.3 ? 0 : Math.sign(v - st.thr); const q = st.ramas?.[st.ramas.length - 1];
    if (q && q[1] !== cual) { cual = q[1]; cuando = q[1] + T.ramaDura + sesgo(); } inp.jump = cual >= 0 && st.t >= cuando && st.t < cuando + 0.1 && !!doblez(st, q![0]); step(l, st, inp, ev);
  }
  return st;
}
/** Jugador rápido de escribir y de correr (milésimas por mapa): salta en el borde y en cada rama a su tiempo, y va a la pieza más alta que alcanza. `mano()`, error en segundos de cada salto; `lanza` = false, en las ramas no espera: salta en el borde. */
export function juega(l: Level, st: State, v: number, mano: () => number, lanza = true, ve: ((st: State, e: SimEvent[]) => void) | null = null): State {
  const inp: Input = { dir: 0, jump: false, thr: 0 }, suelos = l.blocks.filter((b) => b.role === 'floor'), ev: SimEvent[] = []; let e = mano(), pisa = -1, suelta = 0, meta: Block | null = null, n = 0;
  const alto = (b: Block) => topAt(b, st.s) + (b.rama === undefined ? 0 : blockOffset(l, st, b).y), xDe = (b: Block, t = 0) => (b.x0 + b.x1) / 2 + (b.motion?.axis === 'x' ? motionOffset(b.motion, st.t + t, l.bpm) : 0);
  /** La mejor pieza en la que se cae saliendo con `vy` desde `y` en `s`. */
  const cae = (s: number, y: number, vy: number) => { let r: Block | null = null, m = -1e9; for (const b of suelos) { if (b.s1 < s + 20 || b.s0 > s + 500 || b.id === st.ground) continue; const d = vy * vy - 2 * l.g * (b.y0 - y); if (d < 0) continue; const t = (vy + Math.sqrt(d)) / l.g, z = s + st.v * t, dx = Math.max(0, b.x0 + 2 - st.x, st.x - b.x1 + 2); if (z < b.s0 + 3 || z > b.s1 - 6 || dx > 12 * t - 1) continue; const p = b.y0 - y - dx * 0.05 - (Math.abs(b.s0 - z) < 12 ? 3 : 0); if (p > m) { m = p; r = b; } } return r; };
  while (!st.dead && !st.done && st.t < 200) {
    inp.thr = v >= 110 ? 1 : Math.abs(v - st.thr) < 0.3 ? 0 : Math.sign(v - st.thr); inp.jump = st.t < suelta; const b = l.blocks[st.ground];
    if (st.mode !== 1 && b) {
      let fin = b.s1; for (let k = 0; k < 6; k++) { const q = suelos.find((z) => z.s0 <= fin + 1 && z.s1 > fin + 1 && Math.abs(z.y0 - b.y1) < 0.6 && z.x0 < st.x + 1 && z.x1 > st.x - 1 && z.motion === undefined && z.rama === b.rama); if (!q) break; fin = q.s1; }
      const q = st.ramas?.[st.ramas.length - 1], enR = b.rama !== undefined && q?.[0] === b.rama; if (enR && q![1] !== pisa) { pisa = q![1]; e = mano(); }
      const espera = enR && lanza && st.t < q![1] + T.ramaDura + 0.3 && st.s + st.v * (q![1] + T.ramaDura - st.t) < fin + 4, cuando = espera ? q![1] + T.ramaDura + e : st.t + (fin - st.s) / st.v - 0.14 + e; meta = cae(st.s + st.v * Math.max(0, cuando - st.t), b.y1, espera ? T.jumpV + empuje(q![2]) : T.jumpV);
      if ((st.mode === 0 || fin - st.s < st.v * 0.2) && st.t >= cuando && fin < l.length && !inp.jump) { suelta = st.t + 0.45; inp.jump = true; e = mano(); }
      const h = suelos.find((z) => z.hoja && Math.abs(z.y0 - b.y1) < 0.6 && z.s0 > st.s && z.s0 < st.s + 150); if (h) meta = h; if (meta && !h && !(enR || fin - st.s < 60)) meta = b.x1 - b.x0 > 20 ? null : b; if (!meta && b.motion) meta = b;
    } else if (n % 8 === 0) meta = cae(st.s, st.y, st.vy) ?? meta;
    const mira = meta && (st.mode === 1 || !b || meta === b || meta.hoja) ? meta : meta && b ? ({ ...meta, x0: Math.max(meta.x0, b.x0 + 1), x1: Math.min(meta.x1, b.x1 - 1) } as Block) : null, m = mira && mira.x1 - mira.x0 > 4 ? xDe(mira, st.mode !== 1 ? 0 : Math.max(0, (st.vy + Math.sqrt(Math.max(0, st.vy ** 2 + 2 * l.g * (st.y - mira.y0)))) / l.g)) : meta && b ? Math.max(b.x0 + 3, Math.min(b.x1 - 3, xDe(meta))) : st.x; inp.dir = (Math.abs(m - st.x) < 0.8 ? 0 : Math.sign(m - st.x)) as Input['dir'];
    ev.length = 0; step(l, st, inp, ev); ve?.(st, ev); n++;
  }
  return st;
}
/** Tres ramas largas a la misma altura, para medir. */
export function banco() { const b = new Kit({ id: 'banco', world: 11, index: 3, name: '', hint: '', g: 38, bpm: 116, m2: true }); b.wide(200); for (let i = 0; i < 3; i++) b.rama(260).gap(20); b.wide(600); return b.build(); }
if (process.argv[1]?.endsWith('ramas.ts')) {
  const V = arg('--v', '80,95,110').split(',').map(Number);
  if (process.argv.includes('--tabla')) for (const v of V) {
    for (const e of [-0.5, -0.35, -0.25, -0.12, 0, 0.12, 0.2, 0.3, 0.5]) { const l = banco(), st = newState(l); st.s = 120; st.v = st.thr = v; const inp: Input = { dir: 0, jump: false, thr: 0 }; let alto = 0, s0 = 0, t0 = 0, q = 0; const ev: SimEvent[] = [];
      while (st.t < 9 && !st.dead) { const r = st.ramas?.[0]; inp.jump = !!r && !s0 && st.t >= r[1] + T.ramaDura + e; ev.length = 0; step(l, st, inp, ev); for (const x of ev) { if (x.t === 'jump') { s0 = st.s; t0 = st.t; } if (x.t === 'lanza') q = x.q; } alto = Math.max(alto, st.y); if (s0 && st.mode !== 1) break; }
      console.log(`${v} m/s, ${Math.round(e * 1000)} ms: nota ${q.toFixed(2)}, sube ${alto.toFixed(1)} m, vuela ${(st.t - t0).toFixed(2)} s y ${Math.round(st.s - s0)} m`); }
  } else if (process.argv.includes('--rapido')) for (const v of V) for (const lanza of [true, false]) {
    const lv = selvaPrueba(), sec = (s: number) => { const q = [...lv.sections].reverse().find((z) => z.s <= s); return `${q?.name} +${Math.round((s - (q?.s ?? 0)) / 20) * 20}`; }; let r = '', lan = 0;
    const st = juega(lv, newState(lv), v, () => 0, lanza, (s, E) => { for (const x of E) { if (x.t === 'land') r += ` ${Math.round(s.s)}/${s.y.toFixed(0)}`; if (x.t === 'lanza') lan++; if (x.t === 'graze') r += ' ROCE'; } }); console.log(`${v} ${lanza ? 'lanzado' : 'por abajo'}: ${st.done ? 'llega' : `muere ${st.dead} en ${sec(st.s)} (x ${st.x.toFixed(0)}, y ${st.y.toFixed(0)})`} ${st.t.toFixed(1)} s, combustible ${st.fuel.toFixed(0)}, escudo ${st.shield.toFixed(0)}, celdas ${st.cells.length}, lanzadas ${lan}${process.argv.includes('--cae') ? ' ·' + r : ''}`);
    const N = +arg('--n', '60'), m = new Map<string, number>(); let caen = 0; for (let k = 0; k < N; k++) { const R = rng(k * 7919 + 5), q = juega(lv, newState(lv), v, () => (R() * 2 - 1) * +arg('--err', '0.1'), lanza); if (!q.done) { caen++; const w = sec(q.s) + (q.dead === 3 ? ' seco' : ''); m.set(w, (m.get(w) ?? 0) + 1); } } console.log(`   con ±${arg('--err', '0.1')} s: mueren ${caen}/${N} · ${[...m].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([a, b]) => `${b}× ${a}`).join(', ')}`);
  } else for (const v of V) {
    const lv = selvaPrueba(), sec = (s: number) => { const q = [...lv.sections].reverse().find((z) => z.s <= s); return `${q?.name} +${Math.round(s - (q?.s ?? 0))}`; }; let far = 0; const p = planLevel(lv, v, 260, (s) => (far = s)); if (!p) { console.log(`${v}: sin plan, se atasca en ${sec(far)}`); continue; }
    const m: string[] = [], N = +arg('--n', '24'); for (let k = 0; k < N; k++) { const q = attempt(lv, p, v, +arg('--err', '0.1'), rng(k * 7919 + 24)); if (!q.done) m.push(sec(Math.round(q.s / 50) * 50)); }
    console.log(`${v}: plan ${p.end.t.toFixed(1)} s, saltos ${p.end.jumps}, combustible ${p.end.fuel.toFixed(0)}; con error llegan ${N - m.length}/${N}  ${[...new Set(m)].map((x) => `${m.filter((y) => y === x).length}× ${x}`).join(', ')}`);
  }
}
