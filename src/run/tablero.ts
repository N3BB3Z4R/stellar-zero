/** Las vidas de un mapa suelto en el tablero: tres naves y la fauce, que avanza sobre ellas. En La Huida lo lleva pantallas.ts. */
import './tablero.css';
import { L } from '../ui/i18n.ts';
import { FAUCE, VIDA } from './dibujos.ts';
import { VIDAS } from './vidas.ts';

const fila = `<i class="roja"></i>${VIDA.repeat(VIDAS)}${FAUCE}`;
/** Lo que el ensayo de `intro` pinta una vez antes de correr. */
export const ENSAYO_VIDAS = `<div class="vd fin"><div class="vd-t" style="opacity:1">A</div><div class="vd-l muerde">${fila}</div></div>`;

export class Tablero {
  private e = document.createElement('div'); private l: HTMLElement; private t: HTMLElement; private naves: Element[]; private sitio = ''; private van = -1;
  constructor(marco: HTMLElement) {
    this.e.className = 'vd'; this.e.hidden = true; this.e.innerHTML = `<div class="vd-t" role="status"></div><div class="vd-l" role="img">${fila}</div>`; marco.appendChild(this.e);
    this.t = this.e.firstElementChild as HTMLElement; this.l = this.e.lastElementChild as HTMLElement; this.naves = [...this.l.querySelectorAll('.hu-v')];
  }
  /** Quedan `n` vidas; nada si este mapa se juega sin ellas. Con `golpe`, se acaba de perder una. */
  pon(n: number | null, golpe = false): void {
    this.e.hidden = n === null; if (n === null) return; const van = VIDAS - n, otra = van !== this.van;
    if (otra) { this.van = van; this.l.style.setProperty('--n', String(van)); this.naves.forEach((q, i) => q.classList.toggle('no', i < van)); this.e.classList.toggle('fin', n === 0); this.l.setAttribute('aria-label', L.hud.vidas(n)); }
    if (!golpe) { this.t.classList.remove('va'); this.l.classList.remove('muerde'); return; }
    if (otra) this.t.textContent = n ? L.hud.acerca : L.hud.ultima; else this.t.classList.remove('va'); // la cuarta: ya no avisa, te alcanza
    for (const [q, c] of [[this.t, 'va'], [this.l, 'muerde']] as const) { if (!otra && c === 'va') continue; q.classList.remove(c); void q.offsetWidth; q.classList.add(c); }
  }
  /** Se queda pegado al borde de arriba del monitor trasero. */
  coloca(m: { x: number; y: number; w: number } | null): void {
    if (this.e.hidden || !m) return; const x = Math.round(innerWidth - m.x - m.w), y = Math.round(m.y), k = `${x},${y}`; if (k === this.sitio) return; this.sitio = k; this.e.style.right = `${x}px`; this.e.style.top = `${y}px`;
  }
}
