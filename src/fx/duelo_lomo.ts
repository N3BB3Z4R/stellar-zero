// El lomo del caudillo tumbado: chapa por encima de los tramos del remate y costillas a los lados, que corren con cada placa cuando cae y cuando se hunde. Se hace al cargar, ya en su sitio de la pista.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { blockOffset, topAt } from '../sim/sim.ts';
import type { Block, Level, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { cual, PINTURA } from './jefe_modelo.ts';
const { attribute, fract, mix, sin, smoothstep, time, uv, vec2, vec3 } = TSL as any;
interface Placa { b: Block; m: THREE.Mesh; u: THREE.Vector3 }
export class Lomo {
  g = new THREE.Group(); private L: Placa[] = []; private suelta: { dispose(): void }[] = [];
  constructor(lv: Level, cu: Curve) {
    const A = new Float64Array(12), m = new THREE.MeshStandardNodeMaterial(), pint = new THREE.Color(PINTURA[cual(lv)] ?? 0xa82020), t = attribute('aTipo', 'float'), brasa = smoothstep(0.5, 1, t), hueso = smoothstep(-0.5, -1, t); this.suelta.push(m); m.side = THREE.DoubleSide;
    const p = uv(), jx = fract(p.x.div(2.75)), jy = fract(p.y.div(3.1)), junta = smoothstep(0, 0.035, jx).mul(smoothstep(1, 0.965, jx)).mul(smoothstep(0, 0.035, jy)).mul(smoothstep(1, 0.965, jy)), pano = fract(sin(p.x.div(2.75).floor().mul(12.9).add(p.y.div(3.1).floor().mul(78.2))).mul(4375.5)), roce = sin(p.x.mul(3.1).add(sin(p.y.mul(0.7)).mul(2))).mul(sin(p.y.mul(0.23).add(p.x))).mul(0.5).add(0.5), clavo = smoothstep(0.075, 0.055, vec2(jx.sub(0.12), jy.sub(0.12)).length()), vena = pano.mul(0.5).add(0.45).mul(junta.mul(0.8).add(0.2)).mul(roce.mul(0.5).add(0.6)).add(clavo.mul(0.5)); m.colorNode = mix(mix(mix(vec3(0.16, 0.13, 0.12), vec3(pint.r, pint.g, pint.b), smoothstep(0.12, 0.3, pano)).mul(0.75).mul(vena), vec3(0.03, 0.02, 0.02), brasa), vec3(0.62, 0.5, 0.38), hueso); m.roughness = 0.42; m.metalness = 0.55;
    m.emissiveNode = vec3(9, 1.9, 0.25).mul(brasa).mul(sin(time.mul(5)).mul(0.25).add(0.85));
    for (const b of lv.blocks) {
      if (b.trigger?.type !== 'duelo' || b.trigger.si !== 1 || b.role !== 'floor') continue;
      const P: number[] = [], N: number[] = [], T: number[] = [], G: number[] = [], c = (b.x0 + b.x1) / 2, w = (b.x1 - b.x0) / 2 + 0.25, en = (s: number, x: number, y: number) => { cu.at(s, x, y, A as unknown as number[], true); return [A[0]!, A[1]!, A[2]!, x, s] as const; }, ab = new THREE.Vector3(), ac = new THREE.Vector3();
      const tri = (a: readonly number[], d: readonly number[], e: readonly number[], ti: number) => { ab.set(d[0]! - a[0]!, d[1]! - a[1]!, d[2]! - a[2]!); ac.set(e[0]! - a[0]!, e[1]! - a[1]!, e[2]! - a[2]!); ab.cross(ac).normalize(); for (const q of [a, d, e]) { P.push(q[0]!, q[1]!, q[2]!); G.push(q[3]!, q[4]!); N.push(ab.x, ab.y, ab.z); T.push(ti); } }, cara = (a: readonly number[], d: readonly number[], e: readonly number[], f: readonly number[], ti: number) => { tri(a, d, e, ti); tri(a, e, f, ti); };
      // escamas: suben un poco y dejan una junta encendida; un canto alto a cada lado
      const n = Math.max(3, Math.round((b.s1 - b.s0) / 9)), l = (b.s1 - b.s0) / n;
      for (let i = 0; i < n; i++) {
        const a = b.s0 + i * l, z = a + l * 0.93, f = a + l, y = (s: number) => topAt(b, Math.min(b.s1, s)), e = 0.1, h = 0.2, k = c, X = [-w, -w * 0.45, 0, w * 0.45, w].map((x) => x + k), pico = 1.6;
        for (let j = 0; j < 4; j++) { const p = j === 1 ? pico : 0, q = j === 2 ? pico : 0; const Z = (s: number, x: number, up: number) => { s = Math.min(b.s1 + 0.3, s); return en(s, x, y(s) + up); }; cara(Z(a + p, X[j]!, e), Z(a + q, X[j + 1]!, e), Z(z + q, X[j + 1]!, h), Z(z + p, X[j]!, h), 0); cara(Z(z + p, X[j]!, 0.05), Z(z + q, X[j + 1]!, 0.05), Z(f + q, X[j + 1]!, 0.05), Z(f + p, X[j]!, 0.05), 1); }
        for (const d of [-1, 1]) { const x = c + d * w; cara(en(a, x, y(a) + e), en(z, x, y(z) + 1), en(z, x + d * 1.2, y(z) + 0.6), en(a, x + d * 1.2, y(a) - 0.4), 0); cara(en(a, x + d * 1.2, y(a) - 0.4), en(z, x + d * 1.2, y(z) + 0.6), en(z, x - d * 2, y(z) - 6), en(a, x - d * 2, y(a) - 6), 0); }
        // costilla: sale de debajo, abre y se cierra por encima, siempre por fuera de donde se pisa
        if (b.s1 - b.s0 > 70 && i % 2 === 1) for (const d of [-1, 1]) { const at = (q: number) => { const g = -0.7 + q * 2.3, r = 13 * (1 - 0.12 * q); return [c + d * (w + 1.5 + Math.cos(g) * r * 0.72), 4 + Math.sin(g) * r] as const; }, R = 9; for (let q = 0; q < R; q++) { const [x0, y0] = at(q / R), [x1, y1] = at((q + 1) / R), g0 = 1.05 * (1 - q / R) + 0.05, g1 = 1.05 * (1 - (q + 1) / R) + 0.05, s = a + l / 2, Y = y(s), ti = q > R - 3 ? 1 : -1, C = (u: number, xx: number, yy: number, g: number) => { const o = (u * Math.PI) / 2; return en(s + Math.cos(o) * g + (yy - 4) * 0.12, xx + Math.sin(o) * g * 0.8, Y + yy + Math.sin(o) * g * 0.6); }; for (let u = 0; u < 4; u++) cara(C(u, x0, y0, g0), C(u + 1, x0, y0, g0), C(u + 1, x1, y1, g1), C(u, x1, y1, g1), ti); } }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(G), 2)); g.setAttribute('aTipo', new THREE.BufferAttribute(new Float32Array(T), 1)); this.suelta.push(g);
      const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = false; this.g.add(o); en((b.s0 + b.s1) / 2, 0, b.y0); this.L.push({ b, m: o, u: new THREE.Vector3(A[6]!, A[7]!, A[8]!) });
    } this.reset();
  }
  reset() { for (const q of this.L) q.m.visible = false; }
  dispose() { for (const x of this.suelta) x.dispose(); this.g.removeFromParent(); }
  update(lv: Level, st: State, s: number) { for (const q of this.L) { const f = blockOffset(lv, st, q.b); q.m.visible = f.y > -220 && q.b.s1 > s - 60; if (q.m.visible) q.m.position.copy(q.u).multiplyScalar(f.y); } }
}
