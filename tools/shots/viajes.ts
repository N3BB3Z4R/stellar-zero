// Varias vistas del selector en un solo navegador. Uso: PUERTO=5291 node tools/shots/viajes.ts "<vacia|media|llena|todo>:<es|en>:<ancho>x<alto>:<id o nada>[:fila 1|2|3] …" → out/v_<n>.jpg, y dice qué se corta o se pisa
import { chromium } from 'playwright-core'; import { partida } from './viaje.ts';
const L = process.argv[2]!.split(' ').map((q) => q.split(':')), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage();
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLA', m.text().slice(0, 200)); });
let antes = '', n = 0;
for (const [como, lang, tam, id, fila] of L) {
  const [width, height] = tam!.split('x').map(Number); await p.setViewportSize({ width: width!, height: height! });
  if (antes !== como! + lang) { if (!antes) await p.goto(`http://localhost:${process.env.PUERTO ?? 5191}/creditos.txt`); await p.evaluate((s) => localStorage.setItem('stellar-zero:store', s), JSON.stringify(partida(como!, lang!))); await p.goto(`http://localhost:${process.env.PUERTO ?? 5191}/?q=0`); await p.waitForFunction(() => (window as any).__ec?.mode === 'menu' && (window as any).__ec.pipe, undefined, { timeout: 90000 }); antes = como! + lang; }
  await p.evaluate(([id, f]) => { const u = (window as any).__ec.ui, lv = u.levels.find((l: any) => l.id === id); u.current = lv; u.showLevelSelect(lv?.world); if (f === '3') u.act('down'); if (f === '1') u.act('up'); }, [id, fila]);
  await p.waitForTimeout(600); await p.waitForFunction(() => { const g = (window as any).__ec; return !g.busy && !g.espera; }, undefined, { timeout: 60000 }).catch(() => 0); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => { const r: string[] = [], W = innerWidth, H = innerHeight, vis = (e: Element) => (e as HTMLElement).offsetParent !== null, R = (e: Element) => e.getBoundingClientRect();
    for (const e of document.querySelectorAll('.ec-screen *')) { if (!vis(e) || e.closest('svg') || e.matches('i, small, .paradas, .ec-back')) continue; const q = R(e), h = e as HTMLElement; if (q.width && (q.left < -1 || q.right > W + 1 || q.top < -1 || q.bottom > H + 1)) r.push('fuera ' + e.className + e.tagName); if (e.matches('.n, .v-par em') && e.scrollWidth > h.clientWidth + 2 || e.matches('.v-par em') && R(e).width > R(e.parentElement!).width) r.push('ancho ' + e.textContent); if (e.matches('.cue') && e.scrollHeight > h.clientHeight + 3) r.push('alto ' + e.textContent!.slice(0, 20) + (e.scrollHeight - h.clientHeight)); }
    const B = ['.ec-head .total', '.hu-banda', '.v-mundo .num', '.v-mundo h2', '.v-mundo p', '.v-fichas', '.v-tro', '.paradas', '.ec-legend', '.ec-back', '.ec-head h1'].map((x) => [x, document.querySelector(x)] as const).filter((x) => x[1] && vis(x[1]));
    B.forEach(([a, x], i) => B.slice(i + 1).forEach(([c, y]) => { const m = R(x!), n = R(y!); if (Math.min(m.right, n.right) - Math.max(m.left, n.left) > 2 && Math.min(m.bottom, n.bottom) - Math.max(m.top, n.top) > 2) r.push(`pisa ${a} ${c}`); })); return r.join(' | ') || 'limpio'; });
  console.log(++n, como, lang, tam, id, r); await p.screenshot({ path: `tools/shots/out/v_${n}.jpg`, type: 'jpeg', quality: 88 });
}
await b.close();
