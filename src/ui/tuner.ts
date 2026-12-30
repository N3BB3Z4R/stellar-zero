/** Panel de ajuste en vivo (F2). Edita T directamente. */
import './ui.css';
import { L } from './i18n.ts';
import { T } from '../sim/tuning.ts';

const DEFAULTS: Readonly<Record<string, number>> = { ...T };
const GROUPS: [string, string[]][] = [
  ['Simulación', ['dt']],
  ['Salto y rebote', ['jumpV', 'bounceE', 'bounceEResonant', 'chainGain', 'chainGainResonant', 'minBounceFall', 'earlyBuffer', 'cutTime', 'cutFactor', 'coyote']],
  ['Lateral', ['latV', 'latAccel', 'commitTime', 'airCorrection', 'frostAccel', 'frostRelease']],
  ['Borde', ['shipHalf', 'supportHold', 'tiltTime']],
  ['Velocidad', ['vMin', 'vCruise', 'vMax', 'vBoost', 'thrustUp', 'thrustDown', 'follow', 'boostAccel', 'boostDecay', 'turboAccel']],
  ['Combustible y escudo', ['tank', 'drain', 'drainFast', 'cellFuel', 'turboDrain', 'nearFuel', 'bigAir', 'bigLandFuel', 'emptyTime', 'shield', 'emberEvery', 'grazeCooldown', 'golpe', 'golpeGordo', 'placa', 'calma', 'placaCada', 'placaSube', 'solo', 'franja']],
  ['Choque', ['hitHalfW', 'hitHalfL', 'hitH', 'stepUp', 'crashV', 'cornerForgive']],
];
const fmt = (v: number) => String(+v.toFixed(5));

export class Tuner {
  private panel: HTMLDivElement | null = null;
  private onChange: (() => void) | undefined;
  constructor(onChange?: () => void) { this.onChange = onChange; }

  toggle(): void {
    if (this.panel) { this.panel.remove(); this.panel = null; return; }
    this.panel = this.build();
    document.body.appendChild(this.panel);
  }

  private build(): HTMLDivElement {
    const t = T as unknown as Record<string, number>;
    const p = document.createElement('div');
    p.className = 'ec-tuner';
    for (const type of ['keydown', 'pointerdown']) p.addEventListener(type, e => { if ((e as KeyboardEvent).code !== 'F2') e.stopPropagation(); });
    p.innerHTML = `<header><b>${L.tuner.title}</b><span>F2</span></header><div class="list"></div><footer><button data-a="reset">${L.tuner.reset}</button><button data-a="copy">${L.tuner.copy}</button></footer>`;
    const list = p.querySelector('.list')!;
    const known = new Set(GROUPS.flatMap(g => g[1]));
    const rest = Object.keys(t).filter(k => !known.has(k));
    const sync: (() => void)[] = [];
    for (const [title, keys] of rest.length ? [...GROUPS, ['Otros', rest] as [string, string[]]] : GROUPS) {
      const h = document.createElement('h4'); const gi = GROUPS.findIndex(g => g[0] === title); h.textContent = L.tuner.groups[gi < 0 ? GROUPS.length : gi]; list.appendChild(h);
      for (const k of keys) {
        if (typeof t[k] !== 'number') continue;
        const d = DEFAULTS[k], max = d === 0 ? 1 : d * 3, step = max / 600;
        const row = document.createElement('label');
        row.innerHTML = `<span>${k}</span><input type="range" min="${k === 'dt' ? 1 / 480 : 0}" max="${max}" step="any"><input type="number" step="${fmt(step)}">`;
        const [range, box] = row.querySelectorAll('input');
        const show = () => { range.value = String(t[k]); box.value = fmt(t[k]); row.classList.toggle('changed', t[k] !== d); };
        const set = (v: number) => {
          if (!Number.isFinite(v) || (k === 'dt' && v <= 0)) return;
          t[k] = v; row.classList.toggle('changed', v !== d); this.onChange?.();
        };
        range.addEventListener('input', () => { const v = +(+range.value).toPrecision(4); set(v); box.value = fmt(v); });
        box.addEventListener('change', () => { set(box.valueAsNumber); show(); });
        show(); sync.push(show); list.appendChild(row);
      }
    }
    p.querySelector('[data-a=reset]')!.addEventListener('click', () => { Object.assign(t, DEFAULTS); sync.forEach(f => f()); this.onChange?.(); });
    const copy = p.querySelector<HTMLButtonElement>('[data-a=copy]')!;
    copy.addEventListener('click', () => {
      const done = (m: string) => { copy.textContent = m; setTimeout(() => { copy.textContent = L.tuner.copy; }, 1200); };
      navigator.clipboard.writeText(JSON.stringify(t, null, 2)).then(() => done(L.tuner.copied), () => done(L.tuner.failed));
    });
    return p;
  }
}
