// Lo que une el decorado a la carretera y la ilumina: ménsulas, travesaños, mástiles, focos con sombra, haces visibles y drones con señales.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Block, Level } from '../sim/types.ts';
import { topAt } from '../sim/sim.ts';
import { subidas } from '../track/subidas.ts';
import type { Curve } from '../track/curve.ts';
import type { Assets } from './assets.ts';
import { foco } from './luces.ts';
import { S0 } from './capas.ts';
import type { WorldLook } from './worlds.ts';
import { focos } from './materials.ts';
const { attribute, abs, dot, float, floor, fract, instanceIndex, mix, mx_noise_float, normalView, positionLocal, positionViewDirection, positionWorld, pow, sin, smoothstep, texture, time, uniform, uv, varying, vec2, vec3, vec4 } = TSL as any;
type V = any;
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), cyl = (r: number, h: number, x: number, y: number, z: number, n = 10, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n).translate(x, y, z);
const bar = (a: THREE.Vector3, b: THREE.Vector3, r: number) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }, P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Piezas de unión hechas a mano; comparten material con el resto del kit. */
export function structures(a: Assets) {
  if (a.get('bracket')) return;
  // ménsula: el origen es el pie de la farola y +x va hacia la calzada
  a.make('bracket', [[box(4.2, 0.34, 0.6, 1.5, -0.2, 0), 'metal_painted'], [box(4.2, 0.1, 0.9, 1.5, -0.02, 0), 'steel'], [cyl(0.85, 0.22, 0, 0.02, 0, 12), 'steel'], [box(0.4, 1.3, 1.3, 1.25, -0.75, 0), 'metal_plate'], [bar(P(-0.5, -0.35, 0.22), P(1.3, -1.35, 0.22), 0.11), 'steel'], [bar(P(-0.5, -0.35, -0.22), P(1.3, -1.35, -0.22), 0.11), 'steel'], ...[-0.5, 0.5].flatMap((x) => [-0.5, 0.5].map((z) => [cyl(0.1, 0.16, x, 0.18, z, 6), 'brass'] as [THREE.BufferGeometry, string]))]);
  // travesaño bajo la calzada que sujeta los dos pies de un pórtico
  const Y: [THREE.BufferGeometry, string][] = [[box(39.6, 0.75, 1.7, 0, -0.62, 0), 'metal_painted'], [box(34, 0.35, 0.9, 0, -2.3, 0), 'steel'], [box(39.7, 0.12, 0.5, 0, -0.6, 0.72), 'brass']];
  for (const x of [-17.6, 17.6]) Y.push([box(4.4, 1.1, 4.2, x, -0.5, 0), 'metal_plate'], [cyl(0.9, 2.6, x, -2, 0, 10, 1.5), 'steel'], [box(3.4, 0.14, 3.2, x, -1.1, 0), 'glow']);
  for (let i = -7; i < 7; i++) Y.push([bar(P(i * 2.4, i % 2 ? -0.9 : -2.3, 0), P((i + 1) * 2.4, i % 2 ? -2.3 : -0.9, 0), 0.13), 'steel']); a.make('yoke', Y);
  // tramo de mástil de celosía, 10 m hacia abajo
  const T: [THREE.BufferGeometry, string][] = []; for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { T.push([bar(P(x, 0, z), P(x, -10, z), 0.17), 'metal_painted']); const X = -z, Z = x; for (let k = 0; k < 3; k++) T.push([bar(P(x, -k * 3.33, z), P(X, -(k + 1) * 3.33, Z), 0.08), 'steel'], [bar(P(x, -k * 3.33, z), P(X, -k * 3.33, Z), 0.09), 'steel']); } a.make('mast', T);
  // foco de teatro, boca hacia abajo
  a.make('spot_can', [[cyl(0.75, 1.3, 0, 0.5, 0, 16, 0.5), 'metal_plate'], [cyl(0.85, 0.16, 0, -0.12, 0, 16), 'steel'], [cyl(0.62, 0.05, 0, -0.18, 0, 16), 'glow'], [box(0.16, 1.5, 0.2, 0.85, 0.7, 0), 'steel'], [box(0.16, 1.5, 0.2, -0.85, 0.7, 0), 'steel'], [box(1.9, 0.2, 0.3, 0, 1.45, 0), 'metal_painted']]);
  // dron de señales: cuerpo, cuatro brazos con rotor carenado y marco del panel
  const D: [THREE.BufferGeometry, string][] = [[new THREE.SphereGeometry(0.75, 14, 8).scale(1.5, 0.55, 1).translate(0, 2.35, 0), 'metal_painted'], [box(1.1, 0.12, 1.5, 0, 2.72, 0), 'brass'], [box(5.3, 0.16, 0.3, 0, 1.75, 0), 'steel'], [box(5.3, 0.16, 0.3, 0, -1.25, 0), 'steel'], [box(0.16, 3, 0.3, -2.6, 0.25, 0), 'steel'], [box(0.16, 3, 0.3, 2.6, 0.25, 0), 'steel'], [box(5.1, 2.9, 0.1, 0, 0.25, -0.08), 'rubber']];
  for (const [x, z] of [[-2, -1.3], [2, -1.3], [2, 1.3], [-2, 1.3]] as const) D.push([bar(P(0, 2.35, 0), P(x, 2.6, z), 0.1), 'steel'], [new THREE.TorusGeometry(0.72, 0.09, 6, 20).rotateX(Math.PI / 2).translate(x, 2.65, z), 'metal_painted'], [cyl(0.68, 0.03, x, 2.65, z, 20), 'glow2']); a.make('drone', D);
}

/** Pórtico: dónde va y si guarda la partida (n es su número de orden, 0 si solo es decorado). */
export interface Gate { s: number; x: number; y: number; x0: number; x1: number; n: number; id: number }
export interface Arch extends Gate { p: THREE.Vector3; q: THREE.Quaternion }
/** Sitios de los pórticos: tramos anchos y largos, sin nada que se mueva. Uno de cada 380 m o más es punto de control. */
export function gates(lv: Level): Gate[] {
  const out: Gate[] = []; let last = -200, cp = 0, n = 0; const libre = (s: number) => !lv.atajos.some((a) => s > a.s0 - 8 && s < a.s1 + 85); // por un atajo se pasa volando a la altura del dintel
  for (const b of [...lv.blocks].sort((p, q) => p.s0 - q.s0)) {
    if (b.role !== 'floor' || b.motion || b.trigger || b.x1 - b.x0 <= 17 || b.s1 - b.s0 <= 70 || b.s0 - last <= 170 || b.atajo) continue; const s = [b.s0 + 34, ...lv.atajos.flatMap((a) => [a.s0 - 12, a.s1 + 90]).filter((q) => q > b.s0 + 12 && q < b.s1 - 12)].find(libre); if (s === undefined) continue; last = b.s0;
    if ([...(lv.bIndex[Math.floor(s / 16)] ?? [])].some((i) => { const q = lv.blocks[i]!; return q !== b && (q.motion || q.role !== 'floor'); })) continue;
    const c = s > 180 && s - cp >= (lv.atajos.length > 1 ? 300 : 380) && lv.length - s > 160; if (c) { cp = s; n++; } out.push({ s, x: (b.x0 + b.x1) / 2, y: topAt(b, s), x0: b.x0, x1: b.x1, n: c ? n : 0, id: b.id });
  }
  return out;
}

/** Focos cenitales de los pórticos: el haz se ve en todos; la luz real y su sombra viajan con los dos más cercanos. */
export class Lamps {
  g = new THREE.Group(); private spots: THREE.SpotLight[] = []; private arches: Arch[]; private k: number; private cur = [-1, -1]; private tono = new THREE.Color();
  constructor(arches: Arch[], look: WorldLook, world: number, q: number, assets: Assets) {
    this.arches = arches; const night = [0.95, 1, 0.85, 1.05, 1.1, 0.85, 1.1][world] ?? 1; this.k = [0.5, 0.5, 0.62, 0.8, 0.7, 0.42, 0.7][world] ?? 1; const warm = new THREE.Color(0xffe2b8), col = new THREE.Color(look.accent), M: THREE.Matrix4[] = [], C: THREE.Matrix4[] = [], X = [-9.5, 0, 9.5], one = new THREE.Vector3(1, 1, 1); this.tono.copy(col).lerp(warm, 0.5);
    for (const a of arches) for (const x of X) { const h = x ? 12.6 : 14, o = new THREE.Vector3(x, h, 0).applyQuaternion(a.q).add(a.p), t = a.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -x * 0.02)); M.push(new THREE.Matrix4().compose(o, t, one)); C.push(new THREE.Matrix4().compose(o, t, new THREE.Vector3(1, h, 1))); }
    if (M.length) {
      for (const im of assets.instances('spot_can', M, look, 0)) { im.castShadow = false; this.g.add(im); }
      const geo = new THREE.CylinderGeometry(0.5, 4.6, 1, 28, 6, true).translate(0, -0.5, 0), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false;
      const h: V = (TSL as any).positionGeometry.y.negate(), id = varying(float(instanceIndex)), rim = pow(abs(dot(normalView, positionViewDirection)), 1.7), dust = mx_noise_float(vec3(positionWorld.xy.mul(0.55).add(positionWorld.z.mul(0.55)), time.mul(0.35))).mul(0.6).add(0.75), mid = float(1).sub(smoothstep(0.1, 0.6, abs(id.mod(3).sub(1))));
      const near = smoothstep(4, 16, positionWorld.sub((TSL as any).cameraPosition).length()); const cd = positionWorld.sub((TSL as any).cameraPosition).length(), on = smoothstep(150, 144, cd.add(id.mod(3).mul(26))); m.colorNode = vec4(mix(uniform(col), uniform(warm), mid.mul(0.7).add(0.3)).mul(on).mul(rim).mul(dust).mul(pow(h.mul(0.92).oneMinus(), 1.4)).mul(2.1).mul(smoothstep(0, 0.04, h)).mul(near).mul(0.5 + night * 0.5), 1);
      const cone = new THREE.InstancedMesh(geo, m, C.length); C.forEach((x, i) => cone.setMatrixAt(i, x)); cone.computeBoundingSphere(); cone.renderOrder = 3; cone.name = 'haces'; this.g.add(cone);
    }
    { const cp = arches.filter((a) => a.n); if (cp.length) this.gates(cp, look); }
    for (let i = 0; i < 2; i++) { const l = foco(warm, 0, 46, 0.86, 0.55, 1.6); l.castShadow = q > 0; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = 1; l.shadow.camera.far = 40; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.05; l.shadow.radius = 3; l.shadow.autoUpdate = false; l.shadow.camera.layers.mask = 1 | S0; this.spots.push(l); this.g.add(l, l.target); }
    if (world === 5) { this.k = 0.2; this.tono.copy(col).lerp(warm, 0.1); for (const l of this.spots) l.color.set(0xffa868); } // ciudad: en mojado el foco se dobla en el suelo. Vetas de color y no un agujero blanco
  }
  /** Punto de control activado: su cortina pasa a verde y se abre con un barrido. */
  passed(n: number, still = false) { this.uGot.value = n; this.uT0.value = still ? -9 : performance.now() / 1000; }
  private uGot = uniform(0); private uT0 = uniform(-9); private uNow = uniform(0);
  /** Cortina de luz y número sobre cada arco que guarda la partida. */
  private gates(L: Arch[], look: WorldLook) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const c = cv.getContext('2d')!; c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let n = 1; n <= 16; n++) { const x = ((n - 1) % 4) * 256 + 128, y = Math.floor((n - 1) / 4) * 256 + 128; c.lineWidth = 14; c.beginPath(); c.moveTo(x, y - 112); c.lineTo(x + 112, y); c.lineTo(x, y + 112); c.lineTo(x - 112, y); c.closePath(); c.stroke(); c.font = `700 ${n > 9 ? 104 : 128}px Bahnschrift, "Segoe UI", sans-serif`; c.fillText(String(n), x, y + 6); }
    const tx = new THREE.CanvasTexture(cv); tx.anisotropy = 4; this.g.userData.own = [tx]; const N = new Float32Array(L.map((a) => a.n)), mk = (w: number, h: number, y: number, z: number, m: THREE.Material, name: string) => { const g = new THREE.PlaneGeometry(w, h); g.setAttribute('aN', new THREE.InstancedBufferAttribute(N, 1)); const im = new THREE.InstancedMesh(g, m, L.length); L.forEach((a, i) => im.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(0, y, z).applyQuaternion(a.q).add(a.p), a.q, new THREE.Vector3(1, 1, 1)))); im.computeBoundingSphere(); im.renderOrder = 3; im.name = name; this.g.add(im); };
    const base = () => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false; return m; }, n: V = varying(attribute('aN', 'float')), got = smoothstep(-0.5, -0.4, this.uGot.sub(n)), now = smoothstep(0.4, 0.3, abs(this.uGot.sub(n))), age = this.uNow.sub(this.uT0), hue = mix(uniform(new THREE.Color(look.accent)), vec3(0.12, 1, 0.5), got), u = uv();
    const cd = positionWorld.sub((TSL as any).cameraPosition).length(), A = base(), far = smoothstep(520, 300, cd), nearA = smoothstep(5, 26, cd), scan = smoothstep(0.35, 0.5, abs(fract(u.y.mul(26).sub(time.mul(0.9))).sub(0.5))), bars = smoothstep(0.42, 0.5, abs(fract(u.x.mul(40)).sub(0.5))), wave = smoothstep(0.1, 0, abs(length2(u.sub(vec2(0.5, 0.2)).mul(vec2(2.1, 1))).sub(age.mul(1.7)))).mul(now), side = smoothstep(0.2, 0.5, abs(u.x.sub(0.5)));
    A.colorNode = vec4(hue.mul(scan.mul(0.13).add(bars.mul(0.05)).add(side.mul(side).mul(0.32)).add(u.y.oneMinus().pow(6).mul(0.5))).mul(mix(float(1), smoothstep(1.4, 0, age).mul(now).add(0.25), got)).add(hue.mul(wave).mul(2.4)).mul(far).mul(nearA), 1); mk(27, 11.4, 6.1, 0, A, 'cortina');
    const S = base(), k = n.sub(1), cell = vec2(u.x.add(k.mod(4)).div(4), u.y.add(float(3).sub(floor(k.div(4).add(0.01)))).div(4)); S.colorNode = vec4(hue.mul(texture(tx, cell).r).mul(sin(time.mul(3)).mul(0.2).add(2.6)).mul(smoothstep(900, 500, cd)).mul(smoothstep(4, 14, cd)), 1); mk(4.4, 4.4, 17.6, 0.3, S, 'numero');
  }
  update(s: number, frame: number) {
    this.uNow.value = performance.now() / 1000;
    let n = 0; for (let i = 0; i < this.arches.length && n < 2; i++) { const a = this.arches[i]!; if (a.s < s - 22) continue; const l = this.spots[a.s === this.arches[this.cur[0]!]?.s ? 0 : a.s === this.arches[this.cur[1]!]?.s ? 1 : n]!, j = this.spots.indexOf(l);
      if (this.cur[j] !== i) { this.cur[j] = i; l.position.set(0, 14.6, 1.5).applyQuaternion(a.q).add(a.p); l.target.position.set(0, 0, -1).applyQuaternion(a.q).add(a.p); l.target.updateMatrixWorld(); }
      const d = a.s - s; l.intensity = 1450 * this.k * Math.max(0, Math.min(1, (128 - d) / 10)); focos(j, a.p, a.q, 9 * this.k * Math.max(0, Math.min(1, (330 - d) / 130)), this.tono); l.shadow.needsUpdate = l.castShadow && d < 70 && d > -20 && (frame & 1) === j; n++; }
    for (; n < 2; n++) if (!this.arches.length) this.spots[n]!.intensity = 0;
  }
}

/** Señales: 0 salto, 1 izquierda, 2 derecha, 3 impulso, 4 bucle, 5 barril, 6 freno, 7 salto largo, 8 a fondo, 9 turbo, 10 sube, 11 atajo, 12 atajo que pide velocidad. */
export function plan(lv: Level): { s: number; x: number; y: number; k: number }[] {
  const out: { s: number; x: number; y: number; k: number }[] = [], fl = lv.blocks.filter((b) => b.role === 'floor' && !b.motion && !b.atajo), at = (s: number) => { const r: Block[] = []; for (const id of lv.bIndex[Math.max(0, Math.floor(s / 16))] ?? []) { const b = lv.blocks[id]!; if (b.role === 'floor' && !b.atajo && b.s0 <= s && b.s1 > s) r.push(b); } return r; };
  const add = (s: number, x: number, y: number, k: number, gap = 95) => { if (s > 60 && s < lv.length - 60 && !out.some((o) => Math.abs(o.s - s) < gap)) out.push({ s, x, y, k }); };
  for (const c of lv.sections) { const k = c.name === 'Bucle' ? 4 : c.name === 'Barril' ? 5 : c.name === 'Salto largo' ? 7 : c.name === 'A fondo' ? 8 : c.name === 'Turbo' ? 9 : -1; if (k >= 0) { const b = at(c.s + 40)[0]; add(c.s + 40, 0, b ? topAt(b, c.s + 40) : 0, k); } }
  for (const u of subidas(lv).values()) add(u.b.s0 - 30, (u.b.x0 + u.b.x1) / 2, u.b.y0 - u.dh, 10, 70);
  for (const b of fl) if (b.surf === 'impulso' || b.surf === 'freno') add(b.s0 - 12, (b.x0 + b.x1) / 2, b.y0, b.surf === 'impulso' ? 3 : 6, 60);
  for (const b of fl) { // carril que se acaba: flecha hacia donde sigue el suelo; si no sigue nada, salto
    const s = b.s1, next = at(s + 3), y = topAt(b, s - 0.1), m = (b.x0 + b.x1) / 2, cov = (x: number) => next.some((q) => x > q.x0 && x < q.x1 && Math.abs(topAt(q, s + 3) - y) < 1.2); if (s > lv.length - 80) continue;
    let lost: number[] = []; for (let x = b.x0 + 3; x < b.x1; x += 6) if (!cov(x)) lost.push(x); if (!lost.length) continue; const side = lost.reduce((q, x) => q + x, 0) / lost.length;
    if (!next.length) { add(s - 34, m, y, 0); continue; } const go = next.reduce((q, n) => (Math.abs((n.x0 + n.x1) / 2 - side) < Math.abs((q.x0 + q.x1) / 2 - side) ? n : q)), g = (go.x0 + go.x1) / 2; if (Math.abs(g - side) > 2.5) add(s - 46, side, y, g < side ? 1 : 2); }
  for (const a of lv.atajos) { let s = a.s0 - 74; if (out.some((o) => Math.abs(o.s - s) < 16 && Math.abs(o.x - a.x) < 8)) s -= 18; out.push({ s: Math.max(30, s), x: a.x, y: a.y, k: a.v ? 12 : 11 }); } // en su lado y sin quitarle sitio a las demás
  return out.sort((a, b) => a.s - b.s);
}

function atlas(): THREE.CanvasTexture {
  const S = 256, cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S * 4; const c = cv.getContext('2d')!; c.lineWidth = 26; c.lineJoin = 'miter'; c.lineCap = 'butt'; c.strokeStyle = c.fillStyle = '#fff';
  const cell = (k: number, f: () => void) => { c.save(); c.translate((k % 4) * S + S / 2, Math.floor(k / 4) * S + S / 2); c.beginPath(); c.rect(-S / 2, -S / 2, S, S); c.clip(); f(); c.restore(); }, line = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i]!, p[i + 1]!) : c.moveTo(p[i]!, p[i + 1]!); c.stroke(); };
  cell(0, () => { line(-62, 22, 0, -44, 62, 22); c.fillRect(-104, 62, 66, 22); c.fillRect(38, 62, 66, 22); }); for (const d of [-1, 1]) cell(d < 0 ? 1 : 2, () => { for (const o of [-54, 6, 66]) line((o - 22) * d, -64, (o + 26) * d, 0, (o - 22) * d, 64); });
  cell(3, () => { for (const o of [-44, 6, 56]) line(-70, o + 24, 0, o - 28, 70, o + 24); }); cell(4, () => { c.beginPath(); c.arc(0, -4, 62, Math.PI * 0.62, Math.PI * 2.3); c.stroke(); c.beginPath(); c.moveTo(12, 84); c.lineTo(74, 66); c.lineTo(28, 26); c.fill(); });
  cell(5, () => { for (const d of [0, Math.PI]) { c.save(); c.rotate(d); c.beginPath(); c.arc(0, 0, 64, 0.35, 2.5); c.stroke(); c.beginPath(); c.moveTo(82, -6); c.lineTo(92, 46); c.lineTo(34, 34); c.fill(); c.restore(); } c.fillRect(-26, -11, 52, 22); });
  cell(6, () => { for (const o of [-60, -8, 44]) line(-70, o - 14, 0, o + 28, 70, o - 14); }); cell(7, () => { c.setLineDash([26, 16]); c.beginPath(); c.arc(0, 60, 82, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); c.setLineDash([]); c.beginPath(); c.moveTo(56, 34); c.lineTo(110, 30); c.lineTo(86, 84); c.fill(); });
  cell(8, () => { c.beginPath(); c.arc(0, 30, 74, Math.PI, Math.PI * 2); c.stroke(); c.save(); c.translate(0, 30); c.rotate(0.85); c.fillRect(-9, -66, 18, 66); c.restore(); c.fillRect(-88, 44, 176, 14); });
  cell(9, () => { for (const x of [-52, 32]) { c.beginPath(); c.moveTo(x + 40, -88); c.lineTo(x - 30, 12); c.lineTo(x + 6, 12); c.lineTo(x - 14, 88); c.lineTo(x + 56, -18); c.lineTo(x + 20, -18); c.closePath(); c.fill(); } });
  cell(10, () => { c.beginPath(); for (const [i, [x, y]] of ([[0, -100], [84, -8], [36, -8], [36, 52], [-36, 52], [-36, -8], [-84, -8]] as const).entries()) i ? c.lineTo(x, y) : c.moveTo(x, y); c.closePath(); c.fill(); c.fillRect(-104, 74, 208, 24); });
  for (const k of [11, 12]) cell(k, () => { // cuesta maciza y flecha que sale volando por encima de los dos trozos de calzada
    c.fillRect(-112, 84, 74, 14); c.fillRect(44, 84, 70, 14); c.beginPath(); c.moveTo(-112, 76); c.lineTo(-30, 14); c.lineTo(-30, 76); c.closePath(); c.fill(); c.lineWidth = 24; c.beginPath(); c.moveTo(-60, -2); c.quadraticCurveTo(-6, -66, 58, -52); c.stroke(); c.beginPath(); c.moveTo(44, -98); c.lineTo(112, -40); c.lineTo(34, 0); c.closePath(); c.fill();
    if (k === 12) for (const y of [-92, -64, -36]) c.fillRect(-114, y, 44 - (y + 92) * 0.4, 12); });
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; t.generateMipmaps = true; return t;
}
let tx: THREE.CanvasTexture | undefined;
/** Drones que sujetan un panel de neón delante de cada maniobra. */
export function signs(lv: Level, cu: Curve, look: WorldLook, assets: Assets): THREE.Group {
  const g = new THREE.Group(), L = plan(lv); if (!L.length) return g; tx ??= atlas(); const M: THREE.Matrix4[] = [], K = new Float32Array(L.length), o = new Float64Array(12), B = new THREE.Matrix4();
  L.forEach((e, i) => { cu.at(e.s, e.x, e.y + (e.k === 4 || e.k === 5 ? 12.5 : 10.5), o, true); B.makeBasis(new THREE.Vector3(o[3], o[4], o[5]), new THREE.Vector3(o[6], o[7], o[8]), new THREE.Vector3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!); M.push(B.clone()); K[i] = e.k; });
  for (const im of assets.instances('drone', M, look, 0, 0xffffff)) g.add(im);
  const pg = new THREE.PlaneGeometry(4.95, 2.75), m = new THREE.MeshStandardNodeMaterial({ transparent: false }); pg.setAttribute('aK', new THREE.InstancedBufferAttribute(K, 1)); const k: V = varying(attribute('aK', 'float')), u = uv(), a = u.sub(0.5).mul(vec2(1.8, 1)).mul(0.98).add(0.5), inn = smoothstep(0.5, 0.49, abs(a.x.sub(0.5))), t: V = texture(tx, vec2(clampX(a.x).add(floor(k.add(0.1)).mod(4)).div(4), clampX(a.y).add(float(3).sub(floor(k.add(0.1).div(4)))).div(4))).r;
  const is = (n: number) => smoothstep(0.4, 0.1, abs(k.sub(n))), ata = is(11).add(is(12)), c = mix(mix(mix(uniform(new THREE.Color(look.accent)), vec3(0.1, 0.9, 1), is(3)), vec3(1, 0.09, 0.03), is(6)), vec3(1, 0.62, 0.08), is(0).add(is(7)).add(is(8)).add(is(10)).min(1)).mul(is(9).add(ata).oneMinus()).add(vec3(1, 0.12, 0.85).mul(is(9))).add(vec3(0.42, 1, 0.1).mul(ata)), px = abs(fract(u.mul(vec2(72, 40))).sub(0.5)), led = smoothstep(0.5, 0.3, px.x.max(px.y)), run = sin(time.mul(7).sub(u.x.mul(5).mul(k.sub(1.5).sign())).add(k)).mul(0.22).add(0.85), edge = smoothstep(0.03, 0.02, u.x.min(u.x.oneMinus()).mul(1.8).min(u.y.min(u.y.oneMinus())));
  m.colorNode = vec3(0.015, 0.02, 0.025); m.roughnessNode = float(0.25); m.metalnessNode = float(0); const dib = mix(t.mul(inn).mul(run).add(edge.mul(0.7)), t.mul(inn).mul(0.985).oneMinus().mul(0.36), is(10).add(ata)); m.emissiveNode = c.mul(dib).mul(led).mul(5).add(c.mul(0.05)); const p = new THREE.InstancedMesh(pg, m, L.length); M.forEach((x, i) => p.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, 0.25, 0.02).premultiply(x))); p.computeBoundingSphere(); p.name = 'senales'; g.add(p); return g;
}
const length2 = (v: V) => v.dot(v).sqrt();
const clampX = (x: V) => (TSL as any).clamp(x, 0.01, 0.99);
