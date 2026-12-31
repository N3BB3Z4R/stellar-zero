// Marca de caída: el mismo aro que late de los cráteres de la Luna (render/crater.ts), en los demás mapas. Va pintado sobre la losa en la que se va a tocar suelo si se mantiene lo que se está pulsando (el sitio lo da src/sim/aterriza.ts). Sobre un hueco no hay nada.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uBeat } from '../render/materials.ts';
import type { Aterriza } from '../sim/aterriza.ts';
import { muelle } from '../render/soltura.ts';
const { abs, float, fract, smoothstep, uniform, uv, vec3, vec4 } = TSL as any;
const NX = 4, NS = 8;

export class Diana {
  mesh: THREE.Mesh; fuerza = uniform(0);
  private s = 0; private x = 0; private y = 0; private yb = 0; private k = 0; /** La marca persigue su sitio sobre la losa; lo que se mueva la losa va aparte. */ private ms = { x: 0, v: 0 }; private mx = { x: 0, v: 0 }; private my = { x: 0, v: 0 }; private mb = { x: 0, v: 0 }; private mk = { x: 0, v: 0 }; private ml = { x: 0, v: 0 }; /** Rato que lleva sin sitio, y si se está yendo para salir en otro. */ private sin = 0; private salta = false; private id = -1; private o = new THREE.Vector3(); private c = new THREE.Vector3(); private pos: THREE.BufferAttribute;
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
    const hay = ver && A.hay && A.vuelo > 0.35 && A.falta > 0.12, { ms, mx, my, mb, mk, ml } = this; if (!ver) { mk.x = mk.v = 0; this.sin = 9; this.salta = false; }
    // un hueco que asoma un instante al corregir no la apaga: espera una décima donde estaba
    this.sin = hay ? 0 : this.sin + dt; const q = 1 - Math.min(1, A.falta / 0.6), pega = 9 + 21 * q * q; // cuanto menos queda, más clavada va
    if (hay) { const os = A.s - A.bs, ox = A.x - A.bx, oy = A.y - A.by; if (mk.x < 0.03) { ms.x = os; mx.x = ox; my.x = oy; mb.x = A.yb; ms.v = mx.v = my.v = mb.v = 0; ml.x = 0.55; ml.v = 0; this.id = A.id; this.salta = false; } else if (Math.abs(os + A.bs - this.s) > 45 || Math.abs(oy + A.by - this.y) > 6) this.salta = true; else this.salta = false;
      if (!this.salta) { if (A.id !== this.id) { ms.x = this.s - A.bs; mx.x = this.x - A.bx; my.x = this.y - A.by; } muelle(ms, os, pega, dt); muelle(mx, ox, pega, dt); muelle(my, oy, pega, dt); muelle(mb, A.yb, pega, dt); this.id = A.id; this.s = ms.x + A.bs; this.x = mx.x + A.bx; this.y = my.x + A.by; this.yb = mb.x; } }
    // entra abriéndose y se va sin dar parpadeos; si el sitio nuevo está muy lejos, se apaga aquí y sale allí
    const on = (hay || (this.sin < 0.1 && A.falta > 0.12)) && !this.salta; muelle(mk, on ? 1 : 0, on ? 15 : this.salta ? 34 : 20, dt); muelle(ml, 1, 11, dt); this.k = Math.max(0, Math.min(1, mk.x)); this.fuerza.value = this.k; this.mesh.visible = this.k > 0.02; if (!this.mesh.visible) return;
    const { s, x, y, yb, c, o, pos: P } = this, w = Math.min(13, 3.5 + Math.max(0, s - nave) * 0.022) * ml.x, l = w * 2.6; en(s, x, y, c); this.mesh.position.copy(c);
    for (let j = 0, i = 0; j <= NS; j++) for (let k = 0; k <= NX; k++, i++) { const ds = l * (1 - (2 * j) / NS), dx = w * ((2 * k) / NX - 1); en(s + ds, x + dx, y + yb * ds + 0.15, o); /* hacia la cámara por su propio rayo: en pantalla queda en el mismo sitio y no la tapa el relieve de la nieve ni el de las losas */ const L = o.distanceTo(cam); o.lerp(cam, Math.min(14, L * 0.3) / L).sub(c); P.setXYZ(i, o.x, o.y, o.z); }
    P.needsUpdate = true;
  }
}
