// Comprueba que una vuelta con reaparición guarda su tiempo y sale en el selector. Uso: node tools/shots/marca.ts [puerto]
import { chromium } from 'playwright-core'; const port = process.argv[2] ?? '5190';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://localhost:${port}/?q=0&nivel=0&auto=60`); const at = (f: string, ms = 25000) => p.waitForFunction(f, undefined, { timeout: ms, polling: 50 });
await at('window.__ready && window.__ec.cpN > 0', 50000); await p.evaluate(() => { const g = (window as any).__ec; g.pilot = undefined; g.st.dead = 2; });
await at('window.__ec.mode === "run" && window.__ec.attempts > 1'); const n = await p.evaluate(() => { const g = (window as any).__ec, r = { grabado: g.rec.length / 3, reloj: g.st.t, ayudas: g.vd.ayudas }; g.st.s = g.lv.length - 2; g.st.y = 3; g.st.v = 60; return r; });
await at('window.__ec.mode === "done"'); await p.waitForTimeout(1800);
const r = await p.evaluate(() => { const g = (window as any).__ec, m = g.store.best[g.lv.id]; g.quit(); return { marca: m && { time: m.time, assisted: m.assisted, medal: m.medal, ghost: m.ghost.length / 3 } }; });
await p.waitForTimeout(600); console.log(JSON.stringify({ ...n, ...r, selector: await p.locator('.ec-lv .t').first().textContent() })); await p.screenshot({ path: 'tools/shots/out/marca.jpg', type: 'jpeg' }); await b.close();
