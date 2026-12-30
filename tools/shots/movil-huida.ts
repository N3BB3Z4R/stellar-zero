// La Huida y los resultados con el tamaño y los dedos de un móvil: portada de La Huida (sin partida y con ella a medias), taller, resumen y resultado de un mapa. Uso: node tools/shots/movil-huida.ts [--port 5180] [--size 844x390] [--lang en]   → out/mh_<tamaño>_<pantalla>.png
import { chromium } from 'playwright-core';
const A = process.argv, arg = (n: string, d: string) => { const i = A.indexOf('--' + n); return i > 0 ? A[i + 1]! : d; }, tam = arg('size', '844x390'), [W, H] = tam.split('x').map(Number) as [number, number], url = `http://localhost:${arg('port', '5180')}`;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] }), c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), seen = new Set<string>(), pag = await c.newPage(), otra = await c.newPage(), p = pag;
for (const p of [pag, otra]) { p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') seen.add(m.text().slice(0, 300)); }); p.on('pageerror', (e) => seen.add('[excepción] ' + e.message)); }
await c.addInitScript((s) => { if (!localStorage.getItem('stellar-zero:store')) localStorage.setItem('stellar-zero:store', s); }, JSON.stringify({ v: 1, unlocked: 41, settings: { lang: arg('lang', 'en') } }));
const espera = (q: () => boolean, t = 60000, p = pag) => p.waitForFunction(q, undefined, { timeout: t, polling: 100 }).then(() => true, () => { console.log('NO LLEGA', q.toString().slice(0, 120)); return false; });
/** Lo que se sale de la pantalla o queda por debajo del dedo (menos de 34 px de alto). */
const mira = async (n: string, p = pag) => { await p.waitForTimeout(900); await p.screenshot({ path: `tools/shots/out/mh_${tam}_${n}.png` }); console.log(n, JSON.stringify(await p.evaluate(([w, h]) => [...document.querySelectorAll<HTMLElement>('.ec button, .ec [role=button]')].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map((e) => { const r = e.getBoundingClientRect(); return { t: (e.innerText || e.className).replace(/\s+/g, ' ').slice(0, 26), fuera: r.right > w! + 1 || r.left < -1 || r.bottom > h! + 1 || r.top < -1, alto: Math.round(r.height) }; }).filter((x) => x.fuera || x.alto < 34), [W, H]))); };
const huida = async () => {
await p.goto(`${url}/?q=0&auto=60`); await espera(() => (window as any).__ec?.mode === 'menu' && !!(window as any).__ec.pipe, 90000); await p.evaluate(() => (window as any).__ec.ui.cb.huida()); await mira('portada');
await p.locator('.hu-vias:not(.dia) .hu-via').first().tap();
for (let k = 0; k < 2; k++) {
  if (!(await espera(() => { const g = (window as any).__ec; return g.mode === 'run' && !!g.huida?.enPista; }))) break;
  await p.evaluate(() => { const g = (window as any).__ec; g.huida.o.hasta = g.st.s + 15; g.st.v = Math.max(g.st.v, 50); });
  if (!(await espera(() => !!document.querySelector('.hu-taller, .hu-fin')))) break; if (await p.locator('.hu-fin').count()) break;
  await mira(`taller${k}`); await p.locator('.hu-taller button').first().tap(); await p.waitForTimeout(600);
}
await espera(() => { const g = (window as any).__ec; return g.mode === 'run' && !!g.huida?.enPista; });
await p.evaluate(() => (window as any).__ec.ui.cb.quit?.()); await p.waitForTimeout(1500); await mira('dejada'); await p.goto(`${url}/?q=0&auto=60`); await espera(() => (window as any).__ec?.mode === 'menu' && !!(window as any).__ec.pipe, 90000); await p.evaluate(() => (window as any).__ec.ui.cb.huida()); await mira('portada_sigue');
}, mapa = async () => {
await otra.goto(`${url}/?q=0&auto=80&nivel=0`); await espera(() => (window as any).__ec?.mode === 'run', 90000, otra); await otra.evaluate(() => { const g = (window as any).__ec; g.st.s = g.lv.length - 60; g.prev.s = g.st.s; g.st.t += 90; while (g.rec.length < g.st.t * 30) g.rec.push(g.rec.at(-3) + 7, 0, 0); });
if (await espera(() => !!document.querySelector('.ec-result'), 40000, otra)) { await otra.waitForTimeout(2800); await mira('resultado', otra); }
}; await Promise.all([huida(), mapa()]);
console.log([...seen].join('\n') || 'consola limpia'); await b.close();
