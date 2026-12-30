// El apagón de Las Muelas: a partir de una distancia de la cámara no queda luz, salvo la que llevan los disparos y los faros. Va en el color final de cada material, así que no toca ninguna luz de escena.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { shared } from './shared.ts';
import type { Level } from '../sim/types.ts';
const { diffuseColor, exp, float, mix, output, positionView, smoothstep, vec3, vec4 } = TSL as any;
/** Metros desde la cámara donde empieza lo oscuro (muy lejos: hay luz); metros por delante de los tres disparos en vuelo; fuerza de los faros. */
export const uOscuro = shared(1e6), uTiros = shared(new THREE.Vector3(-999, -999, -999)), uFaros = shared(0), /** metros desde la cámara donde la luz vuelve (la boca del final), y destello del golpe */ uVuelve = shared(1e6), uDestello = shared(0);
/** 1, a oscuras; `d`, metros por delante de la cámara. */
export const noche = (d: any): any => smoothstep(uOscuro, uOscuro.add(8), d).mul(smoothstep(uVuelve.add(30), uVuelve, d));
const S01 = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Metros que se aparta la pared del horno para que quepan los rodillos (a oscuras y en La molienda) y la gran rueda. Donde pasa de 5, tampoco hay costillas ni émbolos. */
export function vano(lv: Level, s: number): number {
  if (!seApaga(lv.id)) return 0; const de = (n: string) => lv.sections.find((z) => z.name === n)!.s, a = de('El apagón'), z = de('La gran rueda'), m = de('La molienda'); let r = 75 * S01(a - 90, a + 10, s) * (1 - S01(z, z + 60, s)) + 340 * S01(z - 30, z + 60, s) * (1 - S01(z + 760, z + 960, s));
  for (const d of MOLINOS) r = Math.max(r, 78 * S01(m + d - 150, m + d - 80, s) * (1 - S01(m + d + 80, m + d + 150, s))); return r;
}
/** Donde el mapa pone sus propias mandíbulas en vez del costillar de la garganta. */
export const pelado = (lv: Level, s: number): boolean => { if (!seApaga(lv.id)) return false; const de = (n: string) => lv.sections.find((z) => z.name === n)!.s; return s > de('Los dientes') - 30 && s < de('Escupido') + 60; };
/** Metros de La molienda donde hay una pareja de rodillos con luz. */
export const MOLINOS = [250, 760, 1270];
export const seApaga = (id: string) => id === 'w11l2';
const hechos = new WeakSet<THREE.Material>();
export function apaga(m: any): any {
  if (hechos.has(m)) return m; hechos.add(m); const antes = m.outputNode ?? output, d = positionView.z.negate(), k = noche(d), luz = (q: any) => { const e = d.sub(q).div(20); return exp(e.mul(e).negate()); };
  const tiros = luz(uTiros.x).add(luz(uTiros.y)).add(luz(uTiros.z)), roja = /aviso/.test(m.name) ? 0.5 : 0.012; // los muros no se apagan del todo: a oscuras, pero justo
  m.outputNode = vec4(antes.rgb.mul(mix(float(1), float(roja), k)).add(vec3(diffuseColor.rgb).add(0.02).mul(vec3(0.9, 1.7, 2.2).mul(tiros).add(vec3(0.3, 0.34, 0.42).mul(uFaros).mul(smoothstep(48, 8, d))).add(vec3(0.95, 1.05, 1.25).mul(uDestello).mul(exp(d.div(-110))))).mul(k)), antes.a); return m;
}
/** Todo lo que haya colgado de `r`, menos lo que ya brilla por sí mismo. */
export function apagaTodo(r: THREE.Object3D) { r.traverse((o: any) => { if (o.material && !/^(cae|mancha|flechas|borde|bala|esmalte)$/.test(o.material.name)) apaga(o.material); }); }
