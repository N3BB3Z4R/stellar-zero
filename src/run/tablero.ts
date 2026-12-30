/** Las caídas de un mapa suelto, en el borde del monitor trasero. No quitan nada: es la cuenta de quien busca el platino. En La Huida, las vidas las lleva pantallas.ts. */
import './tablero.css';
import { L } from '../ui/i18n.ts';

/** Lo que el ensayo de `intro` pinta una vez antes de correr. */
export const ENSAYO_CAIDAS = '<div class="caidas pop">1 A</div>';

export class Tablero {
  private e = document.createElement('div'); private sitio = '';
  constructor(marco: HTMLElement) { this.e.className = 'caidas'; this.e.hidden = true; this.e.setAttribute('role', 'status'); marco.appendChild(this.e); }
  /** Van `n` caídas en esta vuelta; sin ninguna no se ve. Con `golpe`, la última acaba de ser ahora. */
  pon(n: number, golpe = false): void {
    this.e.hidden = !n; if (!n) return; const t = L.hud.caidas(n); if (this.e.textContent !== t) this.e.textContent = t;
    this.e.classList.remove('pop'); if (golpe) { void this.e.offsetWidth; this.e.classList.add('pop'); }
  }
  /** Se queda pegado al borde de arriba del monitor trasero. */
  coloca(m: { x: number; y: number; w: number } | null): void {
    if (this.e.hidden || !m) return; const x = Math.round(innerWidth - m.x - m.w), y = Math.round(m.y), k = `${x},${y}`; if (k === this.sitio) return; this.sitio = k; this.e.style.right = `${x}px`; this.e.style.top = `${y}px`;
  }
}
