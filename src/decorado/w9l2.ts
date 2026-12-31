// Rompiente: la ola grande, el faro, el dique y el puerto. La ola se ve crecer a la derecha desde la salida, hace de pista, se cierra en tubo y se rompe por detrás de la nave.
// Se cuenta por anillos de pista: cada uno lleva su centro, su radio y hasta dónde se dobla; el sombreador la redondea, la mueve y la derrumba detrás. Una sola malla y un solo dibujo.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Propio, Sitio } from '../render/propio.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../render/environment.ts';
import { blancoEspuma, causticas, destello, espuma, espumaEn, espumaViva, filtro, porDentro, refleja, rizoEn } from '../render/mar.ts';
import { MOVIL } from '../render/movil.ts';
import { altura } from '../render/mundos/agua.ts';
import { uFaro as uHaz, uLampara } from '../render/mundos/flota.ts';
import { uHondo } from '../render/mundos/temporal.ts';
import { ondas } from '../render/ola.ts';
import { sceneDepth, uDepthOn } from '../render/pipeline.ts';
import { box, prep, type Part } from '../render/mega.ts';
import { shared } from '../render/shared.ts';
import { BOLA, HONGO, Nubarron, RACIMO, SUELTO } from '../render/nubarron.ts';
import { RADIO, hitos } from '../levels/nuevos/w9l2.ts';
const { Fn, positionPrevious, abs, attribute, cameraFar, cameraNear, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, dot, exp, float, fract, length, max, min, mix, normalize, perspectiveDepthToViewZ, positionGeometry, positionWorld, pow, reflect, screenUV, sin, smoothstep, step, time, uv, varying, vec2, vec3, vec4 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number };
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), GR = Math.PI / 180;
const ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Interpola suave por una lista de [metro, valor]. */
const guia = (L: [number, number][], s: number) => { if (s <= L[0]![0]) return L[0]![1]; for (let i = 1; i < L.length; i++) if (s < L[i]![0]) { const [a, x] = L[i - 1]!, [b, y] = L[i]!; return x + (y - x) * ss(a, b, s); } return L[L.length - 1]![1]; };
/** Cuánto pasa el agua por debajo de la calzada tumbada. */
const BAJO = 5;
/** El momento, en metros: el labio cae en `golpe()`; el tubo se estrecha y escupe en `boca()`, con la rampa ya debajo. */
const golpe = () => hitos.T0 + 450, boca = () => hitos.T1 + 124;
/** Hasta qué metro está cerrado el labio con la nave en `n`: cae delante de ella, y luego corre más que ella. */
const cierra = (n: number) => { const M = golpe(); return guia([[M - 250, M - 170], [M - 60, M + 190], [M + 40, M + 330], [M + 170, boca() + 200]], n); };

/** De dónde a dónde hay ola. */
const tramo = (): [number, number] => [560, hitos.T1 + 430];
interface Anillo { c: P3; l: P3; /** centro: metros a la derecha del eje y alto */ x: number; y: number; R: number; /** hasta dónde se dobla, en grados */ g: number }
function anillo(cu: Curve, s: number, o: Float64Array): Anillo {
  const { R0, C0, T0, T1 } = hitos, M = golpe(), Z = boca(); cu.at(s, 0, 0, o, true, false); const g = Math.asin(Math.max(-1, Math.min(1, o[4]!))), l = v3(-o[11]!, 0, o[9]!).normalize();
  const R = guia([[560, 14], [1100, 26], [1700, 34], [R0, 40], [C0 - 60, RADIO], [M - 120, RADIO], [M + 60, 32], [T1 - 170, 29], [T1 - 30, 19.5], [Z, 19.5], [Z + 90, 32], [Z + 300, 12]], s), pega = ss(C0 - 80, C0 + 120, s) * (1 - ss(Z + 10, Z + 260, s)), bajo = guia([[M - 120, BAJO], [M + 60, 7.5], [T1 - 100, 6.5]], s);
  const lejos = guia([[560, 230], [1500, 190], [R0, 140], [C0 - 200, 78], [C0, 60], [Z, 40], [Z + 300, 170]], s), sube = RADIO / Math.cos(g) - RADIO + R - bajo, junto = -Math.sin(g) * sube;
  return { c: v3(o[0], o[1], o[2]), l, x: lejos + (junto - lejos) * pega, y: (R - 3) * (1 - pega) + Math.cos(g) * sube * pega, R, g: guia([[560, 80], [1100, 108], [R0, 126], [C0, 142], [C0 + 450, 128], [T0, 150], [M - 170, 172], [M - 90, 344], [T1 - 100, 346], [Z - 12, 334], [Z + 46, 128], [Z + 150, 100], [Z + 300, 60]], s) };
}
/** Bolas por donde no puede ir decorado ajeno. */
function estorba(_lv: Level, cu: Curve) { const o = new Float64Array(12), L: { p: P3; r: number }[] = [], [a, b] = tramo(); for (let s = a; s < b; s += 60) { const k = anillo(cu, s, o); L.push({ p: k.c.clone().addScaledVector(k.l, k.x + k.R * 0.6).setY(k.c.y + k.R), r: k.R * 1.7 + 30 }); } return L; }

export const sitio: Sitio = {
  cielo: 5, sin: ['mega', 'siembra'], estorba,
  look: {
    weather: 'rain', wet: 1, sun: [0.5, 0.22, -0.84], sunCol: 0xc4dcff, sunI: 4.6, skyGain: 0.11, envGain: 0.24, zenith: 0x0a2030, fog: 0x15303c, fogSun: 0x7fb8b0, fogD: 0.0008, fogH: 0.004, key: 0.125, exposure: 1.15, shadow: [0.86, 1.02, 1.14], light: [1.05, 1.01, 0.95],
    acts: [{ at: 0 }, { at: 0.2, fog: 0x122834, fogD: 0.001 }, { at: 0.42, fog: 0x1a4248, fogSun: MOVIL ? 0x9fe0c8 : 0x86bcb0, sunI: 6.5, fogD: 0.0006 }, { at: 0.6, fog: 0x174a48, fogSun: MOVIL ? 0xa8ffd8 : 0x74b4a4, sunI: 7 }, { at: 0.645, fog: 0x0a2c2c, fogSun: MOVIL ? 0x8fe0c4 : 0x74b4a4, sunI: 7, fogD: 0.0005 }, { at: 0.668, fog: 0x204c5c, fogSun: 0xffe6bc, sunI: 8, fogD: 0.0004 }, { at: 0.7, fog: 0x1c4454, fogSun: 0xf2dcb4, sunI: 9, fogD: 0.0005 }, { at: 0.74, fog: 0x0e3440, fogD: 0.0006 }, { at: 0.86, fog: 0x1a2e40, fogSun: 0x9ab8d8, sunI: 5, fogD: 0.0008 }, { at: 0.95, fog: 0x1e3040, fogSun: 0xa8b4c4, sunI: 5.2 }, { at: 1, fog: 0x263240, fogSun: 0xd8b498, sunI: 5.5 }],
  },
};

const uNave = shared(0), uHora = shared(0), /** relámpago que enciende la ola por detrás */ uRayo = shared(0), /** segundos del último fotograma */ uDt = shared(0), /** metro donde empieza y acaba el tubo */ uTubo = shared(new THREE.Vector2(0, 1)), /** hasta dónde ha caído el labio, ahora y en el fotograma de antes */ uCae = shared(new THREE.Vector2(0, 0)), /** metro por donde pasa el haz del faro, y su fuerza */ uFaro = shared(new THREE.Vector2(0, 0)), /** 1 dentro del tubo */ uDentro = shared(0), /** 1 desde que la ola te tapa el cielo */ uTubE = shared(0), /** lo que tapa la luz justo antes de romper */ uPeso = shared(0), /** metros de agua que la ola se ha bebido de golpe antes de romper: van por metro de nave */ uSorbe = shared(0);
/** Vaivén del labio y su caída: hasta que le toca, se queda de pie en 2,9 rad; luego acelera hasta el mar. */
const dobla = (s: V, g: V, k: V): V => { const u: V = clamp(k.sub(s).div(150), 0, 1), v: V = sin(s.mul(0.023).add(uHora.mul(1.3))).mul(0.06).add(sin(s.mul(0.061).sub(uHora.mul(2.1))).mul(0.035)).add(sin(s.mul(0.37).add(uHora.mul(1.9))).mul(0.012)).add(sin(s.mul(0.83).sub(uHora.mul(3.1))).mul(0.005)); return mix(min(g, float(2.9)), g, u.mul(u)).mul(v.add(1)); };
/** Aire entre la cámara y lo enorme: algo menos de velo que lo demás. */
const conAire = (c: V, k = 0.6): V => { const d = positionWorld.sub(cameraPosition), l = length(d), sn = max(dot(normalize(d), uSun), 0); return mix(c, mix(uFogCol, uFogSun, pow(sn, 5).mul(0.6)), exp(l.mul(uFogD).mul(k).negate()).oneMinus().mul(0.92)); };

/** Cuánto le da a un punto el haz del faro grande al pasar (los dos haces). */
const barre = (P: V): V => { const d: V = normalize(P.xz.sub(uLampara.xz)), c: V = dot(d, normalize(uHaz.xz)); return exp(c.mul(c).oneMinus().div(-0.011)).mul(uDentro.oneMinus()); };
const lum = (c: V): V => dot(c, vec3(0.33, 0.5, 0.17));

let agua: THREE.MeshBasicNodeMaterial | null = null;
function materialOla() {
  if (agua) return agua; const m = (agua = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })); m.name = 'ola grande'; m.fog = false;
  // position = centro del anillo; aLado = derecha y metro; aForma = radio, doblez en radianes y sitio en el perfil (0 pie, 1 labio, 2 fin del lomo)
  const C: V = attribute('position', 'vec3'), L: V = attribute('aLado', 'vec4'), F: V = attribute('aForma', 'vec3'), s: V = L.w;
  const enTubo: V = smoothstep(uTubo.x, uTubo.x.add(90), s).mul(smoothstep(uTubo.y.add(40), uTubo.y.sub(40), s)), cae: V = smoothstep(-35, -190, s.sub(uNave)).mul(enTubo);
  const q: V = min(F.z, 1), lomo: V = max(F.z.sub(1), 0), R: V = F.x.mul(cae.mul(0.4).oneMinus());
  const tope: V = dobla(s, F.y, uCae.x), topeA: V = dobla(s, F.y, uCae.y);
  // el lomo vuelve por fuera, cada vez más grueso, y se tiende hasta el mar
  const cose: V = smoothstep(4.6, 5.6, tope).toVar(), atras: V = q.oneMinus().pow(3).mul(cose).mul(0.5); // cerrado, el pie sigue por debajo del labio y el labio se le echa encima: sin costura
  const an: V = mix(tope.mul(q).sub(atras), float(1.35), smoothstep(0, 0.75, lomo)), anA: V = mix(topeA.mul(q).sub(atras), float(1.35), smoothstep(0, 0.75, lomo)), grueso: V = smoothstep(0, 0.09, lomo).mul(0.045).add(smoothstep(0, 0.5, lomo).mul(0.26)).add(lomo.mul(0.12)).mul(R), rizo: V = sin(s.mul(0.17).add(q.mul(9)).add(uHora.mul(4))).mul(0.5).add(sin(s.mul(0.39).sub(uHora.mul(5))).mul(0.4)).mul(smoothstep(0.45, 1, q)).mul(R.div(30)).add(sin(s.mul(0.31).add(uHora.mul(2.3))).add(sin(s.mul(0.77).sub(uHora.mul(3.7))).mul(0.6)).mul(smoothstep(0.12, 0, q)).mul(0.9)).sub(smoothstep(0.88, 1, q).mul(cose).mul(2));
  const r: V = R.add(grueso).add(rizo), tiende: V = smoothstep(0.7, 1, lomo);
  // el agua sube 24 m/s por la cara: hay que decir dónde estaba, o el desenfoque y el suavizado la arrastran hacia el centro del anillo
  const sitio = (k: V): V => C.add(L.xyz.mul(sin(k).mul(r).add(tiende.mul(R).mul(2.4)))).add(vec3(0, 1, 0).mul(mix(cos(k).mul(r).negate(), R.negate().sub(4), tiende).sub(F.x.sub(R))));
  m.positionNode = Fn((_: any, b: any) => { if (b.needsPreviousData?.()) positionPrevious.assign(sitio(anA.sub(uDt.mul(24).div(F.x)))); return sitio(an); })();
  const vF: V = varying(vec3(s, q, lomo)), vA: V = varying(an), vC: V = varying(cae), vL: V = varying(L.xyz), vR: V = varying(F.x);
  const dir = normalize(cameraPosition.sub(positionWorld)).toVar(), n0: V = normalize(vL.mul(sin(vA)).negate().add(vec3(0, 1, 0).mul(cos(vA)))).toVar(), sube: V = vL.mul(cos(vA)).add(vec3(0, 1, 0).mul(sin(vA))).toVar(), largo: V = vec3(vL.z.negate(), 0, vL.x), arco: V = vA.mul(vR).toVar(), cerca: V = smoothstep(420, 40, length(positionWorld.sub(cameraPosition))).toVar();
  if (!MOVIL) {
    // metros de agua desde el labio y desde el pie; el agua sube a 24 m/s y todo lo que lleva encima va con ella
    const vT: V = varying(tope), alPie: V = vF.y.mul(vT).mul(vR).toVar(), alLabio: V = vF.y.oneMinus().mul(vT).mul(vR).toVar(), P = positionWorld, l: V = length(P.sub(cameraPosition)).toVar(), junto: V = smoothstep(75, 14, l).toVar(), fuera: V = smoothstep(0.02, 0.2, vF.z).toVar();
    const p: V = vec2(vF.x.add(arco.mul(0.35)), arco.sub(uHora.mul(24)).sub(uSorbe)).toVar(), a: V = rizoEn(p.mul(vec2(1, 0.3)), 74).toVar(), b: V = rizoEn(p.mul(vec2(1, 0.24)).add(a.xy.mul(1.5)), 21).toVar(), c: V = rizoEn(p.mul(vec2(1, 0.4)), 6.3).toVar(), d: V = rizoEn(p.mul(vec2(1, 0.42)).add(b.xy.mul(0.4)), 2.1).toVar();
    // corros anchos que viajan con el agua, y lenguas: hasta dónde baja la espuma en cada metro de ola
    const g: V = espumaEn(vec2(vF.x, arco.sub(uHora.mul(14))).add(b.xy.mul(1.6)), 230, 390).toVar(), t: V = espumaEn(vec2(vF.x.add(arco.mul(0.22)).add(a.x.mul(2.4)), arco.mul(0.5).sub(uHora.mul(5))), 128, 1100).toVar();
    const inc: V = a.xy.mul(0.62).add(b.xy.mul(0.46)).add(c.xy.mul(cerca.mul(0.27))).add(d.xy.mul(junto.mul(0.2))).mul(vec2(1, 0.45)).toVar(), N: V = normalize(n0.sub(largo.mul(inc.x)).sub(sube.mul(inc.y))).toVar(), Nv: V = N.mul(dot(N, dir).sign()).toVar(), nd: V = clamp(dot(Nv, dir), 0, 1).toVar();
    // grueso en metros: quince al pie, menos de uno en el labio, y cada joroba del rizo suma o quita
    const bulto: V = a.z.mul(0.55).add(b.z.mul(0.45)).toVar(), fina: V = smoothstep(mix(float(0.7), float(0.22), uDentro), 1.04, vF.y.add(g.w.sub(0.5).mul(0.2))).mul(mix(float(1), float(0.62), uDentro)).toVar(), grueso2: V = mix(float(17), float(1.3), pow(fina, 0.8)).mul(bulto.mul(-2.4).add(2.2).max(0.35)).add(fuera.mul(9)).toVar(), pasa: V = filtro(grueso2).toVar();
    // focos: el sol bajo de detrás, el rayo, el faro que la barre y la boca del tubo
    const haz: V = exp(vF.x.sub(uFaro.x).div(38).pow(2).negate()).mul(uFaro.y).toVar(), alba: V = smoothstep(uTubo.y.sub(210), uTubo.y, vF.x).mul(uDentro).toVar(), foco: V = barre(P).toVar(), aFoco: V = normalize(uLampara.sub(P)).toVar();
    const sol: V = porDentro(dir, Nv, uSun, float(0.35), float(4)).mul(uTubE.mul(-1.3).add(1.95)).add(0.07), rizado: V = bulto.mul(1.5).add(c.z.mul(0.5)).sub(0.25).max(0.12).toVar();
    const luz: V = uFogSun.mul(sol).mul(uDentro.mul(-0.6).add(1)).mul(uPeso.mul(-0.75).add(1)).add(vec3(0.75, 0.95, 1).mul(uRayo.mul(2.2))).toVar(), llega: V = pow(max(dot(Nv, aFoco).mul(0.5).add(0.5), 0), 2).mul(rizado).toVar();
    const dentro: V = pasa.mul(luz).add(filtro(grueso2.mul(0.3)).mul(vec3(1, 0.95, 0.84)).mul(foco.mul(llega).mul(2.8))).add(filtro(grueso2.mul(0.34)).mul(haz.mul(1.1).add(alba.mul(alba).mul(0.5))).mul(rizado)).add(filtro(grueso2.mul(0.42)).mul(uTubE.mul(0.11)).mul(rizado)).add(vec3(0.0016, 0.0085, 0.0125)).toVar();
    // espejo: lo que mira hacia abajo o hacia el pie ve la propia ola, que es negra
    const Rf: V = reflect(dir.negate(), Nv).toVar(), tapa: V = smoothstep(-0.05, 0.55, Rf.y).mul(0.85).add(0.15).mul(smoothstep(-0.1, 0.8, vF.y).mul(0.75).add(0.25)).toVar(), cielo: V = mix(uFogCol, uZen, 0.45).mul(uRayo.mul(1.5).add(1)).mul(tapa), fres = refleja(nd, 0.12), br = destello(Rf, uSun, mix(float(0.24), float(0.12), cerca), c.z.mul(0.6).add(b.z.mul(0.4))).mul(tapa);
    // espuma: nace en el labio y baja en lenguas de largo desigual; en medio, corros viejos; al pie, agua batida. Lo demás, limpio y negro
    const baja: V = t.w.mul(t.w).mul(mix(float(60), float(74), uDentro)).mul(t.z.mul(0.9).add(0.35)).add(3).toVar(), lengua: V = pow(clamp(alLabio.div(baja).oneMinus(), 0, 1), 0.8).mul(mix(float(0.92), float(0.56), uDentro)), corro: V = smoothstep(0.66, 0.98, g.w.mul(0.7).add(t.z.mul(0.3))).mul(0.42), batido: V = smoothstep(g.w.mul(26).add(8), 0, alPie).mul(mix(float(0.62), float(0.42), uDentro)), sorbe: V = smoothstep(t.z.mul(t.z).mul(mix(float(62), float(120), uTubE)).add(4), 0, alPie).mul(mix(float(0.3), float(0.6), uTubE)), lomoE: V = smoothstep(0.75, 0.02, vF.z).mul(fuera).mul(0.55);
    const hay: V = mix(max(max(lengua, corro), max(batido, sorbe)), lomoE, fuera).add(vC.mul(0.6)).min(0.9).toVar(), e = espumaViva(p.add(b.xy.mul(0.9)).add(vec2(arco.mul(0.38), smoothstep(52, 0, alPie).mul(uDentro.oneMinus()).mul(-150))), hay, cerca), x: V = e.x.toVar(), gorda: V = e.gorda.toVar();
    // la cara mira a la sombra: su espuma es gris azulada, y solo clarea arriba o cuando le da un foco. Los montones tienen lado de luz y hondura
    const Ne: V = normalize(Nv.add(largo.mul(e.rel.x.mul(1.5))).add(sube.mul(e.rel.y.mul(1.2)))).toVar(), alta: V = smoothstep(0.05, 1, vF.y), amb: V = vec3(0.8, 1, 1.02).mul(lum(uFogCol).mul(1.5).add(0.03)).mul(Ne.y.mul(0.35).add(0.75)).mul(alta.mul(0.75).add(0.3)), lado: V = vec3(1, 1.04, 0.98).mul(lum(uFogSun)).mul(pow(max(dot(Ne, uSun).mul(0.5).add(0.5), 0), 2)).mul(alta).mul(mix(float(1.7), float(0.75), uDentro));
    const blanca: V = amb.add(lado).mul(uDentro.mul(-0.45).add(1)).add(vec3(1, 0.96, 0.86).mul(foco.mul(max(dot(Ne, aFoco), 0)).mul(0.8))).add(vec3(0.8, 0.95, 1).mul(uRayo.mul(0.55))).add(vec3(0.7, 1, 0.9).mul(haz.add(alba).mul(0.28))).mul(gorda.mul(0.65).add(0.4)).mul(e.rel.x.add(e.rel.y).mul(0.9).add(1).max(0.4));
    const mar: V = dentro.add(vec3(0.02, 0.085, 0.08).mul(e.leche).mul(alta.mul(0.8).add(0.2)).mul(lum(luz).add(foco).add(0.35))).mul(fres.oneMinus()).add(cielo.mul(fres)).add(uFogSun.mul(br).mul(0.5));
    m.maskNode = mix(vF.y.oneMinus().mul(9), vF.z.mul(7), smoothstep(0, 0.0005, vF.z)).greaterThan(g.x.mul(0.5).add(c.z.mul(0.35)).add(d.z.mul(0.25)).sub(0.12));
    m.colorNode = conAire(mix(mar, blanca, x.mul(gorda.mul(0.35).add(0.6))), 0.3); return m;
  }
  // el agua sube por la cara y la raya: el rizo va estirado a lo alto y corre hacia el labio
  const p: V = vec2(vF.x.add(arco.mul(0.35)), arco.sub(uHora.mul(24))).toVar(), a: V = rizoEn(p.mul(vec2(1, 0.3)), 74).toVar(), b: V = rizoEn(p.mul(vec2(1, 0.24)).add(a.xy.mul(1.5)), 21).toVar(), c: V = rizoEn(p.mul(vec2(1, 0.4)), 6.3).toVar(), junto: V = smoothstep(75, 14, length(positionWorld.sub(cameraPosition))).toVar(), d: V = rizoEn(p.mul(vec2(1, 0.42)).add(b.xy.mul(0.4)), 2.1).toVar(), g: V = espumaEn(vec2(vF.x, arco.sub(uHora.mul(12))).add(b.xy.mul(1.3)).add(c.xy.mul(cerca.mul(0.5))), 210, 330).toVar();
  const inc: V = a.xy.mul(0.5).add(b.xy.mul(0.42)).add(c.xy.mul(cerca.mul(0.26))).add(d.xy.mul(junto.mul(0.2))).mul(vec2(1, 0.45)).toVar(), N: V = normalize(n0.sub(largo.mul(inc.x)).sub(sube.mul(inc.y))).toVar(), nd: V = clamp(abs(dot(N, dir)), 0, 1).toVar();
  // el agua se come primero el rojo y luego el azul: gruesa es casi negra; en la cresta, fina, se enciende
  const fina: V = smoothstep(0.12, 0.95, vF.y).mul(max(vF.z.mul(1.6).oneMinus(), 0)).toVar(), bulto: V = a.z.mul(0.55).add(b.z.mul(0.45)).toVar(), grosor: V = mix(float(15), float(2.1), fina.mul(fina)).mul(bulto.mul(-2.6).add(2.35).max(0.35)).toVar(), luna: V = pow(max(dot(dir.negate(), uSun), 0), 2).mul(0.9).add(0.42);
  const haz: V = exp(vF.x.sub(uFaro.x).div(38).pow(2).negate()).mul(uFaro.y).toVar(), alba: V = smoothstep(uTubo.y.sub(210), uTubo.y, vF.x).mul(uDentro).toVar();
  const pasa: V = exp(vec3(0.95, 0.21, 0.27).mul(grosor).negate()).mul(vec3(0.34, 0.5, 0.43)).mul(luna.mul(uDentro.mul(-0.45).add(1)).add(uRayo.mul(3))).add(vec3(0.05, 0.42, 0.3).mul(haz).mul(bulto.mul(1.5).add(0.1)).mul(smoothstep(0.1, 0.55, vF.y))).add(vec3(0.03, 0.2, 0.16).mul(alba.mul(alba)).mul(bulto.add(0.25))).add(vec3(0.002, 0.013, 0.018));
  const cielo: V = mix(uFogCol, uZen, 0.4).mul(uRayo.mul(1.5).add(1)), fres = refleja(nd, 0.12), br = destello(reflect(dir.negate(), N), uSun, mix(float(0.24), float(0.12), cerca), c.z.mul(0.6).add(b.z.mul(0.4)));
  // espuma: hilos que la cara estira hacia arriba, el labio batido, el pie revuelto y, donde ya se ha roto, todo
  const labio: V = smoothstep(0.8, 1, vF.y.add(g.x.sub(0.5).mul(0.16))).mul(smoothstep(0.7, 0.05, vF.z)), pie: V = smoothstep(0.16, 0, vF.y.add(g.y.sub(0.5).mul(0.12))).mul(uDentro.mul(-0.32).add(0.6)), hay: V = max(max(labio.mul(0.8), pie), smoothstep(0.5, 0.95, g.z.mul(0.6).add(g.w.mul(0.4))).mul(0.42)).add(vC.mul(0.75)).min(0.92).toVar(), e: V = espuma(p, hay, cerca, 3.2).toVar();
  const Ne: V = normalize(n0.mul(mix(float(1), float(-1), smoothstep(0, 0.25, vF.z))).add(largo.mul(e.z.mul(1.1))).add(sube.mul(e.w.mul(0.8)))).toVar(), blanca = blancoEspuma(Ne, uSun, vec3(dot(uFogSun, vec3(0.33, 0.5, 0.17))).mul(vec3(1.2, 1.36, 1.34)).add(uRayo.mul(0.8)), vec3(dot(mix(uFogCol, uFogSun, 0.4), vec3(0.33, 0.5, 0.17))).mul(vec3(1.02, 1.3, 1.3)).add(vec3(0.03, 0.036, 0.04)), e.x);
  const mar: V = pasa.add(vec3(0.7, 1, 0.86).mul(pow(max(d.z.mul(0.5).add(c.z.mul(0.5)), 0), 7)).mul(haz.add(alba)).mul(junto.mul(0.6).add(0.25))).add(vec3(0.03, 0.1, 0.092).mul(e.y).mul(luna)).mul(fres.oneMinus()).add(cielo.mul(fres)).add(uFogSun.mul(br).mul(0.5));
  // el filo del labio, roto en hilachas: nunca una línea ni dientes
  m.maskNode = mix(vF.y.oneMinus().mul(9), vF.z.mul(7), smoothstep(0, 0.0005, vF.z)).greaterThan(g.x.mul(0.5).add(c.z.mul(0.35)).add(d.z.mul(0.25)).sub(0.12));
  m.colorNode = conAire(mix(mar, blanca.mul(uDentro.mul(haz.add(alba).min(1).oneMinus()).mul(-0.6).add(1)), e.x.mul(0.94))); return m;
}
let velo: THREE.MeshBasicNodeMaterial | null = null;
/** La cortina que cae del labio: sale con el impulso que trae el agua y baja rompiéndose en hilos. Se apaga donde el tubo se cierra. */
function materialVelo() {
  if (velo) return velo; const m = (velo = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false })); m.name = 'cortina de la ola'; m.fog = false;
  const C: V = attribute('position', 'vec3'), L: V = attribute('aLado', 'vec4'), F: V = attribute('aForma', 'vec3'), s: V = L.w, v: V = F.z, R: V = F.x;
  const an: V = dobla(s, F.y, uCae.x), alto: V = cos(an).negate().add(1).mul(R), baja: V = v.mul(v).mul(alto), sale: V = cos(an).mul(R).mul(v).mul(0.62);
  m.positionNode = C.add(L.xyz.mul(sin(an).mul(R).add(sale))).add(vec3(0, 1, 0).mul(cos(an).mul(R).negate().sub(baja).add(sin(an).mul(v).mul(v.oneMinus()).mul(R).mul(0.3))));
  const vF: V = varying(vec3(s, v, v.mul(alto))), hayV: V = varying(smoothstep(92 * GR, 112 * GR, an).mul(smoothstep(174 * GR, 148 * GR, an)));
  if (!MOVIL) { // de cerca se abre y deja pasar: pegada a la cámara era una plancha blanca
    const l: V = length(positionWorld.sub(cameraPosition)).toVar(), e = espumaViva(vec2(vF.x, vF.z.sub(uHora.mul(30))), mix(float(0.8), float(0.1), pow(vF.y, 0.6)), smoothstep(420, 40, l)), sol: V = pow(max(dot(normalize(positionWorld.sub(cameraPosition)), uSun), 0), 3).mul(0.7).add(0.25);
    m.colorNode = conAire(vec3(0.82, 1, 1).mul(lum(uFogCol).mul(1.5).add(lum(uFogSun).mul(sol))).mul(e.gorda.mul(0.7).add(0.35)).mul(e.rel.x.add(e.rel.y).add(1).max(0.4)).add(vec3(0.7, 0.85, 0.9).mul(uRayo.mul(0.45))), 0.42);
    m.opacityNode = e.x.mul(0.42).mul(hayV).mul(smoothstep(0.34, 0.04, vF.y)).mul(smoothstep(22, 90, l)); return m;
  }
  const q: V = vec2(vF.x, vF.z.sub(uHora.mul(30))).toVar(), lej: V = length(positionWorld.sub(cameraPosition)).toVar(), e: V = espuma(q, mix(float(0.86), float(0.16), pow(vF.y, 0.7)), smoothstep(420, 40, lej), 4.5).toVar(), luz: V = pow(max(dot(normalize(positionWorld.sub(cameraPosition)), uSun), 0), 3).mul(0.9).add(0.6);
  m.colorNode = conAire(mix(uFogCol, uFogSun, 0.55).mul(vec3(1, 1.12, 1.14)).mul(e.x.mul(0.55).add(0.5)).mul(luz).add(uRayo.mul(0.5)));
  m.opacityNode = e.x.mul(0.8).add(e.y.mul(0.16)).mul(hayV).mul(smoothstep(1, 0.72, vF.y)).mul(smoothstep(6, 34, lej)); return m;
}

let rocio: THREE.MeshBasicNodeMaterial | null = null;
/** Lo que el viento le arranca y lo que levanta: jirones de la cresta (0), bruma del pie (1) y trozos de labio que caen con su peso de verdad (2). Una placa por trozo, repartidas al cargar; todo lo mueve el sombreador. */
function materialRocio() {
  if (rocio) return rocio; const m = (rocio = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.name = 'rocío de la ola'; m.fog = false;
  // iC: centro y radio · iL: derecha y metro · iF: doblez, clase, azar y tamaño
  const C: V = attribute('iC', 'vec4'), L: V = attribute('iL', 'vec4'), F: V = attribute('iF', 'vec4'), s: V = L.w, R: V = C.w, z: V = F.z, es1: V = step(0.5, F.y).mul(step(F.y, 1.5)), es2: V = step(1.5, F.y), es0: V = step(F.y, 0.5), ade: V = vec3(L.z.negate(), 0, L.x);
  const an: V = dobla(s, F.x, uCae.x).toVar(), ritmo: V = es0.mul(z.mul(0.09).add(0.2)).add(es1.mul(0.07)).add(es2.mul(0.23)), v: V = fract(uHora.mul(ritmo).add(z.mul(7.31))).toVar(), z2: V = fract(z.mul(13.7)), T: V = v.div(max(ritmo, 0.01));
  const labio: V = C.xyz.add(L.xyz.mul(sin(an).mul(R))).sub(vec3(0, 1, 0).mul(cos(an).mul(R))), pie: V = C.xyz.sub(vec3(0, 1, 0).mul(R)), viento: V = L.xyz.mul(17).add(ade.mul(26)).add(vec3(0, 7, 0));
  const P: V = labio.add(viento.mul(T.mul(0.42))).add(vec3(0, 1, 0).mul(v.mul(v).mul(-9))).mul(es0).add(pie.sub(L.xyz.mul(z2.mul(30).add(5))).add(vec3(0, 1, 0).mul(F.w.mul(0.02).add(v.mul(2)))).add(ade.mul(v.mul(40))).mul(es1)).add(labio.sub(L.xyz.mul(T.mul(5.5).add(z2.mul(3)))).sub(vec3(0, 1, 0).mul(T.mul(T).mul(4.9))).mul(es2)).toVar();
  const ds: V = s.sub(uNave), cuerpo: V = smoothstep(1500, 1000, ds).mul(smoothstep(-70, -10, ds)), abre: V = es0.mul(smoothstep(1.2, 1.7, an).mul(smoothstep(3.15, 2.85, an))).add(es1).add(es2.mul(smoothstep(1.4, 1.9, an).mul(smoothstep(3.1, 2.8, an))));
  const fuerza: V = cuerpo.mul(abre).mul(smoothstep(0, mix(float(0.1), float(0.25), es1), v)).mul(smoothstep(1, 0.4, v)), dist: V = length(P.sub(cameraPosition)), hueco: V = smoothstep(18, 60, dist);
  // hacia dónde se estira cada placa: el jirón, con el viento; la bruma, a lo largo de la ola; el trozo que cae, hacia abajo
  const tira: V = viento.mul(es0).add(ade.mul(es1)).add(vec3(0, -1, 0).mul(es2)), lg: V = F.w.mul(es0.mul(v.mul(1.3).add(0.7)).add(es1.mul(v.mul(0.5).add(1))).add(es2.mul(v.mul(0.12).add(0.16)))).mul(step(0.004, fuerza)), an2: V = lg.mul(es0.mul(0.34).add(es1.mul(0.075)).add(es2.mul(0.75)));
  m.vertexNode = Fn(() => { const c: V = cameraViewMatrix.mul(vec4(P, 1)), g = positionGeometry.xy, w: V = cameraViewMatrix.mul(vec4(tira, 0)).xy, e: V = normalize(w.add(vec2(0.001, 0))), pared: V = cameraViewMatrix.mul(vec4(P.add(ade.mul(g.x.mul(lg))).add(vec3(0, g.y.mul(an2), 0)), 1)).xyz; return cameraProjectionMatrix.mul(vec4(mix(vec3(c.xy.add(e.mul(g.x.mul(lg))).add(vec2(e.y.negate(), e.x).mul(g.y.mul(an2))), c.z), pared, es1), 1)); // la bruma va de pie a lo largo de la ola: y baja: alta, de refilón, se apretaba en columnas
    })();
  const u: V = uv(), k: V = varying(vec4(z.mul(91), fuerza.mul(hueco), F.y, cameraViewMatrix.mul(vec4(P, 1)).z)), vP: V = varying(P), dd: V = varying(dist), esB: V = step(0.5, k.z).mul(step(k.z, 1.5)), fl: V = uHora.mul(mix(float(0.12), float(0.02), esB));
  const n1: V = espumaEn(vec2(u.x.mul(0.3).add(k.x).sub(fl), u.y.mul(0.5).add(k.x.mul(1.7))), 1).toVar(), n2: V = espumaEn(vec2(u.x.mul(0.62).sub(k.x).sub(fl.mul(1.6)), u.y.mul(1.35).add(n1.x.mul(0.12))), 1).toVar(), n: V = mix(n1.w.mul(0.42).add(n1.z.mul(0.24)).add(n2.z.mul(0.34)), n1.w.mul(0.62).add(n2.w.mul(0.38)), esB), b: V = length(u.sub(0.5)).mul(2);
  const zs: V = perspectiveDepthToViewZ(sceneDepth.sample(screenUV).r, cameraNear, cameraFar), aire: V = mix(float(99), k.w.sub(zs), uDepthOn), roce: V = smoothstep(0, mix(float(2.5), float(16), esB), aire);
  const haciaSol: V = pow(max(dot(normalize(vP.sub(cameraPosition)), uSun), 0), 3), col: V = uFogCol.mul(mix(float(1.35), float(0.8), esB)).add(uFogSun.mul(haciaSol.mul(0.7).add(n2.x.mul(0.3)).mul(esB.mul(-0.65).add(1)).add(esB.oneMinus().mul(0.08)))).add(vec3(1, 0.86, 0.62).mul(barre(vP)).mul(mix(float(0.8), float(0.45), esB))).add(vec3(0.6, 0.75, 0.85).mul(uRayo.mul(0.7)));
  m.fragmentNode = vec4(mix(col, uFogCol, exp(dd.mul(uFogD).mul(-0.42)).oneMinus()), smoothstep(mix(float(0.3), float(0.16), esB), 0.95, n.mul(smoothstep(1, 0.12, b)).mul(1.55)).mul(k.y).mul(mix(float(0.8), float(0.42), esB)).mul(step(1.5, k.z).mul(-0.35).add(1)).mul(roce)); return m;
}
let faldon: THREE.MeshBasicNodeMaterial | null = null;
/** El mar que la ola tiene delante: espuma vieja que se abre en encaje y que ella va sorbiendo. Va posada sobre el mismo mar de `agua.ts`. */
function materialFaldon() {
  if (faldon) return faldon; const m = (faldon = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })); m.name = 'espuma ante la ola'; m.fog = false;
  // position: sitio en planta; aFal: metros hasta el pie, metro y opacidad del tramo
  const G: V = attribute('position', 'vec3'), A: V = attribute('aFal', 'vec3'), D: V = G.sub(ondas.uP), dl: V = D.x.mul(ondas.uF.x).add(D.z.mul(ondas.uF.z)), x: V = D.x.mul(ondas.uF.z.negate()).add(D.z.mul(ondas.uF.x));
  m.positionNode = Fn(() => { const y: V = altura(ondas, x, ondas.uS.x.add(dl)).x.add(ondas.uN.x), W: V = vec3(G.x, y.add(0.7), G.z).toVar(); return W.add(cameraPosition.sub(W).mul(0.012)); })();
  const q: V = varying(A), l: V = length(positionWorld.sub(cameraPosition)).toVar(), p: V = vec2(q.y, q.x.add(uHora.mul(9))).toVar(), g: V = espumaEn(p, 150, 210).toVar(), e = espumaViva(p.mul(vec2(1, 1.6)).add(g.xy.mul(9)), pow(smoothstep(g.w.mul(70).add(34), 0, q.x), 0.75).mul(0.78), smoothstep(320, 40, l));
  m.colorNode = conAire(vec3(0.8, 1, 1.02).mul(lum(uFogCol).mul(1.5).add(lum(uFogSun).mul(0.12)).add(0.02)).mul(e.gorda.mul(0.6).add(0.45)).mul(e.rel.x.add(e.rel.y).add(1).max(0.4)).add(vec3(1, 0.88, 0.68).mul(barre(positionWorld)).mul(0.5)).add(vec3(0.7, 0.85, 0.9).mul(uRayo.mul(0.4))), 0.42);
  m.opacityNode = e.x.mul(0.85).add(e.leche.mul(0.14)).mul(q.z); return m;
}

const monta: Propio = (t, q) => {
  const { lv } = t, cu = t.env.cu, o = new Float64Array(12), [a, b] = tramo(), { R0, R1, C0, T0, T1 } = hitos, propias: THREE.BufferGeometry[] = [], redes: THREE.Material[] = []; uTubo.value.set(golpe() - 90, boca());
  /** Sitio a `x` metros del eje y `y` sobre el mar, derecho y mirando a lo largo de la pista. */
  const sitioEn = (s: number, x: number, y: number) => { cu.at(s, 0, 0, o, true, false); const l = v3(-o[11]!, 0, o[9]!).normalize(); return new THREE.Matrix4().makeBasis(l, v3(0, 1, 0), v3(-l.z, 0, l.x)).setPosition(o[0]! + l.x * x, o[1]! + y, o[2]! + l.z * x); };
  const deMar = (m: THREE.Mesh | null) => { if (m) m.userData.mar = true; return m; };
  // --- la ola
  const NQ = 44, NL = 12, W = NQ + NL + 1, P: number[] = [], L: number[] = [], F: number[] = [], I: number[] = []; let n = 0;
  for (let s = a; s <= b; s += s > golpe() - 190 && s < boca() + 70 ? 4 : s > C0 - 100 && s < T1 + 100 ? 7 : 12, n++) {
    const k = anillo(cu, s, o); for (let i = 0; i < W; i++) { P.push(k.c.x + k.l.x * k.x, k.c.y + k.y, k.c.z + k.l.z * k.x); L.push(k.l.x, 0, k.l.z, s); F.push(k.R, k.g * GR, i <= NQ ? i / NQ : 1 + (i - NQ) / NL); }
    if (n) for (let i = 1; i < W; i++) { const z = n * W + i; I.push(z - 1, z, z - W, z - 1, z - W, z - W - 1); }
  }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aLado', new THREE.Float32BufferAttribute(L, 4)); g.setAttribute('aForma', new THREE.Float32BufferAttribute(F, 3)); g.setIndex(I); propias.push(g); const m = new THREE.Mesh(g, materialOla()); m.name = 'ola grande'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false; m.userData.lejos = true; deMar(m); t.root.add(m); }
  { const VP: number[] = [], VL: number[] = [], VF: number[] = [], VI: number[] = [], NV = 12; let f = 0; for (let s = R0 - 260; s <= T1; s += 9, f++) { const k = anillo(cu, s, o); for (let i = 0; i <= NV; i++) { VP.push(k.c.x + k.l.x * k.x, k.c.y + k.y, k.c.z + k.l.z * k.x); VL.push(k.l.x, 0, k.l.z, s); VF.push(k.R, k.g * GR, i / NV); if (f && i) { const z = f * (NV + 1) + i, w = NV + 1; VI.push(z - 1, z, z - w, z - 1, z - w, z - w - 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(VP, 3)); g.setAttribute('aLado', new THREE.Float32BufferAttribute(VL, 4)); g.setAttribute('aForma', new THREE.Float32BufferAttribute(VF, 3)); g.setIndex(VI); propias.push(g); const m = new THREE.Mesh(g, materialVelo()); m.name = 'cortina de la ola'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false; m.userData.lejos = true; deMar(m); t.root.add(m); }
  if (!MOVIL) {
    // lo que arranca el viento y lo que levanta el golpe: una sola malla de placas
    const iC: number[] = [], iL: number[] = [], iF: number[] = [], az = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; let i = 0;
    const pon = (s: number, clase: number, tam: number) => { const k = anillo(cu, s, o); i++; iC.push(k.c.x + k.l.x * k.x, k.c.y + k.y, k.c.z + k.l.z * k.x, k.R); iL.push(k.l.x, 0, k.l.z, s); iF.push(k.g * GR, clase, az(i, 1), tam); };
    for (let s = 800; s < golpe(); s += 5) pon(s + az(s, 2) * 5, 0, 14 + az(s, 3) * 24); for (let s = 800; s < C0 - 60; s += 9) pon(s + az(s, 4) * 9, 1, 56 + az(s, 5) * 70); for (let s = 900; s < golpe(); s += 17) pon(s + az(s, 6) * 17, 2, 4 + az(s, 7) * az(s, 8) * 15);
    const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); g.index = pl.index; g.setAttribute('position', pl.attributes.position!); g.setAttribute('uv', pl.attributes.uv!); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(iC), 4)); g.setAttribute('iL', new THREE.InstancedBufferAttribute(new Float32Array(iL), 4)); g.setAttribute('iF', new THREE.InstancedBufferAttribute(new Float32Array(iF), 4)); g.instanceCount = i; propias.push(g);
    const FP: number[] = [], FA: number[] = [], FI: number[] = [], NX = 14; let f = 0; for (let s = 800; s <= C0 - 40; s += 9, f++) { const k = anillo(cu, s, o), op = ss(800, 1000, s) * (1 - ss(C0 - 190, C0 - 50, s)); for (let j = 0; j <= NX; j++) { const d = -8 + (j / NX) * 100, x = k.x - d; FP.push(k.c.x + k.l.x * x, 0, k.c.z + k.l.z * x); FA.push(d, s, op * ss(-8, 0, d) * ss(24, 40, x)); if (f && j) { const w = NX + 1, z = f * w + j; FI.push(z - 1, z - w, z, z - 1, z - w - 1, z - w); } } }
    const gf = new THREE.BufferGeometry(); gf.setAttribute('position', new THREE.Float32BufferAttribute(FP, 3)); gf.setAttribute('aFal', new THREE.Float32BufferAttribute(FA, 3)); gf.setIndex(FI); propias.push(gf); const mf = materialFaldon(); mf.side = THREE.DoubleSide;
    for (const [G, mt, n2, orden] of [[gf, mf, 'espuma ante la ola', 2], [g, materialRocio(), 'rocío de la ola', 5]] as const) { const m = new THREE.Mesh(G, mt); m.name = n2; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false; m.renderOrder = orden; m.userData.lejos = true; deMar(m); t.root.add(m); }
  }
  // --- el faro de la salida y los dos de la bocana: torre a franjas sobre su roca, y la luz que gira
  const pz = (G: Pieza[], g: THREE.BufferGeometry, slot: string, tint?: number, tile = 9) => { G.push({ slot, g: prep(g, G.length * 0.37), tint, tile }); };
  const roca = (r: number, h: number, x: number, y: number, z: number) => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const k = 1 + 0.26 * Math.sin(p.getX(i) * 5.1 + p.getY(i) * 3.3 + x) * Math.cos(p.getZ(i) * 4.3 + z); p.setXYZ(i, p.getX(i) * r * k, p.getY(i) * h * k, p.getZ(i) * r * k); } g.computeVertexNormals(); return g.translate(x, y, z); };
  const focos: P3[] = [], faro = (s: number, x: number, H: number, rojo: number) => {
    const G: Pieza[] = [], M = sitioEn(s, x, 0); pz(G, roca(H * 0.42, H * 0.16, 0, -6, 0), 'rock', 0x59626a); pz(G, roca(H * 0.26, H * 0.12, H * 0.3, -7, H * 0.2), 'rock', 0x4c555c); pz(G, roca(H * 0.22, H * 0.1, -H * 0.3, -7, H * 0.28), 'rock', 0x4c555c);
    for (let i = 0; i < 6; i++) { const r = (k: number) => H * (0.105 - 0.045 * (k / 6)); pz(G, new THREE.CylinderGeometry(r(i + 1), r(i), H / 6 + 0.1, 24).translate(0, H * 0.06 + (i + 0.5) * (H / 6), 0), 'concrete', i % 2 ? rojo : 0xe4e8e6, 8); }
    pz(G, new THREE.CylinderGeometry(H * 0.085, H * 0.075, H * 0.025, 24).translate(0, H * 1.07, 0), 'steel', 0x3a4046); pz(G, new THREE.CylinderGeometry(H * 0.045, H * 0.045, H * 0.085, 16).translate(0, H * 1.12, 0), 'fuego'); pz(G, new THREE.ConeGeometry(H * 0.07, H * 0.07, 20).translate(0, H * 1.2, 0), 'metal_painted', rojo);
    for (const y of [0.3, 0.55, 0.8]) pz(G, box(H * 0.02, H * 0.035, H * 0.2, v3(0, H * y, 0)), 'fuego'); deMar(t.gigante(G, M, { poda: false })); focos.push(v3(0, H * 1.12, 0).applyMatrix4(M));
  };
  faro(330, -74, 78, 0xb0261c); faro(lv.length - 60, -62, 62, 0x1d7a4c); faro(lv.length - 60, 62, 62, 0xb0261c);
  const haz = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); haz.name = 'haz del faro'; haz.fog = false;
  { const u: V = attribute('uv', 'vec2'); haz.colorNode = vec3(1, 0.86, 0.62).mul(pow(u.x.oneMinus(), 2)).mul(smoothstep(0, 0.5, u.y).mul(smoothstep(1, 0.5, u.y))).mul(0.55); }
  const luces = focos.map((p) => {
    const g = new THREE.BufferGeometry(), pp: number[] = [], uv: number[] = [], ix: number[] = []; for (const [w, h] of [[1, 0], [0, 1]] as const) for (const z of [-1, 1]) { const k = pp.length / 3; for (const [u, v] of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) { const an = (v - 0.5) * 2 * (1.5 + u * 34); pp.push(an * w, an * h, z * u * 460); uv.push(u, v); } ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); propias.push(g); const m = new THREE.Mesh(g, haz); m.name = 'haz del faro'; m.position.copy(p); m.castShadow = false; m.frustumCulled = false; deMar(m); t.root.add(m); return m;
  });
  // --- el dique: pilas bajo la calzada y, a los dos lados, el montón de tetrápodos donde rompe el mar
  {
    const G: Pieza[] = [], mete = (s: number, x: number, y: number, g: THREE.BufferGeometry, slot: string, tint: number) => { g.applyMatrix4(sitioEn(s, x, y)); pz(G, g, slot, tint); };
    const tetra = (r: number, k: number) => { const g = new THREE.CylinderGeometry(r * 0.26, r * 0.42, r, 7).translate(0, r * 0.5, 0), e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(k * 2.1, k * 3.7, k * 1.3)), D = [v3(0, 1, 0), v3(0.94, -0.33, 0), v3(-0.47, -0.33, 0.82), v3(-0.47, -0.33, -0.82)].map((v) => g.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v)).applyMatrix4(e)); g.dispose(); return D; };
    for (const f of lv.blocks) if (f.role === 'floor' && !f.trigger && f.s0 >= R0 + 120 && f.s1 <= R1 - 255) for (let s = f.s0 + 10; s < f.s1; s += 30) mete(s, (f.x0 + f.x1) / 2, (f.y0 - 1.6 - 14) / 2, box(Math.max(6, f.x1 - f.x0 - 3), f.y0 - 1.6 + 14, 13, v3()), 'concrete', 0x5e6668);
    let k = 1; for (let s = R0 - 10; s < R1 + 10; s += 13) for (const d of [-1, 1]) for (const [x, y, r] of [[25, -3, 9], [35, -5, 10]] as const) { k++; const az = Math.sin(k * 12.9) * 0.5; for (const g of tetra(r * (1 + az * 0.3), k)) mete(s + az * 6, d * (x + az * 5), y + az * 2, g, 'concrete', k % 3 ? 0x3e4648 : 0x525a5a); }
    for (let s = R0 + 40; s < R1; s += 90) for (const d of [-1, 1]) { mete(s, d * 21, 12, box(0.9, 34, 0.9, v3()), 'steel', 0x5a6266); mete(s, d * 20, 28.6, box(3.4, 0.7, 1.6, v3()), 'fuego', 0xffffff); }
    deMar(t.gigante(G, new THREE.Matrix4(), { poda: false }));
  }
  // --- Los Dientes: agujas negras a los dos lados de las olas de lado, con luces de baliza; dicen lo deprisa que se va
  {
    const G: Pieza[] = [], mete = (s: number, x: number, y: number, g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 12) => { g.applyMatrix4(sitioEn(s, x, y)); pz(G, g, slot, tint, tile); };
    for (let s = 700, i = 0; s < 1640; s += 62, i++) { const d = i % 2 ? 1 : -1, cerca = i % 3 === 0, x = d * (cerca ? 42 + (i % 4) * 4 : 74 + ((i * 23) % 40)), h = cerca ? 26 + (i % 5) * 5 : 48 + ((i * 31) % 52), w = h * 0.24 + 4, g = new THREE.ConeGeometry(1, 1, 9, 7).translate(0, 0.5, 0), p = g.attributes.position!;
      for (let j = 0; j < p.count; j++) { const Y = p.getY(j), k = 1 + 0.34 * Math.sin(Y * 11 + i * 3 + p.getX(j) * 4) * Math.cos(p.getZ(j) * 5 + i); p.setXYZ(j, (p.getX(j) * k + Math.sin(i * 1.7) * Y * Y * 0.55) * w, Y * h * (0.95 + 0.1 * Math.sin(j * 2.3)), p.getZ(j) * k * w); } g.computeVertexNormals(); mete(s, x, -14, g, 'basalt', 0x3c4448); if (cerca) { mete(s + w * 0.6, x - d * w * 0.5, -10, roca(w * 0.8, 9, i, 0, 0), 'basalt', 0x343c40); mete(s, x + Math.sin(i * 1.7) * 0.55 * w, h - 14, box(1.6, 2.4, 1.6, v3()), 'fuego'); } }
    // la plataforma de petróleo que resiste entre las montañas, con la antorcha encendida
    const S = 2230, X = -150; for (const a of [-34, 34]) for (const c of [-30, 30]) { mete(S + c, X + a, 6, new THREE.CylinderGeometry(6, 7, 130, 14), 'concrete', 0x5a6468); for (const y of [10, 34]) mete(S + c * 0, X + a, y, box(2.4, 2.4, 60, v3()), 'steel', 0x4a5258); }
    mete(S, X, 72, box(92, 9, 82, v3()), 'metal_plate', 0x5a5a50); mete(S, X, 82, box(80, 3, 70, v3()), 'metal_plate', 0x6a4a28); for (let i = 0; i < 9; i++) { const h = 8 + ((i * 7) % 14); mete(S - 24 + (i % 3) * 24, X - 28 + Math.floor(i / 3) * 26, 83 + h / 2, box(18, h, 17, v3()), 'metal_painted', [0x6a6e6c, 0x6a3a20, 0x44545c][i % 3]!, 6); mete(S - 24 + (i % 3) * 24 - 8.8, X - 28 + Math.floor(i / 3) * 26, 84 + h * 0.6, box(12, 1.4, 0.5, v3()), 'fuego'); }
    for (let k = 0; k < 6; k++) for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const w = 11 - k * 1.6; mete(S + c * w, X + 14 + a * w, 97 + k * 13, box(1.3, 14, 1.3, v3()), 'steel', 0x6a5a30); mete(S + c * w, X + 14, 104 + k * 13, box(w * 2, 0.9, 0.9, v3()), 'steel', 0x6a5a30); } mete(S, X + 14, 176, box(3, 3, 3, v3()), 'fuego');
    { const g = box(2.2, 2.2, 70, v3(0, 0, -35)).applyMatrix4(new THREE.Matrix4().makeRotationX(0.6)); mete(S + 40, X + 30, 78, g, 'steel', 0x5a5248); } for (const [y, w, h] of [[121, 7, 13], [130, 4.6, 12], [138, 2.4, 10]] as const) mete(S + 98, X + 30, y, new THREE.SphereGeometry(1, 10, 8).scale(w, h, w), 'fuego');
    deMar(t.gigante(G, new THREE.Matrix4(), { poda: false }));
  }
  // --- barcos en la ola: dicen cuánto mide
  {
    const G: Pieza[] = []; for (const [s, an] of [[R0 + 150, 48], [C0 + 330, 78], [C0 + 700, 66]] as const) {
      const k = anillo(cu, s, o), z = an * GR, X = k.l.clone().multiplyScalar(Math.cos(z)).add(v3(0, Math.sin(z), 0)), Y = k.l.clone().multiplyScalar(-Math.sin(z)).add(v3(0, Math.cos(z), 0)), M = new THREE.Matrix4().makeBasis(X, Y, v3().crossVectors(X, Y)).setPosition(k.c.clone().addScaledVector(k.l, k.x + Math.sin(z) * (k.R - 1)).add(v3(0, k.y - Math.cos(z) * (k.R - 1), 0)));
      const B: [THREE.BufferGeometry, string, number][] = [[box(17, 3.2, 5.4, v3(0, 0.6, 0)), 'metal_painted', 0x8a2a20], [box(13, 0.6, 6, v3(-0.6, 2.4, 0)), 'metal_painted', 0xdadfdc], [box(5, 4, 4, v3(-3.5, 4.4, 0)), 'metal_painted', 0xe8ece8], [box(5.2, 1.1, 4.2, v3(-3.5, 5.1, 0)), 'fuego', 0xffffff], [box(0.35, 9, 0.35, v3(2.4, 6.6, 0)), 'steel', 0x606a70], [box(1, 1, 1, v3(2.4, 11.4, 0)), 'fuego', 0xffffff]]; for (const [g, sl, c] of B) pz(G, g.applyMatrix4(M), sl, c, 4);
    }
    deMar(t.gigante(G, new THREE.Matrix4(), { poda: false }));
  }
  // --- el carguero hundido: la pista lo cruza por dentro. Cuadernas, planchas que faltan, hélice y contenedores por el fondo
  {
    const G: Pieza[] = [], T2 = lv.blocks.find((k) => k.role === 'roof')!, A = T2.s0, Z = T2.s1, mete = (s: number, x: number, y: number, g: THREE.BufferGeometry, slot: string, tint: number) => { g.applyMatrix4(sitioEn(s, x, y)); pz(G, g, slot, tint, 7); };
    for (let s = A - 26, i = 0; s <= Z + 40; s += 11, i++) { const e = ss(Z + 60, Z - 40, s), w = 19 * (0.45 + 0.55 * e), roto = i % 5 === 3 || s < A - 10; for (const d of [-1, 1]) { mete(s, d * w, 8, box(1.4, 27 - (roto ? 9 : 0), 1.6, v3(0, roto ? -4 : 0, 0)), 'rust', 0x3a2c26); if (i % 3 === 0) mete(s, d * w * 0.5, 22.5, box(w, 1.3, 1.5, v3()), 'rust', 0x34261f); if (!roto) { const g = box(0.7, 13 + (i % 3) * 5, 10.4, v3(d * 0.9, (i % 3) * 2 - 1, 5.4)); mete(s, d * w, 6, g, 'metal_plate', i % 2 ? 0x2c1a18 : 0x26201e); } } }
    for (let i = 0; i < 5; i++) { const g = box(5, 26, 1.6, v3(0, 15, 0)).applyMatrix4(new THREE.Matrix4().makeRotationZ((i / 5) * Math.PI * 2)).applyMatrix4(new THREE.Matrix4().makeRotationY(0.5)); mete(A - 80, 44, 14, g, 'rust', 0x4a4030); } mete(A - 74, 44, 14, new THREE.CylinderGeometry(4, 5.5, 16, 16).rotateX(Math.PI / 2), 'rust', 0x40382c);
    const CO = [0x35160f, 0x12242e, 0x2c2c14, 0x162a1e]; for (let i = 0; i < 26; i++) { const x = (i % 2 ? 1 : -1) * (26 + ((i * 17) % 60)), g = box(6, 6, 15, v3()).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i * 0.7, i * 1.9, i * 0.4))); mete(A - 130 + i * 15, x, -9 - ((i * 7) % 9), g, 'metal_painted', CO[i % 4]!); }
    // la red de luz de la superficie, corriendo por el casco: una piel que suma, cuatro centímetros por fuera del hierro
    if (!MOVIL) {
      const pp: number[] = [], nn: number[] = [], v = v3(), n = v3(); for (const k of G) { const q0 = k.g.index ? k.g.toNonIndexed() : k.g, gp = q0.attributes.position!, gn = q0.attributes.normal!; for (let i = 0; i < gp.count; i++) { n.fromBufferAttribute(gn as any, i); v.fromBufferAttribute(gp as any, i).addScaledVector(n, 0.04); pp.push(v.x, v.y, v.z); nn.push(n.x, n.y, n.z); } if (q0 !== k.g) q0.dispose(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); propias.push(g);
      const red = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); red.name = 'cáusticas'; red.fog = false; redes.push(red);
      red.colorNode = Fn(() => { const w: V = positionWorld, N: V = attribute('normal', 'vec3'), l: V = length(w.sub(cameraPosition)); return causticas(w.xz.add(vec2(w.y.mul(0.22), w.y.mul(0.35))), time).mul(uFogSun.mul(0.8).add(uFogCol.mul(1.6))).mul(N.y.mul(0.55).add(0.5).max(0.06)).mul(exp(l.mul(-0.009))).mul(smoothstep(5, 30, l)).mul(uHondo).mul(1.35); })();
      const m = new THREE.Mesh(g, red); m.name = 'cáusticas del casco'; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false; m.renderOrder = 2; deMar(m); t.root.add(m); t.vis.push({ m, s0: A - 900, s1: Z + 120 });
    }
    deMar(t.gigante(G, new THREE.Matrix4(), { poda: false }));
  }
  // --- el puerto: dos espigones con luces, grúas y el pueblo encendido detrás de la meta
  {
    const G: Pieza[] = [], E = lv.length, mete = (s: number, x: number, y: number, g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 9) => { g.applyMatrix4(sitioEn(s, x, y)); pz(G, g, slot, tint, tile); };
    for (let s = E - 420, i = 0; s < E + 120; s += 30, i++) for (const d of [-1, 1]) { const x = d * (44 + Math.max(0, E - 150 - s) * 0.22); mete(s, x, -4, box(16, 13, 31, v3()), 'concrete', 0x4e5658); mete(s, x + d * 9, -5, roca(9, 7, i, 0, d), 'rock', 0x3e4649); if (i % 2) { mete(s, x, 8, box(0.6, 12, 0.6, v3()), 'steel', 0x505a60); mete(s, x - d, 14, box(2.6, 0.7, 1.2, v3()), 'fuego'); } }
    for (const [s, x, h] of [[E + 60, 120, 74], [E + 150, -130, 84], [E + 240, 150, 92], [E + 330, -170, 80]] as const) { const d = Math.sign(x); for (const a of [-9, 9]) for (const c of [-8, 8]) mete(s + c, x + a, h * 0.36, box(2, h * 0.8, 2, v3()), 'metal_painted', 0x6e3a1c); mete(s, x - d * 22, h * 0.76, box(96, 4, 5, v3()), 'metal_painted', 0x6e3a1c); mete(s, x, h * 0.95, box(3, h * 0.36, 3, v3()), 'metal_painted', 0x6e3a1c); mete(s, x - d * 66, h * 0.72, box(2, 2, 2, v3()), 'fuego'); mete(s, x, h * 1.14, box(2, 2, 2, v3()), 'fuego'); }
    for (let i = 0; i < 64; i++) { const fila = i % 4, x = (((i * 37) % 64) - 31.5) * 15, h = 14 + ((i * 29) % 17) + fila * 13, w = 13 + ((i * 11) % 9), s = E + 330 + fila * 46; mete(s, x, h / 2 - 4, box(w, h, 16, v3()), 'concrete', [0x6e6660, 0x5c6468, 0x74645a][i % 3]!, 7); for (let y = 6; y < h - 6; y += 6.5) for (const c of [-0.28, 0, 0.28]) if ((i * 7 + y * 3 + c * 50) % 5 > 1.7) mete(s - 8.3, x + c * w, y, box(1.7, 2.1, 0.4, v3()), 'fuego'); }
    deMar(t.gigante(G, new THREE.Matrix4(), { poda: false }));
  }
  // --- a la salida, la flota que aguarda a entrar en el puerto: tres barcos enormes, encendidos, que cabecean
  const flota: { m: THREE.Mesh; y: number; f: number }[] = [];
  const carguero = (tinte: number) => {
    const G: Pieza[] = [], casco = new THREE.BoxGeometry(24, 22, 170, 4, 4, 24), cp = casco.attributes.position!; for (let i = 0; i < cp.count; i++) { const y = cp.getY(i) / 22 + 0.5, z = cp.getZ(i) / 85, pr = Math.max(0, (-z - 0.62) / 0.38), po = Math.max(0, (z - 0.8) / 0.2), w = (1 - Math.pow(pr, 1.7) * (1 - 0.18 * y)) * (1 - po * po * 0.35) * (0.72 + 0.28 * Math.min(1, y * 2)); cp.setXYZ(i, cp.getX(i) * w, cp.getY(i) + (pr * pr * 6 + po * 1.5) * y, cp.getZ(i) - pr * y * 9); } casco.computeVertexNormals(); pz(G, casco.translate(0, 2, 0), 'metal_painted', tinte, 11);
    const cont = [0x24100b, 0x0c1a1f, 0x241f0e, 0x101d14, 0x1c2021]; for (let f = 0; f < 8; f++) for (let c = -1; c <= 1; c++) { const h = 2 + ((f * 5 + c * 3 + 9) % 4); for (let n = 0; n < h; n++) pz(G, box(6.6, 5.6, 12.6, v3(c * 7, 16 + n * 5.9, -58 + f * 14)), 'metal_painted', cont[(f * 3 + n * 2 + c + 5) % 5]!, 5); }
    pz(G, box(23, 26, 13, v3(0, 26, 63)), 'metal_painted', 0x1a1f20, 7); pz(G, box(29, 5, 9, v3(0, 41, 61)), 'metal_painted', 0x22282a, 6); pz(G, box(25, 0.8, 0.4, v3(0, 41.8, 56.3)), 'fuego'); pz(G, box(7, 15, 7, v3(0, 47, 72)), 'metal_painted', tinte, 6); pz(G, box(0.8, 17, 0.8, v3(0, 51, 60)), 'steel', 0x606a70); pz(G, box(0.8, 24, 0.8, v3(0, 28, -74)), 'steel', 0x606a70);
    for (let y = 17; y < 38; y += 4.2) for (let i = -4; i <= 4; i++) if (Math.abs(i * 7 + Math.round(y) * 3) % 5 > 2) pz(G, box(0.7, 0.6, 0.4, v3(i * 2.4, y, 56.3)), 'fuego'); for (const d of [-1, 1]) for (let i = 0; i < 11; i++) pz(G, box(0.4, 0.7, 1.6, v3(d * 12.2, 14.6, -52 + i * 10)), 'fuego'); for (const [y, z] of [[60, 60], [41, -74]] as const) pz(G, box(1.8, 1.8, 1.8, v3(0, y, z)), 'fuego'); return G;
  };
  for (const [s, x, k, giro, tinte] of [[boca() + 330, -190, 1.25, 0.35, 0x3c120e], [boca() + 560, 215, 1.5, -0.3, 0x10272f], [boca() + 950, -260, 1.6, 0.6, 0x2e2610]] as const) {
    const G = carguero(tinte), M = sitioEn(s, x, 2).multiply(new THREE.Matrix4().makeRotationY(giro)).multiply(new THREE.Matrix4().makeScale(k, k, k)), m = deMar(t.gigante(G, M, { poda: false })); if (m) { m.matrixAutoUpdate = true; m.matrix.decompose(m.position, m.quaternion, m.scale); m.rotation.order = 'YXZ'; m.rotation.setFromQuaternion(m.quaternion); flota.push({ m, y: m.position.y, f: s }); }
  }
  // --- el carguero que se traga: sube de costado por la cara mientras te acercas, llega al labio y se lo lleva por detrás
  const preso = MOVIL ? null : deMar(t.gigante(carguero(0x5a1c14), new THREE.Matrix4(), { poda: false })), SP = R0 + 60, kP = anillo(cu, SP, o), MP = new THREE.Matrix4(), EP = new THREE.Matrix4().makeScale(0.55, 0.55, 0.55); if (preso) preso.visible = false;
  const arrastra = (s: number, seg: number) => {
    if (!preso) return; const u = (s - SP + 900) / 840; preso.visible = u > 0 && u < 1.05; if (!preso.visible) return; const a = (14 + 108 * Math.pow(Math.max(0, u), 1.5)) * GR, r = kP.R - 5 + 40 * ss(0.84, 1.04, u) + Math.sin(seg * 0.9) * 0.8, y = 0.2 + 0.55 * u + Math.sin(seg * 0.5) * 0.05;
    const U = v3(-kP.l.x * Math.sin(a), Math.cos(a), -kP.l.z * Math.sin(a)), T = v3(kP.l.x * Math.cos(a), Math.sin(a), kP.l.z * Math.cos(a)), D = v3(-kP.l.z, 0, kP.l.x), Z = D.multiplyScalar(-Math.cos(y)).addScaledVector(T, -Math.sin(y)), X = v3().crossVectors(U, Z);
    MP.makeBasis(X, U, Z).setPosition(kP.c.x + kP.l.x * (kP.x + Math.sin(a) * r), kP.c.y + kP.y - Math.cos(a) * r, kP.c.z + kP.l.z * (kP.x + Math.sin(a) * r)).multiply(EP); preso.matrixAutoUpdate = false; preso.matrix.copy(MP); preso.matrixWorldNeedsUpdate = true;
  };
  // --- el canal del puerto: boyas de luz a los dos lados, roja y verde, y los pesqueros que vuelven a casa por fuera
  {
    const G: Pieza[] = [], E = lv.length, mete = (s: number, x: number, y: number, gira: THREE.Matrix4 | null, L: [THREE.BufferGeometry, string, number, number][]) => { const M = sitioEn(s, x, y); if (gira) M.multiply(gira); for (const [g, sl, c, tl] of L) pz(G, g.applyMatrix4(M), sl, c, tl); }, S0 = T1 + 1720;
    for (let s = S0, i = 0; s < E - 460; s += 74, i++) for (const d of [-1, 1]) {
      const c = d < 0 ? 0x7c1a12 : 0x14583a, R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.sin(i * 2.3 + d) * 0.16, i, Math.cos(i * 1.7 + d) * 0.16)), L: [THREE.BufferGeometry, string, number, number][] = [[new THREE.CylinderGeometry(3.1, 2.5, 2.6, 18), 'metal_painted', c, 4], [new THREE.TorusGeometry(3.15, 0.32, 8, 20).rotateX(Math.PI / 2).translate(0, 0.9, 0), 'steel', 0x181a1a, 2], [new THREE.CylinderGeometry(0.95, 0.95, 0.2, 12).translate(0, 7.4, 0), 'steel', 0x5a6266, 2], [new THREE.CylinderGeometry(0.42, 0.5, 1.2, 10).translate(0, 8.1, 0), 'fuego', 0xffffff, 2], [new THREE.ConeGeometry(0.8, 0.7, 10).translate(0, 9.1, 0), 'metal_painted', c, 2]];
      for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; const g = new THREE.CylinderGeometry(0.13, 0.13, 6.6, 6).translate(0, 3.3, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(0.2)).translate(1.9, 1.2, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(a)); L.push([g, 'steel', 0x5a6266, 2]); } mete(s, d * (30 + (i % 3) * 3), 0.4, R, L);
    }
    for (const [s, x, a] of [[S0 + 130, -72, 0.1], [S0 + 300, 84, -0.12], [S0 + 430, -96, 0.2], [S0 + 640, 70, -0.05]] as const) { const R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.09, Math.PI / 2 + a, 0.06)); mete(s, x, 1.5, R, [[box(21, 4.4, 6.6, v3(0, 0.6, 0)), 'metal_painted', x < 0 ? 0x1c3c4c : 0x5c1c14, 4], [box(5, 1.8, 5, v3(9, 3.4, 0)), 'metal_painted', 0x8a8e88, 4], [box(6, 5, 4.8, v3(-3.5, 5, 0)), 'metal_painted', 0x8a8e88, 4], [box(6.1, 1, 4.9, v3(-3.5, 6, 0)), 'fuego', 0xffffff, 4], [box(0.4, 11, 0.4, v3(3, 8, 0)), 'steel', 0x606a70, 4], [box(9, 0.3, 0.3, v3(-1, 11.5, 0)), 'steel', 0x606a70, 4], [box(1, 1, 1, v3(3, 13.8, 0)), 'fuego', 0xffffff, 4], [box(0.8, 0.8, 0.8, v3(-5.4, 11, 0)), 'fuego', 0xffffff, 4]]); }
    deMar(t.gigante(G, new THREE.Matrix4(), { poda: false }));
  }
  // --- bocanadas de agua: el humo de la cresta antes de caer, el reventón donde el labio pega contra el mar y el soplido con que el tubo escupe
  const gas = new Nubarron(q.blasts.texs, 76); gas.claro.value.setRGB(1.5, 1.95, 1.9); gas.sombra.value.setRGB(0.34, 0.56, 0.6); gas.luz.value.setRGB(0.24, 0.4, 0.4); if (!MOVIL) { gas.sombra.value.multiplyScalar(0.3); gas.luz.value.multiplyScalar(0.35); } gas.mesh.userData.mar = true; t.root.add(gas.mesh); const o2 = new Float64Array(12), azar = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }, CAPA = [RACIMO, HONGO, SUELTO, BOLA];
  /** Un punto de la ola: metro, grados desde el pie y metros hacia dentro. */
  const enOla = (s: number, g: number, dentro: number, p: { x: number; y: number; z: number }) => { const k = anillo(cu, s, o2), r = k.R - dentro, x = k.x + Math.sin(g * GR) * r; p.x = k.c.x + k.l.x * x; p.y = k.c.y + k.y - Math.cos(g * GR) * r; p.z = k.c.z + k.l.z * x; };
  const nubes = (s: number, seg: number, cam: THREE.Vector3) => {
    const M = golpe(), Z = boca(); if (s < C0 - 200 || s > Z + 330) { gas.mesh.visible = false; return; } const borde = cierra(s), fu = (MOVIL ? 1 : 0.17) * (1 - 0.74 * ss(Z - 40, Z + 5, s)); gas.claro.value.setRGB(1.5 * fu, 1.95 * fu, 1.9 * fu); // fuera ya no lo alumbra el tubo: a pleno color quemaba
    const tapa = MOVIL ? 1 : 0.6; gas.L.forEach((p, i) => {
      const a = azar(i, 1), b2 = azar(i, 2), c = azar(i, 3); p.op = 0; p.calor = 0; p.espejo = i & 1 ? 1 : -1; p.capa = CAPA[i % 4]!; p.gira = a * 6.28 + seg * 0.15 * p.espejo;
      if (i < 26) { // cresta: humo que el viento arranca y se queda atrás
        const paso = 22, base = Math.floor((s + 30) / paso) + i, z = base * paso + (azar(base, 5) - 0.5) * 16; if (z > M + 130 || (z > M - 160 && z < borde + 4) || z < C0 - 150) return; const v = (seg * 0.55 + azar(base, 6)) % 1, k = anillo(cu, z, o2); enOla(z + v * 14, Math.min(k.g, 166) - 4 - v * 16, -3 - v * 17, p); p.r = 5 + v * 13; p.h = 0.8; p.f = 14 + v * 40; p.rompe = 0.12 + v * 0.35 + (1 - tapa) * 0.4; p.op = 0.7 * tapa * ss(0, 0.15, v) * (1 - ss(0.5, 1, v)) * ss(s + 620, s + 420, z); return;
      }
      if (i < 54) { // donde el labio pega: revienta hacia arriba por el lado izquierdo, nunca sobre la calzada
        const paso = 15, base = Math.floor((s - 25) / paso) + (i - 26), z = base * paso + (azar(base, 5) - 0.5) * 9; if (z < M - 100 || z > Z - 40) return; const u = (borde - 128 - z) / 170; if (u < 0 || u > 1.6) return; const k = anillo(cu, z, o2); enOla(z, 300 + u * 6 - azar(base, 7) * 12, 1 + 5 * u, p); p.y += 9 * u - 7 * u * u; p.r = (3.5 + 7 * Math.sqrt(u)) * Math.min(1, k.R / 30); p.h = 1.15; p.f = 10 + u * 32; p.rompe = 0.05 + u * 0.3 + (1 - tapa) * 0.4; p.op = 0.95 * tapa * ss(0, 0.08, u) * (1 - ss(0.7, 1.6, u)); return;
      }
      const u = (s - (Z - 26) - a * 60) / 150; if (u < 0 || u > 1.4) return; // el soplido: sale con la nave, por fuera de la calzada, y se abre
      const g2 = (i / 22) * 6.283 * 3 + b2, z = Z - 10 + c * 40 + u * 175, r = 19 + 34 * Math.sqrt(u) + 8 * b2; cu.at(z, 0, 0, o2, true, false); const x = Math.sin(g2) * r, y = 10 + Math.cos(g2) * r * 0.8; if (y < 6 && Math.abs(x) < 24) return; const l = Math.hypot(o2[11]!, o2[9]!) || 1; p.x = o2[0]! - (o2[11]! / l) * x; p.y = o2[1]! + y; p.z = o2[2]! + (o2[9]! / l) * x; p.r = 5 + 15 * Math.sqrt(u); p.h = 1; p.f = 10 + u * 34; p.rompe = 0.06 + u * 0.35; p.op = 0.6 * ss(0, 0.06, u) * (1 - ss(0.35, 1.1, u));
    }); gas.pinta(cam);
  };
  q.remate({ at: golpe(), dentro: boca() - golpe() - 10, aviso: 380, voz: 'agua', cristal: 'agua', tinte: MOVIL ? [0.62, 1.05, 0.96] : [0.66, 0.96, 0.98], sombra: MOVIL ? 0.85 : 1, sacude: MOVIL ? 1 : 1.3, dentroLuz: 0.8, luz: 0.2, foto: 0.3 });
  // --- lo que pasa: truenos en metros fijos, el agua que cae del labio y el rompiente que viene detrás
  const RAYOS = [180, 640, 1240, 1760, 2230, R0 + 60, R0 + 420, R1 + 90, C0 + 60, C0 + 520, T0 + 40, golpe() - 200, T1 + 420, T1 + 900, lv.length - 900, lv.length - 420], blanco = new THREE.Color(0.5, 0.62, 0.64), p = v3(), va = v3(); let antes = -1, luz = 0, seg0 = 0, ruge = 0;
  const cae = (z: number, x: number, y: number, n: number, size: number, tira = 0.02) => { cu.at(z, x, y, o, true); p.set(o[0]!, o[1]!, o[2]!); va.set(o[9]!, o[10]!, o[11]!).multiplyScalar(70); va.y -= 8; q.polvo.P.emit({ p, n, v: va, vel: 14, spread: 14, color: blanco, alpha: 0.16, size, life: 1.1, grav: 20, drag: 0.5, stretch: tira }); };
  return {
    mueve: (s, seg, cam) => {
      const dt = Math.min(0.1, Math.max(0, seg - seg0)); seg0 = seg; uDt.value = dt; uNave.value = s; { const k = cierra(s), M = golpe(), Z = boca(), v = (s - M + 40) / 128, f = v - Math.floor(v); uCae.value.set(k, Math.abs(k - uCae.value.x) > 40 ? k : uCae.value.x); uDentro.value = ss(M - 50, M + 20, s) * (1 - ss(Z - 40, Z + 10, s)); uFaro.value.set(s + 250 - f * 330, uDentro.value * Math.sin(Math.PI * Math.min(1, f * 1.15)) * 1.15); } for (const b of flota) { b.m.visible = s > golpe() && s < b.f + 260; b.m.position.y = b.y + Math.sin(seg * 0.7 + b.f) * 2.2; b.m.rotation.z = Math.sin(seg * 0.55 + b.f) * 0.045; b.m.rotation.x = Math.sin(seg * 0.62 + b.f * 2) * 0.022; } nubes(s, seg, cam as THREE.Vector3); arrastra(s, seg); { const M = golpe(); uTubE.value = ss(C0 + 500, M - 200, s) * (1 - ss(boca() - 40, boca() + 10, s)); uPeso.value = ss(M - 300, M - 60, s) * (1 - ss(M - 5, M + 50, s)); uSorbe.value = 120 * ss(M - 330, M, s); } uHora.value = q.estado()?.t ?? seg; if (Math.abs(s - antes) > 60) antes = s;
      for (const r of RAYOS) if (antes < r && s >= r) { luz = 1; q.suena('thunder', 0.5, 260); } antes = s; luz = Math.max(0, luz - dt * 1.5); uRayo.value = luz * (Math.sin(luz * 46) > -0.35 ? 1 : 0.3);
      for (let i = 0; i < luces.length; i++) { luces[i]!.rotation.y = seg * 0.9 + i * 1.7; luces[i]!.visible = i ? s > lv.length - 1500 : s < 1300; }
      if (!MOVIL && s > golpe() - 8 && s < golpe() + 70 && dt > 0) { cae(s + 60, -18, 30, 2000 * dt, 0.42, 0.09); cae(s + 45, 16, 30, 1500 * dt, 0.36, 0.09); }
      if (s > golpe() - 60 && s < boca() + 20 && dt > 0) { const x = s > T1 - 120 ? 14 : 22; cae(s - 40, -x, 26, 400 * dt, 1.3); cae(s - 40, x, 22, 300 * dt, 1.1); cae(s + 70, -x, 24, 200 * dt, 0.35); cae(s + 80, x * 0.8, 25, 160 * dt, 0.3); ruge -= dt; if (ruge < 0) { ruge = 0.9; q.suena('collapse', -0.3, 60); q.tiembla(0.12); } }
    },
    tira: () => { for (const g of propias) g.dispose(); for (const m of redes) m.dispose(); gas.mesh.geometry.dispose(); (gas.mesh.material as THREE.Material).dispose(); haz.dispose(); uRayo.value = 0; },
  };
};
export default monta;
