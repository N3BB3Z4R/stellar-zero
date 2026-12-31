// El robot del duelo. node tools/bot/duelo.ts [--v 80,110] [--n 25] [--nivel <número de levelByIndex>]
//   `juega` busca la mejor pelea a una velocidad (matándolo o sin tocarlo); `persona` la repite con las manos de alguien: salta tarde o pronto, se cae, vuelve al punto de control y lo intenta otra vez.
import { BUCKET, blockOffset, cloneState, newState, step, topAt } from '../../src/sim/sim.ts'; import { T } from '../../src/sim/tuning.ts'; import { deDuelo, desenlace, faltasDuelo, quitados, vida } from '../../src/sim/duelo.ts'; import { jefePrueba } from '../../src/levels/prueba-jefe.ts'; import { alCruzar, vuelta } from '../../src/run/vuelta.ts';
import { cerrado, recoge } from '../../src/sim/tubo.ts'; import { writeFileSync } from 'node:fs'; import { rng } from './plan.ts'; import type { Input, Level, State } from '../../src/sim/types.ts';
const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1]! : d; };
interface Nodo { st: State; p: Nodo | null; dir: Input['dir']; j: boolean; nota: number; /** lo apurado que va hasta aquí */ roce: number }
/** Lo que hace el robot: por cada décima, metro, x, giro, salto y si va por el aire. */
export interface Paso { s: number; x: number; dir: number; j: boolean }
const PASO = 12, ANCHO = 260, VISTA = 110;
/** Lleva el gas a `v`, sin turbo. */ const gas = (st: State, v: number, inp: Input) => { inp.thr = st.thr < v - 0.3 ? 1 : st.thr > v + 0.3 ? -1 : 0; };
const PESO = 4, HOLGURA = 1.2;
/** ¿Hay suelo a la altura de la nave, `ds` metros por delante y `dx` al lado? ¿Y un muro? */
function hay(lv: Level, st: State, ds: number, dx: number): { suelo: boolean; muro: boolean } {
  let suelo = false, muro = false; const s = st.s + ds, x = st.x + dx; for (const id of lv.bIndex[Math.floor(Math.max(0, s) / BUCKET)] ?? []) { const b = lv.blocks[id]!; if (b.vagon !== undefined || s < b.s0 || s > b.s1) continue; const o = blockOffset(lv, st, b), ox = o.x, oy = o.y; if (o.gone || x < b.x0 + ox || x > b.x1 + ox) continue; const h = topAt(b, s) + oy; if (h > st.y + 0.6 && h - b.th < st.y + 1.2) muro = true; else if (Math.abs(h - st.y) < 1) suelo = true; } return { suelo, muro };
}
/** Lo que apura una decisión: rodar o aterrizar con un canto o un muro a menos de `HOLGURA` del costado, despegar en el último metro y caer en el primero. */
function apuro(lv: Level, a: State, b: State): number {
  let q = 0; const w = T.shipHalf + HOLGURA, suelo = b.mode === 0; for (const d of [-w, w]) { const h = hay(lv, b, 0, d); if (h.muro || (suelo && !h.suelo)) q++; }
  if (a.mode === 0 && b.mode === 1 && !hay(lv, a, a.v * 0.16, 0).suelo) q += 2; if (a.mode === 1 && suelo && !hay(lv, b, -b.v * 0.1, 0).suelo) q += 2; return q;
}
/** La mejor partida desde `st0`: con `mata`, todas las armas que pueda; sin ella, ninguna. */
export function juega(lv: Level, v: number, mata = true, st0 = newState(lv), hasta = lv.length, ancho = ANCHO, callado = false): { st: State; pasos: Paso[] } | null {
  let cols: Nodo[] = [{ st: st0, p: null, dir: 0, j: false, nota: 0, roce: 0 }], mejor: Nodo | null = null, lejos = 0, tras = 0; const inp: Input = { dir: 0, jump: false, thr: 0 };
  for (let n = 0; n < 1600 && cols.length; n++) {
    const G = new Map<string, Nodo>();
    for (const c of cols) for (const j of [false, true]) for (const dir of [0, -1, 1] as const) {
      if (j && c.st.mode === 0 && !c.j && c.st.prevJump) continue; const st = cloneState(c.st); inp.dir = dir; inp.jump = j; for (let i = 0; i < PASO && !st.dead && !st.done; i++) { gas(st, v, inp); step(lv, st, inp); } if (st.dead) continue; if (st.s > lejos) lejos = st.s;
      const Q = quitados(lv, st), roce = c.roce + apuro(lv, c.st, st) * PESO, nota = (mata ? Q : -Q) * 1000 + (vida(lv, st) ? 0 : 5000) + st.shield * 3 - roce - st.jumps * 4 - Math.abs(st.x) * (lv.duelo && st.s > lv.duelo.decide && st.s < lv.duelo.s1 ? 3 : 0.3) /* en el remate va por el centro, como cualquiera */ + st.v * 0.5, nd: Nodo = { st, p: c, dir, j, nota, roce }; if (st.done || st.s >= hasta) { if (!mejor || nota > mejor.nota) mejor = nd; continue; }
      const k = `${Math.round(st.x / 1.5)},${Math.round(st.y)},${st.mode},${Math.round(st.vy / 5)},${Q},${st.prevJump ? 1 : 0}`, z = G.get(k); if (!z || nota > z.nota) G.set(k, nd);
    }
    if (mejor && ++tras > 15) break; cols = [...G.values()].sort((a, b) => b.nota - a.nota); if (cols.length > ancho) { const buenas = cols.slice(0, ancho / 2), resto = cols.slice(ancho / 2), cada = resto.length / (ancho / 2); for (let i = 0; i < ancho / 2; i++) buenas.push(resto[Math.floor(i * cada)]!); cols = buenas; }
  }
  if (!mejor) { if (!callado) console.error(`${lv.id}: el robot no pasa del m ${Math.round(lejos)} a ${v}`); return null; }
  const L: Nodo[] = []; const m = mejor as unknown as Nodo; for (let q: Nodo | null = m; q; q = q.p) if (q.p) L.push(q); L.reverse(); return { st: m.st, pasos: L.map((q) => ({ s: q.p!.st.s, x: q.st.x, dir: q.dir, j: q.j })) };
}
/** Salidas desde un control que no tienen camino: metro y segundo del pulso, y cuántas veces se ha caído en ella. Es un fallo del mapa. */
export const sinSalida = new Map<string, number>();
const tramos = new WeakMap<Level, Map<string, Paso[] | null>>();
/** El camino de quien reaparece en `st` hasta el control siguiente (metro `c`), empalmado con el plan de siempre donde este va recto. Se guarda por sitio de salida, armas cogidas y décima del compás de cuatro. */
function desde(lv: Level, plan: Paso[], v: number, st: State, c: number): Paso[] {
  let i = plan.findIndex((q) => q.s >= c); while (i >= 0 && i < plan.length - 9 && plan.slice(i - 3, i + 9).some((q) => q.j)) i++; const fin = i < 0 || i >= plan.length - 9 ? lv.length : plan[i]!.s;
  const compas = 240 / lv.bpm, fase = Math.floor((st.t % compas) * 10) / 10, k = `${v},${Math.round(st.s)},${Math.round(st.x)},${fase},${(st.duelo ?? []).map((q) => q[0])}`; let M = tramos.get(lv); if (!M) tramos.set(lv, (M = new Map()));
  let q = M.get(k); if (q === undefined) M.set(k, (q = (juega(lv, v, true, cloneState(st), fin, 50, true) ?? juega(lv, v, true, cloneState(st), fin, ANCHO, true))?.pasos ?? null));
  if (!q) { const f = `m ${Math.round(st.s)} x ${Math.round(st.x)} a ${v}, segundo ${fase.toFixed(1)} del compás`; sinSalida.set(f, (sinSalida.get(f) ?? 0) + 1); return plan; }
  return [...q, ...plan.filter((z) => z.s >= fin)];
}
interface Orden { /** la palanca; `null`, la misma que en el plan */ dir: Input['dir'] | null; hasta: number; j: boolean | null }
/** Los ojos de quien juega: mira 1,1 s por delante. Si seguir el plan acaba bien, `null`; si no, la corrección (palanca un rato, saltar o aguantar) que no cae y lo deja más cerca del plan. */
function ojo(lv: Level, st0: State, plan: Paso[], i0: number, v: number): Orden | null {
  const inp: Input = { dir: 0, jump: false, thr: 0 }, prueba = (o: Orden | null) => { const st = cloneState(st0); let i = i0, vivo = 0; for (; vivo < VISTA && !st.dead && !st.done; vivo++) { while (i < plan.length - 1 && plan[i + 1]!.s <= st.s) i++; const p = plan[i]!, m = plan[Math.min(plan.length - 1, i + 1)]!.x - st.x; inp.dir = o && st.t < o.hasta ? o.dir ?? (p.dir as Input['dir']) : Math.abs(m) < 0.5 ? 0 : (Math.sign(m) as Input['dir']); inp.jump = o && o.j !== null && vivo < 12 ? o.j : p.j; gas(st, v, inp); step(lv, st, inp); }
    return st.dead ? 1000 - vivo : st0.shield - st.shield + Math.abs(plan[i]!.x - st.x); };
  let mejor: Orden | null = null, nota = prueba(null); if (nota < 1) return null; const igual: Orden = { dir: null, hasta: st0.t + 1.2, j: null }, qi = prueba(igual); if (qi < nota) { nota = qi; mejor = igual; } if (nota < 3) return mejor; for (const j of [null, true, false]) { for (const dir of [0, -1, 1] as const) for (const d of [0.12, 0.3, 0.6]) { const o = { dir, hasta: st0.t + d, j }, q = prueba(o); if (q < nota - 0.01) { nota = q; mejor = o; } } if (nota < 3) break; } return mejor;
}
/** Alguien que se sabe el camino: lo sigue a ojo, salta con `err` segundos de error y, si se cae, vuelve al último punto de control. */
export function persona(lv: Level, plan: Paso[], v: number, r: () => number, err: number, vidas = 8): { st: State; caidas: number; fases: number[]; donde: number[] } {
  const g = () => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return (s - 3) / 0.707; }, C = lv.controles ?? [], inp: Input = { dir: 0, jump: false, thr: 0 }, fases = [0, 0, 0, 0, 0]; let st = newState(lv), cp = cloneState(st), k = 0, i = 0, caidas = 0, e = 0, eraJ = false, mira = 0, o: Orden | null = null; const donde: number[] = [], entero = plan;
  while (!st.done && caidas < vidas && st.t < 400) {
    const ve = st.s + e * st.v; while (i < plan.length - 1 && plan[i + 1]!.s <= ve) i++; while (i > 0 && plan[i]!.s > ve) i--;
    const p = plan[i]!, z = plan[Math.min(plan.length - 1, i + 1)]!; if (p.j !== eraJ) { eraJ = p.j; if (!p.j) e = g() * err; } inp.jump = p.j; if (st.t >= mira) { o = ojo(lv, st, plan, i, v); mira = st.t + 0.12; } const m = lv.tubos && cerrado(lv, st.s) ? recoge(z.x - st.x) : z.x - st.x; /* en el tubo, por el lado corto */ inp.dir = o && st.t < o.hasta ? o.dir ?? (p.dir as Input['dir']) : Math.abs(m) < 0.5 ? 0 : (Math.sign(m) as Input['dir']); if (o && o.j !== null) inp.jump = o.j; gas(st, v, inp); step(lv, st, inp);
    if (k < C.length && st.s >= C[k]!) { cp = alCruzar(st, { s: st.s, y: st.mode === 0 ? st.y : Math.round(st.y), x0: -15, x1: 15 }, 95); k++; }
    if (st.dead) { caidas++; const d = lv.duelo!; let f = 0; for (const q of d.fases) if (st.s >= q) f++; if (st.s > d.s1) f = 4; fases[f]!++; donde.push(Math.round(st.s / 10) * 10 * (st.dead === 1 ? -1 : 1)); st = vuelta(lv, cp, st.t); plan = desde(lv, entero, v, st, C[k] ?? lv.length); i = 0; mira = 0; o = null; e = g() * err; }
  } return { st, caidas, fases, donde };
}
if (process.argv[1]?.endsWith('duelo.ts')) {
  const { LEVELS: L0, TALLER } = await import('../../src/levels/index.ts'), LEVELS = [...L0, ...TALLER], n = arg('--nivel', ''), lv = n ? LEVELS[+n]!() : jefePrueba(), N = +arg('--n', '30'), d = lv.duelo!; console.log(faltasDuelo(lv).join('\n') || 'reglas: bien', `· ${Math.round(lv.length)} m, duelo ${Math.round(d.s0)}-${Math.round(d.s1)}, fases ${d.fases.map(Math.round).join(' ')}, decide ${d.decide}`);
  for (const v of arg('--v', '80').split(',').map(Number)) for (const mata of [true, false]) {
    const j = mata ? juega(lv, v, true) : juega(lv, v, false, undefined, d.decide + 20); if (!j) continue; const { st } = j; console.log(`${v} m/s, ${mata ? 'a matarlo' : 'sin tocarlo'}: ${st.t.toFixed(1)} s, le quita ${quitados(lv, st)}, ${desenlace(st) > 0 ? 'cae' : 'sigue en pie'}, vida ${vida(lv, st)}, escudo ${Math.round(st.shield)} · ` + (st.duelo ?? []).map(([id, t]) => (id < 0 ? 'decide' : `${d.armas[id]!.k}@${Math.round(d.armas[id]!.s - d.s0)}`) + ` ${t.toFixed(1)}s`).join(', ')); writeFileSync(`tools/shots/out/duelo_${lv.id}_${v}_${mata ? 1 : 0}.json`, JSON.stringify(j.pasos.map((q) => (q.j ? 4 : 0) + q.dir + 1))); if (!mata) continue;
    for (const err of [0.04, 0.08, 0.12]) { let ca = 0, ma = 0, ll = 0, q = 0; const F = [0, 0, 0, 0, 0], W = new Map<number, number>(); for (let k = 0; k < N; k++) { const p = persona(lv, j.pasos, v, rng(k * 7919 + 3), err); ca += p.caidas; if (p.st.done) ll++; if (!vida(lv, p.st)) ma++; q += quitados(lv, p.st); p.fases.forEach((c, i) => { F[i]! += c; }); for (const s of p.donde) W.set(s, (W.get(s) ?? 0) + 1); } console.log(`   error ${err * 1000} ms: ${(ca / N).toFixed(2)} caídas (por fases ${F.join(' ')}), quita ${(q / N).toFixed(1)}, lo mata ${ma}/${N}, llega ${ll}/${N} · dónde ${[...W].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([s, c]) => `${s}×${c}`).join(' ')}`); } if (sinSalida.size) console.log('   ES EL MAPA, sin camino al reaparecer: ' + [...sinSalida].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([f, c]) => `${f} (×${c})`).join(' · ')); sinSalida.clear();
  } void deDuelo;
}
