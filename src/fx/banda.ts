// Lo común a los enemigos: vectores prestados, moral de cada banda y la manera de moverse de cada familia. Nada de esto toca la partida.
import * as THREE from 'three/webgpu';
import type { Assets } from '../render/assets.ts';
export type P3 = THREE.Vector3;
export const { clamp, damp, smoothstep: suave } = THREE.MathUtils;
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** Cuántas partículas tocan en este fotograma; con pantallas rápidas sale una de vez en cuando en lugar de ninguna. */
export const tocan = (porSegundo: number, dt: number) => { const n = porSegundo * dt; return n >= 1 ? n : Math.random() < n ? 1 : 0; };

const NV = 2048, RUEDA = Array.from({ length: NV }, () => new THREE.Vector3()); let iv = 0;
/** Vector de usar y tirar: sale de una rueda fija y vale hasta el final del fotograma. */
export const t3 = (x = 0, y = 0, z = 0): P3 => RUEDA[(iv = (iv + 1) % NV)]!.set(x, y, z);
export const de = (v: P3): P3 => RUEDA[(iv = (iv + 1) % NV)]!.copy(v);

/** Reparte la pintura de banda en una pieza hecha en código: chapa y tela, pintadas; el resto, chatarra oscura con algo de canto gastado. */
export function pintura(a: Assets, k: string, tela = true) { const g = a.get(k)?.lod[0]?.[0]?.geo, c = g?.attributes.color, l = g?.attributes.aSlot; if (!c || !l) return; for (let i = 0; i < c.count; i++) { const s = Math.round(l.getX(i)), si = s === 1 || (tela && s === 14 && l.getY(i) > 1); c.setY(i, si ? 0.3 : 0.62); c.setZ(i, si ? 0.85 : 0.16); } }

/** Moral: cada banda sabe cuántos eran y cuántos faltan. Al caer la mitad, los demás se rompen, y solo una vez. */
export class Moral {
  private b = Array.from({ length: 16 }, () => ({ n: 0, m: 0, rota: false })); private i = 0;
  nueva() { this.i = (this.i + 1) % this.b.length; const b = this.b[this.i]!; b.n = b.m = 0; b.rota = false; return this.i; }
  alta(i: number) { this.b[i]!.n++; }
  /** Cae uno. Devuelve si a los que quedan les entra el pánico. */
  baja(i: number) { const b = this.b[i]!; b.m++; return !b.rota && b.n > 1 && b.m * 2 >= b.n; }
  rompe(i: number) { const b = this.b[i]!; if (b.rota) return false; b.rota = true; return true; }
}

/** Adónde quiere ir uno que vuela, respecto a la nave: delante, a la derecha, arriba; con qué viveza, y si dispara. */
export const Meta = { s: 0, x: 0, y: 0, w: 3, tiro: false, pica: 0 };

/** Avispas: un banco de peces. Van en bola, todas con el mismo rumbo y un pelo de retraso, y de golpe se abren en arco alrededor de la nave y se vuelven a cerrar. */
export function banco(t: number, i: number, n: number, lado: number, aire: number) {
  const T = t - i * 0.085, a = (i / n) * 6.2832 + T * 1.7, cx = 9 * lado * Math.sin(1.25 * T + 0.6 * Math.sin(2.5 * T)), alto = 1 - Math.abs(cx) / 9;
  const c = t < 1.5 ? 0 : (t - 1.5) % 3.5, o = suave(c, 1.35, 1.75) * (1 - suave(c, 2.7, 3.15)), r = 2.7 + (i % 3) * 0.7;
  const k = n > 1 ? i / (n - 1) : 0.5, b = -0.05 + k * 3.24, q = 1 - o;
  Meta.s = q * (12.5 + 3.5 * Math.sin(0.8 * T) + r * Math.sin(a * 2 + i)) + o * (6.5 + 2.2 * Math.sin(T * 3 + i)); Meta.x = q * (cx + r * 1.35 * Math.cos(a)) + o * 9.6 * Math.cos(b); Meta.y = q * (4.3 + 3.4 * alto + r * 0.8 * Math.sin(a)) + o * (2 + 6.4 * Math.sin(b)) + aire * 3.5;
  Meta.w = 3.5 + o * 1.6; Meta.tiro = o > 0.55; Meta.pica = 0;
}

/** Buitres: planean altos en círculos, se descuelgan en picado por un lado hasta rozarte y remontan. */
export function rapaz(t: number, seed: number, lado: number, aire: number) {
  const C = 4.5, u = t - 1.3, c = u < 0 ? 0 : u % C, d = (Math.floor(Math.max(0, u) / C) % 2 ? -1 : 1) * lado; Meta.tiro = false; Meta.pica = 0;
  if (c < 2.1) { Meta.s = 27 + 6 * Math.sin(t * 1.1 + seed); Meta.x = 10 * Math.cos(t * 1.1 + seed); Meta.y = 13.5 + Math.sin(t * 1.7) + aire * 2; Meta.w = 1.9; }
  else if (c < 3.05) { Meta.s = c < 2.5 ? 15 : 3; Meta.x = d * 9.4; Meta.y = c < 2.35 ? 9 : 2.3 + aire * 3; Meta.w = 4.4; Meta.tiro = c > 2.3; Meta.pica = 1; }
  else { Meta.s = 20; Meta.x = d * 13; Meta.y = 17; Meta.w = 2.7; }
}
