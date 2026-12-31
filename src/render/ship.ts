import * as THREE from 'three/webgpu';
import { glb as carga } from './glb.ts'; import { shared } from './shared.ts'; import { MOVIL } from './movil.ts'; import { piezas } from './peso.ts';
import * as TSL from 'three/tsl';
import { shipMask } from './pipeline.ts';
import type { State } from '../sim/types.ts';
import { type Materials, nave, slotCode } from './materials.ts';
import { Casco, HERIDAS } from './casco.ts';
import { hornea } from './horno.ts';
import { PLACA, Piezas } from './piezas.ts';
import { Placas } from './placas.ts';
import { Plume } from './plume.ts';
import type { Particles } from '../fx/particles.ts';
import type { WorldLook } from './worlds.ts'; import { aligera } from './ligeras.ts';
import { Trofeo } from './trofeo.ts';
import { insiste } from './hilo.ts'; import { Atlas } from './atlas.ts';
import { blando, Colchon, muelle, pesa } from './soltura.ts';
const { clamp, floor, fract, length, step, varying, Fn, int, normalGeometry, normalLocal, positionGeometry, positionPrevious, storage, attribute, dot, cameraPosition, float, mix, mx_noise_float, normalView, positionLocal, positionViewDirection, positionWorld, pow, sin, smoothstep, time, uniform, uv, vec2, vec3, vec4, abs, normalize, max } = TSL as any;
type V = any;
interface Swing { o: THREE.Object3D; q0: THREE.Quaternion; ax: number; ay: number; vx: number; vy: number; k: number; c: number; gx: number; gy: number; lim: number }
const WHITE = new THREE.Color(1, 1, 1), E = new THREE.Euler(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(), NA = new THREE.Vector3(), NB = new THREE.Vector3();
const damp = (a: number, b: number, l: number, dt: number) => a + (b - a) * (1 - Math.exp(-l * dt));

/** Nave visible: alas que flexionan, piezas colgantes con inercia, plasma y estela. */
const INV = new THREE.Matrix4(), INV2 = new THREE.Matrix4(), MB = new THREE.Matrix4(), VC = new THREE.Vector3(), VA = new THREE.Vector3(), VB = new THREE.Vector3(), VC2 = new THREE.Vector3(), TONO = new THREE.Color(), HOT = new THREE.Color(), BRASA = new THREE.Color(1, 0.42, 0.1), EX = new THREE.Vector3(1, 0, 0);
/** Suelos que alumbran la panza. */
const SUELOS: Record<string, [number, number, number]> = { impulso: [0.1, 1.6, 1.9], freno: [1.8, 0.16, 0.05], brasa: [2.8, 0.7, 0.08], resonante: [1.5, 1.05, 0.2], iman: [0.9, 0.3, 1.5], escarcha: [0.4, 0.8, 1], cristal: [0.4, 1, 0.9], escudo: [0.35, 0.5, 2.8] };
export class ShipView {
  /** Lo que La Huida le atornilla (src/run/piezas.ts). */ extra: { mueve(st: State, k: number): void; sync(): void; aleja: number } | null = null; /** El arma del último caudillo, colgando de la cola. */ trofeo = new Trofeo(this);
  /** Sitio de una pieza respecto al casco, sin flexión ni giros. */ reposo(o: THREE.Object3D | null) { const m = new THREE.Matrix4(); for (; o && o !== this.model; o = o.parent) m.premultiply(MB.compose(o.position, this.grp.get(o) ?? o.quaternion, o.scale)); return m; }
  root = new THREE.Group(); rig = new THREE.Group(); model!: THREE.Object3D; nodes: Record<string, THREE.Object3D> = {}; swings: Swing[] = []; plume!: Plume; light = new THREE.PointLight(0x9fe8ff, 0, 26, 1.8); under = new THREE.PointLight(0xffffff, 0, 14, 2);
  atlas = new Atlas(); casco = new Casco(); piezas!: Piezas; placas!: Placas; uCol = uniform(new THREE.Color(0.3, 0.8, 1)); trail: Trail;
  private tx = { x: 0, v: 0 }; private ty = { x: 0, v: 0 }; private hb = { x: 0, v: 0 }; private hw = { x: 0, v: 0 }; private hy = { x: 0, v: 0 };
  private hc = { x: 0, v: 0 }; private emp = { x: 0, v: 0 }; private az = 0; bank = 0; pitch = 0; yaw = 0; squash = 0; sv = 0; flex = 0; fv = 0; lastVx = 0; lastVy = 0; lastV = 0; private grp = new Map<THREE.Object3D, THREE.Quaternion>();
  constructor() { this.root.add(this.rig); this.rig.add(this.light, this.under); this.light.position.set(0, 1, 4.5); this.under.position.set(0, -0.2, 1); this.trail = new Trail(); }
  async load(mats: Materials) {
    const glb = (n: string) => insiste(() => carga(n)), pinta = insiste(() => this.atlas.load()), g = await glb('ship'); this.model = g.scene; const crew = await glb('piloto'); crew.scene.traverse((o: any) => { if (o.isMesh) o.userData.pil = 1; }); this.model.add(crew.scene); g.scene.traverse((o: any) => { this.nodes[o.name] = o; }); this.piezas = new Piezas(this.model, this.nodes); this.placas = new Placas(this.model, (await glb('placas')).scene, this.casco.placas.value);
    await pinta; this.dress(mats); this.rig.add(this.model);
    for (const n in this.nodes) { const o = this.nodes[n]; this.grp.set(o, o.quaternion.clone()); if (!n.startsWith('sw_') || (o as any).isMesh && o.parent && o.parent.name === n) continue; const t = /tail/.test(n), b = /ballast/.test(n), c = /cable/.test(n), a = /ant/.test(n), f = /flap/.test(n); this.swings.push({ o, q0: o.quaternion.clone(), ax: 0, ay: 0, vx: 0, vy: 0, k: t ? 70 : b ? 55 : c ? 90 : a ? 260 : f ? 420 : 60, c: t ? 5 : b ? 2.6 : c ? 5 : a ? 5 : f ? 9 : 3, gx: t ? 0.05 : b ? 0.13 : c ? 0.08 : a ? 0.1 : f ? 0.07 : 0.16, gy: t ? 0.075 : b ? 0.16 : c ? 0.1 : a ? 0.12 : f ? 0 : 0.2, lim: f ? 0.35 : t ? 0.4 : 0.95 }); }
    this.plume = new Plume(); this.rig.add(this.plume.mesh);
  }
  private slotOf = new Map<THREE.Mesh, string>();
  dress(mats: Materials, look?: WorldLook) { this.model.traverse((o: any) => { if (!o.isMesh || o.name === 'fused') return; if (!this.slotOf.has(o)) this.slotOf.set(o, o.material.name.replace(/\.\d+$/, '')); if (!o.geometry.attributes.color) o.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count * 4).fill(0.8), 4)); }); this.fuse(); this.fused!.material = this.skin(mats, look); }
  /** Una sola malla y un solo material: cada vértice sabe a qué pieza pertenece, de qué está hecho y qué pintura lleva. (Con diez materiales eran 40 dibujos por fotograma y 6 s de carga en Firefox.) */
  parts: THREE.Mesh[] = []; private pm: THREE.Matrix4[] = []; private pp: THREE.Matrix4[] = []; private seen = false; /** Lluvia sobre la chapa, de 0 a 1. */ uSoak = uniform(0); /** Contraluz del cielo en los cantos: despega la nave del fondo cuando va en sombra. */ uEdge = uniform(new THREE.Color(0, 0, 0)); /** Luz de relleno que respeta la pintura: en sombra la librea se sigue leyendo. */ uFill = uniform(new THREE.Color(0, 0, 0)); private fused?: THREE.Mesh; private pos: V; private sm?: THREE.StorageBufferAttribute; private sp?: THREE.StorageBufferAttribute;
  private fuse() {
    if (this.fused) return;
    this.model.traverse((o: any) => { if (o.isMesh) { this.parts.push(o); this.pm.push(new THREE.Matrix4()); this.pp.push(new THREE.Matrix4()); } }); const mallas = this.parts.slice(), due = new Map<THREE.Object3D, number>(); for (const o of this.piezas.nodos) { due.set(o, this.parts.length); this.parts.push(o as any); this.pm.push(new THREE.Matrix4()); this.pp.push(new THREE.Matrix4()); } // las piezas recortadas son nodos sin malla
    this.model.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(this.model.matrixWorld).invert(), W = new THREE.Matrix4(), bv = new THREE.Vector3();
    // la posición anterior de cada pieza va aparte: así el suavizado temporal sigue a las alas y a lo que cuelga, y el canto sale limpio
    const n0 = this.pm.length, mk = () => new THREE.StorageBufferAttribute(new Float32Array(n0 * 16), 16), arr = storage((this.sm = mk()), 'mat4', n0).toReadOnly(), old = storage((this.sp = mk()), 'mat4', n0).toReadOnly(); /* un solo búfer para las cuatro pasadas */ this.pos = Fn(() => { const ap: V = attribute('aPart', 'vec3'), ix = int(ap.x.add(0.5)), m: V = arr.element(ix), g: V = vec4(positionGeometry.xy.add(ap.yz.mul((this.casco.vida as V).x)), positionGeometry.z, 1).toVar(), p = m.mul(g).xyz.toVar(); normalLocal.assign(m.mul(vec4(normalGeometry, 0)).xyz.normalize()); positionPrevious.assign(old.element(ix).mul(g).xyz); return p; })();
    let n = 0, m = 0; for (const { geometry: g } of mallas) { n += g.attributes.position!.count; m += g.index ? g.index.count : g.attributes.position!.count; }
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 4), A = new Float32Array(n * 3), D = new Float32Array(n * 3), S = new Float32Array(n * 4), M = new Float32Array(n * 4), T = new Float32Array(n * 2).fill(-1) /* sin sitio en el atlas */, I = new Uint32Array(m), K = new THREE.Color(), WI = new THREE.Matrix4(), bn = new THREE.Vector3(), NB = new Float32Array(n * 3), crudo = new Uint8Array(n); let v = 0, k = 0;
    mallas.forEach((o, i) => {
      const g = o.geometry, s = this.slotOf.get(o)!, p = g.attributes.position!, q = g.attributes.normal!, c = g.attributes.color!, [layer, , metal, kind] = slotCode(s) as [number, number, number, number], tint = K.set(s === 'metal_painted' ? 0xd8d2c8 : s === 'metal_plate' ? 0x3c4652 : 0xffffff), cls = (s === 'metal_painted' ? 1 : s === 'metal_plate' ? 2 : s === 'fabric' ? 3 : s === 'rubber' ? 4 : 0) + (o.userData.pil ? 8 : 0), dim = s === 'steel' ? 0.4 : s === 'rubber' ? 0.6 : 0.36, cede = this.piezas.mapa.get(o), pal = g.attributes.palanca, mar = g.attributes.marca, tex = g.attributes.uv; if (tex) for (let j = 0; j < p.count; j++) { T[(v + j) * 2] = tex.getX(j); T[(v + j) * 2 + 1] = tex.getY(j); }
      W.multiplyMatrices(inv, o.matrixWorld); for (let j = 0; j < p.count; j++) { bv.fromBufferAttribute(p as THREE.BufferAttribute, j).applyMatrix4(W); D.set([bv.x, bv.y, bv.z], (v + j) * 3); for (let h = 0; h < 3; h++) { P[(v + j) * 3 + h] = p.getComponent(j, h); N[(v + j) * 3 + h] = q.getComponent(j, h); C[(v + j) * 4 + h] = c.getComponent(j, h); } C[(v + j) * 4 + 3] = dim; S.set([layer, s === 'metal_painted' ? 2.6 : 1.4, metal, kind], (v + j) * 4); M.set([tint.r, tint.g, tint.b, cls], (v + j) * 4); A[(v + j) * 3] = i; bn.fromBufferAttribute(q as THREE.BufferAttribute, j).transformDirection(W).toArray(NB, (v + j) * 3); crudo[v + j] = kind || (o.userData.clase && o.userData.clase !== PLACA) ? 2 : o.userData.pil ? 1 : 0;
        const due2 = cede?.[j]; if (due2) { WI.multiplyMatrices(inv, due2.matrixWorld).invert(); bv.applyMatrix4(WI).toArray(P, (v + j) * 3); bn.fromBufferAttribute(q as THREE.BufferAttribute, j).transformDirection(W).transformDirection(WI).toArray(N, (v + j) * 3); A[(v + j) * 3] = due.get(due2)!; }
        if (pal) { A[(v + j) * 3 + 1] = pal.getX(j); A[(v + j) * 3 + 2] = pal.getY(j); } if (mar) M.set([mar.getX(j), mar.getY(j), mar.getZ(j), o.userData.clase], (v + j) * 4); }
      if (g.index) for (let j = 0; j < g.index.count; j++) I[k++] = v + g.index.getX(j); else for (let j = 0; j < p.count; j++) I[k++] = v + j; v += p.count; o.visible = false;
    });
    const H = hornea({ D, NB, C, I, otros: [P, N, A, S, M, T].map((a) => ({ a, w: a.length / n })) }, (i) => !crudo[i] && T[i * 2]! < 0 && (M[i * 4 + 3] === 1 || M[i * 4 + 3] === 2 || M[i * 4 + 3] === PLACA), (i) => crudo[i] === 2), [hp, hn, ha, hs, hm, ht] = H.otros.map((o) => o.a) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
    for (let i = 0; i < ht.length / 2; i++) if (ht[i * 2]! >= 0) { H.C.fill(1, i * 4, i * 4 + 4); hs[i * 4] = hs[i * 4 + 1] = hs[i * 4 + 2] = 0; if (hm[i * 4 + 3]! < 5 || hm[i * 4 + 3]! >= 8) hm.fill(1, i * 4, i * 4 + 3); } // lo que ya cuenta el atlas no parte vértices
    const g = new THREE.BufferGeometry(), set = (nm: string, a: Float32Array, w: number) => g.setAttribute(nm, new THREE.BufferAttribute(a, w)); set('position', hp, 3); set('normal', hn, 3); set('color', H.C, 4); set('uv', ht, 2); set('aPart', ha, 3); set('aBind', H.D, 3); set('aSlot', hs, 4); set('aMore', hm, 4); g.setIndex(new THREE.BufferAttribute(H.I, 1));
    const f = (this.fused = new THREE.Mesh(g)); f.frustumCulled = false; f.castShadow = f.receiveShadow = true; f.name = 'fused'; this.root.add(f); if (MOVIL) piezas(g, 0.0255, 'aBind', 'aPart'); aligera(f, MOVIL ? 0.06 : 0.034, { pos: 'aBind', parte: 'aPart' });
  }
  /** Chapa, óxido, goma, cristal, ledes, librea y quien pilota, todo en un sombreador. */
  private skin(mats: Materials, look?: WorldLook): THREE.Material {
    const key = 'nave|' + (look?.name ?? ''), hit = mats.cache.get(key); if (hit) return hit; const mat = new THREE.MeshStandardNodeMaterial(); mat.name = key; mats.cache.set(key, mat);
    const vc: V = attribute('color', 'vec4'), sl: V = attribute('aSlot', 'vec4'), mo: V = attribute('aMore', 'vec4'), b: V = varying(attribute('aBind', 'vec3')), is = (k: number): V => step(abs(sl.w.sub(k)), 0.25), pil: V = step(7.5, mo.w).toVar(), cls: V = mo.w.sub(pil.mul(8)).toVar(), lit = is(1).add(is(2)).toVar(), gls = is(3).toVar(), flat: V = lit.add(gls).add(is(4)).min(1).toVar();
    // la pintura viene hecha en el atlas; los forros, los pétalos y lo que no tiene sitio en él salen de acero liso y los viste casco.ts
    const u: V = varying(uv()), at: V = step(0, u.x).toVar(), A = this.atlas.lee(u, at), ao: V = mix(vc.r, A.ao, at).toVar(), moja: V = this.uSoak.mul(pil.oneMinus()).toVar();
    const L = { c: mix(vec3(0.15).mul(vc.b.mul(0.3).add(0.85)), A.c, at).mul(moja.mul(0.3).oneMinus()).toVar(), r: mix(mix(float(0.5), A.r, at), float(0.12), moja.mul(0.75)).toVar(), m: mix(float(0.9), A.m, at).toVar() }, dull = lit.add(gls).min(1);
    // ledes sueltos: cada diodo con su hueco, alguno fundido, y una onda que recorre la tira. Solo lucen la cola, las puntas y el casco: lo demás son pilotos apagados
    const g2 = is(2), q = b.mul(11), id = floor(q), f = abs(fract(q).sub(0.5)), h = fract(sin(dot(id, vec3(12.98, 78.23, 37.7))).mul(43758.5)), d1 = smoothstep(0.5, 0.3, max(f.x.mul(0.6), f.z)), flick = mix(float(1), step(0.55, fract(time.mul(h.mul(3).add(5)))).mul(0.7).add(0.05), step(0.93, h)), run = pow(sin(b.z.mul(2.2).add(abs(b.x).mul(1.6)).sub(time.mul(mix(float(5), float(3), g2)))).mul(0.5).add(0.5), 5), on = max(smoothstep(2.05, 2.3, b.z), max(smoothstep(1.34, 1.42, abs(b.x)), pil)).mul(0.95).add(0.05);
    const led = mix(uniform(new THREE.Color(look?.accent ?? 0x57e0d0)), uniform(new THREE.Color(look?.line ?? 0xff7a59)), g2).mul(d1.mul(flick).mul(run.mul(1.4).add(0.55)).mul(mix(float(7), float(6), g2)).add(0.12)).mul(on).mul(lit);
    const X = this.casco.viste({ b, mo, cls, pela: vc.g.mul(at.oneMinus()), ao, flat, gls, pil, motor: this.uCol, soak: this.uSoak }, L), col = mix(X.c, mix(vec3(0.015, 0.03, 0.04), vec3(0.03).add(d1.mul(0.05)), lit), dull); mat.colorNode = Fn(() => { shipMask.assign(1); return col; })(); mat.roughnessNode = clamp(mix(X.r, mix(float(0.05), float(0.18), lit), dull), 0.05, 1); mat.metalnessNode = mix(X.m, gls.mul(0.9), dull); mat.normalNode = A.n; mat.aoNode = mix(ao, float(1), dull);
    const relleno: V = dot(A.n, vec3(0.32, 0.78, 0.54)).mul(0.62).add(0.38).max(0).toVar(); // de arriba, de lado y desde la cámara: en sombra el relieve se sigue leyendo
    mat.emissiveNode = led.add(X.e).add(this.uEdge.mul(pow(abs(dot(normalize(normalView), positionViewDirection)).oneMinus(), 6).mul(0.7))).add(this.uFill.mul(col).mul(ao).mul(relleno.mul(relleno)).mul(lit.oneMinus())); mat.positionNode = this.pos; return mat;
  }
  /** Tras mover la nave: matriz de cada pieza respecto a la raíz. */
  sync() { INV.copy(this.root.matrixWorld).invert(); this.parts.forEach((o, i) => { this.pp[i]!.copy(this.pm[i]!); this.pm[i]!.multiplyMatrices(INV, o.matrixWorld); if (!this.seen) this.pp[i]!.copy(this.pm[i]!); this.pm[i]!.toArray(this.sm!.array, i * 16); this.pp[i]!.toArray(this.sp!.array, i * 16); }); this.apunta(); if (this.sm) this.sm.needsUpdate = this.sp!.needsUpdate = true; this.seen = true; this.extra?.sync(); this.trofeo.sync(); nave(this.root.visible && this.rig.visible && this.light.intensity > 0 ? this.root.position : null, this.nozzle(-1, NA), this.nozzle(1, NB), this.plume.luz * 0.9, this.uCol.value); }
  /** Lo que se mueve con la carrera: planchas de las alas, iris de las toberas, cañones; y lo que se le pega al casco: polvo, luz de la pista y daño. */
  private fr = 0; private golpe = 0; private roto = 0; private sucio = 0.3; private iris = 0; private reloj = 0; private can = [0, 1].map(() => ({ x: 0, v: 0, f: 0 })); private gunN = -1; private fogon = [false, false];
  private trabaja(st: State, k: number, pu: number, look: WorldLook) {
    const { clamp: C, lerp } = THREE.MathUtils, P = this.plume, u = this.casco, frena = P.frena, t = (this.reloj += k); this.fr = damp(this.fr, frena ? 1 : 0, frena ? 15 : 6, k); this.golpe *= Math.exp(-3.4 * k); this.roto = damp(this.roto, 3 - C(st.shield, 0, 100) * 0.03, 5, k); this.placas.update(st, k, this.root);
    // frenos y alerones: se abren todos al frenar y al aterrizar; al girar, solo los del ala de dentro
    for (const a of this.piezas.aletas) {
      const i = Math.round(a.fuera * 7), suelta = a.lado < 0 ? (i === 1 || i === 2) && this.roto > 0.5 : i === 5 && this.roto > 1.5; let to = this.fr * (0.98 - a.fuera * 0.12) + this.golpe * (0.95 - a.fuera * 0.3) + C((pu * a.lado) / 270, 0, 1) * (0.2 + 0.34 * a.fuera) + (st.mode === 1 ? 0.07 + C(-st.vy * 0.011, 0, 0.26) : 0) + (Math.random() - 0.5) * 0.0008 * st.v;
      if (suelta) to = Math.max(to, 0.5 + 0.12 * i) + (Math.sin(t * 33 + i * 2) * 0.13 + Math.sin(t * 51 + i) * 0.09) * Math.min(1, st.v / 60); const w = 21 - a.fuera * 6; for (let h = 0; h < 2; h++) { a.v += (w * w * (to - a.a) - 0.9 * w * a.v) * k * 0.5; a.a += a.v * k * 0.5; if (a.a < 0) { a.a = 0; a.v *= -0.3; } else if (a.a > 1.25) { a.a = 1.25; a.v = 0; } } a.o.quaternion.copy(a.q).multiply(Q.setFromAxisAngle(EX, -a.a));
    }
    // el iris se cierra para apretar el chorro y se abre con el turbo o al soltar gas
    this.iris = damp(this.iris, 0.008 - 0.036 * P.carga + 0.074 * P.turbo + 0.03 * this.fr, 9, k);
    this.can.forEach((c, i) => { c.v += (-1500 * c.x - 46 * c.v) * k; c.x = C(c.x + c.v * k, -0.02, 0.15); c.f *= Math.exp(-26 * k); const o = this.piezas.canones[i]; if (o) o.position.z = c.x; });
    this.sucio = C(this.sucio + (st.v / 60) * 0.011 * k - this.uSoak.value * 0.3 * k, 0, 0.9);
    u.fuego.value.set(P.carga, P.turbo, P.pop[0], P.pop[1]); u.vida.value.set(this.iris, this.fr, this.roto, this.sucio); u.tiro.value.set(this.can[0]!.f, this.can[1]!.f, 0, 0); const sol = look.sunI > 4 ? 1 : 0.5, cerca = st.mode === 1 ? 0.4 : 1, S = SUELOS[st.surf === 'freno' && look.arq === 'presa' ? 'escarcha' : st.surf]; u.rebote.value.set(look.deckTint).multiplyScalar(1.1 * sol); HOT.set(look.line); u.rebote.value.lerp(HOT, 0.25).multiplyScalar(cerca); if (S && st.mode === 0) { HOT.setRGB(S[0], S[1], S[2]); u.rebote.value.add(HOT); } u.polvo.value.set(look.fogSun).lerp(HOT.setRGB(0.36, 0.3, 0.24), 0.55).multiplyScalar(lerp(0.75, 1, sol));
  }
  /** Punto del casco por donde sale el humo o saltan chispas. */
  herida(i: number, out = new THREE.Vector3()) { const h = HERIDAS[i]!; return this.rig.localToWorld(out.set(h[0], h[1] + 0.06, h[2])); }
  /** Cuenta de disparos de la partida: cada vez que sube, un cañón da su fogonazo y retrocede. */
  tiros(n: number) { if (this.gunN >= 0 && n > this.gunN) { const c = this.can[n % 2]!; c.f = 1; c.v = 7; this.fogon[n % 2] = true; } this.gunN = n; }
  kick(v: number) { this.golpe = Math.max(this.golpe, Math.min(1, v / 20)); this.sv -= v * 0.06; this.fv += v * 0.09; for (const s of this.swings) { s.vx += v * 0.22 * (s.gx * 8) * (Math.random() * 0.5 + 0.75); s.vy += (Math.random() - 0.5) * v * 0.12; } }
  jump(q: number) { this.golpe = 0; this.sv += 1 + q * 1.8; this.fv -= 1 + q * 2; for (const s of this.swings) s.vx -= (2 + q * 3) * s.gx * 8; }
  colchon = new Colchon();
  /** `V`: velocidades y sitio ya interpolados entre dos pasos de la física. Con los de `st`, cada fotograma se come uno, dos o tres pasos y las aceleraciones tiemblan. */
  update(st: State, dt: number, dead: boolean, look: WorldLook, V: { vx: number; vy: number; v: number; s: number; y: number; falta: number }) {
    const k = Math.min(Math.max(dt, 1e-5), 0.033), /* nunca cero: dos fotogramas con la misma hora dejaban sin valor la luz de la nave, y con ella todo el suelo en negro */ ax = (V.vx - this.lastVx) / k, ay = (V.vy - this.lastVy) / k, az = (V.v - this.lastV) / k; this.lastVx = V.vx; this.lastVy = V.vy; this.lastV = V.v;
    // el casco es pesado: se inclina con retraso, se pasa apenas y se asienta
    const spr = (o: { x: number; v: number }, to: number, w: number, z: number) => pesa(o, to, w, z, k), alto = this.colchon.pon(V.s, V.y, st.mode === 0, V.falta, k);
    // se inclina por el empuje, no por la velocidad: vuelca para arrancar, se nivela al deslizar, contrainclina para frenar y se pasa un poco
    this.push += (THREE.MathUtils.clamp(ax, -270, 270) - this.push) * (1 - Math.exp(-8 * k)); const pu = muelle(this.emp, this.push, 14, k);
    this.bank = spr(this.hb, -V.vx * 0.018 - pu * 0.0052 - st.tiltSide * Math.min(1, st.tiltT / 0.15) * 0.4, 6.4, 0.82); const heave = spr(this.hy, -Math.abs(V.vx) * 0.007 - Math.abs(pu) * 0.0016, 7.5, 0.8);
    // el morro sigue la cuesta por la que rueda y, al caer, se levanta un poco antes de apoyarse
    this.az = damp(this.az, az, 10, k); this.pitch = spr(this.hc, (st.mode === 0 ? Math.atan(this.colchon.cuesta.x) : THREE.MathUtils.clamp(V.vy * 0.012, -0.28, 0.24) + (V.falta > 0 && V.falta < 0.3 && V.vy < 0 ? 0.3 * (1 - V.falta / 0.3) * Math.min(1, -V.vy / 25) : 0)) + THREE.MathUtils.clamp(this.az * 0.0016, -0.08, 0.08), 8.5, 0.85); this.yaw = spr(this.hw, -V.vx * 0.012 - pu * 0.0013, 5.4, 0.84);
    this.sv += (-135 * this.squash - 17 * this.sv) * k; this.squash += this.sv * k; this.fv += (-95 * (this.flex - (st.mode === 1 && st.vy < 0 ? 0.13 : st.mode === 2 ? -0.05 : 0)) - 8.5 * this.fv) * k; this.flex += this.fv * k;
    const hover = Math.sin(performance.now() * 0.0019) * 0.06 + Math.sin(performance.now() * 0.0031) * 0.02 + 0.4 + heave; const sube = THREE.MathUtils.clamp(this.squash, -0.28, 0.5) + alto; this.rig.position.y = hover + (sube < 0 ? -blando(-sube, 0.32) : sube); this.rig.rotation.set(this.pitch, this.yaw, this.bank);
    const n = this.nodes, set = (nm: string, x: number, y: number, z: number) => { const o = n[nm]; if (o) o.quaternion.copy(this.grp.get(o)!).multiply(Q.setFromEuler(E.set(x, y, z))); }, fl = THREE.MathUtils.clamp(this.flex, -0.3, 0.4), tw = st.vx * 0.002 + pu * 0.0016;
    set('wingL_in', 0, 0, -fl * 0.6 + tw); set('wingL_out', 0, 0, -fl * 1.1); set('wingR_in', 0, 0, fl * 0.6 + tw); set('wingR_out', 0, 0, fl * 1.1); set('finL', 0, -st.vx * 0.006 - pu * 0.0024, 0); set('finR', 0, -st.vx * 0.006 - pu * 0.0024, 0);
    const bx = THREE.MathUtils.clamp(ax, -260, 260), by = THREE.MathUtils.clamp(ay, -300, 300), bz = THREE.MathUtils.clamp(az, -60, 60), vib = 0.6 + st.v * 0.02;
    for (const s of this.swings) { const nX = (Math.random() - 0.5) * vib * 14 * s.gx, nY = (Math.random() - 0.5) * vib * 10 * s.gy; s.vx += (-s.k * s.ax - s.c * s.vx - (by * s.gx * 1.3 + bz * s.gx * 2.4) + nX) * k; s.vy += (-s.k * s.ay - s.c * s.vy + bx * s.gy * 1.7 - st.vx * s.gy * 2 + nY) * k; s.ax = THREE.MathUtils.clamp(s.ax + s.vx * k, -s.lim, s.lim); s.ay = THREE.MathUtils.clamp(s.ay + s.vy * k, -s.lim, s.lim); s.o.quaternion.copy(s.q0).multiply(Q.setFromEuler(E.set(s.lim === 0.35 ? s.ax - this.fr * 0.85 - this.golpe * 0.6 : s.ax, s.ay * 0.5, s.ay))); }
    // las toberas empujan hacia donde se gira y soplan hacia abajo al saltar
    { const ty = spr(this.ty, THREE.MathUtils.clamp(st.vx * 0.011 + pu * 0.0011, -0.3, 0.3), 16, 0.5), tx = spr(this.tx, st.mode === 1 ? THREE.MathUtils.clamp(st.vy * 0.014, -0.14, 0.26) : THREE.MathUtils.clamp(-az * 0.0012, -0.05, 0.05), 14, 0.5), d = THREE.MathUtils.clamp(pu * 0.0005, -0.12, 0.12); set('nozzleL', tx + d, ty, 0); set('nozzleR', tx - d, ty, 0); }
    this.crew(st, k, by);
    const P = this.plume; P.color.copy(this.uCol.value); P.cola.copy(this.trail.col.value); P.mal[0] = this.roto > 1.2 ? 1 : 0; P.update(k, st, az, pu, !dead); this.trabaja(st, k, pu, look); this.extra?.mueve(st, k); this.trofeo.mueve(st, k);
    this.light.color.copy(P.color).lerp(P.cola, P.turbo * 0.4); this.light.intensity = P.luz * 20 * (look.sunI > 4 ? 0.7 : 1); this.under.color.set(look.accent); this.uEdge.value.set(look.accent).lerp(WHITE, 0.6).multiplyScalar(look.sunI > 4 ? 0.3 : 0.55); this.uFill.value.set(look.accent).lerp(WHITE, 0.88).multiplyScalar(dead ? 0 : look.sunI > 4 ? 0.62 : 1.05); this.under.intensity = dead ? 0 : 3.2;
  }
  /** Miedo de 0 a 1 (la fauce encima) y segundos de puño en alto. */
  fear = 0; cheer = 0; /** Empuje lateral suavizado, en m/s²: lo que de verdad siente el casco. */ push = 0; private look = { t: 1.5, a: 0, b: 0, back: 0 }; private hd = { x: 0, v: 0 }; private hb2 = { x: 0, v: 0 }; private hp = { x: 0, v: 0 }; private ar = { x: 0, v: 0 }; private wt = 0;
  /** Quien pilota: mira a la curva, echa vistazos, se gira por encima del hombro cuando lo tienen encima y levanta el puño. La bufanda va con el viento. */
  private crew(st: State, k: number, by: number) {
    const n = this.nodes, set = (nm: string, x: number, y: number, z: number) => { const o = n[nm]; if (o) o.quaternion.copy(this.grp.get(o)!).multiply(Q.setFromEuler(E.set(x, y, z, 'YXZ'))); }, C = THREE.MathUtils.clamp, L = this.look, spr = (o: { x: number; v: number }, to: number, w: number, z: number) => { for (let h = 0; h < 2; h++) { o.v += (w * w * (to - o.x) - 2 * z * w * o.v) * k * 0.5; o.x += o.v * k * 0.5; } return o.x; };
    if (!n.pil_body) return; L.t -= k; this.cheer = Math.max(0, this.cheer - k);
    if (L.t < 0) { if (L.a !== 0) { L.a = L.b = 0; L.back = 0; L.t = 0.7 + Math.random() * 2.6 * (1.15 - this.fear); } else if (st.mode === 0 && Math.random() < this.fear * 0.95) { const s = Math.random() < 0.5 ? -1 : 1; L.back = s; L.a = s * 1.75; L.b = -0.06; L.t = 0.75 + Math.random() * 0.55; } else { L.a = (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.5); L.b = (Math.random() - 0.6) * 0.3; L.t = 0.4 + Math.random() * 0.5; } }
    if (st.mode !== 0 && L.back) { L.a = L.back = 0; L.t = 0.5; } // en el aire solo existe la caída
    const yaw = spr(this.hd, L.a + (L.back ? 0 : C(-st.vx * 0.035, -0.75, 0.75)), 15, 0.75), turn = spr(this.hb2, L.back * 0.6 - st.vx * 0.006, 9, 0.8), nod = spr(this.hp, L.b + (st.mode === 0 ? 0.05 : C(-0.12 + st.vy * 0.014, -0.45, 0.2)) + C(by * 0.0016, -0.3, 0.3) - 0.05 * this.plume.turbo, 17, 0.45), up = spr(this.ar, this.cheer > 0 ? 1 : 0, 13, 0.6), v = Math.min(1, st.v / 45);
    this.wt += k * (5 + st.v * 0.16); set('pil_body', 0.1 - 0.16 * v - this.plume.turbo * 0.1, turn, C(-st.vx * 0.012, -0.25, 0.25)); set('pil_head', nod + 0.12 * v, yaw, C(st.vx * 0.016, -0.3, 0.3)); set('pil_arm', up * (2.35 + Math.sin(this.wt * 1.4) * 0.28 * up), 0, up * 0.35);
    for (const s of [0, 1]) for (let i = 1; i <= 6; i++) { const w = this.wt - i * 0.95 + s * 1.7, a = (0.05 + i * 0.034) * (0.45 + 0.55 * v); set(`pil_tela${'AB'[s]}_${i}`, Math.sin(w) * a + Math.sin(w * 2.3 + s) * a * 0.4 + (1 - v) * (i < 4 ? 0.34 : 0.1) + (i === 1 ? -0.13 + 0.16 * v - nod * 0.1 : 0) + C(-by * 0.00045, -0.09, 0.09), Math.sin(w * 0.63 + s * 2) * a * 0.7 + C(st.vx * 0.012, -0.16, 0.16) + (i === 1 ? (s ? -0.1 : 0.1) - turn : 0), Math.sin(w * 0.8) * a * 0.5); }
  }
  /** Lo que escupen los motores: pavesas de la punta del chorro y, al petardear, hollín, chispas y una lengua por cada escape. */
  chispas(P: Particles, dt: number, run: THREE.Vector3, U: THREE.Vector3) {
    const e = this.plume, b = this.rig.localToWorld(VA.set(0, 0, 1)).sub(this.rig.localToWorld(VB.set(0, 0, 0))), num = (r: number) => Math.floor(r * dt + Math.random()), al = (k: number, u = 0) => VC2.copy(run).multiplyScalar(k).addScaledVector(U, u), tono = (r: number, g: number, z: number) => TONO.setRGB(r, g, z); // `emit` copia lo que recibe: valen prestados
    for (const d of [0, 1]) { const at = this.nozzle(d ? 1 : -1, VC), n = num((14 + 210 * e.turbo) * e.carga); if (n) P.emit({ p: VB.copy(at).addScaledVector(b, e.largo * 0.6), n, v: al(0.66), vel: 1.6 + e.turbo * 2.4, spread: 0.12, color: TONO.copy(e.cola).lerp(BRASA, 0.55).multiplyScalar(5), size: 0.028, life: 0.4, drag: 1.4, grav: 3, stretch: 0.018 });
      if (!e.estalla[d]) continue; e.estalla[d] = false; P.emit({ p: VB.copy(at).addScaledVector(b, 0.45), n: 46, v: al(0.8), vel: 7, spread: 0.1, color: tono(9, 3.6, 0.8), size: 0.032, life: 0.42, grav: 16, drag: 0.8, stretch: 0.028 }); P.emit({ p: VB.copy(at).addScaledVector(b, 0.7), n: 16, v: al(0.86, 1.2), vel: 1.5, spread: 0.16, color: tono(0.035, 0.032, 0.03), alpha: 0.34, size: 0.4, life: 0.55, drag: 1.2 });
      P.emit({ p: this.rig.localToWorld(VB.set(d ? 0.5 : -0.5, 0.73, 1.97)), n: 22, v: al(0.93, 2.4), vel: 1.6, spread: 0.05, color: tono(7, 2.4, 0.45), size: 0.13, life: 0.13, drag: 1 }); }
    for (const d of [0, 1]) if (this.fogon[d]) { this.fogon[d] = false; P.emit({ p: this.gun(d ? 1 : -1, VB).addScaledVector(b, -0.1), n: 14, v: al(1).addScaledVector(b, -9), vel: 2.5, spread: 0.05, color: tono(2.6, 9.5, 15), size: 0.18, life: 0.07, drag: 1, stretch: 0.012 }); }
    this.placas.chispas(P, dt, run, U);
    // averías: chispazos de los cables sueltos
    if (this.roto > 0.5 && Math.random() < dt * (this.roto > 1.5 ? 9 : 3.5)) { const i = this.roto > 1.5 ? Math.floor(Math.random() * 3) : 0; P.emit({ p: this.herida(i, VB), n: 34, v: al(0.9, 3), vel: 6.5, spread: 0.06, color: i === 1 ? tono(9, 4.4, 1.2) : tono(3.4, 5.6, 10), size: 0.026, life: 0.38, grav: 17, drag: 0.6, stretch: 0.03 }); }
  }
  tip(side: number, out: THREE.Vector3) { const o = this.nodes[side < 0 ? 'fx_tipL' : 'fx_tipR']; if (o) return o.getWorldPosition(out); return this.rig.localToWorld(out.set(side * 1.95, 0.4, 1)); }
  gun(side: number, out: THREE.Vector3) { const o = this.nodes[side < 0 ? 'fx_gunL' : 'fx_gunR']; return o ? o.getWorldPosition(out) : this.rig.localToWorld(out.set(side * 0.9, 0.7, -1.2)); }
  nozzle(side: number, out: THREE.Vector3) { const o = this.nodes[side < 0 ? 'fx_nozzleL' : 'fx_nozzleR']; return o ? o.getWorldPosition(out) : this.rig.localToWorld(out.set(side * 0.5, 0.5, 2.5)); }
  /** Dónde queda cada boca y hacia dónde sopla, tras girar la tobera. */
  private apunta() { const R = INV2.copy(this.rig.matrixWorld).invert(); for (const i of [0, 1]) { const o = this.nodes[i ? 'fx_nozzleR' : 'fx_nozzleL']; if (!o) continue; const e = MB.multiplyMatrices(R, o.matrixWorld).elements; this.plume.boca[i]!.set(e[12]!, e[13]!, e[14]!); this.plume.sopla[i]!.set(e[8]! / e[10]!, e[9]! / e[10]!); } }
}
/** La estela: dos cintas de luz desde las puntas de las alas. */
export class Trail {
  n = 70; mesh: THREE.Mesh; pts: THREE.Vector3[][] = [[], []]; pos: Float32Array; k: Float32Array; col = uniform(new THREE.Color(1, 0.5, 0.35)); amt = uniform(1); acc = 0;
  constructor() { const n = this.n; this.pos = new Float32Array(n * 4 * 3); this.k = new Float32Array(n * 4 * 2); const g = new THREE.BufferGeometry(), ix: number[] = []; g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) { const a = (s * n + i) * 2; this.k.set([i / (n - 1), 0, i / (n - 1), 1], a * 2); if (i < n - 1) ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } g.setAttribute('uv', new THREE.BufferAttribute(this.k, 2)); g.setIndex(ix); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false; const u: V = uv(); m.colorNode = vec4(this.col.mul(pow(u.x.oneMinus(), 1.8)).mul(smoothstep(0, 0.5, u.y).mul(smoothstep(1, 0.5, u.y))).mul(this.amt).mul(2.6), 1); this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; }
  reset() { this.pts = [[], []]; }
  update(l: THREE.Vector3, r: THREE.Vector3, up: THREE.Vector3, cam: THREE.Vector3) { const T = [l, r], d = new THREE.Vector3(), w = new THREE.Vector3(); for (let s = 0; s < 2; s++) { const p = this.pts[s]; if (!p.length || p[0].distanceToSquared(T[s]) > 0.25) { p.unshift(T[s].clone()); if (p.length > this.n) p.pop(); } else p[0].copy(T[s]); for (let i = 0; i < this.n; i++) { const a = p[Math.min(i, p.length - 1)], b = p[Math.min(i + 1, p.length - 1)]; d.subVectors(b, a); w.subVectors(cam, a).cross(d).normalize().multiplyScalar(0.035 + 0.12 * (i / this.n)); if (!Number.isFinite(w.x)) w.copy(Z); const o = (s * this.n + i) * 6; this.pos[o] = a.x - w.x; this.pos[o + 1] = a.y - w.y; this.pos[o + 2] = a.z - w.z; this.pos[o + 3] = a.x + w.x; this.pos[o + 4] = a.y + w.y; this.pos[o + 5] = a.z + w.z; } } void up; this.mesh.geometry.attributes.position.needsUpdate = true; }
}

/** Color del fantasma: el tuyo o, en un reto, el del rival. */ export const uFantasma = shared(new THREE.Color(0x9fd8ff));
/** Tu mejor vuelta: una copia translúcida de la nave que solo dibuja su contorno. */
export function ghostShip(model: THREE.Object3D): THREE.Mesh {
  model.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), pos: number[] = [], nor: number[] = [], v = new THREE.Vector3(), N = new THREE.Matrix3(), M = new THREE.Matrix4();
  model.traverse((o: any) => { if (!o.isMesh) return; M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M); const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, P = g.attributes.position, Q = g.attributes.normal; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); const f = (TSL as any).normalView.z.abs().oneMinus(); m.colorNode = uFantasma.mul(f.pow(2).mul(1.6).add(0.05)); m.fog = false;
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; return o;
}
