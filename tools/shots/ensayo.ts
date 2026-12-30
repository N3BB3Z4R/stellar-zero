// Prueba del ensayo de un tramo (`?nivel=1&en=4200`): sale del control anterior a ese metro y, al llegar a la meta, no se guarda nada.
//   node tools/shots/ensayo.ts "1:4200 21:4400" [puerto]   (fotos: ensayo_<nivel>.jpg)
import { chromium } from 'playwright-core';
const [lista = '1:4200', port = '5180'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
await Promise.all(lista.split(' ').map(async (q) => {
  const [n, m] = q.split(':'), p = await b.newPage({ viewport: { width: 960, height: 540 }, locale: 'en-GB' }); p.on('pageerror', (e) => console.log(n, 'ERROR', e.message.slice(0, 200)));
  await p.goto(`http://localhost:${port}/?nivel=${n}&en=${m}`); await p.waitForFunction(() => (window as any).__ready, null, { timeout: 240000 }); await p.waitForTimeout(700);
  const est = () => p.evaluate(() => { const g = (window as any).__ec, s = g.st; return { modo: g.mode, s: Math.round(s.s), t: +s.t.toFixed(1), v: Math.round(s.v), cp: Math.round(g.cp?.s ?? -1), meta: Math.round(g.lv.length), guardado: Object.keys(localStorage).map((k) => { try { return JSON.stringify(Object.keys(JSON.parse(localStorage.getItem(k)!).best ?? {})); } catch { return '-'; } }).join() }; });
  console.log(n, 'al salir', JSON.stringify(await est())); await p.screenshot({ path: `tools/shots/out/ensayo_${n}.jpg`, type: 'jpeg', quality: 80 });
  await p.evaluate(() => { const g = (window as any).__ec; const f = [...g.lv.blocks].reverse().find((x: any) => x.role === 'floor' && !x.atajo && !x.motion); g.st.s = g.lv.length - 60; g.st.y = f.y1 ?? f.y0; g.st.y += 1; g.st.vy = 0; g.st.v = 80; g.st.x = (f.x0 + f.x1) / 2; }); await p.waitForTimeout(5000);
  console.log(n, 'en la meta', JSON.stringify(await est()));
})); await b.close();
