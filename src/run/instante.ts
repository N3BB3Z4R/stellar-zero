/** La foto del gran momento: una por vuelta. Se copia el lienzo en pequeño en el mismo fotograma en que se pinta; convertirla en fichero queda para los resultados. */
import type { Game } from '../game.ts'; import { rearView } from '../render/rearview.ts';

export interface Foto { bm: ImageBitmap; /** metro del mapa */ s: number }
/** Cuánto después del comienzo del gran momento cae la foto si el mapa no dice nada. La repetición arranca con esa misma cuenta. */
export const TRAS = 60;
/** Trozo del lienzo que sale en la foto, de 3 a 2: la nave (en `x`, de 0 a 1) hacia el centro y fuera la pantalla del retrovisor, que empieza en `libre`. */
export function recorte(W: number, H: number, x: number, libre: number): [number, number, number, number] {
  const R = W * (libre > 0.5 && libre < 1 ? libre : 1), w = Math.min(R, H * 0.94 * 1.5), h = w / 1.5; return [Math.round(Math.max(0, Math.min(R - w, x * W - w / 2))), Math.round((H - h) * 0.67), Math.floor(w), Math.floor(h)];
}
/** Tamaño de la copia: el del trozo, encogido hasta caber en 1280×720. */
export const encaja = (w: number, h: number) => { const k = Math.min(1, 1280 / w, 720 / h); return { resizeWidth: Math.max(1, Math.round(w * k)), resizeHeight: Math.max(1, Math.round(h * k)) }; };

export class Instante {
  foto: Foto | null = null; private hecha = false; private suya = false; private pide = false; private vez = 0; private g: Game;
  constructor(g: Game) { this.g = g; }
  /** Vuelta nueva: fuera la de antes. */
  nueva() { this.vez++; this.foto?.bm.close(); this.foto = null; this.hecha = this.suya = this.pide = false; }
  /** El mapa dice que es ahora. Solo cuenta la primera de cada vuelta, y manda sobre la automática. */
  ya() { if (!this.suya && this.vale) this.suya = this.pide = true; }
  private get vale() { const g = this.g; return g.mode === 'run' && !g.huida && !g.st.dead && !g.st.done; }
  /** Metro del gran momento, para la repetición. */
  get momento() { return this.foto ? this.foto.s - TRAS : this.comienzo; }
  private get comienzo() { return this.g['act']?.s ?? this.g.lv.length * 0.45; }
  /** Justo antes de pintar. */
  paso() {
    const g = this.g; if (!this.vale) { this.pide = false; return; }
    if (!this.pide && !this.hecha && g.st.s >= this.comienzo + TRAS) this.pide = true;
    if (!this.pide || g.trasPintar) return; this.pide = false; this.hecha = true; const vez = this.vez, s = g.st.s;
    g.trasPintar = (cv) => { try { const [x, y, w, h] = recorte(cv.width, cv.height, g.ship.root.position.clone().project(g.camera).x * 0.5 + 0.5, rearView.rect.value.x); createImageBitmap(cv, x, y, w, h, { ...encaja(w, h), resizeQuality: 'medium' }).then((bm) => { if (vez !== this.vez) { bm.close(); return; } this.foto?.bm.close(); this.foto = { bm, s }; }, () => 0); } catch { /* sin foto */ } };
  }
}
