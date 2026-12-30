// El momento de Cero (w7l3): la luz de todo el cielo se dobla alrededor del agujero, se junta en un anillo y se cierra sobre la nave. Negro entero, y al otro lado amanece.
// Lente de verdad: cada píxel del cielo mira por donde vendría su rayo (la imagen de una estrella a θ sale de β = θ − θE²/θ), así que al crecer el agujero las estrellas resbalan solas hacia fuera y se estiran en arcos.
// Todo va por metros de la nave. Sin bucles: seis ruidos por píxel. Cinco dibujos: dos bóvedas (la lente y el amanecer), el aro, los hilos y los pedazos.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { shared } from './shared.ts';
const { Fn, abs, acos, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, max, min, mix, mx_noise_float, normalize, positionGeometry, positionPrevious, positionWorld, pow, sin, smoothstep, time, varying, vec2, vec3, vec4 } = TSL as any;
type V = any; type P3 = THREE.Vector3;
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Metros: se abren las paredes, pasa el anillo por la nave, negro, vuelve la luz. */
export interface Metros { abre: number; golpe: number; negro: number; luz: number; fin: number }

/** eje del agujero; sombra en radianes, cuánto cielo queda fuera, disco y fuerza del anillo; luz: radio de la salida, opacidad, y metro */
const uEje = shared(new THREE.Vector3(0, 0, -1)), uA = shared(new THREE.Vector4(0.3, 1, 1, 1)), uB = shared(new THREE.Vector4(0, 0, 0, 0)), /** cuánta luz da vueltas dentro del anillo */ uC = shared(0);
/** la nave: sitio, rumbo, derecha y arriba; metro y paso del aro */
const uP = shared(new THREE.Vector3()), uF = shared(new THREE.Vector3(0, 0, -1)), uX = shared(new THREE.Vector3(1, 0, 0)), uY = shared(new THREE.Vector3(0, 1, 0)), uS = shared(new THREE.Vector4(0, 0, 0, 1));
/** los de la imagen anterior: sin ellos el suavizado no sabe hacia dónde va cada pedazo y lo pinta a rayas */
const uP0 = shared(new THREE.Vector3()), uS0 = shared(new THREE.Vector4(0, 0, 0, 1)); let previo = -1e9;
const vuela = (f: (P: V, S: V) => V): V => Fn(() => { positionPrevious.assign(f(uP0, uS0)); return f(uP, uS); })();
const azar = (c: V): V => fract(sin(vec3(dot(c, vec3(127.1, 311.7, 74.7)), dot(c, vec3(269.5, 183.3, 246.1)), dot(c, vec3(113.5, 271.9, 124.6)))).mul(43758.5453));

const pielBoveda = () => {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false }); m.fog = false; m.name = 'lente';
  const cielo = Fn(() => {
    const D: V = normalize(positionWorld.sub(cameraPosition)).toVar(), hc: V = dot(D, uEje), th: V = acos(hc.clamp(-0.9999, 0.9999)).toVar(), pp: V = normalize(D.sub(uEje.mul(hc)).add(vec3(1e-5, 0, 0))).toVar(), R: V = max(uA.x, 0.004).toVar();
    const e1: V = normalize(cross(uEje, vec3(0.24, 1, 0))).toVar(), e2: V = cross(e1, uEje).toVar(), a: V = vec2(dot(pp, e1), dot(pp, e2)).toVar(), r: V = th.div(R).toVar();
    // de dónde viene ese rayo
    const be: V = th.sub(R.mul(R).mul(1.7).div(max(th, R.mul(0.3).max(0.02)))).add(uB.w.mul(0.007).mul(smoothstep(1, 0.92, r))).toVar(), F: V = normalize(uEje.mul(cos(be)).add(pp.mul(sin(be)))).toVar();
    const estrellas = (k: number, corte: number): V => { const g: V = F.mul(k).toVar(), c: V = floor(g).toVar(), z: V = azar(c).toVar(), d: V = length(fract(g).sub(z.mul(0.6).add(0.2))); return mix(vec3(1, 0.62, 0.4), vec3(0.62, 0.78, 1), z.y).mul(smoothstep(0.17, 0.02, d).mul(smoothstep(corte, 1, z.x)).mul(7)); };
    const nube: V = mx_noise_float(F.mul(2.3).add(4)).mul(0.5).add(0.5), veta: V = mx_noise_float(F.mul(vec3(6, 15, 6)).add(nube.mul(3))).mul(0.5).add(0.5);
    const fondo: V = mix(vec3(0.02, 0.012, 0.06), vec3(0.3, 0.1, 0.42), nube.mul(nube)).add(vec3(0.05, 0.42, 0.5).mul(pow(veta, 4)).mul(1.1)).add(vec3(0.95, 0.4, 0.16).mul(pow(max(nube.mul(veta).mul(1.5), 0), 5))).add(estrellas(46, 0.72).add(estrellas(105, 0.8).mul(0.6)).mul(smoothstep(0.86, 1, r)));
    // cerca del borde de la sombra cabe el cielo entero: brilla más y va al azul por donde se cae
    const junta: V = exp(r.sub(1).mul(-3.2)).toVar(), fuera: V = smoothstep(1, 1.035, r).mul(smoothstep(uA.y, uA.y.mul(0.35), th.sub(R))).toVar(); let c: V = fondo.mul(junta.mul(2.6).add(0.75)).mul(fuera);
    // dentro del anillo, la luz que ha dado la vuelta entera: el mismo cielo, repetido en aros cada vez más finos que vienen hacia la nave, y arcos rotos encendidos. El fondo de la pista queda negro
    const giros: V = smoothstep(0.13, 0.42, r).mul(smoothstep(1.02, 0.97, r)).mul(uC).toVar(), lr: V = max(r, 0.05).log().toVar(), aro: V = fract(lr.mul(2.6).sub(uB.w.mul(0.011))).sub(0.5).toVar(), roto: V = smoothstep(0.42, 0.66, mx_noise_float(vec3(a.mul(1.7), lr.mul(1.4).sub(uB.w.mul(0.006)))).mul(0.5).add(0.55)).toVar();
    c = c.add(fondo.mul(mix(vec3(1.15, 0.8, 0.7), vec3(0.7, 0.95, 1.5), uB.z)).mul(giros).mul(2.3)).add(mix(vec3(1, 0.58, 0.28), vec3(0.5, 0.78, 1), uB.z).mul(exp(aro.div(0.035).pow(2).negate()).mul(8).add(exp(abs(aro).div(0.14).negate()).mul(0.5))).mul(roto).mul(giros));
    // hilos de luz que resbalan hacia el borde
    const hilo: V = mx_noise_float(vec3(a.mul(17), r.mul(0.7).add(uB.w.mul(0.035)))).mul(0.5).add(0.5); c = c.add(mix(vec3(1, 0.42, 0.14), vec3(0.35, 0.62, 1), uB.z).mul(pow(max(hilo, 0), 9)).mul(junta).mul(fuera).mul(5));
    // disco de gas casi de canto: la mitad que viene, azul y encendida; la que se va, roja y apagada. La cara de atrás asoma por arriba y por abajo, doblada
    const p: V = a.mul(r).toVar(), q: V = vec2(p.x, p.y.div(0.19)).toVar(), rq: V = length(q).toVar(), dop = (x: V): V => mix(mix(vec3(0.62, 0.05, 0.015).mul(0.55), vec3(1, 0.5, 0.18).mul(1.3), smoothstep(-0.9, 0.1, x)), vec3(0.36, 0.62, 1).mul(1.5), smoothstep(0.05, 0.95, x));
    const giro: V = time.mul(0.35), gas: V = mx_noise_float(vec3(rq.mul(16), q.div(max(rq, 0.01)).mul(1.6).add(vec2(giro, giro.mul(0.6))))).mul(0.75).add(0.6).max(0.06).toVar(), plano: V = smoothstep(1.4, 1.65, rq).mul(smoothstep(4.4, 1.9, rq)).mul(max(smoothstep(0.03, -0.03, p.y), smoothstep(1, 1.08, r)));
    const arco: V = smoothstep(1.02, 1.1, r).mul(smoothstep(1.75, 1.12, r)).mul(a.y.mul(0.35).add(0.7)); c = c.add(dop(a.x.negate()).mul(gas).mul(plano.add(arco.mul(0.8))).mul(uA.z));
    // el anillo: la luz de todas partes, en un hilo
    const dr: V = th.sub(R.mul(1.012)), fino: V = R.mul(0.012).add(0.0035), trenza: V = mx_noise_float(vec3(a.mul(9), uB.w.mul(0.05))).mul(0.45).add(0.85); c = c.add(mix(vec3(1, 0.72, 0.46), vec3(0.72, 0.88, 1), uB.z).mul(exp(dr.div(fino).pow(2).negate()).mul(9).add(exp(abs(dr).div(fino.mul(7)).negate()).mul(0.9))).mul(trenza).mul(uA.w));
    // la salida se abre como una pupila: dentro, lo que pinte la otra bóveda
    c = c.add(vec3(1, 0.62, 0.34).mul(pow(max(hilo, 0), 4).mul(5).add(0.12)).mul(exp(max(th.sub(uB.x), 0).mul(-2.6))).mul(uB.y));
    const ab: V = uB.x, canto: V = exp(abs(th.sub(ab.mul(0.97))).div(ab.mul(0.05).add(0.006)).negate()).mul(uB.y);
    return vec4(c.add(vec3(1, 0.9, 0.78).mul(canto).mul(9)), smoothstep(ab, ab.mul(0.93), th).mul(smoothstep(0, 0.02, ab)).oneMinus().mul(uS.w));
  });
  const q: V = cielo().toVar(); m.colorNode = q.xyz; m.opacityNode = q.w; return m;
};
/** Al otro lado: amanece sobre un mar de nubes sin orillas. */
const pielAlba = () => {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false }); m.fog = false; m.name = 'alba';
  m.colorNode = Fn(() => {
    const D: V = normalize(positionWorld.sub(cameraPosition)).toVar(), y: V = D.y, hz: V = normalize(uF.mul(vec3(1, 0, 1))).toVar(), S: V = normalize(hz.add(vec3(0, 0.15, 0))), sol: V = max(dot(D, S), 0).toVar(), ll: V = max(dot(D, hz), 0);
    const aire: V = mix(vec3(0.88, 0.5, 0.26), vec3(0.42, 0.38, 0.5), smoothstep(0.98, 0.55, ll)).toVar(); let c: V = mix(aire, vec3(0.1, 0.23, 0.46), smoothstep(-0.01, 0.52, y).pow(0.8));
    // torres de nube en la raya del horizonte, con el canto encendido
    const v: V = D.xz.div(length(D.xz)).toVar(), t1: V = mx_noise_float(vec3(v.mul(5), 1)).mul(0.6).add(mx_noise_float(vec3(v.mul(19), y.mul(9))).mul(0.3)).add(mx_noise_float(vec3(v.mul(61), y.mul(44))).mul(0.12)).toVar(), alto: V = t1.mul(0.13).add(0.045).toVar(), masa: V = smoothstep(alto.add(0.004), alto.sub(0.006), y).toVar(), filo: V = smoothstep(alto.sub(0.035), alto, y).mul(masa);
    c = mix(c, mix(aire.mul(0.62), vec3(0.36, 0.36, 0.5), 0.45).add(vec3(1, 0.62, 0.34).mul(filo).mul(ll.pow(3)).mul(0.9)), masa.mul(0.8));
    // el mar de nubes, abajo, con su relieve contra el sol
    const p: V = v.mul(length(D.xz).div(max(y.negate(), 0.02))).add(uP.xz.mul(0.003)).toVar(), lej: V = smoothstep(0.02, 0.2, y.negate()).toVar(), nb = (o: V): V => { const g: V = mx_noise_float(vec3(o.mul(0.42), 2)).toVar(); return g.mul(0.55).add(abs(mx_noise_float(vec3(o.mul(1.25).add(g.mul(0.6)), 5))).oneMinus().mul(0.55)).add(abs(mx_noise_float(vec3(o.mul(4.1).add(g), 8))).oneMinus().mul(0.2)); }, n1: V = nb(p).toVar(), n2: V = nb(p.add(hz.xz.mul(0.16))), rel: V = n1.sub(n2).mul(2.6).add(0.42).clamp(0, 1), hoyo: V = smoothstep(0.32, 0.78, n1);
    const mar: V = mix(vec3(0.1, 0.13, 0.28), vec3(1.0, 0.62, 0.38), rel).mul(hoyo.mul(0.72).add(0.34)); c = mix(c, mix(aire.mul(0.85), mar, lej), smoothstep(0, -0.03, y));
    return c.add(vec3(1, 0.74, 0.46).mul(pow(sol, 14).mul(0.32).add(pow(sol, 220).mul(1.5)).add(pow(sol, 3000).mul(24))));
  })(); return m;
};

/** Lo que queda de los mundos, estirado en hilos que adelantan a la nave por los lados y por encima y se van hacia el agujero. `aH`: ángulo, distancia al eje, metro en que pasa y azar. */
const pielHilos = () => {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; m.name = 'hilos'; const g: V = positionGeometry, h: V = attribute('aH', 'vec4');
  const av = (S: V): V => { const d: V = S.x.sub(h.z); return d.mul(h.w.mul(0.7).add(1)).add(max(d, 0).pow(2).mul(0.0022)); }, larga = (a: V): V => smoothstep(-300, 260, a).mul(70).add(22).mul(h.w.mul(0.8).add(0.6)); // cuánto le saca a la nave, y cuánto mide
  m.positionNode = vuela((P, S) => { const a0: V = av(S).toVar(), z: V = a0.add(g.z.mul(larga(a0))).toVar(), rad: V = h.y.mul(mix(float(1), float(0.3), smoothstep(-20, 760, z))), fino: V = max(z, 0).mul(0.006).add(1), a: V = h.x.add(z.mul(0.0016)).toVar(), n: V = uX.mul(cos(a)).add(uY.mul(sin(a))), t: V = uY.mul(cos(a)).sub(uX.mul(sin(a))), eje: V = normalize(mix(uF, uEje, smoothstep(0, 900, z).mul(0.72))); return P.add(eje.mul(z)).add(n.mul(rad.add(g.x.mul(fino)))).add(t.mul(g.y.mul(fino))).add(uY.mul(3)); });
  const largo: V = larga(av(uS)), z: V = av(uS).add(g.z.mul(largo));
  const u: V = varying(attribute('uv', 'vec2').x), w: V = varying(g.z), az: V = varying(h.w), zz: V = varying(z), pe: V = w.mul(varying(largo)), rumbo: V = smoothstep(-60, 90, zz);
  const fib: V = mx_noise_float(vec3(u.mul(11), pe.mul(0.11), az.mul(40))).mul(0.5).add(0.5).toVar(), grano: V = mx_noise_float(vec3(u.mul(30), pe.mul(0.9), az.mul(90))).mul(0.5).add(0.5), fuego: V = mix(vec3(1, 0.2, 0.04), mix(vec3(1, 0.72, 0.45), vec3(0.34, 0.62, 1), smoothstep(0.35, 0.9, rumbo)), rumbo);
  const punta: V = smoothstep(0.1, 1, w), piedra: V = mix(vec3(0.05, 0.035, 0.05), vec3(0.24, 0.17, 0.17), grano.mul(fib)); m.colorNode = piedra.mul(punta.oneMinus()).add(fuego.mul(pow(fib, 5).mul(6).add(punta.mul(punta).mul(2.2)).add(pow(grano, 6).mul(2)))).mul(smoothstep(-1.0, -0.86, w).mul(0.9).add(0.1)); return m;
};
/** Los pedazos de los mundos, de cerca: pasan rozando, se alargan hacia el agujero y se encienden por la punta. */
const pielTrozos = () => {
  const m = new THREE.MeshBasicNodeMaterial(); m.fog = false; m.name = 'trozos'; const g: V = positionGeometry, h: V = attribute('aH', 'vec4'), n0: V = attribute('normal', 'vec3');
  const av = (S: V): V => { const d: V = S.x.sub(h.z); return d.mul(h.w.mul(0.5).add(0.55)).add(max(d, 0).pow(2).mul(0.0028)); }, estira = (a: V): V => smoothstep(-30, 420, a);
  m.positionNode = vuela((P, S) => { const a0: V = av(S).toVar(), k: V = estira(a0).toVar(), z: V = a0.add(g.z.mul(k.mul(9).add(1))).toVar(), afila: V = mix(float(1), smoothstep(9, -7, g.z).mul(0.75).add(0.12), smoothstep(0, 0.35, k)), rad: V = h.y.mul(mix(float(1), float(0.42), smoothstep(40, 900, z))), a: V = h.x.add(max(z, 0).mul(0.0011)).toVar(), n: V = uX.mul(cos(a)).add(uY.mul(sin(a))), t: V = uY.mul(cos(a)).sub(uX.mul(sin(a))), eje: V = normalize(mix(uF, uEje, smoothstep(0, 900, z).mul(0.72))); return P.add(eje.mul(z)).add(n.mul(rad.add(g.x.mul(afila)))).add(t.mul(g.y.mul(afila))).add(uY.mul(3)); });
  const tira: V = estira(av(uS)), z: V = av(uS).add(g.z.mul(tira.mul(9).add(1))), nn: V = uX.mul(cos(h.x)).add(uY.mul(sin(h.x))), t: V = uY.mul(cos(h.x)).sub(uX.mul(sin(h.x)));
  const N: V = varying(normalize(nn.mul(n0.x).add(t.mul(n0.y)).add(uF.mul(n0.z.div(tira.mul(9).add(1)))))), al: V = varying(attribute('aT', 'vec3')), ade: V = varying(smoothstep(-70, 90, z)), punta: V = varying(smoothstep(-2, 6.5, g.z).mul(smoothstep(0.02, 0.4, tira))), G: V = varying(vec3(g.xy, g.z.add(h.w.mul(60))));
  const grano: V = mx_noise_float(G.mul(1.3)).mul(0.5).add(mx_noise_float(G.mul(5)).mul(0.35)).add(0.75), veta: V = pow(max(mx_noise_float(vec3(G.xy.mul(2.6), G.z.mul(0.5))).mul(0.5).add(0.5), 0), 7), luz: V = mix(vec3(1, 0.2, 0.06).mul(1.5), vec3(0.5, 0.76, 1).mul(3.2), ade), brasa: V = mix(vec3(1, 0.22, 0.05), vec3(0.5, 0.75, 1), ade);
  m.colorNode = al.mul(grano).mul(luz.mul(max(dot(N, uF), 0).mul(0.8).add(max(dot(N, nn.negate()), 0).mul(0.75))).add(vec3(1, 0.16, 0.05).mul(max(dot(N, uF.negate()), 0)).mul(1.4)).add(0.05)).add(brasa.mul(veta.mul(5).mul(punta.add(0.12)).add(punta.mul(punta).mul(1.8)))); return m;
};
/** El aro que sale de detrás y pasa por la nave: seis hebras de luz trenzadas. */
const pielAro = () => {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false; m.name = 'aro que pasa'; const g: V = positionGeometry, h: V = attribute('aH', 'vec4'), a: V = h.x, fase: V = a.mul(h.y).add(h.z);
  m.positionNode = vuela((P, S) => { const R: V = S.z.add(sin(fase.add(S.x.mul(0.03))).mul(1.5)).add(g.x); return P.add(uX.mul(cos(a).mul(R))).add(uY.mul(sin(a).mul(R).add(3))).add(uF.mul(S.y.add(cos(fase).mul(3)).add(g.y))); }); const v: V = mx_noise_float(vec3(varying(cos(a)).mul(9), varying(sin(a)).mul(9), h.w.mul(7).add(uS.x.mul(0.04)))).mul(0.5).add(0.6);
  m.colorNode = mix(vec3(1, 0.55, 0.26), vec3(0.62, 0.84, 1), smoothstep(-60, 40, uS.y)).mul(v.mul(7)); m.opacityNode = smoothstep(-150, -40, uS.y).mul(smoothstep(90, 34, uS.y)); return m;
};

export class Lente {
  readonly mallas: THREE.Mesh[] = []; private M: Metros; private boveda: THREE.Mesh; private alba: THREE.Mesh; private trozos: THREE.Mesh; private hilos: THREE.Mesh; private aro: THREE.Mesh;
  /** `pedazos`: geometrías sin índice con `position` y `normal`, y su color */
  constructor(root: THREE.Object3D, M: Metros, r: () => number, pedazos: [THREE.BufferGeometry, number][]) {
    this.M = M;
    const pon = (g: THREE.BufferGeometry, m: THREE.Material, orden = 0) => { const k = new THREE.Mesh(g, m); k.name = m.name; k.frustumCulled = false; k.castShadow = k.receiveShadow = false; k.matrixAutoUpdate = false; k.renderOrder = orden; k.userData.lejos = true; root.add(k); this.mallas.push(k); return k; };
    this.boveda = pon(new THREE.IcosahedronGeometry(2600, 4), pielBoveda(), -20);
    this.alba = pon(this.boveda.geometry, pielAlba(), -30);
    // --- los pedazos: cada uno cabe en una bola de `w`, girado a su aire, y pasa por un sitio y un metro distintos; nunca por debajo ni a menos de 13 m del eje
    { const p: number[] = [], n: number[] = [], H: number[] = [], C: number[] = [], N = 76, v = new THREE.Vector3(), k = new THREE.Color(), Q = new THREE.Quaternion(), E = new THREE.Euler(); const tri = (g: THREE.BufferGeometry) => (g.index?.count ?? g.attributes.position!.count) / 3; pedazos = [...pedazos].sort((a, b) => tri(a[0]) - tri(b[0])).slice(0, 8); /* vuelan deprisa y estirados: los tres modelos más densos no lucen */ for (const [g] of pedazos) g.computeBoundingSphere(); for (let i = 0; i < N; i++) { const [g, c] = pedazos[i % pedazos.length]!, B = g.boundingSphere!, w = 2.6 + r() * r() * 6.5, e = w / B.radius, lado = i % 2 ? 1 : -1, an = i % 6 === 5 ? Math.PI / 2 + (r() - 0.5) * 0.9 : Math.PI / 2 - lado * (Math.PI / 2 + 0.25 - r() * 1.05), dist = 14 + w * 1.05 + r() * r() * 22 + (Math.abs(Math.cos(an)) > 0.7 ? 7 : 2), pasa = M.abre + 70 + (i / N) * (M.negro - M.abre - 110), az = r(), P = g.attributes.position!, O = g.attributes.normal!; Q.setFromEuler(E.set(r() * 6, r() * 6, r() * 6)); k.set(c);
        for (let j = 0; j < P.count; j++) { v.fromBufferAttribute(P, j).sub(B.center).multiplyScalar(e).applyQuaternion(Q); p.push(v.x, v.y, v.z); v.fromBufferAttribute(O, j).applyQuaternion(Q); n.push(v.x, v.y, v.z); H.push(an, dist, pasa, az); C.push(k.r, k.g, k.b); } }
      const g = new THREE.BufferGeometry(); for (const [a, L, c] of [['position', p, 3], ['normal', n, 3], ['aH', H, 4], ['aT', C, 3]] as const) g.setAttribute(a, new THREE.Float32BufferAttribute(L, c)); this.trozos = pon(g, pielTrozos()); }
    { const p: number[] = [], u: number[] = [], H: number[] = [], ix: number[] = [], NL = 20, NR = 7, N = 110; for (let i = 0; i < N; i++) { const lado = i % 2 ? 1 : -1, sube = r(), an = i % 5 === 4 ? Math.PI / 2 + (r() - 0.5) * 1.1 : Math.PI / 2 - lado * (Math.PI / 2 + 0.35 - sube * 1.25), dist = (Math.abs(Math.cos(an)) > 0.6 ? 25 : 19) + r() * r() * 34, pasa = M.abre + 40 + (i / N) * (M.negro - M.abre - 90) + r() * 20, w = 0.22 + r() * r() * 0.7, az = r(), b = p.length / 3;
        for (let j = 0; j <= NL; j++) { const z = (j / NL) * 2 - 1, gordo = w * (Math.exp(-Math.pow((z + 0.72) / 0.2, 2)) * (1 + 0.5 * Math.sin(j * 2.3 + i)) + 0.16 * (1 - Math.max(0, z)) + 0.03) * Math.min(1, (z + 1) * 9); for (let k = 0; k <= NR; k++) { const a = (k / NR) * Math.PI * 2, e = gordo * (1 + 0.35 * Math.sin((k % NR) * 2.7 + j * 1.3 + i * 5)); p.push(Math.cos(a) * e, Math.sin(a) * e, z); u.push(k / NR, j / NL); H.push(an, dist, pasa, az); } }
        for (let j = 0; j < NL; j++) for (let k = 0; k < NR; k++) { const q = b + j * (NR + 1) + k; ix.push(q, q + 1, q + NR + 2, q, q + NR + 2, q + NR + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 4)); g.setIndex(ix); this.hilos = pon(g, pielHilos()); }
    { const p: number[] = [], H: number[] = [], ix: number[] = [], N = 144; for (let h = 0; h < 6; h++) { const b = p.length / 3, w = 0.1 + r() * 0.28; for (let i = 0; i <= N; i++) for (let k = 0; k < 4; k++) { p.push(k === 0 ? w : k === 2 ? -w : 0, k === 1 ? w : k === 3 ? -w : 0, 0); H.push((i / N) * Math.PI * 2, 3 + (h % 4), h * 1.05, h / 6); } for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const q = b + i * 4 + k, z = b + i * 4 + ((k + 1) % 4); ix.push(q, z, z + 4, q, z + 4, q + 4); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 4)); g.setIndex(ix); this.aro = pon(g, pielAro(), 6); }
  }
  /** `eje`: hacia dónde está el agujero. `p`, `f`, `x`, `y`: la pista en el metro de la nave. */
  mueve(s: number, cam: P3, eje: P3, p: P3, f: P3, x: P3, y: P3) {
    const M = this.M, d = s - M.golpe, en = s > M.abre - 130; this.boveda.visible = en && s < M.luz + 96; this.alba.visible = s > M.luz - 8; this.hilos.visible = this.trozos.visible = s > M.abre - 90 && s < M.negro + 25; this.aro.visible = d > -140 && s < M.negro; if (!en) return;
    // el ángulo con que se ve el anillo: abierto del todo al pasar por la nave, se cierra despacio y acelera; de ahí sale lo que el aro de cerca le lleva ganado, para que los dos sean el mismo
    const R = 26, T = 1.25, D = M.negro - M.golpe, crece = 0.52 + 0.85 * Math.pow(sm(M.abre - 60, M.golpe + 10, s), 1.6), cierra = d < 0 ? 9 : T * (1 - Math.pow(Math.min(1, d / D), 1.45)), th = Math.min(crece, cierra), av = d < 0 ? R / Math.tan(T) + d * 1.2 : R / Math.tan(Math.max(0.02, cierra)), z = sm(M.golpe - 60, M.negro, s);
    uEje.value.copy(eje); const l = Math.max(0, s - M.luz), ab = l > 0 ? 0.02 + 3.4 * Math.pow(Math.min(1, l / 95), 2.1) : -0.5; uC.value = sm(M.abre - 50, M.golpe - 50, s) * (1 - sm(M.negro - 80, M.negro - 15, s));
    // cerrado el anillo, negro; y al abrirse la salida, el cielo doblado vuelve a verse a su alrededor
    uA.value.set(l > 0 ? ab * 0.95 : th, l > 0 ? 0.06 + 1.7 * sm(0, 30, l) : 0.06 + 2.8 * (1 - sm(M.golpe + 130, M.negro, s)), 1 - sm(M.golpe + 40, M.golpe + 170, s), (0.35 + 1.3 * z) * (1 - sm(M.negro - 12, M.negro + 2, s)));
    uB.value.set(ab, l > 0 ? 1 - sm(40, 95, l) : 0, sm(M.golpe - 80, M.golpe + 90, s), s);
    const salto = Math.abs(s - previo) > 20; previo = s; if (!salto) { uP0.value.copy(uP.value); uS0.value.copy(uS.value); }
    uP.value.copy(p); uF.value.copy(f); uX.value.copy(x); uY.value.copy(y); uS.value.set(s, av, R, sm(M.abre - 130, M.abre + 10, s)); if (salto) { uP0.value.copy(uP.value); uS0.value.copy(uS.value); } this.boveda.matrix.makeTranslation(cam.x, cam.y, cam.z); this.boveda.matrixWorldNeedsUpdate = true;
  }
  /** 0 con luz, 1 en el negro entero. */
  negro(s: number) { return sm(this.M.golpe - 20, this.M.negro, s) * (1 - sm(this.M.luz, this.M.luz + 45, s)); }
}
