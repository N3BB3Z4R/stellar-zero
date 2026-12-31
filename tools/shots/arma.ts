// El arma del caudillo colgada de la nave: node tools/shots/arma.ts "0 5 9" [puerto] [nivel] → out/arma_<n>.jpg (recorte de la nave en carrera)
import { chromium } from 'playwright-core'; import { writeFileSync } from 'node:fs';
const [, , A = '0', P = '5191', LV = '0'] = process.argv, b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const n of A.split(' ')) {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); await p.addInitScript(`localStorage.setItem('stellar-zero:store', JSON.stringify({ version: 1, v: 1, trofeos: { tengo: [${n}], lleva: ${n} } }))`);
  await p.addInitScript(() => { const W = window as any; let G: any; Object.defineProperty(W, '__ec', { configurable: true, get: () => G, set(v) { G = v; const play = v.play; v.play = async function (...a: any[]) { await play.apply(this, a); const f = Object.getPrototypeOf(this).frame; let k = 0; this.frame = function (dt: number) { f.call(this, dt); if (this.mode !== 'run' || this.st.t < 2.5 || W.__f || ++k < 2) return; W.__f = 1;
    createImageBitmap(this.canvas).then((m: any) => { const w = m.width, h = m.height, c = new OffscreenCanvas(640, 480), z = w / 1600; c.getContext('2d')!.drawImage(m, w / 2 - 210 * z, h * 0.5, 420 * z, 315 * z, 0, 0, 640, 480); return c.convertToBlob({ type: 'image/jpeg', quality: 0.92 }); }).then((x: Blob) => { const r = new FileReader(); r.onload = () => { W.__j = String(r.result).split(',')[1]; }; r.readAsDataURL(x); }); }; }; } }); });
  await p.goto(`http://localhost:${P}/?q=2&nivel=${LV}&auto=80`); const ok = await p.waitForFunction(() => (window as any).__j, null, { timeout: 60000, polling: 200 }).then(() => true, () => false);
  if (ok) writeFileSync(`tools/shots/out/arma_${n}.jpg`, Buffer.from(await p.evaluate(() => (window as any).__j as string), 'base64')); console.log(n, await p.evaluate(() => { const g = (window as any).__ec, t = g.ship.trofeo; return JSON.stringify(g.store.trofeos) + ' malla ' + !!t.puesto + ' se ve ' + t.puesto?.visible; }), ok ? 'bien' : 'sin foto'); await p.close();
}
await b.close();
