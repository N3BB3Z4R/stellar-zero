// El nudo de la serpiente (w12l3): el cuerpo da vueltas de tornillo alrededor de la pista, se aprieta hasta quitar el cielo y la cabeza llega por dentro, con la boca abierta.
// El rollo entero lo coloca el sombreador: cada punto sabe en qué vuelta va (`tau`, en radianes) y qué lado del tubo es (`a`: 0, el que mira a la pista; hacia +, el que mira a la salida). Todo depende del metro de la nave.
// Tres dibujos para el rollo (piel, escamas de bulto por dentro y plumas en las juntas) y dos para la boca. La pista tiene que ser recta en todo el tramo.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Taller } from './caida.ts';
import { lee } from './dibujo-agua.ts';
import { uFogCol, uFogSun, uSun, uZen } from './environment.ts';
import { mulberry } from './geo.ts';
import { shared } from './shared.ts';
const { abs, attribute, cameraPosition, cos, cross, dFdx, dFdy, dot, exp, float, floor, fract, length, max, min, mix, modelWorldMatrix, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, step, time, varying, vec2, vec3, vec4 } = TSL as any;
type V = any; const TAU = Math.PI * 2, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clave = (P: [number, number][], x: number) => { if (x <= P[0]![0]) return P[0]![1]; for (let i = 1; i < P.length; i++) if (x <= P[i]![0]) { const [a, p] = P[i - 1]!, [b, q] = P[i]!; return p + (q - p) * ss(a, b, x); } return P[P.length - 1]![1]; };

const PASO = 33, K = PASO / TAU, DESDE = -125;
/** Eje (origen y tres rumbos), metro de la nave desde el golpe, y lo que cambia con él. */
const uO = shared(v3()), uR = shared(v3(1, 0, 0)), uU = shared(v3(0, 1, 0)), uF = shared(v3(0, 0, -1)), uX = shared(-9999), uGiro = shared(0), uDz = shared(0), uFrente = shared(0), uRadio = shared(40), uHoci = shared(-999), uFin = shared(230), uLat = shared(0), uTau = shared(60), uCierra = shared(320);

const mundoDe = (x: V, y: V, z: V): V => uO.add(uR.mul(x)).add(uU.mul(y)).add(uF.mul(z));
/** Punto del rollo. `h`, metros por fuera de la piel. */
function rollo(tau: V, a: V, h: V) {
  const phi: V = tau.add(uGiro).toVar(), z0: V = tau.mul(K).add(uDz).toVar(), delante: V = z0.sub(uX).toVar(), prieto: V = smoothstep(0, 1, delante.sub(uFrente).div(200)).oneMinus().toVar();
  const punta: V = smoothstep(0, 1, tau.div(3.2)).mul(smoothstep(0, 1, uTau.sub(tau).div(3.2))).toVar(), sale: V = smoothstep(0, 1, uX.add(640).sub(z0.mul(0.55)).div(250)).toVar();
  const paso: V = smoothstep(0, 1, z0.sub(uHoci).sub(6).div(34)).oneMinus() /* la cabeza se abre sitio */, late: V = sin(tau.mul(2.3).sub(uX.mul(0.09))).toVar();
  const Rc: V = mix(float(92).add(sin(phi.mul(2).add(tau.mul(0.31))).mul(7)), uRadio.add(late.mul(0.7)), prieto).add(paso.mul(42)).add(punta.oneMinus().mul(95)).toVar(), r: V = mix(float(12.5), float(19.6).add(late.mul(0.9)), prieto).mul(punta.mul(0.8).add(0.2)).toVar();
  const cx: V = sin(z0.mul(0.021).add(uX.mul(0.011))).mul(prieto.oneMinus()).mul(15), cy: V = mix(float(14), float(5.5), prieto).sub(sale.oneMinus().mul(215));
  const er: V = uR.mul(cos(phi)).add(uU.mul(sin(phi))).toVar(), n: V = uF.mul(sin(a)).sub(er.mul(cos(a))).toVar(), ep: V = uU.mul(cos(phi)).sub(uR.mul(sin(phi))).add(uF.mul(0.13)).toVar(), d: V = Rc.sub(cos(a).mul(r.add(h))).toVar();
  const x: V = cx.add(cos(phi).mul(d)), y: V = cy.add(sin(phi).mul(d)), z: V = z0.add(sin(a).mul(r.add(h)));
  return { p: mundoDe(x, y, z), n, ep, eje: vec3(x, y, z), prieto, r, phi, tl: uF.mul(cos(a)).add(er.mul(sin(a))) };
}
/** Luz de dentro: entra por la boca del túnel, resbala por los cantos que la miran y se apaga hacia atrás; cerca de la nave, un resplandor templado. */
function alumbra(c: V, n: V, eje: V, prieto: V, brillo: V, fin: V = uFin, largo = 150): V {
  const vis: V = normalize(positionWorld.sub(cameraPosition)).toVar(), nf: V = dot(n, uF).toVar(), k: V = exp(max(fin.sub(eje.z), 0).div(-largo)).toVar(), canto: V = smoothstep(-0.45, 0.6, nf).toVar(), fr: V = pow(abs(dot(n, vis)).oneMinus().max(0), 3).toVar();
  const hs: V = normalize(uF.sub(vis)), es: V = pow(max(dot(n, hs), 0), 26).mul(brillo), q: V = eje.sub(vec3(0, 3, uX.add(4))).toVar(), nave: V = max(dot(n, uR.mul(q.x).add(uU.mul(q.y)).add(uF.mul(q.z)).div(length(q).negate())).mul(0.85).add(0.15), 0).div(dot(q, q).div(260).add(1)), sol: V = max(dot(n, uSun), 0).mul(prieto.oneMinus());
  const sal: V = uFogSun.mul(1.15).add(vec3(0.3, 0.42, 0.34)).toVar(), dentro: V = c.mul(uFogCol.mul(0.42).add(uZen.mul(0.12))).add(c.mul(sal).mul(canto.mul(canto).mul(k).mul(2.7))).add(sal.mul(es.mul(k.mul(1.3).add(0.15)))).add(sal.mul(fr.mul(canto).mul(k).mul(brillo).mul(0.2))).add(c.mul(vec3(1.5, 1.4, 1.1)).mul(nave.mul(1.45)));
  return mix(c.mul(uZen.mul(n.y.mul(0.5).add(0.75))).add(c.mul(uFogSun).mul(sol.mul(4.6).add(canto.mul(1.3)))).add(c.mul(uFogCol).mul(0.5)).add(uFogSun.mul(fr).mul(0.3).mul(brillo)), dentro, prieto);
}
/** Dibujo de la piel: rombos granates con cerco de oro sobre esmeralda, y vientre claro por fuera. `m`, metros a lo largo; `t`, metros alrededor. */
const dibujo = (m: V, t: V, rnd: V, ang: V): V => {
  const D: V = abs(fract(m.div(27)).sub(0.5)).mul(2).add(abs(t).div(17)).add(rnd.sub(0.5).mul(0.12)).toVar(), gi: V = ang.add(rnd.sub(0.5).mul(0.25)).toVar();
  let c: V = mix(mix(vec3(0.03, 0.022, 0.075), vec3(0.01, 0.055, 0.07), smoothstep(0.05, 0.35, gi)), mix(vec3(0.012, 0.05, 0.03), vec3(0.036, 0.082, 0.034), rnd), smoothstep(0.3, 0.75, gi));
  c = mix(c, vec3(0.15, 0.1, 0.036), smoothstep(0.12, 0.07, abs(D.sub(0.52)))); return mix(c, mix(vec3(0.075, 0.01, 0.014), vec3(0.13, 0.024, 0.015), rnd), step(D, 0.43)).mul(rnd.mul(0.4).add(0.8));
};
function pielRollo(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), g: V = positionGeometry, q = rollo(g.x, g.y, float(0)); m.positionNode = q.p;
  const n: V = normalize(varying(q.n)).toVar(), eje: V = varying(q.eje), pr: V = varying(q.prieto), u: V = varying(vec2(g.x.mul(34), g.y.mul(18))).mul(vec2(mix(float(2.4), float(1), step(0.5, pr)), 1)).toVar(), lado: V = varying(cos(g.y));
  // suelto, el rollo es más del doble de largo: la escama se repite más, para no estirarse (las de bulto solo salen al apretarse)
  const e: V = vec2(u.x.div(4.2), u.y.div(3.1)).toVar(), f: V = floor(e.y), w: V = vec2(e.x.add(fract(f.mul(0.5))), e.y).toVar(), id: V = floor(w), c0: V = fract(w).sub(0.5).toVar(), rnd: V = fract(sin(dot(id, vec2(12.98, 78.2))).mul(437.5)).toVar(), hu: V = smoothstep(0.5, 0.3, max(abs(c0.x).add(abs(c0.y).mul(0.4)), abs(c0.y))).toVar();
  const vis: V = normalize(positionWorld.sub(cameraPosition)), nn: V = normalize(n.add(varying(q.ep).mul(c0.x.mul(-0.5))).add(uF.mul(c0.y.mul(0.35)))).toVar(), c1: V = dibujo(u.x, u.y, rnd, abs(dot(nn, vis))), c2: V = mix(c1, vec3(0.4, 0.32, 0.17).mul(rnd.mul(0.3).add(0.8)), smoothstep(-0.55, -0.8, lado)).mul(hu.mul(0.85).add(0.15)).toVar();
  // por las juntas se le ve la sangre, a golpes de corazón
  m.colorNode = alumbra(c2, nn, eje, pr, hu.mul(0.5)).add(vec3(1.5, 0.09, 0.03).mul(hu.oneMinus()).mul(uLat).mul(pr).mul(0.55)); return m;
}
function escamas(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), g: V = positionGeometry, i: V = attribute('iE', 'vec4'), lev: V = sin(i.x.mul(2.3).sub(uX.mul(0.09))).mul(0.5).add(0.5) /* se levantan donde más se dobla */, y: V = g.y;
  const largo: V = i.z, ancho: V = i.w.fract().mul(0.35).add(2.85), brota: V = smoothstep(0.42, 0.75, rollo(i.x, i.y, float(0)).prieto).toVar(), alza: V = y.mul(y).mul(lev.mul(1.35).add(0.75)).add(cos(g.x.mul(1.4)).mul(0.55)).sub(0.25).add(brota.oneMinus().mul(-2)), da: V = g.x.mul(ancho).mul(0.5).div(19), q = rollo(i.x.sub(y.sub(0.35).mul(largo)), i.y.add(da), alza);
  m.positionNode = q.p; const k: V = varying(vec4(g.x, y, i.w, lev)).toVar(), eje: V = varying(q.eje), pr: V = varying(q.prieto), ep: V = varying(q.ep), tl: V = varying(q.tl), n: V = normalize(varying(q.n).add(ep.mul(k.y.mul(k.w.mul(0.5).add(0.45)).sub(0.2))).add(tl.mul(k.x.mul(1.05)))).toVar(), vis: V = normalize(positionWorld.sub(cameraPosition));
  const quilla: V = smoothstep(0.16, 0, abs(k.x)).mul(smoothstep(0.1, 0.5, k.y)), rnd: V = fract(k.z.mul(7.13)).toVar(), R: V = lee(vec2(k.x.mul(1.3).add(k.z), k.y.mul(4).add(k.z.mul(3))), 2.2, 2.2).toVar(), n2: V = normalize(n.add(tl.mul(R.x.sub(0.5).mul(0.7))).add(ep.mul(R.y.sub(0.5).mul(0.7)))).toVar();
  const u: V = varying(vec2(i.x.mul(34), i.y.mul(18))), borde: V = max(abs(k.x), k.y).toVar(), c: V = dibujo(u.x, u.y, rnd, abs(dot(n2, vis))).mul(R.z.mul(0.9).add(0.5)).mul(sin(k.x.mul(24).add(R.x.mul(5))).mul(0.16).mul(k.y).add(0.9)).mul(smoothstep(0.05, 0.6, k.y).mul(0.9).add(0.1)).toVar(), c2: V = c.add(c.mul(smoothstep(0.8, 0.98, borde).mul(0.9).add(quilla.mul(0.5))));
  m.colorNode = alumbra(c2, n2, eje, pr, R.w.mul(0.7).add(0.45)); return m;
}
function plumon(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), g: V = positionGeometry, i: V = attribute('iE', 'vec4'), y: V = g.y, L: V = i.z, on: V = sin(time.mul(11).add(i.w.mul(41)).sub(y.mul(4.5))).mul(0.10).add(sin(time.mul(3.1).add(i.x.mul(1.7)).sub(y.mul(2))).mul(0.13)), q = rollo(i.x, i.y, float(-0.6));
  const bajo: V = smoothstep(-0.5, -0.05, sin(q.phi)).toVar(), l: V = L.mul(bajo.mul(0.72).add(0.28)), dir: V = normalize(q.n.mul(0.62).sub(uF.mul(0.9)).add(q.ep.mul(i.w.sub(0.5).mul(0.9)))), forma: V = sin(pow(y, 0.62).mul(2.95)).mul(0.92).add(0.06);
  m.positionNode = q.p.add(dir.mul(l.mul(y))).add(q.ep.mul(g.x.mul(forma).mul(L.mul(0.115)))).add(q.n.mul(l.mul(on.mul(y).sub(y.mul(y).mul(0.16))))).add(q.n.mul(abs(g.x).mul(-0.35)));
  const k: V = varying(vec3(g.x, y, i.w)).toVar(), eje: V = varying(q.eje.sub(vec3(0, 0, 1).mul(l.mul(y)))), pr: V = varying(q.prieto), n: V = normalize(varying(q.n).sub(uF.mul(0.5)).add(varying(q.ep).mul(k.x.mul(0.4)))), id: V = fract(k.z.mul(5.7)).toVar(), hilo: V = abs(fract(k.y.mul(26).sub(abs(k.x).mul(3))).sub(0.5)).mul(2);
  const ver: V = mix(vec3(0.01, 0.13, 0.12), vec3(0.03, 0.27, 0.08), k.y), roj: V = mix(vec3(0.24, 0.012, 0.02), vec3(0.5, 0.06, 0.02), k.y), c0: V = mix(ver, roj, step(0.56, id)), ojo: V = smoothstep(0.16, 0.1, length(vec2(k.x.mul(0.22), k.y.sub(0.8)))), c: V = mix(mix(c0, vec3(0.75, 0.45, 0.06), smoothstep(0.7, 0.74, k.y).mul(ojo.oneMinus()).mul(0.8)), vec3(0.01, 0.02, 0.09), ojo).mul(hilo.mul(0.55).add(0.5)).mul(smoothstep(0, 0.35, k.y).mul(0.75).add(0.25)).add(vec3(0.3, 0.24, 0.14).mul(smoothstep(0.09, 0.04, abs(k.x)))).toVar();
  // delgadas: la luz de la salida las atraviesa
  m.colorNode = alumbra(c, n, eje, pr, float(0.25)).add(c.mul(uFogSun).mul(exp(max(uFin.sub(eje.z), 0).div(-120)).mul(2.6)).mul(pr)); return m;
}

// --- la boca: paladar con pliegues, encías, dientes y colmillos. En metros, con la bisagra en el origen y mirando a +z
class Carne { P: number[] = []; M: number[] = []; I: number[] = [];
  pon(x: number, y: number, z: number, k: number, s: number, u = 0, v = 0) { this.P.push(x, y, z); this.M.push(k, s, u, v); return this.P.length / 3 - 1; }
  red(n: number, m: number, f: (i: number, j: number) => [number, number, number, number, number, number, number]) { let a = -1; for (let i = 0; i <= n; i++) { const b = this.P.length / 3; for (let j = 0; j <= m; j++) this.pon(...f(i / n, j / m)); if (a >= 0) for (let j = 0; j < m; j++) this.I.push(a + j, b + j, b + j + 1, a + j, b + j + 1, a + j + 1); a = b; } }
  cono(x: number, y: number, z: number, r: number, h: number, curva: number, k = 1, n = 9, m = 12) { this.red(n, m, (e, j) => { const q = r * Math.max(0.02, 1 - e) ** 0.72, w = j * TAU; return [x + Math.cos(w) * q, y + h * e, z + Math.sin(w) * q * 1.25 - curva * Math.abs(h) * e * e, k, 0.35 + 0.65 * Math.min(1, e * 4), e, j]; }); }
  geo() { const g = new THREE.BufferGeometry(), n = this.P.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.M, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2)); g.setIndex(this.I); g.computeVertexNormals(); return g; }
}
const LARGO = 96, ancho = (z: number) => { const e = Math.max(0, z - 70) / (LARGO - 70); return (29 - 7 * (z / LARGO)) * Math.sqrt(Math.max(0.05, 1 - (e * 0.94) ** 2)); };
function paladar() {
  const C = new Carne(), R = mulberry(77);
  C.red(84, 36, (e, j) => { const z = e * LARGO, a = Math.PI * j, x = -Math.cos(a), W = ancho(z), H = (17 - 6 * e) * (1 - 0.75 * ss(0.86, 1, e)), rafe = Math.exp(-((x * W) ** 2) / 5), pl = Math.sin(z * 0.95 + Math.abs(x) * 3.2 + Math.sin(x * 5) * 0.4), arr = Math.max(0, pl) ** 0.6 * 1.7 * Math.sin(a) ** 0.6 * (1 - rafe); return [x * W, Math.sin(a) ** 0.62 * H - arr + rafe * 1.6 + 0.8, z, 0, 0.45 + 0.4 * Math.max(0, pl) + 0.15 * Math.sin(a), x * W, z]; });
  // encía: un rollo de carne por todo el borde
  C.red(70, 10, (e, j) => { const s = e * 2 - 1, z = LARGO * (1 - Math.abs(s) ** 1.7), d = Math.sign(s) * ancho(z), b = j * TAU, r = 2.5 + 0.35 * Math.sin(e * 190); return [d + Math.cos(b) * r * 1.15, 0.6 + Math.sin(b) * r, z + (1 - Math.abs(s)) * Math.cos(b) * r, 3, 0.75 + 0.25 * Math.sin(b), e * 150, j * 14]; });
  for (const d of [-1, 1]) { const zf = 77, xf = d * (ancho(zf) - 1.6); C.red(8, 12, (e, j) => { const w = j * TAU, q = 4.3 * (1 - 0.35 * e); return [xf + Math.cos(w) * q, 2 - 7 * e, zf + Math.sin(w) * q * 1.25 - e * e * 1.2, 3, 0.8, e * 8, j * 20]; }); C.cono(xf, -2, zf, 2.7, -23, 0.3, 1, 16, 14); for (let i = 0; i < 12; i++) { const z = 68 - i * 5.4; C.cono(d * (ancho(z) - 0.6), 0, z, 1.35, -5.2 - 2.4 * R(), 0.35); }
    // carrillo: la piel que une las dos mandíbulas, tensa, con pliegues y el borde comido hacia dentro
    C.red(30, 16, (e, j) => { const z = e * (62 - 20 * Math.sin(Math.PI * j) ** 0.8), h = 7 + z * 0.33, W = ancho(z) + 1.2, pl = Math.sin(z * 0.8 + j * 5) * 0.5 + Math.sin(j * 34 + z * 0.2) * 0.5; return [d * (W + Math.sin(Math.PI * j) * 3.5 + pl * 0.7), 1 - h * j, z, 0, 0.45 + 0.3 * pl, j * 20, z]; });
    // babas que cuelgan de la encía
    for (let i = 0; i < 9; i++) { const z = 90 - i * 9 - R() * 5, x = d * (ancho(z) - 1.4), h = 5 + 11 * R(); C.red(8, 5, (e, j) => { const w = j * TAU, q = 0.34 * (1 - 0.75 * Math.sin(Math.PI * Math.min(1, e * 0.93)) ** 0.5) + 0.05; return [x + Math.cos(w) * q, -1.5 - h * e, z + Math.sin(w) * q - e * e * h * 0.25, 2, 1, e, j]; }); } }
  return C.geo();
}
function mandibula() {
  const C = new Carne(), R = mulberry(78);
  C.red(56, 26, (e, j) => { const z = e * (LARGO - 6), x = j * 2 - 1, W = ancho(z) - 2.4, pl = Math.sin(z * 0.6 + Math.abs(x) * 2); return [x * W, -9 + Math.abs(x) ** 4 * 8 - Math.max(0, pl) * 0.7, z, 0, 0.4 + 0.3 * Math.max(0, pl), x * W, z]; });
  C.red(64, 10, (e, j) => { const s = e * 2 - 1, z = (LARGO - 6) * (1 - Math.abs(s) ** 1.7), d = Math.sign(s) * (ancho(z) - 2), b = j * TAU, r = 2.3 + 0.3 * Math.sin(e * 170); return [d + Math.cos(b) * r, -0.8 + Math.sin(b) * r, z + (1 - Math.abs(s)) * Math.cos(b) * r, 3, 0.75, e * 150, j * 14]; });
  for (const d of [-1, 1]) for (let i = 0; i < 13; i++) { const z = 76 - i * 5.6; C.cono(d * (ancho(z) - 2.2), 0.5, z, 1.25, 4.6 + 2.6 * R(), 0.35); } return C.geo();
}
/** El golpe de aire al cerrarse la boca: gotas y plumón que te adelantan. `iE`: ángulo, distancia al eje, prisa y tamaño. */
function bocanada(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), g: V = positionGeometry, i: V = attribute('iE', 'vec4'), e: V = uX.sub(uCierra.sub(6)).div(125).clamp(0, 1).toVar(), av: V = e.oneMinus().mul(e.oneMinus()).oneMinus().toVar(), a: V = i.x.add(e.mul(i.z.sub(0.5)).mul(2)), R: V = i.y.mul(av.mul(1.5).add(1)), dir: V = uR.mul(cos(a)).add(uU.mul(sin(a))).toVar(), z: V = uX.sub(16).add(av.mul(i.z.mul(120).add(25))), pluma: V = step(0.6, i.w), giro: V = e.mul(9).mul(i.z).add(i.x);
  const largo: V = mix(float(4), float(2.6), pluma).mul(i.w.mul(0.6).add(0.5)), an: V = mix(float(0.1), float(0.42), pluma), lado: V = uU.mul(cos(a)).sub(uR.mul(sin(a))), l1: V = mix(uF, uF.mul(cos(giro)).add(dir.mul(sin(giro))), pluma);
  m.positionNode = uO.add(uF.mul(z)).add(dir.mul(R)).add(uU.mul(e.mul(e).mul(-9).add(5))).add(l1.mul(g.y.mul(largo))).add(lado.mul(g.x.mul(an)));
  const k: V = varying(vec4(g.x, g.y, pluma, i.z)); m.colorNode = mix(vec3(0.7, 0.85, 0.7), mix(vec3(0.02, 0.24, 0.1), vec3(0.45, 0.05, 0.02), step(0.5, k.w)), step(0.5, k.z)).mul(uFogSun.mul(0.8).add(0.4)); m.opacityNode = smoothstep(1, 0.6, length(k.xy)).mul(smoothstep(0, 0.05, e)).mul(smoothstep(1, 0.6, e)).mul(0.85); return m;
}
function carne(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), k: V = varying(attribute('aM', 'vec4')).toVar(), n0: V = normalize(varying(modelWorldMatrix.mul(vec4((TSL as any).normalGeometry, 0)).xyz)), vis: V = normalize(positionWorld.sub(cameraPosition)).toVar(), dp: V = positionWorld.sub(uO), eje: V = vec3(dot(dp, uR), dot(dp, uU), dot(dp, uF));
  const T: V = lee(k.zw, 9, 9).toVar(), T2: V = lee(k.zw, 2.3, 2.3).toVar(), n1: V = n0.mul(step(0, dot(n0, vis)).mul(-2).add(1)), n: V = normalize(n1.add(vec3(T.x.sub(0.5), T.y.sub(0.5), T2.x.sub(0.5)).mul(0.55))).toVar(), es = (z: number): V => step(abs(k.x.sub(z)), 0.4);
  const venas: V = smoothstep(0.05, 0.015, abs(T.w.sub(0.5))).mul(0.6), roja: V = mix(vec3(0.05, 0.005, 0.012), vec3(0.3, 0.05, 0.05), k.y.mul(T.z.mul(0.5).add(0.7))).mul(venas.oneMinus()).add(vec3(0.16, 0.01, 0.09).mul(venas)), encia: V = mix(vec3(0.12, 0.012, 0.028), vec3(0.4, 0.105, 0.09), T.z.mul(k.y)), diente: V = mix(vec3(0.2, 0.085, 0.025), vec3(0.4, 0.33, 0.21), smoothstep(0.02, 0.5, k.z)).mul(T2.z.mul(0.6).add(0.55)).mul(smoothstep(0.35, 0.65, lee(vec2(k.w.mul(9), k.z.mul(0.8)), 1, 1).x).mul(0.35).add(0.7)), baba: V = vec3(0.6, 0.72, 0.6);
  const c: V = roja.mul(es(0)).add(diente.mul(es(1))).add(baba.mul(es(2))).add(encia.mul(es(3))).toVar(), fin: V = uHoci, k2: V = exp(max(fin.sub(eje.z), 0).div(-55));
  // la carne deja pasar algo de luz, y late
  m.colorNode = alumbra(c, n, eje, float(1), es(2).mul(1.4).add(es(1).mul(0.6)).add(0.8), fin, 60).add(c.mul(vec3(1.1, 0.3, 0.2)).mul(k2.mul(0.75).add(uLat.mul(0.35))).mul(es(1).oneMinus())); return m;
}

type Suelta = { suena(t: string, pan: number, dist: number): void; tiembla(k: number): void; retumba(k: number): void; empuja(k: number): void };
export class Nudo {
  private rollo = new THREE.Group(); private boca = new THREE.Group(); private arr = new THREE.Group(); private aba = new THREE.Group(); private aire!: THREE.Mesh; private ant = -1e9; private a: number; private corazon = 0;
  /** Los tres metros, de SIERPE: donde te alcanza, donde acaba el rollo y donde se cierra la boca. */
  private q: Suelta; private z: { nudo: number; boca: number; sale: number };
  constructor(t: Taller, q: { suena(t: string, pan: number, dist: number): void; tiembla(k: number): void; retumba(k: number): void; empuja(k: number): void }, z: { nudo: number; boca: number; sale: number }, mat: <T extends THREE.Material>(k: string, f: () => T) => T) {
    this.q = q; this.z = z; const cu = (t.env as any).cu, o = new Float64Array(12), y = t.lv.blocks.filter((b) => b.role === 'floor' && b.s1 > z.nudo && b.s0 < z.nudo + 60)[0]!.y0, en = (s: number) => { cu.at(s, 0, y, o, true); return v3(o[0], o[1], o[2]); }; this.a = z.nudo;
    const B = en(z.sale), A = en(z.nudo), F = B.clone().sub(A).normalize(), U = v3(0, 1, 0).addScaledVector(F, -F.y).normalize(), R = v3().crossVectors(F, U); uO.value.copy(A); uF.value.copy(F); uU.value.copy(U); uR.value.copy(R);
    const fin = z.boca - z.nudo, vueltas = (fin - DESDE) / PASO, T = vueltas * TAU; uTau.value = T; uFin.value = fin; uCierra.value = z.sale - z.nudo;
    const caja = (g: THREE.BufferGeometry) => { g.boundingSphere = new THREE.Sphere(A.clone().addScaledVector(F, 60), 420); return g; }, sin = (g: THREE.BufferGeometry, m: THREE.Material, n: string, pa: THREE.Object3D) => { const x = new THREE.Mesh(g, m); x.name = n; x.castShadow = false; x.receiveShadow = false; x.frustumCulled = false; pa.add(x); return x; };
    { const g = new THREE.BufferGeometry(), P: number[] = [], I: number[] = [], n = Math.round(vueltas * 40), m = 20; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { P.push((i / n) * T, (j / m) * TAU - Math.PI, 0); if (i && j) { const b = i * (m + 1) + j, a = b - m - 1; I.push(a - 1, a, b, a - 1, b, b - 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); sin(caja(g), mat('nudo-piel', pielRollo), 'nudo: piel', this.rollo); }
    const inst = (nx: number, ny: number, L: number[], punta: boolean) => { const g = new THREE.InstancedBufferGeometry(), P: number[] = [], I: number[] = []; for (let i = 0; i <= ny; i++) for (let j = 0; j <= nx; j++) { const e = i / ny, x = (j / nx) * 2 - 1; P.push(punta ? x * (e < 0.45 ? 1 : Math.sqrt(Math.max(0, 1 - ((e - 0.45) / 0.55) ** 2)) * 0.97 + 0.03) : x, e, 0); if (i && j) { const b = i * (nx + 1) + j, a = b - nx - 1; I.push(a - 1, a, b, a - 1, b, b - 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); g.setAttribute('iE', new THREE.InstancedBufferAttribute(new Float32Array(L), 4)); g.instanceCount = L.length / 4; caja(g); return g; };
    const az = mulberry(4312), E: number[] = [], H: number[] = [], nT = 56, nA = 25, dA = 0.121;
    for (let i = 0; i < vueltas * nT; i++) for (let j = 0; j < nA; j++) E.push(((i + (j % 2) / 2) / nT) * TAU, (j - (nA - 1) / 2) * dA, (TAU / nT) * 1.95, az());
    sin(inst(2, 3, E, true), mat('nudo-escamas', escamas), 'nudo: escamas', this.rollo);
    for (let i = 0; i < vueltas * 46; i++) for (let j = 0; j < 2; j++) H.push(((i + j * 0.5 + az() * 0.4) / 46) * TAU, -0.92 - j * 0.2 - az() * 0.1, (j ? 8.5 : 6) * (0.75 + 0.5 * az()), az());
    sin(inst(2, 7, H, false), mat('nudo-plumas', plumon), 'nudo: plumas', this.rollo);
    const c = mat('nudo-carne', carne); sin(paladar(), c, 'nudo: paladar', this.arr); sin(mandibula(), c, 'nudo: mandíbula', this.aba); this.boca.add(this.arr, this.aba); this.arr.position.y = 4.5; this.aba.position.y = -1; this.boca.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(U.clone().cross(F), U, F)); t.root.add(this.rollo, this.boca); { const L: number[] = []; for (let i = 0; i < 420; i++) L.push(az() * TAU, 9 + 9 * az(), az(), az()); this.aire = sin(inst(1, 1, L, false), mat('nudo-aire', bocanada), 'nudo: bocanada', t.root); this.aire.renderOrder = 5; }
  }
  mueve(s: number, seg: number) {
    const x = s - this.a, b = this.z.boca - this.a, f = this.z.sale - this.a, on = x > -720 && x < f + 160; this.rollo.visible = on; uX.value = x; this.aire.visible = x > f - 6 && x < f + 120; if (!on) { this.boca.visible = false; this.ant = x; return; }
    // el corazón: dos golpes, y cada vez más deprisa cuanto más aprieta
    this.corazon += Math.max(0, Math.min(12, x - this.ant)) / (78 - 34 * ss(-200, f, x)); const w = this.corazon % 1, lat = Math.exp(-(((w - 0.12) / 0.07) ** 2)) + 0.7 * Math.exp(-(((w - 0.34) / 0.08) ** 2)); uLat.value = lat * ss(-260, 20, x);
    uGiro.value = -x * 0.006; uDz.value = DESDE; uFrente.value = -70 + 190 * ss(-190, 10, x) + 130 * ss(0, 120, x); uRadio.value = 39.8 - 0.8 * ss(40, 180, x) - lat * 0.55;
    const h = clave([[b - 70, -165], [b - 5, -22], [b + 55, -34], [f, -86], [f + 40, -180]], x), abre = clave([[b - 70, 0.1], [b - 5, 0.2], [b + 50, 0.17], [f + 2, 0.02], [f + 26, -0.12]], x); this.boca.visible = x > b - 75 && x < f + 42; uHoci.value = this.boca.visible ? x + h + LARGO : -999;
    this.boca.position.copy(uO.value).addScaledVector(uF.value, x + h); this.arr.rotation.x = -abre - Math.sin(seg * 9) * 0.004; this.aba.rotation.x = abre * 0.35;
    const una = (m: number) => this.ant < m && x >= m && x - this.ant < 60, q = this.q; if (una(-620)) { q.suena('collapse', -0.5, 160); q.tiembla(0.35); } if (una(-330)) { q.suena('crash', 0.6, 140); q.tiembla(0.5); } if (una(b - 45)) { q.suena('machine', 0, 10); q.tiembla(0.9); } if (una(f - 12)) { q.suena('bigland', 0, 8); q.suena('crash', 0, 15); q.tiembla(1.7); q.empuja(1); }
    if (x > -200 && x < f) q.retumba(Math.min(1, lat * 0.7)); this.ant = x;
  }
}
void cross; void dFdx; void dFdy; void min;
