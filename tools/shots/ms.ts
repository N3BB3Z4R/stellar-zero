// Lo que cuesta un punto de un mapa en un teléfono simulado (Motorola Edge 40 Neo: 915×412 a 2,625): ms de gráfica por pasada y ms de procesador, con la imagen quieta.
// node tools/shots/ms.ts "0@1500 10@5600" <calidad> [puerto] [parámetros extra, p. ej. "&gl=1"]
import { chromium } from 'playwright-core';
const [, , ps = '0@1500', q = '4', port = '5180', extra = ''] = process.argv, freno = +(process.env.FRENO ?? 1), foto = process.env.FOTO;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio', '--enable-dawn-features=allow_unsafe_apis', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
for (const pt of ps.split(' ')) {
  const [lv, m = '1500'] = pt.split('@'), cx = await b.newContext({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2.625, hasTouch: true, isMobile: true }), p = await cx.newPage(), C = new Set<string>();
  p.on('console', (e) => { if (['warning', 'error'].includes(e.type())) C.add(e.text().slice(0, 300)); }); p.on('pageerror', (e) => C.add('EXC ' + e.message.slice(0, 300)));
  try {
    const t0 = Date.now(); await p.goto(`http://localhost:${port}/?q=${q}&nivel=${lv}&auto=80&gpu${extra}`); await p.waitForFunction(() => (window as any).__ready && (window as any).__ec?.mode === 'run', undefined, { timeout: 120000, polling: 100 }); const carga = Date.now() - t0;
    if (freno > 1) await (await cx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: freno });
    const r = await p.evaluate(async (M) => {
      const g = (window as any).__ec, R = g.renderer, rd = g.pipe.render; R.setAnimationLoop(null); g.pipe.render = () => {}; const t1 = performance.now();
      while (g.st.s < M && g.mode !== 'done' && performance.now() - t1 < 60000) g.frame(1 / 45); g.pipe.render = rd; R.frameAutoUpdate = false; { const f0 = g.frame.bind(g); g.frame = (d: number) => { R.updateFrame(); return f0(d); }; } /* three pinta la sombra una vez por número de fotograma, y ese número solo avanza con la pantalla: sin esto se cuentan sombras de menos */ const T = (window as any).__GPUTimer;
      const med = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1] ?? NaN, cpu: number[] = [], gpu: number[] = [], info = R.info;
      for (let i = 0; i < 90; i++) { await new Promise((r) => setTimeout(r)); const t = T && !g.gl ? new T(R) : null; t?.begin(); const a = performance.now(); g.frame(1 / 60); const c = performance.now() - a; if (i > 20) cpu.push(c); const fin = t?.end(); if (t) R.backend.resolveTimestamps(); /* three solo lo lee en su bucle, y aquí está parado: sin esto no contesta nunca */ const v = await fin; if (i > 20 && v) gpu.push(v.delta); }
      return { m: Math.round(g.st.s), q: g.q, buf: R.domElement.width + 'x' + R.domElement.height, cpu: +med(cpu).toFixed(2), gpu: +med(gpu).toFixed(2), dibujos: info.render.drawCalls, tri: +(info.render.triangles / 1e6).toFixed(2) };
    }, +m!);
    console.log(lv, 'carga', (carga / 1000).toFixed(1), JSON.stringify(r)); if (foto) await p.screenshot({ path: `tools/shots/out/${foto}_${lv}_${m}.png` });
  } catch (e: any) { console.log(lv, 'FALLO', String(e.message).slice(0, 300)); }
  if (C.size) console.log(lv, 'CONSOLA', [...C].slice(0, 6).join(' ¦ ')); await cx.close();
}
await b.close();
