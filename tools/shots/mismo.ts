// Mismo metro y misma velocidad, para láminas de antes y después. node tools/shots/mismo.ts <etiqueta> "<nivel>:<m1>,<m2>… <nivel>:…" [v] [boom]   → out/<etiqueta>_<nivel>_<metro>.jpg
// Corre pegada al suelo, sin morir ni caerse y sin enemigos. `boom` = una explosión grande 34 m por delante, justo antes de la foto. Con metros "auto": antes del primer arco, a mitad y casi al final.
import { chromium } from 'playwright-core';
const [, , tag = 'x', lista = '0:auto', v = '80', boom = ''] = process.argv, b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), seen = new Set<string>();
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') seen.add(m.text().slice(0, 700)); }); p.on('pageerror', (e) => seen.add('[excepción] ' + e.message));
for (const it of lista.trim().split(/\s+/)) {
  const [lv, ms] = it.split(':') as [string, string]; await p.goto(`http://localhost:${process.env.PUERTO ?? '5191'}/?q=2&nivel=${lv}&auto=62`);
  if (!(await p.waitForFunction(() => (window as any).__ready && (window as any).__ec?.mode === 'run', undefined, { timeout: 70000 }).then(() => true, () => false))) { console.log(lv, 'no arrancó'); continue; }
  const M: number[] = ms === 'auto' ? await p.evaluate(() => { const g = (window as any).__ec, L = g.lv.length, a = g.env.arches.map((q: any) => q.s).sort((x: number, y: number) => x - y); return [Math.round((a.find((s: number) => s > 260) ?? 300) - 42), Math.round(L * 0.45), Math.round(L * 0.8)]; }) : ms.split(',').map(Number);
  await p.evaluate((v) => {
    const g = (window as any).__ec; g.raiders.cartel = []; for (const r of g.raiders.all) { r.on = false; r.o.visible = false; }
    g.pilot = (st: any, inp: any) => { st.v = v; st.thr = Math.min(110, v); st.turbo = v > 112; st.dead = 0; st.fuel = 80; st.shield = 100; st.vx = 0; inp.jump = false; const s = st.s; let f: any = null, fx = 0; for (const q of g.lv.blocks) { if (q.role !== 'floor' || q.s0 > s || q.s1 < s || q.motion || q.trigger) continue; const c = Math.max(q.x0 + 2, Math.min(q.x1 - 2, 0)); if (!f || Math.abs(c) < Math.abs(fx) - 0.5) { f = q; fx = c; } } if (f) { const h = f.y0 + ((f.y1 - f.y0) * (s - f.s0)) / (f.s1 - f.s0); st.x += (fx - st.x) * 0.03; if (st.y < h - 0.2 || st.y > h + 3) { st.y = h + 0.15; st.vy = 0; } } else st.vy = 0; };
  }, +v);
  for (const m of M) {
    await p.evaluate(([m, v]) => { const g = (window as any).__ec, s = m! - v! * 1.5; g.st.s = s; g.prev.s = s; g.camInit = true; g.pipe.eye.jump.value = 1; }, [m, +v]);
    if (boom) { await p.waitForFunction((s) => (window as any).__ec.st.s >= s, m - +v * 0.28, { polling: 'raf', timeout: 9000 }).catch(() => 0); await p.evaluate(() => { const r = (window as any).__ec.raiders, q = r.ship.clone().addScaledVector(r.F, 52).addScaledVector(r.R, 4).addScaledVector(r.U, 1.5); r.boom(q, 1.9); }); }
    await p.waitForFunction((s) => (window as any).__ec.st.s >= s, m, { polling: 'raf', timeout: 9000 }).catch(() => 0); await p.screenshot({ path: `tools/shots/out/${tag}_${lv}_${m}.jpg`, type: 'jpeg', quality: 90 });
    console.log(lv, m, await p.evaluate(() => { const g = (window as any).__ec; return `s ${g.st.s.toFixed(0)} y ${g.st.y.toFixed(1)} modo ${g.mode} intentos ${g.attempts}`; }));
  }
}
console.log([...seen].join('\n') || 'consola limpia'); await b.close();
