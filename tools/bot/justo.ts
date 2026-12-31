// ¿Hace trampa alguna pieza que se mueve? Cruza cada tramo con piezas móviles saliendo a 16 horas del compás y a cuatro velocidades de crucero, con un piloto que ve y pulsa como una persona (justo/persona.ts), y mide si el sitio donde se cae se ve a tiempo.
// Uso: node tools/bot/justo.ts <mapas…|todos> [--hilos 8] [--json ruta] [--horas 16] [--v 45,60,80,105] [--intentos 3] [--tramo m,m…] [--firme] [--todo]
//   mapas, por id (w1l3), por número o por mundo (w1) · --tramo: solo los que pasan por esos metros; con --json cambia esos y deja los demás · --firme: en vez de las piezas, trozos de calzada sin nada que se mueva; ahí el piloto tiene que salir limpio · --todo: todos los tramos y no solo los que fallan
// De cada tramo: 64 salidas a 3 s de la primera pieza, tres intentos cada una (nunca, ningún intento; a veces, uno o dos), y 16 desde el control de antes, de un intento. Si nada del tramo va con el reloj, la hora da igual y bastan 4 en vez de 16, sin tercer intento si salen los dos primeros. A lo que no pasa nunca se le busca camino sin error humano y se prueba a otra velocidad.
import { Worker, isMainThread, parentPort } from 'node:worker_threads'; import { readFileSync, writeFileSync } from 'node:fs'; import { constants, setPriority } from 'node:os';
import { TODOS } from '../../src/levels/index.ts'; import { gates } from '../../src/render/street.ts'; import { alCruzar, vuelta } from '../../src/run/vuelta.ts'; import { blockOffset, cloneState, newState, topAt } from '../../src/sim/sim.ts'; import { Curve } from '../../src/track/curve.ts'; import type { Level, State } from '../../src/sim/types.ts';
import { rng, search, via } from './plan.ts'; import { avisos, camara, type Peligro } from './medidor/vista.ts'; import { nombre, salida, tramos, type Tramo } from './justo/tramos.ts'; import { juega, porque, type Muerte, type Vuelo } from './justo/persona.ts';

interface Tarea { n: number; tipo: 'tramo' | 'control'; i: number; v: number; k: number[]; de: number; firme: boolean; intentos: number }
interface Caso { i: number; v: number; k: number; ok: number; de: number; M: Muerte[]; /** cayó antes de llegar */ previos: number; /** de los que nunca: hay camino para un robot perfecto; velocidad a la que sí pasa */ camino?: boolean; otra?: number }
interface Vista { i: number; v: number; s: number; pieza: string; ps: number; movil: boolean; /** segundos a la vista antes de despegar */ t: number; /** metros que se mueve desde que se decide hasta que se cae */ d: number; /** al decidir aún no estaba */ falta: boolean }
interface Fila { i: number; m0: number; m1: number; piezas: string; reloj: boolean; ciclo: number; nunca: number; veces: number; siempre: number; casos: number; /** % de intentos perdidos; un piloto así pierde del 5 al 8 cada 350 m sin nada que se mueva */ mal: number; /** de esos, los que se pierden en la pieza que se mueve y no en la calzada de al lado */ malPieza: number; /** nunca, y casi siempre por la pieza */ nuncaPieza: number; /** % de intentos perdidos a cada hora del ciclo */ porHora: number[]; peorV: number; porV: Record<string, number>; sinCamino: number; otraV: number; control: { llegan: number; caen: number; porV: Record<string, number> }; motivos: { que: string; n: number; m: number; falta: number }[]; aviso: number | null; avisoV: number; avisos: { pieza: string; m: number; t: number; v: number; d: number; falta: number; de: number }[] }
interface Mapa { id: string; n: number; name: string; largo: number; tramos: Fila[]; sinSalida: number[] }

const orden = [...Array(22).keys(), 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 41, 42, 43, 44, 45, 46, 48, 49, 50];
/** Trozos de 250 m sin nada que se mueva cerca: para comprobar al piloto. */
function firmes(lv: Level): Tramo[] { const L = tramos(lv), out: Tramo[] = []; let s = 200; for (const q of [...L, { m0: lv.length - 100, m1: 0 }]) { while (s + 250 < q.m0 - 60) { out.push({ m0: s, m1: s + 250, P: [], largo: 4, reloj: false }); s += 250; } s = Math.max(s, q.m1 + 250); } return out; }
const controles = (lv: Level) => gates(lv).filter((g) => g.n).sort((a, b) => a.s - b.s);

if (!isMainThread) {
  let era = -1, lv: Level, L: Tramo[] = [], cu: Curve | null = null;
  /** En el remate de un duelo el suelo es el de cuando el caudillo ya ha caído: si no cae, se vuelve a la fase 2 antes de pisarlo. */
  const remate = (st: State, k: number) => { if (lv.duelo && st.s >= lv.duelo.decide) st.duelo = [[-1, st.t - 8]]; return st; };
  const ve = (z: Vuelo, v: number, out: Vista[], deTramo?: number) => {
    const T0 = z.ruta.st[0]!.t, P: Peligro[] = [], Q: Vista[] = [];
    for (const t of z.toques) {
      const b = lv.blocks[t.b]!, i = deTramo ?? L.findIndex((q) => t.st.s > q.m0 - 5 && t.st.s < q.m1 + 60); if (i < 0 || t.st.s < L[i]!.m0 - 5 || t.st.s > L[i]!.m1 + 60 || t.de.s - z.ruta.st[0]!.s < 1 || (t.b === t.desde && !b.motion)) continue;
      const a = { ...blockOffset(lv, t.de, b) }, c = { ...blockOffset(lv, t.st, b) }, x = t.st.x - c.x, s = t.st.s - c.s, s0 = Math.max(b.s0, s - 12), s1 = Math.min(b.s1, s + 12), pts = Array.from({ length: 7 }, (_, k) => { const m = s0 + ((s1 - s0) * k) / 6; return [m, x, topAt(b, m) + 0.1] as [number, number, number]; });
      P.push({ clase: 'móvil', s: t.de.s + 3, x0: x - 2, x1: x + 2, b, col: [pts] }); const mv = !!b.motion || !!b.trigger || b.vagon !== undefined || b.rama !== undefined;
      Q.push({ i, v, s: Math.round(t.st.s), pieza: nombre(b), ps: Math.round(b.s0), movil: mv, t: t.de.t - T0, d: Math.round(Math.hypot(a.x - c.x, a.y - c.y, a.s - c.s) * 10) / 10, falta: a.gone });
    }
    if (!P.length) return; cu ??= new Curve(lv.curve, lv.length); const tomas = camara(lv, cu, z.ruta);
    P.forEach((p, k) => { const r = avisos(lv, cu!, z.ruta, tomas, [p])[0], q = Q[k]!; if (!r) return; const hay = q.t; q.t = Math.round(r.t * 10) / 10; if (hay < 2.3 && r.t > hay - 0.25) return; /* se veía desde que salió: no se sabe desde cuándo */ out.push(q); });
  };
  parentPort!.on('message', (q: Tarea) => {
    const R: Caso[] = [], V: Vista[] = []; let sin = false;
    try {
      if (q.n !== era || !lv) { lv = TODOS[q.n]!(); L = q.firme ? firmes(lv) : tramos(lv); era = q.n; cu = null; }
      if (q.tipo === 'tramo') {
        const t = L[q.i]!, s0 = salida(lv, t.m0, q.v); if (!s0) sin = true; else for (const k of q.k) {
          const st = cloneState(s0); st.t += (k * t.largo) / q.de; remate(st, k); const c: Caso = { i: q.i, v: q.v, k, ok: 0, de: q.intentos, M: [], previos: 0 }, fin = Math.min(lv.length - 5, t.m1 + Math.max(200, q.v * 2.5)), hecho = (o: State) => o.mode !== 1 && o.s > t.m1 + 15 && o.ground >= 0 && !lv.blocks[o.ground]!.trigger && !lv.blocks[o.ground]!.motion || o.s > fin;
          for (let a = 0; a < q.intentos && !(a === 2 && c.ok === 2 && !t.reloj); a++) { const z = juega(lv, st, q.v, rng(k * 977 + a * 131 + q.i * 17 + q.v), fin, hecho); if (z.pasa) { c.ok++; if (!a && k % 4 === 0 && !q.firme) ve(z, q.v, V, q.i); } else { const m = porque(lv, z); if (z.fin.s < t.m0 - 25 && m.ps < t.m0 - 25) c.previos++; else c.M.push(m); } }
          if (!c.ok && c.M.length) { via.id = 0; via.fin = fin; const T0 = Math.ceil(15 * ((fin - st.s) / 38 + 4)); c.camino = !!(search(lv, st, q.v, T0, 220, null) ?? search(lv, st, q.v, T0, 500, null)); for (const w of [q.v + 15, q.v - 15, q.v + 30]) if (w >= 40 && w <= 110 && juega(lv, st, w, rng(k + 5), fin, hecho).pasa) { c.otra = w; break; } }
          R.push(c);
        }
      } else {
        const G = controles(lv), g = G[q.i]!, fin = Math.min(G[q.i + 1]?.s ?? 1e9, lv.length - 30) + 40, st = newState(lv); st.s = g.s; st.x = (g.x0 + g.x1) / 2; st.y = g.y; st.v = st.thr = 70; st.fuel = 80; st.t = g.s / 75 + 2; const cp = alCruzar(st, g, lv.perfil ? 95 : 75), dentro = L.filter((t) => t.m1 > g.s && t.m0 < fin), largo = Math.max(4, ...dentro.map((t) => t.largo));
        for (const k of q.k) {
          const o = remate(vuelta(lv, cp, cp.t + (k * largo) / q.de), k), z = juega(lv, o, q.v, rng(k * 577 + q.i * 19 + q.v), fin, (a) => a.s > fin && a.mode !== 1 || a.s > fin + 150), m = z.pasa ? null : porque(lv, z), hasta = m ? m.ps : 1e9; let culpa = -1; if (m) { culpa = L.findIndex((t) => m.ps >= t.m0 - 25 && m.ps <= t.m1 + 40); if (culpa < 0) culpa = L.findIndex((t) => m.m >= t.m0 - 25 && m.m <= t.m1 + 40); }
          L.forEach((t, i) => { if (t.m1 > g.s && t.m0 < fin && (i === culpa || (hasta > t.m1 && z.fin.s > t.m1))) R.push({ i, v: q.v, k, ok: i === culpa ? 0 : 1, de: 1, M: i === culpa ? [m!] : [], previos: 0 }); }); if (k === q.k[0] && !q.firme) ve(z, q.v, V);
        }
      }
    } catch (e: any) { parentPort!.postMessage({ q, e: e?.stack ?? String(e) }); return; }
    parentPort!.postMessage({ q, R, V, sin });
  });
}

function elige(a: string[]): number[] { if (a.includes('todos')) return orden; const ids = TODOS.map((f) => f().id); return a.flatMap((x) => (/^\d+$/.test(x) ? [+x] : ids.map((id, n) => [id, n] as const).filter(([id, n]) => id === x || (/^w\d+$/.test(x) && id.startsWith(x + 'l') && orden.includes(n))).map(([, n]) => n))); }
async function principal() {
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL); /* son horas a tope: que no estorbe */ const A = process.argv.slice(2), op: Record<string, string> = {}, pide: string[] = []; for (let i = 0; i < A.length; i++) { const a = A[i]!; if (a === '--firme' || a === '--todo') op[a.slice(2)] = '1'; else if (a.startsWith('--')) op[a.slice(2)] = A[++i] ?? ''; else pide.push(...a.split(' ')); }
  const niveles = elige(pide), H = +(op.horas ?? 16), Vs = (op.v ?? '45,60,80,105').split(',').map(Number), intentos = +(op.intentos ?? 3), firme = !!op.firme; if (!niveles.length) { console.log('Uso: node tools/bot/justo.ts <mapas…|todos> [--hilos n] [--json ruta]'); process.exit(2); }
  const cola: Tarea[] = [], quedan = new Map<number, number>(), por = new Map<number, { R: Caso[]; C: Caso[]; V: Vista[]; sin: Set<number> }>(), hechos: Mapa[] = [], t0 = Date.now(), horas = (reloj: boolean, n: number) => { const K = Array.from({ length: H }, (_, k) => k).filter((k) => k % (H / (reloj ? n : Math.min(H, 4))) < 1); return Array.from({ length: Math.ceil(K.length / 4) }, (_, i) => K.slice(i * 4, i * 4 + 4)); };
  for (const n of niveles) { const lv = TODOS[n]!(), L = firme ? firmes(lv) : tramos(lv), T: Tarea[] = []; por.set(n, { R: [], C: [], V: [], sin: new Set() }); L.forEach((t, i) => { if (op.tramo && !op.tramo.split(',').some((m) => +m >= t.m0 - 1 && +m <= t.m1 + 1)) return; for (const v of Vs) for (const k of horas(t.reloj, H)) T.push({ n, tipo: 'tramo', i, v, k, de: H, firme, intentos }); }); if (!op.tramo && !firme) controles(lv).forEach((g, i, G) => { const D = L.filter((t) => t.m1 > g.s && t.m0 < (G[i + 1]?.s ?? 1e9)); if (D.length) Vs.forEach((v, j) => T.push({ n, tipo: 'control', i, v, k: Array.from({ length: D.some((t) => t.reloj) ? 4 : 2 }, (_, c) => (c * 4 + j) % H), de: H, firme, intentos })); }); quedan.set(n, T.length); cola.push(...T); if (!T.length) { hechos.push(junta(n, firme, por.get(n)!)); } }
  const total = cola.length; let van = 0;
  const guarda = () => { if (!op.json) return; let antes: Mapa[] = []; try { antes = JSON.parse(readFileSync(op.json, 'utf8')).mapas; } catch { /* el primero */ } const viejo = new Map(antes.map((m) => [m.id, m])), junto = (h: Mapa): Mapa => { const a = viejo.get(h.id); return op.tramo && a ? { ...h, tramos: [...a.tramos.map((t) => { const n = h.tramos.find((q) => q.m0 === t.m0); return n ? { ...n, control: t.control } : t; }), ...h.tramos.filter((q) => !a.tramos.some((t) => t.m0 === q.m0))].sort((p, q) => p.m0 - q.m0) } : h; }; const L = [...antes.filter((m) => !hechos.some((h) => h.id === m.id)), ...hechos.map(junto)].sort((a, b) => orden.indexOf(a.n) - orden.indexOf(b.n)); writeFileSync(op.json, JSON.stringify({ horas: H, v: Vs, intentos, mapas: L })); };
  if (total) await new Promise<void>((ok) => { for (let h = 0; h < Math.min(+(op.hilos ?? 8), total); h++) { const w = new Worker(new URL(import.meta.url), { execArgv: ['--no-warnings'] }), da = () => { const q = cola.shift(); if (q) w.postMessage(q); else void w.terminate(); };
    w.on('message', ({ q, R, V, sin, e }: { q: Tarea; R: Caso[]; V: Vista[]; sin: boolean; e?: string }) => { const z = por.get(q.n)!; if (e) console.log(`${q.n} ${q.tipo} ${q.i} a ${q.v}: ${e.slice(0, 300)}`); else { (q.tipo === 'tramo' ? z.R : z.C).push(...R); z.V.push(...V); if (sin) z.sin.add(q.i); } const m = quedan.get(q.n)! - 1; quedan.set(q.n, m); if (!m) { const M = junta(q.n, firme, z); hechos.push(M); console.log(texto(M, !!op.todo)); guarda(); } if (++van === total) ok(); da(); }); w.on('error', (e: any) => { console.log('hilo:', e?.message); process.exit(1); }); da(); } });
  guarda(); console.log(`${hechos.length} mapas, ${total} tandas · ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(0);
}
const cuenta = <X>(L: X[], f: (x: X) => string) => { const m = new Map<string, X[]>(); for (const x of L) { const k = f(x), q = m.get(k); if (q) q.push(x); else m.set(k, [x]); } return [...m].sort((a, b) => b[1].length - a[1].length); };
/** ¿La culpa es de algo que se mueve, falta o ataca? */
const suya = (m: Muerte) => m.por === 'no hay suelo' || m.por === 'aspa o ataque' || !m.pieza.includes('calzada firme');
const pct = (R: Caso[]) => Math.round((100 * R.reduce((a, c) => a + c.M.length, 0)) / Math.max(1, R.reduce((a, c) => a + c.ok + c.M.length, 0)));
const medio = (L: number[]) => [...L].sort((a, b) => a - b)[Math.floor(L.length / 2)] ?? 0;
function junta(n: number, firme: boolean, z: { R: Caso[]; C: Caso[]; V: Vista[]; sin: Set<number> }): Mapa {
  const lv = TODOS[n]!(), L = firme ? firmes(lv) : tramos(lv), F: Fila[] = [];
  L.forEach((t, i) => {
    const R = z.R.filter((c) => c.i === i && c.previos < c.de && c.ok + c.M.length > 0), C = z.C.filter((c) => c.i === i); if (!R.length && !C.length) return; const nunca = R.filter((c) => !c.ok), veces = R.filter((c) => c.ok && c.M.length), porV: Record<string, number> = {}, cV: Record<string, number> = {}; for (const c of [...nunca, ...veces]) porV[c.v] = (porV[c.v] ?? 0) + (c.ok ? 0.5 : 1); for (const c of C) if (!c.ok) cV[c.v] = (cV[c.v] ?? 0) + 1;
    const suma = (v: string) => (porV[v] ?? 0) * 2 + (cV[v] ?? 0), peor = [...new Set([...Object.keys(porV), ...Object.keys(cV)])].sort((a, b) => suma(b) - suma(a))[0], M = [...R, ...C].flatMap((c) => c.M);
    const motivos = cuenta(M, (m) => `${m.por}|${m.pieza}|${m.ps}`).map(([k, q]) => { const [p, pieza, ps] = k.split('|'); return { que: `${p}: ${pieza} del m ${ps}`, n: q.length, m: medio(q.map((x) => x.m)), falta: medio(q.map((x) => x.falta)) }; });
    // lo que se tarda en ver: por pieza y velocidad, la mediana
    const A = cuenta(z.V.filter((q) => q.i === i), (q) => `${q.pieza}|${q.ps}|${q.v}`).map(([, q]) => ({ pieza: q[0]!.pieza, m: q[0]!.ps, movil: q[0]!.movil, t: medio(q.map((x) => x.t)), v: q[0]!.v, d: medio(q.map((x) => x.d)), falta: q.filter((x) => x.falta).length, de: q.length })).sort((a, b) => a.t - b.t), Am = A.filter((a) => a.movil);
    F.push({ i, m0: Math.round(t.m0), m1: Math.round(t.m1), piezas: cuenta(t.P, (p) => p.k).map(([k, q]) => `${q.length} ${k}`).join(', '), reloj: t.reloj, ciclo: Math.round(t.largo * 10) / 10, nunca: nunca.length, veces: veces.length, siempre: R.length - nunca.length - veces.length, casos: R.length, mal: pct(R), malPieza: Math.round((100 * R.reduce((a, c) => a + c.M.filter(suya).length, 0)) / Math.max(1, R.reduce((a, c) => a + c.ok + c.M.length, 0))), nuncaPieza: nunca.filter((c) => c.M.filter(suya).length * 2 >= c.M.length).length, porHora: [...new Set(R.map((c) => c.k))].sort((a, b) => a - b).map((k) => pct(R.filter((c) => c.k === k))), peorV: +(peor ?? 0), porV, sinCamino: nunca.filter((c) => c.camino === false).length, otraV: nunca.filter((c) => c.otra).length, control: { llegan: C.length, caen: C.filter((c) => !c.ok).length, porV: cV }, motivos: motivos.slice(0, 8), aviso: Am[0]?.t ?? null, avisoV: Am[0]?.v ?? 0, avisos: A.filter((a) => a.t < 2 || a.d > 1 || a.falta).map(({ movil, ...a }) => a).slice(0, 12) });
  });
  return { id: lv.id, n, name: lv.name, largo: Math.round(lv.length), tramos: F, sinSalida: [...z.sin].map((i) => Math.round(L[i]!.m0)) };
}
function texto(m: Mapa, todo: boolean): string {
  const mal = m.tramos.filter((t) => todo || t.nunca || t.mal > 15 || t.control.caen > 2 || (t.aviso !== null && t.aviso < 2)), pinta = (o: Record<string, number>) => Object.entries(o).map(([v, n]) => `${v}:${n}`).join(' ') || '-';
  const suma = m.tramos.reduce((a, t) => ({ n: a.n + t.nunca, v: a.v + t.veces, c: a.c + t.casos, k: a.k + t.control.caen, l: a.l + t.control.llegan }), { n: 0, v: 0, c: 0, k: 0, l: 0 });
  return [`${m.id} «${m.name}»: ${m.tramos.length} tramos · nunca ${suma.n}, a veces ${suma.v} de ${suma.c} · desde el control caen ${suma.k} de ${suma.l}${m.sinSalida.length ? ` · sin salida firme: ${m.sinSalida}` : ''}`, ...mal.map((t) => `  ${t.m0}-${t.m1} [${t.piezas.slice(0, 90)}] nunca ${t.nunca} (sin camino ${t.sinCamino}, a otra v ${t.otraV}) a veces ${t.veces}/${t.casos}, pierde ${t.mal}% (${t.malPieza} en la pieza; por hora ${t.reloj ? t.porHora.join(' ') : 'igual'}) {${pinta(t.porV)}} control ${t.control.caen}/${t.control.llegan} {${pinta(t.control.porV)}} aviso ${t.aviso ?? '?'} s a ${t.avisoV} · ${t.motivos.slice(0, 3).map((q) => `${q.que} (${q.n}, falta ${q.falta})`).join(' · ')}`)].join('\n');
}
if (isMainThread) await principal();
