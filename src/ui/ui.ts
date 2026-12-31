/** Interfaz DOM de Stellar Zero: menús, resultados y HUD mínimo. */
import './ui.css';
import { ATAJO, cargaChapas, chapa, COSECHADORA, medal, NAVE_LADO, pieza, wordmark } from './art.ts';
import { Cuenta, falta } from './cuenta.ts';
import { alterna, gana } from '../run/trofeos.ts'; import { modoPara } from '../run/modos.ts'; import type { Chapa, Modo } from '../run/modos.ts';
import { attackDiagram, crestDiagram, diagonalDiagram, driftDiagram, fuelDiagram, gateDiagram, harvesterDiagram, jumpDiagram, reboundDiagram, scrapDiagram, shieldDiagram, workshopDiagram } from './howto.ts';
import type { Diagram } from './howto.ts';
import { T } from '../sim/tuning.ts';
import { getLang, L, levelHint, levelName, setLang } from './i18n.ts';
import { abierto, defaultSettings, saveStore, vigente } from './store.ts';
import type { Settings, Store } from './store.ts';

export interface RunResult { /** Veredicto y botón de los retos por enlace. */ reto?: FichaReto; levelIndex: number; time: number; fuel: number; chain: number; shield: number; medal: 0 | 1 | 2 | 3; modo: Modo; /** La chapa del mapa como queda y como estaba. */ chapa: Chapa; chapaAntes: Chapa; /** Sin caídas y sin ayudas. */ limpia: boolean; /** Rush sin caerse: se lleva también la calavera. */ regala?: boolean; /** Modo que esta vuelta acaba de abrir. */ abre?: Modo; /** Veces que se ha caído en la vuelta. */ caidas: number; medals: [number, number, number]; record: boolean; assisted: boolean; prevBest?: number; /** La del gran momento de esta vuelta. */ foto?: Foto | null; /** Las que esta medalla abre en La Huida. */ piezas?: ModId[] }
export interface UiCallbacks { photo(): void; play(levelIndex: number, modo?: Modo): void; resume(): void; restart(): void; quit(): void; settings(s: Settings): void; preview(levelIndex: number): void; /** Se ha puesto o quitado un trofeo. */ trofeo(): void; /** Pantalla de entrada de La Huida. */ huida(): void; sound(k: 'move' | 'ok' | 'back'): void; firstGesture(): void }
/** `sections` (opcional): metros donde empieza cada tramo, para las marcas de la línea de progreso. */
/** `index`: número fijo del mapa (`TODOS`); `world`, índice de código de su mundo. La lista de la interfaz va en el orden del viaje, tres por mundo. */
export interface LevelInfo { index: number; world: number; id: string; name: string; hint: string; length: number; sections?: number[]; /** Tiempos de oro, plata y bronce. */ medals?: [number, number, number]; /** Cuántos atajos tiene. */ atajos?: number; /** Primer consejo del mapa: en la entrada sale en vez de `hint`. */ aviso?: string }
/** `ghostDelta`: segundos respecto al fantasma; positivo = vas por detrás. */
export interface HudState { speed: number; thr: number; fuel: number; shield: number; progress: number; chain: number; q: number; time: number; fps: number; turbo: boolean; ghostDelta?: number; g: number; vx: number; vy: number; air: boolean; dt: number; /** Luz del panel, de `luzCabina`. */ luz?: readonly number[] }

import { Cockpit } from './cabina.ts'; import { revela } from './revelado.ts'; import type { Foto } from '../run/instante.ts';
import type { WorldLook } from '../render/worlds.ts';
import { avisoPiezas, bandaHuida } from '../run/pantallas.ts';
import { ENSAYO_CAIDAS, Tablero } from '../run/tablero.ts'; import { Salida, ensayoSalida } from './salida.ts';
import type { ModId } from '../run/mods.ts';
import { type FichaReto, firma } from '../run/pantallasReto.ts'; import { TR } from '../run/textosReto.ts';

import { PanelMini } from './panelMini.ts';
import type { Panel } from './panelMini.ts';
import { SIGNALS } from './senales.ts';
import { CORTA } from '../run/ruta.ts';
import { enObras, numeroDe, siguiente, VIAJE } from '../levels/viaje.ts';
import { viaje } from './viaje.ts';
import type { Dir } from './viaje.ts';
import { esLocal } from './local.ts';
import { apretados, botonDe, hayMando, medio, nombreMando } from './entrada.ts';
import type { Accion } from './entrada.ts';
import { esMovil } from './tactil.ts';
const ACTIONS: (keyof Settings['keys'])[] = ['left', 'right', 'up', 'down', 'jump', 'turbo', 'warp', 'restart', 'pause'];
export const keyName = (c: string) => L.keys[c] ?? c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
/** Cómo se llama hoy lo que hace una acción: la tecla, el botón del mando o el de la pantalla, según con qué se esté jugando. */
export const nombreAccion = (s: Settings, k: Accion): string => (medio.de === 'mando' ? botonDe(s.pad[k][0]!) : medio.de === 'tactil' ? (k === 'turbo' || k === 'warp' ? k.toUpperCase() : '') : keyName(s.keys[k][0]!));
const FLECHA: Partial<Record<Accion, string>> = { left: '←', right: '→', up: '↑', down: '↓' };
const boton = (n: number | string) => `<kbd class="pad">${typeof n === 'number' ? botonDe(n) : n}</kbd>`;
/** Los botones del mando de una acción; en las cuatro direcciones, delante, la palanca, que no se cambia. */
const botones = (s: Settings, k: Accion) => (FLECHA[k] ? boton(`${L.mando.palanca} ${FLECHA[k]}`) : '') + s.pad[k].map(boton).join('');
const MANDO = '<svg class="ec-mando" viewBox="0 0 40 26" aria-hidden="true"><path d="M11 2h18c5 0 8 4 9 10l1 7c.6 5-5 7-8 3l-4-5H13l-4 5c-3 4-8.6 2-8-3l1-7C3 6 6 2 11 2ZM12 6v7M8.5 9.5h7M27 7.5h.1M30.5 11h.1"/></svg>';

export function clock(s: number): string {
  const c = Math.max(0, Math.round(s * 100)), m = Math.floor(c / 6000);
  return `${m}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}${L.decimal}${String(c % 100).padStart(2, '0')}`;
}
const delta = (d: number) => `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2).replace('.', L.decimal)}`;
/** Lo que hay que hacer para la medalla siguiente: segundos de menos o, si la marca ya vale, el tiempo a batir. */
export const objetivo = (q: { d: number; c: number }) => (q.d ? `${delta(-q.d)} s` : clock(q.c));
const ICONO: Record<string, string> = { saq: '<svg viewBox="-12 -10 24 19"><path d="M-11 3-10-2-5-3-3-8 1-6 5-7 6-3 11-1V3Z"/><circle cx="-6" cy="4" r="3.4"/><circle cx="6.5" cy="4" r="3.4"/></svg>', jefe: '<svg viewBox="0 0 40 34"><path d="M4 32 1 8 11 18 20 2 29 18 39 8 36 32Z"/></svg>', coz: `<svg viewBox="-92 -108 134 146">${COSECHADORA}</svg>`, ata: ATAJO };
export const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const pestana = () => `<kbd>Q</kbd><kbd>E</kbd>${boton(4)}${boton(5)}${L.legend.tab}`;
function div(cls: string, html = '', parent?: Element): HTMLDivElement {
  const d = document.createElement('div'); d.className = cls; d.innerHTML = html; parent?.appendChild(d); return d;
}

type Screen = 'reto' | 'firma' | 'tarjeta' | 'huida' | 'taller' | 'fin' | 'loading' | 'title' | 'levels' | 'settings' | 'howto' | 'pause' | 'result' | 'error';
export interface Item { ok?: () => void; adjust?: (d: number) => void; focus?: () => void; sound?: 'ok' | 'back' | null }
type Act = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'prevTab' | 'nextTab' | 'start';

/** Aviso rojo de los bordes y líneas de velocidad, pintados una sola vez y sin la gráfica. Como degradados CSS, Chrome los compilaba al aparecer: un tercio de segundo parado justo al romper la velocidad. */
function pintar(low: HTMLCanvasElement, rush: HTMLCanvasElement): void {
  const a = low.getContext('2d', { willReadFrequently: true })!, im = a.createImageData(low.width, low.height);
  for (let y = 0; y < low.height; y++) for (let x = 0; x < low.width; x++) { const r = Math.hypot((x + 0.5) / low.width - 0.5, (y + 0.5) / low.height - 0.5) / Math.SQRT1_2, k = Math.max(0, (r - 0.52) / 0.48); im.data.set([255, 60, 35, 128 * k], (y * low.width + x) * 4); }
  a.putImageData(im, 0, 0);
  const c = rush.getContext('2d', { willReadFrequently: true })!, W = rush.width, H = rush.height, cx = W / 2, cy = H * 0.46; c.fillStyle = 'rgb(236 230 216)';
  for (let i = 0; i < 52; i++) { const an = ((i * 7 + 2.9) * Math.PI) / 180, dx = Math.cos(an), dy = Math.sin(an), R = 1 / Math.hypot(dx / (W * 0.7071), dy / (H * 0.76)); for (let j = 0; j < 14; j++) { const u = 0.42 + (j / 14) * 0.62, v = u + 0.62 / 14, w = (q: number) => R * q * 0.0024; c.globalAlpha = 0.34 * Math.min(1, (u - 0.42) / 0.3 + 0.02); c.beginPath(); c.moveTo(cx + dx * R * u - dy * w(u), cy + dy * R * u + dx * w(u)); c.lineTo(cx + dx * R * v - dy * w(v), cy + dy * R * v + dx * w(v)); c.lineTo(cx + dx * R * v + dy * w(v), cy + dy * R * v - dx * w(v)); c.lineTo(cx + dx * R * u + dy * w(u), cy + dy * R * u - dx * w(u)); c.fill(); } }
}

export class Ui {
  private store: Store;
  private levels: LevelInfo[];
  private cb: UiCallbacks;
  private el: HTMLDivElement;
  private layer: HTMLDivElement;
  private screen: Screen | null = null;
  private items = new Map<HTMLElement, Item>();
  private grid: HTMLElement[][] = [];
  private r = 0;
  private c = 0;
  private wantC = 0;
  private shownAt = 0;
  private lockUntil = 0;
  private onBack: (() => void) | null = null;
  private onTab: ((d: number) => void) | null = null;
  /** Flechas de una pantalla que no se mueve por filas (el viaje). */ private mueve: ((a: Dir, r: number) => void) | null = null;
  /** Teclas propias de una pantalla ajena (1, 2 y 3 en el taller). */ private tecla: ((code: string) => boolean) | null = null;
  /** Partida de La Huida en marcha: en la pausa no se puede reiniciar el mapa. */ enHuida = false;
  private from: 'title' | 'pause' = 'title';
  private tab = 0;
  /** Lo que se está cambiando en los controles, y si se espera un botón del mando. `libre`: ya se ha soltado el que abrió la espera. */
  private capture: { k: Accion; pad: boolean; libre?: boolean } | null = null;
  private current: LevelInfo | null = null;
  private raf = 0;
  private padPrev = new Set<Act>();
  private padRepeat = 0;
  private gestured = false;
  private diagrams: Diagram[] = [];
  private diagramT0 = 0;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private hud!: { root: HTMLElement; fps: HTMLElement; vignette: HTMLElement; ruta: HTMLElement; hecho: HTMLElement; puntos: HTMLElement; yo: HTMLElement; lejos: HTMLElement; prisa: HTMLElement; control: HTMLElement; caidos: HTMLElement; golpes: HTMLElement[]; sinesc: HTMLElement; jefe: HTMLElement; duelo: HTMLElement; cab: Panel };
  private hudCache: Record<string, string> = {};
  private toasts!: HTMLDivElement;
  private introEl!: HTMLDivElement;
  private deathEl!: HTMLDivElement;
  private timers = new Map<HTMLElement, number>();
  /** Derribos, atajos y cercanía de la máquina en esta vuelta. La partida la rellena y los resultados la enseñan. */ cuenta = new Cuenta();
  private sucio = false;

  constructor(root: HTMLElement, store: Store, levels: LevelInfo[], cb: UiCallbacks) {
    this.store = store; this.levels = levels; this.cb = cb;
    setLang(store.settings.lang); cargaChapas();
    this.el = div('ec', '', root);
    this.buildHud();
    this.layer = div('ec-layer', '', this.el);
    this.applyFlags();
    this.setWorld(this.nivel(this.sigue())?.world ?? 0);
    addEventListener('keydown', e => { if (/^(Key|Digit|Arrow|Num|Space|Enter|Escape|Shift|Control|Tab|Backspace)/.test(e.code)) medio.usa('teclado'); this.onKey(e); }, true);
    const cambia = () => this.el.classList.toggle('dedos', medio.de === 'tactil'); medio.oyen.add(() => { cambia(); this.conMando(); }); cambia();
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') medio.usa('tactil'); else if (medio.de === 'tactil') medio.usa('teclado'); }, true);
    addEventListener('gamepadconnected', () => this.mandos(true)); addEventListener('gamepaddisconnected', () => this.mandos(false));
    addEventListener('pointerdown', () => this.gesture(), true); addEventListener('pagehide', () => this.guarda());
  }

  get active(): boolean { return this.screen !== null; }
  get raiz(): HTMLElement { return this.el; } /** Ya se ha dicho que tumbado se juega mejor: una vez por visita. */ private girado = false;

  // ───────────── pantallas ─────────────

  showLoading(p: number, label: string): void {
    const v = Math.min(1, Math.max(0, p));
    if (this.screen !== 'loading') {
      const s = this.open('loading');
      s.innerHTML = `<div class="ec-load">${wordmark()}<div class="pct"><b></b><i>%</i></div><div class="bar"><span></span></div><p></p></div>`;
    }
    this.q('.pct b').textContent = String(Math.round(v * 100));
    this.q('.bar span').style.transform = `scaleX(${v})`;
    this.q('.ec-load p').textContent = label;
  }

  /** Ha entrado o salido un mando: se dice donde se esté mirando. */
  private mandos(entra: boolean): void {
    if (!this.screen) { if (entra) this.toast(L.mando.listo(nombreMando()), 'good'); return; }
    this.conMando(); if (this.screen === 'settings' && this.tab === 4 && !this.capture) this.showSettings(this.from, 4, this.r, this.c);
  }
  /** La línea de la portada que cuenta con qué más se puede jugar. */
  private conMando(): void {
    if (this.screen !== 'title') return; const e = this.layer.querySelector<HTMLElement>('.ec-pista'); if (!e) return; const M = L.mando, hay = hayMando();
    e.classList.toggle('si', hay); e.innerHTML = MANDO + `<span>${hay ? M.listo(nombreMando()) : medio.de === 'tactil' ? M.pistaDedos : M.pista}</span>`;
  }

  showTitle(): void {
    const s = this.open('title'), i = this.sigue(), lv = this.nivel(i);
    const played = Object.keys(this.store.best).length > 0 || this.store.unlocked > 1 || this.store.abiertos.length > 1;
    this.setWorld(lv?.world ?? 0); this.cb.preview(i); // detrás, el nivel del primer botón
    s.innerHTML = `<div class="ec-title">${wordmark()}<nav class="ec-menu"></nav></div><p class="ec-pista" role="status"></p>${this.legend(L.legend.choose, '')}`; this.conMando();
    const nav = this.q('.ec-menu');
    this.menu(nav, [
      [played ? L.menu.resume : L.menu.start, lv ? `${numeroDe(lv.world)}·${this.levels.indexOf(lv) % 3 + 1}  ${levelName(lv.id, lv.name)}` : '', () => this.play(i, lv ? modoPara(this.store, lv.id, this.store.modo) : 0)],
      [L.run.title, this.recordHuida(), () => this.cb.huida()],
      [L.menu.levels, '', () => this.showLevelSelect()],
      [L.menu.settings, '', () => this.showSettings('title')],
      [L.menu.howto, '', () => this.showHowto()],
    ]);
    this.focus(0, 0, false);
  }

  showLevelSelect(world?: number): void {
    const s = this.open('levels'), cur = this.current, en = world === undefined || !cur || !this.nivel(cur.index) ? this.sigue() : cur.index; // al volver de un nivel, en él: ya está montado
    this.onBack = () => this.showTitle();
    const v = viaje({ s, store: this.store, levels: this.levels, en, sigue: this.sigue(), banda: bandaHuida(this.recordHuida()), quieto: this.reduced.matches, item: (e, it, paso) => this.item(e, it, paso), foco: (e, son) => this.focusEl(e, son), volver: () => this.showTitle(), huida: () => this.cb.huida(), juega: (i, m) => this.play(i, m), niega: e => this.deny(e), mira: i => this.cb.preview(i), tinta: w => this.setWorld(w), suena: () => this.cb.sound('move'), sucio: () => { this.sucio = true; }, trofeo: n => { if (alterna(this.store.trofeos, n)) { this.sucio = true; this.guarda(); this.cb.trofeo(); } }, queda: lv => this.queda(lv), vistos: lv => this.vistos(lv), todos: esLocal(location.hostname) ? () => { const st = this.store.settings; st.abreTodos = !st.abreTodos; saveStore(this.store); } : undefined });
    this.grid = v.filas; this.onTab = v.pestana; this.mueve = v.mueve; v.empieza();
  }

  /** Atajo completado: cuenta en esta vuelta y queda apuntado en su nivel. Se escribe en disco al abrir una pantalla, nunca en plena carrera. */
  atajo(id: number): void { this.cuenta.atajos.add(id); const lv = this.current; if (!lv || this.enHuida) return; const a = ((this.store.atajos ??= {})[lv.id] ??= []); if (!a.includes(id)) { a.push(id); this.sucio = true; } }
  /** Arma de caudillo ganada: igual, se escribe al abrir una pantalla o al cerrar la pestaña. */
  trofeo(n: number): boolean { const si = gana(this.store.trofeos, n); if (si) this.sucio = true; return si; }
  private guarda(): void { if (this.sucio) { this.sucio = false; saveStore(this.store); } }
  private vistos(lv: LevelInfo): number { return (this.store.atajos?.[lv.id] ?? []).filter(n => n <= (lv.atajos ?? 0)).length; }
  /** Lo que falta para la medalla siguiente, si se corrió sin ayudas. */
  private queda(lv: LevelInfo) { const r = vigente(this.store.best[lv.id]); return r && !r.assisted && lv.medals ? falta(r.time, lv.medals, r.medal) : null; }

  /** Lo mejor que se ha hecho en La Huida, en una línea: en una de sus dos rutas o, sin decir cuál, en las que se hayan jugado. Con una partida a medias, eso es lo primero. */
  recordHuida(larga?: boolean): string {
    const { huida: a, huidaLarga: v, viaje, partida: p } = this.store, b = viaje ?? v, de = viaje ? viaje.de ?? VIAJE.length : 21, R = L.run, uno = (h: typeof a, of: number) => (!h ? R.nunca : h.completa ? R.completa(clock(h.tiempo)) : R.record(h.mapas, of, h.derribos)), corto = (h: NonNullable<typeof a>, of: number) => (h.completa ? clock(h.tiempo) : `${h.mapas}/${of}`);
    if (larga === undefined && p) return R.aMedias(p.tramo + 1, p.ruta?.length ?? (p.larga ? 21 : CORTA));
    return larga === undefined && a && b ? R.dos(corto(a, CORTA), corto(b, de)) : (larga ?? (!a && !!b)) ? uno(viaje, de) + (v ? ` · ${R.vieja(corto(v, 21))}` : '') : uno(a, CORTA);
  }
  /** Pantalla de otro módulo: pone el contenido y dice qué se elige, qué hace Esc y qué teclas propias tiene. */
  ajena(name: 'huida' | 'taller' | 'fin' | 'reto' | 'firma' | 'tarjeta', html: string, f: (s: HTMLElement, item: (e: HTMLElement, ok: () => void, focus?: () => void) => void) => { filas: HTMLElement[][]; atras?: () => void; mueve?: (a: Dir) => void; tecla?: (code: string) => boolean; en?: [number, number]; espera?: number }): HTMLElement {
    const s = this.open(name); s.innerHTML = html; const r = f(s, (e, ok, focus) => this.item(e, { ok, focus })); this.grid = r.filas; this.onBack = r.atras ?? null; this.tecla = r.tecla ?? null; this.mueve = r.mueve ?? null; this.lockUntil = performance.now() + (r.espera ?? 0); const [a, b] = r.en ?? [0, 0]; this.wantC = b; this.focus(a, b, false); return s;
  }

  private showSettings(from: 'title' | 'pause', tab = 0, row = 0, col = 0): void {
    this.from = from; this.tab = tab;
    const s = this.open('settings');
    const TABS = L.settings.tabs, T_ = L.settings;
    s.innerHTML = `<div class="ec-panel"><header class="ec-head"><button class="ec-back">${L.menu.back}</button><h1>${T_.title}</h1></header>
      <div class="ec-tabs" role="tablist"></div><div class="ec-rows"></div><p class="ec-note"></p><p class="ec-f8" style="margin:6px 0 0;font-size:13px;opacity:.55">${L.diario.linea}</p></div>${this.legend(L.legend.change, L.legend.back, pestana())}`;
    const goBack = () => from === 'pause' ? this.showPause() : this.showTitle();
    this.onBack = goBack;
    const back = this.q('.ec-back'); this.item(back, { ok: goBack, sound: 'back' });
    const tabs = TABS.map((name, i) => {
      const b = document.createElement('button'); b.textContent = name; b.setAttribute('role', 'tab');
      b.className = i === tab ? 'cur' : ''; b.setAttribute('aria-selected', String(i === tab));
      this.q('.ec-tabs').appendChild(b);
      this.item(b, { ok: () => { if (i !== this.tab) this.showSettings(from, i, 1); }, focus: () => { if (i !== this.tab) this.showSettings(from, i, 1); } });
      return b;
    });
    this.onTab = d => { this.cb.sound('move'); this.showSettings(from, (tab + d + TABS.length) % TABS.length, 2); };
    const rows = this.q('.ec-rows'), st = this.store.settings, note = this.q('.ec-note');
    const grid: HTMLElement[][] = [[back], tabs];
    const row_ = (label: string, help: string, control: string, it: Item): HTMLElement => {
      const d = div('ec-row', `<span class="l">${label}</span><span class="ctl">${control}</span>`, rows);
      d.tabIndex = -1; grid.push([d]);
      this.item(d, { ...it, focus: () => { note.textContent = help; } });
      return d;
    };
    const slider = (label: string, help: string, get: () => number, set: (v: number) => void, min: number, max: number, step: number) => {
      const d = row_(label, help, `<input type="range" tabindex="-1" min="${min}" max="${max}" step="${step}" aria-label="${label}"><output></output>`, { adjust: dir => apply(get() + dir * step) });
      const input = d.querySelector('input')!, out = d.querySelector('output')!;
      const show = () => { const v = get(); input.value = String(v); out.textContent = L.pct(Math.round(v * 100)); input.style.setProperty('--p', `${(v - min) / (max - min) * 100}%`); };
      const apply = (v: number) => { set(Math.round(Math.min(max, Math.max(min, v)) / step) * step); show(); this.commit(); };
      input.addEventListener('input', () => apply(+input.value));
      show();
    };
    const choice = (label: string, help: string, names: string[], get: () => number, set: (i: number) => void) => {
      const d = row_(label, help, names.map(n => `<span class="seg">${n}</span>`).join(''), {
        adjust: dir => apply((get() + dir + names.length) % names.length), ok: () => apply((get() + 1) % names.length),
      });
      const segs = [...d.querySelectorAll<HTMLElement>('.seg')];
      const show = () => segs.forEach((e, i) => e.classList.toggle('cur', i === get()));
      const apply = (i: number) => { set(i); show(); this.commit(); };
      segs.forEach((e, i) => e.addEventListener('click', ev => { ev.stopPropagation(); this.cb.sound('ok'); apply(i); }));
      show();
    };
    type Flag = 'bounceRing' | 'vibra' | 'wideWindow' | 'raiders' | 'ghost' | 'colorblind' | 'showFps' | 'abreTodos';
    const flag = (label: string, help: string, k: Flag, noMedal = false) =>
      choice(label + (noMedal ? `<b class="ec-tag">${T_.noMedal}</b>` : ''), help, [T_.no, T_.yes], () => +st[k], i => { st[k] = !!i; });

    if (tab === 0) {
      choice(...T_.language, ['Español', 'English'], () => (st.lang === 'en' ? 1 : 0), i => { st.lang = i ? 'en' : 'es'; });
      choice(...T_.quality, T_.qualities, () => st.quality + 1, i => { st.quality = (i - 1) as Settings['quality']; });
      slider(...T_.scale, () => st.scale, v => { st.scale = v; }, 0.5, 1, 0.05);
      choice(...T_.gen, [T_.no, T_.yes, T_.auto], () => st.gen, i => { st.gen = i as Settings['gen']; });
      flag(...T_.showFps, 'showFps');
      { const c = esMovil() ? 'panelMovil' : 'panel'; choice(...T_.panel, T_.paneles, () => st[c], i => { st[c] = i as Settings['panel']; }); }
    } else if (tab === 1) {
      slider(...T_.motionBlur, () => st.motionBlur, v => { st.motionBlur = v; }, 0, 1, 0.1);
      slider(...T_.shake, () => st.shake, v => { st.shake = v; }, 0, 1, 0.1);
      slider(...T_.fov, () => st.fov, v => { st.fov = v; }, 0.8, 1.2, 0.05);
      flag(...T_.vibra, 'vibra');
      flag(...T_.bounceRing, 'bounceRing');
      flag(...T_.ghost, 'ghost'); { const n = grid.length, F = TR().firmaFila, va = () => this.showSettings(from, 1, n); row_(F[0], F[1], `<span class="seg cur">${st.iniciales ?? TR().poner}</span>`, { ok: () => firma(this, this.store, va, va) }); }
      flag(...T_.colorblind, 'colorblind');
    } else if (tab === 2) {
      flag(...T_.wideWindow, 'wideWindow', true);
      flag(...T_.raiders, 'raiders', true); flag(...T_.abreTodos, 'abreTodos');
    } else if (tab === 3) {
      for (const k of ['master', 'engine', 'music', 'fx'] as const) slider(T_.volumes[k], T_.volumeHelp, () => st.volumes[k], v => { st.volumes[k] = v; }, 0, 1, 0.1);
    } else {
      const M = L.mando, dedos = medio.de === 'tactil', hay = hayMando();
      div('ec-row dos cab', `<span class="l"></span><b>${dedos ? M.dedos : M.teclado}</b><b>${MANDO}${M.mando}<small>${hay ? nombreMando() || M.conectado : M.sin}</small></b>`, rows);
      for (const k of ACTIONS) {
        const d = div('ec-row dos', `<span class="l">${L.actions[k]}</span>`, rows);
        grid.push([false, true].map(pad => {
          const c = document.createElement('button'); c.className = 'ctl'; c.tabIndex = -1; c.setAttribute('aria-label', `${L.actions[k]}: ${pad ? M.mando : dedos ? M.dedos : M.teclado}`); d.appendChild(c);
          c.innerHTML = pad ? botones(st, k) : dedos ? `<span>${M.toque[k]}</span>` : st.keys[k].map(q => `<kbd>${keyName(q)}</kbd>`).join('');
          this.item(c, { ok: !pad && dedos ? undefined : () => { this.capture = { k, pad }; c.innerHTML = `<kbd class="wait">${pad ? M.espera : T_.waitKey}</kbd>`; }, focus: () => { note.textContent = pad ? M.ayuda : dedos ? M.ayudaDedos : T_.keysHelp; } });
          return c;
        }));
      }
      const [label, help, button] = T_.restore;
      row_(label, help, `<span class="seg">${button}</span>`, {
        ok: () => { const s = defaultSettings(); st.keys = s.keys; st.pad = s.pad; this.commit(); this.showSettings(from, 4, grid.length - 1); },
      });
    }
    this.grid = grid;
    this.wantC = tab;
    this.focus(Math.min(row === 1 || row === 0 ? 1 : row, grid.length - 1), row <= 1 ? tab : col, false);
  }

  /** Los controles en una línea, para quien llega: cada cosa con su tecla y su botón, o con el gesto si se juega con los dedos. */
  private tira(): string {
    const s = this.store.settings, M = L.mando, A = L.actions, dedos = medio.de === 'tactil', kb = (k: Accion) => `<kbd>${keyName(s.keys[k][0]!)}</kbd>`;
    const de = (n: string, ks: Accion[], pal = '') => `<li><span>${n}</span><div>${dedos ? `<em>${ks.length > 1 ? M.toque[ks[0]!].replace(/.$/, FLECHA[ks[0]!]! + FLECHA[ks[1]!]!) : M.toque[ks[0]!]}</em>` : ks.map(kb).join('') + boton(pal ? `${M.palanca} ${pal}` : s.pad[ks[0]!][0]!)}</div></li>`;
    return `<ul class="ec-tira">${de(M.girar, ['left', 'right'], '←→')}${de(M.acelerar, ['up', 'down'], '↑↓')}${de(A.jump, ['jump'])}${de(A.turbo, ['turbo'])}${de(A.warp, ['warp'])}${de(A.pause, ['pause'])}</ul>`;
  }

  private showHowto(tab = 0): void {
    const s = this.open('howto');
    const h = L.howto, card = (n: number, [title, body]: [string, string], extra = '') => `<article><em>${n}</em><h2>${title}</h2><div class="d"></div><p>${body}${extra}</p></article>`;
    const tarjetas = [[h.bounce, h.diagonal, h.jump], [h.crest, h.drift, h.fuel], [h.attacks, h.shield, h.harvester], [h.scrap, h.gates, h.workshop]][tab]!, turbo = h.turbo(nombreAccion(this.store.settings, 'turbo'), T.vTurbo * 6);
    s.innerHTML = `<header class="ec-head"><button class="ec-back">${L.menu.back}</button><h1>${L.menu.howto}</h1><div class="ec-tabs" role="tablist">${h.tabs.map((t, i) => `<button role="tab" class="${i === tab ? 'cur' : ''}" aria-selected="${i === tab}">${t}</button>`).join('')}</div></header>
      ${tab ? '' : this.tira()}<div class="ec-cards">${tarjetas.map((c, i) => card(tab * 3 + i + 1, c, c === h.fuel ? ' ' + turbo : '')).join('')}</div><ul class="ec-more">${h.lists[tab]!.map(([c, t, b]) => `<li>${ICONO[c] ? `<i class="dib ${c}">${ICONO[c]}</i>` : `<i class="${c}"></i>`}<div><h3>${t}</h3><p>${b}</p></div></li>`).join('')}</ul>${this.legend('', L.legend.back, pestana())}`;
    this.onBack = () => this.showTitle();
    const back = this.q('.ec-back'); this.item(back, { ok: () => this.showTitle(), sound: 'back' });
    const tabs = [...s.querySelectorAll<HTMLElement>('.ec-tabs button')], va = (i: number) => { if (i !== tab) this.showHowto(i); };
    tabs.forEach((b, i) => this.item(b, { ok: () => va(i), focus: () => va(i) }));
    this.grid = [[back], tabs]; this.wantC = tab; this.onTab = d => { this.cb.sound('move'); va((tab + d + tabs.length) % tabs.length); };
    const hosts = s.querySelectorAll<HTMLElement>('.d');
    this.diagrams = [[reboundDiagram, diagonalDiagram, jumpDiagram], [crestDiagram, driftDiagram, fuelDiagram], [attackDiagram, shieldDiagram, harvesterDiagram], [scrapDiagram, gateDiagram, workshopDiagram]][tab]!.map((f, i) => f(hosts[i]!));
    this.diagramT0 = performance.now();
    this.diagrams.forEach(d => d.draw(d.still));
    this.focus(1, tab, false);
  }

  showPause(): void {
    const s = this.open('pause'), lv = this.current;
    s.innerHTML = `<div class="ec-side">${lv ? `<div class="meta"><span>${L.levels.world(numeroDe(lv.world))}</span><span>${esc(levelName(lv.id, lv.name))}</span></div>` : ''}<h1 class="ec-huge">${L.pause.title}</h1><nav class="ec-menu"></nav><p class="ec-f8" style="margin:14px 0 0;font-size:13px;opacity:.55">${L.diario.linea}</p></div>${this.legend(L.legend.choose, L.legend.resume)}`;
    const resume = () => { this.hideAll(); this.cb.resume(); };
    this.onBack = resume;
    this.menu(this.q('.ec-menu'), [
      [L.legend.resume, '', resume],
      ...(medio.de === 'tactil' ? [] : [[L.pause.photo, '', () => this.cb.photo()] as [string, string, () => void]]),
      ...(this.enHuida ? [] : [[L.pause.restart, nombreAccion(this.store.settings, 'restart'), () => this.restart()] as [string, string, () => void]]),
      [L.menu.settings, '', () => this.showSettings('pause')],
      [this.enHuida ? L.run.abandonar : L.pause.quit, '', () => this.quit()],
    ]);
    this.focus(0, 0, false);
  }

  showResult(r: RunResult): void {
    const s = this.open('result'), lv = this.nivel(r.levelIndex), next = siguiente(r.levelIndex);
    if (lv) { this.current = lv; this.setWorld(lv.world); }
    this.lockUntil = performance.now() + 600; // que un salto apurado no pulse ningún botón
    const names = [L.medals.gold, L.medals.silver, L.medals.bronze], R = L.result;
    const MM = L.modos, sello = r.modo === 1 ? 'rush' : r.modo === 2 ? 'tres' : null, fila = (k: 'rush' | 'tres' | 'alas', got: boolean) => `<li class="${got ? 'got' : ''}${got && k === sello ? ' top' : ''}">${pieza(k)}<span>${MM.parte[k]}</span><small>${MM.como[k]}</small></li>`;
    const cuts = (sello ? fila(sello, !r.assisted) : '') + fila('alas', r.limpia) + (sello ? '' : r.medals.map((t, i) => {
      const got = !r.assisted && r.time <= t;
      return `<li class="${got ? 'got' : ''}${!r.assisted && r.medal === 3 - i ? ' top' : ''}">${medal(got ? 3 - i : 0)}<span>${names[i]}</span><b>${clock(t)}</b></li>`;
    }).join(''));
    const d = r.prevBest !== undefined ? r.time - r.prevBest : null;
    const stat = (label: string, value: string, goal: string, got?: boolean) =>
      `<div class="stat${got ? ' got' : ''}"><dt>${label}</dt><dd>${value}</dd><small>${got === undefined ? '' : got ? '◆ ' : '◇ '}${goal}</small></div>`;
    const K = this.cuenta, hay = lv?.atajos ?? 0, van = K.atajos.size;
    s.innerHTML = `<div class="ec-rep"><i></i>${L.replay}</div><div class="ec-side ec-result">
      <div class="meta">${lv ? `<span>${L.levels.world(numeroDe(lv.world))}</span><span>${esc(levelName(lv.id, lv.name))}</span>` : ''}<span>${sello ? MM.nombre[r.modo] : R.finish}</span></div>
      <div class="marca"><div class="time">${clock(r.time)}</div>${chapa(r.chapa, 'grande', r.chapaAntes)}</div>
      <div class="tags">${r.record ? `<b class="rec">${R.record}</b>` : ''}${d !== null ? `<span class="${d <= 0 ? 'bien' : 'mal'}">${R.versus(`<b>${delta(d)}</b>`)}</span>` : ''}${r.assisted ? `<b class="ec-tag">${R.assisted}</b>` : ''}${r.regala ? `<b class="abre">${pieza('tres')}${MM.regala(MM.nombre[2]!)}</b>` : r.abre ? `<b class="abre">${pieza(r.abre === 1 ? 'rush' : 'tres')}${MM.nuevo(MM.nombre[r.abre]!)}</b>` : ''}</div>
      ${r.reto?.html ?? ''}<ul class="cuts">${cuts}</ul>${avisoPiezas(r.piezas ?? [])}${K.cerca === undefined ? '' : this.caza(Math.max(1, Math.round(K.cerca)))}
      <dl class="stats">${stat(R.tank, String(Math.round(r.fuel)), R.tankGoal, r.fuel >= 25)}${stat(R.chain, '×' + r.chain, R.chainGoal, r.chain >= 3)}${stat(R.shield, L.pct(Math.round(r.shield)), R.shieldGoal, r.shield >= T.shield)}${stat(R.caidas, String(r.caidas), R.caidasMeta, r.caidas === 0)}${stat(R.derribos, String(K.derribos), R.derribosDe)}${hay ? stat(R.atajos, L.levels.deAtajos(van, hay), van >= hay ? R.atajosTodos : R.atajosFaltan(hay - van), van >= hay) : ''}</dl>
      <nav class="ec-menu row"></nav>${r.reto?.boton ? '<p class="rt-copia" role="status"></p>' : ''}</div>${this.legend(L.legend.choose, L.legend.levels)}`;
    const list: [string, string, () => void][] = [[R.again, '', () => this.restart()], [L.menu.levels, '', () => this.quit()]];
    if (r.reto?.boton) list.splice(r.reto.html ? 0 : 1, 0, r.reto.boton);
    const sube = r.abre ?? (r.reto?.html ? undefined : r.modo === 0 && !r.chapa.rush ? 1 : r.modo === 1 && !r.chapa.tres ? 2 : undefined); if (sube && lv && modoPara(this.store, lv.id, sube) === sube) list.unshift([MM.juega(MM.nombre[sube]!), '', () => this.play(r.levelIndex, sube)]); // el escalón que le falta a este mapa
    if (next && abierto(this.store, next.id)) list.unshift([R.next, '', () => this.play(next.n, modoPara(this.store, next.id, r.modo))]);
    this.onBack = () => this.quit();
    this.menu(this.q('.ec-menu'), list, true);
    if (r.foto) { const b = revela(this.q('.ec-result'), r.foto, lv ? levelName(lv.id, lv.name) : '', lv?.id ?? ''); this.item(b.boton, { ok: b.guarda }); this.grid[0]!.push(b.boton); }
    this.focus(0, 0, false);
  }

  /** Lo cerca que ha estado la Cosechadora, a escala: la fauce a un lado, la nave al otro y los metros en medio. */
  private caza(d: number): string {
    const R = L.result, x = 126 + Math.min(120, d) * 1.6, m = Math.max(140, (114 + x) / 2); let hitos = ''; for (let q = 118; q < 396; q += 16) hitos += `M${q} 80l-4 5`;
    return `<div class="caza${d < 28 ? ' ya' : ''}"><svg viewBox="0 0 400 88" aria-hidden="true"><path class="p" d="M100 80H400"/><path class="h" d="${hitos}"/><g transform="translate(92 62) scale(.53)"><g class="coz va">${COSECHADORA}</g></g><g class="coz" transform="translate(${x + 20} 71)">${NAVE_LADO}</g><path class="c" d="M114 44V52M114 48H${x}M${x} 44V52"/><text x="${m}" y="37" text-anchor="middle">${d} m</text></svg><p><b>${R.caza(d)}</b>: ${R.maquina(d)}</p></div>`;
  }

  showError(title: string, body: string): void {
    const s = this.open('error');
    s.innerHTML = `<div class="ec-side ec-error"><div class="meta"><span>${L.title}</span></div><h1>${esc(title)}</h1><p>${esc(body)}</p><nav class="ec-menu"></nav></div>`;
    this.menu(this.q('.ec-menu'), [[L.error.retry, '', () => location.reload()]]);
    this.focus(0, 0, false);
  }

  hideAll(): void {
    this.screen = null; this.capture = null;
    this.layer.replaceChildren(); this.layer.className = 'ec-layer';
    this.items.clear(); this.grid = []; this.diagrams = [];
    this.el.classList.remove('menu');
    cancelAnimationFrame(this.raf); this.raf = 0;
  }

  // ───────────── HUD ─────────────

  private buildHud(): void {
    const root = div('ec-hud', `<canvas class="vignette" width="256" height="144"></canvas><canvas class="rush" width="1280" height="720"></canvas><div class="fps"></div><div class="ruta" aria-hidden="true"><i class="hecho"></i><div class="puntos"></div><b class="yo"></b><span></span></div><div class="caidos" hidden></div><div class="jefe" hidden><small></small><strong></strong><i><b></b></i></div><div class="duelo" hidden><strong></strong><div>${'<i></i>'.repeat(8)}</div><em></em></div><div class="prisa" role="status"></div><div class="control" role="status"></div><i class="golpe izq"></i><i class="golpe der"></i><div class="sinesc" role="status"></div>`, this.el);
    const g = (c: string) => root.querySelector<HTMLElement>('.' + c)!;
    pintar(root.querySelector('.vignette')!, root.querySelector('.rush')!);
    this.hud = { root, fps: g('fps'), vignette: g('vignette'), ruta: g('ruta'), hecho: g('hecho'), puntos: g('puntos'), yo: g('yo'), lejos: g('ruta').lastElementChild as HTMLElement, prisa: g('prisa'), control: g('control'), caidos: g('caidos'), golpes: [g('golpe.izq'), g('golpe.der')], sinesc: g('sinesc'), jefe: g('jefe'), duelo: g('duelo'), cab: new Cockpit(root) };
    root.hidden = true;
    this.introEl = div('ec-intro', '', this.el);
    this.deathEl = div('ec-death', '', this.el);
    this.toasts = div('ec-toasts', '', this.el);
    this.toasts.setAttribute('role', 'status');
    this.relabel(); this.tablero = new Tablero(root);
    this.salida = new Salida(root, () => [nombreAccion(this.store.settings, 'up'), medio.de === 'tactil' ? '' : nombreAccion(this.store.settings, 'turbo')]);
  }
  /** El cartel de la salida y la barra del turbo. */ salida!: Salida;
  private tablero!: Tablero;
  /** Caídas de la vuelta en un mapa suelto. Con `golpe`, acaba de haber una. */ caidas(n: number, golpe = false, quedan?: number): void { this.tablero.pon(n, golpe, quedan); }

  /** Tramos que exigen velocidad: el aviso sale bajo la brújula y se pone verde al alcanzarla. */
  private sprints: { s0: number; e: number; s1: number; v: number }[] = [];
  setSprints(q: { s0: number; e: number; s1: number; v: number }[]): void { this.sprints = q; }
  private relabel(): void {
    this.hud.cab.relabel();
    this.hudCache = {};
  }

  private put(key: string, value: string, apply: (v: string) => void): void {
    if (this.hudCache[key] !== value) { this.hudCache[key] = value; apply(value); }
  }

  setHud(h: HudState): void {
    const u = this.hud, p = Math.min(1, Math.max(0, h.progress)), gd = h.ghostDelta, len = this.current?.length ?? 0;
    u.cab.set({ ...h, temblor: this.store.settings.shake, tank: T.tank, progress: p, delta: gd, ghost: gd === undefined || !len ? undefined : Math.min(1, Math.max(0, p + gd * h.speed / len)) }, h.dt);
    u.yo.style.transform = `translateX(${(p * 100).toFixed(2)}cqw)`; u.hecho.style.transform = `scaleX(${p.toFixed(4)})`;
    { const i = u.cab.marks.findIndex((m, k) => k >= u.cab.got && m > p); this.put('lejos', i < 0 ? L.hud.toEnd(Math.round((1 - p) * len / 10) * 10) : L.hud.toGate(i + 1, Math.round((u.cab.marks[i]! - p) * len / 10) * 10), v => { u.lejos.textContent = v; }); }
    { const s = p * len, q = this.sprints.find((z) => s > z.s0 - 130 && s < z.e), ok = !!q && h.speed >= q.v - 4; this.put('prisa', !q ? '' : ok ? 'si' + (s > q.e - q.v * 0.42) : 'no' + q.v, (v) => { const e = u.prisa; e.className = 'prisa' + (v ? (ok ? ' si' : ' no') : ''); if (q) e.textContent = ok ? (s > q.e - q.v * 0.42 ? L.hud.fastOk : `${Math.round(q.v * 6)} KM/H ✓`) : (q.v > 105 ? L.hud.needTurbo : L.hud.faster)(Math.round(q.v * 6)); }); }
    this.put('fps', this.store.settings.showFps ? `${Math.round(h.fps)} fps` : '', v => { u.fps.textContent = v; });
    this.put('sinesc', h.shield <= 0 ? L.hud.noShield : '', v => { u.sinesc.textContent = v; u.sinesc.classList.toggle('si', !!v); });
    this.salida.bebe(h.turbo, h.fuel);
    this.put('turbo', h.turbo ? '1' : '', v => { u.root.classList.toggle('turbo', v === '1'); });
    this.put('low', h.fuel <= 0 ? '1' : h.fuel < 25 ? (Math.ceil((25 - h.fuel) / 25 * 10) / 10).toString() : '0', v => { u.vignette.style.opacity = v; });
  }

  /** Puntos de control del nivel (0 a 1) y cuántos se han activado ya. */
  marks(at: number[], got: number): void { const u = this.hud; u.cab.marks = at; u.cab.got = got; u.puntos.innerHTML = at.map((m, i) => `<i class="${i < got ? 'si' : ''}${i === got - 1 ? ' ya' : ''}" style="left:${(m * 100).toFixed(2)}%">${i + 1}</i>`).join(''); }
  /** Cartel grande al cruzar un arco. */
  checkpoint(n: number, of: number, time: number, dif?: number): void {
    const e = this.hud.control; e.innerHTML = `<em></em><div><small>${L.hud.gate}</small><strong>${n}<sub>/${of}</sub></strong></div><p>${L.hud.saved} <b>${clock(time)}</b>${dif === undefined ? '' : `<u class="${dif <= 0 ? 'bien' : 'mal'}">${delta(dif)}</u>`}</p>`; this.flash(e, 2600);
  }

  /** Saqueadores derribados en esta vuelta. */
  wrecks(n: number, como: '' | 'muro' | 'vacio' | 'carambola' | 'choque' | 'cola' = ''): void { this.cuenta.derribos = n; const e = this.hud.caidos; e.hidden = !n; e.textContent = L.hud.wrecks(n) + (como && ' · ' + L.hud.fin[como]); if (n) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } }

  /** El duelo: nombre, un trozo por vida que le queda y, en tres palabras, qué toca hacer. Se enciende con cada golpe y se encoge cuando no pasa nada. */
  private duK = -1; duelo(name: string | null, k = 0, fase = 1, trampa = 0): void { const e = this.hud.duelo; if (name === null) { e.hidden = true; this.duK = -1; return; } const T = e.children[1]!, f = Math.max(1, fase); if (e.hidden) { e.hidden = false; e.children[0]!.textContent = name; if (f === 1) this.pista('nucleos'); } for (let i = 0; i < T.children.length; i++) T.children[i]!.className = i < k ? '' : i < this.duK ? 'salta' : 'roto'; e.dataset.f = String(k === 0 || f === 5 ? 3 : f); e.children[2]!.textContent = k === 0 || f === 5 ? L.duelo.cae : f === 2 ? L.duelo.tira(L.duelo.trampas[trampa] ?? '') : f === 1 ? L.duelo.coge : f === 3 ? L.duelo.remata : L.duelo.sigue(k); if (k < this.duK || this.duK < 0 || (f === 4 && !e.classList.contains('sigue'))) { e.classList.remove('dado'); void e.offsetWidth; e.classList.add('dado'); } e.classList.toggle('sigue', f === 4); this.duK = k; }
  /** Vida del Caudillo: nombre y barra que se va rompiendo. */
  boss(name: string | null, k: number, n = 0): void { const e = this.hud.jefe; if (name === null) { e.hidden = true; return; } e.classList.toggle('trozos', n > 0); if (n) e.style.setProperty('--n', String(n)); if (e.hidden) { e.hidden = false; e.children[0]!.textContent = L.hud.boss; e.children[1]!.textContent = name; } (e.querySelector('b') as HTMLElement).style.transform = `scaleX(${Math.min(1, k).toFixed(3)})`; e.classList.toggle('roto', k < 0.33); }

  /** Hueco del monitor trasero, o nada si no cabe o la cabina está oculta. */
  private foto: HTMLElement | null = null;
  /** Rótulo del modo foto; el resto de la interfaz desaparece. */
  photo(on: boolean): void { this.foto?.remove(); this.foto = null; if (!on) return; this.hideAll(); this.foto = div('ec-foto', L.photo.map(([k, t], i, l) => `<span><kbd>${k}</kbd>${i > l.length - 3 ? `<kbd class="pad">${i === l.length - 1 ? 'B' : 'A'}</kbd>` : ''}${t}</span>`).join(''), this.el); }
  /** Al cargar un nivel: tiñe el panel con su cielo, su sol y el color de sus explosiones. */ cabina(look: WorldLook, w: number, fuego: readonly number[]): void { this.luzMundo = [look, SIGNALS[w] ?? SIGNALS[0]!, fuego]; this.hud.cab.mundo?.(...this.luzMundo); }
  private luzMundo?: [WorldLook, string, readonly number[]];
  mirror() { this.tablero.coloca(this.hud.cab.mirror); return this.hud.root.hidden || this.screen ? null : this.hud.cab.mirror; }
  /** Raíz del marcador, para lo que añade La Huida. */ get marco(): HTMLElement { return this.hud.root; }
  /** Lo que el ensayo de `intro` debe pintar también. */ ensayo = '';
  hudVisible(v: boolean): void { this.hud.root.hidden = !v; if (!v) this.introEl.classList.remove('show'); }

  /** Destello añil en el borde por el que llega el golpe (los dos si es de frente); rojo si ya no quedaba escudo. */
  golpe(lado: number, seco: boolean): void { this.hud.golpes.forEach((e, i) => { if (lado && (lado < 0) !== !i) return; e.classList.toggle('seco', seco); e.getAnimations().forEach((a) => a.cancel()); e.animate({ opacity: [0, 1, 0.55, 0] }, { duration: 420, easing: 'ease-out' }); }); }

  toast(text: string, kind: 'info' | 'good' | 'warn'): void {
    const t = div('ec-toast ' + kind, '', this.toasts); t.textContent = text;
    while (this.toasts.children.length > 3) this.toasts.firstElementChild!.remove();
    setTimeout(() => t.remove(), 2600);
  }

  /** Consejo de manejo en su sitio: donde va el título, una idea y en grande. */
  pista(k: string): void { if (this.hud.root.hidden) return; /* en el menú, el mundo de fondo también monta su duelo */ this.introEl.innerHTML = `<p class="gran">${esc(L.avisos[k] ?? '')}</p>`; this.flash(this.introEl, 5000); }

  intro(info: LevelInfo, tramo = ''): void {
    this.current = info; this.setWorld(info.world);
    const u = this.hud;
    u.cab.death = undefined; this.hudCache = {};
    this.introEl.innerHTML = `<div class="meta"><span>${L.levels.world(numeroDe(info.world))}</span><span>${L.worlds[info.world] ?? ''}</span>${tramo ? `<span>${tramo}</span>` : ''}</div><h2>${esc(levelName(info.id, info.name))}</h2>${info.aviso ? `<p class="gran">${esc(L.avisos[info.aviso] ?? '')}</p>` : `<p>${esc(levelHint(info.id, info.hint))}</p>`}`;
    this.flash(this.introEl, 5000); if (!this.girado && medio.de === 'tactil' && innerHeight > innerWidth) { this.girado = true; this.toast(L.mando.gira, 'good'); }
    // con la pantalla aún en negro se pintan una vez las capas que luego aparecen de golpe: si no, el navegador compila sus degradados en plena carrera (330 ms parado)
    const e = div('ec-hud ensayo', `<div class="caidos pop">1</div><div class="jefe trozos" style="--n:6"><small>A</small><strong>A</strong><i><b></b></i></div><div class="duelo dado" data-f="3"><strong>A</strong><div><i></i><i class="salta"></i><i class="roto"></i></div><em>¡A!</em></div><div class="duelo" data-f="1" style="top:30%"><strong>A</strong><div><i></i></div><em>A</em></div><div class="prisa si">0</div><i class="golpe izq"></i><i class="golpe der"></i><i class="golpe der seco"></i><div class="sinesc si">${L.hud.noShield}</div><div class="control show"><em></em><div><small>A</small><strong>1<sub>/2</sub></strong></div><p>A <b>0</b><u class="bien">−0</u><u class="mal">+0</u></p></div><div class="ec-death" style="opacity:1"><b>A</b><div class="line"><i></i></div><span>0</span></div><div class="ec-toasts"><div class="ec-toast good">A</div><div class="ec-toast warn">A</div></div>${ENSAYO_CAIDAS}${ensayoSalida()}${this.ensayo}`, this.el);
    e.setAttribute('aria-hidden', 'true'); u.root.classList.add('previa'); setTimeout(() => { u.root.classList.remove('previa'); e.remove(); }, 800);
  }

  death(kind: 'choque' | 'caida' | 'vacio' | 'cazado', progress: number, nota = ''): void {
    const p = Math.min(1, Math.max(0, progress));
    this.deathEl.innerHTML = `<b>${L.death[kind]}</b><div class="line"><i style="left:${p * 100}%"></i></div><span>${L.pct(Math.round(p * 100))}</span>${nota ? `<span class="nota">${nota}</span>` : ''}`; this.deathEl.classList.toggle('larga', !!nota);
    this.hud.cab.death = p;
    this.flash(this.deathEl, nota ? 1500 : 460);
  }

  private flash(e: HTMLElement, ms: number): void {
    clearTimeout(this.timers.get(e));
    e.classList.remove('show'); void e.offsetWidth; e.classList.add('show');
    this.timers.set(e, window.setTimeout(() => e.classList.remove('show'), ms));
  }

  // ───────────── navegación ─────────────

  private open(name: Screen): HTMLElement {
    this.guarda();
    const same = this.screen === name;
    this.screen = name; this.capture = null; this.items.clear(); this.grid = []; this.diagrams = [];
    this.onBack = this.onTab = this.tecla = this.mueve = null; this.r = this.c = this.wantC = 0; this.lockUntil = 0;
    this.shownAt = performance.now();
    this.layer.replaceChildren(); this.layer.className = `ec-layer ${name}`;
    this.el.classList.add('menu'); this.introEl.classList.remove('show'); this.deathEl.classList.remove('show');
    this.padPrev = this.readPad(); // lo que ya estaba pulsado no cuenta
    if (!this.raf) this.raf = requestAnimationFrame(t => this.tick(t));
    return div('ec-screen' + (same ? ' same' : ''), '', this.layer);
  }

  private q(sel: string): HTMLElement { return this.layer.querySelector<HTMLElement>(sel)!; }

  legend(ok: string, back: string, extra = ''): string {
    return `<footer class="ec-legend">${ok ? `<span><kbd>${L.keys.Enter}</kbd>${boton(0)}${ok}</span>` : ''}${back ? `<span><kbd>Esc</kbd>${boton(1)}${back}</span>` : ''}${extra ? `<span>${extra}</span>` : ''}</footer>`;
  }

  private menu(nav: HTMLElement, list: [string, string, () => void][], row = false): void {
    const els = list.map(([label, sub, ok]) => {
      const b = document.createElement('button');
      b.innerHTML = `<span>${label}</span>${sub ? `<small>${esc(sub)}</small>` : ''}`;
      nav.appendChild(b); this.item(b, { ok }); return b;
    });
    this.grid = row ? [els] : els.map(e => [e]);
  }

  private item(e: HTMLElement, it: Item, paso = true): void {
    this.items.set(e, it);
    if (paso) e.addEventListener('pointermove', () => { if (!e.classList.contains('on') && !this.capture && !e.closest('.ec-tabs')) this.focusEl(e); });
    e.addEventListener('click', ev => { if ((ev.target as HTMLElement).tagName === 'INPUT') return; if (this.sueltaTecla()) return; this.focusEl(e, false); this.activate(); });
  }

  private focusEl(e: HTMLElement, sound = true): void {
    for (let r = 0; r < this.grid.length; r++) {
      const c = this.grid[r].indexOf(e);
      if (c >= 0) { if (this.grid[r].length > 1) this.wantC = c; this.focus(r, c, sound); return; }
    }
  }

  private focus(r: number, c: number, sound = true): void {
    const row = this.grid[r]; if (!row) return;
    c = Math.min(c, row.length - 1);
    const e = row[c];
    this.r = r; this.c = c;
    if (e.classList.contains('on')) return;
    for (const other of this.items.keys()) other.classList.remove('on');
    e.classList.add('on'); e.focus({ preventScroll: true });
    if (sound) this.cb.sound('move');
    this.items.get(e)?.focus?.();
  }

  private activate(): void {
    if (performance.now() < this.lockUntil) return;
    const e = this.grid[this.r]?.[this.c], it = e && this.items.get(e);
    if (!it?.ok) return;
    if (it.sound !== null) this.cb.sound(it.sound ?? 'ok');
    it.ok();
  }

  private act(a: Act): void {
    if (!this.screen || this.screen === 'loading' || this.sueltaTecla()) return;
    if (a === 'ok') this.activate();
    else if (a === 'back') { if (this.onBack && performance.now() >= this.lockUntil) { this.cb.sound('back'); this.onBack(); } }
    else if (a === 'start') { if (this.screen === 'pause') this.act('back'); else this.act('ok'); }
    else if (a === 'prevTab' || a === 'nextTab') this.onTab?.(a === 'nextTab' ? 1 : -1);
    else if (this.mueve) this.mueve(a, this.r);
    else if (a === 'up' || a === 'down') {
      const r = this.r + (a === 'up' ? -1 : 1);
      const caja = this.layer.firstElementChild, ayuda = this.screen === 'howto';
      if (ayuda && a === 'up' && caja && caja.scrollTop > 0) caja.scrollBy({ top: -120 });
      else if (this.grid[r]) this.focus(r, this.screen !== 'settings' ? this.wantC : r === 1 ? this.tab : this.r < 2 ? 0 : this.c); else if (ayuda || this.grid.length === 1) caja?.scrollBy({ top: a === 'up' ? -120 : 120 });
    } else {
      const d = a === 'left' ? -1 : 1, e = this.grid[this.r]?.[this.c], it = e && this.items.get(e);
      if (it?.adjust) { this.cb.sound('move'); it.adjust(d); }
      else if (this.grid[this.r]?.[this.c + d]) { this.wantC = this.c + d; this.focus(this.r, this.c + d); }
      else if (this.screen === 'howto') this.layer.firstElementChild?.scrollBy({ left: d * 200 });
    }
  }

  private gesture(): void { if (!this.gestured) { this.gestured = true; this.cb.firstGesture(); } }

  private onKey(e: KeyboardEvent): void {
    this.gesture();
    // la misma pulsación que abrió la pantalla (p. ej. Esc para pausar) no la maneja
    if (!this.screen || e.timeStamp <= this.shownAt || e.ctrlKey || e.metaKey || /^F\d/.test(e.code)) return;
    if (this.capture) {
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat && (!this.capture.pad || e.code === 'Escape')) this.bind(this.capture.k, e.code);
      return;
    }
    const k = e.code, keys = this.store.settings.keys;
    const a: Act | null = k === 'ArrowUp' || k === 'KeyW' ? 'up' : k === 'ArrowDown' || k === 'KeyS' ? 'down'
      : k === 'ArrowLeft' || k === 'KeyA' ? 'left' : k === 'ArrowRight' || k === 'KeyD' ? 'right'
      : k === 'Enter' || k === 'NumpadEnter' || k === 'Space' ? 'ok' : k === 'Escape' || k === 'Backspace' ? 'back'
      : k === 'KeyQ' || k === 'PageUp' ? 'prevTab' : k === 'KeyE' || k === 'PageDown' ? 'nextTab' : null;
    if (this.tecla?.(k)) { e.preventDefault(); e.stopPropagation(); return; }
    if (!this.enHuida && (this.screen === 'pause' || this.screen === 'result') && keys.restart.includes(k)) {
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat && performance.now() >= this.lockUntil) this.restart();
    } else if (this.screen === 'pause' && keys.pause.includes(k)) {
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) this.act('back');
    } else if (a) {
      e.preventDefault(); e.stopPropagation();
      if (e.repeat && (a === 'ok' || a === 'back')) return;
      this.act(a);
    } else if (k === 'Tab') e.preventDefault();
  }

  /** Un clic o el mando mientras se espera una tecla lo cancelan, como Esc. */
  private sueltaTecla(): boolean { const k = this.capture; if (k) this.bind(k.k, 'Escape'); return !!k; }

  private bind(action: keyof Settings['keys'], code: string): void {
    const keys = this.store.settings.keys, col = +!!this.capture?.pad;
    this.capture = null;
    if (code !== 'Escape') {
      const old = keys[action].filter(c => c !== 'Escape');
      for (const other of ACTIONS) {
        if (other === action || !keys[other].includes(code)) continue;
        keys[other] = keys[other].filter(c => c !== code);
        if (!keys[other].length) keys[other] = old.slice(0, 1);
      }
      keys[action] = action === 'pause' ? ['Escape', code] : [code];
      this.commit(); this.cb.sound('ok');
    } else this.cb.sound('back');
    this.showSettings(this.from, 4, 2 + ACTIONS.indexOf(action), col);
  }

  /** Un botón del mando para una acción: si era de otra, esa se queda con el que suelta esta. */
  private ataBoton(k: Accion, n: number): void {
    const P = this.store.settings.pad, viejo = P[k]; this.capture = null;
    for (const o of ACTIONS) if (o !== k && P[o].includes(n)) { P[o] = P[o].filter(b => b !== n); if (!P[o].length) P[o] = viejo.slice(0, 1); }
    P[k] = [n]; this.commit(); this.cb.sound('ok'); this.showSettings(this.from, 4, 2 + ACTIONS.indexOf(k), 1);
  }

  private readPad(): Set<Act> {
    const out = new Set<Act>();
    for (const p of navigator.getGamepads?.() ?? []) {
      if (!p) continue;
      const map: [number, Act][] = [[0, 'ok'], [1, 'back'], [4, 'prevTab'], [5, 'nextTab'], [6, 'prevTab'], [7, 'nextTab'], [9, 'start'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']];
      for (const [i, a] of map) if (p.buttons[i]?.pressed) out.add(a);
      const [x = 0, y = 0] = p.axes;
      if (x < -0.55) out.add('left'); if (x > 0.55) out.add('right');
      if (y < -0.55) out.add('up'); if (y > 0.55) out.add('down');
    }
    return out;
  }

  private tick(now: number): void {
    this.raf = 0;
    if (!this.screen) return;
    if (this.capture?.pad) { // se espera un botón: primero hay que soltar el que abrió la espera
      const b = apretados(), c = this.capture; if (!b.length) c.libre = true; else if (c.libre) this.ataBoton(c.k, b[0]!);
      this.padPrev = this.readPad(); if (!this.raf) this.raf = requestAnimationFrame(t => this.tick(t)); return;
    }
    const pad = this.readPad(), prev = this.padPrev; if (pad.size) medio.usa('mando');
    this.padPrev = pad;
    for (const a of pad) {
      const fresh = !prev.has(a), dir = a === 'up' || a === 'down' || a === 'left' || a === 'right';
      if (!fresh && !(dir && now >= this.padRepeat)) continue;
      this.padRepeat = now + (fresh ? 360 : 120);
      this.gesture(); this.act(a);
      if (this.padPrev !== pad) break; // cambió la pantalla
    }
    if (this.diagrams.length && !this.reduced.matches) for (const d of this.diagrams) d.draw(Math.max(0, now - this.diagramT0) / 1000);
    if (this.screen && !this.raf) this.raf = requestAnimationFrame(t => this.tick(t));
  }

  // ───────────── varios ─────────────

  private nivel(n: number): LevelInfo | undefined { return this.levels.find(l => l.index === n); }
  /** El mapa por el que se va: el primero abierto y acabado de construir que aún no se ha corrido o, si no queda ninguno, el último abierto. */
  sigue(): number { const a = this.levels.filter(l => this.store.abiertos.includes(l.id)), b = a.filter(l => !enObras(l.id)); return (b.find(l => !this.store.best[l.id]) ?? b.at(-1) ?? a.at(-1) ?? this.levels[0]!).index; }
  private setWorld(w: number): void { this.el.style.setProperty('--sig', SIGNALS[w] ?? SIGNALS[0]); this.hud?.cab.theme(SIGNALS[w] ?? SIGNALS[0]!); }
  private applyFlags(): void { this.el.classList.toggle('cb', this.store.settings.colorblind); this.panel(); }
  /** Panel completo o compacto, según el ajuste: el que entra hereda lo que sabía el otro. */
  private panel(): void { const u = this.hud, S = this.store.settings, M = (esMovil() ? S.panelMovil : S.panel) ? PanelMini : Cockpit, a = u.cab; if (a instanceof M) return; const n: Panel = new M(u.root); n.marks = a.marks; n.got = a.got; n.death = a.death; a.el.replaceWith(n.el); u.cab = n; n.theme(this.el.style.getPropertyValue('--sig') || SIGNALS[0]!); if (this.luzMundo) n.mundo?.(...this.luzMundo); }
  private commit(): void {
    const changed = this.store.settings.lang !== getLang();
    if (changed) { setLang(this.store.settings.lang); this.relabel(); }
    saveStore(this.store); this.applyFlags(); this.cb.settings(this.store.settings);
    if (changed && this.screen === 'settings') this.showSettings(this.from, 0, 2);
  }
  private deny(e: HTMLElement): void { e.classList.remove('deny'); void e.offsetWidth; e.classList.add('deny'); }
  private play(i: number, modo: Modo = 0): void { const lv = this.nivel(i); if (!lv) return; this.current = lv; this.hideAll(); this.cb.play(i, modo); }
  private restart(): void { this.hideAll(); this.cb.restart(); }
  private quit(): void { if (!this.enHuida) this.showLevelSelect(this.current?.world); this.cb.quit(); }
}
