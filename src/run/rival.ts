/** El rival de un reto: su fantasma, de color fucsia, y sus iniciales flotando encima. Solo mira la partida; la simulación no sabe que existe. */
import * as THREE from 'three/webgpu';
import type { Game } from '../game.ts';
import { uFantasma } from '../render/ship.ts';
import type { Reto } from './reto.ts'; import { marcas } from './modos.ts';

const MIO = new THREE.Color(0x9fd8ff), SUYO = new THREE.Color(1.6, 0.16, 1.45);
export class Rival {
  readonly r: Reto; private g: Game; private e: HTMLElement; private v = new THREE.Vector3(); private se = '';
  constructor(g: Game, r: Reto) { this.g = g; this.r = r; this.e = document.createElement('div'); this.e.className = 'rt-rival'; this.e.innerHTML = `<b>${r.quien}</b><i></i>`; g.ui.marco.appendChild(this.e); g.ui.ensayo = `<div class="rt-rival" style="opacity:1"><b>${r.quien}</b><i></i></div>`; }
  /** El fantasma contra el que se corre, si es su mapa y no La Huida. */
  get ghost(): number[] | undefined { return !this.g.huida && this.g.levelIndex === this.r.nivel ? this.r.ghost : undefined; }
  /** Pone las iniciales encima de su nave, con la cámara ya colocada. */
  pinta() {
    const g = this.g, st = g.st, on = !!this.ghost && g.mode === 'run' && st.t > 0.3 && (Math.floor(st.t * 10) + 2) * 3 <= this.r.ghost.length, v = this.v; let t = '';
    if (on && g.gm) { const d = v.copy(g.gm.position).distanceTo(g.camera.position); v.copy(g.gm.position).addScaledVector(g.camera.up, 1.7 + d * 0.012).project(g.camera); if (v.z < 1 && Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.95) t = `translate(${((v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((0.5 - v.y * 0.5) * innerHeight).toFixed(1)}px) scale(${Math.min(1, Math.max(0.62, 34 / d)).toFixed(3)})`; }
    if (t !== this.se) { if (!t !== !this.se || !this.se) this.e.style.opacity = t ? '1' : '0'; if (t) this.e.style.transform = t; this.se = t; }
  }
  fuera() { this.e.remove(); this.g.ui.ensayo = ''; this.g.rival = null; uFantasma.value.copy(MIO); }
}
/** Contra quién se corre esta vuelta: el del reto manda; si no, tu mejor vuelta en este modo. */
export function contrario(g: Game): number[] | undefined { const G = g.rival?.ghost; uFantasma.value.copy(G ? SUYO : MIO); return G ?? (g.store.settings.ghost && !g.huida ? marcas(g.store, g.modo)[g.lv.id]?.ghost : undefined); }
