import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { bladeAngle } from '../sim/sim.ts';
import { getLang, L } from '../ui/i18n.ts';
import type { Blade, Level, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Assets } from '../render/assets.ts';
import { S0, VE } from '../render/capas.ts';
import { mulberry } from '../render/geo.ts';
import type { Particles } from './particles.ts';
import type { Materials } from '../render/materials.ts';
import type { WorldLook } from '../render/worlds.ts';
const { Fn, abs, atan, cameraPosition, dot, float, fract, instancedBufferAttribute, length, max, mix, normalView, normalize, positionLocal, positionViewDirection, positionWorld, pow, sin, smoothstep, step, texture, time, uniform, uv, vec2, vec3, vec4 } = TSL as any;
type V = any;
const v3 = () => new THREE.Vector3();

/** Telas que caben en una malla. */
const TELAS = 6;
/** Tela simulada (Verlet) con viento y la estela de la nave. Todas las del nivel van en la malla de la primera: un dibujo y dos envíos por fotograma, en vez de seis y doce. */
export class Cloth {
  W = 9; H = 14; p: Float32Array; o: Float32Array; pin: Float32Array; private n: Float32Array; private hoja: { g: THREE.BufferGeometry; pos: Float32Array; nor: Float32Array; usadas: number }; /** Vacía en todas menos en la primera. */ mesh: THREE.Object3D; rest: [number, number]; at = v3(); s = 0; right = v3(); fwd = v3();
  constructor(mat: THREE.Material, primera?: Cloth, w = 2.6, h = 6.5) {
    const V = this.W * this.H; this.rest = [w / (this.W - 1), h / (this.H - 1)];
    if (primera && primera.hoja.usadas < TELAS) { this.hoja = primera.hoja; this.mesh = new THREE.Object3D(); }
    else {
      const q = new THREE.PlaneGeometry(w, h, this.W - 1, this.H - 1), g = new THREE.BufferGeometry(), pos = new Float32Array(TELAS * V * 3), nor = new Float32Array(TELAS * V * 3), uvs = new Float32Array(TELAS * V * 2), ix: number[] = []; for (let k = 0; k < TELAS; k++) { uvs.set(q.attributes.uv.array, k * V * 2); for (const i of q.index!.array) ix.push(i + k * V); } // las que no se usan se quedan en un punto: no pintan nada
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TELAS * V * 4).fill(0.85), 4)); g.setIndex(ix);
      this.hoja = { g, pos, nor, usadas: 0 }; const m = (this.mesh = new THREE.Mesh(g, mat)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = 'banderas'; m.layers.mask = VE | S0; /* sin sombra más allá de 70 m */
    }
    const k = this.hoja.usadas++ * V * 3; this.p = this.hoja.pos.subarray(k, k + V * 3); this.n = this.hoja.nor.subarray(k, k + V * 3); this.o = new Float32Array(this.p); this.pin = new Float32Array(this.p);
  }
  /** Normales de su trozo: lo mismo que `computeVertexNormals`, sin reservar memoria ni repasar las demás telas. */
  private normales() {
    const { p, n, W, H } = this; n.fill(0); for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const a = (j * W + i) * 3, b = a + W * 3; cara(p, n, a, b, a + 3); cara(p, n, b, b + 3, a + 3); }
    for (let k = 0; k < n.length; k += 3) { const x = n[k], y = n[k + 1], z = n[k + 2], l = Math.sqrt(x * x + y * y + z * z) || 1; n[k] = x / l; n[k + 1] = y / l; n[k + 2] = z / l; }
  }
  /** Recién colocada: hay que mandarla una vez aunque esté lejos. */ private nueva = true;
  place(s: number, at: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3) { this.nueva = true; this.s = s; this.at.copy(at); for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) { const k = (j * this.W + i) * 3, a = (i - (this.W - 1) / 2) * this.rest[0], b = -j * this.rest[1]; for (let c = 0; c < 3; c++) this.p[k + c] = this.o[k + c] = this.pin[k + c] = at.getComponent(c) + right.getComponent(c) * a + up.getComponent(c) * b; } }
  step(dt: number, t: number, wind: THREE.Vector3, up: THREE.Vector3, wake: THREE.Vector3, wv: THREE.Vector3, g = 7) {
    // lejos de la nave se queda quieta: allí no se nota, y cada tela cuesta su simulación y dos envíos a la gráfica por fotograma
    if (!this.nueva && this.at.distanceToSquared(wake) > 220 * 220) return; this.nueva = false;
    const { p, o, W, H } = this, d2 = dt * dt, nx = Math.sin(t * 2.1 + this.s) * 0.5 + Math.sin(t * 5.3 + this.s * 2) * 0.3 + 0.8;
    for (let i = W * 3; i < p.length; i += 3) { const k = i / 3, rx = p[i] - wake.x, ry = p[i + 1] - wake.y, rz = p[i + 2] - wake.z, r2 = rx * rx + ry * ry + rz * rz, f = r2 < 260 ? (1 - r2 / 260) * 2.2 : 0, row = (k / W) | 0, fl = Math.sin(t * 7.5 - row * 0.75 + (k % W) * 0.25 + this.s) * (4 + row * 1.6), tb = Math.sin(t * 7 + k * 0.7) * 3; const ax = wind.x * nx - fl * 0.6 + tb * 0.4 - up.x * g + wv.x * f, ay = wind.y * nx - up.y * g + wv.y * f, az = wind.z * nx + fl * 1.2 + tb * 0.4 - up.z * g + wv.z * f; const x = p[i], y = p[i + 1], z = p[i + 2]; p[i] += (x - o[i]) * 0.985 + ax * d2; p[i + 1] += (y - o[i + 1]) * 0.985 + ay * d2; p[i + 2] += (z - o[i + 2]) * 0.985 + az * d2; o[i] = x; o[i + 1] = y; o[i + 2] = z; }
    const con = (a: number, b: number, L: number) => { const i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], l = Math.sqrt(x * x + y * y + z * z) || 1, d = ((l - L) / l) * 0.5; const wa = a < W ? 0 : b < W ? 2 : 1, wb = b < W ? 0 : a < W ? 2 : 1; p[i] += x * d * wa; p[i + 1] += y * d * wa; p[i + 2] += z * d * wa; p[j] -= x * d * wb; p[j + 1] -= y * d * wb; p[j + 2] -= z * d * wb; };
    for (let it = 0; it < 5; it++) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * W + i; if (i < W - 1) con(a, a + 1, this.rest[0]); if (j < H - 1) con(a, a + W, this.rest[1]); }
    this.normales(); const A = this.hoja.g.attributes; (A.position as THREE.BufferAttribute).needsUpdate = (A.normal as THREE.BufferAttribute).needsUpdate = true;
  }
}
/** Suma a sus tres vértices la normal de un triángulo. */
const cara = (p: Float32Array, n: Float32Array, a: number, b: number, c: number) => { const ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2], vx = p[a] - p[b], vy = p[a + 1] - p[b + 1], vz = p[a + 2] - p[b + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z; };

/** Escombros con rebote: choques, cristales y derrumbes, y chapas, tubos y turbinas de verdad cuando revienta un vehículo. */
export class Debris {
  N = 340; ims: THREE.InstancedMesh[] = []; g = new THREE.Group(); p: THREE.Vector3[] = []; v: THREE.Vector3[] = []; q: THREE.Quaternion[] = []; w: THREE.Vector3[] = []; sc: number[] = []; life: number[] = []; hot: number[] = []; kind: number[] = []; h = 0; M = new THREE.Matrix4(); S = v3(); dq = new THREE.Quaternion(); P?: Particles;
  constructor(mat: THREE.Material, scrap: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = []) {
    const g = new THREE.IcosahedronGeometry(0.5, 0), p = g.attributes.position; const r = mulberry(4), m = new Map<string, number[]>(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((a) => a.toFixed(2)).join(); let s = m.get(k); if (!s) m.set(k, (s = [r() * 0.7 + 0.5, r() * 0.5 + 0.3, r() * 0.7 + 0.6])); p.setXYZ(i, p.getX(i) * s[0], p.getY(i) * s[1], p.getZ(i) * s[2]); } g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 4).fill(0.8), 4));
    for (const x of [{ geo: g as THREE.BufferGeometry, mat }, ...scrap]) { const im = new THREE.InstancedMesh(x.geo, x.mat, this.N); im.frustumCulled = false; im.castShadow = true; im.count = 1; im.visible = false; im.setMatrixAt(0, this.M.makeScale(0, 0, 0)); this.ims.push(im); this.g.add(im); }
    for (let i = 0; i < this.N; i++) { this.p.push(v3()); this.v.push(v3()); this.q.push(new THREE.Quaternion()); this.w.push(v3()); this.sc.push(0); this.life.push(0); this.hot.push(0); this.kind.push(0); } this.M.makeScale(0, 0, 0); for (const im of this.ims) im.setMatrixAt(0, this.M);
  }
  burst(at: THREE.Vector3, vel: THREE.Vector3, n: number, spread: number, size: number, box = 0.5, scrap = false, hot = scrap) { for (let k = 0; k < n; k++) { const i = this.h; this.h = (this.h + 1) % this.N; const r = () => Math.random() * 2 - 1, real = scrap && this.ims.length > 1; this.p[i].set(at.x + r() * box, at.y + r() * box * 0.4, at.z + r() * box); this.v[i].set(vel.x + r() * spread, vel.y + Math.random() * spread, vel.z + r() * spread); this.w[i].set(r() * 11, r() * 11, r() * 11); this.q[i].set(r(), r(), r(), 1).normalize(); this.kind[i] = real ? 1 + Math.floor(Math.random() * (this.ims.length - 1)) : 0; this.sc[i] = size * (0.4 + Math.random() * Math.random() * 1.4) * (real ? 1.1 : 1); this.hot[i] = hot && k % 2 === 0 ? 0.7 + Math.random() * 0.5 : 0; this.life[i] = 3.5; } }
  private n: number[] = []; private vt = v3();
  update(dt: number, up: THREE.Vector3, g: number, pp: THREE.Vector3, on: boolean) {
    const n = this.n; n.length = this.ims.length; n.fill(0); let tr = 0; for (let i = 0; i < this.N; i++) { if (this.life[i] <= 0) continue; this.life[i] -= dt; const v = this.v[i], p = this.p[i]; v.addScaledVector(up, -g * dt); p.addScaledVector(v, dt); if (on) { const h = this.S.subVectors(p, pp).dot(up); if (h < 0.2 * this.sc[i] && h > -1.5) { const vn = v.dot(up); if (vn < 0) { v.addScaledVector(up, -vn * 1.4).multiplyScalar(0.7); this.w[i].multiplyScalar(0.6); } } }
      if (this.hot[i] > 0) { this.hot[i] -= dt * 0.8; if (tr++ < 13) { this.P?.emit({ p, n: 70 * dt * 6, v: this.vt.copy(v).multiplyScalar(0.55), vel: 1.4, spread: 0.12, color: SOOT, alpha: 0.42, size: 0.5, life: 0.9, drag: 1.5 }); this.P?.emit({ p, n: 90 * dt * 6 * this.hot[i], v: this.vt.copy(v).multiplyScalar(0.7), vel: 1, spread: 0.1, color: EMBER, size: 0.36, life: 0.34, drag: 1 }); } }
      const w = this.w[i], a = w.length(); if (a > 0.01) this.q[i].premultiply(this.dq.setFromAxisAngle(this.S.copy(w).divideScalar(a), a * dt)); const s = this.sc[i] * Math.min(1, this.life[i] * 2), k = this.kind[i]; this.M.compose(p, this.q[i], this.S.set(s, s, s)); this.ims[k].setMatrixAt(n[k]++, this.M); }
    // sin trozos no se dibuja ni se manda nada a la gráfica: antes, cinco mallas y 100 KB por fotograma aunque no hubiera ninguno
    for (let k = 0; k < n.length; k++) { const im = this.ims[k]!, c = n[k]!; im.visible = c > 0; if (!c) continue; im.count = c; im.instanceMatrix.needsUpdate = true; }
  }
}
const SOOT = new THREE.Color(0.05, 0.045, 0.04), EMBER = new THREE.Color(10, 3.4, 0.6);

/** Marca de aterrizaje y anillo que se cierra hacia lo alto del botecito. */
export class Marker {
  mesh: THREE.Mesh; q = uniform(0); on = uniform(0); air = uniform(0); col = uniform(new THREE.Color());
  constructor() { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.fog = false; const p: V = uv().sub(0.5).mul(2), r = length(vec2(p.x, p.y)), sh = smoothstep(1, 0.15, length(vec2(p.x.mul(1.5), p.y.mul(1.25)))), R = mix(float(0.92), float(0.34), this.q), ring = smoothstep(0.022, 0.006, abs(r.sub(R))).mul(this.on), tgt = smoothstep(0.014, 0.004, abs(r.sub(0.32))).mul(this.on).mul(0.6), cr = smoothstep(0.02, 0.008, abs(p.x)).mul(step(0.8, abs(p.y))).mul(step(r, 1)).add(smoothstep(0.02, 0.008, abs(p.y)).mul(step(0.8, abs(p.x))).mul(step(r, 1))).mul(this.air).mul(0.7), glow = ring.add(tgt).add(cr); m.colorNode = vec4(mix(this.col, vec3(1), smoothstep(0.8, 1, this.q)).mul(glow.mul(mix(float(0.9), float(1.8), this.q))), max(glow, sh.mul(0.5)).clamp(0, 1)); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2), m); this.mesh.renderOrder = 3; }
}

/** Holograma de instrumentos junto a la nave: velocidad, combustible, escudo y cadena. */
export class Holo {
  g = new THREE.Group(); cv = new OffscreenCanvas(1024, 384); cx = this.cv.getContext('2d') as OffscreenCanvasRenderingContext2D; tx = new THREE.CanvasTexture(this.cv as any); last = ''; fade = uniform(1); private T = 0;
  constructor() { this.tx.colorSpace = THREE.SRGBColorSpace; this.tx.anisotropy = 8; const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }); m.fog = false; const t: V = texture(this.tx, uv()), scan = sin(uv().y.mul(420).add(time.mul(6))).mul(0.06).add(0.94); m.colorNode = vec4(t.rgb.mul(1.25).mul(scan).mul(this.fade), t.a.mul(this.fade)); const geo = new THREE.PlaneGeometry(8.8, 3.3, 24, 1), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.pow(Math.abs(p.getX(i)) / 4.4, 2) * 1.2); const me = new THREE.Mesh(geo, m); me.frustumCulled = false; this.g.add(me); }
  draw(st: State, line: string, dt: number, blink: boolean) {
    this.T += dt; if (this.T < 1 / 30) return; this.T = 0; const c = this.cx, W = 1024, H = 384; const sp = Math.round(st.v * 6), key = [sp, st.fuel.toFixed(1), Math.floor(st.shield / 25), st.chain, st.thr.toFixed(0), st.turbo, blink, getLang()].join(); if (key === this.last) return; this.last = key; c.clearRect(0, 0, W, H); const F = '"Bahnschrift","Segoe UI Variable Display","Segoe UI",sans-serif', bone = '#f4ece0';
    // izquierda: velocidad con arco de acelerador; derecha: depósito
    const arc = (x: number, f: number, col: string, dir: number, mark?: number) => { const gr = c.createRadialGradient(x, 200, 20, x, 200, 150); gr.addColorStop(0, 'rgba(6,14,18,.72)'); gr.addColorStop(0.7, 'rgba(6,14,18,.45)'); gr.addColorStop(1, 'rgba(6,14,18,0)'); c.fillStyle = gr; c.fillRect(x - 160, 40, 320, 320); const r = 128, a0 = dir > 0 ? Math.PI * 0.72 : Math.PI * 0.28, sw = Math.PI * 0.92 * dir; c.lineWidth = 9; c.lineCap = 'butt'; c.strokeStyle = 'rgba(244,236,224,.16)'; c.beginPath(); c.arc(x, 190, r, a0, a0 + sw, dir < 0); c.stroke(); c.strokeStyle = col; c.beginPath(); c.arc(x, 190, r, a0, a0 + sw * Math.max(0.001, Math.min(1, f)), dir < 0); c.stroke(); c.lineWidth = 2; c.strokeStyle = 'rgba(244,236,224,.5)'; for (let i = 0; i <= 20; i++) { const a = a0 + (sw * i) / 20, r1 = i % 5 ? 140 : 136, r2 = i % 5 ? 146 : 152; c.beginPath(); c.moveTo(x + Math.cos(a) * r1, 190 + Math.sin(a) * r1); c.lineTo(x + Math.cos(a) * r2, 190 + Math.sin(a) * r2); c.stroke(); } if (mark !== undefined) { const a = a0 + sw * mark; c.lineWidth = 5; c.strokeStyle = bone; c.beginPath(); c.moveTo(x + Math.cos(a) * 112, 190 + Math.sin(a) * 112); c.lineTo(x + Math.cos(a) * 146, 190 + Math.sin(a) * 146); c.stroke(); } };
    const low = st.fuel < 18; arc(170, st.v / 100, st.v > 84 ? '#ffffff' : line, 1, st.thr / 100); arc(W - 170, st.fuel / 100, low && blink ? '#ff3b24' : line, -1);
    c.fillStyle = bone; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 92px ${F}`; c.fillText(String(sp), 176, 186); c.fillStyle = low && blink ? '#ff3b24' : bone; c.fillText(String(Math.ceil(st.fuel)), W - 176, 186); c.font = `400 24px ${F}`; c.fillStyle = 'rgba(244,236,224,.75)'; c.fillText(L.holo.speed, 176, 246); c.fillText(st.turbo ? L.holo.turbo : L.holo.fuel, W - 176, 246);
    for (let i = 0; i < 4; i++) { c.fillStyle = st.shield >= (i + 1) * 25 ? line : 'rgba(244,236,224,.14)'; const x = W / 2 - 100 + i * 52; c.beginPath(); c.moveTo(x + 8, 350); c.lineTo(x + 44, 350); c.lineTo(x + 36, 364); c.lineTo(x, 364); c.fill(); }
    if (st.chain > 0) { c.fillStyle = bone; c.font = `700 ${96 + Math.min(40, st.chain * 8)}px ${F}`; c.fillText('×' + st.chain, W / 2, 80); } this.tx.needsUpdate = true;
  }
}

/** El halo de las celdas, siempre de lo nuestro: con el acento del mundo, en la Garganta salían rojas como el enemigo. */
const CELDA = 0x54f0ff;
/** Celdas de combustible y hélices. */
export class Props {
  g = new THREE.Group(); cells: { o: THREE.Object3D; id: number; s: number; up: THREE.Vector3; y: THREE.Vector3 }[] = []; blades: { o: THREE.Object3D; b: Blade; s: number }[] = []; private halo: THREE.MeshBasicNodeMaterial;
  constructor(lv: Level, cu: Curve, assets: Assets, look: WorldLook, mats: Materials) {
    const o = new Float64Array(12); this.halo = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); this.halo.fog = false; this.halo.colorNode = vec4(uniform(new THREE.Color(CELDA)).mul(pow(max(dot(normalView, positionViewDirection), 0), 3).mul(sin(time.mul(4)).mul(0.15).add(0.55))), 1);
    const sph = new THREE.SphereGeometry(1.7, 20, 14);
    for (const c of lv.cells) { const m = assets.mesh('cell', look); const g = new THREE.Group(); if (m) { m.scale.setScalar(1.25); g.add(m); } g.add(new THREE.Mesh(sph, this.halo)); cu.at(c.s, c.x, c.y, o, true); g.position.set(o[0], o[1], o[2]); this.cells.push({ o: g, id: c.id, s: c.s, up: new THREE.Vector3(o[6], o[7], o[8]), y: g.position.clone() }); this.g.add(g); }
    for (const b of lv.blades) { if (b.propio) continue; cu.at(b.s, b.x, b.y, o, true); const f = new THREE.Group(); f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(o[3], o[4], o[5]), new THREE.Vector3(o[6], o[7], o[8]), new THREE.Vector3(-o[9], -o[10], -o[11]))); f.position.set(o[0], o[1], o[2]); const r = new THREE.Group(); for (let k = 0; k < b.n; k++) { const h = new THREE.Group(); h.rotation.z = (k * Math.PI * 2) / b.n - Math.PI / 2; const m = assets.mesh('propeller_blade', look, 0xffc8a8); if (m) { m.scale.set((b.w * 2) / 2.4, b.r1 / 11, 1); h.add(m); } r.add(h); } const hub = assets.mesh('propeller_hub', look); if (hub) r.add(hub); const ring = assets.mesh('propeller_ring', look); if (ring) { ring.scale.set((b.r1 + 1) / 12, (b.r1 + 1) / 12, 1); f.add(ring); } f.add(r); this.blades.push({ o: r, b, s: b.s }); this.g.add(f); } void mats;
  }
  update(st: State, bpm: number, t: number) { for (const c of this.cells) { const near = c.s > st.s - 40 && c.s < st.s + 700, got = st.cells.includes(c.id); c.o.visible = near && !got; if (c.o.visible) { c.o.rotation.y = t * 1.6; c.o.position.copy(c.y).addScaledVector(c.up, Math.sin(t * 2.4 + c.id) * 0.18); } } for (const b of this.blades) { b.o.parent!.visible = b.s > st.s - 60 && b.s < st.s + 900 && !st.rotos?.includes(-1 - b.b.id); if (b.o.parent!.visible) b.o.rotation.z = bladeAngle(b.b, t, bpm); } }
}
