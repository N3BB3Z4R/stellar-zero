// ¿Está perdida sin remedio, pulse lo que pulse? Solo entonces se puede reventar antes de llegar al fondo. Se corre la física de verdad con los mandos extremos (todo a un lado, todo al otro, a fondo y frenando) y
// se guarda, instante a instante, entre qué metros, lados y alturas puede estar: cualquier otra forma de pulsar cae dentro. Si por ahí no pasa nada donde posarse, no hay salvación, y ya no la habrá más tarde.
// Va a una prueba por fotograma, y lo dudoso (convoy, tubos, losas que llegan, burbujas) cuenta como que se puede salvar.
import type { Input, Level, SimEvent, State } from './types.ts';
import { cloneState, step, topAt } from './sim.ts';
const CADA = 6, MAX = 100, HOL = 0.05, PRUEBAS: readonly [number, number, boolean][] = [[-1, 0, false], [0, 0, false], [1, 0, false], [0, 1, true], [0, -1, false]];
export class Salva {
  /** Seguro que muere. Vale para lo que quede de caída. */ perdida = false; /** Ya se sabe, sea lo que sea. */ sabe = false;
  private st: State | null = null; private n = 0; private i: Input = { dir: 0, jump: false, thr: 0, turbo: false }; private ev: SimEvent[] = []; private E = new Float64Array(MAX * 6); private hay = 0; private vacio: Level | null = null; private de: Level | null = null;
  olvida() { this.st = null; this.perdida = this.sabe = false; }
  /** Un trozo más; a la sexta llamada lo sabe. */
  mira(lv: Level, st: State, ayuda: number) {
    if (this.sabe) return; const E = this.E;
    if (!this.st) { if (st.mode !== 1 || st.vy >= 0 || st.coyote > 0) return; if (st.dead || st.done || st.cables || st.viaje || st.aire || st.kit?.warp || lv.tubos || lv.vagones) { this.sabe = true; return; } this.st = cloneState(st); this.n = this.hay = 0; for (let k = 0; k < MAX * 6; k += 2) { E[k] = 1e9; E[k + 1] = -1e9; } }
    if (this.n < PRUEBAS.length) {
      if (this.de !== lv) { this.de = lv; this.vacio = lv.crateres ? lv : { ...lv, bIndex: [], bladeIndex: [] }; } /* sin bloques: un muro no corta la prueba a la mitad */
      const V = this.vacio!, c = cloneState(this.st), q = PRUEBAS[this.n++]!, I = this.i; I.dir = q[0] as Input['dir']; I.thr = q[1] as Input['thr']; I.turbo = q[2]; let k = 0;
      for (; k < MAX && !c.dead; k++) { const j = k * 6; E[j] = Math.min(E[j]!, c.s); E[j + 1] = Math.max(E[j + 1]!, c.s); E[j + 2] = Math.min(E[j + 2]!, c.x); E[j + 3] = Math.max(E[j + 3]!, c.x); E[j + 4] = Math.min(E[j + 4]!, c.y); E[j + 5] = Math.max(E[j + 5]!, c.y); for (let i = 0; i < CADA && !c.dead; i++) step(V, c, I, this.ev, ayuda); this.ev.length = 0; if (c.done || c.mode !== 1 || c.viaje) { this.sabe = true; return; } }
      if (c.dead !== 2) this.sabe = true; /* ni se cae ni se sabe */ this.hay = Math.max(this.hay, k); return;
    }
    this.sabe = true; this.perdida = !this.cabe(lv);
  }
  /** ¿Hay donde posarse, o burbujas que la suban, en algún instante de los posibles? */
  private cabe(lv: Level): boolean {
    const E = this.E, h = this.hay, a = E[0]!; let z = 0; for (let k = 0; k < h; k++) z = Math.max(z, E[k * 6 + 1]!); for (const o of lv.aros ?? []) if (o.s > a - 5 && o.s < z + 20) return true;
    for (const b of lv.blocks) {
      if (b.s1 < a - 3 || b.s0 > z + 20 || (b.role === 'roof' && b.th > 90)) continue; const g = b.trigger, f = g?.type === 'arrive' ? g.from ?? [0, 30] : null, m = b.motion ? Math.abs(b.motion.amp) + 0.5 : 0; if (g?.type === 'duelo') return true; // lo que se mueve: por dónde puede andar
      const xa = b.x0 + Math.min(0, f ? f[0]! : 0) - (b.motion?.axis === 'x' ? m : 0), xb = b.x1 + Math.max(0, f ? f[0]! : 0) + (b.motion?.axis === 'x' ? m : 0), dy = g?.type === 'losa' ? -(g.dy ?? 20) : f ? f[1]! : 0, my = b.motion?.axis === 'y' ? m : b.rama !== undefined ? 60 : 0, ya = Math.min(0, dy) - my, yb = Math.max(0, dy) + my + (b.crater !== undefined ? 60 : 0);
      for (let k = 0; k < h; k++) { const j = k * 6, t = k * HOL, s0 = E[j]! - 2 - t, s1 = E[j + 1]! + 2 + t; if (b.s1 < s0 || b.s0 > s1) continue; if (xb < E[j + 2]! - 2.6 - t || xa > E[j + 3]! + 2.6 + t) continue; const p = topAt(b, s0), q = topAt(b, s1); if (Math.max(p, q) + yb > E[j + 4]! - 1.5 - t && Math.min(p, q) + ya < E[j + 5]! + 1.2 + t) return true; }
    }
    return false;
  }
}
