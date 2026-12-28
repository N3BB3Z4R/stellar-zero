// Piezas de trazado probadas con el bot (tools/bot/lab.ts). Las distancias escalan con la gravedad.
import { Builder, type Opts } from './builder.ts';
import { montar, type Clase, type Pedido, type Traza } from './atajos.ts';
import type { Surf, Trigger } from '../sim/types.ts';

export type Meta = ConstructorParameters<typeof Builder>[0];
export const caida = (delay = 0.8): Trigger => ({ type: 'collapse', delay });

export class Kit extends Builder {
  /** Hueco y plataforma normales para esta gravedad, en metros. */
  get G() { return Math.round((20 * 38) / this.meta.g); }
  get P() { return Math.max(60, Math.round((70 * 38) / this.meta.g)); }

  /** Calzada de tres carriles. */
  wide(len: number, o: Opts = {}) { return this.floor(len, -1, 1, o); }
  /** Carril suelto de 9 m. */
  pad(lane: number, len = this.P, o: Opts = {}) { return this.floor(len, lane, lane, { w: 9, ...o }); }
  /** Respiro ancho, con celda opcional. */
  rest(name: string, len = 130, cell?: number) { this.section(name, true).wide(len); if (cell !== undefined) this.cell(-len / 2, cell); return this; }
  /** Saltos seguidos por carriles sueltos (mismo carril o de dos en dos con `diag`). */
  hops(lanes: number[], o: Opts & { dy?: number; len?: number; gap?: number } = {}) {
    for (const k of lanes) this.gap(o.gap ?? this.G, o.dy ?? 0).pad(k, o.len ?? this.P, o);
    return this;
  }
  /** Cambios de carril rodando: cada plataforma se solapa con la anterior. */
  weave(lanes: number[], seg = 80, ov = 45, o: Opts = {}) {
    this.pad(lanes[0], seg, o);
    for (const k of lanes.slice(1)) { this.put(-ov, seg + ov, k, k, { w: 9, ...o }); this.s += seg; }
    return this;
  }
  /** Cambio de carril rodando por calzadas dobles. lados: -1 izquierda, 1 derecha. */
  slalom(sides: number[], len = 90, o: Opts = {}) {
    for (const d of sides) this.gap(Math.round(this.G * 0.8)).floor(len, d < 0 ? -1 : 0, d < 0 ? 0 : 1, o);
    return this;
  }
  /** Calzada con muros que solo dejan libre el carril central. */
  slot(len = 150, h = 5) { this.wide(len); const m = -len * 0.45; return this.wall(m, 5, -1, -1, h).wall(m, 5, 1, 1, h); }
  /** Puerta: deja libre un carril lateral (-1 o 1). */
  gate(lane: number, len = 160, h = 5) { this.wide(len); return this.wall(-len * 0.35, 5, lane < 0 ? 0 : -1, lane < 0 ? 1 : 0, h); }
  /** Valla baja a todo lo ancho: se salta. */
  hurdle(len = 130, h = 2) { this.wide(len); return this.wall(-len * 0.4, 4, -1, 1, h); }
  /** Impulso y salto largo; cae en calzada ancha y larga. */
  boost(land = 150, lane = 0, dy = 0) {
    this.floor(50, lane, lane, { surf: 'impulso', w: 9 }).floor(30, lane, lane, { w: 9 });
    return this.gap(Math.round((44 * 38) / this.meta.g), dy).wide(land);
  }
  /** Endereza la pista y la prepara para una figura; devuelve dónde empieza. */
  private straight(lead = 130) { this.curve({ yaw: 0, pitch: 0, roll: 0 }, 110); const l = this.keys[this.keys.length - 1]; this.wide(Math.max(lead, l.s - this.s + 20)); this.keys.push({ ...l, s: this.s }); }
  /** Bucle vertical completo de `len` metros; `side` es hacia dónde se aparta la salida. */
  loop(len = 460, side: 1 | -1 = 1, o: Opts = {}) {
    this.section('Bucle'); this.straight(); const l = this.keys[this.keys.length - 1]; this.p0 += 360;
    this.keys.push({ s: this.s + len, yaw: 0, pitch: this.p0, roll: this.r0, drift: side * 34 }); this.wide(len, o);
    for (let i = 1; i < 6; i++) this.cell(-len + (len * i) / 6, i % 2 ? 1 : -1); void l; return this.wide(110);
  }
  /** Barril: la pista gira una vuelta sobre su eje. */
  barrel(len = 380, dir: 1 | -1 = 1, o: Opts & { yaw?: number } = {}) {
    this.section('Barril'); this.straight(110); this.r0 += 360 * dir;
    this.keys.push({ s: this.s + len, yaw: 0, pitch: this.p0, roll: this.r0 }); this.floor(len * 0.5, -1, 1, o); this.cell(-len * 0.25, 0); this.floor(len * 0.5, -1, 1, o); this.cell(-len * 0.25, 0); return this.wide(100);
  }
  /** Salto largo de verdad: impulso, vacío y una caída que hay que aterrizar. */
  leap(dy = -16, land = 230, len = 64) {
    this.section('Salto largo'); this.floor(60, 0, 0, { surf: 'impulso', w: 9 }).floor(40, 0, 0, { w: 9 });
    this.cell(20, 0, 9); return this.gap(Math.round((len * 38) / this.meta.g), dy).wide(land);
  }
  /** Metros de una fila de la rejilla: dos filas y pico es lo que vuela un salto normal a 60 m/s. */
  get R() { return Math.round((20 * 38) / this.meta.g); }
  /** Rejilla escrita en corto: «00000*8 .000.*4 .....» repite cada fila las veces que se diga. */
  m(rows: string, o: Parameters<Kit['map']>[1] = {}) { return this.map(rows.trim().split(/\s+/).flatMap((q) => { const [r, n] = q.split('*'); return Array<string>(+(n ?? 1)).fill(r!); }), { row: this.R, ...o }); }
  /** Recta y vacío que solo se cruza a `v` m/s (más de 105 pide turbo). Avisa con señal y en la cabina. */
  sprint(v = 88, run = 9, land = 8, dy = -2, name = v > 105 ? 'Turbo' : 'A fondo') {
    this.section(name); const s0 = this.s; this.wide(run * this.R); this.cell(-this.R * 1.5, 0); const hole = Math.round((v * 30) / this.meta.g - 9);
    this.sprints.push({ s0, e: this.s, s1: this.s + hole - 4, v }); return this.gap(hole, dy).wide(land * this.R);
  }
  /** Prensas alternas a los lados. */
  forge(n = 2, beats = 6) { const L = 90 * n + 70; this.wide(L); for (let i = 0; i < n; i++) this.press(-L + 70 + i * 90, i % 2 ? 0 : -1, i % 2 ? 1 : 0, { beats, phase: i % 2 ? 0.5 : 0 }); return this; }
  /** Rocas que dejan paso por un lado u otro. */
  rocks(sides: number[], step = 150) { for (const d of sides) { this.wide(step); this.wall(-step * 0.4, 7, d < 0 ? 0 : -1, d < 0 ? 1 : 0, 5, { role: 'rock' }); } return this; }
  /** Camino alto opcional junto al carril dado: rampa de entrada solo alcanzable con un rebote bueno. */
  upper(ds: number, len: number, lane: number, h = 5, o: Opts = {}) {
    this.put(ds, len, lane, lane, { y: this.y + h, w: 8, ...o });
    this.cells.push({ id: this.cells.length, s: this.s + ds + len * 0.6, x: lane * 6, y: this.y + h + 1, risky: true });
    return this;
  }
  /** Altura de un piso: un salto normal sube uno; un buen rebote, dos. */
  get H() { return Math.round((87 / this.meta.g) * 10) / 10; }
  /**
   * Trazado por rejilla de cinco carriles: una cadena por fila de `row` metros, en el orden en que se recorren.
   * `.` vacío · `0 1 2 3` piso · `c d k` pisos 0, 1 y 2 con celda · `i f e r b m` impulso, freno, escarcha, resonante, brasa e imán (piso 0) · `I F R` impulso, freno y resonante en el 1
   * `x y` tramo que se cae al pisarlo (pisos 0 y 1) · `g` cristal que se rompe · `a A` tramo que aparece al acercarse (0 y 1) · `#` muro sobre el piso 0
   */
  map(rows: string[], o: { row?: number; flip?: boolean; y?: number; delay?: number; dist?: number } = {}) {
    const R = o.row ?? 20, n = rows.length, g = rows.map((r) => (o.flip ? [...r].reverse() : [...r])), base = this.y, H = this.H;
    const S: Record<string, Surf> = { i: 'impulso', I: 'impulso', e: 'escarcha', r: 'resonante', R: 'resonante', b: 'brasa', m: 'iman', g: 'cristal', f: 'freno', F: 'freno' }, lvl = (c: string) => (/[0-3]/.test(c) ? +c : c === 'k' ? 2 : /[dIRyAF]/.test(c) ? 1 : 0);
    const key = (c: string) => (c === '.' ? '' : lvl(c) + (S[c] ?? '') + (/[xyg]/.test(c) ? 'x' : /[aA]/.test(c) ? 'a' : '')), at = (i: number, k: number) => key(g[i]?.[k] ?? '.');
    const run = (i: number, k: number) => { const q = at(i, k); if (!q || at(i, k - 1) === q) return 0; let w = 1; while (at(i, k + w) === q) w++; return w; };
    for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) {
      const w = run(i, k), q = at(i, k); if (!w || (i && at(i - 1, k) === q && run(i - 1, k) === w)) continue;
      let L = 1; while (i + L < n && at(i + L, k) === q && run(i + L, k) === w) L++;
      const c = g[i][k], h = lvl(c), free = (j: number) => { for (let z = i; z < i + L; z++) if (at(z, j)) return 0; return 1; }, y = base + h * H;
      const bl = this.put(i * R, L * R, k - 2, k + w - 3, { y, th: 1.2 + h * H, surf: S[c] ?? 'normal', trigger: q.endsWith('x') ? caida(o.delay ?? 0.9) : q.endsWith('a') ? { type: 'arrive', dist: o.dist ?? 170, dur: 0.9, from: [(k + w / 2 - 2.5) * 9, h ? 14 : -16] } : undefined });
      bl.lvl = h; bl.x0 -= free(k - 1); bl.x1 += free(k + w); // un carril suelto es algo más ancho: perdona
    }
    g.forEach((r, i) => r.forEach((c, k) => { if ('cdk'.includes(c)) this.cells.push({ id: this.cells.length, s: this.s + (i + 0.5) * R, x: (k - 2) * 6, y: base + lvl(c) * H + 1, risky: c === 'k' }); if (c === '#') this.put((i + 0.5) * R - 2, 5, k - 2, k - 2, { y: base + 4.5, th: 4.5, role: 'wall' }); }));
    this.s += n * R; return this;
  }
  /** Pieza lejana de decorado a un lado: dist es la separación del eje. */
  side(kind: string, ds: number, dist: number, y = 0, scale = 1, yaw = 0) { return this.scene(kind, ds, dist, y, scale, yaw); }
  private pedidos: Pedido[] = [];
  /** Atajo con la rampa en el cursor (más `ds`), sobre calzada ancha; `x`, su eje en metros. Ver atajos.ts. */
  atajo(clase: Clase, x: number, o: Traza = {}) { this.pedidos.push({ clase, s: this.s + (o.ds ?? 0), x, o }); return this; }
  override build() { for (const p of this.pedidos) montar(this, p); return super.build(); }
  /** Arco que abraza toda la pista. */
  arch(kind = 'arch_l', ds = 0, scale = 1.6) { return this.scene(kind, ds, 0, -4, scale, 0); }
  /** Reparte piezas alternando lados a lo largo de lo construido. Llamar antes de build(). */
  flank(kinds: string[], n: number, dist = 42, y = -12, scale = 1) {
    const L = this.s;
    for (let i = 0; i < n; i++) {
      const d = i % 2 ? 1 : -1, s = 180 + ((L - 320) * i) / n;
      let base = 0; for (const b of this.blocks) if (b.role === 'floor' && b.s0 <= s && b.s1 >= s - 60) base = b.y0;
      this.scenes.push({ s, kind: kinds[i % kinds.length], x: d * (dist + ((i * 7) % 13)), y: base + y, scale, yaw: ((i * 73) % 60) - 30 });
    }
    return this;
  }
}
