// La muestra del convoy, en serie: la nave recorre el plan del robot. node tools/shots/convoy.ts <m/s> <metro,metro,…> [etiqueta] → out/cv_<etiqueta>_<i>.jpg
// LADO=1, vista desde un lado. NIVEL=27. HORA=2, el segundo sitio. Un metro negativo mide segundos: se saca esa misma lámina medio segundo después.
import { writeFileSync } from 'node:fs'; import { chromium } from 'playwright-core'; import { convoyPrueba } from '../../src/levels/prueba-convoy.ts'; import { planLevel } from '../bot/plan.ts';
const [, , vel = '80', ms = '300,900', tag = 'x'] = process.argv, plan = planLevel(convoyPrueba(), +vel, 160)!, TI = plan.end.t / plan.n;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), seen = new Set<string>();
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') seen.add(m.text().slice(0, 1200)); }); p.on('pageerror', (e) => seen.add('[excepción] ' + e.message + (e.stack ?? '').slice(0, 500)));
await p.goto(`http://localhost:${process.env.PUERTO ?? 5238}/?q=2&nivel=${process.env.NIVEL ?? 27}&auto=62${process.env.HORA ? '&hora=' + process.env.HORA : ''}`); await p.waitForFunction(() => (window as any).__ready && (window as any).__ec?.mode === 'run', undefined, { timeout: 90000 });
const r = await p.evaluate(async ([M, S, X, Y, TI, v, lado]) => {
  const g = (window as any).__ec, out: string[] = [], log: string[] = [], c = document.createElement('canvas'); c.width = 1280; c.height = 720; const k = c.getContext('2d')!; let i = 0, listo = false;
  const en = (s: number) => { let j = 0; while (j < S.length - 1 && S[j + 1]! < s) j++; return j; };
  // se lleva la nave por el plan, con su reloj; el resto de la simulación sigue su curso
  const pone = (q: any, t: number) => { const f = Math.min(S.length - 1.001, t / TI), j = Math.floor(f), w = f - j, m = (A: number[]) => A[j]! + (A[j + 1]! - A[j]!) * w; q.s = m(S); q.x = m(X); q.y = m(Y); q.v = v; q.t = t; };
  let t0 = 0; const salta = () => { t0 = Math.max(0, en(M[i]!) * TI - 3.4); g.st.marks = []; for (const q of [g.st, g.prev]) pone(q, t0); g.camInit = true; g.raiders?.reset(g.st.s); }; salta();
  g.pilot = (st: any, inp: any) => { inp.dir = 0; inp.jump = false; inp.thr = 0; st.fuel = 90; st.shield = 100; st.dead = 0; pone(st, st.t); };
  const pi = g.pipe, was = pi.render.bind(pi); let fin: () => void; const fuera = new Promise<void>((r) => { fin = r; setTimeout(r, 50000); });
  pi.render = (d: number) => { if (lado) { const q = g.ship.root.position, C = g.camera; C.position.set(q.x + 95, 30, q.z - 10); C.up.set(0, 1, 0); C.lookAt(q.x, -2, q.z - 70); C.updateMatrixWorld(true); } was(d); if (!listo && i < M.length && g.st.s >= M[i]!) { k.drawImage(g.canvas, 0, 0, 1280, 720); out.push(c.toDataURL('image/jpeg', 0.88)); const q = g.lv.sections.filter((z: any) => z.s <= g.st.s).pop(); log.push(`${out.length - 1}: ${q?.name} +${Math.round(g.st.s - (q?.s ?? 0))} · m ${Math.round(g.st.s)} · t ${g.st.t.toFixed(1)} · x ${g.st.x.toFixed(1)} y ${g.st.y.toFixed(1)} · avisan ${g.st.marks.length}`); i++; if (i >= M.length) { listo = true; fin(); } else if (M[i]! - g.st.s > 420) salta(); } };
  await fuera; pi.render = was; return { out, log };
}, [ms.split(',').map(Number), [...plan.ss.slice(0, plan.n)], [...plan.xs.slice(0, plan.n)], [...plan.ys.slice(0, plan.n)], TI, +vel, !!process.env.LADO] as [number[], number[], number[], number[], number, number, boolean]);
r.out.forEach((d, i) => writeFileSync(`tools/shots/out/cv_${tag}_${i}.jpg`, Buffer.from(d.split(',')[1]!, 'base64'))); console.log(r.log.join('\n')); console.log([...seen].join('\n') || 'consola limpia'); await b.close();
