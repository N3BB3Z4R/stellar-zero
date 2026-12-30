// Las cuatro placas de blindaje: una por cada 25 % de escudo. Saltan partidas en dos con el golpe y vuelven dentro de un contorno de luz añil.
// Van fundidas en la malla única de la nave (ship.ts): aquí solo se mueven sus nodos, así que no cuestan ni un dibujo más.
import * as THREE from 'three/webgpu';
import type { State } from '../sim/types.ts';
import { T } from '../sim/tuning.ts';
import type { Particles } from '../fx/particles.ts';
import { PLACA } from './piezas.ts';

const NADA = 1e-4, { exp, max, min, random, floor } = Math, AZUL = new THREE.Color(1.1, 1.7, 12), ORO = new THREE.Color(11, 4.6, 1), A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion();
const suave = (x: number) => { const q = max(0, min(1, x)); return q * q * (3 - 2 * q); };
/** Clases de brillo que lee casco.ts: esmalte, luz. */
const TIPO: Record<string, number> = { ice: 0, glow: 1, glow2: 1 };
interface Trozo { o: THREE.Object3D; p0: THREE.Vector3; q0: THREE.Quaternion; v: THREE.Vector3; eje: THREE.Vector3; w: number; t: number }
interface Hueco { trozos: Trozo[]; marco: THREE.Object3D; puesta: boolean; /** lo que lleva de vuelta, de 0 a 1 */ q: number; luz: number; /** rebote al clavarse */ x: number; vx: number; lado: number; salta: boolean; clava: boolean }

export class Placas {
  private luz: THREE.Vector4; private h: Hueco[] = []; private t0 = -1; private s0 = 0; private lado = 0; private model: THREE.Object3D;
  /** `luz` es el brillo de cada placa, compartido con el sombreador del casco. */
  constructor(model: THREE.Object3D, escena: THREE.Object3D, luz: THREE.Vector4) {
    this.model = model; this.luz = luz; model.add(escena); const nodo = (n: string) => { const o = escena.getObjectByName(n); if (!o) throw new Error(`placas.glb: falta ${n}`); return o; };
    escena.traverse((o: any) => { if (!o.isMesh) return; const k = TIPO[o.material.name.replace(/\.\d+$/, '')]; if (k === undefined) return; let p = o; while (!/^(placa|marco)\d/.test(p.name)) p = p.parent; const i = +p.name[5], n = o.geometry.attributes.position.count, m = new Float32Array(n * 3); for (let j = 0; j < n; j++) { m[j * 3] = i; m[j * 3 + 1] = k; } o.geometry.setAttribute('marca', new THREE.BufferAttribute(m, 3)); o.material = new THREE.MeshBasicMaterial({ name: 'steel' }); o.userData.clase = PLACA; });
    for (let i = 0; i < 4; i++) this.h.push({ trozos: ['a', 'b'].map((s) => { const o = nodo(`placa${i}${s}`); return { o, p0: o.position.clone(), q0: o.quaternion.clone(), v: new THREE.Vector3(), eje: new THREE.Vector3(), w: 0, t: -1 }; }), marco: nodo(`marco${i}`), puesta: true, q: 0, luz: 1, x: 0, vx: 0, lado: i % 2 ? 1 : -1, salta: false, clava: false });
  }
  /** Lado del último golpe: de ahí saltará la placa. */
  golpe(lado: number) { this.lado = lado; }
  private casa(p: Trozo) { if (p.o.parent !== this.model) this.model.add(p.o); p.t = -1; p.o.position.copy(p.p0); p.o.quaternion.copy(p.q0); }
  /** De las que cumplen, la mejor: primero la del lado pedido y, a igualdad, la de detrás, que es la que más se ve. */
  private elige(puesta: boolean, lado: number): Hueco | undefined { let r: Hueco | undefined, m = -1; this.h.forEach((h, i) => { if (h.puesta !== puesta) return; const k = (h.lado === lado ? 4 : 0) + (i > 1 ? 2 : 0) + h.q * 8 + random(); if (k > m) { m = k; r = h; } }); return r; }
  private suelta(h: Hueco, root: THREE.Object3D, v: number) {
    h.puesta = false; h.q = 0; h.salta = true; h.x = h.vx = 0;
    h.trozos.forEach((p, i) => { root.attach(p.o); p.t = 0; const f = i ? 1 : 0.45; p.v.set(h.lado * (4 + 5 * f + random() * 2), 3.5 + 3 * random() + (1 - i) * 2, 3 + v * 0.06); p.eje.set(random() - 0.5, random() - 0.5, (random() - 0.5) * 1.5 + h.lado * 1.2).normalize(); p.w = 8 + random() * 9; });
  }
  /** Al reaparecer el reloj sigue: hay que decirle que coloque las placas de una vez. */ rearma() { this.t0 = -1; }
  update(st: State, k: number, root: THREE.Object3D) {
    const T1 = T.placa, llenas = min(4, floor(st.shield / T1 + 1e-4)), resto = llenas < 4 ? st.shield / T1 - llenas : 0, sube = st.shield > this.s0 + 1e-6; this.s0 = st.shield; let n = 0; for (const h of this.h) if (h.puesta) n++;
    // partida nueva o rebobinada: como esté el escudo, sin aspavientos
    if (this.t0 < 0 || st.t < this.t0) { while (n > llenas) { this.elige(true, 0)!.puesta = false; n--; } while (n < llenas) { this.elige(false, 0)!.puesta = true; n++; } for (const h of this.h) { h.q = h.x = h.vx = 0; h.luz = 1; h.salta = h.clava = false; for (const p of h.trozos) this.casa(p); } } this.t0 = st.t;
    while (n > llenas) { this.suelta(this.elige(true, this.lado || (random() < 0.5 ? -1 : 1))!, root, st.v); n--; }
    const vuelve = n < llenas || (sube && resto > 0.02) ? this.elige(false, 0) : undefined;
    this.h.forEach((h, i) => {
      if (h === vuelve) { h.q = n < llenas ? h.q + k * 3 : max(h.q, resto * 0.92); if (h.q >= 1) { h.q = 0; h.puesta = h.clava = true; h.luz = 7; h.vx = -5; for (const p of h.trozos) this.casa(p); } } else if (!h.puesta) h.q = max(0, h.q - k * 1.5);
      h.vx += (-900 * h.x - 26 * h.vx) * k; h.x += h.vx * k; h.luz += ((h.puesta ? 1 : 1.2 + 2.2 * h.q) - h.luz) * (1 - exp(-5 * k)); this.luz.setComponent(i, h.luz);
      const m = h.q > 0.001 ? 1 + 0.75 * (1 - suave(h.q * 1.9)) ** 2 : NADA; h.marco.scale.setScalar(m); h.marco.position.copy(h.trozos[0]!.p0); if (h.q > 0.001) h.marco.position.y += (1 - suave(h.q * 1.6)) * 0.35;
      const r = suave((h.q - 0.42) / 0.55); h.trozos.forEach((p, j) => {
        if (p.t >= 0) { // suelta por el aire: el viento se la lleva hacia atrás
          p.t += k; p.v.z += (st.v * 1.15 + 6) * k; p.v.y -= 24 * k; p.o.position.addScaledVector(p.v, k); p.o.quaternion.premultiply(Q.setFromAxisAngle(p.eje, p.w * k)); if (st.mode === 0 && p.o.position.y < 0.12 && p.v.y < 0) { p.o.position.y = 0.12; p.v.y *= -0.45; p.w *= 1.3; }
          if (p.t < 1.15 && h.q < 0.4 && !h.puesta) return; this.casa(p);
        }
        // media placa entra por cada lado y se junta en la costura
        p.o.scale.setScalar(h.puesta ? 1 : r > 0 ? 0.3 + 0.7 * r : NADA); p.o.position.copy(p.p0); const f = h.puesta ? 0 : (1 - r) ** 2; p.o.position.x += h.lado * (j ? 0.8 : -0.1) * f; p.o.position.y += 0.5 * f + h.x;
      });
    });
    this.lado = 0;
  }
  /** Chispas de las que saltan y de las que se clavan. */
  chispas(P: Particles, dt: number, run: THREE.Vector3, U: THREE.Vector3) {
    for (const h of this.h) {
      if (h.salta || h.clava) { this.model.localToWorld(A.copy(h.trozos[0]!.p0)); P.emit({ p: A, n: h.salta ? 300 : 150, v: B.copy(run).multiplyScalar(h.salta ? 0.72 : 0.93).addScaledVector(U, 3), vel: h.salta ? 10 : 6, spread: h.salta ? 0.35 : 0.5, color: h.salta ? ORO : AZUL, size: 0.045, life: h.salta ? 0.6 : 0.35, grav: 22, drag: 0.6, stretch: 0.035 }); if (h.salta) P.emit({ p: A, n: 160, v: B, vel: 9, spread: 0.5, color: AZUL, size: 0.05, life: 0.4, grav: 6, drag: 1.4, stretch: 0.03 }); h.salta = h.clava = false; }
      for (const p of h.trozos) if (p.t >= 0) { const n = floor(260 * dt + random()); if (n) P.emit({ p: p.o.getWorldPosition(A), n, v: B.copy(run).multiplyScalar(0.6), vel: 2, spread: 0.12, color: ORO, size: 0.035, life: 0.4, grav: 14, drag: 0.7, stretch: 0.03 }); }
    }
  }
}
