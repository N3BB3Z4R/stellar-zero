// ¿Se puede salir vivo de cada punto de control? Por arco, carril guardado y velocidad: segundos libres sin tocar nada, antes (como se guardaba) y ahora (vuelta.ts), y si el bot sale de ahí tras quedarse 1 s quieto.
// Uso: node --no-warnings tools/bot/salidas.ts [nivel,nivel]   (sin nada, los mapas acabados del viaje)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { fileURLToPath } from 'node:url'; import { resolve } from 'node:path';
import { TODOS } from '../../src/levels/index.ts'; import { listos } from '../../src/run/ruta.ts';
import { gates, type Gate } from '../../src/render/street.ts';
import { cloneState, newState, step } from '../../src/sim/sim.ts';
import { aguanta, alCruzar, vuelta } from '../../src/run/vuelta.ts';
import type { Level, State } from '../../src/sim/types.ts';
import { search } from './plan.ts';

/** Lo que guarda el juego al cruzar un arco (game.ts, `checkpoint`). */
export function guardado(lv: Level, g: Gate, x: number, v: number, t: number): State { const c = newState(lv); c.t = t; c.x = x; c.v = c.thr = v; c.shield = 25; return alCruzar(c, g); }
/** Tras `r` segundos sin tocar nada, ¿encuentra el bot por dónde seguir otros cuatro? */
export function sale(lv: Level, a: State, r: number, ritmo = 0): boolean { const c = cloneState(a), v = Math.max(a.thr, ritmo); while (!c.dead && !c.done && c.t - a.t < r) step(lv, c, { dir: 0, jump: false, thr: 0 }); return c.done || (!c.dead && !!(search(lv, cloneState(c), v, 60, 60, null) ?? search(lv, cloneState(c), v, 60, 260, null) ?? /* un rebote encadenado se le escapa al haz estrecho */ search(lv, cloneState(c), v, 60, 900, null))); }

const mio = fileURLToPath(import.meta.url); if (isMainThread && process.argv[1] && resolve(process.argv[1]) === mio) {
  const L = process.argv[2]?.split(',').map(Number) ?? listos().map((p) => p.n), res: string[] = []; let k = 0, malos = 0, total = 0, sig = 0;
  await Promise.all(Array.from({ length: 8 }, () => new Promise<void>((fin) => { const lanza = () => { if (sig >= L.length) return fin(); const li = L[sig++]!, w = new Worker(mio, { workerData: li, execArgv: ['--no-warnings'] }); w.once('message', (m) => { res[li] = m.t; malos += m.malos; total += m.total; k++; }); w.once('error', (e) => { res[li] = `${li} ERROR ${(e as Error).message}`; malos++; }); w.once('exit', lanza); }; lanza(); })));
  console.log(res.filter(Boolean).join('\n')); console.log(`salidas malas: ${malos} de ${total}`);
} else if (!isMainThread && typeof workerData === 'number') {
  const li = workerData as number, lv = TODOS[li]!(), out: string[] = []; let malos = 0, total = 0;
  for (const g of gates(lv).filter((q) => q.n)) {
    const antes: string[] = [], ahora: string[] = []; let nota = '', pd = 0, px = 0;
    for (const x of [-12, -6, 0, 6, 12]) { let a = 9, b = 9; for (const v of [50, 60, 70]) { const st = guardado(lv, g, x, v, g.s / v), n = vuelta(lv, st); total++; a = Math.min(a, aguanta(lv, st, 4)); const t = aguanta(lv, n, 4); b = Math.min(b, t); pd = Math.max(pd, st.s - n.s); px = Math.max(px, Math.abs(st.x - n.x)); const r = Math.min(1, t * 0.5), ok = sale(lv, n, r) || /* hay huecos que a 50 no se cruzan: basta con pisar */ sale(lv, n, r, 62); if (t < 1.5 || !ok) { malos++; nota += ` ${x}@${v}:${t.toFixed(1)}s${ok ? '' : ' SIN SALIDA'}`; } } antes.push(a.toFixed(1)); ahora.push(b.toFixed(1)); }
    out.push(`  arco ${g.n} en ${Math.round(g.s)}: ${antes.join(' ')}  ->  ${ahora.join(' ')}  atrás ${Math.round(pd)} m, de lado ${Math.round(px)} m${nota ? '  <<<' + nota : ''}`);
  }
  parentPort!.postMessage({ t: `${li} ${lv.id} ${lv.name}\n${out.join('\n')}`, malos, total });
}
