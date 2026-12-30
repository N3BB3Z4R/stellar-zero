// La serpiente entera con el robot del duelo: node tools/bot/pelea_w12l3.ts [80,110] [personas]
import mapa from '../../src/levels/nuevos/w12l3.ts'; import { juega, persona } from './duelo.ts'; import { quitados, vida } from '../../src/sim/duelo.ts'; import { rng } from './plan.ts';
const lv = mapa!(), N = +(process.argv[3] ?? 25);
for (const v of (process.argv[2] ?? '80,110').split(',').map(Number)) {
  const j = juega(lv, v, true); if (!j) continue; console.log(`${v}: ${j.st.t.toFixed(1)} s, le quita ${quitados(lv, j.st)}, vida ${vida(lv, j.st)}, escudo ${Math.round(j.st.shield)}`);
  for (const err of [0.04, 0.08, 0.12]) { let ca = 0, ma = 0, ll = 0; const F = [0, 0, 0, 0, 0], W = new Map<number, number>(); for (let k = 0; k < N; k++) { const p = persona(lv, j.pasos, v, rng(k * 7919 + 3), err); ca += p.caidas; if (p.st.done) ll++; if (!vida(lv, p.st)) ma++; p.fases.forEach((c, i) => { F[i]! += c; }); for (const s of p.donde) W.set(s, (W.get(s) ?? 0) + 1); }
    console.log(`   error ${err * 1000} ms: ${(ca / N).toFixed(2)} caídas (antes, fases, después: ${F.join(' ')}), lo mata ${ma}/${N}, llega ${ll}/${N} · ${[...W].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([s, c]) => `${s}×${c}`).join(' ')}`); }
}
