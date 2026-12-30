// Marca de caída: el mismo aro que late de los cráteres de la Luna (render/crater.ts), en los demás mapas. Va pintado sobre la losa en la que se va a tocar suelo si se mantiene lo que se está pulsando (el sitio lo da src/sim/aterriza.ts). Sobre un hueco no hay nada.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uBeat } from '../render/materials.ts';
import type { Aterriza } from '../sim/aterriza.ts';
const { abs, float, fract, smoothstep, uniform, uv, vec3, vec4 } = TSL as any;
const NX = 4, NS = 8;

export class Diana {
  mesh: THREE.Mesh; fuerza = uniform(0);
  private s = 0; private x = 0; private y = 0; private yb = 0; private k = 0; private o = new THREE.Vector3(); private c = new THREE.Vector3(); private pos: THREE.BufferAttribute;
  constructor() {
    const g = new THREE.PlaneGeometry(2, 2, NX, NS).rotateX(-Math.PI / 2), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); m.name = 'diana'; m.fog = false;
    this.pos = g.attributes.position as THREE.BufferAttribute; this.pos.setUsage(THREE.DynamicDrawUsage);
    // borde, un círculo que se cierra a compás y el punto. Suma luz, como en la Luna, y apaga algo lo de debajo: si no, sobre la nieve no se ve
    const d = uv().sub(0.5).mul(2).length(), k = fract(uBeat).oneMinus(), a = smoothstep(0.1, 0.03, abs(d.sub(0.86))).add(smoothstep(0.07, 0.02, abs(d.sub(k.mul(0.6).add(0.15)))).mul(float(0.6))).add(smoothstep(0.12, 0.07, d)).min(1).mul(this.fuerza).toVar();
    m.colorNode = vec4(vec3(0.3, 4.2, 3.2).mul(k.mul(0.7).add(0.7)).mul(a), a.mul(0.6));
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'diana'; this.mesh.renderOrder = 3; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  /** `en` pasa de pista a mundo. Se pega a la pista punto a punto: en curvas, cuestas y tubos sigue el suelo. `nave` es el metro de la nave: como en la Luna, el aro crece un poco cuanto más lejos cae y se apaga justo antes de tocar. */
  pon(A: Aterriza, ver: boolean, dt: number, nave: number, cam: THREE.Vector3, en: (s: number, x: number, y: number, o: THREE.Vector3) => THREE.Vector3) {
    const si = ver && A.hay && A.vuelo > 0.35 && A.falta > 0.18; if (!ver) this.k = 0; if (si) { const q = this.k < 0.02 || Math.abs(A.s - this.s) > 40 || Math.abs(A.y - this.y) > 8 ? 1 : 1 - Math.exp(-22 * dt); this.s += (A.s - this.s) * q; this.x += (A.x - this.x) * q; this.y += (A.y - this.y) * q; this.yb += (A.yb - this.yb) * q; }
    this.k += ((si ? 1 : 0) - this.k) * (1 - Math.exp(-(si ? 24 : 16) * dt)); this.fuerza.value = this.k; this.mesh.visible = this.k > 0.02; if (!this.mesh.visible) return;
    const { s, x, y, yb, c, o, pos: P } = this, w = Math.min(13, 3.5 + Math.max(0, s - nave) * 0.022), l = w * 2.6; en(s, x, y, c); this.mesh.position.copy(c);
    for (let j = 0, i = 0; j <= NS; j++) for (let k = 0; k <= NX; k++, i++) { const ds = l * (1 - (2 * j) / NS), dx = w * ((2 * k) / NX - 1); en(s + ds, x + dx, y + yb * ds + 0.15, o); /* hacia la cámara por su propio rayo: en pantalla queda en el mismo sitio y no la tapa el relieve de la nieve ni el de las losas */ const L = o.distanceTo(cam); o.lerp(cam, Math.min(14, L * 0.3) / L).sub(c); P.setXYZ(i, o.x, o.y, o.z); }
    P.needsUpdate = true;
  }
}
