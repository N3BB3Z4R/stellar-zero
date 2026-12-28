/** Diagramas animados de "Cómo se juega". Usan los valores reales de T. */
import { T } from '../sim/tuning.ts';
import { COSECHADORA, NAVE_LADO, PANEL } from './art.ts';
import { L } from './i18n.ts';

const NS = 'http://www.w3.org/2000/svg';
function el(parent: Element, tag: string, a: Record<string, string | number> = {}, text?: string): SVGElement {
  const e = document.createElementNS(NS, tag) as SVGElement;
  for (const k in a) e.setAttribute(k, String(a[k]));
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e); return e;
}
const svg = (host: HTMLElement) => el(host, 'svg', { viewBox: '0 0 360 220', class: 'ec-diag' });

export interface Diagram { draw(t: number): void; still: number }

/** 1. La ventana del rebote: pulsar en lo alto del botecito frente a pulsar al tocar. */
export function reboundDiagram(host: HTMLElement): Diagram {
  const s = svg(host), g = 38, ground = 180, ky = 24, kx = 122;
  const bdur = 2 * T.bounceE * T.jumpV / g;
  const runs = [
    { q: 1, label: L.diagram.pressTop },
    { q: 0.05, label: L.diagram.pressLand },
  ];
  el(s, 'path', { d: `M12 ${ground}H348`, class: 'ln' });
  for (let x = 12; x <= 348; x += 14) el(s, 'path', { d: `M${x} ${ground}l-5 7`, class: 'faint' });
  const tFall = 0.4, x0 = 24;
  const band = el(s, 'rect', { x: x0 + tFall * kx, y: 40, width: bdur * kx, height: ground - 40, class: 'band' });
  const bx = x0 + tFall * kx;
  for (let i = 0; i < 22; i++) {
    const k = (i + 0.5) / 22;
    el(s, 'rect', { x: bx + (i / 22) * bdur * kx, y: ground + 11, width: bdur * kx / 22 + 0.5, height: 5, class: 'sigf', opacity: Math.max(0.07, 4 * k * (1 - k)) ** 1.6 });
  }
  el(s, 'text', { x: bx + bdur * kx / 2, y: ground + 31, 'text-anchor': 'middle', class: 'small' }, L.diagram.window);
  const hop = el(s, 'path', { class: 'dash' }), hopLabel = el(s, 'text', { x: bx + bdur * kx + 6, y: ground - 8, class: 'small' }, L.diagram.hop);
  const ghost = el(s, 'path', { class: 'dash' }), path = el(s, 'path', { class: 'sig' });
  const ring = el(s, 'circle', { class: 'ring', r: 0 }), dot = el(s, 'path', { d: 'M-9 3L0 -5 9 3 0 0Z', class: 'ship' });
  const tap = el(s, 'g'); el(tap, 'rect', { x: -22, y: -11, width: 44, height: 16, class: 'key on' }); el(tap, 'text', { x: 0, y: 1, 'text-anchor': 'middle', class: 'keyt on' }, L.diagram.jump);
  const label = el(s, 'text', { x: 180, y: 20, 'text-anchor': 'middle' });
  const height = (t: number, q: number) => {
    const press = tFall + bdur * (q > 0.5 ? 0.5 : 0.04);
    const fallH = T.jumpV * T.jumpV / (2 * g);
    if (t < tFall) return fallH * (1 - (t / tFall) ** 2);
    if (t < press) { const u = t - tFall; return Math.max(0, T.bounceE * T.jumpV * u - g * u * u / 2); }
    const u0 = press - tFall, h0 = Math.max(0, T.bounceE * T.jumpV * u0 - g * u0 * u0 / 2);
    const v = T.jumpV + T.chainGain * T.jumpV * q, u = t - press;
    return Math.max(0, h0 + v * u - g * u * u / 2);
  };
  const trace = (q: number, upto: number) => {
    let d = '';
    for (let t = 0; t <= upto + 1e-6; t += 0.012) {
      const h = height(t, q); d += `${d ? 'L' : 'M'}${(x0 + t * kx).toFixed(1)} ${(ground - h * ky).toFixed(1)}`;
      if (t > tFall + bdur && h <= 0) break;
    }
    return d;
  };
  let d = '';
  for (let i = 0; i <= 24; i++) { const u = bdur * i / 24; d += `${d ? 'L' : 'M'}${bx + u * kx} ${ground - (T.bounceE * T.jumpV * u - g * u * u / 2) * ky}`; }
  hop.setAttribute('d', d); void hopLabel;
  const span = 2.6, slow = 0.5, total = span / slow * runs.length;
  return {
    still: (tFall + bdur / 2 + 0.55) / slow,
    draw(time) {
      const c = time % total, i = Math.floor(c / (total / runs.length)), r = runs[i];
      const press = tFall + bdur * (r.q > 0.5 ? 0.5 : 0.04);
      const t = Math.min((c - i * total / runs.length) * slow, 2.3);
      const x = x0 + Math.min(t, 2.2) * kx, y = ground - height(t, r.q) * ky;
      path.setAttribute('d', trace(r.q, t));
      ghost.setAttribute('d', i === 1 ? trace(1, 2.2) : '');
      dot.setAttribute('transform', `translate(${x} ${y})`);
      const k = (t - tFall) / bdur, on = k >= 0 && k <= 1 && t < press;
      ring.setAttribute('r', on ? String(6 + 20 * Math.abs(0.5 - k) * 2) : '0'); ring.setAttribute('cx', String(x)); ring.setAttribute('cy', String(y));
      band.setAttribute('class', on ? 'band lit' : 'band');
      const flash = t >= press && t < press + 0.3;
      tap.setAttribute('transform', `translate(${x0 + press * kx} ${56})`); tap.setAttribute('opacity', flash ? '1' : '0');
      label.textContent = r.label;
    },
  };
}

/** 2. La regla de la diagonal: al tocar suelo manda la flecha. Vista desde arriba, avanzando hacia la derecha. */
export function diagonalDiagram(host: HTMLElement): Diagram {
  const s = svg(host), top = 46, lane = 30, mid = top + lane * 1.5;
  for (let i = 0; i <= 3; i++) el(s, 'path', { d: `M12 ${top + i * lane}H348`, class: i % 3 ? 'faint dashed' : 'ln' });
  const land = 172, takeoff = 60, y0 = mid + lane, y1 = mid;
  el(s, 'path', { d: `M${takeoff} ${top}v${lane * 3}`, class: 'faint' });
  el(s, 'path', { d: `M${land} ${top}v${lane * 3}`, class: 'faint' });
  el(s, 'text', { x: takeoff, y: top + lane * 3 + 14, 'text-anchor': 'middle', class: 'small' }, L.diagram.takeoff);
  el(s, 'text', { x: land, y: top + lane * 3 + 14, 'text-anchor': 'middle', class: 'small' }, L.diagram.touch);
  const k = (y1 - y0) / (land - takeoff);
  const cases = [
    { end: (x: number) => y1 + k * (x - land), label: L.diagram.hold, keys: [1, 0] },
    { end: (_x: number) => y1, label: L.diagram.release, keys: [0, 0] },
    { end: (x: number) => y1 - k * (x - land), label: L.diagram.reverse, keys: [0, 1] },
  ];
  const ghosts = cases.map(c => el(s, 'path', { d: `M${takeoff} ${y0}L${land} ${y1}L330 ${c.end(330)}`, class: 'dash' }));
  const path = el(s, 'path', { class: 'sig' }), ship = el(s, 'path', { d: 'M10 0L-7 -8 -3 0 -7 8Z', class: 'ship' });
  const cap = (x: number, glyph: string) => {
    const g = el(s, 'g', { transform: `translate(${x} 177)` });
    const r = el(g, 'rect', { x: 0, y: 0, width: 30, height: 30, class: 'key' });
    const t = el(g, 'text', { x: 15, y: 21, 'text-anchor': 'middle', class: 'keyt' }, glyph);
    return (on: boolean) => { r.setAttribute('class', on ? 'key on' : 'key'); t.setAttribute('class', on ? 'keyt on' : 'keyt'); };
  };
  const left = cap(146, '←'), right = cap(184, '→');
  const label = el(s, 'text', { x: 180, y: 22, 'text-anchor': 'middle' });
  const each = 3.2;
  return {
    still: 2.6,
    draw(time) {
      const i = Math.floor(time / each) % 3, c = cases[i], x = Math.min(330, 24 + ((time % each) / 2.6) * 306);
      const y = x < takeoff ? y0 : x < land ? y0 + k * (x - takeoff) : c.end(x);
      let d = `M24 ${y0}`;
      if (x >= takeoff) d += `H${takeoff}`;
      if (x >= land) d += `L${land} ${y1}`;
      d += `L${x} ${y}`;
      path.setAttribute('d', d);
      const ang = x < takeoff ? 0 : x < land ? Math.atan(k) : Math.atan2(c.end(x + 1) - c.end(x), 1);
      ship.setAttribute('transform', `translate(${x} ${y}) rotate(${ang * 180 / Math.PI})`);
      ghosts.forEach((g, j) => g.setAttribute('opacity', j === i ? '0' : '0.55'));
      // en vuelo el rumbo ya está fijado; en el suelo vuelve a mandar la flecha
      const held = x >= land - 14 ? c.keys : x < takeoff + 30 ? [1, 0] : [0, 0];
      left(!!held[0]); right(!!held[1]);
      label.textContent = c.label;
    },
  };
}

/** 3. Acelerador frente a depósito en un nivel de 5.400 m. */
export function fuelDiagram(host: HTMLElement): Diagram {
  const s = svg(host), len = 5400, x0 = 68, w = 216;
  el(s, 'text', { x: 12, y: 22, class: 'small' }, 'm/s');
  el(s, 'text', { x: x0, y: 22, class: 'small' }, L.diagram.track);
  el(s, 'text', { x: 348, y: 22, 'text-anchor': 'end', class: 'small' }, L.diagram.tank);
  const rows = [50, 60, 80, T.vTurbo].map((v, i) => {
    const turbo = i === 3, y = 46 + i * 42, secs = len / v;
    const over = Math.min(1, Math.max(0, (v - T.vCruise) / (T.vMax - T.vCruise)));
    const rate = T.drain * (1 + T.drainFast * over) + (turbo ? T.turboDrain : 0);
    el(s, 'text', { x: 12, y: y + 8, class: turbo ? 'big sigf' : 'big' }, String(v));
    if (turbo) el(s, 'text', { x: 12, y: y + 21, class: 'small' }, L.diagram.turbo);
    el(s, 'path', { d: `M${x0} ${y}h${w}m0 -8v16`, class: 'ln' });
    const run = el(s, 'path', { class: 'sig' }), ship = el(s, 'path', { d: 'M9 0L-6 -6 -3 0 -6 6Z', class: 'ship' });
    el(s, 'rect', { x: x0, y: y + 10, width: w, height: 4, class: 'trough' });
    const bar = el(s, 'rect', { x: x0, y: y + 10, width: w, height: 4, class: 'bone' });
    const val = el(s, 'text', { x: 348, y: y + 8, 'text-anchor': 'end', class: 'big' });
    return { v, y, secs, rate, run, ship, bar, val };
  });
  const foot = el(s, 'text', { x: 180, y: 214, 'text-anchor': 'middle', class: 'small' }, L.diagram.cell(T.cellFuel));
  void foot;
  return {
    still: 7,
    draw(time) {
      const t = (time % 9) * 18; // segundos de carrera
      for (const r of rows) {
        const empty = T.tank / r.rate, tt = Math.min(t, r.secs, empty);
        const x = x0 + w * (tt * r.v) / len, left = Math.max(0, T.tank - tt * r.rate);
        r.run.setAttribute('d', `M${x0} ${r.y}H${x}`);
        r.ship.setAttribute('transform', `translate(${x} ${r.y})`);
        r.bar.setAttribute('width', String(w * left / T.tank));
        const dry = left <= 0.01;
        r.val.textContent = dry ? L.diagram.dry : String(Math.round(left));
        r.val.setAttribute('class', dry ? 'big sigf' : 'big');
      }
    },
  };
}

const suave = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const cruda = (parent: Element, html: string, a: Record<string, string | number> = {}) => { const g = el(parent, 'g', a); g.innerHTML = html; return g; };

/** 4. Atajos, de perfil: la rampa lanza a una ruta más rápida; con tres rayas en el panel hay que traer velocidad, y quien no llega cae a la calzada. */
export function shortcutDiagram(host: HTMLElement): Diagram {
  const s = svg(host), road = 186, x0 = 104, lip = 152, top = 150, up = 112, slab = 240;
  el(s, 'path', { d: `M12 ${road}H348`, class: 'ln' });
  for (let x = 20; x <= 348; x += 14) el(s, 'path', { d: `M${x} ${road}l-5 7`, class: 'faint' });
  el(s, 'path', { d: `M${slab} ${up}H352V${up + 9}H${slab + 8}Z`, class: 'ata' }); el(s, 'text', { x: 348, y: up + 26, 'text-anchor': 'end', class: 'small' }, L.diagram.fastLane);
  const luces = [0, 1, 2, 3, 4, 5].map(() => el(s, 'path', { d: 'M0 2.2 4 4.5 0 6.8', class: 'atal' }));
  el(s, 'path', { d: `M${x0} ${road}L${lip} ${top}V${road}Z`, class: 'rampa' }); for (const k of [0.36, 0.6, 0.84]) el(s, 'path', { d: 'M-3-4 2 0-3 4', class: 'ama', transform: `translate(${x0 + (lip - x0) * k + 5} ${road - (road - top) * k + 8}) rotate(-37)` });
  const dron = el(s, 'g'); el(dron, 'path', { d: 'M-26-26H-12M12-26H26M-19-26V-22H19V-26M-9-22-6-18H6L9-22', class: 'ln' }); el(dron, 'rect', { x: -31, y: -18, width: 62, height: 35, class: 'neon' });
  const p1 = cruda(dron, PANEL.atajo, { class: 'picto', transform: 'translate(0 0) scale(.148)' }), p2 = cruda(dron, PANEL.veloz, { class: 'picto', transform: 'translate(0 0) scale(.148)' });
  const gana = (dx: number) => top - 1.3 * dx + ((up - top + 135.2) / 10816) * dx * dx, pierde = (dx: number) => top - 0.74 * dx + ((road - top + 56.24) / 5776) * dx * dx;
  const alto = (x: number, ok: boolean) => (x < x0 ? road : x < lip ? road - ((x - x0) * (road - top)) / (lip - x0) : ok ? (x < lip + 104 ? gana(x - lip) : up) : x < lip + 76 ? pierde(x - lip) : road);
  const via = (ok: boolean, a: number, b: number) => { let d = ''; for (let x = a; x <= b; x += 4) d += `${d ? 'L' : 'M'}${x} ${(alto(x, ok) - 5).toFixed(1)}`; return d; };
  const otra = el(s, 'path', { class: 'dash' }), path = el(s, 'path', { class: 'sig' }), ship = el(s, 'g'); const llama = el(ship, 'path', { class: 'sigf' }); el(ship, 'path', { d: 'M-10 3L-8-3 0-5 11 2 4 4Z', class: 'ship' });
  const label = el(s, 'text', { x: 180, y: 22, 'text-anchor': 'middle' }), casos = [{ v: 150, ok: true, rayas: false, t: L.diagram.panel }, { v: 84, ok: false, rayas: true, t: L.diagram.stripesSlow }, { v: 230, ok: true, rayas: true, t: L.diagram.stripesFast }], dura = casos.map(c => 330 / c.v + 1), total = dura.reduce((a, b) => a + b, 0);
  return {
    still: 1.42,
    draw(time) {
      let t = time % total, i = 0; while (t > dura[i]!) t -= dura[i++]!; const c = casos[i]!, x = Math.min(346, 16 + t * c.v), y = alto(x, c.ok) - 5, ang = Math.atan2(alto(x + 1, c.ok) - alto(x - 1, c.ok), 2) * 57.3;
      dron.setAttribute('transform', `translate(50 ${98 + Math.sin(time * 2.4) * 2.5})`); p1.setAttribute('opacity', c.rayas ? '0' : '1'); p2.setAttribute('opacity', c.rayas ? '1' : '0');
      luces.forEach((l, k) => l.setAttribute('transform', `translate(${slab + 12 + ((k * 17 + time * 46) % 100)} ${up})`));
      path.setAttribute('d', via(c.ok, 16, x)); otra.setAttribute('d', c.rayas ? via(!c.ok, lip, 346) : ''); ship.setAttribute('transform', `translate(${x} ${y}) rotate(${x > 344 ? 0 : ang.toFixed(1)})`); llama.setAttribute('d', `M-9-2-${(12 + (c.v - 80) * 0.17 + Math.sin(time * 40) * 2).toFixed(1)} 0-9 3Z`); label.textContent = c.t;
    },
  };
}

/** 5. Lo que hay más arriba, visto desde la nave: placa amarilla y negra, se salta; roja y blanca, se rodea. */
export function heightDiagram(host: HTMLElement): Diagram {
  const s = svg(host), A = { x: 56, w: 118, y: 112, b: 158 }, B = { x: 186, w: 118, y: 74, b: 158 };
  for (const x of [-60, 8, 180, 352, 420]) el(s, 'path', { d: `M${180 + (x - 180) * 0.27} ${158 - 62}L${x} 216`, class: 'faint' });
  el(s, 'path', { d: `M12 ${A.b}H348`, class: 'faint' }); el(s, 'path', { d: `M${A.x} ${A.y}L128 62H178L${A.x + A.w} ${A.y}Z`, class: 'suelo' }); el(s, 'path', { d: `M${B.x} ${B.y}L188 56H232L${B.x + B.w} ${B.y}Z`, class: 'suelo' });
  const tapa = (id: string, q: typeof A) => { const c = el(s, 'clipPath', { id }); el(c, 'rect', { x: q.x, y: q.y, width: q.w, height: q.b - q.y }); const g = el(s, 'g', { 'clip-path': `url(#${id})` }); return g; };
  const ga = tapa('ec-placa-a', A), gb = tapa('ec-placa-b', B); el(ga, 'rect', { x: A.x, y: A.y, width: A.w, height: A.b - A.y, class: 'negro' }); el(gb, 'rect', { x: B.x, y: B.y, width: B.w, height: B.b - B.y, class: 'blanco' });
  const sube = el(ga, 'g'); for (let j = -1; j < 5; j++) { let d = `M${A.x} ${A.b - j * 18}`; for (let k = 0; k < 4; k++) d += 'l14.75-13 14.75 13'; el(sube, 'path', { d, class: 'zig' }); } for (let k = -4; k < 7; k++) el(gb, 'path', { d: `M${B.x + k * 24} ${B.b}l${B.b - B.y} ${B.y - B.b}`, class: 'rojo' });
  el(s, 'path', { d: `M${A.x} ${A.y}h${A.w}`, class: 'canto' });
  const giro = el(s, 'path', { d: 'M236 196C214 190 158 190 134 196M144 188 133 196 146 203', class: 'dash' }), ship = el(s, 'g'); el(ship, 'path', { d: 'M-24 4-7-4 0-9 7-4 24 4 8 6 0 9-8 6Z', class: 'ship' }); const fuego = el(ship, 'g'); for (const x of [-5, 5]) el(fuego, 'circle', { cx: x, cy: 3, r: 2.6, class: 'sigf' });
  const label = el(s, 'text', { x: 180, y: 24, 'text-anchor': 'middle' }), cada = 3.4;
  return {
    still: 1.05,
    draw(time) {
      const n = Math.floor(time / cada) % 2, t = time % cada, r = n ? 0.85 : 0, x = n ? 245 - 130 * suave(0.35, 1.15, t) : 115, u = Math.max(0, t - r), k = suave(0.1, 1.9, u), salto = u > 0.55 && u < 1.45 ? Math.sin(((u - 0.55) / 0.9) * Math.PI) : 0;
      const suelo = u < 1 ? 204 - 26 * suave(0, 1, u) : 104 - 34 * suave(1.2, 2.5, u), y = u < 0.55 ? suelo : u < 1.45 ? 190 + (100 - 190) * suave(0.55, 1.35, u) - salto * 16 : suelo, z = 1.25 - 0.85 * k;
      ship.setAttribute('transform', `translate(${(x + (146 - x) * suave(1.4, 2.6, u) * 0.8).toFixed(1)} ${y.toFixed(1)}) scale(${z.toFixed(3)}) rotate(${n ? (-16 * Math.sin(suave(0.35, 1.15, t) * Math.PI)).toFixed(1) : 0})`); ship.setAttribute('opacity', String(1 - suave(2.2, 2.6, u)));
      sube.setAttribute('transform', `translate(0 ${-((time * 22) % 18)})`); giro.style.opacity = n ? '.8' : '0'; label.textContent = n ? L.diagram.redWhite : L.diagram.yellowBlack;
    },
  };
}

/** 6. La Huida, de perfil: despacio, la fauce se acerca y muerde; rápido, se queda atrás. Arriba, los siete mundos que hay que cruzar. */
export function escapeDiagram(host: HTMLElement): Diagram {
  const s = svg(host), suelo = 194, colores = ['#ff7a59', '#8fe3ff', '#b9d94a', '#e7b562', '#ff5630', '#ff4f9a', '#a7f0d2'], pista = el(s, 'path', { class: 'ln' }), marcas = el(s, 'path', { class: 'faint' });
  const mundos = colores.map((c, i) => { el(s, 'path', { d: `M${196 + i * 22} 34h17l-3 7h-17Z`, class: 'trough' }); return el(s, 'path', { d: `M${196 + i * 22} 34h17l-3 7h-17Z`, style: `fill:${c}` }); });
  const maq = cruda(s, COSECHADORA, { class: 'coz' }), tambor = maq.querySelector('.tam')!, nave = el(s, 'g'), burbuja = el(nave, 'ellipse', { rx: 33, ry: 17, class: 'ring' }); cruda(nave, NAVE_LADO, { class: 'coz' });
  const cota = el(s, 'path', { class: 'sig' }), cifra = el(s, 'text', { 'text-anchor': 'middle', class: 'big' }), label = el(s, 'text', { x: 350, y: 24, 'text-anchor': 'end' }), dura = 9;
  return {
    still: 1.2,
    draw(time) {
      const t = time % dura, cerca = suave(0.4, 4, t) * (1 - suave(4.9, 7.4, t)), hueco = 132 - 124 * cerca, muerde = t > 4 && t < 4.7, X = 116 + cerca * 26 + (muerde ? Math.sin(time * 55) * 1.5 : 0), nx = X + 40 + hueco + 26, corre = time * (t > 4.8 ? 150 : 60);
      maq.setAttribute('transform', `translate(${X.toFixed(1)} ${suelo - 34 + Math.sin(time * 9) * 0.7})`); tambor.setAttribute('transform', `rotate(${(time * 260) % 360})`); nave.setAttribute('transform', `translate(${nx.toFixed(1)} ${suelo - 14 + Math.sin(time * 5) * 1.5})`);
      burbuja.setAttribute('opacity', t < 4.1 || t > 8.2 ? '1' : muerde ? String(Math.round(time * 14) % 2) : '0'); pista.setAttribute('d', `M${(X + 12).toFixed(1)} ${suelo}H352`); let d = ''; for (let x = 352 - (corre % 16); x > X + 14; x -= 16) d += `M${x.toFixed(1)} ${suelo}l-5 7`; marcas.setAttribute('d', d);
      cota.setAttribute('d', hueco > 12 ? `M${X + 38} 140V152M${X + 38} 146H${nx - 26}M${nx - 26} 140V152` : ''); cifra.setAttribute('x', String(Math.max(X + 62, (X + nx + 12) / 2))); cifra.setAttribute('y', '132'); cifra.setAttribute('class', cerca > 0.6 ? 'big sigf' : 'big'); cifra.textContent = `${Math.round(Math.max(0, hueco - 8) * 0.62)} m`;
      mundos.forEach((m, i) => m.setAttribute('opacity', String(suave(i, i + 1, (t / dura) * 7.6)))); label.textContent = t < 4 ? L.diagram.slowNear : muerde ? L.diagram.bite : L.diagram.fastFar;
    },
  };
}
