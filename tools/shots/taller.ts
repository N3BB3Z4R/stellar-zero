// El taller de La Huida en varios estados y tamaños, con una sola carga por idioma. Uso: PUERTO=5191 node tools/shots/taller.ts [es,en] ["1600x900 390x780"] [estado,…]
//   estados: nada · medio · lleno (ruta dura, cuatro cartas) · fusion · portada (sin caudillos, con uno y con todo) · fin   → out/ta_<estado>_<idioma>_<tamaño>.jpg, y avisa de lo que se sale o se pisa
import { chromium } from 'playwright-core';
const [, , idiomas = 'es,en', tamanos = '1600x900', cuales = 'nada,medio,lleno,fusion'] = process.argv, P = process.env.PUERTO ?? '5191';
const ESTADOS: Record<string, { e: Record<string, number>; c: string[]; dura?: boolean; foco?: number }> = {
  nada: { e: {}, c: ['onda', 'burbuja', 'salto'] },
  medio: { e: { onda: 1, minas: 1, warp: 1, burbuja: 1, salto: 1, iman: 2 }, c: ['minas', 'burbuja', 'warp'], foco: 2 },
  lleno: { e: { enjambre: 3, lanza: 2, arco: 3, minas: 3, drones: 1, onda: 2, canon: 3, furia: 1, cadena: 1, burbuja: 1, cable: 3, ariete: 1, repuesto: 1, warp: 1, turbina: 3, iman: 3, deposito: 1, salto: 3, quillas: 1, muelles: 3 }, c: ['drones', 'ariete', 'deposito', 'quillas'], dura: true, foco: 3 },
  fusion: { e: { lanza: 3, canon: 3, onda: 2, iman: 1, muelles: 1 }, c: ['onda', 'juicio', 'muelles'] },
};
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] });
await Promise.all(idiomas.split(',').map(async (lang) => {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), mal = new Set<string>(); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') mal.add(m.text().slice(0, 300)); }); p.on('pageerror', (e) => mal.add('[excepción] ' + e.message));
  await p.goto(`http://localhost:${P}/?q=2&lang=${lang}&huida=1&semilla=7&auto=60&hasta=300`); const T = { timeout: 120000, polling: 200 } as const;
  await p.waitForFunction(() => !!document.querySelector('.hu-taller'), undefined, T); await p.waitForTimeout(900);
  const foto = async (n: string) => { for (const t of tamanos.split(' ')) {
    const [w, h] = t.split('x').map(Number); await p.setViewportSize({ width: w!, height: h! }); await p.waitForTimeout(900); await p.screenshot({ path: `tools/shots/out/ta_${n}_${lang}_${t}.jpg`, type: 'jpeg', quality: 88 });
    console.log(n, lang, t, await p.evaluate(() => { const R = (q: string) => [...document.querySelectorAll<HTMLElement>(q)].filter((e) => e.offsetParent).map((e) => ({ e, r: e.getBoundingClientRect() })), malo: string[] = [], pisa = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; const c = R('.hu-carta'), a = R('.hu-taller aside'), i = R('.hu-ambito i'); for (const x of c) for (const y of a) if (pisa(x.r, y.r)) malo.push(`lo puesto pisa una carta (${Math.round(y.r.bottom - x.r.top)} px)`); for (const x of [...c, ...a]) if (x.r.left < 0 || x.r.right > innerWidth) malo.push('se sale por un lado: ' + x.e.className); for (const x of i) { const q = x.e.parentElement!.parentElement!.getBoundingClientRect(); if (x.r.right > q.right + 1 || x.r.bottom > q.bottom + 1) malo.push('pieza fuera de su fila'); } for (const x of R('.hu-carta *, .hu-ambito small')) if (x.e.scrollWidth > x.e.clientWidth + 2 && getComputedStyle(x.e).display !== 'inline' && x.e.clientWidth && x.e.textContent!.trim()) malo.push('texto que no cabe: ' + x.e.textContent!.slice(0, 30)); return [...new Set(malo)].join(' · ') || 'bien'; }));
  } };
  for (const n of cuales.split(',').sort((a, b) => +(a === 'portada') - +(b === 'portada'))) { // la portada, al final: sale de la partida
    const q = ESTADOS[n]; if (q) { await p.evaluate((q) => { const h = (window as any).__ec.huida; h.dura = !!q.dura; h.equipo = { ...q.e }; h.orden = Object.keys(q.e); h.cartas = q.c; h.piezas.pon(h.equipo); h.pintaTaller(true); }, q); await p.waitForTimeout(900); await p.evaluate((k) => document.querySelectorAll('.hu-carta')[k]?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true })), q.foco ?? 0); await foto(n); }
    else if (n === 'fin') { await p.evaluate(() => { const g = (window as any).__ec, h = g.huida; h.hechos = 4; h.derribos = 23; h.tiempo = 312; h.acaba('pierde'); }); await p.waitForFunction(() => !!document.querySelector('.hu-fin'), undefined, T); await foto(n); }
    else if (n === 'portada') for (const [k, tengo, best] of [['0', [], {}], ['1', [0], { w1l1: { time: 80, medal: 3 }, w1l2: { time: 80, medal: 3 } }], ['2', [0, 11, 4], Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`w${1 + Math.floor(i / 3)}l${1 + (i % 3)}`, { time: 80, medal: 3 }]))]] as const) {
      await p.evaluate(([t, b]) => localStorage.setItem('stellar-zero:store', JSON.stringify({ v: 1, unlocked: 21, settings: {}, best: b, trofeos: { tengo: t, lleva: null } })), [tengo, best] as const); await p.goto(`http://localhost:${P}/?q=2&lang=${lang}`); await p.waitForFunction(() => (window as any).__ready, undefined, T); await p.evaluate(() => (window as any).__ec.ui.cb.huida()); await p.waitForFunction(() => !!document.querySelector('.hu-portada'), undefined, T); await foto('portada' + k); }
  }
  console.log(lang, 'consola:', mal.size ? [...mal].join('\n') : 'limpia'); await p.close();
}));
await b.close();
