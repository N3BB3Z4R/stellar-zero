// Capturas de «Cómo se juega»: las cuatro pestañas. Uso: PUERTO=<p> node tools/shots/guiaj.ts <es|en> [ancho] [alto] [segundos]
// Sin `segundos`, cada dibujo en su instante fijo; con él, animados y capturados en ese segundo.
import { chromium } from 'playwright-core'; import { mkdirSync } from 'node:fs';
const [, , lang = 'es', w = '1600', h = '900', seg = ''] = process.argv;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const c = await b.newContext({ viewport: { width: +w, height: +h }, locale: lang, reducedMotion: seg ? 'no-preference' : 'reduce' }), p = await c.newPage();
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLA', m.text()); });
await p.goto(`http://localhost:${process.env.PUERTO ?? 5238}/?q=1`); await p.waitForFunction(() => (window as any).__ec?.mode === 'menu' && (window as any).__ec.pipe, undefined, { timeout: 60000 }); await p.waitForTimeout(2500);
mkdirSync('tools/shots/out', { recursive: true });
await p.evaluate((l) => { const u = (window as any).__ec.ui; u.store.settings.lang = l; u.commit(); }, lang);
for (let i = 0; i < 4; i++) {
  await p.evaluate((i) => (window as any).__ec.ui.showHowto(i), i); await p.waitForTimeout(seg ? +seg * 1000 : 500);
  console.log(i, await p.evaluate(() => { const s = document.querySelector('.howto .ec-screen, .ec-screen.howto, .howto')!, u = document.querySelector('.ec-more')!.getBoundingClientRect(), l = document.querySelector('.ec-legend')!.getBoundingClientRect(); return `alto ${s.scrollHeight}/${s.clientHeight} lista hasta ${Math.round(u.bottom)} leyenda desde ${Math.round(l.top)}`; }));
  await p.screenshot({ path: `tools/shots/out/guiaj_${lang}_${w}_${i}${seg ? '_t' + seg : ''}.png` });
}
await b.close();
