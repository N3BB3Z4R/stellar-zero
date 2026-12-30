// Mar de la Tranquilidad (w13l1): los meteoritos que abren el camino a golpes, con su sombra dos segundos antes, el polvo que sube alto y cae sin aire, y el sitio de la bandera.
// Todo sale del metro de la nave: `tau` son los segundos desde el golpe a 95 m/s, así que al reaparecer y en la repetición es igual. Nada se mueve desde el procesador: un dibujo por cosa para todos los golpes.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Presta, Propio, Sitio } from '../render/propio.ts';
import type { Taller } from '../render/caida.ts';
import { lookOf } from '../render/worlds.ts';
import { MAR, type Golpe } from '../levels/nuevos/w13l1.ts';
import { suelo } from '../render/mundos/luna.ts';
import { beam, box, prep, v3, type Part } from '../render/mega.ts';
import { mulberry } from '../render/geo.ts';
import { shared } from '../render/shared.ts';
import { alto, craterDe } from '../sim/crater.ts';
import { topAt } from '../sim/sim.ts';
import { muroLuna } from '../render/momentos/muro-luna.ts';
type V = any; type Pieza = Part & { tile?: number; panel?: number };
const { Fn, abs, attribute, cameraPosition, cameraProjectionMatrix, cross, exp, float, fract, length, max, min, mix, modelViewMatrix, mx_noise_float, normalize, positionGeometry, pow, sin, smoothstep, step, varying, vec2, vec3, vec4 } = TSL as any;
/** Metros por segundo con que se cuenta el tiempo de los golpes, y segundos que se ve venir uno. */
const VEL = 95, AVISA = 4.3, TALLA = 0.4, TAU = Math.PI * 2;
const uS = shared(0);
const tau = (en: V): V => uS.sub(en).div(VEL);
const BUF = (a: number[], n: number) => new THREE.InstancedBufferAttribute(new Float32Array(a), n);

/** Un golpe ya puesto en el mundo: dónde pega y de dónde viene. */
interface Dado extends Golpe { p: THREE.Vector3; d: THREE.Vector3; /** Rumbo del costado de la pista: el polvo se abre hacia los lados y no tapa el cráter. */ az: number }
function coloca(t: Taller): Dado[] {
  const cu = (t.env as any).cu, o = new Float64Array(12), R = new THREE.Vector3(); for (let s = 0; s < t.lv.length; s += 20) { cu.at(s, 0, 0, o, true); R.x += o[9]!; R.z += o[11]!; } const az = Math.atan2(R.x, -R.z) + 0.38; // de donde está la Tierra
  return MAR.golpes.map((g, i) => { cu.at(g.s, g.x, g.y, o, true); const p = v3(o[0], o[1], o[2]), a = az + ((i * 0.618) % 1 - 0.5) * 0.5 - Math.sign(g.x) * 0.05, e = 0.42 + ((i * 0.37) % 1) * 0.22; if (!g.pista && suelo) p.y = suelo.y(p.x, p.z); return { ...g, p, az: Math.atan2(o[5]!, o[3]!), d: v3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)) }; });
}
const malla = (t: Taller, g: THREE.BufferGeometry, m: THREE.Material, n: string, orden: number) => { m.name = n; if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2)); (m as any).fog = false; const q = new THREE.Mesh(g, m); q.name = n; q.frustumCulled = false; q.castShadow = q.receiveShadow = false; q.renderOrder = orden; t.root.add(q); return q; };

/** Las piedras que caen: enteras hasta que tocan. Roca oscura al sol con grietas encendidas. */
function piedras(t: Taller, G: Dado[]) {
  const b = new THREE.IcosahedronGeometry(1, 4), p = b.attributes.position!, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 3.1 + v.y * 2.3) * 0.12 + Math.sin(v.z * 4.7 - v.x * 2.9) * 0.09 + Math.sin(v.y * 7.3 + v.z * 5.1) * 0.05; v.multiplyScalar(1 + n); p.setXYZ(i, v.x * 1.15, v.y * 0.9, v.z); } b.computeVertexNormals();
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', p); g.setAttribute('normal', b.attributes.normal!); g.setAttribute('aP', BUF(G.flatMap((q) => [q.p.x, q.p.y, q.p.z, q.en]), 4)); g.setAttribute('aD', BUF(G.flatMap((q) => [q.d.x, q.d.y, q.d.z, q.r * TALLA * q.f]), 4)); g.instanceCount = G.length;
  const m = new THREE.MeshBasicNodeMaterial(), a: V = attribute('aP', 'vec4'), d: V = attribute('aD', 'vec4'), T: V = tau(a.w), sol = new THREE.Vector3(...t.look.sun).normalize();
  const gira = (q: V): V => { const w: V = T.mul(1.7).add(a.w); const c = TSL.cos(w) as V, s = sin(w); return vec3(q.x.mul(c).add(q.z.mul(s)), q.y, q.z.mul(c).sub(q.x.mul(s))); };
  m.positionNode = Fn(() => { const hay: V = step(-AVISA, T).mul(step(T, 0.03)); return a.xyz.add(d.xyz.mul(T.negate().max(0).mul(560))).add(gira(positionGeometry).mul(d.w).mul(hay)); })();
  const N: V = varying(gira(attribute('normal', 'vec3'))), q: V = varying(positionGeometry), n: V = mx_noise_float(q.mul(2.6)), grieta: V = smoothstep(0.13, 0, abs(mx_noise_float(q.mul(1.9).add(7)))), luz: V = max(TSL.dot(normalize(N), vec3(sol.x, sol.y, sol.z)), 0);
  m.colorNode = vec3(0.34, 0.32, 0.3).mul(n.mul(0.5).add(0.9)).mul(luz.mul(2.6).add(0.03)).add(vec3(1, 0.3, 0.06).mul(grieta.mul(7).add(0.45))); return malla(t, g, m, 'meteoritos', 0);
}
/** La cola: polvo y brasa que se quedan atrás, un cuadro largo mirando a la cámara. */
function colas(t: Taller, G: Dado[]) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', BUF(G.flatMap((q) => [q.p.x, q.p.y, q.p.z, q.en]), 4)); g.setAttribute('aD', BUF(G.flatMap((q) => [q.d.x, q.d.y, q.d.z, q.r * TALLA * q.f]), 4)); g.instanceCount = G.length;
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), a: V = attribute('aP', 'vec4'), d: V = attribute('aD', 'vec4'), T: V = tau(a.w), q: V = positionGeometry;
  m.positionNode = Fn(() => { const c: V = a.xyz.add(d.xyz.mul(T.negate().max(0).mul(560).add(q.y.mul(620).mul(smoothstep(-AVISA, -1.6, T))))).toVar(), l: V = normalize(cross(d.xyz, c.sub(cameraPosition))); return c.add(l.mul(q.x.mul(d.w).mul(mix(1.15, 2.6, q.y)))); })();
  const u: V = varying(q.xy), k: V = varying(smoothstep(-AVISA, -AVISA + 0.5, T).mul(smoothstep(0.7, 0, T))), n: V = mx_noise_float(vec3(u.x.mul(2.5), u.y.mul(26).add(varying(a.w)), 0)).mul(0.5).add(0.75), f: V = pow(max(u.y.oneMinus(), 0), 2.2).mul(smoothstep(1, 0.1, abs(u.x)));
  m.colorNode = mix(vec3(0.5, 0.48, 0.5), vec3(3.4, 1.25, 0.3), pow(max(u.y.oneMinus(), 0), 5)).mul(f).mul(n).mul(k); return malla(t, g, m, 'colas_meteorito', 4);
}
/** La sombra en el suelo, que crece hasta el tamaño del golpe, y el aro que dice «aquí». Sigue la pista donde la hay y el terreno donde no. */
function sombras(t: Taller, G: Dado[]) {
  const cu = (t.env as any).cu, o = new Float64Array(12), P: number[] = [], U: number[] = [], I: number[] = [], K = 26, B = 2.6;
  for (const g of G) { const b = P.length / 3; for (let i = 0; i <= K; i++) for (let j = 0; j <= K; j++) { const u = (i / K) * 2 - 1, v = (j / K) * 2 - 1; cu.at(g.s + v * g.r * B, g.x + u * g.r * B, g.y + 0.8, o); const y = suelo ? suelo.y(o[0]!, o[2]!) + 1 : o[1]!; P.push(o[0]!, g.pista ? Math.max(o[1]!, y) : y, o[2]!); U.push(u * B, v * B, g.en); if (i && j) { const a = b + i * (K + 1) + j, c = a - K - 1; I.push(c - 1, c, a, c - 1, a, a - 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 3)); g.setIndex(I);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), u: V = varying(attribute('aU', 'vec3')), T: V = tau(u.z).toVar(), d: V = length(u.xy).toVar(), k: V = smoothstep(-AVISA, 0, T).toVar(), hay: V = smoothstep(-AVISA, -AVISA + 0.3, T).mul(step(T, 0.02)), lat: V = sin(T.mul(TSL.mix(9, 26, k))).mul(0.5).add(0.5);
  const aro: V = smoothstep(0.05, 0.02, abs(d.sub(0.97))).add(smoothstep(0.03, 0.01, abs(d.sub(k.oneMinus().mul(0.9).add(0.07)))).mul(0.8)), som: V = smoothstep(k.mul(0.75).add(0.16), k.mul(0.75).add(0.04), d);
  m.colorNode = mix(vec3(0, 0, 0), vec3(5, 1.15, 0.12).mul(lat.mul(0.8).add(0.5)), min(aro, 1)); const onda: V = smoothstep(0.34, 0, abs(d.sub(T.max(0).mul(3.4).add(0.3)))).mul(smoothstep(0.75, 0.1, T)).mul(step(0, T)).mul(smoothstep(2.6, 2.1, d)).toVar(); m.colorNode = mix(m.colorNode as V, vec3(2.6, 1.9, 1.3), step(0.001, T)); m.opacityNode = max(max(som.mul(0.92), min(aro, 1)).mul(hay), onda.mul(0.8)); return malla(t, g, m, 'sombra_meteorito', 3);
}
/** El polvo: cada mota sale tirada y cae en parábola, porque no hay aire. Una cortina que se abre, no una nube. */
function cortina(t: Taller, G: Dado[]) {
  const r = mulberry(1972), gs: [Dado, THREE.InstancedBufferGeometry][] = [], b = new THREE.PlaneGeometry(2, 2); for (const g of G) { const O: number[] = [], W: number[] = [], Q: number[] = [], n = g.f > 1 ? 13000 : g.pista ? 7000 : 4000, k = Math.sqrt((g.r * g.f) / 32); for (let i = 0; i < n; i++) { let a = r() * TAU; if (g.pista) a = g.az + (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 1.5; const rayo = 0.8 + 0.35 * Math.sin(a * 5 + g.en) * Math.sin(a * 9 + 1), fino = true, up = (18 + 34 * r() ** 0.7) * k * rayo, fuera = up * (0.42 + 0.34 * r()), q = g.r * (0.25 + 0.7 * r()); O.push(g.p.x + Math.cos(a) * q, g.p.y, g.p.z + Math.sin(a) * q, g.en); W.push(Math.cos(a) * fuera, up, Math.sin(a) * fuera, (0.07 + 0.26 * r() ** 3) * k); Q.push(r() * 0.16, fino ? 1 : 0, r()); }
    const q = new THREE.InstancedBufferGeometry(); q.index = b.index; q.setAttribute('position', b.attributes.position!); q.setAttribute('aP', BUF(O, 4)); q.setAttribute('aV', BUF(W, 4)); q.setAttribute('aQ', BUF(Q, 3)); q.instanceCount = n; gs.push([g, q]); }
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), a: V = attribute('aP', 'vec4'), v: V = attribute('aV', 'vec4'), q: V = attribute('aQ', 'vec3'), T: V = tau(a.w).sub(q.x), GR = 13;
  m.vertexNode = Fn(() => { const tt: V = T.clamp(0, 9).toVar(), y: V = v.y.mul(tt).sub(tt.mul(tt).mul(GR / 2)).toVar(), hay: V = step(0.001, T).mul(step(-1.5, y)); const c: V = modelViewMatrix.mul(vec4(a.xyz.add(vec3(v.x.mul(tt), y, v.z.mul(tt))), 1)).toVar(), z: V = v.w.mul(tt.mul(0.5).add(0.5).min(1.6)).mul(hay).mul(smoothstep(4, 40, c.z.negate())); return cameraProjectionMatrix.mul(vec4(c.xy.add(positionGeometry.xy.mul(z)), c.zw)); })();
  const u: V = varying(positionGeometry.xy), e: V = varying(T), f: V = varying(q.y), h: V = varying(q.z), d: V = length(u), gr: V = mx_noise_float(vec3(u.mul(1.7), h.mul(40))).mul(0.55).add(mx_noise_float(vec3(u.mul(4.6), h.mul(17))).mul(0.3)).toVar(), bola: V = smoothstep(0.95, mix(0.45, 0.7, f), d.add(gr.mul(f.oneMinus()))), luz: V = u.y.mul(0.55).add(u.x.mul(0.35)).add(gr.mul(0.7)).add(0.62).max(0.12);
  m.colorNode = vec3(0.62, 0.6, 0.57).mul(luz).mul(h.mul(0.5).add(0.7)).add(vec3(5, 1.7, 0.35).mul(exp(e.mul(-4.5)))); m.opacityNode = bola.mul(mix(float(0.42), float(0.95), f)).mul(smoothstep(6.5, 3.5, e)); for (const [g, q] of gs) t.vis.push({ m: malla(t, q, m, 'cortina_polvo', 5), s0: g.en + 900, s1: g.en + 6.6 * VEL }); // cada golpe, solo mientras vuela lo suyo (el taller enseña mil metros antes de `s0`)
}
/** El fogonazo y el telón: la corona de polvo que se abre como una flor, con sus rayos, y cae entera. */
function telon(t: Taller, G: Dado[]) {
  const N = 72, H = 8, P: number[] = [], I: number[] = []; for (let j = 0; j <= H; j++) for (let i = 0; i <= N; i++) { P.push((i / N) * TAU, j / H, 0); if (i && j) { const a = j * (N + 1) + i, b = a - N - 1; I.push(b - 1, b, a, b - 1, a, a - 1); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.setAttribute('aP', BUF(G.flatMap((q) => [q.p.x, q.p.y, q.p.z, q.en]), 4)); g.setAttribute('aR', BUF(G.map((q) => q.r * q.f), 1)); g.setAttribute('aL', BUF(G.flatMap((q) => [Math.cos(q.az), Math.sin(q.az), q.pista ? 1 : 0]), 3)); g.instanceCount = G.length;
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), a: V = attribute('aP', 'vec4'), r: V = attribute('aR', 'float'), T: V = tau(a.w), sol = new THREE.Vector3(...t.look.sun).normalize();
  m.positionNode = Fn(() => { const q: V = positionGeometry, tt: V = T.clamp(0, 6).toVar(), k: V = r.div(32).sqrt(), rayo: V = sin(q.x.mul(7).add(a.w)).mul(0.13).add(sin(q.x.mul(17).add(a.w)).mul(0.08)).add(0.92), up: V = k.mul(46).mul(rayo), alto2: V = up.mul(tt).sub(tt.mul(tt).mul(6.5)).max(0), R: V = r.mul(0.42).add(up.mul(0.62).mul(tt).mul(q.y.mul(q.y).mul(0.5).add(q.y.mul(0.12)).add(0.42))), hay: V = step(0.001, T).mul(step(T, 6)); return a.xyz.add(vec3(TSL.cos(q.x).mul(R), alto2.mul(q.y).sub(2), sin(q.x).mul(R)).mul(hay)); })();
  const q: V = varying(positionGeometry), e: V = varying(T), w: V = varying(a.w), c: V = vec2(TSL.cos(q.x), sin(q.x)).toVar(), n: V = mx_noise_float(vec3(c.mul(11), q.y.mul(0.5).sub(e.mul(0.2)).add(w))).mul(0.62).add(mx_noise_float(vec3(c.mul(46), q.y.mul(0.9).add(w))).mul(0.36)).add(mx_noise_float(vec3(c.mul(150), q.y.mul(9).sub(e.mul(3)))).mul(0.3)).toVar(), luz: V = c.x.mul(sol.x).add(c.y.mul(sol.z)).mul(0.4).add(0.6);
  m.colorNode = vec3(0.62, 0.6, 0.57).mul(luz).mul(smoothstep(-0.35, 0.6, n).mul(1.35).add(0.12)).add(vec3(6, 2, 0.4).mul(exp(e.mul(-3.2))).mul(q.y.oneMinus().add(0.15)));
  // de canto se deshace: si no, la silueta es una raya recta y parece un vaso
  const mira: V = varying(cameraPosition.xz.sub(a.xz).normalize()), canto: V = smoothstep(0.02, 0.6, c.dot(mira.normalize()).abs().add(n.mul(0.22)));
  const ld: V = varying(attribute('aL', 'vec3')), lado: V = mix(float(1), smoothstep(0.55, 0.85, abs(c.dot(ld.xy))), ld.z);
  m.opacityNode = canto.mul(lado).mul(smoothstep(-0.35, 0.45, n.add(q.y.oneMinus().mul(0.55)).sub(q.y.mul(0.35))).mul(smoothstep(1, 0.75, q.y)).mul(smoothstep(6, 2.8, e))).mul(0.9); malla(t, g, m, 'telon_polvo', 5);
  const f = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(2, 2); f.index = b.index; f.setAttribute('position', b.attributes.position!); f.setAttribute('uv', b.attributes.uv!); f.setAttribute('aP', g.attributes.aP!); f.setAttribute('aR', g.attributes.aR!); f.instanceCount = G.length;
  const l = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); l.vertexNode = Fn(() => { const z: V = r.mul(T.max(0).mul(5).add(2.2)).mul(step(0, T)).mul(step(T, 0.6)), v: V = modelViewMatrix.mul(vec4(a.xyz.add(vec3(0, r.mul(0.25), 0)), 1)).toVar(); return cameraProjectionMatrix.mul(vec4(v.xy.add(positionGeometry.xy.mul(z)), v.zw)); })();
  const d: V = length(varying(positionGeometry.xy)); l.colorNode = vec3(9, 5.2, 2.2).mul(exp(d.mul(d).mul(-7)).sub(0.001).max(0)).mul(smoothstep(0.6, 0, e)); malla(t, f, l, 'fogonazo', 6);
}
/** El suelo y la sierra van alrededor de la cámara: se ordenan por rumbo, dos vueltas seguidas, y se dibuja solo el abanico que se mira. */
function abanico(t: Taller) {
  const N = 24, L: { g: THREE.BufferGeometry; ini: number[]; n: number }[] = []; for (const o of t.root.getObjectsByProperty('isMesh', true) as THREE.Mesh[]) {
    if (o.name !== 'suelo-lunar' && o.name !== 'sierra-lunar') continue; const g = o.geometry, I = g.index!.array, P = g.attributes.position!, C: number[][] = [...Array(N)].map(() => []); for (let i = 0; i < I.length; i += 3) { const a = I[i]!, b = I[i + 1]!, c = I[i + 2]!, w = Math.atan2(P.getX(a) + P.getX(b) + P.getX(c), P.getZ(a) + P.getZ(b) + P.getZ(c)); C[Math.floor(((w + TAU) / TAU) * N) % N]!.push(a, b, c); }
    const ini = [0]; for (let k = 0; k < 2 * N; k++) ini.push(ini[k]! + C[k % N]!.length); const J = new Uint32Array(ini[2 * N]!); for (let k = 0; k < 2 * N; k++) J.set(C[k % N]!, ini[k]!); g.setIndex(new THREE.BufferAttribute(J, 1)); g.setDrawRange(0, I.length); L.push({ g, ini, n: I.length }); }
  // setenta grados a cada lado bastan hasta en pantalla ancha; si la cámara mira muy arriba o muy abajo, entero
  return () => { const m = (t.env as any).mira as THREE.Vector3, k = Math.floor(((Math.atan2(m.x, m.z) + TAU - 1.22) / TAU) * N) % N, a = Math.ceil((2.44 / TAU) * N) + 1; for (const q of L) { if (Math.abs(m.y) > 0.5) q.g.setDrawRange(0, q.n); else q.g.setDrawRange(q.ini[k]!, q.ini[k + a]! - q.ini[k]!); } };
}
/** Las piedras menudas del suelo, con menos caras: de lejos y a esta velocidad no se nota, y eran una quinta parte de todo lo que se dibujaba. */
function menudas(t: Taller) {
  const b = new THREE.IcosahedronGeometry(1, 1), p = b.attributes.position!, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.86 + 0.12 * Math.sin(v.x * 4.1 + v.y * 2.7) + 0.08 * Math.sin(v.z * 5.3 - v.x * 3.1); p.setXYZ(i, v.x * 1.1 * k, v.y * 0.76 * k, v.z * k); } b.computeVertexNormals();
  const M = new THREE.Matrix4(), e = new THREE.Vector3(); for (const o of [...t.root.children] as THREE.InstancedMesh[]) {
    if (o.name !== 'piedras' || !o.isInstancedMesh) continue; const en = t.vis.find((q) => q.m === o); if (!en) continue; const G: THREE.Matrix4[] = [], P: THREE.Matrix4[] = [], C: THREE.Matrix4[] = []; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); const x = e.setFromMatrixScale(M).x; (x > 4 ? G : x > 0.9 ? P : C).push(M.clone()); }
    const pon = (g: THREE.BufferGeometry, L: THREE.Matrix4[], lejos: number, som = true) => { if (!L.length) return; const q = new THREE.InstancedMesh(g, o.material, L.length); L.forEach((x, i) => q.setMatrixAt(i, x)); q.computeBoundingSphere(); q.castShadow = som; q.receiveShadow = true; q.name = 'piedras'; t.root.add(q); t.vis.push({ m: q, s0: en.s0 + lejos, s1: en.s1 }); };
    pon(b, P, 800); pon(b, C, 1000, false); pon(o.geometry, G, 400); t.vis.splice(t.vis.indexOf(en), 1); t.root.remove(o); o.dispose(); }
  for (const q of t.vis) if (q.m.name === 'patas') q.s0 += 600; // a un kilómetro, una pata no llega a un píxel
}
/** Lo que queda en el cráter recién abierto: rayos de hollín y brasas que se apagan. */
function brasas(t: Taller, G: Dado[]) {
  const { lv } = t, cu = (t.env as any).cu, o = new Float64Array(12), P: number[] = [], U: number[] = [], I: number[] = [];
  for (const b of lv.blocks) { const c = craterDe(lv, b), g = c && b.trigger?.type === 'arrive' ? G.find((q) => q.pista && q.s > c.s0 && q.s < c.s1 && Math.abs(q.x - c.cx) < 1) : null; if (!c || !g || b.s1 - b.s0 < 60) continue; const n = Math.ceil((b.s1 - b.s0) / 8), m = Math.ceil((b.x1 - b.x0) / 4); let A = 0; for (let i = 0; i <= n; i++) { const f = P.length / 3; for (let k = 0; k <= m; k++) { const s = b.s0 + ((b.s1 - b.s0) * i) / n, x = b.x0 + ((b.x1 - b.x0) * k) / m; cu.at(s, x, topAt(b, s) + alto(c, s, x) + 0.07, o); P.push(o[0]!, o[1]!, o[2]!); U.push((x - g.x) / g.r, (s - g.s) / g.r, g.en); if (i && k) I.push(A + k - 1, f + k, A + k, A + k - 1, f + k - 1, f + k); } A = f; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 3)); g.setIndex(I);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), u: V = varying(attribute('aU', 'vec3')), T: V = tau(u.z).toVar(), d: V = length(u.xy).toVar(), a: V = TSL.atan(u.x, u.y);
  const n: V = mx_noise_float(vec3(u.x.mul(5), u.y.mul(5), 1)).toVar(), hilo: V = smoothstep(0.1, 0, abs(mx_noise_float(vec3(u.x.mul(3.4).add(n.mul(0.3)), u.y.mul(3.4), 4)))).toVar(), hollin: V = smoothstep(3.2, 0.2, d.add(mx_noise_float(vec3(a.mul(4), 0.5, 2)).mul(1.4))).toVar(), viva: V = exp(T.max(0).mul(-0.28)).mul(smoothstep(3.6, 0.6, d)).toVar();
  m.colorNode = mix(vec3(0.012, 0.011, 0.012), vec3(6, 1.5, 0.22), hilo.mul(viva)); m.opacityNode = max(hollin.mul(0.6), hilo.mul(viva)).mul(smoothstep(0.35, 0.8, T)); return malla(t, g, m, 'brasas_crater', 1);
}

/** Módulo de alunizaje, de pie en el origen; de verdad mide siete metros. */
function modulo(e: number, sem: number): Pieza[] {
  const r = mulberry(sem), L: Pieza[] = [], pon = (g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 3, panel = 0) => { L.push({ slot, g: prep(g.scale(e, e, e), r()), tint, tile: tile * e, panel }); };
  pon(new THREE.CylinderGeometry(2.15, 2.15, 1.7, 8).rotateY(Math.PI / 8).translate(0, 2.3, 0), 'brass', 0xffc860, 1.4); pon(new THREE.CylinderGeometry(0.55, 0.85, 0.9, 16, 1, true).translate(0, 1.1, 0), 'steel');
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, c = Math.cos(a), s = Math.sin(a), P = (q: number, y: number, l = 0) => v3(c * q - s * l, y, s * q + c * l); pon(beam(P(2, 3), P(4.2, 0.2), 0.2), 'brass', 0xffd070); for (const l of [-0.9, 0.9]) pon(beam(P(2, 1.6, l), P(3.7, 0.9), 0.12), 'brass', 0xffd070); pon(new THREE.CylinderGeometry(0.55, 0.45, 0.18, 14).translate(c * 4.2, 0.1, s * 4.2), 'steel'); }
  pon(new THREE.CylinderGeometry(1.25, 1.75, 2.1, 10).translate(0, 4.25, 0), 'metal_painted', 0xe8e6e0, 1.6, 2); pon(new THREE.CylinderGeometry(1.1, 1.1, 1.8, 16).rotateX(Math.PI / 2).translate(0, 4.5, 1.1), 'metal_painted', 0xcfcfd2, 1.6, 2); for (const d of [-1, 1]) { pon(box(1.1, 1.5, 1.5, v3(d * 1.8, 4.1, -0.3)), 'metal_painted', 0x2a2a2e, 1.6, 2); pon(box(0.5, 0.42, 0.08, v3(d * 0.5, 4.9, 2.02), new THREE.Euler(0, 0, d * 0.5)), 'glow2'); for (const z of [-1, 1]) pon(box(0.5, 0.5, 0.5, v3(d * 1.9, 5, z * 1.5)), 'metal_plate', 0xffffff, 1); }
  pon(new THREE.CylinderGeometry(0.5, 0.6, 0.5, 14).translate(0, 5.6, 0), 'steel'); pon(new THREE.SphereGeometry(0.75, 16, 6, 0, TAU, 0, 1).rotateX(-1.1).translate(0.9, 6.5, 0.2), 'metal_painted', 0xffffff, 2); pon(beam(v3(0.7, 5.2, 0), v3(0.9, 6.2, 0.1), 0.09), 'steel'); pon(beam(v3(-0.7, 5.2, 0), v3(-1, 7.6, 0), 0.06), 'steel'); pon(box(0.22, 0.22, 0.22, v3(-1, 7.6, 0)), 'glow');
  for (let i = 0; i < 7; i++) pon(box(0.7, 0.07, 0.07, v3(0, 0.6 + i * 0.36, 3.5 - i * 0.2)), 'steel'); return L;
}
/** Astronauta: metro ochenta de traje blanco. */
function gente(): Pieza[] { const r = mulberry(5), L: Pieza[] = [], pon = (g: THREE.BufferGeometry, slot: string, tint = 0xffffff) => { L.push({ slot, g: prep(g, r(), false), tint, tile: 1 }); }; for (const d of [-1, 1]) { pon(new THREE.CapsuleGeometry(0.13, 0.6, 3, 8).translate(d * 0.17, 0.43, 0), 'metal_painted', 0xf4f2ee); pon(new THREE.CapsuleGeometry(0.1, 0.5, 3, 8).rotateZ(d > 0 ? 2.5 : 0.35).translate(d * 0.42, d > 0 ? 1.62 : 1.1, 0), 'metal_painted', 0xf4f2ee); } pon(new THREE.CapsuleGeometry(0.26, 0.4, 4, 10).translate(0, 1.15, 0), 'metal_painted', 0xf4f2ee); pon(box(0.5, 0.75, 0.3, v3(0, 1.25, -0.32)), 'metal_painted', 0xdadada); pon(new THREE.SphereGeometry(0.24, 14, 10).translate(0, 1.74, 0), 'metal_painted', 0xffffff); pon(new THREE.SphereGeometry(0.19, 12, 8).translate(0, 1.75, 0.09), 'brass', 0xffb030); return L; }
/** Vehículo lunar: bastidor, cuatro ruedas de malla, dos asientos, parabólica y mástil con cámara. */
function rover(): Pieza[] {
  const r = mulberry(17), L: Pieza[] = [], pon = (g: THREE.BufferGeometry, slot: string, tint = 0xffffff) => { L.push({ slot, g: prep(g, r()), tint, tile: 1.2 }); };
  pon(box(1.5, 0.16, 3, v3(0, 0.62, 0)), 'metal_painted', 0xe8e6e0); for (const x of [-1, 1]) for (const z of [-1.15, 1.15]) { pon(new THREE.TorusGeometry(0.36, 0.13, 8, 20).rotateY(Math.PI / 2).translate(x, 0.45, z), 'steel'); pon(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 10).rotateZ(Math.PI / 2).translate(x, 0.45, z), 'brass', 0xffc860); pon(new THREE.CylinderGeometry(0.56, 0.56, 0.34, 14, 1, true, -1, 2).rotateZ(Math.PI / 2).translate(x, 0.45, z), 'metal_painted', 0xff7a2c); }
  for (const x of [-0.4, 0.4]) { pon(box(0.55, 0.1, 0.55, v3(x, 0.95, -0.1)), 'metal_painted', 0xf4f2ee); pon(box(0.55, 0.7, 0.1, v3(x, 1.3, -0.42)), 'metal_painted', 0xf4f2ee); } pon(box(1.3, 0.55, 0.7, v3(0, 1, -1.1)), 'brass', 0xffc860); pon(box(0.3, 0.5, 0.2, v3(0, 1.05, 0.5)), 'metal_painted', 0x2a2a2e);
  pon(beam(v3(0.4, 0.7, 1.3), v3(0.4, 2.5, 1.3), 0.06), 'steel'); pon(new THREE.SphereGeometry(0.75, 18, 6, 0, TAU, 0, 0.9).rotateX(-2.2).translate(0.4, 2.9, 1.1), 'metal_painted', 0xffffff); pon(beam(v3(-0.5, 0.7, 1.3), v3(-0.5, 1.7, 1.3), 0.05), 'steel'); pon(box(0.22, 0.18, 0.3, v3(-0.5, 1.75, 1.3)), 'metal_painted', 0xffb030); return L;
}
/** El sitio de la bandera, a un paso de la salida, y el módulo grande bajo el primer vuelo. */
function sitioBandera(t: Taller) {
  const S = suelo; if (!S) return; const cu = (t.env as any).cu, o = new Float64Array(12), pie = (s: number, x: number, giro = 0) => { cu.at(s, x, 0, o, true); return new THREE.Matrix4().makeRotationY(Math.atan2(-o[9]!, -o[11]!) + giro).setPosition(o[0]!, S.y(o[0]!, o[2]!), o[2]!); };
  const r = mulberry(11), B: Pieza[] = [{ slot: 'steel', g: prep(beam(v3(0, -0.5, 0), v3(0, 4.6, 0), 0.09), 0.2) }, { slot: 'steel', g: prep(beam(v3(0, 4.55, 0), v3(2.5, 4.55, 0), 0.06), 0.3) }]; for (let i = 0; i < 5; i++) B.push({ slot: 'metal_painted', g: prep(box(2.4, 0.3, 0.05, v3(1.25, 4.35 - i * 0.3, Math.sin(i) * 0.05)), 0.4), tint: i % 2 ? 0xf4f2ee : 0xff5a1c, tile: 2 });
  // el polvo queda catorce metros por debajo de la calzada: a su tamaño de verdad no asomaban
  const gr = (m: THREE.Matrix4, e: number) => m.scale(v3(e, e, e)); t.gigante(B, gr(pie(168, 29, 0.35), 3.6), { poda: false }); t.gigante(modulo(2.7, 3), pie(232, 46, 2.6), { poda: false }); t.gigante(rover(), gr(pie(196, 40, 2.2), 3), { poda: false }); t.gigante(rover(), gr(pie(MAR.modulo + 16, 34, 0.6), 3.4), { poda: false });
  for (const [s, x, a] of [[160, 34, 2.4], [205, 31, 1.2]] as const) t.gigante(gente(), gr(pie(s, x, a), 3), { poda: false });
  t.gigante(modulo(3.2, 4), pie(MAR.modulo - 10, -34, 2.2), { poda: false });
  // la caravana: tres vehículos en fila junto a la pista, con sus rodadas de medio kilómetro, y quien los guía a pie
  const RX = (s: number) => -(33 + 7 * Math.sin(s * 0.011) + 3 * Math.sin(s * 0.031)); for (const [s, e] of [[2222, 3.4], [2262, 3], [2306, 3.4]] as const) t.gigante(rover(), gr(pie(s, RX(s), -Math.atan((RX(s + 4) - RX(s - 4)) / 8)), e), { poda: false }); t.gigante(gente(), gr(pie(2322, RX(2322) + 7, 2.6), 3), { poda: false }); t.gigante(gente(), gr(pie(2244, RX(2244) + 9, 1.4), 3), { poda: false });
  // el módulo que no llegó bien: tumbado sobre dos patas, con la bandera al lado y gente mirando, en el último vuelo antes del muro
  { const m = pie(MAR.muro - 590, -36, -0.8), k = new THREE.Matrix4().makeRotationZ(0.42); t.gigante(modulo(2.9, 9), m.clone().multiply(k), { poda: false }); t.gigante(B, gr(pie(MAR.muro - 622, -27, 0.3), 3.2), { poda: false }); for (const [d, x, a] of [[-634, -31, 0.4], [-612, -24, 2.8]] as const) t.gigante(gente(), gr(pie(MAR.muro + d, x, a), 3), { poda: false }); }
  // pisadas: del módulo a la bandera y unas cuantas de paseo
  const P: number[] = [], I: number[] = []; const anda = (a: [number, number], b: [number, number]) => { const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.75); for (let i = 0; i < n; i++) { const k = i / n, d = i % 2 ? 0.2 : -0.2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), fs = (b[0] - a[0]) / l, fx = (b[1] - a[1]) / l, s = a[0] + (b[0] - a[0]) * k - fx * d + Math.sin(i * 0.3) * 0.3, x = a[1] + (b[1] - a[1]) * k + fs * d, m = P.length / 3; for (const [e, f] of [[-0.24, -0.11], [-0.24, 0.11], [0.24, 0.13], [0.24, -0.13]] as const) { cu.at(s + fs * e - fx * f, x + fx * e + fs * f, 0, o); P.push(o[0]!, S.y(o[0]!, o[2]!) + 0.09, o[2]!); } I.push(m, m + 1, m + 2, m, m + 2, m + 3); } };
  anda([228, 38], [170, 30]); anda([170, 30], [120, 24]); anda([120, 24], [160, 34]); anda([160, 34], [205, 31]); void r; const n0 = I.length;
  for (const d of [-3, 3]) for (let s = 2090; s < 2300; s += 2.2) { const m = P.length / 3; for (const [e, f] of [[-0.7, -0.75], [-0.7, 0.75], [0.7, 0.75], [0.7, -0.75]] as const) { cu.at(s + e, RX(s + e) + d + f, 0, o); P.push(o[0]!, S.y(o[0]!, o[2]!) + 0.12, o[2]!); } I.push(m, m + 1, m + 2, m, m + 2, m + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); m.colorNode = vec3(0.02, 0.02, 0.022); m.opacityNode = float(0.75); for (const [a, b, s0, s1] of [[0, n0, -200, 260], [n0, I.length - n0, 2500, 2360]] as const) { const h = a ? g.clone() : g; h.setDrawRange(a, b); t.vis.push({ m: malla(t, h, m, a ? 'rodadas' : 'pisadas', 1), s0, s1 }); }
}

const monta: Propio = (t: Taller, q: Presta) => {
  const G = coloca(t); piedras(t, G); colas(t, G); sombras(t, G); cortina(t, G); telon(t, G); brasas(t, G); sitioBandera(t); menudas(t); const mira = abanico(t), muro = muroLuna(t, q, MAR.muro); let antes = -1e9;
  return { mueve(s, _seg, cam) {
    uS.value = s; mira(); muro(s); const d = s - antes; if (d > 0 && d < 30) for (const g of G) { const lejos = g.p.distanceTo(cam), pan = Math.max(-1, Math.min(1, g.x / 120)); if (antes < g.en && s >= g.en) { q.suena('boom', pan, lejos * (g.pista ? 0.12 : 0.3)); q.suena('thunder', pan, 60); q.tiembla(g.pista ? g.r / 45 : 0.35); if (g.pista && g.f === 1) q.empuja(g.r / 160); } }
    antes = s;
  } };
};
export default monta;
export const sitio: Sitio = { look: lookOf(12, 0) };
void fract; void vec2;
