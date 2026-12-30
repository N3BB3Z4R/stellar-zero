// ¿Se puede seguir desde cada punto de control, salga cuando salga la nave? El reloj no se para al caerse: las piezas que van a compás están cada vez en un sitio. Reaparece en cada control a ocho horas distintas y juega hasta el siguiente.
// Uso: node tools/bot/reaparecer.ts "2 3" [--v 80] [--horas 8] [--partidas 3] [--hilos 8] [--control 5] [--todo]   → por mapa, los controles con peor hora por debajo del 60 % o sin camino
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { TODOS } from '../../src/levels/index.ts'; import { gates } from '../../src/render/street.ts'; import { alCruzar, vuelta } from '../../src/run/vuelta.ts'; import { newState } from '../../src/sim/sim.ts'; import { attempt, rng, search, via } from './plan.ts';
const A = process.argv, arg = (n: string, d: number) => { const i = A.indexOf('--' + n); return i > 0 ? +A[i + 1]! : d; };
interface Tarea { n: number; g: number }
if (!isMainThread) {
  const { v, horas, partidas } = workerData, cache = new Map<number, any>();
  parentPort!.on('message', (q: Tarea) => {
    let lv = cache.get(q.n); if (!lv) { cache.clear(); cache.set(q.n, lv = TODOS[q.n]!()); }
    const G = gates(lv).filter((g) => g.n).sort((a, b) => a.s - b.s), g = G[q.g]!, fin = Math.min(G[q.g + 1]?.s ?? 1e9, g.s + 1100, lv.length - 60) + 60, st = newState(lv); st.s = g.s; st.x = (g.x0 + g.x1) / 2; st.y = g.y; st.v = st.thr = 70; st.fuel = 80; st.t = g.s / 75 + 2;
    const cp = alCruzar(st, g, lv.perfil ? 95 : 75), P: number[] = [], donde: number[] = [], mueve = lv.blocks.some((b: any) => b.motion && b.s1 > g.s && b.s0 < fin) || lv.blades.some((b: any) => b.s > g.s && b.s < fin) || [...(lv.oleadas ?? []), ...(lv.mareas ?? []), ...(lv.olas ?? []), ...(lv.gravedad ?? []), ...(lv.cubiertas ?? [])].some((a: any) => (a.s0 ?? 0) < fin && (a.s1 ?? 0) > g.s), n = mueve ? horas : 2;
    // las horas, repartidas por el compás más largo que haya en el tramo
    const largo = Math.max(4, ...lv.blocks.filter((b: any) => b.motion && b.s1 > g.s && b.s0 < fin).map((b: any) => (b.motion.beats * 60) / lv.bpm), ...(lv.olas ?? []).filter((o: any) => o.s1 > g.s && o.s0 < fin).map((o: any) => (o.pulsos * 60) / lv.bpm)); let sin = 0, lejos = 0;
    for (let k = 0; k < n; k++) {
      const sale = vuelta(lv, cp, cp.t + (k * largo) / n); lejos = Math.max(lejos, g.s - sale.s); via.fin = fin; let far = 0;
      const T0 = Math.ceil(15 * ((fin - sale.s) / 42 + 5)), p = search(lv, sale, v, T0, 220, null) ?? search(lv, sale, v, T0, 1500, null, (s) => { far = s; }); /* con 220 se le escapa alguna salida que con 1500 encuentra */ if (!p) { sin++; P.push(0); donde.push(Math.round(far)); continue; }
      let bien = 0; for (let i = 0; i < partidas; i++) { let s = 0; const e = attempt(lv, p, v, 0.1, rng(k * 97 + i * 13 + q.g), (o) => { if (o.mode !== 1) s = o.s; }, sale); if (e.dead) donde.push(Math.round(s)); else bien++; } P.push(bien / partidas);
    }
    parentPort!.postMessage({ ...q, id: lv.id, s: Math.round(g.s), P, sin, donde, lejos: Math.round(lejos), mueve });
  });
} else {
  const niveles = (A[2] ?? '2 3').split(' ').map(Number), v = arg('v', 80), t0 = Date.now(), T: Tarea[] = [], R: any[] = []; for (const n of niveles) { const lv = TODOS[n]!(); gates(lv).filter((g) => g.n).forEach((_, g) => { if (!arg('control', 0) || arg('control', 0) === g + 1) T.push({ n, g }); }); }
  // cada mapa se cuenta en cuanto acaba: una tanda larga se puede ir leyendo
  let malos = 0; const quedan = new Map(niveles.map((n) => [n, T.filter((q) => q.n === n).length]));
  const pinta = (n: number) => { const L = R.filter((r) => r?.n === n).sort((a, b) => a.g - b.g); if (!L.length) return; const med = L.flatMap((r) => r.P), flojos = L.filter((r) => A.includes('--todo') || r.sin || r.P.reduce((a: number, b: number) => a + b, 0) / r.P.length < 0.6 || r.P.filter((q: number) => q === 0).length > r.P.length / 4); malos += flojos.length;
    console.log(`${n} ${L[0].id}: ${Math.round((med.reduce((a, b) => a + b, 0) / med.length) * 100)}% de tramos pasados a la primera con el pulso a ±0,1 s (${L.length} controles)`); for (const r of flojos) { const m = new Map<number, number>(); for (const s of r.donde) { const q = Math.floor(s / 40) * 40; m.set(q, (m.get(q) ?? 0) + 1); } console.log(`   control ${r.g + 1}, m ${r.s}: por hora ${r.P.map((q: number) => Math.round(q * 100)).join(' ')}${r.sin ? ` · SIN CAMINO en ${r.sin} de ${r.P.length}` : ''} · cae en ${[...m].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([s, k]) => `${s}×${k}`).join(' ')}`); } };
  const total = T.length; await new Promise<void>((ok) => { for (let i = 0; i < Math.min(arg('hilos', 8), total); i++) { const w = new Worker(new URL(import.meta.url), { workerData: { v, horas: arg('horas', 8), partidas: arg('partidas', 3) } }), da = () => { const q = T.shift(); if (q) w.postMessage(q); else void w.terminate(); }; w.on('message', (r) => { R.push(r); const q = quedan.get(r.n)! - 1; quedan.set(r.n, q); if (!q) pinta(r.n); if (R.length === total) ok(); da(); }); w.on('error', (e: any) => { console.log('hilo:', e.message); R.push(null); if (R.length === total) ok(); }); da(); } });
  console.log(`${malos} controles flojos · ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(0);
}
