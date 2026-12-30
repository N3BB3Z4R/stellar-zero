import * as THREE from 'three/webgpu';
import { type Arch, gates, structures } from './street.ts';
import * as TSL from 'three/tsl';
import { cielo } from './hilo.ts';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { topAt } from '../sim/sim.ts';
import type { Level } from '../sim/types.ts';
import { deGolpe, type Trozos } from './trozos.ts'; import type { Curve } from '../track/curve.ts';
import type { Assets } from './assets.ts';
import { Geo, fbm, mulberry, noise, ridge } from './geo.ts';
import { type Materials, gradNormal, uShip } from './materials.ts';
import { canon, columnas } from './canon.ts';
import { pared, viste } from './pared.ts';
import { shared } from './shared.ts';
import { casts } from './farshadow.ts';
import { type Lote, S0, S1, S2, TODAS, VE, bajo, capas, encoge, esferas, reparte } from './capas.ts';
import type { Quality } from './pipeline.ts';
import type { WorldLook } from './worlds.ts';
import { cieloMarejada } from './mundos/temporal.ts'; import { siembraPresa } from './siembra-presa.ts'; import { fuera } from './propio.ts';
const { acos, cos, Fn, abs, cameraPosition, cameraViewMatrix, cross, dFdx, dFdy, dot, equirectUV, exp, float, fog, max, min, mix, mx_fractal_noise_float, mx_noise_float, normalize, positionLocal, positionWorld, positionWorldDirection, positionView, pow, screenUV, sin, smoothstep, texture, time, uniform, vec2, vec3, vec4, clamp, fract, floor, step, transformNormalToView, normalView, varying, attribute, length } = TSL as any;
type V = any;

/** Hacia dónde está el agujero negro del mundo 7. */
export const uHole = shared(new THREE.Vector3(0, 0.4, -0.9)); /** Cuánto ocupa, en radianes: el mapa Cero lo hace crecer. */ export const uHoleR = shared(0.17);
export const uSun = shared(new THREE.Vector3(0, 1, 0)), uFogCol = shared(new THREE.Color()), uFogSun = shared(new THREE.Color()), uFogD = shared(0.001), uFogH = shared(0.01), uFogY = shared(0), uSkyGain = shared(1), uBolt = shared(0), uSky = shared(0);
export const uZen = shared(new THREE.Color()); const uTint = shared(new THREE.Color(1, 1, 1)), uRot = shared(new THREE.Vector2(1, 0)), HDR = new Map<number, THREE.DataTexture>();

/** Camino suavizado que sigue el terreno bajo la pista, sin bucles ni peralte. */
export class Ground {
  st = 8; n: number; x: Float32Array; y: Float32Array; z: Float32Array; h: Float32Array; before = 160;
  constructor(cu: Curve, length: number) {
    this.n = Math.ceil((length + this.before + 1000) / this.st); this.x = new Float32Array(this.n); this.y = new Float32Array(this.n); this.z = new Float32Array(this.n); this.h = new Float32Array(this.n); const o: number[] = [], X: number[] = [], Y: number[] = [], Z: number[] = [];
    for (let i = 0; i < this.n; i++) { cu.at(i * this.st - this.before, 0, 0, o); X.push(o[0]); Y.push(o[1]); Z.push(o[2]); }
    const W = 18; for (let i = 0; i < this.n; i++) { let a = 0, b = 0, c = 0, m = 1e9, k = 0; for (let j = Math.max(0, i - W); j <= Math.min(this.n - 1, i + W); j++) { a += X[j]; b += Y[j]; c += Z[j]; m = Math.min(m, Y[j]); k++; } this.x[i] = a / k; this.y[i] = b / k * 0.5 + m * 0.5; this.z[i] = c / k; }
    for (let i = 0; i < this.n; i++) { const a = Math.max(0, i - 3), b = Math.min(this.n - 1, i + 3); this.h[i] = Math.atan2(this.x[b] - this.x[a], -(this.z[b] - this.z[a])); }
    for (let i = 1; i < this.n; i++) { while (this.h[i] - this.h[i - 1] > Math.PI) this.h[i] -= Math.PI * 2; while (this.h[i] - this.h[i - 1] < -Math.PI) this.h[i] += Math.PI * 2; }
  }
  /** En un rizo completo el suelo no sigue a la pista: la cruza por debajo en línea recta. Si la sigue, las filas se abren en abanico y quedan láminas de pared por medio valle. */
  plancha(cu: Curve, largo: number) {
    const o: number[] = [], R: [number, number][] = [], V = Math.PI * 2; for (let s = 0; s < largo; s += 5) { cu.at(s, 0, 0, o, true); if (Math.abs(o[10]!) < 0.85) continue; const u = R[R.length - 1]; if (u && s - u[1] < 250) u[1] = s + 145; else R.push([s - 145, s + 145]); }
    for (const [a, b] of R) { const i0 = Math.floor((a + this.before) / this.st), i1 = Math.ceil((b + this.before) / this.st), k = Math.round((this.h[i1]! - this.h[i0]!) / V) * V; if (k) for (let i = i1; i < this.n; i++) this.h[i]! -= k; for (const A of [this.x, this.y, this.z, this.h]) for (let i = i0 + 1, p = A[i0]!, q = A[i1]!; i < i1; i++) A[i] = p + ((q - p) * (i - i0)) / (i1 - i0); } return R;
  }
  at(s: number, x: number, y: number, o: number[]) { const q = Math.min(this.n - 1.01, Math.max(0, (s + this.before) / this.st)), i = Math.floor(q), t = q - i, l = (a: Float32Array) => a[i] + (a[i + 1] - a[i]) * t, h = l(this.h); o[0] = l(this.x) + Math.cos(h) * x; o[1] = l(this.y) + y; o[2] = l(this.z) + Math.sin(h) * x; o[3] = h; return o; }
}

export interface Hang { im: THREE.InstancedMesh[]; i: number; m: THREE.Matrix4; s: number; p: THREE.Vector3; ax: number; az: number; vx: number; vz: number; len: number }
export interface Spin { obj: THREE.Object3D; axis: THREE.Vector3; w: number; q: THREE.Quaternion }

/** La composición de cada mundo (`vistas.ts`) se apunta aquí al cargarse: importarla cerraría un círculo. */
export interface Vista { root: THREE.Group; update(s: number, cam: THREE.Vector3): void }
export const composer: { make?: (e: Environment) => Trozos<Vista> } = {};
const CB = new THREE.Color(), VB = new THREE.Vector3(), OCUPA = new Uint8Array(8192);
export class Environment {
  root = new THREE.Group(); chunks: { g: THREE.Group; s0: number; s1: number }[] = []; hangs: Hang[] = []; spins: Spin[] = []; follow: { o: THREE.Object3D; dy: number }[] = []; flags: { p: THREE.Vector3; h: number; s: number; w: number; H: number }[] = [];
  ground: Ground; sun: THREE.DirectionalLight; csm: any; look: WorldLook; tris = 0;
  private pts: Float32Array; private o = new Float64Array(12);
  lv: Level; cu: Curve; mats: Materials; assets: Assets;
  constructor(scene: THREE.Scene, sun: THREE.DirectionalLight, lv: Level, cu: Curve, mats: Materials, assets: Assets, look: WorldLook, aTrozos = false) {
    this.lv = lv; this.cu = cu; this.mats = mats; this.assets = assets; this.sun = sun; this.look = look; this.ground = new Ground(cu, lv.length);
    const n = Math.ceil((lv.length + 300) / 10); this.pts = new Float32Array(n * 3); for (let i = 0; i < n; i++) { cu.at(i * 10, 0, this.hy(i * 10), this.o); this.pts.set([this.o[0], this.o[1], this.o[2]], i * 3); }
    if (!aTrozos) deGolpe(this.monta(scene));
  }
  *monta(scene: THREE.Scene): Trozos { scene.add(this.root); yield; yield* this.build(); if (composer.make) this.vista = yield* composer.make(this); if (this.vista) this.root.add(this.vista.root); }
  vista?: Vista;
  /** Marejada: cuánta lluvia cae alrededor de la cámara y cada cuánto hay rayos (1, como en la Ciudad). */ lluvia = 1; rayos = 0;
  /** Pone cielo, niebla y sol del nivel. Dentro del mismo mundo solo cambian uniformes; al cambiar de mundo se rehace el sombreador del cielo. */
  static async sky(L: WorldLook, w: number, scene: THREE.Scene, rebuild: boolean) {
    let t = HDR.get(w); if (!t) { for (const [, q] of HDR) { q.dispose(); (q.source as any).data = { width: 1, height: 1, data: new Uint16Array(4) }; /* el motor recuerda la textura: que no recuerde sus 17 MB */ } HDR.clear(); t = await cielo(`${import.meta.env.BASE_URL}hdri/${L.hdr}.cielo`); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; HDR.set(w, t); }
    scene.environment = t; scene.environmentIntensity = L.envGain; uSun.value.set(...L.sun).normalize(); uFogCol.value.set(L.fog); uFogSun.value.set(L.fogSun); uFogD.value = L.fogD; uFogH.value = L.fogH; uSkyGain.value = L.skyGain; uSky.value = w; uZen.value.set(L.zenith); uTint.value.set(L.tint);
    const rot = Math.atan2(L.sun[2], L.sun[0]) - (L.hdrAz * Math.PI) / 180; uRot.value.set(Math.cos(rot), Math.sin(rot)); scene.environmentRotation.set(0, rot, 0); if (!rebuild) return;
    const tint = uFogCol, fogC: V = Fn(() => { const d: V = normalize(positionWorld.sub(cameraPosition)), s = max(dot(d, uSun), 0); return mix(tint, uFogSun, pow(s, 5).mul(0.85)).add(uFogSun.mul(pow(s, 60).mul(0.9))).mul(uBolt.mul(2.5).add(1)); })();
    const amt: V = Fn(() => { const d0: V = length(positionWorld.sub(cameraPosition)).toVar(), d = d0.mul(d0).div(d0.add(110)) /* cerca no hay velo: negros firmes, y el aire se guarda para la distancia */, y = positionWorld.y.sub(uFogY), cy = cameraPosition.y.sub(uFogY), hh = uFogH, avg = exp(min(max(y, cy).negate().mul(0.02), 2.2)).add(exp(min(min(y, cy).negate().mul(0.02), 2.2))).mul(0.5); return exp(d.mul(uFogD.add(hh.mul(0.12).mul(avg))).negate()).oneMinus().mul(0.985); })();
    scene.fogNode = fog(fogC, amt);
    const cr: V = uRot.x, sr: V = uRot.y;
    // el agujero negro dobla el cielo entero a su alrededor: cada dirección se desvía antes de mirar
    const D0: V = positionWorldDirection, hc = dot(D0, uHole), th = acos(hc.clamp(-0.9999, 0.9999)), pp = normalize(D0.sub(uHole.mul(hc)).add(vec3(1e-5, 0, 0))), RS: V = uHoleR, be = th.sub(RS.mul(RS).mul(2.284).div(max(th, 0.05))), dir: V = w === 6 ? normalize(uHole.mul(cos(be)).add(pp.mul(sin(be)))).toVar() : D0, dr = vec3(dir.x.mul(cr).add(dir.z.mul(sr)), dir.y, dir.z.mul(cr).sub(dir.x.mul(sr))); let c: V = texture(t, equirectUV(dr), 0).rgb.mul(uSkyGain).mul(uTint); if (w !== 3 && w !== 12) c = mix(c, uZen.mul(c.dot(vec3(0.3, 0.6, 0.1)).mul(1.5).add(0.25)), smoothstep(0.05, 0.75, dir.y).mul(0.75));
    const s = max(dot(dir, uSun), 0), haze = smoothstep(0.42, -0.04, dir.y);
    if (w === 6) { // aurora
      const a = Fn(() => { let acc: V = vec3(0); for (let i = 0; i < 4; i++) { const h = 0.5 + i * 0.14, p = dir.xz.div(max(dir.y, 0.06)).mul(h), n = mx_noise_float(vec3(p.x.mul(0.9).add(i * 3), p.y.mul(0.35), time.mul(0.05))), r = pow(abs(n).oneMinus().max(0), 14); acc = acc.add(mix(vec3(0.1, 0.95, 0.6), vec3(0.75, 0.25, 0.95), i / 3).mul(r)); } return acc.mul(smoothstep(0.02, 0.3, dir.y)).mul(0.55); })(); c = c.mul(0.8).add(a);
    }
    if (w === 5) c = mix(c.mul(vec3(0.5, 0.65, 1)), vec3(0.03, 0.045, 0.08).mul(mx_fractal_noise_float(vec3(dir.xz.div(max(dir.y.add(0.12), 0.08)).mul(1.4), time.mul(0.03)), 4).mul(0.9).add(1)), smoothstep(-0.05, 0.12, dir.y)).mul(uBolt.mul(9).add(1));
    if (w !== 3 && w !== 12) c = mix(c, mix(uFogCol, uFogSun, pow(s, 6).mul(0.75)).mul(uBolt.mul(2).add(1)), haze.mul(w === 0 ? 0.75 : 0.9)); c = c.add(uFogSun.mul(pow(s, 900).mul(w === 5 ? 0 : 24)));
    if (w === 6) { // sombra, anillo de fotones y disco de gas visto casi de canto, con su cara trasera asomando por arriba
      const e1 = normalize(cross(uHole, vec3(0.28, 1, 0))), e2 = cross(e1, uHole), p = vec2(dot(pp, e1), dot(pp, e2)).mul(th.div(RS)).toVar(), r = length(p), noise = (q: V, a: V, k: number): V => mx_noise_float(vec3(q.mul(7), a.x.mul(k), a.y.mul(k).add(time.mul(0.12)))).mul(0.5).add(0.62).mul(mx_noise_float(vec3(q.mul(23), a.x.mul(k * 2), a.y.mul(k * 2).sub(time.mul(0.3)))).mul(0.35).add(0.85));
      const q = vec2(p.x, p.y.div(0.2)), rq = length(q), aq = q.div(max(rq, 0.01)), heat = (x: V): V => mix(vec3(1, 0.6, 0.3).mul(3.4), vec3(0.8, 0.1, 0.07).mul(0.7), smoothstep(1.4, 3.6, x)), dop = (a: V): V => a.x.mul(-0.62).add(1), flat = smoothstep(1.45, 1.75, rq).mul(smoothstep(4.6, 2.2, rq)), front = flat.mul(max(smoothstep(0.05, -0.05, p.y), smoothstep(1, 1.12, r))).mul(noise(rq, aq, 1.1)).mul(dop(aq));
      const ah = p.div(max(r, 0.01)), halo = smoothstep(1.04, 1.14, r).mul(smoothstep(1.95, 1.2, r)).mul(ah.y.mul(0.42).add(0.62)).mul(noise(r.mul(1.6), ah, 0.9)).mul(dop(ah)), ring = exp(r.sub(1.035).div(0.022).pow(2).negate());
      c = c.mul(smoothstep(0.985, 1.03, r)).add(heat(r.mul(1.5)).mul(halo).mul(0.75)).add(heat(rq).mul(front)).add(vec3(1, 0.8, 0.62).mul(ring).mul(2.4)).add(vec3(1, 0.4, 0.25).mul(exp(r.mul(-0.9))).mul(0.22).mul(smoothstep(0.98, 1.1, r)));
    }
    if (w === 8) c = Fn(() => cieloMarejada(D0, { fog: uFogCol, sol: uFogSun, zen: uZen, dir: uSun, bolt: uBolt }))();
    scene.backgroundNode = vec4(c, 1);
  }
  static light(scene: THREE.Scene, q: Quality) {
    const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.camera.near = 1; sun.shadow.camera.far = 900; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
    const csm = new CSMShadowNode(sun, { cascades: q.cascades, maxFar: 420, mode: 'practical', lightMargin: 260 } as any); (csm as any).fade = true; (sun.shadow as any).shadowNode = csm; scene.add(sun, sun.target); return { sun, csm };
  }
  /** Altura suavizada de la calzada: el terreno y la siembra bajan con ella (hay niveles que caen sesenta metros en total). */
  private hs: Float32Array | null = null;
  hy(s: number) { if (!this.hs) { const n = Math.ceil(this.lv.length / 16) + 2, a = new Float32Array(n).fill(1e9); for (const b of this.lv.blocks) if (b.role === 'floor' && !b.lvl) for (let k = Math.max(0, Math.floor((b.s0 - 40) / 16)); k < Math.min(n, (b.s1 + 40) / 16); k++) a[k] = Math.min(a[k]!, b.y0, b.y1); for (let k = 0; k < n; k++) if (a[k]! > 1e8) a[k] = k ? a[k - 1]! : 0; this.hs = a.map((_, k) => { let t = 0, c = 0; for (let j = Math.max(0, k - 5); j <= Math.min(n - 1, k + 5); j++) { t += a[j]!; c++; } return t / c; }); } const u = Math.max(0, Math.min(this.hs.length - 1.001, s / 16)), i = Math.floor(u); return this.hs[i]! + (this.hs[i + 1]! - this.hs[i]!) * (u - i); }
  /** Sitio reservado para el gran momento del nivel: nadie planta ahí. */
  static keep: { avoid: { p: THREE.Vector3; r: number }[]; s0: number; s1: number; /** aquí la pista va sobre un animal: ni arcos, ni postes, ni islas */ lomo?: [number, number] } = { avoid: [], s0: 0, s1: 0 };
  /** ¿Pasa la pista por dentro de esta columna vertical? */
  private crosses(p: THREE.Vector3, y0: number, y1: number, sHint: number) { const a = Math.max(0, Math.floor((sHint - 700) / 10)), b = Math.min(this.pts.length / 3 - 1, Math.ceil((sHint + 700) / 10)); for (let i = a; i < b; i++) for (const u of [0, 0.5]) { const g = (k: number) => this.pts[i * 3 + k]! * (1 - u) + this.pts[i * 3 + 3 + k]! * u, y = g(1); if (y < y0 - 14 || y > y1 + 2) continue; if ((g(0) - p.x) ** 2 + (g(2) - p.z) ** 2 < 121) return true; } return false; }
  /** Altura máxima del terreno en un punto: en los bucles el camino se pliega y la ladera se metía en la pista. */
  private dmin = 0; private limit(x: number, z: number, s: number) { let y = 1e9, q = 1e18; const P = this.pts, a = Math.max(0, Math.floor((s - 1000) / 10)), b = Math.min(this.pts.length / 3, Math.ceil((s + 1000) / 10)); for (let i = a; i < b; i++) { const X = P[i * 3]! - x, Z = P[i * 3 + 2]! - z, D = X * X + Z * Z; if (D < q) q = D; if (D < 14400) { const d = Math.sqrt(D), fold = Math.abs(i * 10 - s) > 70; y = Math.min(y, P[i * 3 + 1]! - 9 + (fold ? Math.max(0, d - 34) * 1.3 : Math.max(0, d - 21) * (this.lv.world === 2 ? 5 : 2.4))); } } this.dmin = Math.sqrt(q); return y; }
  private clear(p: THREE.Vector3, r: number, sHint: number) { for (const a of Environment.keep.avoid) if (a.p.distanceToSquared(p) < (a.r + r) ** 2) return false; const a = Math.max(0, Math.floor((sHint - 700) / 10)), b = Math.min(this.pts.length / 3, Math.ceil((sHint + 700) / 10)); const R = (r + 19) ** 2; for (let i = a; i < b; i++) { const x = this.pts[i * 3] - p.x, y = this.pts[i * 3 + 1] - p.y, z = this.pts[i * 3 + 2] - p.z; if (x * x + y * y + z * z < R) return false; } return true; }

  arches: Arch[] = [];
  private *build(): Trozos {
    structures(this.assets);
    const { lv, look } = this, rnd = mulberry(lv.index * 991 + 17), w = lv.world, place = new Map<string, { m: THREE.Matrix4; s: number }[]>(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), o: number[] = [];
    const put = (k: string, s: number, p: THREE.Vector3, q: THREE.Quaternion, sc: number | THREE.Vector3) => { let l = place.get(k); if (!l) place.set(k, (l = [])); l.push({ s, m: new THREE.Matrix4().compose(p, q, typeof sc === 'number' ? new THREE.Vector3(sc, sc, sc) : sc) }); };
    const basis = (s: number, x: number, y: number) => { const v = this.cu.at(s, x, y, this.o, true); M.makeBasis(new THREE.Vector3(v[3], v[4], v[5]), new THREE.Vector3(v[6], v[7], v[8]), new THREE.Vector3(-v[9], -v[10], -v[11])); return { p: new THREE.Vector3(v[0], v[1], v[2]), q: new THREE.Quaternion().setFromRotationMatrix(M) }; };
    // --- nada flota sin motivo: islas, asteroides y cristales sí; lo demás se apoya en una isla, una roca o un mástil
    const FLOAT = /^(islet|asteroid|shard|monolith|ring_segment|hang|boulder|cliff|mast|hull_wreck|finish)/, prop = (k: string, s: number, p: THREE.Vector3, q: THREE.Quaternion, sc: number): boolean => { // falso: su apoyo cruzaría la pista, y entonces la pieza no va
      const pc = this.assets.get(k); if (!pc || FLOAT.test(k)) return true; const up = new THREE.Vector3(0, 1, 0), foot = Math.max(pc.size.x, pc.size.z) * sc, wide = /arch|bridge|frame|rib/.test(k), low = pc.min.y * sc, leg = (d: number) => p.clone().addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(q), d * pc.size.x * sc * 0.42);
      if (w === 0 || w === 3 || w === 6) { const isl = w === 0 ? 'islet_a' : 'asteroid_b', ip = this.assets.get(isl); if (!ip) return true; for (const d of wide ? [-1, 1] : [0]) { const r = wide ? Math.max(5, foot * 0.3) : foot * 1.35, z = r / Math.max(ip.size.x, ip.size.z), c = leg(d); c.y += low - ip.max.y * z * (w === 0 ? 0.55 : 0.72) + 0.4; put(isl, s, c, new THREE.Quaternion().setFromAxisAngle(up, s), z); } }
      else { const z = Math.max(0.6, Math.min(2.4, foot * 0.2)), hondo = ([80, 172, 80, 80, 176, 150, 80, 60][w] ?? 60), n = Math.min(24, Math.ceil(hondo / (10 * z))); for (const d of wide ? [-1, 1] : [0]) { const c = leg(d); if (this.crosses(c, c.y + low - n * 10 * z, c.y + low, s)) return false; } for (const d of wide ? [-1, 1] : [0]) for (let i = 0; i < n; i++) { const c = leg(d); c.y += low + 0.2 - i * 10 * z; put('mast', s, c, new THREE.Quaternion(), z); } }
      return true;
    };
    // --- piezas colocadas por el diseñador
    const claro = (s: number) => !!lv.claros?.some(([a, z]) => s > a && s < z);
    const enLomo = (s: number) => !!Environment.keep.lomo && s > Environment.keep.lomo[0] && s < Environment.keep.lomo[1];
    if (w !== 2) for (const c of lv.scene) { if (enLomo(c.s)) continue; const f = basis(c.s, c.x, c.y); if (c.kind.startsWith('hang_')) { this.hang(place, c.kind, c.s, f.p, f.q, c.scale); continue; } const q2 = f.q.multiply(new THREE.Quaternion().setFromEuler(E.set(0, (c.yaw * Math.PI) / 180, 0))); if (prop(c.kind, c.s, f.p, q2, c.scale)) put(c.kind, c.s, f.p, q2, c.scale); }
    // --- ritmo de velocidad: postes en los bordes y pórticos con cosas que cuelgan
    const hk = ['hang_roots', 'hang_chain', 'hang_bell', 'hang_weight', 'hang_chain', 'hang_sign', 'hang_lamp', 'hang_chain'][w] ?? 'hang_chain', hk2 = ['hang_lamp', 'hang_lamp', 'hang_roots', 'hang_chain', 'hang_weight', 'hang_lamp', 'hang_chain', 'hang_sign'][w] ?? 'hang_lamp';
    let last = -99;
    for (const b of lv.blocks) {
      if (b.role !== 'floor' || b.motion || b.trigger || b.atajo || b.propio || b.s1 - b.s0 < 40) continue;
      yield; for (let s = Math.ceil((b.s0 + 6) / 32) * 32; s < b.s1 - 4; s += 32) if (!enLomo(s)) for (const side of [-1, 1]) {
        const x = side < 0 ? b.x0 - 1.1 : b.x1 + 1.1, y = topAt(b, s); let free = true; for (const id of lv.bIndex[Math.floor(s / 16)]) { const q = lv.blocks[id]; if (q !== b && s > q.s0 - 3 && s < q.s1 + 3 && x > q.x0 - 7 - (q.motion?.axis === 'x' ? q.motion.amp : 0) && x < q.x1 + 7 + (q.motion?.axis === 'x' ? q.motion.amp : 0) && Math.abs(topAt(q, s) - y) < 9) { free = false; break; } }
        if (free) { const f = basis(s, x, y - 0.4); const q2 = f.q.multiply(new THREE.Quaternion().setFromEuler(E.set(0, side < 0 ? 0 : Math.PI, 0))); put('post', s, f.p, q2, 0.8); put('bracket', s, f.p, q2, 1); }
      }
    }
    for (const a of gates(lv)) { const f = basis(a.s, a.x, a.y - 0.5); put('arch_l', a.s, f.p, f.q, 1); put('yoke', a.s, f.p, f.q, 1); this.arches.push({ ...a, p: f.p, q: f.q }); for (const x of [-10.5, 10.5]) { const h = basis(a.s, a.x + x, a.y + 13.4); this.hang(place, x < 0 ? hk : hk2, a.s, h.p, h.q, 1); } }
    // --- colosos que cruzan la pista: ritmo de sombra y luz
    const RK = look.ring, rp = this.assets.get(RK); if (rp) for (let s = 260; s < lv.length - 60; s += w === 1 ? 210 : 290) { if (enLomo(s) || claro(s) || s > Environment.keep.s0 && s < Environment.keep.s1) continue; yield; const near5 = Array.from(lv.bIndex[Math.floor(s / 16)]).map((i) => lv.blocks[i]); if (near5.some((q) => q.role !== 'floor' || q.motion) || lv.atajos.some((a) => s > a.k - (w === 1 ? 60 : 10) && s < a.s1 + 30)) continue; const n = w === 1 ? 4 : 1; for (let k = 0; k < n; k++) { const f = basis(s + k * 13, 0, 0); if (RK === 'ring_segment') { const sc = w === 3 ? 0.62 : 0.55 + 0.35 * ((s / 290) % 2), mid = basis(s, 0, near5.length ? topAt(near5[0], s) : this.hy(s)).p, seg = Array.from({ length: 12 }, (_, j) => { const q = f.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (j * Math.PI) / 6)); return { q, p: mid.clone().addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(q), -60 * sc) }; }); if (seg.every((e) => this.clear(e.p, -1, s))) for (const e of seg) put(RK, s, e.p, e.q, sc); } else { const ref = w === 1 ? Math.max(this.hy(s), ...Array.from(lv.bIndex[Math.floor((s + k * 13) / 16)] ?? []).map((i) => lv.blocks[i]!).filter((q) => q.role === 'floor').map((q) => Math.max(q.y0, q.y1))) : near5.length ? topAt(near5[0], s) : 0, W = 30 / rp.size.x, sc = RK === 'hull_rib' ? 1.5 : RK === 'coral_arch' ? Math.max(1.9, W * 1.3) : RK === 'press_frame' ? 3.4 : RK === 'ruin_arch' ? 2.5 : 1.7, g = basis(s + k * 13, 0, RK === 'truss_bridge' ? ref + 22 : ref - (RK === 'hull_rib' ? 5 : 9)); put(RK, s, g.p, RK === 'truss_bridge' ? g.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)) : g.q, sc); if (RK !== 'truss_bridge') prop(RK, s + k * 13, g.p, g.q, sc); } } }
    const fg = basis(lv.length, 0, 0); { const fb = lv.blocks.filter((b) => b.role === 'floor' && b.s0 < lv.length && b.s1 >= lv.length - 1)[0]; const f = basis(lv.length, fb ? (fb.x0 + fb.x1) / 2 : 0, fb ? topAt(fb, lv.length) - 0.5 : 0); put('finish_gate', lv.length, f.p, f.q, 1); put('yoke', lv.length, f.p, f.q, 1); } void fg; void last;
    // --- siembra por mundo
    const S = lv.length + 700, assets = this.assets, ground = this.ground, hy = (s: number) => this.hy(s), clear = (p: THREE.Vector3, r: number, s: number) => this.clear(p, r, s), near = function* (kinds: string[], every: number, d0: number, d1: number, y0: number, y1: number, s0: number, s1: number, tilt = 0.1, up = true, suelo?: (x: number, s: number) => number): Trozos { for (let s = -100; s < S; s += every * (0.6 + rnd() * 0.8)) { yield; const k = kinds[Math.floor(rnd() * kinds.length)], pc = assets.get(k); if (!pc) continue; const sc = s0 + (s1 - s0) * rnd() ** 1.6, r = Math.max(pc.size.x, pc.size.z, up ? pc.size.y * 0.5 : pc.size.y) * 0.5 * sc, side = rnd() < 0.5 ? -1 : 1, lx = side * (d0 + r * 0.8 + rnd() * (d1 - d0)), gy = suelo ? suelo(lx, s) : 0; if (gy < -96 || (Math.abs(lx) < 130 && claro(s))) continue; /* en el fondo del foso no se vería */ ground.at(s, lx, hy(s) + (suelo ? gy + 2 : 0) + y0 + rnd() * (y1 - y0), o); if (r > 13 && d0 < 200 && w !== 5 && Math.abs(s - lv.length + 230) < 290) continue; /* sitio libre para la pieza colosal */ const p = new THREE.Vector3(o[0], o[1], o[2]), chk = p.clone(); if (pc.min.y > -1) chk.y += pc.size.y * sc * 0.5; if (!clear(chk, r, s)) continue; Q.setFromEuler(up ? E.set((rnd() - 0.5) * tilt, rnd() * 6.28, (rnd() - 0.5) * tilt) : E.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28)); put(k, s, p, Q.clone(), sc); if (w === 5 && k.startsWith('tower')) put(bajo(assets, k), s, p.clone().setY(p.y - pc.size.y * sc * 1.2), Q.clone(), sc * 1.24); /* la ciudad de abajo: cada torre sigue hasta el fondo */ if (w === 0 || w === 3 || (w === 5 && y0 > -80)) prop(k, s, p, Q.clone(), sc); } };
    const far = (k: string[], every: number, a: number, b: number, y0: number, y1: number, s0: number, s1: number) => near(k, every, a, b, y0, y1, s0, s1, 0.05);
    const T = this.terrain.bind(this);
    if (fuera(lv, 'siembra')) { /* lo pone el mapa */ } else if (w === 0) { this.clouds(-75); yield* near(['islet_a', 'islet_b'], 60, 25, 160, -55, 25, 0.5, 1.7); yield* near(['coral_arch', 'coral_fan', 'organ_tubes'], 45, 12, 70, -30, -8, 0.5, 1.2); yield* far(['islet_a', 'islet_b'], 110, 250, 600, -40, 120, 2, 5); yield* far(['coral_arch', 'coral_fan', 'organ_tubes'], 90, 90, 330, -95, -60, 4, 11); }
    else if (w === 1) { // un dique seco de más de cien metros corre por debajo de la pista, salvo en la gesta y al final
      const K = Environment.keep, sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, foso = (x: number, s: number) => -104 * (1 - sm(44, 60, Math.abs(x))) * (1 - sm(K.s0 - 220, K.s0 - 90, s) * (1 - sm(K.s1 + 60, K.s1 + 190, s))) * (1 - sm(lv.length - 560, lv.length - 430, s)), hielo = (x: number, s: number) => fbm(x * 0.012, s * 0.012, 4, 4) * 16 + Math.max(0, Math.abs(x) - 130) * 0.22 + ridge(x * 0.006, s * 0.006, 2) * Math.max(0, Math.abs(x) - 110) * 0.55 + foso(x, s), sue = (x: number, s: number) => -62 + hielo(x, s);
      yield* T('ice', 'snow', -62, hielo); yield* near(['hull_rib', 'crane_tower', 'scaffold', 'container', 'engine_bell'], 30, 48, 120, -2, 4, 0.8, 1.7, 0.1, true, sue); yield* near(['hull_wreck'], 150, 62, 150, -2, 4, 1, 2.4, 0.5, true, sue); yield* near(['crane_tower'], 120, 50, 70, -2, 0, 1.6, 2.3, 0.1, true, sue); yield* far(['hull_wreck', 'hull_rib', 'engine_bell'], 120, 130, 380, -70, -55, 3, 8); }
    else if (w === 2) { // ladera: pared a un lado, abismo al otro
      const rizos = this.ground.plancha(this.cu, lv.length); viste(lv.index); yield* T('rock', 'moss', 0, canon(lv, look, (s) => this.ground.at(s, 0, 0, o)[3]!, rizos)); }
    else if (w === 3) { yield* near(['asteroid_a', 'asteroid_b', 'asteroid_c', 'asteroid_d'], 9, 8, 150, -70, 80, 0.12, 1.5, 0, false); yield* near(['asteroid_a', 'asteroid_c', 'asteroid_d'], 60, 150, 600, -260, 260, 2, 9, 0, false); yield* near(['mining_rig', 'dish'], 170, 20, 60, -30, 10, 0.9, 1.4, 0.5); this.planet(); }
    else if (w === 4) { const garganta = (x: number, s: number) => { const river = Math.abs(x + Math.sin(s * 0.006) * 34); return river < 30 ? -2 : Math.min(112, (river - 30) * 1.9) + Math.min(40, Math.max(0, river - 90) * 0.34) + ridge(x * 0.013, s * 0.013, 8) * Math.min(1, (river - 30) / 60) * 34; }, sue = (x: number, s: number) => -170 + garganta(x, s);
      yield* T('basalt', 'lava', -170, garganta, true); yield* near(['furnace', 'pipes', 'chimney'], 30, 40, 150, -3, 2, 1, 2.3, 0.1, true, sue); yield* near(['press_frame', 'pipes'], 60, 40, 100, -3, 0, 1.4, 2.4, 0.1, true, sue); yield* near(['gear'], 90, 10, 50, -20, 14, 1, 3.4); yield* near(['furnace', 'chimney'], 100, 110, 320, -8, 0, 4, 9, 0.05, true, sue); yield* near(['gear'], 200, 110, 300, 0, 30, 5, 10, 0.05, true, sue); }
    else if (w === 5) { yield* T('asphalt', 'concrete', -232, () => 0); for (const [a, b, y] of [[24, 46, -84], [80, 130, -84], [170, 260, -84]] as const) yield* near(['tower_a', 'tower_b', 'tower_c'], a < 30 ? 34 : 26, a, b, y - 6, y, 0.8, a > 100 ? 2.1 : 1.3, 0); yield* near(['billboard', 'water_tank', 'antenna'], 70, 9, 24, -26, 4, 0.9, 1.6, 0); }
    else if (w === 7) siembraPresa(lv, basis, put); // lo gigante, en presa.ts
    else if (w === 11 || w === 12) { /* todo en mundos/selva.ts y mundos/luna.ts */ }
    else if (w === 8) { /* mar abierto: mundos/marejada.ts */ }
    else if (w === 13) { /* el bosque entero, en mundos/nieve.ts */ }
    else { this.sea(-70); yield* near(['monolith_a', 'monolith_b'], 55, 24, 220, -78, -40, 0.7, 2.4, 0.2); yield* near(['shard_a', 'shard_b'], 20, 9, 120, -30, 50, 0.5, 2.4, 0, false); yield* near(['ring_segment'], 130, 30, 160, -40, 60, 0.8, 1.8, 0, false); }
    // --- mallas instanciadas por tramos de 1200 m: cada malla cuesta dos dibujos de cámara y dos de sombra. Lo que queda lejos se quita pieza a pieza en `detail()`
    const CH = 1200; const chunk = new Map<number, THREE.Group>(); const grp = (i: number) => { let g = chunk.get(i); if (!g) { g = new THREE.Group(); chunk.set(i, g); this.root.add(g); this.chunks.push({ g, s0: i * CH - 250, s1: (i + 1) * CH + 250 }); } return g; };
    for (const [k, l] of place) { const pc = this.assets.get(k); if (!pc) continue; const by = new Map<number, { m: THREE.Matrix4; s: number; h?: Hang }[]>(); for (const e of l) { const i = Math.floor(e.s / CH); (by.get(i) ?? by.set(i, []).get(i)!).push(e); } for (const [i, a] of by) { yield; const hang = a.some((e) => this.hangs.some((q) => q.m === e.m)), M = a.map((e) => e.m), tint = this.tint(k), fondo = k.endsWith('_bajo'), ims = this.assets.instances(k, M, look, hang ? 0 : 1, tint, !fondo), lote: Lote = { g: grp(i), C: esferas(pc, M, hang ? 5 : 0), on: null, a: [], b: ims, s: [] }; this.lotes.push(lote); const huge = !hang && !/^(post|bracket|arch_|yoke|mast)/.test(k) && a.some((e) => e.m.getMaxScaleOnAxis() * pc.size.length() > 26); for (const im of ims) { im.userData.sh = !fondo; if (huge) casts(im); reparte(im, fondo ? VE : TODAS & ~(/^bracket/.test(k) ? S1 | S2 : /^(post|hang_|mast)/.test(k) ? S2 : 0)); /* a más de 70 y 150 m, sombras de un par de puntos */ grp(i).add(im); this.tris += ((im.geometry.index?.count ?? 0) / 3) * im.count; }
      // detalle por distancia, pieza a pieza: la versión completa solo cuando la nave está cerca
      if (!hang && pc.lod[0] !== pc.lod[1]) { const full = this.assets.instances(k, M, look, 0, tint); for (const im of full) { im.userData.sh = true; im.visible = false; im.count = 0; reparte(im, VE | S0); grp(i).add(im); } for (const im of ims) reparte(im, VE | S0); lote.a = full; lote.s = this.assets.instances(k, encoge(pc, M), look, 1, tint).slice(0, 1); for (const im of lote.s) { im.userData.sh = true; reparte(im, /^glowplant/.test(k) ? 0 : k === 'post' ? S1 : S1 | S2); grp(i).add(im); } const v = new THREE.Vector3(); this.lods.push({ g: grp(i), M, p: M.map((m) => new THREE.Vector3().setFromMatrixPosition(m)), r: M.map((m) => { const z = v.setFromMatrixColumn(m, 0).length() * pc.size.length(); return 22 + z * 1.4; }), on: (lote.on = new Uint8Array(M.length)), slot: new Int16Array(M.length).fill(-1), a: full, b: ims }); }
      if (fondo) this.lods.push({ g: grp(i), M, p: M.map((m) => new THREE.Vector3().setFromMatrixPosition(m)), r: M.map(() => -500), on: (lote.on = new Uint8Array(M.length)), slot: new Int16Array(M.length).fill(-1), a: [], b: ims });
      a.forEach((e, j) => { const h = this.hangs.find((q) => q.m === e.m); if (h) { h.im = ims; h.i = j; } }); } }
    // girar engranajes y asteroides grandes costaría matrices: solo los movedores del nivel giran
    for (const g of chunk.values()) { g.matrixAutoUpdate = false; for (const m of g.children) m.matrixAutoUpdate = false; }
    this.sun.color.set(look.sunCol); this.sun.intensity = look.sunI;
  }
  private tint(k: string) { const w = this.lv.world; if (k.startsWith('islet') || k.startsWith('coral')) return w === 0 ? 0xffd9c4 : 0xffffff; if (k.startsWith('asteroid')) return 0xb8a698; if (k.startsWith('tower')) return 0x6a7488; if (k === 'arch_l' || k === 'post') return [0xf4e4d4, 0xc8d4dc, 0xcbb89a, 0xc4b8a4, 0x9c8a80, 0x7c8698, 0xc0b4dc, 0xb0a694][w] ?? 0xa8a49e; return 0xffffff; }
  private hang(place: Map<string, { m: THREE.Matrix4; s: number }[]>, k: string, s: number, p: THREE.Vector3, q: THREE.Quaternion, sc: number) { const m = new THREE.Matrix4().compose(p, q, new THREE.Vector3(sc, sc, sc)); let l = place.get(k); if (!l) place.set(k, (l = [])); l.push({ s, m }); this.hangs.push({ im: [], i: 0, m, s, p: p.clone(), ax: 0, az: 0, vx: 0, vz: 0, len: 4 * sc }); }

  /** Alto del terreno respecto a la calzada, para apoyar cosas. */
  suelo?: (x: number, s: number) => number;
  /** Terreno extruido a lo largo del camino. Dos materiales mezclados por pendiente, o lava en lo bajo. */
  private *terrain(a: string, b: string, y0: number, f: (x: number, s: number) => number, lava = false, propio?: THREE.MeshStandardNodeMaterial) {
    this.suelo = (x, s) => y0 + f(x, s);
    const plano: number[] = []; for (let i = -34; i <= 34; i++) plano.push(Math.sign(i) * (Math.abs(i) * 3.2 + Math.pow(Math.abs(i), 2.25) * 0.12)); const fila = a === 'rock' ? columnas(f, 151) : () => plano, st = 9, L = 324, o: number[] = [], mats = this.mats, look = this.look; yield;
    const roca = a === 'rock', mat = propio ?? (roca ? pared(mats, { fog: uFogCol, sun: uFogSun, dir: uSun, zen: uZen }) : new THREE.MeshStandardNodeMaterial()), s1: V = mats.tri(a, { tile: 18, bump: 1.4 }), s2: V = mats.tri(b, { tile: 22, bump: 1 }), at: V = attribute('color', 'vec4'), slope: V = at.g, wx = positionWorld; const mac = mx_fractal_noise_float(wx.mul(0.021), 3).mul(0.5).add(0.5);
    if (roca || propio) { /* todo lo suyo está en pared.ts o en el fichero de su mundo */ } else if (lava) { const h = smoothstep(0.02, 0.3, s2.col.r.sub(s2.col.b)), low = smoothstep(0.35, 0.65, at.a.add(mac.sub(0.5).mul(0.3))); mat.colorNode = mix(s1.col.mul(0.8), s2.col.mul(0.3), low); mat.emissiveNode = vec3(1, 0.23, 0.03).mul(h.mul(low).mul(9).mul(sin(time.add(wx.x.mul(0.05)).add(wx.z.mul(0.04))).mul(0.2).add(0.9))).add(vec3(1, 0.2, 0.02).mul(smoothstep(0.1, 0.5, at.a).mul(low.oneMinus()).mul(0.25))); mat.roughnessNode = mix(s1.orm.g, float(0.7), low); }
    else if (look.wet > 0.5) { const p = smoothstep(0.35, 0.6, mac); const grid: V = abs(fract(vec2(attribute('uv', 'vec2').y.div(60), attribute('uv', 'vec2').x.div(24))).sub(0.5)); const ln = smoothstep(0.49, 0.495, grid.y).add(smoothstep(0.497, 0.4985, grid.x)); mat.colorNode = s1.col.mul(0.4).add(ln.mul(0.1)); mat.roughnessNode = mix(s1.orm.g.mul(0.6), float(0.06), p);
      // avenidas vistas desde arriba: dos carriles de faros blancos y rojos cada 72 m, y calles que las cruzan
      const q: V = attribute('uv', 'vec2'), via = (a: V, b: V, paso: number, v: number): V => { const c = a.div(paso), h = floor(c), e = fract(c).sub(0.5).mul(paso), d = step(0, e), y = b.div(19).add(time.mul(v).mul(d.mul(2).sub(1))).add(fract(h.mul(0.618)).mul(7)), k = fract(y).sub(0.5), hay = step(0.34, fract(sin(floor(y).mul(12.9).add(h.mul(78.2))).mul(43758.5))); return mix(vec3(1, 0.1, 0.05), vec3(1, 0.86, 0.6), d).mul(smoothstep(0.17, 0.05, abs(k)).mul(smoothstep(2.6, 0.9, abs(abs(e).sub(4.2)))).mul(hay)).add(vec3(1, 0.5, 0.18).mul(smoothstep(9, 0, abs(e)).mul(0.05))); };
      mat.emissiveNode = via(q.x, q.y, 72, 1.5).add(via(q.y, q.x, 132, 1.1)).mul(7); }
    else { const k = smoothstep(0.55, 0.8, slope.add(mac.sub(0.5).mul(0.35))), tc: V = mix(s1.col, s2.col, k).mul(mac.mul(0.5).add(0.72)).toVar(); mat.colorNode = tc; mat.emissiveNode = tc.mul(uFogCol.mul(0.75).add(uFogSun.mul(0.28))).mul(at.r).mul(0.35); mat.roughnessNode = a === 'ice' ? mix(float(0.12), float(0.8), k) : mix(s1.orm.g, s2.orm.g, k); }
    if (!roca && !propio) { mat.normalNode = s1.nrm; mat.aoNode = s1.orm.r.mul(at.r); }
    // toda la malla de una vez: el lado interior de las curvas cerradas se pellizca (si no, las filas se cruzan y quedan láminas flotando) y nada pisa la pista
    const c0 = -160, per = L / st, NR = Math.ceil((this.lv.length + 760 - c0) / L) * per + 1, NC = fila(c0).length, G = new Float32Array(NR * NC * 3);
    for (let r = 0; r < NR; r++) { yield; const s = c0 + r * st, ha = this.ground.at(s - 9, 0, 0, o)[3]!, hb = this.ground.at(s + 9, 0, 0, o)[3]!, cv = (hb - ha) / 18, xs = fila(s); for (let k = 0; k < NC; k++) { const x = xs[k]!, y = y0 + this.hy(s) + f(x, s); this.ground.at(s, x * cv > 0.85 ? 0.85 / cv : x, y, o); G.set([o[0]!, Math.min(o[1]!, this.limit(o[0]!, o[2]!, s)), o[2]!], (r * NC + k) * 3); } }
    for (let pass = 0; pass < 2; pass++) for (let r = 0; r < NR - 1; r++) for (let k = 0; k < NC - 1; k++) {
      if (!k) yield;
      const a = (r * NC + k) * 3, q = [a, a + 3, a + NC * 3, a + NC * 3 + 3], w = Math.hypot(G[a]! - G[q[3]!]!, G[a + 2]! - G[q[3]! + 2]!) + Math.hypot(G[q[1]!]! - G[q[2]!]!, G[q[1]! + 2]! - G[q[2]! + 2]!); if (w < 26) continue; const s = c0 + (r + 0.5) * st; this.limit((G[a]! + G[q[3]!]!) / 2, (G[a + 2]! + G[q[3]! + 2]!) / 2, s); if (this.dmin > w * 0.5 + 24) continue;
      let ex = 0; const n = Math.min(8, Math.ceil(w / 14)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = i / n, v = j / n, W = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v], P = [0, 1, 2].map((d) => q.reduce((z, b, l) => z + G[b + d]! * W[l]!, 0)); ex = Math.max(ex, P[1]! - this.limit(P[0]!, P[2]!, s)); } if (ex > 0) for (const b of q) G[b + 1]! -= ex; }
    for (let c = c0, c1 = 0; c < this.lv.length + 760; c += L, c1 += per) { const g = new Geo(); let pr: number[] = []; for (let i = 0; i <= L / st; i++) { yield; const s = c + i * st, row = fila(s).map((x, k) => { const y = y0 + this.hy(s) + f(x, s), at = ((c1 + i) * NC + k) * 3; o[0] = G[at]!; o[1] = G[at + 1]!; o[2] = G[at + 2]!; const e = 3, gx = (f(x + e, s) - f(x - e, s)) / (2 * e), gs = (f(x, s + e) - f(x, s - e)) / (2 * e), cv = f(x + 6, s) + f(x - 6, s) + f(x, s + 6) + f(x, s - 6) - 4 * f(x, s); const id = g.v(o[0], o[1], o[2], x, s, Math.max(0.45, Math.min(1, 1 - cv * 0.03)), 0, 99, 0.5, 1 / Math.sqrt(1 + gx * gx + gs * gs)); g.c[id * 4 + 3] = lava ? Math.max(0, Math.min(1, 1 - (y - y0 + 2) / 6)) : 1; return id; }); if (i) for (let k = 0; k < row.length - 1; k++) g.quad(pr[k], pr[k + 1], row[k + 1], row[k]); pr = row; } yield; const m = new THREE.Mesh(g.build(), mat); yield; m.receiveShadow = true; m.castShadow = this.lv.world === 2; if (this.lv.world === 2) casts(m); this.root.add(m); this.chunks.push({ g: m as any, s0: c - 100, s1: c + L + 100 }); this.tris += g.i.length / 3; }
  }
  private grid(size: number, n: number) { const g = new THREE.PlaneGeometry(size, size, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (size / 2), z = p.getZ(i) / (size / 2), k = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 1.8) * (size / 2); p.setX(i, k(x)); p.setZ(i, k(z)); } return g; }
  /** Mar de nubes: relieve por ruido con luz que atraviesa los bordes. */
  private clouds(dy: number) {
    const mat = new THREE.MeshStandardNodeMaterial(); const h = (p: V): V => mx_fractal_noise_float(vec3(p.x.mul(0.0065), time.mul(0.012), p.y.mul(0.0065)), 4).mul(34).add(mx_noise_float(vec3(p.mul(0.0017), 3)).mul(38)).sub(smoothstep(0.02, 0.3, mx_noise_float(vec3(p.mul(0.0016), 11))).mul(300)); // de vez en cuando el mar de nubes se abre en un cañón de trescientos metros
    const o: V = uniform(new THREE.Vector3()); this.root.userData.off = o; const wp: V = positionLocal.xz.add(o.xz), y: V = h(wp), vy = varying(y); mat.positionNode = vec3(positionLocal.x, y, positionLocal.z);
    const n: V = normalize(cross(dFdy(positionView), dFdx(positionView))); mat.normalNode = Fn(() => { const d = mx_fractal_noise_float(positionWorld.mul(0.05).add(vec3(time.mul(0.05), 0, 0)), 3); return gradNormal(vec3(d, d.mul(0.5), d.negate()).mul(smoothstep(-10, -120, vy).oneMinus().mul(0.45).add(0.05)), positionWorld); })(); void n; // en la pared del cañón el grano sobra: salía a manchas
    const sima = smoothstep(-25, -170, vy); mat.colorNode = mix(mix(vec3(0.42, 0.3, 0.52), vec3(1, 0.86, 0.78), smoothstep(-26, 26, vy)), vec3(0.05, 0.1, 0.26), sima); mat.roughnessNode = float(1); mat.emissiveNode = mix(mix(vec3(0.09, 0.05, 0.16), vec3(0.5, 0.2, 0.13), smoothstep(-24, 32, vy)), vec3(0.015, 0.05, 0.14), sima);
    const m = new THREE.Mesh(this.grid(5200, 200), mat); m.frustumCulled = false; m.receiveShadow = false; this.root.add(m); this.follow.push({ o: m, dy });
  }
  private sea(dy: number) {
    const mat = new THREE.MeshStandardNodeMaterial(); const g: V = Fn(() => { const p = positionWorld.xz, e = 0.35, f = (q: V) => mx_noise_float(vec3(q.mul(0.022), time.mul(0.3))).mul(7).add(mx_noise_float(vec3(q.mul(0.12), time.mul(0.6))).mul(1.5)), a = f(p); return vec3(f(p.add(vec2(e, 0))).sub(a).div(e), 0, f(p.add(vec2(0, e))).sub(a).div(e)); })();
    mat.colorNode = vec3(0.012, 0.02, 0.045); mat.roughnessNode = float(0.06); mat.metalnessNode = float(0.15); mat.normalNode = gradNormal(g.mul(0.7), positionWorld); mat.emissiveNode = vec3(0.02, 0.3, 0.28).mul(pow(max(mx_noise_float(vec3(positionWorld.xz.mul(0.02), time.mul(0.1))), 0), 3).mul(1.5));
    const m = new THREE.Mesh(this.grid(6000, 60), mat); m.frustumCulled = false; this.root.add(m); this.follow.push({ o: m, dy });
  }
  lods: { g: THREE.Group; M: THREE.Matrix4[]; p: THREE.Vector3[]; r: number[]; on: Uint8Array; slot: Int16Array; a: THREE.InstancedMesh[]; b: THREE.InstancedMesh[] }[] = []; private turn = 0; private lotes: Lote[] = []; private alcance = 1400; private mira = new THREE.Vector3(0, 0, -1); private oo: number[] = [];
  /** Reparte cada pieza entre su malla completa y la ligera según la distancia, con histéresis para que no parpadee; las que quedan fuera de alcance o tan atrás que ya no dan sombra, en ninguna. */
  private detail() {
    const c = uShip.value, F = this.mira, f = this.turn++; for (let k = 0; k < this.lods.length; k++) { if (f > 2 && (k + f) % 6) continue; const L = this.lods[k]; if (!L.g.visible) continue; let ch = f < 2; for (let i = 0; i < L.p.length; i++) { const p = L.p[i], R = L.r[i], e = L.on[i], d = p.distanceTo(c), z = (p.x - c.x) * F.x + (p.y - c.y) * F.y + (p.z - c.z) * F.z, n = d < R * (e === 1 ? 1.15 : 1) && z > (e === 1 ? -36 : -28) - R * 0.4 ? 1 : d > this.alcance + 600 + R + (e === 2 ? 0 : 40) || z < (e === 2 ? -360 : -400) - Math.abs(R) ? 2 : 0; if (n !== L.on[i]) { L.on[i] = n; L.slot[i] = -1; ch = true; } } if (!ch) continue;
      // cada copia conserva su número mientras quepa: de él salen las ventanas encendidas, y si se corren cambian las de todas las torres a la vez
      for (let q = 0; q < 2; q++) { const ms = q ? L.a : L.b, N = L.M.length; let n = 0, h = 0; for (let i = 0; i < N; i++) if (L.on[i] === q) n++; OCUPA.fill(0, 0, n); for (let i = 0; i < N; i++) if (L.on[i] === q) { if (L.slot[i] >= 0 && L.slot[i] < n) OCUPA[L.slot[i]] = 1; else L.slot[i] = -1; }
        for (let i = 0; i < N; i++) { if (L.on[i] !== q) continue; if (L.slot[i] < 0) { while (OCUPA[h]) h++; OCUPA[h] = 1; L.slot[i] = h; } for (const m of ms) m.setMatrixAt(L.slot[i], L.M[i]); } for (const m of ms) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; } } }
  }
  private planet() {
    const mat = new THREE.MeshBasicNodeMaterial(); mat.fog = false; const n: V = normalize(positionLocal), l = max(dot(n, uSun), 0), q = n.mul(vec3(1.2, 7, 1.2)), b = mx_fractal_noise_float(q.add(mx_noise_float(n.mul(3)).mul(0.6)), 5).mul(0.5).add(0.5), rim = pow(max(float(1).sub(abs(dot(n, normalize(cameraPosition.sub(positionWorld))))), 0), 3);
    mat.colorNode = mix(vec3(0.28, 0.12, 0.06), vec3(0.85, 0.6, 0.38), b).mul(pow(l, 0.8).mul(1.7).add(0.004)).add(vec3(1, 0.6, 0.35).mul(rim.mul(l.add(0.04)).mul(0.9)));
    const g = new THREE.Group(), s = new THREE.Mesh(new THREE.SphereGeometry(1100, 96, 64), mat); s.frustumCulled = false; const rm = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }); rm.fog = false; const r = positionLocal.xy.length().sub(1450).div(1100), bands = mx_noise_float(vec3(r.mul(38), 1, 2)).mul(0.5).add(0.5).mul(mx_noise_float(vec3(r.mul(9), 4, 2)).mul(0.5).add(0.7)); rm.colorNode = vec4(vec3(0.95, 0.78, 0.6).mul(bands).mul(0.75), bands.mul(smoothstep(0, 0.05, r)).mul(smoothstep(1, 0.85, r)));
    const ring = new THREE.Mesh(new THREE.RingGeometry(1450, 2550, 180, 1), rm); ring.rotation.set(1.25, 0.25, 0); ring.frustumCulled = false; g.add(s, ring); this.root.add(g); this.follow.push({ o: g, dy: 1e9 });
  }
  /** Guion de color: interpola la hora del nivel según lo recorrido. Solo toca uniformes. */
  mood = { sunI: 1, key: 0.18, sat: 1, shadow: new THREE.Vector3(1, 1, 1), light: new THREE.Vector3(1, 1, 1) };
  private acts(s: number, scene: THREE.Scene) {
    const L = this.look, A = L.acts, k = Math.max(0, Math.min(1, s / this.lv.length)); let i = 0; while (i < A.length - 1 && A[i + 1]!.at <= k) i++; const a = A[i] ?? { at: 0 }, b = A[i + 1] ?? a, u = b === a ? 0 : (k - a.at) / (b.at - a.at), t = u * u * (3 - 2 * u), n = (f: 'sunI' | 'fogD' | 'key' | 'sat', d: number) => { const x = a[f] ?? d, y = b[f] ?? d; return x + (y - x) * t; }, c = (o: THREE.Color, f: 'sunCol' | 'fog' | 'fogSun' | 'zenith' | 'tint', d: number) => o.set(a[f] ?? d).lerp(CB.set(b[f] ?? d), t), v = (o: THREE.Vector3, f: 'shadow' | 'light', d: [number, number, number]) => o.set(...(a[f] ?? d)).lerp(VB.set(...(b[f] ?? d)), t);
    c(this.sun.color, 'sunCol', L.sunCol); c(uFogCol.value, 'fog', L.fog); c(uFogSun.value, 'fogSun', L.fogSun); c(uZen.value, 'zenith', L.zenith); c(uTint.value, 'tint', L.tint); uFogD.value = n('fogD', L.fogD); const M = this.mood; M.sunI = n('sunI', L.sunI); M.key = n('key', L.key); M.sat = n('sat', L.sat); v(M.shadow, 'shadow', L.shadow); v(M.light, 'light', L.light); this.sun.intensity = M.sunI;
    const sk = ((a.sky ?? L.skyGain) * (1 - t) + (b.sky ?? L.skyGain) * t); uSkyGain.value = sk; scene.environmentIntensity = L.envGain * (0.35 + 0.65 * sk / L.skyGain) * ((a.env ?? 1) * (1 - t) + (b.env ?? 1) * t);
  }
  update(s: number, cam: THREE.Vector3, dist: number, scene: THREE.Scene, ojo: THREE.Camera) { this.acts(s, scene); this.vista?.update(s, cam);
    for (const c of this.chunks) { c.g.visible = c.s1 > s - 60 && c.s0 < s + dist; const sh = c.s0 < s + 260; for (const m of c.g.children as any[]) if (m.userData.sh) m.castShadow = sh; } this.alcance = dist; ojo.getWorldDirection(this.mira); this.detail(); capas(this.lotes, ojo, (this.sun.shadow as any).shadowNode?.lights); const o = this.oo; this.ground.at(s, 0, 0, o); uFogY.value += (o[1] + this.look.fogBase - uFogY.value) * 0.05;
    for (const f of this.follow) { if (f.dy > 1e8) f.o.position.set(cam.x - 1500, cam.y + 250, cam.z - 4200); else { f.o.position.set(Math.round(cam.x / 40) * 40, o[1] + f.dy, Math.round(cam.z / 40) * 40); this.root.userData.off?.value.copy(f.o.position); } }
  }
  dispose() { this.root.traverse((x: any) => { if (x.isInstancedMesh) x.dispose(); else if (x.isMesh) x.geometry.dispose(); }); this.root.removeFromParent(); }
}
