// Panel de mando: en marcha, con una explosión a la derecha, y con otra a la izquierda y dos escudos menos. Uso: node tools/shots/panel.ts "<niveles>" <metro> [etiqueta] [ruta] [ancho alto]   (SINCAPAS=1: sin los ficheros de Blender)   → out/p_<etiqueta>_<nivel>_<a|b|c|d>.jpg
import { chromium } from 'playwright-core';
const [, , lvs = '0 9 15', metro = '420', tag = 'x', ruta = '', w = '1600', h = '900'] = process.argv, b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const lv of lvs.split(' ')) {
  const p = await b.newPage({ viewport: { width: +w, height: +h } }), seen = new Set<string>(); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') seen.add(m.text().slice(0, 300)); }); p.on('pageerror', (e) => seen.add('[excepción] ' + e.message + (e.stack ?? '').slice(0, 300)));
  if (process.env.SINCAPAS) await p.route('**/ui/panel_*', (r) => r.abort());
  await p.goto(`http://localhost:${process.env.PUERTO ?? '5193'}/${ruta}?q=2&nivel=${lv}&auto=80`); await p.waitForFunction(() => (window as any).__ready && (window as any).__ec?.mode === 'run', undefined, { timeout: 90000 }).catch(() => console.log(lv, 'no arrancó'));
  const foto = (k: string) => p.screenshot({ path: `tools/shots/out/p_${tag}_${lv}_${k}.jpg`, type: 'jpeg', quality: 90 }), boom = (d: number) => p.evaluate((d) => { const r = (window as any).__ec.raiders; r.boom(r.ship.clone().addScaledVector(r.F, 26).addScaledVector(r.R, d * 11).addScaledVector(r.U, 3), 1.9); }, d);
  await p.evaluate(() => { (window as any).__ec.raiders.cartel = []; }); await p.waitForFunction((s) => (window as any).__ec.st.s >= s, +metro, { polling: 'raf', timeout: 40000 }).catch(() => console.log(lv, 'NO LLEGÓ')); await foto('a');
  await boom(1); await p.waitForTimeout(90); await foto('b'); await p.waitForTimeout(1500); await p.evaluate(() => { const g = (window as any).__ec; g.st.shield = 50; }); await p.waitForTimeout(120); await p.evaluate(() => { (window as any).__ec.st.shield = 25; }); await boom(-1); await p.waitForTimeout(80); await foto('c'); await p.waitForTimeout(1900); await foto('d');
  console.log(lv, await p.evaluate(() => { const g = (window as any).__ec, c = g.ui.hud?.cab; return JSON.stringify({ s: Math.round(g.st.s), v: Math.round(g.st.v), modo: g.mode, op: c?.ov ? ['izq', 'der', 'fizq', 'fder'].map((k) => c.ov.get(c.capa[k])) : null }); }), [...seen].join(' | ') || 'consola limpia'); await p.close();
}
await b.close();
