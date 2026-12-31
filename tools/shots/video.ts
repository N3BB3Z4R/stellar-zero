// Graba trozos de una partida del robot, fotograma a fotograma y con el reloj parado entre uno y otro: sale fluido aunque el equipo vaya cargado.
// Uso: node tools/shots/video.ts <nombre> "<nivel>@<metro>+<segundos> …" [--fps 24] [--size 1280x720] [--port 5180] [--v 80] [--sin-panel]   → out/video/<nombre>_<trozo>_<n>.jpg; se monta con tools/shots/video.py
import { chromium } from 'playwright-core'; import { mkdirSync, readdirSync, rmSync } from 'node:fs';
const A = process.argv, arg = (n: string, d: string) => { const i = A.indexOf('--' + n); return i > 0 ? A[i + 1]! : d; }, nombre = A[2]!, tomas = A[3]!.split(/\s+/).map((q) => { const m = /^(\d+)@(\d+)\+([\d.]+)$/.exec(q); if (!m) throw new Error('no entiendo ' + q); return { lv: m[1]!, s: +m[2]!, dura: +m[3]! }; }), fps = +arg('fps', '24'), [W, H] = arg('size', '1280x720').split('x').map(Number) as [number, number], D = 'tools/shots/out/video';
mkdirSync(D, { recursive: true }); for (const f of readdirSync(D)) if (f.startsWith(nombre + '_')) rmSync(D + '/' + f);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
// los trozos del mismo mapa van seguidos en una sola página, y nunca más de tres páginas a la vez: con doce no arrancaba ninguna
const grupos = [...new Set(tomas.map((q) => q.lv))].map((lv) => tomas.map((q, k) => ({ ...q, k })).filter((q) => q.lv === lv).sort((a, c) => a.s - c.s));
const graba = async (G: (typeof grupos)[number]) => { const lv = G[0]!.lv;
  const p = await b.newPage({ viewport: { width: W, height: H } }), t0 = Date.now(); p.on('pageerror', (e) => console.log(lv, '[excepción]', e.message.slice(0, 200))); /* sin memoria gráfica lo iluminado sale negro sin más aviso que la consola */ let dichos = 0; p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && dichos++ < 4) console.log(lv, `[${m.type()}]`, m.text().slice(0, 260)); });
  await p.addInitScript(() => { const w = window as any, raf = w.requestAnimationFrame.bind(w), now = performance.now.bind(performance); let quieto = false, t = 0, cola: FrameRequestCallback[] = []; w.requestAnimationFrame = (f: FrameRequestCallback) => (quieto ? cola.push(f) : raf(f)); performance.now = () => (quieto ? t : now()); w.__video = { para() { t = now(); quieto = true; }, paso(ms: number) { t += ms; const c = cola; cola = []; for (const f of c) f(t); return c.length; } }; });
  await p.goto(`http://localhost:${arg('port', '5180')}/?q=2&nivel=${lv}&auto=${arg('v', '80')}`); await p.waitForFunction(() => (window as any).__ready && (window as any).__ec?.mode === 'run', undefined, { timeout: 120000 });
  if (A.includes('--sin-panel')) await p.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important }' });
  await p.evaluate(() => (window as any).__video.para()); await p.waitForTimeout(100);
  // hasta el trozo, a paso ligero y pintando: así los enemigos, la ola y las partículas llegan como en una partida de verdad
  for (const q of G) { const k = q.k; for (let s = +(await p.evaluate(() => (window as any).__ec.st.s)); s < q.s - 1; ) s = await p.evaluate(([ms, s1]) => new Promise<number>((r) => { let n = 0; const g = (window as any).__ec, uno = () => { for (let i = 0; i < 4 && g.st.s < s1; i++) (window as any).__video.paso(ms); if (++n > 60 || g.st.s >= s1) r(g.st.s); else setTimeout(uno, 0); }; uno(); }), [1000 / 24, q.s] as const);
  const N = Math.round(q.dura * fps); let caidas = 0; for (let i = 0; i < N; i++) { caidas = await p.evaluate((ms) => { (window as any).__video.paso(ms); return (window as any).__ec.attempts ?? 0; }, 1000 / fps); await p.screenshot({ path: `${D}/${nombre}_${k}_${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 }); }
  console.log(`trozo ${k}: nivel ${q.lv}, m ${q.s}, ${N} fotogramas, hasta el m ${await p.evaluate(() => Math.round((window as any).__ec.st.s))}, intentos ${caidas}, ${((Date.now() - t0) / 1000).toFixed(0)} s`); }
  await p.close();
};
await Promise.all([0, 1, 2].map(async () => { for (let G; (G = grupos.shift()); ) await graba(G); }));
await b.close();
