// Corre con el piloto en dos mapas, lo tira a propósito, baja el fichero con F8 y enseña el aviso y la pausa. Uso: node tools/shots/diario.ts [puerto]  → out/diario.json, out/diario_f8.jpg, out/diario_pausa.jpg, out/diario_ajustes.jpg
import { chromium } from 'playwright-core';
const port = process.argv[2] ?? process.env.PUERTO ?? '5232', b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1600, height: 900 }, acceptDownloads: true }), seen = new Set<string>();
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') seen.add(m.text().slice(0, 300)); }); p.on('pageerror', (e) => seen.add('[excepción] ' + e.message));
for (const lv of [21, 0]) {
  await p.goto(`http://localhost:${port}/?q=0&nivel=${lv}&auto=80`); await p.waitForFunction(() => (window as any).__ready && (window as any).__ec?.mode === 'run', undefined, { timeout: 60000 });
  // a los 250 m se va de lado hasta caer, dos veces; y 3 s con las manos quietas
  await p.evaluate(() => { const g = (window as any).__ec, piloto = g.pilot; let caidas = 0, muerto = false; g.pilot = (st: any, i: any) => { piloto(st, i); if (st.dead) return; if (muerto) muerto = false; if (st.s > 250 && caidas < 2) { i.dir = 1; i.jump = false; i.turbo = false; } }; (window as any).__caidas = () => { if (g.mode === 'dead' && !muerto) { muerto = true; caidas++; } if (g.mode !== 'dead') muerto = false; return caidas; }; });
  await p.waitForFunction(() => (window as any).__caidas() >= 2 && (window as any).__ec.mode === 'run', undefined, { polling: 'raf', timeout: 60000 }).catch(() => seen.add(`sin dos caídas en ${lv}`));
  await p.waitForTimeout(5000);
  console.log(lv, await p.evaluate(() => { const g = (window as any).__ec; return `s ${g.st.s.toFixed(0)} modo ${g.mode} caídas ${g.vd.caidas}`; }));
}
const baja = p.waitForEvent('download', { timeout: 10000 }); await p.keyboard.press('F8'); const d = await baja; await d.saveAs('tools/shots/out/diario.json'); console.log('bajado', d.suggestedFilename());
await p.screenshot({ path: 'tools/shots/out/diario_f8.jpg', type: 'jpeg', quality: 85 });
await p.keyboard.press('Escape'); await p.waitForTimeout(900); await p.screenshot({ path: 'tools/shots/out/diario_pausa.jpg', type: 'jpeg', quality: 85 });
await p.getByText(/^(Settings|Ajustes)$/).first().click(); await p.waitForTimeout(700); await p.screenshot({ path: 'tools/shots/out/diario_ajustes.jpg', type: 'jpeg', quality: 85 });
console.log([...seen].join('\n') || 'consola limpia'); await b.close();
