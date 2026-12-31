// El cielo de La torre (w6l3): tormenta verdosa con una rendija de luz en el horizonte, la ciudad recortada contra ella y, enfrente del rascacielos que cae, una luna baja y una aguja con un anillo cada cinco grados.
// Va fijo al mundo y centrado en la cámara: es la vara con la que se ve cuánto ha caído la torre.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Taller } from './caida.ts';
import { uBolt } from './environment.ts';
import { shared } from './shared.ts'; import { MOVIL } from './movil.ts';
type V = any;
const RADIO = 6000, uK = shared(0), uF = shared(0), uAz = shared(0);
const azar = (k: number) => { const h = Math.sin(k * 127.1 + 3.7) * 43758.5; return h - Math.floor(h); };
function piel(cache: Map<string, THREE.Material>): THREE.Material {
  const n = 'w6l3|tormenta', ya = cache.get(n); if (ya) return ya; const { positionGeometry, normalize, vec2, vec3, float, atan, asin, fract, floor, sin, abs, exp, max, mix, step, smoothstep, mx_noise_float, time, Fn, dot } = TSL as V, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide }); m.name = n; m.fog = false;
  const p: V = normalize(positionGeometry), LUNA = new THREE.Vector3(Math.sin(-0.075) * Math.cos(0.62), Math.sin(0.62), -Math.cos(0.075) * Math.cos(0.62)), h1 = (x: V): V => fract(sin(x.mul(12.9898)).mul(43758.5453));
  const todo: V = Fn(() => {
    const e: V = asin(p.y.clamp(-0.9999, 0.9999)).toVar(), az: V = atan(p.x, p.z.negate()).toVar(), arriba: V = max(e, 0).toVar(), q: V = vec2(p.x, p.z).div(max(p.y, 0).add(0.14)).toVar();
    const nu: V = mx_noise_float(vec3(q.mul(1.1), time.mul(0.05))).mul(0.65).add(mx_noise_float(vec3(q.mul(3.3), time.mul(0.09).add(7))).mul(0.35)).toVar(), pan: V = smoothstep(-0.35, 0.5, nu).toVar();
    const c: V = mix(vec3(0.010, 0.017, 0.016), vec3(0.066, 0.092, 0.074), pan).toVar();
    c.addAssign(vec3(0.30, 0.37, 0.13).mul(exp(arriba.mul(-10))).mul(pan.mul(0.5).add(0.65))); // la rendija de luz bajo las nubes
    const rayo: V = max(uF.mul(exp(abs(sin(az.sub(uAz).mul(0.5))).mul(-3.2))), uBolt.mul(0.35)); c.addAssign(vec3(0.86, 1, 0.94).mul(rayo).mul(pan.mul(1.1).add(0.35)).mul(exp(arriba.mul(-1.3))).mul(1.5));
    // la luna, con nubes por delante
    const dl: V = dot(p, vec3(LUNA.x, LUNA.y, LUNA.z)).clamp(-1, 1).acos().toVar(); c.addAssign(vec3(0.86, 1, 0.78).mul(smoothstep(0.05, 0.046, dl).mul(1.5).mul(pan.mul(0.45).oneMinus()).add(exp(dl.mul(-9)).mul(0.22))).mul(uK));
    // dos filas de rascacielos a lo lejos
    const bajo = (f: () => void) => { if (MOVIL) (TSL as V).If(e.lessThan(0.13), f); else f(); }; bajo(() => { for (const [k, alto, tono] of [[46, 0.1, 0.022], [27, 0.07, 0.008]] as const) { const x: V = az.mul(k).add(k), a: V = h1(floor(x)), H: V = a.mul(a).mul(alto).add(0.012), dentro: V = step(e, H).mul(step(abs(fract(x).sub(0.5)), a.mul(0.16).add(0.32))); c.assign(mix(c, vec3(0.7, 1, 0.85).mul(tono), dentro)); } });
    // la aguja de enfrente
    const eje = (f: () => void) => { if (MOVIL) (TSL as V).If(abs(az.sub(0.085)).lessThan(0.08), f); else f(); }; eje(() => { const x: V = abs(az.sub(0.085)).mul(e.cos()), w: V = float(0.8).sub(e).max(0).mul(0.02).add(0.0022), s: V = step(x, w).mul(step(e, 0.8)).mul(uK), an: V = step(abs(fract(e.div(0.0873)).sub(0.5)), 0.05).mul(step(x, w.mul(1.5))).mul(step(e, 0.8)).mul(uK); c.assign(mix(c, vec3(0.008, 0.012, 0.012), s)); c.addAssign(vec3(1, 0.86, 0.55).mul(an).mul(1.5)); c.addAssign(vec3(1, 0.12, 0.06).mul(exp(max(abs(e.sub(0.8)), x).mul(-190))).mul(3).mul(uK)); });
    // la línea encendida del horizonte, y lo que queda de la ciudad por debajo
    c.assign(mix(c, vec3(0.012, 0.018, 0.017), smoothstep(0.004, -0.004, e))); { const luces: V = h1(floor(az.mul(230))).mul(0.8).add(0.35); c.addAssign(vec3(1, 0.72, 0.34).mul(smoothstep(0.009, 0.002, abs(e))).mul(luces).mul(1.5)); }
    return TSL.vec4(c, smoothstep(-0.3, -0.05, e).mul(mix(1, 0.9, smoothstep(0.1, 0.6, e))));
  })().toVar();
  m.colorNode = todo.xyz; m.opacityNode = todo.w; cache.set(n, m); return m;
}
/** `F`, hacia donde cae la torre. Devuelve qué mover: centro, cuánto se ven la luna y la aguja, y segundo de carrera; dice si acaba de caer un rayo. */
export function tormenta(v: Taller, F: THREE.Vector3) {
  const g = new THREE.SphereGeometry(RADIO, 48, 32), m = new THREE.Mesh(g, piel((v.env as any).mats.cache)); m.name = 'tormenta'; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.renderOrder = -50; m.rotation.y = Math.atan2(-F.x, -F.z); v.root.add(m); let ultimo = -1;
  return (cam: THREE.Vector3, k: number, t: number): boolean => {
    m.position.copy(cam); uK.value = k; const i = Math.floor(t / 5), u = t - i * 5 - azar(i); uF.value = u < 0 ? 0 : u < 0.15 ? 1 : Math.max(0, 1 - (u - 0.15) / 0.2) * 0.4; uAz.value = (azar(i + 50) - 0.5) * 2.4; if (u >= 0 && u < 0.5 && ultimo !== i) { ultimo = i; return true; } return false;
  };
}
