// El agua de mar de verdad, para quien la quiera: oleaje (altura, cresta y pendiente), rizo, espuma que se come por los bordes, luz dentro del agua y brillo roto.
// Dos dibujos que se calculan una vez al cargar: el rizo sale de un espectro de mar con las crestas afiladas, y la espuma, de burbujas de tres tamaños. Ningún ruido por píxel.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
const { Fn, abs, dFdx, dFdy, dot, exp, fwidth, float, max, mix, normalize, pow, sin, cos, smoothstep, texture, vec2, vec3, vec4 } = TSL as any;
type V = any;
const N = 512, azar = (x: number, y: number, k: number) => { let a = Math.imul(x * 374761393 + y * 668265263 + k * 1274126177, 1103515245); a = Math.imul(a ^ (a >>> 13), 1274126177); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
const hecho = (D: Uint8Array) => { const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));

/** Transformada inversa de una línea, en el sitio. */
function linea(R: Float32Array, I: Float32Array, o: number, st: number) {
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const p = o + i * st, q = o + j * st, a = R[p]!, c = I[p]!; R[p] = R[q]!; I[p] = I[q]!; R[q] = a; I[q] = c; } }
  for (let L = 2; L <= N; L <<= 1) { const h = L >> 1; for (let k = 0; k < h; k++) { const w = (2 * Math.PI * k) / L, c = Math.cos(w), s = Math.sin(w); for (let i = k; i < N; i += L) { const p = o + i * st, q = p + h * st, x = R[q]! * c - I[q]! * s, y = R[q]! * s + I[q]! * c; R[q] = R[p]! - x; I[q] = I[p]! - y; R[p] = R[p]! + x; I[p] = I[p]! + y; } } }
}
let rizo: THREE.DataTexture | null = null;
/** Rojo y verde, la pendiente; azul, la altura; alfa, lo doblada que está la cresta. */
function dibujoRizo() {
  if (rizo) return rizo; const A = N * N, HR = new Float32Array(A), HI = new Float32Array(A), DR = new Float32Array(A), DI = new Float32Array(A);
  // espectro con viento: manda lo que va con él y queda algo cruzado. Se guarda altura + i·(desvío x) en un par y desvío y en el otro
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const kx = x < N / 2 ? x : x - N, ky = y < N / 2 ? y : y - N, k = Math.hypot(kx, ky); if (k < 2 || k > 200) continue;
    const c = ky / k, am = Math.pow(k, -1.88) * Math.sqrt(0.16 + 0.84 * c * c) * Math.exp(-((k / 130) ** 2)), u = Math.sqrt(-2 * Math.log(azar(x, y, 5) + 1e-6)) * am, f = azar(x, y, 9) * 6.2832, a = u * Math.cos(f), b = u * Math.sin(f), i = y * N + x;
    // la mitad opuesta, conjugada, se suma aquí mismo: altura real, y desvío = -i·k/|k|·altura
    const j = ((N - y) % N) * N + ((N - x) % N), sx = kx / k, sy = ky / k; const pon = (n: number, re: number, im: number, s: number) => { HR[n]! += re + s * sx * re; HI[n]! += im + s * sx * im; DR[n]! += s * sy * im; DI[n]! += -s * sy * re; }; pon(i, a, b, 1); pon(j, a, -b, -1);
  }
  for (const [R, I] of [[HR, HI], [DR, DI]] as const) { for (let y = 0; y < N; y++) linea(R, I, y * N, 1); for (let x = 0; x < N; x++) linea(R, I, x, N); }
  const lee = (T: Float32Array, x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, p = i & (N - 1), q = (i + 1) & (N - 1), r = (j & (N - 1)) * N, s = ((j + 1) & (N - 1)) * N; return (T[r + p]! * (1 - a) + T[r + q]! * a) * (1 - b) + (T[s + p]! * (1 - a) + T[s + q]! * a) * b; };
  let m = 0; const dob = new Float32Array(A); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, v = HI[y * N + ((x + 1) & (N - 1))]! - HI[y * N + ((x + N - 1) & (N - 1))]! + DR[((y + 1) & (N - 1)) * N + x]! - DR[((y + N - 1) & (N - 1)) * N + x]!; dob[i] = v / 2; m += v * v / 4; } const L = 0.42 / Math.sqrt(m / A);
  // la cresta se junta y el valle se abre: se busca de dónde viene cada punto
  const H = new Float32Array(A), J = new Float32Array(A); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let u = x, v = y; for (let n = 0; n < 4; n++) { const a = x + L * lee(HI, u, v), b = y + L * lee(DR, u, v); u = (u + a) / 2; v = (v + b) / 2; } H[y * N + x] = lee(HR, u, v); J[y * N + x] = L * lee(dob, u, v); }
  let s = 0, h = 0; const X = new Float32Array(A), Y = new Float32Array(A); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, a = H[y * N + ((x + 1) & (N - 1))]! - H[y * N + ((x + N - 1) & (N - 1))]!, b = H[((y + 1) & (N - 1)) * N + x]! - H[((y + N - 1) & (N - 1)) * N + x]!; X[i] = a; Y[i] = b; s += a * a + b * b; h += H[i]! * H[i]!; } s = Math.sqrt(s / A / 2); h = Math.sqrt(h / A);
  const D = new Uint8Array(A * 4); for (let i = 0; i < A; i++) { D[i * 4] = byte(0.5 + X[i]! / s / 8); D[i * 4 + 1] = byte(0.5 + Y[i]! / s / 8); D[i * 4 + 2] = byte(0.5 + H[i]! / h / 7); D[i * 4 + 3] = byte(0.35 + J[i]! * 0.55); }
  return (rizo = hecho(D));
}
let burbujas: THREE.DataTexture | null = null;
/** Rojo y verde, el relieve de la espuma; azul, el dibujo repartido por igual de 0 a 1 (así «cubre 0,3» es de verdad el 30 %); alfa, corros anchos, también repartidos. */
function dibujoEspuma() {
  if (burbujas) return burbujas; const A = N * N, P = new Float32Array(A), C = new Float32Array(A);
  const val = (x: number, y: number, F: number, k: number) => { const u = (x / N) * F, w = (y / N) * F, i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), g = (p: number, q: number) => azar((i + p) % F, (j + q) % F, k); return (g(0, 0) * (1 - s) + g(1, 0) * s) * (1 - t) + (g(0, 1) * (1 - s) + g(1, 1) * s) * t; };
  const lejos = (x: number, y: number, F: number, k: number) => { const i = Math.floor(x), j = Math.floor(y); let d = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const c = (i + p + F) % F, r = (j + q + F) % F, X = i + p + azar(c, r, k) - x, Y = j + q + azar(c, r, k + 7) - y, e = Math.sqrt(X * X + Y * Y) / (0.55 + 0.75 * azar(c, r, k + 13)); if (e < d) d = e; } return Math.min(d, 1.3); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = val(x, y, 6, 1) - 0.5, b = val(x, y, 6, 2) - 0.5, c = val(x, y, 17, 3) - 0.5, d = val(x, y, 17, 4) - 0.5, u = x / N + a * 0.11 + c * 0.034, w = y / N + b * 0.11 + d * 0.034, i = y * N + x, f = (F: number, k: number) => lejos((((u * F) % F) + F) % F, (((w * F) % F) + F) % F, F, k);
    // agujeros redondos de varios tamaños: lo que queda entre ellos son los hilos
    P[i] = f(9, 21) * 0.44 + f(23, 41) * 0.3 + f(58, 61) * 0.2 + val(x, y, 128, 8) * 0.08 + a * 0.3; C[i] = val(x, y, 4, 31) * 0.5 + val(x, y, 9, 32) * 0.27 + val(x, y, 21, 33) * 0.15 + val(x, y, 50, 34) * 0.08;
  }
  // sin nada más fino que dos casillas: ampliado, el borde sale curvo y no a escalones
  const suave = (T: Float32Array) => { const O = new Float32Array(A), K = [1, 4, 6, 4, 1]; for (const [R, W, h] of [[T, O, 1], [O, T, 0]] as const) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let k = -2; k <= 2; k++) s += K[k + 2]! * R[h ? y * N + ((x + k) & (N - 1)) : ((y + k) & (N - 1)) * N + x]!; W[y * N + x] = s / 16; } }; suave(P); suave(C);
  const reparte = (T: Float32Array) => { const O = T.slice().sort(), M = 1024, q = Array.from({ length: M + 1 }, (_, i) => O[Math.min(A - 1, Math.floor((i / M) * (A - 1)))]!); for (let i = 0; i < A; i++) { let a = 0, b = M; while (b - a > 1) { const m = (a + b) >> 1; if (q[m]! <= T[i]!) a = m; else b = m; } T[i] = a / M; } }; reparte(P); reparte(C);
  const D = new Uint8Array(A * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; D[i * 4] = byte(0.5 + (P[y * N + ((x + 1) & (N - 1))]! - P[y * N + ((x + N - 1) & (N - 1))]!) * 1.6); D[i * 4 + 1] = byte(0.5 + (P[((y + 1) & (N - 1)) * N + x]! - P[((y + N - 1) & (N - 1)) * N + x]!) * 1.6); D[i * 4 + 2] = byte(P[i]!); D[i * 4 + 3] = byte(C[i]!); }
  return (burbujas = hecho(D));
}
/** Rizo leído a `m` metros por repetición: xy pendiente (de -4 a 4 veces la normal), z altura, w cresta. */
export const rizoEn = (p: V, m: number, corre: V = vec2(0)): V => { const t: V = texture(dibujoRizo(), p.add(corre).div(m)); return vec4(t.xy.sub(0.5).mul(8), t.zw); };
export const espumaEn = (p: V, mx: number, my = mx): V => texture(dibujoEspuma(), p.div(vec2(mx, my)));

/** Olas de viento: dirección, largo en metros y peso. Las tres primeras son el mar de fondo; las demás, lo que levanta el viento. */
const OLAS = ([[0.35, 236, 1], [-0.52, 171, 0.8], [0.93, 118, 0.6], [-0.2, 74, 1], [0.62, 53, 0.78], [-0.86, 38, 0.6], [0.28, 27, 0.44], [1.22, 19.5, 0.32], [-0.5, 13.5, 0.22]] as const).map(([a, l, w], i) => ({ x: Math.sin(a), y: Math.cos(a), k: (2 * Math.PI) / l, w, v: Math.sqrt((9.8 * 2 * Math.PI) / l), f: i * 2.4 }));
const PF = OLAS.slice(0, 3).reduce((a, o) => a + o.w, 0), PV = OLAS.slice(3).reduce((a, o) => a + o.w, 0);
/** Altura del mar de fondo (x) y de las olas del viento (y), de -0,45 a 0,55, con cresta aguda y valle ancho: cada ola arrastra a las que lleva encima. */
export const oleaje: V = Fn(([p0, t]: V) => { const p = vec2(p0).toVar(), h = [float(0), float(0)] as V[]; OLAS.forEach((o, i) => { const q = p.x.mul(o.x).add(p.y.mul(o.y)).mul(o.k).add(t.mul(o.v)).add(o.f).toVar(), e = exp(sin(q).sub(1)).toVar(); h[i < 3 ? 0 : 1] = h[i < 3 ? 0 : 1]!.add(e.mul(o.w)); p.subAssign(vec2(o.x, o.y).mul(e.mul(cos(q)).mul(o.w * (i < 3 ? 9 : 3.4)))); }); return vec2(h[0]!.div(PF), h[1]!.div(PV)).sub(0.45); }).setLayout({ name: 'oleajeMar', type: 'vec2', inputs: [{ name: 'p0', type: 'vec2' }, { name: 't', type: 'float' }] });

/** Espuma: `cubre` de 0 a 1 es la parte de agua que tapa; al bajar se abre en celdas, se queda en hilos y desaparece. Devuelve x lo blanca, y las burbujas de debajo (agua lechosa), zw el relieve. `p` en metros, `largo` lo estirada que está a lo largo de y. */
export const espuma = (p: V, cubre: V, cerca: V, largo = 1.7): V => {
  // cada capa va girada (coseno, seno): así las casillas del dibujo nunca coinciden y no se ven cuadros al ampliarlo
  const capa = (m: number, c: number, s: number, x: number, y: number): V[] => { const q = p.add(vec2(x, y)).div(vec2(m, m * largo)).toVar(), t: V = texture(dibujoEspuma(), vec2(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c)))).toVar(), r = t.xy.sub(0.5).toVar(); return [t, vec2(r.x.mul(c).add(r.y.mul(s)), r.y.mul(c).sub(r.x.mul(s)))]; };
  const [a, ra] = capa(31, 0.966, 0.259, 0, 0) as [V, V], [b, rb] = capa(11, 0.574, 0.819, 7, 3) as [V, V], [c, rc] = capa(2.1, 0.342, -0.94, 3, 11) as [V, V];
  // metros por píxel: de cerca pesan más las burbujas pequeñas, el borde se ablanda y deja ver el agua
  const gx: V = dFdx(p).toVar(), gy: V = dFdy(p).toVar(), pix = pow(abs(gx.x.mul(gy.y).sub(gx.y.mul(gy.x))), 0.5), pegada: V = smoothstep(0.09, 0.02, pix).toVar();
  const d: V = a.z.mul(0.5).add(b.z.mul(0.32)).add(c.z.sub(0.5).mul(cerca.mul(0.18).add(pegada.mul(0.14))).add(0.09)).toVar(), u: V = cubre.mul(-0.86).add(0.93).toVar(), w: V = max(mix(float(0.16), float(0.055), cerca).add(pegada.mul(0.035)), fwidth(d).mul(0.8)).toVar();
  const cuerpo: V = smoothstep(u.sub(w), u.add(w.mul(3.5)), d).mul(0.45).add(0.55).mul(c.z.mul(0.24).add(0.8)).min(1);
  return vec4(smoothstep(u.sub(w), u.add(w), d).mul(mix(float(1), cuerpo, pegada)), smoothstep(u.sub(0.34), u.add(0.06), d), ra.add(rb.mul(0.9)).add(rc.mul(cerca)));
};
/** Blanco con volumen: sol de lado, cielo por arriba y sombra en los agujeros. `rel`, el relieve en el plano del agua ya puesto en el mundo. */
export const blancoEspuma = (Ne: V, sol: V, luzSol: V, luzCielo: V, x: V): V => luzCielo.mul(Ne.y.mul(0.35).add(0.65)).add(luzSol.mul(pow(max(dot(Ne, sol).mul(0.6).add(0.4), 0), 1.6))).mul(x.mul(0.5).add(0.5));
/** Cuánto refleja un agua con el rizo que ya no se ve: `r` es la pendiente media (0 un espejo, 0,3 mar movida). De lejos no se vuelve cromo. */
export const refleja = (nv: V, r: V | number): V => typeof r === 'number' ? pow(nv.oneMinus(), 5 * Math.exp(r * -2.69)).mul(0.98 / (22.7 * r ** 1.5 + 1)).add(0.02) : pow(nv.oneMinus(), exp(r.mul(-2.69)).mul(5)).div(pow(r, 1.5).mul(22.7).add(1)).mul(0.98).add(0.02);
/** Brillo del sol sobre el rizo: mancha ancha hecha de destellos. `chispa`, de 0 a 1, el dibujo que la rompe. */
export const destello = (R: V, sol: V, r: V, chispa: V): V => { const c = max(dot(R, sol), 0).toVar(), m = mix(float(900), float(46), smoothstep(0, 0.26, r)).toVar(); return pow(c, m).mul(m.mul(0.011).add(1.1)).mul(smoothstep(0.52, 0.8, chispa).mul(3.4).add(0.25)); };
/** Luz que atraviesa la ola: a contraluz y donde es fina. `alto` de 0 a 1. */
export const contraluz = (dir: V, Nn: V, sol: V, alto: V): V => { const h = max(dot(normalize(vec3(dir.x, 0, dir.z)), normalize(vec3(sol.x, 0, sol.z))), 0), plano = max(dot(vec3(dir.x, 0, dir.z), vec3(Nn.x, 0, Nn.z)).negate().add(0.12), 0); return pow(h, 3).mul(1.6).add(0.22).mul(alto.mul(alto)).mul(smoothstep(0, 0.55, plano)); };
/** Para soltar los dibujos al cerrar el juego no hace falta nada: se comparten entre niveles, como el de `dibujo-agua.ts`. */

// --- agua gruesa: la gran ola de 12-2 (31-12). Lo de arriba no cambia: lo usan otros mapas
/** Lo que deja pasar un agua de `g` metros de grueso: primero muere el rojo, luego el azul, y al final también el verde. */
export const filtro = (g: V): V => exp(vec3(1.05, 0.2, 0.235).mul(g).negate());
/** Cuánta luz de `L` (hacia el foco) sale por este lado del agua. El rizo la desvía (`tuerce`) y así corre hacia los costados de cada bulto; `cono`, lo cerrada que llega al ojo. `v`, hacia la cámara. */
export const porDentro = (v: V, Nn: V, L: V, tuerce: V, cono: V): V => pow(max(dot(v.negate(), normalize(L.add(Nn.mul(tuerce)))), 0), cono);
/** Espuma de ola que rompe: hilos largos arriba, corros en medio y burbujas de cerca, cada tamaño con su estirón. `x` lo que tapa, `leche` las burbujas de debajo, `gorda` de 0 (velo) a 1 (montón), `rel` el relieve. Borde siempre ancho: ampliada o reescalada no hace escalones. */
export const espumaViva = (p: V, cubre: V, cerca: V): { x: V; leche: V; gorda: V; rel: V } => {
  const capa = (m: number, largo: number, c: number, s: number, x: number, y: number): V[] => { const q = p.add(vec2(x, y)).div(vec2(m, m * largo)).toVar(), t: V = texture(dibujoEspuma(), vec2(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c)))).toVar(), r = t.xy.sub(0.5).toVar(); return [t, vec2(r.x.mul(c).add(r.y.mul(s)), r.y.mul(c).sub(r.x.mul(s)))]; };
  const [a, ra] = capa(43, 5.2, 0.985, 0.174, 0, 0) as [V, V], [b, rb] = capa(13, 3.6, 0.927, -0.375, 7, 3) as [V, V], [c, rc] = capa(3.4, 1.7, 0.342, -0.94, 3, 11) as [V, V];
  const d: V = a.z.mul(0.47).add(b.z.mul(0.35)).add(c.z.sub(0.5).mul(cerca.mul(0.2).add(0.05))).add(0.09).toVar(), u: V = cubre.mul(-0.86).add(0.94).toVar(), w: V = max(mix(float(0.15), float(0.1), cerca), fwidth(d).mul(1.5)).toVar(), hay: V = smoothstep(0.01, 0.1, cubre).toVar();
  const gorda: V = smoothstep(u.sub(0.02), u.add(0.4), d).mul(hay).toVar(), agujero: V = smoothstep(0.34, 0.12, c.z).mul(cerca).mul(gorda.oneMinus()).mul(0.6);
  return { x: smoothstep(u.sub(w), u.add(w), d).mul(hay).mul(agujero.oneMinus()), leche: smoothstep(u.sub(0.36), u.add(0.06), d).mul(hay), gorda, rel: ra.mul(0.8).add(rb).add(rc.mul(cerca)) };
};
/** Cáusticas: la red de hilos de luz que la superficie rizada deja sobre lo hundido. `p`, metros en planta ya corridos por la hondura; dos lecturas. Vuelve la luz en tres colores, abierta por los bordes como en un prisma. */
export const causticas = (p: V, t: V): V => {
  const a: V = rizoEn(p, 23, vec2(t.mul(0.9), t.mul(1.5))).toVar(), b: V = rizoEn(vec2(p.x.add(p.y.mul(0.5)), p.y.sub(p.x.mul(0.5))), 17, vec2(t.mul(-1.3), t.mul(0.7))).toVar();
  const d: V = a.z.sub(b.z).add(a.x.sub(b.y).mul(0.012)).toVar(), hilo: V = abs(vec3(d.sub(0.012), d, d.add(0.012))), abre: V = fwidth(d).add(0.035).toVar();
  return exp(hilo.div(abre).negate()).mul(float(0.035).div(abre)).add(exp(hilo.mul(-9)).mul(0.16)).mul(smoothstep(0.2, 0.75, a.z.add(b.z).mul(0.5)).mul(0.8).add(0.35));
};
