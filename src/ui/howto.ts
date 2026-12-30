/** Diagramas animados de "Cómo se juega". Usan los valores reales de T. */
import { T } from '../sim/tuning.ts';
import { COSECHADORA, NAVE_LADO } from './art.ts';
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
    { end: (_x: number) => y1, label: L.diagram.letGo, keys: [0, 0] },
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

/** 6. Acelerador frente a depósito en un nivel de 5.400 m. */
export function fuelDiagram(host: HTMLElement): Diagram {
  const s = svg(host), len = 5400, x0 = 68, w = 216;
  el(s, 'text', { x: 12, y: 22, class: 'small' }, 'km/h');
  el(s, 'text', { x: x0, y: 22, class: 'small' }, L.diagram.track);
  el(s, 'text', { x: 348, y: 22, 'text-anchor': 'end', class: 'small' }, L.diagram.tank);
  const rows = [50, 60, 80, T.vTurbo].map((v, i) => {
    const turbo = i === 3, y = 46 + i * 42, secs = len / v;
    const over = Math.min(1, Math.max(0, (v - T.vCruise) / (T.vMax - T.vCruise)));
    const rate = T.drain * (1 + T.drainFast * over) + (turbo ? T.turboDrain : 0);
    el(s, 'text', { x: 12, y: y + 8, class: turbo ? 'big sigf' : 'big' }, String(v * 6)); // el panel marca seis veces los m/s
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
const texto = (s: Element, x: number, y: number, cls = 'small', anchor = 'middle', t = '') => el(s, 'text', { x, y, class: cls, 'text-anchor': anchor }, t);
/** La nave vista desde arriba, hacia la derecha. */
const NAVE_ARRIBA = 'M11 0L-8 -9 -4 0 -8 9Z';
const nave = (s: Element) => el(s, 'path', { d: NAVE_ARRIBA, class: 'ship' });
const pon = (e: Element, x: number, y: number, ang = 0, k = 1) => e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)}) scale(${k.toFixed(2)})`);
const ver = (e: Element, on: boolean, o = 1) => e.setAttribute('opacity', on ? String(o) : '0');
const tecla = (s: Element, x: number, y: number, w: number, glifo: string) => {
  const r = el(s, 'rect', { x: x - w / 2, y, width: w, height: 24, class: 'key' }), t = texto(s, x, y + 17, 'keyt', 'middle', glifo);
  return (on: boolean) => { r.setAttribute('class', on ? 'key on' : 'key'); t.setAttribute('class', on ? 'keyt on' : 'keyt'); };
};
const suelo = (s: Element, y: number, a = 12, b = 348) => { el(s, 'path', { d: `M${a} ${y}H${b}`, class: 'ln' }); for (let x = a + 8; x <= b; x += 14) el(s, 'path', { d: `M${x} ${y}l-5 7`, class: 'faint' }); };

/** 3. El salto se mide: toque, corto; mantener, entero. Las trayectorias salen de T (m2Corta al soltar). */
export function jumpDiagram(host: HTMLElement): Diagram {
  const s = svg(host), g = 38, road = 156, x0 = 40, kx = 330, ky = 24, soltar = 0.09;
  const vuelo = (t: number, corto: boolean) => {
    const v = T.jumpV - g * soltar, h0 = T.jumpV * soltar - g * soltar * soltar / 2;
    if (!corto || t < soltar) return T.jumpV * t - g * t * t / 2;
    const u = t - soltar; return h0 + v * T.m2Corta * u - g * u * u / 2;
  };
  const dura = (corto: boolean) => { let t = 0.05; while (vuelo(t, corto) > 0) t += 0.004; return t; };
  const via = (corto: boolean, hasta: number) => { let d = ''; for (let t = 0; t <= hasta; t += 0.01) d += `${d ? 'L' : 'M'}${(x0 + t * kx).toFixed(1)} ${(road - Math.max(0, vuelo(t, corto)) * ky - 5).toFixed(1)}`; return d; };
  const casos = [true, false].map(corto => ({ corto, t: dura(corto) }));
  suelo(s, road);
  const otra = el(s, 'path', { class: 'dash' }), path = el(s, 'path', { class: 'sig' }), ship = el(s, 'path', { d: 'M-9 3L0 -5 9 3 0 0Z', class: 'ship' });
  const marcas = casos.map(c => el(s, 'path', { d: `M${(x0 + c.t * kx).toFixed(1)} ${road - 8}v16`, class: 'sig' }));
  el(s, 'rect', { x: x0, y: 180, width: casos[1]!.t * kx, height: 8, class: 'trough' });
  const barra = el(s, 'rect', { x: x0, y: 180, width: 0, height: 8, class: 'sigf' });
  texto(s, x0 + casos[1]!.t * kx + 8, 188, 'small', 'start', L.diagram.jump);
  const rot = texto(s, 180, 22, '');
  const each = 2.4;
  return {
    still: 2.4 + 1.5,
    draw(time) {
      const i = Math.floor(time / each) % 2, c = casos[i]!, t = Math.min((time % each) * 0.5, c.t);
      path.setAttribute('d', via(c.corto, t)); otra.setAttribute('d', via(!c.corto, casos[1 - i]!.t));
      pon(ship, x0 + t * kx, road - Math.max(0, vuelo(t, c.corto)) * ky - 5);
      barra.setAttribute('width', String(kx * Math.min(t, c.corto ? soltar : c.t)));
      marcas.forEach((m, k) => ver(m, k === i, t >= c.t ? 1 : 0.35));
      rot.textContent = c.corto ? L.diagram.tap : L.diagram.full;
    },
  };
}

/** 4. La cresta lanza y la bajada devuelve velocidad. */
export function crestDiagram(host: HTMLElement): Diagram {
  const s = svg(host), cima = 116, yc = 92;
  const piso = (x: number) => x < cima ? 150 - (150 - yc) * Math.sin((x - 12) / (cima - 12) * Math.PI / 2) : x < 320 ? yc + (x - cima) ** 2 / (204 * 204) * 92 : yc + 92;
  let d = ''; for (let x = 12; x <= 348; x += 4) d += `${d ? 'L' : 'M'}${x} ${piso(x).toFixed(1)}`;
  el(s, 'path', { d, class: 'ln' });
  for (let x = 24; x <= 348; x += 16) el(s, 'path', { d: `M${x} ${piso(x).toFixed(1)}l-5 8`, class: 'faint' });
  el(s, 'path', { d: `M${cima - 16} ${piso(cima - 16)}Q${cima} ${yc - 2} ${cima + 14} ${piso(cima + 14)}`, class: 'cresta' });
  texto(s, cima, yc - 34, 'small', 'middle', L.diagram.crest);
  const aterriza = 270, vuela = (x: number) => { const k = (x - cima) / (aterriza - cima); return yc - 6 + k * (piso(aterriza) - yc) - 52 * 4 * k * (1 - k); };
  const path = el(s, 'path', { class: 'sig' }), ship = el(s, 'path', { d: 'M-10 3L-8-3 0-5 11 2 4 4Z', class: 'ship' });
  const vel = texto(s, 346, 34, 'big', 'end'), gana = texto(s, 346, 56, 'small sigf', 'end', L.diagram.downhill);
  const y = (x: number) => x < cima ? piso(x) - 6 : x < aterriza ? vuela(x) : piso(x) - 6;
  return {
    still: 2.45,
    draw(time) {
      const t = time % 3.6, x = Math.min(346, 20 + t * 118);
      let p = ''; for (let a = 20; a <= x; a += 4) p += `${p ? 'L' : 'M'}${a} ${y(a).toFixed(1)}`;
      path.setAttribute('d', p); pon(ship, x, y(x), Math.atan2(y(x + 2) - y(x - 2), 4) * 57.3);
      const baja = x >= aterriza, v = baja ? 540 + Math.round(T.m2BajaMax * 6 * suave(aterriza, aterriza + 40, x)) : 540;
      vel.textContent = `${v} km/h`; vel.setAttribute('class', baja ? 'big sigf' : 'big'); ver(gana, baja);
    },
  };
}

/** 5. En curva la nave se va hacia fuera; el derrape la sujeta y al soltar empuja. Vista desde arriba. */
export function driftDiagram(host: HTMLElement): Diagram {
  const s = svg(host), cx = 40, cy = 254, R = 180;
  const en = (a: number, r = R): [number, number] => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  const arco = (r: number, a: number, b: number) => { let d = ''; for (let i = 0; i <= 24; i++) { const [x, y] = en(a + (b - a) * i / 24, r); d += `${d ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; } return d; };
  el(s, 'path', { d: arco(R + 26, -0.05, 1.35), class: 'ln' }); el(s, 'path', { d: arco(R - 26, -0.05, 1.35), class: 'ln' });
  el(s, 'path', { d: arco(R, -0.05, 1.35), class: 'faint dashed' });
  const fuera = (a: number) => R + 46 * suave(0.2, 1.1, a);
  let d = ''; for (let a = 0.05; a <= 1.15; a += 0.05) { const [x, y] = en(a, fuera(a)); d += `${d ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }
  el(s, 'path', { d, class: 'dash' });
  const [fx, fy] = en(1.15, fuera(1.15)); el(s, 'path', { d: `M${fx - 6} ${fy - 6}l12 12m0-12l-12 12`, class: 'peligro' });
  texto(s, fx + 2, fy - 14, 'small', 'middle', L.diagram.noDrift);
  const path = el(s, 'path', { class: 'sig' }), ship = el(s, 'g'), llama = el(ship, 'path', { d: 'M-7-4-30 0-7 4Z', class: 'tuyo' }); el(ship, 'path', { d: NAVE_ARRIBA, class: 'ship' });
  const carga = [0, 1, 2].map(i => { el(s, 'rect', { x: 262 + i * 30, y: 152, width: 24, height: 10, class: 'trough' }); return el(s, 'rect', { x: 262 + i * 30, y: 152, width: 24, height: 10, class: 'sigf' }); });
  const abajo = tecla(s, 286, 176, 34, '↓'), lado = tecla(s, 326, 176, 34, '→'), rot = texto(s, 12, 22, '', 'start'); texto(s, 12, 40, 'small', 'start', L.diagram.over);
  return {
    still: 2.2,
    draw(time) {
      const t = time % 3.8, a = Math.min(1.3, 0.02 + t * 0.34), der = t > 0.3 && t < 2.5, sale = t >= 2.5;
      const [x, y] = en(a, R + 4), ang = a * 57.3;
      path.setAttribute('d', arco(R + 4, 0.02, a)); pon(ship, x, y, der ? ang + 24 : ang); ver(llama, sale);
      const n = sale ? 0 : t > 1.9 ? 3 : t > 1.3 ? 2 : t > 0.8 ? 1 : 0;
      carga.forEach((c, i) => ver(c, i < n)); abajo(der); lado(der);
      rot.textContent = sale ? L.diagram.release(96) : der ? L.diagram.drift : L.diagram.curve;
    },
  };
}

/** 7. Los tres ataques y lo que pintan en el suelo: flechas (cae), rayas (embiste), barras (salta). */
export function attackDiagram(host: HTMLElement): Diagram {
  const s = svg(host), top = 38, lane = 32, x0 = 150, x1 = 264, carril = (i: number) => top + lane * (i + 0.5);
  for (let i = 0; i <= 3; i++) el(s, 'path', { d: `M12 ${top + i * lane}H348`, class: i % 3 ? 'faint dashed' : 'ln' });
  const marca = (y: number, h: number, id: string, pinta: (g: Element) => void) => {
    const g = el(s, 'g'), c = el(g, 'clipPath', { id }); el(c, 'rect', { x: x0, y, width: x1 - x0, height: h });
    const fondo = el(g, 'rect', { x: x0, y, width: x1 - x0, height: h, class: 'mala' }), r = el(g, 'g', { 'clip-path': `url(#${id})` });
    pinta(r); return { g, fondo, r };
  };
  const flechas = marca(carril(1) - lane / 2, lane, 'ec-at-a', r => { for (let x = x0 - 40; x < x1 + 20; x += 20) el(r, 'path', { d: `M${x + 11} ${carril(1) - 13}l-11 13 11 13`, class: 'raya' }); });
  const rayas = marca(top, lane * 2, 'ec-at-b', r => { for (let x = x0 - 80; x < x1 + 20; x += 20) el(r, 'path', { d: `M${x} ${top}l${lane * 1.2} ${lane * 2}`, class: 'raya' }); });
  const barras = marca(top, lane * 3, 'ec-at-c', r => { for (let x = x0 + 8; x < x1; x += 22) el(r, 'path', { d: `M${x} ${top}v${lane * 3}`, class: 'raya' }); });
  const marcas = [flechas, rayas, barras];
  const muro = el(s, 'rect', { x: x1 + 2, y: top + 2, width: 9, height: lane * 3 - 4, class: 'enemigo' });
  const camion = el(s, 'path', { d: 'M-24-14H12L24-4V14H-24Z', class: 'enemigo' }), haz = el(s, 'path', { d: `M${(x0 + x1) / 2} 34V${carril(1)}`, class: 'haz' });
  const hueco = el(s, 'rect', { x: x0, y: carril(1) - lane / 2 + 2, width: x1 - x0, height: lane - 4, class: 'hueco' });
  const path = el(s, 'path', { class: 'sig' }), sombra = el(s, 'ellipse', { rx: 10, ry: 5, class: 'trough' }), ship = nave(s);
  const rot = texto(s, 180, 22, '');
  [['A', 34], ['B', 148], ['C', 262]].forEach(([, x], i) => {
    const X = x as number;
    el(s, 'rect', { x: X - 2, y: 152, width: 68, height: 30, class: 'mala' });
    const d = i === 0 ? [0, 1, 2].map(k => `M${X + 8 + k * 18} 156l11 11-11 11`).join('') : i === 1 ? [0, 1, 2].map(k => `M${X + 4 + k * 20} 154l16 26`).join('') : [0, 1, 2].map(k => `M${X + 14 + k * 18} 152v30`).join('');
    el(s, 'path', { d, class: 'raya' });
    texto(s, X + 32, 198, 'small', 'middle', L.diagram.attack[i]![0]); texto(s, X + 32, 213, 'small sigf', 'middle', L.diagram.attack[i]![1]);
  });
  const each = 3.2;
  return {
    still: 1.7,
    draw(time) {
      const i = Math.floor(time / each) % 3, t = time % each, pega = 1.9;
      marcas.forEach((m, k) => { ver(m.g, k === i && t > 0.2 && t < 2.7); m.fondo.setAttribute('class', t > pega - 0.3 ? 'mala roja' : 'mala'); });
      const x = 30 + t * 105;
      let y = carril(1), k = 1, salto = 0;
      if (i === 0) y = carril(1) + lane * suave(0.7, 1.3, t);
      if (i === 1) y = carril(0) + lane * 2 * suave(0.6, 1.3, t);
      if (i === 2) { salto = Math.sin(Math.PI * Math.min(1, Math.max(0, (x - (x0 - 20)) / (x1 - x0 + 60)))); k = 1 + 0.55 * salto; }
      let p = ''; for (let a = 30; a <= x; a += 5) { const u = (a - 30) / 105; p += `${p ? 'L' : 'M'}${a} ${(i === 0 ? carril(1) + lane * suave(0.7, 1.3, u) : i === 1 ? carril(0) + lane * 2 * suave(0.6, 1.3, u) : y).toFixed(1)}`; }
      path.setAttribute('d', p); pon(ship, x, y - salto * 14, 0, k); sombra.setAttribute('cx', String(x)); sombra.setAttribute('cy', String(y)); ver(sombra, i === 2 && salto > 0.05);
      ver(haz, i === 0 && t > 0.4 && t < pega + 0.3); haz.setAttribute('class', t > pega - 0.3 ? 'haz roja' : 'haz'); ver(hueco, i === 0 && t > pega && t < 2.9);
      const entra = suave(pega - 0.35, pega, t) * (1 - suave(2.4, 2.9, t));
      ver(camion, i === 1 && t > 0.4); pon(camion, (x0 + x1) / 2 + 20, -12 + (carril(0) + 12 + lane * 0.5) * entra + 16 * (1 - entra), 0);
      ver(muro, i === 2 && t > pega - 0.6 && t < 2.9); muro.setAttribute('x', String((x0 + x1) / 2 + 8));
      rot.textContent = L.diagram.attack[i]![0] + ' · ' + L.diagram.attack[i]![1];
    },
  };
}

/** 8. El escudo: cuatro placas. */
export function shieldDiagram(host: HTMLElement): Diagram {
  const s = svg(host), W = 62, x = (i: number) => 44 + i * 70;
  const nv = cruda(s, NAVE_LADO, { class: 'coz', transform: 'translate(176 74) scale(2)' }); void nv;
  const escudo = el(s, 'ellipse', { cx: 180, cy: 70, rx: 92, ry: 36, class: 'aura' }), golpe = el(s, 'path', { d: 'M0 0l20-6-6 9 18-3-26 18 7-11-17 3Z', class: 'enemigo' });
  const franja = el(s, 'path', { d: 'M76 110H284', class: 'franja' });
  const placas = [0, 1, 2, 3].map(i => { el(s, 'rect', { x: x(i), y: 132, width: W, height: 24, class: 'trough' }); return el(s, 'rect', { x: x(i), y: 132, width: W, height: 24, class: 'tuyo' }); });
  el(s, 'path', { d: `M${x(2) - 4} 124v40`, class: 'dash' });
  texto(s, x(1) - 4, 176, 'small', 'middle', L.diagram.alone);
  texto(s, x(3) - 4, 176, 'small', 'middle', L.diagram.strip);
  const rot = texto(s, 180, 22, '');
  // segundo, placas y lo que pasa
  const pasos: [number, number, number][] = [[0, 4, -1], [0.9, 3, 0], [2.1, 1, 1], [3.6, 1, 2], [4.6, 2, 2], [5.8, 2, 3], [6.5, 3, 3], [7.2, 4, 3], [8.6, 4, -1]];
  return {
    still: 2.3,
    draw(time) {
      const t = time % 9; let i = 0; while (i < pasos.length - 1 && t >= pasos[i + 1]![0]) i++;
      const [t0, n, k] = pasos[i]!, u = t - t0;
      placas.forEach((p, j) => ver(p, j < n));
      const pega = (k === 0 || k === 1) && u < 0.45; ver(golpe, pega); pon(golpe, 250 - u * 30, 36 + u * 30, 0, k === 1 ? 2 : 1.2);
      escudo.setAttribute('class', pega ? 'aura roja' : 'aura'); ver(escudo, n > 0, pega ? 1 : 0.25 + n * 0.12); ver(franja, k === 3);
      rot.textContent = k < 0 ? L.diagram.plates : L.diagram.shield[k]!;
    },
  };
}

/** 9. La Cosechadora en los mapas sueltos: por debajo de 250 km/h te caza; tres vidas. */
export function harvesterDiagram(host: HTMLElement): Diagram {
  const s = svg(host), road = 186;
  const E = 0.66, pista = el(s, 'path', { class: 'ln' }), marcas = el(s, 'path', { class: 'faint' });
  const maq = cruda(s, COSECHADORA, { class: 'coz' }), tambor = maq.querySelector('.tam')!, mia = el(s, 'g'); cruda(mia, NAVE_LADO, { class: 'coz' });
  const vel = texto(s, 346, 52, 'big', 'end'), rot = texto(s, 346, 24, '', 'end');
  const vidas = [0, 1, 2].map(i => cruda(s, NAVE_LADO, { class: 'coz', transform: `translate(${236 + i * 38} 86)` }));
  texto(s, 346, 108, 'small', 'end', L.diagram.lives);
  const dura = 8;
  return {
    still: 4.3,
    draw(time) {
      const t = time % dura, cerca = suave(0.8, 3.8, t) * (1 - suave(4.9, 7, t)), muerde = t > 3.9 && t < 4.7, X = 122 + cerca * 40 + (muerde ? Math.sin(time * 55) * 2 : 0), nx = X + 34 + 120 * (1 - cerca), corre = time * (cerca > 0.6 ? 60 : 160);
      maq.setAttribute('transform', `translate(${X.toFixed(1)} ${road - 34 * E + Math.sin(time * 9) * 0.7}) scale(${E})`); tambor.setAttribute('transform', `rotate(${(time * 260) % 360})`); pon(mia, nx, road - 14 + Math.sin(time * 5) * 1.5);
      ver(mia, !(muerde && Math.round(time * 14) % 2));
      pista.setAttribute('d', `M${(X + 12).toFixed(1)} ${road}H352`); let d = ''; for (let x = 352 - (corre % 16); x > X + 14; x -= 16) d += `M${x.toFixed(1)} ${road}l-5 7`; marcas.setAttribute('d', d);
      const v = Math.round(420 - 210 * cerca); vel.textContent = `${v} km/h`; vel.setAttribute('class', v < 250 ? 'big sigf' : 'big');
      vidas.forEach((n, i) => ver(n, true, t > 4 && i === 2 ? 0.18 : 1));
      rot.textContent = t < 3.9 ? (v < 250 ? L.diagram.slowNear : L.diagram.safe) : muerde ? L.diagram.bite : L.diagram.fastFar;
    },
  };
}

/** 10. Chatarra: cada derribo vuela hacia la nave, llena la barra y una pieza crece. */
export function scrapDiagram(host: HTMLElement): Diagram {
  const s = svg(host), nx = 90, ny = 116, ex = 282, ey = 74;
  const nv = cruda(s, NAVE_LADO, { class: 'coz', transform: `translate(${nx} ${ny}) scale(2.2)` }); void nv;
  const pieza = el(s, 'path', { d: 'M-14 0H12L18 6H-14ZM12 2H30V5H12Z', class: 'pieza' }), dron = el(s, 'g');
  el(dron, 'path', { d: 'M-16 0L-6-9H8L18 0 8 8H-6Z', class: 'enemigo' }); el(dron, 'path', { d: 'M-26-12H-4M6-12H28', class: 'ln' });
  const boom = el(s, 'circle', { cx: ex, cy: ey, class: 'onda' }), tiro = el(s, 'path', { class: 'rayo' });
  const trozos = [0, 1, 2, 3, 4, 5, 6].map(() => el(s, 'path', { d: 'M-6-3 4-5 7 2-3 5Z', class: 'tuyo' }));
  el(s, 'rect', { x: 40, y: 170, width: 280, height: 12, class: 'trough' });
  const barra = el(s, 'rect', { x: 40, y: 170, width: 0, height: 12, class: 'tuyo' });
  const rot = texto(s, 180, 22, ''), tam = texto(s, 180, 204, 'small');
  const each = 3;
  return {
    still: 7.2,
    draw(time) {
      const c = Math.floor(time / each) % 3, t = time % each, muere = 0.7;
      ver(dron, t < muere); pon(dron, ex + Math.sin(time * 3) * 6, ey);
      tiro.setAttribute('d', t > 0.25 && t < muere ? `M${nx + 58} ${ny - 4}L${ex - 18} ${ey + 2}` : '');
      boom.setAttribute('r', String(t >= muere && t < muere + 0.4 ? 6 + (t - muere) * 80 : 0));
      let llegan = 0;
      trozos.forEach((q, i) => {
        const k = Math.min(1, Math.max(0, (t - muere - i * 0.07) / 0.9)), a = i * 0.9, e = k * k * k;
        const bx = ex + Math.cos(a) * 44 * Math.sqrt(k), by = ey + Math.sin(a) * 34 * Math.sqrt(k);
        if (k >= 1) llegan++; ver(q, k > 0 && k < 1); pon(q, bx + (nx + 10 - bx) * e, by + (ny - by) * e, t * 300 + i * 50);
      });
      const lleno = llegan === trozos.length, antes = c / 3, w = lleno && c === 2 ? 0 : antes + (llegan / trozos.length) / 3;
      barra.setAttribute('width', String(280 * w));
      const crece = lleno && c === 2, nivel = c === 2 && lleno ? 2 : 1, flash = crece && t < 2.4;
      pon(pieza, nx + 4, ny - 26 - (nivel - 1) * 4, 0, nivel === 2 ? 2 : 1.25); pieza.setAttribute('class', flash ? 'pieza nueva' : 'pieza');
      rot.textContent = crece ? L.diagram.grows : L.diagram.wreck; tam.textContent = L.diagram.bar;
    },
  };
}

/** 11. Puertas: dos arcos, se elige conduciendo. Vista desde arriba. */
export function gateDiagram(host: HTMLElement): Diagram {
  const s = svg(host), top = 46, mid = 110, bot = 174, g = 196;
  el(s, 'path', { d: `M12 ${top}H348M12 ${bot}H348`, class: 'ln' }); el(s, 'path', { d: `M12 ${mid}H${g}`, class: 'faint dashed' });
  const lado = [{ cls: 'arma', y: top, d: 'M-14 5H6L12-1H22M-8 5V11M-14-5H6V5' }, { cls: 'motor', y: mid, d: 'M-12-9H0L12 0 0 9H-12L-4 0Z' }].map(q => {
    const caja = el(s, 'rect', { x: g - 5, y: q.y + 2, width: 10, height: 60, class: `arco ${q.cls}` }), c = el(s, 'g', { transform: `translate(${g + 90} ${q.y + 32})` });
    const f = el(c, 'rect', { x: -30, y: -22, width: 60, height: 44, class: `carta ${q.cls}` }); el(c, 'path', { d: q.d, class: 'icono' });
    return { caja, f };
  });
  const path = el(s, 'path', { class: 'sig' }), ship = el(s, 'g'); el(ship, 'path', { d: NAVE_ARRIBA, class: 'ship' });
  const armas = el(ship, 'path', { d: 'M-4-11H9V-7H-4ZM-4 7H9V11H-4Z', class: 'arma lleno' }), motor = el(ship, 'path', { d: 'M-9-5-22 0-9 5Z', class: 'motor lleno' });
  const rot = texto(s, 180, 22, ''), pie = texto(s, 180, 202, 'small', 'middle', L.diagram.choose); void pie;
  const each = 3;
  return {
    still: 1.9,
    draw(time) {
      const i = Math.floor(time / each) % 2, t = time % each, obj = i ? 142 : 78, x = Math.min(g + 32, 28 + t * 120), pasa = x >= g;
      const Y = (a: number) => mid + (obj - mid) * suave(60, 170, a);
      let p = ''; for (let a = 28; a <= x; a += 5) p += `${p ? 'L' : 'M'}${a} ${Y(a).toFixed(1)}`;
      path.setAttribute('d', p); pon(ship, x, Y(x), (Math.atan2(Y(x + 3) - Y(x - 3), 6) * 180) / Math.PI);
      lado.forEach((l, k) => { ver(l.f, true, pasa && k !== i ? 0.12 : pasa ? 1 : 0.6); ver(l.caja, true, pasa && k !== i ? 0.25 : 1); });
      ver(armas, pasa && i === 0); ver(motor, pasa && i === 1);
      rot.textContent = pasa ? L.diagram.welded : L.diagram.side;
    },
  };
}

/** 12. Taller entre mapas: una de tres, la nave crece y se gana una vida. */
export function workshopDiagram(host: HTMLElement): Diagram {
  const s = svg(host), cartas = [{ cls: 'arma', d: 'M-16 6H6L12 0H24M-8 6V13M-16-6H6V6' }, { cls: 'casco', d: 'M0-15 15-8V3L0 15-15 3V-8Z' }, { cls: 'motor', d: 'M-14-11H0L14 0 0 11H-14L-5 0Z' }];
  const C = cartas.map((c, i) => { const g = el(s, 'g', { transform: `translate(${80 + i * 100} 62)` }); const f = el(g, 'rect', { x: -38, y: -28, width: 76, height: 56, class: `carta ${c.cls}` }); el(g, 'path', { d: c.d, class: 'icono' }); return { g, f }; });
  const cursor = el(s, 'path', { d: 'M-9 0 0-9 9 0Z', class: 'sigf' });
  const nv = el(s, 'g'); cruda(nv, NAVE_LADO, { class: 'coz' });
  const extra = [el(nv, 'path', { d: 'M-12-11H8L14-8H-12Z', class: 'pieza' }), el(nv, 'path', { d: 'M-6 6H16L11 11H-6Z', class: 'pieza' }), el(nv, 'path', { d: 'M-17-9H-3V-5H-17ZM6-14H12V-8H6Z', class: 'pieza' })];
  const vidas = [0, 1, 2, 3, 4].map(i => el(s, 'path', { d: 'M0 8-9-1Q-12-8-5-9Q-1-9 0-5Q1-9 5-9Q12-8 9-1Z', class: 'vida', transform: `translate(${238 + i * 24} 164)` }));
  texto(s, 286, 194, 'small', 'middle', L.diagram.lifeUp);
  const rot = texto(s, 180, 20, '');
  const each = 3;
  return {
    still: 2.4,
    draw(time) {
      const n = Math.floor(time / each) % 3, t = time % each, sel = [1, 0, 2][n]!, coge = t > 1.2;
      pon(cursor, 80 + sel * 100 + (1 - suave(0.1, 0.9, t)) * 60, 106);
      C.forEach((c, i) => { ver(c.g, true, coge && i !== sel ? 0.25 : 1); c.f.setAttribute('class', `carta ${cartas[i]!.cls}${coge && i === sel ? ' elegida' : ''}`); });
      pon(nv, 104, 164, 0, 2 + 0.25 * (n + (coge ? 1 : 0)));
      extra.forEach((e, i) => ver(e, i < n + (coge ? 1 : 0)));
      vidas.forEach((v, i) => v.setAttribute('class', i < 2 + n + (coge ? 1 : 0) && i < 5 ? 'vida llena' : 'vida'));
      rot.textContent = coge ? L.diagram.mounted : L.diagram.pickOne;
    },
  };
}
