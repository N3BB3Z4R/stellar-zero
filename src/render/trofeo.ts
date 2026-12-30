// El arma del caudillo vencido, colgada de la cola de la nave. Solo adorno: lee el estado y se balancea. Todo se crea al cargar el mapa: una malla para la que se lleva y otra para la que se puede ganar en él.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Particles } from '../fx/particles.ts';
import type { Trofeos } from '../run/trofeos.ts';
import type { State } from '../sim/types.ts';
import { suelda } from './assets.ts';
import { glb } from './glb.ts';
import { insiste } from './hilo.ts';
import { type Materials, slotCode } from './materials.ts';
import { shipMask } from './pipeline.ts';
import type { ShipView } from './ship.ts';
import type { WorldLook } from './worlds.ts';
const { Fn, abs, attribute, clamp, dot, float, int, max, mix, mx_noise_float, normalView, normalWorld, normalize, positionGeometry, positionViewDirection, pow, smoothstep, step, uniform, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3;
/** Pintura de cada tribu; la misma del caudillo, algo más viva para que se lea de lejos. */
const PINTA = [0xc01c36, 0xe04820, 0xe09a1c, 0xd42c1c, 0xb02a20, 0xd8ac14, 0xb82020, 0xd63c14, 0xc84a1c, 0xe8a814, 0xc41c18, 0x5c8a28, 0xe0b040, 0xc8281e];
/** Lado mayor en metros (el modelo mide 2) y de qué eslabón de la cola cuelga. */
const TAM = 0.95, ESLABON = 'sw_tail_3', PUNTA = new THREE.Vector3(0, -0.02, 0.36);
/** Segundos que tarda en engancharse desde que llega a la nave, y vueltas que da. */
export const VUELA = 1.15; const VUELTAS = 2;
const INV = new THREE.Matrix4(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), H = new THREE.Vector3(), A = new THREE.Vector3(), W = new THREE.Vector3(), VEL = new THREE.Vector3(), CHISPA = new THREE.Color(9, 5, 1.6), CIAN = new THREE.Color(2.2, 7, 10);

let G: Promise<Map<number, THREE.BufferGeometry>> | null = null;
/** Las geometrías, por mundo. El que aún no tiene modelo no está en la lista, y no pasa nada. */
const geos = () => (G ??= insiste(() => glb('trofeos')).then((g) => {
  const r = new Map<number, THREE.BufferGeometry>(); g.scene.updateMatrixWorld(true);
  for (const o of g.scene.children) {
    const n = +(/^trofeo_(\d+)$/.exec(o.name)?.[1] ?? -1), gs: THREE.BufferGeometry[] = [], tinta = new THREE.Color(PINTA[n] ?? 0xc83020); if (n < 0) continue;
    o.traverse((q: any) => {
      if (!q.isMesh) return; const s = q.geometry.clone().applyMatrix4(q.matrixWorld).toNonIndexed() as THREE.BufferGeometry, c = s.attributes.color, m = s.attributes.position!.count, sup = q.material.name.replace(/\.\d+$/, ''), cod = slotCode(sup), col = new Float32Array(m * 4), slot = new Float32Array(m * 4), pin = new Float32Array(m * 4), pinta = sup === 'metal_painted' || sup === 'fabric' || sup === 'coral';
      for (let i = 0; i < m; i++) { col.set([c ? c.getX(i) : 1, c ? c.getY(i) : 0, c ? c.getZ(i) : 0.5, 1], i * 4); slot.set(cod, i * 4); pin.set(pinta ? [tinta.r, tinta.g, tinta.b, 1] : [1, 1, 1, 0], i * 4); }
      const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.BufferAttribute(new Float32Array(s.attributes.position!.array), 3)); f.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(s.attributes.normal!.array), 3)); f.setAttribute('color', new THREE.BufferAttribute(col, 4)); f.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(m * 2), 2)); f.setAttribute('aSlot', new THREE.BufferAttribute(slot, 4)); f.setAttribute('aPinta', new THREE.BufferAttribute(pin, 4)); gs.push(f);
    });
    if (gs.length) r.set(n, suelda(mergeGeometries(gs)!));
  }
  return r;
}).catch((e) => { console.info('sin trofeos:', e?.message ?? e); G = null; return new Map(); }));

export class Trofeo {
  /** La que se lleva y la que está por ganar. */ private puesto: THREE.Mesh | null = null; private nuevo: THREE.Mesh | null = null; private de = new Map<number, THREE.BufferGeometry>();
  /** Al rojo blanco recién soldada, de 0 a 1. */ private uSolda = uniform(0); private ship: ShipView;
  /** Hacia dónde cuelga, visto desde la nave, y su velocidad; lo que gira sobre sí. */ private d = new THREE.Vector3(0, -0.5, 0.86); private v = new THREE.Vector3(); private g = { x: 0, v: 0 }; private ay = 0; private ax = 0; private az = 0; private lv = { v: 0, x: 0, y: 0 };
  /** Segundos de vuelo; -1, sin nada volando. */ private t = -1; private alLlegar: (() => void) | null = null; /** gravedad del mapa */ private pesa = 38; private roza = 0; private resto = 0;
  constructor(ship: ShipView) { this.ship = ship; }

  /** Al cargar un mapa. `t`, la vitrina; `gana`, el que se puede ganar en él. Sin nada que enseñar no se crea nada; con algo en la vitrina, la malla queda lista aunque ahora no se lleve ninguno. */
  async monta(mats: Materials, look: WorldLook, t: Trofeos, gana: number | null, g: number): Promise<void> {
    const lleva = t.lleva ?? t.tengo[0] ?? null; this.pesa = g; this.quita(); if (lleva === null && gana === null) return; this.de = await geos(); this.quita(); if (!this.de.size) return; const mat = this.piel(mats, look), malla = (n: number) => { const g = this.de.get(n); if (!g) return null; const m = new THREE.Mesh(g, mat); m.name = 'trofeo'; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.visible = false; this.ship.root.add(m); return m; };
    if (lleva !== null) this.puesto = malla(lleva); if (gana !== null) this.nuevo = malla(gana); if (this.puesto) this.puesto.visible = t.lleva !== null; this.asienta();
  }
  /** Cambiarlo desde el selector, con el mapa ya montado. */
  pon(n: number | null) { const g = n === null ? undefined : this.de.get(n); if (!this.puesto) return; if (g) this.puesto.geometry = g; this.puesto.visible = !!g; }
  private quita() { this.puesto?.removeFromParent(); this.nuevo?.removeFromParent(); this.puesto = this.nuevo = null; this.t = -1; this.alLlegar = null; this.uSolda.value = 0; }
  /** Salida o reaparición: lo que venga volando se engancha sin más. */
  reset() { if (this.t >= 0) this.engancha(false); this.uSolda.value = 0; this.asienta(); }
  private asienta() { this.d.set(0, -0.5, 0.86).normalize(); this.v.set(0, 0, 0); this.g.x = this.g.v = 0; this.lv.v = -1; }
  /** Ha caído el caudillo: el arma llega a la nave, da dos vueltas y se engancha. Sin modelo, el aviso sale igual. */
  vuela(alLlegar: () => void) { if (!this.nuevo) return alLlegar(); if (this.t >= 0) return; this.alLlegar = alLlegar; this.t = 0; }
  private engancha(golpe: boolean) {
    const f = this.alLlegar; this.t = -1; this.alLlegar = null; if (this.puesto) this.puesto.visible = false; const viejo = this.puesto; this.puesto = this.nuevo; this.nuevo = viejo; if (this.puesto) this.puesto.visible = true;
    if (golpe) { this.uSolda.value = 1; this.v.set(1.2, -9, 5); this.g.v = 9; this.ship.sv -= 2.2; for (const s of this.ship.swings) if (/tail/.test(s.o.name)) { s.vx -= 3; s.vy += (Math.random() - 0.5) * 3; } } f?.();
  }

  /** El péndulo: pesa, el aire lo echa atrás y la nave lo zarandea. Posiciones respecto a la nave. */
  mueve(st: State, k: number) {
    const g = this.pesa;
    if (k <= 0 || !this.puesto && !this.nuevo) return; this.uSolda.value *= Math.exp(-3.4 * k); const L = this.lv; if (L.v < 0) { L.v = st.v; L.x = st.vx; L.y = st.vy; }
    const C = THREE.MathUtils.clamp, s = 1 - Math.exp(-18 * k); this.ax += (C((st.vx - L.x) / k, -160, 160) - this.ax) * s; this.ay += (C((st.vy - L.y) / k, -110, 160) - this.ay) * s; this.az += (C((st.v - L.v) / k, -60, 60) - this.az) * s; L.v = st.v; L.x = st.vx; L.y = st.vy;
    if (this.t >= 0 && (this.t += k) >= VUELA) this.engancha(true);
    const T = performance.now() / 1000, vib = Math.min(1, st.v / 110), l = TAM * 1.1, n = 3, h = k / n;
    for (let i = 0; i < n; i++) {
      const aire = 14 + st.v * 0.5 + (Math.sin(T * 19) + Math.sin(T * 31)) * 5 * vib; W.set(-this.ax * 0.55 + (Math.sin(T * 7.3) + Math.sin(T * 12.1)) * 7 * vib, -(g + this.ay) * 1.1, aire - this.az * 0.8);
      this.v.addScaledVector(W, h / l); this.v.multiplyScalar(Math.exp(-3.1 * h)); this.d.addScaledVector(this.v, h); // en radianes: brazo de largo 1
      if (this.d.z < 0.25) { this.d.z = 0.25; this.v.z = Math.max(0, this.v.z); } // nunca contra la nave ni por delante de la cola
      this.d.normalize(); this.v.addScaledVector(this.d, -this.v.dot(this.d));
    }
    const gi = this.g; gi.v += (-60 * gi.x - 4.2 * gi.v + (st.vx * 0.25 + Math.sin(T * 9) * 6 * vib)) * k; gi.x = C(gi.x + gi.v * k, -1.4, 1.4);
    // roza la pista: no la atraviesa, bota y suelta chispas
    this.roza = 0; const bajo = H.y + this.d.y * TAM; if (st.mode === 0 && bajo < 0.1 && this.puesto?.visible) { const y = C((0.1 - H.y) / TAM, -1, 1); this.roza = 1; this.d.y = y; const r = Math.sqrt(Math.max(1e-6, 1 - y * y)) / (Math.hypot(this.d.x, this.d.z) || 1); this.d.x *= r; this.d.z *= r; if (this.v.y < 0) this.v.y *= -0.35; this.v.x += (Math.random() - 0.5) * vib * 2.5; }
  }
  /** Con la nave ya en su sitio: del eslabón a la malla. */
  sync() {
    const e = this.ship.nodes[ESLABON]; if (!e || (!this.puesto && !this.nuevo)) return; INV.copy(this.ship.root.matrixWorld).invert(); H.copy(PUNTA).applyMatrix4(e.matrixWorld).applyMatrix4(INV);
    if (this.puesto?.visible) { this.orienta(this.d, this.g.x); this.puesto.position.copy(H); this.puesto.quaternion.copy(Q); this.puesto.scale.setScalar(TAM / 2); this.puesto.updateMatrixWorld(true); }
    const m = this.nuevo; if (!m) return; m.visible = this.t >= 0; if (!m.visible) return;
    // vuelo: sale de encima de la nave, se abre en dos vueltas y entra de golpe en el enganche
    const u = Math.min(1, this.t / VUELA), a = u * VUELTAS * Math.PI * 2, r = Math.sin(Math.min(1, u * 1.25) * Math.PI) * 1.9 + (1 - u) * 0.3, e2 = u * u * (3 - 2 * u); A.set(0, 1.6, 0).lerp(H, e2); m.position.set(A.x + Math.sin(a) * r, A.y + Math.abs(Math.cos(a)) * r * 0.75, A.z);
    this.orienta(W.set(Math.sin(a + 1.6), Math.cos(a + 1.6), 0.7 * u).lerp(this.d, u ** 6).normalize(), (1 - u) * 9); m.quaternion.copy(Q); m.scale.setScalar((TAM / 2) * (1.5 - 0.5 * e2)); m.updateMatrixWorld(true);
  }
  /** Deja en Q el giro que pone su -Y hacia `d` con la cara hacia quien mira. */
  private orienta(d: P3, giro: number) { Y.copy(d).negate(); Z.set(0, 0.35, 1).addScaledVector(Y, -(Y.y * 0.35 + Y.z)); if (Z.lengthSq() < 1e-4) Z.set(0, 1, 0); Z.normalize(); X.crossVectors(Y, Z); Q.setFromRotationMatrix(M.makeBasis(X, Y, Z)).multiply(QG.setFromAxisAngle(EJE, giro)); }

  /** Chispas: las del roce y la estela del vuelo. */
  chispas(P: Particles, dt: number, run: P3, U: P3) {
    if (this.t >= 0 && this.nuevo) { this.resto += 420 * dt; const n = Math.floor(this.resto); this.resto -= n; if (n) { this.nuevo.getWorldPosition(W); P.emit({ p: W, n, v: VEL.copy(run).multiplyScalar(0.96), vel: 2, spread: 0.3, color: CIAN, size: 0.05, life: 0.4, drag: 1, stretch: 0.02 }); } return; }
    if (!this.roza || !this.puesto?.visible) return; const v = run.length(); if (v < 25) return; this.resto += (30 + v * 2) * dt * (0.4 + Math.random() * 1.2); const n = Math.floor(this.resto); this.resto -= n; if (!n) return;
    W.copy(this.d).multiplyScalar(TAM).applyQuaternion(this.ship.root.quaternion).add(A.copy(H).applyMatrix4(this.ship.root.matrixWorld)); P.emit({ p: W, n, v: VEL.copy(run).multiplyScalar(0.72).addScaledVector(U, 3), vel: 3.2, spread: 0.08, color: CHISPA, size: 0.03, life: 0.4, grav: 20, drag: 0.6, stretch: 0.03 });
  }
  /** Dónde está el enganche, en el mundo. */
  sitio(o = new THREE.Vector3()) { return o.copy(H).applyMatrix4(this.ship.root.matrixWorld); }

  /** Una piel para todos: chapa vieja con la pintura de su tribu, y la luz de relleno de la nave para que se lea en sombra. */
  private piel(mats: Materials, look: WorldLook): THREE.Material {
    const key = 'trofeo|' + look.name, hit = mats.cache.get(key); if (hit) return hit; const m = new THREE.MeshStandardNodeMaterial(); m.name = key; mats.cache.set(key, m); const { ship } = this;
    const vc: V = attribute('color', 'vec4'), sl: V = attribute('aSlot', 'vec4'), pi: V = attribute('aPinta', 'vec4'), is = (k: number): V => step(abs(sl.w.sub(k)), 0.25), lit: V = is(1).add(is(2)).toVar(), gls = is(3), rub = is(4), liso: V = lit.add(gls).add(rub).min(1).toVar(), s = mats.tri(int(sl.x.add(0.5)), { tile: sl.y.mul(0.4), bump: liso.oneMinus() });
    const ao: V = vc.r.toVar(), filo = smoothstep(0.5, 0.95, vc.g).toVar(), fi: V = mx_noise_float(positionGeometry.mul(vec3(7, 9, 7))).toVar(), gr: V = mx_noise_float(positionGeometry.mul(2.3).add(4)).toVar(), lum = dot(s.col, vec3(0.3, 0.55, 0.15)).toVar(), pin: V = pi.w.mul(smoothstep(0.42, 0.28, gr.mul(0.5).add(fi.mul(0.3)).add(filo.mul(0.3)))).toVar();
    let c: V = mix(s.col.mul(vc.b.mul(0.3).add(1.05)), pi.xyz.mul(lum.mul(0.7).add(0.7)), pin), r: V = mix(s.orm.g, float(0.4), pin), me: V = mix(sl.z, float(0.05), pin); const pel = filo.mul(smoothstep(-0.3, 0.2, fi)).mul(0.6), ox = smoothstep(0.32, 0.6, gr.mul(0.7).add(fi.mul(0.35)).add(ao.oneMinus().mul(0.35))).mul(0.75);
    c = mix(c, vec3(0.6, 0.58, 0.55), pel); r = mix(r, float(0.3), pel); me = max(me, pel); c = mix(c, vec3(0.2, 0.07, 0.024), ox); r = mix(r, float(0.88), ox); me = me.mul(ox.oneMinus()); c = mix(c, vec3(0.02), rub); c = c.mul(ao.mul(0.65).add(0.35)); c = mix(c, vec3(0.02), lit); const col: V = c.toVar();
    m.colorNode = Fn(() => { shipMask.assign(1); return col; })(); m.roughnessNode = clamp(r, 0.06, 1); m.metalnessNode = mix(me, float(0.9), gls); m.normalNode = s.nrm; m.aoNode = mix(s.orm.r.mul(ao), float(1), liso);
    const canto = abs(dot(normalize(normalView), positionViewDirection)).oneMinus().max(0), solda = vec3(0.35, 0.85, 1).mul(this.uSolda).mul(pow(canto, 1.5).mul(5).add(smoothstep(0.75, 0, positionGeometry.y.negate()).mul(7)));
    m.emissiveNode = (ship.uCol as V).mul(lit).mul(5).add(solda).add((ship.uEdge as V).mul(pow(canto, 5).mul(0.9))).add((ship.uFill as V).mul(col).mul(ao.mul(0.6).add(0.4)).mul(normalWorld.y.mul(0.3).add(0.8)).mul(lit.oneMinus())); return m;
  }
}
const EJE = new THREE.Vector3(0, 1, 0), QG = new THREE.Quaternion();
