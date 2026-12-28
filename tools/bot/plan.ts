import { T } from '../../src/sim/tuning.ts';
import { cloneState, newState, step, topAt } from '../../src/sim/sim.ts';
import { need, type Atajo, type Block, type Input, type Level, type SimEvent, type State } from '../../src/sim/types.ts';
/** Por dónde va: 0, la ruta normal, sin pisar atajos; n, por el atajo n; -1, por todos. `fin`: metro en que acaba el plan. */
export const via = { id: 0, fin: 1e9 };
const suyo = (b?: Block) => !!b?.atajo && (via.id < 0 || b.atajo === via.id);
/** Mando de gas del bot: sigue la velocidad que pide la pista y mete turbo si no llega de otro modo. */
export function gas(lv: Level, st: State, vT: number, inp: Input) { let v = need(lv, st.s, vT); if (via.id) for (const a of lv.atajos) if (a.v && (via.id < 0 || a.id === via.id) && st.s > a.s0 - 150 && st.s < a.s1) v = Math.max(v, a.v); inp.thr = Math.abs(v - st.thr) < 0.3 ? 0 : Math.sign(v - st.thr); inp.turbo = v > 105 && st.v < v; }

export const TICK = 8; // pasos por decisión: 1/15 s
interface Node { st: State; cost: number; par: Node | null; dir: number; jump: boolean; ch: number; /** última pieza alta pisada */ al: number; /** lo que promete el vuelo */ pot: number }
export interface Path { dir: Int8Array; jump: Uint8Array; xs: Float32Array; ys: Float32Array; ss: Float32Array; end: State; n: number }

const ev: SimEvent[] = [];
/** Búsqueda en haz sobre la simulación real. Prefiere aterrizajes con margen, porque un humano se equivoca. */
export function search(lv: Level, start: State, vT: number, horizon: number, width: number, nominal: Path | null, onFail?: (s: number) => void, dir0 = 0): Path | null {
  // primero con la nave inflada, para dejar holgura; si no hay camino, con su tamaño real
  const o = { w: T.hitHalfW, l: T.hitHalfL, h: T.hitH, c: T.cornerForgive, sh: T.shipHalf };
  T.hitHalfW = 2.5; T.hitHalfL = via.id ? 3.4 : 5; /* con más morro, el quiebro de una rampa cuenta como choque */ T.hitH = 1.5; T.cornerForgive = 0.05; T.shipHalf = 1;
  const p = beamSearch(lv, start, vT, horizon, width, nominal, undefined, dir0);
  T.hitHalfW = o.w; T.hitHalfL = o.l; T.hitH = o.h; T.cornerForgive = o.c; T.shipHalf = o.sh;
  return p ?? beamSearch(lv, start, vT, horizon, width, nominal, onFail, dir0);
}
function beamSearch(lv: Level, start: State, vT: number, horizon: number, width: number, nominal: Path | null, onFail?: (s: number) => void, dir0 = 0): Path | null {
  let beam: Node[] = [{ st: start, cost: 0, par: null, dir: dir0, jump: start.prevJump, ch: -9, al: start.ground, pot: 0 }];
  const inp: Input = { dir: 0, jump: false, thr: 0 }; let doneNode: Node | null = null; const encima = start.atajo > 0 || !!lv.blocks[start.ground]?.atajo;
  for (let k = 0; k < horizon && !doneNode; k++) {
    const seen = new Map<number, Node>();
    for (const nd of beam) {
      const st = nd.st, inAir = st.mode === 1, holding = st.prevJump;
      const dirs = inAir && st.commitT > T.commitTime && st.vy > -4 ? [nd.dir] : [0, -1, 1];
      const jumps = holding ? (st.mode === 1 ? [true, false] : [false]) : inAir && st.coyote <= 0 ? [false] : [false, true];
      for (const d of dirs) for (const j of jumps) {
        const s2 = cloneState(st); inp.dir = d; inp.jump = j; ev.length = 0;
        let cost = nd.cost + (d !== nd.dir ? 0.3 : 0) + (d ? 0.02 : 0) + (j && !holding ? 0.35 : 0) + (holding && !j && st.cut && st.mode === 1 && st.jumpT < T.cutTime + 0.07 ? 3 : 0);
        if (holding && st.mode === 1) cost += j ? 0.04 : st.vy < -4 ? 4 : 0; // soltar tarde arriesga un salto no querido al tocar
        const ch = d !== nd.dir ? k : nd.ch; if (d !== nd.dir) { if (k - nd.ch < 3) cost += 2.5; if (st.mode === 2) cost += 2; } // toques cortos y giros en el botecito no son humanos if (d !== nd.dir && st.mode === 1 && st.jumped && st.jumpT < 0.27) cost += 5;
        for (let i = 0; i < TICK && !s2.dead && !s2.done; i++) { gas(lv, s2, vT, inp); step(lv, s2, inp, ev); }
        // por debajo de todo el suelo cercano ya no hay salvación: no dejar que llene el haz
        if (s2.dead || Math.abs(s2.x) > 24 || (s2.mode === 1 && s2.vy < 0 && s2.y < lv.killY[Math.min(lv.killY.length - 1, Math.floor(s2.s / 16))] + 11)) continue;
        const gb = lv.blocks[s2.ground]; let al = nd.al; if (gb?.atajo) { if (!suyo(gb)) { if (!encima) continue; cost += 0.5; } else if (gb.id > al) { al = gb.id; cost -= 30; } } if (st.atajo > 0 && !s2.atajo) al = 1e9; // ha caído a la calzada: subir luego de rebote ya no cuenta como plan
        if (st.mode === 1 && s2.jumps > st.jumps) cost += 9; // cortesía del borde: solo para emergencias
        if (st.ground >= 0 && s2.jumps > st.jumps && st.mode === 0) { const z = lv.blocks[st.ground].s1 - st.s; if (z < 9) cost += (9 - z) * 0.6; if (z < 13 && suyo(lv.blocks[st.ground])) cost += 13 - z; } // en un atajo no se apura el borde: pasado el labio se pierde el impulso de la rampa
        if (s2.mode === 1 && s2.jumped && s2.jumpT > T.commitTime && s2.jumpT <= T.commitTime + 0.07) { const c = Math.abs(s2.commitVx); cost += Math.min(c, T.latV - c) * 0.8; }
        for (const e of ev) {
          if (e.t === 'land') {
            const b = lv.blocks[e.id], a = s2.s - b.s0, z = b.s1 - s2.s; if (a < 8) cost += (8 - a) * 0.9; if (suyo(b) && a < 18) cost += (18 - a) * 0.8; if (z < 7 && !lv.blocks.some((q) => q.role === 'floor' && Math.abs(q.s0 - b.s1) < 0.5 && Math.abs(q.y0 - b.y1) < 0.4 && q.x0 <= s2.x && q.x1 >= s2.x)) cost += (7 - z) * 0.6;
            if (b.motion) cost += 0.6; cost += (1 - s2.support) * 12 + (s2.support < 0.75 ? 8 : 0) + Math.max(0, Math.abs(s2.x - (b.x0 + b.x1) / 2) - (b.x1 - b.x0) / 2 + 2) * 0.8;
          } else if (e.t === 'graze' || e.t === 'ember') cost += 14; else if (e.t === 'tilt') cost += 5; else if (e.t === 'near') cost += 0.8; else if (e.t === 'jump' && k - ch < 4) cost += 4; else if (e.t === 'jump' && st.mode === 2) cost += 5 + e.q * 3; else if (e.t === 'cell') cost -= 2;
        }
        if (s2.mode !== 1 && s2.support < 1) cost += (1 - s2.support) * 1.2;
        cost += 0.02 * (aim(lv, s2.s + 55, s2.x) + aim(lv, s2.s + 80, s2.x));
        if (nominal) { const q = Math.min(nominal.n - 1, idxAt(nominal, s2.s)); cost += Math.max(0, Math.abs(s2.x - nominal.xs[q]) - 1.5) * 0.05 + Math.min(4, Math.abs(s2.y - nominal.ys[q])) * 0.02; }
        const key = ((((Math.round(s2.x / 0.8) + 64) * 128 + Math.round((s2.y - start.y) / 1.2) + 64) * 40 + Math.round(s2.vy / 3) + 16) * 9 + s2.mode * 3 + Math.sign(Math.round(s2.commitVx / 6)) + 1) * 2 + (j ? 1 : 0);
        const o = seen.get(key); if (!o || cost < o.cost) { const nn: Node = { st: s2, cost, par: nd, dir: d, jump: j, ch, al, pot: promesa(lv, s2, al) }; seen.set(key, nn); if ((s2.done || s2.s >= via.fin) && (!doneNode || cost < doneNode.cost)) doneNode = nn; }
      }
    }
    if (!seen.size) { onFail?.(Math.max(...beam.map((n) => n.st.s))); return null; }
    beam = diverse([...seen.values()].sort((a, b) => a.cost - a.pot - b.cost + b.pot), width);
  }
  let nd: Node | null = doneNode ?? beam[0]; const end = nd!.st, seq: Node[] = [];
  while (nd?.par) { seq.push(nd); nd = nd.par; } seq.reverse();
  return { n: seq.length, dir: Int8Array.from(seq, (q) => q.dir), jump: Uint8Array.from(seq, (q) => +q.jump), xs: Float32Array.from(seq, (q) => q.st.x), ys: Float32Array.from(seq, (q) => q.st.y), ss: Float32Array.from(seq, (q) => q.st.s), end };
}
/** Los más baratos, pero con cupo por situación (carril, suelo o aire, altura): si no, los que aún no han saltado
 *  (más baratos hasta que caen) expulsan del haz a los que sí saltan y el bot "no ve" el hueco. */
function diverse(all: Node[], width: number): Node[] {
  if (all.length <= width) return all;
  const out: Node[] = [], rest: Node[] = [], count = new Map<number, number>(), cap = Math.max(2, Math.ceil(width / 16));
  for (const n of all) { const k = (Math.round(n.st.x / 3) + 64) * 1024 + (Math.round(n.st.y / 2) + 256) * 2 + (n.st.mode === 1 ? 1 : 0), c = count.get(k) ?? 0; if (c < cap && out.length < width) { out.push(n); count.set(k, c + 1); } else rest.push(n); }
  for (let i = 0; out.length < width && i < rest.length; i++) out.push(rest[i]);
  return out.sort((a, b) => a.cost - a.pot - b.cost + b.pot);
}
const altas = new WeakMap<Level, Block[]>();
/** En vuelo hacia una pieza alta, lo que valdrá caer en ella: un vuelo de atajo dura más de 2 s y el haz tiraría antes a quien ha saltado. */
function promesa(lv: Level, st: State, al: number): number {
  if (!via.id || st.mode !== 1) return 0; let l = altas.get(lv); if (!l) altas.set(lv, (l = lv.blocks.filter((b) => b.atajo && b.s0 > lv.atajos[b.atajo - 1]!.e)));
  for (const b of l) { if (b.id <= al || b.s1 < st.s || b.s0 > st.s + 320 || !suyo(b)) continue; const d = st.vy * st.vy + 2 * lv.g * (st.y - b.y0); if (d < 0) continue; const t = (st.vy + Math.sqrt(d)) / lv.g, t1 = Math.max(0, Math.min(t, (st.v - 80) / 12)), t2 = t - t1, v = st.v - 12 * t1, s = st.s + st.v * t1 - 6 * t1 * t1 + Math.max(60, v - 17 * t2) * t2; if (s > b.s0 + 4 && s < b.s1) return 25; }
  return 0;
}
/** Lo que mira un jugador: cuánto se aparta x del centro del suelo que viene dentro de un segundo. */
function aim(lv: Level, s: number, x: number): number {
  const list = lv.bIndex[Math.floor(s / 16)]; let d = 8; if (via.id && list) for (let i = 0; i < list.length; i++) { const b = lv.blocks[list[i]]; if (suyo(b) && s >= b.s0 && s <= b.s1) return Math.min(8, Math.max(0, Math.abs(x - (b.x0 + b.x1) / 2) - 0.5)); }
  if (list) for (let i = 0; i < list.length; i++) { const b = lv.blocks[list[i]]; if (b.role !== 'floor' || b.atajo || b.motion || s < b.s0 || s > b.s1) continue; const off = Math.abs(x - (b.x0 + b.x1) / 2) - Math.max(0, (b.x1 - b.x0) / 2 - 3); d = Math.min(d, Math.max(0, off)); }
  return d;
}
function idxAt(p: Path, s: number) { let a = 0, b = p.n - 1; while (a < b) { const m = (a + b) >> 1; if (p.ss[m] < s) a = m + 1; else b = m; } return a; }

export function planLevel(lv: Level, vT: number, width = 260, onFail?: (s: number) => void) { return search(lv, newState(lv), vT, 15 * 400, width, null, onFail); }

/** Partida con errores humanos: cada pulsación llega entre -err y +err segundos de lo previsto; replanifica en cada contacto. */
export function attempt(lv: Level, nominal: Path, vT: number, err: number, rnd: () => number, rec?: (st: State, i: Input) => void, start?: State, para?: (st: State) => boolean): State {
  const st = start ? cloneState(start) : newState(lv), inp: Input = { dir: 0, jump: false, thr: 0 }; let q: { t: number; k: 'd' | 'j'; v: number }[] = [], last = -9, prev = 0;
  const plan = () => {
    const base = cloneState(st), alto = via.id !== 0 && lv.atajos.some((a) => st.s > a.s0 - 40 && st.s < a.s1), /* un vuelo de atajo pasa de 2 s: si no ve dónde acaba, no salta */ p = search(lv, base, vT, alto ? 38 : 30, alto ? 90 : 60, nominal, undefined, inp.dir) ?? search(lv, base, vT, 14, 200, nominal, undefined, inp.dir) ?? search(lv, base, vT, 6, 60, nominal, undefined, inp.dir); last = st.t; q = []; if (!p) return;
    let d = inp.dir, j = inp.jump ? 1 : 0, lt = 0, ld = 0;
    for (let i = 0; i < p.n; i++) {
      const t = st.t + (i * TICK) / 120; const e = (rnd() * 2 - 1) * err;
      if (p.dir[i] !== d) { d = p.dir[i]; ld = Math.max(ld + 0.02, t + e); q.push({ t: ld, k: 'd', v: d }); } // el error no puede soltar una flecha antes de pulsarla
      if (p.jump[i] !== j) { j = p.jump[i]; const tj = j ? (lt = t + e) : Math.max(lt + 0.07, t + e * 0.4); q.push({ t: tj, k: 'j', v: j }); }
    }
    q.sort((a, b) => a.t - b.t);
  };
  plan();
  while (!st.dead && !st.done && st.t < 400 && st.s < via.fin) {
    while (q.length && q[0].t <= st.t) { const e = q.shift()!; if (e.k === 'd') inp.dir = e.v; else inp.jump = !!e.v; }
    gas(lv, st, vT, inp);
    step(lv, st, inp); rec?.(st, inp); if (para?.(st)) break;
    const contact = (prev === 1) !== (st.mode === 1), soon = q.some((e) => e.k === 'j' && e.v && e.t - st.t < 0.18); prev = st.mode;
    if ((contact && (st.mode !== 1 || st.jumpT < 0.1 || st.jumpT > 5)) || (st.t - last > (st.mode === 1 ? 0.5 : 0.3) && !soon)) plan();
  }
  return st;
}
/** Rodando a `v` por la calzada, un poco antes de la rampa de un atajo. */
export function salida(lv: Level, a: Atajo, v: number): State { for (let s = a.s0 - 150; s < a.s0 - 20; s += 4) { const f = lv.blocks.filter((b) => b.role === 'floor' && !b.atajo && !b.motion && !b.trigger && b.s0 < s - 2 && b.s1 > s + 25).sort((p, q) => p.y0 - q.y0 || Math.abs(p.x0 + p.x1) - Math.abs(q.x0 + q.x1))[0]; if (f) { const st = newState(lv); st.s = s; st.x = Math.max(f.x0 + 3, Math.min(f.x1 - 3, 0)); st.y = topAt(f, s); st.v = st.thr = v; st.fuel = 80; return st; } } const st = newState(lv); st.v = st.thr = v; return st; }
export function rng(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
