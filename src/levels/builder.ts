import { BUCKET } from '../sim/sim.ts';
import type { Agua, Aro, Barrido, Cubierta, Marea, Ola } from '../sim/ola.ts'; import type { Flecha, Giro, Tubo } from '../sim/tubo.ts'; import type { Rama } from '../sim/rama.ts'; import { alcance, type Vagon } from '../sim/vagon.ts'; import type { Crater } from '../sim/crater.ts'; import type { Surco } from '../sim/nieve.ts';
import type { Ataque, Atajo, Blade, Block, Cell, CurveKey, Level, Motion, Perfil, Scene, Sprint, Section, Surf, Trigger, Wind } from '../sim/types.ts';

export const LANE = 6;
export interface Opts { y?: number; up?: number; th?: number; surf?: Surf; motion?: Motion; trigger?: Trigger; role?: Block['role']; w?: number; seco?: boolean }

/** Cuestas, crestas y curvas tal como las dibuja `Curve`, para que la física las note. Un bucle no frena ni acelera: solo aprieta. */
export function perfil(keys: CurveKey[], length: number): Perfil {
  const n = Math.ceil((length + 400) / 4) + 2, sen = new Float32Array(n), kv = new Float32Array(n), ky = new Float32Array(n), D = Math.PI / 180; let k = 0;
  const val = (s: number) => { while (k > 0 && keys[k]!.s > s) k--; while (k < keys.length - 2 && keys[k + 1]!.s <= s) k++; const a = keys[k]!, b = keys[Math.min(k + 1, keys.length - 1)]!; let t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0; t = Math.min(1, Math.max(0, t)); t = t * t * (3 - 2 * t); return [a.yaw + (b.yaw - a.yaw) * t, a.pitch + (b.pitch - a.pitch) * t, a.roll + (b.roll - a.roll) * t, Math.abs(b.pitch - a.pitch) > 180 ? 1 : 0] as const; };
  for (let i = 0; i < n; i++) {
    const s = i * 4, [yaw, pi, ro, bucle] = val(s), a = val(Math.max(0, s - 2))[1], b = val(s + 2)[1], y = (yaw * D) / 100, giro = ((ro % 360) + 540) % 360 - 180;
    sen[i] = bucle ? 0 : Math.sin(pi * D); kv[i] = ((b - a) * D) / (s < 2 ? 2 : 4); ky[i] = y * (1 - 0.6 * Math.min(1, Math.max(0, (giro * Math.sign(y)) / 25)));
  }
  return { sen, kv, ky };
}
/** Constructor de trazados con cursor. `len` y `ds` en metros; carriles enteros o medios, 0 = centro. */
export class Builder {
  s = 0; y = 0;
  meta: { id: string; world: number; index: number; name: string; hint: string; g: number; bpm: number; /** manejo nuevo */ m2?: boolean; /** canción, si no es la de su mundo */ canta?: number };
  blocks: Block[] = []; blades: Blade[] = []; cells: Cell[] = []; winds: Wind[] = [];
  keys: CurveKey[] = [{ s: 0, yaw: 0, pitch: 0, roll: 0 }]; sections: Section[] = []; scenes: Scene[] = []; sprints: Sprint[] = []; atajos: Atajo[] = []; oleadas: Ataque[] = []; lomo?: [number, number]; controles: number[] = []; avisos: { s: number; k: string }[] = []; claros: [number, number][] = []; olas: Ola[] = []; mareas: Marea[] = []; aguas: Agua[] = []; aros: Aro[] = []; barridos: Barrido[] = []; cubiertas: Cubierta[] = []; tubos: Tubo[] = []; giros: Giro[] = []; flechas: Flecha[] = []; vagones: Vagon[] = []; ramas: Rama[] = []; crateres: Crater[] = []; surcos: Surco[] = [];
  /** Vueltas completas ya dadas, en grados: los valores de curve() son relativos a ellas. */
  p0 = 0; r0 = 0; /** de qué parece el suelo que se ponga a partir de aquí: `b.firme = 'hielo'` … `b.firme = undefined`. Solo se ve; para que además patine, `surf: 'escarcha'` */ firme?: Block['firme'];
  constructor(meta: Builder['meta']) { this.meta = meta; }

  /** Cambia la forma de la pista: yaw en grados cada 100 m, pitch (negativo baja) y roll en grados, con transición suave. */
  curve(c: { yaw?: number; pitch?: number; roll?: number }, over = 120) {
    const l = this.keys[this.keys.length - 1], s = Math.max(this.s, l.s + 0.01);
    this.keys.push({ ...l, s }, { s: s + over, yaw: c.yaw ?? l.yaw, pitch: c.pitch === undefined ? l.pitch : c.pitch + this.p0, roll: c.roll === undefined ? l.roll : c.roll + this.r0, drift: 0 }); return this;
  }
  section(name: string, rest = false) { this.sections.push({ s: this.s, name, rest }); return this; }
  /** Bloque relativo al cursor, sin avanzarlo. */
  put(ds: number, len: number, a: number, b = a, o: Opts = {}): Block {
    const y = o.y ?? this.y, s0 = this.s + ds;
    const bl: Block = { id: this.blocks.length, s0, s1: s0 + len, x0: a * LANE - LANE / 2, x1: b * LANE + LANE / 2, y0: y, y1: y + (o.up ?? 0), th: o.th ?? 1.2, surf: o.surf ?? 'normal', role: o.role ?? 'floor' };
    if (o.w) { const c = (bl.x0 + bl.x1) / 2; bl.x0 = c - o.w / 2; bl.x1 = c + o.w / 2; }
    if (this.firme && bl.role === 'floor' && bl.surf === 'normal') bl.firme = this.firme;
    if (o.seco) bl.seco = true;
    if (o.motion) bl.motion = o.motion; if (o.trigger) bl.trigger = o.trigger;
    this.blocks.push(bl); return bl;
  }
  /** Suelo que avanza el cursor. */
  floor(len: number, a = -1, b = a, o: Opts = {}) { this.put(0, len, a, b, o); this.s += len; this.y += o.up ?? 0; return this; }
  /** Hueco; dy cambia la altura del siguiente tramo. */
  gap(len: number, dy = 0) { this.s += len; this.y += dy; return this; }
  /** Obstáculo sobre el suelo, relativo al cursor (ds suele ser negativo tras un floor). */
  wall(ds: number, len: number, a: number, b = a, h = 3, o: Opts = {}) { const y = o.y ?? this.y; this.put(ds, len, a, b, { ...o, y: y + h, th: h, role: o.role ?? 'wall' }); return this; }
  /** Túnel de una boca de 6 m y techo de 3,5 m, con suelo propio. Avanza. */
  tunnel(len: number, lane = 0, o: Opts & { ceil?: number; open?: boolean } = {}) {
    const c = o.ceil ?? 3.5, y = this.y;
    this.put(0, len, lane, lane, o);
    for (const d of [-1, 1]) { const w = this.put(0, len, lane + d * 0.6, lane + d * 0.6, { y: y + c + 1, th: c + 2.2, role: 'wall', w: 1.2 }); if (o.up) w.y1 += o.up; }
    const r = this.put(0, len, lane, lane, { y: y + c + 1, th: 1, role: 'roof' }); if (o.up) r.y1 += o.up;
    this.s += len; this.y += o.up ?? 0; return this;
  }
  cell(ds: number, lane: number, h = 1, risky = false) { this.cells.push({ id: this.cells.length, s: this.s + ds, x: lane * LANE, y: this.y + h, risky }); return this; }
  /** Hélice en plano perpendicular a la pista. y es la altura del eje sobre el cursor. */
  blade(ds: number, lane: number, y: number, o: { r: number; n?: number; w?: number; beats: number; phase?: number; dir?: 1 | -1; r0?: number }) {
    this.blades.push({ id: this.blades.length, s: this.s + ds, x: lane * LANE, y: this.y + y, r0: o.r0 ?? 1.5, r1: o.r, n: o.n ?? 2, w: o.w ?? 0.9, beats: o.beats, phase: o.phase ?? 0, dir: o.dir ?? 1 }); return this;
  }
  /** Prensa: cabeza a 7 m que golpea el suelo a compás. */
  press(ds: number, a: number, b: number, o: { beats: number; phase?: number; len?: number }) {
    this.put(ds, o.len ?? 6, a, b, { y: this.y + 12, th: 5, role: 'press', motion: { axis: 'y', amp: 6.8, beats: o.beats, phase: o.phase ?? 0, shape: 'press' } }); return this;
  }
  /** Bloque colgante que cruza de lado a compás. */
  crane(ds: number, lane: number, o: { amp: number; beats: number; phase?: number; h?: number; len?: number; y?: number; shape?: 'sine' | 'dwell' }) {
    const h = o.h ?? 4; this.put(ds, o.len ?? 6, lane, lane, { y: this.y + (o.y ?? 0.3) + h, th: h, role: 'crane', motion: { axis: 'x', amp: o.amp * LANE, beats: o.beats, phase: o.phase ?? 0, shape: o.shape ?? 'sine' } }); return this;
  }
  wind(ds: number, len: number, vx: number) { this.winds.push({ s0: this.s + ds, s1: this.s + ds + len, vx }); return this; }
  /** Pieza grande de decorado. x, y en metros respecto a la pista. */
  scene(kind: string, ds: number, x: number, y = 0, scale = 1, yaw = 0) { const s = this.s + ds; this.scenes.push({ s, kind, x, y: (ds < -60 ? this.baseAt(s) : this.y) + y, scale, yaw }); return this; }
  /** Altura de la calzada en un punto ya construido: el decorado se apoya ahí, no en la altura del final del nivel. */
  baseAt(s: number) { let base = this.y, d = 1e9; for (const b of this.blocks) if (b.role === 'floor' && !b.atajo) { const k = s < b.s0 ? b.s0 - s : s > b.s1 ? s - b.s1 : 0; if (k < d) { d = k; base = (b.y0 + b.y1) / 2; } } return base; }

  build(): Level {
    const length = this.s - 20, n = Math.ceil((this.s + 400) / BUCKET) + 1;
    const mk = () => Array.from({ length: n }, () => [] as number[]);
    const bi = mk(), li = mk(), ci = mk();
    const add = (ix: number[][], id: number, s0: number, s1: number) => { for (let k = Math.max(0, Math.floor(s0 / BUCKET)); k <= Math.min(n - 1, Math.floor(s1 / BUCKET)); k++) ix[k].push(id); };
    for (const b of this.blocks) if (b.vagon !== undefined) { const [a, z] = alcance(this.vagones[b.vagon]!); add(bi, b.id, b.s0 - a - 6, b.s1 + z + 6); } else add(bi, b.id, b.s0 - (b.trigger?.type === 'arrive' || b.trigger?.type === 'losa' ? (b.trigger.dist ?? 120) + 5 : 6), b.s1 + 6);
    for (const b of this.blades) add(li, b.id, b.s - 8, b.s + 8);
    for (const c of this.cells) add(ci, c.id, c.s - 5, c.s + 5);
    const kill = new Float32Array(n).fill(1e9);
    for (const b of this.blocks) if (b.role === 'floor' && !b.atajo) for (let k = Math.max(0, Math.floor((b.s0 - 200) / BUCKET)); k <= Math.min(n - 1, Math.floor((b.s1 + 50) / BUCKET)); k++) kill[k] = Math.min(kill[k], Math.min(b.y0, b.y1) - (b.trigger?.type === 'losa' ? Math.max(0, b.trigger.dy ?? 20) : b.rama !== undefined ? 7 : 0) - 16);
    for (let k = 1; k < n; k++) if (kill[k] > 1e8) kill[k] = kill[k - 1];
    return {
      ...(this.meta.m2 ? { perfil: perfil(this.keys, length) } : null), ...this.meta, sprints: this.sprints, atajos: this.atajos, ...(this.lomo ? { lomo: this.lomo } : null), ...(this.oleadas.length ? { oleadas: this.oleadas } : null), ...(this.controles.length ? { controles: this.controles } : null), ...(this.avisos.length ? { avisos: this.avisos } : null), ...(this.claros.length ? { claros: this.claros } : null), ...(this.olas.length ? { olas: this.olas } : null), ...(this.mareas.length ? { mareas: this.mareas } : null), ...(this.aguas.length ? { aguas: this.aguas } : null), ...(this.aros.length ? { aros: this.aros } : null), ...(this.barridos.length ? { barridos: this.barridos } : null), ...(this.cubiertas.length ? { cubiertas: this.cubiertas } : null), ...(this.tubos.length ? { tubos: this.tubos } : null), ...(this.giros.length ? { giros: this.giros } : null), ...(this.flechas.length ? { flechas: this.flechas } : null), ...(this.vagones.length ? { vagones: this.vagones } : null), ...(this.ramas.length ? { ramas: this.ramas } : null), ...(this.crateres.length ? { crateres: this.crateres } : null), ...(this.surcos.length || this.blocks.some((b) => b.surf === 'nieve' || b.surf === 'hielo') ? { surcos: this.surcos } : null), length, drain: 5400 / length, blocks: this.blocks, blades: this.blades, cells: this.cells, winds: this.winds, curve: this.keys, sections: this.sections, scene: this.scenes,
      bIndex: bi.map((a) => Int32Array.from(a)), bladeIndex: li.map((a) => Int32Array.from(a)), cellIndex: ci.map((a) => Int32Array.from(a)), killY: kill,
    };
  }
}
