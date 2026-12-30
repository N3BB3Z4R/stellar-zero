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
const N = 640;
let atlas: THREE.DataTexture | null = null, relieve: THREE.DataTexture | null = null;
/** Dos dibujos gemelos. Atlas: R claridad con nervios, G tono propio de cada hoja, B brillo de nervio, A recorte. Relieve: RG hacia dónde se vence cada media hoja, B lo hondo que queda en el ramo. */
function pinta(): { atlas: THREE.DataTexture; relieve: THREE.DataTexture } {
  if (atlas && relieve) return { atlas, relieve }; const lienzo = () => { const c = document.createElement('canvas'); c.width = N * 4; c.height = N * 2; return c.getContext('2d', { willReadFrequently: true })!; }, g = lienzo(), h = lienzo(), los2 = [g, h], r = mulberry(4711), TAU = Math.PI * 2, K = N / 512;
  const color = (l: number, t: number, n = 0) => `rgb(${Math.round(Math.max(0, Math.min(1, l)) * 255)},${Math.round(t * 255)},${Math.round(n * 255)})`, normal = (x: number, y: number, o: number) => { const k = 1 / Math.max(1, Math.hypot(x, y)); return color(0.5 + 0.5 * x * k, 0.5 + 0.5 * y * k, o); };
  /** Hoja con su nervio: sale de (x, y) hacia el ángulo a. Cada mitad mira a su lado, la punta se vence y a las grandes les faltan bocados. */
  const hoja = (x: number, y: number, a: number, l: number, w: number, luz: number, tono = r(), hondo = 1) => {
    const ca = Math.cos(a), sa = Math.sin(a), ix = (r() - 0.5) * 0.9, iy = (r() - 0.5) * 0.9, curva = (r() - 0.5) * w * 0.9, forma = (c: CanvasRenderingContext2D, d: number) => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * 0.2, d * w * 1.3, l * 0.62, d * w * 1.05 + curva, l, curva); c.quadraticCurveTo(l * 0.5, curva * 0.3, 0, 0); c.fill(); };
    for (const c of los2) { c.save(); c.translate(x, y); c.rotate(a); }
    for (const d of [-1, 1]) { const q = g.createLinearGradient(0, 0, l, d * w * 0.5); q.addColorStop(0, color(luz * (d < 0 ? 0.92 : 0.66), tono)); q.addColorStop(0.55, color(luz * (d < 0 ? 1.1 : 0.84), tono)); q.addColorStop(1, color(luz * 1.02, Math.min(1, tono + 0.22))); g.fillStyle = q; forma(g, d);
      const n = h.createLinearGradient(0, 0, l, 0); for (const [t, tx] of [[0, -0.35], [0.5, 0.1], [1, 0.75]] as const) { const lx = tx * 0.6, ly = d * 0.62; n.addColorStop(t, normal(lx * ca - ly * sa + ix, lx * sa + ly * ca + iy, hondo * (0.72 + 0.28 * t))); } h.fillStyle = n; forma(h, d); }
    g.strokeStyle = color(luz * 1.4, tono, 1); g.lineWidth = Math.max(1, w * 0.08); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, curva * 0.3, l * 0.97, curva * 0.98); g.stroke();
    if (w > 13) { g.lineWidth = Math.max(0.7, w * 0.028); for (let i = 1; i < 8; i++) for (const s of [-1, 1]) { const u = l * i / 9, k = w * Math.sin(Math.PI * Math.min(1, i / 9 * 0.95 + 0.06)) * 0.8, m = curva * (i / 9) ** 2; g.beginPath(); g.moveTo(u, m); g.quadraticCurveTo(u + l * 0.05, m + s * k * 0.6, u + l * 0.11, m + s * k); g.stroke(); } }
    if (w > 17) { const n = Math.floor(r() * 3.4); for (let i = 0; i < n; i++) { const u = l * (0.25 + r() * 0.6), s = r() < 0.5 ? -1 : 1, q = w * (0.1 + r() * 0.16), e = w * Math.sin(Math.PI * u / l) * (0.55 + r() * 0.5); for (const c of los2) { c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.ellipse(u, s * e, q * 1.4, q, r() * 0, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; } } }
    for (const c of los2) c.restore();
  };
  const en = (k: number, f: () => void) => { for (const c of los2) { c.save(); c.translate((k % 4) * N, Math.floor(k / 4) * N); c.beginPath(); c.rect(3, 3, N - 6, N - 6); c.clip(); c.scale(K, K); } f(); for (const c of los2) c.restore(); };
  const tallo = (x0: number, y0: number, x1: number, y1: number, w: number, comba = 12) => { g.strokeStyle = color(0.3, 0.95, 0.4); h.strokeStyle = normal(0, 0, 0.7); for (const c of los2) { c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + comba, (y0 + y1) / 2, x1, y1); c.stroke(); } };
  const borra = (f: (c: CanvasRenderingContext2D) => void) => { for (const c of los2) { c.globalCompositeOperation = 'destination-out'; f(c); c.globalCompositeOperation = 'source-over'; } };
  en(CELDA.rama, () => { tallo(256, 508, 262, 60, 7); for (let i = 0; i < 17; i++) { const t = i / 17, y = 480 - t * 400, s = i % 2 ? 1 : -1; hoja(258, y, s > 0 ? -0.5 - t * 0.6 : Math.PI + 0.5 + t * 0.6, 215 * (1 - t * 0.45), 34 * (1 - t * 0.3), 0.5 + r() * 0.4); } hoja(262, 90, -Math.PI / 2, 88, 24, 0.85); });
  /** Ramo: una rama que entra por abajo, se abre en varas y lleva las hojas en rosetas al final de cada una. Entre vara y vara hay hueco. */
  const ramo = (varas: number, l0: number, por: number, abre: number) => {
    const P: [number, number, number, number][] = []; tallo(256, 512, 256, 250, 9, 8); for (let i = 0; i < varas; i++) { const t = i / (varas - 1), d = i % 2 ? 1 : -1, y0 = 470 - t * 215, a = -Math.PI / 2 + d * (abre * (1 - t * 0.85) + (r() - 0.5) * 0.25), L = (150 + 85 * Math.sin(Math.PI * (0.25 + t * 0.6))) * (0.82 + r() * 0.3), x1 = 256 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L * 0.95; tallo(256, y0, x1, y1, 5, d * 10); for (const [u, k] of [[0.62, 0.8], [1, 1]] as const) P.push([256 + (x1 - 256) * u + (r() - 0.5) * 16, y0 + (y1 - y0) * u + (r() - 0.5) * 16, a, k]); if (r() < 0.7) { const b = a + (r() < 0.5 ? -1 : 1) * 0.75, l2 = L * 0.42; tallo(256 + (x1 - 256) * 0.55, y0 + (y1 - y0) * 0.55, 256 + (x1 - 256) * 0.55 + Math.cos(b) * l2, y0 + (y1 - y0) * 0.55 + Math.sin(b) * l2, 3.5, 4); P.push([256 + (x1 - 256) * 0.55 + Math.cos(b) * l2, y0 + (y1 - y0) * 0.55 + Math.sin(b) * l2, b, 0.8]); } }
    for (let c = 0; c < 3; c++) for (const [x, y, a, k] of P) { const tono = r() * 0.8, n = Math.round(por / 3); for (let i = 0; i < n; i++) { const b = a + (i / n - 0.5) * 5.2 + (r() - 0.5) * 0.8, l = l0 * k * (1.12 - c * 0.17) * (0.75 + r() * 0.45), q = 8 * r(); hoja(x + Math.cos(b) * q, y + Math.sin(b) * q, b, l, l * 0.2, 0.26 + c * 0.24 + r() * 0.2, Math.min(1, tono + r() * 0.2), 0.35 + c * 0.32); } } };
  en(CELDA.copa, () => ramo(11, 58, 12, 1.15)); en(CELDA.copa2, () => ramo(8, 84, 9, 1.35));
  en(CELDA.helecho, () => { tallo(256, 508, 256, 22, 6); for (let i = 0; i < 34; i++) { const t = i / 34, y = 470 - t * 440, l = 228 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)) ** 0.8; for (const s of [-1, 1]) { const a = s > 0 ? -0.42 - t * 0.35 : Math.PI + 0.42 + t * 0.35, luz = 0.5 + r() * 0.3; for (let k = 0; k < 9; k++) { const u = l * (k + 0.6) / 9.5; for (const e of [-1, 1]) hoja(256 + Math.cos(a) * u, y + Math.sin(a) * u, a + e * 1.05, 25 * (1 - k / 13), 5.4, luz + r() * 0.12, 0.35 + r() * 0.2); } g.strokeStyle = color(0.42, 0.7, 0.5); g.lineWidth = 2; g.beginPath(); g.moveTo(256, y); g.lineTo(256 + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } } });
  en(CELDA.colgante, () => { for (let i = 0; i < 6; i++) { const x = 50 + i * 82 + (r() - 0.5) * 30, L = 170 + r() * 330; tallo(x, 0, x + (r() - 0.5) * 40, L, 3); for (let y = 8; y < L; y += 17) hoja(x + (r() - 0.5) * 8, y, Math.PI / 2 + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.8), 46 * (1 - y / L * 0.55) * (0.7 + r() * 0.5), 11, 0.35 + r() * 0.5); } });
  // la platanera: nervio grueso, venas finísimas de lado a lado, el limbo rajado por el viento y el canto seco
  en(CELDA.platano, () => { hoja(256, 506, -Math.PI / 2, 496, 112, 0.74, 0.3); g.lineWidth = 1; for (let i = 0; i < 90; i++) { const y = 490 - i * 5.2; g.strokeStyle = color(i % 2 ? 0.86 : 0.55, 0.3, 0.3); for (const s of [-1, 1]) { const w = 108 * Math.sin(Math.PI * Math.min(1, i / 92 + 0.03)); g.beginPath(); g.moveTo(256, y); g.quadraticCurveTo(256 + s * w * 0.6, y - 10, 256 + s * w * 0.93, y - 34); g.stroke(); } } g.strokeStyle = color(0.95, 0.4, 1); g.lineWidth = 9; g.beginPath(); g.moveTo(256, 506); g.lineTo(256, 30); g.stroke(); for (let i = 0; i < 19; i++) { const s = r() < 0.5 ? -1 : 1, y = 110 + r() * 330, z = 24 + r() * 45, q = 5 + r() * 13; borra((c) => { c.beginPath(); c.moveTo(256 + s * z, y); c.lineTo(256 + s * 150, y - 40); c.lineTo(256 + s * 150, y - 40 - q); c.fill(); }); } });
  en(CELDA.corazon, () => { for (const s of [-1, 1]) for (const c of los2) { const q = c.createLinearGradient(256, 0, 256 + s * 230, 0); if (c === g) { q.addColorStop(0, color(s > 0 ? 0.9 : 0.62, 0.45)); q.addColorStop(0.8, color(s > 0 ? 0.74 : 0.52, 0.45)); q.addColorStop(1, color(0.66, 0.8)); } else { q.addColorStop(0, normal(-s * 0.55, -0.1, 0.8)); q.addColorStop(0.45, normal(s * 0.1, 0, 1)); q.addColorStop(1, normal(s * 0.75, 0.2, 1)); } c.fillStyle = q; c.beginPath(); c.moveTo(256, 470); c.bezierCurveTo(256 + s * 120, 530, 256 + s * 285, 400, 256 + s * 215, 250); c.bezierCurveTo(256 + s * 170, 140, 256 + s * 60, 90, 256, 8); c.fill(); }
    g.strokeStyle = color(1, 0.45, 1); g.lineWidth = 8; g.beginPath(); g.moveTo(256, 500); g.lineTo(256, 20); g.stroke(); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const y = 455 - i * 48; g.lineWidth = 3.5; g.strokeStyle = color(1, 0.45, 1); g.beginPath(); g.moveTo(256, y); g.quadraticCurveTo(256 + s * 100, y - 16, 256 + s * (215 - i * 15), y - 82); g.stroke(); g.lineWidth = 1; g.strokeStyle = color(0.95, 0.45, 0.4); for (let k = 1; k < 6; k++) { const u = k / 6; g.beginPath(); g.moveTo(256 + s * 190 * u, y - 12 - 50 * u * u); g.lineTo(256 + s * (190 * u + 26), y - 50 - 50 * u * u); g.stroke(); } }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = 425 - i * 52, w = 48 + r() * 30; borra((c) => { c.save(); c.translate(256 + s * (166 - i * 9), y - 40); c.rotate(-s * 0.62); c.beginPath(); c.ellipse(0, 0, w, 10, 0, 0, TAU); c.fill(); c.restore(); }); } });
  en(CELDA.hierba, () => { for (let i = 0; i < 46; i++) { const x = 256 + (r() - 0.5) * 150, a = -Math.PI / 2 + (r() - 0.5) * 1.15; hoja(x, 510, a, 250 + r() * 240, 9 + r() * 7, 0.35 + r() * 0.55); } });
  // lo transparente toma el color medio de la hoja: al alejarse no sale un ribete negro
  const saca = (c: CanvasRenderingContext2D, m: number[]) => { const D = c.getImageData(0, 0, N * 4, N * 2).data, s = new Uint8Array(D.length); s.set(D); for (let i = 0; i < s.length; i += 4) if (s[i + 3]! < 8) { s[i] = m[0]!; s[i + 1] = m[1]!; s[i + 2] = m[2]!; } const t = new THREE.DataTexture(s, N * 4, N * 2, THREE.RGBAFormat); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };
  atlas = saca(g, [130, 128, 20]); relieve = saca(h, [128, 128, 190]); return { atlas, relieve };
}

/** Junta tarjetas curvas en una mata. La normal es la de la masa, no la de cada tarjeta: así la copa se ilumina como un volumen. */
export class Mata {
  P: number[] = []; N: number[] = []; U: number[] = []; F: number[] = []; T: number[] = []; I: number[] = [];
  /** Tarjeta que nace en `o` hacia `d`, con la cara mirando a `n`; `cae`, cuánto se vence la punta. */
  tarjeta(celda: number, o: P3, d: P3, n: P3, largo: number, ancho: number, cae = 0.25, tramos = 3, masa?: (p: P3) => P3, ao = 0.4, llana = false) {
    const D = d.clone().normalize(), X = v3().crossVectors(D, n).normalize(), Z = v3().crossVectors(X, D).normalize(), b = this.P.length / 3;
    for (let i = 0; i <= tramos; i++) for (const e of llana ? [-1, 1] : [-1, 0, 1]) { const t = i / tramos, p = o.clone().addScaledVector(D, largo * t).addScaledVector(X, e * ancho / 2).addScaledVector(Z, -Math.abs(e) * ancho * 0.13); p.y -= cae * largo * t * t; this.P.push(p.x, p.y, p.z); const m = masa ? masa(p) : Z.clone().addScaledVector(X, e * 0.3).normalize(); this.N.push(m.x, m.y, m.z);
      this.T.push(D.x, D.y, D.z); this.U.push(((celda % 4) + 0.5 + e * 0.49) / 4, (Math.floor(celda / 4) + 0.995 - t * 0.99) / 2); this.F.push(t, ao + (1 - ao) * Math.min(1, t * 1.3)); }
    for (let i = 0; i < tramos; i++) for (let e = 0, k = llana ? 2 : 3; e < k - 1; e++) { const a = b + i * k + e; this.I.push(a, a + 1, a + k, a + 1, a + k + 1, a + k); }
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('aFlex', new THREE.Float32BufferAttribute(this.F, 2)); g.setAttribute('aTan', new THREE.Float32BufferAttribute(this.T, 3)); g.setIndex(this.I); return g; }
}
const fuera = (c: P3, k: number) => (p: P3) => p.clone().sub(c).multiplyScalar(k).add(v3(0, 0.25, 0)).normalize();
const ramillete = (n: number, sem: number, cae: number, [l, w]: [number, number], tramos = 2) => { const m = new Mata(), r = mulberry(sem), c = v3(0, -0.5, 0); for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 1.3, a = i * 2.4 + r() * 0.5, q = Math.sqrt(Math.max(0, 1 - y * y)), d = v3(Math.cos(a) * q, y, Math.sin(a) * q), lado = v3(-Math.sin(a), 0, Math.cos(a)), arr = v3().crossVectors(lado, d).normalize(), g = (r() - 0.5) * 1.9, k = arr.multiplyScalar(arr.y < 0 ? -Math.cos(g) : Math.cos(g)).addScaledVector(lado, Math.sin(g)); m.tarjeta(i % 3 === 1 ? CELDA.copa2 : CELDA.copa, d.clone().multiplyScalar(0.06), d, k, l * (0.8 + r() * 0.35), w * (0.85 + r() * 0.3), cae * (0.6 + r() * 0.8), tramos, fuera(c, 1), 0.3, true); } return m.geo(); };
/** Las matas que hay. Todas miden uno: la escala la pone cada ejemplar. */
export const MATAS: Record<string, () => THREE.BufferGeometry> = {
  /** ramillete de copa: ramos que nacen juntos y se abren hacia arriba y a los lados, cada uno girado a su aire */ copa: () => ramillete(13, 3, 0.18, [1.08, 0.95]),
  /** ramillete vencido, de los que cuelgan */ lloron: () => ramillete(11, 9, 0.62, [1.25, 0.72]),
  /** lo mismo para lejos, con siete ramos sin doblar */ lejos: () => ramillete(7, 5, 0.12, [1.25, 1.35], 1),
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
  const nr: V = varying(normalize(gira((TSL as any).normalGeometry))), D2 = pinta(), t: V = texture(D2.atlas, uv()), rl: V = texture(D2.relieve, uv()), tg: V = varying(gira(attribute('aTan', 'vec3'))), P: V = positionWorld, l: V = length(P.sub(cameraPosition)).toVar(), sol: V = varying(farShadowAt(w0)), tinte: V = varying(iC.xyz), ao: V = varying(fl.y), az: V = varying(sin(dot(iP.xyz, vec3(1.7, 3.1, 2.3))).mul(0.5).add(0.5));
  const base: V = mix(vec3(0.02, 0.054, 0.018), vec3(0.075, 0.115, 0.026), t.g.mul(0.65).add(az.mul(0.35))), c: V = base.mul(t.r.mul(1.35).add(0.22)).add(vec3(0.05, 0.07, 0.02).mul(t.b)).mul(tinte).mul(ao.mul(0.75).add(0.25)).mul(rl.z.mul(1.15).add(0.05)).toVar();
  // cada media hoja mira a su lado: unas cogen el sol, otras lo dejan pasar y otras quedan en sombra
  const masa: V = normalize(nr).toVar(), dt: V = normalize(tg).toVar(), lt: V = normalize(cross(dt, masa).add(vec3(0.0001, 0, 0))), nv: V = rl.xy.sub(0.5).mul(2).mul(smoothstep(420, 60, l).mul(0.75).add(0.35)), n: V = normalize(masa.add(lt.mul(nv.x)).sub(dt.mul(nv.y))).toVar(), v: V = normalize(P.sub(cameraPosition)).toVar();
  m.colorNode = c; m.alphaTestNode = float(0.42); m.opacityNode = t.a.mul(l.mul(0.0035).add(1)).mul(smoothstep(1.5, 6, l)); m.roughnessNode = mix(float(0.54), float(0.74), smoothstep(30, 200, l)).sub(t.b.mul(0.1)); m.metalnessNode = float(0);
  m.normalNode = normalize(n.transformDirection(cameraViewMatrix));
  const con: V = max(dot(v, uSun), 0), arr: V = n.y.mul(0.5).add(0.5), pasa: V = pow(con, 2.5).mul(0.75).add(max(dot(n, uSun).negate(), 0).mul(0.42)).add(0.03).mul(sol).mul(rl.z.mul(rl.z));
  const luz: V = vec3(0.32, 0.7, 0.06).mul(t.r.mul(0.7).add(0.3)).mul(t.b.mul(-0.35).add(1)).mul(c.g.mul(9)).mul(uFogSun).mul(pasa).mul(0.8).toVar();
  m.emissiveNode = c.mul(uZen.mul(arr.mul(1.1).add(0.12)).add(uFogCol.mul(arr.mul(0.42).add(0.08)))).add(luz.div(luz.g.mul(1.6).add(1)) /* a contraluz pleno se queda en verde y oro, sin quemarse */); return m;
}
