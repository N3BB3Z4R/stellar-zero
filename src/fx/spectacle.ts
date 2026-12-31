// Momentos de cine: un carguero que adelanta por encima y tapa el sol, tráfico a lo lejos y la onda al romper la velocidad.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { Colossal, beam, box, prep, v3, type Part } from '../render/mega.ts';
import { mulberry } from '../render/geo.ts';
import { punto } from '../render/luces.ts';
import type { Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Materials } from '../render/materials.ts';
import { uFogD } from '../render/environment.ts';
import type { WorldLook } from '../render/worlds.ts';
const { abs, attribute, cross, dot, float, fract, mix, mx_noise_float, normalView, normalize, positionGeometry, positionViewDirection, pow, smoothstep, time, sign, uniform, uv, varying, vec3 } = TSL as any;
type V = any;
export interface Cues { rumble(near: number): void; pass(): void }

export class Freighter extends Colossal {
  private at: number[] = []; private k = 0; private rel = -999; private on = false; private lift = 0; private side = 1; private o = new Float64Array(12); private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); /** Siempre en la escena, aunque la nave esté oculta: si cambia el número de luces se recompilan todos los materiales. */ lamp: THREE.PointLight; private said = false; private lv: Level; private cu: Curve; private h: (s: number) => number; private cue: Cues;
  constructor(mats: Materials, look: WorldLook, lv: Level, cu: Curve, h: (s: number) => number, cue: Cues, act = -9999) {
    super(mats, look); this.lv = lv; this.cu = cu; this.h = h; this.cue = cue; const rnd = mulberry(lv.index * 77 + 9);
    // dos pasadas por nivel, lejos de bucles, barriles, arcos bajos y de la pieza final
    const bad = lv.sections.map((q, i) => [q.name, q.s, lv.sections[i + 1]?.s ?? lv.length] as const).filter(([n]) => n === 'Bucle' || n === 'Barril' || n === 'Fachada'); const ok = (s: number) => (!lv.sinGesta || lv.world === 11) && !(lv.duelo && s > lv.duelo.s0 - 1700 && s < lv.duelo.s1 + 400) && !((lv.world === 13 || lv.id === 'w8l2') && lv.claros?.some(([a, z]) => s + 1250 > a - 100 && s - 330 < z)) && s + 620 < lv.length - 700 && !(lv.sinGesta && lv.claros?.some(([a, z]) => s + 1300 > a && s - 330 < z)) /* donde el mapa tiene su propia imagen, no pasa */ && (s + 1250 < act - 420 || s - 330 > act + 420) && !bad.some(([, a, b]) => s + 700 > a - 80 && s - 320 < b + 80);
    if (!lv.sinCarguero) for (const f of [0.17, 0.52]) for (let d = 0; d < 0.2; d += 0.02) { const s = lv.length * (f + d); if (ok(s) && !this.at.some((q) => Math.abs(q - s) < 1100)) { this.at.push(s); break; } }
    const L: Part[] = [], put = (slot: string, g: THREE.BufferGeometry, tint?: number) => L.push({ slot, g: prep(g, rnd()), tint }), pal = [0xb8653a, 0x4f7d86, 0xc9a24a, 0x8d9499, 0x7a4038];
    // proa hacia -Z; mide 210 m. Quilla, costillas, contenedores, puente y toberas
    put('metal_plate', box(26, 9, 170, v3(0, 0, -4))); put('metal_plate', box(18, 6, 186, v3(0, -7, -2))); put('rust', box(8, 5, 190, v3(0, -12, 0)));
    for (let i = 0; i < 3; i++) put('metal_painted', box(24 - i * 6, 8 - i * 1.6, 12, v3(0, -i * 0.6, -94 - i * 11)), 0xb8653a);
    for (let z = -84; z < 78; z += 13.5) { put('steel', box(30, 1.8, 2, v3(0, 5, z))); for (const d of [-1, 1]) { put('rust', beam(v3(15 * d, 5, z), v3(9 * d, -10, z), 1.7)); put(rnd() > 0.4 ? 'glow2' : 'glow', box(0.7, 0.5, 5, v3(13.4 * d, -2.2, z + 6))); } }
    for (let z = -78; z < 48; z += 13.5) for (let x = -1; x <= 1; x++) { const n = Math.floor(rnd() * 3.4); for (let y = 0; y < n; y++) put('metal_painted', box(7.6, 6, 12.2, v3(x * 8.2, 9.4 + y * 6.3, z + 6.7)), pal[Math.floor(rnd() * 5)]); }
    put('metal_plate', box(24, 24, 18, v3(0, 15, 66))); put('metal_plate', box(32, 6, 11, v3(0, 29, 64))); put('glass', box(30, 2.2, 0.6, v3(0, 29.5, 58.2))); put('glow', box(29, 0.5, 0.5, v3(0, 27.2, 58.2))); for (const x of [-11, 4, 12]) put('steel', beam(v3(x, 32, 66), v3(x, 46 + rnd() * 10, 66), 0.6)); put('metal_plate', new THREE.TorusGeometry(5, 0.6, 6, 22).rotateX(1.1).translate(-3, 40, 66));
    for (const [x, y, r] of [[-15, 1, 8.5], [15, 1, 8.5], [-6, -9, 5], [6, -9, 5], [0, 10, 6.5]] as const) { put('rust', new THREE.CylinderGeometry(r * 0.72, r, 20, 22, 2, true).rotateX(Math.PI / 2).translate(x, y, 88)); put('steel', new THREE.CylinderGeometry(r * 0.98, r * 0.75, 7, 22, 1).rotateX(Math.PI / 2).translate(x, y, 77)); put('fuego', new THREE.CircleGeometry(r * 0.72, 22).translate(x, y, 90)); }
    for (let i = 0; i < 26; i++) { const a = v3((rnd() - 0.5) * 24, -8 - rnd() * 6, -80 + rnd() * 150); put(rnd() > 0.5 ? 'rust' : 'steel', box(2 + rnd() * 6, 1.5 + rnd() * 3, 3 + rnd() * 9, a)); } for (let i = 0; i < 9; i++) put('steel', beam(v3(-9 + rnd() * 18, -10, -70 + i * 17), v3(-9 + rnd() * 18, -20 - rnd() * 7, -68 + i * 17), 0.35));
    this.add(L, 9, 9);
    const jet = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); jet.fog = false; const rim = abs(dot(normalize(normalView), positionViewDirection)); jet.colorNode = mix(vec3(1, 0.35, 0.08), vec3(0.5, 0.75, 1), uv().y).mul(pow(rim, 1.6)).mul(pow(uv().y, 1.5)).mul(mx_noise_float(vec3(uv().x.mul(9), uv().y.mul(4).add(time.mul(9)), 0)).mul(0.5).add(1.1)).mul(4); this.owned.push(jet);
    for (const [x, y, r] of [[-15, 1, 6], [15, 1, 6], [0, 10, 4.5]] as const) { const g = new THREE.CylinderGeometry(r, r * 0.25, 74, 18, 6, true).rotateX(-Math.PI / 2).translate(x, y, 126); this.owned.push(g); this.root.add(new THREE.Mesh(g, jet)); }
    const cone = new THREE.CylinderGeometry(0.6, 9, 60, 20, 1, true).translate(0, -30, 0), cm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); cm.fog = false; cm.colorNode = vec3(0.75, 0.9, 1).mul(pow(rim, 1.8)).mul(pow(uv().y, 1.4)).mul(0.55); this.owned.push(cone, cm); for (const z of [-66, -14, 40]) { const c = new THREE.Mesh(cone, cm); c.position.set(0, -13, z); this.root.add(c); }
    this.lamp = punto(0xcfe6ff, 0, 130, 1.6); 
    this.root.traverse((q: any) => { if (q.isMesh) { q.frustumCulled = false; q.castShadow = q.name === 'colosal'; } }); this.root.visible = false;
  }
  override dispose() { super.dispose(); this.lamp.removeFromParent(); this.lamp.dispose(); }
  reset(s: number) { this.on = false; this.root.visible = false; this.lamp.intensity = 0; this.k = this.at.findIndex((q) => q > s); if (this.k < 0) this.k = 99; }
  update(s: number, v: number, dt: number) {
    if (!this.on) { if (this.k >= this.at.length || s < this.at[this.k]!) return; this.on = true; this.said = false; this.rel = -330; this.side = this.k % 2 ? -1 : 1; this.k++; this.root.visible = true; this.root.quaternion.identity(); this.lift = 0; this.lamp.color.set(0xcfe6ff); this.lamp.intensity = 420; /* la Cosechadora la usa mientras tanto y la deja naranja; con más fuerza quemaba los carteles y los arcos al pasar por encima */ }
    const alto = this.lv.world === 7 || !!this.lv.sinGesta, sube = alto && this.rel > 70; /* en Coronación tira para arriba y hacia fuera: no se queda delante de la pista */ if (sube) this.lift += dt * (14 + this.lift * 1.1); const slow = sube ? 34 + (this.rel - 70) * 0.9 : this.rel < -150 ? 95 : this.rel < 90 ? 58 : this.rel < 430 ? 34 : 34 + (this.rel - 430) * 0.4; this.rel += slow * dt; if (this.rel > -120 && !this.said) { this.said = true; this.cue.pass(); } if (this.rel > 1500 || s + this.rel > this.lv.length - 420 || (this.lv.world === 13 && this.lv.claros?.some(([a, z]) => s > a - 420 && s < z))) this.lift += dt * (30 + this.lift * 0.8); if (this.rel > 2100 || this.lift > (alto ? 1400 : 500)) { this.on = false; this.root.visible = false; this.lamp.intensity = 0; return; }
    this.cue.rumble(Math.max(0, 1 - Math.abs(this.rel) / 190)); const at = Math.max(0, s + this.rel), y = Math.max(this.h(at), this.h(s)) + 56 + Math.max(0, this.rel - 260) * 0.06 + this.lift; void v;
    this.cu.at(at, this.side * (14 + Math.max(0, this.rel - 40) * (alto ? 0.45 : 0.2)), y, this.o as any, true); const o = this.o, F = v3(o[9], o[10] * 0.6, o[11]).normalize(), R = v3().crossVectors(F, v3(0, 1, 0)).normalize(), U = v3().crossVectors(R, F); this.M.makeBasis(R, U, F.clone().negate()); this.q.setFromRotationMatrix(this.M); this.root.quaternion.slerp(this.q, this.rel < -300 ? 1 : 1 - Math.exp(-1.6 * dt)); this.root.position.set(o[0]!, o[1]!, o[2]!); this.lamp.position.set(0, -26, -20).applyQuaternion(this.root.quaternion).add(this.root.position);
  }
}

/** Hileras de naves pequeñas que van y vienen a los lados: cuerpo oscuro, faros y estela. Todo en la gráfica. */
export function traffic(lv: Level, cu: Curve, look: WorldLook, h: (s: number) => number): THREE.Group | null {
  if (lv.world === 2) return null; const g = new THREE.Group(), rnd = mulberry(lv.index + 400), N = 150, o = new Float64Array(12), T = new Float32Array(N * 4), P = new Float32Array(N * 3), D = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const lane = Math.floor(rnd() * 6), side = lane % 2 ? 1 : -1, s = (i / N) * lv.length, dir = lane % 3 === 0 ? -1 : 1; cu.at(s, side * (75 + lane * 34 + rnd() * 9), h(s) + 6 + lane * 13 + rnd() * 6, o as any, true); const F = v3(o[9], o[10] * 0.3, o[11]).normalize().multiplyScalar(dir); P.set([o[0]!, o[1]!, o[2]!], i * 3); D.set([F.x, F.y, F.z], i * 3); T.set([rnd(), 34 + rnd() * 60, 14 + rnd() * 22, dir], i * 4); }
  const t: V = attribute('aT', 'vec4'), F: V = attribute('aD', 'vec3'), R: V = normalize(cross(F, vec3(0, 1, 0))), U: V = cross(R, F), run = fract(time.mul(t.y).div(420).add(t.x)).sub(0.5).mul(420), fade = smoothstep(210, 175, abs(run)), put = (q: V) => (attribute('aP', 'vec3') as V).add(R.mul(q.x)).add(U.mul(q.y)).add(F.mul(run.sub(q.z))), c = mix(uniform(new THREE.Color(look.accent)), vec3(1, 0.3, 0.12), t.w.mul(0.5).add(0.5));
  const mk = (src: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.InstancedBufferGeometry(); q.index = src.index; q.setAttribute('position', src.attributes.position!); q.setAttribute('normal', src.attributes.normal!); q.setAttribute('uv', src.attributes.uv!); q.setAttribute('aT', new THREE.InstancedBufferAttribute(T, 4)); q.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 3)); q.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 3)); q.instanceCount = N; const z = new THREE.Mesh(q, m); z.frustumCulled = false; g.add(z); };
  const bm = new THREE.MeshStandardNodeMaterial({ color: 0x15171a, roughness: 0.4, metalness: 0.7 }); bm.positionNode = put(positionGeometry.mul(fade)); mk(new THREE.ConeGeometry(1.1, 7, 6).rotateX(-Math.PI / 2), bm);
  const hm = new THREE.MeshBasicNodeMaterial(); hm.positionNode = put(positionGeometry.mul(fade).sub(vec3(0, 0, 3.2))); hm.colorNode = c.mul(6); mk(new THREE.IcosahedronGeometry(0.75, 1), hm);
  const tm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); tm.positionNode = put(vec3(positionGeometry.x.mul(fade), positionGeometry.y, positionGeometry.z.mul(t.z).add(3))); tm.colorNode = c.mul(pow(uv().y, 2)).mul(smoothstep(0.5, 0, abs(uv().x.sub(0.5)))).mul(2.6); mk(new THREE.PlaneGeometry(0.9, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), tm);
  g.name = 'trafico'; return g;
}

/** Rayos que caen entre los edificios: una cinta quebrada con ramas; cada descarga cambia de sitio y de forma. */
export class Bolts {
  mesh: THREE.Mesh; private seed = uniform(0); private k = uniform(0); private was = 0; private look = new THREE.Vector3();
  constructor() {
    const g = new THREE.BufferGeometry(), P: number[] = [], I: number[] = [], N = 60; const strip = (id: number, from: number, to: number) => { const b = P.length / 4; for (let i = 0; i <= N; i++) for (const d of [-1, 1]) P.push(d, from + ((to - from) * i) / N, id, i / N); for (let i = 0; i < N; i++) { const q = b + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } };
    strip(0, 0, 1); for (let i = 1; i < 6; i++) strip(i, 0.12 + i * 0.12, 0.42 + i * 0.12); const V4 = new Float32Array(P); g.setAttribute('aB', new THREE.BufferAttribute(V4, 4)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((V4.length / 4) * 3), 3)); g.setIndex(I);
    const a: V = attribute('aB', 'vec4'), path = (t: V) => vec3(mx_noise_float(vec3(t.mul(5), this.seed, 0)).mul(70).add(mx_noise_float(vec3(t.mul(19), this.seed, 4)).mul(22)).add(mx_noise_float(vec3(t.mul(64), this.seed, 8)).mul(7)), t.oneMinus().mul(560), 0), br = smoothstep(0.5, 0.6, a.z), dir = mx_noise_float(vec3(a.z.mul(7.3), this.seed, 2)).mul(3).add(sign(fract(a.z.mul(0.5)).sub(0.25)).mul(0.8));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false; const mid = path(a.y).add(vec3(a.w.mul(dir).mul(95).mul(br).add(mx_noise_float(vec3(a.w.mul(14), this.seed, a.z)).mul(16).mul(br).mul(a.w)), 0, 0)); m.positionNode = mid.add(vec3(a.x.mul(mix(3.4, 1.5, br)).mul(a.w.mul(br).oneMinus()), 0, 0)); m.colorNode = vec3(0.72, 0.8, 1).mul(this.k).mul(mix(34, 14, br)).mul(pow(varying(a.x).abs().oneMinus(), 1.5)); this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.name = 'rayo';
  }
  update(f: number, p: THREE.Vector3, F: THREE.Vector3, cam: THREE.Vector3) {
    if (f > this.was + 0.3 && this.was < 0.05) { this.seed.value = Math.random() * 90; const a = (Math.random() - 0.5) * 1.5, d = 480 + Math.random() * 420, dx = F.x * Math.cos(a) - F.z * Math.sin(a), dz = F.x * Math.sin(a) + F.z * Math.cos(a); this.mesh.position.set(p.x + dx * d, p.y - 90, p.z + dz * d); }
    this.was = f; this.k.value = f; this.mesh.lookAt(this.look.set(cam.x, this.mesh.position.y, cam.z));
  }
}

/** Cono de vapor alrededor de la nave al pasar de 86 m/s; a los 104, y solo pisando pista, además un anillo de choque fino que no llega a tapar el suelo de delante. */
export class Boom {
  g = new THREE.Group(); private k = uniform(0); private a = uniform(0); private cone: THREE.Mesh; private ring: THREE.Mesh; private t = 9; private aro = 9; private was = 0;
  constructor() {
    const rim: V = abs(dot(normalize(normalView), positionViewDirection)), mk = () => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.fog = false; m.forceSinglePass = true /* de un solo color: da igual qué cara va antes */; return m; }, m1 = mk(), m2 = mk(), n = mx_noise_float(vec3(positionGeometry.x.mul(1.3), positionGeometry.y.mul(1.3), positionGeometry.z.mul(0.5).add(time.mul(26)))).mul(0.5).add(0.5);
    m1.colorNode = vec3(0.86, 0.93, 1); m1.opacityNode = rim.oneMinus().mul(0.5).add(0.25).mul(n).mul(smoothstep(0, 0.25, uv().y)).mul(smoothstep(1, 0.55, uv().y)).mul(this.k); this.cone = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 4.6, 4.4, 40, 8, true).rotateX(-Math.PI / 2).translate(0, 0.35, 0.4), m1);
    m2.colorNode = vec3(0.9, 0.96, 1).mul(1.6); m2.opacityNode = pow(smoothstep(0, 0.5, uv().y).mul(smoothstep(1, 0.5, uv().y)), 2).mul(this.a); this.ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 64, 4), m2); m2.opacityNode = this.a.mul(smoothstep(0.82, 0.93, positionGeometry.xy.length())).mul(smoothstep(1, 0.95, positionGeometry.xy.length())); this.g.add(this.cone, this.ring); this.g.traverse((q: any) => { q.frustumCulled = false; });
  }
  /** Devuelve true en el instante de la onda. */
  update(v: number, pisa: boolean, live: boolean, dt: number, p: THREE.Vector3, q: THREE.Quaternion): boolean {
    const lvl = !live ? 0 : v > 104 ? 2 : v > 86 ? 1 : 0; let hit = false; if (lvl > this.was) { this.t = 0; hit = true; this.aro = lvl === 2 && pisa ? 0 : 9; } if (lvl > this.was || (lvl < this.was && v < (this.was === 2 ? 98 : 82))) this.was = lvl; this.t += dt; this.aro += dt; if (!pisa) this.aro = 9;
    this.k.value = live ? Math.max(0, 1 - this.t / 0.55) * 0.9 * Math.max(0, Math.min(1, (uFogD.value - 0.0002) / 0.0001)) /* sin aire no hay vapor: en Asteroides, la Luna y la órbita del Descenso la bruma baja de 0,0002 */ : 0; const e = Math.min(1, this.aro / 0.34); this.a.value = (1 - e) * 0.3; const r = 2.2 + 4.2 * (1 - (1 - e) ** 2); this.ring.scale.set(r, r, 1); this.g.position.copy(p); this.g.quaternion.copy(q); this.cone.visible = this.k.value > 0.005; this.g.visible = this.cone.visible || this.a.value > 0.01; this.ring.visible = this.a.value > 0.01; this.ring.position.z = 1 + e * 3; return hit;
  }
}
