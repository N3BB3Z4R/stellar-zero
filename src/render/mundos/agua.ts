// El mar de Marejada. La altura junto a la pista es la de `ola.ts`; mar adentro las crestas se doblan, crecen y se cruzan con otras. Una malla y un sombreador propio: ni luces ni sombras de escena.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uBolt, uFogCol, uFogSun, uSun, uZen } from '../environment.ts';
import { cieloAgua, n1, nd, uHondo, uNoche, uTemp } from './temporal.ts';
const { Fn, abs, cameraPosition, dot, exp, float, length, max, min, mix, normalize, positionGeometry, positionPrevious, positionWorld, pow, reflect, sign, sin, smoothstep, time, varying, vec2, vec3 } = TSL as any;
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
  const d = nd(vec2(x.mul(0.0075).add(t.mul(0.05)), s.mul(0.0105).add(t.mul(0.09)))).x, cru = float(1).sub(abs(d.mul(2).sub(1))), cruz = cru.mul(cru).mul(mix(float(7), float(30), uTemp)).mul(smoothstep(45, 330, ax)).add(n1(vec2(x.mul(0.024).add(t.mul(0.03)), s.mul(0.012))).sub(0.42).mul(A).mul(0.5).mul(smoothstep(32, 110, ax))); // mar cruzada, de cresta aguda; y las grandes, melladas: vistas desde el valle eran una raya recta
  const c1 = n1(vec2(x.mul(0.042).sub(t.mul(0.35)), s.mul(0.055).add(t.mul(0.5)))).sub(0.5).mul(mix(float(2.6), float(6.5), uTemp)).mul(smoothstep(17, 60, ax));
  const base = float(-2.6).sub(smoothstep(16, 60, ax).mul(1.5)).sub(lejos.mul(A).mul(0.12)); return vec3(o.x.mul(k).add(cruz).add(c1).add(base), o.z.mul(k).add(cruz).add(c1).add(base), max(A, 5).add(smoothstep(45, 330, ax).mul(mix(float(13), float(34), uTemp))));
};

export function agua9(O: Ondas): THREE.Mesh {
  const g = new THREE.PlaneGeometry(1, 1, 128, 440).rotateX(-Math.PI / 2), m = new THREE.MeshBasicNodeMaterial(); m.name = 'marejada'; m.side = THREE.DoubleSide;
  const q = positionGeometry, u = q.x.mul(2), a = abs(u), x: V = sign(u).mul(a.mul(80).add(a.pow(3).mul(420)).add(a.pow(9).mul(4500))), v = q.z.negate().add(0.5), dl: V = v.mul(1000).sub(240).add(v.pow(5).mul(900)).add(v.pow(16).mul(5200));
  const lado = vec3(O.uF.z.negate(), 0, O.uF.x), s: V = O.uS.x.add(dl), W = O.uP.add(O.uF.mul(dl)).add(lado.mul(x));
  const h = altura(O, x, s).toVar(), e = 1.6, hx = altura(O, x.add(e), s).x.sub(h.x).div(e), hs = altura(O, x, s.add(e)).x.sub(h.x).div(e);
  m.positionNode = Fn((_: any, b: any) => { const n = (y: V, c: V) => vec3(W.x, y.add(c), W.z); if (b.needsPreviousData?.()) positionPrevious.assign(n(h.y, O.uN.y)); return n(h.x, O.uN.x); })();
  const vP: V = varying(vec3(x, s, h.x)), vG: V = varying(vec3(hx, hs, h.z));
  const luz = Fn(() => {
    const P = positionWorld, D = P.sub(cameraPosition).toVar(), l = length(D).toVar(), dir = D.div(l).toVar(), X = vP.x.toVar(), S = vP.y.toVar(), t = time, cerca = smoothstep(700, 60, l).toVar(), medio = smoothstep(2200, 300, l).toVar(), T = uTemp;
    // rizo del viento en tres tamaños; de lejos solo queda el grande
    const p = vec2(X, S), a1 = nd(p.mul(0.11).add(vec2(t.mul(0.4), t.mul(0.7)))).toVar(), a2 = nd(p.mul(0.37).add(vec2(t.mul(-0.9), t.mul(1.1)))).toVar(), a3 = nd(p.mul(1.25).add(vec2(t.mul(1.6), t.mul(1.9)))).toVar();
    const gr = vG.xy.add(a1.yz.mul(0.11 * 2.6).mul(medio)).add(a2.yz.mul(0.37 * 0.85).mul(cerca.mul(0.8).add(0.2))).add(a3.yz.mul(1.25 * 0.16).mul(cerca)).toVar();
    const N0 = normalize(lado.mul(gr.x.negate()).add(O.uF.mul(gr.y.negate())).add(vec3(0, 1, 0))).toVar(), abajo = smoothstep(0.02, -0.02, cameraPosition.y.sub(P.y).mul(uHondo)).mul(uHondo).toVar(), N = N0;
    const nv = max(dot(N, dir.negate()), 0.02), fr = pow(nv.oneMinus(), 5).mul(0.95).add(0.025).toVar(), R = reflect(dir, N).toVar(); R.y.assign(abs(R.y).add(0.02));
    // arriba: reflejo del cielo, estela del sol y la ola a contraluz, verde por dentro
    const alto = vP.z.add(3).div(vG.z).toVar(), sol = max(dot(R, uSun), 0).toVar(), brillo = uFogSun.mul(pow(sol, 260).mul(7).add(pow(sol, 26).mul(0.38))).mul(uNoche.mul(0.55).oneMinus());
    const hacia = max(dot(normalize(vec3(dir.x, 0, dir.z)), normalize(vec3(uSun.x, 0, uSun.z))), 0), fino = smoothstep(-0.1, 1, alto).toVar(), cara = smoothstep(0.02, 0.55, dot(N, dir.negate()).add(vG.y.negate().mul(0.35)));
    const verde = vec3(0.03, 0.36, 0.25).mul(fino.mul(fino)).mul(cara).mul(pow(hacia, 2.5).mul(1.7).add(0.32)).mul(uFogSun.mul(0.75).add(uFogCol.mul(0.6)).add(vec3(0.4, 0.5, 0.7).mul(uBolt)));
    const fondo = mix(vec3(0.006, 0.026, 0.034), vec3(0.018, 0.085, 0.085), fino).mul(uFogCol.mul(1.6).add(0.12)); let c: V = mix(fondo.add(verde), cieloAgua(R, LUZ), fr).add(brillo);
    // espuma: cresta que rompe, vetas que bajan por la cara, red de encaje en lo revuelto y roce con la pista
    const e1 = n1(vec2(X.mul(0.21).add(a1.x.mul(1.4)), S.mul(0.05).sub(t.mul(0.12)))).toVar(), e2 = float(1).sub(abs(n1(p.mul(0.16).add(a2.x.mul(0.5)).add(vec2(0, t.mul(0.1)))).mul(2).sub(1))).toVar(), e3 = float(1).sub(abs(a2.x.mul(2).sub(1)));
    const cresta = smoothstep(0.66, 1.06, alto.add(a1.x.sub(0.5).mul(0.34))).mul(mix(float(0.55), float(1), T)), veta = smoothstep(0.62, 0.9, e1).mul(smoothstep(0.05, 0.8, alto)).mul(mix(float(0.12), float(0.8), T)), red = smoothstep(0.8, 0.98, e2.mul(0.7).add(e3.mul(0.32))).mul(mix(float(0.22), float(0.75), T)).mul(medio);
    const roce = smoothstep(9, 0, abs(abs(X).sub(16))).mul(0.8); let borde: V = float(0); for (const k of O.uH) borde = borde.max(smoothstep(4, 0, abs(abs(S.sub(k.x.add(k.y).mul(0.5))).sub(k.y.sub(k.x).mul(0.5))).sub(1)).mul(k.z)); borde = borde.mul(smoothstep(24, 14, abs(X)));
    const suma = cresta.mul(0.95).add(veta).add(red.mul(0.8)).add(roce).add(borde.mul(1.2)), esp = smoothstep(0.34, 0.95, suma.mul(a3.x.mul(0.55).mul(cerca).add(a2.x.mul(0.5)).add(0.5))).toVar();
    const blanca = uFogCol.mul(1.15).add(uFogSun.mul(max(dot(N, uSun), 0).mul(0.55).add(pow(hacia, 4).mul(0.16)))).add(vec3(0.6, 0.7, 0.9).mul(uBolt.mul(0.8))).mul(0.82); c = mix(c, blanca, esp.mul(0.94));
    // abajo: el techo de agua. Por la ventana de Snell se ve el cielo temblando; fuera de ella, espejo oscuro
    const arr = dir.y.toVar(), nb = vec2(gr.x, gr.y).mul(0.8), ven = smoothstep(0.5, 0.82, arr.add(nb.x.mul(0.22)).add(nb.y.mul(0.22))), hebras = pow(e3, 7).add(pow(e2, 9).mul(0.7)), cielo = uFogSun.mul(0.8).add(uFogCol.mul(2.2)), techo = mix(uFogCol.mul(1.55), cielo, ven).add(uFogSun.mul(hebras).mul(ven.mul(0.9).add(0.35))).add(uFogSun.mul(pow(max(dot(dir, uSun), 0), 14).mul(1.6)));
    return mix(c, techo, abajo);
  })();
  m.colorNode = luz; void exp; void min; void sin;
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.receiveShadow = o.castShadow = false; o.name = 'marejada'; return o;
}
/** Piel de una ola suelta (la que entra de lado), con la luz del mar: `alto` de 0 a 1 por la cara, `esp` lo blanca que va. */
export const pielOla = (N0: V, alto: V, esp: V, w: V): V => Fn(() => {
  const D = positionWorld.sub(cameraPosition).toVar(), dir = normalize(D).toVar(), g1 = nd(vec2(w.x.mul(0.13), w.y.mul(0.2).sub(time.mul(0.6)))).toVar(), g2 = nd(vec2(w.x.mul(0.6).add(g1.x.mul(1.6)), w.y.mul(0.55).sub(time.mul(1.9)))).toVar(), N = normalize(vec3(N0).add(vec3(g1.y.add(g2.y).mul(0.24), g2.x.sub(0.5).mul(0.5), g1.z.add(g2.z).mul(0.24)))).toVar(), R = reflect(dir, N).toVar(); R.y.assign(abs(R.y).add(0.03)); const fr = pow(max(dot(N, dir.negate()), 0.02).oneMinus(), 5).mul(0.9).add(0.03), hilo = n1(vec2(w.x.mul(1.1).add(g1.x.mul(5)), w.y.mul(0.24).sub(time.mul(2.6)))).mul(0.6).add(g2.x.mul(0.4)).toVar(), veta = smoothstep(0.6, 0.88, hilo).mul(smoothstep(0.4, 0.75, g1.x)).mul(0.5) /* a corros: en rayas seguidas parecía plástico */, enc = float(1).sub(abs(n1(vec2(w.x.mul(0.16).add(hilo), w.y.mul(0.22).add(w.z.mul(5)).sub(time.mul(1.4)))).mul(2).sub(1))), blanco = max(smoothstep(0.42, 0.86, esp.mul(enc.mul(0.8).add(hilo.mul(0.5)))), veta).toVar();
  const fondo = mix(vec3(0.01, 0.042, 0.05), vec3(0.03, 0.2, 0.165), alto.mul(alto).mul(g1.x.mul(0.7).add(0.6))).mul(uFogSun.mul(0.7).add(uFogCol).add(uBolt.mul(0.5))), c = mix(fondo, cieloAgua(R, LUZ), fr).add(uFogSun.mul(pow(max(dot(R, uSun), 0), 90).mul(2))); return mix(c, uFogCol.mul(0.9).add(uFogSun.mul(max(dot(N, uSun), 0).mul(0.5).add(0.1))).add(uBolt.mul(0.4)).mul(hilo.mul(0.7).add(0.6)), blanco.mul(0.92));
})();
