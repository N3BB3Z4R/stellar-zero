// ¿Da un tirón volver a la pista? Cruza un control, cae y mide lo que cuesta buscar la salida: a trozos durante la caída, y lo que queda para el final.
// Uso: node tools/shots/regreso.ts "42:5 31:8" [--port 5180]   (nivel:control)
import { chromium } from 'playwright-core';
const A = process.argv, i0 = A.indexOf('--port'), port = i0 > 0 ? A[i0 + 1]! : (process.env.PUERTO ?? '5180'), L = (A[2] ?? '42:5').split(' ').map((q) => q.split(':').map(Number) as [number, number]);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 480, height: 270 } }), seen = new Set<string>();
p.on('console', (m) => { if (m.type() === 'error') seen.add(m.text().slice(0, 300)); }); p.on('pageerror', (e) => seen.add('[excepción] ' + e.message + (e.stack ?? '').slice(0, 300)));
let primero = true, mal = 0; await p.goto(`http://localhost:${port}/?q=0&nivel=${L[0]![0]}&auto=62`);
for (const [n, c] of L) {
  if (!primero) await p.evaluate(async (k) => { const g = (window as any).__ec; g.st.s = 300; Object.assign(g.prev, g.st); await g.play(k); }, n);
  const ok = await p.waitForFunction((k) => { const g = (window as any).__ec; return (window as any).__ready && g?.mode === 'run' && g.levelIndex === k && !g.espera; }, n, { timeout: 240000, polling: 200 }).then(() => true, () => false); if (!ok) { console.log(`${n}: no arrancó`); mal++; break; } primero = false;
  const r = await p.evaluate(async (c) => {
    const g = (window as any).__ec, raf = () => new Promise<number>((q) => requestAnimationFrame(q)), a = g.env.arches.find((q: any) => q.n === c), sale: any[] = []; g.store.settings.checkpoints = true; g.store.settings.vidas = false;
    const R = g.regresa.bind(g); let T: number[] = []; g.regresa = (t: number, ms: number) => { const t0 = performance.now(), q = R(t, ms); T.push(performance.now() - t0); return q; };
    for (let k = 0; k < 4; k++) {
      let q = 0; g.pilot = (st: any) => { if (q++ === 0) { st.dead = 0; st.s = a.s - 6; st.v = st.thr = 60; st.y = a.y; st.x = (a.x0 + a.x1) / 2; st.vy = 0; st.mode = 0; } st.fuel = 80; st.shield = 100; return { dir: 0, jump: false, thr: 0 }; };
      for (let i = 0; i < 200 && !(g.cp && Math.abs(g.cp.s - a.s) < 1); i++) await raf(); if (!g.cp) return { sale, por: 'no cruza el arco' };
      T = []; g.st.dead = 2; const f: number[] = []; let u = performance.now(), vio = false; for (let i = 0; i < 260; i++) { await raf(); const h = performance.now(); f.push(h - u); u = h; if (g.mode === 'dead') vio = true; else if (vio) break; } for (let i = 0; i < 3; i++) { await raf(); const h = performance.now(); f.push(h - u); u = h; }
      sale.push({ trozos: T.length - 1, durante: +T.slice(0, -1).reduce((x, y) => x + y, 0).toFixed(1), final: +(T.at(-1) ?? -1).toFixed(1), fotograma: +Math.max(...f).toFixed(1), s: Math.round(g.st.s), v: Math.round(g.st.v) });
    } g.regresa = R; return { id: g.lv.id, sale, por: '' };
  }, c); console.log(`${n} control ${c}: ${r.por || r.sale.map((q: any) => `${q.trozos} trozos ${q.durante} ms, al final ${q.final} ms, peor fotograma ${q.fotograma} (sale en ${q.s} a ${q.v})`).join(' | ')}`);
}
console.log([...seen].slice(0, 5).join('\n') || 'consola limpia'); await b.close(); process.exit(mal ? 1 : 0);
