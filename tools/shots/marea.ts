// La línea de marea, en serie y con la física de verdad. node tools/shots/marea.ts <nivel> <metro de salida> <velocidad> <segundos,…> [etiqueta]  → out/ma_<etiqueta>_<i>.jpg. La nave va recta, sin saltar. X=-12 la manda a esa columna mientras vuela; X=99, por el carril firme.
import { writeFileSync } from 'node:fs'; import { chromium } from 'playwright-core';
const [, , nivel, metro, vel, ts, tag = 'a'] = process.argv, b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), seen = new Set<string>();
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') seen.add(m.text().slice(0, 600)); }); p.on('pageerror', (e) => seen.add('[excepción] ' + e.message));
await p.goto(`http://localhost:${process.env.PUERTO ?? 5274}/?q=2&nivel=${nivel}`); await p.waitForFunction(() => (window as any).__ready && (window as any).__ec?.mode === 'run', undefined, { timeout: 120000 });
const r = await p.evaluate(async ([s0, v, T, X]) => {
  const g = (window as any).__ec, out: string[] = [], log: string[] = [], c = document.createElement('canvas'); c.width = 960; c.height = 540; const k = c.getContext('2d')!;
  g.pilot = (st: any, inp: any) => { st.fuel = 90; st.shield = 100; st.thr = v; inp.thr = 0; inp.jump = false;
    if (X < 90) { inp.dir = st.mode === 1 && Math.abs(st.x - X) > 1 ? Math.sign(X - st.x) : 0; return; }
    // X=99: por el carril firme, y salta los huecos que tenga
    const suelo = (q: number) => g.lv.blocks.filter((b: any) => b.role === 'floor' && !b.trigger && b.s0 <= q && b.s1 > q && Math.abs(b.y0 - st.y) < 2.5 && (b.seco || !(g.lv.mareas ?? []).some((m: any) => q > m.s0 && q < m.s1))), F = suelo(st.s + v * 0.3); inp.jump = st.mode === 0 && !suelo(st.s + 9).length; if (!F.length) { inp.dir = 0; return; }
    const a = Math.min(...F.map((b: any) => b.x0)), z = Math.max(...F.map((b: any) => b.x1)), q = Math.min(Math.max(st.x, a + 2.6), z - 2.6), e = q - st.x - st.vx * 0.09; inp.dir = Math.abs(e) > 0.35 ? Math.sign(e) : 0; };
  g.st.s = g.prev.s = s0; let y = 0, x = 0; for (const q of g.lv.blocks) if (q.role === 'floor' && q.s0 <= s0 && q.s1 > s0) { y = q.y0; if (X > 90 && q.seco) x = (q.x0 + q.x1) / 2; } g.st.x = g.prev.x = x; g.st.y = g.prev.y = y; g.st.vy = 0; g.st.mode = 0; g.st.v = v; g.camInit = true; g.raiders.reset(s0); const t0 = g.st.t;
  let i = 0; const pi = g.pipe, was = pi.render.bind(pi); let fin: () => void; const listo = new Promise<void>((r) => { fin = r; setTimeout(r, 40000); });
  pi.render = (d: number) => { was(d); const t = g.st.t - t0; if (i < T.length && t >= T[i]!) { k.drawImage(g.canvas, 0, 0, 960, 540); out.push(c.toDataURL('image/jpeg', 0.88)); log.push(`${t.toFixed(2)} s · m ${Math.round(g.st.s)} · x ${g.st.x.toFixed(1)} y ${g.st.y.toFixed(1)} · modo ${g.st.mode} · ${Math.round(g.st.v)} m/s · muerto ${g.st.dead}`); i++; if (i >= T.length) fin(); } };
  await listo; pi.render = was; return { out, log };
}, [+metro!, +vel!, ts!.split(',').map(Number), +(process.env.X ?? 0)] as [number, number, number[], number]);
r.out.forEach((d, i) => writeFileSync(`tools/shots/out/ma_${tag}_${i}.jpg`, Buffer.from(d.split(',')[1]!, 'base64'))); console.log(r.log.join('\n')); console.log(seen.size ? [...seen].join('\n') : 'consola limpia'); await b.close();
