// Fotogramas del robot jugando, con enemigos, en varios mapas de una sentada; y, con `--fuerza k`, una explosión puesta a propósito delante de la nave para ver cuánto tapa.
// Uso: node tools/shots/estallido.ts "0:943,2349 27:1060" --port 5322 --tag antes [--v 80] [--fuerza 1.2 --delante 55 --x 0]   → out/e<tag>_<nivel>_<metro>[_ms].jpg
import { writeFileSync } from 'node:fs'; import { chromium } from 'playwright-core';
const A = process.argv, arg = (n: string, d: string) => { const i = A.indexOf('--' + n); return i > 0 ? A[i + 1]! : d; }, plan = A[2]!.split(' ').map((q) => { const [n, m] = q.split(':'); return [+n!, m!.split(',').map(Number)] as const; }), F = +arg('fuerza', '0'), tag = arg('tag', '');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), E = new Set<string>(); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') E.add(m.text().slice(0, 300)); }); p.on('pageerror', (e) => E.add('[excepción] ' + e.message + (e.stack ?? '').slice(0, 300)));
for (const [nv, ms] of plan) {
  await p.goto(`http://localhost:${arg('port', '5322')}/?q=2&nivel=${nv}&auto=${arg('v', '80')}&desde=${Math.max(0, ms[0]! - 260)}${arg('mas', '')}`); await p.waitForFunction(() => (window as any).__ec?.mode === 'run', undefined, { timeout: 90000, polling: 100 });
  const r = await p.evaluate(async ([ms, F, del, lado]) => {
    const g = (window as any).__ec, L: [string, string, string][] = [], foto = (n: string) => new Promise<void>((ya) => { g.trasPintar = (q: HTMLCanvasElement) => { const c = document.createElement('canvas'); c.width = 960; c.height = 540; c.getContext('2d')!.drawImage(q, 0, 0, 960, 540); L.push([n, c.toDataURL('image/jpeg', 0.85), `m ${g.st.s.toFixed(0)} y ${g.st.y.toFixed(1)} v ${g.st.v.toFixed(0)} modo ${g.st.mode} escudo ${g.st.shield}`]); ya(); }; setTimeout(ya, 3000); });
    for (const m of ms as number[]) { const t0 = performance.now(); while (g.st.s < m && performance.now() - t0 < 40000) await new Promise(requestAnimationFrame);
      if (!F) { await foto(`${m}`); continue; }
      const o = new Float64Array(12), s = g.st.s + (del as number); g.cu.at(s, lado, (g.env?.hy?.(s) ?? g.st.y) + 1.5, o, true); const V = g.ship.root.position.constructor; g.raiders.boom(new V(o[0], o[1], o[2]), F); let u = performance.now(); for (const ms of [90, 300, 600, 1000]) { while (performance.now() - u < ms) await new Promise(requestAnimationFrame); await foto(`${m}_${ms}`); } }
    return L;
  }, [ms, F, +arg('delante', '55'), +arg('x', '0')] as any);
  for (const [n, u, t] of r as any) { writeFileSync(new URL(`./out/e${tag}_${nv}_${n}.jpg`, import.meta.url), Buffer.from(u.split(',')[1]!, 'base64')); console.log(nv, n, t); }
}
console.log([...E].slice(0, 6).join('\n') || 'consola limpia'); await b.close();
