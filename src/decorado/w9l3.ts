// El Ojo (w9l3): la pared de nubes, el remolino con sus barcos dando vueltas, el petrolero partido en tres y el tubo de la ola que se cierra por detrás.
// Todo es noche y temporal hasta la boca del tubo; el sol sale una sola vez, al romper al ojo: el contraste es la mitad del momento.
// El remolino se talla con la propia pista: baja por donde ella baja y le deja una terraza. El tubo es una manga sobre la curva. Nada cambia el número de luces ni se crea en carrera.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { blancoEspuma, destello, espuma, espumaEn, refleja, rizoEn } from '../render/mar.ts';
import { nubeEn } from '../render/nubes.ts';
import type { Propio, Sitio } from '../render/propio.ts';
import { uBolt, uFogCol, uFogD, uFogSun, uSun } from '../render/environment.ts';
import { fbm, mulberry } from '../render/geo.ts';
import { uOjo, uTemp } from '../render/mundos/temporal.ts';
import { bandadas } from '../render/vivos.ts';
import { box, prep, v3, type Part } from '../render/mega.ts';
import { shared } from '../render/shared.ts';
import type { Level } from '../sim/types.ts';
const { Fn, positionPrevious, abs, atan, attribute, cameraPosition, cos, dot, exp, float, length, max, min, mix, mx_noise_float, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, varying, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number };
const TAU = Math.PI * 2, sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, sec = (lv: Level, n: string) => lv.sections.find((q) => q.name === n)!.s;

// fuera, temporal; en el ojo, sol; dentro del remolino, agua; en el tubo, oro que crece desde el fondo; al salir, mar abierto con luz
export const sitio: Sitio = {
  sin: ['vistas', 'mega', 'siembra'],
  look: {
    weather: 'rain', wet: 0.8, sun: [0.42, 0.5, -0.76], sunCol: 0xa9c6f2, fogH: 0.0008, fogBase: -500, fogD: 0.0022, fog: 0x1b2a36, fogSun: 0x4d6680, sunI: 3, zenith: 0x0a1622,
    acts: [{ at: 0 }, { at: 0.041, fogD: 0.0034, fog: 0x2a3b48 }, { at: 0.077, fogD: 0.0005, fog: 0x22384a, fogSun: 0x86a6c8, sunI: 6, zenith: 0x0a1a30 }, { at: 0.178, fogD: 0.0005, fog: 0x1d3644, fogSun: 0x86a6c8, sunI: 6, zenith: 0x0a1a30 }, { at: 0.351, fogD: 0.0007, fog: 0x12303a, fogSun: 0x5c8494, sunI: 5, zenith: 0x081420 }, { at: 0.425, fogD: 0.001, fog: 0x0b1a22, fogSun: 0x34566a, sunI: 4 }, { at: 0.5305, fogD: 0.0009, fog: 0x0d2029, fogSun: 0x4a7286, sunI: 4 },
      { at: 0.5385, fogD: 0.00016, fog: 0x9cc6e0, fogSun: 0xfff0cc, sunI: 17, sunCol: 0xffecc8, zenith: 0x1263c4, sky: 0.5 }, { at: 1, fogD: 0.00018, fog: 0x9cc4dc, fogSun: 0xffe6b8, sunI: 16, sunCol: 0xffe4b8, zenith: 0x1263c4, sky: 0.5 }],
  },
};

/** Eje del remolino, y radio y altura (sin contar la pista) de su pared: el labio queda alto y la garganta, sin fondo a la vista. */
const CX = 370, CZ = -1670, PERFIL: [number, number][] = [];
const alturaDe = (r: number) => { let i = 0; while (i < PERFIL.length - 2 && PERFIL[i + 1]![0] < r) i++; const [a, h] = PERFIL[i]!, [b, k] = PERFIL[i + 1]!, t = Math.max(0, Math.min(1, (r - a) / (b - a))); return h + (k - h) * t; };
/** Metro de la nave, reloj y abertura del ojo de luz (0 a 1: se encoge si se afloja). */
const uN = shared(0), uT = shared(0), uAbre = shared(1), uBoca = shared(new THREE.Vector3()), uBocaF = shared(new THREE.Vector3(0, 0, 1));
/** De noche a día, al romper al ojo. Rayo del tubo: fuerza, metro y ángulo. Garganta: cuánto se ha cerrado, y de qué metro a qué metro. */
const uDia = shared(0), uRay = shared(new THREE.Vector3()), uCierra = shared(new THREE.Vector4(0, 0, 0, 1e9)), luzN = (): V => mix(vec3(0.2, 0.27, 0.38), vec3(1, 1, 1), uDia).add(vec3(1.1, 1.5, 2.2).mul(uBolt));
const aire = (c: V, k = 0.6): V => { const d = positionWorld.sub(cameraPosition), l = length(d), sn = max(dot(normalize(d), uSun), 0); return mix(c, mix(uFogCol, uFogSun, pow(sn, 5).mul(0.8)), exp(l.mul(uFogD).mul(-k)).oneMinus().mul(0.95)); };
const M = new Map<string, THREE.Material>(), mat = (k: string, f: () => any): any => { let m = M.get(k); if (!m) { m = f() as THREE.Material; m.name = k; (m as any).fog = false; M.set(k, m); } return m; };

const pielAgua = () => mat('remolino', () => {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), W: V = positionWorld, x = W.x.sub(CX), z = W.z.sub(CZ), r = length(TSL.vec2(x, z)).toVar(), dentro = smoothstep(620, 330, r).toVar();
  // el dibujo gira entero, retorcido en espiral: nunca se deshilacha por mucho que dure la partida. En la pared, que cae a plomo, se estira con la hondura
  const vuelta: V = float(900).div(r.add(120)).sub(uT.mul(0.42)).toVar(), cv = cos(vuelta).toVar(), sv = sin(vuelta).toVar(), k = W.y.min(0).mul(-0.8).div(r.max(50)).add(1), p: V = TSL.vec2(x.mul(cv).sub(z.mul(sv)), x.mul(sv).add(z.mul(cv))).mul(k).toVar(), a = atan(z, x).add(vuelta), n: V = normalize(attribute('normal', 'vec3')), cerca = smoothstep(420, 60, length(W.sub(cameraPosition))).toVar();
  const f1: V = rizoEn(W.xz, 160, TSL.vec2(uT.mul(5), uT.mul(3))), f2: V = rizoEn(W.xz, 43, TSL.vec2(uT.mul(-3), uT.mul(5))), d1: V = rizoEn(p, 118).toVar(), d2: V = rizoEn(p, 31).toVar(), d3: V = rizoEn(p, 8.3).toVar(), ip: V = d1.xy.mul(0.6).add(d2.xy.mul(0.5)).add(d3.xy.mul(cerca.mul(0.3))).toVar();
  const inc: V = mix(f1.xy.mul(0.4).add(f2.xy.mul(0.35)), TSL.vec2(ip.x.mul(cv).add(ip.y.mul(sv)), ip.y.mul(cv).sub(ip.x.mul(sv))), dentro).toVar(), alt: V = mix(f1.z, d1.z.mul(0.6).add(d2.z.mul(0.4)), dentro).toVar(), ne: V = normalize(n.sub(vec3(inc.x, 0, inc.y).mul(0.55))).toVar();
  const vista = normalize(cameraPosition.sub(W)).toVar(), fr = refleja(max(dot(ne, vista), 0.02), mix(float(0.16), float(0.08), cerca)), sol = max(dot(ne, uSun), 0), brillo = destello(TSL.reflect(vista.negate(), ne), uSun, mix(float(0.24), float(0.1), cerca), d3.z.mul(0.5).add(mix(f2.z, d2.z, dentro).mul(0.5)));
  const hondo = smoothstep(-20, -420, W.y), agua = mix(mix(vec3(0.006, 0.045, 0.06), vec3(0.03, 0.25, 0.24), sol.mul(0.6).add(alt.mul(alt).mul(0.7)).clamp(0, 1)), vec3(0.002, 0.018, 0.026), hondo);
  const brazos = smoothstep(0.2, 1, sin(a.mul(4).add(d1.z.sub(0.5).mul(3.4)))).mul(dentro); // cuatro brazos de espuma: de lejos, lo que dice «remolino»
  const corro: V = espumaEn(p.add(d2.xy.mul(1.2)).add(d3.xy.mul(cerca.mul(0.5))), 190).z, cubre: V = brazos.mul(0.42).add(smoothstep(0.55, 1, corro).mul(0.26)).add(smoothstep(90, 0, abs(r.sub(410))).mul(0.2)).add(d1.w.mul(0.12)).mul(dentro).mul(hondo.mul(0.55).oneMinus()).min(0.8), e: V = espuma(p, cubre, cerca, 1.4).toVar(), g2 = d2.z.sub(0.5);
  const db: V = W.sub(uBoca).toVar(), ax: V = dot(db, uBocaF).toVar(), pr: V = length(db.sub(uBocaF.mul(ax))).add(g2.mul(5)).div(61).toVar(), dl: V = ax.min(0).div(45), corte = max(TSL.sqrt(pr.mul(pr).add(dl.mul(dl))), ax.div(170)).toVar(), filo = smoothstep(1.35, 1.02, corte);
  const c = mix(agua.add(vec3(0.02, 0.09, 0.085).mul(e.y)), mix(uFogCol, uFogSun, 0.25), fr).add(uFogSun.mul(brillo.mul(0.9))), blanco = blancoEspuma(normalize(ne.add(vec3(e.z, 0, e.w).mul(0.9))), uSun, vec3(0.62, 0.62, 0.55), vec3(0.3, 0.38, 0.41), e.x); m.colorNode = aire(mix(c, blanco, max(e.x.mul(0.94), filo)).mul(luzN()), 0.7); m.opacityNode = TSL.step(1, corte); m.alphaTest = 0.5; return m;
});
const pielNube = () => mat('pared del ojo', () => {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), q: V = positionGeometry, a: V = TSL.uv().x.mul(TAU).add(uT.mul(0.02)), h: V = q.y, r2: V = normalize(TSL.vec2(q.x, q.z)), ca = r2.x, sa = r2.y;
  // columnas de nube con bultos de tres tamaños y sombra propia; las vueltas enteras (3, 8 y 21) cierran sin costura
  const v: V = TSL.uv().x.add(uT.mul(0.0032)), w0: V = nubeEn(TSL.vec2(v.mul(3), h.div(2300))).toVar(), tu: V = w0.zw.sub(0.5).mul(0.16).toVar(), P1: V = TSL.vec2(v.mul(3), h.div(1500).sub(v.mul(2))).add(tu).toVar(), P2: V = TSL.vec2(v.mul(8), h.div(610).sub(v.mul(3))).add(tu).toVar(), sube = TSL.vec2(0.012, 0.05);
  const b0: V = nubeEn(P1).x.toVar(), b1: V = nubeEn(P2).x.toVar(), b2: V = nubeEn(TSL.vec2(v.mul(21), h.div(240).sub(v.mul(5))).add(tu.mul(2))).y.toVar(), b: V = b0.mul(0.46).add(b1.mul(0.31)).add(b2.mul(0.23)).sub(0.5).toVar(), alto = smoothstep(-40, 900, h);
  const propia: V = b0.sub(nubeEn(P1.add(sube)).x).mul(0.55).add(b1.sub(nubeEn(P2.add(sube)).x).mul(0.2)).add(b.mul(0.5)).add(0.4).clamp(0, 1).toVar();
  // el sol da de lleno en la pared de enfrente; la de su lado queda en sombra
  const luz = smoothstep(-0.7, 0.9, dot(vec3(ca, 0, sa), vec3(uSun.x, 0, uSun.z)).negate()).mul(0.75).add(0.25), c = mix(vec3(0.06, 0.1, 0.135), mix(vec3(0.42, 0.5, 0.56), vec3(1.3, 1.14, 0.92), luz), propia.mul(0.72).add(alto.mul(0.36)).clamp(0, 1));
  const rayo = pow(max(sin(uT.mul(1.7)).mul(sin(uT.mul(4.3))), 0), 14).mul(smoothstep(0.75, 1, cos(a.sub(uT.mul(0.02)).sub(TSL.floor(uT.mul(0.27)).mul(2.1))))).mul(smoothstep(500, 60, h));
  const den = smoothstep(520, 720, uN), t = c.mul(vec3(0.2, 0.27, 0.38).add(vec3(0.5, 0.7, 1).mul(uBolt))).add(vec3(1.6, 2, 2.6).mul(rayo)); m.colorNode = mix(aire(t.mul(0.28), 1.1), aire(t, 0.35), den); // desde fuera, un bulto oscuro que se funde con la lluvia
  m.opacityNode = smoothstep(1180, 760, h.add(b.mul(420))).mul(smoothstep(1235, 1080, h)); return m;
});
const pielTubo = () => mat('tubo de la ola', () => {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), c0: V = attribute('aC', 'vec3'), d: V = attribute('aD', 'vec3'), q: V = attribute('aQ', 'vec4'), U0: V = attribute('aU', 'vec3'); // metro, ángulo, radio, lo cerca que está la salida
  const e = q.x.sub(uN), cierra = smoothstep(-34, -190, e), lat = mx_noise_float(vec3(q.x.mul(0.02), cos(q.y).mul(1.4), sin(q.y).mul(1.4).add(uT.mul(0.5)))), R = q.z.mul(cierra.mul(0.72).oneMinus()).add(lat.mul(3.2).mul(smoothstep(-0.2, 0.7, d.y)));
  // la garganta: el agua que venía detrás alcanza la nave, baja el techo y arrima las paredes a 20 m; por delante se abre otra vez hacia la luz
  const borde = lat.mul(26).add(sin(q.y.mul(3).add(1)).mul(12)), ap = smoothstep(uCierra.z.add(34), uCierra.z.sub(34), q.x.add(borde)).mul(smoothstep(uCierra.w, uCierra.w.sub(75), q.x)).mul(uCierra.x), late = sin(q.x.mul(0.075).sub(uT.mul(7)).add(q.y.mul(2))).mul(1.5).add(lat.mul(1.8)), Rc = mix(R, float(21.5).add(late), ap.mul(cierra.mul(0.6).oneMinus())), centro: V = c0.sub(U0.mul(ap)), onda = sin(q.x.mul(0.03).sub(uT.mul(6)).add(q.y)).mul(uCierra.y).mul(4).mul(smoothstep(-0.3, 0.4, d.y));
  m.positionNode = Fn((_: any, b: any) => { const p = centro.add(d.mul(Rc.sub(onda.abs()))).toVar(); if (b.needsPreviousData?.()) positionPrevious.assign(p); return p; })(); // sin esto, el desenfoque cree que la pared entera se mueve
  const s: V = varying(q.x), a: V = varying(q.y), sal: V = varying(q.w), arriba: V = varying(d.y), ce: V = varying(cierra), vap: V = varying(ap), vr: V = varying(Rc), giro = a.sub(s.mul(0.011)).sub(uT.mul(0.9)), corre = s.add(uT.mul(46));
  const gv = giro.div(TAU), t1: V = espumaEn(TSL.vec2(gv.mul(3), corre), 1, 170).toVar(), t2: V = espumaEn(TSL.vec2(gv.mul(8), corre), 1, 62).toVar(), t3: V = espumaEn(TSL.vec2(gv.mul(23), corre), 1, 21).toVar(), z1: V = rizoEn(TSL.vec2(gv.mul(4), corre.div(140)), 1).toVar(), z2: V = rizoEn(TSL.vec2(gv.mul(11), corre.div(44)), 1).toVar(), g1 = z1.z.sub(0.5).mul(2);
  const red = t1.z.mul(0.46).add(t2.z.mul(0.34)).add(t3.z.mul(0.2)), hay = smoothstep(0.4, 1, t1.w).mul(0.24).add(0.08), vetas = smoothstep(0.7, 1.02, red.add(hay)), caust = pow(z1.z.mul(0.4).add(z2.z.mul(0.6)), 4).mul(1.6), techo = smoothstep(-0.5, 0.95, arriba), luz = sal.pow(3).mul(1.2).add(0.34);
  // el rayo, desde fuera: enciende el agua por detrás y deja en negro los barcos que lleva dentro
  const cel = s.div(150), id = TSL.floor(cel).toVar(), h1 = TSL.fract(sin(id.mul(12.99)).mul(437.5)).toVar(), lx = cel.sub(id).sub(0.5).mul(150).toVar(), aa = a.sub(h1.mul(TAU)).sub(uT.mul(h1.mul(0.25).add(0.18))).toVar(), ly = atan(sin(aa), cos(aa)).mul(vr).add(g1.mul(1.2)).toVar(), caja = (x0: V, x1: V, y0: V, y1: V, f: number) => smoothstep(x0, x0.add(f), lx).mul(smoothstep(x1, x1.sub(f), lx)).mul(smoothstep(y0, y0.add(f), ly)).mul(smoothstep(y1, y1.sub(f), ly)), F = (x: number) => float(x).toVar();
  const barco = max(max(caja(ly.mul(-0.9).sub(23), ly.mul(1.5).add(24), F(-6), F(5), 1.6), caja(F(5), F(16), F(3), F(12), 1.4)), max(caja(F(-7), F(-4.6), F(3), F(27), 0.8), caja(F(-15), F(3), F(19), F(21), 0.8))).toVar();
  const ds = s.sub(uRay.y), foco = exp(ds.mul(ds).div(-34000)).mul(cos(a.sub(uRay.z)).mul(0.5).add(0.5).pow(2).mul(0.85).add(0.15)).mul(uRay.x).toVar(), fino = z1.z.mul(0.5).add(z2.z.mul(0.5)).pow(1.6).mul(1.5).add(0.16);
  const honda = vec3(0.002, 0.009, 0.013), media = vec3(0.022, 0.095, 0.115), dia = vec3(0.5, 0.86, 0.95).mul(sal.pow(6)).mul(techo.mul(0.5).add(0.35)).mul(z2.z.mul(0.8).add(0.4));
  const c = mix(honda, media, techo.mul(0.55).add(g1.mul(0.42)).add(0.12).clamp(0, 1)).mul(luz.add(0.35)).mul(vap.mul(red.mul(1.5).add(0.1).oneMinus().clamp(0, 1)).mul(0.8).oneMinus()).add(dia).add(vec3(0.16, 0.4, 0.42).mul(caust.mul(techo).mul(luz).mul(0.4))).mul(barco.mul(0.55).oneMinus()).add(vec3(0.7, 1.25, 1.85).mul(foco).mul(fino).mul(barco.mul(0.96).oneMinus()));
  const labio = vap.mul(vap.oneMinus()).mul(4), blanca = max(max(vetas.mul(0.6), ce), smoothstep(0.35, 0.95, labio.mul(red.mul(0.9).add(0.4)))), luzE = t2.x.sub(0.5).add(t3.x.sub(0.5)).mul(0.9).add(red.mul(0.6)).add(0.5);
  const lejos = exp(length(positionWorld.sub(cameraPosition)).mul(-0.0011)).oneMinus();
  m.colorNode = mix(mix(c, vec3(0.3, 0.42, 0.47).mul(luz.add(0.2)).add(vec3(0.5, 0.7, 0.9).mul(foco.mul(0.6))).add(dia.mul(0.7)).mul(luzE), blanca.mul(0.85)), mix(vec3(0.012, 0.042, 0.055), vec3(0.42, 0.66, 0.74), sal.pow(9)), lejos.mul(vap.mul(0.55).oneMinus())).mul(mix(float(1), smoothstep(-0.75, 0.75, arriba).mul(0.85).add(0.2).mul(sin(s.mul(0.075).sub(uT.mul(7)).add(a.mul(2))).mul(0.32).add(0.85)).mul(g1.mul(0.35).add(1)), vap)); return m;
});
/** La luz del final: un disco de sol con el borde de espuma, que se cierra si se va despacio. */
const pielOjo = () => mat('ojo de luz', () => {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), p: V = positionGeometry, r = length(p.xy), a = atan(p.y, p.x), n = mx_noise_float(vec3(cos(a.add(uT)).mul(3), sin(a.add(uT)).mul(3), r.mul(3).sub(uT.mul(2)))), ab = uAbre.mul(0.62).add(0.2);
  const anillo = smoothstep(ab, ab.add(0.16), r.add(n.mul(0.07))), lejos = smoothstep(60, 420, length(positionWorld.sub(cameraPosition)));
  m.colorNode = mix(vec3(5.2, 5.3, 4.9), vec3(0.4, 0.66, 0.76).mul(n.mul(0.5).add(0.9)), anillo); m.opacityNode = mix(lejos.mul(0.9), float(1), anillo).mul(smoothstep(8, 60, length(positionWorld.sub(cameraPosition)))); return m;
});

/** El anfiteatro del ojo: gradas de cúmulo de verdad, con bulto, sombra al pie de cada una y el canto de plata donde les da el sol por detrás. */
const pielGradas = () => mat('gradas de nube', () => {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), g: V = attribute('aG', 'vec3'), N: V = normalize(attribute('normal', 'vec3')), v: V = TSL.uv().x.add(uT.mul(0.0011)), h: V = positionGeometry.y;
  const n1: V = nubeEn(TSL.vec2(v.mul(15), h.div(1700))).toVar(), tu = n1.zw.sub(0.5).mul(0.14), P2: V = TSL.vec2(v.mul(43), h.div(600)).add(tu).toVar(), P3: V = TSL.vec2(v.mul(131), h.div(200)).add(tu.mul(2)).toVar(), sube = TSL.vec2(0.02, 0.06), b2: V = nubeEn(P2).x.toVar(), b3: V = nubeEn(P3).y.toVar(), b = n1.x.mul(0.4).add(b2.mul(0.36)).add(b3.mul(0.24)).toVar();
  const rel = b2.sub(nubeEn(P2.add(sube)).x).mul(0.28).add(b3.sub(nubeEn(P3.add(sube)).y).mul(0.12)), vista = normalize(positionWorld.sub(cameraPosition)), contra = pow(max(dot(vista, uSun), 0), 3).toVar(), luz = dot(N, uSun).mul(0.26).add(0.34).add(rel).add(g.z.mul(0.5)).add(b.sub(0.5).mul(0.16)).clamp(0, 1).toVar(), pie = smoothstep(0, 0.5, g.x.add(b.sub(0.5).mul(0.5))).toVar();
  const c = mix(vec3(0.2, 0.32, 0.5), vec3(1.12, 1.04, 0.94), smoothstep(0.05, 0.95, luz)).add(vec3(0.75, 0.62, 0.42).mul(contra).mul(smoothstep(0, 1, g.x)).mul(0.6)), bruma = smoothstep(330, -20, h).mul(0.6);
  m.colorNode = mix(aire(c, 0.5), mix(uFogCol, uFogSun, contra).mul(0.95), max(bruma, pie.oneMinus().mul(0.8))); m.opacityNode = smoothstep(1, 0.72, g.y.add(b.oneMinus().mul(0.3))).mul(uDia); return m;
});
/** Espuma con cuerpo: el borde de la boca y lo que revienta al salir. */
const pielEspuma = () => mat('espuma con cuerpo', () => {
  const m = new THREE.MeshBasicNodeMaterial(), W: V = positionWorld, N: V = normalize(TSL.normalWorld), t1: V = espumaEn(W.xz.add(W.y.mul(0.7)).add(uT.mul(9)), 31).toVar(), t2: V = espumaEn(W.xy.add(W.z), 9).toVar(), v = normalize(cameraPosition.sub(W)), fr = pow(max(dot(N, v), 0).oneMinus(), 3), k = smoothstep(0.34, 0.74, t1.z.mul(0.6).add(t2.z.mul(0.5)));
  const agua = mix(vec3(0.01, 0.06, 0.07), vec3(0.1, 0.42, 0.44), max(dot(v.negate(), uSun), 0).mul(0.8).add(N.y.mul(0.25))), bl = vec3(0.6, 0.72, 0.78).mul(N.y.mul(0.4).add(0.6)).add(vec3(0.75, 0.66, 0.5).mul(max(dot(N, uSun), 0))); m.colorNode = aire(mix(agua, bl, max(k, fr.mul(0.7))).mul(luzN()), 0.6); return m;
});

const monta: Propio = (t, q) => {
  const lv = t.lv, cu = (t.env as any).cu, R = mulberry(932), o = new Float64Array(12), geos: THREE.BufferGeometry[] = [];
  const LABIO = sec(lv, 'El labio'), VUELTA = sec(lv, 'Primera vuelta'), PECIO = sec(lv, 'El pecio'), GARG = sec(lv, 'La garganta'), OJO = sec(lv, 'El ojo'), DUELO = sec(lv, 'Capitán Resaca'), FIN = OJO + 190, BOCA = GARG + 60, GOLPE = FIN - 300;
  const suelo = (s: number) => { let y = 0, d = 1e9; for (const b of lv.blocks) if (b.role === 'floor') { const k = s < b.s0 ? b.s0 - s : s > b.s1 ? s - b.s1 : 0; if (k < d || k === d && b.y0 < y) { d = k; y = Math.min(b.y0, b.y1); } } return y; };
  const en = (s: number, x = 0, y = 0) => { cu.at(s, x, suelo(s) + y, o, true); return v3(o[0], o[1], o[2]); };
  const pon = (g: THREE.BufferGeometry, m: THREE.Material, n: string, s0: number, s1: number, orden = 0) => { const k = new THREE.Mesh(g, m); k.name = n; k.frustumCulled = false; k.castShadow = k.receiveShadow = false; k.renderOrder = orden; k.userData.mar = true; t.root.add(k); t.vis.push({ m: k, s0, s1 }); geos.push(g); return k; };

  // el perfil sale de la propia pista: 9 m por debajo de ella en cada radio, siempre bajando hacia dentro
  PERFIL.length = 0; { const v: [number, number][] = []; for (let s = VUELTA; s < BOCA; s += 60) { const p = en(s); v.push([Math.hypot(p.x - CX, p.z - CZ), p.y - 9]); } v.sort((a, b) => a[0] - b[0]); let y = 1e9; for (let i = v.length - 1; i >= 0; i--) { y = Math.min(y, v[i]![1]); v[i]![1] = y; } const [r, h] = v[0]!; PERFIL.push([60, h - 480], [r - 75, h - 240], [r - 25, h - 52], ...v, [v.at(-1)![0] + 40, 0], [460, 9], [560, 3], [700, -3], [3400, -3]); }
  const ejes = new Map<number, { p: P3; r: number; F: P3; X: P3; Y: P3; U: P3 }>(), eje = (s: number) => { const ya = ejes.get(s); if (ya) return ya; const k = sm(BOCA + 380, BOCA + 40, s), r = 36 + 24 * k + 22 * sm(OJO - 60, FIN, s), p = en(s, 0, r - 8 - 8 * k), U = v3(o[6], o[7], o[8]).multiplyScalar(r - 8 - 8 * k - 10.5), F = v3(o[9], o[10], o[11]), X = v3(-F.z, 0, F.x).normalize(), Y = v3().crossVectors(X, F).normalize(); const q0 = { p, r, F, X, Y, U }; ejes.set(s, q0); return q0; };
  // --- el remolino: una rejilla de anillos, tallada bajo la pista
  { const NA = 240, rs: number[] = []; for (let r = 60; r < 430; r += 5) rs.push(r); for (let r = 430; r < 3400; r *= 1.13) rs.push(r); rs.push(3400);
    const P = new Float32Array(rs.length * (NA + 1) * 3), I: number[] = [], pista: { p: P3; r: P3 }[] = []; for (let s = LABIO - 260; s < BOCA + 10; s += 5) pista.push({ p: en(s), r: v3(o[3], o[4], o[5]) }); { const q0 = eje(BOCA); uBoca.value.copy(q0.p); uBocaF.value.copy(q0.F); }
    rs.forEach((r, i) => { for (let j = 0; j <= NA; j++) { const a = (j / NA) * TAU, x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r, k = i * (NA + 1) + j; let y = alturaDe(r) + (r < 700 ? fbm(Math.cos(a) * 3, Math.sin(a) * 3, r * 0.02, 3) * 9 : 0);
      if (r < 700) for (const c of pista) { const dx = x - c.p.x, dz = z - c.p.z, d = Math.hypot(dx, dz); if (d > 60) continue; const l = Math.max(-18, Math.min(18, dx * c.r.x + dz * c.r.z)); y = Math.min(y, c.p.y + l * c.r.y - 5 + Math.max(0, d - 21) * 2.6); }
      P.set([x, y, z], k * 3); } });
    for (let i = 0; i < rs.length - 1; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); { const n = g.attributes.normal!; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
    pon(g, pielAgua(), 'remolino', 1590, BOCA + 60); }

  // --- la pared de nubes: un estadio de un kilómetro. Tras el tubo, la misma, mayor, alrededor del duelo
  const nube = (() => { const L: THREE.Vector2[] = []; for (let i = 0; i <= 14; i++) { const h = (i / 14) * 1300 - 60; L.push(new THREE.Vector2(1000 + Math.pow(Math.max(0, h) / 1300, 1.6) * 620, h)); } return pon(new THREE.LatheGeometry(L, 72), pielNube(), 'pared del ojo', 0, GARG + 220, -3); })();
  const centro = en((DUELO + lv.length) / 2);

  // --- lo que gira en el remolino: pesqueros con el farol encendido, contenedores y mástiles. Dicen cuánto mide
  const giran: { g: THREE.Group; w: number }[] = [];
  { const casco: Pieza[] = [], add = (g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 6) => casco.push({ slot, g: prep(g, R()), tint, tile });
    add(box(5, 3, 17, v3(0, 1, 0)), 'metal_painted', 0xb8402c); add(box(3.6, 3.4, 5, v3(0, 4, 3)), 'metal_painted', 0xe8e4d8); add(box(0.4, 11, 0.4, v3(0, 7, -2)), 'rust', 0xc0a080); add(box(1.3, 1.3, 1.3, v3(0, 13, -2)), 'fuego'); const caja: Pieza[] = [{ slot: 'metal_painted', g: prep(box(6, 6, 15, v3()), R()), tint: 0x3a86a0, tile: 6 }];
    [[395, 0.075, 7], [300, 0.11, 6], [225, 0.15, 6], [150, 0.24, 5]].forEach(([r, w, n], i) => { const g = new THREE.Group(); g.position.set(CX, 0, CZ); for (let k = 0; k < n!; k++) { const a = (k / n!) * TAU + R() * 0.5, rr = r! + (R() - 0.5) * 26, b = (k + i) % 3 !== 0, P0 = b ? casco : caja, m = new THREE.Matrix4().compose(v3(Math.cos(a) * rr, alturaDe(rr) + 1, Math.sin(a) * rr), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, -a + Math.PI, 0.5 + (R() - 0.5) * 0.4, 'YXZ')), v3(1, 1, 1).multiplyScalar(b ? 1.5 : 1.3)); const h = t.gigante(P0.map((p) => ({ ...p, g: p.g.clone() })), m, { poda: false, sombra: false }); if (h) { h.userData.mar = true; h.removeFromParent(); g.add(h); } } g.userData.mar = true; t.root.add(g); t.vis.push({ m: g, s0: 1590, s1: BOCA + 40 }); giran.push({ g, w: w! }); }); }

  // --- el petrolero, partido en tres: costillas, forro y vigas del techo. La pista lo cruza por dentro
  for (let i = 0; i < 3; i++) { const L: Pieza[] = [], add = (g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 10, panel = 0) => L.push({ slot, g: prep(g, R()), tint, tile, panel }), W = 27, H = 27, Z = 84;
    for (const d of [-1, 1]) { add(box(1, H + 12, Z, v3(d * W, H / 2 - 6, 0)), 'rust', 0xb07058, 14, 9); add(box(1.4, 5, Z, v3(d * W, H + 1, 0)), 'metal_painted', 0xa8321f, 10); add(box(0.8, 1, Z, v3(d * (W - 1), 15, 0)), 'fuego'); }
    for (let z = -Z / 2 + 4; z <= Z / 2 - 4; z += 12.6) { for (const d of [-1, 1]) add(box(3.4, H + 12, 1.3, v3(d * (W - 2), H / 2 - 6, z)), 'steel', 0x8c8078, 8); const roto = R() < 0.3; add(box(roto ? W * 0.9 : W * 2, 2.2, 1.6, v3(roto ? -W * 0.55 : 0, H + 2, z)), 'steel', 0x8c8078, 8); }
    add(box(W * 1.1, 1, Z * 0.7, v3(-W * 0.45, H + 4, 3)), 'rust', 0x9a5a44, 14, 9); if (i === 0) { add(box(W * 2 + 8, 9, 5, v3(0, H + 6, Z / 2)), 'metal_painted', 0xc23a24, 12); for (const d of [-1, 1]) add(box(5, H + 20, 5, v3(d * (W + 1.5), H / 2 - 3, Z / 2)), 'metal_painted', 0xc23a24, 12); } if (i === 2) { add(box(22, 26, 16, v3(-W - 6, H + 14, 0)), 'metal_painted', 0xd8d2c4, 9, 5); for (const y of [8, 15, 22]) add(box(22.6, 1.6, 12, v3(-W - 6, H + y, 0)), 'fuego'); }
    const s = PECIO + 120 + 46 + i * 93; en(s); const F = v3(o[9], o[10], o[11]), U = v3(o[6], o[7], o[8]), D = v3(o[3], o[4], o[5]), p = en(s), m = new THREE.Matrix4().makeBasis(D, U, F.negate()).setPosition(p.x, p.y, p.z), h = t.gigante(L, m, { poda: false, sombra: false }); if (h) { h.userData.mar = true; h.name = 'petrolero'; t.vis.push({ m: h, s0: 1590, s1: s + 420 }); } }

  // --- el tubo: de la garganta a la luz. El eje sube con el peralte, así que la pista siempre va pegada a la pared
  { const NA = 56, PASO = 7, N = Math.ceil((FIN - BOCA) / PASO), C: number[] = [], D: number[] = [], Q: number[] = [], UU: number[] = [], I: number[] = [];
    for (let i = 0; i <= N; i++) { const s = BOCA + i * PASO, { p, r, X, Y, U } = eje(s); for (let j = 0; j <= NA; j++) { const a = (j / NA) * TAU, x = Math.cos(a), y = Math.sin(a); C.push(p.x, p.y, p.z); D.push(X.x * x + Y.x * y, X.y * x + Y.y * y, X.z * x + Y.z * y); Q.push(s, a, r, i / N); UU.push(U.x, U.y, U.z); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 4)); g.setAttribute('aU', new THREE.Float32BufferAttribute(UU, 3)); g.setIndex(I); pon(g, pielTubo(), 'tubo de la ola', BOCA + 180, FIN + 260);
    const p = en(FIN, 0, 48), F = v3(o[9], 0, o[11]).normalize(), ojo = pon(new THREE.RingGeometry(0.001, 1, 64, 24), pielOjo(), 'ojo de luz', BOCA + 300, FIN + 20, 4); ojo.position.copy(p); ojo.lookAt(p.clone().sub(F)); ojo.scale.setScalar(64); }

  // el borde de la boca: un rodillo de espuma con bultos, que tapa el corte del remolino con el tubo
  { const { p, r, X, Y, F } = eje(BOCA), g = new THREE.TorusGeometry(r + 1.5, 7.5, 22, 220), P = g.attributes.position!, n = g.attributes.normal!; for (let i = 0; i < P.count; i++) { const x0 = P.getX(i), y0 = P.getY(i), z0 = P.getZ(i), z = Math.max(-3.5, Math.min(10, 1 + fbm(x0 * 0.045, y0 * 0.045, z0 * 0.07, 2) * 16 + (Math.abs(fbm(x0 * 0.16, y0 * 0.16, z0 * 0.2, 2)) - 0.12) * 5)); P.setXYZ(i, P.getX(i) + n.getX(i) * z, P.getY(i) + n.getY(i) * z, P.getZ(i) + n.getZ(i) * z); } g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, F.clone().negate()).setPosition(p)); g.computeVertexNormals(); pon(g, pielEspuma(), 'borde de la boca', BOCA + 180, BOCA + 40); }

  // las gradas de nube alrededor del ojo: de 2,9 a 6,6 km, cinco pisos
  const gradas = (() => { const NA = 440, NF = 16, bola = (x: number, y: number, z: number) => Math.min(1, Math.abs(fbm(x, y, z, 1)) * 4.2), T0 = [[2900, -60], [3450, 520], [4150, 1080], [4950, 1750], [5750, 2500], [6300, 3300]] as const, P: number[] = [], G: number[] = [], UV: number[] = [], I: number[] = []; let f = 0;
    for (let k = 0; k < 5; k++) for (let i = 0; i <= NF; i++, f++) { const u = i / NF, [ra, ha] = T0[k]!, [rb, hb] = T0[k + 1]!; for (let j = 0; j <= NA; j++) { const a = (j / NA) * TAU, ca = Math.cos(a), sa = Math.sin(a), bu = fbm(ca * 7 + k * 5, sa * 7, u * 1.6 + k, 4) - 0.45, al = fbm(ca * 4 + k * 9, sa * 4, 3.3, 3) - 0.45, panza = Math.sin(Math.min(1, u * 1.18) * Math.PI) * 70, pu = bola(ca * 13 + k * 3, sa * 13, u * 2.2 + k * 2) * 0.65 + bola(ca * 31 + k, sa * 31, u * 5 + k * 4) * 0.35; const rr = ra + (rb - ra) * Math.pow(u, 3.2) - panza - bu * 620 - pu * 190, h = ha + (hb - ha) * Math.sin(u * 1.5708) * (1 + al * 0.9) + al * 260 * u + pu * 70 * u; P.push(ca * rr, i || k ? h : -80, sa * rr); G.push(u, (k + u) / 5, pu); UV.push(j / NA, u); } }
    for (let i = 0; i < f - 1; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aG', new THREE.Float32BufferAttribute(G, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); { const n = g.attributes.normal!; for (let i = 0; i < f; i++) { const a = i * (NA + 1), b = a + NA, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } for (let i = 0; i < n.count; i++) if (n.getX(i) * P[i * 3]! + n.getZ(i) * P[i * 3 + 2]! > 0 && n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
    return pon(g, pielGradas(), 'gradas de nube', FIN - 330, lv.length + 900, -3); })();
  bandadas(t, [[FIN + 330, 34, 26, 40], [FIN + 620, -70, 34, 60], [FIN + 1050, 90, 46, 70]]);

  // lo que lleva la garganta pegado a las paredes (tablas, bidones, cajas) y el agua que revienta con la nave al salir
  const suelto = (g: THREE.BufferGeometry, m: THREE.Material, n: number, nombre: string) => { const k = new THREE.InstancedMesh(g, m, n); k.name = nombre; k.frustumCulled = false; k.castShadow = k.receiveShadow = false; k.userData.mar = true; k.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) k.setMatrixAt(i, NADA); t.root.add(k); geos.push(g); return k; }, NADA = new THREE.Matrix4().makeScale(0, 0, 0);
  const madera = mat('restos de la garganta', () => { const m = new THREE.MeshBasicNodeMaterial(), N: V = normalize(TSL.normalWorld); const veta = mx_noise_float(positionGeometry.mul(vec3(9, 9, 0.8))).mul(0.5).add(0.6); m.colorNode = aire(vec3(0.045, 0.03, 0.02).add(vec3(0.2, 0.17, 0.14).mul(max(N.y, 0))).mul(veta).add(vec3(0.5, 0.75, 1).mul(uRay.x.mul(0.35))), 0.7); return m; });
  const NR = 90, TABLA = (() => { const L = [box(0.5, 0.12, 5, v3(-0.55, 0, 0.3)), box(0.5, 0.12, 3.4, v3(0, 0.02, -0.5)), box(0.5, 0.12, 4.4, v3(0.56, 0, 0.7)), box(1.9, 0.2, 0.3, v3(0, 0.14, -1.3)), box(1.7, 0.2, 0.3, v3(0, 0.14, 1.2))].map((g) => g.index ? g.toNonIndexed() : g), n = L.reduce((a, g) => a + g.attributes.position!.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3); let i = 0; for (const g of L) { P.set(g.attributes.position!.array, i); N.set(g.attributes.normal!.array, i); i += g.attributes.position!.count * 3; g.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g; })(), restos = suelto(TABLA, madera, NR, 'restos de la garganta'), rs = Array.from({ length: NR }, (_, i) => ({ a: -0.35 + R() * 3.85, d: R() * 260, v: 0.12 + R() * 0.3, r: 14.5 + R() * 3.5, g: R() * 6, e: v3(1, 1, 1).multiplyScalar(0.45 + R() * R() * 1.1) }));
  const NG = 140, gota = (() => { const g = new THREE.IcosahedronGeometry(1, 3), P = g.attributes.position!; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 0.72 + fbm(x * 1.7, y * 1.7, z * 1.7, 3) * 0.75; P.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; })(), gotas = suelto(gota, pielEspuma(), NG, 'agua que revienta'), gs = Array.from({ length: NG }, () => ({ a: R() * TAU, d: 20 + R() * 130, r: 20 + R() * 9, v: 20 + R() * 46, e: 0.14 + R() * R() * 0.9, g: R() * 6 }));
  const EJ = Array.from({ length: Math.ceil((FIN + 10 - (GOLPE - 320)) / 5) }, (_, i) => eje(GOLPE - 320 + i * 5)), ejeEn = (s: number) => EJ[Math.max(0, Math.min(EJ.length - 1, Math.round((s - GOLPE + 320) / 5)))]!, m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), p3 = v3(), fuera3 = v3(), sal0 = eje(FIN);
  q.remate({ at: GOLPE, dentro: 300, aviso: 330, voz: 'agua', cristal: 'agua', cuanto: 0.8, tinte: [0.62, 0.82, 1], dentroLuz: 0.8, luz: 0.6, foto: 0.62 });

  // cinco pecios en la pared de la ola: cruzan el techo de lado a lado justo cuando la nave les pasa por debajo, con el farol encendido
  const cruzan: { g: THREE.Group; s: number; q: THREE.Quaternion; F: P3; d: number }[] = [];
  [[0.2, 1.25], [0.36, 2.05], [0.52, 1.0], [0.67, 1.8], [0.82, 1.35]].forEach(([f], i) => { const a = Math.PI / 2, s = BOCA + (OJO - BOCA) * f!, { p, r, F, X, Y } = eje(s), n = X.clone().multiplyScalar(Math.cos(a!)).addScaledVector(Y, Math.sin(a!)), L: Pieza[] = [], add = (g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 6) => L.push({ slot, g: prep(g, R()), tint, tile });
    add(box(6, 4, 20, v3(0, 0, 0)), 'rust', [0x9a4a30, 0x5c6a62, 0x3a5a6a][i % 3]!, 8); add(box(6.6, 0.8, 20.6, v3(0, 2.2, 0)), 'metal_painted', 0xb8a888); add(box(4.4, 4.4, 6, v3(0, 4.6, 5)), 'metal_painted', 0xc8c0a8); add(box(4.6, 1.1, 6.2, v3(0, 5.4, 5)), 'fuego'); add(box(0.5, 9, 0.5, v3(0, 6, -3)), 'steel', 0x8c8078); add(box(5, 0.4, 0.4, v3(0, 9, -3)), 'steel', 0x8c8078);
    const y = n.clone().negate(), z = F.clone().multiplyScalar(i % 2 ? 0.75 : -0.75).addScaledVector(X, 0.66).normalize(), x = v3().crossVectors(y, z).normalize(); add(box(1.8, 1.8, 1.8, v3(0, 10.4, -3)), 'fuego'); for (const d of [-1, 1]) add(box(0.3, 0.5, 19, v3(d * 3.3, 2.9, 0)), 'fuego'); const M = new THREE.Matrix4().makeBasis(x, y, z).scale(v3(1.25, 1.25, 1.25)).setPosition(n.x * (r - 5), n.y * (r - 5), n.z * (r - 5)), h = t.gigante(L, M, { poda: false, sombra: false }); if (h) { h.userData.mar = true; h.name = 'pecio del tubo'; const g = new THREE.Group(); g.position.copy(p); h.removeFromParent(); g.add(h); g.userData.mar = true; t.root.add(g); t.vis.push({ m: g, s0: BOCA - 160, s1: s + 30 }); cruzan.push({ g, s, q: new THREE.Quaternion(), F, d: i % 2 ? 1 : -1 }); } });

  // --- el mar del juego es un plano que sigue a la nave: dentro del ojo y del remolino estorba
  let mar: THREE.Object3D | undefined, abre = 1, antes = -1; const golpes: [number, string, number][] = [[LABIO + 30, 'collapse', 0.5], [PECIO + 125, 'collapse', 0.35], [BOCA, 'collapse', 0.9]], RAYOS = [40, 210, 400, 590, 760, 920, 1070, 1200, 1310, 1390, 1450, 1500, 1545, 1590, 1640, 1690, 1735].map((d) => BOCA + d); let luz = 0, reloj = 0, nR = 0; const env = t.env as any;
  return {
    mueve: (s, seg, cam) => {
      if (!mar) { let r: THREE.Object3D = t.root; while (r.parent) r = r.parent; mar = r.getObjectByName('marejada'); }
      if (antes >= 0 && s > antes && s - antes < 20) for (const [m, son, k] of golpes) if (antes < m && s >= m) { q.suena(son, 0, 20); q.tiembla(k); } 
      { const dt = Math.max(0, Math.min(0.1, seg - reloj)); reloj = seg; for (const m of RAYOS) if (antes >= 0 && antes < m && s >= m && s - antes < 20) { luz = 1; nR = RAYOS.indexOf(m); q.suena('thunder', nR % 2 ? 0.7 : -0.7, 200); } luz = Math.max(0, luz - dt * 1.35); uRay.value.set(luz * (Math.sin(luz * 44) > -0.4 ? 1.25 : 0.35), s + 130 + (nR % 3) * 45, 0.5 + ((nR * 1.3) % 2.2)); }
      const dia = sm(FIN - 230, FIN - 160, s), cie = sm(GOLPE - 330, GOLPE + 5, s); uDia.value = dia; uCierra.value.set(s > GOLPE - 330 ? 1 : 0, sm(GOLPE - 330, GOLPE - 60, s) * (1 - sm(GOLPE - 20, GOLPE + 40, s)), s < GOLPE ? s - 130 + cie * 170 : s + 40 + (s - GOLPE) * 2.2, FIN - 4);
      uTemp.value = s < 700 ? 0.75 : s < BOCA ? 0.3 : 0; uOjo.value = s > 640 && s < BOCA ? 1 : 0; env.lluvia = s < 700 ? 1 : s < LABIO ? 0.12 : s < BOCA ? 0.6 : 0; env.rayos = s < 700 ? 1.6 : s < LABIO ? 0 : s < BOCA ? 1.3 : 0;
      gradas.position.set(centro.x * 0.45 + cam.x * 0.55, centro.y, centro.z * 0.45 + cam.z * 0.55);
      for (const c of cruzan) { const k = Math.max(0, Math.min(1, (s - c.s + 420) / 460)); c.g.quaternion.setFromAxisAngle(c.F, (k - 0.72) * 2.5 * c.d); }
      restos.visible = s > GOLPE - 60 && s < FIN; if (restos.visible) { const k = sm(GOLPE - 60, GOLPE + 30, s); rs.forEach((w, i) => { const u = s - 15 + ((((w.d - (s - GOLPE) * w.v) % 260) + 260) % 260), E = ejeEn(u); if (u > FIN - 60 || k <= 0) { restos.setMatrixAt(i, NADA); return; } const a = w.a + seg * 0.55, y = Math.sin(a); if (y < -0.35) { restos.setMatrixAt(i, NADA); return; } const rr = w.r + (1 - k) * 14; p3.copy(E.p).sub(E.U).addScaledVector(E.X, Math.cos(a) * rr).addScaledVector(E.Y, y * rr); restos.setMatrixAt(i, m4.compose(p3, q4.setFromEuler(e3.set(w.g + seg * 1.7, w.g * 2 + seg, a)), w.e)); }); restos.instanceMatrix.needsUpdate = true; }
      gotas.visible = s > FIN - 40 && s < FIN + 330; if (gotas.visible) { const u = Math.max(0, (s - FIN + 40) / 100), pl = Math.min(1, u * 5); gs.forEach((w, i) => { const rr = w.r + w.v * u, la = w.d + 175 * u * (1 - u * 0.17); fuera3.copy(sal0.X).multiplyScalar(Math.cos(w.a)).addScaledVector(sal0.Y, Math.sin(w.a)); p3.copy(sal0.p).sub(sal0.U).addScaledVector(fuera3, rr).addScaledVector(sal0.F, la - 60); p3.y -= 17 * u * u; const e = w.e * pl * Math.max(0, 1 - u / 3.7); gotas.setMatrixAt(i, m4.compose(p3, q4.setFromEuler(e3.set(w.g + u * 2, w.g, u)), fuera3.set(e, e * 0.8, e * 1.5))); }); gotas.instanceMatrix.needsUpdate = true; }
      antes = s;
      if (mar) mar.visible = s < 725 || s > OJO - 60; const st = q.estado(), v = st ? st.v : 90, k = sm(50, 98, v); abre += (k - abre) * 0.04; uN.value = s; uT.value = seg % 3600; uAbre.value = Math.max(abre, sm(FIN - 420, FIN - 140, s));
      nube.position.set(CX, 0, CZ); nube.visible = s < GARG + 200; for (const e of giran) e.g.rotation.y = -seg * e.w;
    },
    tira: () => { uOjo.value = uTemp.value = 0; for (const g of geos) g.dispose(); },
  };
};
export default monta;
