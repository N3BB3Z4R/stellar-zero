// Dibujo y cámara de los cráteres de la Superficie lunar: la media caña, la franja que brilla cuanto más empuja, la sombra y el aro donde se va a caer, y la nave y la cámara tumbadas en la pared.
// Solo existe en los niveles con `crateres`. Nada se crea en carrera.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { alto, alza, craterDe, cuesta, empujon, type Crater } from '../sim/crater.ts';
import { topAt } from '../sim/sim.ts';
import type { Block, Level, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { hileras, type Geo } from './geo.ts';
import { shared } from './shared.ts';
import { uBeat } from './materials.ts';
const { abs, exp, float, fract, mix, positionGeometry, smoothstep, uv, vec3 } = TSL as any;

/** La nave, para la franja: metro, empujón de 0 a 1, reloj de las flechas y a qué lado va. */
const uNave = shared(new THREE.Vector4(0, 0, 0, 0)), uAro = shared(new THREE.Vector3(0.2, 3, 2.2));
const muelle = (o: { x: number; v: number }, a: number, w: number, dt: number) => { const e = Math.exp(-w * dt), d = o.x - a, j = (o.v + w * d) * dt; o.v = (o.v - w * j) * e; return (o.x = a + (d + j) * e); };

/** La media caña: cubierta, panza y un bordillo encendido en cada borde. */
export function placaCrater(lv: Level, cu: Curve, b: Block, sink: (k: string) => Geo, trim: string) {
  const c = craterDe(lv, b)!, o = new Float64Array(12), W = b.x1 - b.x0, n = Math.ceil(W / 3), m = Math.max(2, Math.ceil((b.s1 - b.s0) / 7)), rnd = ((b.id * 0.618) % 1) * 0.98, g = sink('deck|' + b.surf), /* con pista propia las dos son la misma malla, que se queda con la última superficie pedida: se pide en cada vértice */ por = (k: string) => ({ v: (...a: Parameters<Geo['v']>) => sink(k).v(...a), quad: (...a: Parameters<Geo['quad']>) => sink(k).quad(...a) }) as unknown as Geo, t = por('trim|' + trim), l = por('warn|');
  const V = (q: Geo, s: number, x: number, y: number, ao: number, e: number, f: number, w = 0) => { cu.at(s, x, topAt(b, s) + alto(c, s, x) + y, o); return q.v(o[0]!, o[1]!, o[2]!, x, s, ao, e, f, rnd, w); };
  const corta = !lv.blocks.some((q) => q.role === 'floor' && q !== b && Math.abs(q.s0 - b.s1) < 0.3 && q.x0 < b.x1 && q.x1 > b.x0), boca = !lv.blocks.some((q) => q.role === 'floor' && q !== b && Math.abs(q.s1 - b.s0) < 0.3 && q.x0 < b.x1 && q.x1 > b.x0);
  let A: number[] = [], B: number[] = []; const filas: number[] = [];
  for (let i = 0; i <= m; i++) {
    const s = b.s0 + ((b.s1 - b.s0) * i) / m, f = Math.min(boca ? s - b.s0 : 99, corta ? b.s1 - s : 99), a: number[] = [], p: number[] = []; filas.push(s);
    for (let k = 0; k <= n; k++) { const x = b.x0 + (W * k) / n; a.push(V(g, s, x, 0, hileras(W), Math.min(x - b.x0, b.x1 - x), f, (x - b.x0) / hileras(W))); p.push(V(t, s, x, -1.3, 0.5, 0, 99)); }
    if (i) for (let k = 0; k < n; k++) { g.quad(A[k]!, A[k + 1]!, a[k + 1]!, a[k]!); t.quad(B[k]!, p[k]!, p[k + 1]!, B[k + 1]!); } A = a; B = p;
  }
  for (const z of [-1, 1]) { const x = z < 0 ? b.x0 : b.x1; let P: number[] = [], Q: number[] = []; filas.forEach((s, i) => { const p = [[0, -0.05], [0.3, 0.6], [1.1, 0.6], [1.2, -1.3], [0, -1.3]].map(([e, y]) => V(t, s, x + z * e!, y!, 1, 0, 99, 0.6)), q = [[0.28, 0.63], [1.12, 0.63]].map(([e, y]) => V(l, s, x + z * e!, y!, 1, 0, 99)); if (i) { for (let k = 0; k < 4; k++) z > 0 ? t.quad(P[k]!, P[k + 1]!, p[k + 1]!, p[k]!) : t.quad(P[k]!, p[k]!, p[k + 1]!, P[k + 1]!); z > 0 ? l.quad(Q[0]!, Q[1]!, q[1]!, q[0]!) : l.quad(Q[0]!, q[0]!, q[1]!, Q[1]!); } P = p; Q = q; }); }
  // los cortes de los extremos, con su canto encendido: es el borde desde donde se vuela
  for (const e of [0, 1]) if (e ? corta : boca) { const s = e ? b.s1 : b.s0; let p: number[] = []; for (let k = 0; k <= n; k++) { const x = b.x0 + (W * k) / n, q = [V(l, s, x, 0.03, 1, 0, 99), V(l, s, x, -0.45, 1, 0, 99), V(t, s, x, -0.45, 0.8, 0, 99, 0.5), V(t, s, x, -1.3, 0.6, 0, 99)]; if (k) for (const h of [0, 2]) { const G = h ? t : l; e ? G.quad(p[h]!, q[h]!, q[h + 1]!, p[h + 1]!) : G.quad(p[h]!, p[h + 1]!, q[h + 1]!, q[h]!); } p = q; } }
}

export class Crateres {
  root = new THREE.Group();
  private lv: Level; private cu: Curve; private sombra: THREE.Mesh; private aro: THREE.Mesh; private o = new Float64Array(12); private listo = false; private reloj = 0; private brillo = 0;
  private a = { x: 0, v: 0 }; private ca = { x: 0, v: 0 }; private cx = { x: 0, v: 0 }; private cy = { x: 0, v: 0 }; private k = { x: 0, v: 0 }; private cae = { s: 0, x: 0, y: 0, t: 0, ok: false };
  constructor(lv: Level, cu: Curve) { this.lv = lv; this.cu = cu; this.root.add(this.franja(), (this.sombra = this.mancha()), (this.aro = this.anillo())); }
  /** Flechas que corren por la pared: apagadas abajo, encendidas arriba, y alrededor de la nave tanto como empuja. El último palmo, rojo. */
  private franja(): THREE.Mesh {
    const p: number[] = [], w: number[] = [], ix: number[] = [], de: number[] = [], o = this.o, C = 9;
    for (const b of this.lv.blocks) { const q = craterDe(this.lv, b); if (!q) continue; const n = Math.max(2, Math.ceil((b.s1 - b.s0) / 7)); const nace = b.trigger?.type === 'arrive' ? b.s0 - (b.trigger.dist ?? 120) + 60 : -1e5; for (const z of [-1, 1]) for (let i = 0; i <= n && (z < 0 ? b.x0 < q.cx - q.W * 0.9 : b.x1 > q.cx + q.W * 0.9); i++) for (let k = 0; k <= C; k++) { const s = b.s0 + ((b.s1 - b.s0) * i) / n, t = 0.3 + 0.7 * (k / C), x = q.cx + z * (q.f + (q.W - q.f) * t); this.cu.at(s, x, topAt(b, s) + alto(q, s, x) + 0.09, o); p.push(o[0]!, o[1]!, o[2]!); w.push(s, z * t); de.push(nace); if (i && k) { const a = p.length / 3 - 1, c = a - C - 1; z > 0 ? ix.push(c - 1, c, a, c - 1, a, a - 1) : ix.push(c, c - 1, a, c - 1, a - 1, a); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(w, 2)); g.setAttribute('nace', new THREE.Float32BufferAttribute(de, 1)); g.setIndex(ix);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.name = 'franja_crater';
    const s = uv().x, t = abs(uv().y), alta = smoothstep(0.3, 1, t).toVar(), cerca = exp(abs(s.sub(uNave.x).sub(18)).mul(-0.022)).mul(uNave.y).mul(smoothstep(-0.4, 0.4, uv().y.mul(uNave.w))).toVar();
    const fl = fract(s.div(16).sub(uNave.z).add(abs(fract(t.mul(3.2)).sub(0.5)).mul(0.55))), flecha = smoothstep(0.62, 0.72, fl).mul(smoothstep(1, 0.9, fl)), raya = smoothstep(0.012, 0.004, abs(t.sub(0.72))).add(smoothstep(0.012, 0.004, abs(t.sub(0.5))).mul(0.5)), filo = smoothstep(0.93, 0.95, t);
    m.colorNode = mix(mix(vec3(0.05, 0.75, 1), vec3(1, 0.86, 0.45), smoothstep(0.55, 0.92, t)), vec3(1, 0.12, 0.05), filo).mul(alta.mul(alta).mul(cerca.mul(5).add(0.55)));
    m.opacityNode = flecha.add(raya.mul(0.7)).add(cerca.mul(0.22)).add(filo.mul(0.35)).min(1).mul(smoothstep(0, 40, uNave.x.sub(TSL.attribute('nace', 'float')))); // en el cráter que abre un meteorito, cuando ya está abierto
    const f = new THREE.Mesh(g, m); f.matrixAutoUpdate = false; f.frustumCulled = false; f.castShadow = false; f.renderOrder = 2; f.name = 'franja_crater'; return f;
  }
  private mancha(): THREE.Mesh {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.name = 'mancha_luna'; const d = positionGeometry.xy.length(); m.colorNode = mix(vec3(0, 0, 0), vec3(0.25, 1.6, 2), smoothstep(0.86, 0.9, d)); m.opacityNode = smoothstep(1, 0.96, d).mul(0.8);
    const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.castShadow = false; o.renderOrder = 3; o.name = 'mancha_luna'; o.position.y = -9000; return o;
  }
  /** Dónde se cae: verde azulado si hay suelo, rojo si no. Late a compás. */
  private anillo(): THREE.Mesh {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); m.name = 'cae_luna'; const d = positionGeometry.xy.length(), k = fract(uBeat).oneMinus();
    m.colorNode = uAro.mul(k.mul(0.7).add(0.7)); m.opacityNode = smoothstep(0.1, 0.03, abs(d.sub(0.86))).add(smoothstep(0.07, 0.02, abs(d.sub(k.mul(0.6).add(0.15)))).mul(float(0.6))).add(smoothstep(0.12, 0.07, d)).min(1);
    const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.castShadow = false; o.renderOrder = 3; o.name = 'cae_luna'; o.position.y = -9000; return o;
  }
  /** Lo más alto que hay bajo (s, x, y), o nada. */
  private suelo(s: number, x: number, y: number): number | null { let h: number | null = null; for (const id of this.lv.bIndex[Math.floor(Math.max(0, s) / 16)] ?? []) { const b = this.lv.blocks[id]!; if (b.role !== 'floor' || s < b.s0 || s > b.s1 || x < b.x0 || x > b.x1) continue; const z = topAt(b, s) + alza(this.lv, b, s, x); if (z < y + 1.2) h = Math.max(h ?? -1e9, z); } return h; }
  private pega(m: THREE.Mesh, s: number, x: number, y: number, a: number, w: number, l: number) { const q = this.o; this.cu.at(s, x, y, q, true); m.position.set(q[0]!, q[1]!, q[2]!); X.set(q[3]!, q[4]!, q[5]!); Z.set(q[6]!, q[7]!, q[8]!); Y.set(q[9]!, q[10]!, q[11]!); N.copy(X); X.multiplyScalar(Math.cos(a)).addScaledVector(Z, Math.sin(a)); Z.multiplyScalar(Math.cos(a)).addScaledVector(N, -Math.sin(a)); m.quaternion.setFromRotationMatrix(M4.makeBasis(X, Y, Z)); m.scale.set(w, l, 1); }
  private ladera(s: number, x: number) { const q = this.lv.crateres!.find((c: Crater) => s >= c.s0 && s <= c.s1 && Math.abs(x - c.cx) <= c.W); return q ? Math.atan(cuesta(q, s, x)) : 0; }
  /** Recorre el vuelo hasta tocar algo. */
  private preve(s: number, x: number, y: number, st: State) { const c = this.cae, g = this.lv.g, h = 0.05, vx = st.vx + (st.vaiven ?? 0); c.ok = false; let y0 = y; for (let t = h; t < 9; t += h) { const ss = s + st.v * t, xx = x + vx * t, yy = y + st.vy * t - (g * t * t) / 2, f = this.suelo(ss, xx, y0); if (f !== null && yy <= f) { c.s = ss; c.x = xx; c.y = f; c.t = t; c.ok = true; return; } y0 = yy; c.s = ss; c.x = xx; c.y = yy; c.t = t; if (yy < (this.lv.killY[Math.min(this.lv.killY.length - 1, Math.floor(ss / 16))] ?? 0) + 14) return; } }
  /** Al principio del fotograma, con la nave ya interpolada: la tumba en la pared y coloca sombra, aro y brillo. Devuelve cuánto empuja, de 0 a 1. */
  pon(s: number, x: number, y: number, st: State, dt: number, corte: boolean, R: THREE.Vector3, U: THREE.Vector3): number {
    const vuela = st.mode === 1 && !st.dead; if (vuela) this.preve(s, x, y, st);
    const meta = vuela ? (this.cae.ok && this.cae.t < 0.9 ? this.ladera(this.cae.s, this.cae.x) : 0) : this.ladera(s, x); if (corte || !this.listo) { this.a.x = meta; this.a.v = 0; } else if (dt > 0) muelle(this.a, meta, vuela ? 5 : 22, Math.min(dt, 0.05));
    const c = Math.cos(this.a.x), n = Math.sin(this.a.x); X.copy(R); R.multiplyScalar(c).addScaledVector(U, n); U.multiplyScalar(c).addScaledVector(X, -n);
    const e = empujon(this.lv, st); this.brillo += (e - this.brillo) * Math.min(1, dt * 9); this.reloj = (this.reloj + dt * (1.2 + this.brillo * 4)) % 64; const q = this.lv.crateres![st.crater ?? -1]; uNave.value.set(s, this.brillo, this.reloj, q ? Math.sign(x - q.cx) : 0);
    const h = st.dead || y - (this.suelo(s, x, y) ?? 1e9) < 1.5 ? null : this.suelo(s, x, y); if (h !== null) { const r = 2.6 + Math.min(4, (y - h) * 0.12); this.pega(this.sombra, s, x, h + 0.12, this.ladera(s, x), r, r * 1.5); } else this.sombra.position.y = -9000;
    if (vuela && this.cae.t > 0.35) { const k = this.cae, r = Math.min(13, 3.5 + (k.s - s) * 0.022); k.ok ? uAro.value.set(0.3, 4.2, 3.2) : uAro.value.set(6, 0.4, 0.15); this.pega(this.aro, k.s, k.x, k.y + 0.3, this.ladera(k.s, k.x), r, r * 2.6); } else this.aro.position.y = -9000;
    return this.brillo;
  }
  /** Cámara: detrás y tumbada con la pared, pero menos que la nave; en el aire se endereza, se separa y mira adonde se cae. */
  camara(dt: number, s: number, x: number, y: number, st: State, corte: boolean, dist: number, mira: number, want: THREE.Vector3, look: THREE.Vector3, up: THREE.Vector3) {
    const en = st.crater !== undefined || this.lv.crateres!.some((c) => s > c.s0 && s < c.s1), aire = st.mode === 1 ? 1 : 0, o = this.o; if (corte || !this.listo) { this.cx.x = x; this.cy.x = y; this.ca.x = this.a.x * 0.7; this.k.x = +en; this.cx.v = this.cy.v = this.ca.v = this.k.v = 0; this.listo = true; }
    if (dt > 0) { const d = Math.min(dt, 0.05); muelle(this.cx, x, 9, d); muelle(this.cy, y, aire ? 12 : 18, d); muelle(this.ca, this.a.x * 0.7, 7, d); muelle(this.k, +en, 3.5, d); } const k = Math.min(1, Math.max(0, this.k.x)); if (k < 0.002) return;
    const a = this.ca.x, sn = Math.sin(a), cs = Math.cos(a), cae = Math.max(-34, Math.min(12, st.vy)) * aire, h = 3.6 + aire * 0.9;
    this.cu.at(s - dist - aire, this.cx.x - sn * h, this.cy.x + cs * h - cae * 0.05, o, true); P.set(o[0]!, o[1]!, o[2]!); X.set(o[3]!, o[4]!, o[5]!); Z.set(o[6]!, o[7]!, o[8]!);
    this.cu.at(s + mira, this.cx.x * 0.96, this.cy.x + 0.4 - aire * 2 + cae * 0.12, o); Q.set(o[0]!, o[1]!, o[2]!); N.copy(Z).multiplyScalar(cs).addScaledVector(X, -sn);
    want.lerp(P, k); look.lerp(Q, k); up.lerp(N, k).normalize();
  }
  dispose() { this.root.removeFromParent(); this.root.traverse((o: any) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
}
const M4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), N = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3();
