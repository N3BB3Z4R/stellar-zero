// ¿Se queda algo en NaN al caer varias veces seguidas? Un mapa por mundo, cinco caídas en cada uno; mira la nave, la Cosechadora y las luces en cada fotograma.
// node tools/shots/velo-nan.ts [puerto] ["1:3900 4 7 …" (nivel:desde)] [caídas] [páginas]
import { chromium } from 'playwright-core';
const [, , P = '5191', LS = '1:3900 4 7 41 9 12 48 15 44 18 21 30 33 36', N = '5', K = '2'] = process.argv, cola = LS.split(' '), t0 = Date.now(); let malos = 0;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const mapa = async (q: string) => {
  const [lv, en] = q.split(':'), p = await b.newPage({ viewport: { width: 480, height: 300 } }); try {
    await p.goto(`http://localhost:${P}/?q=1&nivel=${lv}&en=${en ?? 1500}`); await p.waitForFunction(() => { const g = (window as any).__ec; return g?.env && !g.busy && !g.prep && ['intro', 'run'].includes(g.mode); }, null, { timeout: 60000 });
    await p.evaluate(() => { const g = (window as any).__ec, W = (window as any).__nan = { n: 0, ult: false, que: '' }, mira = () => { const h = g.hunter, L: string[] = []; if (![g.st.s, g.st.x, g.st.y].every(Number.isFinite)) L.push('nave'); if (h && ![h.Y, h.d, h.root.position.x].every((v: number) => v === undefined || Number.isFinite(v))) L.push('cosechadora'); if (!Number.isFinite(g.camera.position.x)) L.push('camara'); W.ult = L.length > 0; if (L.length) { W.n++; W.que ||= L.join('+'); } requestAnimationFrame(mira); }; mira(); });
    await p.keyboard.down('ArrowUp'); let c = 0; const fin = Date.now() + 32000;
    while (c < +N && Date.now() < fin) { await p.waitForFunction(() => (window as any).__ec.mode === 'run', null, { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(250); const k = c % 2 ? 'ArrowRight' : 'ArrowLeft', n = await p.evaluate(() => (window as any).__ec.vd.caidas); await p.keyboard.down(k); await p.waitForFunction((m) => (window as any).__ec.vd.caidas > m, n, { timeout: 8000 }).then(() => c++).catch(() => {}); await p.keyboard.up(k); }
    await p.waitForTimeout(1500); const r: any = await p.evaluate(() => ({ ...(window as any).__nan, id: (window as any).__ec.lv.id, s: Math.round((window as any).__ec.st.s) })); if (r.n) malos++; console.log(`${lv} ${r.id} s=${r.s} caídas ${c}: ${r.n ? `NaN en ${r.n} fotogramas (${r.que})${r.ult ? ', SE QUEDA' : ''}` : 'bien'}`);
  } catch (e) { console.log(lv, 'error', String(e).slice(0, 120)); } await p.close(); };
await Promise.all(Array.from({ length: +K }, async () => { for (let q; (q = cola.shift()); ) await mapa(q); })); console.log(`puerto ${P}: ${malos} mapas con NaN, ${Math.round((Date.now() - t0) / 1000)} s`); await b.close();
