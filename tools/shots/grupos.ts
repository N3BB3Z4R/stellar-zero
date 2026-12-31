// Quién gasta los triángulos y los dibujos de un fotograma entero en Móvil, por pasada (escena, sombra, retrovisor, resto) y por grupo. Cuenta cada dibujo en el motor, así que no se le escapa ninguna pasada.
// node tools/shots/grupos.ts "0@1500 10@5600" [puerto] [cuántos grupos enseñar por pasada] [parámetros extra]
import { chromium } from 'playwright-core';
const [, , ps = '0@1500', port = '5180', top = '14', extra = ''] = process.argv, foto = process.env.FOTO, q = process.env.Q ?? '4';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const pt of ps.split(' ')) {
  const [lv, m = '1500'] = pt.split('@'), cx = await b.newContext({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2.625, hasTouch: true, isMobile: true }), p = await cx.newPage(); p.on('pageerror', (e) => console.log('EXC', e.message.slice(0, 300)));
  try {
    await p.goto(`http://localhost:${port}/?q=${q}&nivel=${lv}&auto=80${extra}`); await p.waitForFunction(() => (window as any).__ready && (window as any).__ec?.mode === 'run', undefined, { timeout: 120000, polling: 100 });
    const r = await p.evaluate(async ([M, top]) => {
      const g = (window as any).__ec, R = g.renderer, B = R.backend, rd = g.pipe.render, d0 = B.draw; R.setAnimationLoop(null); R.frameAutoUpdate = false; { const f0 = g.frame.bind(g); g.frame = (d: number) => { R.updateFrame(); return f0(d); }; } /* three pinta la sombra una vez por número de fotograma, y ese número solo avanza con la pantalla: sin esto se cuentan sombras de menos */ g.pipe.render = () => {}; const t1 = performance.now(); while (g.st.s < M! && g.mode !== 'done' && performance.now() - t1 < 60000) g.frame(1 / 45); g.pipe.render = rd;
      for (let i = 0; i < 20; i++) { g.frame(1 / 60); await new Promise((r) => setTimeout(r)); }
      // nombre de cada objeto: el campo del juego de donde cuelga (hasta tres niveles)
      const nom = new Map<any, string>(), visto = new Set<any>(); const baja = (o: any, k: string, h: number) => { if (!o || typeof o !== 'object' || visto.has(o) || h > 3 || ArrayBuffer.isView(o)) return; visto.add(o); if (o.isObject3D) { if (o !== g.scene && !nom.has(o)) nom.set(o, k); return; } const e = o instanceof Map ? [...o.entries()] : Object.entries(o); if (e.length > 400) return; for (const [c, v] of e) if (!['renderer', 'pipe', 'mats', 'assets', 'audio', 'lv', 'ui', 'st'].includes(String(c))) baja(v, k ? k + '.' + String(c) : String(c), h + 1); };
      for (let h = 0; h < 1; h++) baja(g, '', 0);
      const G = new Map<string, Map<string, { d: number; t: number; v: number; n: number; c: number }>>(), N = 12; let on = false;
      B.draw = function (ro: any, info: any) {
        if (on) { const c = ro.camera, X = ro.context, s = ro.material.isShadowPassMaterial, pa = (s ? 'sombra' : X.width === 416 ? 'retrovisor' : c.isPerspectiveCamera ? 'escena' : 'otros') + (s || !c.isPerspectiveCamera ? ` ${X.width}x${X.height} ${c.isOrthographicCamera ? 'orto ' + Math.round(c.right - c.left) : 'persp ' + Math.round(c.fov)}` : '');
          const D = ro.getDrawParameters(); if (D) { const o = ro.object, via: string[] = []; for (let x = o; x && x !== g.scene; x = x.parent) { const k = nom.get(x) || x.name; if (k) via.unshift(k); } const mat = ro.material, k = `${via.slice(0, 3).join('/') || o.type} ${o.userData.pieza ?? ''} [${mat.isShadowPassMaterial ? 'sombra' : mat.name || mat.type.replace(/Node|Material/g, '')}] ${o.isInstancedMesh ? '×n ' : ''}${ro.geometry.attributes.position?.count ?? 0}v`;
            const m = G.get(pa) ?? G.set(pa, new Map()).get(pa)!, e = m.get(k) ?? m.set(k, { d: 0, t: 0, v: 0, n: 0, c: 0 }).get(k)!, ind = !!ro.getIndirect?.(); e.d++; e.t += ind ? 0 : (D.vertexCount / 3) * D.instanceCount; e.v = Math.max(e.v, D.vertexCount / 3); e.n = Math.max(e.n, D.instanceCount); } }
        return d0.call(this, ro, info); };
      on = true; for (let i = 0; i < N; i++) { g.frame(1 / 60); await new Promise((r) => setTimeout(r)); } on = false; B.draw = d0;
      let T = 0, DD = 0; const S = [...G].map(([k, m]) => { let t = 0, d = 0; for (const e of m.values()) { t += e.t; d += e.d; } T += t; DD += d; return { k, t, d, m }; }).sort((a, b) => b.t - a.t), f = (x: number) => (x / N / 1000).toFixed(1).padStart(7) + 'k';
      return `m ${Math.round(g.st.s)}: ${f(T)} triángulos, ${(DD / N).toFixed(0)} dibujos por fotograma\n` + S.map((s) => `■ ${s.k}: ${f(s.t)}, ${(s.d / N).toFixed(1)} dibujos\n` + [...s.m].sort((a, b) => b[1].t - a[1].t).slice(0, top!).map(([k, e]) => `  ${f(e.t)} ${(e.d / N).toFixed(1).padStart(5)} d  ${Math.round(e.v)}t×${e.n}  ${k}`).join('\n')).join('\n');
    }, [+m!, +top!] as const);
    console.log('== ' + lv, r); if (q === '4') console.log('  pase de carga:', await p.evaluate(async () => { const f = '/src/render/peso.ts', c = (await import(f)).cuenta; return `${Math.round(c.antes / 1000)}k -> ${Math.round(c.despues / 1000)}k triángulos en ${c.n} mallas, ${Math.round(c.ms)} ms`; }).catch(() => 'no')); if (foto) await p.screenshot({ path: `tools/shots/out/${foto}_${lv}_${m}.png` });
  } catch (e: any) { console.log(lv, 'FALLO', String(e.message).slice(0, 300)); }
  await cx.close();
}
await b.close();
