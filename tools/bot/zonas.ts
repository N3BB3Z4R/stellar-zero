// Dónde mata un mapa, sobre ocho planes distintos: una cifra de un solo plan del robot baila. Un minuto por mapa.
// Uso: node tools/bot/zonas.ts <mapa> [partidas por plan, 12] [--fichero src/levels/x.ts:funcion]   (por turno: sh turno.sh cpu …)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { guarda, planGuardado } from './guardado.ts'; import { fabrica, repite, seccion } from './medidor/base.ts'; import { bucles, trozo } from './medidor/partidas.ts';
const P = [[78, 260], [80, 260], [80, 380], [82, 320], [106, 260], [108, 260], [109, 380], [110, 320]] as const;
if (!isMainThread) {
  const { q, i, n } = workerData, lv = (await fabrica(q))(), [v, w] = P[i]!, { p, far } = planGuardado(lv, v, w), r = p && repite(lv, p, v), S = Array.from({ length: n }, (_, k) => (i + 1) * 100 + k), fin = lv.length - 120, m = guarda(lv, `zonas ${v} ${w} ${S}`, () => { if (!p || !r) return { M: [], B: [] }; const M = trozo(lv, p, r, v, 0.1, 0, fin, S); return { M, B: bucles(lv, p, r, v, 0.1, M) }; });
  parentPort!.postMessage({ v, n, w, plan: !!p, fin: r ? r.st[r.st.length - 1]!.s : far, L: lv.length, m: m.M.map((a) => ({ s: Math.round(a.s), x: Math.round(a.x), c: a.causa, z: seccion(lv, a.s) })), b: m.B.map((a) => ({ s: Math.round(a.s), k: a.k })) });
} else {
  const A = process.argv.slice(2), k = A.indexOf('--fichero'), fichero = k >= 0 ? A.splice(k, 2)[1] : undefined, [id, n = '12'] = A; if (!id && !fichero) { console.log('Uso: node tools/bot/zonas.ts <mapa> [partidas por plan] [--fichero src/levels/x.ts:funcion]'); process.exit(2); }
  const J: any[] = await Promise.all(P.map((_, i) => new Promise((ok, mal) => { const w = new Worker(new URL(import.meta.url), { workerData: { q: { id, fichero }, i, n: +n } }); w.once('message', ok); w.once('error', mal); })));
  for (let [t, g] of [['80', J.filter((j) => j.v < 95)], ['110', J.filter((j) => j.v > 95)]] as [string, any[]][]) {
    const sin = g.filter((j) => !j.plan); if (sin.length) console.log(`${t}: SIN CAMINO en ${sin.length} de ${g.length} planes: ${sin.map((j) => `a ${j.v} m/s (ancho ${j.w}) se atasca en m ${Math.round(j.fin)} de ${Math.round(j.L)}`).join(', ')}`); g = g.filter((j) => j.plan); if (!g.length) continue;
    const N = g.length * +n, M = g.flatMap((j) => j.m), por = (f: (m: any) => any) => [...M.reduce((o: Map<any, any[]>, m: any) => o.set(f(m), [...(o.get(f(m)) ?? []), m]), new Map())].sort((a: any, b: any) => b[1].length - a[1].length), corto = g.filter((j) => j.fin < j.L - 200);
    console.log(`${t}: ${(M.length / N).toFixed(2)} caídas por partida (${N} partidas; por plan ${g.map((j) => (j.m.length / +n).toFixed(1)).join(' ')})${corto.length ? ` · ${corto.length} planes NO llegan a meta (m ${corto.map((j) => Math.round(j.fin)).join(', ')})` : ''}`);
    console.log('    por sección: ' + por((m) => m.z).slice(0, 8).map(([z, q]: any) => `${z} ${(q.length / N).toFixed(2)}`).join(' · '));
    console.log('    por metro: ' + por((m) => Math.floor(m.s / 40) * 40).filter(([, q]: any) => q.length / N >= 0.015).slice(0, 12).map(([s, q]: any) => `m${s}:${Math.round((q.length / N) * 100)}%(${q[0].c}, x${q.map((m: any) => m.x).sort((a: number, b: number) => a - b)[q.length >> 1]})`).join(' '));
    const B: any[] = g.flatMap((j) => j.b), partidas = (L: any[]) => Math.round((new Set(L.map((m) => m.k)).size / N) * 100); console.log(`    bucles (vuelve al control y cae 3 veces o más en los mismos 60 m): ${partidas(B)}% de las partidas` + [...B.reduce((o: Map<number, any[]>, m: any) => { const s = Math.floor(m.s / 60) * 60; return o.set(s, [...(o.get(s) ?? []), m]); }, new Map<number, any[]>())].sort((a, b) => b[1].length - a[1].length).slice(0, 8).map(([s, q]) => ` · m${s}:${partidas(q)}%`).join(''));
  }
}
