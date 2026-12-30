// Cámaras de cine: la repetición que corre detrás del resultado y el modo foto.
import * as THREE from 'three/webgpu';
import type { State } from '../sim/types.ts';
import { limpio } from '../run/caidas.ts';
const clamp = THREE.MathUtils.clamp, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rr = (a: number, b: number) => a + Math.random() * (b - a);
export interface Pose { p: THREE.Vector3; F: THREE.Vector3; R: THREE.Vector3; U: THREE.Vector3 }
type Shot = 'borde' | 'morro' | 'giro' | 'dron' | 'ala' | 'cola' | 'piloto';

/** Repite los mejores tramos de la carrera grabada (diez puntos por segundo) y va cortando entre planos. */
export class Replay {
  private rec: number[]; private cuts: [number, number][]; private k = -1; private t = 0; shot: Shot = 'morro'; private left = 0; private side = 1; private hold = v3(); private a = 0; private n = 0; fade = 1; /** Verdadero el fotograma en que salta a otro tramo. */ jumped = false;
  constructor(rec: number[], length: number, act: number) { this.rec = rec; const at = (s: number) => { let i = 0; while (i * 3 < rec.length - 6 && rec[i * 3]! < s) i++; return i / 10; }, end = rec.length / 3 / 10 - 0.25; this.cuts = ([[at(act - 420), at(act + 440)], [at(length - 900), end], [at(length * 0.1), at(length * 0.1 + 700)], [at(length * 0.7), at(length * 0.7 + 700)]] as [number, number][]).map(([a, b]) => limpio(rec, a, b)) /* las caídas no salen */.filter(([a, b]) => b - a > 2.5); }
  get ok() { return this.cuts.length > 0; }
  /** Avanza y escribe la nave grabada en el estado. */
  step(st: State, dt: number) {
    this.jumped = false; this.t += dt; const c = this.cuts[this.k]; if (!c || this.t > c[1]) { this.k = (this.k + 1) % this.cuts.length; this.t = this.cuts[this.k]![0]; this.left = 0; this.jumped = true; } const [a, b] = this.cuts[this.k]!; this.fade = Math.max(clamp(1 - (this.t - a) * 2.5, 0, 1), clamp(1 - (b - this.t) * 2.5, 0, 1));
    const f = clamp(this.t * 10, 0, this.rec.length / 3 - 3.01), i = Math.floor(f), u = f - i, g = (j: number, h: number) => this.rec[Math.min(this.rec.length / 3 - 1, Math.max(0, i + j)) * 3 + h]!; const cr = (h: number) => { const p0 = g(-1, h), p1 = g(0, h), p2 = g(1, h), p3 = g(2, h); return p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0))); };
    st.s = cr(0); st.x = cr(1); st.y = cr(2); st.v = (g(1, 0) - g(0, 0)) * 10; st.vx = (g(1, 1) - g(0, 1)) * 10; st.vy = (g(1, 2) - g(0, 2)) * 10; st.t = this.t; st.dead = 0; st.mode = Math.abs(st.vy) < 1.2 ? 0 : 1; st.fuel = 70; st.turbo = false;
  }
  /** Coloca la cámara. `at` da un punto de la pista a tantos metros y con tal desvío. */
  camera(cam: THREE.PerspectiveCamera, q: Pose, dt: number, at: (ds: number, x: number, y: number) => THREE.Vector3) {
    this.left -= dt; const ship = q.p.clone().addScaledVector(q.U, 0.8);
    if (this.left <= 0) { const L: Shot[] = ['borde', 'piloto', 'dron', 'borde', 'morro', 'giro', 'cola', 'ala']; this.shot = this.jumped ? 'cola' : L[this.n++ % L.length]!; this.left = this.shot === 'borde' ? 2.4 : this.shot === 'ala' ? 2.2 : this.shot === 'piloto' ? 4 : rr(2.8, 3.6); this.side = this.shot === 'piloto' || Math.random() < 0.5 ? 1 : -1; this.a = rr(0, 6.28); if (this.shot === 'borde') this.hold.copy(at(rr(95, 125), this.side * rr(9, 15), rr(1.2, 7))); }
    const P = (r: number, u: number, f: number) => q.p.clone().addScaledVector(q.R, r).addScaledVector(q.U, u).addScaledVector(q.F, f); let look = ship, fov = 60; this.a += dt;
    if (this.shot === 'borde') { cam.position.copy(this.hold); fov = clamp(900 / Math.max(14, cam.position.distanceTo(ship)), 9, 62); }
    else if (this.shot === 'morro') { cam.position.copy(P(this.side * 2.6, 1.15 + Math.sin(this.a) * 0.3, 8.5)); look = P(0, 1.9, -6); fov = 66; }
    else if (this.shot === 'piloto') { cam.position.copy(P(this.side * 0.95, 1.78 + Math.sin(this.a * 0.7) * 0.05, 1.75 - 0.05 * this.left)); look = P(-2, 1.72, -5); fov = 58; } // la cara de quien pilota y, detrás, la fauce
    else if (this.shot === 'giro') { const a = this.a * 0.75 * this.side; cam.position.copy(P(Math.cos(a) * 8.5, 2.2 + Math.sin(this.a * 0.5), Math.sin(a) * 8.5)); fov = 58; }
    else if (this.shot === 'dron') { cam.position.copy(P(this.side * 15, 17, -24)); look = P(0, 0, 26); fov = 64; }
    else if (this.shot === 'ala') { cam.position.copy(P(this.side * 3.4, 1.1, -2.2)); look = P(this.side * -0.4, 0.9, 12); fov = 80; }
    else { cam.position.copy(P(this.side * 1.5, 1.2, -9)); look = P(0, 3.6, 16); fov = 74; }
    cam.up.copy(q.U); cam.lookAt(look); cam.rotateY((fov / 60) * 0.24); cam.rotateZ(Math.sin(this.a * 1.3) * 0.012); /* el panel ocupa la izquierda: la nave, a la derecha */ if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(true);
  }
}

/** Mundo congelado y cámara libre alrededor de la nave. */
export class Photo {
  az = 0.7; el = 0.22; dist = 9; fov = 48; roll = 0; private off = v3(); private keys = new Set<string>(); private quit: () => void; shoot = false; private stop: AbortController = new AbortController();
  constructor(el: HTMLElement, quit: () => void) {
    this.quit = quit; const o = { signal: this.stop.signal }; let down = false;
    el.addEventListener('pointerdown', (e) => { down = true; el.setPointerCapture(e.pointerId); }, o); el.addEventListener('pointerup', () => { down = false; }, o); el.addEventListener('pointermove', (e) => { if (!down) return; this.az -= e.movementX * 0.005; this.el = clamp(this.el + e.movementY * 0.004, -0.5, 1.45); }, o); el.addEventListener('wheel', (e) => { e.preventDefault(); this.dist = clamp(this.dist * Math.exp(e.deltaY * 0.0011), 3.2, 90); }, { signal: this.stop.signal, passive: false });
    addEventListener('keydown', (e) => { if (e.code === 'Escape') { e.stopImmediatePropagation(); this.quit(); } else if (e.code === 'Enter' || e.code === 'Space') { if (!e.repeat) this.shoot = true; } this.keys.add(e.code); e.preventDefault(); }, { signal: this.stop.signal, capture: true }); addEventListener('keyup', (e) => this.keys.delete(e.code), o);
  }
  end() { this.stop.abort(); }
  /** Con el mando: palancas para girar y mover, gatillos para acercar, A guarda y B sale. Lo que ya venía pulsado del menú no cuenta. */ private antes = 3;
  private mando(dt: number): boolean {
    let b = 0; this.pan = [0, 0]; for (const g of navigator.getGamepads?.() ?? []) { if (!g) continue; const eje = (n: number) => { const v = g.axes[n] ?? 0; return Math.abs(v) < 0.2 ? 0 : v; }, B = (n: number) => g.buttons[n]?.value ?? 0; if (B(0) > 0.5) b |= 1; if (B(1) > 0.5) b |= 2;
      this.az += eje(0) * dt * 1.6; this.el = clamp(this.el - eje(1) * dt * 1.1, -0.5, 1.45); this.dist = clamp(this.dist * Math.exp((B(6) - B(7)) * dt * 1.4), 3.2, 90); this.pan[0]! += eje(2); this.pan[1]! -= eje(3); this.roll += (B(5) - B(4)) * dt * 0.7; }
    const n = b & ~this.antes; this.antes = b; if (n & 1) this.shoot = true; if (n & 2) { this.quit(); return true; } return false;
  }
  private pan = [0, 0];
  camera(cam: THREE.PerspectiveCamera, q: Pose, dt: number) {
    if (this.mando(dt)) return; const k = (a: string, b: string) => +this.keys.has(b) - +this.keys.has(a), sp = this.dist * dt * 0.7; this.az += k('ArrowLeft', 'ArrowRight') * dt * 1.2; this.el = clamp(this.el + k('ArrowDown', 'ArrowUp') * dt * 0.9, -0.5, 1.45); this.roll += k('KeyQ', 'KeyE') * dt * 0.7; this.fov = clamp(this.fov + k('KeyZ', 'KeyX') * dt * 28, 14, 100);
    const c = Math.cos(this.el), d = q.R.clone().multiplyScalar(Math.sin(this.az) * c).addScaledVector(q.F, -Math.cos(this.az) * c).addScaledVector(q.U, Math.sin(this.el)); const side = v3().crossVectors(d, q.U).normalize(); this.off.addScaledVector(side, -(k('KeyA', 'KeyD') + this.pan[0]!) * sp).addScaledVector(q.U, (k('KeyS', 'KeyW') + this.pan[1]!) * sp).clampLength(0, 26);
    const t = q.p.clone().addScaledVector(q.U, 0.9).add(this.off); cam.position.copy(t).addScaledVector(d, this.dist); const low = q.p.dot(q.U) + 0.35, h = cam.position.dot(q.U); if (h < low && Math.abs(this.off.y) < 3) cam.position.addScaledVector(q.U, low - h); cam.up.copy(q.U); cam.lookAt(t); cam.rotateZ(this.roll); cam.fov = this.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  }
  save(cv: HTMLCanvasElement, name: string) { this.shoot = false; cv.toBlob((b) => { if (!b) return; const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }, 'image/png'); }
}
