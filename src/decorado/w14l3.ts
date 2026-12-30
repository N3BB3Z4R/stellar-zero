// Alud (w14l3): se raja la ladera, el alud baja, adelanta por los lados tumbando el bosque, se mete bajo la pista y se corre encima. Y ventisca que abre y cierra.
// Todo sale del metro de la nave (y las placas, de su propia marca): igual al reaparecer y en la repetición. La malla del alud está quieta en el sitio y solo sube y baja; lo que corre es el frente.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Propio, Sitio } from '../render/propio.ts';
import { ALUD as A } from '../levels/nuevos/w14l3.ts';
import { uFogD } from '../render/environment.ts';
import { fbm, mulberry, ridge } from '../render/geo.ts';
import { shared } from '../render/shared.ts';
const { Fn, abs, attribute, cameraPosition, cos, cross, float, length, max, mix, mx_noise_float, normalize, positionGeometry, positionPrevious, positionWorld, sin, smoothstep, transformNormalToView, uv, varying, vec2, vec3 } = TSL as any;
type V = any;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const tabla = (T: number[][], s: number) => { let i = 0; while (i < T.length - 2 && T[i + 1]![0]! <= s) i++; const a = T[i]!, b = T[i + 1]!, k = Math.max(0, Math.min(1, (s - a[0]!) / (b[0]! - a[0]!))); return a[1]! + (b[1]! - a[1]!) * k; };
/** Metro por el que va el frente de los lados y el del centro, lo que se han hundido las placas, reloj y cuánto se ha desprendido la ladera. */
const uL = shared(-1e5), uC = shared(-1e5), uH = shared(0), uT = shared(0), uR = shared(0), uV = shared(0);

export const sitio: Sitio = {
  look: { acts: [{ at: 0 }, { at: 0.25, fogD: 0.0021, sunI: 6 }, { at: 0.46, fogD: 0.0017, sunI: 6 }, { at: 0.7, fogD: 0.0022, sunI: 5 }, { at: 0.9, fogD: 0.0019, sunI: 6 }, { at: 0.945, fogD: 0.0007, sunI: 15, sunCol: 0xffd8a0, fogSun: 0xffdca0, zenith: 0x3f78b8 }, { at: 1, sunI: 17 }] } as Sitio['look'],
  estorba: (_lv, cu) => { const o = new Float64Array(12), L: { p: THREE.Vector3; r: number }[] = []; for (let s = A.abetos - 60; s < A.fin + 60; s += 40) for (const x of [-48, 48]) { cu.at(s, x, 0, o as any, true); L.push({ p: v3(o[0], o[1], o[2]), r: 34 }); } return L; },
};

const monta: Propio = (t, q) => {
  const { lv } = t, r = mulberry(1450), S0 = A.fila - 120, S1 = A.fin + 170, fija = <Q extends THREE.Object3D>(o: Q, n: string, orden = 0): Q => { o.name = n; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = orden; t.root.add(o); return o; };
  const at = (s: number, x: number) => v3().setFromMatrixPosition(t.marco(s, x)), hy = (s: number) => { let a = 0; for (let i = -4; i <= 4; i++) a += t.hy(s + i * 8); return a / 9; };
  /** Alto del alud sobre la calzada a `l` metros del eje: valle con la pista en el fondo. */
  const alto = (l: number) => { const a = Math.abs(l); return -3.6 + sm(17, 42, a) * 10 + sm(38, 110, a) * 28 + sm(100, 240, a) * 62; };

  // los abetos del bosque no saben caerse: por donde pasa el alud se quitan y se ponen los nuestros
  t.root.traverse((o: any) => { if (!o.isInstancedMesh || !o.name.startsWith('abetos')) return; const m = new THREE.Matrix4(), f = new THREE.Matrix4(), p = v3(), ai = o.geometry.getAttribute('aI'); let k = 0; for (let i = 0; i < o.count; i++) { const s = ai.getX(i); if (s < A.abetos - 100 || s > A.fin + 60) continue; o.getMatrixAt(i, m); p.setFromMatrixPosition(m).applyMatrix4(f.copy(t.marco(s, 0, 0)).invert()); if (Math.abs(p.x) > 170) continue; o.setMatrixAt(i, f.makeScale(0, 0, 0)); k++; } if (k) o.instanceMatrix.needsUpdate = true; });

  { // ---------------- el alud
    const LS = [0, 5, 10, 15, 18, 21, 25, 29, 34, 39, 45, 52, 60, 69, 79, 90, 103, 118, 136, 158, 186, 220], LL = [...LS.slice(1).reverse().map((x) => -x), ...LS], n = LL.length, P: number[] = [], D: number[] = [], I: number[] = []; let k = 0;
    for (let s = S0; s <= S1; s += 5, k++) { const d = hy(s) - t.hy(s); LL.forEach((l, j) => { const p = at(s, l); P.push(p.x, p.y + d + alto(l), p.z); D.push(s, l, s > A.frente - 10 && s < A.fin + 6 ? 1 : 0); if (k && j) { const b = k * n + j; I.push(b, b - 1, b - n, b - 1, b - n - 1, b - n); } }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 3)); g.setIndex(I);
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide }), aD: V = attribute('aD', 'vec3');
    /** Lo que sube el punto: nada delante del frente, una cresta que se encabrita y bultos que hierven corriendo hacia delante. */
    const sube = (s: V, l: V, enc: V): V => { const c: V = abs(l), dentro: V = smoothstep(16, 20, c), a: V = mix(uC, uL, dentro).sub(s).toVar(), w: V = smoothstep(20, 90, c).toVar(), corre: V = s.sub(uT.mul(26)); const b: V = abs(mx_noise_float(vec3(corre.mul(0.021), l.mul(0.026), uT.mul(0.22)))).mul(15).add(abs(mx_noise_float(vec3(corre.mul(0.062), l.mul(0.07), uT.mul(0.5)))).mul(6)); return b.mul(w.mul(1.5).add(0.14).add(dentro.mul(0.5))).add(smoothstep(-6, 22, a).mul(smoothstep(110, 30, a)).mul(w).mul(13)).sub(smoothstep(-14, 26, a).oneMinus().mul(c.mul(0.35).add(46))).sub(enc.mul(uH)); };
    m.positionNode = Fn(() => { const p: V = positionGeometry.add(vec3(0, sube(aD.x, aD.y, aD.z), 0)).toVar(); positionPrevious.assign(p); return p; })();
    const y0: V = varying(sube(aD.x, aD.y, aD.z)), k0: V = varying(aD);
    m.normalNode = Fn(() => { const w: V = positionWorld, f: V = cross(w.dFdx(), w.dFdy()).toVar(), n0: V = normalize(f).toVar(), n1: V = n0.mul(n0.y.sign()), z: V = vec2(k0.x.sub(uT.mul(26)), k0.y); return transformNormalToView(normalize(n1.add(vec3(mx_noise_float(vec3(z.mul(0.35), uT)), 0.9, mx_noise_float(vec3(z.mul(0.35).add(31), uT))).mul(0.7)))); })();
    m.colorNode = Fn(() => { const z: V = vec2(k0.x.sub(uT.mul(26)), k0.y), h: V = mx_noise_float(vec3(z.mul(0.11), uT.mul(0.6))).mul(0.5).add(mx_noise_float(vec3(z.mul(0.42), uT.mul(1.1))).mul(0.3)).add(y0.mul(0.05)).clamp(-0.6, 1); return mix(vec3(0.2, 0.33, 0.52), vec3(0.97, 0.98, 1), smoothstep(-0.3, 0.4, h)); })();
    const o = fija(new THREE.Mesh(g, m), 'alud'); o.receiveShadow = true;

    // la nube: bolas de polvo que van con el frente y se quedan atrás, deshaciéndose
    const N = 680, q0 = new THREE.PlaneGeometry(2, 2), ig = new THREE.InstancedBufferGeometry(); ig.index = q0.index; ig.setAttribute('position', q0.getAttribute('position')); ig.setAttribute('uv', q0.getAttribute('uv')); ig.setAttribute('normal', q0.getAttribute('normal')); ig.instanceCount = N;
    const c0 = new Float32Array(N * 4), c1 = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const s = S0 + (i + r()) / N * (S1 - S0), d = i % 2 ? 1 : -1, l = d * (30 + Math.pow(r(), 1.5) * 120), p = at(s, l); c0.set([p.x, p.y + hy(s) - t.hy(s) + alto(l) + 5 + r() * 14, p.z, 11 + r() * 15 + Math.abs(l) * 0.12], i * 4); c1.set([s, l, r(), 0], i * 4); }
    ig.setAttribute('aP', new THREE.InstancedBufferAttribute(c0, 4)); ig.setAttribute('aQ', new THREE.InstancedBufferAttribute(c1, 4));
    const pm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), aP: V = attribute('aP', 'vec4'), aQ: V = attribute('aQ', 'vec4'), edad: V = uL.sub(aQ.x).add(14);
    pm.positionNode = Fn(() => { const e: V = edad.clamp(0, 300).toVar(), c: V = aP.xyz.add(vec3(0, e.mul(0.05).add(smoothstep(0, 40, e).mul(smoothstep(170, 50, e)).mul(smoothstep(34, 70, abs(aQ.y))).mul(16)), 0)).toVar(), d: V = normalize(cameraPosition.sub(c)).toVar(), x: V = normalize(cross(vec3(0, 1, 0), d)).toVar(), y: V = cross(d, x), R: V = aP.w.mul(smoothstep(0, 60, e).mul(0.8).add(0.3)).mul(e.mul(0.003).add(1)).mul(smoothstep(0, 4, e)).mul(smoothstep(34, 70, abs(aQ.y)).mul(0.7).add(1)), g: V = aQ.z.mul(6.28).add(uT.mul(aQ.z.sub(0.5))), a: V = positionGeometry.x, b: V = positionGeometry.y, p: V = c.add(x.mul(a.mul(cos(g)).sub(b.mul(sin(g))).mul(R))).add(y.mul(a.mul(sin(g)).add(b.mul(cos(g))).mul(R))).toVar(); positionPrevious.assign(p); return p; })();
    const vida: V = varying(smoothstep(0, 24, edad).mul(smoothstep(560, 200, edad)).mul(smoothstep(16, 46, length(cameraPosition.sub(aP.xyz))))), az: V = varying(aQ.z);
    pm.colorNode = Fn(() => { const w: V = uv().sub(0.5).mul(2), n: V = mx_noise_float(vec3(w.mul(1.7).add(az.mul(40)), uT.mul(0.4))); return mix(vec3(0.3, 0.41, 0.58), vec3(0.92, 0.95, 1), smoothstep(-0.7, 0.6, w.y.add(n))); })();
    pm.opacityNode = Fn(() => { const w: V = uv().sub(0.5).mul(2), d: V = length(w), n: V = mx_noise_float(vec3(w.mul(2.1).add(az.mul(40)), uT.mul(0.5))).mul(0.35); return smoothstep(1, 0.25, d.add(n)).mul(vida).mul(0.8); })();
    fija(new THREE.Mesh(ig, pm), 'nube-del-alud', 3);
  }

  { // ---------------- abetos de sesenta metros que se tumban con el frente
    let gw: any = null; t.root.traverse((o: any) => { if (o.isInstancedMesh && o.name === 'abetos 1') gw ??= o.geometry; }); // la misma malla que los del bosque, la de media distancia
    const g = new THREE.InstancedBufferGeometry(); g.index = gw.index; for (const n of ['position', 'normal', 'uv', 'aA']) g.setAttribute(n, gw.getAttribute(n));
    const B: number[] = [], Q: number[] = []; for (let s = A.abetos - 90; s < A.fin - 20; s += 8) for (const d of [-1, 1]) { const l = d * (27 + Math.pow(r(), 1.3) * 70), s1 = s + r() * 12, p = at(s1, l), f = at(s1 + 10, l + d * (1 + r() * 5)).sub(p).setY(0).normalize(); B.push(p.x, p.y - 15 + r() * 3, p.z, 44 + r() * 24); Q.push(f.x, f.z, s1, r()); }
    g.instanceCount = B.length / 4; g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.setAttribute('aF', new THREE.InstancedBufferAttribute(new Float32Array(Q), 4));
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, side: THREE.DoubleSide }), aB: V = attribute('aB', 'vec4'), aF: V = attribute('aF', 'vec4'), e: V = uL.sub(aF.z).add(aF.w.mul(24)), th: V = smoothstep(5, 135, e).mul(1.42).add(sin(uT.mul(1.3).add(aF.w.mul(9))).mul(0.012));
    const gira = (p: V): V => { const eje: V = vec3(aF.x, 0, aF.y), h: V = p.x.mul(aF.x).add(p.z.mul(aF.y)), lado: V = vec3(p.x, 0, p.z).sub(eje.mul(h)); return lado.add(eje.mul(h.mul(cos(th)).add(p.y.mul(sin(th))))).add(vec3(0, p.y.mul(cos(th)).sub(h.mul(sin(th))), 0)); };
    m.positionNode = Fn(() => { const p: V = aB.xyz.add(gira(positionGeometry).mul(aB.w)).add(vec3(aF.x, 0, aF.y).mul(smoothstep(20, 260, e).mul(70))).add(vec3(0, smoothstep(0, 60, e).mul(12).sub(smoothstep(130, 330, e).mul(30)).sub(smoothstep(A.frente - 90, A.frente - 20, aF.z).mul(uH)), 0)).toVar(); positionPrevious.assign(p); return p; })();
    m.normalNode = transformNormalToView(varying(gira(attribute('normal', 'vec3')))); { const a: V = varying(attribute('aA', 'vec4')), ny: V = varying(attribute('normal', 'vec3').y), az: V = varying(aF.w), nm: V = mx_noise_float(positionWorld.mul(0.45)), carga: V = smoothstep(0.42, 0.8, ny.add(nm.mul(0.55)).add(a.y.mul(0.1))).mul(a.x).mul(varying(smoothstep(10, 90, e)).mul(0.6).oneMinus()); m.colorNode = mix(mix(vec3(0.13, 0.092, 0.072), mix(vec3(0.012, 0.028, 0.026), vec3(0.055, 0.1, 0.07), a.y.mul(a.y)).mul(az.mul(0.5).add(0.75)), a.x), vec3(0.84, 0.89, 0.96), carga); m.aoNode = mix(float(1), a.y.mul(0.75).add(0.25), a.x); }
    fija(new THREE.Mesh(g, m), 'abetos-que-caen');
  }

  // ---------------- los dos troncos atravesados: se inclinan dos segundos antes de llegar
  const troncos = A.troncos.map(([s, a], i) => { const d = a < 0 ? -1 : 1, g = new THREE.CylinderGeometry(1.75, 2.15, 25, 14, 10).translate(0, 12.5, 0), p = g.getAttribute('position') as THREE.BufferAttribute; for (let k = 0; k < p.count; k++) { const y = p.getY(k), e = 1 + fbm(p.getX(k) * 0.9, y * 0.16, p.getZ(k) * 0.9 + i * 9, 3) * 0.3; p.setXYZ(k, p.getX(k) * e, y + (y > 24 ? fbm(p.getX(k) * 2, i, p.getZ(k) * 2, 2) * 5 : 0), p.getZ(k) * e); } g.computeVertexNormals();
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), w: V = positionGeometry, n: V = mx_noise_float(vec3(w.x.mul(3), w.y.mul(0.45), w.z.mul(3))); m.colorNode = mix(vec3(0.075, 0.05, 0.035), vec3(0.24, 0.17, 0.11), n.mul(0.5).add(0.5)).add(vec3(0.75, 0.83, 0.92).mul(smoothstep(0.35, 1.2, w.x.mul(d * 0.6).add(n.mul(0.5))))); const o = fija(new THREE.Mesh(g, m), 'tronco'); o.castShadow = true; o.matrixAutoUpdate = false; return { o, M: t.marco(s + 2.5, d * 19, 1.9), d, s }; });

  { // ---------------- la ladera que se raja, delante y a la izquierda del balcón
    const W = 1500, H = 640, nx = 110, ny = 70, base = at(A.mirador, 0).lerp(at(A.mirador + 20, 0), 62).add(at(A.mirador, -820).sub(at(A.mirador, 0))), ojo = at(A.mirador, 0), P: number[] = [], U: number[] = [], I: number[] = [], M = new THREE.Matrix4().makeRotationY(Math.atan2(ojo.x - base.x, ojo.z - base.z)).setPosition(base.x, ojo.y - 150, base.z);
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, w = j / ny, x = (u - 0.5) * W, cima = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.47) * 2, 1.7)), 0.8) * (0.86 + 0.3 * fbm(u * 7, 3, 1, 4)), y = H * w * cima, z = (1 - w) * 420 + ridge(u * 5, w * 2.6, 8, 5) * 90 * (0.35 + w), p = v3(x, y, z).applyMatrix4(M); P.push(p.x, p.y, p.z); U.push(u, w); if (i && j) { const b = j * (nx + 1) + i; I.push(b, b - 1, b - nx - 1, b - 1, b - nx - 2, b - nx - 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 1, side: THREE.DoubleSide }), w: V = uv(), n: V = mx_noise_float(vec3(w.x.mul(26), w.y.mul(9), 3)), tajo: V = float(0.74).add(mx_noise_float(vec2(w.x.mul(17), 5)).mul(0.05)), ancho: V = smoothstep(0.05, 0, abs(w.x.sub(0.47)).sub(uR.mul(0.9).clamp(0, 0.2))), pie: V = tajo.sub(smoothstep(0.12, 1, uR).mul(0.72)), dentro: V = ancho.mul(smoothstep(0.012, 0, w.y.sub(tajo))).mul(smoothstep(0, 0.02, w.y.sub(pie))), raja: V = ancho.mul(smoothstep(0.016, 0.004, abs(w.y.sub(tajo)))).mul(smoothstep(0, 0.05, uR)), nube: V = dentro.mul(smoothstep(0.24, 0.02, w.y.sub(pie)));
    m.positionNode = Fn(() => { const p: V = positionGeometry.add(vec3(M.elements[8]!, 0.9, M.elements[10]!).mul(nube.mul(abs(mx_noise_float(vec3(w.x.mul(60), w.y.mul(30).add(uT), uT.mul(0.7)))).mul(60).add(16)))).toVar(); positionPrevious.assign(p); return p; })();
    m.colorNode = Fn(() => { const N: V = TSL.normalWorld as V, roca: V = smoothstep(0.32, 0.14, (N.y as V).add(n.mul(0.16))), c: V = mix(vec3(0.84, 0.89, 0.96), vec3(0.17, 0.2, 0.25), roca).toVar(); c.assign(mix(c, vec3(0.5, 0.64, 0.82), dentro.mul(0.75))); c.assign(mix(c, vec3(1, 1, 1), nube.mul(max(n.mul(0.5).add(0.8), 0.5)))); return mix(c, vec3(0.03, 0.09, 0.18), raja.clamp(0, 1)); })();
    const fn = m as any; fn.fog = false; fn.outputNode = Fn(() => { const d: V = length(positionWorld.sub(cameraPosition)); return TSL.vec4(mix((TSL as any).output.rgb, vec3(0.42, 0.5, 0.61), smoothstep(200, 2300, d).mul(0.55)) as any, 1); })();
    const o = fija(new THREE.Mesh(g, m), 'ladera'); t.vis.push({ m: o, s0: A.mirador - 900, s1: A.mirador + 640 });
  }

  { // ---------------- la ventisca: hebras de nieve que cruzan de izquierda a derecha en una caja que va con la camara; con la racha, mas
    const N = 900, g = new THREE.InstancedBufferGeometry(), q0 = new THREE.PlaneGeometry(1, 1), a = new Float32Array(N * 4); g.index = q0.index; for (const n of ['position', 'uv', 'normal']) g.setAttribute(n, q0.getAttribute(n)); for (let i = 0; i < N * 4; i++) a[i] = r(); g.instanceCount = N; g.setAttribute('aV', new THREE.InstancedBufferAttribute(a, 4));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), aV: V = attribute('aV', 'vec4'), viento = at(A.abetos, 40).sub(at(A.abetos, 0)).setY(-9).normalize(), W: V = vec3(viento.x, viento.y, viento.z), caja: V = vec3(110, 44, 110);
    const c: V = TSL.fract((aV.xyz as V).add(W.mul(uT.mul(aV.w.mul(26).add(44))).div(caja)).sub((cameraPosition as V).div(caja))).sub(0.5).mul(caja).toVar();
    m.positionNode = Fn(() => { const w: V = cameraPosition.add(c), n: V = normalize(cross(W, normalize(c))), p: V = w.add(W.mul(positionGeometry.x.mul(aV.w.mul(2.6).add(1.6)))).add(n.mul(positionGeometry.y.mul(aV.w.mul(0.06).add(0.05)))).toVar(); positionPrevious.assign(p); return p; })();
    m.colorNode = vec3(0.86, 0.92, 1); const lej: V = varying(smoothstep(7, 16, length(c)).mul(smoothstep(55, 34, length(c)))); m.opacityNode = smoothstep(0.5, 0.1, abs(uv().x.sub(0.5))).mul(lej).mul(uV); fija(new THREE.Mesh(g, m), 'ventisca', 4);
  }

  { // ---------------- balizas: el borde de la pista, siempre a la vista
    const L: THREE.Matrix4[] = []; for (let s = 60; s < lv.length; s += 40) for (const d of [-1, 1]) if (lv.blocks.some((b) => b.role === 'floor' && !b.trigger && b.s0 <= s - 3 && b.s1 >= s + 3 && (d < 0 ? b.x0 < -14 : b.x1 > 14))) L.push(t.marco(s, d * 16.6, 1.2));
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.6 }), y: V = positionGeometry.y; m.colorNode = mix(vec3(0.85, 0.9, 0.95), vec3(0.02, 0.2, 0.26), smoothstep(0.1, 0.14, abs(y.add(0.1)).oneMinus().sub(0.72))); m.emissiveNode = vec3(0.12, 0.85, 1).mul(smoothstep(0.75, 0.8, y)).mul(9); const o = fija(new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 2.8, 0.34), m, L.length), 'balizas'); L.forEach((M, i) => o.setMatrixAt(i, M));
  }

  const B0 = lv.blocks.find((b) => b.trigger?.type === 'losa' && b.s0 === A.frente)!, LADOS = [[A.fila - 60, -330], [A.fila + 200, -190], [A.abetos - 40, -70], [A.abetos + 60, 40], [A.abetos + 190, 75], [A.frente, 80], [A.fin - 160, 105], [A.fin, 700]], CENTRO = [[A.frente - 160, -330], [A.frente - 20, -60], [A.frente + 40, 110], [A.frente + 200, 240], [A.fin, 700]], giro = new THREE.Matrix4(); let antes = 0, hubo = -1e9;
  return {
    mueve: (s) => {
      const st = q.estado(), T = st?.t ?? 0, vivo = s > A.fila - 120 && s < S1 + 200; uT.value = T; uR.value = sm(A.mirador - 60, A.fila + 90, s); uL.value = vivo ? s + tabla(LADOS, s) : -1e5; uC.value = vivo ? s + tabla(CENTRO, s) : -1e5;
      let m = -1; if (st) for (const k of st.marks) if (k[0] === B0.id) m = k[1]; { const k = m < 0 ? 0 : Math.max(0, Math.min(1, (T - m) / A.dur)); uH.value = s < A.frente - 30 ? 0 : A.dy * k * k * (3 - 2 * k); }
      for (const o of troncos) { const k = Math.max(0, Math.min(1, (s - (o.s - 430)) / 190)), a = k * k * k * 1.571 - 0.03 * Math.sin(Math.min(1, Math.max(0, (s - o.s + 240) / 60)) * Math.PI); o.o.matrix.copy(o.M).multiply(giro.makeRotationZ(o.d * a)); o.o.matrixWorldNeedsUpdate = true; }
      // la ventisca respira; en el balcón se calma y con el sol se va
      const pulso = 0.5 + 0.5 * Math.sin(T * 0.85), calla = 1 - sm(A.mirador - 160, A.mirador - 20, s) * (1 - sm(A.fila, A.fila + 200, s)); uFogD.value *= 1 + (pulso * pulso * 0.95 + 0.05) * calla * (1 - sm(A.sol - 80, A.sol + 60, s)) - 0.45 * (1 - calla);
      // el ruido llega tarde
      if (s < antes - 5 || s < A.fila - 40) hubo = T - 0.6; else if (vivo && T - hubo > 1.5 && s > A.fila - 20 && s < A.fin) { hubo = T; const c = Math.min(1, (s - A.fila) / 700); q.suena('collapse', (Math.floor(T) % 2 ? 1 : -1) * 0.6, 150 - 110 * c); q.tiembla(0.12 + 0.3 * c); } antes = s; uV.value = (0.25 + 0.55 * pulso) * calla * (1 - sm(A.sol - 80, A.sol + 60, s));
    },
  };
};
export default monta;
