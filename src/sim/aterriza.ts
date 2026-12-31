// Dónde va a caer la nave: una copia del estado corre la física de verdad hacia delante, con lo que se está pulsando ahora mismo, hasta que toca algo.
import type { Input, Level, SimEvent, State } from './types.ts';
import { blockOffset, cloneState, step, topAt } from './sim.ts';

export class Aterriza {
  /** Hay suelo donde caer. Si lo que espera es un hueco o un muro, no. */ hay = false; /** Con lo pulsado, muere. */ muere = false;
  /** Sitio de la caída, ya con la losa donde está ahora aunque se mueva; `yb` es el alto de la losa por metro de avance. */ s = 0; x = 0; y = 0; yb = 0; /** Cuánto se ha movido esa losa de su sitio, y cuál es. */ bs = 0; bx = 0; by = 0; id = -1;
  /** Vuelo entero, en segundos, y lo que queda de él. */ vuelo = 0; falta = 0;
  private c: State | null = null; private i: Input = { dir: 0, jump: false, thr: 0 }; private t = 0; private de = 0; private ds = 0; private dx = 0; private dy = 0;
  private ev: SimEvent[] = [];
  olvida() { this.c = null; this.hay = this.muere = false; this.id = -1; }
  /** `pasos`: los que se corren como mucho en un fotograma; si no llega al suelo, sigue en el siguiente. */
  mira(lv: Level, st: State, inp: Input, ayuda: number, pasos: number) {
    if (st.mode !== 1 || st.dead || st.done) { this.olvida(); return; }
    if (!this.c || st.t < this.de) { this.c = cloneState(st); if (this.c.cables) this.c.cables = 0; /* que un cable te salve no es caer en un sitio */ Object.assign(this.i, inp); this.de = st.t; }
    const c = this.c, ev = this.ev; let n = 0, id = -1; ev.length = 0;
    // con saltar pulsado vuelve a despegar en el mismo paso en que toca: el modo no lo cuenta, el aviso de tocar suelo sí
    while (id < 0 && !c.dead && !c.done && c.t - this.de < 5 && n++ < pasos) { step(lv, c, this.i, ev, ayuda); if (ev.length) { for (const e of ev) if (e.t === 'land') id = e.id!; ev.length = 0; } }
    if (id >= 0 || c.dead || c.done || c.t - this.de >= 5) {
      this.c = null; this.hay = id >= 0 && !c.dead; this.muere = !!c.dead;
      if (this.hay) { const b = lv.blocks[id]!, f = blockOffset(lv, c, b); this.id = id; this.ds = c.s - f.s; this.dx = c.x - f.x; this.dy = c.y - f.y; this.yb = (topAt(b, this.ds + 1) - topAt(b, this.ds - 1)) / 2; this.t = c.t; }
    }
    if (this.hay) { const f = blockOffset(lv, st, lv.blocks[this.id]!); this.bs = f.s; this.bx = f.x; this.by = f.y; this.s = this.ds + f.s; this.x = this.dx + f.x; this.y = this.dy + f.y; this.falta = Math.max(0, this.t - st.t); this.vuelo = st.airT + this.falta; if (f.gone) this.hay = false; }
  }
}
/** Pasos por fotograma: un segundo de vuelo de una vez (casi cualquier salto), o un tercio en el móvil. Cada paso cuesta de 1 a 4 µs en un ordenador. */
export const PASOS = 120, PASOS_MOVIL = 40;
