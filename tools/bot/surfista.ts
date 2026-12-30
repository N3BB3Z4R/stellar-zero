// Cómo le va a gente corriente en un mapa con cráteres, en segundos en vez de minutos: alguien que surfea la pared a la altura que se atreve, ve la curva tarde, salta cerca del borde y en el aire apunta al suelo que viene. Al caer sigue desde el último control, como en el juego.
// Uso: node tools/bot/surfista.ts [--v 80,95,110] [--n 200] [--alto 0.5,0.85: entre qué alturas de pared va] [--ver semilla]. No sustituye al robot: solo dice dónde se cae la gente.
import { newState, step, topAt } from '../../src/sim/sim.ts'; import { sube } from '../../src/sim/crater.ts'; import { vuelta } from '../../src/run/vuelta.ts'; const MAPA = (await (process.argv.includes('--mapa') ? import('../../src/levels/nuevos/' + process.argv[process.argv.indexOf('--mapa') + 1] + '.ts').then((m) => m.default) : import('../../src/levels/prueba-luna.ts').then((m) => m.lunaPrueba))) as () => import('../../src/sim/types.ts').Level; import { rng } from './plan.ts';
import type { Block, Input, State } from '../../src/sim/types.ts';
const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1]! : d; }, lv = MAPA(), F = lv.blocks.filter((b) => b.role === 'floor'), R = lv.blocks.filter((b) => b.role === 'rock' || b.role === 'wall'), [a0, a1] = arg('--alto', '0.5,0.85').split(',').map(Number) as [number, number], ver = arg('--ver', '');
const donde = (s: number) => { const q = [...lv.sections].reverse().find((z) => z.s <= s); return `${q?.name} +${Math.round((s - (q?.s ?? 0)) / 60) * 60}`; };
const elige = (L: Block[], x: number) => L.sort((p, q) => Math.max(p.x0 - x, x - p.x1, 0) - Math.max(q.x0 - x, x - q.x1, 0) || Math.abs(p.x0 + p.x1 - 2 * x) - Math.abs(q.x0 + q.x1 - 2 * x))[0];
/** Una partida. Devuelve segundos, caídas y dónde. */
function juega(v: number, r: () => number, cuenta = false) {
  let st = newState(lv), alto = a0 + r() * (a1 - a0), t = 0, cp = 0, salta = 0; const m: string[] = [], inp: Input = { dir: 0, jump: false, thr: 0 }; let piensa = 0, dir = 0; const G = lv.controles ?? []; st.thr = v;
  for (let k = 0; k < 120 * 400 && !st.done; k++) {
    if (st.dead) {
      if (cuenta) console.log(`  cae en ${donde(st.s)} (m ${Math.round(st.s)}, x ${st.x.toFixed(0)}, y ${st.y.toFixed(0)}, ${st.v.toFixed(0)} m/s, ${['', 'choque', 'caída', 'sin combustible'][st.dead]})`); m.push(donde(st.s) + (st.dead === 1 ? ' choque' : st.dead === 3 ? ' combustible' : '')); if (m.length > 25) break;
      for (const g of G) if (g <= st.s) cp = g; const c = newState(lv), f = elige(F.filter((b) => b.s0 <= cp && b.s1 > cp), 0); c.s = Math.max(4, cp); c.x = f ? (f.x0 + f.x1) / 2 : 0; c.y = f ? topAt(f, c.s) : 0; c.v = 60; c.marks = []; st = vuelta(lv, c, st.t); st.fuel = 60; st.thr = 60; alto = Math.max(a0 * 0.8, alto - 0.08); salta = 0; piensa = 0; dir = 0;
    }
    if (--piensa <= 0) { // mira seis veces por segundo, más o menos
      piensa = 14 + Math.floor(r() * 14); const aqui = F.filter((b) => st.s >= b.s0 && st.s <= b.s1), b = st.mode === 1 ? undefined : lv.blocks[st.ground] ?? elige(aqui, st.x), q = b?.crater === undefined ? null : lv.crateres![b.crater]!; let meta = st.x;
      if (q && st.s < q.s1) { const ky = lv.perfil!.ky[Math.round((q.s0 + q.s1) / 8)]!, l = Math.abs(ky) > 1e-4 ? -Math.sign(ky) : Math.sign(st.x - q.cx) || 1, roca = R.find((o) => o.s0 > st.s && o.s0 < st.s + st.v * 2.2 && o.x0 < q.cx + q.W && o.x1 > q.cx - q.W), T = st.s > q.s0 + 40 ? alto : 0.15; meta = roca ? (() => { const izq = roca.x0 - 7, der = roca.x1 + 7, vale = (x: number) => aqui.some((z) => x > z.x0 + 3 && x < z.x1 - 3); return vale(izq) && (!vale(der) || Math.abs(izq - st.x) < Math.abs(der - st.x)) ? izq : der; })() : q.cx + l * (q.f + (q.W - q.f) * T); void sube; }
      else { const tv = st.mode === 1 ? (st.vy + Math.sqrt(Math.max(0, st.vy ** 2 + 2 * lv.g * Math.max(0, st.y - lv.killY[Math.floor(st.s / 16)]! - 16)))) / lv.g : 1.2, cae = st.s + st.v * tv, d = elige(F.filter((z) => z.s1 > cae && z.s0 < cae + 60), st.x) ?? b; if (d) meta = Math.min(d.x1 - Math.min(9, (d.x1 - d.x0) / 2), Math.max(d.x0 + Math.min(9, (d.x1 - d.x0) / 2), st.x)); }
      const e = meta - st.x - (st.vaiven ?? 0) * 0.25; dir = Math.abs(e) < 2 ? 0 : Math.sign(e);
    }
    const g = lv.blocks[st.ground]; if (st.mode !== 1 && g && g.crater === undefined && !salta && g.s1 - st.s < st.v * 0.3 && !F.some((z) => z !== g && Math.abs(z.s0 - g.s1) < 1 && z.x0 < st.x && z.x1 > st.x)) salta = st.t + 0.05 + r() * 0.2;
    inp.jump = !!salta && st.t >= salta && st.t < salta + 0.35; if (salta && st.t > salta + 0.5) salta = 0; inp.dir = dir as Input['dir']; inp.thr = Math.abs(v - st.thr) < 0.3 ? 0 : Math.sign(v - st.thr); step(lv, st, inp); t = st.t;
  }
  return { t, m, done: st.done, fuel: st.fuel, cel: st.cells.length };
}
if (ver) { for (const v of arg('--v', '110').split(',').map(Number)) { const q = juega(v, rng(+ver * 7919), true); console.log(v, q.t.toFixed(1), 's', q.done ? 'llega' : 'NO llega'); } process.exit(0); }
for (const v of arg('--v', '80,95,110').split(',').map(Number)) { const n = +arg('--n', '200'), J = Array.from({ length: n }, (_, k) => juega(v, rng(k * 7919 + 3))), M = J.flatMap((j) => j.m), c = new Map<string, number>(); for (const x of M) c.set(x, (c.get(x) ?? 0) + 1);
  const L = J.filter((j) => !j.m.length); console.log(`${v} m/s: ${(M.length / n).toFixed(2)} caídas por partida, ${L.length}/${n} sin caerse${L.length ? ` en ${(L.reduce((t, j) => t + j.t, 0) / L.length).toFixed(1)} s` : ''}, media ${(J.reduce((t, j) => t + j.t, 0) / n).toFixed(1)} s, celdas ${(J.reduce((t, j) => t + j.cel, 0) / n).toFixed(1)}, sin llegar ${J.filter((j) => !j.done).length}\n    ` + [...c].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, x]) => `${(x / n).toFixed(2)} ${k}`).join(' · ')); }
void (0 as unknown as State);
