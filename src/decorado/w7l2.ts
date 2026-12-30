// Mareas: un mar de amanecer del que salen monolitos de un kilómetro, con cascadas que suben. El agua dice cuánto se pesa: sube despacio, sube deprisa (pluma), se desploma (plomo) o se queda parada en el aire (los dos compases).
// Todo es cuatro mallas (piedra, agua, mar y señales) y dos nubes de instancias (motas y cascotes): lo que se mueve lo mueve la gráfica con cinco variables. Lo que flota sale del estado de la partida: igual al reaparecer y en la repetición.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Propio, Sitio } from '../render/propio.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../render/environment.ts';
import { fbm, mulberry } from '../render/geo.ts';
import { bandadas } from '../render/vivos.ts'; import { shared } from '../render/shared.ts';
import { flota, pesaAhora, tramoEn } from '../sim/gravedad.ts';
const { abs, attribute, cameraPosition, clamp, cos, dot, exp, float, floor, fract, length, max, min, mix, mod, mx_noise_float, normalize, positionGeometry, positionWorld, pow, reflect, sin, smoothstep, step, varying, vec3, cross } = TSL as any;
type V = any; type P3 = THREE.Vector3; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const sitio: Sitio = { cielo: 0, sin: ['vistas', 'mega', 'siembra'], look: { ring: '',
  sun: [0.5, 0.2, -0.84], sunCol: 0xffd2a0, sunI: 10, skyGain: 0.5, envGain: 0.36, zenith: 0x2a6c86, fog: 0x7fb0b4, fogSun: 0xffd9a8, fogD: 0.00042, fogH: 0.002, fogBase: -120, weather: 'none', deckTint: 0x5c6068, line: 0x8ff4ff, accent: 0xffb45a, sat: 1.1,
  acts: [{ at: 0 }, { at: 0.42, fog: 0x5c98a4 }, { at: 0.52, fog: 0x2f6470, fogSun: 0x9fe0d0, sunI: 5, sky: 0.3 }, { at: 0.64, fog: 0x3a7484, sunI: 7 }, { at: 0.7, fog: 0x8aa8b8, fogSun: 0xffc890, sunI: 13 }, { at: 0.86, fog: 0x8c86a4, fogSun: 0xff9a68, sunCol: 0xffa868, sunI: 11 }, { at: 1, fog: 0xb09a94, fogSun: 0xffc078, sunI: 15 }],
} };

/** Metros que ha corrido el agua, cuánto flota todo (0 a 1), tono del peso (-1 plomo, 1 pluma), lo que corre ahora y brillo del pulso. */
const uAgua = shared(0), uFlota = shared(0), uTono = shared(0), uCorre = shared(0), uPulso = shared(0), /** segundos que lleva corriendo el agua de las cortinas: se para al flotar */ uSube = shared(0);
const conAire = (c: V, k = 0.7): V => { const d = positionWorld.sub(cameraPosition), l = length(d), sn = max(dot(normalize(d), uSun), 0); return mix(c, mix(uFogCol, uFogSun, pow(sn, 5).mul(0.7)), exp(l.mul(uFogD).mul(k).negate()).oneMinus().mul(0.94)); };
const FRIO = [0.25, 0.95, 1], CALOR = [1, 0.42, 0.1];
const tono = (t: V): V => mix(mix(vec3(0.85, 0.95, 1), vec3(...FRIO), clamp(t, 0, 1)), vec3(...CALOR), clamp(t.negate(), 0, 1));

let mPiedra: THREE.MeshBasicNodeMaterial | null = null, mAgua: any = null, mMar: any = null, mSenal: any = null, mMota: any = null, mCasco: any = null;
/** Basalto pulido en columnas, comido de musgo por arriba, con una veta por la que corre luz con el agua. aM = (a lo ancho en m desde el eje de la veta, medio ancho, metros que sube al flotar, semilla); aT = metros hasta lo alto. */
function piedra() {
  if (mPiedra) return mPiedra; const m = (mPiedra = new THREE.MeshBasicNodeMaterial()); m.name = 'monolito'; m.fog = false;
  const M: V = attribute('aM', 'vec4'), P0 = positionGeometry, sube = M.z.mul(uFlota).add(sin(uFlota.mul(5).add(M.w.mul(40))).mul(uFlota).mul(M.z.mul(0.04))); m.positionNode = P0.add(vec3(0, sube, 0));
  const A: V = varying(M), p: V = varying(P0), n: V = normalize(varying(attribute('normal', 'vec3'))), dir = normalize(cameraPosition.sub(positionWorld)), lejos = length(positionWorld.sub(cameraPosition));
  const gr = mx_noise_float(p.mul(0.021)).toVar(), cerca = exp(lejos.mul(-0.004)).toVar(), lado = A.x.add(mx_noise_float(vec3(p.y.mul(0.011), A.w.mul(60), 3)).mul(9)).toVar(), tubo = abs(sin(lado.mul(0.42))).toVar(), junta = smoothstep(0, 0.28, tubo).toVar(), fi = mx_noise_float(p.mul(vec3(0.4, 0.09, 0.4))).toVar();
  const base = mix(vec3(0.042, 0.052, 0.066), vec3(0.145, 0.165, 0.185), clamp(gr.mul(0.8).add(0.45).add(fi.mul(0.3)), 0, 1)).mul(junta.mul(0.62).add(0.38)).mul(mix(float(1), smoothstep(0, 0.07, fract(p.y.mul(0.1).add(floor(lado.mul(0.42 / Math.PI)).mul(0.37)))).mul(0.6).add(0.4), cerca)), /* las columnas, partidas a lo ancho: con solo el hilo a lo largo parecían tablones */ tapa = smoothstep(0.5, 0.9, n.y.add(fi.mul(0.2)));
  const amb = mix(uFogCol.mul(0.8), uZen.mul(1.3), n.y.mul(0.5).add(0.5)), sol = max(dot(n, uSun).add(cos(lado.mul(0.84)).mul(0.22).mul(cerca)), 0), r = reflect(dir.negate(), n), fr = pow(clamp(dot(n, dir), 0, 1).oneMinus(), 4);
  // arriba, hierba y musgo que chorrea por los cantos: dicen que esto lleva ahí desde siempre
  const musgo = max(tapa, smoothstep(0.1, 0.5, mx_noise_float(p.mul(vec3(0.09, 0.02, 0.09))).add(smoothstep(110, 0, varying(attribute('aT', 'float'))).mul(0.8)).sub(0.42))).toVar();
  let c: V = mix(base, vec3(0.13, 0.2, 0.085).mul(fi.mul(0.5).add(1)), musgo.mul(0.85)).mul(amb.mul(1.5).add(uFogSun.mul(sol).mul(3.6))).add(mix(uFogCol, uFogSun, pow(max(dot(r, uSun), 0), 6)).mul(fr.mul(0.45).add(0.025)).mul(musgo.oneMinus())).add(uFogSun.mul(pow(max(dot(r, uSun), 0), 40)).mul(0.6).mul(junta).mul(musgo.oneMinus()));
  // la veta: una por monolito, ancha y quebrada, que corre hacia donde tira el peso
  const vx = abs(A.x.sub(mx_noise_float(vec3(p.y.mul(0.02), A.w.mul(90), 1)).mul(A.y).mul(0.7)).sub(mx_noise_float(vec3(p.y.mul(0.13), A.w.mul(40), 5)).mul(3))), gorda = A.y.mul(0.03).add(0.5), veta = smoothstep(gorda, gorda.mul(0.35), vx).mul(step(abs(A.x), A.y.mul(1.2))), halo = exp(vx.div(gorda).mul(-0.42)).mul(step(abs(A.x), A.y.mul(1.2))), late = pow(sin(p.y.sub(uAgua).mul(0.035).add(A.w.mul(30))).mul(0.5).add(0.5), 2);
  c = c.add(tono(uTono).mul(veta.mul(2.6).add(halo.mul(0.3))).mul(late.mul(1.1).add(0.12)).mul(uPulso.mul(0.9).add(0.7)));
  // el corte de los trozos que se sueltan arde por dentro mientras flotan
  c = c.add(vec3(1, 0.75, 0.42).mul(step(n.y, -0.8)).mul(uFlota).mul(1.6)); m.colorNode = conAire(c, 0.62); return m;
}
/** Cortinas. aA = (ancho 0-1, metros desde el pie, alto, semilla), aB = (medio ancho, lo que se pesa en ese metro: 1 pluma, -1 plomo, 0 normal; 2, donde se flota: va con la nave). Cada una corre a 18 m/s hacia donde tira el peso de su sitio, así que las de delante avisan. Sin peso, la lámina se rompe en gotas quietas. */
function agua() {
  if (mAgua) return mAgua; const m = (mAgua = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false })); m.name = 'cascada que sube'; m.fog = false; m.forceSinglePass = true;
  const A: V = attribute('aA', 'vec4'), B: V = varying(attribute('aB', 'vec2')), a: V = varying(A), b: V = B.x, sigue = step(1.5, B.y).toVar(), L = mix(B.y, uTono, sigue).toVar(), fu = clamp(abs(L), 0, 1).toVar(), x = a.x.sub(0.5).mul(2).mul(b), y = a.y.sub(mix(uSube.mul(B.y.mul(18).add(abs(B.y).oneMinus().mul(5))), uAgua.mul(0.3), sigue).mul(a.w.mul(0.3).add(0.85))).toVar(), q = vec3(x.mul(0.3), y.mul(0.011), a.w.mul(50));
  const cerca = exp(length(positionWorld.sub(cameraPosition)).mul(-0.005)), g1 = mx_noise_float(q).toVar(), g2 = mx_noise_float(vec3(x.mul(1.3).add(g1.mul(1.5)), y.mul(0.026), a.w.mul(90))).toVar(), g3 = mx_noise_float(vec3(x.mul(4.5), y.mul(0.09), a.w.mul(30))).mul(cerca), hilos = g1.mul(0.45).add(g2.mul(0.45)).add(g3.mul(0.4)).add(0.56), gota = smoothstep(0.24, 0.42, mx_noise_float(vec3(x.mul(0.34), a.y.mul(0.2), a.w.mul(20)))), k = a.y.div(a.z), ola = fract(y.div(34).add(g1.mul(0.5)).add(a.w.mul(7))).toVar(), frente = pow(mix(ola.oneMinus(), ola, step(0, L)), 4).mul(smoothstep(-0.3, 0.35, g2)).mul(fu).toVar(), perla = smoothstep(0.3, 0.42, mx_noise_float(vec3(x.mul(0.8), y.mul(0.3), a.w.mul(70)))).mul(cerca).mul(clamp(L, 0, 1)).toVar(), bordes = smoothstep(0, 0.22, a.x.add(g1.mul(0.1))).mul(smoothstep(1, 0.78, a.x.add(g1.mul(0.1)))), fin = smoothstep(1, 0.6, k.add(g1.mul(0.2))).mul(smoothstep(-0.02, 0.03, k));
  const op = mix(clamp(smoothstep(0.1, 0.8, hilos).mul(clamp(L, 0, 1).mul(-0.3).add(0.8)).add(0.16).add(frente.mul(0.6)).add(perla.mul(0.7)), 0, 1), gota.mul(0.95), smoothstep(0.3, 0.8, uFlota)).mul(bordes).mul(fin), contra = pow(max(dot(normalize(positionWorld.sub(cameraPosition)), uSun), 0), 3), blanco = mix(uZen.mul(1.5).add(uFogCol.mul(0.5)), vec3(1, 1, 1), smoothstep(0.3, 0.9, hilos)).mul(uFogSun.mul(contra.mul(1.6).add(0.55)).add(uFogCol.mul(0.5)));
  m.colorNode = conAire(blanco.add(tono(L).mul(fu.mul(0.2).add(0.1))).add(vec3(1, 1, 1).mul(frente.add(perla).mul(0.55))), 0.5); m.opacityNode = op; return m;
}
/** El mar, con el brillo del sol y círculos de espuma donde tira de él la marea. Va con la cámara. */
function mar() {
  if (mMar) return mMar; const m = (mMar = new THREE.MeshBasicNodeMaterial()); m.name = 'mar de amanecer'; m.fog = false; const P = positionWorld, l = length(P.sub(cameraPosition)), t = uAgua.mul(0.02);
  const o = (k: number, s: number): V => mx_noise_float(vec3(P.x.mul(k), P.z.mul(k * 1.6), t.mul(s))), a = o(0.004, 1).toVar(), b = o(0.02, 2).toVar(), c = o(0.09, 3).mul(exp(l.mul(-0.0012))).toVar(), n = normalize(vec3(a.mul(0.05).add(b.mul(0.07)).add(c.mul(0.09)), 1, b.mul(0.06).sub(a.mul(0.05)).add(c.mul(0.07)))), dir = normalize(cameraPosition.sub(P)), r = reflect(dir.negate(), n), fr = pow(clamp(dot(n, dir), 0, 1).oneMinus(), 4).mul(0.85).add(0.06), sn = max(dot(r, uSun), 0);
  m.colorNode = conAire(mix(vec3(0.012, 0.07, 0.085), mix(uFogCol, uZen, max(r.y, 0)).mul(1.05), fr).add(uFogSun.mul(pow(sn, 90).mul(3).add(pow(sn, 10).mul(0.35)))).add(vec3(0.7, 0.8, 0.8).mul(smoothstep(0.42, 0.62, b.add(c.mul(0.5)))).mul(0.4)), 0.8); return m;
}
/** Señales de cada línea: galones que corren hacia donde va a tirar el peso. aS = (u, v en metros, hacia dónde: 1 pluma, -1 plomo, 0 normal, clase: 0 panel, 1 suelo). */
function senal() {
  if (mSenal) return mSenal; const m = (mSenal = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.name = 'línea de marea'; m.fog = false; m.forceSinglePass = true;
  const S: V = varying(attribute('aS', 'vec4')), t: V = attribute('aT', 'float'), u = abs(S.x), v = S.y.sub(varying(t).mul(0)), gal = fract(v.sub(u.mul(3).mul(S.z)).div(7).sub(uCorre.mul(S.z))), g = smoothstep(0.5, 0.56, gal).mul(smoothstep(1, 0.94, gal)), plano = float(0.9).mul(uPulso.mul(0.7).add(0.5));
  m.colorNode = tono(S.z).mul(mix(g.mul(1.7).add(0.12), plano, S.w)); m.opacityNode = mix(smoothstep(1, 0.86, u).mul(smoothstep(0, 4, S.y)), float(1), S.w); return m;
}
/** Motas alrededor de la cámara: suben largas en pluma, caen como lluvia en plomo y se quedan en el aire sin peso. */
const CAJA = [130, 70, 220];
function motas() {
  if (mMota) return mMota; const m = (mMota = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.name = 'motas de marea'; m.fog = false; m.forceSinglePass = true;
  const S: V = attribute('aZ', 'vec4'), g = positionGeometry, K = vec3(...CAJA), c = cameraPosition, q = mod(S.xyz.mul(K).add(vec3(0, uAgua.mul(S.w.mul(0.35).add(0.3)), 0)).sub(c), K).sub(K.mul(0.5)), mira = normalize(vec3(q.z, 0, q.x.negate())), lar = min(abs(uTono).mul(2.6).add(0.12), 3).mul(uFlota.oneMinus()).add(0.12);
  m.positionNode = c.add(q).add(mira.mul(g.x.mul(S.w.mul(0.09).add(0.05)))).add(vec3(0, g.y.mul(lar), 0));
  const d: V = varying(length(q)), e: V = varying(positionGeometry.xy); m.colorNode = tono(uTono).mul(abs(uTono).add(uFlota).mul(0.9).add(0.1)); m.opacityNode = smoothstep(105, 50, d).mul(smoothstep(5, 14, d)).mul(smoothstep(0.5, 0.1, abs(e.x))).mul(smoothstep(0.5, 0.2, abs(e.y))).mul(0.75); return m;
}
/** Cascotes que duermen a ras de mar y suben cuando nada pesa. aC = pie y metros que sube, aG = eje de giro y tamaño. */
function cascotes() {
  if (mCasco) return mCasco; const m = (mCasco = new THREE.MeshBasicNodeMaterial()); m.name = 'cascotes'; m.fog = false;
  const C: V = attribute('aC', 'vec4'), G: V = attribute('aG', 'vec4'), f = clamp(uFlota.mul(1.35).sub(fract(G.x.mul(7.3)).abs().mul(0.35)), 0, 1).toVar(), an = f.mul(3.2).add(G.y.mul(9)), eje = normalize(G.xyz), gira = (p: V): V => p.mul(cos(an)).add(cross(eje, p).mul(sin(an))).add(eje.mul(dot(eje, p)).mul(cos(an).oneMinus()));
  m.positionNode = gira(positionGeometry.mul(G.w)).add(C.xyz).add(vec3(0, C.w.mul(f), 0)); const n: V = normalize(varying(gira(attribute('normal', 'vec3')))), dir = normalize(cameraPosition.sub(positionWorld)), r = reflect(dir.negate(), n);
  const vl: V = varying(positionGeometry), gr = mx_noise_float(vl.mul(3.1)), mus = smoothstep(0.1, 0.4, gr.add(vl.y.mul(0.25))); m.colorNode = conAire(mix(vec3(0.17, 0.155, 0.145).mul(gr.mul(0.6).add(0.85)), vec3(0.13, 0.2, 0.085), mus.mul(0.8)).mul(mix(uFogCol, uZen.mul(1.3), n.y.mul(0.5).add(0.5)).mul(1.5).add(uFogSun.mul(max(dot(n, uSun), 0)).mul(4))).add(uFogSun.mul(pow(max(dot(r, uSun), 0), 12)).mul(0.3)), 0.6); return m;
}

/** Piedras en pie: anillos de ocho lados que se tuercen y se afilan, en coordenadas de mundo. */
class Cantera {
  p: number[] = []; n: number[] = []; a: number[] = []; t: number[] = []; i: number[] = [];
  /** Centro del pie, medio ancho, medio fondo, de y0 a y1, giro, metros que sube al flotar. `punta`, cuánto queda del ancho arriba; `sesgo`, lo que baja un lado de la tapa; `liso`, sin bultos. */
  pon(c: P3, w: number, d: number, y0: number, y1: number, giro: number, o: { sube?: number; sem?: number; punta?: number; sesgo?: number; liso?: boolean; /** de qué a qué altura va la piedra entera de la que es trozo */ de?: [number, number] } = {}) {
    const k = Math.min(w, d) * 0.3, C = Math.cos(giro), S = Math.sin(giro), pu = o.punta ?? 0.8, F: [number, number][] = [[-w + k, -d], [w - k, -d], [w, -d + k], [w, d - k], [w - k, d], [-w + k, d], [-w, d - k], [-w, -d + k]], sube = o.sube ?? 0, sem = o.sem ?? 0.5, [Y0, Y1] = o.de ?? [y0, y1], N = o.liso ? 1 : Math.max(2, Math.min(9, Math.round((y1 - y0) / 55))), veta = 4;
    const pt = (j: number, z: number) => { const q = F[j % 8]!, y = y0 + (y1 - y0) * z, K = Math.max(0, Math.min(1, (y - Y0) / (Y1 - Y0))), e = o.liso ? 1 : (1 - (1 - pu) * K ** 1.6) * (1 + 0.16 * fbm(j * 1.7 + sem * 90, y * 0.011, sem * 40, 2)), lx = o.liso ? 0 : w * 0.3 * fbm(y * 0.004, sem * 70, 5, 2), h = z === 1 ? y - (o.sesgo ?? 0) * ((q[0] / w + 1) * 0.5 + (o.liso ? 0 : 0.35 * Math.sin(j * 2.4 + sem * 30))) : y; return v3(c.x + (q[0] * C + q[1] * S) * e + lx * C, h, c.z + (-q[0] * S + q[1] * C) * e - lx * S); };
    for (let j = 0; j < 8; j++) { const L = Math.hypot(F[j]![0] - F[(j + 1) % 8]![0], F[j]![1] - F[(j + 1) % 8]![1]) / 2; let b0 = -1; for (let q = 0; q <= N; q++) { const A = pt(j, q / N), B = pt(j + 1, q / N), dn = pt(j, Math.max(0, q - 1) / N), up = pt(j, Math.min(N, q + 1) / N), nn = B.clone().sub(A).cross(up.sub(dn)).normalize(); if (nn.dot(A.clone().sub(c).setY(0)) < 0) nn.negate(); const b = this.p.length / 3; for (const [e, x] of [[A, -L], [B, L]] as const) { this.p.push(e.x, e.y, e.z); this.n.push(nn.x, nn.y, nn.z); this.a.push(j === veta && !o.liso ? x : x + 900, L, sube, sem); this.t.push(Y1 - e.y); } if (b0 >= 0) this.cara(b0, [0, 1, 3, 0, 3, 2], nn); b0 = b; } }
    for (const [y, s] of [[1, 1], [0, -1]] as const) { if (!y && !sube && !o.liso) continue; const b = this.p.length / 3, nn = v3(0, s, 0); for (let j = 0; j < 8; j++) { const z = pt(j, y); this.p.push(z.x, z.y, z.z); this.n.push(0, s, 0); this.a.push(900, 1, sube, sem); this.t.push(y && y1 >= Y1 - 1 ? 0 : 400); } this.cara(b, [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7], nn); }
  }
  private cara(b: number, I: number[], N: P3) { const P = this.p, q = (k: number) => v3(P[(b + k) * 3], P[(b + k) * 3 + 1], P[(b + k) * 3 + 2]); for (let t = 0; t < I.length; t += 3) { const [x, y, z] = [I[t]!, I[t + 1]!, I[t + 2]!], g = q(y).sub(q(x)).cross(q(z).sub(q(x))).dot(N) > 0; this.i.push(b + x, b + (g ? y : z), b + (g ? z : y)); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.a, 4)); g.setAttribute('aT', new THREE.Float32BufferAttribute(this.t, 1)); g.setIndex(this.i); return g; }
}

/** Un cascote: bola abollada, a facetas y más larga que ancha. */
function roca() { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.95 + 0.75 * fbm(x * 1.3 + 4, y * 1.3 + z * 0.9, 11, 2); p.setXYZ(i, x * k * 0.75, y * k * 1.3, z * k * 0.9); } g.computeVertexNormals(); return g; }

const monta: Propio = (t, q) => {
  const { lv } = t, r = mulberry(7207), en = (a: number, b: number) => a + r() * (b - a), sec = (n: string) => lv.sections.find((e) => e.name === n)!.s, Z = lv.gravedad!, K: { p: P3; s: number }[] = [], pos = (s: number, x = 0, y = 0) => v3().setFromMatrixPosition(t.marco(s, x, y));
  for (let s = -40; s < lv.length + 300; s += 12) K.push({ s, p: pos(s) });
  const nivel = Math.min(...K.map((k) => k.p.y)) - 95, propias: THREE.BufferGeometry[] = [], cerca = (p: P3) => { let d = 1e12, y = 0; for (const k of K) { const e = (k.p.x - p.x) ** 2 + (k.p.z - p.z) ** 2; if (e < d) { d = e; y = k.p.y; } } return { d: Math.sqrt(d), y }; };
  const malla = (g: THREE.BufferGeometry, m: THREE.Material, n: string, orden = 0) => { const o = new THREE.Mesh(g, m); o.name = n; o.frustumCulled = false; o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = false; o.userData.lejos = true; o.renderOrder = orden; propias.push(g); t.root.add(o); return o; };
  const A = new Cantera(), W = { p: [] as number[], a: [] as number[], b: [] as number[], i: [] as number[] };
  /** Cortina pegada a una cara: centro del pie, hacia dónde mira, medio ancho y alto. */
  const pesaEn = (p: P3) => { let d = 1e12, s = 0; for (const k of K) { const e = (k.p.x - p.x) ** 2 + (k.p.z - p.z) ** 2; if (e < d) { d = e; s = k.s; } } return tonoDe(tramoEn(lv, s)); }, tonoDe = (i: number) => { const z = Z[i]; return !z ? 0 : z.flota ? 2 : z.g < lv.g ? 1 : z.g > lv.g ? -1 : 0; };
  const cortina = (c: P3, giro: number, w: number, alto: number, pe = pesaEn(c)) => { const N = 6, X = v3(Math.cos(giro), 0, -Math.sin(giro)), F = v3(Math.sin(giro), 0, Math.cos(giro)), sem = r(); for (let j = 0; j <= N; j++) { const k = j / N, e = w * (1.5 - 0.5 * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2) + k * k * 0.5); for (let h = 0; h <= 4; h++) { const u = h / 4, p = c.clone().addScaledVector(X, (u - 0.5) * 2 * e).addScaledVector(F, 3 + (1 - k) ** 4 * 26 + Math.sin(u * Math.PI) * w * 0.12); W.p.push(p.x, c.y + alto * k, p.z); W.a.push(u, alto * k, alto, sem); W.b.push(w, pe); } } const b = W.p.length / 3 - (N + 1) * 5; for (let j = 0; j < N; j++) for (let h = 0; h < 4; h++) { const a = b + j * 5 + h; W.i.push(a, a + 1, a + 6, a, a + 6, a + 5); } };
  const fl = Z.findIndex((z) => z.flota), sF = Z[fl]!.s, bF = flota(lv, fl), pozo = sec('El pozo'), calma = sec('Silencio'), vuelta = sec('Vuelta al coloso');
  /** Monolito entero, partido en dos o tres trozos si está donde se flota; con sus cascadas en las caras que miran a la pista. */
  const monolito = (p: P3, w: number, d: number, alto: number, o: { agua?: number; parte?: boolean } = {}) => {
    const q = cerca(p), i = K.findIndex((k) => Math.abs(k.p.y - q.y) < 0.01 && Math.abs(Math.hypot(k.p.x - p.x, k.p.z - p.z) - q.d) < 0.5), k = K[Math.max(0, i)]!, giro = Math.atan2(k.p.x - p.x, k.p.z - p.z) + en(-0.35, 0.35), sem = r(), y0 = nivel - 20, y1 = y0 + alto;
    if (o.parte) { let y = y0, H = alto * en(0.4, 0.55); A.pon(p, w, d, y0, y0 + H, giro, { sem, de: [y0, y1] }); y = y0 + H; const n = 2 + (r() < 0.5 ? 1 : 0); for (let j = 0; j < n; j++) { const h = (y1 - y) / (n - j) * (j === n - 1 ? 1 : en(0.8, 1.15)); A.pon(p, w, d, y + 0.5, y + h, giro, { sem, de: [y0, y1], sube: 26 + j * 34 + r() * 14, sesgo: j === n - 1 ? w * 0.6 : 0 }); y += h; } }
    else A.pon(p, w, d, y0, y1, giro, { sem, punta: en(0.5, 0.9), sesgo: w * en(0.3, 1.1) });
    const F = v3(Math.sin(giro), 0, Math.cos(giro)); for (let j = 0; j < (o.agua ?? 0); j++) { const e = w * en(0.3, 0.55), x = (r() - 0.5) * 2 * (w * 0.75 - e); cortina(v3(p.x, nivel, p.z).addScaledVector(F, d).addScaledVector(v3(F.z, 0, -F.x), x), giro, e, alto * en(0.9, 1.25)); }
  };
  // el claro de Plomo: ahí no crece nada y se ve el horizonte. Se hacen y se tiran, para que el resto del bosque salga igual
  const c0 = sec('Plomo') + 180, c1 = sec('El yunque') + 160, tala = (s: number, f: () => void, z = c1) => { const n = [A.p, A.n, A.a, A.t, A.i, W.p, W.a, W.b, W.i].map((l) => l.length); f(); if (s > c0 && s < z) [A.p, A.n, A.a, A.t, A.i, W.p, W.a, W.b, W.i].forEach((l, i) => { l.length = n[i]!; }); };
  // tres planos: los que pasan zumbando, los que acompañan y los de un kilómetro, que casi no se mueven
  for (let s = 60; s < lv.length + 200; s += en(60, 125)) { if (s > pozo - 40 && s < calma + 20) continue; const l = r() < 0.5 ? -1 : 1, w = en(7, 15), x = en(46, 78), p = pos(s, l * x), c = cerca(p); if (c.d < w + 28) continue; if (Math.abs(s - sF - 350) < 420 && x < 60) continue; tala(s, () => monolito(p, w, w * en(0.7, 1.1), c.y - nivel + en(8, 95), { agua: r() < 0.3 ? 1 : 0, parte: s > sF - 60 && s < sF + 760 })); }
  for (let s = 0; s < lv.length + 500; s += en(110, 190)) { const l = r() < 0.5 ? -1 : 1, w = en(30, 66), p = pos(Math.min(s, lv.length + 280), l * en(140, 420), 0), c = cerca(p); if (c.d < w * 1.5 + 45) continue; tala(s, () => monolito(p, w, w * en(0.6, 1), c.y - nivel + en(90, 330), { agua: r() < 0.65 ? 1 + (r() < 0.4 ? 1 : 0) : 0, parte: s > sF - 100 && s < sF + 1100 })); }
  for (let s = 0; s < lv.length + 300; s += 330) for (const l of [-1, 1]) { const w = en(80, 150), p = pos(s, l * en(800, 1700)), c = cerca(p); if (c.d < 560) continue; tala(s, () => monolito(p, w, w * en(0.5, 0.9), en(600, 1250), { agua: 1 + Math.floor(r() * 2) }), l > 0 ? c1 + 700 : 0); }
  // los dos que enmarcan la meta, y el sol entre ellos
  for (const l of [-1, 1]) monolito(pos(lv.length + 330, l * 150), 62, 48, 620, { agua: 2 });
  // el coloso de la vuelta: se le da media vuelta con el agua subiendo a un lado
  { const p = pos(vuelta + 330, 290), c = cerca(p), R = Math.max(60, c.d - 95); for (let j = 0; j < 5; j++) { const a = (j / 5) * TAU, e = R * 0.52; A.pon(p.clone().add(v3(Math.cos(a) * e, 0, Math.sin(a) * e)), R * 0.42, R * 0.36, nivel - 20, c.y + 210 + j * 62, -a, { sem: 0.1 + j * 0.17, sesgo: 34 }); } for (let j = 0; j < 11; j++) { const a = (j / 11) * TAU + 0.2; cortina(v3(p.x + Math.cos(a) * R * 0.94, nivel, p.z + Math.sin(a) * R * 0.94), Math.PI / 2 - a, R * 0.13, c.y - nivel + en(210, 420)); } }
  // el pozo: dos torres por puerta, y por dentro una galería de losas en pie con el agua subiendo entre ellas
  { const viga = (s: number, y: number, w: number, h: number, d: number) => { const M = t.marco(s), c = v3().setFromMatrixPosition(M), g = Math.atan2(-M.elements[2]!, M.elements[0]!); A.pon(c, w, d, c.y + y, c.y + y + h, g, { liso: true, sem: r() }); }, giro = (s: number, l: number) => { const M = t.marco(s); return Math.atan2(-l * M.elements[0]!, -l * M.elements[2]!); };
    for (const s of [pozo + 10, calma - 30]) { for (const l of [-1, 1]) { const p = pos(s, l * 78); A.pon(p, 44, 48, nivel - 20, p.y + 300, giro(s, l), { sem: r(), punta: 0.94, sesgo: 40 }); cortina(v3(p.x, nivel, p.z).add(v3(Math.sin(giro(s, l)), 0, Math.cos(giro(s, l))).multiplyScalar(48)), giro(s, l), 14, p.y - nivel + 270); } viga(s, 74, 90, 70, 34); }
    for (let s = pozo + 90, j = 0; s < calma - 80; s += 44, j++) for (const l of [-1, 1]) { const x = (j + (l > 0 ? 1 : 0)) % 3 === 0 ? 74 : 60, p = pos(s, l * x), g = giro(s, l); if (cerca(p).d < 40) continue; if (x > 70) cortina(v3(p.x, nivel, p.z), g, 17, p.y - nivel + 190); else A.pon(p, 21.5, 14, nivel - 20, p.y + en(120, 200), g, { sem: r(), punta: 1, sesgo: 10 }); }
    for (let s = pozo + 170, j = 0; s < calma - 120; s += 150, j++) viga(s, 58 + (j % 2) * 26, 72, 15, 9); }
  // en cada línea de peso, dos columnas de agua que ya corren hacia donde se va a pesar; dentro del pozo las pone la galería. Y tres puertas de piedra donde había aros de cadena
  Z.forEach((z, i) => { if (z.flota || (z.s > pozo && z.s < calma + 20)) return; const m = t.marco(z.s).elements, g = Math.atan2(m[8]!, m[10]!); for (const l of [-1, 1]) { const p = pos(z.s, l * 40); cortina(v3(p.x, nivel, p.z), g, 9, p.y - nivel + 85, tonoDe(i)); } });
  for (const s of [1937, 4854, 6312]) { const m = t.marco(s), c = v3().setFromMatrixPosition(m), g = Math.atan2(-m.elements[2]!, m.elements[0]!); for (const l of [-1, 1]) { const p = pos(s, l * 52); A.pon(p, 13, 11, nivel - 20, c.y + 62, g, { sem: r(), punta: 0.94, sesgo: 0 }); } A.pon(c, 74, 12, c.y + 58, c.y + 76, g, { liso: true, sem: r() }); }
  malla(A.geo(), piedra(), 'monolitos');
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(W.p, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(W.a, 4)); g.setAttribute('aB', new THREE.Float32BufferAttribute(W.b, 2)); g.setIndex(W.i); malla(g, agua(), 'cascadas', 2); }
  const M = malla(new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), mar(), 'mar'); M.matrix.setPosition(0, nivel, 0);
  // las líneas: dos paneles, un dintel de galones y una franja en el suelo
  { const p: number[] = [], a: number[] = [], T0: number[] = [], I: number[] = []; Z.forEach((z, i) => { const de = i ? Z[i - 1]!.g : lv.g, d = z.flota ? 1 : z.g < de ? 1 : z.g > de ? -1 : 0, m = t.marco(z.s), quad = (L: [number, number, number, number, number][], k: number) => { const b = p.length / 3; for (const [x, y, w, u, v] of L) { const e = v3(x, y, w).applyMatrix4(m); p.push(e.x, e.y, e.z); a.push(u, v, d, k); T0.push(0); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    for (const l of [-1, 1]) for (const e of [0, 1]) quad([[l * 23 - 4, -34, -e * 5, -1, 0], [l * 23 + 4, -34, -e * 5, 1, 0], [l * 23 + 4, 34, -e * 5, 1, 68], [l * 23 - 4, 34, -e * 5, -1, 68]], 0);
    quad([[-15, 0.09, 1.6, 0, 0], [15, 0.09, 1.6, 0, 0], [15, 0.09, -1.6, 0, 1], [-15, 0.09, -1.6, 0, 1]], 1); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(a, 4)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T0, 1)); g.setIndex(I); malla(g, senal(), 'líneas de marea', 3); }
  { const n = 900, g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1), S = new Float32Array(n * 4); for (let i = 0; i < S.length; i++) S[i] = r(); g.index = pl.index; g.setAttribute('position', pl.attributes.position!); g.setAttribute('aZ', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = n; malla(g, motas(), 'motas', 4); }
  { const n = 620, g = new THREE.InstancedBufferGeometry(), b = roca(), C = new Float32Array(n * 4), G = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const s = sF + en(-20, 900), l = r() < 0.5 ? -1 : 1, x = l * (24 + r() ** 1.6 * 260), k = pos(s, x, 0), y0 = en(-75, -20), abajo = Math.abs(x) < 34 && r() < 0.5; C.set([k.x, k.y + y0, k.z, -y0 + (abajo ? en(-26, -10) : en(-6, 85))], i * 4); G.set([r() - 0.5, r() - 0.5, r() - 0.5, 0.7 + r() ** 3 * (Math.abs(x) > 60 ? 13 : 5)], i * 4); }
    g.setAttribute('position', b.attributes.position!); g.setAttribute('normal', b.attributes.normal!); g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 4)); g.setAttribute('aG', new THREE.InstancedBufferAttribute(G, 4)); g.instanceCount = n; malla(g, cascotes(), 'cascotes'); }
  // aves diminutas al pie de lo enorme: sin ellas no se sabe cuánto mide
  bandadas(t, [[260, -70, 40, 50], [900, 80, 50, 60], [1500, -80, 46, 60], [vuelta + 200, 110, 60, 80], [calma + 60, -90, 60, 70], [sF + 520, 100, 70, 80], [sec('Bajamar') + 300, -100, 50, 80], [lv.length - 160, 60, 60, 70]]);
  let ult = -1, cayo = true, subio = true, tk = 0; uAgua.value = 0; uSube.value = 0; uFlota.value = 0; uTono.value = 0;
  return {
    mueve(_s, seg, cam) {
      const st = q.estado(), dt = ult < 0 ? 0 : Math.min(0.05, Math.max(0, seg - ult)); ult = seg; M.matrix.setPosition(cam.x, nivel, cam.z); M.matrixWorldNeedsUpdate = true; if (!st) return;
      // cuánto flota todo: sube en dos segundos y medio, y cae en medio
      let f = 0; const g = st.grav; if (g && g.i === fl) { const d = st.t - g.t; f = d < 0 ? 0 : d < bF ? ss(0, 2.4, d) : Math.max(0, 1 - ((d - bF) / 0.6) ** 2);
        if (d > 0.02 && d < 0.4 && subio) { subio = false; q.suena('crujido', 0, 20); q.suena('bramido', 0, 60); q.tiembla(0.5); q.empuja(-3); } if (d > bF + 0.5 && d < bF + 0.9 && cayo) { cayo = false; q.suena('boom', -0.6, 40); q.suena('boom', 0.6, 60); q.suena('ram', 0, 15); q.tiembla(2.2); q.empuja(5); for (let j = 0; j < 8; j++) for (const l of [-1, 1]) { const p = pos(st.s + 40 + j * 45, l * (40 + (j % 3) * 26), -14); q.polvo.P.emit({ p, n: 150, v: v3(0, 58, 0), vel: 20, spread: 5, color: new THREE.Color(0.8, 0.9, 0.95), alpha: 0.42, size: 4.2, life: 1.9, grav: 42, drag: 0.4 }); if (j % 3 === 0) q.polvo.shock(p, 1.8); } } }
      if (!g || g.i < fl) { subio = true; cayo = true; }
      const w = f > 0 && g && st.t - g.t < bF ? 0 : pesaAhora(lv, st), to = f > 0.02 ? 0.35 * f : w < 0 ? 0 : w < lv.g ? Math.min(1, (lv.g - w) / 17) : -Math.min(1, (w - lv.g) / 20); uTono.value += (to - uTono.value) * Math.min(1, dt * 9); uFlota.value = f;
      const v = f > 0 ? 26 * (1 - f) ** 2 : to > 0 ? 26 + to * 60 : 26 + to * 150; tk += (v - tk) * Math.min(1, dt * 8); uAgua.value += tk * dt; uSube.value += dt * (1 - f); uCorre.value = seg * 1.2 % 1e4; { const b = (st.t * lv.bpm) / 60, e = b - Math.floor(b); uPulso.value = Math.exp(-e * 4); }
    },
    tira() { for (const g of propias) g.dispose(); },
  };
};
export default monta;
