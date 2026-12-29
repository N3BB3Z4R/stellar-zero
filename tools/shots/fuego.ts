// Explosiones fotograma a fotograma: para el reloj del juego y lo mueve a mano, así cada captura cae en su instante exacto y con los mismos dados.
// node tools/shots/fuego.ts <nivel> <escena[,escena…]> <metro> <segundos,...> [--v 62] [--tag x] [--size 1600x900] [--port 5191] [--recorte x0,y0,x1,y1 en fracciones]
// escenas: boom:<k>[:metros delante[:lado]], wasp|moto|buggy|truck|hound|vulture|urchin (lo pone y lo revienta) y boss (su muerte entera)
import { chromium } from 'playwright-core';
const A = process.argv, arg = (n: string, d: string) => { const i = A.indexOf('--' + n); return i > 0 ? A[i + 1]! : d; }, [lv, scenes, from, ts] = [A[2]!, A[3]!.split(','), +(A[4] ?? 300), (A[5] ?? '0.03,0.15,0.4,0.8,1.5,3').split(',').map(Number)], [W, H] = arg('size', '1600x900').split('x').map(Number) as [number, number], tag = arg('tag', ''), rc = arg('recorte', '').split(',').map(Number);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: W, height: H } }); const seen = new Map<string, number>(); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { const k = m.text().slice(0, 500); seen.set(k, (seen.get(k) ?? 0) + 1); } }); p.on('pageerror', (e) => seen.set('[excepción] ' + e.message + (e.stack ?? '').slice(0, 300), 1));
const fin = async (m: string, c = 1) => { console.log(m); for (const [k, n] of seen) console.log(n + '×', k); await b.close(); process.exit(c); };
await p.goto(`http://localhost:${arg('port', process.env.PUERTO ?? '5191')}/?q=${arg('q', '2')}&nivel=${lv}&auto=${arg('v', '62')}`);
for (let i = 0; ; i++) { if (await p.evaluate(() => !!((window as any).__ready && (window as any).__ec?.raiders))) break; if (i > 100 || [...seen.keys()].some((k) => k.startsWith('[excepción]'))) await fin('no arrancó'); await p.waitForTimeout(400); }
await p.evaluate(() => { (window as any).__ec.raiders.cartel = []; });
for (const sc of scenes) {
  const at = from + scenes.indexOf(sc) * +arg('paso', '420');
  await p.waitForFunction((s) => (window as any).__ec.st.s >= s, at, { timeout: 60000, polling: 16 }).catch(() => fin('no llegó al metro pedido'));
  await p.evaluate((sc) => {
    const w = window as any, g = w.__ec, r = g.raiders, [k, a, d, l] = sc.split(':'); g.renderer.setAnimationLoop(null); let z = 12345; w.__R ??= Math.random; Math.random = () => { z = (z * 1664525 + 1013904223) >>> 0; return z / 4294967296; };
    w.__paso = async (n: number) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } };
    w.__go = async () => { const st = g.st;
      if (k === 'boom') { const q = r.ship.clone().addScaledVector(r.F, +(d ?? 34)).addScaledVector(r.R, +(l ?? 5)).addScaledVector(r.U, 1); r.boom(q, +a); return; }
      const e = r.put(k, st, st.s, st.x, 1, 0, 1); if (!e) throw new Error('no cabe ' + k);
      const lejos = k === 'boss' ? 34 : 24; for (let i = 0; i < 420 && !(e.s - g.st.s > lejos * 0.55 && e.s - g.st.s < lejos * 1.7 && e.t > 1 && e.mode !== 1); i++) await w.__paso(1);
      if (k === 'boss') r.hurt(e, 999, g.st); else r.wreck(e); };
  }, sc);
  await p.evaluate(() => (window as any).__go()); let t = 0, i = 0; const nm = sc.replace(/[:.]/g, '');
  for (const x of ts) { const n = Math.max(1, Math.round((x - t) * 60)); t += n / 60; await p.evaluate((n) => (window as any).__paso(n), n); await p.evaluate(() => new Promise(requestAnimationFrame)); await p.screenshot({ path: `tools/shots/out/f${tag}_${lv}_${nm}_${i++}.jpg`, type: 'jpeg', quality: 90, ...(rc.length === 4 ? { clip: { x: rc[0]! * W, y: rc[1]! * H, width: (rc[2]! - rc[0]!) * W, height: (rc[3]! - rc[1]!) * H } } : {}) }); }
  await p.evaluate(() => { const w = window as any, g = w.__ec; Math.random = w.__R; let l = performance.now(); g.renderer.setAnimationLoop(() => { const n = performance.now(); g.frame((n - l) / 1000); l = n; }); });
}
await fin('hecho ' + scenes.join(' ') + ' en el metro ' + (await p.evaluate(() => Math.round((window as any).__ec.st.s))), 0);
