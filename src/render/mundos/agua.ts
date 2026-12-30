// El mar de Marejada. La altura junto a la pista es la de `ola.ts`; mar adentro las crestas se doblan, crecen y se cruzan con otras. Una malla y un sombreador propio: ni luces ni sombras de escena.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uBolt, uFogCol, uFogSun, uSun, uZen } from '../environment.ts';
import { cieloAgua, n1, nd, uAbismo, uAgua, uHondo, uNoche, uTemp } from './temporal.ts';
import { blancoEspuma, contraluz, destello, espuma, espumaEn, oleaje, refleja, rizoEn } from '../mar.ts';
const { Fn, If, abs, cameraPosition, dot, exp, float, length, max, min, mix, normalize, positionGeometry, positionPrevious, positionWorld, pow, reflect, sign, sin, smoothstep, time, varying, vec2, vec3, vec4 } = TSL as any;
type V = any;
/** Lo que presta `ola.ts`: posición y rumbo de la nave, nivel del mar, huecos, y altura (ahora, pendiente, antes) y tamaño de la ola en un metro. */
export interface Ondas { uS: V; uP: V; uF: V; uN: V; uH: V[]; fase: V; ola(s: V): V; sube(s: V): V }
export const LUZ = { fog: uFogCol, sol: uFogSun, zen: uZen, dir: uSun, bolt: uBolt };

/** Metros de más que se retrasa la ola según lo lejos que se está del eje: así la cresta es un frente quebrado y no una regla. */
const dobla = (x: V, s: V): V => { const k = smoothstep(30, 420, abs(x)); return n1(vec2(x.mul(0.0042), s.mul(0.0011).add(5))).sub(0.5).mul(230).mul(k); };
/** Altura del mar en el sitio (x del eje, metro s): x ahora, y antes, z lo que mide allí la ola. */
export const altura = (O: Ondas, x: V, s: V): V => {
  const ax = abs(x), lejos = smoothstep(26, 260, ax).toVar(), s2 = s.add(dobla(x, s)).toVar(), o = O.ola(s2).toVar(), A = O.sube(s2).toVar(), t = time;
  const lado = n1(vec2(x.mul(0.0065), s.mul(0.0032))).mul(1.5).add(0.45), k = mix(float(1), lado, lejos); // unas montañas más altas que otras
  // mar de fondo cruzado, que manda lejos, y olas del viento, que empiezan donde acaba la pista; las grandes, melladas: vistas desde el valle eran una raya recta
  const m = oleaje(vec2(x, s), t).toVar(), cruz = m.x.mul(mix(float(15), float(48), uTemp)).mul(smoothstep(45, 330, ax)).add(n1(vec2(x.mul(0.024).add(t.mul(0.03)), s.mul(0.012))).sub(0.42).mul(A).mul(0.5).mul(smoothstep(32, 110, ax)));
  const c1 = m.y.mul(mix(float(4.6), float(12), uTemp)).mul(smoothstep(17, 60, ax));
  const base = float(-2.6).sub(smoothstep(16, 60, ax).mul(1.5)).sub(lejos.mul(A).mul(0.12)); return vec3(o.x.mul(k).add(cruz).add(c1).add(base), o.z.mul(k).add(cruz).add(c1).add(base), max(A, 5).add(smoothstep(45, 330, ax).mul(mix(float(13), float(34), uTemp))));
};

export function agua9(O: Ondas): THREE.Mesh {
  const g = new THREE.PlaneGeometry(1, 1, 128, 440).rotateX(-Math.PI / 2), m = new THREE.MeshBasicNodeMaterial(); m.name = 'marejada'; m.side = THREE.DoubleSide;
  const q = positionGeometry, u = q.x.mul(2), a = abs(u), x: V = sign(u).mul(a.mul(80).add(a.pow(3).mul(420)).add(a.pow(9).mul(4500))), v = q.z.negate().add(0.5), dl: V = v.mul(1000).sub(240).add(v.pow(5).mul(900)).add(v.pow(16).mul(5200));
  const lado = vec3(O.uF.z.negate(), 0, O.uF.x), s: V = O.uS.x.add(dl), W = O.uP.add(O.uF.mul(dl)).add(lado.mul(x));
  const h = altura(O, x, s).toVar(), e = 1.6, hx = altura(O, x.add(e), s).x.sub(h.x).div(e), hs = altura(O, x, s.add(e)).x.sub(h.x).div(e);
  m.positionNode = Fn((_: any, b: any) => { const n = (y: V, c: V) => vec3(W.x, y.add(c), W.z); if (b.needsPreviousData?.()) positionPrevious.assign(n(h.y, O.uN.y)); return n(h.x, O.uN.x); })();
  // donde la cresta se dobla nace la espuma, y se queda: se mira también dónde estaba la cresta hace un rato
  const doblada = (hace: number): V => { const m = oleaje(vec2(x, s), time.sub(hace)); return smoothstep(0.04, 0.3, m.y.mul(0.72).add(m.x.mul(0.4))); };
  const rastro = max(max(doblada(0), doblada(0.7).mul(0.8)), max(doblada(1.6).mul(0.62), doblada(2.9).mul(0.42)));
  const vP: V = varying(vec4(x, s, h.x, rastro)), vG: V = varying(vec3(hx, hs, h.z));
  const luz = Fn(() => {
    const P = positionWorld, D = P.sub(cameraPosition).toVar(), l = length(D).toVar(), dir = D.div(l).toVar(), X = vP.x.toVar(), S = vP.y.toVar(), t = time, cerca = smoothstep(260, 40, l).toVar(), medio = smoothstep(2400, 200, l).toVar(), T = uTemp, p = vec2(X, S).toVar();
    // el mismo rizo a tres tamaños; el que ya no cabe en un punto no se pierde: pasa a ser aspereza
    const a1 = rizoEn(p, 149, vec2(t.mul(1.2), t.mul(5.5))).toVar(), a2 = rizoEn(vec2(p.x.add(p.y.mul(0.4)), p.y.sub(p.x.mul(0.4))), 43, vec2(t.mul(-1.6), t.mul(3.4))).toVar(), a3 = rizoEn(vec2(p.x.sub(p.y.mul(0.7)), p.y.add(p.x.mul(0.7))), 9.7, vec2(t.mul(1.1), t.mul(1.9))).toVar();
    const fz = mix(float(0.075), float(0.125), T).toVar(), gr = vG.xy.add(a1.xy.mul(fz)).add(a2.xy.mul(fz.mul(0.95))).add(a3.xy.mul(fz.mul(0.8)).mul(cerca)).toVar(), asp = mix(fz.mul(1.7), float(0.05), smoothstep(1500, 40, l)).toVar();
    const al = (g: V): V => normalize(lado.mul(g.x.negate()).add(O.uF.mul(g.y.negate())).add(vec3(0, 1, 0))), Nn = al(gr).toVar(), abajo = smoothstep(0.02, -0.02, cameraPosition.y.sub(P.y).mul(uHondo)).mul(uHondo).toVar(), c: V = vec3(0).toVar();
    If(abajo.lessThan(0.999), () => {
      const nv = max(dot(Nn, dir.negate()), 0.03).toVar(), fr = refleja(nv, asp).toVar(), R = reflect(dir, Nn).toVar(); R.y.assign(abs(R.y).add(asp.mul(0.35)).add(0.015)); R.assign(normalize(R));
      const alto = vP.z.add(3).div(vG.z).toVar(), fino = smoothstep(-0.15, 1, alto.add(a1.z.sub(0.5).mul(0.5)).add(a2.z.sub(0.5).mul(0.3))).toVar();
      const cie = cieloAgua(R, LUZ).mul(espumaEn(R.xz.div(R.y.add(0.25)), 5.5).w.mul(0.7).add(0.62)), chispa = a3.z.mul(0.5).mul(cerca).add(a2.z.mul(mix(float(1), float(0.5), cerca))).add(a1.w.mul(0.12)), br = uFogSun.mul(destello(R, uSun, asp, chispa)).mul(uNoche.mul(0.45).oneMinus());
      const pasa = contraluz(dir, Nn, uSun, fino).mul(a2.z.mul(a1.z).mul(2.6).add(0.3)).toVar(), luzD = uFogSun.mul(0.8).add(uFogCol.mul(0.7)).add(vec3(0.4, 0.5, 0.7).mul(uBolt)).toVar(), dentro = uAbismo.mul(fino.mul(1.5).add(0.35)).mul(uFogCol.mul(2.2).add(uFogSun.mul(0.4)).add(0.1)).add(uAgua.mul(pasa).mul(luzD));
      c.assign(mix(dentro, cie, fr).add(br));
      // espuma: la que deja la cresta, la de la ola grande que se dobla, vetas del viento cara abajo, el roce con la pista y los bordes de los huecos
      const corro = espumaEn(p.add(vec2(0, t.mul(2))), 310, 520).w.toVar(), cresta = smoothstep(0.8, 1.16, alto.add(a1.z.sub(0.5).mul(0.9)).add(corro.sub(0.5).mul(0.3))).mul(mix(float(0.36), float(0.7), T)), rast = vP.w.mul(smoothstep(20, 60, abs(X))).mul(mix(float(0.34), float(0.72), T)).mul(corro.mul(0.9).add(0.4)), veta = smoothstep(0.62, 0.95, espumaEn(p, 38, 420).w).mul(mix(float(0.1), float(0.42), T)).mul(smoothstep(-0.2, 0.6, alto).mul(0.7).add(0.3)), calma = smoothstep(0.7, 1, corro).mul(mix(float(0.12), float(0.3), T));
      const roce = smoothstep(9, 0, abs(abs(X).sub(16.5))).mul(0.5); let borde: V = float(0); for (const k of O.uH) borde = borde.max(smoothstep(4, 0, abs(abs(S.sub(k.x.add(k.y).mul(0.5))).sub(k.y.sub(k.x).mul(0.5))).sub(1)).mul(k.z)); borde = borde.mul(smoothstep(24, 14, abs(X)));
      const cubre = min(max(max(cresta, rast), max(roce, borde)).add(veta).add(calma), 0.76).toVar(), e = espuma(p.add(a2.xy.mul(0.25)), cubre, cerca).toVar(), hayE = smoothstep(0.02, 0.1, cubre).toVar(), x = e.x.mul(hayE).toVar();
      const Ne = al(vG.xy.add(a2.xy.mul(fz)).sub(e.zw.mul(mix(float(0.5), float(1.5), cerca)))).toVar();
      c.addAssign(uAgua.mul(luzD).mul(e.y.mul(hayE).mul(0.2))); // burbujas por debajo: agua lechosa alrededor de lo blanco
      c.assign(mix(c, blancoEspuma(Ne, uSun, uFogSun.mul(uNoche.mul(0.4).oneMinus()).mul(1.3), uFogCol.mul(1.7).add(uFogSun.mul(0.1)).add(vec3(0.6, 0.7, 0.9).mul(uBolt.mul(0.8))), x).mul(0.86), x.mul(0.96)));
    });
    // abajo: el techo de agua. Por la ventana de Snell se ve el cielo temblando; fuera de ella, espejo oscuro
    If(abajo.greaterThan(0.001), () => {
      const q1 = nd(p.mul(0.11).add(vec2(t.mul(0.4), t.mul(0.7)))).toVar(), q2 = nd(p.mul(0.37).add(vec2(t.mul(-0.9), t.mul(1.1)))).toVar(), e2 = float(1).sub(abs(n1(p.mul(0.16).add(q2.x.mul(0.5)).add(vec2(0, t.mul(0.1)))).mul(2).sub(1))), e3 = float(1).sub(abs(q2.x.mul(2).sub(1))), nb = vG.xy.add(q1.yz.mul(0.286)).add(q2.yz.mul(0.31)).mul(0.8);
      const ven = smoothstep(0.5, 0.82, dir.y.add(nb.x.mul(0.22)).add(nb.y.mul(0.22))), hebras = pow(e3, 7).add(pow(e2, 9).mul(0.7)), cielo = uFogSun.mul(0.8).add(uFogCol.mul(2.2)), techo = mix(uFogCol.mul(1.55), cielo, ven).add(uFogSun.mul(hebras).mul(ven.mul(0.9).add(0.35))).add(uFogSun.mul(pow(max(dot(dir, uSun), 0), 14).mul(1.6)));
      c.assign(mix(c, techo, abajo));
    });
    return c;
  })();
  m.colorNode = luz; void exp; void min; void sin;
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.receiveShadow = o.castShadow = false; o.name = 'marejada'; return o;
}
/** Piel de una ola suelta (la que entra de lado), con la luz del mar: `alto` de 0 a 1 por la cara, `esp` lo blanca que va. */
export const pielOla = (N0: V, alto: V, esp: V, w: V): V => Fn(() => {
  const D = positionWorld.sub(cameraPosition).toVar(), dir = normalize(D).toVar(), cerca = smoothstep(260, 30, length(D)).toVar(), p = vec2(w.x, w.y.add(w.z.mul(26)).sub(time.mul(13))).toVar(), a = rizoEn(p.mul(vec2(1, 0.75)).add(vec2(p.y.mul(0.35), 0)), 47).toVar(), b = rizoEn(p.mul(vec2(1, 0.6)).add(a.xy.mul(1.6)), 15).toVar(), inc = a.xy.mul(0.5).add(b.xy.mul(0.4)).toVar(), n0 = normalize(vec3(N0)).toVar(), largo = normalize(vec3(n0.z.negate(), 0, n0.x)).toVar();
  const N = normalize(n0.sub(largo.mul(inc.x.mul(0.55))).sub(vec3(0, inc.y.mul(0.45), 0))).toVar(), R = reflect(dir, N).toVar(); R.y.assign(abs(R.y).add(0.03)); const fr = refleja(max(dot(N, dir.negate()), 0.02), 0.1);
  const hay = smoothstep(0.15, 1, esp).mul(0.72).add(smoothstep(0.55, 1, espumaEn(p, 90, 160).w).mul(0.3)).min(0.88), e = espuma(p, hay, cerca, 1.9).toVar(), fino = alto.mul(alto).mul(a.z.mul(0.9).add(0.45)).toVar();
  const luzA = uFogSun.mul(0.8).add(uFogCol).add(uBolt.mul(0.5)), fondo = mix(vec3(uAbismo).mul(0.6), vec3(uAgua), fino.clamp(0, 1)).mul(luzA).add(vec3(uAgua).mul(e.y).mul(luzA).mul(0.25)), c = mix(fondo, cieloAgua(R, LUZ), fr).add(uFogSun.mul(destello(R, uSun, cerca.mul(-0.03).add(0.23), b.z)).mul(0.35));
  return mix(c, blancoEspuma(normalize(n0.add(largo.mul(e.z)).add(vec3(0, e.w.mul(0.8), 0))), uSun, uFogSun.mul(1.1), uFogCol.mul(1.35).add(uFogSun.mul(0.12)).add(uBolt.mul(0.4)), e.x), e.x.mul(0.93));
})();
