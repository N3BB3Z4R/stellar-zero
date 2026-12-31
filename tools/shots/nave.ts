// La nave de cerca (modo foto, mismas cámaras siempre) y en carrera. Uso: PUERTO=5216 node tools/shots/nave.ts <marca> "0,1,45" [calidad] [vistas] → out/nave_<marca>_<nivel>_<vista>.jpg
import { chromium } from 'playwright-core';
const [marca = 'x', niveles = '0,1,45', q = '2', vistas = 'ref,car'] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const V: Record<string, [number, number, number, number]> = { ref: [0.62, 0.62, 4.3, 48], lado: [1.45, 0.16, 4.2, 48], morro: [2.5, 0.35, 4.4, 48], cola: [0.12, 0.2, 3.6, 48], ala: [0.95, 0.75, 3.2, 34], alto: [0, 1.35, 6, 40], pil: [2.75, 0.5, 3.2, 26] };
for (const lv of niveles.split(',')) {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), seen = new Set<string>(); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') seen.add(m.text().slice(0, 700)); }); p.on('pageerror', (e) => seen.add('[excepción] ' + e.message));
  await p.goto(`http://localhost:${process.env.PUERTO ?? 5216}/?q=${q}&nivel=${lv.split('@')[0]}&auto=62${lv.includes('@') ? '&en=' + lv.split('@')[1] : ''}`); await p.waitForFunction((x) => (window as any).__ready && (window as any).__ec?.mode === 'run' && (window as any).__ec.st.s > x, +(lv.split('@')[1] ?? 0) + (lv.includes('@') ? 60 : 330), { timeout: 110000 });
  const foto = (n: string) => p.screenshot({ path: `tools/shots/out/nave_${marca}_${lv.replace('@', '-')}_${n}.jpg`, type: 'jpeg', quality: 90 });
  await p.addStyleTag({ content: '#ui, body > *:not(canvas):not(:has(canvas)) { display: none !important }' }); await p.waitForTimeout(150);
  if (vistas.includes('car')) { await foto('car'); }
  await p.evaluate(() => (window as any).__ec.pause()); await p.waitForTimeout(300);
  await p.evaluate(() => (window as any).__ec.photoMode()); await p.waitForTimeout(q === '2' ? 1500 : 600); // da tiempo al detalle de foto
  for (const n of vistas.split(',')) { const c = V[n]; if (!c) continue; await p.evaluate((c) => { const f = (window as any).__ec.photo; [f.az, f.el, f.dist, f.fov] = c; }, c); await p.waitForTimeout(700); await foto(n); }
  console.log(lv, [...seen].join('\n') || 'consola limpia'); await p.close();
}
await b.close();
