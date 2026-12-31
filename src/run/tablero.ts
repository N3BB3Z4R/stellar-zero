/** Las caídas de un mapa suelto, en el borde del monitor trasero. No quitan nada: es la cuenta de quien busca las alas. En Three Lives, las vidas que quedan. En La Huida, las vidas las lleva pantallas.ts. */
import './tablero.css';
import { L } from '../ui/i18n.ts'; import { VIDAS } from './modos.ts';

/** Lo que el ensayo de `intro` pinta una vez antes de correr. */
export const ENSAYO_CAIDAS = '<div class="caidas pop">1 A</div><div class="caidas vidas ultima pop" style="top:60%"><i class="si"></i><i></i>A</div>';

export class Tablero {
  private e = document.createElement('div'); private sitio = ''; private pone = '';
  constructor(marco: HTMLElement) { this.e.className = 'caidas'; this.e.hidden = true; this.e.setAttribute('role', 'status'); marco.appendChild(this.e); }
  /** Van `n` caídas en esta vuelta; sin ninguna no se ve. Con `golpe`, la última acaba de ser ahora. Con `quedan`, la cuenta es de vidas y está siempre. */
  pon(n: number, golpe = false, quedan?: number): void {
    const v = quedan !== undefined; this.e.hidden = !n && !v; this.e.classList.toggle('vidas', v); this.e.classList.toggle('ultima', quedan !== undefined && quedan < 2); if (this.e.hidden) return; const t = v ? L.modos.quedan(quedan) : L.hud.caidas(n); if (this.pone !== t) { this.pone = t; this.e.innerHTML = v ? Array.from({ length: VIDAS }, (_, q) => `<i class="${q < quedan ? 'si' : ''}"></i>`).join('') + (quedan === 1 ? `<span>${t}</span>` : '') : t; this.e.setAttribute('aria-label', t); }
    this.e.classList.remove('pop'); if (golpe) { void this.e.offsetWidth; this.e.classList.add('pop'); }
  }
  /** Se queda pegado al borde de arriba del monitor trasero. */
  coloca(m: { x: number; y: number; w: number } | null): void {
    if (this.e.hidden || !m) return; const x = Math.round(innerWidth - m.x - m.w), y = Math.round(m.y), k = `${x},${y}`; if (k === this.sitio) return; this.sitio = k; this.e.style.right = `${x}px`; this.e.style.top = `${y}px`;
  }
}
