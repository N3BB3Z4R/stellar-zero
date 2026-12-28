/** Pantallas de La Huida: portada, taller y resumen. Usan la navegación de la interfaz (teclado, ratón y mando). */
import './huida.css';
import { L } from '../ui/i18n.ts';
import { clock, type Ui } from '../ui/ui.ts';
import type { HuidaRecord } from '../ui/store.ts';
import { FAUCE, VIDA, dibujo } from './dibujos.ts';
import { CARGA, CIFRAS, type Equipo, MODS, type ModId, TIPO, maximo, nivel } from './mods.ts';

/** Franja del selector de niveles que lleva a La Huida. */
export const bandaHuida = (record: string) => `<span class="hu-dientes"></span><b>${L.run.title}</b><span class="l">${L.run.lema}</span><small>${record}</small>`;
const boton = (texto: string, nota = '', cls = '') => `<button class="${cls}"><span>${texto}</span>${nota ? `<small>${nota}</small>` : ''}</button>`;
/** Qué hace una mejora a cierto nivel, con las cifras del catálogo. */
export const linea = (id: ModId, k: number, tecla: string) => L.run.mods[id][1](CIFRAS[id][k] ?? 0, k, CARGA[Math.min(3, k)] ?? 0, tecla);
const pips = (k: number, max: number, nuevo = 0) => `<i class="hu-pips">${Array.from({ length: max }, (_, i) => `<u class="${i < k ? 'si' : i < k + nuevo ? 'va' : ''}"></u>`).join('')}</i>`;
const puestas = (e: Equipo) => MODS.filter((m) => nivel(e, m)).map((m) => `<span class="hu-pieza ${TIPO[m]}">${dibujo(m)}<b>${L.run.mods[m][0]}</b>${pips(nivel(e, m), maximo(m))}</span>`).join('');

export function portada(ui: Ui, record: string, huir: () => void, atras: () => void): void {
  const R = L.run;
  ui.ajena('huida', `<div class="hu-portada"><div class="meta"><span>${R.aparte}</span></div><h1>${R.title}</h1><p class="lema">${R.lema}</p>
    <ul class="hu-reglas">${R.reglas.map(([n, t, b]) => `<li><em>${n}</em><b>${t}</b><p>${b}</p></li>`).join('')}</ul>
    <div class="hu-gatillo"><b>${R.gatillo}</b>${R.gatillos.map(([a, b]) => `<span>${a}<i></i>${b}</span>`).join('')}</div>
    <nav class="ec-menu">${boton(R.empezar, record)}${boton(L.menu.back)}</nav></div>${ui.legend(L.legend.play, L.legend.back)}`, (s, item) => {
    const [a, b] = [...s.querySelectorAll<HTMLElement>('.ec-menu button')] as [HTMLElement, HTMLElement]; item(a, huir); item(b, atras); return { filas: [[a], [b]], atras };
  });
}

export interface DatosTaller { cartas: ModId[]; equipo: Equipo; vidas: number; hechos: number; total: number; siguiente: string; tirada: boolean; tecla: string; mira(id: ModId | null): void; elige(id: ModId): void; otra(): void }
export function taller(ui: Ui, d: DatosTaller, vuelta = false): void {
  const R = L.run, cartas = d.cartas.map((id, i) => { const k = nivel(d.equipo, id); return `<button class="hu-carta ${TIPO[id]}" style="--i:${i}"><span class="hu-marco"></span><span class="hu-arte">${dibujo(id)}</span><span class="hu-tipo">${R.tipos[TIPO[id]]}<kbd>${i + 1}</kbd></span><b>${R.mods[id][0]}</b><span class="hu-linea">${linea(id, k + 1, d.tecla)}</span><span class="hu-pie">${pips(k, maximo(id), 1)}<small>${k ? R.nivel(k + 1) : R.nueva}</small></span></button>`; }).join('');
  ui.ajena('taller', `<div class="hu-taller${vuelta ? ' otra' : ''}"><header><div class="meta"><span>${R.superado(d.hechos)}</span><span class="hu-mas">${R.vida}</span><span>${R.siguiente}: ${d.siguiente}</span></div><h1>${R.elige}</h1></header>
    <aside><small>${R.equipo}</small><div class="hu-vidas">${VIDA.repeat(d.vidas)}</div><div class="hu-puestas">${puestas(d.equipo) || `<em>${R.nada}</em>`}</div></aside>
    <div class="hu-cartas">${cartas}</div><nav class="ec-menu row">${boton(R.otra, d.tirada ? R.otraUna : R.otraNo, d.tirada ? '' : 'no')}</nav></div>${ui.legend(L.legend.choose, '', '<kbd>1</kbd><kbd>2</kbd><kbd>3</kbd>')}`, (s, item) => {
    const c = [...s.querySelectorAll<HTMLElement>('.hu-carta')], o = s.querySelector<HTMLElement>('.ec-menu button')!; let ya = false;
    const coge = (i: number) => { if (ya || !d.cartas[i]) return; ya = true; c.forEach((e, k) => e.classList.add(k === i ? 'cogida' : 'fuera')); d.elige(d.cartas[i]!); };
    c.forEach((e, i) => item(e, () => coge(i), () => d.mira(d.cartas[i]!))); item(o, () => { if (d.tirada && !ya) { ya = true; d.otra(); } }, () => d.mira(null));
    return { filas: [c, [o]], en: [0, Math.min(1, c.length - 1)], espera: 650, tecla: (k) => { const n = /^(?:Digit|Numpad)([1-3])$/.exec(k); if (!n) return false; if (performance.now() - t0 > 650) { c[+n[1]! - 1]?.dispatchEvent(new PointerEvent('pointermove')); coge(+n[1]! - 1); } return true; } };
  }); const t0 = performance.now();
}

export interface DatosFin { como: 'gana' | 'pierde' | 'deja'; mapas: number; total: number; derribos: number; tiempo: number; equipo: Equipo; record: boolean; antes?: HuidaRecord; ruta: { nombre: string; mundo: number; hecho: boolean }[]; otra(): void; menu(): void }
export function fin(ui: Ui, d: DatosFin): void {
  const R = L.run, F = R.fin, dato = (t: string, v: string) => `<div class="stat"><dt>${t}</dt><dd>${v}</dd></div>`;
  ui.ajena('fin', `<div class="hu-fin ${d.como}"><div class="meta"><span>${R.title}</span>${d.record ? `<b class="hu-rec">${F.record}</b>` : d.antes ? `<span>${ui.recordHuida()}</span>` : ''}</div><h1 class="ec-huge">${F[d.como]}</h1>
    <ol class="hu-ruta">${d.ruta.map((q) => `<li class="${q.hecho ? 'si' : ''}" style="--m:var(--m${q.mundo})"><i></i><span>${q.nombre}</span></li>`).join('')}</ol>
    <dl class="stats">${dato(F.mapas, `${d.mapas}<sub>/${d.total}</sub>`)}${dato(F.derribos, String(d.derribos))}${dato(F.tiempo, clock(d.tiempo))}</dl>
    <div class="hu-puestas ancho">${puestas(d.equipo) || `<em>${R.nada}</em>`}</div><nav class="ec-menu row">${boton(F.otra)}${boton(F.menu)}</nav></div>${ui.legend(L.legend.choose, F.menu)}`, (s, item) => {
    const [a, b] = [...s.querySelectorAll<HTMLElement>('.ec-menu button')] as [HTMLElement, HTMLElement]; item(a, d.otra); item(b, d.menu); return { filas: [[a, b]], atras: d.menu, espera: 700 };
  });
}

/** Lo que La Huida añade al marcador: poco, siempre en el mismo sitio y creado de una vez. */
export class Marcador {
  root: HTMLElement; private c: Record<string, string> = {}; private e: Record<'vidas' | 'mods' | 'warp' | 'barra' | 'tecla' | 'maq' | 'metros' | 'nota', HTMLElement>;
  constructor(ui: Ui) {
    const r = (this.root = document.createElement('div')); r.className = 'hu-marca'; r.innerHTML = `<div class="hu-izq"><div class="hu-vidas"></div><div class="hu-mods"></div><div class="hu-warp"><small>${L.run.warp}</small><i><b></b></i><kbd></kbd></div></div><div class="hu-maq">${FAUCE}<b></b><small>${L.run.m}</small></div><div class="hu-nota"></div>`; ui.marco.appendChild(r);
    const q = (s: string) => r.querySelector<HTMLElement>(s)!; this.e = { vidas: q('.hu-vidas'), mods: q('.hu-mods'), warp: q('.hu-warp'), barra: q('.hu-warp b'), tecla: q('.hu-warp kbd'), maq: q('.hu-maq'), metros: q('.hu-maq b'), nota: q('.hu-nota') };
    ui.ensayo = `<div class="hu-marca"><div class="hu-vidas">${VIDA}</div><div class="hu-warp lleno"><small>A</small><i><b></b></i><kbd>E</kbd></div><div class="hu-maq cerca">${FAUCE}<b>1</b></div><div class="hu-maq encima">${FAUCE}<b>1</b></div><div class="hu-nota va"><b>A</b></div></div>`;
  }
  private pon(k: string, v: string, f: () => void) { if (this.c[k] !== v) { this.c[k] = v; f(); } }
  equipo(e: Equipo, vidas: number) { this.pon('v', String(vidas), () => { this.e.vidas.innerHTML = VIDA.repeat(Math.max(0, vidas)); }); this.pon('m', JSON.stringify(e), () => { this.e.mods.innerHTML = MODS.filter((m) => nivel(e, m)).map((m) => `<span class="${TIPO[m]}" data-m="${m}">${dibujo(m)}${pips(nivel(e, m), maximo(m))}</span>`).join(''); this.e.warp.hidden = !nivel(e, 'warp'); }); }
  /** `d` en metros; `sitio` es el hueco del monitor trasero, para pegar la cifra a su marco. */
  pinta(d: number | null, carga: number, tecla: string, sitio: { x: number; y: number; w: number; h: number } | null) {
    this.pon('t', tecla, () => { this.e.tecla.textContent = tecla; }); this.pon('w', carga.toFixed(2), () => { this.e.barra.style.transform = `scaleX(${Math.min(1, carga)})`; this.e.warp.classList.toggle('lleno', carga >= 1); });
    this.pon('d', d === null ? '—' : String(Math.max(0, Math.round(d))), () => { this.e.metros.textContent = this.c.d!; this.e.maq.className = 'hu-maq' + (d === null ? ' lejos' : d < 22 ? ' encima' : d < 48 ? ' cerca' : ''); });
    this.pon('s', sitio ? `${Math.round(sitio.x)},${Math.round(sitio.y)},${Math.round(sitio.w)}` : '', () => { if (sitio) { this.e.maq.style.left = `${Math.round(sitio.x + sitio.w / 2)}px`; this.e.maq.style.top = `${Math.round(sitio.y)}px`; } });
  }
  /** Rótulo corto de lo que acaba de disparar tu forma de volar. */
  nota(texto: string, tipo = '') { const n = this.e.nota; n.className = 'hu-nota'; void n.offsetWidth; n.innerHTML = `<b>${texto}</b>`; n.className = 'hu-nota va ' + tipo; }
  usa(m: ModId) { const e = this.e.mods.querySelector(`[data-m="${m}"]`); if (e) { e.classList.remove('usa'); void (e as HTMLElement).offsetWidth; e.classList.add('usa'); } }
  fuera() { this.root.remove(); }
}
