// Cómo disparan las fusiones de La Huida. Usa los trazos, los faros y las partículas de las armas de siempre: aquí no se crea nada que haya que compilar.
import * as THREE from 'three/webgpu';
import type { Faros } from '../fx/faros.ts';
import type { Raiders } from '../fx/raiders.ts';
import { uBeat } from '../render/materials.ts';
import type { State } from '../sim/types.ts';
import type { Mundo } from './armas.ts';
import { JUICIO, TORMENTA } from './fusion.ts';
import { type Equipo, nivel } from './mods.ts';
import type { RGB, Trazos } from './trazos.ts';
type P3 = THREE.Vector3; type Marco = { p: P3; F: P3; R: P3; U: P3 }; type Blanco = ReturnType<Raiders['blancos']>[number];
const v3 = () => new THREE.Vector3(), rnd = (a: number, b: number) => a + Math.random() * (b - a), damp = THREE.MathUtils.damp, CIAN: RGB = [2.4, 9.5, 15], BLANCO: [number, number, number] = [13, 13.5, 14], VIOLETA: RGB = [6, 6, 17];
/** Boca del raíl y puntas de los cuernos, respecto a la nave: derecha, arriba y adelante. Las mismas del modelo (tools/blender/fusiones.py). */
export const BOCA = [0.72, 1.12, 2.7] as const, CUERNO = [2.7, 1.75, -0.4] as const, GONDOLA = [1.75, 0.62, -2.7] as const;
const A = v3(), B = v3(), D = v3(), E = v3(), VEL = v3(), CHISPA = new THREE.Color(5, 9, 12), VAPOR = new THREE.Color(0.72, 0.78, 0.82), RAYO = new THREE.Color(4.8, 5, 14), ESTELA = new THREE.Color(1.6, 6.5, 10);
const en = (c: Marco, q: readonly [number, number, number], lado: number, o: P3) => o.copy(c.p).addScaledVector(c.R, q[0] * lado).addScaledVector(c.U, q[1]).addScaledVector(c.F, q[2]);

export class ArmasFusion {
  private e: Equipo = {}; private t = 0; /** Juicio: espera, carga de 0 a 1, lo que queda de disparo, sentido del barrido y a quién se apunta. */ private esp = 1.2; private k = 0; private fuego = 0; private barre = 1; private r: Blanco | null = null; private dir = v3(); private dados = new Set<Blanco>();
  private rayos: { r: Blanco; p: P3 }[] = []; private nr = 0; private rt = 0; private cola = 0; private hacia = v3();
  private trazos: Trazos; private faros: Faros; private pega: (r: Blanco, k: number) => void;
  constructor(trazos: Trazos, faros: Faros, pega: (r: Blanco, k: number) => void) { this.trazos = trazos; this.faros = faros; this.pega = pega; for (let i = 0; i < 10; i++) this.rayos.push({ r: null as unknown as Blanco, p: v3() }); }
  equipa(e: Equipo) { this.e = e; }
  limpia() { this.esp = 1.2; this.k = this.fuego = this.rt = this.cola = 0; this.r = null; this.dados.clear(); }
  /** Carga del raíl, de 0 a 1, para encender sus anillos en fila; durante el disparo, 1. */
  get carga() { return this.fuego > 0 ? 1 : this.k; }

  update(dt: number, c: Marco, st: State, m: Mundo, todos: Blanco[], vivo: boolean, ritmo: number) {
    this.t += dt; VEL.copy(c.F).multiplyScalar(st.v);
    if (!vivo) { this.k = this.fuego = 0; this.rt = 0; this.cola = damp(this.cola, 0, 8, dt); return; }
    if (nivel(this.e, 'juicio')) this.juicio(dt, c, st, m, todos, ritmo); if (nivel(this.e, 'tormenta')) this.tormenta(dt, c); if (nivel(this.e, 'cometa')) this.cometa(dt, c, st, m);
  }

  // --- Juicio: carga con los anillos en fila, dispara y barre un poco a los lados
  private junto(r: Blanco, st: State) { return r.on && r.mode !== 2 && r.t > 1.5 && r.s > st.s + 3 && r.s < st.s + JUICIO.alcance && Math.abs(r.x - st.x) < 20; }
  private cae(p: P3, boca: P3, dir: P3) { E.subVectors(p, boca); const a = E.dot(dir); return a > 0 && a < JUICIO.alcance && E.addScaledVector(dir, -a).length() < JUICIO.ancho; }
  /** Apunta por donde más ensarte; a igualdad, al más cercano. */
  private apunta(boca: P3, st: State, todos: Blanco[]) { let n = 0; this.r = null; for (const q of todos) { if (!this.junto(q, st)) continue; D.subVectors(q.p, boca).normalize(); let k = 1 - (q.s - st.s) * 0.004; for (const o of todos) if (o !== q && this.junto(o, st) && this.cae(o.p, boca, D)) k++; if (k > n) { n = k; this.r = q; } } }
  private juicio(dt: number, c: Marco, st: State, m: Mundo, todos: Blanco[], ritmo: number) {
    const boca = en(c, BOCA, 1, A);
    if (this.fuego <= 0) {
      this.esp -= dt * ritmo; if (this.esp > 0) return; if (!this.r || !this.junto(this.r, st)) this.apunta(boca, st, todos); if (!this.r) { this.k = Math.max(0, this.k - dt * 2); this.esp = Math.max(this.esp, -0.01); return; }
      if (!this.k) m.suena('pasa', 0.1, 6); this.k = Math.min(1, this.k + (dt * ritmo) / JUICIO.carga); this.faros.pon(boca, 0.6 + this.k * 1.9, CIAN, this.k * (0.7 + Math.random() * 0.5), 0.5); for (let i = 0; i < 2; i++) { B.copy(boca).addScaledVector(c.R, rnd(-1.6, 1.6)).addScaledVector(c.U, rnd(-0.9, 1.4)).addScaledVector(c.F, rnd(0.5, 3)); this.trazos.rayo(B, boca, 0.4, 0.05, CIAN, this.k, 0.2); }
      if (this.k < 1) return; this.apunta(boca, st, todos); if (!this.r) return;
      this.k = 0; this.fuego = JUICIO.dura; this.esp = JUICIO.cada - JUICIO.carga; this.barre = -this.barre; this.dados.clear(); this.dir.subVectors(this.r.p, boca).normalize(); this.r = null;
      m.usa('juicio'); m.tiembla(0.5); m.suena('boom', 0.1, 9); m.suena('zap', 0.1, 1); m.suena('ram', 0.1, 26); m.bx.shock(boca, 0.8); m.bx.glow(boca, 0x9fe4ff, 700); this.faros.golpe(boca, VEL, 5, BLANCO, 0.16, 0.8);
      // vapor por los costados, hacia atrás: no tapa la pista
      B.copy(boca).addScaledVector(c.F, -2.2); for (const d of [-1, 1]) m.bx.P.emit({ p: B, n: 40, v: D.copy(VEL).multiplyScalar(0.9).addScaledVector(c.R, d * 6).addScaledVector(c.U, 3), vel: 2.4, spread: 0.25, color: VAPOR, alpha: 0.3, size: 0.42, life: 0.6, drag: 1.6 });
    }
    this.fuego -= dt; const u = 1 - Math.max(0, this.fuego) / JUICIO.dura, k = (1 - u) ** 0.7, a = this.barre * (u - 0.5) * 0.085; // cinco grados en total
    this.hacia.copy(this.dir).addScaledVector(c.R, a).normalize(); B.copy(boca).addScaledVector(this.hacia, JUICIO.alcance);
    this.trazos.linea(boca, B, 1.5 * k + 0.1, CIAN, 0.5 * k); this.trazos.linea(boca, B, 0.62 * k + 0.05, BLANCO, 1.5 * k); this.trazos.rayo(boca, B, 1.6, 0.12, CIAN, 1.1 * k, 0.1); this.trazos.rayo(boca, B, 2.4, 0.08, VIOLETA, 0.9 * k, 0.1); for (let i = 1; i < 4; i++) { D.copy(boca).addScaledVector(this.hacia, 6 + i * 15 * (0.4 + u)); this.trazos.aro(D, c.R, c.U, 0.9 + u * (1.5 + i * 0.7), 0.09, CIAN, k); } this.faros.pon(boca, 2.6, CIAN, k, 0.5);
    for (const r of todos) {
      if (this.dados.has(r) || !this.junto(r, st) || !this.cae(r.p, boca, this.hacia)) continue; this.dados.add(r); this.pega(r, JUICIO.dano); this.faros.golpe(r.p, VEL, 3.6, BLANCO, 0.14, 0.4); m.bx.P.emit({ p: r.p, n: 150, v: D.copy(VEL).addScaledVector(this.hacia, 16).addScaledVector(c.U, 4), vel: 15, spread: 0.4, color: CHISPA, size: 0.055, life: 0.5, grav: 14, drag: 0.7, stretch: 0.035 });
      if (r.on && r.mode !== 2) { r.vx += (r.x >= st.x ? 1 : -1) * JUICIO.empuje; r.v += JUICIO.empuje; }
    }
  }

  // --- Tormenta: el salto entre seis es el del arco; aquí, la descarga del rebote y los rayos que rodean la nave al compás
  /** Rebote perfecto: a todos los que haya a la redonda. */
  descarga(c: Marco, st: State, m: Mundo) {
    if (!nivel(this.e, 'tormenta')) return; let n = 0; VEL.copy(c.F).multiplyScalar(st.v * 0.9); for (const r of m.raiders.blancos(st.s, -TORMENTA.radio, TORMENTA.radio)) { if (r.p.distanceTo(c.p) > TORMENTA.radio) continue; if (n < this.rayos.length) { const q = this.rayos[n++]!; q.r = r; q.p.copy(r.p); m.bx.P.emit({ p: q.p, n: 130, v: VEL, vel: 17, spread: 0.5, color: RAYO, size: 0.05, life: 0.5, grav: 8, drag: 0.8, stretch: 0.035 }); } this.pega(r, TORMENTA.dano); }
    this.nr = n; this.rt = 0.4; m.usa('tormenta'); m.suena('thunder', 0, 20); m.suena('zap', 0, 1); m.tiembla(0.35); m.bx.glow(c.p, 0x8fa0ff, 500);
  }
  private tormenta(dt: number, c: Marco) {
    const g = uBeat.value % 1, viva = Math.exp(-g * 2.2); if (this.rt > 0) {
      this.rt -= dt; const k = Math.min(1, Math.max(0, this.rt) / 0.25) * (0.75 + Math.random() * 0.5); for (let i = 0; i < this.nr; i++) { const q = this.rayos[i]!; if (q.r.on) q.p.copy(q.r.p); else q.p.addScaledVector(VEL, dt); en(c, CUERNO, i % 2 ? 1 : -1, A); this.trazos.rayo(A, q.p, 3, 0.2, BLANCO, 1.2 * k, 0); this.trazos.rayo(A, q.p, 4, 0.5, VIOLETA, 0.35 * k, 0); this.faros.pon(q.p, 2.8, VIOLETA, k, 0.5); }
      for (let i = 0; i < 4; i++) { const w = i * 1.571 + this.t * 3; A.copy(c.p).addScaledVector(c.U, 0.5); B.copy(A).addScaledVector(c.R, Math.cos(w) * 11).addScaledVector(c.F, Math.sin(w) * 11).addScaledVector(c.U, rnd(-0.3, 2)); this.trazos.rayo(A, B, 2, 0.12, VIOLETA, k, 0.8); }
    }
    // media vuelta por compás y lado: dos rayos persiguiéndose alrededor del casco, bajos por delante para no tapar la pista
    for (const d of [0, Math.PI]) { const w = g * Math.PI * 2 + d; for (const [o, a, z] of [[A, w, 0], [B, w + 1.1, 0]] as const) o.copy(c.p).addScaledVector(c.R, Math.cos(a) * 3.3).addScaledVector(c.F, Math.sin(a) * 2.7 - 0.4 + z).addScaledVector(c.U, 0.75 - Math.sin(a) * 0.35); this.trazos.rayo(A, B, 0.7, 0.075, d ? VIOLETA : BLANCO, 0.35 + viva * 0.8, 0.2); }
    for (const d of [-1, 1]) this.faros.pon(en(c, CUERNO, d, A), 0.7, VIOLETA, 0.4 + viva * 0.7, 0.4);
  }

  // --- Cometa: la cola, y el aire partido por el morro
  private cometa(dt: number, c: Marco, st: State, m: Mundo) {
    this.cola = damp(this.cola, st.turbo ? 1 : 0, st.turbo ? 9 : 5, dt); const k = this.cola; if (k < 0.03) return; const z = 1 + Math.sin(this.t * 53) * 0.12;
    for (const d of [-1, 1]) {
      en(c, GONDOLA, d, A); B.copy(A).addScaledVector(c.F, -4.5 - 5 * k).addScaledVector(c.R, d * 0.5); this.trazos.linea(A, B, 0.55 * k * z, CIAN, 0.55 * k, { punta: 0.8 }); this.trazos.linea(A, B, 0.2 * k * z, BLANCO, 1.1 * k, { punta: 0.9 });
      B.copy(c.p).addScaledVector(c.F, 4.1).addScaledVector(c.U, 0.35); D.copy(c.p).addScaledVector(c.R, d * 3.9).addScaledVector(c.F, -1.6).addScaledVector(c.U, 0.25); this.trazos.linea(B, D, 0.22 * z, CIAN, 0.55 * k, { cola: 0.2, punta: 0.8 });
      if (Math.random() < 0.6) m.bx.P.emit({ p: A, n: 9, v: D.copy(VEL).multiplyScalar(0.72), vel: 2.6, spread: 0.25, color: ESTELA, size: 0.07, life: 0.55, drag: 0.7, stretch: 0.05 });
    }
    B.copy(c.p).addScaledVector(c.F, 4).addScaledVector(c.U, 0.4); this.faros.pon(B, 1.6, CIAN, 0.55 * k, 0.6);
  }
}
