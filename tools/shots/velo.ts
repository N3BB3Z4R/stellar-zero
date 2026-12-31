// El velo rosa de 1-2 (31-12): cae `veces` seguidas dentro del túnel tras el control 8 y apunta, en cada vuelta, el brillo medio de la imagen y los valores de luz y niebla.
// node tools/shots/velo.ts [puerto] [nivel] [desde] [veces]
import { chromium } from 'playwright-core';
const [, , P = '5191', lv = '1', en = '0', N = '8'] = process.argv, b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } }), err: string[] = []; p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') err.push(m.text().slice(0, 200)); });
await p.goto(`http://localhost:${P}/?q=2&nivel=${lv}${+en ? `&en=${en}` : ''}`); await p.waitForFunction(() => { const g = (window as any).__ec; return g?.env && !g.busy && !g.prep && ['intro', 'run'].includes(g.mode); }, null, { timeout: 60000 });
const lee = () => p.evaluate(() => { const g = (window as any).__ec, m = g.env.mood, c = g.camera.position; return { modo: g.mode, s: Math.round(g.st.s), v: Math.round(g.st.v), tun: +g.tunnel.toFixed(2), sunI: +m.sunI.toFixed(2), sol: +g.env.sun.intensity.toFixed(2), key: +m.key.toFixed(3), cam: [c.x, c.y, c.z].map((q: number) => Math.round(q)), flash: +g.pipe.uFlash.value.w.toFixed(3), dano: +g.pipe.uDamage.value.toFixed(2), mom: g.pipe.uMomento.value.toArray().map((q: number) => +q.toFixed(2)), caidas: g.vd.caidas }; });
console.log('controles', await p.evaluate(() => (window as any).__ec.env.arches.filter((a: any) => a.n).map((a: any) => `${a.n}:${Math.round(a.s)}`).join(' ')), 'largo', await p.evaluate(() => (window as any).__ec.lv.length));
await p.keyboard.down('ArrowUp'); const t0 = Date.now();
for (let i = 0; i < +N && Date.now() - t0 < 70000; i++) {
  await p.waitForFunction(() => (window as any).__ec.mode === 'run', null, { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(700); console.log(i, JSON.stringify(await lee())); await p.screenshot({ path: `tools/shots/out/velo_${i}.jpg`, type: 'jpeg', quality: 60 });
  await p.keyboard.down(i % 2 ? 'ArrowRight' : 'ArrowLeft'); await p.waitForFunction((n) => (window as any).__ec.vd.caidas > n, i, { timeout: 7000 }).catch(() => console.log('no cae')); await p.keyboard.up(i % 2 ? 'ArrowRight' : 'ArrowLeft');
}
console.log([...new Set(err)].slice(0, 5).join(' | ') || 'consola limpia'); await b.close();
