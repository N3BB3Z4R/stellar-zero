/** La salida y el turbo, bajo la nave: el cartel que espera a que se acelere, y la barra que enseña lo que el turbo se está bebiendo. */
import './salida.css';
import { T } from '../sim/tuning.ts';
import { medio } from './entrada.ts';
import { L } from './i18n.ts';

const PALANCA = (l: string) => `<svg viewBox="0 0 48 60" aria-hidden="true"><path class="fl" d="M14 13 24 3l10 10"/><circle cx="24" cy="38" r="19"/><circle class="po" cx="24" cy="38" r="10"/>${l && `<text class="po" x="24" y="43">${l}</text>`}</svg>`;
const CANDADO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="4.5" y="11" width="15" height="10" rx="1.5"/></svg>';
const ARRIBA = '<svg class="fle" viewBox="0 0 24 24" aria-label="↑"><path d="M12 20V5M5 11.5l7-7 7 7"/></svg>';
const cartel = (tecla: string, turbo: string) => `<div class="sa-gas">${medio.de === 'teclado' ? `<kbd>${tecla === '↑' ? ARRIBA : tecla}</kbd>` : PALANCA(medio.de === 'mando' ? 'L' : '')}<b>${L.salida.gas}</b></div><div class="sa-tb">${CANDADO}<span>${turbo ? `<kbd>${turbo}</kbd>` : ''}TURBO</span><em>${L.salida.gasta(1 + T.turboDrain)}</em></div>`;
const BARRA = (n: string) => `<p><b>TURBO</b><span>${n}</span></p><div><i class="q"></i><i class="g"></i></div><em></em>`;

/** Lo que el ensayo de `intro` pinta una vez antes de correr. */
export const ensayoSalida = () => `<div class="salida si no">${cartel('A', 'A')}</div><div class="bebe si">${BARRA('A')}</div><div class="bebe si poco">${BARRA('A')}</div><div class="bebe fin">${BARRA('A').replace('<em>', '<em>−0')}</div>`;

export class Salida {
  private c = document.createElement('div'); private b = document.createElement('div'); private q: HTMLElement; private g: HTMLElement; private n: HTMLElement; private e: HTMLElement;
  private va = false; private antes = 0; private gasto = 0; private vista = ''; private nombres: () => [string, string];
  /** `nombres`: cómo se llaman ahora mismo acelerar y turbo. */
  constructor(marco: HTMLElement, nombres: () => [string, string]) {
    this.nombres = nombres; this.c.className = 'salida'; this.c.hidden = true; this.c.setAttribute('role', 'status'); this.b.className = 'bebe'; this.b.innerHTML = BARRA(''); marco.append(this.c, this.b);
    const s = (k: string) => this.b.querySelector<HTMLElement>(k)!; this.q = s('.q'); this.g = s('.g'); this.n = s('span'); this.e = s('em');
    medio.oyen.add(() => { if (!this.c.hidden) this.escribe(); });
  }
  private escribe() { this.c.innerHTML = cartel(...this.nombres()); }
  /** Pone el cartel, o lo despide porque ya se ha acelerado. */
  espera(si: boolean) {
    if (si) { this.escribe(); this.c.className = 'salida'; this.c.hidden = false; void this.c.offsetWidth; this.c.classList.add('si'); this.fin(true); }
    else if (!this.c.hidden && !this.c.classList.contains('ya')) { this.c.classList.add('ya'); setTimeout(() => { if (this.c.classList.contains('ya')) this.c.hidden = true; }, 320); }
  }
  /** Se ha pedido turbo sin haber salido: el candado se sacude y lo dice. */
  niega() { const t = this.c.querySelector('.sa-tb em'); if (!t) return; t.textContent = L.salida.primero; this.c.classList.remove('no'); void this.c.offsetWidth; this.c.classList.add('no'); }
  private fin(ya = false) { this.va = false; this.b.classList.remove('si', 'fin'); if (!ya && this.gasto >= 0.5) { this.e.innerHTML = `−${Math.round(this.gasto)}<small>${L.salida.depo}</small>`; void this.b.offsetWidth; this.b.classList.add('fin'); } this.gasto = 0; }
  /** Cada fotograma. En claro queda lo gastado desde que se encendió. */
  bebe(turbo: boolean, fuel: number) {
    if (turbo && !this.va) { this.va = true; this.gasto = 0; this.antes = fuel; this.vista = ''; this.b.classList.remove('fin'); this.b.classList.add('si'); }
    if (!this.va) return; if (!turbo) { this.fin(); return; }
    this.gasto += Math.max(0, this.antes - fuel); this.antes = fuel; const k = Math.min(1, fuel / T.tank), d = Math.min(1 - k, this.gasto / T.tank);
    this.q.style.transform = `scaleX(${k.toFixed(4)})`; this.g.style.transform = `translateX(${(k * 100).toFixed(2)}%) scaleX(${d.toFixed(4)})`;
    const v = `${L.salida.depo} ${Math.ceil(fuel)}`; if (v !== this.vista) { this.vista = v; this.n.textContent = v; this.b.classList.toggle('poco', fuel < 25); }
  }
}
