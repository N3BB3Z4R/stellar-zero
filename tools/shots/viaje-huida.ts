// Una ruta de La Huida entera, de la portada al resumen, cortando cada mapa a los pocos metros: mira que pasan todos los mapas en su orden, que a mitad se puede dejar y seguir otro día, y la marca que queda. Uso: PUERTO=5291 node tools/shots/viaje-huida.ts <corta|larga|fotos> [1280x720] [es|en]
import { chromium } from 'playwright-core'; import { parada } from '../../src/levels/viaje.ts'; import { listos } from '../../src/run/ruta.ts';
const [, , que = 'corta', tam = '1280x720', lang = 'es'] = process.argv, [width, height] = tam.split('x').map(Number), url = `http://localhost:${process.env.PUERTO ?? 5191}`, K = 'stellar-zero:store', larga = que !== 'corta'; let mal = 0, f = 0;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: width!, height: height! } });
p.on('pageerror', (e) => { mal++; console.log('ERR', e.message); }); p.on('console', (m) => { if (m.type() === 'error') { mal++; console.log('CONSOLA', m.text().slice(0, 200)); } });
const ve = (ok: boolean, q: string, d: unknown = '') => { if (!ok) mal++; console.log(ok ? 'bien' : 'MAL ', q, JSON.stringify(d)); }, foto = async (n: string) => { await p.screenshot({ path: `tools/shots/out/vh_${que}_${width}_${++f}.jpg`, type: 'jpeg', quality: 86 }); console.log('foto', f, n); };
const vieja = { mapas: 21, derribos: 640, tiempo: 1932.4, mejoras: 20, completa: true, fecha: '' }, best = Object.fromEntries(listos().map((q) => [q.id, { time: 80, fuel: 30, chain: 2, shield: 50, medal: 1, assisted: false, date: '' }]));
await p.goto(`${url}/creditos.txt`); await p.evaluate(([k, s]) => localStorage.setItem(k!, s!), [K, JSON.stringify({ v: 1, unlocked: 21, settings: { lang }, best, huida: { mapas: 7, derribos: 224, tiempo: 640, mejoras: 6, completa: true, fecha: '' }, huidaLarga: vieja })]);
const espera = (q: () => boolean, t = 45000) => p.waitForFunction(q, undefined, { timeout: t }).then(() => true, () => { console.log('NO LLEGA', q.toString().slice(0, 100)); return false; });
const portada = async () => { await p.goto(`${url}/?q=0&auto=60`); await espera(() => (window as any).__ec?.mode === 'menu' && !!(window as any).__ec.pipe, 90000); await p.evaluate(() => (window as any).__ec.ui.cb.huida()); await p.waitForTimeout(900); };
await portada(); await foto('portada');
if (que !== 'fotos') {
  const ids: string[] = []; let total = 0, corte = larga ? 4 : 2;
  await p.locator('.hu-vias:not(.dia) .hu-via').nth(larga ? 1 : 0).click();
  for (let k = 0; k < 60; k++) {
    if (!(await espera(() => { const g = (window as any).__ec; return g.mode === 'run' && !!g.huida?.enPista; }))) { await foto('parada'); mal++; break; }
    const d = await p.evaluate(() => { const g = (window as any).__ec, h = g.huida; h.o.hasta = g.st.s + 15; g.st.v = Math.max(g.st.v, 50); return { id: g.lv.id, n: h.tramo, total: h.total }; }); ids.push(d.id); total = d.total;
    if (!(await espera(() => !!document.querySelector('.hu-taller, .hu-fin')))) { await foto('parada'); mal++; break; }
    if (await p.locator('.hu-fin').count()) break; await p.waitForTimeout(700);
    if (k === corte) { corte = -1; await foto('taller'); await portada(); await foto('portada con partida a medias'); await p.locator('.hu-sigue').click(); if (!(await espera(() => !!document.querySelector('.hu-taller')))) { mal++; break; } await p.waitForTimeout(800); }
    await p.keyboard.press('Digit1'); if (!(await espera(() => !document.querySelector('.hu-taller'), 9000))) { mal++; await foto('taller atascado'); break; }
  }
  await p.waitForTimeout(1800); await foto('resumen'); const m = ids.map((id) => parada(id)!.puesto); console.log(ids.join(' ')); ve(ids.length === total && total === (larga ? listos().length : 7), 'pasan todos los mapas', [ids.length, total]); ve(m.every((x, i) => !i || x > m[i - 1]!), 'en el orden del viaje');
  if (!larga) ve(new Set(ids.map((i) => parada(i)!.mundo)).size === 7, 'siete mundos distintos'); const s = await p.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)!); return { huida: s.huida, vieja: s.huidaLarga, viaje: s.viaje, partida: !!s.partida }; }, K);
  ve(JSON.stringify(s.vieja) === JSON.stringify(vieja), 'la marca de los 21 sigue igual', s.vieja); ve(!s.partida && (larga ? s.viaje?.completa && s.viaje.de === total : !!s.huida?.completa), 'marca nueva', larga ? s.viaje : s.huida); await portada(); await foto('portada después');
}
console.log(mal ? `${mal} fallos` : 'todo bien'); await b.close();
