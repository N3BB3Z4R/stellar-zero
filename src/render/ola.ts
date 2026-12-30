// Dibujo del mar de Marejada: la misma ola de src/sim/ola.ts en el sombreador de la pista, en `cu.at` (nave, fantasma, enemigos, partículas) y en el agua de debajo.
// Solo existe en los niveles con `olas`. Los materiales de la pista se copian para no tocar los del decorado, que se queda quieto.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { CORRE, alto, ampDe, desfase, frente, golpeDe, ladeo, olaEn, periodo } from '../sim/ola.ts';
import { asoma } from './asoma.ts';
import type { Level, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { shared } from './shared.ts';
import { uBeat } from './materials.ts';
import { uFogCol, uFogSun } from './environment.ts';
import { agua9, pielOla } from './mundos/agua.ts';
import { hundido } from './hundido.ts';
import { nd } from './mundos/temporal.ts';
type V = any;
const { Fn, abs, attribute, cameraPosition, cos, dot, exp, float, floor, fract, max, min, mix, modelWorldMatrix, mx_noise_float, normalLocal, normalize, positionGeometry, positionLocal, positionPrevious, positionWorld, sin, smoothstep, step, transformNormalToView, varying, vec2, vec3, vec4 } = TSL as any;

// nave: metro, sitio en el mundo sin la ola y hacia dónde mira la pista. Tramos: el de ahora y los dos siguientes (s0, s1, amp, ent) y su fase, número de onda, fase del fotograma de antes (para los vectores de movimiento) y lo que tardan en morir
const uS = shared(new THREE.Vector3()), uP = shared(new THREE.Vector3()), uF = shared(new THREE.Vector3(0, 0, -1)), uT = [0, 1, 2].map(() => shared(new THREE.Vector4(-9, -9, 0, 1))), uW = [0, 1, 2].map(() => shared(new THREE.Vector4(0, 0, 0, 1))), uH = [0, 1, 2].map(() => shared(new THREE.Vector4(-9, -9, 0, -99)));
// nivel del mar; cubierta que se inclina (s0, s1, tangente de ahora y de antes); ola de lado (x del frente, lado, altura, espuma)
const uN = shared(new THREE.Vector2()), uC = shared(new THREE.Vector4(-9, -9, 0, 0)), uL = shared(new THREE.Vector4(-900, 1, 0, 0));
// los tres próximos pulsos: metro de la raya, 1 si detrás se abre un hueco, y fuerza
const uB = [0, 1, 2].map(() => shared(new THREE.Vector3(-999, 0, 0))), BLANCO = new THREE.Color(2.2, 2.6, 2.8), AVISO = new THREE.Color(6, 0.75, 0.1);
const metro = (p: V): V => uS.x.add(dot(p.sub(uP), uF));
const amplitud = (s: V, i: number): V => uT[i].z.mul(smoothstep(uT[i].x, uT[i].x.add(uT[i].w), s)).mul(smoothstep(uT[i].y, uT[i].y.sub(uW[i].w), s));
const fase = (s: V, i: number): V => uW[i].x.add(uW[i].y.mul(s.sub(uS.x)));
/** Altura, pendiente y altura del fotograma de antes. */
const ola = (s: V): V => { let y: V = float(0), d: V = float(0), a: V = float(0); for (const i of [0, 1, 2]) { const A = amplitud(s, i).toVar(), f = fase(s, i).toVar(); y = y.add(A.mul(sin(f))); d = d.add(A.mul(uW[i].y).mul(cos(f))); a = a.add(A.mul(sin(uW[i].z.add(uW[i].y.mul(s.sub(uS.y)))))); } return vec3(y, d, a); };
/** Lo que baja la cubierta inclinada a `x` metros del eje, ahora y en el fotograma de antes. */
const inclina = (p: V, s: V): V => dot(p.sub(uP), vec3(uF.z.negate(), 0, uF.x)).negate().mul(smoothstep(uC.x, uC.x.add(60), s)).mul(smoothstep(uC.y, uC.y.sub(60), s)).mul(uC.zw);
/** Lo que se hunde la pista en los huecos: la lengua se dobla y se mete bajo el agua. */
const hunde = (s: V, y: V): V => { let h: V = float(0); for (const u of uH) { const m = u.x.add(u.y).mul(0.5), k = u.y.sub(u.x).mul(0.5).mul(u.z), d = k.sub(abs(s.sub(m))).max(0); h = h.max(min(d.mul(d).mul(0.4), 17).mul(step(u.w, y))); } return h; };

/** Lo que necesita el mar de Marejada (mundos/agua.ts) y lo que salta de sus crestas. `cresta(k, i)`: metro de la cresta número `k` del tramo `i`. */
export const ondas = { uS, uP, uF, uN, uH, metro, hunde, fase: uW[0]!.x, ola, sube: (s: V): V => uT.reduce((q: V, _, i) => q.add(amplitud(s, i)), float(0)), amp: amplitud, cresta: (k: V, i: number): V => uS.x.add(k.mul(Math.PI * 2).add(Math.PI / 2).sub(uW[i].x).div(max(uW[i].y, 0.001))) };

/** Al pasar la cresta queda en la calzada una lámina que escurre hacia los lados, con un hilo de espuma en el borde. Sin texturas y poco opaca: se sigue viendo dónde se pisa. */
function moja(c: any, s: V) {
  let k: V = float(0), ed: V = float(1); for (const i of [0, 1, 2]) { const A = smoothstep(3, 9, amplitud(s, i)), e = fract(fase(s, i).div(Math.PI * 2).sub(0.25)); ed = mix(ed, e, step(0.01, A)); k = max(k, A); }
  const x: V = dot(positionWorld.sub(uP), vec3(uF.z.negate(), 0, uF.x)), n: V = nd(vec2(x.sub(TSL.sign(x).mul(ed.mul(34))).mul(0.16), s.mul(0.09))).x.mul(0.62).add(nd(vec2(x.sub(TSL.sign(x).mul(ed.mul(40))).mul(0.7), s.mul(0.34))).x.mul(0.38)), h: V = n.sub(ed.mul(2.1)).sub(0.12).toVar(), agua: V = smoothstep(0, 0.05, h).mul(k), hilo: V = smoothstep(-0.015, 0.02, h).mul(smoothstep(0.11, 0.03, h)).mul(k);
  c.roughnessNode = mix(float(c.roughnessNode), float(0.07), agua.mul(0.85)); c.emissiveNode = vec3(c.emissiveNode).add(uFogCol.mul(0.7).add(uFogSun.mul(0.25)).mul(hilo.mul(0.55).add(agua.mul(0.05))));
}

export class Mar {
  root = new THREE.Group(); private lv: Level; private cu: Curve; private copias = new Map<THREE.Material, THREE.Material>(); private nace = new Map<number, number>(); private t = 0; private vel = 0; private s = 0; private o = new Float64Array(12); private listo = false; private agua: THREE.Mesh; private boyas: THREE.InstancedMesh; private pared: THREE.Mesh; private aros: THREE.InstancedMesh | null = null; private hundido: THREE.Mesh | null = null; private mat = new THREE.Matrix4(); private col = new THREE.Color();
  constructor(lv: Level, cu: Curve, suelo: THREE.Object3D[], fuera: (THREE.Object3D | null | undefined)[]) {
    this.lv = lv; this.cu = cu; for (const g of suelo) g.traverse((o: any) => { if (o.isMesh) { const f = o.geometry.attributes.color?.itemSize === 4; o.material = Array.isArray(o.material) ? o.material.map((m: any) => this.copia(m, f)) : this.copia(o.material, f); } });
    // por capas y sin tocar las luces: si una se oculta con su grupo cambia el número de luces y el motor recompila en carrera
    for (const g of fuera) g?.traverse((o: any) => { if (o.isLight || o.userData.mar) return; o.layers.mask = 0; if (o.userData.capas) o.userData.capas = 0; });
    this.agua = this.mar(); this.root.add(this.agua, this.boyas = this.boya(), this.pared = this.lado()); if (lv.aros) this.root.add(this.aros = this.burbujas()); if (lv.mareas && (this.hundido = hundido(lv, cu, ondas))) this.root.add(this.hundido); cu.ola = { alto: (s) => alto(lv, this.s, this.t, s), ...(lv.cubiertas ? { ladeo: (s: number) => ladeo(lv, s, this.t) } : null) };
  }
  private copia(m: any, firme = false): THREE.Material {
    let c: any = this.copias.get(m); if (c) return c; c = m.clone(); for (const k of Object.keys(m)) if (k.endsWith('Node')) c[k] = m[k]; this.copias.set(m, c);
    const antes = m.positionNode; c.positionNode = Fn((_: any, b: any) => {
      const p = (antes ? vec3(antes) : positionLocal).toVar(), W = modelWorldMatrix.mul(vec4(p, 1)).xyz.toVar(), s = metro(W).toVar(), y = ola(s).toVar(), l = inclina(W, s).toVar(), h = (firme ? hunde(s, p.y).mul(step(attribute('color', 'vec4').w, 1.5)) : hunde(s, p.y)).toVar(); if (b.needsPreviousData?.()) positionPrevious.addAssign(vec3(0, y.z.add(l.y).sub(h), 0)); // lo que se mueve suelto trae su sitio en la matriz
      normalLocal.assign(normalize(normalLocal.add(vec3(0, 0, normalLocal.y.mul(y.y))))); return p.add(vec3(0, y.x.add(l.x).sub(h), 0));
    })();
    const s: V = varying(metro(modelWorldMatrix.mul(vec4(positionGeometry, 1)).xyz)), brillo = this.pulso(s), nombre = String(m.name), tira = nombre.startsWith('glow');
    if (/deck|aviso/.test(nombre) || m.userData.cubierta) c.emissiveNode = (m.emissiveNode ? vec3(m.emissiveNode) : vec3(0)).add(brillo);
    else if (tira && m.emissiveNode) c.emissiveNode = vec3(m.emissiveNode).mul(exp(fract(uBeat).mul(-5)).mul(1.5).add(0.5)).add(brillo.mul(2));
    else c.emissiveNode = (m.emissiveNode ? vec3(m.emissiveNode) : vec3(0)).add(brillo);
    if (this.lv.world === 8 && nombre.includes('deck') && m.roughnessNode) moja(c, s);
    return c;
  }
  /** La raya del pulso: una barra blanca por ola que pasa bajo la nave justo cuando hay que saltar, vaya a lo que vaya. */
  private pulso(s: V): V {
    let k: V = vec3(0); for (const u of uB) { const d = s.sub(u.x); k = k.add(mix(vec3(0.9, 1, 1.05), vec3(3, 0.36, 0.05), u.y).mul(smoothstep(1.1, 0.6, abs(d)).add(smoothstep(0, 1, d).mul(smoothstep(16, 1, d)).mul(0.05))).mul(u.z)); }
    return k.mul(1.6).mul(smoothstep(-14, -2, s.sub(uS.x)));
  }
  /** Postes a los dos bordes que viajan con la raya: asoman por encima de la cresta, donde la raya no se ve. */
  private boya(): THREE.InstancedMesh {
    const g = new THREE.BoxGeometry(0.5, 11, 0.5).translate(0, 5.5, 0), m = new THREE.MeshBasicNodeMaterial(); m.name = 'boya'; m.colorNode = vec3(1).mul(smoothstep(0, 11, positionGeometry.y).mul(0.9).add(0.1));
    const o = new THREE.InstancedMesh(g, m, 6); for (let i = 0; i < 6; i++) { o.setMatrixAt(i, this.mat.makeTranslation(0, -500, 0)); o.setColorAt(i, BLANCO); }
    o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.castShadow = false; o.name = 'boyas'; return o;
  }
  private pulsos(st: State) {
    const q = olaEn(this.lv, this.s), P = q ? periodo(this.lv, q) : 1, g = q ? golpeDe(this.lv, q) : 0, k0 = Math.ceil((this.t - 0.12 - g) / P);
    for (let j = 0; j < 3; j++) {
      const p = (k0 + j) * P + g, s = this.s + CORRE * (p - this.t), U: THREE.Vector3 = uB[j]!.value, o = q && olaEn(this.lv, s), f = o && o === q ? Math.min(1, Math.max(0, (ampDe(o, s) - 0.8) / 1.7)) : 0;
      let h = 0; for (const e of st.marea ?? []) if (Math.abs(e.p - p) < 0.01 && (e.piso === undefined || st.y > e.piso - 3)) h = 1;
      U.set(s, h, f); this.col.copy(h ? AVISO : BLANCO); this.cu.at(s, 0, this.base(this.s), this.o, true);
      for (const l of [0, 1]) { const x = (l ? 1 : -1) * 17.5, i = j * 2 + l; this.mat.makeTranslation(this.o[0]! + this.o[3]! * x, f > 0.02 ? this.o[1]! - 11 * (1 - f) : -500, this.o[2]! + this.o[5]! * x); this.boyas.setMatrixAt(i, this.mat); this.boyas.setColorAt(i, this.col); }
    }
    this.boyas.instanceMatrix.needsUpdate = true; this.boyas.instanceColor!.needsUpdate = true;
  }
  private mar(): THREE.Mesh {
    if (this.lv.world === 8) return agua9(ondas);
    const g = new THREE.PlaneGeometry(1, 1, 96, 420).rotateX(-Math.PI / 2), m = new THREE.MeshStandardNodeMaterial(); m.name = 'marejada'; m.side = THREE.DoubleSide;
    // más juntos los puntos cerca del eje; a lo largo, de 220 m atrás a 1.300 delante
    const q = positionGeometry, x = q.x.mul(2).mul(abs(q.x.mul(2)).mul(0.8).add(0.2)).mul(900), dl = q.z.negate().add(0.5).mul(1520).sub(220), lado = vec3(uF.z.negate(), 0, uF.x);
    const s: V = uS.x.add(dl), W = uP.add(uF.mul(dl)).add(lado.mul(x)), sube = uT.reduce((q: V, _, i) => q.add(amplitud(s, i)), float(0)), crece = min(float(6).div(max(sube, 6)), 1).mul(1.1), ancho = smoothstep(16, 150, abs(x)).mul(crece).add(1), rizo = sin(W.x.mul(0.09).add(uW[0].x.mul(2)).add(W.z.mul(0.05))).mul(smoothstep(15, 60, abs(x))).mul(0.9);
    const alt = (f: V) => f.mul(ancho).add(rizo).sub(2.6).sub(smoothstep(16, 60, abs(x)).mul(1.5));
    m.positionNode = Fn((_: any, b: any) => { const y = ola(s).toVar(); const n = (f: V, c: V) => vec3(W.x, alt(f).add(c), W.z); if (b.needsPreviousData?.()) positionPrevious.assign(n(y.z, uN.y)); return n(y.x, uN.x); })();
    const vW: V = varying(vec3(W.x, s, W.z)), vx: V = varying(x), vy: V = varying(ola(s)), vA: V = varying(sube), vC: V = varying(crece), w2 = vW.xz, t = uW[0].x;
    const n1 = mx_noise_float(vec3(w2.mul(0.16), t.mul(0.35))), n2 = mx_noise_float(vec3(w2.mul(0.7), t.mul(0.5))), lejos = smoothstep(500, 120, cameraPosition.distance(vec3(vW.x, 0, vW.z)));
    let borde: V = float(0); for (const u of uH) borde = borde.max(smoothstep(4, 0, abs(abs(vW.y.sub(u.x.add(u.y).mul(0.5))).sub(u.y.sub(u.x).mul(0.5))).sub(1)).mul(u.z)); borde = borde.mul(smoothstep(24, 14, abs(vx)));
    let dentro: V = float(0); for (const u of uH) dentro = dentro.max(smoothstep(u.x, u.x.add(5), vW.y).mul(smoothstep(u.y, u.y.sub(5), vW.y)).mul(u.z)); dentro = dentro.mul(smoothstep(26, 15, abs(vx)));
    const cresta = smoothstep(0.72, 1, vy.x.div(vA.max(0.5))).mul(smoothstep(1, 2.5, vA)), roce = smoothstep(7, 0, abs(abs(vx).sub(16))).mul(0.55), espuma = smoothstep(0.35, 0.75, cresta.mul(0.6).add(roce).mul(dentro.mul(0.85).oneMinus()).add(borde).add(n1.mul(0.45)).add(n2.mul(0.35).mul(lejos))).toVar();
    m.colorNode = mix(mix(vec3(0.012, 0.05, 0.06), vec3(0.03, 0.14, 0.15), smoothstep(-1, 1, vy.x.div(vA.max(1)))), vec3(0.8, 0.86, 0.88), espuma); m.roughnessNode = mix(float(0.16), float(0.8), espuma); m.metalnessNode = float(0);
    const gr = vec2(n2.mul(0.22).add(n1.mul(0.25)), n1.mul(-0.2).add(n2.mul(0.2))).mul(lejos.mul(0.8).add(0.2)); m.normalNode = transformNormalToView(normalize(vec3(gr.x, 1, vy.y.mul(smoothstep(16, 150, abs(vx)).mul(vC).add(1)).add(gr.y))));
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.receiveShadow = true; o.castShadow = false; o.name = 'marejada'; return o;
  }
  /** Ola de lado: una pared que corre junto a la nave, de 200 m atrás a 420 delante, con la cresta doblada hacia la pista. */
  private lado(): THREE.Mesh {
    const g = new THREE.PlaneGeometry(1, 1, 90, 14).rotateX(-Math.PI / 2), m: any = this.lv.world === 8 ? new THREE.MeshBasicNodeMaterial() : new THREE.MeshStandardNodeMaterial(); m.name = 'pared'; m.side = THREE.DoubleSide;
    // `q`, de 0 (pie, en la pista) a 1 (lomo, mar adentro); `l`, metros a lo largo
    const q = positionGeometry.z.add(0.5), l = positionGeometry.x.add(0.5).mul(620).sub(200), s: V = uS.x.add(l), fin = smoothstep(-200, -90, l).mul(smoothstep(420, 200, l)), rizo = sin(s.mul(0.11).add(uW[0].x.mul(3))).mul(0.12).add(sin(s.mul(0.031)).mul(0.14)).add(0.9);
    const cara = min(q.div(0.45), 1), lomo = max(q.sub(0.45).div(0.55), 0), H = uL.z.mul(fin).mul(rizo), rompe = smoothstep(18, 42, abs(uL.x)).oneMinus() /* sobre la pista es un rompiente: detrás de la cresta, agua baja y blanca */, y = H.mul(sin(cara.mul(1.5708))).mul(lomo.mul(lomo).oneMinus()).mul(smoothstep(0, 0.14, lomo).mul(rompe).mul(0.68).oneMinus()), x = uL.x.add(uL.y.mul(q.mul(4).add(lomo.mul(46)).sub(smoothstep(0.5, 1, cara).mul(lomo.oneMinus()).mul(H).mul(0.45)).add(fin.oneMinus().mul(20))));
    const lado = vec3(uF.z.negate(), 0, uF.x), P = uP.add(uF.mul(l)).add(lado.mul(x)), o = ola(s); m.positionNode = vec3(P.x, uP.y.add(o.x).add(y).sub(2.4).add(uL.z.min(1).sub(1).mul(300)), P.z);
    const w = varying(vec3(s, y, q)), n = mx_noise_float(vec3(w.x.mul(0.25), w.y.mul(0.5).sub(uW[0].x.mul(6)), w.z.mul(6))), pie = smoothstep(0.16, 0, w.z), cima = smoothstep(0.3, 0.46, w.z).mul(smoothstep(0.75, 0.5, w.z)), e = smoothstep(0.35, 0.8, pie.add(cima).add(n.mul(0.6)).add(uL.w.mul(0.3)).add(rompe.mul(0.35))).toVar();
    m.colorNode = mix(mix(vec3(0.02, 0.1, 0.11), vec3(0.05, 0.26, 0.25), smoothstep(0, 9, w.y)), vec3(0.85, 0.9, 0.92), e); m.roughnessNode = mix(float(0.14), float(0.85), e); m.metalnessNode = float(0); m.emissiveNode = mix(vec3(0.01, 0.07, 0.07), vec3(0.1, 0.12, 0.13), e);
    const cara2 = uL.y.negate(); m.normalNode = transformNormalToView(normalize(vec3(lado.x.mul(cara2), 0.55, lado.z.mul(cara2)).add(vec3(n.mul(0.4), 0, n.mul(0.3)))));
    if (this.lv.world === 8) { m.normalNode = null; m.emissiveNode = null; m.colorNode = pielOla(vec3(lado.x.mul(cara2), 0.35, lado.z.mul(cara2)).add(vec3(n.mul(0.4), 0, n.mul(0.3))), smoothstep(0, 14, w.y), e, w); m.transparent = true; m.opacityNode = mix(float(1), float(0.5), varying(rompe)); /* sobre la pista, lámina: se sigue viendo dónde se pisa */ }
    const o2 = new THREE.Mesh(g, m); o2.frustumCulled = false; o2.matrixAutoUpdate = false; o2.castShadow = false; o2.name = 'pared'; return o2;
  }
  /** Aros de burbujas: sin olas alrededor, quietos en su sitio. */
  private burbujas(): THREE.InstancedMesh {
    const L = this.lv.aros!, g = new THREE.TorusGeometry(1, 0.075, 10, 48), m = new THREE.MeshBasicNodeMaterial(); m.name = 'aro'; m.transparent = true; m.depthWrite = false; m.blending = THREE.AdditiveBlending;
    const p = positionGeometry, b = mx_noise_float(vec3(p.x.mul(9), p.y.mul(9).sub(uBeat.mul(3)), p.z.mul(9))); m.colorNode = vec3(0.7, 2.4, 2.6).mul(smoothstep(-0.25, 0.5, b).mul(1.4).add(0.25)); // sin positionNode: taparía el sitio de cada copia
    const o = new THREE.InstancedMesh(g, m, L.length), R = new THREE.Vector3(), U = new THREE.Vector3(), F = new THREE.Vector3(); L.forEach((a, i) => { const q = this.cu.at(a.s, a.x, a.y, this.o, true) as Float64Array; R.set(q[3]!, q[4]!, q[5]!); U.set(q[6]!, q[7]!, q[8]!); F.set(q[9]!, q[10]!, q[11]!); this.mat.makeBasis(R, U, F).scale(new THREE.Vector3(a.r, a.r, a.r)).setPosition(q[0]!, q[1]!, q[2]!); o.setMatrixAt(i, this.mat); });
    o.frustumCulled = false; o.castShadow = false; o.name = 'aros'; return o;
  }
  /** Altura de la calzada (contada desde el eje de la curva) donde nace la ola de ahora o la siguiente: tras un balcón el mar baja con la pista. */
  private bases = new Map<object, number>(); private base(s: number) { const L = this.lv.olas!, q = L.find((o) => s < o.s1 + 60) ?? L[L.length - 1]!; let y = this.bases.get(q); if (y === undefined) { /* el suelo más bajo de alrededor: si la ola nacía bajo una pasarela, el mar subía hasta ella y tapaba la pista */ y = 1e9; for (const b of this.lv.blocks) if (b.role === 'floor' && b.s0 < q.s0 + 150 && b.s1 > q.s0 - 150) y = Math.min(y, b.y0); this.bases.set(q, (y = y > 1e8 ? 0 : y)); } return y; }
  /** Al principio de cada fotograma, antes de colocar nada. `s` y `t`, los de la nave ya interpolados. */
  pon(s: number, t: number, st: State, dt: number) {
    const lv = this.lv, L = lv.olas!, i = L.findIndex((q) => s < q.s1 + 60) < 0 ? L.length : L.findIndex((q) => s < q.s1 + 60), antes = this.listo && Math.abs(s - this.s) < 20 ? [this.s, this.t] : [s, t]; this.s = s; this.t = t; this.vel = st.v; this.listo = true;
    const Y = this.base(s); this.cu.at(s, 0, Y, this.o, true, false); uS.value.set(s, antes[0]!, 0); uP.value.set(this.o[0]!, this.o[1]! - (olaEn(lv, s) ? Math.min(5, Math.abs(this.o[4]!) * 17) : 0) /* en peralte el mar baja lo que baja el borde: la calzada nunca se moja */, this.o[2]!); uF.value.set(this.o[9]!, 0, this.o[11]!).normalize();
    { const A = lv.aguas?.find((q) => s > q.a && s < q.z), n = A ? this.cu.at(A.a, 0, Y, this.o, false, false)[1]! : uP.value.y; uN.value.set(n, n); }
    { const C = lv.cubiertas?.find((q) => s < q.s1 + 60); if (C) { const m = (C.s0 + C.s1) / 2; uC.value.set(C.s0, C.s1, Math.tan(ladeo(lv, m, t)), Math.tan(ladeo(lv, m, antes[1]!))); } else uC.value.set(-9, -9, 0, 0); }
    { let x = -900, l = 1, h = 0, e = 0; for (const q of st.barre ?? []) { const b = lv.barridos?.[q[0]], f = b && frente(lv, b, t - q[1]); if (!b || !f || f.k < 0) continue; x = f.x; l = b.lado; const v = t - q[1], cerca = Math.min(1, Math.max(0, (Math.abs(f.x) - 18) / 24)); h = Math.min(1, v / 0.5) * (b.alto + 3 + 11 * cerca); e = f.k; } uL.value.set(x, l, h, e); }
    for (const j of [0, 1, 2]) { const q = L[i + j], T: THREE.Vector4 = uT[j].value, W: THREE.Vector4 = uW[j].value; if (!q) { T.set(-9, -9, 0, 1); W.set(0, 0, 0, 1); continue; } const w = (2 * Math.PI) / periodo(lv, q), g = (z: number) => (w * z) % (Math.PI * 2); T.set(q.s0, q.s1, q.amp, q.ent); W.set(g(t), w / CORRE, g(antes[1]!), q.sal ?? q.ent); if (W.z > W.x + 3) W.z -= Math.PI * 2; }
    const H = st.marea ?? []; for (const k of this.nace.keys()) if (!H.some((h) => Math.round(h.p * 10) === k)) this.nace.delete(k);
    for (let j = 0; j < uH.length; j++) { const h = H[H.length - 1 - j], U: THREE.Vector4 = uH[j].value; if (!h) { U.set(-9, -9, 0, -99); continue; } const k = Math.round(h.p * 10), a = Math.min(1, (this.nace.get(k) ?? 0) + dt * 1.6); this.nace.set(k, a); U.set(h.a, h.b, a * a * (3 - 2 * a), h.piso === undefined ? -99 : h.piso - 3); }
    this.pulsos(st);
  }
  /** La cámara: en la ola corta sigue siete décimas y no cabecea; en las grandes sube con la nave y mira casi por donde va la cuesta, o no se vería lo que viene. En la cubierta se tumba la mitad. */
  camara(want: THREE.Vector3, look: THREE.Vector3, up: THREE.Vector3, sw: number, sl: number) {
    const lv = this.lv, t = this.t; for (const o of lv.olas!) {
      const w = (2 * Math.PI) / periodo(lv, o), k = Math.min(1, Math.max(0, (o.pulsos - 4) / 8)), sigue = 0.7 + 0.27 * k, mira = 0.62 * k, y = (s: number) => ampDe(o, s) * Math.sin(w * t + (w / CORRE) * (s - this.s)), n = y(this.s); for (const [v, s] of [[want, sw], [look, sl]] as const) { const a = y(s); v.y += -a + sigue * n + mira * (a - n); }
    }
    { const k = lv.mareas?.length ? asoma(lv, this.s, t, this.vel, want.y - uP.value.y - 0.4) : 0; want.y += k; want.addScaledVector(uF.value, -k * 0.8); look.y -= k * 0.45; } // se asoma por encima de la ola que tapa lo que viene
    if (olaEn(lv, sw)) want.y = Math.max(want.y, uP.value.y + alto(lv, this.s, t, sw) + (lv.mareas?.some((m) => sw > m.s0 - 20 && sw < m.s1 + 20) ? 2.4 : 0.6)); // nunca a menos de 3 m del agua, que va 2,6 por debajo; con la marea subida, algo más
    const l = ladeo(lv, this.s, t); if (l) up.applyAxisAngle(uF.value, -l * 0.5);
  }
  /** De 0 a 1, lo cerca que está el pulso de saltar. */
  cerca() { const o = olaEn(this.lv, this.s); return o ? Math.max(0, 1 - Math.abs(desfase(this.lv, o, this.t)) * 5) : 0; }
  dispose() { this.cu.ola = undefined; this.root.removeFromParent(); this.agua.geometry.dispose(); this.boyas.geometry.dispose(); (this.boyas.material as THREE.Material).dispose(); this.boyas.dispose(); this.pared.geometry.dispose(); (this.pared.material as THREE.Material).dispose(); if (this.aros) { this.aros.geometry.dispose(); (this.aros.material as THREE.Material).dispose(); this.aros.dispose(); } if (this.hundido) { this.hundido.geometry.dispose(); (this.hundido.material as THREE.Material).dispose(); } (this.agua.material as THREE.Material).dispose(); for (const c of this.copias.values()) c.dispose(); }
}
void attribute; void floor; void max; void vec4;
