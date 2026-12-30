// ¿Se ve la marca de caída (src/fx/diana.ts)? El piloto automático salta y la carrera se para con la nave en el aire; foto con marca y sin ella, y cuánto cambia. Con la interfaz a la vista, como la ve quien juega. Uso: node tools/shots/marca.ts "0 3" 5190 "2 4" [fotos por mapa] [extra de la dirección] → out/marca_<nivel>_q<q>_<n>.png
import { chromium } from 'playwright-core'; import { mkdirSync } from 'node:fs'; mkdirSync('tools/shots/out', { recursive: true });
const [, , L = '0', P = '5190', Q = '2 4', N = '3', X = ''] = process.argv, b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const uno = async (lv: string, q: string) => {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), O: string[] = [];
  await p.addInitScript(() => { const W = window as any; let G: any; W.__para = false; W.__sigue = 0; Object.defineProperty(W, '__ec', { configurable: true, get: () => G, set(v) { G = v; const play = v.play; v.play = async function (...a: any[]) { await play.apply(this, a); const f = Object.getPrototypeOf(this).frame; let e = 0;
    this.frame = function () { if (W.__para) return f.call(this, 1e-5); f.call(this, 1 / 60); if (W.__sigue > 0) { W.__sigue--; return; } const M = this.diana, st = this.st; if (this.mode === 'run' && st.mode === 1 && M.mesh.visible && M.fuerza.value > 0.9) { if (++e > 6) { e = 0; W.__para = true; } } else e = 0; }; }; } }); });
  await p.goto(`http://localhost:${P}/?q=${q}&nivel=${lv}&auto=80${X}`);
  for (let i = 0; i < +N; i++) {
    if (!(await p.waitForFunction(() => (window as any).__para, null, { timeout: 80000, polling: 50 }).then(() => 1, () => 0))) { O.push('sin salto a la vista'); break; }
    await p.waitForTimeout(700);
    const s = await p.evaluate(() => { const g = (window as any).__ec, M = g.diana, v = M.mesh.position.clone().project(g.camera); return { s: Math.round(g.st.s), lejos: +(g.ship.root.position.distanceTo(M.mesh.position)).toFixed(1), x: v.x, y: v.y }; });
    const A = (await p.screenshot({ path: `tools/shots/out/marca_${lv}_q${q}_${i}.png` })).toString('base64'); await p.evaluate(() => (window as any).__ec.diana.mesh.scale.setScalar(0)); await p.waitForTimeout(400); const B = (await p.screenshot()).toString('base64');
    const d = await p.evaluate(async ([A, B, x, y]) => { const [a, c] = await Promise.all([A, B].map(async (s) => { const m = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()), c = new OffscreenCanvas(m.width, m.height).getContext('2d')!; c.drawImage(m, 0, 0); return c.getImageData(0, 0, m.width, m.height); })) as [ImageData, ImageData]; const X = ((x as number) + 1) / 2 * a.width, Y = (1 - (y as number)) / 2 * a.height; let n = 0, mx = 0; for (let j = Math.max(0, Y - 60 | 0); j < Math.min(a.height, Y + 60); j++) for (let i = Math.max(0, X - 130 | 0); i < Math.min(a.width, X + 130); i++) { const k = (j * a.width + i) * 4, d = Math.abs(a.data[k]! - c.data[k]!) + Math.abs(a.data[k + 1]! - c.data[k + 1]!) + Math.abs(a.data[k + 2]! - c.data[k + 2]!); if (d > 40) n++; mx = Math.max(mx, d); } return { px: Math.round(X), py: Math.round(Y), cambian: n, maximo: mx }; }, [A, B, s.x, s.y] as const);
    O.push(`m ${s.s} a ${s.lejos} m de la nave, en ${d.px},${d.py}: cambian ${d.cambian} puntos, máximo ${d.maximo}`); await p.evaluate(() => { const W = window as any; W.__ec.diana.mesh.scale.setScalar(1); W.__sigue = 90; W.__para = false; });
  } console.log(`nivel ${lv} q=${q}\n   ` + O.join('\n   ')); await p.close();
};
for (const lv of L.split(' ')) await Promise.all(Q.split(' ').map((q) => uno(lv, q)));
await b.close();
