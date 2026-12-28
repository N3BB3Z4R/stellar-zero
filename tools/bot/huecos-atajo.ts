// Busca sitio para un atajo: calzada ancha para la rampa y, debajo de la ruta alta, suelo donde caer. Uso: node tools/bot/huecos-atajo.ts [filtro] [largo]
import { LEVELS } from '../../src/levels/index.ts';
import { topAt } from '../../src/sim/sim.ts';
const filt = process.argv[2] ?? '', largo = +(process.argv[3] ?? 300), X = [-12, -6, 0, 6, 12];
for (const f of LEVELS) { const lv = f(); if (!lv.id.startsWith(filt)) continue;
  const N = Math.ceil(lv.length / 4), fl = lv.blocks.filter((b) => !b.atajo), top = (s: number, x: number) => { let h = -1e9; for (const b of fl) if (b.role === 'floor' && !b.motion && b.s0 <= s && b.s1 > s && Math.min(b.x1, x + 2) - Math.max(b.x0, x - 2) >= 2) h = Math.max(h, topAt(b, s)); return h; };
  const T = X.map((x) => Float64Array.from({ length: N + 200 }, (_, i) => top(i * 4, x))), malo = new Uint8Array(N + 200); for (const b of fl) if (b.role !== 'floor' && b.role !== 'roof' && (b.motion || b.role === 'wall')) for (let i = Math.floor(b.s0 / 4) - 3; i <= b.s1 / 4 + 2; i++) if (i >= 0) malo[i] = b.motion ? 2 : 1; for (const b of lv.blades) for (let i = Math.floor(b.s / 4) - 4; i < b.s / 4 + 4; i++) malo[i] = 2;
  const bucle = lv.curve.filter((k, i) => i && Math.abs(k.pitch - lv.curve[i - 1]!.pitch) > 200).map((k) => k.s);
  // caer en (i, carril) es bueno si hay suelo y sigue habiéndolo 40 m, sin escalón de subida ni muro
  const ok = X.map((_, c) => Uint8Array.from({ length: N + 100 }, (_, i) => { const h = T[c]![i]!; if (h < -1e8) return 0; for (let k = 0; k < 10; k++) { const z = T[c]![i + k]!; if (z < h - 6 || z > h + 0.5 || malo[i + k]) return 0; } return 1; }));
  const cand: { s: number; x: number; q: number; c: number[]; t: string }[] = [];
  for (let i = 12; i * 4 + 150 + largo < lv.length - 40; i++) for (const rx of [0, 4]) {
    const y = T[rx]![i]!; let r = 1; for (let k = 0; k < 18 && r; k++) { let n = 0; for (let c = 0; c < 5; c++) if (Math.abs(T[c]![i + k]! - y) < 0.3) n++; if (Math.abs(T[rx]![i + k]! - y) > 0.3 || n < (k < 12 ? 4 : 1) || malo[i + k]) r = 0; } if (!r) continue;
    const s0 = i * 4; let m2 = 0; for (let k = 18; k < (150 + largo) / 4; k++) if (malo[i + k] === 2) m2 = 1; if (m2 || bucle.some((b) => b > s0 && b - 470 < s0 + 130 + largo)) continue;
    const seg = 4, L = largo / seg, D: number[][] = [], P: number[][] = []; for (let g = 0; g < seg; g++) { D.push([]); P.push([]); for (let c = 0; c < 5; c++) { let v = 0, n = 0; for (let z = 0; z < L; z += 4) { const j = Math.floor((s0 + 70 + 85 + 72 + g * L + z) / 4); v += ok[c]![j]! + 0.35 * (ok[Math.max(0, c - 1)]![j]! + ok[Math.min(4, c + 1)]![j]!); n += 1.7; } v /= n; let b = -1, bp = 0; if (g) for (let p = 0; p < 5; p++) if (Math.abs(p - c) <= 2 && D[g - 1]![p]! > b) { b = D[g - 1]![p]!; bp = p; } if (!g) b = Math.abs(c - rx) <= 1 ? 0 : -9; D[g]!.push(b + v); P[g]!.push(bp); } }
    let c = 0; for (let k = 1; k < 5; k++) if (D[seg - 1]![k]! > D[seg - 1]![c]!) c = k; const q = D[seg - 1]![c]! / seg, cs = [c]; for (let g = seg - 1; g > 0; g--) cs.unshift((c = P[g]![c]!)); cand.push({ s: s0, x: X[rx]!, q, c: cs.map((k) => X[k]!), t: [...lv.sections].reverse().find((z) => z.s <= s0)?.name ?? '' });
  }
  cand.sort((a, b) => b.q - a.q); const out: typeof cand = []; for (const c of cand) if (!out.some((o) => Math.abs(o.s - c.s) < 60 && o.x === c.x)) { out.push(c); if (out.length >= 7) break; }
  console.log(lv.id, 'R' + Math.round((20 * 38) / lv.g), Math.round(lv.length), '\n   ' + out.map((c) => `${c.s} (${c.t}) x${c.x} ${(c.q * 100).toFixed(0)}% → ${c.c.join(' ')}`).join('\n   ')); }
