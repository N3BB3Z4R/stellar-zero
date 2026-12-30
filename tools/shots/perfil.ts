// En qué se va el tiempo cuando la página se para al cargar un mapa desde el menú. Uso: PUERTO=5180 node tools/shots/perfil.ts "2 4 13" [ms mínimos del bloque]
// Por mapa, los bloques seguidos sin soltar el hilo: cuánto duran y, dentro, las funciones que se lo llevan (contando lo que llaman). Con 5180 salen los nombres del código.
import { chromium } from 'playwright-core';
const NIV = (process.argv[2] ?? '2 4 13').split(' ').map(Number), MIN = +(process.argv[3] ?? 40), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://localhost:${process.env.PUERTO ?? 5180}/?q=2&lang=es`); await p.waitForFunction(() => (window as any).__ec?.mode === 'menu' && (window as any).__ready, undefined, { timeout: 90000 }); await p.evaluate(() => (window as any).__ec.ui.showLevelSelect());
const c = await p.context().newCDPSession(p); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 1000 });
for (const i of NIV) {
  await c.send('Profiler.start'); await p.evaluate((k) => (window as any).__ec.preview(k), i); const ok = await p.waitForFunction((k) => (window as any).__ec.listo === k, i, { timeout: 60000 }).then(() => true, () => false); const { profile: P } = await c.send('Profiler.stop');
  const N = new Map(P.nodes.map((n) => [n.id, n])), pa = new Map<number, number>(); for (const n of P.nodes) for (const h of n.children ?? []) pa.set(h, n.id);
  const nom = (id: number) => { const f = N.get(id)!.callFrame; return `${f.functionName || 'anónima'} ${f.url.split('/').pop()?.split('?')[0]}:${f.lineNumber + 1}`; }, libre = (id: number) => /^\((idle|program|root)\)/.test(N.get(id)!.callFrame.functionName);
  type B = { t0: number; ms: number; f: Map<string, number> }; const L: B[] = []; let t = P.startTime, B: B | null = null, hueco = 0;
  P.samples!.forEach((id, k) => { const d = P.timeDeltas![k]!; t += d; const ms = d / 1000; if (libre(id)) { hueco += ms; if (hueco > 2 && B) { L.push(B); B = null; } return; } hueco = 0; B ??= { t0: (t - P.startTime) / 1000, ms: 0, f: new Map() }; B.ms += ms; const vis = new Set<string>(); for (let q: number | undefined = id; q !== undefined; q = pa.get(q)) { if (N.get(q)!.callFrame.functionName.startsWith('(')) continue; vis.add(nom(q)); } for (const x of vis) B.f.set(x, (B.f.get(x) ?? 0) + ms); }); if (B) L.push(B);
  const G = L.filter((x) => x.ms >= MIN).sort((x, y) => y.ms - x.ms); console.log(`\n— mapa ${i}${ok ? '' : ' (no acabó)'} · ${G.length} bloques de más de ${MIN} ms`);
  for (const x of G.slice(0, 7)) { console.log(`  ${Math.round(x.ms)} ms a los ${(x.t0 / 1000).toFixed(1)} s`); for (const [f, ms] of [...x.f].filter(([, ms]) => ms > Math.max(8, x.ms * 0.07)).sort((a, z) => z[1] - a[1]).slice(0, 22)) console.log(`      ${String(Math.round(ms)).padStart(5)}  ${f}`); }
}
await b.close();
