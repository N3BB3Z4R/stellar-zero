// ¿Le llegan al sonido las reglas de cada mundo en la partida de verdad? Sienta la nave antes de cada rama, cráter o tramo de agua, la lleva y apunta las llamadas y los errores.
// Uso: PUERTO=5290 node tools/shots/enchufe.ts <nivel> [segundos]
import { chromium } from 'playwright-core'; const [, , lv = '39', sec = '14'] = process.argv;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }), E = new Set<string>();
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') E.add(m.text().slice(0, 300)); }); p.on('pageerror', (e) => E.add('ERR ' + (e.stack ?? e.message).slice(0, 400)));
try {
  await p.goto(`http://localhost:${process.env.PUERTO ?? 5191}/?q=1&nivel=${lv}&auto=80`); await p.waitForFunction(() => (window as any).__ready && (window as any).__ec?.mode === 'run', undefined, { timeout: 90000 }); await p.mouse.click(480, 270); await p.keyboard.press('Shift');
  console.log(lv, await p.evaluate(async (sec) => {
    const g = (window as any).__ec, A = g.audio, lv = g.lv, L: Record<string, any> = {}, t00 = performance.now(); while (!A.medio && performance.now() - t00 < 30000) await new Promise((r) => setTimeout(r, 100));
    for (const n of ['rama', 'crater', 'sumerge', 'vacio']) { const f = A[n].bind(A); A[n] = (...a: any[]) => { const k = typeof a[0] === 'string' ? n + ' ' + a[0] : n, v = typeof a[0] === 'string' ? a[1] : a[0], q = (L[k] ??= { veces: 0, con_valor: 0, max: 0 }); q.veces++; if (v) q.con_valor++; q.max = Math.max(q.max, +(+v).toFixed(2)); return f(...a); }; }
    const zonas = [...(lv.ramas ?? []), ...(lv.crateres ?? []), ...(lv.aguas ?? [])].slice(0, 3), dB: number[] = [];
    let salta = false; const ev = A.event.bind(A); A.event = (e: any) => { if (e.t === 'rama') (L['hoja'] ??= { veces: 0 }).veces++; return ev(e); };
    for (const z of zonas) {
      const s0 = Math.max(5, z.s0 - 25), f = lv.blocks.find((q: any) => q.role === 'floor' && q.s0 <= s0 && q.s1 > s0), y = f ? f.y0 : 0, cx = z.x0 !== undefined ? (z.x0 + z.x1) / 2 : z.cx ?? 0;
      g.pilot = (st: any, inp: any) => { st.fuel = 90; st.shield = 100; inp.thr = 0; const q = st.ramas?.[st.ramas.length - 1]; inp.jump = salta = !!q && st.t - q[1] > 1.15 && st.t - q[1] < 1.4; const X = z.W ? z.cx + z.f + 0.6 * (z.W - z.f) : cx; inp.dir = st.x < X - 2 ? 1 : st.x > X + 2 ? -1 : 0; };
      for (const e of [g.st, g.prev]) { e.s = s0; e.x = f ? Math.max(f.x0 + 3, Math.min(f.x1 - 3, cx)) : cx; e.y = y; e.v = e.thr = 80; e.mode = 0; e.vy = 0; } g.camInit = true;
      const t0 = performance.now(); while (performance.now() - t0 < (sec * 1000) / Math.max(1, zonas.length)) await new Promise(requestAnimationFrame);
    }
    return JSON.stringify({ sonido: A.ctx?.state, banda: !!A.medio, mundo: A.world, zonas: zonas.length, vacio_de_serie: A.medio?.hueco ?? A.medio?.vac, L }, null, 1);
  }, +sec));
} catch (e) { console.log('fallo', String(e).slice(0, 400)); }
console.log([...E].join('\n') || 'consola limpia'); await b.close();
