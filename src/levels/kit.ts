// Piezas de trazado probadas con el bot (tools/bot/lab.ts). Las distancias escalan con la gravedad.
import { Builder, type Opts } from './builder.ts';
import { montar, type Clase, type Pedido, type Traza } from './atajos.ts';
import { monta, type Encargo, type Gesto, type Golpe } from './oleadas.ts';
import { topAt } from '../sim/sim.ts'; import { VUELTA } from '../sim/tubo.ts'; import { alto } from '../sim/crater.ts'; import type { Arma, Duelo, Surf, Trigger } from '../sim/types.ts'; import type { Clase as Vehiculo, Vagon } from '../sim/vagon.ts'; import type { Surco } from '../sim/nieve.ts';

export type Meta = ConstructorParameters<typeof Builder>[0];
export const caida = (delay = 0.8): Trigger => ({ type: 'collapse', delay });

type SinS<G> = G extends unknown ? Omit<G, 's'> : never;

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
   * `.` vacío · `0 1 2 3` piso · `c d k` pisos 0, 1 y 2 con celda · `i f e r b m` impulso, freno, escarcha, resonante, brasa e imán (piso 0) · `I F R` impulso, freno y resonante en el 1 · `J` impulso en el 2 · `s S` franja azul que rellena el escudo (0 y 1)
   * `n N` nieve honda y `h H` hielo (pisos 0 y 1) · `q` placa de hielo que cruje y cae
   * `x y` tramo que se cae al pisarlo (pisos 0 y 1) · `g` cristal que se rompe · `a A` tramo que aparece al acercarse (0 y 1) · `w W` carril firme, que la marea no se traga (0 y 1), y `p` con celda · `#` muro sobre el piso 0
   */
  map(rows: string[], o: { row?: number; flip?: boolean; y?: number; delay?: number; dist?: number } = {}) {
    const R = o.row ?? 20, n = rows.length, g = rows.map((r) => (o.flip ? [...r].reverse() : [...r])), base = this.y, H = this.H;
    const S: Record<string, Surf> = { i: 'impulso', I: 'impulso', J: 'impulso', e: 'escarcha', n: 'nieve', N: 'nieve', h: 'hielo', H: 'hielo', q: 'hielo', r: 'resonante', R: 'resonante', b: 'brasa', m: 'iman', g: 'cristal', f: 'freno', F: 'freno', s: 'escudo', S: 'escudo' }, lvl = (c: string) => (/[0-3]/.test(c) ? +c : /[kJ]/.test(c) ? 2 : /[dIRyAFSNHW]/.test(c) ? 1 : 0);
    const key = (c: string) => (c === '.' ? '' : lvl(c) + (S[c] ?? '') + (/[xygq]/.test(c) ? 'x' : /[aA]/.test(c) ? '+' : /[wWp]/.test(c) ? 'w' : '')), at = (i: number, k: number) => key(g[i]?.[k] ?? '.');
    const run = (i: number, k: number) => { const q = at(i, k); if (!q || at(i, k - 1) === q) return 0; let w = 1; while (at(i, k + w) === q) w++; return w; };
    for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) {
      const w = run(i, k), q = at(i, k); if (!w || (i && at(i - 1, k) === q && run(i - 1, k) === w)) continue;
      let L = 1; while (i + L < n && at(i + L, k) === q && run(i + L, k) === w) L++;
      const c = g[i][k], h = lvl(c), free = (j: number) => { for (let z = i; z < i + L; z++) if (at(z, j)) return 0; return 1; }, y = base + h * H;
      const bl = this.put(i * R, L * R, k - 2, k + w - 3, { y, th: 1.2 + h * H, surf: S[c] ?? 'normal', trigger: q.endsWith('x') ? caida(o.delay ?? 0.9) : q.endsWith('+') ? { type: 'arrive', dist: o.dist ?? 170, dur: 0.9, from: [(k + w / 2 - 2.5) * 9, h ? 14 : -16] } : undefined });
      bl.lvl = h; if (q.endsWith('w')) bl.seco = true; bl.x0 -= free(k - 1); bl.x1 += free(k + w); // un carril suelto es algo más ancho: perdona
    }
    g.forEach((r, i) => r.forEach((c, k) => { if ('cdkp'.includes(c)) this.cells.push({ id: this.cells.length, s: this.s + (i + 0.5) * R, x: (k - 2) * 6, y: base + lvl(c) * H + 1, risky: c === 'k' }); if (c === '#') this.put((i + 0.5) * R - 2, 5, k - 2, k - 2, { y: base + 4.5, th: 4.5, role: 'wall' }); }));
    this.s += n * R; return this;
  }
  /** Pieza lejana de decorado a un lado: dist es la separación del eje. */
  side(kind: string, ds: number, dist: number, y = 0, scale = 1, yaw = 0) { return this.scene(kind, ds, dist, y, scale, yaw); }
  private pedidos: Pedido[] = [];
  /** Atajo con la rampa en el cursor (más `ds`), sobre calzada ancha; `x`, su eje en metros. Ver atajos.ts. */
  atajo(clase: Clase, x: number, o: Traza = {}) { this.pedidos.push({ clase, s: this.s + (o.ds ?? 0), x, o }); return this; }
  /** Punto de control a `ds` metros del cursor, sobre suelo fijo. Con uno solo puesto a mano, el nivel ya no reparte los suyos: cada 600-900 m y con dos segundos libres detrás. */
  control(ds = 0) { this.controles.push(this.s + ds); return this; }
  /** Consejo de manejo que sale en ese metro mientras no se ha terminado el mapa: `toque`, `mantener`, `rebote`. */
  aviso(k: string, ds = 0) { this.avisos.push({ s: this.s + ds, k }); return this; }
  /** Nada cruza por delante en `len` metros desde el cursor (más `ds`): donde se elige camino. Llamar antes de flank(). */
  claro(len: number, ds = 0) { this.claros.push([this.s + ds, this.s + ds + len]); return this; }
  private puertas: number[] = [];
  /** Puerta de La Huida a `ds` metros del cursor: 70 m limpios antes y 40 después, con cuatro carriles o más. Con una puesta, el mapa ya no busca sitio. */
  puerta(ds = 0) { this.puertas.push(this.s + ds); return this; }
  /** Mar bajo la pista en `len` metros desde el cursor: olas de `amp` m que duran `pulsos`. Crece y muere en `ent` m, donde no se debe poner ningún hueco. Llamar antes del suelo. */
  mar(o: { amp?: number; pulsos?: number; ent?: number }, len: number) { this.olas.push({ s0: this.s, s1: this.s + len, amp: o.amp ?? 4, pulsos: o.pulsos ?? 4, ent: o.ent ?? 200 }); return this; }
  /** Oleaje que cambia: cada etapa dura `len` metros y se releva con la siguiente en `paso` m (300), sin tirones. La primera crece y la última muere en `ent` m. Con ocho pulsos o más, se salta en la cresta; `amp`, hasta 9 m con 8, 30 con 12 y 53 con 16, o la cresta tira la nave sola. */
  oleaje(E: { amp: number; pulsos: number; len: number; paso?: number }[], ent = 240) {
    let s = this.s; E.forEach((e, i) => { const a = i ? E[i - 1]!.paso ?? 300 : 0, z = i < E.length - 1 ? e.paso ?? 300 : 0; this.olas.push({ s0: s - a / 2, s1: s + e.len + z / 2, amp: e.amp, pulsos: e.pulsos, ent: a || ent, sal: z || ent }); s += e.len; }); return this;
  }
  /** La pista se hunde en el mar `hondo` metros y vuelve a salir `len` metros después, en `grados` de cuesta. El suelo va aparte. Alrededor, sin olas: que mueran antes y nazcan después. */
  sumerge(len: number, hondo = 52, grados = 14, giro = 140) {
    const l = this.keys[this.keys.length - 1]!, a = Math.max(this.s, l.s + 0.01), baja = hondo / Math.sin((grados * Math.PI) / 180) - giro, z = a + len, K = (s: number, p: number) => this.keys.push({ ...l, s, pitch: this.p0 + p, drift: 0 });
    K(a, 0); K(a + giro, -grados); K(a + giro + baja, -grados); K(a + 2 * giro + baja, 0); K(z - 2 * giro - baja, 0); K(z - giro - baja, grados); K(z - giro, grados); K(z, 0);
    let s = 0, y = 0; while (y < 3.5) { const k = Math.min(1, s / giro); y += Math.sin(((grados * Math.PI) / 180) * k * k * (3 - 2 * k)); s++; } this.aguas.push({ s0: a + s, s1: z - s, a, z }); return this;
  }
  /** Aro de burbujas a `h` metros sobre el cursor: quien lo cruza sube unos 10 m más. */
  aro(ds: number, lane: number, h: number, r = 4.5) { this.aros.push({ id: this.aros.length, s: this.s + ds, x: lane * 6, y: this.y + h, r }); return this; }
  /** Pared de agua por `lado`: se levanta al pasar por ahí, avisa un compás y barre `ancho` m. Quiere 350 m de pista sin nada más, y el vacío, en el lado contrario. */
  barrido(ds: number, lado: -1 | 1, o: { ancho?: number; fuerza?: number; alto?: number } = {}) { this.barridos.push({ id: this.barridos.length, s: this.s + ds, lado, ancho: o.ancho ?? 20, fuerza: o.fuerza ?? 10, alto: o.alto ?? 5 }); return this; }
  /** Cubierta de barco en `len` metros desde el cursor: se inclina `grados` a cada lado, una vuelta cada `pulsos`, y tira hacia el lado que baja. */
  cubierta(len: number, grados = 11, pulsos = 8) { this.cubiertas.push({ s0: this.s, s1: this.s + len, grados, pulsos }); return this; }
  /** En `len` metros desde el cursor el mar se traga la pista cada `cada` olas: el hueco va de `e` a `h` segundos después del pulso, estés donde estés. El suelo de debajo, entero y sin huecos. */
  marea(len: number, o: { e?: number; h?: number; cada?: number; piso?: number; ds?: number } = {}) { const s0 = this.s + (o.ds ?? 0); this.mareas.push({ s0, s1: s0 + len, e: o.e ?? 0.25, h: o.h ?? 1.15, cada: o.cada ?? 1, ...(o.piso === undefined ? null : { piso: this.y + o.piso * this.H }) }); return this; }
  /** Tubo en `len` metros desde el cursor: el suelo se enrolla en `ent` metros y se desenrolla en otros tantos. Llamar antes del suelo, que va con `anillo` y `placa`; fuera del tubo cerrado, nada a más de media vuelta. */
  tubo(len: number, ent = 260) { this.tubos.push({ s0: this.s, s1: this.s + len, ent }); return this; }
  /** Suelo de `ancho` metros de pared centrado abajo (sin decirlo, la vuelta entera), en dos mitades. Avanza. */
  anillo(len: number, ancho = VUELTA, o: Opts = {}) { for (const d of [-1, 1]) { const q = this.put(0, len, 0, 0, o); q.x0 = d < 0 ? -ancho / 2 : 0; q.x1 = d < 0 ? 0 : ancho / 2; } this.s += len; return this; }
  /** Placa del tubo: a `ds` metros del cursor, en el ángulo `grados` (0 abajo, 90 pared derecha, 180 techo) y de `ancho` metros de pared, 50 como mucho. No avanza. */
  placa(ds: number, len: number, grados: number, ancho = 24, o: Opts = {}) { const q = this.put(ds, len, 0, 0, o), c = (grados / 360) * VUELTA; q.x0 = c - ancho / 2; q.x1 = c + ancho / 2; return this; }
  /** Flechas de luz que corren por el suelo desde el ángulo `de` hacia `a` y acaban en el metro `ds`, donde hay que haber cambiado ya. Empiezan 2,5 s antes a 80. */
  flecha(ds: number, de: number, a: number, len = 200) { const m = VUELTA / 360; this.flechas.push({ s0: this.s + ds - len, s1: this.s + ds, x0: de * m, x1: a * m }); return this; }
  /** Muro que corta la placa del ángulo `grados` a `ds` metros del cursor, en gajos de 6 m. Con flechas hacia `salida`, el lado del rodeo: nunca un muro sin rodeo por la pared (lo comprueba tools/bot/cambios.ts). */
  muro(ds: number, grados: number, salida: number, o: { ancho?: number; h?: number } = {}) { const n = Math.round((o.ancho ?? 24) / 6), h = o.h ?? 12; for (let i = 0; i < n; i++) this.placa(ds, 5, grados + ((i - (n - 1) / 2) * 6 * 360) / VUELTA, 6, { y: this.y + h, th: h, role: 'wall' }); return this.flecha(ds - 20, grados, salida); }
  /** El tubo entero gira a `v` m/s de pared en `len` metros desde el cursor (más `ds`): se lleva la nave y hay que ir en contra. */
  gira(ds: number, len: number, v: number) { this.giros.push({ s0: this.s + ds, s1: this.s + ds + len, v }); return this; }
  /** Vuelta de suelo partida en `n` gajos que se hunde al pisarla. `falta`: el gajo que no está; `gira`, grados que se corre el reparto. Avanza. */
  derrumbe(len: number, n: number, falta = -1, gira = 0, delay = 1.3) { for (let i = 0; i < n; i++) if (i !== falta) this.placa(0, len, gira + (i * 360) / n, VUELTA / n, { trigger: caida(delay) }); this.s += len; return this; }
  /** Celda en ese ángulo. */
  celda(ds: number, grados: number, h = 1, risky = false) { return this.cell(ds, ((grados / 360) * VUELTA) / 6, h, risky); }
  /** Muela: un muro de `ancho` metros que cierra un arco y salta de un lado a otro a compás, `amp` grados a cada lado de `grados`. Va en gajos de 6 m para que siga la pared. */
  muela(ds: number, grados: number, o: { ancho?: number; amp?: number; beats: number; phase?: number; h?: number; len?: number }) { const n = Math.round((o.ancho ?? 42) / 6), h = o.h ?? 7; for (let i = 0; i < n; i++) this.placa(ds, o.len ?? 5, grados + ((i - (n - 1) / 2) * 6 * 360) / VUELTA, 6, { y: this.y + h, th: h, role: 'wall', motion: { axis: 'x', amp: ((o.amp ?? 90) / 360) * VUELTA, beats: o.beats, phase: o.phase ?? 0, shape: 'dwell' } }); return this; }
  /**
   * Vehículo quieto del convoy, a `ds` metros del cursor y en la fila -1 o 1 (la barcaza ocupa las dos). No avanza. Las filas empiezan a 2,5 m del eje y se pasa de una a otra de un salto.
   * `caja`, alta (un piso) y de 7 m, sin nada encima: la rápida · `plataforma`, baja y de 10, con franja azul, caucho y carga que tapa el lado de fuera (`carga`: 1) o el de dentro (-1; 0, sin carga): la lenta · `cisterna`, de 5,5 y a media altura, con impulso.
   */
  camion(ds: number, fila: -1 | 1, clase: Vehiculo, len: number, o: Partial<Vagon> & { carga?: -1 | 0 | 1; celda?: boolean } = {}) {
    const { carga = 1, celda, ...m } = o, H = this.H, y = this.y + (clase === 'caja' ? H : clase === 'cisterna' ? H / 2 : 0), W = clase === 'caja' ? 7 : clase === 'plataforma' ? 10 : 5.5, a = clase === 'barcaza' ? -12.5 : fila < 0 ? -2.5 - W : 2.5, z = clase === 'barcaza' ? 12.5 : a + W, B: number[] = [], n = this.vagones.length;
    const pon = (d: number, l: number, x0: number, x1: number, q: Opts = {}) => { const b = this.put(ds + d, l, 0, 0, { y, th: 1.4, ...q }); b.x0 = x0; b.x1 = x1; b.vagon = n; b.lvl = clase === 'caja' ? 1 : 0; B.push(b.id); };
    if (clase === 'cisterna') { const i = Math.round(len * 0.5); pon(0, i, a, z); pon(i, 40, a, z, { surf: 'impulso' }); pon(i + 40, len - i - 40, a, z); }
    else if (clase === 'plataforma') { const e = len * 0.32, f = 44; pon(0, e, a, z); pon(e, f, a, z, { surf: 'escudo' }); pon(e + f, len - e - f - 14, a, z); pon(len - 14, 14, a, z, { surf: 'freno' }); if (carga) { const d = carga * fila > 0, x = d ? z - 4.6 : a; for (const k of [0, 11.5]) pon(e + 8 + k, 11, x, x + 4.6, { y: y + 3.4, th: 3.4, role: 'wall' }); } }
    else pon(0, len, a, z);
    if (celda) this.cells.push({ id: this.cells.length, s: this.s + ds + len * 0.6, x: (a + z) / 2, y: y + 1, risky: clase === 'caja' });
    this.vagones.push({ clase, s0: this.s + ds, s1: this.s + ds + len, x0: a, x1: z, y, bloques: B, seg: 3.4, aviso: 1.4, dur: 1.5, d: 0, ...m }); return this;
  }
  /** Remolque ancho que ocupa las dos filas: el respiro, con el punto de control. Avanza. */
  barcaza(len = 180, control = true) { this.camion(0, 1, 'barcaza', len); if (control) this.control(24); this.s += len; return this; }
  /** El hueco de delante crece `d` metros. */
  acelera(ds: number, fila: -1 | 1, clase: Vehiculo, len: number, d = 34, o: Parameters<Kit['camion']>[4] = {}) { return this.camion(ds, fila, clase, len, { k: 'acelera', d, ...o }); }
  /** Viene `d` metros hacia la nave: el hueco se cierra y se abre por detrás. */
  descuelga(ds: number, fila: -1 | 1, clase: Vehiculo, len: number, d = 34, o: Parameters<Kit['camion']>[4] = {}) { return this.camion(ds, fila, clase, len, { k: 'descuelga', d, ...o }); }
  /** Se pasa a la otra fila cuando la nave acaba de subirse: o con él, o saltando. La otra fila, libre a su altura. */
  cruza(ds: number, fila: -1 | 1, clase: Vehiculo, len: number, o: Parameters<Kit['camion']>[4] = {}) { this.camion(ds, fila, clase, len, { k: 'cruza', seg: 2.2, aviso: 2.5, dur: 1.3, ...o }); const v = this.vagones[this.vagones.length - 1]!; v.d = -(v.x0 + v.x1); return this; }
  /** Se le parte el enganche: chispas desde antes de llegar, se frena un segundo después de subirse y vuelca. Al lado, siempre algo entero. */
  suelta(ds: number, fila: -1 | 1, clase: Vehiculo, len: number, o: Parameters<Kit['camion']>[4] = {}) { return this.camion(ds, fila, clase, len, { k: 'suelta', seg: 2.2, aviso: 3.2, ...o }); }
  /**
   * Rama que se dobla al caer encima y a los 1,2 s te lanza, entre los carriles `a` y `b` (-2 a 2). Cómo se usa y qué medidas pide, en la cabecera de src/sim/rama.ts.
   * Avanza el cursor; con `ds`, no: va a `ds` metros de él. `sube`, pisos por encima. `impulso`, los últimos metros aceleran.
   */
  rama(len = 190, o: Omit<Opts, 'motion' | 'trigger' | 'role'> & { a?: number; b?: number; ds?: number; sube?: number; impulso?: number } = {}) {
    const { a = -1, b = 1, ds, sube = 0, impulso = 0, ...q } = o, y = this.y + sube * this.H, B: number[] = [], n = this.ramas.length, pon = (d: number, l: number, m: Opts = {}) => { const k = this.put((ds ?? 0) + d, l, a, b, { y, th: 2.4, ...q, ...m }); k.rama = n; k.lvl = Math.min(2, Math.round(sube)); B.push(k.id); return k; };
    const k = pon(0, len - impulso); if (impulso) pon(len - impulso, impulso, { surf: 'impulso' });
    this.ramas.push({ s0: k.s0, s1: k.s0 + len, x0: k.x0, x1: k.x1, y, bloques: B }); if (ds === undefined) { this.s += len; this.y = y; } return this;
  }
  /** Hoja gigante que lanza siempre, se salte o no: `v` m/s, 22 si no se dice (6 m de alto y 1,2 s de vuelo). Va un palmo por encima del suelo que tenga debajo. No avanza. */
  hoja(ds: number, carril: number, o: Omit<Opts, 'motion' | 'trigger' | 'role'> & { len?: number; v?: number } = {}) { const { len = 26, v = 22, ...q } = o; this.put(ds, len, carril, carril, { w: 10, th: 0.8, y: this.y + 0.4, ...q }).hoja = v; return this; }
  /** Cráter en el cursor: media caña de `2W` metros que gira `giro` grados cada 100 m y acaba en rampa. Qué es cada cosa y ejemplos, en la cabecera de sim/crater.ts. Avanza, salvo con `avanza: false`. */
  crater(len: number, o: { W?: number; H?: number; f?: number; cx?: number; ent?: number; sal?: number; giro?: number; sale?: number; avanza?: boolean; surf?: Surf; trigger?: Trigger } = {}) {
    const W = o.W ?? 34, cx = o.cx ?? 0, sal = o.sal ?? 0, up = sal ? 0 : o.sale ?? 7, R = up ? 45 : 0, n = this.crateres.length, s = this.s, ent = o.ent ?? 100;
    this.crateres.push({ s0: s, s1: s + len, y: this.y, cx, W, H: o.H ?? 18, f: o.f ?? 6, ent, sal });
    const pon = (ds: number, l: number, q: Opts) => { const b = this.put(ds, l, 0, 0, { surf: o.surf, trigger: o.trigger, ...q }); b.x0 = cx - W; b.x1 = cx + W; b.crater = n; };
    pon(0, len - R, {}); if (R) pon(len - R, R, { up });
    if (o.giro !== undefined) { this.curve({ yaw: o.giro }, Math.max(ent, 90)); this.s = s + len - 90; this.curve({ yaw: 0 }, 90); this.s = s; }
    if (o.avanza !== false) { this.s += len; this.y += up; } return this;
  }
  /** Celda en la pared del último cráter: `u`, de -1 (borde izquierdo) a 1; `ds`, metros desde su boca. */
  enCrater(ds: number, u: number, h = 1, risky = false) { const n = this.crateres.length - 1, q = this.crateres[n]!, x = q.cx + u * q.W; this.cells.push({ id: this.cells.length, s: q.s0 + ds, x, y: q.y + alto(q, q.s0 + ds, x) + h, risky }); return this; }
  /** Piedra en la pared del último cráter. */
  roca(ds: number, u: number, ancho = 6, h = 4) { const n = this.crateres.length - 1, q = this.crateres[n]!, x = q.cx + u * q.W, b = this.put(q.s0 + ds - this.s, 7, 0, 0, { y: q.y + alto(q, q.s0 + ds, x) + h, th: h + 2, role: 'rock' }); b.x0 = x - ancho / 2; b.x1 = x + ancho / 2; return this; }
  /** Nieve honda de carril a carril (toda la calzada si no se dice). Avanza. */
  nieve(len: number, a = -2, b = 2, o: Opts = {}) { return this.floor(len, a, b, { surf: 'nieve', ...o }); }
  /** Hielo. Con `cruje`, la placa se rompe un segundo después de pisarla: siempre queda por detrás. Avanza. */
  hielo(len: number, a = -2, b = 2, o: Opts & { cruje?: boolean } = {}) { const { cruje, ...m } = o; return this.floor(len, a, b, { surf: 'hielo', ...(cruje ? { trigger: caida(1) } : null), ...m }); }
  /**
   * Surco de nieve pisada: puntos [metros desde el cursor, carril], unidos con curvas suaves; el suelo de nieve va aparte. No avanza. `w`, ancho; `hasta`, metro en que se corta aunque haya más puntos; `roto`, acaba en un agujero.
   * `quien` lo abre yendo `va` metros por delante de la nave (150), y se le ve; sin nadie, ya estaba. Más de 1 m de lado por cada 8 no lo sigue la nave a fondo.
   */
  surco(pts: [number, number][], o: { w?: number; hasta?: number; roto?: boolean; quien?: Surco['quien']; va?: number } = {}) { const p = pts.map(([d, k]) => [this.s + d, k * 6] as [number, number]); this.surcos.push({ id: this.surcos.length, pts: p, w: o.w ?? 5, s0: p[0]![0], s1: o.hasta === undefined ? p[p.length - 1]![0] : this.s + o.hasta, va: o.va ?? 150, ...(o.roto ? { roto: true } : null), ...(o.quien ? { quien: o.quien } : null) }); return this; }
  private golpes: Encargo[] = [];
  /** Oleada a `ds` metros del cursor (el suelo puede ir después): `b.oleada(60, [{ k: 'taladro', s: 0, carril: 0 }, { k: 'embestida', s: 200, lado: 1 }, { k: 'barrera', s: 420, libre: 2 }])`. `s`, metros desde ahí hasta donde golpea; avisa sola 250 m antes o más. Entre golpes, 100 m; entre uno y el segundo que le sigue, 365. */
  oleada(ds: number, golpes: Golpe[]) { for (const g of golpes) this.golpes.push({ s: this.s + ds, g }); return this; }
  /**
   * EL DUELO contra el caudillo, sobre el terreno de cada mapa (ver sim/duelo.ts; muestra entera en prueba-jefe.ts). Todo va a `ds` metros del cursor y el suelo puede ir después. En orden:
   *   `b.duelo({ jefe: 0 })`: abre la fase 1 con su punto de control. `trampa`, si no es la de ese caudillo; `trono`, a cuántos metros del cursor espera sentado y a qué altura.
   *   `b.nucleo(150, 0)`: el regalo, antes del primer golpe. Luego, `b.gesto(420, { k: 'zarpazo' })` y su núcleo donde lleva esquivarlo: `b.nucleo(420, 0, { h: 3.4 })`.
   *   `b.fase()`: fase 2. `b.tira(500, 2, { piso: 2 })`: placa que le echa encima la trampa: dos trozos. Dos por duelo, por la línea difícil, y algún núcleo suelto.
   *   `b.fase()`, unos 80 m de suelo y `b.remate()`: fase 3 entera; avanza.
   * Los metros de un núcleo son los de la pista; `carril`, de -2 a 2, vale con decimales. Entre gestos, unos 340 m. Reglas, en `faltas()`: se comprueba que siempre hay salida a 60, 80 y 110.
   */
  duelo(o: { jefe: number; trampa?: number; trono?: { s: number; y: number } }) { this.du = { trono: o.trono && { s: this.s + o.trono.s, y: o.trono.y }, jefe: o.jefe, trampa: o.trampa ?? o.jefe, s0: this.s, s1: 0, n: 0, fases: [], decide: 0, remate: [0, 0, 0], armas: [] }; return this.fase(); }
  private du: Duelo | null = null; private pisos: number[] = []; private tras: number[] = [];
  /** Empieza la fase siguiente en el cursor (más `ds`), con su punto de control: 90 m de suelo fijo antes y los 128 de después sin golpes. */
  fase(ds = 0) { this.du!.fases.push(this.s + ds); return this.control(ds - 10); }
  /** Un golpe suyo que cae a `ds` metros: `{ k: 'zarpazo' }` (barra que se salta), `{ k: 'zarpazo', alta: true }` (se pasa por debajo), `{ k: 'lluvia', carriles: [0, -1], paso: 45 }` o `{ k: 'pisoton' }`. */
  gesto(ds: number, g: SinS<Gesto>) { this.golpes.push({ s: this.s + ds, g: { ...g, s: 0 } as Gesto, asalto: this.du!.n++ }); return this; }
  private arma(k: Arma['k'], ds: number, carril: number, piso: number, h: number, quita: number, m: Partial<Arma> = {}) { const A = this.du!.armas; A.push({ id: A.length, k, s: this.s + ds, x: carril * 6, y: h, quita, ...m }); this.pisos.push(this.y + piso * this.H); return this; }
  /** Núcleo: al cogerlo, un trozo de vida. `h`, a qué altura sobre el suelo (3,4 pide saltar); `tras`, si el último golpe puesto nos da, se apaga. */
  nucleo(ds: number, carril: number, o: { h?: number; piso?: number; tras?: boolean } = {}) { return this.arma('nucleo', ds, carril, o.piso ?? 0, o.h ?? 1.6, 1, o.tras ? { tras: this.du!.n - 1 } : {}); }
  /** Placa que le tira encima la trampa de su mundo: dos trozos. La trampa cuelga `cae` metros más allá, por el lado `lado`. */
  tira(ds: number, carril: number, o: { piso?: number; cae?: number; lado?: -1 | 1 } = {}) { return this.arma('placa', ds, carril, o.piso ?? 0, 0.6, 2, { cae: [this.s + ds + (o.cae ?? 150), (o.lado ?? (carril < 0 ? -1 : 1)) * 29] }); }
  /** Construye con `f` un tramo que solo existe si el caudillo ha caído (1) o si se ha escapado (-1). No avanza. Sin celdas. */
  private siCae(si: 1 | -1, f: (b: this) => void) { const n = this.blocks.length, s = this.s, y = this.y; f(this); const e = this.s; for (const q of this.blocks.slice(n)) q.trigger = { type: 'duelo', si, ...(si > 0 && q.surf === 'resonante' ? { dy: 1.1, dur: 0.8 } : null) }; this.s = s; this.y = y; return e; }
  /** El remate: aquí se decide si cae (cinco trozos quitados). 260 m de suelo y luego, en los mismos metros, él (brazo, tres placas del lomo que se hunden y la cabeza con el corazón) o la pista de siempre, con dos saltos (`normal`, otra si se quiere: 420 m). Después hacen falta 240 m de suelo ancho: ahí cae la nave. */
  remate(o: { normal?: (b: Kit) => void } = {}) {
    const d = this.du!, L = 420; d.decide = this.s; this.wide(260, { w: 30 }); const s = this.s, y = this.y;
    this.siCae(1, () => { this.put(0, 64, 0, 0, { w: 24, up: 8, th: 3 }); [74, 169, 264].forEach((ds, i) => this.put(ds, 85, 0, 0, { w: 26, y: y + [7.4, 5, 2.8][i]!, th: 4, surf: 'resonante' })); this.put(358, 72, 0, 0, { w: 26, y: y + 1, th: 5 }); });
    this.siCae(-1, () => { if (o.normal) o.normal(this); else { const h = this.G, a = Math.round((L - 2 * h) / 3); this.floor(a, 0, 0, { w: 30 }).gap(h).floor(a, 0, 0, { w: 22 }).gap(h).floor(L - 2 * (a + h), 0, 0, { w: 30 }); } });
    this.s = s; this.y = y; this.arma('corazon', 404, 0, 0, 8, 1); this.s += L; d.remate = [s, s + L, y]; d.s1 = this.s; return this;
  }
  override build() {
    for (const p of this.pedidos) montar(this, p); this.oleadas = monta(this, this.golpes); const d = this.du; d?.armas.forEach((a, i) => { let y = this.pisos[i]!, m = 1.6; for (const b of this.blocks) if (b.role === 'floor' && !b.trigger?.si && a.s >= b.s0 && a.s <= b.s1 && a.x > b.x0 - 1 && a.x < b.x1 + 1) { const h = topAt(b, a.s); if (Math.abs(h - this.pisos[i]!) < m) { m = Math.abs(h - this.pisos[i]!); y = h; } } a.y += y; if (a.tras !== undefined) a.tras = this.oleadas.find((q) => 'asalto' in q && q.asalto === a.tras)!.id; });
    const lv = super.build(); if (this.puertas.length) lv.puertas = this.puertas; if (d) { d.armas.sort((p, q) => p.s - q.s).forEach((a, i) => { a.id = i; }); lv.duelo = d; (lv.claros ??= []).push([d.s0 - 260, d.s1 + 420]); } return lv;
  }
  /** Arco que abraza toda la pista. */
  arch(kind = 'arch_l', ds = 0, scale = 1.6) { return this.scene(kind, ds, 0, -4, scale, 0); }
  /** Reparte piezas alternando lados a lo largo de lo construido. Llamar antes de build(). */
  flank(kinds: string[], n: number, dist = 42, y = -12, scale = 1) {
    const L = this.s;
    for (let i = 0; i < n; i++) {
      const d = i % 2 ? 1 : -1, s = 180 + ((L - 320) * i) / n; if (this.claros.some(([a, z]) => s > a && s < z)) continue;
      let base = 0; for (const b of this.blocks) if (b.role === 'floor' && b.s0 <= s && b.s1 >= s - 60) base = b.y0;
      this.scenes.push({ s, kind: kinds[i % kinds.length], x: d * (dist + ((i * 7) % 13)), y: base + y, scale, yaw: ((i * 73) % 60) - 30 });
    }
    return this;
  }
}
