// Varios caudillos seguidos en el juego, uno por fila: a 60 m, de cerca y su espalda sin las cinco piezas. node tools/shots/jefe_lomo.ts <etiqueta> "7 9 0" → out/lomo_<etiqueta>_<n>.jpg
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const tag = process.argv[2] ?? 'x', b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), seen = new Set<string>();
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || /caudillo/.test(m.text())) seen.add(m.text().slice(0, 500)); }); p.on('pageerror', (e) => seen.add('[excepción] ' + e.message + (e.stack ?? '').slice(0, 400)));
for (const n of (process.argv[3] ?? '0').split(' ')) { await p.goto(`http://localhost:${process.env.PUERTO ?? 5191}/?q=2&nivel=${process.env.NIVEL ?? 25}&auto=62&jefe=${n}`); await p.waitForFunction(() => (window as any).__ready && (window as any).__ec?.mode === 'run', undefined, { timeout: 90000 });
const lam = await p.evaluate(async () => {
  const g = (window as any).__ec, d = g.lv.duelo, s0 = d.s0 - 250; g.pilot = (st: any, i: any) => { st.fuel = 90; st.v = st.thr = 40; i.dir = 0; i.steer = 0; i.jump = false; }; g.st.s = g.prev.s = s0; g.st.x = g.prev.x = 0; g.st.v = 40; g.camInit = true; g.raiders.reset(s0);
  const J = g.raiders.guion.jefe, pi = g.pipe, was = pi.render.bind(pi), c = g.camera, V = c.position.constructor, l = document.createElement('canvas'); l.width = 1920; l.height = 360; const k = l.getContext('2d')!; let n = 0, i = 0; const T: [number, number, number, boolean][] = [[0, -6, 62, true], [9, -1, 40, true], [0, 34, 27, false]];
  await new Promise<void>((fin) => { setTimeout(fin, 30000); pi.render = (dt: number) => { n++; if (n > 70 && i < T.length) { const [x, y, z, con] = T[i]!; if (!con) for (const q of J.pz.slice(0, 5)) q.o.visible = false; const o = new V(x, y, z).applyQuaternion(J.c.quaternion).add(J.c.position); c.position.copy(o); c.up.set(0, 1, 0); c.lookAt(J.c.position); c.fov = 50; c.updateProjectionMatrix(); c.updateMatrixWorld(true); was(dt); if (n > 78 + i * 8) { k.drawImage(g.canvas, i * 640, 0, 640, 360); i++; if (i === T.length) fin(); } } else was(dt); }; });
  g.pilot = null; return l.toDataURL('image/jpeg', 0.9);
});
writeFileSync(`tools/shots/out/lomo_${tag}_${n}.jpg`, Buffer.from(lam.split(',')[1]!, 'base64')); }
console.log([...seen].join('\n') || 'consola limpia'); await b.close();
