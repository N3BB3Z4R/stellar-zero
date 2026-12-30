// La herida del Tronco hueco (w12l2): el tronco se raja de arriba abajo justo donde va la pista, entra el sol en cuchillas, el río revienta la pared en chorros, te alcanza y te saca por la grieta.
// Todo depende del metro de la nave (`uS`, y `uLuz`, cuánto sol entra): al reaparecer sale igual. Nada se crea en carrera.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uFogCol, uFogD, uFogSun } from '../environment.ts';
import { lee } from '../dibujo-agua.ts';
import { fbm } from '../geo.ts';
import { shared } from '../shared.ts';
const { abs, attribute, cameraPosition, cos, cross, dot, exp, float, length, max, min, mix, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, time, varying, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x: number) => Math.max(0, Math.min(1, x)), ss = (a: number, b: number, x: number) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;
const az = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
export const uGrieta = shared(-1e4), uLuz = shared(0), uBoca = shared(0);
/** Lo que mide la herida: por dónde cruza la pista la pared (`a`, `y`, `s`), radio ahí y el metro del golpe. */
export interface Sitio { a: number; y: number; s: number; r: number; golpe: number }
export const ARRIBA = 215, ABAJO = 92;
/** Media anchura de la herida a `h` metros de la calzada: ancha donde se pasa, en punta por arriba. */
export const ancho = (h: number) => (h > 44 ? 66 * Math.pow(lim(1 - (h - 44) / (ARRIBA - 44)), 0.62) : h < -40 ? 66 * Math.pow(lim(1 - (-40 - h) / (ABAJO - 40)), 0.5) : 66) * (0.9 + 0.32 * fbm(h * 0.045, 2, 4, 3)) + 9 * (az(Math.floor(h / 9), 3) - 0.5);
/** 1 en el borde de la herida, más dentro. */
export const dentroDe = (c: Sitio, a: number, y: number) => { const h = y - c.y; if (h > ARRIBA || h < -ABAJO) return 0; const d = Math.abs(Math.atan2(Math.sin(a - c.a), Math.cos(a - c.a))) * c.r; return Math.min(3, Math.max(0, ancho(h)) / Math.max(1, d)); };

/** Cómo se mueve cada duela: primero cede y deja rendijas; después salta hacia fuera, girando, y cae. `aO`, su centro; `aF`, metro en que salta, giro, lado y azar. */
export function salta(): V {
  const O: V = attribute('aO', 'vec3'), K: V = attribute('aF', 'vec4'), G: V = attribute('aG', 'vec3') /* hacia fuera */, ta: V = vec3(G.z.negate(), 0, G.x), q: V = positionGeometry.sub(O), cede: V = smoothstep(K.x.sub(150), K.x.sub(10), uGrieta).toVar(), t: V = max(uGrieta.sub(K.x), 0).div(80).toVar();
  const e: V = normalize(ta.mul(K.w.sub(0.5)).add(vec3(0, K.z, 0)).add(G.mul(K.w.mul(3).fract().sub(0.5)))), an: V = cede.mul(0.09).mul(K.w.sub(0.3)).add(t.mul(K.y)).toVar(), c: V = an.cos(), s: V = an.sin(), giro: V = q.mul(c).add(cross(e, q).mul(s)).add(e.mul(dot(e, q)).mul(c.oneMinus()));
  return O.add(giro.mul(cede.mul(-0.1).add(1))).add(ta.mul(K.z.mul(cede.mul(2.4).add(t.mul(26)).add(t.mul(t).mul(30))))).add(G.mul(cede.mul(K.w).mul(3).add(t.mul(34)).add(t.mul(t).mul(16)))).sub(vec3(0, 1, 0).mul(min(t.mul(t).mul(24), 700)));
}
/** Las duelas: tablones gruesos de duramen con las puntas en astillas, que cierran la herida hasta que se raja. Devuelve la malla suelta; la luz y el material los pone el mapa. */
export function duelas(c: Sitio, pared: (a: number, y: number, m?: number) => P3) {
  const p: number[] = [], d: number[] = [], ix: number[] = [], O: number[] = [], F: number[] = [], G: number[] = [], out = v3(Math.cos(c.a), 0, Math.sin(c.a)); let n = 0;
  for (let f = 0; f < 11; f++) for (let k = -7; k < 7; k++) {
    const h0 = -ABAJO + f * 28 + az(k, 9) * 20, L = 40 + az(k, f) * 16, w = 10.6, x0 = k * w, hm = h0 + L / 2, xm = x0 + w / 2; if (Math.abs(xm) > ancho(hm) + 7 || hm > ARRIBA + 10) continue; n++;
    const b0 = p.length / 3, NX = 6, NY = 5, cen = pared(c.a + xm / c.r, c.y + hm, 4), gr = 5 + az(f, k) * 5;
    // de arriba abajo, y del centro a los lados: a la altura de la calzada ya no queda nada 150 m antes de pasar
    const salto = c.s - 335 + 130 * lim((ARRIBA - hm) / ARRIBA) + 72 * (Math.abs(xm) / 66) + az(f * 3, k) * 26;
    for (const capa of [0, 1]) for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const u = i / NX, z = j / NY, punta = (j === 0 ? -1 : j === NY ? 1 : 0) * (2 + 13 * Math.pow(az(i + k * 7, f * 2 + (j ? 1 : 0)), 1.5)), y = c.y + h0 + L * z + punta, x = x0 + w * u * 1.02, q = pared(c.a + x / c.r, y, capa ? gr * (0.5 + 0.5 * Math.sin(Math.PI * (0.12 + 0.76 * u))) : -0.6); p.push(q.x, q.y, q.z); d.push(x * 1.0, y, capa ? 0.5 : 1, 0); O.push(cen.x, cen.y, cen.z); F.push(salto, (az(k * 3, f) - 0.5) * 2.6, k < 0 ? -1 : 1, az(k, f * 5)); G.push(out.x, out.y, out.z);
    }
    const S = (NX + 1) * (NY + 1), at = (capa: number, i: number, j: number) => b0 + capa * S + j * (NX + 1) + i, cara = (a: number, b: number, e: number, g: number) => ix.push(a, b, e, a, e, g);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) for (const q of [0, 1]) cara(at(q, i, j), at(q, i + 1, j), at(q, i + 1, j + 1), at(q, i, j + 1));
    for (let j = 0; j < NY; j++) for (const i of [0, NX]) cara(at(0, i, j), at(1, i, j), at(1, i, j + 1), at(0, i, j + 1)); for (let i = 0; i < NX; i++) for (const j of [0, NY]) cara(at(0, i, j), at(1, i, j), at(1, i + 1, j), at(0, i + 1, j));
  }
  return { p, d, ix, O, F, G, n };
}
/** El sol que entra: el fondo de la grieta y sus cuchillas, que cruzan el tronco hasta la pista. `aD` = de lado a lado, a lo largo, fuerza y clase (0 fondo, 1 cuchilla). */
export function sol(c: Sitio, pared: (a: number, y: number, m?: number) => P3) {
  const p: number[] = [], d: number[] = [], ix: number[] = [], out = v3(Math.cos(c.a), 0, Math.sin(c.a)), ta = v3(-out.z, 0, out.x), v = (q: P3, x: number, y: number, f: number, k: number) => { p.push(q.x, q.y, q.z); d.push(x, y, f, k); }, C = pared(c.a, c.y, 0);
  { const b = p.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) v(C.clone().addScaledVector(out, 60).addScaledVector(ta, x * 210).add(v3(0, -210 + y * 560, 0)), x, y, 1, 0); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  for (let i = 0; i < 16; i++) { const b = p.length / 3, h = -30 + (i / 15) * 200, x = (az(i, 1) - 0.5) * 1.2 * ancho(h), w = 3 + az(i, 2) * 8, o = pared(c.a + x / c.r, c.y + h, 3), L = 190 + az(i, 5) * 120, di = out.clone().negate().addScaledVector(ta, (az(i, 4) - 0.5) * 0.5).add(v3(0, -0.42 - az(i, 6) * 0.25, 0)).normalize(); for (const [a, u] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) v(o.clone().add(v3(0, a * (10 + w * 1.4) * (1 + u * 0.5), 0)).addScaledVector(ta, a * w * (1 + u)).addScaledVector(di, L * u), a, u, 0.34, 1); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(d, 4)); g.setIndex(ix); return g;
}
/** La luz de fuera en la boca del agua: un resplandor de cara a quien sale. */
export function pielBoca() { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); m.fog = false; const c: V = varying(attribute('aD', 'vec4')).xy.toVar(), r: V = length(c).toVar(), ra: V = lee(vec2((TSL as any).atan(c.y, abs(c.x).add(0.02)).mul(9), r.sub(time.mul(0.3))), 4, 9).z; m.colorNode = vec3(1, 0.88, 0.62).mul(pow(max(r.oneMinus(), 0), 2).mul(ra.mul(0.9).add(0.35))).mul(uBoca); return m; }
export function pielSol() {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); m.fog = false; const D: V = varying(attribute('aD', 'vec4')), l: V = length(positionWorld.sub(cameraPosition)), po: V = lee(vec2(D.x.mul(22), D.y.mul(12).sub(time.mul(0.2))), 13, 11).z.mul(1.1).add(0.3);
  const ce: V = vec2(D.x, D.y.sub(0.5).mul(2)).toVar(), rr: V = length(ce).toVar(), rayo: V = lee(vec2((TSL as any).atan(ce.y, ce.x.abs().add(0.02)).mul(9), rr.mul(1.5).sub(time.mul(0.15))), 5, 9).z.toVar(), fondo: V = pow(max(rr.oneMinus(), 0), 1.6).mul(rayo.mul(1.1).add(0.12)).add(pow(max(rr.mul(3.2).oneMinus(), 0), 2).mul(1.3)), cuch: V = smoothstep(1, 0.4, abs(D.x)).mul(po).mul(pow(max(D.y.oneMinus(), 0), 1.3)).mul(smoothstep(14, 90, l)).mul(exp(l.mul(uFogD).mul(-0.7)));
  m.colorNode = mix(vec3(1, 0.86, 0.56), vec3(1, 0.7, 0.34), D.w).mul(mix(fondo, cuch, D.w)).mul(D.z).mul(uLuz); return m;
}
/** Un chorro: de la pared al cauce, en parábola, cada vez más ancho y roto. */
export interface Chorro { de: P3; a: P3; r: number; s: number; sube?: number }
export function chorros(L: Chorro[]) {
  const p: number[] = [], d: number[] = [], e: number[] = [], ix: number[] = [], N = 26, C = 12;
  L.forEach((q, n) => { for (const capa of [0, 1]) { const b0 = p.length / 3, dir = q.a.clone().sub(q.de).setY(0).normalize(), lado = v3(-dir.z, 0, dir.x); for (let j = 0; j <= N; j++) { const u = j / N, c = q.de.clone().lerp(q.a, u); c.y = q.de.y + (q.a.y - q.de.y) * u * u + (q.sube ?? 4) * Math.sin(Math.PI * Math.min(1, u * 1.2)) * (1 - u); const r = q.r * (0.5 + 0.9 * u) * (capa ? 1.35 : 1); for (let i = 0; i <= C; i++) { const a = (i / C) * TAU, k = r * (0.72 + 0.7 * Math.abs(fbm(Math.cos(a) * 1.6 + n * 3, Math.sin(a) * 1.6 + u * 2.2, capa, 3)) * 1.6); p.push(c.x + lado.x * Math.cos(a) * k + dir.x * Math.sin(a) * k * 0.4, c.y + Math.sin(a) * k * 0.9, c.z + lado.z * Math.cos(a) * k + dir.z * Math.sin(a) * k * 0.4); d.push((i / C) * r * 6, u * q.de.distanceTo(q.a), u, capa); e.push(q.s); if (i && j) { const z = b0 + j * (C + 1) + i; ix.push(z - C - 2, z - C - 1, z, z - C - 2, z, z - 1); } } } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(d, 4)); g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 1)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Agua que cae, translúcida: cuerpo verde que deja pasar la luz, vetas que corren y bajo deshecho. Con `brota`, sale de su sitio cuando le toca (`aE`, metro). */
export function pielChorro(brota: boolean) {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true }), D: V = varying(attribute('aD', 'vec4')), d: V = normalize(cameraPosition.sub(positionWorld)).toVar(), n: V = normalize(varying(attribute('normal', 'vec3'))), f: V = abs(dot(n, d)).toVar(), q: V = vec2(D.x, D.y.mul(0.1).sub(time.mul(7))), A: V = lee(q, 15, 15).toVar(), B: V = lee(vec2(D.x.add(A.x.mul(2)), D.y.mul(0.09).sub(time.mul(11))), 6.5, 6.5, 0.4).toVar(), cer: V = smoothstep(420, 90, length(cameraPosition.sub(positionWorld)));
  const veta: V = smoothstep(0.42, 0.8, A.w.mul(0.55).add(mix(float(0.5), B.w, cer.mul(0.75).add(0.25)).mul(0.55))).toVar(), canto: V = pow(f.oneMinus(), 2.2).toVar(), luz: V = uFogSun.mul(0.9).add(uFogCol.mul(0.8)).add(vec3(0.05, 0.07, 0.06));
  const cuerpo: V = mix(vec3(0.004, 0.026, 0.022), vec3(0.05, 0.17, 0.125), A.z.mul(A.z).add(canto.mul(0.45)).clamp(0, 1)); m.colorNode = cuerpo.mul(luz.mul(1.7).add(0.3)).add(vec3(0.85, 0.96, 0.9).mul(veta.mul(0.7).add(canto.mul(0.2)).add(smoothstep(0.6, 1, D.z).mul(B.z).mul(0.7))).mul(luz.mul(1.5).add(0.22)));
  let o: V = mix(float(0.72).add(veta.mul(0.3)), veta.mul(0.75), D.w).mul(smoothstep(1.02, 0.72, D.z.add(B.z.sub(0.5).mul(0.7)))); if (brota) { const E: V = varying(attribute('aE', 'float')); o = o.mul(smoothstep(0, 0.12, uGrieta.sub(E).div(70).sub(D.z).add(B.z.sub(0.5).mul(0.2)))); } m.opacityNode = o.clamp(0, 1); m.alphaTest = 0.04; return m;
}
/** Lo que arrastra el río: troncos partidos, tablones en astillas, setas de estante y trozos de panal, con su color en los vértices. */
export function pecios(): THREE.BufferGeometry[] {
  const pinta = (g0: THREE.BufferGeometry, f: (x: number, y: number, z: number, i: number) => [number, number, number]) => { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position!, c: number[] = []; for (let i = 0; i < p.count; i++) c.push(...f(p.getX(i), p.getY(i), p.getZ(i), i)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
  const tronco = (k: number) => { const L = 9 + az(k, 1) * 7, r = 1.1 + az(k, 2) * 1.1, g = new THREE.CylinderGeometry(r, r * 0.86, L, 11, 7), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), e = Math.abs(y) > L * 0.49 ? (y > 0 ? 1 : -1) * 2.6 * az(Math.round(a * 3), k) * Math.min(1, Math.hypot(x, z)) : 0, w = 1 + 0.16 * Math.sin(a * 5 + k) + 0.1 * fbm(a, y * 0.4, k, 2); p.setXYZ(i, x * w + 0.5 * Math.sin(y * 0.3 + k), y + e, z * w); } return pinta(g, (x, y, z) => { const c = Math.abs(y) > L * 0.45, n = 0.7 + 0.5 * az(Math.round(Math.atan2(z, x) * 6), Math.round(y)); return c ? [0.62 * n, 0.4 * n, 0.2 * n] : [0.17 * n, 0.1 * n, 0.05 * n]; }); };
  const astilla = (k: number) => { const L = 5 + az(k, 3) * 8, w = 0.7 + az(k, 4) * 1.3, g = new THREE.BoxGeometry(w, L, w * 0.45, 3, 5, 1), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const y = p.getY(i), u = Math.abs(y) / (L / 2), x = p.getX(i); p.setXYZ(i, x * (1 - 0.75 * Math.pow(u, 3)) + 0.12 * Math.sin(y * 2 + k), y + (u > 0.99 ? Math.sign(y) * 2.2 * az(Math.round(x * 5), k) : 0), p.getZ(i) * (1 - 0.6 * u * u)); } return pinta(g, (x, y) => { const n = 0.75 + 0.5 * az(Math.round(x * 6), Math.round(y * 0.7)); return [0.66 * n, 0.4 * n, 0.18 * n]; }); };
  const seta = (k: number) => { const r = 2.4 + az(k, 5) * 2.2, g = new THREE.LatheGeometry([[0.02, -0.4], [0.6, -0.16], [0.96, 0], [0.9, 0.16], [0.4, 0.34], [0.02, 0.36]].map(([x, y]) => new THREE.Vector2(x! * r, y! * r)), 16); return pinta(g, (x, y, z) => { const q = Math.hypot(x, z) / r, a = 0.8 + 0.2 * Math.sin(q * 26); return y < 0 ? [0.72, 0.5, 0.26] : q > 0.86 ? [0.95, 0.84, 0.62] : [0.55 * a, 0.24 * a, 0.08 * a]; }); };
  const panal = (k: number) => { const P: number[] = [], C: number[] = [], e = 1.05; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { if (az(i + k * 5, j) < 0.24 || i * i + j * j > 6) continue; const g = new THREE.CylinderGeometry(e, e * 0.82, 2, 6, 1, true).rotateX(Math.PI / 2).toNonIndexed(), q = g.attributes.position!, x = (i + (j & 1) * 0.5) * e * 1.76, y = j * e * 1.52; for (let n = 0; n < q.count; n++) { P.push(q.getX(n) + x, q.getY(n) + y, q.getZ(n)); const c = q.getZ(n) > 0 ? 1 : 0.55; C.push(0.95 * c, 0.52 * c, 0.1 * c); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
  return Array.from({ length: 52 }, (_, i) => (i % 6 === 2 ? seta(i) : i % 6 === 5 ? panal(i) : i % 2 ? astilla(i) : tronco(i)));
}
/** Cuánto sol entra en el metro `s`. */
export const luzEn = (c: Sitio, s: number) => 1.15 * ss(c.s - 440, c.s - 190, s) * (1 - ss(c.s - 10, c.s + 110, s));
