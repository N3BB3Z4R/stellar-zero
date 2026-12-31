// Un mapa entero en Móvil, muestra a muestra: triángulos y dibujos de todas las pasadas sumadas, y quién gasta en los peores sitios. Los siete puntos de referencia no bastan: hay tramos con el doble.
// node tools/shots/barrido.ts "0 42" [puerto] [cada cuántos metros] [peores sitios que se detallan]
import { chromium } from 'playwright-core';
const [, , ls = '0', port = '5180', cada = '150', peores = '2'] = process.argv, q = process.env.Q ?? '4';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const lv of ls.split(' ')) {
  const cx = await b.newContext({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2.625, hasTouch: true, isMobile: true }), p = await cx.newPage(); p.on('pageerror', (e) => console.log('EXC', e.message.slice(0, 300)));
  try {
    await p.goto(`http://localhost:${port}/?q=${q}&nivel=${lv}&auto=80`); await p.waitForFunction(() => (window as any).__ready && (window as any).__ec?.mode === 'run', undefined, { timeout: 120000, polling: 100 });
    console.log(await p.evaluate(async ([lv, cada, peores]) => {
      const g = (window as any).__ec, R = g.renderer, B = R.backend, d0 = B.draw, rd = g.pipe.render; R.setAnimationLoop(null); R.frameAutoUpdate = false; { const f0 = g.frame.bind(g); g.frame = (d: number) => { R.updateFrame(); return f0(d); }; } /* three pinta la sombra una vez por número de fotograma, y ese número solo avanza con la pantalla: sin esto se cuentan sombras de menos */ type F = { s: number; t: number; d: number; ms: number; G: Map<string, [number, number]> }; let f: F | null = null; const L: F[] = [];
      B.draw = function (ro: any, i: any) { if (f) { const D = ro.getDrawParameters(); if (D) { const o = ro.object, t = ro.getIndirect?.() ? 0 : (D.vertexCount / 3) * D.instanceCount; f.t += t; f.d++; let a = o; while (a && !a.name && !a.userData.pieza) a = a.parent; const m = ro.material, k = `${m.isShadowPassMaterial ? 'S' : ro.context.width === 416 ? 'R' : 'E'} ${(a?.userData.pieza ?? a?.name ?? '').slice(0, 24)} [${(m.isShadowPassMaterial ? '' : m.name || m.type).slice(0, 26)}]${o.isInstancedMesh ? '×n' : ''}`, e = f.G.get(k) ?? f.G.set(k, [0, 0]).get(k)!; e[0]++; e[1] += t; } } return d0.call(B, ro, i); };
      const fin = performance.now() + 100000, fondo = g.lv.length - 60; let sig = 60, s1 = -1, n1 = 0;
      while (g.st.s < fondo && g.mode !== 'done' && performance.now() < fin) {
        g.pipe.render = () => {}; while (g.st.s < sig && g.mode !== 'done' && performance.now() < fin) { g.frame(1 / 45); if (g.st.s === s1) { if (++n1 > 4000) break; } else { s1 = g.st.s; n1 = 0; } } g.pipe.render = rd; for (let i = 0; i < 3; i++) { g.frame(1 / 60); await new Promise((r) => setTimeout(r)); }
        const N = 3; f = { s: Math.round(g.st.s), t: 0, d: 0, ms: 0, G: new Map() }; const t0 = performance.now(); for (let i = 0; i < N; i++) g.frame(1 / 60); f.ms = (performance.now() - t0) / N; f.t /= N; f.d /= N; for (const e of f.G.values()) { e[0] /= N; e[1] /= N; } L.push(f); f = null; sig = g.st.s + cada!; await new Promise((r) => setTimeout(r)); }
      const med = (k: 't' | 'd' | 'ms', x: number) => [...L].map((a) => a[k]).sort((a, c) => a - c)[Math.min(L.length - 1, Math.floor(L.length * x))]!, ka = (x: number) => (x / 1000).toFixed(0) + 'k';
      return `== ${lv}: ${L.length} muestras · triángulos ${ka(med('t', 0.5))} mediana, ${ka(med('t', 0.9))} p90, ${ka(med('t', 1))} máx · dibujos ${med('d', 0.5).toFixed(0)}, ${med('d', 0.9).toFixed(0)}, ${med('d', 1).toFixed(0)} · ms ${med('ms', 0.5).toFixed(1)}, ${med('ms', 0.9).toFixed(1)}\n   ` + L.map((a) => `${a.s}:${ka(a.t)}/${a.d.toFixed(0)}`).join(' ') + '\n' + [...new Set([[...L].sort((a, c) => c.d - a.d), [...L].sort((a, c) => c.t - a.t)].flatMap((l) => l.slice(0, peores)))].map((a) => ` · m ${a.s} (${ka(a.t)}, ${a.d.toFixed(0)}): ` + [...a.G].sort((x, y) => y[1][0] * 6000 + y[1][1] - x[1][0] * 6000 - x[1][1]).slice(0, 22).map(([k, e]) => `${k} ${e[0].toFixed(1)}d ${ka(e[1])}`).join(' ; ')).join('\n');
    }, [+lv, +cada, +peores] as const));
  } catch (e: any) { console.log(lv, 'FALLO', String(e.message).slice(0, 300)); } await cx.close();
}
await b.close();
