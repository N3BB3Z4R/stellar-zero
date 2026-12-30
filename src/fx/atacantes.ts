// Los que atacan la pista: ponen cara al guion de `sim/oleada.ts`. Todo sale del estado (qué ataque, desde cuándo y si ya golpeó), así que la repetición lo enseña igual. Aquí no se decide ni se hiere nada.
// Esperan altos o por fuera, bajan al sitio malo, golpean, se van hacia fuera y quedan vendidos: humo, luz roja y a tiro.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { O } from '../sim/oleada.ts';
import { esDuelo } from '../sim/duelo.ts';
import type { AtaqueOleada as Ataque, Level, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { Avisos } from '../render/avisos.ts';
import { clamp, damp, de, suave, t3 } from './banda.ts';
import type { Raider, Raiders } from './raiders.ts';
import type { Jefe } from './jefe.ts';
const { abs, fract, positionLocal, mix, smoothstep, vec3, float } = TSL as any;
const NARANJA: [number, number, number] = [15, 4.6, 0.5], ROJO: [number, number, number] = [16, 1.2, 0.3], POLVO = new THREE.Color(0.3, 0.27, 0.24), CHISPA = new THREE.Color(9, 4, 0.8);
/** Segundos que tarda en salir del golpe y ponerse a tiro, y los que tarda en irse después. */ const SALE = { taladro: 0.5, embestida: 1.05, barrera: 0.6 } as const, HUYE = 1.3;
const VIDA = 8, mezcla = (a: number, b: number, k: number) => a + (b - a) * k;
let muroMat: THREE.MeshStandardNodeMaterial | undefined;
const matMuro = () => { if (muroMat) return muroMat; const m = (muroMat = new THREE.MeshStandardNodeMaterial()), r = smoothstep(0.46, 0.54, abs(fract(positionLocal.x.mul(6).add(positionLocal.y.mul(0.5))).sub(0.5)).mul(2)), c = smoothstep(0.36, 0.4, positionLocal.y); m.colorNode = mix(vec3(0.03, 0.028, 0.026), vec3(0.75, 0.2, 0.02), r); m.roughnessNode = float(0.5); m.metalnessNode = float(0.4); m.emissiveNode = vec3(8, 1.9, 0.08).mul(r.mul(0.55).add(c.mul(1.5))); return m; };
interface Suyo { r: Raider | null; rs: number; rx: number; ry: number; suelto: boolean; roto: boolean; cayo: boolean }

/** Metro de un tramo donde solo manda el guion; `antes`, con cuántos metros de margen. */
export const enClaro = (lv: Level, s: number, antes: number, tras = 0) => { if (lv.claros) for (const [a, z] of lv.claros) if (s > a - antes && s < z + tras) return true; return false; };
export class Atacantes {
  g = new THREE.Group(); /** Quien lleva el duelo, si lo hay. */ jefe: Jefe | null = null; private av: Avisos; private lv: Level; private cu: Curve; private R: Raiders; private L = new Map<number, Suyo[]>(); private reloj = new Map<number, number>(); private muros: THREE.Mesh[] = []; private a = new Float64Array(12);
  constructor(R: Raiders, lv: Level, cu: Curve) {
    this.R = R; this.lv = lv; this.cu = cu; this.av = new Avisos(lv, cu); this.g.add(this.av.mesh); const G = new THREE.BoxGeometry(1, 1, 1); for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(G, matMuro()); m.visible = false; m.frustumCulled = false; this.muros.push(m); this.g.add(m); }
  }
  reset() { this.jefe?.reset(); this.L.clear(); this.reloj.clear(); this.av.limpia(); for (const m of this.muros) m.visible = false; }
  dispose() { this.jefe?.dispose(); this.av.dispose(); this.muros[0]!.geometry.dispose(); this.g.removeFromParent(); }
  /** ¿Cae esta banda de adorno encima de un ataque? Entonces no sale: lo que hiere se tiene que leer solo. */
  static ocupado(lv: Level, s: number) { if (lv.duelo && s > lv.duelo.s0 - 900 && s < lv.duelo.s1 + 500) return true; if (lv.world === 7) return s < 1650 || !!lv.oleadas?.some((a) => s > a.s0 - 330 && s < a.s1 + 60) || enClaro(lv, s, 330, 0); return !!lv.oleadas?.some((a) => s > a.s0 - 900 && s < a.s1 + 60) || !!lv.claros?.some(([a, z]) => s > a - 330 && s < z - 60); }
  /** ¿Hay un ataque avisado o a punto? El caudillo se guarda entonces lo suyo. */
  static cerca(lv: Level, s: number) { return !!lv.oleadas?.some((a) => s > a.s0 - 330 && s < a.s1 + 40); }
  private clase(a: Ataque) { return a.k === 'taladro' ? 'vulture' : a.k === 'embestida' ? 'truck' : 'wasp'; }

  /** Antes de mover a los demás: enciende las marcas, saca a los que tocan y despide a los que acaban. */
  update(st: State, s: number, dt: number, guns: THREE.Vector3[] = [], live = false) {
    const av = this.av, R = this.R; av.empieza(); let im = 0; for (const m of this.muros) m.visible = false;
    for (const q of st.oleadas ?? []) {
      const a = this.lv.oleadas![q[0]]!; if (esDuelo(a)) continue; const fin = SALE[a.k] + O.vendido + HUYE; let t = st.t - q[1]; if (q[1] < 0 || t < 0 || t > 30) continue;
      // la simulación va a saltos de 1/120: un reloj propio, para que no tiemblen
      const m = this.reloj.get(a.id); t = m !== undefined && Math.abs(m + dt - t) < 0.05 ? m + dt + (t - m - dt) * 0.1 : t; this.reloj.set(a.id, t);
      const pega = q[2] >= 0 && st.t >= q[2] ? q[2] - q[1] : -1, tg = pega >= 0 ? t - pega : -1, pasado = s > a.s1 + 25;
      if (!pasado) { const cae = a.k === 'taladro' ? O.aviso.taladro - O.perfora : O.aviso[a.k] - 0.4; av.pon(a.id, a.k === 'taladro' && tg >= 0 ? clamp(1 - tg * 3, 0, 1) : suave(t, 0, 0.12), suave(t, cae, cae + 0.25), t, suave(t, 0, 0.35)); }
      if (tg > fin || (tg < 0 && pasado)) { this.fuera(a.id); continue; }
      let S = this.L.get(a.id); if (!S) this.L.set(a.id, (S = this.saca(a, st, s))); if (a.k === 'barrera' && S[0]) this.muro(a, S[0], t, tg, q[3], this.muros[im++ % 2]!, pasado);
      S.forEach((z, i) => { const r = z.r; if (!r) return; if (!r.on || r.or !== a.id || !R['vivo'](r)) { z.r = null; return; } this.lleva(a, z, r, i, t, tg, st, s, dt); });
    }
    this.jefe?.update(st, s, dt, guns, live, av); av.acaba();
  }
  private fuera(id: number) { for (const z of this.L.get(id) ?? []) if (z.r?.on && z.r.or === id && this.R['vivo'](z.r)) this.R['quita'](z.r); if (this.L.has(id)) this.L.set(id, []); }
  private saca(a: Ataque, st: State, s: number): Suyo[] {
    const k = this.clase(a), n = k === 'wasp' ? 2 : 1; this.R.despeja();
    return Array.from({ length: n }, (_, i) => { const r = this.R['put'](k, st, s, 0, a.lado, i, n); if (r) { r.or = a.id; r.blindado = true; r.mode = 3; r.ent = 0; r.tonel = r.vuelta = 0; r.hp = VIDA; r.face = 0; r.rx = r.rs = r.ry = 0; r.act = 'vuela'; } return { r, rs: 0, rx: 0, ry: 0, suelto: false, roto: false, cayo: false }; });
  }
  /** Coloca a uno según el segundo del guion: `t` desde el aviso, `tg` desde el golpe (-1, aún no). */
  private lleva(a: Ataque, z: Suyo, r: Raider, i: number, t: number, tg: number, st: State, s: number, dt: number) {
    const R = this.R, X = R['X'], F = R['faros'], T = R['trazos'], ll = 1 - suave(t, 0, 0.55), xm = (a.x0 + a.x1) / 2, sm = (a.s0 + a.s1) / 2, d = a.k === 'barrera' ? (i ? 1 : -1) : a.lado; let S = sm, x = xm, y = a.y, cara = 0, alabeo = 0, pica = 0;
    if (a.k === 'taladro') { const p = suave(t, O.aviso.taladro - O.perfora, O.aviso.taladro); y += 13 - 4 * p + ll * 22; x += d * ll * 26 + Math.sin(t * 2.3) * 0.5; S += Math.sin(t * 3.1) * (a.s1 - a.s0) * 0.2; pica = -0.25 * p; alabeo = Math.sin(t * 2.3) * 0.12; }
    else if (a.k === 'embestida') { const k = tg < 0 ? 0 : clamp(tg / O.entra, 0, 1.15), e = k * k * (1.5 - 0.5 * Math.min(1, k)), dentro = d * 6.2, fueraX = d * (Math.abs(R['edge'](a.s1, d)) + 9), ruge = suave(t, 0.7, 1.4); S = mezcla(a.s1 + 14, a.s0, e); x = mezcla(fueraX, dentro, Math.min(1, e * 1.25)) + d * ll * 30; y += mezcla(6 + ll * 14, 0.7, Math.min(1, k * 2.2)); cara = d * (Math.PI - 0.38); alabeo = Math.sin(t * 60) * 0.025 * ruge * (tg < 0 ? 1 : 0); pica = tg < 0 ? 0.16 * ruge : 0; }
    else { const p = suave(t, 0.1, 0.9); S = a.s0 + 0.8; x = i ? Math.min(a.x1, 15) - 2 : Math.max(a.x0, -15) + 2; y += 13.5 - 2.5 * p + ll * 20; x += d * ll * 16; }
    if (tg < 0) { const D = r.p.distanceTo(R.cam); F.pon(de(r.p).addScaledVector(R['U'], -0.5), Math.max(2.4, D * 0.028), NARANJA, 0.25 + 0.75 * suave(Math.sin(t * 15), -0.3, 0.3), 0.8); } // baliza: de lejos se ve antes que el propio vehículo
    // después del golpe: hacia fuera y a la altura de la nave, por delante y a tiro
    const libre = a.k === 'embestida' ? 0.5 : 0.08, v0 = SALE[a.k];
    if (tg > libre) {
      if (!z.suelto) { z.suelto = true; z.rs = r.s - s; z.rx = r.x; z.ry = r.y; } const k = suave(tg, libre, Math.max(libre + 0.5, v0 + 0.15)), h = clamp((tg - v0 - O.vendido) / HUYE, 0, 1), borde = Math.abs(R['edge'](s + 30, d)); if (h > 0) r.act = 'huye';
      S = s + mezcla(z.rs, (a.k === 'embestida' ? 25 : 31) + i * 3, k) + h * h * 90; x = mezcla(z.rx, d * (borde + 5.5 + (a.k === 'taladro' ? 3 : 0)), Math.min(1, k * 1.5)) + d * h * h * 45; y = mezcla(z.ry, a.k === 'embestida' ? st.y + 2 : st.y + 5.5, k) + h * h * 26 + Math.sin(tg * 9) * 0.35; cara = cara * (1 - Math.min(1, k * 1.6)); alabeo = Math.sin(tg * 11) * 0.22; pica = Math.sin(tg * 7) * 0.1;
      const ven = tg > v0 && !h; if (ven && r.blindado) { r.blindado = false; r.stage = 2; R['aim'] = r; }
      if (r.blindado) r.stage = tg > v0 * 0.6 ? 1 : 0; if (ven) { const f = Math.sin(tg * 26) > 0 ? 1 : 0.12; F.pon(de(r.p).addScaledVector(R['U'], 1.6), 3.4, ROJO, f, 0.6); }
      if (h > 0) r.blindado = true;
    }
    r.vx = tg > O.entra ? (x - r.x) / Math.max(dt, 0.004) * 0.12 : 0; r.vx = clamp(r.vx, -12, 12); r.vy = 0; r.s = S; r.x = x; r.y = y; r.v = st.v; r.rs = S - s; r.face = damp(r.face, cara, t < 0.1 ? 90 : 9, dt); r.roll = damp(r.roll, alabeo, 9, dt); r.pitch = damp(r.pitch, pica, 7, dt); r.hot = Math.max(0, r.hot - dt * 5); this.efectos(a, z, r, i, t, tg, dt, X, F, T);
  }
  private efectos(a: Ataque, z: Suyo, r: Raider, i: number, t: number, tg: number, dt: number, X: any, F: any, T: any) {
    const R = this.R, U = R['U'], en = (s: number, x: number, y: number) => { this.cu.at(s, x, y, this.a as unknown as number[], true); return t3(this.a[0], this.a[1], this.a[2]); };
    if (a.k === 'taladro' && tg < 0 && t > 0.15) { // el haz: fino mientras marca, grueso y rojo mientras perfora
      const p = suave(t, O.aviso.taladro - O.perfora, O.aviso.taladro - O.perfora + 0.2), o = en(r.s, (a.x0 + a.x1) / 2, a.y), c = p > 0.5 ? ROJO : NARANJA; T.linea(de(r.p).addScaledVector(U, -1.2), o, 0.35 + p * 0.9 + Math.random() * 0.15, c, 0.9 + p * 0.8); F.pon(o, 2 + p * 3, c, 0.7 + 0.3 * Math.random(), 0.4);
      X.P.emit({ p: o, n: (160 + p * 900) * dt, v: de(U).multiplyScalar(9), vel: 9, spread: 0.6 + p, color: CHISPA, size: 0.09, life: 0.7, grav: 24, drag: 0.5, stretch: 0.035 });
    }
    if (a.k === 'embestida') {
      if (tg < 0 && t > 0.3) F.pon(de(r.p).addScaledVector(U, 2.2), 3, NARANJA, Math.sin(t * 24) > 0 ? 1 : 0.2, 0.5);
      if (tg >= 0 && tg < O.entra + 0.1) X.P.emit({ p: r.p, n: 2600 * dt, v: de(U).multiplyScalar(5), vel: 13, spread: 1.6, color: CHISPA, size: 0.08, life: 0.7, grav: 22, drag: 0.5, stretch: 0.035 });
      if (tg >= 0 && !z.roto) { z.roto = true; }
    }
    if (a.k === 'barrera' && tg < 0) { const o = de(r.p).addScaledVector(U, -2.6); T.linea(de(r.p), o, 0.12, NARANJA, 0.7); }
  }
  /** El muro: colgado de los dos zánganos, cae a plomo y se queda; si nos lo comemos, revienta. */
  private muro(a: Ataque, z: Suyo, t: number, tg: number, dado: boolean, m: THREE.Mesh, pasado: boolean) {
    const R = this.R, H = O.alto.barrera, x0 = Math.max(a.x0, -15), x1 = Math.min(a.x1, 15), p = suave(t, 0.1, 0.9), ll = 1 - suave(t, 0, 0.55), c = tg < 0 ? 0 : Math.min(1, tg / 0.28), y = mezcla(8.4 - 2.5 * p + ll * 20, 0, c * c); this.cu.at((a.s0 + a.s1) / 2, (x0 + x1) / 2, a.y + y + H / 2, this.a as unknown as number[], true); const A = this.a, P = t3(A[0], A[1], A[2]);
    if (c >= 1 && !z.cayo) { z.cayo = true; R['h'].shake(0.12); for (let x = x0; x <= x1; x += 4) { this.cu.at(a.s0, x, a.y + 0.2, this.a as unknown as number[], true); R['X'].P.emit({ p: t3(A[0], A[1], A[2]), n: 26, v: de(R['U']).multiplyScalar(3), vel: 6, spread: 1.2, color: POLVO, alpha: 0.3, size: 1.1, life: 0.8, drag: 1.6 }); } this.cu.at((a.s0 + a.s1) / 2, (x0 + x1) / 2, a.y + H / 2, this.a as unknown as number[], true); }
    if (dado && !z.roto) { z.roto = true; R['X'].D.burst(de(R['ship']).addScaledVector(R['U'], 0.4), de(R['run']).multiplyScalar(1.12).addScaledVector(R['U'], 8), 14, 13, 0.55, 1.4, true); }
    if (pasado || z.roto) return; m.position.copy(P); m.quaternion.setFromRotationMatrix(M.makeBasis(t3(A[3], A[4], A[5]), de(t3(A[6], A[7], A[8])), t3(-A[9]!, -A[10]!, -A[11]!))); m.scale.set(x1 - x0, H, 1.1); m.visible = true;
  }
  /** Un ataque nos ha dado: el camión sale despedido con el golpe. */
  alcanza(id: number, st: State) { const a = this.lv.oleadas![id]! as Ataque, r = this.L.get(id)?.[0]?.r; if (a.k === 'embestida' && r?.on && this.R['vivo'](r)) this.R['ram'](r, st, st.x, 1); else { this.R['h'].sound({ t: 'ram', pan: 0, dist: 2 }); this.R['h'].shake(0.4); } }
}
const M = new THREE.Matrix4();
