// Riada (w8l3): el río pardo que se lo lleva todo. Cauce, laderas, casas ahogadas, la línea de alta tensión, la torre que cae y se vuelve rampa, el remolino, los tajos de la guillotina y la compuerta que cierra.
// Todo se coloca con el metro de pista `s` y los metros a un lado `l`; el agua, la ola y lo que flota comparten la misma cuenta de altura.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Propio, Presta, Sitio } from '../render/propio.ts';
import type { Taller } from '../render/caida.ts';
import type { Block } from '../sim/types.ts';
import { blockOffset } from '../sim/sim.ts';
import { RIADA } from '../levels/nuevos/w8l3.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../render/environment.ts';
import { beam, box, prep, v3, type Part } from '../render/mega.ts';
import { lee } from '../render/dibujo-agua.ts';
import { pielMonte } from '../render/montes.ts';
import { trastos } from '../render/riada.ts';
import { shipMask } from '../render/pipeline.ts';
import { shared } from '../render/shared.ts';
import { fbm, mulberry } from '../render/geo.ts';
import { aLado, compuerta } from './w8l3/compuerta.ts';
const { Fn, abs, atan, attribute, cameraPosition, dot, exp, float, fract, int, ivec2, length, log, max, mix, normalize, positionGeometry, positionPrevious, positionWorld, pow, reflect, sin, cos, smoothstep, textureLoad, uv, varying, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number };
const UP = v3(0, 1, 0), sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Cuánto baja la lámina bajo la calzada; a cuántos metros a la izquierda está el ojo del remolino y lo ancho que es. */
const BAJO = 4.7, OJO = -122, BOCA = 122, PASO = 10, DESDE = -190;
/** Nave, alto de la ola, reloj y último paso de la corriente. */
const uN = shared(new THREE.Vector4()), uCorre = shared(0), uOjo = shared(0), uLatigo = shared(0);
const M = new Map<string, THREE.Material>(), mat = <T extends THREE.Material>(k: string, f: () => T): T => { let m = M.get(k); if (!m) M.set(k, (m = f())); return m as T; };

/** El duelo baja por un barranco: 1, entre paredes; 0, valle abierto. */
const barranco = (s: number) => sm(RIADA.duelo - 150, RIADA.duelo + 250, s) * (1 - sm(RIADA.duelo + 2650, RIADA.duelo + 3000, s));

/** El río: eje, altura, ancho y rumbo cada diez metros. */
class Cauce {
  n: number; C: P3[] = []; F: P3[] = []; W: number[] = []; /** lo que se ladea el agua en los peraltes */ L: number[] = [];
  constructor(t: Taller) {
    const lv = t.lv, fin = lv.length + 880; this.n = Math.ceil((fin - DESDE) / PASO); const y: number[] = [], cu = (t.env as any).cu, o = new Float64Array(12);
    for (let i = 0; i <= this.n; i++) { const s = DESDE + i * PASO; let m = 1e9; for (const b of lv.blocks) if (b.role === 'floor' && !b.trigger && b.s0 < s + 50 && b.s1 > s - 50) m = Math.min(m, b.y0, b.y1); y.push(m > 1e8 ? y[i - 1] ?? 0 : m); }
    for (let i = 0; i <= this.n; i++) { const s = DESDE + i * PASO; let a = 0; for (let k = -5; k <= 5; k++) a += y[Math.max(0, Math.min(this.n, i + k))]!; cu.at(s, 0, Math.min(a / 11, y[i]!) - BAJO - 1.7 * (1 - sm(300, 3400, s)), o, true); this.L.push(o[4]!); this.C.push(v3(o[0], o[1], o[2])); this.F.push(v3(o[9], 0, o[11]).normalize());
      this.W.push(170 + 60 * sm(500, 1500, s) + 110 * sm(RIADA.remolino - 500, RIADA.remolino - 100, s) - 60 * sm(RIADA.remolino + 300, RIADA.remolino + 700, s) + 70 * sm(RIADA.torre + 200, RIADA.torre + 900, s) - 180 * barranco(s) - 40 * sm(RIADA.duelo + 1200, RIADA.duelo + 1500, s) * barranco(s) + 260 * sm(RIADA.cierra + 100, RIADA.cierra + 700, s)); }
  }
  private en(s: number) { const u = Math.max(0, Math.min(this.n - 0.001, (s - DESDE) / PASO)); return [Math.floor(u), u % 1] as const; }
  w(s: number) { const [i, k] = this.en(s); return this.W[i]! + (this.W[i + 1]! - this.W[i]!) * k; }
  f(s: number, o = v3()) { const [i, k] = this.en(s); return o.copy(this.F[i]!).lerp(this.F[i + 1]!, k).normalize(); }
  /** Punto del agua en calma. */
  at(s: number, l: number, y = 0, o = v3()) { const [i, k] = this.en(s); this.f(s, o); const fx = o.x, fz = o.z; o.copy(this.C[i]!).lerp(this.C[i + 1]!, k); o.x -= fz * l; o.z += fx * l; o.y += y + ((this.L[i]! + (this.L[i + 1]! - this.L[i]!) * k) * l) / (1 + (l / 34) ** 2); return o; }
  /** Marco de pie en el agua: -z río abajo. */
  marco(s: number, l: number, y = 0, giro = 0, vence = 0) { const f = this.f(s), D = v3().crossVectors(f, UP); return new THREE.Matrix4().makeBasis(D, UP, f.clone().negate()).setPosition(this.at(s, l, y)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(vence, giro, vence * 0.6))); }
  rapido(s: number) { return Math.min(1, Math.max(0, (this.at(s - 30, 0).y - this.at(s + 30, 0).y) / 60 - 0.06) * 4); }
}

/** Rompientes que corren hacia la nave, de lado a lado del río: de 0 a 1, afiladas arriba. */
const rompe: V = Fn(([s, l]: V) => { const w: V = s.add(uN.z.mul(24)).add(sin(l.mul(0.031)).mul(17)).add(sin(l.mul(0.083).add(s.mul(0.011))).mul(6)), c: V = sin(w.mul(0.105)).mul(0.5).add(0.5); return c.mul(c).mul(c).mul(sin(l.mul(0.052).add(s.mul(0.019)).add(uN.z.mul(0.3))).mul(0.4).add(0.6)); }).setLayout({ name: 'rompeParda', type: 'float', inputs: [{ name: 's', type: 'float' }, { name: 'l', type: 'float' }] });

/** Alto de la ola: rizo flojo junto a la calzada, bravo hacia las orillas, la riada que alcanza por los lados y el embudo del remolino. */
const ola: V = Fn(([s, l, rap]: V) => {
  const w: V = s.sub(uCorre), al: V = abs(l), a: V = sin(w.mul(0.051).add(l.mul(0.024))).mul(0.9).add(sin(w.mul(0.087).sub(l.mul(0.05)).add(1.7)).mul(0.6)).add(sin(w.mul(0.029).add(l.mul(0.013)).add(4)).mul(0.8));
  const tras: V = uN.x.add(mix(float(-95), float(210), smoothstep(34, 150, al))).sub(s).add(sin(l.mul(0.07).add(uN.z.mul(1.7))).mul(14)), ojo: V = smoothstep(BOCA, 0, length(vec2(l.sub(OJO), s.sub(uOjo))));
  return rompe(s, l).mul(smoothstep(19, 60, al).mul(3.4).add(0.3)).add(a.mul(mix(float(0.32), float(1.5), smoothstep(22, 120, al))).mul(rap.mul(0.8).add(1))).add(smoothstep(0, 46, tras).mul(smoothstep(420, 60, tras).mul(0.8).add(0.2)).mul(uN.y)).sub(ojo.mul(ojo).mul(74));
}).setLayout({ name: 'olaParda', type: 'float', inputs: [{ name: 's', type: 'float' }, { name: 'l', type: 'float' }, { name: 'rap', type: 'float' }] });
const aire = (c: V, l: V, d: V): V => mix(mix(uFogCol, uFogSun, pow(max(dot(d, uSun), 0), 4).mul(0.8)), c, exp(l.mul(uFogD).mul(-1.15)));
const luz = (): V => uFogCol.mul(0.95).add(uFogSun.mul(0.42)).add(uZen.mul(0.35));

function pielAgua() {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; const at: V = attribute('aRio', 'vec4'), ru: V = attribute('aRumbo', 'vec2');
  m.positionNode = Fn(() => { const p: V = positionGeometry, q: V = p.add(vec3(0, ola(at.x, at.y, at.z), 0)).toVar(); positionPrevious.assign(q); return q; })();
  m.colorNode = Fn(() => {
    shipMask.assign(0.2);
    const q: V = varying(at), F: V = varying(ru), rap: V = q.z, w: V = positionWorld, d0: V = w.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), d: V = d0.div(l).toVar(), p: V = vec2(q.y, q.x.sub(uCorre)).toVar(), al: V = abs(q.y).toVar(), cerca: V = smoothstep(900, 60, l).toVar();
    const a: V = lee(p, 190, 520).toVar(), b: V = lee(vec2(p.x.add(p.y.mul(0.05)), p.y), 71, 62, 0.31).toVar(), f: V = lee(vec2(p.x.sub(p.y.mul(0.08)), p.y), 23, 19, 0.67).toVar();
    const cr: V = rompe(q.x, q.y).toVar(), pend: V = a.xy.sub(0.5).mul(0.6).add(b.xy.sub(0.5).mul(0.55)).add(f.xy.sub(0.5).mul(0.5).mul(cerca)).mul(rap.mul(0.6).add(0.8)).toVar(), nn: V = normalize(vec3(F.y.mul(pend.x).sub(F.x.mul(pend.y)), 1, F.x.mul(pend.x).negate().sub(F.y.mul(pend.y)))).toVar(), alto: V = a.z.mul(0.42).add(b.z.mul(0.36)).add(f.z.mul(0.22)).toVar();
    // lo que dice «agua» es el cielo en ella: a ras devuelve el horizonte entero, y hacia el sol, un camino de brillos rotos
    const r: V = reflect(d, nn).toVar(), hs: V = max(dot(r, uSun), 0).toVar(), cielo: V = mix(mix(uFogCol.mul(0.5).add(uZen.mul(0.55)), uFogSun, hs.mul(hs).mul(0.55)), uZen.mul(1.5).add(uFogCol.mul(0.25)), smoothstep(0.05, 0.6, abs(r.y))), fr: V = pow(max(dot(d, nn).negate(), 0).oneMinus().clamp(0, 1), 3).mul(0.7).add(0.07);
    // barro en suspensión: dos tierras que no acaban de mezclarse, en vetas tendidas río abajo; más claro donde la cresta deja pasar la luz
    const veta: V = lee(vec2(p.x.add(a.x.sub(0.5).mul(22)), p.y), 36, 330, 0.77).toVar(), ocre: V = smoothstep(0.4, 0.62, veta.z.mul(0.7).add(a.w.mul(0.3))).toVar();
    const barro: V = mix(mix(vec3(0.03, 0.021, 0.016), vec3(0.095, 0.05, 0.021), ocre), mix(vec3(0.12, 0.084, 0.06), vec3(0.29, 0.155, 0.06), ocre), smoothstep(0.25, 0.8, alto).mul(0.6).add(cr.mul(0.55))).mul(luz().mul(0.7).add(0.35)), c1: V = mix(barro, cielo, fr).add(uFogSun.mul(pow(hs, 90).mul(3.2).add(pow(hs, 14).mul(0.22)))).toVar();
    const tras: V = uN.x.add(mix(float(-95), float(210), smoothstep(34, 150, al))).sub(q.x).toVar(), frente: V = smoothstep(-6, 16, tras).mul(smoothstep(230, 30, tras)).mul(smoothstep(0, 6, uN.y)).toVar();
    const o: V = vec2(q.y.sub(OJO), q.x.sub(uOjo)).toVar(), R: V = max(length(o), 1).toVar(), ojo: V = smoothstep(BOCA + 25, 30, R).toVar(), gira: V = lee(vec2(atan(o.x, o.y).div(6.28318).mul(5).add(log(R).mul(1.9)).add(uN.z.mul(0.42)).mul(64), R.sub(uN.z.mul(-9))), 64, 74).toVar(), brazo: V = smoothstep(0.42, 0.62, gira.z).mul(ojo).toVar();
    const hilo: V = lee(vec2(p.x.add(b.x.sub(0.5).mul(16)), p.y), 57, 120, 0.13).z.toVar(), orilla: V = smoothstep(26, 4, q.w.sub(al)).toVar();
    const hay: V = max(max(max(rap.mul(0.34), 0.13).mul(smoothstep(0.5, 0.68, b.z.mul(0.35).add(hilo.mul(0.65)))), orilla.mul(0.62).add(smoothstep(0.6, 0.74, veta.w).mul(0.42))), max(frente.mul(1.25), max(brazo.mul(1.3), smoothstep(0.55, 0.9, cr).mul(smoothstep(12, 40, al).mul(0.6).add(0.4)).mul(0.92)))).toVar();
    const fina: V = lee(p, 31, 58, 0.5).w.mul(0.62).add(lee(p, 9, 14, 0.2).w.mul(0.38).mul(cerca)).add(cerca.oneMinus().mul(0.12)).toVar(), esp: V = smoothstep(float(0.98).sub(hay), float(1.32).sub(hay), fina.add(0.06)).toVar();
    const espuma: V = mix(vec3(0.42, 0.33, 0.23), vec3(1.16, 1.02, 0.82), smoothstep(0.36, 0.86, fina.mul(0.75).add(f.z.mul(0.5)))).mul(luz().mul(0.6).add(uZen.mul(0.5)).add(0.12));
    return aire(mix(c1.mul(smoothstep(88, 12, R).mul(0.86).oneMinus()), espuma, esp.mul(0.92)), l, d);
  })(); return m;
}

function pinta(t: Taller, g: THREE.BufferGeometry, m: THREE.Material, n: string, orden = 0) { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2)); const q = new THREE.Mesh(g, m); q.name = n; q.frustumCulled = false; q.castShadow = q.receiveShadow = false; q.matrixAutoUpdate = false; q.renderOrder = orden; t.root.add(q); return q; }

function lamina(t: Taller, c: Cauce) {
  const P: number[] = [], A: number[] = [], D: number[] = [], I: number[] = [], K = 22, X: number[] = []; for (let k = -K; k <= K; k++) { const e = Math.abs(k / K); X.push(Math.sign(k) * (0.5 * e + 0.55 * e * e)); }
  const fin = t.lv.length + 870, n = Math.round((fin - DESDE) / 8), q = v3(), f = v3();
  for (let i = 0; i <= n; i++) { const s = DESDE + (i / n) * (fin - DESDE), W = c.w(s), rap = c.rapido(s); c.f(s, f); const fx = f.x, fz = f.z; const cae = s - RIADA.presa, ala = cae > 0 ? Math.min(W, aLado(cae)) : 0; X.forEach((e) => { const l = cae > 0 ? Math.sign(e || 1) * (ala + (W * 1.1 - ala) * Math.abs(e)) : e * W; c.at(s, l, cae > 0 ? c.at(RIADA.presa, 0).y - c.at(s, 0).y : 0, q); P.push(q.x, q.y, q.z); A.push(s, l, rap, W); D.push(fx, fz); }); if (i && cae < 300) for (let k = 0; k < X.length - 1; k++) { if (cae > 0 && k === K - 1) continue; const a = (i - 1) * X.length + k, b = a + X.length; I.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aRio', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aRumbo', new THREE.Float32BufferAttribute(D, 2)); g.setIndex(I); g.computeVertexNormals(); pinta(t, g, mat('agua', pielAgua), 'riada parda');
  const F = (X.length - 1) * 6, paso = (fin - DESDE) / n, de = (s: number) => Math.max(0, Math.floor((s - DESDE) / paso)) * F; return (s: number) => { const a = Math.min(de(s - 700), I.length); g.setDrawRange(a, Math.max(0, Math.min(I.length, de(s + 2600)) - a)); };
}

/** Laderas a los dos lados, en el marco del río: ribera, bancales y monte. */
const TIERRA = [[-46, -16], [-14, -5], [10, 4], [45, 17], [95, 46], [170, 98], [280, 168], [430, 232], [640, 286], [900, 300]] as const;
const suelo = (s: number, d: number, k: number) => { const [e, h] = TIERRA[k]!, u = s * 0.0021 + d * 9, a = Math.max(0, k - 2) / 7; return [e + fbm(u * 3, k * 0.7, 3, 2) * 26 * (k > 1 ? 1 : 0.3), h * (1 + 0.9 * barranco(s)) * (1 + a * 0.55 * fbm(u * 1.7, k * 0.35 + d, 7, 3)) + a * 60 * fbm(u * 5, k * 0.8, 11, 3)] as const; };
/** En las curvas la ladera de un lado se metía en el valle y asomaba como una lámina: donde cae cerca de otro tramo del río, baja a la altura que le toca allí. */
function encaja(c: Cauce, s: number, lejos: number, q: P3) {
  if (lejos < 300) return; for (let j = 0; j <= c.n; j += 4) { const p = c.C[j]!, sj = DESDE + j * PASO; if (Math.abs(sj - s) < 60) continue; const x = Math.hypot(p.x - q.x, p.z - q.z), e = x - c.W[j]!; if (x > lejos * 0.97 || e > 640) continue; let k = 0; while (k < TIERRA.length - 2 && TIERRA[k + 1]![0] < e) k++; const [e0, h0] = TIERRA[k]!, [e1, h1] = TIERRA[k + 1]!; q.y = Math.min(q.y, p.y + Math.max(-16, h0 + ((h1 - h0) * (e - e0)) / (e1 - e0))); }
}
/** El monte del valle con lo que cuenta la riada: abajo, la franja de barro mojado que deja al subir y bajar; en medio, huertos en bancales, cada parcela de su cultivo; y las heridas de tierra por donde se ha ido la ladera. No añade texturas. */
function pielRibera(mats: any): THREE.Material {
  const m = pielMonte(mats) as any, c: V = m.colorNode, br: V = m.emissiveNode.div(c.add(0.004)), q: V = varying(attribute('aAlto', 'vec2')).toVar(), h: V = q.x, s: V = q.y, on: V = sin(s.mul(0.031)).add(sin(s.mul(0.0127).add(h.mul(0.02)).add(2))).mul(0.5).toVar(), gr: V = dot(c, vec3(0.35, 0.5, 0.15)).mul(3.2).add(0.55).toVar(), az = (n: V): V => fract(sin(n.mul(12.9898)).mul(43758.5453));
  const e: V = h.add(on.mul(7)).div(9).toVar(), i: V = TSL.floor(e as any), f: V = fract(e).toVar(), u: V = s.div(74).add(az(i).mul(5)).toVar(), k: V = az(TSL.floor(u as any).add((i as V).mul(7.3))).toVar(), surco: V = sin(s.mul(1.15).add(h.mul(0.3))).mul(0.5).add(0.5);
  const cult: V = mix(mix(vec3(0.075, 0.125, 0.035), vec3(0.3, 0.22, 0.07), smoothstep(0.3, 0.34, k)), mix(vec3(0.17, 0.085, 0.045), vec3(0.14, 0.17, 0.05), smoothstep(0.78, 0.82, k)), smoothstep(0.55, 0.59, k)).mul(surco.mul(0.3).add(0.8)), muro: V = vec3(0.27, 0.22, 0.16).mul(az(TSL.floor(s.mul(0.45) as any).add(i)).mul(0.5).add(0.6)), huerto: V = mix(cult, muro, smoothstep(0.7, 0.78, f)).mul(gr), donde: V = smoothstep(18, 26, h).mul(smoothstep(120, 84, h.add(on.mul(26)))).mul(smoothstep(-0.35, 0.1, sin(s.mul(0.0071).add(1.1)))).toVar();
  const cano: V = abs(sin(s.mul(0.0093).add(sin(h.mul(0.021)).mul(0.16)))).toVar(), herida: V = smoothstep(h.mul(0.0007).add(0.2), 0.03, cano).mul(smoothstep(300, 170, h)).toVar(), tierra: V = mix(vec3(0.2, 0.095, 0.045), vec3(0.4, 0.23, 0.11), sin(h.mul(0.11).add(s.mul(0.25))).mul(0.5).add(0.5)).mul(gr);
  const barro: V = mix(vec3(0.07, 0.046, 0.03), vec3(0.2, 0.135, 0.08), smoothstep(-6, 26, h.add(on.mul(5)))).mul(gr), fin: V = mix(mix(mix(c, huerto, donde.mul(0.9)), tierra, herida.mul(0.92)), barro, smoothstep(27, 21, h.add(on.mul(6)))).toVar(); m.colorNode = fin; m.emissiveNode = br.mul(fin); return m;
}
function laderas(t: Taller, c: Cauce) {
  const P: number[] = [], H: number[] = [], AL: number[] = [], I: number[] = [], N = TIERRA.length, fin = t.lv.length + 860, n = Math.round((fin - DESDE) / 22), q = v3();
  for (const d of [-1, 1]) { const b0 = P.length / 3; for (let i = 0; i <= n; i++) { const s = DESDE + (i / n) * (fin - DESDE), W = c.w(s); for (let k = 0; k < N; k++) { const [e, h] = suelo(s, d, k); c.at(s, d * (W + e), h, q); encaja(c, s, W + e, q); P.push(q.x, q.y, q.z); AL.push(h, s); H.push(0.35 + 0.65 * Math.min(1, Math.max(0, 0.5 + fbm(s * 0.011, k * 0.9 + d, 5, 3)))); } if (i) for (let k = 0; k < N - 1; k++) { const a = b0 + (i - 1) * N + k, b = a + N; d > 0 ? I.push(a, a + 1, b, b, a + 1, b + 1) : I.push(a, b, a + 1, b, b + 1, a + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aHueco', new THREE.Float32BufferAttribute(H, 1)); g.setAttribute('aAlto', new THREE.Float32BufferAttribute(AL, 2)); g.setIndex(I); g.computeVertexNormals(); const m = pinta(t, g, mat('monte', () => pielRibera((t.env as any).mats)), 'laderas'); m.receiveShadow = false; /* con sombra propia pasaría de 16 texturas */
  // árboles: en la ribera y con el agua por la cintura
  const r = mulberry(77), L: THREE.BufferGeometry[] = [], col = new THREE.Color(), pone = (h: THREE.BufferGeometry, x: number, k: number) => { h = h.index ? h.toNonIndexed() : h; h.computeVertexNormals(); col.setHex(x); const a = new Float32Array(h.attributes.position!.count * 3); for (let i = 0; i < a.length; i += 9) { const e = k * (0.7 + r() * 0.6); for (let j = 0; j < 9; j += 3) a.set([col.r * e, col.g * e, col.b * e], i + j); } h.setAttribute('color', new THREE.BufferAttribute(a, 3)); L.push(h); };
  pone(new THREE.CylinderGeometry(0.25, 0.6, 9, 4, 1, true).translate(0, 3, 0), 0x4a3422, 1); for (let k = 0; k < 5; k++) pone(new THREE.ConeGeometry(4.6 - k * 0.78, 4.9, 7, 1, true).rotateY(k * 1.3).translate(0, 5.7 + k * 3.1, 0), k % 2 ? 0x2c3a1c : 0x3a4722, 1);
  const g2 = mergeGeometries(L, false)!, CU = 2600, TANDA = 650, B: { s: number; im: THREE.InstancedMesh }[] = [], nb = Math.ceil((fin - DESDE) / TANDA), por = Math.floor(CU / nb), ma = mat('arbol', () => { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }); const k: V = attribute('color', 'vec3'); m.colorNode = k; m.roughnessNode = float(0.9); m.emissiveNode = k.mul(luz()).mul(0.35); return m; }), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = v3();
  for (let j = 0; j < nb; j++) { const im = new THREE.InstancedMesh(g2, ma, por); for (let i = 0; i < por; i++) { const s = DESDE + (j + r()) * TANDA, d = i % 2 ? 1 : -1, W = c.w(s), agua = i % 9 === 0, k = agua ? 0 : 2 + Math.floor(r() * 5), u = r(), a = suelo(s, d, k), b = suelo(s, d, k + 1), e = agua ? -10 - r() * 60 : a[0] + (b[0] - a[0]) * u, h = agua ? -5 : a[1] + (b[1] - a[1]) * u - 1; const z = 0.9 + r() * 0.9; im.setMatrixAt(i, M4.compose(c.at(s, d * (W + e), h, q), Q.setFromEuler(E.set((r() - 0.5) * (agua ? 0.7 : 0.12), r() * 6.28, (r() - 0.5) * (agua ? 0.7 : 0.12))), S.set(z, z * (0.9 + r() * 0.4), z))); }
    im.name = 'arboles'; im.frustumCulled = false; im.castShadow = false; t.root.add(im); B.push({ s: DESDE + j * TANDA, im }); }
  return (s: number) => { for (const q of B) q.im.visible = q.s < s + 1450 && q.s + TANDA > s - 300; };
}

const V3 = (g: THREE.BufferGeometry, r = 0.5) => prep(g, r);
/** Torre de celosía de `H` metros, de pie sobre el origen. */
function celosia(H: number, a0: number, a1: number, n: number, brazos: readonly (readonly [number, number])[], g = 1, balizada = false): Pieza[] {
  const L: Pieza[] = [], A = (h: number) => a0 + (a1 - a0) * Math.min(1, h / H), pon = (a: P3, b: P3, w: number, slot = 'steel', tint = 0xb8bcc0) => L.push({ slot, g: V3(beam(a, b, w * g)), tint, tile: 5 });
  const esq = (h: number, k: number) => { const q = A(h); return v3([-q, q, q, -q][k & 3]!, h, [-q, -q, q, q][k & 3]!); };
  for (let i = 0; i < n; i++) { const h0 = (i / n) * H, h1 = ((i + 1) / n) * H, S = balizada ? 'metal_painted' : 'steel', S2 = balizada ? 'metal_painted' : 'rust', c1 = balizada ? (i % 2 ? 0xf0ece4 : 0xe03a20) : 0xb8bcc0, c2 = balizada ? c1 : 0xb08a70; for (let k = 0; k < 4; k++) { pon(esq(h0, k), esq(h1, k), 1.1, S, c1); pon(esq(h0, k), esq(h1, k + 1), 0.5, S2, c2); pon(esq(h0, k + 1), esq(h1, k), 0.5, S2, c2); pon(esq(h1, k), esq(h1, k + 1), 0.55, S, c1); } }
  for (const [h, w] of brazos) for (const d of [-1, 1]) { const q = A(h), p = v3(d * w, h + 1, 0); for (const z of [-1, 1]) { pon(v3(d * q, h, z * q), p, 0.7); pon(v3(d * q, h + q * 1.1, z * q), p, 0.5); } for (let k = 1; k < 4; k++) pon(v3(d * (q + ((w - q) * k) / 4), h, -q * (1 - k / 4)), v3(d * (q + ((w - q) * k) / 4), h, q * (1 - k / 4)), 0.35);
    for (let k = 0; k < 6; k++) L.push({ slot: 'metal_painted', g: V3(new THREE.CylinderGeometry(0.85 * g, 0.85 * g, 0.35 * g, 8).translate(p.x, h - 0.8 * g * k, 0)), tint: 0x7a3a24, tile: 3 }); }
  return L;
}

/** Lo que se ve de una casa cuando el agua le llega al primer piso. */
function casa(r: () => number): Pieza[] {
  const w = 11 + r() * 7, l = 13 + r() * 10, h = 9 + r() * 6, L: Pieza[] = [], p = (slot: string, g: THREE.BufferGeometry, tint: number) => L.push({ slot, g: V3(g, r()), tint, tile: 5 }), cal = [0xe8d8b8, 0xd8b890, 0xc8a488, 0xe0dcd0][Math.floor(r() * 4)]!;
  p('concrete', box(w, h + 6, l, v3(0, h / 2 - 3, 0)), cal); for (const e of [-1, 1]) { p('sandstone', box(w * 0.68, 0.7, l + 2.4, v3(e * w * 0.29, h + w * 0.17, 0), new THREE.Euler(0, 0, -e * 0.62)), 0xb0583a); for (let k = -1; k <= 1; k++) p('basalt', box(0.3, 2.6, 1.9, v3((e * w) / 2, h * 0.62, k * l * 0.3)), 0x20242a); }
  p('concrete', new THREE.CylinderGeometry(w * 0.36, w * 0.5 * 1.42, w * 0.34, 4).rotateY(Math.PI / 4).scale(0.98, 1, (l / w) * 0.9).translate(0, h + w * 0.14, 0), cal); p('concrete', box(1.8, 5, 1.8, v3(w * 0.22, h + w * 0.34, l * 0.24)), 0x9a6a50); return L;
}

/** Orillas: casas ahogadas, la línea de alta tensión con sus cables, un viaducto roto con un tren colgando y el puente del tren. */
function orillas(t: Taller, c: Cauce) {
  const r = mulberry(1953), con = (s: number) => 300 + Math.floor(s / 900), G = (L: Pieza[], m: THREE.Matrix4, s: number) => t.gigante(L, m, { con: con(s), poda: false });
  for (let s = 120, i = 0; s < t.lv.length + 300; s += 34 + r() * 46, i++) { const d = r() < 0.5 ? -1 : 1, W = c.w(s), l = d * (46 + r() * (W - 60)); if (Math.hypot(l - OJO, s - RIADA.remolino) < BOCA + 20 || s > RIADA.duelo + 100 && s < RIADA.cierra && Math.abs(l) < 90 || s > RIADA.presa - 70 && s < RIADA.presa + 330 || s > RIADA.presa && Math.abs(l) < 80) continue; const L = casa(r), m = c.marco(s, l, s > RIADA.presa ? -9 : -1 - r() * 3 - 6 * sm(300, 3400, s), r() * 6.28, (r() - 0.5) * 0.22); if (Math.abs(l) > 75) t.gigante(L, m, { con: con(s) + 80, poda: false, sombra: false }); /* las lejanas, sin sombra: caería en el agua, donde no se ve */ else G(L, m, s); }
  const T: P3[][] = []; for (let s = 150, k = 0; s < RIADA.cierra - 100; s += 290, k++) { const W = c.w(s), l = W * 0.72; if (Math.abs(s - RIADA.torre) < 60) continue; const m = c.marco(s, l, -8, 0, (r() - 0.5) * 0.1), br = [[74, 22], [90, 17], [106, 13]] as const; t.gigante(celosia(118, 8.5, 1.8, 5, br), m, { con: con(s), poda: false, sombra: false }); T.push(br.flatMap(([h, w]) => [-1, 1].map((d) => v3(d * w, h - 5, 0).applyMatrix4(m)))); }
  for (let i = 1; i < T.length; i++) for (let k = 0; k < 6; k++) { const a = T[i - 1]![k]!, b = T[i]![k]!; if (a.distanceTo(b) > 420) continue; let p = a; for (let j = 1; j <= 6; j++) { const u = j / 6, q = a.clone().lerp(b, u); q.y -= 60 * u * (1 - u); G([{ slot: 'steel', g: V3(beam(p, q, 0.45)), tint: 0x30343a, tile: 4 }], new THREE.Matrix4(), 150 + i * 290); p = q; } }
  // viaducto roto: se pasa por debajo del vano que falta, con los vagones asomados
  const puente = (s: number, h: number, hueco: number, tren: boolean) => { const m = c.marco(s, 0), W = c.w(s) + 60, L: Pieza[] = [], p = (slot: string, g: THREE.BufferGeometry, tint: number, tile = 10) => L.push({ slot, g: V3(g, r()), tint, tile });
    for (const d of [-1, 1]) for (let x = hueco; x < W; x += 58) { p('concrete', box(9, h + 26, 15, v3(d * x, h / 2 - 13, 0)), 0xa89c88); p('concrete', box(15, 6, 21, v3(d * x, h - 3, 0)), 0x9a8e7c); const g = new THREE.TorusGeometry(27, 3, 6, 18, Math.PI).scale(1, 0.85, 4.4).translate(d * (x + 29), h - 25, 0); if (x + 58 < W + 40) { p('concrete', g, 0xb0a48e); p('concrete', box(58, 5, 17, v3(d * (x + 29), h + 2.5, 0)), 0xa89c88); for (const e of [-1, 1]) p('rust', box(58, 2.4, 0.6, v3(d * (x + 29), h + 6, e * 8)), 0xa06a48); } }
    for (const d of [-1, 1]) for (let k = 0; k < 7; k++) p('rust', beam(v3(d * hueco, h + 1 - r() * 3, (k - 3) * 2.2), v3(d * (hueco - 5 - r() * 9), h - 2 - r() * 9, (k - 3) * 2.4), 0.5), 0x8a5238, 3);
    if (tren) { for (let k = 0; k < 4; k++) p('metal_painted', box(22, 9, 7.6, v3(-(hueco + 20 + k * 25), h + 11, 0)), [0x9a3a2a, 0x3a6a72, 0xa88a4a, 0x9a3a2a][k]!, 5); for (const [y, z, k] of [[h - 6, 0.95, 0], [h - 25, 1.35, 1]] as const) p('metal_painted', new THREE.BoxGeometry(22, 9, 7.6).rotateZ(z).translate(-(hueco - 4 - k * 3), y + 8, 0), k ? 0x3a6a72 : 0x9a3a2a, 5); }
    t.gigante(L, m, { poda: false }); };
  RIADA.puentes.forEach((s, i) => puente(s, [66, 58, 74][i]!, [44, 40, 46][i]!, i !== 1));
  // el pueblo: calles de casas ladera arriba, y campanarios a los que el agua les va llegando a las campanas
  for (let s = -100; s < RIADA.cierra - 100; s += (s < RIADA.duelo + 400 ? 26 : 38) + r() * 16) { const d = r() < 0.5 ? -1 : 1, k = 1 + Math.floor(r() * 3), a = suelo(s, d, k), b = suelo(s, d, k + 1), u = r(); t.gigante(casa(r), c.marco(s, d * (c.w(s) + a[0] + (b[0] - a[0]) * u), a[1] + (b[1] - a[1]) * u - 3, (d * Math.PI) / 2 + (r() - 0.5) * 0.5), { con: con(s) + 40, poda: false, sombra: false }); }
  for (const [s, l, h] of [[330, -60, 0], [760, 66, -8], [1230, -66, -14], [RIADA.torre - 640, 76, -24], [RIADA.torre + 700, -84, -34]] as const) { const L: Pieza[] = [], p = (slot: string, g: THREE.BufferGeometry, tint: number, tile = 7) => L.push({ slot, g: V3(g, r()), tint, tile });
    p('concrete', box(15, 74, 15, v3(0, 27, 0)), 0xe0d0ac); for (const y of [22, 44, 63]) p('sandstone', box(17, 1.8, 17, v3(0, y, 0)), 0xb89468); for (const x of [-1, 1]) for (const z of [-1, 1]) p('concrete', box(3.4, 15, 3.4, v3(x * 5.8, 71, z * 5.8)), 0xe0d0ac); p('brass', new THREE.CylinderGeometry(1.6, 3.6, 5.5, 14).translate(0, 71, 0), 0xd8a040, 3); p('sandstone', box(17, 2, 17, v3(0, 79.5, 0)), 0xb89468); p('sandstone', new THREE.ConeGeometry(12, 26, 4).rotateY(Math.PI / 4).translate(0, 93, 0), 0xa84a30, 4); p('steel', box(0.6, 9, 0.6, v3(0, 110, 0)), 0x30343a); p('steel', box(4, 0.6, 0.6, v3(0, 111, 0)), 0x30343a);
    p('concrete', box(24, 30, 46, v3(0, 4, -29)), 0xd8c49c); for (const e of [-1, 1]) p('sandstone', box(17, 1, 48, v3(e * 7, 23, -29), new THREE.Euler(0, 0, -e * 0.62)), 0xb0563a, 4); t.gigante(L, c.marco(s, l, h, (r() - 0.5) * 0.6, 0.05), { poda: false }); }
  // entre la torre y La Viuda: a un lado, el transbordador que la riada ha dejado montado sobre un banco; al otro, los silos del puerto, uno ya vencido
  { const L: Pieza[] = [], p = (slot: string, g: THREE.BufferGeometry, tint: number, tile = 7) => L.push({ slot, g: V3(g, r()), tint, tile }), casco = (h0: number, h1: number, w: number, l: number, slot: string, tint: number) => { const S = new THREE.Shape(); S.moveTo(-w, l); S.lineTo(-w, -l * 0.55); S.quadraticCurveTo(-w * 0.8, -l * 0.86, 0, -l); S.quadraticCurveTo(w * 0.8, -l * 0.86, w, -l * 0.55); S.lineTo(w, l); S.closePath(); p(slot, new THREE.ExtrudeGeometry(S, { depth: h1 - h0, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, h1, 0), tint); };
    casco(-14, -1, 12.5, 62, 'rust', 0x8a3424); casco(-1, 0.8, 13.2, 64, 'metal_painted', 0xe8dcc0); casco(0.8, 11, 13, 63, 'metal_painted', 0x1f4a52); casco(11, 12.4, 13.8, 65, 'metal_painted', 0xe8dcc0);
    for (const [y, w, l, z] of [[12.4, 11, 43, 8], [19.4, 10, 36, 6], [26.4, 8.5, 20, -8]] as const) { p('metal_painted', box(w * 2, 6, l * 2, v3(0, y + 3, z)), 0xe6dcc6); p('metal_painted', box(w * 2 + 2.4, 0.8, l * 2 + 3, v3(0, y + 6.5, z)), 0xb8402a); for (const e of [-1, 1]) { for (let j = -l + 3; j < l - 2; j += 5) p('basalt', box(0.4, 2.6, 3, v3(e * (w + 0.05), y + 3.4, z + j)), 0x141c22); p('steel', box(0.25, 0.25, l * 2 + 2, v3(e * (w + 1), y + 8.2, z)), 0xd8d4c8); } p('basalt', box(w * 1.7, 2.6, 0.4, v3(0, y + 3.4, z - l - 0.05)), 0x141c22); }
    for (const z of [10, 26]) { p('metal_painted', new THREE.CylinderGeometry(3.4, 4, 17, 18).rotateX(0.14).translate(0, 41, z), 0xb8402a); p('metal_painted', new THREE.CylinderGeometry(3.5, 3.6, 3, 18).rotateX(0.14).translate(0, 46, z + 0.8), 0x1a1c1e); } p('steel', beam(v3(0, 32, -20), v3(0, 58, -17), 0.8), 0xd8d4c8); for (const e of [-1, 1]) { p('steel', beam(v3(0, 56, -17), v3(e * 11, 13, -50), 0.2), 0x30343a); for (let k = 0; k < 4; k++) p('metal_painted', new THREE.CapsuleGeometry(1.7, 6, 4, 10).rotateX(Math.PI / 2).translate(e * 12.6, 22.5, -14 + k * 13), 0xe07a24); }
    t.gigante(L, c.marco(RIADA.torre + 470, -112, 5, 0.62, 0.13), { poda: false });
    const N: Pieza[] = [], n = (slot: string, g: THREE.BufferGeometry, tint: number, tile = 8) => N.push({ slot, g: V3(g, r()), tint, tile }); for (let k = 0; k < 4; k++) { const z = k * -27; for (const g of [new THREE.CylinderGeometry(11, 11, 74, 26).translate(0, 26, z)]) n('concrete', g, 0xd8c8a4); for (const y of [4, 24, 44, 60]) n('rust', new THREE.CylinderGeometry(11.4, 11.4, 1, 26).translate(0, y, z), 0x8a5236); n('metal_painted', new THREE.ConeGeometry(12, 8, 26).translate(0, 67, z), 0xa84a30); } n('metal_painted', box(7, 7, 100, v3(0, 76, -40)), 0x3c6a68); n('steel', beam(v3(0, 76, 8), v3(0, 0, 46), 3), 0xa8a090);
    t.gigante(N, c.marco(RIADA.torre + 560, 118, -5, -0.12), { poda: false });
    const F: Pieza[] = []; F.push({ slot: 'concrete', g: V3(new THREE.CylinderGeometry(11, 11, 74, 26).translate(0, 20, 0)), tint: 0xd8c8a4, tile: 8 }, { slot: 'metal_painted', g: V3(new THREE.ConeGeometry(12, 8, 26).translate(0, 61, 0)), tint: 0xa84a30, tile: 8 }); t.gigante(F, c.marco(RIADA.torre + 400, 104, 2, 0.4, 0.95), { poda: false }); }
  for (let s = 200; s < t.lv.length + 600; s += 260) for (const d of [-1, 1]) t.bruma(c.at(s + (d > 0 ? 130 : 0), d * (c.w(s) + 20), 26), 430, 80, 0.4, [1, 0.9, 0.78]);
}

/** Módulos de lo que flota: la panza que asoma bajo la calzada. Doce metros de ancho por veinte de largo, con la calzada en y = 0. */
function panzas(tipo: string): Pieza[] {
  const L: Pieza[] = [], p = (slot: string, g: THREE.BufferGeometry, tint: number, tile = 5) => L.push({ slot, g: V3(g, (L.length * 0.37) % 1), tint, tile });
  // la piel de arriba, siete centímetros sobre la calzada y sin llegar al borde: el filo amarillo sigue diciendo por dónde se pisa
  const piel = (slot: string, tint: number, tinta2: number, paso: number, tile = 3) => { p(slot, box(10.4, 0.05, 19.4, v3(0, 0.03, 0)), tint, tile); for (let z = -9; z <= 9; z += paso) p(slot, box(10.4, 0.05, paso * 0.28, v3(0, 0.05, z)), tinta2, tile); };
  if (tipo === 'casa') piel('sandstone', 0xb04a2c, 0x7a2e1c, 1.5); else if (tipo === 'vagon') piel('metal_painted', 0x8f3a2a, 0x5a2218, 2.25); else if (tipo === 'tubo') piel('metal_painted', 0x3c6a68, 0x24403f, 4.5); else if (tipo === 'tronco') piel('rock', 0x7a4e2c, 0x4a2c18, 1.1); else piel('metal_plate', 0x7c868c, 0xb8862a, 6);
  if (tipo === 'casa') { p('concrete', box(11, 5.5, 18.6, v3(0, -4.2, 0)), 0xe0cca4); for (const e of [-1, 1]) { p('sandstone', box(4.4, 0.5, 20, v3(e * 7.6, -2.3, 0), new THREE.Euler(0, 0, -e * 0.6)), 0xb8583a, 3); for (const z of [-6, 0, 6]) { p('basalt', box(0.3, 2, 2, v3(e * 5.6, -4.2, z)), 0x1c2026); p('metal_painted', box(0.4, 2.4, 0.9, v3(e * 5.7, -4.2, z + 1.6)), 0x4a7a5a); } } }
  else if (tipo === 'vagon') { p('metal_painted', box(10.8, 4.6, 18.8, v3(0, -3.6, 0)), 0xa03c28); for (const e of [-1, 1]) { for (let k = -4; k <= 4; k++) p('rust', box(0.4, 4.4, 0.5, v3(e * 5.55, -3.6, k * 2.2)), 0x8a4a34); p('metal_painted', box(0.5, 3.8, 5, v3(e * 5.6, -3.6, 0)), 0xb8923c); p('steel', box(0.6, 0.6, 19.4, v3(e * 5.5, -1.4, 0)), 0x6a6e72); } p('steel', box(1.4, 1.2, 1.6, v3(0, -4.6, 10)), 0x44484c); }
  else if (tipo === 'tubo') for (const e of [-1, 1]) { p('metal_painted', new THREE.CylinderGeometry(2.9, 2.9, 20, 18, 1, false).rotateX(Math.PI / 2).translate(e * 3, -3.4, 0), 0x4a7a78); for (const z of [-9.4, 0, 9.4]) p('rust', new THREE.CylinderGeometry(3.4, 3.4, 0.7, 18).rotateX(Math.PI / 2).translate(e * 3, -3.4, z), 0xa8643c); }
  else if (tipo === 'tronco') for (let k = 0; k < 6; k++) { p('rock', new THREE.CylinderGeometry(1.05 + (k % 3) * 0.12, 1.2, 21 + (k % 2) * 2.4, 9).rotateX(Math.PI / 2).translate(-5 + k * 2, -2.5, (k % 3) - 1), 0x8a5a34, 3); }
  else { p('metal_plate', box(11.6, 1, 19.6, v3(0, -1.9, 0)), 0x8a9298); for (const z of [-8.6, -3, 3, 8.6]) p('rust', box(11.8, 3.6, 0.8, v3(0, -3.6, z)), 0xb0643a); for (const e of [-1, 1]) p('metal_painted', box(0.9, 4.4, 19.8, v3(e * 5.9, -3.2, 0)), 0xd09a2c); }
  return L;
}
/** Cada bloque que flota, con su panza y su collar de espuma, movidos con el mismo vaivén que la simulación. */
function flotando(t: Taller, c: Cauce) {
  const cu = (t.env as any).cu, SEC = t.lv.sections, de = (b: Block) => { const n = [...SEC].reverse().find((q) => q.s <= b.s0 + 1)?.name ?? ''; return n === 'Barcazas' ? 'puerta' : n === 'Tuberías' ? 'tubo' : n === 'Tejados' || n === 'El campanario' ? 'casa' : n === 'El puente' ? 'vagon' : n === 'El remolino' ? (b.id % 2 ? 'casa' : 'tubo') : 'vagon'; };
  type Mod = { b: Block; k: number; m: THREE.Matrix4 }; const G = new Map<string, Mod[]>(), o = new Float64Array(12), F = t.lv.blocks.filter((b) => b.role === 'floor' && b.motion && !b.trigger);
  for (const b of F) { const n = Math.max(1, Math.round((b.s1 - b.s0) / 20)), l = (b.s1 - b.s0) / n, a = b.x1 - b.x0, tipo = de(b), nx = Math.max(1, Math.round(a / 12)), w = a / nx; for (let i = 0; i < n; i++) for (let j = 0; j < nx; j++) { cu.at(b.s0 + (i + 0.5) * l, b.x0 + (j + 0.5) * w, b.y0, o, true); const f = v3(o[9], o[10], o[11]), u = v3(o[6], o[7], o[8]), d = v3(o[3], o[4], o[5]); const L = G.get(tipo) ?? []; G.set(tipo, L); L.push({ b, k: 0, m: new THREE.Matrix4().makeBasis(d.multiplyScalar(w / 12), u, f.multiplyScalar(-l / 20)).setPosition(o[0]!, o[1]!, o[2]!) }); } }
  const I: { im: THREE.InstancedMesh; L: Mod[] }[] = []; for (const [k, L] of G) { const m = t.gigante(panzas(k), new THREE.Matrix4(), { poda: false, sombra: false, ya: true })!; m.removeFromParent(); const im = new THREE.InstancedMesh(m.geometry, m.material as THREE.Material, L.length); im.name = 'flota ' + k; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; L.sort((a, b) => a.b.s0 - b.b.s0).forEach((q, i) => im.setMatrixAt(i, q.m)); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); t.root.add(im); I.push({ im, L }); }
  // collar de espuma: una lámina por bloque a ras de agua
  { const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), im = new THREE.InstancedMesh(g, mat('collar', () => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.fog = false; const q: V = varying(attribute('aCol', 'vec4')), u: V = uv().sub(0.5).mul(q.xy), w: V = positionWorld, d0: V = w.sub(cameraPosition), l: V = length(d0).toVar(), e: V = max(abs(u.x).sub(q.x.mul(0.5).sub(9)), abs(u.y).sub(q.y.mul(0.5).sub(14)).mul(0.65)).toVar(), p: V = vec2(u.x, u.y.add(q.z).sub(uCorre)).toVar(), hay: V = smoothstep(7, 0.5, e).toVar(), fina: V = lee(p, 15, 24, 0.5).w.mul(0.6).add(lee(p, 6, 9, 0.2).w.mul(0.4)); m.colorNode = aire(vec3(1.1, 1.0, 0.84).mul(luz().mul(0.6).add(uZen.mul(0.5)).add(0.12)).mul(fina.mul(0.5).add(0.6)), l, d0.div(l)); m.opacityNode = smoothstep(float(1).sub(hay), float(1.35).sub(hay), fina.add(0.16)).mul(0.9); return m; }), F.length), A = new Float32Array(F.length * 4), S = v3();
    F.forEach((b, i) => { const s = (b.s0 + b.s1) / 2, w = b.x1 - b.x0 + 18 + (b.motion!.axis === 'x' ? 6 : 0), l = b.s1 - b.s0 + 28, p = c.at(b.s0, (b.x0 + b.x1) / 2, 0.7), e = c.at(b.s1, (b.x0 + b.x1) / 2, 0.7), f = e.clone().sub(p).normalize(), d = v3().crossVectors(f, UP).normalize(), u = v3().crossVectors(d, f); im.setMatrixAt(i, new THREE.Matrix4().makeBasis(d, u, f.negate()).setPosition(p.add(e).multiplyScalar(0.5)).scale(S.set(w, 1, l))); A.set([w, l, s, 0], i * 4); });
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(A, 4)); im.name = 'collares'; im.frustumCulled = false; im.renderOrder = 2; t.root.add(im); }
  const M4 = new THREE.Matrix4(), ex = v3(), ey = v3();
  return (s: number, q: Presta) => { const st = q.estado(); if (!st) return; for (const { im, L } of I) { let toca = false; for (let i = 0; i < L.length; i++) { const m = L[i]!; if (m.b.s1 < s - 60) continue; if (m.b.s0 > s + 620) break; const f = blockOffset(t.lv, st, m.b); M4.copy(m.m); ex.setFromMatrixColumn(m.m, 0).normalize(); ey.setFromMatrixColumn(m.m, 1); const e = M4.elements; for (let j = 0; j < 3; j++) e[12 + j]! += ey.getComponent(j) * f.y + ex.getComponent(j) * f.x; im.setMatrixAt(i, M4); toca = true; } if (toca) im.instanceMatrix.needsUpdate = true; } };
}

/** Lo que baja por el agua (árboles, tejados, vagones, vallas) y lo que lleva dentro la ola que alcanza. */
function restos(t: Taller, c: Cauce) {
  const n = c.n, D = new Float32Array((n + 1) * 8); for (let i = 0; i <= n; i++) { const s = DESDE + i * PASO; D.set([c.C[i]!.x, c.C[i]!.y, c.C[i]!.z, c.W[i]!], i * 4); D.set([c.F[i]!.x, c.F[i]!.z, c.rapido(s), 0], (n + 1 + i) * 4); } const tx = new THREE.DataTexture(D, n + 1, 2, THREE.RGBAFormat, THREE.FloatType); tx.needsUpdate = true;
  const r = mulberry(815), T = trastos(r), L: THREE.BufferGeometry[] = [], VUELTA = 1000; for (let i = 0; i < 74; i++) { const k = i % 7, g = mergeGeometries(T(k), false)!, e = (k < 3 ? 1.1 : 0.95) + r() * 0.5, enola = i >= 44; g.applyMatrix4(new THREE.Matrix4().compose(v3(), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * (enola ? 1.2 : 0.35), r() * 6.28, (r() - 0.5) * (enola ? 1.2 : 0.5))), v3(e, e, e))); const lado = i % 2 ? 1 : -1, a = new Float32Array(g.attributes.position!.count * 4), l = enola ? lado * (62 + r() * 90) : lado * (0.2 + ((i * 0.618) % 1) * 0.66), z = enola ? -20 + (Math.abs(l) - 40) * 1.45 + r() * 40 : (i / 44) * VUELTA; for (let j = 0; j < a.length; j += 4) a.set([l, z, enola ? 1 : 0, i], j); g.setAttribute('aVa', new THREE.BufferAttribute(a, 4)); L.push(g); }
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), va: V = attribute('aVa', 'vec4');
  m.positionNode = Fn(() => {
    const sc: V = mix(uN.x.sub(70).add(fract(va.y.add(uCorre).sub(uN.x).div(VUELTA)).mul(VUELTA)), uN.x.add(va.y), va.z).toVar(), u: V = sc.sub(DESDE).div(PASO).clamp(0, n - 1.01).toVar(), i: V = int(u).toVar(), k: V = fract(u), en = (f: number): V => mix(textureLoad(tx, ivec2(i, int(f))), textureLoad(tx, ivec2(i.add(1), int(f))), k), A: V = en(0).toVar(), B: V = en(1).toVar(), l: V = mix(va.x.mul(A.w), va.x, va.z).toVar();
    const vivo: V = mix(float(1), smoothstep(1, 8, uN.y), va.z).mul(smoothstep(RIADA.presa - 24, RIADA.presa - 60, sc)), gi: V = sin(uN.z.mul(0.8).add(va.w.mul(2.1))).mul(mix(float(0.12), float(0.5), va.z)), p: V = positionGeometry.mul(vivo).toVar(), cg: V = cos(gi), sg: V = sin(gi), q: V = vec3(p.x.mul(cg).sub(p.y.mul(sg)), p.x.mul(sg).add(p.y.mul(cg)), p.z).toVar(), h: V = ola(sc, l, B.z).sub(0.6);
    const o: V = vec3(A.x.sub(B.y.mul(l)).add(q.x), A.y.add(h).add(q.y), A.z.add(B.x.mul(l)).add(q.z)).toVar(); positionPrevious.assign(o); return o;
  })(); const col: V = attribute('color', 'vec3'); m.colorNode = col.mul(0.9); m.roughnessNode = float(0.6); m.metalnessNode = float(0); m.emissiveNode = col.mul(luz()).mul(0.4);
  pinta(t, mergeGeometries(L, false)!, m, 'restos'); return () => { tx.dispose(); m.dispose(); };
}

/** La torre: de pie, se vence, cae atravesada, y la riada la gira y la dobla hasta dejarla de rampa. El último giro va con la misma cuenta que las placas de la simulación. */
function torre(t: Taller, c: Cauce, q: Presta) {
  const T = RIADA.torre, cu = (t.env as any).cu, R0 = RIADA.largo, plan = t.lv.blocks.find((b) => b.trigger?.type === 'arrive' && Math.abs(b.s0 - T) < 1)!, o = new Float64Array(12), P = (s: number, x: number, y: number) => { cu.at(s, x, y, o, true); return v3(o[0], o[1], o[2]); }, y0 = plan.y0;
  const HT = 196, a0 = 10.5, a1 = 8.2, A = t.gigante(celosia(HT, a0, a1, 10, [[112, 46], [142, 40], [172, 32]], 1.7, true), new THREE.Matrix4(), { poda: false, sombra: false })!, B = t.gigante(celosia(112, a1, 1, 8, [[18, 30], [52, 22]], 1.4, true), new THREE.Matrix4(), { poda: false, sombra: false })!; for (const m of [A, B]) { m.name = 'torre'; m.frustumCulled = false; m.castShadow = true; }
  // cables sueltos: dan latigazos desde la punta de cada brazo
  const L: THREE.BufferGeometry[] = []; let k = 0; for (const [h, w] of [[112, 46], [142, 40], [172, 32]]) for (const d of [-1, 1]) { const g = new THREE.CylinderGeometry(0.28, 0.28, 1, 5, 26, true), n = g.attributes.position!.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([d * w!, h!, d, k], i * 4); g.setAttribute('aCab', new THREE.BufferAttribute(a, 4)); L.push(g); k++; }
  const mc = mat('cable', () => { const m = new THREE.MeshStandardNodeMaterial(), at: V = attribute('aCab', 'vec4'), p: V = positionGeometry, u: V = p.y.add(0.5); m.positionNode = Fn(() => { const w: V = uN.z.mul(7).add(at.w.mul(1.9)).sub(u.mul(9)), z: V = u.mul(uLatigo), r: V = vec3(at.x.add(at.z.mul(u.mul(52))).add(p.x).add(sin(w.mul(0.7)).mul(9).mul(z)), at.y.add(p.z).sub(u.mul(uLatigo.oneMinus()).mul(40)).add(cos(w).mul(17).mul(z)), sin(w.add(1)).mul(15).mul(z)).toVar(); positionPrevious.assign(r); return r; })(); m.colorNode = vec3(0.03, 0.03, 0.035); m.roughnessNode = float(0.5); const ch: V = smoothstep(0.93, 1, varying(u)); m.emissiveNode = vec3(1.4, 2.6, 6).mul(ch).mul(sin(uN.z.mul(61).add(at.w.mul(3))).mul(0.5).add(0.6)).mul(uLatigo).mul(3); return m; }); const C = pinta(t, mergeGeometries(L, false)!, mc, 'cables');
  const base = (Y: P3, Z: P3, p: P3) => { const X = v3().crossVectors(Y, Z).normalize(), z = v3().crossVectors(X, Y); return new THREE.Matrix4().makeBasis(X, Y, z).setPosition(p); };
  // de pie: a la izquierda; tumbada: el pie en la calzada y la punta arriba, con la cara de arriba justo debajo de las placas
  const f = c.f(T), D = v3().crossVectors(f, UP), pie = c.at(T, -46, -6), a = P(T, 0, y0), b = P(T + R0, 0, y0 + RIADA.sube), Y1 = b.clone().sub(a).normalize(), N = v3().crossVectors(D, Y1).normalize(), fin = a.clone().addScaledVector(N, -(a0 + 1.6)).addScaledVector(Y1, -6);
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion().setFromRotationMatrix(base(Y1, N, fin)), M4 = new THREE.Matrix4(), Mb = new THREE.Matrix4(), uno = v3(1, 1, 1), pos = v3(), Y = v3(), Z = v3(), tip = v3(); let antes = -1e9, ult = 0;
  /** Giro acumulado al caer: despacio al principio, de golpe al final. */
  const pone = (s: number, seg: number) => {
    const d = T - s, st = q.estado(), ve = d < 2600 && d > -500, K = RIADA.cae - 340; A.visible = B.visible = C.visible = ve; if (!ve) return; const g = st ? blockOffset(t.lv, st, plan) : null, e = d < -5 ? 1 : g && !g.gone ? 1 - g.x / plan.trigger!.from![0]! : 0, u = Math.max(0, Math.min(1, (560 + K - d) / 225)), fi = 1.5 * u * u * u + 0.05 * (1 - sm(560 + K, 950 + K, d));
    Y.copy(UP).multiplyScalar(Math.cos(fi)).addScaledVector(D, Math.sin(fi)); Z.copy(f).negate(); q0.setFromRotationMatrix(base(Y, Z, pie)); q0.slerp(q1, e); pos.copy(pie).lerp(fin, e); pos.y += Math.sin(e * Math.PI) * 5 + 4 * u * (1 - e); M4.compose(pos, q0, uno); A.matrix.copy(M4); C.matrix.copy(M4); Mb.makeTranslation(0, HT, 0).multiply(new THREE.Matrix4().makeRotationX(-(0.12 * u + 0.75 * e))); B.matrix.copy(M4).multiply(Mb); for (const m of [A, B, C]) m.matrixWorldNeedsUpdate = true; uLatigo.value = Math.max(0, Math.min(1, (640 + K - d) / 120));
    const dt = Math.min(0.05, Math.max(0, seg - ult)); ult = seg; const pasa = (x: number) => antes < T - x && s >= T - x && s - antes < 40, X = q.polvo;
    if (d < 700 && d > -200 && dt > 0) for (let j = 0; j < 3; j++) { const [h, w] = [[112, 46], [142, 40], [172, 32]][j]!, l = j % 2 ? 1 : -1; tip.set(l * w!, h!, 0).applyMatrix4(M4); X.P.emit({ p: tip, n: 260 * dt, v: v3(0, 6, 0), vel: 16, spread: 1, color: CHISPA, size: 0.32, life: 0.9, grav: 26, drag: 0.4, stretch: 0.05 }); }
    if (pasa(560 + K)) { q.suena('crujido', -0.3, 60); q.suena('zap', -0.3, 60); q.tiembla(0.5); } if (pasa(470 + K)) q.suena('bramido', 0, 50);
    if (pasa(327 + K)) { q.suena('boom', 0, 40); q.tiembla(1.6); q.empuja(4); for (const h of [60, 110, 160]) { tip.set(0, h, 0).applyMatrix4(M4); X.shock(tip, 1.6); q.blasts.add('bola', tip.clone(), v3(0, 8, 0), 13, 1.1); X.P.emit({ p: tip, n: 260, v: v3(0, 34, 0), vel: 22, spread: 1, color: BARRO, alpha: 0.6, size: 3.2, life: 1.8, grav: 26, drag: 0.7 }); } }
    if (pasa(190 + K)) { q.suena('crujido', 0, 30); q.tiembla(1); } antes = s;
  }; return pone;
}
const CHISPA = new THREE.Color(5, 3.2, 1.2), BARRO = new THREE.Color(0.42, 0.3, 0.19), GOTA = new THREE.Color(0.8, 0.62, 0.42);

/** Los tajos: una hoja de guillotina cae a plomo donde la calzada se parte y se queda clavada en medio. */
function hojas(t: Taller, c: Cauce, q: Presta) {
  const cu = (t.env as any).cu, o = new Float64Array(12), H = RIADA.tajos.map((s) => { const y = t.lv.blocks.find((b) => b.role === 'floor' && b.s0 <= s && b.s1 >= s)!.y0, L: Pieza[] = [], p = (slot: string, g: THREE.BufferGeometry, tint: number, tile = 5) => L.push({ slot, g: V3(g), tint, tile });
    /* clavada hasta el lomo: por encima de la calzada solo asoma un metro, que la cámara pasa por ahí */ p('metal_plate', box(1.5, 9, 44, v3(0, -5, -23)), 0x9aa0a6); p('steel', box(0.7, 5, 44, v3(0, -10, -23)), 0xe0e4e8); for (let k = 0; k < 6; k++) p('metal_painted', box(1.9, 1, 3.6, v3(0, -0.4, -4 - k * 7.6)), k % 2 ? 0x16181a : 0xf0a818); for (const z of [-6, -42]) p('rust', box(2.2, 11, 2.2, v3(0, -6, z)), 0xa05a34);
    cu.at(s, 0, y, o, true); const M0 = new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!), m = t.gigante(L, M0, { poda: false, sombra: false })!; m.frustumCulled = false; m.castShadow = true; m.name = 'guillotina'; return { s, m, M0, p: v3(o[0], o[1], o[2]), u: v3(o[6], o[7], o[8]) }; });
  const T4 = new THREE.Matrix4(); let antes = -1e9;
  return (s: number) => { const X = q.polvo; for (const h of H) { const d = h.s - s, u = Math.max(0, Math.min(1, (330 - d) / 95)), y = 150 * (1 - u * u); h.m.visible = d < 420 && d > -160; if (!h.m.visible) continue; h.m.matrix.copy(h.M0).premultiply(T4.makeTranslation(h.u.x * y, h.u.y * y, h.u.z * y)); h.m.matrixWorldNeedsUpdate = true; if (s - antes < 40 && antes < h.s - 235 && s >= h.s - 235) { q.suena('crash', 0, 50); q.suena('boom', 0, 70); q.tiembla(0.9); X.shock(h.p, 1.2); X.P.emit({ p: h.p, n: 200, v: v3(0, 22, 0), vel: 18, spread: 1, color: CHISPA, size: 0.4, life: 0.9, grav: 30, drag: 0.4, stretch: 0.05 }); X.P.emit({ p: h.p, n: 120, v: v3(0, 24, 0), vel: 14, spread: 1, color: BARRO, alpha: 0.5, size: 2.4, life: 1.2, grav: 26, drag: 0.7 }); } }
    antes = s; };
}

/** El río es suyo: fuera la presa del mundo 8. */
export const sitio: Sitio = { sin: ['vistas'] };
const monta: Propio = (t, q) => {
  const c = new Cauce(t), tira: (() => void)[] = []; uOjo.value = RIADA.remolino; const rio = lamina(t, c), pinos = laderas(t, c); orillas(t, c); tira.push(restos(t, c)); const flota = flotando(t, c), cae = torre(t, c, q), hoja = hojas(t, c, q), presa = compuerta(t, c, q), p = v3(), v = v3(), N = uN.value as THREE.Vector4; let antes = 0, golpe = -1;
  return {
    mueve(s, seg, cam) {
      const dt = Math.min(0.05, Math.max(0, seg - antes)); antes = seg; const st = q.estado(), G = RIADA.presa, tras = sm(G + 30, G + 70, s), viene = sm(RIADA.golpe - 520, RIADA.golpe - 170, s), pul = 0.5 + 0.5 * Math.sin(s * 0.0062 - 1);
      // la ola respira: se echa encima y afloja; en el duelo se queda detrás para dejar sitio, y la compuerta la corta
      const alto = (24 * viene + (1 - viene * 0.4) * (5 + 7 * sm(300, 3400, s) + 11 * pul)) * sm(60, 420, s) * (1 - 0.45 * sm(RIADA.duelo - 100, RIADA.duelo + 200, s)) * (1 - tras) * (1 - 0.92 * sm(RIADA.remolino - 560, RIADA.remolino - 380, s) * (1 - sm(RIADA.remolino + 90, RIADA.remolino + 260, s))); N.set(s, alto, seg % 1000, 0); uCorre.value += dt * 38; rio(s); pinos(s); flota(s, q); cae(s, seg); hoja(s); presa.mueve(s, seg, cam);
      if (dt > 0 && alto > 3) for (const d of [-1, 1]) { const l = d * (58 + 60 * ((seg * 7.3 + d) % 1)), z = s + (Math.abs(l) - 40) * 1.4; c.at(z, l, alto * 0.75, p); c.f(z, v).multiplyScalar(60); v.y = 10; q.polvo.P.emit({ p, n: 420 * dt, v, vel: 9, spread: 1, color: BARRO, alpha: 0.35, size: 2.6, life: 0.9, grav: 14, drag: 0.8 }); q.polvo.P.emit({ p, n: 300 * dt, v, vel: 14, spread: 0.8, color: GOTA, size: 0.16, life: 0.8, grav: 26, drag: 0.4, stretch: 0.03 }); }
      // chapuzón al caer sobre algo que flota
      const h = st?.hund; if (st && h && h[1] !== golpe) { golpe = h[1]; if (st.t - h[1] < 0.2) { const b = t.lv.blocks[h[0]]!; q.suena('escarcha', 0, 6); c.f(s, v).multiplyScalar(st.v * 0.75); v.y = 13; for (const x of [b.x0 - 0.8, b.x1 + 0.8]) { c.at(s + 5, x, 1.5, p); q.polvo.P.emit({ p, n: 90, v, vel: 8, spread: 0.8, color: BARRO, alpha: 0.5, size: 1.5, life: 0.8, grav: 24, drag: 0.7 }); q.polvo.P.emit({ p, n: 110, v, vel: 11, spread: 0.7, color: GOTA, size: 0.12, life: 0.8, grav: 30, drag: 0.4, stretch: 0.03 }); } } }
    },
    tira() { for (const f of tira) f(); },
  };
};
export default monta;
