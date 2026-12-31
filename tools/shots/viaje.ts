// Pantalla de elegir nivel. Uso: PUERTO=5234 node tools/shots/viaje.ts <es|en> <vacia|media|llena> "<ancho>x<alto> …" [nivel, un id, o «todos»: solo repasa los catorce mundos sin guardar imagen] [espera ms] [fila: 4 = ruta, 3 = modos, 1 = banda]
import { chromium } from 'playwright-core'; import { rev } from '../../src/levels/rev.ts'; import { LEVELS } from '../../src/levels/index.ts';
const [, , lang = 'es', como = 'media', tam = '1600x900', nivel = '', nap = '1200', fila = '2'] = process.argv, port = process.env.PUERTO ?? 5191;
export function partida(como: string, lang: string) {
  if (como === 'vacia') return { v: 1, settings: { lang, rev: 2 } };
  const best: any = {}, atajos: any = {}, hechos = como === 'llena' ? 21 : como === 'todo' ? 0 : 13, med = [3, 4, 2, 1, 3, 0, 3, 4, 1, 2, 2, 3, 1];
  LEVELS.slice(0, hechos).forEach((f, i) => { const l = f(), m = como === 'llena' ? 4 : med[i]!; best[l.id] = { time: l.length / (m > 2 ? 92 : m === 2 ? 80 : m ? 66 : 50), fuel: 31 + i, chain: 4 + i, shield: 80, medal: m, assisted: i === 5, date: '', mapa: rev(l.id) }; if (l.atajos.length) atajos[l.id] = l.atajos.map((_, n) => n + 1).slice(0, m > 2 ? 9 : 1); });
  const ids = Object.keys(best), de = (n: number) => Object.fromEntries(ids.slice(0, como === 'llena' ? 21 : n).map((id) => [id, { ...best[id], time: best[id].time * 0.87, medal: 0, assisted: false }]));
  return { v: 1, settings: { lang, rev: 2, abreTodos: como === 'todo' }, best, rush: de(7), tres: de(4), alas: ids.slice(0, como === 'llena' ? 20 : 2), atajos, unlocked: Math.min(21, hechos + 1), huida: { mapas: 5, derribos: 224, tiempo: 700, mejoras: 8, completa: false, fecha: '' } };
}
if (process.argv[1]!.endsWith('viaje.ts')) {
  const t = tam.split(' ').map((x) => x.split('x').map(Number)), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: t[0]![0]!, height: t[0]![1]! } });
  p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLA', m.text().slice(0, 200)); });
  await p.addInitScript((s) => localStorage.setItem('stellar-zero:store', s), JSON.stringify({ ...partida(como, lang), ...(como === 'llena' || como === 'media' ? { trofeos: { tengo: [0, 1, 2, 8], lleva: 1 } } : {}) }));
  await p.goto(`http://localhost:${port}/?q=1`); await p.waitForFunction(() => (window as any).__ec?.mode === 'menu' && (window as any).__ec.pipe, undefined, { timeout: 60000 }); await p.waitForTimeout(1500);
  await p.evaluate(([n, f]) => { if (n === 'todos') n = '0'; const u = (window as any).__ec.ui, lv = n === '' ? null : u.levels.find((l: any) => l.id === n || l.index === +n!); if (lv) u.current = lv; u.showLevelSelect(lv?.world); if (f >= '3') u.act('down'); if (f === '4' && document.querySelector('.v-modo.on')) u.act('down'); if (f === '1') u.act('up'); }, [nivel, fila]);
  await p.waitForTimeout(+nap);
  for (const [w, h] of t) {
    await p.setViewportSize({ width: w!, height: h! }); await p.waitForTimeout(700);
    const repasa = () => p.evaluate(() => { // cortado o solapado
      const r: string[] = [], W = innerWidth, H = innerHeight, vis = (e: Element) => (e as HTMLElement).offsetParent !== null, R = (e: Element) => e.getBoundingClientRect();
      for (const e of document.querySelectorAll('.ec-screen *')) { if (!vis(e) || e.closest('svg') || e.matches('i, small, .paradas, .ec-back')) continue; const q = R(e); if (q.width && (q.left < -1 || q.right > W + 1 || q.top < -1 || q.bottom > H + 1)) r.push('fuera ' + e.className); if (e.scrollWidth > (e as HTMLElement).clientWidth + 2 && (e as HTMLElement).clientWidth && getComputedStyle(e).overflow === 'hidden') r.push('ancho ' + e.className + ' ' + e.textContent!.slice(0, 24)); if (e.scrollHeight > (e as HTMLElement).clientHeight + 3 && e.matches('.cue')) r.push('alto ' + e.className + ' ' + (e.scrollHeight - e.clientHeight)); }
      const B = ['.ec-head .total', '.hu-banda', '.v-mundo .num', '.v-mundo h2', '.v-mundo p', '.v-fichas', '.v-modos', '.paradas', '.ec-legend', '.ec-back', '.ec-head h1'].map((x) => [x, document.querySelector(x)] as const).filter((x) => x[1] && (x[1] instanceof SVGElement || vis(x[1])));
      B.forEach(([a, x], i) => B.slice(i + 1).forEach(([c, y]) => { if (x!.contains(y!) || y!.contains(x!)) return; const m = R(x!), n = R(y!); if (Math.min(m.right, n.right) - Math.max(m.left, n.left) > 2 && Math.min(m.bottom, n.bottom) - Math.max(m.top, n.top) > 2) r.push(`pisa ${a} ${c}`); })); return r.join(' | ') || 'limpio';
    });
    if (nivel === 'todos') { let n = 0; await p.evaluate(() => (window as any).__ec.ui.showLevelSelect(0)); await p.waitForTimeout(3000); for (let i = 0; i < 44; i++) { await p.waitForTimeout(700); const r = await repasa(); if (r !== 'limpio') { n++; console.log(w, h, 'paso', i, r); } await p.evaluate(() => (window as any).__ec.ui.act('right')); } console.log(w, h, lang, como, 'con fallo', n); continue; }
    console.log(w, h, await repasa()); await p.screenshot({ path: `tools/shots/out/viaje_${como}_${lang}_${w}${nivel && '_' + nivel}.jpg`, type: 'jpeg', quality: 88 });
  }
  await b.close();
}
