/** La tarjeta de una Huida: un cartel de recreativa de 1200 × 630 con la nave tal como ha quedado. La foto se saca en el mismo fotograma en que se pinta. Nada sale del navegador si no se guarda o se copia. */
import * as THREE from 'three/webgpu';
import type { Game } from '../game.ts';
import { wordmark } from '../ui/art.ts';
import { L, getLang } from '../ui/i18n.ts';
import { esLocal } from '../ui/local.ts';
import { SIGNALS } from '../ui/senales.ts';
import { saveStore } from '../ui/store.ts';
import { clock, type Ui } from '../ui/ui.ts';
import { apunta, gana, hoy, racha, rotuloDia } from './dia.ts';
import type { MarcaDia } from './dia.ts';
import { dibujo } from './dibujos.ts';
import { TIPO, TODAS, nivel } from './mods.ts';
import { type DatosFin, fin } from './pantallas.ts';
import { copia } from './pantallasReto.ts';
import { TR } from './textosReto.ts';

const W = 1200, H = 630, COND = '"Bahnschrift", "Segoe UI Variable Display", "Roboto Condensed", "Arial Narrow", sans-serif', TINTE = { arma: '#ff7a3c', casco: '#5fd3ff', motor: '#ffcf4a', alas: '#7be08a', rara: '#cf8bff', fusion: '#b8f4ff' } as const;

/** «Reto del día · 29 dic». */
export const nombreDia = (fecha: string) => `${TR().dia} · ${rotuloDia(fecha, getLang())}`;
/** Lo que se lee en la ruta del día de la portada. */
export function viaDia(g: Game): { titulo: string; nota: string; marca: string; racha: string; va(): void } {
  const T = TR(), f = hoy(), D = g.store.dia, m = D?.mejor?.fecha === f ? D.mejor : null, n = racha(D?.dias ?? [], f);
  return { titulo: nombreDia(f), nota: T.diaNota, marca: !m ? T.diaNada : m.completa ? T.diaHecha(clock(m.tiempo)) : T.diaMejor(m.mapas, m.derribos), racha: n > 1 ? T.racha(n) : '', va: () => void g.huir({ dia: hoy() }) };
}
/** Guarda una partida del día. Devuelve si es la mejor y la que había. */
export function cierraDia(g: Game, n: MarcaDia): { record: boolean; antes?: MarcaDia } {
  const m = g.store.dia?.mejor, antes = m?.fecha === n.fecha ? m : undefined; if (!n.mapas && !n.derribos) return { record: false, antes }; const r = apunta(g.store.dia, n); g.store.dia = r.dia; saveStore(g.store); return { record: r.record && gana(n, antes), antes };
}
/** El resumen de siempre, con su botón de tarjeta. */
export function finCon(g: Game, d: DatosFin): void { const D: DatosFin = { ...d, tarjeta: () => abre(g, D, () => fin(g.ui, D)) }; fin(g.ui, D); }

const pagina = () => { const u = esLocal(location.hostname) ? document.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.content : null; return u ?? location.origin + location.pathname; };
/** Un dibujo de la interfaz, suelto: se lleva dentro los estilos que en la página le da la hoja. */
async function imagen(svg: string, w: number, h: number, vars: string, reglas = ''): Promise<HTMLImageElement> {
  const i = new Image(w, h); i.src = 'data:image/svg+xml,' + encodeURIComponent(svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="${vars}" `).replace('>', `><style>${reglas}</style>`)); await i.decode(); return i;
}
const reglasDe = (clase: string) => [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules]; } catch { return []; } }).filter((r) => r instanceof CSSStyleRule && r.selectorText.startsWith(clase)).map((r) => r.cssText.replace(/width: 100%; height: 100%;/, '')).join('\n');

/** Pide el próximo fotograma y recorta alrededor de la nave, que cae a la derecha del cartel. */
const foto = (g: Game) => new Promise<HTMLCanvasElement>((ok) => { g.trasPintar = (cv) => {
  const o = document.createElement('canvas'); o.width = W; o.height = H; const p = g.ship.root.position.clone().addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(g.ship.root.quaternion), 0.6).project(g.camera), h = Math.min(cv.height * 0.94, (cv.width * H) / W), w = (h * W) / H, x = (p.x * 0.5 + 0.5) * cv.width, y = (0.5 - p.y * 0.5) * cv.height, lim = (v: number, a: number) => Math.max(0, Math.min(a, v));
  o.getContext('2d')!.drawImage(cv, lim(x - w * 0.72, cv.width - w), lim(y - h * 0.47, cv.height - h), w, h, 0, 0, W, H); ok(o);
}; });

async function cartel(f: HTMLCanvasElement, d: DatosFin): Promise<void> {
  const T = TR(), c = f.getContext('2d')!, letra = (px: number, peso = 700) => { c.font = `${peso} ${px}px ${COND}`; if ('fontStretch' in c) (c as any).fontStretch = 'condensed'; };
  const cabe = (t: string, px: number, ancho: number, peso = 700) => { letra(px, peso); const m = c.measureText(t).width; if (m > ancho) letra((px * ancho) / m, peso); }, sesgo = (x: number, y: number, k: number, fn: () => void) => { c.save(); c.transform(1, 0, -k, 1, x, y); fn(); c.restore(); };
  // luz: la foto se calienta y se hunde por la izquierda, donde va la letra
  let q = c.createLinearGradient(0, 0, 780, 0); q.addColorStop(0, 'rgba(28,6,3,.96)'); q.addColorStop(0.55, 'rgba(38,8,3,.8)'); q.addColorStop(1, 'rgba(60,14,4,0)'); c.fillStyle = q; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'soft-light'; q = c.createRadialGradient(850, 300, 60, 850, 300, 620); q.addColorStop(0, 'rgba(255,214,150,.55)'); q.addColorStop(1, 'rgba(150,20,0,.6)'); c.fillStyle = q; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
  // la fauce se cierra sobre la nave: dientes arriba y abajo, con el filo al rojo
  const N = 9, x0 = 560, paso = (W + 40 - x0) / N, diente = (abajo: boolean) => { c.beginPath(); const y = abajo ? H - 58 : 0, s = abajo ? -1 : 1; c.moveTo(x0 - 70, y); for (let i = 0; i < N; i++) { const x = x0 + i * paso, l = (34 + 62 * (i / (N - 1)) + (i % 2 ? 16 : 0)) * (abajo ? 0.8 : 1); c.lineTo(x, y + s * 10); c.lineTo(x + paso * (abajo ? 0.62 : 0.4), y + s * l); } c.lineTo(W + 40, y); c.closePath(); };
  for (const abajo of [false, true]) { diente(abajo); c.save(); c.shadowColor = '#ff4a12'; c.shadowBlur = 26; c.fillStyle = '#140805'; c.fill(); c.restore(); c.lineWidth = 3; c.strokeStyle = '#ff6a34'; c.stroke(); }
  // pie: franja de peligro y la dirección
  c.fillStyle = '#ff6a34'; c.fillRect(0, H - 58, W, 58); c.save(); c.beginPath(); c.rect(720, H - 58, 480, 58); c.clip(); c.fillStyle = '#210a04'; for (let x = 730; x < W + 60; x += 52) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + 26, H); c.lineTo(x + 50, H - 58); c.lineTo(x + 24, H - 58); c.fill(); } c.restore();
  c.fillStyle = '#210a04'; const url = pagina().replace(/^https?:\/\//, '').replace(/\/$/, ''); c.textBaseline = 'middle'; cabe(url, 33, 640); c.fillText(url, 48, H - 28); c.textBaseline = 'alphabetic';
  const marca = wordmark(), [, , vw, vh] = /viewBox="([^"]+)"/.exec(marca)![1]!.split(' ').map(Number) as [number, number, number, number], mh = 96, mw = (mh * vw) / vh; c.drawImage(await imagen(marca, Math.round(mw * 2), mh * 2, 'color:#fff1e4;--sig:#ff6a34'), 40, 26, mw, mh);
  // de qué partida es, en una etiqueta torcida
  const que = (d.dia ? nombreDia(d.dia) : `${L.run.title}: ${L.run.rutas[d.larga ? 1 : 0]![0]}`).toUpperCase(); letra(30); const qw = Math.min(560, c.measureText(que).width); sesgo(56, 182, 0.2, () => { c.fillStyle = d.dia ? '#ffcf4a' : '#ffe9da'; c.fillRect(-14, -30, qw + 30, 42); c.fillStyle = '#210a04'; c.fillText(que, 0, 2, 560); });
  // el grito, con sombra de imprenta
  const grito = T[d.como].toUpperCase(); sesgo(50, 304, 0.12, () => { cabe(grito, 132, 610); c.fillStyle = '#7a1604'; c.fillText(grito, 7, 7); const g = c.createLinearGradient(0, -100, 0, 0); if (d.como === 'gana') { g.addColorStop(0, '#f2fff4'); g.addColorStop(1, '#7dffb8'); } else { g.addColorStop(0, '#fff1d8'); g.addColorStop(0.5, '#ffb03a'); g.addColorStop(1, '#ff4a12'); } c.fillStyle = g; c.fillText(grito, 0, 0); });
  let x = 52; for (const [n, t] of [[`${d.mapas}/${d.total}`, T.mapas], [String(d.derribos), T.derribos], [clock(d.tiempo), T.tiempo]] as const) { letra(76); c.fillStyle = '#fff1e4'; c.fillText(n, x, 390); const a = c.measureText(n).width; letra(25, 400); c.fillStyle = '#ffb38a'; c.fillText(t, x + 2, 418); x += Math.max(a, c.measureText(t).width) + 42; }
  // la ruta: un trazo por mapa, hasta donde se llegó
  const n = d.ruta.length, a = 590 / n; d.ruta.forEach((p, i) => sesgo(56 + i * a, 448, 0.35, () => { c.fillStyle = 'rgba(255,241,228,.2)'; c.fillRect(0, -13, a - 5, 13); c.fillStyle = SIGNALS[p.mundo]!; c.fillRect(0, -13, (a - 5) * p.k, 13); }));
  // lo que llevaba puesto
  const l = TODAS.filter((m) => nivel(d.equipo, m)), t = Math.min(82, 610 / Math.max(1, l.length)), reglas = reglasDe('.hu-d'), px = Math.round(t * 2); let i = 0;
  for (const m of l) { const im = await imagen(dibujo(m), px, Math.round(px * 0.77), `--c:${TINTE[TIPO[m]]}`, reglas), y = 468; c.fillStyle = 'rgba(20,6,3,.72)'; c.fillRect(50 + i * t, y, t - 6, t * 0.92); c.fillStyle = TINTE[TIPO[m]]; c.fillRect(50 + i * t, y + t * 0.92 - 4, (t - 6) * Math.min(1, nivel(d.equipo, m) / 3 + (TIPO[m] === 'fusion' ? 1 : 0)), 4); c.drawImage(im, 53 + i * t, y + 4, t - 12, (t - 12) * 0.77); i++; }
}

function abre(g: Game, d: DatosFin, volver: () => void): void {
  const T = TR(), ui: Ui = g.ui, texto = T.linea(d.dia ? nombreDia(d.dia) : L.run.title, `${d.mapas}/${d.total}`, d.derribos, clock(d.tiempo)) + ' ' + pagina(); let lista: Promise<Blob> | null = null;
  const b = (t: string) => `<button><span>${t}</span></button>`;
  ui.ajena('tarjeta', `<div class="rt-tarjeta"><canvas width="${W}" height="${H}" role="img"></canvas><p class="linea"></p><nav class="ec-menu row">${b(T.guardar)}${b(T.copiarImagen)}${b(T.copiarTexto)}${b(T.volver)}</nav><p class="rt-copia" role="status">${T.pinta}</p></div>${ui.legend(L.legend.choose, T.volver)}`, (s, item) => {
    const cv = s.querySelector('canvas')!, caja = s.querySelector<HTMLElement>('.rt-copia')!, B = [...s.querySelectorAll<HTMLElement>('.ec-menu button')] as [HTMLElement, HTMLElement, HTMLElement, HTMLElement]; cv.setAttribute('aria-label', texto); s.querySelector('.linea')!.textContent = texto;
    lista = foto(g).then(async (f) => { await cartel(f, d); cv.getContext('2d')!.drawImage(f, 0, 0); if (caja.textContent === T.pinta) caja.textContent = ''; return new Promise<Blob>((ok, no) => f.toBlob((q) => (q ? ok(q) : no(new Error('sin imagen'))), 'image/png')); }); lista.catch((e) => { console.warn(e); caja.textContent = String(e?.message ?? e); });
    item(B[0], () => void lista!.then((q) => { const e = document.createElement('a'), u = URL.createObjectURL(q); e.href = u; e.download = `stellar-zero-${d.dia ?? hoy()}.png`; e.click(); setTimeout(() => URL.revokeObjectURL(u), 9000); caja.textContent = T.guardada; }).catch(() => 0));
    item(B[1], () => { try { navigator.clipboard.write([new ClipboardItem({ 'image/png': lista! })]).then(() => { caja.textContent = T.copiada; }, () => { caja.textContent = T.noCopia; }); } catch { caja.textContent = T.noCopia; } });
    item(B[2], () => void copia(texto, caja, T.copiada)); item(B[3], volver); return { filas: [B], atras: volver };
  });
}
