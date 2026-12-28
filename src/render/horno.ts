// El modelo llegó sin datos de vértice (todo a 1 salvo el latón): sombra de rincones, cantos y tono de cada plancha se calculan aquí una vez, al cargar. Unas décimas de segundo.
/** Atributos de la malla única: posición y normal en reposo, color, y los que solo hay que copiar si un vértice se desdobla. */
export interface Masa { D: Float32Array; NB: Float32Array; C: Float32Array; I: Uint32Array; otros: { a: Float32Array; w: number }[] }

/** `pinta(v)` dice si ese vértice es chapa que se puede pelar; `salta(v)`, si no hay que tocarle el color. */
export function hornea(m: Masa, pinta: (v: number) => boolean, salta: (v: number) => boolean): Masa {
  const { D, NB, C, I } = m, n = D.length / 3, H = 0.03;
  // islas: cada plancha, tubo o caja con su tono
  const up = Int32Array.from({ length: n }, (_, i) => i), raiz = (a: number) => { while (up[a] !== a) a = up[a] = up[up[a]!]!; return a; }, visto = new Map<number, number>(); for (let i = 0; i < n; i++) { const k = (Math.round(D[i * 3]! * 5000) + 15000) * 1.5e9 + (Math.round(D[i * 3 + 1]! * 5000) + 15000) * 5e4 + Math.round(D[i * 3 + 2]! * 5000) + 20000, o = visto.get(k); if (o === undefined) visto.set(k, i); else up[raiz(i)] = raiz(o); }
  for (let i = 0; i < I.length; i += 3) { const a = raiz(I[i]!); up[raiz(I[i + 1]!)] = a; up[raiz(I[i + 2]!)] = raiz(a); }
  // ocupación en dados de 3 cm: sirve para saber cuánto cielo ve cada vértice
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < D.length; i++) { const h = i % 3; lo[h] = Math.min(lo[h]!, D[i]!); hi[h] = Math.max(hi[h]!, D[i]!); } const G = lo.map((v, h) => Math.ceil((hi[h]! - v) / H) + 3) as [number, number, number], occ = new Uint8Array(G[0] * G[1] * G[2]), at = (x: number, y: number, z: number) => { const i = Math.floor((x - lo[0]!) / H) + 1, j = Math.floor((y - lo[1]!) / H) + 1, k = Math.floor((z - lo[2]!) / H) + 1; return i < 0 || j < 0 || k < 0 || i >= G[0] || j >= G[1] || k >= G[2] ? -1 : i + (j + k * G[1]) * G[0]; };
  const fina = new Uint8Array(I.length / 3), gorda = new Uint8Array(n); for (let t = 0; t < I.length; t += 3) {
    const a = I[t]! * 3, b = I[t + 1]! * 3, c = I[t + 2]! * 3, u = [D[b]! - D[a]!, D[b + 1]! - D[a + 1]!, D[b + 2]! - D[a + 2]!], v = [D[c]! - D[a]!, D[c + 1]! - D[a + 1]!, D[c + 2]! - D[a + 2]!], lu = Math.hypot(...u), lv = Math.hypot(...v), lw = Math.hypot(u[0]! - v[0]!, u[1]! - v[1]!, u[2]! - v[2]!), L = Math.max(lu, lv, lw), ar = Math.hypot(u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!);
    if (L > 0 && ar / L < 0.0135) fina[t / 3] = 1; else for (let h = 0; h < 3; h++) gorda[I[t + h]!] = 1; const q = Math.min(60, Math.ceil(L / (H * 0.7))); for (let i = 0; i <= q; i++) for (let j = 0; i + j <= q; j++) { const e = at(D[a]! + (u[0]! * i + v[0]! * j) / q, D[a + 1]! + (u[1]! * i + v[1]! * j) / q, D[a + 2]! + (u[2]! * i + v[2]! * j) / q); if (e >= 0) occ[e] = 1; }
  }
  const N = 16, dir = Array.from({ length: N }, (_, i) => { const z = 0.3 + 0.7 * ((i + 0.5) / N), r = Math.sqrt(1 - z * z), a = i * 2.39996; return [Math.cos(a) * r, Math.sin(a) * r, z] as const; }), PASO = [1.3, 2.4, 3.7, 5.4, 7.8, 11];
  for (let i = 0; i < n; i++) {
    if (salta(i)) continue; const x = NB[i * 3]!, y = NB[i * 3 + 1]!, z = NB[i * 3 + 2]!, s = z < 0 ? -1 : 1, e = -1 / (s + z), f = x * y * e, tx = 1 + s * x * x * e, ty = s * f, tz = -s * x, bx = f, by = s + y * y * e, bz = -y, ox = D[i * 3]! + x * H * 1.45, oy = D[i * 3 + 1]! + y * H * 1.45, oz = D[i * 3 + 2]! + z * H * 1.45; let tapa = 0, peso = 0;
    for (const [a, b, c] of dir) { const dx = tx * a + bx * b + x * c, dy = ty * a + by * b + y * c, dz = tz * a + bz * b + z * c; peso += c; for (const p of PASO) { const q = at(ox + dx * p * H, oy + dy * p * H, oz + dz * p * H); if (q < 0) break; if (occ[q]) { tapa += c * (1 - p / 13); break; } } }
    const ao = Math.max(0, Math.min(1, 1.12 - (tapa / peso) * 1.25)); C[i * 4] = ao; C[i * 4 + 1] = 0; C[i * 4 + 2] = (raiz(i) * 0.61803) % 1;
  }
  // cantos: los biseles y el grueso de cada plancha son triángulos finos. Llevan su propia copia de los vértices para no manchar la cara
  const doble = new Map<number, number>(); let k = n; for (let t = 0; t < fina.length; t++) if (fina[t]) for (let h = 0; h < 3; h++) { const v = I[t * 3 + h]!; if (!pinta(v)) continue; if (!gorda[v]) C[v * 4 + 1] = 1; else { let d = doble.get(v); if (d === undefined) doble.set(v, (d = k++)); I[t * 3 + h] = d; } }
  if (!doble.size) return m; const crece = (a: Float32Array, w: number) => { const r = new Float32Array(k * w); r.set(a); for (const [v, d] of doble) for (let h = 0; h < w; h++) r[d * w + h] = a[v * w + h]!; return r; }, C2 = crece(C, 4); for (const d of doble.values()) C2[d * 4 + 1] = 1; return { D: crece(D, 3), NB: crece(NB, 3), C: C2, I, otros: m.otros.map(({ a, w }) => ({ a: crece(a, w), w })) };
}
