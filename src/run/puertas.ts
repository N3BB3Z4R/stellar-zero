// Las puertas de La Huida: dos arcos sobre la pista y, encima de cada uno, la pieza que da pasar por él. Se elige conduciendo. Todo se crea al cargar.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { float, smoothstep, texture, time, uniform, uv } from 'three/tsl';
import { L } from '../ui/i18n.ts';
import { chapa, tinta } from './armas.ts';
import { dibujo } from './dibujos.ts';
import { TIPO, type ModId, type Tipo } from './mods.ts';
import type { Sitio } from './sitios.ts';
type V = any; type Curva = { at(s: number, x: number, y: number, o: Float64Array | number[], f?: boolean): unknown };
const COLOR: Record<Tipo, string> = { arma: '#ff7a3c', casco: '#5fd3ff', motor: '#ffcf4a', alas: '#7be08a', rara: '#cf8bff', fusion: '#b8f4ff' }, ALTO = 9, PW = 720, PH = 460, PM = 11.5, HM = (PM * PH) / PW;
const ESTILO = '.n{fill:#22343c;stroke:#ece6d8;stroke-width:1.6}.n.s{fill:none;opacity:.7}.e{fill:#b3201a;stroke:#ffb09c;stroke-width:1.2}.k{fill:#06131a;stroke:#ece6d8;stroke-width:1}.t{stroke:#ece6d8;stroke-width:1;opacity:.55}.a{stroke:var(--c);stroke-width:3.8}.r{stroke:var(--c);stroke-width:5}.h{stroke:var(--c);stroke-width:1;opacity:.6}.f{fill:var(--c)}.c{fill:#fff6e0}.g{fill:var(--c);opacity:.5}.g2{fill:var(--c);opacity:.28}.g3{fill:var(--c);opacity:.14}';
export interface Puerta extends Sitio { ids: [ModId, ModId]; tomada: boolean }
interface Obra { q: Puerta; g: THREE.Group; holo: THREE.Mesh[]; tex: THREE.CanvasTexture; ve: V[]; sueltos: { dispose(): void }[] }
/** Cartel de una pieza: su dibujo, en grande, y qué hace en dos o tres palabras. */
function cartel(c: CanvasRenderingContext2D, id: ModId, x: number, listo: () => void) {
  const col = COLOR[TIPO[id]], fam = getComputedStyle(document.querySelector('.ec') ?? document.body).getPropertyValue('--cond') || 'sans-serif', F = 26, forma = () => { c.beginPath(); c.moveTo(x + F, 4); c.lineTo(x + PW - 4, 4); c.lineTo(x + PW - F, PH - 4); c.lineTo(x + 4, PH - 4); c.closePath(); };
  forma(); c.fillStyle = 'rgba(4,11,16,.92)'; c.fill(); c.fillStyle = col; c.fillRect(x + 8, PH - 22, PW - 38, 18);
  c.font = `700 104px ${fam}`; try { (c as any).fontStretch = 'condensed'; } catch { /* sin estrechar */ } c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff6ea'; const t = L.run.lema2[id]; let n = 104; while (n > 40 && c.measureText(t).width > PW - 70) { n -= 4; c.font = `700 ${n}px ${fam}`; } c.fillText(t, x + PW / 2 - 4, PH - 52);
  const im = new Image(), s = dibujo(id).replace(/^<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 92" width="720" height="552" fill="none" stroke-linejoin="round" stroke-linecap="round" style="--c:${col}"><style>${ESTILO}</style>`); im.onload = () => { const h = PH - 150; c.drawImage(im, x + (PW - (h * 120) / 92) / 2, 16, (h * 120) / 92, h); listo(); }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
}
export class Puertas {
  g = new THREE.Group(); l: Puerta[] = []; private o: Obra[] = []; private uLuz = uniform(1); private mt = chapa(0.5);
  constructor() { this.g.name = 'puertas'; }
  /** Levanta las puertas de un mapa. */
  monta(l: Puerta[], cu: Curva) { this.quita(); this.l = l; for (const q of l) this.o.push(this.obra(q, cu)); }
  private obra(q: Puerta, cu: Curva): Obra {
    const a = new Float64Array(12), g = new THREE.Group(), M = (q.x1 - q.x0) / 2, sueltos: { dispose(): void }[] = []; cu.at(q.s, q.x, q.y, a, true); g.matrixAutoUpdate = false; g.matrix.makeBasis(new THREE.Vector3(a[3], a[4], a[5]), new THREE.Vector3(a[6], a[7], a[8]), new THREE.Vector3(-a[9]!, -a[10]!, -a[11]!)).setPosition(a[0]!, a[1]!, a[2]!); g.matrixWorldNeedsUpdate = true;
    const caja = (w: number, h: number, d: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), P: THREE.BufferGeometry[] = [];
    // patas por fuera del suelo; la del medio cuelga del travesaño y no llega abajo: nunca tapa la pista ni parece un muro
    for (const d of [-1, 1]) { const col = new THREE.Color(COLOR[TIPO[q.ids[d < 0 ? 0 : 1]!]]).getHex(), X = d * (M + 0.9); P.push(tinta(caja(1.1, ALTO + 4, 1.5, X, ALTO / 2 - 2), 0x39464d), tinta(caja(1.7, 1.6, 2.2, X, -0.6), 0x8d877a), tinta(caja(0.16, ALTO - 0.6, 0.3, X - d * 0.62, ALTO / 2 + 0.2, 0.5), col, 6), tinta(caja(M + 1.4, 0.9, 1.5, (d * (M + 1.4)) / 2, ALTO + 0.45), 0x39464d), tinta(caja(M - 0.6, 0.16, 0.3, (d * (M + 0.4)) / 2, ALTO - 0.06, 0.5), col, 6), tinta(caja(0.5, 0.5, 2.2, d * M * 0.5, ALTO + 1.05), 0xb4ab99), tinta(caja(0.14, 2.6, 0.3, d * 0.34, ALTO - 1.3, 0.5), col, 6), tinta(caja(0.3, 0.05, 26, d * 0.28, 0.06, 13), col, 2.4)); }
    P.push(tinta(caja(0.46, 2.7, 1.2, 0, ALTO - 1.35), 0x39464d)); const geo = mergeGeometries(P)!; for (const p of P) p.dispose(); const marco = new THREE.Mesh(geo, this.mt); marco.frustumCulled = false; g.add(marco); sueltos.push(geo);
    const k = document.createElement('canvas'); k.width = PW * 2; k.height = PH; const c = k.getContext('2d')!, tex = new THREE.CanvasTexture(k); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true; sueltos.push(tex); const holo: THREE.Mesh[] = [], ve: V[] = [];
    q.ids.forEach((id, i) => {
      cartel(c, id, i * PW, () => { tex.needsUpdate = true; }); const d = i ? 1 : -1, col = new THREE.Color(COLOR[TIPO[id]]), pg = new THREE.PlaneGeometry(PM, HM).translate((d * PM) / 2, HM / 2, 0), u = pg.attributes.uv!; for (let n = 0; n < u.count; n++) u.setX(n, (u.getX(n) + i) / 2);
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), t: V = texture(tex); m.fog = false; m.depthTest = false; m.colorNode = t.xyz.mul(this.uLuz); m.opacityNode = t.w; const h = new THREE.Mesh(pg, m); h.position.set(d * 0.4, ALTO + 1.6, 0); h.renderOrder = 60; h.frustumCulled = false; g.add(h); holo.push(h); sueltos.push(pg, m);
      // cortina de luz: cierra el arco por los bordes y deja ver la pista por el medio
      const cg = new THREE.PlaneGeometry(M - 0.5, ALTO - 0.3).translate((d * (M + 0.4)) / 2, ALTO / 2, 0), cm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), e: V = uniform(1), w: V = uv(), lados: V = smoothstep(0.34, 0.5, w.x.sub(0.5).abs()), techo: V = smoothstep(0.45, 1, w.y), raya: V = smoothstep(0.93, 1, w.y.mul(5).sub(time.mul(0.9)).fract()); cm.fog = false; cm.colorNode = (uniform(col) as V).mul(this.uLuz); cm.opacityNode = lados.mul(0.5).add(techo.mul(0.3)).add(raya.mul(0.12)).add(float(0.03)).mul(e).clamp(0, 1); const cor = new THREE.Mesh(cg, cm); cor.renderOrder = 5; cor.frustumCulled = false; g.add(cor); ve.push(e); sueltos.push(cg, cm);
    }); this.g.add(g); return { q, g, holo, tex, ve, sueltos };
  }
  /** Devuelve la puerta que se acaba de cruzar y por qué lado, o null. `s` y `x`, los de la nave. */
  cruza(s: number, x: number): { q: Puerta; id: ModId; lado: 0 | 1 } | null { for (const q of this.l) if (!q.tomada && s >= q.s && s < q.s + 60) { q.tomada = true; const lado = x < q.x ? 0 : 1, o = this.o.find((z) => z.q === q)!; o.ve[lado].value = 3; o.ve[1 - lado].value = 0.1; o.holo[1 - lado]!.visible = false; return { q, id: q.ids[lado]!, lado }; } return null; }
  /** La próxima que queda por cruzar. */
  proxima(s: number): Puerta | null { for (const q of this.l) if (!q.tomada && q.s > s - 1) return q; return null; }
  /** Todo lo que ofrece una puerta aún sin cruzar: la barra no lo lleva al máximo antes. */
  ofrece(): readonly ModId[] { return this.pend; } private pend: ModId[] = [];
  /** De lejos los carteles crecen: ocupan lo mismo en pantalla desde 280 m (2,5 s a fondo). */
  update(s: number, luz: number) { this.uLuz.value = luz; this.pend.length = 0; for (const o of this.o) { const d = o.q.s - s; if (!o.q.tomada && d > 0) this.pend.push(o.q.ids[0], o.q.ids[1]); o.g.visible = d < 700 && d > -40 && !(o.q.tomada && d > 5); const k = Math.min(10, Math.max(1, d / 28)); for (const h of o.holo) h.scale.setScalar(k); } }
  quita() { for (const o of this.o) { o.g.removeFromParent(); for (const q of o.sueltos) q.dispose(); } this.o.length = 0; this.l = []; }
  dispose() { this.quita(); this.g.removeFromParent(); this.mt.dispose(); }
}
