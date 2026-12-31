// El otro lado de la cortina: la nave ha vuelto a la fase 2 y todo lo que va con ella (cámara, estelas, polvo, chispas, trozos) se lleva con el mismo giro que hay de un sitio al otro. Lo que se queda atrás se rearma como al reaparecer; en ese momento lo tapa la cortina.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Game } from '../game.ts';
import { alCruzar } from '../run/vuelta.ts';
import { MOVIL } from '../render/movil.ts';
type V = any;
const A = new Float64Array(12), M0 = new THREE.Matrix4(), M1 = new THREE.Matrix4(), T = new THREE.Matrix4(), INV = new THREE.Matrix4(), R3 = new THREE.Matrix3(), VEL = (TSL as any).velocity as V; let mia: V = null;
/** Para la imagen de antes, este fotograma y el anterior son el mismo sitio: sin esto, el suavizado y el desenfoque verían a la nave dar un salto de mil metros. Dura un fotograma. */
function velocidad(ds: number) {
  if (MOVIL) return; const era = Object.getPrototypeOf(VEL).update ?? VEL.update; mia = function (this: V, f: V) { era.call(this, f); this.previousCameraViewMatrix.value.multiply(INV); const o = f.object?.matrixWorld?.elements, p = this.previousModelWorldMatrix.value.elements; if (o && Math.hypot(o[12] - p[12], o[13] - p[13], o[14] - p[14]) > Math.abs(ds) * 0.5) this.previousModelWorldMatrix.value.premultiply(T); }; VEL.update = mia;
}
export function suelta() { if (mia) { delete VEL.update; mia = null; } }
/** Deja a la vista los muros que hay de verdad: los que barrió la cortina en otra vuelta vuelven a estar. */
export function pista(g: Game) { g.track!.recompone(); for (const id of g.st.rotos ?? []) if (id >= 0) g.track!.rompe(id); }
/** El arco de la fase 2, que es donde se vuelve si se cae en la siguiente vuelta. */
export function entrada(g: Game) { const f = g.lv.duelo!.fases[1]!; return g.env!.arches.filter((a) => a.n).sort((a, b) => Math.abs(a.s - f) - Math.abs(b.s - f))[0]; }
/** Los muros que se lleva la cortina desaparecen cuando llega a ellos. */
export function barre(g: Game) { const st = g.st, c = g.cortina!['cerca'].value; if (g.cortina!.t < 1.2) for (const id of st.rotos ?? []) if (id >= 0 && g.lv.blocks[id]!.s0 - st.s > c - 10) g.track!.rompe(id); }
/** Lo que queda pegado a la calzada (las líneas de la estela) sigue la curva del otro lado, no la que deja. */
function pega(g: Game, q: THREE.Vector3, s: number, ds: number, dy: number) {
  for (let i = 0; i < 3; i++) { g.cu.at(s, 0, 0, A as V, true); s += (q.x - A[0]!) * A[9]! + (q.y - A[1]!) * A[10]! + (q.z - A[2]!) * A[11]!; } g.cu.at(s, 0, 0, A as V, true); const a = q.x - A[0]!, b = q.y - A[1]!, c = q.z - A[2]!, x = a * A[3]! + b * A[4]! + c * A[5]!, y = a * A[6]! + b * A[7]! + c * A[8]!; g.cu.at(s + ds, x, y + dy, A as V, true); q.set(A[0]!, A[1]!, A[2]!);
}
/** Justo después del paso de la simulación que ha dado la vuelta. */
export function cruza(g: Game, ds: number, dy: number) {
  const pv = g.prev, st = g.st, cu = g.cu, s0 = pv.s, marco = (s: number, y: number, m: THREE.Matrix4) => { cu.at(s, 0, y, A as V, true); return m.set(A[3]!, A[6]!, -A[9]!, A[0]!, A[4]!, A[7]!, -A[10]!, A[1]!, A[5]!, A[8]!, -A[11]!, A[2]!, 0, 0, 0, 1); };
  marco(s0, pv.y, M0); marco(s0 + ds, pv.y + dy, M1); INV.copy(M1).invert(); T.copy(M1).multiply(M0.clone().invert()); INV.copy(T).invert(); R3.setFromMatrix4(T); const p = (v: THREE.Vector3) => v.applyMatrix4(T), d = (v: THREE.Vector3) => v.applyMatrix3(R3);
  pv.s += ds; pv.y += dy; g.ship.colchon.pasa(ds, dy); p(g.camPos); p(g.camLook); d(g.camUp); const cs = g['cs']; cs.y.x += dy; if (g['lastY'] !== undefined) g['lastY']! += dy;
  for (const l of g.ship.trail.pts) for (const q of l) pega(g, q, s0, ds, dy); g.ship.plume['antes'].s += ds; /* si no, cree que ha reaparecido y da un petardazo */ g.parts!.pasa.value.copy(T); if (g['wake']) p(g['wake']['pp']); for (let i = 0; i < g.debris.N; i++) if (g.debris.life[i]! > 0) { p(g.debris.p[i]!); d(g.debris.v[i]!); } for (const c of g.blasts['c']) if (c.on) { p(c.p); d(c.v); } p(g.blasts['piso']); d(g.blasts.paso);
  g['raiders']?.guion?.jefe?.cruza(T, R3, st); g.cortina!.cruza(ds, dy); g['hunter']?.retrocede(ds, st.s); if (g.huida) g.huida['s0'] += ds; velocidad(ds);
  // el decorado y la pista de la fase 2, enteros otra vez
  g['act']?.reset(st.s); g['freight']?.reset(st.s); g['rompe']?.reset(); pista(g); g.track!['turn'] = 0; g['sombras'] = true;
  const arco = entrada(g); if (arco) { g['cpN'] = arco.n; if (g.store.settings.checkpoints || g.huida) g.cp = alCruzar(st, arco, g.lv.perfil ? 95 : 75); g['lamps']?.passed(arco.n, true); g.ui.marks(g.store.settings.checkpoints || g.huida ? g.env!.arches.filter((a) => a.n).map((a) => a.s / g.lv.length) : [], arco.n); }
}
