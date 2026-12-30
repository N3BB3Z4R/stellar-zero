// Cuenta rápida de decisiones, sin jugar: recorre la planta con la nave quieta de lado y apunta dónde ya no se puede seguir recto (hay que moverse, M, o saltar, S). En las mareas solo cuenta el carril firme. No mira viento, peralte ni enemigos: para afinar está el medidor.
// Uso: node tools/bot/decide.ts "30 31 32" [metros sin decidir que se señalan, 220]
import { TODOS } from '../../src/levels/index.ts';
const tope = +(process.argv[3] ?? 220);
for (const n of (process.argv[2] ?? '30 31 32').split(' ').map(Number)) {
  const lv = TODOS[n]!(), N = 81, X = (i: number) => (i - 40) * 0.5, D: [number, string][] = []; let vivo = Array<boolean>(N).fill(true), hueco = 0, vio = false;
  for (let s = 1; s < lv.length; s++) {
    const m = (lv.mareas ?? []).find((q) => s > q.s0 && s < q.s1), pisa = Array<boolean>(N).fill(false), muro = Array<boolean>(N).fill(false);
    for (const b of lv.blocks) if (s >= b.s0 && s < b.s1 && !b.motion) for (let i = 0; i < N; i++) if (X(i) > b.x0 - 0.3 && X(i) < b.x1 + 0.3) { if (b.role === 'floor') { if (!m || b.seco || (m.piso !== undefined && b.y0 < m.piso)) pisa[i] = true; } else if (b.role !== 'roof') muro[i] = true; }
    const ok = pisa.map((q, i) => q && !muro[i]); if (!ok.some(Boolean)) { if (!hueco) { if (!vio) D.push([s, 'S']); vio = true; } hueco++; continue; }
    vio = false; let v2 = vivo.map((q, i) => q && ok[i]!); if (!v2.some(Boolean)) { D.push([s, 'M']); v2 = ok; } hueco = 0; vivo = v2;
  }
  const L = [0, ...D.map((d) => d[0]), lv.length], R = (lv.sections ?? []).filter((q) => q.rest), largos = L.slice(1).map((s, i) => [L[i]!, s] as const).filter(([a, b]) => b - a > tope);
  console.log(`${lv.id}: ${D.length} decisiones, una cada ${(lv.length / D.length / 110).toFixed(2)} s a 110 · descansos ${R.map((q) => q.name).join(', ')}\n  ${D.map(([s, k]) => k + s).join(' ')}\n  largos: ${largos.map(([a, b]) => `${a}-${b}`).join(' ')}`);
}
