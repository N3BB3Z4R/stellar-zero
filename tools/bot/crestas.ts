// ¿Tapa la ola lo que hay que decidir? En cada hueco y cada cambio de lado, a 16 horas del oleaje, mira desde la cámara de carrera (sin inercias) si se ven el suelo donde se pisa después y sus mástiles 2 s antes. Uso: node tools/bot/crestas.ts "30 31 32" [velocidad, 80] [--todo] ; SIN=1 cuenta sin mástiles ni asomo
import { TODOS } from '../../src/levels/index.ts'; import { Curve } from '../../src/track/curve.ts'; import { alto, ampDe, olaEn, periodo } from '../../src/sim/ola.ts'; import { topAt } from '../../src/sim/sim.ts'; import { asoma, firmes, mastil, pasos, suelos } from '../../src/render/asoma.ts';
const V = +(process.argv[3] ?? 80) || 80, SIN = !!process.env.SIN;
for (const n of (process.argv[2] ?? '30 31 32').split(' ').map(Number)) {
  const lv = TODOS[n]!(), cu = new Curve(lv.curve, lv.length), o = new Float64Array(12), F = suelos(lv), alt = (s: number, y: number) => { cu.at(s, 0, y, o, false, false); return o[1]!; }, D = pasos(lv), Y: number[] = []; { let y = 0; for (let s = 0; s < lv.length; s++) { const f = firmes(lv, F, s); if (f.length) y = Math.max(...f.map((b) => topAt(b, s))); Y.push(f.length ? y : y - 2.6); } }
  let malS = 0, malM = 0, peorS = 2, peorM = 2; const filas: string[] = [];
  for (const d of D) {
    const T = periodo(lv, olaEn(lv, d.a)!); let hs = ''; let ts = 0, tm = 0;
    for (let h = 0; h < 16; h++) {
      const ve = [0, 0]; for (let L = 2; L > 0.3 && (!ve[0] || !ve[1]); L -= 0.2) {
        const nave = d.s - V * L, t = 40 + (h * T) / 16 - L; if (nave < 9) { ve[0] ||= 2; ve[1] ||= 2; break; } const y0 = Math.max(Y[Math.floor(nave)]!, d.k === 'S' ? -1e9 : -1e9), sw = nave - 8, y = (s: number) => alto(lv, nave, t, s); let dy = 3.35 + y(sw);
        for (const q of lv.olas!) { const w = (2 * Math.PI) / periodo(lv, q), k = Math.min(1, Math.max(0, (q.pulsos - 4) / 8)), yy = (s: number) => ampDe(q, s) * Math.sin(w * t + (w / 95) * (s - nave)), nn = yy(nave), a = yy(sw); dy += -a + (0.7 + 0.27 * k) * nn + 0.62 * k * (a - nn); }
        if (!SIN) dy += asoma(lv, nave, t, V, dy); const cy = alt(sw, y0) + Math.max(dy, y(sw) + 0.6), pie = alt(d.a + 5, d.y) + y(d.a + 5) + 0.2;
        [pie, pie + mastil(lv, d.a) - 1.5].forEach((ty, i) => { if (ve[i]) return; for (let s = nave + 6; s < d.a - 4; s += 4) if (alt(s, Y[Math.floor(s)]!) + y(s) > cy + ((ty - cy) * (s - sw)) / (d.a + 5 - sw)) return; ve[i] = L; });
      }
      if (ve[0]! < 1.95) ts++; if (ve[1]! < 1.95) tm++; peorS = Math.min(peorS, ve[0]!); peorM = Math.min(peorM, ve[1]!); hs += ve[1]! > 1.95 ? (ve[0]! > 1.95 ? '·' : 'm') : 'X';
    }
    malS += ts; malM += tm; if (tm || process.argv.includes('--todo')) filas.push(`  ${d.k}${d.s} → ${d.a}: suelo tapado ${ts}/16, mástil ${tm}/16 · ${hs}`);
  }
  const N = D.length * 16; console.log(`${lv.id} a ${V} m/s: ${D.length} decisiones con ola × 16 horas; 2 s antes se ve el suelo en el ${Math.round(100 - (malS / N) * 100)} % (lo peor, ${peorS.toFixed(1)} s antes) y suelo o mástil en el ${(100 - (malM / N) * 100).toFixed(1)} % (lo peor, ${peorM.toFixed(1)} s)\n${filas.join('\n')}`);
}
