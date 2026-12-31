// Lo nuestro en el duelo: núcleos, placas, la trampa que cuelga y el corazón. Solo se ve lo que dice el estado; nada se crea en carrera.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Assets } from '../render/assets.ts';
import type { WorldLook } from '../render/worlds.ts';
import { apagada, cogida, D, desenlace } from '../sim/duelo.ts';
import type { Arma, Level, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { velo } from './cortina.ts';
import { clamp, de, type P3, suave, t3, tocan } from './banda.ts';
import { cual, listos, PINTURA } from './jefe_modelo.ts';
import type { Raiders } from './raiders.ts';
import { cartel, TRAMPAS } from './trampas.ts';
const { float, mix, normalView, positionLocal, positionView, positionViewDirection, sin, texture, time, uv, vec3, vec4 } = TSL as any;
/** Modelo que hay que cargar para la trampa del nivel. */ export const piezaTrampa = (lv: Level) => TRAMPAS[deQuien(lv)]!.pieza;
/** Qué trampa toca: la del nivel o, con `&jefe=3`, la de ese. */ export const deQuien = (lv: Level) => (cual(lv) === lv.duelo!.jefe ? lv.duelo!.trampa : cual(lv));
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), CIAN: [number, number, number] = [2.4, 10.5, 16], HIELO: [number, number, number] = [10, 15, 18], ROJO: [number, number, number] = [16, 1.2, 0.3], ESTELA = new THREE.Color(1.2, 5, 9);
interface Puesta { a: Arma; g: THREE.Group; p: THREE.Vector3; q: THREE.Quaternion; giran: THREE.Object3D[]; k: number }
interface Colgada { a: Arma; o: THREE.Group; panel: THREE.Mesh; p: THREE.Vector3; q: THREE.Quaternion; u: THREE.Vector3; r: THREE.Vector3; roto: boolean }
export class Armas {
  g = new THREE.Group(); private L: Puesta[] = []; private T: Colgada[] = []; private suelta: { dispose(): void }[] = []; private a = new Float64Array(12); private R: Raiders; private lv: Level;
  constructor(R: Raiders, lv: Level, cu: Curve, look: WorldLook, assets: Assets) {
    this.R = R; this.lv = lv; const n = deQuien(lv), tr = TRAMPAS[n]!, S = <X extends { dispose(): void }>(x: X) => { this.suelta.push(x); return x; }, basico = () => { const m = S(new THREE.MeshBasicNodeMaterial()); m.fog = false; return m; };
    const luz = basico(), f = normalView.dot(positionViewDirection).abs().oneMinus(), /** De cerca, a un tercio: lo que se atraviesa no puede quemar la pantalla. */ cer = positionView.length().sub(16).div(44).clamp(0, 1).mul(0.7).add(0.3); luz.colorNode = mix(vec3(9, 11, 12), vec3(0.6, 7, 11), f.pow(1.4)).mul(sin(time.mul(7)).mul(0.12).add(1)).mul(cer); const aroM = basico(); aroM.colorNode = vec3(1.4, 8, 12).mul(cer);
    const haz = basico(); haz.transparent = true; haz.depthWrite = false; haz.blending = THREE.AdditiveBlending; haz.side = THREE.DoubleSide; haz.colorNode = vec4(vec3(0.5, 3, 4.4), f.oneMinus().pow(2).mul(uv().y.oneMinus().pow(1.6)).mul(0.5).mul(cer.mul(cer)));
    const rojo = basico(); rojo.colorNode = mix(vec3(14, 6, 3), vec3(12, 0.7, 0.25), f.pow(0.9)).mul(sin(time.mul(11)).mul(0.25).add(1)).mul(cer).add(positionLocal.x.mul(0));
    const tex = S(cartel(n)), pla = basico(); pla.colorNode = vec4(texture(tex, uv()).rgb.mul(float(2.6)).mul(sin(time.mul(6)).mul(0.18).add(1)).mul(cer), 1); pla.side = THREE.DoubleSide;
    const bola = S(new THREE.IcosahedronGeometry(1.9, 3)), aro = S(new THREE.TorusGeometry(3, 0.17, 8, 36)), tubo = S(new THREE.CylinderGeometry(1.5, 1.5, 46, 14, 1, true).translate(0, 23, 0)), losa = S(new THREE.PlaneGeometry(8.4, 10.5).rotateX(-Math.PI / 2)), marco = S(new THREE.TorusGeometry(6.4, 0.3, 8, 4).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2)), tabla = S(new THREE.PlaneGeometry(17, 17));
    const en = (s: number, x: number, y: number, p: THREE.Vector3, q: THREE.Quaternion) => { const A = this.a; cu.at(s, x, y, A as unknown as number[], true); p.set(A[0]!, A[1]!, A[2]!); q.setFromRotationMatrix(M.makeBasis(t3(A[3], A[4], A[5]), t3(A[6], A[7], A[8]), t3(-A[9]!, -A[10]!, -A[11]!))); };
    for (const a of lv.duelo!.armas) {
      const g = new THREE.Group(), giran: THREE.Object3D[] = [], pon = (ge: THREE.BufferGeometry, m: THREE.Material, y = 0) => { const o = new THREE.Mesh(ge, m); o.position.y = y; o.frustumCulled = false; g.add(o); return o; }, u: Puesta = { a, g, p: new THREE.Vector3(), q: new THREE.Quaternion(), giran, k: 0 };
      if (a.k === 'nucleo') { pon(bola, luz); giran.push(pon(aro, aroM), pon(aro, aroM)); pon(tubo, haz); en(a.s, a.x, a.y + 0.4, u.p, u.q); }
      else if (a.k === 'placa') { pon(losa, pla, 0.12 - 0.6); giran.push(pon(marco, aroM, 0.6)); pon(tubo, haz, -0.6).scale.set(2.2, 1, 2.2); en(a.s, a.x, a.y, u.p, u.q); }
      else { const mod = listos.get(cual(lv)), z = mod?.corazon ? assets.mesh(`jefe_${mod.n}/corazon`, look, PINTURA[mod.n]!, 'jefe') : null; if (z) { const b = new THREE.Box3().setFromObject(z), w = b.getSize(t3()); z.scale.setScalar(7.2 / Math.max(w.x, w.y, w.z)); z.position.copy(b.getCenter(t3())).multiply(z.scale).negate(); z.traverse((q) => { q.frustumCulled = false; q.castShadow = false; }); g.add(z); } else pon(bola, rojo).scale.setScalar(1.9); giran.push(pon(aro, aroM), pon(aro, aroM)); for (const o of giran) o.scale.setScalar(1.7); en(a.s, a.x, a.y - 1.4, u.p, u.q); }
      g.position.copy(u.p); g.quaternion.copy(u.q); this.g.add(g); this.L.push(u);
      if (!a.cae) continue; const o = new THREE.Group(), m = assets.mesh(tr.pieza, look, 0xffffff); if (m) { const b = new THREE.Box3().setFromObject(m), e = tr.ancho / Math.max(1, b.max.x - b.min.x), c = b.getCenter(new THREE.Vector3()), k = tr.estira ?? [1, 1, 1]; m.scale.set(e * k[0], e * k[1], e * k[2]); m.position.copy(c).multiply(m.scale).negate(); const h = new THREE.Group(); h.add(m); if (tr.giro) h.rotation.set(...tr.giro); o.add(h); o.traverse((z) => { z.frustumCulled = false; z.castShadow = false; }); }
      const c: Colgada = { a, o, panel: new THREE.Mesh(tabla, pla), p: new THREE.Vector3(), q: new THREE.Quaternion(), u: new THREE.Vector3(), r: new THREE.Vector3(), roto: false }; en(a.cae[0], a.cae[1], a.y + tr.alto, c.p, c.q); c.u.set(this.a[6]!, this.a[7]!, this.a[8]!); c.r.set(this.a[3]!, this.a[4]!, this.a[5]!); c.panel.frustumCulled = false; c.panel.quaternion.copy(c.q); this.g.add(o, c.panel); this.T.push(c);
    } this.reset();
  }
  reset() { for (const q of [...this.L.map((u) => u.g), ...this.T.flatMap((c) => [c.o, c.panel])]) q.visible = false; for (const c of this.T) c.roto = false; }
  dispose() { for (const x of this.suelta) x.dispose(); this.g.removeFromParent(); }
  update(st: State, s: number, dt: number) {
    const R = this.R, F = R['faros'], X = R['X'], U = R['U'], run = R['run'], tr = TRAMPAS[deQuien(this.lv)]!;
    for (const u of this.L) {
      const a = u.a, tc = cogida(st, a.id), si = tc < 0 && a.s > s - 2 && a.s < s + 750 && !apagada(st, a) && (a.k !== 'corazon' || desenlace(st) > 0), k = (u.k = a.s > s + 750 ? 0 : Math.max(0, Math.min(1, u.k + (si ? dt * 3 : -dt * 9)))); u.g.visible = k > 0.01; if (!u.g.visible) continue;
      u.g.scale.setScalar(k * (a.k === 'corazon' ? 1 + 0.13 * Math.max(0, Math.sin(st.t * 11.5)) : 1)); u.g.position.copy(u.p).addScaledVector(U, a.k === 'nucleo' ? Math.sin(st.t * 3 + a.id) * 0.25 : 0); if (a.k === 'placa') u.giran[0]!.position.y = 0.2 + ((st.t * 1.6) % 1) * 3; else u.giran.forEach((o, i) => o.rotation.set(i ? st.t * 2.4 : 0.5, i ? 0.4 : st.t * 3.1, 0));
      if (a.s < s + 420) { const w = 0.3 + 0.7 * clamp((a.s - s - 8) / 45, 0, 1); F.pon(u.g.position, (a.k === 'nucleo' ? 5.5 : 8) * w, a.k === 'corazon' ? ROJO : HIELO, 0.35 * k * w, 0.5); }
    }
    for (const c of this.T) {
      const t0 = cogida(st, c.a.id), t = t0 < 0 ? -1 : st.t - t0, d = c.a.cae![0] - s; if (d > 900 || d < -40 || t > 6) { c.o.visible = c.panel.visible = false; continue; }
      const k = t < 0 ? 0 : clamp(t / D.trampa, 0, 1), cae = (tr.alto - 23) * k * k; c.o.position.copy(c.p).addScaledVector(U, -cae); c.o.quaternion.copy(c.q).multiply(Q.setFromEuler(E.set(t < 0 ? Math.sin(st.t * 0.8) * 0.03 : tr.vuelca * k, 0, (t < 0 ? Math.sin(st.t * 0.6) * 0.04 : -Math.sign(c.a.cae![1]) * tr.vuelca * k))));
      if (t >= D.trampa) { const e = t - D.trampa; c.o.position.addScaledVector(c.u, -30 * e * e - 6 * e).addScaledVector(c.r, Math.sign(c.a.cae![1]) * 14 * e); if (!c.roto) { c.roto = true; if (e < 0.4) this.rompe(c, tr.polvo); } } else c.roto = false;
      c.o.visible = true; c.panel.visible = t < 0.25 && velo.k < 0.98; c.panel.scale.setScalar(1 - velo.k); c.panel.position.copy(c.p).addScaledVector(c.u, 26).addScaledVector(c.r, -Math.sign(c.a.cae![1]) * 6); if (t < 0) F.pon(c.panel.position, 12, CIAN, 0.18, 0.4);
      for (let i = 0; i < tr.cables; i++) { const x = tr.cables === 1 ? 0 : (i / (tr.cables - 1) - 0.5) * tr.ancho * 0.7, a = t3().copy(c.o.position).addScaledVector(c.r, x), b = t3().copy(c.p).addScaledVector(c.r, x * 1.3).addScaledVector(c.u, 95); if (t < 0) { if (velo.k < 0.98) R['trazos'].linea(a, b, 0.4, [0.5, 1.6, 2.1], 0.8 * (1 - velo.k)); } else if (t < 0.5) R['trazos'].linea(b, t3().copy(b).lerp(a, 0.6 - t), 0.4, HIELO, 1 - t * 2); }
      if (t >= 0 && t < 0.12) F.golpe(c.p, de(run).multiplyScalar(0), 9, HIELO, 0.2, 0.9); if (t >= 0 && t < D.trampa) { const n = tocan(500, dt); if (n) X.P.emit({ p: c.o.position, n, v: t3(), vel: 6, spread: 9, color: ESTELA, size: 0.3, life: 0.7, drag: 1 }); }
    }
  }
  private rompe(c: Colgada, polvo: number) {
    const R = this.R, X = R['X'], U = R['U'], v = de(R['run']).multiplyScalar(0.35), p = c.o.position as P3; R['boom'](de(p), 3, v); R['onda'](p, 34); R['onda'](p, 20); X.D.burst(p, de(v).addScaledVector(U, 14), 60, 34, 2.4, 9, true); X.P.emit({ p, n: 900, v: de(v).addScaledVector(U, 6), vel: 24, spread: 9, color: new THREE.Color(polvo).multiplyScalar(0.7), alpha: 0.6, size: 4, life: 1.8, drag: 1 }); R['h'].shake(0.9); R['h'].sound({ t: 'ram', pan: 0, dist: 0 }); R['h'].sound({ t: 'boom', pan: 0, dist: 2 }); void suave;
  }
}
