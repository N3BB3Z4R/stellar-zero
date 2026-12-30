// Triángulos por fotograma, repartidos por pasada y por objeto: quién los gasta. Uso: [POR=8: y las 8 primeras filas de cada pasada] node tools/shots/triangulos.ts "<nivel:metro> …" [puerto] [filas]
import { chromium } from 'playwright-core';
const list = (process.argv[2] ?? '0:600').split(' '), port = process.argv[3] ?? process.env.PUERTO ?? '5180', rows = +(process.argv[4] ?? 16);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const x of list) {
  const [lv, at] = x.split(':'), p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  await p.goto(`http://localhost:${port}/?q=2&nivel=${lv}&auto=80`);
  await p.waitForFunction(() => (window as any).__ready && (window as any).__ec?.mode === 'run' && (window as any).__ec.st.s > 60, undefined, { timeout: 150000, polling: 100 });
  console.log(`== nivel ${lv}, metro ${at}\n` + await p.evaluate(async ([at, rows, por]) => {
    const tam = (G: any, q: any) => { if (!G.boundingBox) G.computeBoundingBox(); const b = G.boundingBox, s = b ? [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map((v: number) => v.toFixed(0)).join('×') : '?'; return `[${q ? Math.round(q.vertexCount / 3) : 0} t × ${q?.instanceCount ?? 1}, ${s} m, ${G.userData?.pieza ?? ''}]`; };
    const g = (window as any).__ec, raf = () => new Promise((r) => requestAnimationFrame(r));
    g.st.s = at - 90; Object.assign(g.prev, g.st); g.act.reset(g.st.s); g.hunter.reset(g.st.s); g.camInit = true; Object.defineProperty(g.st, 'hp', { value: 9, writable: true, configurable: true });
    for (let i = 0; i < 400 && g.st.s < at; i++) await raf();
    const B = g.renderer.backend, d = B.draw, P = new Map<string, Map<string, number>>(), T = new Map<string, number>(); let on = false; const N = 6;
    B.draw = function (ro: any, info: any) {
      if (on) {
        const q0 = ro.getDrawParameters?.(), n = q0 ? (q0.vertexCount / 3) * q0.instanceCount : 0, c = ro.camera, pass = (ro.context.renderTarget?.texture?.name || 'pantalla') + ' ' + ro.context.width + '×' + ro.context.height + ' ' + (c.isOrthographicCamera ? 'orto ' + Math.round(c.right - c.left) : 'persp');
        let o = ro.object, path = o.name || '', q = o.parent; while (!path && q) { path = q.name || ''; q = q.parent; }
        const k = `${ro.material.name || ro.material.type} «${path || o.type}${ro.object.userData.pieza ? ' ' + ro.object.userData.pieza : ''}» g${ro.geometry.name || ro.geometry.id} ${tam(ro.geometry, q0)}`, m = P.get(pass) ?? P.set(pass, new Map()).get(pass)!;
        m.set(k, (m.get(k) ?? 0) + n); T.set(k, (T.get(k) ?? 0) + n);
      }
      return d.call(this, ro, info);
    };
    await raf(); on = true; for (let i = 0; i < N; i++) await raf(); on = false; B.draw = d;
    const f = (v: number) => (v / N / 1000).toFixed(0).padStart(6), sum = (m: Map<string, number>) => [...m.values()].reduce((a, v) => a + v, 0);
    return `en s ${g.st.s.toFixed(0)}: total ${f(sum(T))} mil\n` + [...P].map(([k, m]) => [k, sum(m)] as const).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `■${f(n)} ${k}` + [...P.get(k)!].sort((a, b) => b[1] - a[1]).slice(0, por).map(([q, v]) => `\n    ${f(v)} ${q}`).join('')).join('\n') + '\n' + [...T].sort((a, b) => b[1] - a[1]).slice(0, rows).map(([k, v]) => `  ${f(v)} ${k}`).join('\n');
  }, [+(at ?? 600), rows, +(process.env.POR ?? 0)] as const));
  await p.close();
}
await b.close();
