import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { shared, sharedArray } from './shared.ts';
import { adsTexture } from './ads.ts';
import { bytes } from './hilo.ts';
import { uFogCol, uFogSun, uSun, uZen } from './environment.ts';
import type { WorldLook } from './worlds.ts';
const { diffuseColor, emissive, cameraPosition, cameraViewMatrix, If, inverseSqrt, reflect, positionViewDirection, Fn, Loop, abs, attribute, cross, dFdx, dFdy, dot, float, mix, int, normalGeometry, normalView, normalize, positionGeometry, positionView, positionWorld, sign, smoothstep, texture, time, uniform, uv, vec2, vec3, vec4, fract, floor, sin, max, min, pow, clamp, mx_noise_float, step, select, varying, instanceIndex, exp, fwidth, output, normalWorld, reflectVector } = TSL as any;

export const SLOTS = ['metal_plate', 'metal_painted', 'rust', 'steel', 'brass', 'concrete', 'sandstone', 'rock', 'basalt', 'ice', 'snow', 'coral', 'moss', 'asphalt', 'fabric', 'grate', 'lava', 'sand'];
const METAL: Record<string, number> = { metal_plate: 0.75, metal_painted: 0.15, rust: 0.3, steel: 1, brass: 1, grate: 0.8 };
/** metros por repetición de textura */
const TILE: Record<string, number> = { metal_plate: 4, metal_painted: 5, rust: 3, steel: 3, brass: 2.5, concrete: 6, sandstone: 5, rock: 9, basalt: 7, ice: 8, snow: 8, coral: 5, moss: 5, asphalt: 4, fabric: 1.5, grate: 3, lava: 9, sand: 7 };
/** Cómo responde cada superficie a la luz: rugosidad de lo que sobresale (pulido por el roce), rugosidad de lo hundido (sucio) y cuánto chorretón de óxido o agua le cae. */
const TACTO: Record<string, [number, number, number]> = { metal_plate: [0.24, 0.62, 0.7], metal_painted: [0.2, 0.5, 0.9], rust: [0.7, 0.98, 0.3], steel: [0.15, 0.42, 0.35], brass: [0.13, 0.42, 0.5], concrete: [0.7, 0.97, 0.8], sandstone: [0.76, 0.98, 0.25], rock: [0.58, 0.96, 0.2], basalt: [0.3, 0.86, 0.15], ice: [0.05, 0.34, 0], snow: [0.5, 0.85, 0], coral: [0.36, 0.84, 0.2], moss: [0.8, 0.98, 0], asphalt: [0.5, 0.86, 0], fabric: [0.8, 1, 0.3], grate: [0.28, 0.68, 0.5], lava: [0.28, 0.8, 0], sand: [0.8, 0.98, 0] };
const uTacto = sharedArray(SLOTS.map((s) => new THREE.Vector4(...TACTO[s]!, 0)), 'vec4');
const N = 1024;
type V = any;
/** [capa, metros por repetición, metal, clase] por vértice. Clase: 0 superficie, 1 y 2 luz, 3 cristal, 4 goma. */
export const slotCode = (s: string): number[] => (s === 'glow' ? [0, 4, 0, 1] : s === 'glow2' ? [0, 4, 0, 2] :  s === 'glass' ? [3, 4, 1, 3] : s === 'rubber' ? [14, 1, 0, 4] : [Math.max(0, SLOTS.indexOf(s)), TILE[s] ?? 4, METAL[s] ?? 0, 0]);

export const uSpeed = shared(0), uBeat = shared(0), uSnowCover = shared(0), uWet = shared(0), uShip = shared(new THREE.Vector3()), uAccent = shared(new THREE.Color()), uLine = shared(new THREE.Color()), uInlay = shared(new THREE.Color()), uCb = shared(0), uLamp = shared(1), uHunt = shared(new THREE.Vector4(-9999, 0, 0, 0));

/** Luces que la pista refleja como vetas alargadas (se calculan en su sombreador: no son luces de la escena). 0-3 explosiones, 4-5 toberas, 6-11 focos de los dos arcos siguientes. xyz y fuerza; color y tamaño en metros. */
const luz = Array.from({ length: 12 }, () => new THREE.Vector4(0, -9999, 0, 0)), luzC = Array.from({ length: 12 }, () => new THREE.Vector4(1, 0.4, 0.1, 1)), uLuz: V = sharedArray(luz, 'vec4'), uLuzC: V = sharedArray(luzC, 'vec4'), fuego = Array.from({ length: 4 }, () => [0, 9] as [number, number]), uNave = shared(new THREE.Vector4(0, -9999, 0, 0)), FP = new THREE.Vector3();
const burns = Array.from({ length: 8 }, () => new THREE.Vector4(0, -9999, 0, 0.01)), burnT = Array.from({ length: 8 }, () => new THREE.Vector4()), uBurn: V = sharedArray(burns, 'vec4'), uBurnT: V = sharedArray(burnT, 'vec4'); let si = 0;
/** Fogonazo que ilumina la pista (se calcula en su sombreador: no es una luz de la escena). */
export const lightUp = (p: THREE.Vector3, k: number, c: [number, number, number]) => { let i = 0; for (let j = 1; j < 4; j++) if (luz[j]!.w < luz[i]!.w) i = j; luz[i]!.set(p.x, p.y, p.z, k); luzC[i]!.set(c[0], c[1], c[2], 1 + k * 0.05); fuego[i]![0] = k; fuego[i]![1] = 0; };
/** Suma en `o[2]` y `o[3]` lo que llega de los fogonazos por la izquierda y por la derecha de una cámara (`e`, su matriz): es la luz del panel de mando. */
export const porLados = (e: ArrayLike<number>, o: number[]) => { for (let i = 0; i < 4; i++) { const l = luz[i]!; if (l.w < 0.3) continue; const x = l.x - e[12]!, y = l.y - e[13]!, z = l.z - e[14]!, d2 = x * x + y * y + z * z, r = (x * e[0]! + y * e[1]! + z * e[2]!) / Math.sqrt(d2 + 1), E = (l.w * 46) / (d2 + 150); o[2] = Math.min(1, o[2]! + E * Math.min(1, Math.max(0.07, 0.52 - 1.4 * r))); o[3] = Math.min(1, o[3]! + E * Math.min(1, Math.max(0.07, 0.52 + 1.4 * r))); } };
/** La nave: dónde da su sombra de contacto y dónde arden sus toberas. */
export const nave = (p: THREE.Vector3 | null, a: THREE.Vector3, b: THREE.Vector3, k: number, c: THREE.Color) => { if (!p) { uNave.value.y = -9999; luz[4]!.w = luz[5]!.w = 0; return; } uNave.value.set(p.x, p.y, p.z, 1); luz[4]!.set(a.x, a.y, a.z, k); luz[5]!.set(b.x, b.y, b.z, k); luzC[4]!.set(c.r, c.g, c.b, 0.45); luzC[5]!.copy(luzC[4]!); };
/** Los tres focos del arco `n` (0 o 1), reflejados en la pista desde lejos. */
export const focos = (n: number, p: THREE.Vector3, q: THREE.Quaternion, k: number, c: THREE.Color) => { for (let j = 0; j < 3; j++) { FP.set((j - 1) * 9.5, j === 1 ? 14 : 12.6, 0).applyQuaternion(q).add(p); luz[6 + n * 3 + j]!.set(FP.x, FP.y, FP.z, k); luzC[6 + n * 3 + j]!.set(c.r, c.g, c.b, 0.8); } };
/** Quemadura que queda en la pista, al rojo al principio. */
export const scorch = (p: THREE.Vector3, r: number) => { const i = si++ % 8; burns[i]!.set(p.x, p.y, p.z, r); burnT[i]!.x = 1; };
export const coolDown = (dt: number) => { for (let i = 0; i < 4; i++) { const f = fuego[i]!, t = (f[1] += dt); luz[i]!.w = t > 3 ? 0 : f[0] * (0.7 * Math.exp(-5.2 * t) + 0.3 * Math.exp(-1.1 * t) * (1 + 0.25 * Math.sin(t * 37 + i * 2) * Math.sin(t * 23))); } /* tras el fogonazo, la bola sigue ardiendo */ for (const b of burnT) b.x *= Math.exp(-1.5 * dt); };
const spotP = shared(new THREE.Vector4(0, -9999, 0, 1)), spotK = shared(0);
/** Charco de luz del foco que te busca (uno solo): también vive en el sombreador de la pista. */
export const setSpot = (_: number, p: THREE.Vector3 | null, r = 3, k = 0) => { if (!p) { spotK.value = 0; return; } spotP.value.set(p.x, p.y, p.z, r); spotK.value = k; };
export const clearBurns = () => { for (const b of burns) b.y = -9999; for (const b of luz) b.w = 0; for (const f of fuego) f[0] = 0; uNave.value.y = -9999; };

/** Ruido plano y barato para la pista: el de la biblioteca, repetido catorce veces, hacía que el sombreador tardase seis segundos en compilar. */
const n2: V = Fn(([p]: V) => { const i = floor(p), f = fract(p), w = f.mul(f).mul(f).mul(f.mul(f.mul(6).sub(15)).add(10)), h = (o: V): V => { const q = i.add(o), a: V = fract(vec3(q.x, q.y, q.x).mul(0.1031)).toVar(); a.addAssign(dot(a, a.yzx.add(33.33))); return fract(a.x.add(a.y).mul(a.z)); }; return mix(mix(h(vec2(0, 0)), h(vec2(1, 0)), w.x), mix(h(vec2(0, 1)), h(vec2(1, 1)), w.x), w.y).mul(1.7).sub(0.85); }).setLayout({ name: 'ruido2', type: 'float', inputs: [{ name: 'p', type: 'vec2' }] });
const nz = (v: V): V => n2(v.xy.add(v.z.mul(vec2(17.3, 9.1))));
/** Cuánto cielo se ve: 1 a cielo abierto, casi 0 dentro de un túnel. */
export const uCielo = shared(1);
/** Color del cielo en una dirección (horizonte, sol y cenit). Sirve para reflejos y contraluces sin gastar ni una textura. */
const cielo = (d: V): V => { const s = max(dot(d, uSun), 0).toVar(); return mix(mix(uFogCol, uFogSun, pow(s, 4).mul(0.85)), uZen, smoothstep(0.03, 0.55, d.y)).add(uFogSun.mul(pow(s, 60).mul(2))).mul(uCielo); };
/** El brillo de cada luz en un suelo más o menos pulido: a ras se estira hacia la cámara, como en una calle mojada. Suma también la luz que las explosiones dan a la pista. */
const vetas = (wp: V, color: V, rug: V, ao: V): V => Fn(() => {
  const N: V = normalWorld.toVar(), E: V = normalize(cameraPosition.sub(wp)).toVar(), nv: V = max(dot(N, E), 0.03).toVar(), a: V = max(rug.mul(rug), 0.012).toVar(), q = wp.sub((spotP as V).xyz).length().div((spotP as V).w), foco: V = exp(q.mul(q).mul(-1.9)).mul(smoothstep(1.3, 0.65, q)).add(smoothstep(0.5, 0.86, q).mul(smoothstep(1.16, 0.9, q)).mul(0.36)).mul(spotK).toVar() /* cae del centro al borde, y el suelo claro devuelve poco más que el oscuro: se lee en los dos y no tapa el dibujo */, dif: V = vec3(0.8, 0.92, 1).mul(foco).mul(0.16).mul(pow(dot(color, vec3(0.3, 0.6, 0.1)).max(0).add(0.04), -0.75)).toVar(), esp: V = vec3(0.8, 0.92, 1).mul(foco).mul(0.018).toVar();
  Loop({ start: int(0), end: int(12), type: 'int', condition: '<' }, ({ i }: V) => { const b: V = uLuz.element(i);
    If(b.w.greaterThan(0.02), () => { const c: V = uLuzC.element(i), v: V = b.xyz.sub(wp).toVar(), l2: V = dot(v, v).add(0.5).toVar(), l1: V = inverseSqrt(l2).toVar(), L: V = v.mul(l1).toVar(), nl: V = max(dot(N, L), 0).toVar(), H: V = normalize(L.add(E)).toVar(), nh: V = max(dot(N, H), 0).toVar(), A: V = min(a.add(c.w.mul(l1).mul(0.4)), 1).toVar(), A2 = A.mul(A), d: V = nh.mul(nh).mul(A2.sub(1)).add(1).toVar(), k = A.mul(0.5), vis = float(0.25).div(mix(nl, float(1), k).mul(mix(nv, float(1), k)).add(0.002)), F = pow(max(dot(L, H), 0).oneMinus().max(0), 5).mul(0.96).add(0.04), e: V = c.rgb.mul(b.w).mul(float(14).div(l2)).toVar();
      esp.addAssign(e.mul(A2.div(d.mul(d))).mul(vis).mul(F).mul(nl)); If(int(i).lessThan(int(4)), () => { dif.addAssign(c.rgb.mul(b.w).mul(float(14).div(l2.add(4.5))).mul(l2.div(l2.add(1500)).oneMinus())); }); }); });
  return color.mul(dif).add(min(esp, vec3(5)).mul(ao));
})();
/** Luz de las explosiones sobre las piezas cercanas (la pista la lleva en `vetas`). Sin explosión, cuatro comparaciones y nada más. */
const destello = (col: V): V => Fn(() => { const N: V = normalWorld, acc: V = vec3(0).toVar(); Loop({ start: int(0), end: int(4), type: 'int', condition: '<' }, ({ i }: V) => { const b: V = uLuz.element(i); If(b.w.greaterThan(0.05), () => { const v: V = b.xyz.sub(positionWorld).toVar(), l2: V = dot(v, v).add(4).toVar(); acc.addAssign(uLuzC.element(i).rgb.mul(b.w).mul(float(14).div(l2)).mul(max(dot(N, v).mul(inverseSqrt(l2)).mul(0.8).add(0.2), 0)).mul(l2.div(l2.add(2500)).oneMinus())); }); }); return col.mul(acc); })();
/** Lo que separa una pieza del fondo: canto a contraluz con el color del cielo de detrás y rebote de la luz que sube de las nubes o del suelo. */
const relieve = (col: V, ao: V, rug: V = float(0.6), mt: V = float(0)): V => { const lus: V = smoothstep(0.75, 0.15, rug).toVar(), f = pow(abs(dot(normalize(normalView), positionViewDirection)).oneMinus().max(0), mix(float(3.2), float(5), lus)).mul(mix(float(0.42), float(1.15), lus)), s = max(dot(reflectVector, uSun), 0), b = clamp(normalWorld.y.mul(-0.5).add(0.5), 0, 1); return uFogSun.mul(pow(s, 2.5)).mul(2.2).add(uFogCol.mul(0.22)).mul(f).add(col.mul(uFogCol.mul(0.8).add(uFogSun.mul(0.3))).mul(b.mul(b))).mul(uCielo).mul(ao).add(cielo(reflectVector).mul(smoothstep(-0.3, 0.08, reflectVector.y).mul(0.85).add(0.15)).mul(mix(vec3(0.03), col, mt)).mul(lus.mul(lus)).mul(mt.mul(0.6).add(0.4)).mul(ao)); };
/** Edad de una pieza: cantos comidos hasta el metal o la piedra viva, mugre en los huecos y chorretones por las caras verticales. */
const edad = (o: { col: V; rug: V; mt: V; alt: V; ao: V; canto: V; azar: V; llora: V; isM: V; pint: V }) => {
  const g = positionGeometry, n = normalGeometry, h = mix(g.x, g.z, step(0.6, abs(n.x))), pared = smoothstep(0.75, 0.35, abs(n.y)), z = nz(vec3(h.mul(2.3), g.y.mul(0.16), o.azar.mul(9))).mul(0.5).add(0.5).toVar(), z2 = nz(vec3(h.mul(0.7), g.y.mul(0.5), 3)).mul(0.5).add(0.5).toVar();
  const gasto = o.canto.mul(smoothstep(0.3, 0.62, o.alt.mul(0.5).add(z2.mul(0.55)))).toVar(), hueco = o.ao.mul(o.ao).toVar(), llanto = smoothstep(0.5, 0.86, z).mul(pared).mul(smoothstep(0.25, 0.7, z2.add(0.12))).mul(o.llora).mul(gasto.oneMinus()).toVar(), m = o.isM.add(o.pint).min(1);
  let col: V = mix(o.col, mix(o.col.mul(1.75).add(0.02), vec3(0.6, 0.58, 0.55), m), gasto.mul(mix(float(0.55), float(0.85), m))); // canto: metal vivo en lo metálico, rotura clara en la piedra
  col = mix(col, mix(col.mul(vec3(0.42, 0.4, 0.38)), vec3(0.2, 0.075, 0.025).mul(o.alt.add(0.45)), m), llanto.mul(0.72));
  col = col.mul(mix(vec3(0.2, 0.185, 0.17), vec3(1), hueco)); // mugre en los huecos
  return { col, rug: mix(mix(mix(o.rug, float(0.9), hueco.oneMinus().mul(0.7)), float(0.88), llanto.mul(0.8)), mix(float(0.7), float(0.26), m), gasto), mt: mix(o.mt.mul(llanto.mul(0.85).oneMinus()).mul(hueco.mul(0.5).add(0.5)), float(1), gasto.mul(m)) };
};
/** Reparte por los vértices la luz que les llega de los rótulos y bulbos de su propia pieza: color.a pasa de 1 hacia arriba (acento) o hacia abajo (línea). Se calcula una vez al cargar. */
export const resplandor = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const P = g.attributes.position!.array, Nn = g.attributes.normal!.array, S = g.attributes.aSlot!.array, C = g.attributes.color!.array as Float32Array, n = S.length / 4, F: number[][] = []; for (let i = 0; i + 2 < n; i += 3) { const k = S[i * 4 + 3]!; if (k !== 1 && k !== 2) continue; const q = i * 3, ax = P[q + 3]! - P[q]!, ay = P[q + 4]! - P[q + 1]!, az = P[q + 5]! - P[q + 2]!, bx = P[q + 6]! - P[q]!, by = P[q + 7]! - P[q + 1]!, bz = P[q + 8]! - P[q + 2]!; F.push([P[q]! + (ax + bx) / 3, P[q + 1]! + (ay + by) / 3, P[q + 2]! + (az + bz) / 3, Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / 2, k === 1 ? 1 : -1]); }
  if (!F.length) return g; const paso = Math.max(1, Math.ceil(F.length / 28)), L: number[][] = []; for (let i = 0; i < F.length; i += paso) { const c = [0, 0, 0, 0, F[i]![4]!]; for (let j = i; j < Math.min(F.length, i + paso); j++) { const f = F[j]!, a = f[3]! + 1e-6; c[0]! += f[0]! * a; c[1]! += f[1]! * a; c[2]! += f[2]! * a; c[3]! += a; } L.push([c[0]! / c[3]!, c[1]! / c[3]!, c[2]! / c[3]!, c[3]!, c[4]!]); }
  for (let i = 0; i < n; i++) { if (S[i * 4 + 3]) continue; const q = i * 3; let e = 0; for (const l of L) { const x = l[0]! - P[q]!, y = l[1]! - P[q + 1]!, z = l[2]! - P[q + 2]!, d2 = x * x + y * y + z * z + 0.12, c = (x * Nn[q]! + y * Nn[q + 1]! + z * Nn[q + 2]!) / Math.sqrt(d2) * 0.75 + 0.25; if (c > 0) e += (l[4]! * l[3]! * c) / (d2 * 3.14); } C[i * 4 + 3] = 1 + Math.max(-0.9, Math.min(0.9, e)); }
  return g;
};
/** Hombro suave del brillo, conservando el color: el sol y los focos hacen destello en la pista, no un agujero blanco. */
const blando = (a: number, r: number, sol = 1): V => Fn(() => {
  const c: V = output.rgb.toVar(), cae = (m: V, al: V, rl: V): V => { const e: V = max(m.sub(al), 0).toVar(); return min(m, al).add(e.div(e.div(rl).add(1))).div(m); };
  // en hielo, nieve y losa clara el tope de la luz recibida es más bajo: el dibujo del suelo se sigue viendo bajo los focos
  const cl: V = smoothstep(0.2, 0.6, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))).toVar(), lit: V = max(c.sub(emissive), 0).toVar(), ml: V = max(max(lit.r, lit.g), max(lit.b, 1e-4)).toVar();
  c.subAssign(lit.mul(cae(ml, float(0.42), float(0.5)).oneMinus()).mul(cl)); c.subAssign(lit.mul(min(pow(ml.div(0.4), -0.7), 1).oneMinus()).mul(cl.oneMinus())); /* suelo oscuro con el sol a ras: comprimido con una potencia y no con un tope, así el dibujo sigue ahí en vez de quedar en blanco */ if (sol < 1) c.subAssign(lit.mul(smoothstep(320, 80, positionView.z.negate())).mul(1 - sol)); // la escoria no devuelve el sol a ras
  const m: V = max(max(c.r, c.g), max(c.b, 1e-4)).toVar(); return vec4(c.mul(cae(m, float(a), float(r))), output.a);
})();

export class Materials {
  c!: THREE.DataArrayTexture; n!: THREE.DataArrayTexture; m!: THREE.DataArrayTexture; lavaE!: THREE.Texture;
  cache = new Map<string, THREE.MeshStandardNodeMaterial>();
  async load(aniso: number, onP: (p: number) => void) {
    const mk = (srgb: boolean) => { const t = new THREE.DataArrayTexture(new Uint8Array(N * N * 4 * SLOTS.length), N, N, SLOTS.length); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; return t; };
    this.c = mk(true); this.n = mk(false); this.m = mk(false); let done = 0;
    const jobs: Promise<void>[] = [];
    SLOTS.forEach((s, i) => { for (const [k, t] of [['c', this.c], ['n', this.n], ['m', this.m]] as const) jobs.push((async () => {
      (t.image.data as Uint8Array).set(await bytes(`${import.meta.env.BASE_URL}tex/${s}_${k}.jpg`, N, true), i * N * N * 4); onP(++done / (SLOTS.length * 3));
    })()); });
    await Promise.all(jobs); this.c.needsUpdate = this.n.needsUpdate = this.m.needsUpdate = true;
  }
  /** Muestreo triplanar en espacio de la pieza, con relieve por gradiente de superficie (válido también en instancias). */
  tri(slot: string | V, o: { tile?: number | V; pos?: V; nor?: V; bump?: V } = {}) {
    const L = typeof slot === 'string' ? SLOTS.indexOf(slot) : slot, pos: V = (o.pos ?? positionGeometry), nor: V = (o.nor ?? normalGeometry), k: V = o.tile !== undefined && typeof o.tile !== 'number' ? float(1).div(o.tile) : 1 / ((o.tile as number) ?? TILE[slot as string]);
    const p = pos.mul(k), an = abs(nor), w0 = pow(an, vec3(6)), w = w0.div(w0.x.add(w0.y).add(w0.z)).toVar();
    const ux = p.zy, uy = p.xz, uz = p.xy, S = (t: THREE.Texture, u: V) => texture(t, u).depth(L);
    const col = S(this.c, ux).rgb.mul(w.x).add(S(this.c, uy).rgb.mul(w.y)).add(S(this.c, uz).rgb.mul(w.z));
    const orm = S(this.m, ux).rgb.mul(w.x).add(S(this.m, uy).rgb.mul(w.y)).add(S(this.m, uz).rgb.mul(w.z));
    const d = (u: V) => S(this.n, u).xy.mul(2).sub(1).negate();
    const dx = d(ux), dy = d(uy), dz = d(uz);
    const g = vec3(0, dx.y, dx.x).mul(w.x).add(vec3(dy.x, 0, dy.y).mul(w.y)).add(vec3(dz.x, dz.y, 0).mul(w.z)).mul(o.bump ?? 1);
    // microrrelieve: a menos de 30 m entra la misma superficie a escala menor, con derivadas explícitas para no marcar costuras
    const near = smoothstep(32, 7, positionView.z.negate()).toVar(), px = dFdx(p), py = dFdy(p), ax = step(0.5, w.x), az = step(0.5, w.z).mul(ax.oneMinus()), pickUv = (v: V) => mix(mix(v.xz, v.xy, az), v.zy, ax), DK = 5.7, ud = pickUv(p).mul(DK), S2 = (t: THREE.Texture) => texture(t, ud).grad(pickUv(px).mul(DK), pickUv(py).mul(DK)).depth(L);
    const n2 = S2(this.n).xy.mul(2).sub(1).negate().mul(near).mul(0.75), h2 = S2(this.m).b, g2 = mix(mix(vec3(n2.x, 0, n2.y), vec3(n2.x, n2.y, 0), az), vec3(0, n2.y, n2.x), ax);
    return { col: col.mul(mix(float(1), h2.mul(0.7).add(0.65), near.mul(0.7))).toVar(), orm: orm.toVar(), nrm: gradNormal(g.add(g2.mul(o.bump ?? 1)), pos) };
  }
  /** Material de pieza del kit según su ranura. */
  slot(slot: string, tint = 0xffffff, look?: WorldLook, extra: { tile?: number; key?: string; double?: boolean; weather?: boolean } = {}): THREE.MeshStandardNodeMaterial {
    const key = [slot, tint, extra.key ?? '', extra.tile ?? 0, look?.name ?? ''].join('|'); const c = this.cache.get(key); if (c) return c;
    const mat = new THREE.MeshStandardNodeMaterial(); mat.name = key;
    const vc: V = attribute('color', 'vec4');
    if (slot === 'kit') return this.kit(mat, key, tint, look, extra.key === 'raider');
    if (slot === 'screen') { // valla publicitaria: anuncio que cambia cada siete segundos, con su trama de diodos y algún fallo
      const lp: V = positionGeometry, au = vec2(lp.x.div(11.2).add(0.5), lp.y.sub(4.1).div(6.2)), turn = floor(time.div(7).add(varying(float(instanceIndex)).mul(2.7))), ad = fract(sin(turn.mul(91.7)).mul(437.5)).mul(8).floor(), gl2 = step(0.965, fract(sin(floor(time.mul(11)).add(floor(au.y.mul(9))).mul(12.98)).mul(4375.5))), ux = clamp(fract(au.x.add(gl2.mul(0.06))), 0.004, 0.996), led = abs(fract(au.mul(vec2(220, 126))).sub(0.5)), dotk = smoothstep(0.5, 0.28, led.x.max(led.y)), far = smoothstep(26, 60, positionView.z.negate());
    const SC: V = texture(adsTexture(), vec2(ux.add(ad.mod(4)).div(4), clamp(au.y, 0.004, 0.996).add(float(1).sub(floor(ad.div(4)))).div(2))).rgb.mul(mix(dotk.mul(1.5), float(1), far)).mul(sin(au.y.mul(18).sub(time.mul(5))).mul(0.08).add(1)).mul(3.4);
      mat.colorNode = vec3(0.01); mat.roughnessNode = float(0.2); mat.emissiveNode = SC;
    } else if (slot === 'glow' || slot === 'glow2') {
      const col = look ? (slot === 'glow' ? uAccent : uLine) : uniform(new THREE.Color(slot === 'glow' ? 0x57e0d0 : 0xff7a59));
      mat.colorNode = vec3(0.02); mat.roughnessNode = float(0.4); mat.emissiveNode = col.mul(vc.b.mul(0.5).add(0.75)).mul(uniform(slot === 'glow' ? 5 : 4));
    } else if (slot === 'glass') {
      mat.colorNode = vec3(0.015, 0.03, 0.04); mat.roughnessNode = float(0.05); mat.metalnessNode = float(0.9); mat.envMapIntensity = 1.5;
    } else if (slot === 'rubber') { mat.colorNode = vec3(0.02).mul(vc.r); mat.roughnessNode = float(0.75); }
    else {
      const L: V = uniform(Math.max(0, SLOTS.indexOf(slot)), 'int'), s = this.tri(L, { tile: uniform(extra.tile ?? TILE[slot] ?? 4) }) /* como variables y no como números: así todas las superficies comparten sombreador */, ao = vc.r, edge = smoothstep(0.55, 0.95, vc.g), metal = METAL[slot] ?? 0, tc: V = (uTacto as V).element(L).toVar(), nrm: V = s.nrm, pint = slot === 'metal_painted' || slot === 'rust' ? 1 : 0;
      const E = edad({ col: s.col.mul(uniform(new THREE.Color(tint))).mul(vc.b.mul(0.22).add(0.89)), rug: mix(tc.y, tc.x, smoothstep(0.3, 0.8, s.orm.b)).mul(0.6).add(s.orm.g.mul(0.4)), mt: uniform(pint ? 0.05 : metal), alt: s.orm.b, ao, canto: edge, azar: vc.b, llora: tc.z, isM: uniform(metal > 0.5 ? 1 : 0), pint: uniform(pint) }); let col: V = E.col, rough: V = E.rug, mt: V = E.mt;
      if (look?.weather === 'snow' && slot !== 'ice') { const up = normalWorldUp(); const sn = smoothstep(0.55, 0.8, up.add(s.orm.b.mul(0.25)).sub(0.12)); col = mix(col, vec3(0.86, 0.9, 0.95), sn); rough = mix(rough, float(0.75), sn); mt = mt.mul(sn.oneMinus()); }
      if (look?.name === 'La Montaña Caída' && (slot === 'rock' || slot === 'sandstone')) { const g = smoothstep(0.72, 0.92, normalWorldUp().add(mx_noise_float(positionWorld.mul(0.12)).mul(0.25))); col = mix(col, vec3(0.16, 0.2, 0.05).mul(s.orm.b.add(0.5)), g.mul(0.8)); }
      if (look && look.wet > 0.5) { col = col.mul(0.65); rough = clamp(rough.mul(0.5), 0.08, 1); }
      mat.colorNode = col; mat.roughnessNode = clamp(rough, 0.06, 1); mat.metalnessNode = mt; mat.normalNode = nrm; mat.aoNode = s.orm.r.mul(ao); mat.emissiveNode = relieve(col, s.orm.r.mul(ao), rough, mt).add(destello(col));
      if (extra.key === 'flag') mat.emissiveNode = (mat.emissiveNode as V).add(uniform(new THREE.Color(tint)).mul(s.orm.b.mul(0.5).add(0.6)).mul(uFogSun.mul(max(dot(normalWorld, uSun).negate(), 0)).mul(0.75).add(uFogCol.mul(0.5)).add(0.05))); // la tela deja pasar la luz: a contraluz se enciende en vez de quedarse negra
    }
    if (extra.double) mat.side = THREE.DoubleSide;
    this.cache.set(key, mat); return mat;
  }
  /** Material único del kit: la capa de textura y la clase llegan por vértice. */
  private kit(mat: THREE.MeshStandardNodeMaterial, key: string, tint: number, look?: WorldLook, raid = false) {
    const vc: V = attribute('color', 'vec4'), sl: V = attribute('aSlot', 'vec4'), L: V = int(sl.x.add(0.5)), kind = sl.w, s = this.tri(L, { tile: sl.y }), ao = vc.r, edge = smoothstep(0.55, 0.95, vc.g), is = (a: number): V => step(abs(kind.sub(a)), 0.25);
    const tc: V = (uTacto as V).element(L).toVar(), isM = step(0.5, sl.z), pint = step(0.05, sl.z).mul(isM.oneMinus());
    const E = edad({ col: s.col.mul(uniform(new THREE.Color(raid ? 0xffffff : tint))).mul(vc.b.mul(0.22).add(0.89)), rug: mix(tc.y, tc.x, smoothstep(0.3, 0.8, s.orm.b)).mul(0.6).add(s.orm.g.mul(0.4)), mt: mix(sl.z, float(0.05), pint), alt: s.orm.b, ao, canto: edge, azar: vc.b, llora: tc.z, isM, pint }); let col: V = E.col, rough: V = E.rug, mt: V = E.mt;
    const isIce = step(abs(sl.x.sub(SLOTS.indexOf('ice'))), 0.25), isRock = step(abs(sl.x.sub(SLOTS.indexOf('rock'))), 0.25).add(step(abs(sl.x.sub(SLOTS.indexOf('sandstone'))), 0.25)).min(1);
    if (look?.weather === 'snow') { const sn = smoothstep(0.55, 0.8, normalWorldUp().add(s.orm.b.mul(0.25)).sub(0.12)).mul(isIce.oneMinus()); col = mix(col, vec3(0.86, 0.9, 0.95), sn); rough = mix(rough, float(0.75), sn); mt = mt.mul(sn.oneMinus()); }
    if (look?.name === 'La Montaña Caída') { const g = smoothstep(0.72, 0.92, normalWorldUp().add(mx_noise_float(positionWorld.mul(0.12)).mul(0.25))).mul(isRock); col = mix(col, vec3(0.16, 0.2, 0.05).mul(s.orm.b.add(0.5)), g.mul(0.8)); }
    if (look && look.wet > 0.5) { col = col.mul(0.65); rough = rough.mul(0.5); }
    const band = uniform(new THREE.Color(tint));
    if (raid) { // pintura de banda a brochazos sobre chatarra oscura: se distingue de la pista, del fondo y de tu nave
      const lum = dot(col, vec3(0.3, 0.55, 0.15)), z = mx_noise_float(positionGeometry.mul(1.7)).mul(0.5).add(0.5), coat = smoothstep(0.4, 0.48, vc.b.mul(0.75).add(z.mul(0.35))).mul(smoothstep(0.62, 0.4, s.orm.b.add(edge.mul(0.35)))).toVar();
      col = mix(mix(vec3(lum), col, 0.5).mul(0.55), band.mul(lum.mul(1.15).add(0.28)), coat.mul(0.9)); rough = mix(rough, float(0.38), coat); mt = mt.mul(coat.mul(0.9).oneMinus());
    }
    const g1 = is(1), g2 = is(2), gl = is(3), rb = is(4), any = g1.add(g2).add(gl).add(rb).min(1), A = look && !raid ? uAccent : uniform(new THREE.Color(raid ? 0xff1c08 : 0x57e0d0)), B = look && !raid ? uLine : uniform(new THREE.Color(raid ? 0xff5a10 : 0xff7a59));
    mat.colorNode = mix(col, vec3(0.015, 0.02, 0.025), any); mat.roughnessNode = clamp(mix(rough, mix(float(0.5), float(0.06), gl), any), 0.06, 1); mat.metalnessNode = mix(mt, gl.mul(0.9), any); mat.normalNode = normalize(mix(s.nrm, normalView, any)); mat.aoNode = mix(s.orm.r.mul(ao), float(1), any); // en la ciudad cada ventana elige entre luz fría, cálida y casi apagada
    let W: V = A.mul(4.5); if (!raid && look?.name.startsWith('Ciudad')) { const id = floor(vc.b.mul(255).add(0.5)).add(varying(float(instanceIndex)).mul(17)), h = fract(sin(id.mul(12.9898)).mul(43758.5)), h2 = fract(h.mul(77.7)); W = mix(mix(vec3(0.42, 0.72, 1).mul(1.6), vec3(1, 0.56, 0.22).mul(2.6), step(0.3, h)), A.mul(2.4), step(0.93, h)).mul(h2.mul(1.1).add(0.25)); W = mix(W, vec3(0.012, 0.018, 0.03), step(h, 0.92).mul(step(0.62, h))); } // cada ventana, entera, decide su luz
    { const nv = abs(dot(normalize(normalView), positionViewDirection)), body = pow(nv, 1.6).mul(0.8).add(0.2); mat.emissiveNode = W.mul(g1).add(B.mul(g2.mul(4))).mul(vc.b.mul(0.5).add(0.75)).mul(body).mul(/Monta/.test(look?.name ?? '') ? 0.42 : 1); } // el centro alumbra más que el canto: las bombillas y los bulbos tienen volumen
    if (!raid) mat.emissiveNode = (mat.emissiveNode as V).add(relieve(col, s.orm.r.mul(ao), rough, mt).add(destello(col)).add(col.add(0.015).mul(A.mul(4.5).mul(max(vc.a.sub(1), 0)).add(B.mul(4).mul(max(vc.a.oneMinus(), 0))))).mul(any.oneMinus())); // y la luz de sus propios rótulos, que tiñe lo de alrededor
    if (raid) mat.emissiveNode = (mat.emissiveNode as V).mul(1.8).add(col.mul((look?.sunI ?? 5) > 4 ? 0.17 : 0.36).mul(ao.mul(ao).mul(0.75).add(0.25)).add(relieve(col, s.orm.r.mul(ao), rough, mt)).add(destello(col)).mul(any.oneMinus())).add(band.mul(pow(abs(dot(normalize(normalView), positionViewDirection)).oneMinus().max(0), 4).mul(0.5))); // menos luz propia y más de la escena: chapa pintada, no plástico
    this.cache.set(key, mat); return mat;
  }
  uvSet(slot: string, u: V) { const L = SLOTS.indexOf(slot), S = (t: THREE.Texture) => texture(t, u).depth(L); const near = smoothstep(30, 6, positionView.z.negate()), u2 = u.mul(4.7), n2 = texture(this.n, u2).depth(L).xy.mul(2).sub(1).mul(near).mul(0.6), h2 = texture(this.m, u2).depth(L).b; return { col: S(this.c).rgb.mul(mix(float(1), h2.mul(0.7).add(0.65), near.mul(0.65))).toVar(), orm: S(this.m).rgb.toVar(), n: S(this.n).xyz.mul(2).sub(1).add(vec3(n2, 0)).toVar() }; }

  /** Cubierta de la pista. uv en metros (x transversal, y a lo largo); aEdge distancia al borde lateral; aEnd distancia a los extremos. */
  deck(surf: string, look: WorldLook): THREE.MeshStandardNodeMaterial {
    const key = 'deck|' + surf + look.name; const hit = this.cache.get(key); if (hit) return hit;
    const mat = new THREE.MeshStandardNodeMaterial(); mat.name = key;
    const u: V = uv(), aE: V = attribute('aEdge', 'vec2'), edge = aE.x, end = aE.y, rn: V = attribute('aRnd', 'float'), rnd: V = fract(rn), lvl: V = floor(rn);
    const base = { impulso: 'metal_plate', escarcha: 'ice', iman: 'steel', resonante: 'brass', brasa: 'lava', cristal: 'ice', freno: 'grate' }[surf] ?? look.deck;
    const tile = TILE[base] * (surf === 'normal' ? 1.2 : 1); const s = this.uvSet(base, u.div(tile));
    if (surf === 'normal' && look.deck === 'metal_painted') s.col = mix(s.col, vec3(0.78, 0.76, 0.73), 0.6);
    const macro = nz(vec3(u.mul(0.07), rnd.mul(9))).mul(0.5).add(0.5);
    let col: V = s.col.mul(uniform(new THREE.Color(surf === 'normal' ? look.deckTint : 0xffffff))).mul(macro.mul(0.35).add(0.8)), rough: V = s.orm.g, metal: V = float((METAL[base] ?? 0) * 0.8), em: V = vec3(0), nxy: V = s.n.xy, ao: V = s.orm.r;
    // placas soldadas al tresbolillo, cada una de su padre: junta hundida con labio, tornillos y tono propio
    const PX = look.deck === 'sandstone' ? 6 : 6, PY = look.deck === 'sandstone' ? 9 : look.deck === 'asphalt' ? 36 : 18, row = u.x.add(303).div(PX), pu = vec2(row, u.y.div(PY).add(floor(row).mul(0.37))), pc0 = floor(pu), pf0 = fract(pu).sub(0.5), pf = abs(pf0).mul(vec2(PX, PY)), jx = float(PX / 2).sub(pf.x), jy = float(PY / 2).sub(pf.y), jd = min(jx, jy), joint = smoothstep(0.012, 0.045, jd).toVar(), pr = fract(sin(dot(pc0, vec2(12.98, 78.2))).mul(43758.5)).toVar(), pr2 = fract(pr.mul(57.31));
    const inl: V = uInlay, nearD = smoothstep(90, 25, positionView.z.negate()).toVar(); let tone: V = float(1), wear: V = float(0);
    if (surf === 'normal') {
      const gray = s.col.r.add(s.col.g).add(s.col.b).div(3), scr = nz(vec3(u.x.mul(9), u.y.mul(0.14), 3)).mul(0.5).add(0.5), fine = nz(vec3(u.x.mul(38), u.y.mul(0.5), 9)).mul(0.5).add(0.5), grime = nz(vec3(u.mul(vec2(0.35, 0.11)), 5)).mul(0.5).add(0.5);
      // acabado propio: unas pulidas y casi negras, otras satinadas y algún parche mate. Todas algo vencidas: el brillo rasante las dibuja una a una
      const pul = step(0.55, pr2).mul(look.deck === 'sandstone' ? 0.6 : 1), mate = step(pr2, 0.16), rT: V = s.orm.g, vence = smoothstep(210, 70, positionView.z.negate());
      tone = pr.mul(0.34).add(0.8); col = col.mul(tone).mul(mix(mix(float(0.58), float(0.36), pul), float(0.8), mate)).mul(mix(float(0.1), float(1), joint)); ao = ao.mul(joint); rough = mix(mix(rT.mul(0.4).add(0.2), rT.mul(0.18).add(0.09), pul), rT.mul(0.2).add(0.6), mate).add(macro.sub(0.5).mul(0.14)).add(grime.sub(0.5).mul(0.2));
      nxy = nxy.mul(pul.mul(0.5).oneMinus()).add(vec2(pr.sub(0.5), fract(pr.mul(91.7)).sub(0.5)).mul(0.034).add(pf0.mul(0.034).mul(sign(pr2.sub(0.42)))).mul(vence)); metal = metal.mul(mix(float(0.55), float(1), step(0.35, pr2)));
      // labio de la junta y tornillos: relieve de verdad en la normal
      const lip = smoothstep(0.16, 0.05, jd).mul(joint).mul(nearD), sx = step(jx, jy); nxy = nxy.add(vec2(sign(pf0.x).mul(sx), sign(pf0.y).mul(sx.oneMinus())).mul(lip).mul(0.55));
      if (look.deck !== 'asphalt' && look.deck !== 'sandstone') { const bv = vec2(jx.sub(0.24), abs(fract(u.y.div(1.5)).sub(0.5)).mul(1.5)), bd = bv.length(), bolt = smoothstep(0.075, 0.055, bd); nxy = nxy.add(bv.div(bd.add(0.01)).mul(smoothstep(0.03, 0.07, bd)).mul(bolt).mul(nearD).mul(0.8)); col = mix(col, vec3(0.3), bolt.mul(0.6).mul(nearD)); metal = mix(metal, float(1), bolt.mul(nearD)); }
      // cada piso lleva su pintura, gastada hasta el metal: 1 color del mundo, 2 marfil, 3 color de línea
      const f1 = step(0.5, lvl).mul(step(lvl, 1.5)), f2 = step(1.5, lvl).mul(step(lvl, 2.5)), f3 = step(2.5, lvl), coat = f1.add(f2).add(f3), soft = (c: V) => mix(vec3(c.r.mul(0.3).add(c.g.mul(0.5)).add(c.b.mul(0.2))), c, 0.62), pcol = soft(inl).mul(0.36).mul(f1).add(vec3(0.62, 0.6, 0.55).mul(f2)).add(soft(uLine).mul(0.36).mul(f3));
      wear = smoothstep(0.42, 0.7, scr.mul(0.3).add(grime.mul(0.38)).add(nz(vec3(u.mul(1.3), 31)).mul(0.5).add(0.5).mul(0.32)).add(smoothstep(0.5, 0.05, jd).mul(0.22))).toVar(); /* carriles alternos y arcenes: un suelo pintado entero no dejaba ver por dónde se pisa */ const lj = abs(fract(u.x.add(303).div(6)).sub(0.5)).mul(6).sub(3).abs(), franja = max(step(0.5, fract(u.x.add(303).div(12))), smoothstep(1.75, 1.6, edge)).mul(smoothstep(0.24, 0.34, lj)), paint = coat.mul(wear.mul(0.85).oneMinus()).mul(franja.mul(0.88).add(0.12)); col = mix(col, pcol.mul(gray.mul(0.8).add(0.55)).mul(tone).mul(joint.mul(0.75).add(0.25)), paint); metal = mix(metal, float(0.1), paint); rough = mix(rough, float(0.38).add(gray.mul(0.2)), paint);
      // trazada: goma quemada y hollín en dos bandas que serpentean, arañazos brillantes y manchas de aceite
      const lane0 = abs(fract(u.x.add(303).div(6)).sub(0.5)).mul(6), wob = nz(vec3(u.y.mul(0.012), 2, 5)).mul(1.1), track = smoothstep(0.85, 0.15, abs(lane0.sub(1.15).add(wob.mul(0.5)))).mul(scr.mul(0.7).add(0.35)); col = col.mul(track.mul(0.45).oneMinus()); rough = mix(rough, float(0.2), track.mul(0.55)); metal = metal.mul(track.mul(0.6).oneMinus());
      const cut = smoothstep(0.83, 0.9, fine).mul(smoothstep(0.45, 0.8, grime)).mul(nearD); col = mix(col, vec3(0.42, 0.41, 0.39), cut.mul(0.45)); rough = mix(rough, float(0.25), cut);
      const oil = smoothstep(0.3, 0.52, nz(vec3(u.mul(vec2(0.42, 0.2)), 21))).mul(smoothstep(0.1, 0.5, nz(vec3(u.mul(2.1), 4)).add(0.45))); col = col.mul(oil.mul(0.7).oneMinus()); rough = mix(rough, float(0.07), oil.mul(0.85));
      // polvo: se junta en los bordes y en las juntas, mata el brillo y aclara
      if (look.wet <= 0.5) { const po = smoothstep(2, 0.2, edge.add(grime.mul(1.7)).sub(0.55)).mul(0.8).add(smoothstep(0.55, 0.06, jd).mul(grime).mul(0.45)).min(1); col = mix(col, uniform(new THREE.Color(look.fogSun).lerp(new THREE.Color(look.fog), 0.45).multiplyScalar(0.2)).mul(gray.add(0.5)), po.mul(0.5)); rough = mix(rough, float(0.86), po); }
      // franjas y flechas pintadas a rodillo, muy de vez en cuando
      const by = u.y.div(144), bi = floor(by), bh = fract(sin(bi.mul(41.7)).mul(4375.5)), bz = fract(by).mul(144), arrow = smoothstep(0.02, 0.05, float(0.5).sub(abs(fract(bz.add(abs(fract(u.x.add(303).div(12)).sub(0.5)).mul(12).mul(0.9)).div(5)).sub(0.5).mul(2)))).mul(step(20, bz)).mul(step(bz, 45)).mul(step(0.45, bh)), bandm = step(70, bz).mul(step(bz, 73)).add(step(75, bz).mul(step(bz, 75.8))).mul(step(bh, 0.7)), roll = arrow.mul(0.3).add(bandm.mul(0.6)).mul(wear.mul(0.75).oneMinus()).mul(smoothstep(0.34, 0.5, nz(vec3(u.mul(vec2(1.7, 1.1)), 13)).mul(0.36).add(nz(vec3(u.mul(vec2(9, 6)), 17)).mul(0.2)).add(0.6)).mul(0.8).add(0.08)); col = mix(col, mix(vec3(0.72, 0.7, 0.64), uAccent.mul(0.5), 0.35).mul(gray.mul(0.5).add(0.6)), roll.mul(0.8)); metal = metal.mul(roll.mul(0.8).oneMinus()); rough = mix(rough, float(0.5), roll);
    }
    const line = uLine, lx = u.x.add(303).div(6), lane = abs(fract(lx).sub(0.5)).mul(6).sub(3).abs();
    const dash = step(0.45, fract(u.y.div(6))), laneMark = smoothstep(0.09, 0.05, lane).mul(dash).mul(step(0.6, edge));
    const away = positionView.z.negate().toVar(), rw = clamp(away.mul(0.0052), 0.12, 1).toVar(), bw = clamp(away.mul(0.013), 0.44, 2.4).toVar(); // de lejos el borde se ensancha: el dibujo de la pista se lee antes de llegar
    const rail = smoothstep(rw.add(0.14), rw.add(0.1), edge).mul(smoothstep(0.1, 0.14, edge)), endBar = smoothstep(bw.add(0.66), bw.add(0.58), end).mul(smoothstep(0.5, 0.58, end)).mul(step(0.35, fract(u.x.mul(0.8).add(u.y.mul(0.8)))));
    if (surf === 'normal') {
      const mk = laneMark.mul(wear.mul(0.8).oneMinus()), pulse = smoothstep(0.93, 1, sin(u.y.mul(0.045).sub(uBeat.mul(1.5708)))); col = mix(col, mix(line, vec3(0.8), 0.45), mk.mul(0.85)); metal = metal.mul(mk.oneMinus()); em = em.add(line.mul(laneMark).mul(pulse.mul(2.4).add(0.22))).add(line.mul(rail.mul(pulse.mul(2).add(2.2)))).add(line.mul(endBar).mul(2.6));
      // luz de las farolas: un charco cada 32 m a cada lado, calculado aquí para no añadir ni una luz
      const ls = abs(fract(u.y.div(32).add(0.5)).sub(0.5)).mul(32), d2 = ls.mul(ls).add(edge.add(1.1).mul(edge.add(1.1))).add(20), pool = float(300).div(d2.mul(d2.sqrt())).mul(uLamp), warm = mix(vec3(1, 0.7, 0.4), uAccent, step(0.5, fract(u.y.div(64).add(0.25))).mul(0.8)); em = em.add(col.mul(warm).mul(pool).mul(2.4)).add(warm.mul(pool).mul(smoothstep(0.5, 0.1, rough)).mul(0.05));
      if (look.wet > 0) { // charcos: rellenan lo bajo, planos y oscuros, con ondas de lluvia
        const pn = nz(vec3(u.mul(vec2(0.22, 0.12)), rnd)).mul(0.6).add(nz(vec3(u.mul(0.9), 3)).mul(0.2)), pd = smoothstep(0.05, 0.22, pn.add(look.wet * 0.42 - 0.3).sub(s.orm.b.mul(0.12))).toVar();
        col = mix(col.mul(look.wet > 0.5 ? 0.6 : 0.85), col.mul(0.32), pd); rough = mix(rough.mul(look.wet > 0.5 ? 0.6 : 1), float(look.weather === 'snow' ? 0.1 : 0.04), pd); nxy = nxy.mul(pd.oneMinus()); metal = metal.mul(pd.oneMinus());
        if (look.weather === 'rain') { const rip = this.ripples(u); nxy = nxy.add(rip.mul(pd.mul(0.6).add(0.12))); }
      }
      if (look.weather === 'snow') { const sn = smoothstep(0.1, 0.5, nz(vec3(u.mul(vec2(0.3, 0.08)), 7)).add(smoothstep(1.6, 0.2, edge).mul(0.8)).add(s.orm.b.mul(0.2)).sub(0.15)); col = mix(col, vec3(0.86, 0.9, 0.95), sn); rough = mix(rough, float(0.8), sn); metal = metal.mul(sn.oneMinus()); em = em.mul(sn.mul(0.8).oneMinus()); }
    } else if (surf === 'impulso') {
      const ch = fract(u.y.div(4).sub(abs(fract(u.x.div(6).add(0.5)).sub(0.5)).mul(1.5)).sub(time.mul(3))), a = smoothstep(0.5, 0.62, ch).mul(smoothstep(1, 0.9, ch)); em = vec3(0.1, 0.9, 1).mul(a.mul(3.2).add(rail.mul(4))); col = col.mul(0.4); rough = float(0.35);
    } else if (surf === 'freno') { // caucho rojo con bandas y flechas en contra
      const ch = fract(u.y.div(5).add(abs(fract(u.x.div(6).add(0.5)).sub(0.5)).mul(1.4)).add(time.mul(0.7))), a = smoothstep(0.5, 0.56, ch).mul(smoothstep(0.86, 0.8, ch)), bar = step(0.62, fract(u.y.div(1.25))); col = mix(vec3(0.24, 0.012, 0.01), vec3(0.03, 0.028, 0.03), bar); rough = float(0.85); metal = float(0); em = vec3(1, 0.1, 0.03).mul(a.mul(1.5).add(rail.mul(4)));
    } else if (surf === 'escarcha') { col = mix(col, vec3(0.8, 0.92, 1), smoothstep(0.1, 0.6, macro.add(smoothstep(1, 0, edge).mul(0.5))).mul(0.55)); rough = mix(float(0.07), float(0.4), smoothstep(0.4, 0.8, macro)); em = vec3(0.35, 0.8, 1).mul(rail.mul(3)).add(vec3(0.05, 0.12, 0.16)); nxy = nxy.mul(0.5); metal = float(0); }
    else if (surf === 'iman') { const st = smoothstep(0.42, 0.46, abs(fract(u.x.add(u.y).div(3)).sub(0.5))); col = mix(vec3(0.05, 0.05, 0.06), vec3(0.55, 0.12, 0.7), st); em = vec3(0.7, 0.2, 1).mul(rail.mul(4).add(smoothstep(0.9, 1, sin(u.y.mul(1.2).sub(time.mul(9)))).mul(0.8))); }
    else if (surf === 'resonante') { const c = vec2(fract(u.x.div(6).add(0.5)).sub(0.5).mul(6), fract(u.y.div(6)).sub(0.5).mul(6)), r = c.length(), k = fract(r.mul(0.7).sub(uBeat)); em = vec3(1, 0.75, 0.15).mul(smoothstep(0.75, 0.95, k).mul(smoothstep(3, 2, r)).mul(3).add(rail.mul(4))); col = col.mul(0.75); rough = float(0.28); }
    else if (surf === 'brasa') { // parrilla: escoria negra con grietas al rojo entre viguetas de hierro. Las viguetas marcan los carriles: lo que quema se lee como peligro y no como arena
      const q = s.col.r.sub(s.col.b).toVar(), tib = smoothstep(0.05, 0.34, q), viv = smoothstep(0.3, 0.88, q), pul = sin(time.mul(2).add(u.y.mul(0.3))).mul(0.22).add(0.95), vw = clamp(away.mul(0.0042), 0.24, 0.8), ty = float(4.5).sub(abs(fract(u.y.div(9)).sub(0.5)).mul(9)), viga = max(smoothstep(vw.add(0.07), vw, jx), smoothstep(0.24, 0.17, ty).mul(smoothstep(170, 60, away))).toVar(), labio = smoothstep(vw.add(0.62), vw.add(0.04), jx);
      em = vec3(1, 0.075, 0.008).mul(tib.mul(0.85).add(labio.mul(0.9))).add(vec3(1, 0.36, 0.05).mul(viv.mul(3.4))).mul(pul).mul(viga.oneMinus()).add(vec3(1, 0.3, 0.05).mul(rail.mul(4)));
      col = mix(s.col.mul(0.2), vec3(0.034, 0.031, 0.03).mul(s.orm.b.add(0.5)), viga); metal = viga.mul(0.3); rough = mix(float(1), float(0.66), viga); nxy = nxy.mul(viga.oneMinus()).mul(0.7); }
    else if (surf === 'cristal') { const cr = smoothstep(0.5, 0.75, s.col.g); col = vec3(0.35, 0.6, 0.62).mul(s.col.g.add(0.4)); rough = float(0.05); em = vec3(0.5, 1, 0.9).mul(cr.mul(0.6).add(rail.mul(3))); metal = float(0.1); nxy = nxy.mul(1.5); }
    // daltonismo: cada superficie especial lleva una trama blanca y negra propia
    const cbI = ['impulso', 'escarcha', 'iman', 'resonante', 'brasa'].indexOf(surf === 'freno' ? 'brasa' : surf); if (cbI >= 0) { const a = u.x, b2 = u.y, k: V = [abs(fract(b2.add(abs(a).mul(1)).div(3)).sub(0.5)), max(abs(fract(a.div(3)).sub(0.5)), abs(fract(b2.div(3)).sub(0.5))).oneMinus().sub(0.5), abs(fract(a.sub(b2).div(2.4)).sub(0.5)), abs(vec2(fract(a.div(3)).sub(0.5), fract(b2.div(3)).sub(0.5)).length().sub(0.25)), min(abs(fract(a.add(b2).div(2.4)).sub(0.5)), abs(fract(a.sub(b2).div(2.4)).sub(0.5)))][cbI]; const h = smoothstep(0.09, 0.06, k).mul(uCb); col = mix(col, vec3(0.9), h); em = em.mul(uCb.mul(0.4).oneMinus()).add(vec3(0.5).mul(h)); }
    // la Cosechadora: su sombra avanza por detrás, el horno enrojece lo que va a tragarse y dos focos barren la pista buscándote
    { const H: V = uHunt, a = u.y.sub(H.x), k: V = H.y, sh = smoothstep(k.mul(46).add(12), 4, a).mul(k), oven = exp(a.max(0).mul(-0.085)).mul(k), t: V = H.w, spot = (sd: number) => { const c = vec2(sin(t.mul(1.1).add(sd * 1.7)).mul(9).add(sd * 3), sin(t.mul(0.73).add(sd)).mul(22).add(58)), q = vec2(u.x, a).sub(c).div(vec2(4.2, 9)), d = q.length(); return smoothstep(1.05, 0.75, d).mul(0.65).add(smoothstep(1, 0.88, d).mul(smoothstep(0.72, 0.9, d)).mul(0.5)); };
      col = col.mul(sh.mul(0.5).oneMinus()); em = em.mul(sh.mul(0.4).oneMinus()).add(col.add(0.03).mul(vec3(1, 0.24, 0.04)).mul(oven).mul(H.z.mul(4).add(1.5))).add(col.add(0.02).mul(vec3(1, 0.78, 0.5)).mul(spot(1).add(spot(-1))).mul(k.mul(5)).mul(smoothstep(4, 18, a))); }
    // explosiones: la mancha que dejan, al rojo al principio
    { const wp = positionWorld, nb = nz(vec3(wp.xz.mul(0.9), 1)).mul(0.28).toVar();
      const mark: V = Fn(() => { const acc: V = vec2(0).toVar(); Loop({ start: int(0), end: int(8), type: 'int', condition: '<' }, ({ i }: V) => { const b: V = uBurn.element(i), k = smoothstep(1, 0.25, wp.sub(b.xyz).length().div(b.w).add(nb)); acc.assign(max(acc, vec2(k, k.mul(uBurnT.element(i).x)))); }); return acc; })().toVar(), bu = mark.x, ho = mark.y;
      col = col.mul(bu.mul(0.82).oneMinus()); rough = mix(rough, float(0.9), bu.mul(0.8)); metal = metal.mul(bu.mul(0.8).oneMinus()); em = em.mul(bu.mul(0.6).oneMinus()).add(vec3(1, 0.22, 0.03).mul(pow(ho, 3)).mul(smoothstep(0.35, 0.8, s.orm.b)).mul(4)); }
    { const q: V = positionWorld.sub((spotP as V).xyz).length().div((spotP as V).w).toVar(); col = col.mul(smoothstep(2.5, 1.15, q).mul(smoothstep(0.7, 1.12, q)).mul(clamp(spotK.mul(0.2), 0, 1)).mul(0.38).oneMinus()); } // alrededor del foco que te busca el suelo se apaga un poco: destaca sin tener que quemar
    // asentar: sombra de contacto de la nave y rincón oscuro contra el bordillo
    const pv: V = positionView, ux = dFdx(u), uy = dFdy(u), sg = sign(ux.x.mul(uy.y).sub(uy.x.mul(ux.y))), T: V = normalize(dFdx(pv).mul(uy.y).sub(dFdy(pv).mul(ux.y)).mul(sg)).toVar(), B: V = normalize(dFdy(pv).mul(ux.x).sub(dFdx(pv).mul(uy.x)).mul(sg)).toVar(), nV: V = normalize(normalView);
    { const q: V = pv.sub(cameraViewMatrix.mul(vec4((uNave as V).xyz, 1)).xyz).toVar(), h = max(dot(q, nV).negate(), 0).toVar(), w = h.mul(0.35).add(1), qx = dot(q, T).div(w), qy = dot(q, B).div(w), e1 = vec2(qx.div(0.95), qy.sub(0.2).div(2.9)).length(), e2 = vec2(qx.div(2.2), qy.add(0.8).div(1.1)).length(), k = max(smoothstep(1.3, 0.3, e1), smoothstep(1.3, 0.3, e2)).mul(float(0.9).div(h.mul(h).mul(0.3).add(1))).toVar(), rin = smoothstep(-0.05, 0.8, edge).toVar();
      col = col.mul(k.mul(0.8).oneMinus()).mul(mix(float(0.5), float(1), rin)); ao = ao.mul(k.oneMinus()).mul(mix(float(0.3), float(1), rin)); em = em.mul(k.mul(0.75).oneMinus()); }
    // reflejos: el cielo a ras, los neones del borde, las farolas y todo lo que arde. Lo pulido refleja; lo mate, casi nada
    { const rv: V = float(rough).toVar() /* en variable: con un número fijo, Firefox rechaza el sombreador y la superficie no se ve. `constantes.ts` lo vigila */, lus: V = smoothstep(0.6, 0.1, rv).toVar(), nv = max(dot(nV, positionViewDirection), 0), ras: V = pow(nv.oneMinus().max(0), 5).toVar(), F: V = ras.mul(lus.mul(lus)).mul(0.9).add(lus.mul(0.03)).toVar();
      const NEON: Record<string, V> = { impulso: vec3(0.1, 0.9, 1), freno: vec3(1, 0.1, 0.03), escarcha: vec3(0.35, 0.8, 1), iman: vec3(0.7, 0.2, 1), resonante: vec3(1, 0.75, 0.15), brasa: vec3(1, 0.3, 0.05), cristal: vec3(0.5, 1, 0.9) }, neon = NEON[surf] ?? line;
      em = em.add(neon.mul(col.mul(3.5).add(lus.mul(ras.mul(0.6).add(0.06)))).mul(exp(edge.max(0).mul(-1.25))));
      // hilera de farolas: una cada 32 m a cada lado, a 4,5 m de alto. Dónde cae el rayo reflejado dice si se ve alguna
      const R: V = reflect(positionViewDirection.negate(), nV).toVar(), t: V = float(4.5).div(max(dot(R, cross(T, B)).abs(), 0.03)).toVar(), lado = sign(dFdx(edge).mul(uy.y).sub(dFdy(edge).mul(ux.y))).mul(sg), a = rv.mul(rv), an = t.mul(a).mul(0.45).add(0.4).toVar(), la = t.mul(t).mul(a).mul(0.12).add(1).toVar(), y2 = u.y.add(dot(R, B).mul(t)), ex = edge.add(lado.mul(dot(R, T)).mul(t)).add(1.1), ey = abs(fract(y2.div(32).add(0.5)).sub(0.5)).mul(32), fuera: V = vec2(ex.div(an), ey.div(la)).toVar(), tono = mix(vec3(1, 0.7, 0.4), uAccent, step(0.5, fract(y2.div(64).add(0.25))).mul(0.8));
      em = em.add(tono.mul(exp(dot(fuera, fuera).negate())).mul(uLamp).mul(lus).mul(ras.mul(1.6).add(0.1)).mul(float(1.6).div(an.add(0.6))).mul(ao));
      em = em.add(cielo(reflectVector).mul(F).mul(ao)).add(vetas(positionWorld, col, clamp(rv, 0.05, 1), ao)); col = col.mul(F.mul(0.75).oneMinus()); }
    mat.colorNode = col; mat.roughnessNode = clamp(rough, 0.035, 1); mat.metalnessNode = metal; mat.emissiveNode = em; mat.aoNode = ao;
    mat.normalNode = uvNormal(nxy, u); mat.outputNode = blando(1.3, 2.6, surf === 'brasa' ? 0.35 : 1); this.cache.set(key, mat); return mat;
  }
  /** Placas y pintura de aviso. Amarillo y negro con flechas hacia arriba donde se salta; rojo y blanco en diagonal donde se choca. uv en metros; aEdge: clase (0 subir, 1 muro, 2 pintura del suelo) y alto de la placa; color.g: ancho. */
  aviso(look: WorldLook): THREE.MeshStandardNodeMaterial {
    const key = 'aviso|' + look.name, hit = this.cache.get(key); if (hit) return hit; const mat = new THREE.MeshStandardNodeMaterial(); mat.name = key; mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -8;
    const u: V = uv(), a: V = attribute('aEdge', 'vec2'), an: V = attribute('color', 'vec4').g, is = (n: number): V => step(abs(a.x.sub(n)), 0.25), muro = is(1), piso = is(2), cx = mix(abs(fract(u.x.div(3).add(0.5)).sub(0.5)).mul(3), abs(u.x), step(an, 2.4)), sube = u.y.add(cx.mul(0.8)).div(1.15).sub(time.mul(0.8)), diag = u.x.add(u.y).div(1.5), f: V = mix(sube, diag, muro).toVar();
    const aa = clamp(fwidth(f).mul(1.2), 0.02, 0.5).toVar(), on = smoothstep(float(0.5).sub(aa), float(0.5).add(aa), abs(fract(f).sub(0.5)).mul(2)), roce = smoothstep(0.38, 0.62, nz(vec3(u.mul(vec2(2.3, 1.1)), 3)).mul(0.5).add(0.5).add(nz(vec3(u.mul(9), 7)).mul(0.22))).mul(0.6), borde = min(min(u.y, a.y.sub(u.y)), an.mul(0.5).sub(abs(u.x))), marco = smoothstep(0.1, 0.07, borde).mul(piso.oneMinus()), canto = smoothstep(0.24, 0.2, a.y.sub(u.y)).mul(is(0)).mul(step(2.4, an));
    const AMA = vec3(1, 0.56, 0.015), pinta = mix(mix(vec3(0.014, 0.013, 0.012), AMA, on), mix(vec3(0.72, 0.7, 0.66), vec3(0.75, 0.02, 0.012), on), muro), base = mix(pinta, AMA, piso), onda = smoothstep(0.55, 1, sin(time.mul(7).add(u.y.mul(1.9)))), luz = mix(mix(float(1.15), float(0.55), muro), onda.mul(1.6).add(0.45), piso);
    mat.colorNode = mix(mix(base.mul(roce.mul(0.75).oneMinus()), vec3(0.05), marco), vec3(1, 0.8, 0.35), canto); mat.roughnessNode = float(0.42).add(roce.mul(0.4)); mat.metalnessNode = marco.mul(0.7); mat.emissiveNode = base.mul(luz).mul(roce.mul(0.85).oneMinus()).mul(marco.oneMinus()).mul(canto.oneMinus()).add(vec3(1, 0.62, 0.12).mul(canto).mul(4.2)); this.cache.set(key, mat); return mat;
  }
  ripples = (u: V): V => { const layer = (sc: number, off: number) => { const p = u.mul(sc).add(off), id = floor(p), f = fract(p).sub(0.5), h = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5)), t = fract(time.mul(1.3).add(h)), c = f.sub(vec2(h, fract(h.mul(57))).sub(0.5).mul(0.4)), d = c.length(), w = sin(d.mul(50).sub(t.mul(26))).mul(smoothstep(0.06, 0, abs(d.sub(t.mul(0.4))))).mul(t.oneMinus()); return c.div(d.add(0.001)).mul(w); }; return layer(1.6, 0).add(layer(2.3, 5.3)); };
}
const normalWorldUp = () => { // y de la normal geométrica en mundo, por derivadas
  const n = normalize(cross(dFdx(positionWorld), dFdy(positionWorld))); return abs(n.y).mul(sign(n.y)).abs();
};
/** Perturba la normal de vista con un gradiente dado en el espacio de `pos` (Mikkelsen, surface gradient). */
export const gradNormal = (g: V, pos: V): V => { const N0 = normalView, sx = dFdx(positionView), sy = dFdy(positionView), hx = dot(g, dFdx(pos)), hy = dot(g, dFdy(pos)), R1 = cross(sy, N0), R2 = cross(N0, sx), det = dot(sx, R1); return normalize(abs(det).max(1e-9).mul(N0).sub(sign(det).mul(R1.mul(hx).add(R2.mul(hy))))); };
const uvNormal = (nxy: V, u: V): V => { const N0 = normalView, sx = dFdx(positionView), sy = dFdy(positionView), g = nxy.negate(), hx = dot(g, dFdx(u)), hy = dot(g, dFdy(u)), R1 = cross(sy, N0), R2 = cross(N0, sx), det = dot(sx, R1); return normalize(abs(det).max(1e-9).mul(N0).sub(sign(det).mul(R1.mul(hx).add(R2.mul(hy))))); };
