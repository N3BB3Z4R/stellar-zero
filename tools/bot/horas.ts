// ¿Se puede pasar cada tramo con piezas que se mueven a cualquier hora del compás? De losa firme a losa firme, llegando rodando a varias velocidades y con ocho horas distintas del reloj. Si desde la losa de al lado no hay camino, se prueba llegando a la misma hora desde 180, 360 y 600 m antes: quien viene lanzado ve la pieza y se ajusta.
// Uso: node tools/bot/horas.ts "2 3" [--v 60,80,105] [--horas 8] [--hilos 10] [--todo]   → tramos con alguna hora sin camino: NO por cada hora que no lo tiene
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { TODOS } from '../../src/levels/index.ts'; import { newState, topAt } from '../../src/sim/sim.ts'; import { search, via } from './plan.ts'; import type { Block, Level } from '../../src/sim/types.ts';
const A = process.argv, arg = (n: string, d: string) => { const i = A.indexOf('--' + n); return i > 0 ? A[i + 1]! : d; }, horas = +arg('horas', '8'), V = arg('v', '60,80,105').split(',').map(Number);
/** De dónde a dónde: la última losa firme antes de lo que se mueve y el final de la primera firme de después. */
interface Paso { a: Block; lejos: Block[]; m0: number; m1: number; fin: number; largo: number }
function pasos(lv: Level): Paso[] {
  const ruta = (b: Block) => !b.atajo && b.rama === undefined && !b.hoja, firmes = lv.blocks.filter((b) => b.role === 'floor' && ruta(b) && !b.motion && !b.trigger && b.surf !== 'resonante' && b.surf !== 'brasa' && b.s1 - b.s0 > 30 && b.x1 - b.x0 > 5).sort((p, q) => p.s0 - q.s0), mueve = lv.blocks.filter((b) => b.motion && ruta(b)).sort((p, q) => p.s0 - q.s0), out: Omit<Paso, 'lejos'>[] = [];
  for (const m of mueve) { const u = out[out.length - 1]; if (u && m.s0 < u.m1 + 25) { u.m1 = Math.max(u.m1, m.s1); u.largo = Math.max(u.largo, (m.motion!.beats * 60) / lv.bpm); u.fin = firmes.find((b) => b.s0 > u.m1 - 20)?.s1 ?? u.m1 + 80; continue; } const a = firmes.findLast((b) => b.s0 < m.s0 - 25); if (!a) continue; const b = firmes.find((q) => q.s0 > m.s1 - 20 && q !== a); out.push({ a, m0: m.s0, m1: m.s1, fin: b?.s1 ?? m.s1 + 80, largo: Math.max(2, (m.motion!.beats * 60) / lv.bpm) }); }
  // las mareas se tragan la pista a compás: también son suelo que está o no está
  for (const q of lv.mareas ?? []) { const a = firmes.findLast((b) => b.s0 < q.s0 - 25), o = (lv.olas ?? []).filter((w) => w.s0 < q.s1 && w.s1 > q.s0); if (a) out.push({ a, m0: q.s0, m1: q.s1, fin: q.s1 + 80, largo: Math.max(2, ...o.map((w) => (w.pulsos * 60) / lv.bpm)) }); }
  return out.map((q) => ({ ...q, lejos: [180, 360, 600].map((d) => firmes.findLast((b) => b.s0 < q.m0 - d - 20 && b.s1 > q.m0 - d - 160)).filter((b, i, L): b is Block => !!b && b !== q.a && L.indexOf(b) === i), fin: Math.min(lv.length - 30, Math.max(q.m1 + 40, Math.min(q.fin, q.m1 + 160))) }));
}
if (!isMainThread) {
  let n0 = -1, lv: Level, L: Paso[] = [];
  parentPort!.on('message', ({ n, i, v }: { n: number; i: number; v: number }) => {
    if (n !== n0) { lv = TODOS[n]!(); L = pasos(lv); n0 = n; } const q = L[i]!, s0 = Math.max(q.a.s0 + 3, Math.min(q.a.s1 - 12, q.m0 - 30) - v * 1.3), r: string[] = [];
    const prueba = (a: Block, s0: number, hora: number): number => { let far = 0; for (const x of [0, -8, 8]) { const st = newState(lv); st.s = s0; st.x = Math.max(a.x0 + 3, Math.min(a.x1 - 3, x)); st.y = topAt(a, s0); st.v = st.thr = v; st.fuel = 80; st.t = hora; via.fin = q.fin; if (search(lv, st, v, Math.ceil(15 * ((q.fin - s0) / (v * 0.75) + 3)), 160, null, (s) => { far = Math.max(far, s); })) return -1; } return far; };
    for (let k = 0; k < horas; k++) { const h = s0 / 75 + (k * q.largo) / horas; let far = prueba(q.a, s0, h); for (const a of q.lejos) { if (far < 0) break; const s = Math.max(a.s0 + 3, Math.min(a.s1 - 12, s0 - 150)), f = prueba(a, s, h - (s0 - s) / v + 4 * q.largo); far = f < 0 ? f : Math.max(far, f); } r.push(far < 0 ? '·' : 'NO@' + Math.round(far)); }
    parentPort!.postMessage({ n, i, v, r, m0: Math.round(q.m0), m1: Math.round(q.m1), id: lv.id });
  });
} else {
  const niveles = (A[2] ?? '2 3').split(' ').map(Number), T: any[] = niveles.flatMap((n) => pasos(TODOS[n]!()).flatMap((_, i) => V.map((v) => ({ n, i, v })))), tot = T.length, R: any[] = [], t0 = Date.now();
  if (tot) await new Promise<void>((ok) => { for (let i = 0; i < Math.min(+arg('hilos', '10'), tot); i++) { const w = new Worker(new URL(import.meta.url), { argv: A.slice(2) }), da = () => { const q = T.shift(); if (q) w.postMessage(q); else void w.terminate(); }; w.on('message', (r) => { R.push(r); if (R.length === tot) ok(); da(); }); w.on('error', (e: any) => { console.log('hilo:', e.message); R.push(null); if (R.length === tot) ok(); }); da(); } });
  let malos = 0; for (const n of niveles) { const L = R.filter((r) => r?.n === n).sort((a, b) => a.i - b.i || a.v - b.v); if (!L.length) { console.log(`${n}: nada que vaya a compás`); continue; } const no = L.filter((r) => r.r.some((q: string) => q !== '·')); malos += no.length; console.log(`${n} ${L[0].id}: ${L.length / V.length} tramos a compás, ${no.length} de ${L.length} con alguna hora sin camino`); for (const r of A.includes('--todo') ? L : no) console.log(`   ${r.m0}-${r.m1} a ${r.v}: ${r.r.join(' ')}`); }
  console.log(`${malos} pasos con horas imposibles, de ${tot} · ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(0);
}
