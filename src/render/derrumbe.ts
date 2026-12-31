// El lago de la mina de Horquillas (w8l2): el tajo que lo cava en la ladera y el agua, en calma. Lo que se viene abajo delante de la nave, en bancos.ts.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Taller } from './caida.ts';
import { lee } from './dibujo-agua.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from './environment.ts';
import { fbm, mulberry } from './geo.ts';
import { v3 } from './mega.ts';
import { shared } from './shared.ts';
const { Discard, Fn, attribute, cameraPosition, cross, dFdx, dFdy, dot, exp, length, max, mix, normalize, positionLocal, positionWorld, pow, reflect, sin, smoothstep, vec2, vec3 } = TSL as any;
type V = any;
/** El lago al pie de la mina: lo cava la ladera y lo pinta esto. */
export interface Lago { x: number; z: number; y: number; r: number; /** la boca del tajo que baja a él, junto a la pista */ ex: number; ez: number; ey: number }
export function lagoDe(v: Taller, s: number): Lago { const e = v.marco(s).elements, l = Math.hypot(e[8]!, e[10]!), fx = -e[8]! / l, fz = -e[10]! / l; return { x: e[12]! + fx * 330 + fz * 215, z: e[14]! + fz * 330 - fx * 215, y: e[13]! - 66, r: 285, ex: e[12]! - fx * 95 + fz * 85, ez: e[14]! - fz * 95 - fx * 85, ey: e[13]! - 26 }; }
/** Cuánto baja el terreno para hacerle sitio. */
export const cava = (L: Lago, x: number, z: number, h: number) => {
  const ro = fbm(x * 0.006, z * 0.006, 5, 2), q = Math.hypot(x - L.x, z - L.z) / L.r + ro * 0.16; if (q < 1.6) h = Math.min(h, L.y - 16 + Math.max(0, q - 1) * L.r * 0.5 + Math.max(0, q - 1.1) * L.r * 2.6);
  // el tajo por donde se vuelca el monte: de la pista al agua, cada vez más ancho y más hondo, con las paredes a pico y en bancos
  const dx = L.x - L.ex, dz = L.z - L.ez, t = Math.max(0, Math.min(1, ((x - L.ex) * dx + (z - L.ez) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - L.ex - dx * t, z - L.ez - dz * t) - 52 - t * 200 + ro * 34; if (d > 160) return h;
  const p = Math.max(0, d), b = p * 1.7; return Math.min(h, L.ey + (L.y - 16 - L.ey) * Math.min(1, t * 1.7) + Math.floor(b / 16) * 16 + Math.min(16, (b % 16) * 3)); };

/** Un pedrusco con aristas: planos de corte, no una bola. */
export function roca(sem: number, det = 1) { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position!, r = mulberry(sem), C = Array.from({ length: 7 }, () => { const n = v3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); return { n, d: 0.42 + r() * 0.34 }; }), q = v3(); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p as THREE.BufferAttribute, i); for (const c of C) { const h = q.dot(c.n) - c.d; if (h > 0) q.addScaledVector(c.n, -h); } p.setXYZ(i, q.x * 1.25, q.y * 0.95, q.z * 1.1); } g.computeVertexNormals(); return g; }

/** El agua. */
export function agua(v: Taller, lago: Lago, alto: (x: number, z: number) => number) {
  const { x, y, z, r } = lago, uT = shared(0), g = new THREE.RingGeometry(1, r * 1.32, 90, 24).rotateX(-Math.PI / 2), m = new THREE.MeshBasicNodeMaterial(); m.name = 'lago-mina';
  m.positionNode = Fn(() => { const p: V = positionLocal.toVar(); return p.add(vec3(0, sin(p.x.mul(0.09).add(uT)).mul(0.4), 0)); })();
  m.colorNode = Fn(() => {
    const prof: V = attribute('aHondo', 'float').toVar(), w: V = positionWorld, d0: V = w.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), d: V = d0.div(l).toVar(), n0: V = normalize(cross(dFdx(w), dFdy(w))).toVar(), a: V = lee(w.xz.add(uT.mul(5)), 47, 39).toVar(), b: V = lee(w.xz.sub(uT.mul(vec2(7, -3))), 15, 17, 0.31).toVar(); Discard(prof.add(a.z.sub(0.5).mul(7)).lessThan(0.4)); n0.assign(n0.mul(n0.y.sign()));
    const n: V = normalize(n0.add(vec3(a.x.add(b.x).sub(1), 0, a.y.add(b.y).sub(1)).mul(0.26))).toVar(), rf: V = reflect(d, n).toVar(), fr: V = pow(dot(d, n).negate().clamp(0, 1).oneMinus(), 4).mul(0.75).add(0.05), cielo: V = mix(uFogCol, uZen.mul(1.1), smoothstep(0.02, 0.6, rf.y)).toVar();
    const hondo: V = mix(vec3(0.01, 0.2, 0.19), vec3(0.1, 0.66, 0.54), smoothstep(-4, 34, w.y.sub(y)).mul(0.8).add(a.z.mul(0.25)).add(smoothstep(15, 1, prof).mul(0.55)).clamp(0, 1)).mul(uFogSun.mul(0.3).add(0.55)).mul(smoothstep(0.25, 0.75, b.z.mul(0.6).add(a.w.mul(0.4))).mul(0.5).add(0.72)), esp: V = smoothstep(5, 0.5, prof.add(a.z.mul(5)).sub(b.z.mul(3))).mul(0.85).clamp(0, 1).toVar();
    const col: V = mix(mix(hondo, cielo, fr).add(uFogSun.mul(pow(max(dot(rf, uSun), 0), 90)).mul(3)), uFogSun.mul(0.25).add(vec3(0.5, 0.56, 0.5)).mul(b.w.mul(0.5).add(0.6)), esp.mul(0.9)); return mix(mix(uFogCol, uFogSun, pow(max(dot(d, uSun), 0), 4).mul(0.6)), col, exp(l.mul(uFogD).mul(-0.75)));
  })();
  const P = g.attributes.position!, H = new Float32Array(P.count); for (let i = 0; i < P.count; i++) H[i] = y - alto(P.getX(i) + x, P.getZ(i) + z); g.setAttribute('aHondo', new THREE.BufferAttribute(H, 1));
  const l = new THREE.Mesh(g, m); l.name = 'lago'; l.position.set(x, y, z); l.updateMatrix(); l.matrixAutoUpdate = false; l.frustumCulled = false; l.castShadow = l.receiveShadow = false; v.root.add(l);
  return (s: number, seg: number) => { uT.value = seg % 500; l.visible = s > 4460 && s < 8260; };
}
