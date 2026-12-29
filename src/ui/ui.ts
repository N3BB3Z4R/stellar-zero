/** Interfaz DOM de Stellar Zero: menús, resultados y HUD mínimo. */
import './ui.css';
import { ATAJO, COSECHADORA, LOCK, medal, NAVE_LADO, wordmark } from './art.ts';
import { Cuenta, falta, merecida } from './cuenta.ts';
import { diagonalDiagram, escapeDiagram, fuelDiagram, heightDiagram, reboundDiagram, shortcutDiagram } from './howto.ts';
import type { Diagram } from './howto.ts';
import { T } from '../sim/tuning.ts';
import { getLang, L, levelHint, levelName, setLang } from './i18n.ts';
import { defaultSettings, saveStore } from './store.ts';
import type { Settings, Store } from './store.ts';

export interface RunResult { levelIndex: number; time: number; fuel: number; chain: number; shield: number; medal: 0 | 1 | 2 | 3; medals: [number, number, number]; record: boolean; assisted: boolean; prevBest?: number; /** Las que esta medalla abre en La Huida. */ piezas?: ModId[] }
export interface UiCallbacks { photo(): void; play(levelIndex: number): void; resume(): void; restart(): void; quit(): void; settings(s: Settings): void; preview(levelIndex: number): void; /** Pantalla de entrada de La Huida. */ huida(): void; sound(k: 'move' | 'ok' | 'back'): void; firstGesture(): void }
/** `sections` (opcional): metros donde empieza cada tramo, para las marcas de la línea de progreso. */
export interface LevelInfo { index: number; world: number; id: string; name: string; hint: string; length: number; sections?: number[]; /** Tiempos de oro, plata y bronce. */ medals?: [number, number, number]; /** Cuántos atajos tiene. */ atajos?: number }
/** `ghostDelta`: segundos respecto al fantasma; positivo = vas por detrás. */
export interface HudState { speed: number; thr: number; fuel: number; shield: number; progress: number; chain: number; q: number; time: number; fps: number; turbo: boolean; ghostDelta?: number; g: number; vx: number; vy: number; air: boolean; dt: number; /** Luz del panel, de `luzCabina`. */ luz?: readonly number[] }

import { Cockpit } from './cabina.ts';
import type { WorldLook } from '../render/worlds.ts';
import { avisoPiezas, bandaHuida } from '../run/pantallas.ts';
import type { ModId } from '../run/mods.ts';

import { PanelMini } from './panelMini.ts';
import type { Panel } from './panelMini.ts';
import { SIGNALS } from './senales.ts';
const ACTIONS: (keyof Settings['keys'])[] = ['left', 'right', 'up', 'down', 'jump', 'turbo', 'warp', 'restart', 'pause'];
export const keyName = (c: string) => L.keys[c] ?? c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');

export function clock(s: number): string {
  const c = Math.max(0, Math.round(s * 100)), m = Math.floor(c / 6000);
  return `${m}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}${L.decimal}${String(c % 100).padStart(2, '0')}`;
}
const delta = (d: number) => `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2).replace('.', L.decimal)}`;
/** Lo que hay que hacer para la medalla siguiente: segundos de menos o, si la marca ya vale, el tiempo a batir. */
const objetivo = (q: { d: number; c: number }) => (q.d ? `${delta(-q.d)} s` : clock(q.c));
const ICONO: Record<string, string> = { saq: '<svg viewBox="-12 -10 24 19"><path d="M-11 3-10-2-5-3-3-8 1-6 5-7 6-3 11-1V3Z"/><circle cx="-6" cy="4" r="3.4"/><circle cx="6.5" cy="4" r="3.4"/></svg>', jefe: '<svg viewBox="0 0 40 34"><path d="M4 32 1 8 11 18 20 2 29 18 39 8 36 32Z"/></svg>', coz: `<svg viewBox="-92 -108 134 146">${COSECHADORA}</svg>`, ata: ATAJO };
export const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
function div(cls: string, html = '', parent?: Element): HTMLDivElement {
  const d = document.createElement('div'); d.className = cls; d.innerHTML = html; parent?.appendChild(d); return d;
}

type Screen = 'huida' | 'taller' | 'fin' | 'loading' | 'title' | 'levels' | 'settings' | 'howto' | 'pause' | 'result' | 'error';
interface Item { ok?: () => void; adjust?: (d: number) => void; focus?: () => void; sound?: 'ok' | 'back' | null }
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
  /** Teclas propias de una pantalla ajena (1, 2 y 3 en el taller). */ private tecla: ((code: string) => boolean) | null = null;
  /** Partida de La Huida en marcha: en la pausa no se puede reiniciar el mapa. */ enHuida = false;
  private from: 'title' | 'pause' = 'title';
  private tab = 0;
  private capture: keyof Settings['keys'] | null = null;
  private current: LevelInfo | null = null;
  private raf = 0;
  private padPrev = new Set<Act>();
  private padRepeat = 0;
  private gestured = false;
  private diagrams: Diagram[] = [];
  private diagramT0 = 0;
  private lastPreview = -1;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private hud!: { root: HTMLElement; fps: HTMLElement; vignette: HTMLElement; ruta: HTMLElement; hecho: HTMLElement; puntos: HTMLElement; yo: HTMLElement; lejos: HTMLElement; prisa: HTMLElement; control: HTMLElement; caidos: HTMLElement; jefe: HTMLElement; cab: Panel };
  private hudCache: Record<string, string> = {};
  private toasts!: HTMLDivElement;
  private introEl!: HTMLDivElement;
  private deathEl!: HTMLDivElement;
  private timers = new Map<HTMLElement, number>();
  /** Derribos, atajos y cercanía de la máquina en esta vuelta. La partida la rellena y los resultados la enseñan. */ cuenta = new Cuenta();
  private sucio = false;

  constructor(root: HTMLElement, store: Store, levels: LevelInfo[], cb: UiCallbacks) {
    this.store = store; this.levels = levels; this.cb = cb;
    setLang(store.settings.lang);
    this.el = div('ec', '', root);
    this.buildHud();
    this.layer = div('ec-layer', '', this.el);
    this.applyFlags();
    this.setWorld(this.levels[this.continueIndex()]?.world ?? 0);
    addEventListener('keydown', e => this.onKey(e), true);
    addEventListener('pointerdown', () => this.gesture(), true); addEventListener('pagehide', () => this.guarda());
  }

  get active(): boolean { return this.screen !== null; }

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

  showTitle(): void {
    const s = this.open('title'), i = this.continueIndex(), lv = this.levels[i];
    const played = Object.keys(this.store.best).length > 0 || this.store.unlocked > 1;
    this.setWorld(lv?.world ?? 0); this.cb.preview(i); // detrás, el nivel del primer botón
    s.innerHTML = `<div class="ec-title">${wordmark()}<nav class="ec-menu"></nav></div>${this.legend(L.legend.choose, '')}`;
    const nav = this.q('.ec-menu');
    this.menu(nav, [
      [played ? L.menu.resume : L.menu.start, lv ? `${lv.world + 1}·${lv.index % 3 + 1}  ${levelName(lv.id, lv.name)}` : '', () => this.play(i)],
      [L.run.title, this.recordHuida(), () => this.cb.huida()],
      [L.menu.levels, '', () => this.showLevelSelect()],
      [L.menu.settings, '', () => this.showSettings('title')],
      [L.menu.howto, '', () => this.showHowto()],
    ]);
    this.focus(0, 0, false);
  }

  showLevelSelect(world?: number): void {
    const s = this.open('levels');
    const cur = this.current, start = world === undefined ? this.continueIndex() : cur?.world === world ? cur.index : world * 3; // al volver de un nivel, en él: ya está montado
    s.innerHTML = `<header class="ec-head"><button class="ec-back">${L.menu.back}</button><h1>${L.menu.levels}</h1><span class="total"></span></header><button class="hu-banda">${bandaHuida(this.recordHuida())}</button>
      <section class="ec-detail"></section><div class="ec-strip"></div>${this.legend(L.legend.play, L.legend.back)}`;
    this.onBack = () => this.showTitle();
    const strip = this.q('.ec-strip'), rows: HTMLElement[][] = [[], [], []];
    const back = this.q('.ec-back');
    this.item(back, { ok: () => this.showTitle(), sound: 'back' });
    const banda = this.q('.hu-banda'); this.item(banda, { ok: () => this.cb.huida() });
    let got = 0, atajos = 0, hay = 0;
    SIGNALS.forEach((col, w) => {
      const name = L.worlds[w];
      const colEl = div('ec-world', `<div class="wh"><em>${w + 1}</em><span>${name}</span></div>`, strip);
      colEl.style.setProperty('--sig', col); colEl.dataset.w = String(w);
      for (let k = 0; k < 3; k++) {
        const i = w * 3 + k, lv = this.levels[i], open = !!lv && i < this.store.unlocked;
        const rec = lv ? this.store.best[lv.id] : undefined;
        if (rec && !rec.assisted && lv!.medals) { const m = merecida(rec.time, lv!.medals, rec.medal); if (m > rec.medal) { rec.medal = m; this.sucio = true; } } // una marca de antes que ya baja del corte de ahora se lleva su medalla; ninguna baja
        got += rec?.medal ?? 0;
        const b = document.createElement('button');
        b.className = 'ec-lv' + (open ? '' : ' locked');
        b.innerHTML = `<i>${k + 1}</i><span class="n">${lv ? esc(levelName(lv.id, lv.name)) : L.levels.unbuilt}</span>`
          + (open ? `<span class="t">${rec ? clock(rec.time) : '—:——'}</span>${medal(rec?.medal ?? 0)}` : `<span class="t">${LOCK}</span>`) + (open ? this.pieNivel(lv!) : '<span class="f"></span>');
        if (lv) { atajos += this.vistos(lv); hay += lv.atajos ?? 0; }
        colEl.appendChild(b); rows[k].push(b);
        this.item(b, {
          ok: () => open ? this.play(i) : this.deny(b),
          focus: () => { this.setWorld(w); this.detail(w, k); if (this.lastPreview !== i) { this.lastPreview = i; this.cb.preview(i); } b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); },
          sound: open ? 'ok' : 'back',
        });
      }
    });
    this.q('.total').innerHTML = `<span>${L.levels.points(`<b>${got}</b>`, SIGNALS.length * 9)}</span>${hay ? `<span class="ata">${ATAJO}${L.levels.totalAtajos(`<b>${atajos}</b>`, hay)}</span>` : ''}`;
    this.grid = [[back], [banda], ...rows];
    this.onTab = d => this.focus(Math.max(2, this.r), Math.min(6, Math.max(0, this.c + d)));
    this.lastPreview = -1;
    this.wantC = Math.floor(start / 3);
    this.focus(2 + start % 3, this.wantC, false);
  }

  /** Última línea de cada casilla: segundos que faltan para la medalla siguiente y atajos encontrados. */
  private pieNivel(lv: LevelInfo): string {
    const q = this.queda(lv), n = lv.atajos ?? 0, v = this.vistos(lv);
    return `<span class="f">${this.store.best[lv.id]?.assisted ? L.levels.assisted : q ? `${medal(q.m, 'mini')}${objetivo(q)}` : ''}</span>${n ? `<span class="a${v >= n ? ' si' : ''}" aria-label="${L.levels.atajos}: ${L.levels.deAtajos(v, n)}">${ATAJO}${v}/${n}</span>` : ''}`;
  }
  private detail(w: number, k: number): void {
    const i = w * 3 + k, lv = this.levels[i], open = !!lv && i < this.store.unlocked, rec = lv ? this.store.best[lv.id] : undefined;
    const meta = [L.levels.world(w + 1), L.worlds[w], lv ? `${Math.round(lv.length).toLocaleString(L.locale)} m` : ''].filter(Boolean);
    const q = lv ? this.queda(lv) : null, na = lv?.atajos ?? 0, va = lv ? this.vistos(lv) : 0, ata = na ? `<div class="ata${va >= na ? ' si' : ''}"><dt>${L.levels.atajos}</dt><dd>${L.levels.deAtajos(va, na)}</dd></div>` : '';
    let body: string;
    if (!lv) body = `<p>${L.levels.unbuiltBody}</p>`;
    else if (!open) body = `<p>${L.levels.locked}</p>`;
    else body = `<p>${esc(levelHint(lv.id, lv.hint))}</p>` + (rec
      ? `<dl><div><dt>${L.levels.best}</dt><dd>${clock(rec.time)}</dd></div>${q ? `<div><dt>${L.levels.para[q.m]}</dt><dd>${objetivo(q)}</dd></div>` : ''}${ata}<div><dt>${L.levels.tank}</dt><dd>${Math.round(rec.fuel)}</dd></div><div><dt>${L.levels.chain}</dt><dd>×${rec.chain}</dd></div><div><dt>${rec.assisted ? L.levels.assisted : L.levels.medal}</dt><dd>${medal(rec.medal, 'big')}</dd></div></dl>`
      : `<dl><div><dt>${L.levels.best}</dt><dd class="none">${L.levels.none}</dd></div>${ata}</dl>`);
    this.q('.ec-detail').innerHTML = `<div class="meta">${meta.map(m => `<span>${m}</span>`).join('')}</div><h2>${lv ? esc(levelName(lv.id, lv.name)) : L.levels.unbuilt}</h2>${body}`;
  }

  /** Atajo completado: cuenta en esta vuelta y queda apuntado en su nivel. Se escribe en disco al abrir una pantalla, nunca en plena carrera. */
  atajo(id: number): void { this.cuenta.atajos.add(id); const lv = this.current; if (!lv || this.enHuida) return; const a = ((this.store.atajos ??= {})[lv.id] ??= []); if (!a.includes(id)) { a.push(id); this.sucio = true; } }
  private guarda(): void { if (this.sucio) { this.sucio = false; saveStore(this.store); } }
  private vistos(lv: LevelInfo): number { return (this.store.atajos?.[lv.id] ?? []).filter(n => n <= (lv.atajos ?? 0)).length; }
  /** Lo que falta para la medalla siguiente, si se corrió sin ayudas. */
  private queda(lv: LevelInfo) { const r = this.store.best[lv.id]; return r && !r.assisted && lv.medals ? falta(r.time, lv.medals, r.medal) : null; }

  /** Lo mejor que se ha hecho en La Huida, en una línea: en una de sus dos rutas o, sin decir cuál, en las que se hayan jugado. */
  recordHuida(larga?: boolean): string {
    const { huida: a, huidaLarga: b } = this.store, R = L.run, uno = (h: typeof a, of: number) => (!h ? R.nunca : h.completa ? R.completa(clock(h.tiempo)) : R.record(h.mapas, of, h.derribos)), corto = (h: NonNullable<typeof a>, of: number) => (h.completa ? clock(h.tiempo) : `${h.mapas}/${of}`);
    return larga === undefined && a && b ? R.dos(corto(a, 7), corto(b, 21)) : (larga ?? (!a && !!b)) ? uno(b, 21) : uno(a, 7);
  }
  /** Pantalla de otro módulo: pone el contenido y dice qué se elige, qué hace Esc y qué teclas propias tiene. */
  ajena(name: 'huida' | 'taller' | 'fin', html: string, f: (s: HTMLElement, item: (e: HTMLElement, ok: () => void, focus?: () => void) => void) => { filas: HTMLElement[][]; atras?: () => void; tecla?: (code: string) => boolean; en?: [number, number]; espera?: number }): HTMLElement {
    const s = this.open(name); s.innerHTML = html; const r = f(s, (e, ok, focus) => this.item(e, { ok, focus })); this.grid = r.filas; this.onBack = r.atras ?? null; this.tecla = r.tecla ?? null; this.lockUntil = performance.now() + (r.espera ?? 0); const [a, b] = r.en ?? [0, 0]; this.wantC = b; this.focus(a, b, false); return s;
  }

  private showSettings(from: 'title' | 'pause', tab = 0, row = 0): void {
    this.from = from; this.tab = tab;
    const s = this.open('settings');
    const TABS = L.settings.tabs, T_ = L.settings;
    s.innerHTML = `<div class="ec-panel"><header class="ec-head"><button class="ec-back">${L.menu.back}</button><h1>${T_.title}</h1></header>
      <div class="ec-tabs" role="tablist"></div><div class="ec-rows"></div><p class="ec-note"></p></div>${this.legend(L.legend.change, L.legend.back, L.legend.tab)}`;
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
    type Flag = 'bounceRing' | 'wideWindow' | 'slow' | 'checkpoints' | 'raiders' | 'ghost' | 'colorblind' | 'showFps';
    const flag = (label: string, help: string, k: Flag, noMedal = false) =>
      choice(label + (noMedal ? `<b class="ec-tag">${T_.noMedal}</b>` : ''), help, [T_.no, T_.yes], () => +st[k], i => { st[k] = !!i; });

    if (tab === 0) {
      choice(...T_.language, ['Español', 'English'], () => (st.lang === 'en' ? 1 : 0), i => { st.lang = i ? 'en' : 'es'; });
      choice(...T_.quality, T_.qualities, () => st.quality + 1, i => { st.quality = (i - 1) as Settings['quality']; });
      slider(...T_.scale, () => st.scale, v => { st.scale = v; }, 0.5, 1, 0.05);
      choice(...T_.gen, [T_.no, T_.yes, T_.auto], () => st.gen, i => { st.gen = i as Settings['gen']; });
      flag(...T_.showFps, 'showFps');
      choice(...T_.panel, T_.paneles, () => st.panel, i => { st.panel = i as Settings['panel']; });
    } else if (tab === 1) {
      slider(...T_.motionBlur, () => st.motionBlur, v => { st.motionBlur = v; }, 0, 1, 0.1);
      slider(...T_.shake, () => st.shake, v => { st.shake = v; }, 0, 1, 0.1);
      slider(...T_.fov, () => st.fov, v => { st.fov = v; }, 0.8, 1.2, 0.05);
      flag(...T_.bounceRing, 'bounceRing');
      flag(...T_.ghost, 'ghost');
      flag(...T_.colorblind, 'colorblind');
    } else if (tab === 2) {
      flag(...T_.wideWindow, 'wideWindow', true);
      flag(...T_.slow, 'slow', true);
      flag(...T_.checkpoints, 'checkpoints', true); flag(...T_.raiders, 'raiders');
    } else if (tab === 3) {
      for (const k of ['master', 'engine', 'music', 'fx'] as const) slider(T_.volumes[k], T_.volumeHelp, () => st.volumes[k], v => { st.volumes[k] = v; }, 0, 1, 0.1);
    } else {
      for (const k of ACTIONS) {
        const d = row_(L.actions[k], T_.keysHelp,
          '', { ok: () => { this.capture = k; d.classList.add('wait'); d.querySelector('.ctl')!.innerHTML = `<kbd class="wait">${T_.waitKey}</kbd>`; } });
        d.querySelector('.ctl')!.innerHTML = st.keys[k].map(c => `<kbd>${keyName(c)}</kbd>`).join('');
      }
      const [label, help, button] = T_.restore;
      row_(label, help, `<span class="seg">${button}</span>`, {
        ok: () => { st.keys = defaultSettings().keys; this.commit(); this.showSettings(from, 4, grid.length - 1); },
      });
    }
    this.grid = grid;
    this.wantC = tab;
    this.focus(Math.min(row === 1 || row === 0 ? 1 : row, grid.length - 1), row <= 1 ? tab : 0, false);
  }

  private showHowto(tab = 0): void {
    const s = this.open('howto');
    const h = L.howto, card = (n: number, [title, body]: [string, string], extra = '') => `<article><em>${n}</em><h2>${title}</h2><div class="d"></div><p>${body}${extra}</p></article>`;
    s.innerHTML = `<header class="ec-head"><button class="ec-back">${L.menu.back}</button><h1>${L.menu.howto}</h1><div class="ec-tabs" role="tablist">${h.tabs.map((t, i) => `<button role="tab" class="${i === tab ? 'cur' : ''}" aria-selected="${i === tab}">${t}</button>`).join('')}</div></header>
      <div class="ec-cards">${tab ? `${card(4, h.atajos)}${card(5, h.alturas)}${card(6, h.huida)}` : `${card(1, h.bounce)}${card(2, h.diagonal)}${card(3, h.fuel, ' ' + h.turbo(keyName(this.store.settings.keys.turbo[0]), T.vTurbo))}`}
      </div><ul class="ec-more">${(tab ? h.mas : h.more).map(([c, t, b]) => `<li>${tab ? `<i class="dib ${c}">${ICONO[c]}</i>` : `<i class="${c}"></i>`}<div><h3>${t}</h3><p>${b}</p></div></li>`).join('')}</ul>${this.legend('', L.legend.back, L.legend.tab)}`;
    this.onBack = () => this.showTitle();
    const back = this.q('.ec-back'); this.item(back, { ok: () => this.showTitle(), sound: 'back' });
    const tabs = [...s.querySelectorAll<HTMLElement>('.ec-tabs button')], va = (i: number) => { if (i !== tab) this.showHowto(i); };
    tabs.forEach((b, i) => this.item(b, { ok: () => va(i), focus: () => va(i) }));
    this.grid = [[back], tabs]; this.wantC = tab; this.onTab = d => { this.cb.sound('move'); va((tab + d + tabs.length) % tabs.length); };
    const hosts = s.querySelectorAll<HTMLElement>('.d');
    this.diagrams = tab ? [shortcutDiagram(hosts[0]), heightDiagram(hosts[1]), escapeDiagram(hosts[2])] : [reboundDiagram(hosts[0]), diagonalDiagram(hosts[1]), fuelDiagram(hosts[2])];
    this.diagramT0 = performance.now();
    this.diagrams.forEach(d => d.draw(d.still));
    this.focus(1, tab, false);
  }

  showPause(): void {
    const s = this.open('pause'), lv = this.current;
    s.innerHTML = `<div class="ec-side">${lv ? `<div class="meta"><span>${L.levels.world(lv.world + 1)}</span><span>${esc(levelName(lv.id, lv.name))}</span></div>` : ''}<h1 class="ec-huge">${L.pause.title}</h1><nav class="ec-menu"></nav></div>${this.legend(L.legend.choose, L.legend.resume)}`;
    const resume = () => { this.hideAll(); this.cb.resume(); };
    this.onBack = resume;
    this.menu(this.q('.ec-menu'), [
      [L.legend.resume, '', resume],
      [L.pause.photo, '', () => this.cb.photo()],
      ...(this.enHuida ? [] : [[L.pause.restart, keyName(this.store.settings.keys.restart[0]), () => this.restart()] as [string, string, () => void]]),
      [L.menu.settings, '', () => this.showSettings('pause')],
      [this.enHuida ? L.run.abandonar : L.pause.quit, '', () => this.quit()],
    ]);
    this.focus(0, 0, false);
  }

  showResult(r: RunResult): void {
    const s = this.open('result'), lv = this.levels[r.levelIndex], next = this.levels[r.levelIndex + 1];
    if (lv) { this.current = lv; this.setWorld(lv.world); }
    this.lockUntil = performance.now() + 600; // que un salto apurado no pulse ningún botón
    const names = [L.medals.gold, L.medals.silver, L.medals.bronze], R = L.result;
    const cuts = r.medals.map((t, i) => {
      const got = !r.assisted && r.time <= t;
      return `<li class="${got ? 'got' : ''}${!r.assisted && r.medal === 3 - i ? ' top' : ''}">${medal(got ? 3 - i : 0)}<span>${names[i]}</span><b>${clock(t)}</b></li>`;
    }).join('');
    const d = r.prevBest !== undefined ? r.time - r.prevBest : null;
    const stat = (label: string, value: string, goal: string, got?: boolean) =>
      `<div class="stat${got ? ' got' : ''}"><dt>${label}</dt><dd>${value}</dd><small>${got === undefined ? '' : got ? '◆ ' : '◇ '}${goal}</small></div>`;
    const K = this.cuenta, hay = lv?.atajos ?? 0, van = K.atajos.size;
    s.innerHTML = `<div class="ec-rep"><i></i>${L.replay}</div><div class="ec-side ec-result">
      <div class="meta">${lv ? `<span>${L.levels.world(lv.world + 1)}</span><span>${esc(levelName(lv.id, lv.name))}</span>` : ''}<span>${R.finish}</span></div>
      <div class="time">${clock(r.time)}</div>
      <div class="tags">${r.record ? `<b class="rec">${R.record}</b>` : ''}${d !== null ? `<span>${R.versus(delta(d))}</span>` : ''}${r.assisted ? `<b class="ec-tag">${R.assisted}</b>` : ''}</div>
      <ul class="cuts">${cuts}</ul>${avisoPiezas(r.piezas ?? [])}${K.cerca === undefined ? '' : this.caza(Math.max(1, Math.round(K.cerca)))}
      <dl class="stats">${stat(R.tank, String(Math.round(r.fuel)), R.tankGoal, r.fuel >= 25)}${stat(R.chain, '×' + r.chain, R.chainGoal, r.chain >= 3)}${stat(R.shield, `${Math.round(r.shield)}/3`, R.shieldGoal, r.shield >= 3)}${stat(R.derribos, String(K.derribos), R.derribosDe)}${hay ? stat(R.atajos, L.levels.deAtajos(van, hay), van >= hay ? R.atajosTodos : R.atajosFaltan(hay - van), van >= hay) : ''}</dl>
      <nav class="ec-menu row"></nav></div>${this.legend(L.legend.choose, L.legend.levels)}`;
    const list: [string, string, () => void][] = [[R.again, '', () => this.restart()], [L.menu.levels, '', () => this.quit()]];
    if (next) list.unshift([R.next, '', () => this.play(r.levelIndex + 1)]);
    this.onBack = () => this.quit();
    this.menu(this.q('.ec-menu'), list, true);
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
    const root = div('ec-hud', `<canvas class="vignette" width="256" height="144"></canvas><canvas class="rush" width="1280" height="720"></canvas><div class="fps"></div><div class="ruta" aria-hidden="true"><i class="hecho"></i><div class="puntos"></div><b class="yo"></b><span></span></div><div class="caidos" hidden></div><div class="jefe" hidden><small></small><strong></strong><i><b></b></i></div><div class="prisa" role="status"></div><div class="control" role="status"></div>`, this.el);
    const g = (c: string) => root.querySelector<HTMLElement>('.' + c)!;
    pintar(root.querySelector('.vignette')!, root.querySelector('.rush')!);
    this.hud = { root, fps: g('fps'), vignette: g('vignette'), ruta: g('ruta'), hecho: g('hecho'), puntos: g('puntos'), yo: g('yo'), lejos: g('ruta').lastElementChild as HTMLElement, prisa: g('prisa'), control: g('control'), caidos: g('caidos'), jefe: g('jefe'), cab: new Cockpit(root) };
    root.hidden = true;
    this.introEl = div('ec-intro', '', this.el);
    this.deathEl = div('ec-death', '', this.el);
    this.toasts = div('ec-toasts', '', this.el);
    this.toasts.setAttribute('role', 'status');
    this.relabel();
  }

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
    this.put('turbo', h.turbo ? '1' : '', v => { u.root.classList.toggle('turbo', v === '1'); });
    this.put('low', h.fuel <= 0 ? '1' : h.fuel < 25 ? (Math.ceil((25 - h.fuel) / 25 * 10) / 10).toString() : '0', v => { u.vignette.style.opacity = v; });
  }

  /** Puntos de control del nivel (0 a 1) y cuántos se han activado ya. */
  marks(at: number[], got: number): void { const u = this.hud; u.cab.marks = at; u.cab.got = got; u.puntos.innerHTML = at.map((m, i) => `<i class="${i < got ? 'si' : ''}${i === got - 1 ? ' ya' : ''}" style="left:${(m * 100).toFixed(2)}%">${i + 1}</i>`).join(''); }
  /** Cartel grande al cruzar un arco. */
  checkpoint(n: number, of: number, time: number, delta?: number): void {
    const e = this.hud.control; e.innerHTML = `<em></em><div><small>${L.hud.gate}</small><strong>${n}<sub>/${of}</sub></strong></div><p>${L.hud.saved} <b>${clock(time)}</b>${delta === undefined ? '' : `<u class="${delta <= 0 ? 'bien' : 'mal'}">${delta <= 0 ? '−' : '+'}${Math.abs(delta).toFixed(2)}</u>`}</p>`; this.flash(e, 2600);
  }

  /** Saqueadores derribados en esta vuelta. */
  wrecks(n: number, como: '' | 'muro' | 'vacio' | 'carambola' | 'choque' = ''): void { this.cuenta.derribos = n; const e = this.hud.caidos; e.hidden = !n; e.textContent = L.hud.wrecks(n) + (como && ' · ' + L.hud.fin[como]); if (n) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } }

  /** Vida del Caudillo: nombre y barra que se va rompiendo. */
  boss(name: string | null, k: number): void { const e = this.hud.jefe; if (name === null) { e.hidden = true; return; } if (e.hidden) { e.hidden = false; e.children[0]!.textContent = L.hud.boss; e.children[1]!.textContent = name; } (e.querySelector('b') as HTMLElement).style.transform = `scaleX(${Math.min(1, k).toFixed(3)})`; e.classList.toggle('roto', k < 0.33); }

  /** Hueco del monitor trasero, o nada si no cabe o la cabina está oculta. */
  private foto: HTMLElement | null = null;
  /** Rótulo del modo foto; el resto de la interfaz desaparece. */
  photo(on: boolean): void { this.foto?.remove(); this.foto = null; if (!on) return; this.hideAll(); this.foto = div('ec-foto', L.photo.map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join(''), this.el); }
  /** Al cargar un nivel: tiñe el panel con su cielo, su sol y el color de sus explosiones. */ cabina(look: WorldLook, w: number, fuego: readonly number[]): void { this.luzMundo = [look, SIGNALS[w] ?? SIGNALS[0]!, fuego]; this.hud.cab.mundo?.(...this.luzMundo); }
  private luzMundo?: [WorldLook, string, readonly number[]];
  mirror() { return this.hud.root.hidden || this.screen ? null : this.hud.cab.mirror; }
  /** Raíz del marcador, para lo que añade La Huida. */ get marco(): HTMLElement { return this.hud.root; }
  /** Lo que el ensayo de `intro` debe pintar también. */ ensayo = '';
  hudVisible(v: boolean): void { this.hud.root.hidden = !v; if (!v) this.introEl.classList.remove('show'); }

  toast(text: string, kind: 'info' | 'good' | 'warn'): void {
    const t = div('ec-toast ' + kind, '', this.toasts); t.textContent = text;
    while (this.toasts.children.length > 3) this.toasts.firstElementChild!.remove();
    setTimeout(() => t.remove(), 2600);
  }

  intro(info: LevelInfo, tramo = ''): void {
    this.current = info; this.setWorld(info.world);
    const u = this.hud;
    u.cab.death = undefined; this.hudCache = {};
    this.introEl.innerHTML = `<div class="meta"><span>${L.levels.world(info.world + 1)}</span><span>${L.worlds[info.world] ?? ''}</span>${tramo ? `<span>${tramo}</span>` : ''}</div><h2>${esc(levelName(info.id, info.name))}</h2><p>${esc(levelHint(info.id, info.hint))}</p>`;
    this.flash(this.introEl, 5000);
    // con la pantalla aún en negro se pintan una vez las capas que luego aparecen de golpe: si no, el navegador compila sus degradados en plena carrera (330 ms parado)
    const e = div('ec-hud ensayo', `<div class="caidos pop">1</div><div class="jefe"><small>A</small><strong>A</strong><i><b></b></i></div><div class="prisa si">0</div><div class="control show"><em></em><div><small>A</small><strong>1<sub>/2</sub></strong></div><p>A <b>0</b><u class="bien">−0</u></p></div><div class="ec-death" style="opacity:1"><b>A</b><div class="line"><i></i></div><span>0</span></div><div class="ec-toasts"><div class="ec-toast good">A</div><div class="ec-toast warn">A</div></div>${this.ensayo}`, this.el);
    e.setAttribute('aria-hidden', 'true'); u.root.classList.add('previa'); setTimeout(() => { u.root.classList.remove('previa'); e.remove(); }, 800);
  }

  death(kind: 'choque' | 'caida' | 'vacio' | 'cazado', progress: number, attempts: number): void {
    const p = Math.min(1, Math.max(0, progress));
    this.deathEl.innerHTML = `<b>${L.death[kind]}</b><div class="line"><i style="left:${p * 100}%"></i></div><span>${L.pct(Math.round(p * 100))}</span><span>${L.hud.attempt(attempts)}</span>`;
    this.hud.cab.death = p;
    this.flash(this.deathEl, 460);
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
    this.onBack = this.onTab = this.tecla = null; this.r = this.c = this.wantC = 0; this.lockUntil = 0;
    this.shownAt = performance.now();
    this.layer.replaceChildren(); this.layer.className = `ec-layer ${name}`;
    this.el.classList.add('menu'); this.introEl.classList.remove('show'); this.deathEl.classList.remove('show');
    this.padPrev = this.readPad(); // lo que ya estaba pulsado no cuenta
    if (!this.raf) this.raf = requestAnimationFrame(t => this.tick(t));
    return div('ec-screen' + (same ? ' same' : ''), '', this.layer);
  }

  private q(sel: string): HTMLElement { return this.layer.querySelector<HTMLElement>(sel)!; }

  legend(ok: string, back: string, extra = ''): string {
    return `<footer class="ec-legend">${ok ? `<span><kbd>${L.keys.Enter}</kbd><kbd class="pad">A</kbd>${ok}</span>` : ''}${back ? `<span><kbd>Esc</kbd><kbd class="pad">B</kbd>${back}</span>` : ''}${extra ? `<span>${extra}</span>` : ''}</footer>`;
  }

  private menu(nav: HTMLElement, list: [string, string, () => void][], row = false): void {
    const els = list.map(([label, sub, ok]) => {
      const b = document.createElement('button');
      b.innerHTML = `<span>${label}</span>${sub ? `<small>${esc(sub)}</small>` : ''}`;
      nav.appendChild(b); this.item(b, { ok }); return b;
    });
    this.grid = row ? [els] : els.map(e => [e]);
  }

  private item(e: HTMLElement, it: Item): void {
    this.items.set(e, it);
    e.addEventListener('pointermove', () => { if (!e.classList.contains('on') && !this.capture && !e.closest('.ec-tabs')) this.focusEl(e); });
    e.addEventListener('click', ev => { if ((ev.target as HTMLElement).tagName === 'INPUT') return; this.focusEl(e, false); this.activate(); });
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
    if (!this.screen || this.screen === 'loading') return;
    if (a === 'ok') this.activate();
    else if (a === 'back') { if (this.onBack && performance.now() >= this.lockUntil) { this.cb.sound('back'); this.onBack(); } }
    else if (a === 'start') { if (this.screen === 'pause') this.act('back'); else this.act('ok'); }
    else if (a === 'prevTab' || a === 'nextTab') this.onTab?.(a === 'nextTab' ? 1 : -1);
    else if (a === 'up' || a === 'down') {
      const r = this.r + (a === 'up' ? -1 : 1);
      const caja = this.layer.firstElementChild, ayuda = this.screen === 'howto';
      if (ayuda && a === 'up' && caja && caja.scrollTop > 0) caja.scrollBy({ top: -120 });
      else if (this.grid[r]) this.focus(r, this.wantC); else if (ayuda || this.grid.length === 1) caja?.scrollBy({ top: a === 'up' ? -120 : 120 });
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
      if (!e.repeat) this.bind(this.capture, e.code);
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

  private bind(action: keyof Settings['keys'], code: string): void {
    const keys = this.store.settings.keys;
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
    this.showSettings(this.from, 4, 2 + ACTIONS.indexOf(action));
  }

  private readPad(): Set<Act> {
    const out = new Set<Act>();
    for (const p of navigator.getGamepads?.() ?? []) {
      if (!p) continue;
      const map: [number, Act][] = [[0, 'ok'], [1, 'back'], [4, 'prevTab'], [5, 'nextTab'], [9, 'start'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']];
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
    const pad = this.readPad(), prev = this.padPrev;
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

  private continueIndex(): number { return Math.max(0, Math.min(this.store.unlocked, this.levels.length) - 1); }
  private setWorld(w: number): void { this.el.style.setProperty('--sig', SIGNALS[w] ?? SIGNALS[0]); this.hud?.cab.theme(SIGNALS[w] ?? SIGNALS[0]!); }
  private applyFlags(): void { this.el.classList.toggle('cb', this.store.settings.colorblind); this.panel(); }
  /** Panel completo o compacto, según el ajuste: el que entra hereda lo que sabía el otro. */
  private panel(): void { const u = this.hud, M = this.store.settings.panel ? PanelMini : Cockpit, a = u.cab; if (a instanceof M) return; const n: Panel = new M(u.root); n.marks = a.marks; n.got = a.got; n.death = a.death; a.el.replaceWith(n.el); u.cab = n; n.theme(this.el.style.getPropertyValue('--sig') || SIGNALS[0]!); if (this.luzMundo) n.mundo?.(...this.luzMundo); }
  private commit(): void {
    const changed = this.store.settings.lang !== getLang();
    if (changed) { setLang(this.store.settings.lang); this.relabel(); }
    saveStore(this.store); this.applyFlags(); this.cb.settings(this.store.settings);
    if (changed && this.screen === 'settings') this.showSettings(this.from, 0, 2);
  }
  private deny(e: HTMLElement): void { e.classList.remove('deny'); void e.offsetWidth; e.classList.add('deny'); }
  private play(i: number): void { const lv = this.levels[i]; if (!lv) return; this.current = lv; this.hideAll(); this.cb.play(i); }
  private restart(): void { this.hideAll(); this.cb.restart(); }
  private quit(): void { if (!this.enHuida) this.showLevelSelect(this.current?.world); this.cb.quit(); }
}
