// Lo que hay al salir de la máquina en el último mapa (decorado/w11l3.ts): los dientes que revientan hacia fuera, las dos mandíbulas que se doblan y se hunden a los lados, y el desierto al amanecer.
// Todo por metros de la nave desde la boca. Nada se crea en carrera.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { uFogCol, uFogSun, uSun } from './environment.ts';
import { fbm, mulberry } from './geo.ts';
import { shared } from './shared.ts';
const { attribute, cameraPosition, dot, exp, float, length, max, mix, mx_noise_float, normalize, normalWorld, positionGeometry, positionWorld, pow, smoothstep, uv, vec3 } = TSL as any;
type V = any; type C3 = [number, number, number];
export interface Eje { p: THREE.Vector3; R: THREE.Vector3; U: THREE.Vector3; F: THREE.Vector3 }
const M = (x = 0, y = 0, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z), RX = (a: number) => new THREE.Matrix4().makeRotationX(a), RY = (a: number) => new THREE.Matrix4().makeRotationY(a), RZ = (a: number) => new THREE.Matrix4().makeRotationZ(a);
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Geometría suelta con su color y su brasa (cuánto arde) en `aTinte`. */
export const tinta = (g0: THREE.BufferGeometry, m: THREE.Matrix4 | null, c: C3, brasa = 0): THREE.BufferGeometry => { const g = g0.index ? g0.toNonIndexed() : g0; if (g !== g0) g0.dispose(); if (m) g.applyMatrix4(m); for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); g.computeVertexNormals(); const n = g.attributes.position!.count, T = new Float32Array(n * 4); for (let i = 0; i < n; i++) T.set([...c, brasa], i * 4); g.setAttribute('aTinte', new THREE.BufferAttribute(T, 4)); return g; };
const junta = (L: THREE.BufferGeometry[]) => { const g = mergeGeometries(L)!; for (const k of L) k.dispose(); return g; };
const ACERO: C3 = [0.13, 0.12, 0.13], NEGRO: C3 = [0.045, 0.042, 0.048], HUESO: C3 = [0.5, 0.42, 0.33], OXIDO: C3 = [0.3, 0.12, 0.055], LUZ: C3 = [1, 0.36, 0.08];

/** Un diente: colmillo curvo de hueso y metal, con la raíz atornillada. Apunta a -Y; la raíz, en el origen. */
function diente(): THREE.BufferGeometry {
  const c = new THREE.ConeGeometry(6.2, 30, 9, 9).rotateX(Math.PI).translate(0, -15, 0), p = c.attributes.position!; for (let i = 0; i < p.count; i++) { const k = -p.getY(i) / 30; p.setZ(i, p.getZ(i) + k * k * 9); p.setX(i, p.getX(i) * (1 + 0.12 * Math.sin(k * 19))); }
  const L = [tinta(c, null, HUESO), tinta(new THREE.CylinderGeometry(7.6, 6.8, 7, 9), M(0, 1, 0), ACERO), tinta(new THREE.TorusGeometry(7, 0.8, 5, 14), M(0, -2.5, 0).multiply(RX(Math.PI / 2)), OXIDO, 0.35), tinta(new THREE.BoxGeometry(5, 16, 6), M(0, 11, -2), NEGRO)];
  for (let i = 0; i < 6; i++) L.push(tinta(new THREE.CylinderGeometry(0.7, 0.7, 1.4, 6), M(Math.cos(i * 1.047) * 6.2, 5, Math.sin(i * 1.047) * 6.2), HUESO)); return junta(L);
}
/** Media mandíbula de 300 m, de su gozne (el origen) hacia -Z: tres tramos que se cierran, con costillas, cilindros, pasarelas con luces y una fila de dientes. `d`, a qué lado queda la pista. */
function mandibula(d: number): THREE.BufferGeometry {
  const r = mulberry(d > 0 ? 71 : 29), L: THREE.BufferGeometry[] = [], B = (x: number, y: number, z: number, m: THREE.Matrix4, c: C3, b = 0) => L.push(tinta(new THREE.BoxGeometry(x, y, z), m, c, b)); let A = M();
  for (let t = 0; t < 3; t++) {
    const l = [120, 100, 80][t]!, h = [44, 34, 22][t]!, e = [30, 23, 15][t]!, n = [9, 8, 7][t]!;
    L.push(tinta(new THREE.CylinderGeometry(h * 0.62, h * 0.62, e * 1.25, 18), A.clone().multiply(RZ(Math.PI / 2)), ACERO), tinta(new THREE.CylinderGeometry(h * 0.3, h * 0.3, e * 1.45, 14), A.clone().multiply(RZ(Math.PI / 2)), OXIDO, 0.5));
    for (const y of [-0.5, 0.5]) B(e * 0.7, h * 0.16, l, A.clone().multiply(M(0, y * h * 0.8, -l / 2)), ACERO); B(e * 0.42, h * 0.6, l * 0.96, A.clone().multiply(M(0, 0, -l / 2)), NEGRO);
    for (let i = 0; i < n; i++) { const z = (-l * (i + 0.6)) / n, a = A.clone().multiply(M(0, 0, z)); B(e, h * (0.94 + r() * 0.16), l / n / 3.4, a.clone().multiply(RX(0.12)), i % 3 ? ACERO : OXIDO); B(e * 0.5, h * 0.5, l / n * 0.42, a.clone().multiply(M((d * -e) / 2.6, (r() - 0.5) * h * 0.3, l / n / 2)), r() < 0.5 ? HUESO : NEGRO); B(e * 0.46, 0.7, l / n * 0.5, a.clone().multiply(M(0, h * 0.18 * (i % 2 ? 1 : -1), l / n / 2.2)), LUZ, 2.2);
      L.push(tinta(new THREE.ConeGeometry(3.4 + r() * 1.6, h * 0.62, 6), a.clone().multiply(M(d * e * 0.2, -h * 0.72, 0)).multiply(RX(Math.PI + 0.25)).multiply(RY(r() * 3)), HUESO));
      for (let k = 0; k < 3; k++) B(0.9, 0.7, 0.9, a.clone().multiply(M(d * e * 0.52, (k - 1) * h * 0.23, r() * 4)), r() < 0.7 ? [1, 0.7, 0.36] : [0.5, 0.8, 1], 1.8); }
    for (const x of [-0.32, 0.32]) { L.push(tinta(new THREE.CylinderGeometry(2.6, 2.6, l * 0.5, 10), A.clone().multiply(M(x * e, h * 0.62, -l * 0.32)).multiply(RX(Math.PI / 2 - 0.1)), OXIDO), tinta(new THREE.CylinderGeometry(1.4, 1.4, l * 0.44, 8), A.clone().multiply(M(x * e, h * 0.56, -l * 0.74)).multiply(RX(Math.PI / 2 - 0.1)), HUESO)); }
    A = A.multiply(M(0, 0, -l)).multiply(RX(-0.2)).multiply(RY(d * -0.16));
  } return junta(L);
}
/** Trozos de la máquina y recuerdos quemados, de 3 a 8 m, para lo que arrastran el fuego y la arena. */
export function chatarra(n: number, sem: number): THREE.BufferGeometry[] {
  const r = mulberry(sem), O: THREE.BufferGeometry[] = [], con = (L: THREE.BufferGeometry[]) => { const g = junta(L), T = g.attributes.aTinte!, C = new Float32Array(T.count * 3); for (let i = 0; i < T.count; i++) C.set([T.getX(i), T.getY(i), T.getZ(i)], i * 3); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.deleteAttribute('aTinte'); O.push(g); };
  for (let i = 0; i < n; i++) { const k = 0.8 + r() * 0.7, E = new THREE.Matrix4().makeScale(k, k, k), q = i % 7;
    if (q === 0) { const L = [tinta(new THREE.TorusGeometry(3.6, 0.8, 6, 16), E, ACERO)]; for (let j = 0; j < 9; j++) L.push(tinta(new THREE.BoxGeometry(1.2, 1.3, 1.4), E.clone().multiply(RZ(j * 0.698)).multiply(M(0, 4.7, 0)), ACERO)); con(L); } // engranaje
    else if (q === 1) con([tinta(new THREE.TorusGeometry(4, 0.9, 6, 12, 3.6), E, [0.5, 0.12, 0.2]), tinta(new THREE.IcosahedronGeometry(1.6, 1), E.clone().multiply(M(4, 0, 0)), [0.5, 0.12, 0.2])]); // coral
    else if (q === 2) con([tinta(new THREE.CylinderGeometry(1.4, 1.6, 9, 10), E, HUESO), tinta(new THREE.BoxGeometry(4, 1.2, 4), E.clone().multiply(M(0, 4.8, 0)), HUESO)]); // columna
    else if (q === 3) con([tinta(new THREE.BoxGeometry(3, 3, 8), E, [0.36, 0.14, 0.05]), tinta(new THREE.BoxGeometry(3.3, 3.3, 0.5), E.clone().multiply(M(0, 0, 3.4)), NEGRO), tinta(new THREE.BoxGeometry(3.3, 3.3, 0.5), E.clone().multiply(M(0, 0, -3)), NEGRO)]); // contenedor
    else if (q === 4) con([tinta(new THREE.BoxGeometry(7, 0.4, 6), E.clone().multiply(RZ(0.3)), ACERO), tinta(new THREE.BoxGeometry(5, 0.4, 6), E.clone().multiply(M(-5, 0.6, 0)).multiply(RZ(-0.7)), ACERO), tinta(new THREE.BoxGeometry(0.6, 1.4, 7), E, OXIDO)]); // plancha doblada
    else if (q === 5) con([tinta(new THREE.TorusGeometry(5, 0.8, 5, 12, 2.1), E, HUESO), tinta(new THREE.TorusGeometry(3.4, 0.5, 5, 10, 1.7), E.clone().multiply(M(0, 0, 2.5)), HUESO)]); // costillas
    else con([tinta(new THREE.CylinderGeometry(0.9, 0.9, 9, 8), E, OXIDO), tinta(new THREE.CylinderGeometry(1.7, 1.7, 1, 8), E.clone().multiply(M(0, 3, 0)), ACERO), tinta(new THREE.CylinderGeometry(0.9, 0.9, 5, 8), E.clone().multiply(M(2.2, -4.2, 0)).multiply(RZ(1.57)), OXIDO)]); } // tubería
  return O;
}

export class Salida {
  private dientes: THREE.InstancedMesh; private arcos: { m: THREE.Mesh; d: number; base: THREE.Matrix4 }[] = []; private suelto: { dispose(): void }[] = []; private uAl = shared(0); private uOnda = shared(-1e4); private T = new THREE.Matrix4(); private B0: number;
  mallas: THREE.Object3D[] = [];
  constructor(raiz: THREE.Object3D, B0: number, boca: Eje, fin: Eje) {
    this.B0 = B0; const mat = new THREE.MeshBasicNodeMaterial(); mat.name = 'hierro de la boca'; mat.fog = false;
    { const q: V = attribute('aTinte', 'vec4'), N: V = normalize(normalWorld), g: V = mx_noise_float(positionGeometry.mul(0.35)).add(mx_noise_float(positionGeometry.mul(1.7)).mul(0.5)), sol: V = max(dot(N, uSun), 0), cielo: V = N.y.mul(0.5).add(0.5), d: V = length(positionWorld.sub(cameraPosition)), V1: V = normalize(cameraPosition.sub(positionWorld)), canto: V = pow(max(dot(N, V1), 0).oneMinus(), 3).mul(max(dot(V1.negate(), uSun), 0));
      const base: V = q.xyz.mul(g.mul(0.55).add(0.7)), c: V = base.mul(uFogSun.mul(sol).mul(1.5).add(mix(vec3(0.16, 0.08, 0.07), vec3(0.2, 0.22, 0.36), cielo).mul(this.uAl.mul(0.8).add(0.2)))).add(base.mul(vec3(3.2, 0.9, 0.2)).mul(q.w)).add(uFogSun.mul(canto).mul(0.45).mul(this.uAl)); mat.colorNode = mix(c, uFogCol, exp(d.mul(-0.00012)).oneMinus().mul(this.uAl)); }
    this.suelto.push(mat);
    const cuelga = (m: THREE.Mesh, n: string) => { m.name = n; m.matrixAutoUpdate = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.userData.dentro = true; raiz.add(m); this.mallas.push(m); this.suelto.push(m.geometry); return m; };
    const E = new THREE.Matrix4().makeBasis(boca.R, boca.U, boca.F.clone().negate()).setPosition(boca.p);
    this.dientes = new THREE.InstancedMesh(diente(), mat, 26); cuelga(this.dientes, 'dientes'); this.dientes.matrix.copy(E); this.dientes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    { const L: THREE.BufferGeometry[] = [], r = mulberry(5); for (const [R, z, g, c] of [[60, 0, 9, ACERO], [66, -10, 6, OXIDO], [64, 14, 8, NEGRO]] as const) L.push(tinta(new THREE.TorusGeometry(R, g, 9, 60), M(0, 0, z), c as C3)); for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; L.push(tinta(new THREE.BoxGeometry(5 + r() * 5, 6 + r() * 14, 9 + r() * 22), RZ(a).multiply(M(0, 68 + r() * 5, -4)), i % 3 ? ACERO : i % 2 ? HUESO : OXIDO), tinta(new THREE.BoxGeometry(1.2, 0.8, 1.2), RZ(a).multiply(M(3, 51.4, 4)), LUZ, 2.4)); } const m = cuelga(new THREE.Mesh(junta(L), mat), 'encía'); m.matrix.copy(E); }
    for (const d of [-1, 1]) { const m = cuelga(new THREE.Mesh(mandibula(-d), mat), 'mandíbula'); this.arcos.push({ m, d, base: E.clone().multiply(M(d * 88, 34, 10)).multiply(RY(d * -0.2)) }); }
    // el desierto: dunas de verdad cerca y una sierra al fondo, con la bruma del amanecer en las hoyas
    const F = fin.F.clone().setY(0).normalize(), R = new THREE.Vector3(-F.z, 0, F.x), y0 = fin.p.y - 78, NX = 150, NZ = 150, P: number[] = [], U: number[] = [], ix: number[] = [], alto = (x: number, z: number) => { const l = Math.abs(x), q = fbm(x * 0.0021 + 7, 0.3, z * 0.0026, 4), w = 1 - Math.abs(fbm(x * 0.0043 + z * 0.0017, 5.1, z * 0.0062, 3)) * 2.2, lejos = sm(1300, 3600, Math.hypot(x * 1.5, z - 500)); return Math.max(-10, q * 34 + w * 26 - 26) + sm(90, 700, l) * 34 + lejos * (190 * Math.max(0, 0.45 + fbm(x * 0.0009, 9.2, z * 0.0009, 5)) + 20); };
    for (let i = 0; i <= NZ; i++) for (let j = 0; j <= NX; j++) { const a = (j / NX) * 2 - 1, x = Math.sign(a) * Math.abs(a) ** 1.9 * 4200, k = i / NZ, z = -1500 + k * 900 + k ** 2.4 * 4900, h = alto(x, z); P.push(fin.p.x + R.x * x + F.x * z, y0 + h, fin.p.z + R.z * x + F.z * z); U.push(h, z); if (i && j) { const b = i * (NX + 1) + j; ix.push(b - NX - 2, b, b - NX - 1, b - NX - 2, b - 1, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals(); { const n = g.attributes.normal!; if (n.getY(0) < 0) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
    const md = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); md.name = 'desierto'; md.fog = false; this.suelto.push(md);
    { const N: V = normalize((TSL as any).normalGeometry), W: V = positionWorld, d: V = W.sub(cameraPosition), l: V = length(d), s: V = max(dot(normalize(d), uSun), 0), cerca: V = smoothstep(700, 60, l), rizo: V = TSL.sin(W.x.mul(0.55).add(mx_noise_float(W.mul(0.03)).mul(9)).add(W.z.mul(0.3))).mul(cerca).mul(0.09) as V, gr: V = mx_noise_float(W.mul(0.045)).mul(0.12).add(mx_noise_float(W.mul(0.4)).mul(0.08).mul(cerca)), sol: V = smoothstep(0.02, 0.42, dot(N, uSun).add(rizo)), alt: V = uv().x;
      const c: V = mix(vec3(0.12, 0.062, 0.13), vec3(1.35, 0.55, 0.22), sol).mul(gr.add(1)).add(uFogSun.mul(smoothstep(0.96, 0.75, N.y)).mul(sol).mul(0.12)), bru: V = smoothstep(16, -14, alt).mul(smoothstep(60, 900, l)).mul(0.62), onda: V = smoothstep(90, 0, l.sub(this.uOnda).abs()).mul(0.55); md.colorNode = mix(mix(c, mix(uFogCol, uFogSun, float(0.35)), bru.add(onda).min(0.9)), mix(uFogCol, uFogSun, pow(s, 5)), exp(l.mul(-0.00036)).oneMinus().mul(0.94)).add(uFogSun.mul(pow(s, 40)).mul(0.5)); }
    cuelga(new THREE.Mesh(g, md), 'desierto'); this.mueve(0);
  }
  /** `s`, metro de la nave. Los dientes tiemblan, revientan al llegar y salen hacia fuera; las mandíbulas arrancan despacio, caen, botan y se quedan clavadas. */
  mueve(s: number) {
    const x = s - this.B0, ve = x > -900; for (const m of this.mallas) m.visible = ve && (m.name !== 'desierto' || x > -340); if (!ve) return; this.uAl.value = sm(-500, 0, x); this.uOnda.value = x < 235 ? -1e4 : (x - 235) * 6;
    this.dientes.visible = x < 120; if (this.dientes.visible) { for (let i = 0; i < 26; i++) { const a = ((i + 0.5) / 26) * Math.PI * 2, az = Math.abs((Math.sin(i * 91.7) * 4375.5) % 1), k = Math.max(0, (x + 135 + az * 45) / 150), t = x > -420 ? Math.sin(x * 0.55 + i * 2.1) * 0.03 * sm(-420, -160, x) : 0, e = 0.85 + az * 0.4; this.T.copy(RZ(a)).multiply(M(0, 54 + k * k * 46, -k * k * 34)).multiply(RX(0.12 + t + Math.min(2.6, k * k * 2.3))).multiply(new THREE.Matrix4().makeScale(e, e, e)); this.dientes.setMatrixAt(i, this.T); } this.dientes.instanceMatrix.needsUpdate = true; }
    for (const { m, d, base } of this.arcos) { const at = d > 0 ? -70 : -15, k = Math.max(0, (x - at) / 250), c = Math.min(1, k), bote = k > 1 ? Math.abs(Math.sin((k - 1) * 7)) * 0.07 * Math.exp((1 - k) * 3) : 0; m.matrix.copy(base).multiply(RX(0.17 - 0.62 * c ** 2.4 + bote)).multiply(RZ(d * -0.35 * c ** 2)); m.visible = x > -350; }
  }
  tira() { for (const k of this.suelto) k.dispose(); this.dientes.dispose(); }
}
