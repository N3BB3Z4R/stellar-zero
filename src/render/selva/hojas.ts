// Follaje de la Selva: un atlas de hojas dibujado al cargar, matas de tarjetas curvas instanciadas y un solo material que las mece con el viento, las aparta al pasar la nave y deja pasar el sol a través.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mulberry } from '../geo.ts';
import { uFogCol, uFogSun, uSun, uZen } from '../environment.ts';
import { farShadowAt } from '../farshadow.ts';
import { shared } from '../shared.ts';
const { attribute, cameraPosition, cameraViewMatrix, cross, dot, exp, float, length, max, mix, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, texture, time, uv, varying, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Dónde va la nave (xyz) y hacia dónde: las hojas se apartan y se quedan temblando en su estela. */
export const uNave = shared(new THREE.Vector3(0, -9999, 0)), uRumbo = shared(new THREE.Vector3(0, 0, -1));

/** Celdas del atlas (4 × 2). */
export const CELDA = { rama: 0, copa: 1, helecho: 2, colgante: 3, platano: 4, corazon: 5, copa2: 6, hierba: 7 } as const;
const N = 512;
let atlas: THREE.DataTexture | null = null;
/** R claridad con nervios, G tono propio de cada hoja, B brillo de nervio, A recorte. */
function pinta(): THREE.DataTexture {
  if (atlas) return atlas; const c = document.createElement('canvas'); c.width = N * 4; c.height = N * 2; const g = c.getContext('2d', { willReadFrequently: true })!, r = mulberry(4711), TAU = Math.PI * 2;
  const color = (l: number, t: number, n = 0) => `rgb(${Math.round(Math.max(0, Math.min(1, l)) * 255)},${Math.round(t * 255)},${Math.round(n * 255)})`;
  /** Hoja con su nervio: sale de (x, y) hacia el ángulo a. */
  const hoja = (x: number, y: number, a: number, l: number, w: number, luz: number, tono = r()) => {
    g.save(); g.translate(x, y); g.rotate(a); const q = g.createLinearGradient(0, -w, 0, w); q.addColorStop(0, color(luz * 1.12, tono)); q.addColorStop(0.49, color(luz * 0.92, tono)); q.addColorStop(0.51, color(luz * 0.74, tono)); q.addColorStop(1, color(luz * 0.9, tono)); g.fillStyle = q;
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.22, -w * 1.25, l * 0.7, -w * 0.95, l, 0); g.bezierCurveTo(l * 0.7, w * 0.95, l * 0.22, w * 1.25, 0, 0); g.fill(); g.strokeStyle = color(luz * 1.35, tono, 1); g.lineWidth = Math.max(1, w * 0.09); g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.95, 0); g.stroke();
    if (w > 15) { g.lineWidth = Math.max(0.7, w * 0.03); for (let i = 1; i < 7; i++) for (const s of [-1, 1]) { const u = l * i / 8, h = w * Math.sin(Math.PI * Math.min(1, i / 8 * 0.95 + 0.06)) * 0.78; g.beginPath(); g.moveTo(u, 0); g.quadraticCurveTo(u + l * 0.05, s * h * 0.6, u + l * 0.1, s * h); g.stroke(); } } g.restore();
  };
  const en = (k: number, f: () => void) => { g.save(); g.translate((k % 4) * N, Math.floor(k / 4) * N); g.beginPath(); g.rect(3, 3, N - 6, N - 6); g.clip(); f(); g.restore(); };
  const tallo = (x0: number, y0: number, x1: number, y1: number, w: number) => { g.strokeStyle = color(0.3, 0.95, 0.4); g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 12, (y0 + y1) / 2, x1, y1); g.stroke(); };
  en(CELDA.rama, () => { tallo(256, 508, 262, 60, 7); for (let i = 0; i < 17; i++) { const t = i / 17, y = 480 - t * 400, s = i % 2 ? 1 : -1; hoja(258, y, s > 0 ? -0.5 - t * 0.6 : Math.PI + 0.5 + t * 0.6, 215 * (1 - t * 0.45), 40 * (1 - t * 0.3), 0.5 + r() * 0.4); } hoja(262, 90, -Math.PI / 2, 88, 26, 0.85); });
  const copa = (n: number, l0: number, hueco: number) => { for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 205 * (0.86 + 0.14 * Math.sin(a * 5 + hueco)), x = 256 + Math.cos(a) * q, y = 256 + Math.sin(a) * q; hoja(x, y, a + (r() - 0.5) * 1.7, l0 * (0.7 + r() * 0.6), l0 * 0.24, 0.24 + 0.72 * (i / n) * (0.7 + r() * 0.3)); } };
  en(CELDA.copa, () => copa(330, 52, 0)); en(CELDA.copa2, () => copa(150, 78, 2));
  en(CELDA.helecho, () => { tallo(256, 508, 256, 22, 6); for (let i = 0; i < 34; i++) { const t = i / 34, y = 470 - t * 440, l = 228 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)) ** 0.8; for (const s of [-1, 1]) { const a = s > 0 ? -0.42 - t * 0.35 : Math.PI + 0.42 + t * 0.35, luz = 0.5 + r() * 0.3; for (let k = 0; k < 9; k++) { const u = l * (k + 0.6) / 9.5; for (const e of [-1, 1]) hoja(256 + Math.cos(a) * u, y + Math.sin(a) * u, a + e * 1.05, 25 * (1 - k / 13), 5.4, luz + r() * 0.12, 0.35 + r() * 0.2); } g.strokeStyle = color(0.42, 0.7, 0.5); g.lineWidth = 2; g.beginPath(); g.moveTo(256, y); g.lineTo(256 + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } } });
  en(CELDA.colgante, () => { for (let i = 0; i < 6; i++) { const x = 50 + i * 82 + (r() - 0.5) * 30, L = 170 + r() * 330; tallo(x, 0, x + (r() - 0.5) * 40, L, 3); for (let y = 8; y < L; y += 17) hoja(x + (r() - 0.5) * 8, y, Math.PI / 2 + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.8), 46 * (1 - y / L * 0.55) * (0.7 + r() * 0.5), 13, 0.35 + r() * 0.5); } });
  en(CELDA.platano, () => { hoja(256, 506, -Math.PI / 2, 496, 118, 0.74, 0.3); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 15; i++) { const s = r() < 0.5 ? -1 : 1, y = 110 + r() * 320; g.beginPath(); g.moveTo(256 + s * (24 + r() * 30), y); g.lineTo(256 + s * 150, y - 40); g.lineTo(256 + s * 150, y - 52 - r() * 9); g.fill(); } });
  en(CELDA.corazon, () => { for (const s of [-1, 1]) { const q = g.createLinearGradient(256, 0, 256 + s * 230, 0); q.addColorStop(0, color(s > 0 ? 0.9 : 0.62, 0.45)); q.addColorStop(1, color(s > 0 ? 0.7 : 0.5, 0.45)); g.fillStyle = q; g.beginPath(); g.moveTo(256, 470); g.bezierCurveTo(256 + s * 120, 530, 256 + s * 285, 400, 256 + s * 215, 250); g.bezierCurveTo(256 + s * 170, 140, 256 + s * 60, 90, 256, 8); g.fill(); } g.strokeStyle = color(1, 0.45, 1); g.lineWidth = 8; g.beginPath(); g.moveTo(256, 500); g.lineTo(256, 20); g.stroke(); g.lineWidth = 3.5; for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const y = 455 - i * 48; g.beginPath(); g.moveTo(256, y); g.quadraticCurveTo(256 + s * 100, y - 16, 256 + s * (215 - i * 15), y - 82); g.stroke(); }
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = 425 - i * 52; g.save(); g.translate(256 + s * (152 - i * 9), y - 34); g.rotate(-s * 0.62); g.beginPath(); g.ellipse(0, 0, 62, 9, 0, 0, TAU); g.fill(); g.restore(); } });
  en(CELDA.hierba, () => { for (let i = 0; i < 46; i++) { const x = 256 + (r() - 0.5) * 150, a = -Math.PI / 2 + (r() - 0.5) * 1.15; hoja(x, 510, a, 250 + r() * 240, 9 + r() * 7, 0.35 + r() * 0.55); } });
  const D = g.getImageData(0, 0, N * 4, N * 2).data, s = new Uint8Array(D.length); s.set(D); // lo transparente toma el color medio de la hoja: al alejarse no sale un ribete negro
  for (let i = 0; i < s.length; i += 4) if (s[i + 3]! < 8) { s[i] = 130; s[i + 1] = 128; s[i + 2] = 20; }
  atlas = new THREE.DataTexture(s, N * 4, N * 2, THREE.RGBAFormat); atlas.flipY = false; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter; atlas.anisotropy = 4; atlas.needsUpdate = true; return atlas;
}

/** Junta tarjetas curvas en una mata. La normal es la de la masa, no la de cada tarjeta: así la copa se ilumina como un volumen. */
export class Mata {
  P: number[] = []; N: number[] = []; U: number[] = []; F: number[] = []; I: number[] = [];
  /** Tarjeta que nace en `o` hacia `d`, con la cara mirando a `n`; `cae`, cuánto se vence la punta. */
  tarjeta(celda: number, o: P3, d: P3, n: P3, largo: number, ancho: number, cae = 0.25, tramos = 3, masa?: (p: P3) => P3, ao = 0.4) {
    const D = d.clone().normalize(), X = v3().crossVectors(D, n).normalize(), Z = v3().crossVectors(X, D).normalize(), b = this.P.length / 3;
    for (let i = 0; i <= tramos; i++) for (const e of [-1, 0, 1]) { const t = i / tramos, p = o.clone().addScaledVector(D, largo * t).addScaledVector(X, e * ancho / 2).addScaledVector(Z, -Math.abs(e) * ancho * 0.13); p.y -= cae * largo * t * t; this.P.push(p.x, p.y, p.z); const m = masa ? masa(p) : Z.clone().addScaledVector(X, e * 0.3).normalize(); this.N.push(m.x, m.y, m.z);
      this.U.push(((celda % 4) + 0.5 + e * 0.49) / 4, (Math.floor(celda / 4) + 0.995 - t * 0.99) / 2); this.F.push(t, ao + (1 - ao) * Math.min(1, t * 1.3)); }
    for (let i = 0; i < tramos; i++) for (let e = 0; e < 2; e++) { const a = b + i * 3 + e; this.I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('aFlex', new THREE.Float32BufferAttribute(this.F, 2)); g.setIndex(this.I); return g; }
}
const fuera = (c: P3, k: number) => (p: P3) => p.clone().sub(c).multiplyScalar(k).add(v3(0, 0.25, 0)).normalize();
/** Las matas que hay. Todas miden uno: la escala la pone cada ejemplar. */
export const MATAS: Record<string, () => THREE.BufferGeometry> = {
  /** bola de follaje de copa, de radio 1 */ copa: () => { const m = new Mata(), r = mulberry(3), c = v3(0, -0.35, 0); for (let i = 0; i < 15; i++) { const y = 1 - (i + 0.5) / 15 * 1.55, a = i * 2.4, q = Math.sqrt(Math.max(0, 1 - y * y)), n = v3(Math.cos(a) * q, y, Math.sin(a) * q), t = v3(-n.z, 0.15 + r() * 0.3, n.x).normalize(), o = n.clone().multiplyScalar(0.6).addScaledVector(t, -0.62); m.tarjeta(r() < 0.6 ? CELDA.copa : CELDA.copa2, o, t, n.clone().add(v3((r() - 0.5) * 0.7, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7)), 1.25, 1.25, 0.12, 1, fuera(c, 1), 0.85); } return m.geo(); },
  /** lo mismo para lejos, con seis tarjetas */ lejos: () => { const m = new Mata(), c = v3(0, -0.4, 0); for (let i = 0; i < 6; i++) { const a = i * 2.4, n = v3(Math.cos(a) * 0.75, 0.5 - (i % 3) * 0.35, Math.sin(a) * 0.75).normalize(), t = v3(-n.z, 0.1, n.x).normalize(); m.tarjeta(i % 2 ? CELDA.copa : CELDA.copa2, n.clone().multiplyScalar(0.45).addScaledVector(t, -0.9), t, n, 1.8, 1.7, 0.1, 1, fuera(c, 1), 0.85); } return m.geo(); },
  /** roseta de helecho */ helecho: () => { const m = new Mata(), r = mulberry(5); for (let i = 0; i < 9; i++) { const a = i * 2.399, e = 0.5 + (i % 4) * 0.27, d = v3(Math.cos(a), e, Math.sin(a)); m.tarjeta(CELDA.helecho, v3(0, 0, 0), d, v3(-Math.cos(a) * e, 1, -Math.sin(a) * e), 0.85 + r() * 0.35, 0.46, 0.5, 3, undefined, 0.35); } return m.geo(); },
  /** hojas grandes de platanera y de costilla de Adán */ grande: () => { const m = new Mata(), r = mulberry(8); for (let i = 0; i < 9; i++) { const a = i * 2.399, e = 0.7 + (i % 3) * 0.45, d = v3(Math.cos(a), e, Math.sin(a)); m.tarjeta(i % 3 ? CELDA.corazon : CELDA.platano, v3(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12), d, v3(-Math.cos(a) * e, 1, -Math.sin(a) * e), 0.75 + r() * 0.4, i % 3 ? 0.62 : 0.42, 0.42, 3, undefined, 0.45); } return m.geo(); },
  /** cortina que cuelga de una rama: nace arriba y cae uno */ colgante: () => { const m = new Mata(), r = mulberry(11); for (let i = 0; i < 5; i++) { const a = i * 1.26, n = v3(Math.cos(a), 0.1, Math.sin(a)); m.tarjeta(CELDA.colgante, v3(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12), v3((r() - 0.5) * 0.12, -1, (r() - 0.5) * 0.12), n, 0.8 + r() * 0.3, 0.42, 0, 2, undefined, 0.6); } return m.geo(); },
  /** mata baja de hierba y ramitas */ mata: () => { const m = new Mata(), r = mulberry(13); for (let i = 0; i < 9; i++) { const a = i * 2.399, d = v3(Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8); m.tarjeta(i % 3 ? CELDA.rama : CELDA.hierba, v3(0, 0, 0), d, v3(-Math.cos(a), 0.8, -Math.sin(a)), 0.7 + r() * 0.5, 0.6, 0.3, 2, undefined, 0.4); } return m.geo(); },
};
/** Ejemplares de una mata: sitio y escala, giro, color y cuánto se mueve. */
export class Siembra {
  p: number[] = []; q: number[] = []; c: number[] = []; get n() { return this.p.length / 4; }
  pon(p: P3, esc: number, q: THREE.Quaternion, col: [number, number, number], blando = 1) { this.p.push(p.x, p.y, p.z, esc); this.q.push(q.x, q.y, q.z, q.w); this.c.push(...col, blando); }
  malla(base: THREE.BufferGeometry, mat: THREE.Material) {
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(base.index); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]!); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(this.p), 4)); g.setAttribute('iQ', new THREE.InstancedBufferAttribute(new Float32Array(this.q), 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(this.c), 4)); g.instanceCount = this.n;
    const b = new THREE.Box3(), t = v3(); let e = 0; for (let i = 0; i < this.p.length; i += 4) { b.expandByPoint(t.set(this.p[i]!, this.p[i + 1]!, this.p[i + 2]!)); e = Math.max(e, this.p[i + 3]!); } g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += e * 1.6; g.boundingBox = b.expandByScalar(e * 1.6);
    const m = new THREE.Mesh(g, mat); m.name = 'follaje'; m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = false; return m;
  }
}
/** Piel de todas las hojas. */
export function pielHoja(): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), iP: V = attribute('iP', 'vec4'), iQ: V = attribute('iQ', 'vec4'), iC: V = attribute('iC', 'vec4'), fl: V = attribute('aFlex', 'vec2');
  const gira = (p: V): V => p.add(cross(iQ.xyz, cross(iQ.xyz, p).add(p.mul(iQ.w))).mul(2)), w0: V = gira(positionGeometry.mul(iP.w)).add(iP.xyz).toVar();
  // viento: el árbol se mece despacio, la hoja tiembla deprisa; y la nave las abre y las deja sacudiéndose en su estela
  const fase: V = dot(iP.xyz, vec3(0.031, 0.017, 0.043)), raf: V = sin(time.mul(0.55).add(fase.mul(0.35))).mul(0.5).add(0.6), d: V = w0.sub(uNave).toVar(), lo: V = dot(d, uRumbo).toVar(), lat: V = d.sub(uRumbo.mul(lo)), la: V = length(lat), cola: V = exp(la.mul(la).div(-420)).mul(mix(exp(lo.div(55)), exp(lo.div(-9)), smoothstep(-2, 2, lo))).clamp(0, 1).toVar();
  const bl: V = fl.x.mul(iC.w), mece: V = vec3(sin(time.mul(1.15).add(fase)), sin(time.mul(1.7).add(fase.mul(1.7))).mul(0.45), sin(time.mul(0.93).add(fase.mul(1.3)))).mul(raf).mul(iP.w.min(9)).mul(0.055), tiembla: V = sin(time.mul(7.5).add(fase.mul(9)).add(positionGeometry.x.mul(5))).mul(raf.mul(0.016).add(cola.mul(0.11))).mul(iP.w.min(6));
  m.positionNode = w0.add(mece.add(vec3(tiembla, tiembla.mul(0.7), tiembla.negate())).mul(bl)).add(lat.div(max(la, 0.5)).add(uRumbo.mul(0.55)).add(vec3(0, -0.15, 0)).mul(cola.mul(2.4)).mul(bl));
  const nr: V = varying(normalize(gira((TSL as any).normalGeometry))), t: V = texture(pinta(), uv()), P: V = positionWorld, l: V = length(P.sub(cameraPosition)).toVar(), sol: V = varying(farShadowAt(w0)), tinte: V = varying(iC.xyz), ao: V = varying(fl.y), az: V = varying(sin(dot(iP.xyz, vec3(1.7, 3.1, 2.3))).mul(0.5).add(0.5));
  const base: V = mix(vec3(0.02, 0.054, 0.018), vec3(0.075, 0.115, 0.026), t.g.mul(0.65).add(az.mul(0.35))), c: V = base.mul(t.r.mul(1.35).add(0.22)).add(vec3(0.05, 0.07, 0.02).mul(t.b)).mul(tinte).mul(ao.mul(0.75).add(0.25)).toVar();
  m.colorNode = c; m.alphaTestNode = float(0.42); m.opacityNode = t.a.mul(l.mul(0.0035).add(1)).mul(smoothstep(1.5, 6, l)); m.roughnessNode = float(0.55).sub(t.b.mul(0.12)); m.metalnessNode = float(0);
  m.normalNode = normalize(normalize(nr).transformDirection(cameraViewMatrix));
  const v: V = normalize(P.sub(cameraPosition)), con: V = max(dot(v, uSun), 0), arr: V = nr.y.mul(0.5).add(0.5), pasa: V = pow(con, 2.5).mul(0.85).add(max(dot(nr, uSun).negate(), 0).mul(0.22)).mul(sol);
  m.emissiveNode = c.mul(uZen.mul(arr.mul(1.1).add(0.12)).add(uFogCol.mul(arr.mul(0.42).add(0.08)))).add(vec3(0.3, 0.72, 0.07).mul(t.r.mul(0.7).add(0.3)).mul(c.g.mul(9)).mul(uFogSun).mul(pasa).mul(0.62)); return m;
}
