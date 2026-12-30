// La pista vista desde fuera, con el juego en modo foto: para juzgar bordes, costillas, roturas y muros de cerca.
// Uso: PUERTO=5247 node tools/shots/lado.ts "3:700/-30,14,3 5:330/-12,8,2" [--tag x]   (nivel:metro/adelante,derecha,arriba de la cámara; mira al metro)   → out/l<tag>_<nivel>_<metro>_<n>.jpg
import { chromium } from 'playwright-core';
const A = process.argv, arg = (n: string, d: string) => { const i = A.indexOf('--' + n); return i > 0 ? A[i + 1]! : d; }, plan = A[2]!.split(' ').map((q) => { const [n, r] = q.split(':'), [m, c] = r!.split('/'); return [+n!, +m!, c!.split(',').map(Number)] as const; }), tag = arg('tag', '');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), seen = new Set<string>(); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') seen.add(m.text().slice(0, 400)); }); p.on('pageerror', (e) => seen.add('[excepción] ' + e.message));
await p.goto(`http://localhost:${process.env.PUERTO ?? '5205'}/?q=2&nivel=${plan[0]![0]}&auto=62`); let antes = -1, n = 0;
for (const [lv, m, c] of plan) {
  if (lv !== antes) {
    if (antes >= 0) await p.evaluate(async (k) => { const g = (window as any).__ec; g.photo = null; g.resume(); g.st.s = 300; Object.assign(g.prev, g.st); await g.play(k); }, lv);
    if (!(await p.waitForFunction((k) => { const g = (window as any).__ec; return (window as any).__ready && g?.mode === 'run' && g.levelIndex === k && !g.espera; }, lv, { timeout: 60000, polling: 100 }).then(() => true, () => false))) { console.log('no arrancó', lv); break; } antes = lv;
    await p.evaluate(() => { const g = (window as any).__ec; g.raiders.cartel = []; g.raiders.update = () => {}; if (g.raiders.g) g.raiders.g.visible = false; g.die = () => { g.st.dead = 0; }; g.pause(); g.photoMode(); }); await p.addStyleTag({ content: 'body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}' });
  }
  await p.evaluate(([q, f, r, u]) => { const g = (window as any).__ec; let y = 0; for (const k of g.lv.blocks) if (k.role === 'floor' && !k.motion && k.s0 <= q! && k.s1 >= q!) y = k.y0; g.st.s = q!; g.st.x = 0; g.st.y = y; Object.assign(g.prev, g.st); g.act.reset(q!); g.hunter.reset(q!); g.photo.camera = (cam: any, e: any) => { cam.position.copy(e.p).addScaledVector(e.F, f!).addScaledVector(e.R, r!).addScaledVector(e.U, u!); cam.up.copy(e.U); cam.lookAt(e.p); cam.updateMatrixWorld(true); }; }, [m, ...c]);
  await p.waitForTimeout(1500); await p.screenshot({ path: `tools/shots/out/l${tag}_${lv}_${m}_${n++}.jpg`, type: 'jpeg', quality: 88 });
}
console.log([...seen].join('\n') || 'consola limpia'); await b.close();
