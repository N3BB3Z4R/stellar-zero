// Lo que la ballena le hace al hielo en «Escarcha»: antes de salir lo abomba y lo raja en dos surcos a los lados de la pista; al caer levanta un cráter de agua y una ola que voltea las placas como fichas. Por metros de la nave.
import * as THREE from 'three/webgpu';
import { mulberry } from '../render/geo.ts';
import { BOLA, Nubarron, RACIMO, SUELTO } from '../render/nubarron.ts';
import type { Presta } from '../render/propio.ts';
import { bloqueRoto, materialBloque } from './w2l1-bloques.ts';
import { CAE, COLA, NACE, SALE, SOPLO, TOCA, type Suelo } from './w2l1-ballena.ts';
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, SURCO = 220, FICHAS = 170, TROZOS = 60, NUBES = 54;
interface Placa { p: THREE.Vector3; m: number; d: number; r: number; e: THREE.Vector3; gy: number; k: number }
export class Rotura {
  readonly malla = new THREE.Group(); private I: THREE.InstancedMesh[]; readonly nube: Nubarron; private L: Placa[] = []; private at: number; private C = new THREE.Vector3(); private N = new THREE.Vector3(); private B = new THREE.Vector3(); private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private E = new THREE.Euler(); private S = new THREE.Vector3(); private P = new THREE.Vector3(); private az: number[] = [];
  /** `mar`: alto del hielo en un punto. */
  constructor(at: number, suelo: Suelo, mar: (x: number, z: number) => number, q: Presta) {
    this.at = at; const r = mulberry(515), n = SURCO + FICHAS + TROZOS, mat = materialBloque(); this.I = [1, 2, 3].map((k) => { const m = new THREE.InstancedMesh(bloqueRoto(k), mat, Math.ceil(n / 3)); m.name = 'hielo que se rompe'; m.frustumCulled = false; m.receiveShadow = true; m.userData.lejos = true; this.malla.add(m); return m; });
    const pon = (p: THREE.Vector3, m: number, d: number, dist: number, e: THREE.Vector3) => { p.y = mar(p.x, p.z); this.L.push({ p, m, d, r: dist, e, gy: r() * 6.28, k: r() }); };
    for (let i = 0; i < SURCO; i++) { const d = i % 2 ? 1 : -1, m = -430 + (Math.floor(i / 2) / (SURCO / 2)) * 440 + r() * 6, x = 25 + r() * r() * 26, w = 3.5 + r() * r() * 11; pon(suelo(at + m, d * x, new THREE.Vector3()), m, d, x, new THREE.Vector3(w, 1.6 + w * 0.16 + r(), w * (0.7 + r() * 0.6))); }
    suelo(at + CAE.m, CAE.x, this.C); this.C.y = mar(this.C.x, this.C.z);
    const h = new THREE.Vector3(); for (let i = 0; i < FICHAS;) { const a = r() * 6.283, R = 26 + Math.sqrt(r()) * 150, p = this.C.clone(); p.x += Math.cos(a) * R; p.z += Math.sin(a) * R; let cerca = 1e9; for (let m = -20; m < 660; m += 20) cerca = Math.min(cerca, suelo(at + m, 0, h).setY(0).distanceTo(this.S.set(p.x, 0, p.z))); const w = 8 + r() * 12; if (cerca < 24 + w) { if (r() < 0.02) i++; continue; } pon(p, 0, a, R, new THREE.Vector3(w, 1.8 + r() * 1.6, w * (0.7 + r() * 0.5))); i++; }
    suelo(at + NACE.m, NACE.x, this.N); this.N.y = mar(this.N.x, this.N.z); suelo(at + SOPLO.m, SOPLO.x, this.B); this.B.y = mar(this.B.x, this.B.z) + 8;
    for (let i = 0; i < TROZOS; i++) { const w = 2 + r() * r() * 8; pon(this.N.clone(), -1, r() * 6.283, r() * 24, new THREE.Vector3(w, 1.2 + w * 0.3, w * (0.6 + r() * 0.6))); }
    this.I.forEach((m, k) => (m.count = Math.ceil((this.L.length - k) / 3))); this.nube = new Nubarron(q.blasts.texs, NUBES); this.nube.claro.value.setRGB(0.5, 0.58, 0.64); this.nube.sombra.value.setRGB(0.24, 0.4, 0.5); this.nube.luz.value.setRGB(0.1, 0.24, 0.26); this.nube.brasa.value = 0; for (let i = 0; i < NUBES * 4; i++) this.az.push(r()); this.mueve(at, 0, this.C); this.malla.visible = false; this.nube.mesh.visible = false;
  }
  mueve(s: number, seg: number, cam: THREE.Vector3) {
    const x = s - this.at, on = x > -620 && x < 560, sopla = x > SOPLO.en && x < SOPLO.en + 200; this.malla.visible = on; if (!on && !sopla) { this.nube.mesh.visible = false; return; } const w = Math.max(0, x - TOCA), R = 20 + 190 * (1 - Math.exp(-w / 120));
    const z0 = x - SALE, w2 = Math.max(0, x - COLA), R2 = 14 + 170 * (1 - Math.exp(-w2 / 110)); // la salida y el coletazo
    if (on) this.L.forEach((b, i) => { let y: number, tx: number, tz: number, px = 0, pz = 0;
      if (i < SURCO) { const f = x + 135 - b.m, k = sm(0, 34, f), bota = Math.exp(-Math.max(0, f - 20) / 30) * Math.sin(Math.max(0, f - 20) * 0.11) * 2.2, cerca = sm(52, 25, b.r); y = -b.e.y * 0.7 + k * (1 + cerca * 5) + bota * k; tx = (b.k - 0.5) * 0.8 * k; tz = -b.d * k * (0.25 + cerca * 0.55); this.E.set(tx, b.gy * 0.12, tz); }
      else if (b.m < 0) { // lo que salta por los aires al salir; nunca llega a la pista
        const t = Math.max(0, z0 - b.k * 30) / 46, v = 34 + b.k * 30 - b.r * 0.6, sale = Math.min(39 - b.e.x * 0.6, 8 + b.r * 0.6 + t * (7 + b.k * 9)); y = z0 < 0 ? -8 : Math.max(-0.4, v * t - 13 * t * t); px = Math.cos(b.d) * sale; pz = Math.sin(b.d) * sale; const g = y > -0.3 ? t : v / 13; tx = g * (b.k - 0.5) * 5; tz = g * (b.gy / 6.28 - 0.5) * 5; this.E.set(tx, b.gy, tz); }
      else { const z = b.r - R, ola = w > 0 ? Math.exp(-((z / 24) ** 2)) * 15 * Math.exp(-w / 190) + (w2 > 0 ? Math.exp(-(((b.r - R2) / 18) ** 2)) * 11 * Math.exp(-w2 / 150) : 0) : 0, tras = w > 0 ? sm(8, -40, z) : 0, inc = w > 0 ? (-z / 24) * ola * 0.075 : 0; y = -0.3 + ola + tras * Math.sin(seg * 1.7 + b.k * 9) * 0.9; tx = Math.sin(b.d) * inc + tras * (b.k - 0.5) * 0.7; tz = -Math.cos(b.d) * inc + tras * (0.5 - b.gy / 6.28) * 0.6; this.E.set(tx, b.gy, tz); }
      this.I[i % 3]!.setMatrixAt(Math.floor(i / 3), this.M.compose(this.P.set(b.p.x + px, b.p.y + y, b.p.z + pz), this.Q.setFromEuler(this.E), b.e)); }); if (on) for (const m of this.I) m.instanceMatrix.needsUpdate = true;
    // la corona de agua: sube de golpe, se abre y se desploma en niebla
    const N = this.nube.L, cae = w > 0, c = cae ? this.C : sopla ? this.B : this.N, e = cae ? 1 : 0.62, W = cae ? w : sopla ? x - SOPLO.en : Math.max(0, z0); for (let i = 0; i < NUBES; i++) { const p = N[i]!, a = this.az[i * 4]! * 6.283, h = this.az[i * 4 + 1]!, t0 = this.az[i * 4 + 2]! * 26, t = Math.max(0, W - t0) / 40, alto = (i % 3 ? 52 + h * 34 : 20 + h * 14) * e, v = alto * 1.55 * t - alto * 0.62 * t * t, r = 12 + ((i % 3 ? 16 : 40) * (1 - Math.exp(-t * 0.9)) + h * 8) * e, ab = sopla ? 0.3 : 1;
      p.x = c.x + Math.cos(a) * r * ab; p.z = c.z + Math.sin(a) * r * ab; p.y = c.y + Math.max(2, v); p.r = ((i % 3 ? 7 : 12) + 11 * (1 - Math.exp(-t))) * (cae ? 1 : sopla ? 0.5 : 0.75); p.h = 1.25; p.capa = [BOLA, RACIMO, SUELTO][i % 3]!; p.f = 8 + Math.min(1, t / 4) * 48; p.gira = a + t * 0.15; p.op = W > t0 ? 0.95 * sm(0, 0.12, t) * (1 - (cae ? sm(0.8, 1.7, t) : sm(1.8, 4, t))) : 0; p.rompe = Math.min(0.85, t * 0.2); p.calor = 0; }
    this.nube.pinta(cam);
  }
  tira() { (this.I[0]!.material as THREE.Material).dispose(); for (const m of this.I) { m.geometry.dispose(); m.dispose(); } }
}
