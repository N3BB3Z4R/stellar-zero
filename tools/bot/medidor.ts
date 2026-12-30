// Medidor de mapas: dónde aburre, dónde mata y qué no se ve venir, en menos de un minuto por mapa.
// Las partidas solo se juegan donde un error puede matar (se pierde en torno al 5 % de las muertes); --todo 1 juega el mapa entero.
// Uso: node tools/bot/medidor.ts <mapa…> [--fichero src/levels/x.ts:funcion] [--v 110] [--n 24] [--json ruta.json] [--lamina ruta.png] [--hilos 30] [--todo 1]
//   con varios mapas, la ruta de --json y --lamina lleva el id delante de la extensión. Cómo se mide cada cosa: tools/bot/medidor/*.ts
import { Worker, isMainThread, parentPort } from 'node:worker_threads'; import { availableParallelism } from 'node:os'; import { writeFileSync } from 'node:fs';
import type { Level } from '../../src/sim/types.ts'; import { Curve } from '../../src/track/curve.ts';
import type { Path } from './plan.ts'; import { planGuardado } from './guardado.ts';
import { enRespiro, fabrica, repite, respiros, seccion, type Fuente, type Ruta } from './medidor/base.ts';
import { acciones, margen, perezoso, quietas, ritmo, type Accion } from './medidor/obliga.ts';
import { atajo, huecos, peligrosos, rueda, trozo, type Muerte } from './medidor/partidas.ts';
import { avisos, camara, peligros } from './medidor/vista.ts';
import { motivos } from './medidor/motivos.ts'; import { texto, type Medida } from './medidor/informe.ts'; import { lamina } from './medidor/lamina.ts';


if (!isMainThread) {
  const niveles = new Map<string, Promise<Level>>(), rutas = new Map<string, Ruta>(), nivel = (f: Fuente) => { const k = JSON.stringify(f); let q = niveles.get(k); if (!q) niveles.set(k, (q = fabrica(f).then((g) => g()))); return q; };
  parentPort!.on('message', async ({ id, q }) => {
    try {
      const lv = await nivel(q.f), v: number = q.v, ruta = (p: Path, c: string) => { const k = JSON.stringify(q.f) + v + c; let r = rutas.get(k); if (!r) { if (rutas.size > 8) rutas.clear(); rutas.set(k, (r = repite(lv, p, v))); } return r; }; let r: any;
      if (q.tipo === 'plan') { let g = planGuardado(lv, v, 260); if (!g.p && !q.corto) g = planGuardado(lv, v, 700); const p = g.p; r = { p: p?.end.done ? p : null, far: p ? p.end.s : g.far }; }
      else if (q.tipo === 'pereza') { const p = perezoso(lv, v, q.p); if (p) { const z = repite(lv, p, v), A = acciones(z), Q = quietas(lv, z, v), R = respiros(lv), L = Q.filter((a) => !enRespiro(R, a.s)); r = { p, A, ...ritmo(lv, z, A), q2: L.filter((a) => a.q > 2).length / Math.max(1, L.length), Q: Q.map(({ s, q }) => ({ s, q })) }; } else r = null; }
      else if (q.tipo === 'margen') r = margen(lv, ruta(q.p, 'z'), v, q.a);
      else if (q.tipo === 'trozo') r = trozo(lv, q.p, ruta(q.p, 'n'), v, q.err, q.a, q.b, q.sem);
      else if (q.tipo === 'huecos') r = huecos(lv).map((h) => ({ ...h, r: [60, 80, v].map((w) => rueda(lv, h, w)) }));
      else if (q.tipo === 'atajo') r = atajo(lv, q.a, v, q.arriba);
      else if (q.tipo === 'vista') { const z = ruta(q.p, 'n'), cu = new Curve(lv.curve, lv.length); r = avisos(lv, cu, z, camara(lv, cu, z), peligros(lv)); }
      parentPort!.postMessage({ id, r });
    } catch (e: any) { parentPort!.postMessage({ id, e: e?.stack ?? String(e) }); }
  });
}

async function principal() {
  const argv = process.argv.slice(2), F: Fuente[] = [], op: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) { const a = argv[i]!; if (a === '--fichero') F.push({ fichero: argv[++i]! }); else if (a.startsWith('--')) op[a.slice(2)] = argv[++i] ?? ''; else F.push({ id: a }); }
  if (!F.length) { console.log('Uso: node tools/bot/medidor.ts <mapa…> [--fichero src/levels/x.ts:funcion] [--v 110] [--n 24] [--json ruta] [--lamina ruta.png] [--hilos 30] [--todo 1] [--tanteo 1: sin partidas con error ni márgenes] [--margen 1: con tanteo, mide también los márgenes]'); process.exit(2); }
  const V = +(op.v ?? 110), N = +(op.n ?? 24), W = Math.max(1, +(op.hilos ?? availableParallelism() - 2)); if (!(V > 0) || !(N > 0) || !W) throw new Error('--v, --n y --hilos piden un número');
  // hilos que duran toda la medida; las tareas de más peso (`pr`) salen primero
  type Tarea = { q: any; pr: number; ok: (r: any) => void; no: (e: Error) => void }; const cola: Tarea[] = [], libres: Worker[] = [], todos: Worker[] = [], vivas = new Map<number, Tarea>(); let nid = 0;
  const da = () => { while (cola.length) { let w = libres.pop(); if (!w) { if (todos.length >= W) return; w = nuevo(); } const t = cola.shift()!, id = nid++; vivas.set(id, t); w.postMessage({ id, q: t.q }); } };
  const nuevo = () => { const w = new Worker(new URL(import.meta.url), { execArgv: ['--no-warnings'] }); todos.push(w); w.on('message', ({ id, r, e }) => { const t = vivas.get(id)!; vivas.delete(id); libres.push(w); if (e) t.no(new Error(e)); else t.ok(r); da(); }); w.on('error', (e) => { for (const t of vivas.values()) t.no(e as Error); }); return w; };
  const haz = (q: any, pr = 0) => new Promise<any>((ok, no) => { let i = cola.length; while (i > 0 && cola[i - 1]!.pr < pr) i--; cola.splice(i, 0, { q, pr, ok, no }); da(); });
  const con = (r: string, id: string) => (F.length > 1 ? r.replace(/(\.\w+)?$/, (e) => '-' + id + e) : r), hechas: Medida[] = []; let mal = 0;
  for (const f of F) {
    try {
      const m = await mide(f, V, N, haz, !!op.todo, !!op.tanteo, !!op.margen); hechas.push(m); console.log((hechas.length > 1 ? '\n' : '') + texto(m));
      if (op.json) writeFileSync(con(op.json, m.id), JSON.stringify(m));
      if (op.lamina) { await lamina((await fabrica(f))(), m, con(op.lamina, m.id)); console.log('lámina: ' + con(op.lamina, m.id)); }
    } catch (e: any) { mal = 1; console.error(`${f.id ?? f.fichero}: ${e?.message ?? e}`); }
  }
  await Promise.all(todos.map((w) => w.terminate())); process.exitCode = mal;
}

async function mide(f: Fuente, V: number, N: number, haz: (q: any, pr?: number) => Promise<any>, todo = false, tanteo = false, margenes = false): Promise<Medida> {
  const t0 = Date.now(), g = await fabrica(f), mot = motivos(g), lv = g(), vs = [...new Set([V, 80])];
  const m: Medida = { id: lv.id, name: lv.name, len: lv.length, v: V, n: N, seg: 0, fallo: [], secciones: lv.sections, tiempos: [], celdas: lv.cells.length, turbo: null, muertes: [], acc: [], quietas: [], huecos: [], saltos: [], atajos: [], motivos: mot, avisos: [], linea: [] };
  const plan = (v: number) => haz({ f, v, tipo: 'plan' }, 9).then((r) => { const e = r.p?.end; m.tiempos.push({ v, ok: !!e, t: e?.t ?? 0, fuel: e?.fuel ?? 0, cel: e?.cells.length ?? 0, esc: e?.shield ?? 0, far: r.far }); if (!e) m.fallo.push(`a ${v} m/s el bot no encuentra camino: se atasca en el m ${Math.round(r.far)} («${seccion(lv, r.far)}»)`); return r.p as Path | null; });
  const juega = async (v: number, p: Path) => {
    const Z: [number, number][] = todo ? [[0, lv.length]] : peligrosos(lv, repite(lv, p, v), v), S = Array.from({ length: N }, (_, i) => i + 1), T: Promise<any>[] = [];
    for (const err of [0.1, 0.14]) { const M: Muerte[] = []; m.muertes.push({ v, err, m: M }); for (const [a, b] of Z) { const k = Math.max(1, Math.round((b - a) / 700)); for (let i = 0; i < k; i++) for (let z = 0; z < N; z += 4) T.push(haz({ f, v, tipo: 'trozo', p, err, a: a + ((b - a) * i) / k, b: a + ((b - a) * (i + 1)) / k, sem: S.slice(z, z + 4) }, 1).then((r) => M.push(...r))); } } await Promise.all(T);
  };
  const planes = new Map([V, 80, 60].map((v) => [v, null as unknown as Promise<Path | null>])); for (const v of planes.keys()) planes.set(v, plan(v));
  await Promise.all([
    ...[...planes].map(([v, pl]) => pl.then(async (p) => {
      if (!p || !vs.includes(v)) return; if (v === V) for (const [i, q] of repite(lv, p, v).st.entries()) if (i % 12 === 0) m.linea.push([q.s, q.x, q.y, q.mode]);
      await Promise.all([tanteo ? null : juega(v, p), haz({ f, v, tipo: 'vista', p }, 5).then((L) => m.avisos.push({ v, L }))]);
    })),
    ...vs.map((v) => planes.get(v)!.then((p) => haz({ f, v, tipo: 'pereza', p }, 9)).then(async (r) => {
      if (!r) return; m.acc.push({ v, A: r.A, ratos: r.ratos, dur: r.dur, rest: r.rest, q2: r.q2 }); if (v !== V) return; m.quietas = r.Q; if (tanteo && !margenes) return;
      await Promise.all(r.A.filter((a: Accion) => a.k === 'S' || a.k === 'R').map((a: Accion) => haz({ f, v, tipo: 'margen', p: r.p, a }, 5).then((q) => m.saltos.push({ s: a.s, k: a.k, m: q }))));
    })),
    haz({ f, v: 135, tipo: 'plan', corto: true }, 4).then((r) => (m.turbo = r.p?.end.t ?? null)), haz({ f, v: V, tipo: 'huecos' }, 5).then((r) => (m.huecos = r)),
    ...lv.atajos.map((a) => Promise.all([false, true].map((arriba) => haz({ f, v: V, tipo: 'atajo', a: a.id, arriba }, 5))).then(([b, c]) => m.atajos.push({ id: a.id, clase: a.clase, s: a.s0, ok: b.ok && c.ok, da: b.t - c.t }))),
  ]);
  for (const L of [m.saltos, m.atajos]) (L as { s: number }[]).sort((a, b) => a.s - b.s); for (const L of [m.tiempos, m.acc, m.avisos, m.muertes] as { v: number }[][]) L.sort((a, b) => b.v - a.v); m.seg = (Date.now() - t0) / 1000; return m;
}

if (isMainThread) await principal();
