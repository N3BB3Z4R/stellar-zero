// Las dos rutas de La Huida enteras, sin navegador: el robot corre cada mapa y entre uno y otro se coge una mejora como en el taller. Dice si llega al final, cuánto dura y cómo suben la presión y el aguante.
// Uso: node --no-warnings tools/bot/viajes.ts [semillas de la rápida, 12]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
import { TODOS } from '../../src/levels/index.ts'; import { parada } from '../../src/levels/viaje.ts';
import { acoso, cartasDe, dureza, type Equipo, maximo, MODS, tiradas } from '../../src/run/mods.ts'; import { minutos, rutaCorta, rutaLarga } from '../../src/run/ruta.ts';
import { attempt, planLevel, rng } from './plan.ts';

if (!isMainThread) { const n = workerData as number, lv = TODOS[n]!(); let t = 0, va = 0; for (const v of [62, 56, 68]) { const q = planLevel(lv, v); if (!q) continue; for (let k = 0; k < 6 && !t; k++) { va++; const st = attempt(lv, q, v, k < 5 ? 0.02 : 0, rng(31 * n + k)); if (st.done) t = st.t; } if (t) break; } parentPort!.postMessage({ t, va }); }
else {
  const N = +(process.argv[2] ?? 12), dado = (s: number) => { let z = s >>> 0; return () => { z = (z + 0x6d2b79f5) >>> 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; }; };
  const rutas = [...Array.from({ length: N }, (_, i) => ({ larga: false, l: rutaCorta(dado(1000 + i * 77)) })), { larga: true, l: rutaLarga() }], faltan = [...new Set(rutas.flatMap((r) => r.l))], T = new Map<number, { t: number; va: number }>(); let i = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (i < faltan.length) { const n = faltan[i++]!; T.set(n, await new Promise((ok) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: n, execArgv: ['--no-warnings'] }); w.once('message', ok); w.once('error', (e: Error) => { console.log(n, e.message); ok({ t: 0, va: 0 }); }); })); } }));
  let mal = 0;
  for (const { larga, l } of rutas) {
    const r = dado(l[0]! + l.length * 31 + l[3]!), e: Equipo = {}; let hechos = 0, t = 0, sin = 0;
    for (const [k, n] of l.entries()) { const m = T.get(n)!; if (!m.t) break; hechos++; t += m.t; if (k < l.length - 1) { const c = cartasDe(e, r, [], MODS); if (!c.length) sin++; else { const id = c[Math.floor(r() * c.length)]!; e[id] = Math.min(maximo(id), (e[id] ?? 0) + 1); } } }
    const p = (k: number) => k / (l.length - 1); if (hechos < l.length || sin) mal++;
    console.log(`${larga ? 'viaje ' : 'rápida'} ${hechos}/${l.length}${hechos < l.length ? ' MAL en ' + parada(l[hechos]!)!.id : ''}  corriendo ${(t / 60).toFixed(1)} min (se anuncian ${minutos(l.length)})  mejoras ${Object.values(e).reduce((a, b) => a + (b ?? 0), 0)}${sin ? `, ${sin} talleres vacíos` : ''}  cambios de cartas ${tiradas(l.length)}  ${larga ? '' : l.map((n) => parada(n)!.id).join(' ')}`);
    if (larga) for (const k of [0, 5, 10, 15, l.length - 1]) console.log(`   mapa ${String(k + 1).padStart(2)} ${parada(l[k]!)!.id.padEnd(5)} presión ${acoso(p(k), 0, true).toFixed(1)} (con 21: ${acoso(Math.min(1, k / 20), 0, true).toFixed(1)})  aguante ${dureza(p(k), true).toFixed(2)} (con 21: ${dureza(Math.min(1, k / 20), true).toFixed(2)})`);
  }
  console.log(mal ? `${mal} rutas mal` : 'todas llegan al final'); process.exit(mal ? 1 : 0);
}
