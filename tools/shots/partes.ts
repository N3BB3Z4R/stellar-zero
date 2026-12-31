// Dónde se va la gráfica en la calidad Móvil: ms del punto entero y de lo que se ahorra al quitar cada cosa (hijos de la escena, sombras, tamaño, dibujo final), repitiendo cada fotograma ocho veces para que la gráfica no baje de vueltas.
// node tools/shots/partes.ts "0@1500" [puerto] [parámetros extra] [cuántos hijos enseñar]
import { chromium } from 'playwright-core';
const [, , ps = '0@1500', port = '5180', extra = '', top = '14'] = process.argv;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio', '--enable-dawn-features=allow_unsafe_apis', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
for (const pt of ps.split(' ')) {
  const [lv, m = '1500'] = pt.split('@'), cx = await b.newContext({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2.625, hasTouch: true, isMobile: true }), p = await cx.newPage(); p.on('pageerror', (e) => console.log('EXC', e.message.slice(0, 300)));
  await p.goto(`http://localhost:${port}/?q=4&nivel=${lv}&auto=80&gpu${extra}`); await p.waitForFunction(() => (window as any).__ready && (window as any).__ec?.mode === 'run', undefined, { timeout: 120000, polling: 100 });
  const r = await p.evaluate(async ([M, top]) => {
    const g = (window as any).__ec, R = g.renderer, rd = g.pipe.render; R.setAnimationLoop(null); g.pipe.render = () => {}; const t1 = performance.now(); while (g.st.s < M! && g.mode !== 'done' && performance.now() - t1 < 60000) g.frame(1 / 45); g.pipe.render = rd; R.frameAutoUpdate = false; { const f0 = g.frame.bind(g); g.frame = (d: number) => { R.updateFrame(); return f0(d); }; } /* three pinta la sombra una vez por número de fotograma, y ese número solo avanza con la pantalla: sin esto se cuentan sombras de menos */ const T = (window as any).__GPUTimer, C = g.pipe.corta, S = g.scene as any, cam = g.camera ?? g.cam;
    for (let i = 0; i < 20; i++) { g.frame(1 / 60); await new Promise((r) => setTimeout(r)); }
    const med = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1] ?? NaN;
    const mide = async (f: () => void, n = 26, veces = 8) => { const a: number[] = []; for (let i = 0; i < n; i++) { const t = new T(R); t.begin(); for (let k = 0; k < veces; k++) f(); const fin = t.end(); R.backend.resolveTimestamps(); /* three solo lo lee en su bucle, y aquí está parado: sin esto no contesta nunca */ const v = await fin; if (i > 5 && v) a.push(v.delta / veces); } return +med(a).toFixed(3); };
    const cuenta = () => { let d = 0, t = 0; const o = R.renderObject; const inf = R.info.render; void o; d = inf.drawCalls; t = inf.triangles; return [d, t]; };
    const args = C.__a as any[] ?? null, todo = () => { R.updateFrame(); g.pipe.render(1 / 60); }, out: any = {}; void args; void cam;
    out.todo = await mide(todo); const auto = R.info.autoReset; R.info.autoReset = false; R.info.reset(); todo(); const [d, t] = cuenta(); out.dibujos = d; out.mtri = +(t! / 1e6).toFixed(2); R.info.autoReset = auto;
    const L = g.csm.lights ?? []; const sh = L.map((l: any) => l.shadow.autoUpdate); for (const l of L) l.shadow.autoUpdate = false; out['sin sombra propia'] = await mide(todo); L.forEach((l: any, i: number) => (l.shadow.autoUpdate = sh[i]));
    const k = C.k; C.k = 0.1; C.mide(C.W, C.H); out['escena a 0,1'] = await mide(todo); C.k = k; C.mide(C.W, C.H);
    const v = S.children.filter((c: any) => c.visible && !c.isLight), nom = (c: any) => (c.name || c.type) + ':' + (c.children.length || (c.material?.name || c.material?.type || '')); const res: [string, number][] = [];
    for (const c of v) { c.visible = false; res.push([nom(c), +(out.todo - (await mide(todo, 14, 6))).toFixed(3)]); c.visible = true; } res.sort((a, b) => b[1] - a[1]); out.hijos = res.slice(0, top!).map(([a, b]) => a + ' ' + b).join(' · '); for (const c of v) c.visible = false; out['escena vacía'] = await mide(todo); for (const c of v) c.visible = true; return out;
  }, [+m!, +top] as const);
  console.log(lv, JSON.stringify(r, null, 1)); await cx.close();
}
await b.close();
