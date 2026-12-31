// La foto del selector para el README: partida de muestra a medio viaje, todos los mapas abiertos y el mundo de fondo ya montado. Entra por una dirección que no es local, como en la página pública, y avisa si allí sale el conmutador.
// Uso: PUERTO=5191 node tools/shots/foto_selector.ts "w12l2 w14l1 …" [en|es] → out/sel_<id>.jpg (1920×1080)
import { chromium } from 'playwright-core'; import { rev } from '../../src/levels/rev.ts'; import { TODOS } from '../../src/levels/index.ts'; import { VIAJE } from '../../src/levels/viaje.ts';
const [, , ids = 'w12l2', lang = 'en'] = process.argv, port = process.env.PUERTO ?? 5191, IP = '203.0.113.5' /* de las reservadas para ejemplos: no es de nadie */, base = `http://${IP}:${port}/`;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio', `--host-resolver-rules=MAP ${IP} localhost`, `--unsafely-treat-insecure-origin-as-secure=http://${IP}:${port}`] }), p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLA', m.text().slice(0, 200)); });
const lista = () => p.waitForFunction(() => (window as any).__ec?.mode === 'menu' && (window as any).__ec.pipe, undefined, { timeout: 90000 });
await p.goto(base + '?q=0'); await lista(); const cortes: Record<string, number[]> = await p.evaluate(() => Object.fromEntries((window as any).__ec.ui.levels.map((l: any) => [l.id, l.medals])));
const HECHOS = 25, med = [3, 4, 3, 2, 3, 4, 3, 2, 3, 3, 2, 4, 3, 1, 3, 2, 3, 1, 3, 2, 3, 2, 1, 3, 2], best: any = {}, atajos: any = {}, abiertos: string[] = [];
VIAJE.forEach(({ n }, i) => { const l = TODOS[n]!(); if (i <= HECHOS) abiertos.push(l.id); if (i >= HECHOS) return; const m = med[i]!, c = cortes[l.id]!; best[l.id] = { time: m > 2 ? c[0]! * 0.96 : m === 2 ? c[1]! * 0.97 : c[2]! * 0.95, fuel: 24 + (i * 7) % 30, chain: 6 + (i * 5) % 17, shield: 75, medal: m, assisted: false, date: '', mapa: rev(l.id) }; if (l.atajos.length) atajos[l.id] = l.atajos.map((_, q) => q + 1).slice(0, m > 2 ? 9 : 1); });
const de = (n: number) => Object.fromEntries(Object.keys(best).slice(0, n).map((id) => [id, { ...best[id], time: best[id].time * 0.87, medal: 0 }]));
const mundos = [...new Set(VIAJE.slice(0, 24).map((v) => v.mundo))];
await p.evaluate((s) => localStorage.setItem('stellar-zero:store', s), JSON.stringify({ v: 1, settings: { lang, rev: 2, abreTodos: true, quality: 3 }, best, rush: de(15), tres: de(9), alas: Object.keys(best).filter((_, i) => i < 5 || i % 4 === 0), atajos, abiertos, unlocked: 21, trofeos: { tengo: mundos, lleva: TODOS[VIAJE.find(({ n }) => TODOS[n]!().id === ids.split(' ')[0])!.n]!().world }, huida: { mapas: 6, derribos: 231, tiempo: 700, mejoras: 8, completa: false, fecha: '' } }));
await p.goto(base); await lista();
for (const id of ids.split(' ')) {
  const i = await p.evaluate((id) => { const u = (window as any).__ec.ui, lv = u.levels.find((l: any) => l.id === id); u.current = lv; u.showLevelSelect(lv.world); return lv.index; }, id);
  await p.waitForFunction((i) => (window as any).__ec.listo === i, i, { timeout: 90000 }).catch(() => console.log(id, 'el fondo no ha llegado')); await p.waitForTimeout(3500);
  console.log(id, 'conmutador:', await p.locator('.v-todos').count() ? 'SALE, y no debería' : 'no sale, bien', '· candados', await p.evaluate(() => [...document.querySelectorAll('.ec-screen .ec-lock')].filter((e) => e.getClientRects().length).length)); await p.screenshot({ path: `tools/shots/out/sel_${id}.jpg`, type: 'jpeg', quality: 92 });
}
await b.close();
