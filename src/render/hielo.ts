import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { MOVIL } from './movil.ts'; import { enVista, rampa } from './materiales-movil.ts'; import { haciaOjo, nMalla } from './luz-movil.ts';
const { Fn, If, Loop, abs, clamp, cross, dFdx, dFdy, dot, exp, float, floor, fract, int, length, log2, max, min, mix, normalView, normalize, positionView, positionViewDirection, positionWorld, select, sign, sin, smoothstep, sqrt, step, texture, time, vec2, vec3, vec4 } = TSL as any;
type V = any;

// Hielo de lago: el rayo se refracta al entrar y se camina por dentro. Las grietas son láminas casi verticales que se cortan de verdad con el rayo, y el azul sale de los metros de hielo que cruza la luz.

/** Metros por repetición del dibujo de grietas y puntos por lado. */
const LADO = 16, NG = 768;
/** Lo que se come el hielo por metro, exagerado para que se vea en dos metros de grosor. */
const COME = [0.9, 0.28, 0.12] as const;
const azar = (n: number) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

let grietasT: THREE.DataTexture[] = [], finoT: THREE.DataTexture | null = null;
/** Grietas, periódicas, en dos redes (0, las largas; 1, ramas y sueltas): en los cruces solo se ve la más cercana de cada red, y con una sola la otra salía con mellas. Por punto: rojo y verde, el vector en metros hasta la más cercana; azul, su fuerza en ese punto (0 en las puntas); alfa, un número propio de cada una. */
function grietas(red: 0 | 1): THREE.DataTexture {
  if (grietasT[red]) return grietasT[red]!; const R = azar(41), redes: number[][] = [[], []], S = redes[red]!; // x0 y0 x1 y1 fuerza0 fuerza1 número
  const camina = (x: number, y: number, a: number, largo: number, f: number, hijos: number, T: number[]) => { const id = R(), n = Math.ceil(largo / 0.3), vira = (R() - 0.5) * 0.05; for (let i = 0; i < n; i++) { a += vira + (R() - 0.5) * 0.09; if (R() < 0.05) a += (R() - 0.5) * 1.1; const X = x + Math.cos(a) * 0.3, Y = y + Math.sin(a) * 0.3, F = (k: number) => f * Math.min(1, k / 3, (n - k) / 5); T.push(x, y, X, Y, F(i), F(i + 1), id); x = X; y = Y; if (hijos && R() < 0.13) camina(x, y, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.9), 0.8 + R() * R() * 5, f * (0.45 + R() * 0.4), hijos - 1, redes[1]!); } };
  for (let i = 0; i < 5; i++) camina(R() * LADO, R() * LADO, i * 1.25 + R() * 0.7, 9 + R() * 12, 0.8 + R() * 0.2, 2, redes[0]!);
  for (let i = 0; i < 9; i++) camina(R() * LADO, R() * LADO, R() * 6.28, 1 + R() * 3, 0.35 + R() * 0.3, 1, redes[1]!);
  const N = NG, m = LADO / N, cual = new Int32Array(N * N).fill(-1), dist = new Float32Array(N * N).fill(1e9), D = new Uint16Array(N * N * 4), vec = [0, 0, 0], h = LADO / 2, enc = THREE.DataUtils.toHalfFloat;
  const mide = (k: number, x: number, y: number) => { const o = k * 7; let ax = S[o]! - x, ay = S[o + 1]! - y; const sx = Math.round(ax / LADO) * LADO, sy = Math.round(ay / LADO) * LADO; ax -= sx; ay -= sy; const bx = S[o + 2]! - S[o]!, by = S[o + 3]! - S[o + 1]!, t = Math.max(0, Math.min(1, -(ax * bx + ay * by) / (bx * bx + by * by))); vec[0] = ax + bx * t; vec[1] = ay + by * t; vec[2] = t; return vec[0] * vec[0] + vec[1] * vec[1]; };
  const prueba = (i: number, j: number, k: number) => { if (k < 0) return; const c = j * N + i; if (cual[c] === k) return; const d = mide(k, (i + 0.5) * m, (j + 0.5) * m); if (d < dist[c]!) { dist[c] = d; cual[c] = k; } };
  for (let k = 0; k < S.length / 7; k++) for (let q = 0; q <= 16; q++) { const t = q / 16, x = S[k * 7]! + (S[k * 7 + 2]! - S[k * 7]!) * t, y = S[k * 7 + 1]! + (S[k * 7 + 3]! - S[k * 7 + 1]!) * t; prueba(((Math.floor(x / m) % N) + N) % N, ((Math.floor(y / m) % N) + N) % N, k); }
  for (let v = 0; v < 2; v++) { // se contagia la más cercana a los vecinos, de ida y de vuelta
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (j + N - 1) % N, c = (i + 1) % N; prueba(i, j, cual[j * N + a]!); prueba(i, j, cual[b * N + i]!); prueba(i, j, cual[b * N + a]!); prueba(i, j, cual[b * N + c]!); }
    for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) { const a = (i + 1) % N, b = (j + 1) % N, c = (i + N - 1) % N; prueba(i, j, cual[j * N + a]!); prueba(i, j, cual[b * N + i]!); prueba(i, j, cual[b * N + a]!); prueba(i, j, cual[b * N + c]!); }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i, k = cual[c]!; mide(k, (i + 0.5) * m, (j + 0.5) * m); const o = k * 7; D[c * 4] = enc(Math.max(-h, Math.min(h, vec[0]!))); D[c * 4 + 1] = enc(Math.max(-h, Math.min(h, vec[1]!))); D[c * 4 + 2] = enc(S[o + 4]! + (S[o + 5]! - S[o + 4]!) * vec[2]!); D[c * 4 + 3] = enc(S[o + 6]!); }
  return (grietasT[red] = lista(new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.HalfFloatType), 4));
}
/** Lo fino, periódico: rojo, rayones a lo largo; verde, su pendiente; azul, nubes; alfa, plumas de la rotura (estiradas en vertical). */
function fino(): THREE.DataTexture {
  if (finoT) return finoT; const N = 1024, R = azar(7), ray = new Float32Array(N * N), D = new Uint8Array(N * N * 4);
  for (let i = 0; i < 120; i++) { let x = R() * N, y = R() * N; const L = 40 + R() * R() * 620, f = 0.18 + R() * R() * 0.9, par = R() < 0.35 ? 5 + R() * 6 : 0, dx0 = (R() - 0.5) * (R() < 0.3 ? 2.6 : 0.4), cur = (R() - 0.5) * (R() < 0.25 ? 0.009 : 0.0014); let dx = dx0; for (let k = 0; k < L; k++) { const e = f * Math.min(1, k / 30, (L - k) / 60) * (0.75 + 0.25 * Math.sin(k * 0.21 + i)); for (const o of par ? [0, par] : [0]) { const X = x + o, a = Math.floor(X), w = X - a, r = ((Math.floor(y) % N) + N) % N; for (const [q, g] of [[a, 1 - w], [a + 1, w]] as const) { const c = r * N + (((q % N) + N) % N); ray[c] = Math.min(1, ray[c]! + e * g); } } x += dx; dx += cur; y++; } }
  const onda = (Fx: number, Fy: number, s: number) => { const T = new Float32Array(Fx * Fy); const r = azar(s); for (let i = 0; i < T.length; i++) T[i] = r(); return (x: number, y: number) => { const u = (x / N) * Fx, v = (y / N) * Fy, i = u | 0, j = v | 0, a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), g = (I: number, J: number) => T[(J % Fy) * Fx + (I % Fx)]!; return (g(i, j) * (1 - p) + g(i + 1, j) * p) * (1 - q) + (g(i, j + 1) * (1 - p) + g(i + 1, j + 1) * p) * q; }; };
  const nub = [4, 9, 19, 41, 83, 170].map((f, i) => [onda(f, f, 20 + i), 0.52 * 0.55 ** i] as const), plu = [[9, 4], [23, 7], [61, 13], [140, 29]].map(([a, b], i) => [onda(a!, b!, 50 + i), 0.45 * 0.62 ** i] as const);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, l = ray[y * N + ((x + N - 1) % N)]!, r = ray[y * N + ((x + 1) % N)]!; let n = 0, p = 0; for (const [f, k] of nub) n += f(x, y) * k; const xt = x + 26 * Math.sin((y / N) * 12.566) + N; for (const [f, k] of plu) p += f(xt % N, y) * k; D[i * 4] = ray[i]! * 255; D[i * 4 + 1] = 127.5 + (r - l) * 127; D[i * 4 + 2] = Math.min(255, n * 235); D[i * 4 + 3] = Math.min(255, p * 235); }
  finoT = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); return lista(finoT, 8);
}
function lista(t: THREE.DataTexture, an: number) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = an; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; }

/** Hacia dónde mira la cámara, vista desde la superficie: x e y según `u` (metros), z hacia fuera. */
export const mirada = (u: V): V => { const p: V = MOVIL ? positionWorld : positionView, a = dFdx(u).toVar(), b = dFdy(u).toVar(), sg = sign(a.x.mul(b.y).sub(b.x.mul(a.y))), T: V = normalize(dFdx(p).mul(b.y).sub(dFdy(p).mul(a.y)).mul(sg)), B: V = normalize(dFdy(p).mul(a.x).sub(dFdx(p).mul(b.x)).mul(sg)), E: V = MOVIL ? haciaOjo : positionViewDirection; return vec3(dot(E, T), dot(E, B), max(dot(E, MOVIL ? nMalla : normalize(normalView)), 0.02)); };

export interface Hielo {
  /** punto de la superficie en metros: x de lado, y a lo largo (los rayones van con y) */ u: V;
  /** `mirada(u)` si ya se tiene */ ojo?: V;
  /** cuánto hay de cada cosa; 1, un lago helado de verdad */ grietas?: number | V; rayas?: number | V; burbujas?: number | V; /** la mitad de burbujas y de tamaños muy distintos */ sueltas?: boolean; escarcha?: number | V;
  /** nieve en polvo que arrastra el viento por encima, y hacia dónde corre (m/s) */ polvo?: number | V; viento?: [number, number];
  /** metros de hielo hasta el fondo */ hondo?: number; /** en Móvil, dos cortes por dentro en vez de tres: para lo que tapa media pantalla */ cortes?: 2;
  /** tamaño del dibujo: 1, grietas cada uno o dos metros */ escala?: number;
  /** metros de la cámara a los que lo de dentro ya no se ve y a los que se ve entero; de fábrica, [130, 45] */ alcance?: [number, number];
  /** metros hasta el borde: ahí se junta la escarcha y el hielo clarea */ borde?: V;
  /** lo que se ve al fondo: recibe el punto ya refractado (metros, como `u`) y lo hondo que está; devuelve color. Le llega la luz que deja pasar el hielo */ fondo?: (p: V, hondo: V) => V;
  /** pasos del rayo por dentro */ pasos?: number;
}
/** Hielo para cualquier material: `col`, `rough`, `nxy` (pendiente en los ejes de `u`), `em` (la luz que lleva dentro), `claro` (0 hielo limpio, 1 escarcha o nieve) y `pasa` (cuánto se ve lo de detrás, sin contar el azul). */
export function hielo(o: Hielo): { col: V; rough: V; nxy: V; em: V; claro: V; pasa: V } {
  if (MOVIL) return hieloM(o);
  const n = (v: number | V | undefined, d: number): V => float(v ?? d).toVar(), u: V = o.u.toVar(), E: V = (o.ojo ?? mirada(u)).toVar(), H = o.hondo ?? 2.4, esc = o.escala ?? 1, N = o.pasos ?? 7, kG = n(o.grietas, 1), kR = n(o.rayas, 1), kB = n(o.burbujas, 1), kE = n(o.escarcha, 1), kP = n(o.polvo, 0.6), borde: V = o.borde ?? float(99);
  const G = grietas(0), G2 = grietas(1), F = fino(), ab: V = vec3(...COME).toVar(), hx = length(dFdx(u)), hy = length(dFdy(u)), pie: V = sqrt(max(hx.mul(hy), 1e-8)).toVar(), lej: V = positionView.z.negate().toVar(), lod: V = max(log2(pie.mul(NG / LADO / esc)), 0).toVar(), cerca: V = smoothstep(...(o.alcance ?? [130, 45]), lej).toVar();
  // la piel: rayones en dos tandas, pulido desigual, escarcha y nieve que corre
  const r1: V = texture(F, u.div(vec2(5.3, 17))).toVar(), r2: V = texture(F, vec2(u.x.add(u.y.mul(0.11)), u.y).div(vec2(8.7, 31)).add(0.37)).toVar(), nub: V = texture(F, u.div(23)).b.toVar(), nub2: V = texture(F, u.div(4.1).add(0.21)).b.toVar(), raya: V = r1.r.mul(smoothstep(0.3, 0.6, nub)).add(r2.r.mul(0.65)).mul(kR).min(1).toVar();
  const vi = o.viento ?? [5, -9], w: V = u.sub(vec2(time.mul(vi[0]), time.mul(vi[1]))), hilo: V = texture(F, w.div(vec2(3.7, 21))).b.mul(texture(F, u.sub(vec2(time.mul(vi[0] * 0.6), time.mul(vi[1] * 0.6))).div(vec2(13, 47))).b).toVar(), polvo: V = smoothstep(0.24, 0.5, hilo).mul(kP).mul(0.75).toVar();
  const orla: V = smoothstep(1.5, 0, borde.add(nub2.sub(0.5).mul(2.4))).toVar(), grano: V = texture(F, u.div(0.83)).b.toVar(), esca: V = max(smoothstep(0.02, 0.5, orla.sub(grano.mul(0.55)).add(0.1)).mul(0.9), smoothstep(0.02, 0.3, smoothstep(0.56, 0.8, nub.mul(0.6).add(nub2.mul(0.42))).sub(grano.mul(0.55)).add(0.1)).mul(0.62)).mul(kE).clamp(0, 1).toVar();
  const sa: V = texture(G, u.div(LADO * esc)).toVar(), sb: V = texture(G2, u.div(LADO * esc)).toVar(), s0: V = select(dot(sa.xy, sa.xy).lessThan(dot(sb.xy, sb.xy)), sa, sb).toVar(), d0: V = length(s0.xy).mul(esc).toVar(), ancho: V = max(pie.mul(1.1), 0.011).toVar(), linea: V = smoothstep(ancho, ancho.mul(0.15), d0).mul(smoothstep(0.02, 0.4, s0.b)).mul(min(float(0.014).div(ancho), 1)).mul(kG).toVar();
  const s1: V = texture(G2, vec2(u.y, u.x.negate()).div(LADO * 0.37 * esc).add(0.31)).toVar(), pelo: V = smoothstep(ancho.mul(0.7), 0, length(s1.xy).mul(0.37 * esc)).mul(smoothstep(0.2, 0.7, s1.b)).mul(min(float(0.008).div(ancho), 1)).mul(smoothstep(0.35, 0.6, nub2)).mul(kG).toVar();
  const nxy: V = vec2(r1.g.sub(0.5).mul(1.3).add(r2.g.sub(0.5).mul(0.8)).mul(kR), 0).mul(smoothstep(60, 12, lej)).add(vec2(nub2.sub(0.5), nub.sub(0.5)).mul(0.05)).add(s0.xy.mul(linea.div(d0.add(0.004))).mul(0.25)).toVar();
  // por dentro
  const q: V = E.xy.negate().add(vec2(nub2.sub(0.5), r1.b.sub(0.5)).mul(0.12)).div(1.31).toVar(), cz: V = sqrt(max(dot(q, q).oneMinus(), 0.2)).toVar(), r: V = q.div(cz).toVar(), lar: V = float(1).div(cz).toVar();
  const luz = (z: V): V => exp(ab.mul(z.mul(lar.add(1))).negate());
  const dentro: V = Fn(() => {
    const suma: V = vec3(0).toVar(), pasa: V = float(1).toVar(), lad: V = vec2(sin(u.y.mul(0.17)), sin(u.x.mul(0.23).add(1.7))).mul(0.3).toVar(), av: V = r.add(lad).toVar();
    If(cerca.greaterThan(0.01), () => {
      if (o.burbujas !== 0) Loop({ start: int(0), end: int(5), type: 'int', condition: '<' }, ({ i }: V) => { // burbujas de gas: tortas blancas, una encima de otra, que se separan al moverse
        const fi: V = float(i), z: V = fi.mul(fi.mul(0.05).add(0.07)).add(0.03).toVar(), p: V = u.add(r.mul(z)).div(0.62 * esc).toVar(), c: V = floor(p).toVar(), h: V = fract(sin(vec3(dot(c, vec2(12.98, 78.23)), dot(c, vec2(39.34, 11.13)), dot(c, vec2(73.15, 52.23)))).mul(43758.54)).toVar(), rad: V = (o.sueltas ? h.z.mul(h.z).mul(h.z).mul(h.z).mul(0.3).add(0.018) : h.z.mul(h.z).mul(0.2).add(0.035)).mul(fract(h.x.mul(17).add(fi.mul(0.37))).mul(0.8).add(0.35)).toVar();
        const v: V = fract(p).sub(h.xy.mul(0.5).add(0.25)).toVar(), d: V = length(v).mul(sin(v.x.mul(23).add(h.x.mul(40)).add(fi)).mul(sin(v.y.mul(19).add(h.y.mul(40)))).mul(0.1).add(1)).toVar(), aa: V = pie.div(0.62 * esc).add(0.012), hay = step(fract(h.z.mul(7.3).add(h.x)), sin(c.x.mul(0.31).add(sin(c.y.mul(0.23)).mul(2))).mul(sin(c.y.mul(0.27).add(1))).mul(0.55).add(0.16).mul(o.sueltas ? 0.5 : 1)), disco: V = smoothstep(rad.add(aa), rad.sub(aa), d).mul(hay).toVar(), aro: V = smoothstep(rad.mul(0.3), rad, d).mul(0.35).add(0.6), a: V = disco.mul(aro).mul(0.85).mul(kB).mul(cerca).mul(pasa).toVar();
        suma.addAssign(luz(z).mul(vec3(0.78, 0.9, 0.96)).mul(a)); pasa.subAssign(a);
      });
      Loop({ start: int(0), end: int(N), type: 'int', condition: '<' }, ({ i }: V) => { // cada paso mira desde su mitad, hacia los dos lados, la grieta más cercana de cada red y corta el rayo con su lámina
        const a: V = float(i).div(N), b: V = float(i).add(1).div(N), z0: V = a.mul(a.mul(0.6).add(0.4)).mul(H).toVar(), dz: V = b.mul(b.mul(0.6).add(0.4)).mul(H).sub(z0).mul(0.5).toVar(), zm: V = z0.add(dz).toVar(), p: V = u.add(av.mul(zm)).div(LADO * esc).toVar();
        for (const red of [G, G2]) {
          const s: V = texture(red, p).level(lod).toVar(), d: V = max(length(s.xy), 1e-4).toVar(), nn: V = s.xy.div(d).toVar(), va: V = dot(av, nn).toVar(), t: V = d.mul(esc).div(max(abs(va), 1e-3)).toVar(), junto: V = clamp(dz.sub(t).div(dz.mul(0.4)).add(0.5), 0, 1).toVar();
          If(junto.greaterThan(0), () => {
            const z: V = max(zm.add(t.mul(sign(va))), 0).toVar(), ph: V = u.add(av.mul(z)).toVar(), baja: V = s.b.mul(fract(s.a.mul(7.7)).mul(0.6).add(0.5)).mul(H).toVar(), pl: V = texture(F, vec2(mix(ph.x, ph.y, step(0.707, abs(nn.x))).div(3.1 * esc).add(s.a), z.div(4.3))).level(max(lod.sub(1), 0)).a.toVar();
            const fin: V = smoothstep(baja, baja.mul(0.35), z.add(pl.sub(0.5).mul(1.1))), al: V = smoothstep(0.22, 0.72, pl).mul(0.8).add(0.12).mul(fin).mul(smoothstep(0, 0.25, s.b)).mul(clamp(float(0.42).div(abs(va).div(lar).add(0.18)), 0.4, 1.4)).mul(kG).mul(cerca).clamp(0, 0.92).mul(junto).mul(pasa).toVar();
            suma.addAssign(luz(z).mul(vec3(0.8, 0.93, 1)).mul(al)); pasa.subAssign(al);
          });
        }
      });
    });
    return vec4(suma, pasa);
  })().toVar();
  const pf: V = u.add(r.mul(H)).toVar(), turb: V = texture(F, u.add(r.mul(0.9)).div(11)).b.toVar(), k2: V = ab.mul(lar.add(1)), cuerpo: V = vec3(1).sub(exp(k2.mul(-H))).div(k2).mul(turb.mul(turb).mul(0.13).add(0.006)), hz: V = float(H).toVar(), suelo: V = o.fondo ? o.fondo(pf, hz) : vec3(0.3, 0.4, 0.45).mul(smoothstep(0.42, 0.75, texture(F, pf.div(9)).b));
  const vol: V = dentro.rgb.add(cuerpo.add(suelo.mul(luz(hz))).mul(dentro.a)).toVar();
  // y encima, lo blanco
  const bl: V = vec3(0.8, 0.88, 0.95), seco: V = max(esca, polvo).toVar(); let col: V = mix(vol, bl, max(max(linea.mul(0.8), pelo.mul(0.55)), raya.mul(0.45)).mul(seco.oneMinus())); col = mix(col, bl.mul(nub2.mul(0.3).add(0.75)), seco.mul(0.88)).toVar();
  const rough: V = mix(mix(nub.mul(0.09).add(0.03), float(0.42), raya.mul(0.8)), float(0.78), seco).toVar();
  return { col, rough, nxy: nxy.mul(seco.mul(0.7).oneMinus()), em: vol.mul(seco.oneMinus()), claro: seco, pasa: dentro.a.mul(seco.oneMinus()).mul(max(linea, raya.mul(0.45)).oneMinus()) };
}
/** El mismo hielo con la mitad de lecturas: una tanda de rayones, el viento de una vez, dos capas de burbujas y el rayo por dentro en tres cortes (las dos redes cerca de la piel, las largas hasta el fondo). */
function hieloM(o: Hielo) {
  const n = (v: number | V | undefined, d: number): V => float(v ?? d).toVar(), u: V = o.u.toVar(), E: V = (o.ojo ?? mirada(u)).toVar(), H = o.hondo ?? 2.4, esc = o.escala ?? 1, kG = n(o.grietas, 1), kR = n(o.rayas, 1), kB = n(o.burbujas, 1), kE = n(o.escarcha, 1), borde: V = o.borde ?? float(99);
  const G = grietas(0), G2 = grietas(1), F = fino(), ab: V = vec3(...COME), hx: V = dFdx(u), hy: V = dFdy(u), pie: V = sqrt(sqrt(max(dot(hx, hx).mul(dot(hy, hy)), 1e-16))).toVar(), lej: V = positionView.z.negate().toVar(), lod: V = max(log2(pie.mul(NG / LADO / esc)), 0).toVar(), cerca: V = rampa(...(o.alcance ?? [130, 45]), lej).toVar();
  const r1: V = texture(F, u.div(vec2(5.3, 17))).toVar(), nub: V = texture(F, u.div(23)).b.toVar(), nub2: V = texture(F, u.div(4.1).add(0.21)).b.toVar(), grano: V = r1.b, raya: V = r1.r.mul(rampa(0.3, 0.6, nub).add(0.4)).mul(kR).min(1).toVar();
  let polvo: V = float(0); if (o.polvo !== 0) { const vi = o.viento ?? [5, -9]; const h: V = texture(F, u.sub(vec2(time.mul(vi[0]), time.mul(vi[1]))).div(vec2(3.7, 21))).b.toVar(); polvo = rampa(0.26, 0.52, h.mul(h)).mul(n(o.polvo, 0.6)).mul(0.75).toVar(); }
  const orla: V = rampa(1.5, 0, borde.add(nub2.sub(0.5).mul(2.4))), gr: V = grano.mul(-0.55).add(0.1).toVar(), esca: V = max(rampa(0.02, 0.5, orla.add(gr)).mul(0.9), rampa(0.02, 0.3, rampa(0.56, 0.8, nub.mul(0.6).add(nub2.mul(0.42))).add(gr)).mul(0.62)).mul(kE).clamp(0, 1).toVar();
  const uG: V = u.div(LADO * esc).toVar(), sa: V = texture(G, uG).toVar(), sb: V = texture(G2, uG).toVar(), s0: V = mix(sa, sb, step(dot(sb.xy, sb.xy), dot(sa.xy, sa.xy))).toVar(), d0: V = length(s0.xy).mul(esc).toVar(), ancho: V = max(pie.mul(1.1), 0.011).toVar(), linea: V = rampa(ancho, ancho.mul(0.15), d0).mul(rampa(0.02, 0.4, s0.b)).mul(min(float(0.014).div(ancho), 1)).mul(kG).toVar();
  const nxy: V = vec2(r1.g.sub(0.5).mul(1.7).mul(kR), 0).mul(rampa(60, 12, lej)).add(vec2(nub2.sub(0.5), nub.sub(0.5)).mul(0.05)).add(s0.xy.mul(linea.div(d0.add(0.004))).mul(0.25)).toVar();
  const q: V = E.xy.negate().add(vec2(nub2.sub(0.5), grano.sub(0.5)).mul(0.12)).div(1.31).toVar(), cz: V = sqrt(max(dot(q, q).oneMinus(), 0.2)).toVar(), lar: V = float(1).div(cz).toVar(), r: V = q.mul(lar).toVar(), k2: V = ab.mul(lar.add(1)).toVar(), luz = (z: V): V => exp(k2.mul(z).negate());
  const dentro: V = Fn(() => {
    const suma: V = vec3(0).toVar(), pasa: V = float(1).toVar(), av: V = r.add(vec2(sin(u.y.mul(0.17)), sin(u.x.mul(0.23).add(1.7))).mul(0.3)).toVar(), kc: V = kG.mul(cerca).toVar();
    If(cerca.greaterThan(0.01), () => {
      if (o.burbujas !== 0) for (const [i, z] of [[0, 0.06], [1, 0.34]] as const) {
        const p: V = u.add(r.mul(z)).div(0.62 * esc).add(i * 7.3).toVar(), c: V = floor(p).toVar(), h: V = fract(sin(vec3(dot(c, vec2(12.98, 78.23)), dot(c, vec2(39.34, 11.13)), dot(c, vec2(73.15, 52.23)))).mul(43758.54)).toVar(), h2: V = h.z.mul(h.z).toVar(), rad: V = (o.sueltas ? h2.mul(h2).mul(0.3).add(0.018) : h2.mul(0.2).add(0.035)).mul(h.x.mul(0.8).add(0.35)).toVar();
        const v: V = p.sub(c).sub(h.xy.mul(0.5).add(0.25)), d: V = length(v).toVar(), aa: V = pie.div(0.62 * esc).add(0.012), hay = step(fract(h.z.mul(7.3).add(h.x)), rampa(0.45, 0.8, nub).mul(o.sueltas ? 0.6 : 1.2)), a: V = rampa(rad.add(aa), rad.sub(aa), d).mul(hay).mul(rampa(rad.mul(0.3), rad, d).mul(0.35).add(0.6)).mul(0.85).mul(kB).mul(cerca).mul(pasa).toVar();
        suma.addAssign(luz(float(z)).mul(vec3(0.78, 0.9, 0.96)).mul(a)); pasa.subAssign(a);
      }
      for (const [red, z0, z1] of (o.cortes ? [[G, 0, 0.25], [G2, 0.25, 1]] : [[G, 0, 0.2], [G2, 0, 0.2], [G, 0.2, 1]]) as [V, number, number][]) {
        const dz = (z1 - z0) * H * 0.5, zm = z0 * H + dz, s: V = texture(red, u.add(av.mul(zm)).div(LADO * esc)).level(lod).toVar(), d: V = max(length(s.xy), 1e-4).toVar(), nn: V = s.xy.div(d).toVar(), va: V = dot(av, nn).toVar(), t: V = d.mul(esc).div(max(abs(va), 1e-3)).toVar(), junto: V = clamp(t.mul(-2.5 / dz).add(3), 0, 1).toVar();
        If(junto.greaterThan(0), () => {
          const z: V = max(t.mul(sign(va)).add(zm), 0).toVar(), ph: V = u.add(av.mul(z)).toVar(), baja: V = s.b.mul(fract(s.a.mul(7.7)).mul(0.6).add(0.5)).mul(H).toVar(), pl: V = texture(F, vec2(mix(ph.x, ph.y, step(0.707, abs(nn.x))).div(3.1 * esc).add(s.a), z.div(4.3))).level(max(lod.sub(1), 0)).a.toVar();
          const al: V = rampa(0.22, 0.72, pl).mul(0.8).add(0.12).mul(rampa(baja, baja.mul(0.35), z.add(pl.sub(0.5).mul(1.1)))).mul(rampa(0, 0.25, s.b)).mul(clamp(float(0.42).div(abs(va).mul(cz).add(0.18)), 0.4, 1.4)).mul(kc).clamp(0, 0.92).mul(junto).mul(pasa).toVar();
          suma.addAssign(luz(z).mul(vec3(0.8, 0.93, 1)).mul(al)); pasa.subAssign(al);
        });
      }
    });
    return vec4(suma, pasa);
  })().toVar();
  const pf: V = u.add(r.mul(H)).toVar(), lh: V = exp(k2.mul(-H)).toVar(), cuerpo: V = lh.oneMinus().div(k2).mul(nub.mul(nub).mul(0.13).add(0.006)), suelo: V = o.fondo ? o.fondo(pf, float(H)) : vec3(0.3, 0.4, 0.45).mul(rampa(0.42, 0.75, texture(F, pf.div(9)).b)), vol: V = dentro.rgb.add(cuerpo.add(suelo.mul(lh)).mul(dentro.a)).toVar();
  const bl: V = vec3(0.8, 0.88, 0.95), seco: V = max(esca, polvo).toVar(), lim: V = seco.oneMinus().toVar(), col: V = mix(mix(vol, bl, max(linea.mul(0.8), raya.mul(0.45)).mul(lim)), bl.mul(nub2.mul(0.3).add(0.75)), seco.mul(0.88)).toVar();
  return { col, rough: mix(mix(nub.mul(0.09).add(0.03), float(0.42), raya.mul(0.8)), float(0.78), seco).toVar(), nxy: nxy.mul(seco.mul(0.7).oneMinus()), em: vol.mul(lim), claro: seco, pasa: dentro.a.mul(lim).mul(max(linea, raya.mul(0.45)).oneMinus()) };
}
export const liberaHielo = () => { for (const t of grietasT) t?.dispose(); finoT?.dispose(); grietasT = []; finoT = null; };
/** Pendiente en los ejes de `u` a normal de vista. */
export const normalHielo = (nxy: V, u: V): V => { if (MOVIL) { const N: V = nMalla, sx: V = dFdx(positionWorld), sy: V = dFdy(positionWorld), R1: V = cross(sy, N).toVar(), det: V = dot(sx, R1).toVar(); return enVista(normalize(abs(det).max(1e-9).mul(N).add(sign(det).mul(R1.mul(dot(nxy, dFdx(u))).add(cross(N, sx).mul(dot(nxy, dFdy(u)))))))); } const N0 = normalize(normalView), sx = dFdx(positionView), sy = dFdy(positionView), hx = dot(nxy, dFdx(u)).negate(), hy = dot(nxy, dFdy(u)).negate(), R1 = cross(sy, N0), R2 = cross(N0, sx), det = dot(sx, R1); return normalize(abs(det).max(1e-9).mul(N0).sub(sign(det).mul(R1.mul(hx).add(R2.mul(hy))))); };
