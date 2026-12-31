import { T } from '../../src/sim/tuning.ts';
import { RADIO, cerrado, copia } from '../../src/sim/tubo.ts';
import { donde } from '../../src/sim/vagon.ts'; import { nota } from '../../src/sim/rama.ts'; import { mio, sube } from '../../src/sim/crater.ts';
import { cloneState, newState, step, topAt } from '../../src/sim/sim.ts';
import { need, type Atajo, type Block, type Input, type Level, type SimEvent, type State } from '../../src/sim/types.ts';
/** Por dónde va: 0, la ruta normal, sin pisar atajos; n, por el atajo n; -1, por todos. `fin`: metro en que acaba el plan. */
export const via = { id: 0, fin: 1e9, /** 0, busca lo seguro; 1, lo rápido: coge rebotes a compás y caminos altos si ganan metros. Solo en mapas con el manejo nuevo */ prisa: 0, /** en la nieve: 0, coge el surco que sigue y evita el que acaba en un agujero; 1, se fía del malo hasta donde puede */ malo: 0 };
const suyo = (b?: Block) => !!b?.atajo && (via.id < 0 || b.atajo === via.id);
/** Mando de gas del bot: sigue la velocidad que pide la pista y mete turbo si no llega de otro modo. */
export function gas(lv: Level, st: State, vT: number, inp: Input) { if (inp.dir === 2 || inp.dir === -2) { inp.dir = Math.sign(inp.dir) as Input['dir']; inp.thr = -1; inp.turbo = false; return; } /* ±2 en un plan es derrapar: freno y flecha */ let v = need(lv, st.s, vT); if (lv.perfil) { inp.thr = v >= T.vMax ? 1 : Math.abs(v - st.thr) < 0.3 ? 0 : Math.sign(v - st.thr); inp.turbo = v > 105 && st.v < v && need(lv, st.s, 0) > 105; return; } if (via.id) for (const a of lv.atajos) if (a.v && (via.id < 0 || a.id === via.id) && st.s > a.s0 - 150 && st.s < a.s1) v = Math.max(v, a.v); inp.thr = Math.abs(v - st.thr) < 0.3 ? 0 : Math.sign(v - st.thr); inp.turbo = v > 105 && st.v < v; }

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
/** Lo que no cambia dentro de una búsqueda, y lo que va saliendo de ella. */
interface Haz { lv: Level; start: State; vT: number; nominal: Path | null; m2: boolean; prisa: number; largos: ReturnType<typeof vacios>; encima: boolean; seen: Map<number, Node>; fin: Node | null }
const inp: Input = { dir: 0, jump: false, thr: 0 };
/** Una decisión (mandos `d` y `j` durante TICK pasos) desde un nodo. Va aparte para que el motor de JavaScript la compile entera: dentro del bucle largo se recompilaba sin parar. */
function prueba(hz: Haz, nd: Node, k: number, d: number, j: boolean): void {
    const { lv, start, vT, nominal, m2, prisa, largos, encima, seen } = hz, st = nd.st, holding = st.prevJump;
    const s2 = cloneState(st); inp.jump = j; ev.length = 0;
    let cost = nd.cost + (d !== nd.dir ? 0.3 : 0) + (d ? 0.02 : 0) + (j && !holding ? 0.35 : 0) + (holding && !j && st.cut && st.mode === 1 && (m2 ? st.vy > 0 : st.jumpT < T.cutTime + 0.07) ? (m2 ? 0.5 : 3) : 0); // en el manejo nuevo, medir el salto es lo normal
    if (holding && st.mode === 1) cost += j ? 0.04 : st.vy < -4 ? 4 : 0; // soltar tarde arriesga un salto no querido al tocar
    const ch = d !== nd.dir ? k : nd.ch; if (d !== nd.dir) { if (k - nd.ch < 3) cost += 2.5; if (st.mode === 2) cost += 2; } // toques cortos y giros en el botecito no son humanos if (d !== nd.dir && st.mode === 1 && st.jumped && st.jumpT < 0.27) cost += 5;
    for (let i = 0; i < TICK && !s2.dead && !s2.done; i++) { inp.dir = d as Input['dir']; gas(lv, s2, vT, inp); step(lv, s2, inp, ev); }
    // por debajo de todo el suelo cercano ya no hay salvación: no dejar que llene el haz
    if (lv.ramas && s2.jumps > st.jumps && st.ramas?.length) { const d = st.t + 1 / 30 - st.ramas[st.ramas.length - 1]![1]; if (nota(d) > 0) cost += Math.min(6, Math.abs(d - T.ramaDura) * 30); } // apunta al centro de la ventana de la rama
    if (lv.blades.length && ev.some((e) => e.t === 'graze') && lv.blades.some((b) => Math.abs(b.s - s2.s) < T.hitHalfL + 4)) return; // un aspa solo quita una placa, pero el bot la esquiva como a un muro
    if (lv.oleadas && ev.some((e) => e.t === 'alcanza')) return; // los ataques de las oleadas se esquivan como un muro
    if (s2.dead || (Math.abs(s2.x) > (lv.crateres ? 140 : 24) && !lv.tubos) || (s2.mode === 1 && s2.vy < 0 && s2.y < lv.killY[Math.min(lv.killY.length - 1, Math.floor(s2.s / 16))] + 11)) return;
    if (lv.crateres && s2.mode === 1 && fuera(lv, s2) > 0) return; // vuela por fuera y ya no vuelve: en la luna tarda cuatro segundos en morir y llenaba el haz
    if (lv.surcos && s2.mode !== 1 && (s2.surco ?? -1) >= 0) cost += !lv.surcos[s2.surco!]!.roto === !via.malo ? -0.14 : 0.1;
    const gb = lv.blocks[s2.ground]; let al = nd.al; if (gb?.atajo) { if (!suyo(gb)) { if (!encima) return; cost += 0.5; } else if (gb.id > al) { al = gb.id; cost -= 30; } } if (st.atajo > 0 && !s2.atajo) al = 1e9; // ha caído a la calzada: subir luego de rebote ya no cuenta como plan
    if (st.mode === 1 && s2.jumps > st.jumps) cost += 9; // cortesía del borde: solo para emergencias
    if (st.ground >= 0 && s2.jumps > st.jumps && st.mode === 0) { const z = lv.blocks[st.ground].s1 - st.s + (lv.blocks[st.ground].vagon !== undefined ? donde(lv, st, lv.blocks[st.ground].vagon!).s : 0); const o = m2 ? Math.max(9, st.v * 0.16) : 9; if (z < o) cost += (o - z) * 0.6; if (z < 13 && suyo(lv.blocks[st.ground])) cost += 13 - z; } // en un atajo no se apura el borde: pasado el labio se pierde el impulso de la rampa
    if (s2.mode === 1 && s2.jumped && s2.jumpT > T.commitTime && s2.jumpT <= T.commitTime + 0.07) { const c = Math.abs(s2.commitVx); cost += Math.max(0, Math.min(c, T.latV - c)) * 0.8; }
    const lab = m2 ? Math.max(8, s2.v * 0.16) : 8, fin = m2 ? Math.max(7, s2.v * 0.13) : 7; // un jugador deja holgura en tiempo, no en metros: a 110, 160 ms son 18 m
    for (const e of ev) {
      if (e.t === 'land') {
        const b = lv.blocks[e.id], vg = b.vagon === undefined ? 0 : donde(lv, s2, b.vagon).s, a = s2.s - vg - b.s0, z = b.s1 + vg - s2.s; if (a < lab) cost += (lab - a) * 0.9; if (suyo(b) && a < 18) cost += (18 - a) * 0.8; if (z < fin && !lv.blocks.some((q) => q.role === 'floor' && Math.abs(q.s0 - b.s1) < 0.5 && Math.abs(q.y0 - b.y1) < 0.4 && q.x0 <= s2.x && q.x1 >= s2.x)) cost += (fin - z) * 0.6;
        if (b.motion) cost += 0.6; cost += (1 - s2.support) * 12 + (s2.support < 0.75 ? 8 : 0) + Math.max(0, Math.abs(s2.x - (b.x0 + b.x1) / 2 - copia(lv, s2.s, s2.x, (b.x0 + b.x1) / 2)) - (b.x1 - b.x0) / 2 + (m2 ? 3 : 2)) * 0.8;
      } else if (e.t === 'graze' || e.t === 'ember') cost += 14; else if (e.t === 'tilt') cost += 5; else if (e.t === 'near') cost += 0.8; else if (e.t === 'jump' && k - ch < 4) cost += 4; else if (e.t === 'jump' && st.mode === 2) cost += prisa ? 1 : lv.tubos && e.q > T.tuboNota ? 5 + (1 - e.q) * 40 : 5 + e.q * 3; /* el que va a cruzar apunta al centro de la ventana */ else if (e.t === 'cell') cost -= 2; else if (e.t === 'arma') cost -= lv.id === 'w8l3' ? 4 : 8 /* en 8-3, con más se pierde */; else if (e.t === 'bucle') cost += 200; /* va a por el caudillo: volver a la fase 2, solo si no hay otra */ else if (e.t === 'lanza' && prisa) cost -= 14 * e.q; // quien corre busca los pisos de arriba
    }
    if (prisa) cost -= (s2.s - st.s - (vT * TICK) / 120) * prisa * 0.6; // va por delante de quien solo corre
    if (s2.mode !== 1 && s2.support < 1) cost += (1 - s2.support) * 1.2;
    if (m2 && s2.mode !== 1 && s2.surf === 'freno') cost += 0.6; // el agua es la salida segura, no la primera opción
    cost += 0.02 * (aim(lv, s2.s + 55, s2.x) + aim(lv, s2.s + 80, s2.x));
    if (lv.tubos && (s2.mode !== 1 || s2.vy < 0 || s2.y + (s2.vy * s2.vy) / (2 * lv.g) < RADIO)) cost += muro(lv, s2.s, s2.x) * 0.12; // el muro se ve de lejos: cruzar pronto deja sitio para otro intento
    if (lv.crateres && s2.mode !== 1) { const q = mio(lv, s2), u = q ? sube(q, s2.x) : 0; if (u > 0.8) cost += (u - 0.8) * 12; } if (lv.crateres && s2.jumps > st.jumps && st.crater !== undefined) cost += 5; // nadie apura el borde del cráter por gusto
    if (nominal) { const q = Math.min(nominal.n - 1, idxAt(nominal, s2.s)); cost += Math.max(0, Math.abs(s2.x - nominal.xs[q] - copia(lv, s2.s, s2.x, nominal.xs[q]!)) - 1.5) * 0.05 + Math.min(4, Math.abs(s2.y - nominal.ys[q])) * 0.02; }
    let key = ((((Math.round(s2.x / 0.8) + 64) * 128 + Math.round((s2.y - start.y) / 1.2) + 64) * 40 + Math.round(s2.vy / 3) + 16) * 9 + s2.mode * 3 + Math.sign(Math.round(s2.commitVx / 6)) + 1) * 2 + (j ? 1 : 0); if (m2) key = (key * 32 + (Math.round(s2.v / 8) & 31)) * 64 + (Math.round(s2.s / 8) & 63) + (s2.der !== undefined ? 1e12 * (1 + Math.min(4, Math.floor(s2.der / 0.4))) : 0) + (s2.mode === 1 && s2.airT > T.m2Vuelo - 0.2 && largos.some((z) => s2.s > z[0] && s2.s < z[1] + 300) ? (Math.round(s2.vx / 5) + 8) * 1e13 : 0); /* en vuelo largo: sin la velocidad de lado, quien empieza a girar en vuelo se confundía con quien no, más barato, y el bot no corregía nunca */ // con velocidad propia, mismo sitio no es misma situación
    if (lv.ramas && s2.ramas?.length) { const q = s2.ramas[s2.ramas.length - 1]!, d = s2.t - q[1]; if (d < 1.6) key += (1 + Math.round(d / 0.08) * 8 + Math.round(q[2])) * 1e14; } // mismo sitio, otro momento de la rama
    if (lv.crateres) key = key * 16 + ((Math.round((s2.vaiven ?? 0) / 4) + 8) & 15); // el vaivén de la pared
    const o = seen.get(key); if (!o || cost < o.cost) { const nn: Node = { st: s2, cost, par: nd, dir: d, jump: j, ch, al, pot: promesa(lv, s2, al) + (s2.der ? Math.min(1.7, s2.der) * 9 : 0) }; seen.set(key, nn); if ((s2.done || s2.s >= via.fin) && (!hz.fin || cost < hz.fin.cost)) hz.fin = nn; }
}
function beamSearch(lv: Level, start: State, vT: number, horizon: number, width: number, nominal: Path | null, onFail?: (s: number) => void, dir0 = 0): Path | null {
  const m2 = !!lv.perfil, prisa = m2 ? via.prisa : 0, largos = m2 ? vacios(lv) : []; let beam: Node[] = [{ st: start, cost: 0, par: null, dir: dir0, jump: start.prevJump, ch: -9, al: start.ground, pot: 0 }];
  const encima = start.atajo > 0 || !!lv.blocks[start.ground]?.atajo, hz: Haz = { lv, start, vT, nominal, m2, prisa, largos, encima, seen: new Map(), fin: null }; inp.dir = 0; inp.jump = false; inp.thr = 0; inp.turbo = undefined;
  for (let k = 0; k < horizon && !hz.fin; k++) {
    const seen = (hz.seen = new Map<number, Node>());
    for (const nd of beam) {
      const st = nd.st, inAir = st.mode === 1, holding = st.prevJump;
      const dirs = inAir && st.commitT > T.commitTime && st.vy > -4 ? [Math.sign(nd.dir)] : [0, -1, 1]; if (prisa && st.mode === 0 && st.v > 60) { const c = lv.perfil!.ky[Math.min(lv.perfil!.ky.length - 1, Math.floor(st.s / 4))]!; if (Math.abs(c) > T.m2DerCurva) dirs.push(2 * Math.sign(c)); }
      const jumps = holding ? (st.mode === 1 ? [true, false] : [false]) : inAir && st.coyote <= 0 ? [false] : [false, true];
      for (const d of dirs) for (const j of jumps) prueba(hz, nd, k, d, j);
    }
    if (!seen.size) { onFail?.(Math.max(...beam.map((n) => n.st.s))); return null; }
    beam = diverse([...seen.values()].sort((a, b) => a.cost - a.pot - b.cost + b.pot), width, !!lv.tubos, !!lv.crateres);
  }
  let nd: Node | null = hz.fin ?? beam[0]; const end = nd!.st, seq: Node[] = [];
  while (nd?.par) { seq.push(nd); nd = nd.par; } seq.reverse();
  return { n: seq.length, dir: Int8Array.from(seq, (q) => q.dir), jump: Uint8Array.from(seq, (q) => +q.jump), xs: Float32Array.from(seq, (q) => q.st.x), ys: Float32Array.from(seq, (q) => q.st.y), ss: Float32Array.from(seq, (q) => q.st.s), end };
}
/** Los más baratos, pero con cupo por situación (carril, suelo o aire, altura): si no, los que aún no han saltado
 *  (más baratos hasta que caen) expulsan del haz a los que sí saltan y el bot "no ve" el hueco. */
function diverse(all: Node[], width: number, tubo = false, crater = false): Node[] {
  if (all.length <= width) return all;
  const out: Node[] = [], rest: Node[] = [], count = new Map<number, number>(), cap = Math.max(2, Math.ceil(width / (tubo ? 40 : 16))), dx = tubo ? 11 : crater ? 6 : 3, dy = tubo ? 5 : 2; // en el tubo, por gajos y por fase del salto: si no, los que acaban de saltar echan a los que van a cruzar
  for (const n of all) { const k = (Math.round(n.st.x / dx) + 64) * 1024 + (Math.round(n.st.y / dy) + 256) * 2 + (n.st.mode === 1 ? 1 : 0) + (tubo ? 1e6 * ((n.st.jumps % 3) * 64 + Math.round(n.st.vy / 8) * 8 + 32 + n.st.mode) : 0), c = count.get(k) ?? 0; if (c < cap && out.length < width) { out.push(n); count.set(k, c + 1); } else rest.push(n); }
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
/** En el tubo, de 0 a 1, lo cerca que está el muro que corta esta pared, visto a 320 m. */
function muro(lv: Level, s: number, x: number): number { let k = 0; for (let i = Math.floor(s / 16); i < Math.floor(s / 16) + 20; i++) for (const id of lv.bIndex[i] ?? []) { const b = lv.blocks[id]!; if (b.role !== 'wall' || b.motion || b.s0 < s) continue; const c = copia(lv, s, x, (b.x0 + b.x1) / 2); if (x > b.x0 + c - 2 && x < b.x1 + c + 2) k = Math.max(k, 1 - (b.s0 - s) / 320); } return k; }
/** Lo que mira un jugador: cuánto se aparta x del centro del suelo que viene dentro de un segundo. */
function aim(lv: Level, s: number, x: number): number {
  const list = lv.bIndex[Math.floor(s / 16)]; let d = 8; if (via.id && list) for (let i = 0; i < list.length; i++) { const b = lv.blocks[list[i]]; if (suyo(b) && s >= b.s0 && s <= b.s1) return Math.min(8, Math.max(0, Math.abs(x - (b.x0 + b.x1) / 2) - 0.5)); }
  if (list) for (let i = 0; i < list.length; i++) { const b = lv.blocks[list[i]]; if (b.role !== 'floor' || b.atajo || b.motion || b.trigger?.ataque !== undefined || s < b.s0 || s > b.s1) continue; const off = Math.abs(x - (b.x0 + b.x1) / 2 - copia(lv, s, x, (b.x0 + b.x1) / 2)) - Math.max(0, (b.x1 - b.x0) / 2 - 3); d = Math.min(d, Math.max(0, off)); }
  return d;
}
function idxAt(p: Path, s: number) { let a = 0, b = p.n - 1; while (a < b) { const m = (a + b) >> 1; if (p.ss[m] < s) a = m + 1; else b = m; } return a; }

export function planLevel(lv: Level, vT: number, width = 260, onFail?: (s: number) => void) { return search(lv, newState(lv), vT, 15 * 400, width, null, onFail); }
/** El mismo plan, comprobado: se busca con la nave inflada y, en un borde, la de verdad puede apoyar distinto y acabar en otro sitio (w12l1, m 3454). Se repite con la real; donde se separan, cinco segundos se buscan con su tamaño y se sigue. */
export function planFiel(lv: Level, vT: number, width = 260, /** de dónde se sale; si no, de la línea */ desde?: State): Path | null {
  const D: number[] = [], J: number[] = [], inp: Input = { dir: 0, jump: false, thr: 0 }; let st = desde ?? newState(lv), p = desde ? search(lv, st, vT, 15 * 400, width, null) : planLevel(lv, vT, width); const mete = (q: Path, n: number) => { for (let k = 0; k < n; k++) { D.push(q.dir[k]!); J.push(q.jump[k]!); } };
  for (let vez = 0; p && vez < 14; vez++) {
    const r = cloneState(st), E: State[] = []; let k = 0; for (; k < p.n && !r.dead && !r.done; k++) { if (k && Math.abs(r.s - p.ss[k - 1]!) + Math.abs(r.x - p.xs[k - 1]!) + Math.abs(r.y - p.ys[k - 1]!) > 0.02) break; E.push(cloneState(r)); for (let i = 0; i < TICK && !r.dead && !r.done; i++) { inp.dir = p.dir[k] as Input['dir']; inp.jump = !!p.jump[k]; gas(lv, r, vT, inp); step(lv, r, inp, ev); } }
    if (r.done || (k >= p.n && !r.dead)) { mete(p, p.n); return { ...p, dir: Int8Array.from(D), jump: Uint8Array.from(J), n: D.length }; }
    const z = Math.max(0, k - 18), q = beamSearch(lv, E[z]!, vT, 75, width, null, undefined, z ? p.dir[z - 1]! : 0); if (!q) return null; mete(p, z); mete(q, q.n); st = q.end; if (st.done) return { ...q, dir: Int8Array.from(D), jump: Uint8Array.from(J), n: D.length }; p = search(lv, st, vT, 15 * 400, width, null, undefined, q.dir[q.n - 1]!);
  }
  return null;
}

/** En vuelo entre cráteres: metros que le faltan de lado, a todo mando, para caer en algún suelo. 0 si llega. */
function fuera(lv: Level, st: State): number {
  const y0 = lv.killY[Math.min(lv.killY.length - 1, Math.floor(st.s / 16))]! + 16, tf = (st.vy + Math.sqrt(Math.max(0, st.vy * st.vy + 2 * lv.g * Math.max(0, st.y - y0)))) / lv.g; let falta = 1e9;
  for (let i = Math.floor(st.s / 16), z = Math.floor((st.s + st.v * tf + 60) / 16); i <= z; i += 2) { const L = lv.bIndex[i]; if (!L) return 0; for (const id of L) { const b = lv.blocks[id]!; if (b.role !== 'floor') continue; const t = Math.max(0, Math.min(tf, (b.s1 - st.s) / st.v)), r = 14 * t; falta = Math.min(falta, Math.max(b.x0 + 2 - st.x, st.x - b.x1 + 2, 0) - r); if (falta <= 0) return 0; } }
  return falta;
}
const VACIOS = new WeakMap<Level, [number, number][]>();
/** Vacíos de 90 m o más: ahí el vuelo pasa de dos segundos y hay que mirar más lejos para saber dónde se cae. */
export function vacios(lv: Level): [number, number][] { let v = VACIOS.get(lv); if (!v) { v = []; let fin = 0; for (const b of lv.blocks.filter((q) => q.role === 'floor' && !q.atajo).sort((p, q) => p.s0 - q.s0)) { if (b.s0 - fin >= 90 && fin > 0) v.push([fin, b.s0]); fin = Math.max(fin, b.s1); } VACIOS.set(lv, v); } return v; }

/** Partida con errores humanos: cada pulsación llega entre -err y +err segundos de lo previsto; replanifica en cada contacto. */
export function attempt(lv: Level, nominal: Path, vT: number, err: number, rnd: () => number, rec?: (st: State, i: Input) => void, start?: State, para?: (st: State) => boolean): State { let mano = 0; // flecha pulsada; ±2, derrapando
  const st = start ? cloneState(start) : newState(lv), inp: Input = { dir: 0, jump: false, thr: 0 }; let q: { t: number; k: 'd' | 'j'; v: number }[] = [], last = -9, prev = 0;
  const plan = () => {
    const base = cloneState(st), alto = via.id !== 0 && lv.atajos.some((a) => st.s > a.s0 - 40 && st.s < a.s1), /* un vuelo de atajo pasa de 2 s: si no ve dónde acaba, no salta */ lejos = (!!lv.tubos && cerrado(lv, st.s)) || !!lv.perfil && vacios(lv).some((z) => st.s > z[0] - 100 && (st.s < z[1] || (st.mode === 1 && st.s < z[1] + 300))) || !!lv.ramas?.some((z) => st.s > z.s0 - 120 && st.s < z.s1 + 60), /* en una rama se decide a 1,2 s y se cae casi dos después */ p = search(lv, base, vT, lejos ? 58 : alto ? 38 : 30, lv.tubos ? 130 : lejos || alto ? 90 : 60, nominal, undefined, mano) ?? search(lv, base, vT, 14, 200, nominal, undefined, mano) ?? search(lv, base, vT, 6, 60, nominal, undefined, mano); last = st.t; q = []; if (!p) return;
    let d = mano, j = inp.jump ? 1 : 0, lt = 0, ld = 0;
    for (let i = 0; i < p.n; i++) {
      const t = st.t + (i * TICK) / 120; const e = (rnd() * 2 - 1) * err;
      if (p.dir[i] !== d) { d = p.dir[i]; ld = Math.max(ld + 0.02, t + e); q.push({ t: ld, k: 'd', v: d }); } // el error no puede soltar una flecha antes de pulsarla
      if (p.jump[i] !== j) { j = p.jump[i]; const tj = j ? (lt = t + e) : Math.max(lt + 0.07, t + e * 0.4); q.push({ t: tj, k: 'j', v: j }); }
    }
    q.sort((a, b) => a.t - b.t);
  };
  plan();
  while (!st.dead && !st.done && st.t < 400 && st.s < via.fin) {
    while (q.length && q[0].t <= st.t) { const e = q.shift()!; if (e.k === 'd') mano = e.v; else inp.jump = !!e.v; } inp.dir = mano as Input['dir'];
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
