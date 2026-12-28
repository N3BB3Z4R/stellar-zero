// Puntos de control de cada nivel y la mayor distancia entre dos, para ver si un atajo los descoloca. Uso: node tools/bot/controles.ts
import { LEVELS } from '../../src/levels/index.ts';
const { gates } = await import('../../src/render/street.ts').catch(() => ({ gates: null as any }));
if (!gates) { console.log('street.ts no carga fuera del navegador'); process.exit(1); }
for (const f of LEVELS) { const l = f(), con = gates(l).filter((g: any) => g.n).map((g: any) => Math.round(g.s)), sin = gates({ ...l, atajos: [], bIndex: l.bIndex.map((a) => a.filter((i) => !l.blocks[i]!.atajo)) }).filter((g: any) => g.n).map((g: any) => Math.round(g.s)), mx = (o: number[]) => Math.round(Math.max(...[0, ...o].map((s, i, a) => (a[i + 1] ?? l.length) - s))); console.log(l.id, 'sin', sin.length, mx(sin), '| con', con.length, mx(con), con.join(' ')); }
