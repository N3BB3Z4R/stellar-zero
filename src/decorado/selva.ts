// Muestra de la Selva: el árbol de quinientos metros que se viene abajo con la nave encima. El tronco va debajo de la pista de «El árbol que cae»; al pisarlo se parte, y mientras se corre caen a los lados sus ramas rotas.
// Todo va en función del metro de la nave: al reaparecer y en la repetición sale igual.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Propio } from '../render/propio.ts';
import { mulberry } from '../render/geo.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { attribute, mix, mx_noise_float, smoothstep, step, vec3 } = TSL as any;

/** Rama arrancada de cuarenta metros: el palo torcido, cinco brazos y manojos de hojas en las puntas. uv.y por encima de 500, hoja. */
function rama(R: () => number): THREE.BufferGeometry {
  const L: THREE.BufferGeometry[] = [], palo = (a: THREE.Vector3, b: THREE.Vector3, g0: number, g1: number) => { const d = b.clone().sub(a), h = d.length(), q = new THREE.CylinderGeometry(g1, g0, h, 8, 3); q.translate(0, h / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z); const w = q.attributes.uv!; for (let i = 0; i < w.count; i++) w.setY(i, a.y + w.getY(i) * h); L.push(q); };
  const e = [[0, -20, 0], [1.6, -8, 0.6], [-0.8, 5, 1.8], [1.4, 17, 0]].map((p) => new THREE.Vector3(...(p as [number, number, number]))); for (let i = 0; i < 3; i++) palo(e[i]!, e[i + 1]!, 2.6 - i * 0.7, 2 - i * 0.7);
  const puntas = [e[3]!]; for (let i = 0; i < 5; i++) { const a = e[1 + (i % 3)]!, g = i * 2.4, b = a.clone().add(new THREE.Vector3(Math.cos(g) * 10, 5 + R() * 5, Math.sin(g) * 10)); palo(a, b, 0.9, 0.35); puntas.push(b); }
  for (const p of puntas) for (let i = 0; i < 9; i++) { const q = new THREE.CircleGeometry(1, 7).scale(1.3, 3.4, 1).translate(0, 3, 0).rotateX(0.4 + R() * 1.6).rotateY(R() * 6.3).translate(p.x, p.y, p.z), w = q.attributes.uv!, c = R(); for (let k = 0; k < w.count; k++) w.setXY(k, c, 600); L.push(q); }
  return mergeGeometries(L)!;
}

const monta: Propio = (t, q) => {
  const suelos = t.lv.blocks.filter((b) => b.role === 'floor' && b.trigger?.type === 'collapse'), sec = t.lv.sections.find((z) => z.name === 'El árbol que cae'), fin = t.lv.sections.find((z) => z.s > (sec?.s ?? 0)); if (!sec || !fin) return;
  const mios = suelos.filter((b) => b.s0 >= sec.s && b.s1 < fin.s), s0 = Math.min(...mios.map((b) => b.s0)), s1 = Math.max(...mios.map((b) => b.s1)), R = mulberry(17), v = new THREE.Vector3();
  const p: number[] = [], uv: number[] = [], ix: number[] = [], C = 22, n = Math.ceil((s1 - s0 + 60) / 7);
  // el tronco: más ancho por la raíz, con costillas; la calzada va por su lomo
  for (let i = 0; i <= n; i++) { const s = s0 - 30 + i * 7, M = t.marco(s), g = 30 - 9 * (i / n); for (let c = 0; c <= C; c++) { const a = (c / C) * Math.PI * 2, lomo = Math.min(1, Math.abs(Math.sin(a / 2)) * 2.2) ** 2, h = g * (1 + lomo * (0.09 * Math.sin(a * 7 + i * 0.06) + 0.05 * Math.sin(a * 13 - i * 0.15))); v.set(Math.sin(a) * h * 1.9, Math.cos(a) * h * 0.8 - g * 0.8 - 2.6, 0).applyMatrix4(M); p.push(v.x, v.y, v.z); uv.push(c / C, s); } if (i) for (let c = 0; c < C; c++) { const A = (i - 1) * (C + 1) + c, B = A + C + 1; ix.push(A, A + 1, B, A + 1, B + 1, B); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const corteza = (nodo: boolean) => { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.94, metalness: 0, side: THREE.DoubleSide }), w = attribute('uv', 'vec2'), f = mx_noise_float(vec3(w.x.mul(34), w.y.mul(0.05), 2)).add(mx_noise_float(vec3(w.x.mul(90), w.y.mul(0.17), 5)).mul(0.6)).toVar(), musgo = smoothstep(0, 0.6, mx_noise_float(vec3(w.x.mul(8), w.y.mul(0.03), 9)).add(f.mul(0.3))); m.colorNode = mix(mix(vec3(0.03, 0.02, 0.012), vec3(0.2, 0.125, 0.07), smoothstep(-0.7, 0.8, f)), vec3(0.09, 0.15, 0.025), musgo.mul(0.75)); if (nodo) { const hoja = step(500, w.y); m.colorNode = mix(m.colorNode as any, mix(vec3(0.06, 0.2, 0.03), vec3(0.24, 0.4, 0.06), w.x), hoja); } return m; };
  const mt = corteza(false), tronco = new THREE.Mesh(g, mt); tronco.matrixAutoUpdate = false; tronco.receiveShadow = true; t.root.add(tronco);
  // ramas rotas que caen a los lados, de treinta a setenta metros, cada una cuando la nave está a un segundo
  const N = 14, geo = rama(R), mr = corteza(true), ramas = new THREE.InstancedMesh(geo, mr, N); ramas.frustumCulled = false; ramas.castShadow = false; t.root.add(ramas);
  const caen = Array.from({ length: N }, (_, i) => { const s = s0 + 110 + ((s1 - s0 - 60) * i) / N, d = i % 2 ? 1 : -1; return { s, M: t.marco(s, d * (38 + R() * 22)), d, L: 0.6 + R() * 0.8, a: R() * 6, k: 0.6 + R() * 0.7 }; }), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3(), W = new THREE.Matrix4(); let antes = -1;
  return {
    mueve(s) {
      const dentro = s > s0 - 60 && s < s1 + 260; ramas.visible = dentro;
      if (dentro) { caen.forEach((c, i) => { const k = (s - c.s + 170) / 80, h = 62 - 17 * Math.max(0, k) ** 2 * c.k; P.set(0, h, 0); E.set(c.a + k * 1.1 * c.k, c.a, c.d * (0.9 + k * 0.7)); Z.setScalar(c.L); W.compose(P, Q.setFromEuler(E), Z).premultiply(c.M); ramas.setMatrixAt(i, W); }); ramas.instanceMatrix.needsUpdate = true; }
      const paso = s < s0 ? -1 : Math.floor((s - s0) / 110); if (paso !== antes) { if (paso > antes && paso >= 0 && s < s1 + 40) { q.suena(paso ? 'crujido' : 'bramido', paso % 2 ? 0.5 : -0.5, 8); q.tiembla(paso ? 0.35 : 0.8); if (!paso) q.empuja(0.5); } antes = paso; }
    },
    tira() { g.dispose(); geo.dispose(); mt.dispose(); mr.dispose(); ramas.dispose(); },
  };
};
export default monta;
