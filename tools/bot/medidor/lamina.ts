// El mapa de un vistazo: tiras de 500 m vistas desde arriba, con lo que ha medido el medidor. SVG pintado con Chrome.
import type { Block, Level } from '../../../src/sim/types.ts';
import { subidas } from '../../../src/track/subidas.ts';
import { ciegos, nota, sitios, type Medida } from './informe.ts';
import { respiros } from './base.ts';

const W = 1600, X0 = 92, PX = (W - X0 - 14) / 500, EY = 5.2, TIRA = 500, BANDA = 13;
const FONDO = '#0d0f14', TINTA = '#eef1f6', SUAVE = '#9aa3b2', PISO = ['#35455f', '#4d70a6', '#6d94c8', '#a9c8ec'], ROJO = '#ff4d4f', GRIS = '#8e7bff', AMBAR = '#ffb020', LINEA = '#ffe14d';
/** Cada superficie lleva color y letra: que no dependa solo del color. */
const SUP: Record<string, [string, string, string]> = { impulso: ['#12a05c', '+', 'impulso'], freno: ['#8a5a2b', '–', 'caucho (frena)'], escarcha: ['#8fdcea', '*', 'escarcha'], iman: ['#b0409a', 'U', 'imán'], resonante: ['#7a4fe0', 'R', 'resonante'], brasa: ['#d4531c', '^', 'brasa'], cristal: ['#2aa3a0', 'x', 'cristal'], escudo: ['#3a45d8', 'H', 'franja azul (escudo)'] };
const n = (x: number) => x.toFixed(1), esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), com = (x: number, d = 1) => x.toFixed(d).replace('.', ',');

export function svg(lv: Level, m: Medida): { s: string; h: number } {
  const o: string[] = [], xs = lv.blocks.flatMap((b) => [b.x0 - (b.motion?.axis === 'x' ? b.motion.amp : 0), b.x1 + (b.motion?.axis === 'x' ? b.motion.amp : 0)]), xa = Math.max(-26, Math.min(-12, ...xs)) - 1, xb = Math.min(26, Math.max(12, ...xs)) + 1;
  const T = (x: number, y: number, s: string, z = 13, c = TINTA, mas = '') => o.push(`<text x="${n(x)}" y="${n(y)}" font-size="${z}" fill="${c}" ${mas}>${esc(s)}</text>`), R = (x: number, y: number, w: number, h: number, f: string, mas = '') => o.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(0.5, w))}" height="${n(Math.max(0.5, h))}" fill="${f}" ${mas}/>`);
  const altoPista = (xb - xa) * EY, altoTira = 24 + altoPista + 6 + BANDA * 3 + 28, N = Math.ceil(lv.length / TIRA), cab = 158, H = cab + N * altoTira + 8, suben = subidas(lv);
  // altura de un suelo sobre lo más bajo que tiene al lado: de ahí sale su piso
  const suelos = lv.blocks.filter((b) => b.role === 'floor'), piso = (b: Block) => { if (b.lvl !== undefined) return Math.min(3, b.lvl); if (b.atajo) return 3; const y = Math.min(...suelos.filter((q) => !q.atajo && q.s0 < b.s1 && q.s1 > b.s0).map((q) => q.y0)); return Math.min(3, Math.max(0, Math.round((b.y0 - y) / (87 / lv.g)))); };
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Math.round(H)}" font-family="Segoe UI, Arial, sans-serif"><defs><pattern id="cae" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.4" height="7" fill="#0d0f14" opacity=".65"/></pattern><pattern id="resp" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.5" height="6" fill="${SUAVE}" opacity=".6"/></pattern></defs>`); R(0, 0, W, H, FONDO);
  // cabecera: título, notas y leyenda
  T(14, 32, `${m.id} · ${m.name}`, 24, TINTA, 'font-weight="600"'); const t = (v: number) => { const q = m.tiempos.find((z) => z.v === v); return q?.ok ? com(q.t) + ' s' : 'sin camino'; }; T(14, 54, `${Math.round(lv.length)} m · a fondo ${t(m.v)} · a 80 ${t(80)} · a 60 ${t(60)} · la nave va de izquierda a derecha; su izquierda, arriba`, 14, SUAVE);
  nota(m).forEach((q, i) => T(14 + (i % 3) * 530, 78 + Math.floor(i / 3) * 19, `${q.ok ? '✓' : '✗'} ${q.que}: ${q.dato}`, 14, q.ok ? TINTA : '#ffc9c9'));
  let lx = 14, ly = 113; const L = (w: number, pinta: () => void, s: string) => { if (lx + w > W - 10) { lx = 14; ly += 21; } pinta(); T(lx + 24, ly + 11, s, 12.5, SUAVE); lx += w; };
  ['suelo', 'piso 1', 'piso 2', 'piso 3'].forEach((s, i) => L(78, () => R(lx, ly, 18, 12, PISO[i]!), s)); for (const [k, [c, l, s]] of Object.entries(SUP)) if (lv.blocks.some((b) => b.surf === k)) L(44 + s.length * 6.6, () => { R(lx, ly, 18, 12, c); T(lx + 9, ly + 11, l, 12, '#fff', 'text-anchor="middle" font-weight="700"'); }, s);
  L(104, () => { R(lx, ly, 18, 12, PISO[1]!); R(lx, ly, 18, 12, 'url(#cae)'); }, 'losa que cae'); L(84, () => R(lx, ly, 18, 12, 'none', `stroke="${TINTA}" stroke-dasharray="3 2"`), 'aparece'); L(62, () => R(lx + 6, ly, 6, 12, '#f2efe9'), 'muro'); L(64, () => R(lx, ly, 18, 12, 'none', `stroke="#ff7ad9" stroke-width="2"`), 'móvil'); L(62, () => R(lx, ly, 18, 12, SUAVE, 'opacity=".35"'), 'techo'); L(70, () => R(lx, ly + 1, 18, 10, 'none', `stroke="#4be08a" stroke-width="2"`), 'atajo'); L(62, () => o.push(`<circle cx="${lx + 9}" cy="${ly + 6}" r="4" fill="#fff" stroke="#12a05c" stroke-width="2"/>`), 'celda');
  L(156, () => o.push(`<path d="M${lx} ${ly + 6}h18" stroke="${LINEA}" stroke-width="2.5"/>`), 'línea del bot a fondo'); L(142, () => o.push(`<path d="M${lx} ${ly + 6}h18" stroke="${LINEA}" stroke-width="2.5" stroke-dasharray="4 3"/>`), 'la misma, en vuelo'); L(128, () => o.push(`<path d="M${lx + 9} ${ly}l6 11h-12z" fill="${LINEA}" stroke="#000"/>`), 'salto obligado'); L(110, () => T(lx + 9, ly + 12, '✕', 16, ROJO, 'text-anchor="middle" font-weight="700"'), 'mata (veces)');

  const S = sitios(m), maxS = Math.max(4, ...S.map((q) => q.n)), avis = m.avisos.find((q) => q.v === m.v), A = m.acc.find((q) => q.v === m.v), resp = respiros(lv), C = avis ? ciegos(avis.L, true) : [], D = avis ? ciegos(avis.L, false) : [];
  for (let k = 0; k < N; k++) {
    const a = k * TIRA, b = a + TIRA, top = cab + k * altoTira, y0 = top + 24, X = (s: number) => X0 + (s - a) * PX, Y = (x: number) => y0 + (x - xa) * EY, fin = Math.min(b, lv.length), dentro = (s0: number, s1: number) => s1 > a && s0 < b;
    o.push(`<clipPath id="t${k}"><rect x="${X0}" y="${top}" width="${n((fin - a) * PX)}" height="${n(altoTira)}"/></clipPath>`); R(X0, y0, (fin - a) * PX, altoPista, '#161a22');
    T(X0 - 10, y0 + altoPista / 2 + 5, `m ${a}`, 14, TINTA, 'text-anchor="end" font-weight="600"'); o.push(`<g clip-path="url(#t${k})">`);
    for (let s = a; s < fin; s += 100) o.push(`<path d="M${n(X(s))} ${n(y0)}v${n(altoPista)}" stroke="#2a303c" stroke-width="1"/>`);
    const caja = (q: Block, f: string, mas = '', dx = 0) => R(X(q.s0), Y(q.x0 + dx), (q.s1 - q.s0) * PX, (q.x1 - q.x0) * EY, f, mas);
    // suelos, de abajo arriba
    for (const q of suelos.filter((z) => dentro(z.s0, z.s1)).sort((p, z) => +!!p.atajo - +!!z.atajo || p.y0 - z.y0)) {
      const sup = SUP[q.surf]; if (q.atajo) { caja(q, sup ? sup[0] : PISO[3]!, 'fill-opacity=".28" stroke="#4be08a" stroke-width="2"'); continue; }
      const llega = q.trigger?.type === 'arrive'; caja(q, sup ? sup[0] : PISO[piso(q)]!, llega ? `stroke="${TINTA}" stroke-width="1.5" stroke-dasharray="5 3" fill-opacity=".75"` : `stroke="${FONDO}" stroke-width=".7"`); if (q.trigger?.type === 'collapse') caja(q, 'url(#cae)');
      if (suben.has(q.id)) o.push(`<path d="M${n(X(q.s0) + 1)} ${n(Y(q.x0))}V${n(Y(q.x1))}" stroke="#fff" stroke-width="2" opacity=".85"/>`);
      if (sup) for (let s = q.s0 + 5; s < q.s1; s += 24) T(X(s), (Y(q.x0) + Y(q.x1)) / 2 + 5, sup[1], 14, '#fff', 'text-anchor="middle" font-weight="700" opacity=".9"');
      if (q.motion) { if (q.motion.axis === 'x') for (const g of [-1, 1]) caja(q, 'none', 'stroke="#ff7ad9" stroke-dasharray="3 3"', g * q.motion.amp); caja(q, 'none', 'stroke="#ff7ad9" stroke-width="2"'); }
    }
    for (const q of lv.blocks) { if (q.role === 'floor' || !dentro(q.s0, q.s1)) continue; if (q.role === 'roof') { caja(q, SUAVE, 'opacity=".3"'); continue; } if (q.motion) { if (q.motion.axis === 'x') for (const g of [-1, 1]) caja(q, 'none', 'stroke="#ff7ad9" stroke-dasharray="3 3"', g * q.motion.amp); caja(q, '#ff7ad9', 'fill-opacity=".55" stroke="#ff7ad9" stroke-width="2"'); } else caja(q, '#f2efe9', `stroke="${FONDO}"`); }
    for (const q of lv.blades) if (dentro(q.s - 3, q.s + 3)) o.push(`<path d="M${n(X(q.s))} ${n(Y(q.x - q.r1))}V${n(Y(q.x + q.r1))}" stroke="#ff7ad9" stroke-width="5" stroke-dasharray="7 3"/>`);
    for (const q of lv.cells) if (dentro(q.s, q.s)) o.push(`<circle cx="${n(X(q.s))}" cy="${n(Y(q.x))}" r="4" fill="#fff" stroke="#12a05c" stroke-width="2"/>`);
    // línea del bot: seguida en el suelo, a trazos en el aire
    let d = '', modo = -1; const suelta = () => { if (d) o.push(`<path d="${d}" fill="none" stroke="${FONDO}" stroke-width="4.5" opacity=".6"/><path d="${d}" fill="none" stroke="${LINEA}" stroke-width="2.3" ${modo ? 'stroke-dasharray="5 4"' : ''}/>`); d = ''; };
    for (const [s, x, , md] of m.linea) { if (s! < a - 15 || s! > b + 15) continue; const v = +(md === 1), p = `${n(X(s!))} ${n(Y(x!))}`; if (v !== modo) { if (d) d += 'L' + p; suelta(); modo = v; } d += (d ? 'L' : 'M') + p; } suelta();
    for (const q of m.saltos) if (dentro(q.s, q.s)) { const i = m.linea.findIndex((z) => z[0]! >= q.s), x = m.linea[i]?.[1] ?? 0; o.push(`<path d="M${n(X(q.s))} ${n(Y(x) - 9)}l8 15h-16z" fill="${LINEA}" stroke="#000" stroke-width="1.2"/>`); }
    // bandas: muertes, ratos muertos, lo que no se ve
    const yb = (i: number) => y0 + altoPista + 6 + i * BANDA, dur = (z: number) => Math.min(1, z / 10); for (let i = 0; i < 3; i++) R(X0, yb(i), (fin - a) * PX, BANDA - 2, '#1b202a');
    const muere = new Map<number, number>(); for (const q of m.muertes) for (const z of q.m) if (dentro(z.s, z.s)) { const g = Math.floor(z.s / 10); muere.set(g, (muere.get(g) ?? 0) + 1); } for (const [g, z] of muere) R(X(g * 10), yb(0), 10 * PX - 1, BANDA - 2, ROJO, `opacity="${n(0.35 + 0.65 * Math.min(1, z / (maxS / 3)))}"`);
    for (const q of A?.ratos ?? []) if (q.dur > 2 && dentro(q.s0, q.s1)) { R(X(q.s0) + 1, yb(1), (q.s1 - q.s0) * PX - 2, BANDA - 2, GRIS, `opacity="${(0.25 + 0.75 * dur(q.dur)).toFixed(2)}"`); }
    for (const [p, q] of resp) if (dentro(p, q)) { R(X(p), yb(1), (q - p) * PX, BANDA - 2, FONDO); R(X(p), yb(1), (q - p) * PX, BANDA - 2, 'url(#resp)'); }
    for (const q of [...D, ...C]) if (dentro(q.s - 6, q.s + 6)) R(X(q.s) - 9, yb(2), 18, BANDA - 2, q.ruta ? AMBAR : '#7a5a1c', `opacity="${(0.45 + 0.55 * (1 - q.t / 2)).toFixed(2)}"`);
    // muertes sobre la pista, con cuántas
    for (const q of S) if (q.n > 1 && dentro(q.s, q.s)) { const L0 = m.muertes.flatMap((z) => z.m).filter((z) => Math.abs(z.s - q.s) < 50), x = L0.reduce((p, z) => p + z.x, 0) / Math.max(1, L0.length), z = 15 + 15 * Math.sqrt(q.n / maxS); T(X(q.s), Y(x) + z * 0.36, '✕', z, ROJO, `text-anchor="middle" font-weight="700" stroke="${FONDO}" stroke-width="3" paint-order="stroke"`); T(X(q.s) + z * 0.45, Y(x) - z * 0.2, String(q.n), 13, '#fff', `font-weight="700" stroke="${FONDO}" stroke-width="3" paint-order="stroke"`); }
    o.push('</g>');
    // letreros por encima del recorte, sin pisarse
    let libre = X0; const secs = lv.sections.filter((q) => q.s >= a && q.s < b); for (const q of secs) { const s = q.name + (q.rest ? ' (respiro)' : ''), x = Math.max(libre, X(q.s)), w = s.length * 7.3 + 14; if (x + w > W + 30) continue; o.push(`<path d="M${n(X(q.s))} ${n(top + 8)}V${n(y0 + altoPista)}" stroke="${SUAVE}" stroke-width="1" stroke-dasharray="2 3"/>`); T(x + 4, top + 18, s, 13.5, TINTA, 'font-weight="600"'); libre = x + w; }
    ['muertes', 'rato muerto', 'no se ve'].forEach((s, i) => T(X0 - 10, yb(i) + 10, s, 11.5, SUAVE, 'text-anchor="end"'));
    for (const q of A?.ratos ?? []) if (q.dur > 3 && dentro(q.s0, q.s1)) { const p = Math.max(q.s0, a), z = Math.min(q.s1, fin); if ((z - p) * PX > 60) T(X((p + z) / 2), yb(1) + 10, com(q.dur) + ' s', 11, '#fff', `text-anchor="middle" font-weight="700" stroke="${FONDO}" stroke-width="2.5" paint-order="stroke"`); }
    libre = 0; for (const q of C) if (dentro(q.s, q.s)) { const x = Math.max(libre, X(q.s) - 9), s = `${com(q.t)} s`; if (x + 26 > W) continue; T(x, yb(2) + 24, s, 11, AMBAR); libre = x + s.length * 6.2 + 4; }
    for (let s = a; s <= fin; s += 100) if (s > a && s < b) T(X(s), y0 + 11, String(s), 10, '#667085', 'text-anchor="middle"');
  }
  o.push('</svg>'); return { s: o.join('\n'), h: Math.round(H) };
}
export async function lamina(lv: Level, m: Medida, ruta: string) {
  const { chromium } = await import('playwright-core'), { s, h } = svg(lv, m), b = await chromium.launch({ channel: 'chrome', headless: true }); try { const p = await b.newPage({ viewport: { width: W, height: h } }); await p.setContent(`<body style="margin:0;background:${FONDO}">${s}</body>`); await p.screenshot({ path: ruta }); } finally { await b.close(); }
}
