// ¿Se dibuja cada pieza que se mueve donde la tiene la simulación, también después de haberse hundido y reaparecer? En cada control de cada mapa: pisa todo lo que hay por delante, lo deja caer, choca, reaparece y compara.
// Uso: node tools/shots/reaparece.ts "2 3" [--port 5180] [--foto]   → una línea por mapa; con --foto, out/re_<nivel>_<control>.jpg
import { chromium } from 'playwright-core';
const A = process.argv, arg = (n: string, d: string) => { const i = A.indexOf('--' + n); return i > 0 ? A[i + 1]! : d; }, niveles = (A[2] ?? '2 3').split(' ').map(Number), foto = A.includes('--foto');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: foto ? 1280 : 480, height: foto ? 720 : 270 } }), seen = new Set<string>();
p.on('console', (m) => { if (m.type() === 'error') seen.add(m.text().slice(0, 300)); }); p.on('pageerror', (e) => seen.add('[excepción] ' + e.message + (e.stack ?? '').slice(0, 300)));
let primero = true, fallos = 0; const t0 = Date.now(); await p.goto(`http://localhost:${arg('port', process.env.PUERTO ?? '5180')}/?q=0&nivel=${niveles[0]}&auto=62`);
for (const n of niveles) {
  if (!primero) await p.evaluate(async (k) => { const g = (window as any).__ec; g.pilot = (st: any) => { st.dead = 0; st.s = 40; st.v = 40; st.y = 3; st.vy = 0; }; /* el del mapa de antes la dejaría pasada la meta de uno más corto */ g.st.s = 300; Object.assign(g.prev, g.st); await g.play(k); }, n);
  const ok = await p.waitForFunction((k) => { const g = (window as any).__ec; return (window as any).__ready && g?.mode === 'run' && g.levelIndex === k && !g.espera; }, n, { timeout: 240000, polling: 200 }).then(() => true, () => false); if (!ok) { console.log(`${n}: no arrancó`); fallos++; break; } primero = false;
  const r = await p.evaluate(async (cap) => {
    const g = (window as any).__ec, lv = g.lv, raf = () => new Promise((q) => requestAnimationFrame(q)), malas = new Map<number, string>(); let miradas = 0;
    g.raiders.update = () => {}; if (g.raiders.g) g.raiders.g.visible = false; g.st.t += 60; Object.assign(g.prev, g.st); // con el reloj a cero, una marca de hace tres segundos sale negativa y no cuenta
    // centro de lo dibujado, por la caja de sus mallas en su sitio de verdad
    const V = g.camera.position.clone(), centro = (o: any) => { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; o.updateWorldMatrix(true, true); o.traverse((m: any) => { if (!m.isMesh || !m.geometry?.attributes?.position) return; const G = m.geometry; if (!G.boundingBox) G.computeBoundingBox(); const B = G.boundingBox; for (let i = 0; i < 8; i++) { V.set(i & 1 ? B.max.x : B.min.x, i & 2 ? B.max.y : B.min.y, i & 4 ? B.max.z : B.min.z).applyMatrix4(m.matrixWorld); x0 = Math.min(x0, V.x); x1 = Math.max(x1, V.x); y0 = Math.min(y0, V.y); y1 = Math.max(y1, V.y); z0 = Math.min(z0, V.z); z1 = Math.max(z1, V.z); } }); return [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]; };
    const quieta = (id: number) => { const q = lv.blocks[id]; return q.trigger && !q.motion && !q.flota && q.trigger.type === 'collapse'; };
    const M = g.track.movers.filter((m: any) => quieta(m.b.id)), antes = new Map<number, number[]>(M.map((m: any) => { const v = m.obj.visible; m.obj.visible = true; const c = centro(m.obj); m.obj.visible = v; return [m.b.id, c]; })), arcos = g.env.arches.filter((a: any) => a.n), fotos: number[] = [];
    const vistas = new Set<number>(), lejos = M.filter((m: any) => ![40, ...arcos.map((a: any) => a.s)].some((s) => m.b.s0 > s - 20 && m.b.s0 < s + 700)).map((m: any) => ({ s: Math.max(40, m.b.s0 - 150), n: 0 })); // las que no tienen un control cerca, también
    for (const a of [{ s: 40, n: 0 }, ...arcos, ...lejos]) {
      const L = M.filter((m: any) => m.b.s0 > a.s - 20 && m.b.s0 < a.s + 700 && (a.n || !vistas.has(m.b.id))); if (!L.length) continue; for (const m of L) vistas.add(m.b.id);
      g.pilot = (st: any) => { st.dead = 0; st.s = a.s; st.v = 40; st.y = 3; st.vy = 0; st.fuel = 80; st.shield = 100; }; for (let i = 0; i < 4; i++) await raf();
      g.st.marks = [...g.st.marks.filter((q: any) => !L.some((m: any) => m.b.id === q[0])), ...L.map((m: any) => [m.b.id, g.st.t - 3])]; for (let i = 0; i < 6; i++) await raf(); // hundidas a medias, que es cuando se dibujan torcidas
      g.st.marks = []; for (let i = 0; i < 4; i++) await raf(); // y como al reaparecer: sin marcas
      for (const m of L) { miradas++; const c = centro(m.obj), o = antes.get(m.b.id)!, d = Math.hypot(c[0]! - o[0]!, c[1]! - o[1]!, c[2]! - o[2]!); if (d > 0.5 || (!m.obj.visible && m.b.s0 < g.st.s + 300)) malas.set(m.b.id, `${m.b.s0}-${m.b.s1}: ${m.obj.visible ? '' : 'sin dibujar, '}a ${d.toFixed(0)} m de su sitio`); }
      if (cap) fotos.push(a.n);
    }
    return { id: lv.id, hay: M.length, vistas: vistas.size, miradas, malas: [...malas.values()], fotos };
  }, foto);
  fallos += r.malas.length; console.log(`${n} ${r.id}: ${r.hay} que se hunden, ${r.vistas} vistas, ${r.miradas} comprobaciones, ${r.malas.length} mal${r.malas.length ? ' · ' + r.malas.slice(0, 6).join(' · ') : ''}`);
}
console.log(`${fallos} fallos · ${((Date.now() - t0) / 1000).toFixed(0)} s`); console.log([...seen].slice(0, 5).join('\n') || 'consola limpia'); await b.close(); process.exit(fallos ? 1 : 0);
