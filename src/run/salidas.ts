// Las dos salidas de La Huida, sobre la propia meta: a la izquierda la segura y a la derecha la dura, siempre igual. Se elige conduciendo. Todo se crea al cargar.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { float, smoothstep, sin, texture, time, uniform, uv } from 'three/tsl';
import { L } from '../ui/i18n.ts';
import type { Level } from '../sim/types.ts';
import { chapa, tinta } from './armas.ts';
type V = any; type Curva = { at(s: number, x: number, y: number, o: Float64Array | number[], f?: boolean): unknown };
const ALTO = 15, PW = 720, PH = 400, PM = 11.5, HM = (PM * PH) / PW, CIAN = '#46e0ff', ROJO = '#ff4a1c', HUESO = 0xd8ccae, HIERRO = 0x241c1a, OXIDO = 0x6b2a1c;

/** Las bocas de un mapa: metro, centro, media anchura y altura del suelo en la meta. Sin suelo ahí, no hay. */
export function bocas(lv: Level): { s: number; x: number; m: number; y: number } | null {
  const s = lv.length - 1, l = lv.blocks.filter((b) => b.role === 'floor' && !b.motion && !b.trigger && b.s0 <= s && b.s1 >= s); if (!l.length) return null;
  const x0 = Math.min(...l.map((b) => b.x0)), x1 = Math.max(...l.map((b) => b.x1)), b = l[0]!; return { s, x: (x0 + x1) / 2, m: (x1 - x0) / 2, y: b.y0 + ((b.y1 - b.y0) * (s - b.s0)) / Math.max(0.01, b.s1 - b.s0) };
}
/** La boca por la que se pasa: la más cercana, así que no hay forma de no elegir. */
export const boca = (x: number, centro: number): 'segura' | 'dura' => (x > centro ? 'dura' : 'segura');

/** Cartel: un dibujo que se entiende solo (flecha o calavera) y una o dos palabras. */
function cartel(c: CanvasRenderingContext2D, dura: boolean, x: number) {
  const col = dura ? ROJO : CIAN, fam = getComputedStyle(document.querySelector('.ec') ?? document.body).getPropertyValue('--cond') || 'sans-serif', F = 30;
  c.beginPath(); c.moveTo(x + F, 6); c.lineTo(x + PW - 6, 6); c.lineTo(x + PW - F, PH - 6); c.lineTo(x + 6, PH - 6); c.closePath(); c.fillStyle = dura ? 'rgba(26,6,3,.94)' : 'rgba(4,14,20,.92)'; c.fill(); c.lineWidth = 12; c.strokeStyle = col; c.stroke();
  const cx = x + PW / 2, texto = (t: string, y: number, n: number, color: string) => { c.font = `700 ${n}px ${fam}`; try { (c as any).fontStretch = 'condensed'; } catch { /* sin estrechar */ } while (n > 30 && c.measureText(t).width > PW - 80) { n -= 4; c.font = `700 ${n}px ${fam}`; } c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = color; c.fillText(t, cx, y); };
  const poli = (p: number[]) => { c.beginPath(); c.moveTo(p[0]!, p[1]!); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!); c.closePath(); c.fill(); };
  if (!dura) { c.fillStyle = CIAN; poli([cx, 20, cx + 96, 104, cx + 40, 104, cx + 40, 176, cx - 40, 176, cx - 40, 104, cx - 96, 104]); texto(L.run.salidas.segura, 294, 118, '#f2fdff'); c.fillStyle = CIAN; c.fillRect(x + 40, 308, PW - 80, 70); texto(L.run.salidas.vida, 364, 68, '#04202a'); return; }
  c.fillStyle = '#f4e6c4'; c.beginPath(); c.arc(cx, 92, 72, Math.PI * 0.82, Math.PI * 2.18); c.lineTo(cx + 40, 176); c.lineTo(cx - 40, 176); c.closePath(); c.fill(); for (const d of [-1, 1]) { poli([cx + d * 58, 56, cx + d * 150, 40, cx + d * 176, 6 + 8, cx + d * 190, 74, cx + d * 66, 98]); }
  c.fillStyle = '#1a0603'; for (const d of [-1, 1]) poli([cx + d * 10, 90, cx + d * 56, 72, cx + d * 46, 120, cx + d * 16, 118]); poli([cx, 122, cx + 13, 146, cx - 13, 146]); for (const d of [-22, 0, 22]) c.fillRect(cx + d - 4, 152, 8, 26);
  texto(L.run.salidas.dura, 290, 128, '#ffd9a8'); c.fillStyle = ROJO; c.fillRect(x + 40, 308, PW - 80, 70); texto(L.run.salidas.doble, 364, 68, '#fff');
}

export class Salidas {
  g = new THREE.Group(); /** centro, para saber por cuál se pasa */ x = 0; private s = 0; private hay = false; private uLuz = uniform(1); private mt = chapa(0.5); private sueltos: { dispose(): void }[] = []; private holo: THREE.Mesh[] = []; private ve: V[] = []; private cadenas: THREE.Object3D[] = []; private calavera: THREE.Object3D | null = null; private t = 0; private cogida = false;
  constructor() { this.g.name = 'salidas'; }
  monta(lv: Level, cu: Curva): boolean {
    this.quita(); const q = bocas(lv); if (!q) return false; this.hay = true; this.s = q.s; this.x = q.x; const M = q.m, a = new Float64Array(12); cu.at(q.s, q.x, q.y, a, true); const g = this.g; g.matrixAutoUpdate = false; g.matrix.makeBasis(new THREE.Vector3(a[3], a[4], a[5]), new THREE.Vector3(a[6], a[7], a[8]), new THREE.Vector3(-a[9]!, -a[10]!, -a[11]!)).setPosition(a[0]!, a[1]!, a[2]!); g.matrixWorldNeedsUpdate = true;
    const caja = (w: number, h: number, d: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), P: THREE.BufferGeometry[] = [], cian = new THREE.Color(CIAN).getHex(), rojo = new THREE.Color(ROJO).getHex();
    const liso = (l: THREE.BufferGeometry[]) => { const n = l.map((p) => (p.index ? p.toNonIndexed() : p)), geo = mergeGeometries(n)!; for (let i = 0; i < l.length; i++) { l[i]!.dispose(); if (n[i] !== l[i]) n[i]!.dispose(); } this.sueltos.push(geo); return geo; };
    const malla = (geo: THREE.BufferGeometry, en: THREE.Object3D = g) => { const m = new THREE.Mesh(geo, this.mt); m.frustumCulled = false; en.add(m); return m; };
    // la segura: limpia, blanca y cian, con galones que apuntan hacia delante
    P.push(tinta(caja(2.4, ALTO + 4, 1.6, -M - 1.5, ALTO / 2 - 2), 0xe8eef0), tinta(caja(0.9, ALTO - 0.4, 0.3, -M - 0.9, ALTO / 2, 0.9), cian, 6), tinta(caja(M + 2.7, 2.2, 1.6, -(M + 2.7) / 2, ALTO + 1.1), 0xe8eef0), tinta(caja(M + 0.4, 0.8, 0.3, -M / 2 - 0.2, ALTO + 0.1, 0.95), cian, 6), tinta(caja(0.3, 0.06, 40, -M + 0.3, 0.07, 20), cian, 3), tinta(caja(0.3, 0.06, 40, -0.5, 0.07, 20), 0xffffff, 2.2));
    for (let k = 0; k < 3; k++) for (const d of [-1, 1]) P.push(tinta(new THREE.BoxGeometry(4.2, 0.7, 0.3).rotateZ(d * -0.72).translate(-M / 2 + d * 1.5, ALTO - 1.4 - k * 1.6, 0.5), k === 1 ? 0xffffff : cian, 5));
    // la dura: chatarra de saqueadores, pinchos, cuernos y braseros
    P.push(tinta(caja(3, ALTO + 4, 2.4, M + 1.8, ALTO / 2 - 2), HIERRO), tinta(caja(0.9, ALTO - 0.4, 0.3, M + 0.9, ALTO / 2, 1.3), rojo, 7), tinta(caja(M + 3.3, 3, 2.4, (M + 3.3) / 2, ALTO + 1.5), HIERRO), tinta(caja(M + 0.4, 0.8, 0.3, M / 2 + 0.2, ALTO + 0.1, 1.35), rojo, 7), tinta(caja(0.34, 0.06, 40, M - 0.3, 0.07, 20), rojo, 3.4), tinta(caja(0.34, 0.06, 40, 0.5, 0.07, 20), rojo, 3.4));
    P.push(tinta(caja(1.3, ALTO - 3, 1.7, 0, ALTO / 2 + 3.5), HIERRO)); // la del medio cuelga, nunca llega abajo
    const n = Math.max(5, Math.round(M / 1.5)); for (let i = 0; i <= n; i++) { const x = 0.7 + ((M - 0.4) * i) / n, h = i % 2 ? 2.2 : 3.4; P.push(tinta(new THREE.ConeGeometry(0.6, h, 5).rotateX(Math.PI).translate(x, ALTO - h / 2, 0.4), HUESO), tinta(caja(1.3, 1, 2.7, x, ALTO + 1.5 + (i % 2) * 0.4), OXIDO)); }
    for (let i = 0; i < 5; i++) P.push(tinta(new THREE.ConeGeometry(0.75, 3.4, 5).rotateZ(-Math.PI / 2).translate(M + 4.8, 2 + i * 2.8, 0), HUESO));
    const cuerno = (bx: number, by: number, d: number, e: number) => { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(bx, by, 0), new THREE.Vector3(bx + d * 4.2 * e, by + 0.2 * e, 0), new THREE.Vector3(bx + d * 4.4 * e, by + 4.6 * e, 0)); for (let i = 0; i < 6; i++) { const p = c.getPoint(i / 6), r = c.getPoint((i + 1) / 6), v = r.clone().sub(p), l = v.length(), q2 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); P.push(tinta(new THREE.CylinderGeometry((0.85 * e * (6 - i - 1)) / 6 + 0.04, (0.85 * e * (6 - i)) / 6 + 0.04, l * 1.05, 7).applyQuaternion(q2).translate((p.x + r.x) / 2, (p.y + r.y) / 2, 0), i < 4 ? HUESO : 0x8a3a20)); } };
    cuerno(M + 2.5, ALTO + 2.8, 1, 2);
    for (const x of [M + 1.8, 2]) P.push(tinta(new THREE.CylinderGeometry(1.4, 0.8, 1.4, 8).translate(x, ALTO + 3.7, 0.4), OXIDO), tinta(new THREE.CylinderGeometry(1.15, 1.15, 0.2, 8).translate(x, ALTO + 4.45, 0.4), 0xff9a2a, 6));
    malla(liso(P));
    // calavera que cabecea, con los ojos encendidos
    const K: THREE.BufferGeometry[] = [tinta(new THREE.SphereGeometry(1.5, 14, 10).scale(1, 0.95, 0.85).translate(0, 0.35, 0), HUESO), tinta(caja(1.6, 0.8, 1.3, 0, -0.95, 0.15), HUESO), tinta(new THREE.ConeGeometry(0.22, 0.5, 3).translate(0, -0.3, 1.3), 0x120806)];
    for (const d of [-1, 1]) K.push(tinta(new THREE.SphereGeometry(0.46, 10, 8).translate(d * 0.58, 0.3, 1.02), 0x120806), tinta(new THREE.SphereGeometry(0.24, 8, 6).translate(d * 0.55, 0.26, 1.38), 0xff5a14, 9)); for (const x of [-0.5, 0, 0.5]) K.push(tinta(caja(0.14, 0.62, 0.1, x, -0.98, 0.82), 0x120806));
    const cal = new THREE.Group(); cal.position.set(M / 2 + 0.5, ALTO + 0.9, 2.4); cal.scale.setScalar(2.1); malla(liso(K), cal); g.add(cal); this.calavera = cal;
    // cadenas con gancho que se balancean por los lados de la boca, sin tapar la pista
    const C: THREE.BufferGeometry[] = []; for (let i = 0; i < 8; i++) C.push(tinta(new THREE.TorusGeometry(0.22, 0.07, 5, 8).scale(1, 1.4, 1).rotateY(i % 2 ? Math.PI / 2 : 0).translate(0, -0.45 * i - 0.2, 0), 0x8d877a)); C.push(tinta(new THREE.TorusGeometry(0.5, 0.13, 6, 10, Math.PI * 1.5).rotateZ(Math.PI * 0.9).translate(0, -4.2, 0), 0xb4ab99)); const cad = liso(C);
    for (const [x, e] of [[M - 0.8, 1.9], [M - 3.6, 1.1], [1.8, 1.4]] as const) { const o = new THREE.Group(); o.position.set(x, ALTO - 0.2, 1.5); o.scale.setScalar(e); malla(cad, o); g.add(o); this.cadenas.push(o); }
    // llamas de los braseros
    const Fg: THREE.BufferGeometry[] = []; for (const x of [M + 1.8, 2]) for (const r of [0, Math.PI / 2]) Fg.push(new THREE.PlaneGeometry(3.8, 7).translate(0, 3.5, 0).rotateY(r).translate(x, ALTO + 4.4, 0.4)); const fg = mergeGeometries(Fg)!; for (const f of Fg) f.dispose();
    { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), w: V = uv(), ola: V = sin(w.y.mul(11).sub(time.mul(13))).mul(0.09).mul(w.y).add(sin(w.y.mul(23).sub(time.mul(21))).mul(0.05)), ancho: V = float(1).sub(w.y).mul(0.42).add(0.03), cuerpo: V = float(1).sub(w.x.sub(0.5).add(ola).abs().div(ancho)).max(0); m.fog = false; m.colorNode = (uniform(new THREE.Color(7, 1.9, 0.25)) as V).mul(cuerpo.mul(float(1).sub(w.y)).add(0.25)).mul(this.uLuz); m.opacityNode = cuerpo.mul(float(1).sub(w.y.mul(w.y))).clamp(0, 1); const f = new THREE.Mesh(fg, m); f.frustumCulled = false; f.renderOrder = 6; g.add(f); this.sueltos.push(fg, m); }
    // carteles y cortinas de luz
    const k = document.createElement('canvas'); k.width = PW * 2; k.height = PH; const c = k.getContext('2d')!; cartel(c, false, 0); cartel(c, true, PW); const tex = new THREE.CanvasTexture(k); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; this.sueltos.push(tex);
    [CIAN, ROJO].forEach((hex, i) => {
      const d = i ? 1 : -1, pg = new THREE.PlaneGeometry(PM, HM).translate((d * PM) / 2, HM / 2, 0), u = pg.attributes.uv!; for (let j = 0; j < u.count; j++) u.setX(j, (u.getX(j) + i) / 2);
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), t: V = texture(tex); m.fog = false; m.depthTest = false; m.colorNode = t.xyz.mul(this.uLuz); m.opacityNode = t.w; const h = new THREE.Mesh(pg, m); h.position.set(d * 0.5, 10.4, 2.6); h.renderOrder = 60; h.frustumCulled = false; g.add(h); this.holo.push(h); this.sueltos.push(pg, m);
      const cg = new THREE.PlaneGeometry(M - 0.4, ALTO - 0.2).translate((d * (M + 0.4)) / 2, ALTO / 2, 0), cm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), e: V = uniform(1), w: V = uv(), lados: V = smoothstep(0.3, 0.5, w.x.sub(0.5).abs()), techo: V = smoothstep(0.4, 1, w.y), raya: V = smoothstep(0.82, 1, (i ? w.y.mul(4).sub(time.mul(1.5)) : w.y.mul(4).add(w.x.sub(0.5).abs().mul(3)).sub(time.mul(1.5))).fract()); cm.fog = false; cm.colorNode = (uniform(new THREE.Color(hex).multiplyScalar(1.6)) as V).mul(this.uLuz); cm.opacityNode = lados.mul(0.5).add(techo.mul(0.35)).add(raya.mul(0.18)).add(float(0.05)).mul(e).clamp(0, 1); const cor = new THREE.Mesh(cg, cm); cor.renderOrder = 5; cor.frustumCulled = false; g.add(cor); this.ve.push(e); this.sueltos.push(cg, cm);
    });
    g.visible = false; return true;
  }
  /** Al cruzar la meta: la elegida se enciende y la otra se apaga. */
  cruza(x: number): 'segura' | 'dura' { const q = boca(x, this.x), i = q === 'dura' ? 1 : 0; this.cogida = true; if (this.hay) { this.ve[i].value = 3.2; this.ve[1 - i].value = 0.1; this.holo[1 - i]!.visible = false; } return q; }
  /** `s`, el de la nave; `fuera`, ya está en el plano del portón, que no se toca. */
  update(dt: number, s: number, luz: number, fuera: boolean) {
    if (!this.hay) return; this.uLuz.value = luz; const d = this.s - s; this.g.visible = !fuera && d < 700 && d > -40; if (!this.g.visible) return; this.t += dt; const k = Math.min(9, Math.max(1, d / 30)); if (!this.cogida) for (const h of this.holo) h.scale.setScalar(k);
    this.cadenas.forEach((o, i) => { o.rotation.z = Math.sin(this.t * (2.3 + i * 0.5) + i * 2) * 0.22; o.rotation.x = Math.sin(this.t * 1.7 + i) * 0.1; }); if (this.calavera) { this.calavera.rotation.y = Math.sin(this.t * 2.1) * 0.35; this.calavera.position.y = ALTO + 0.9 + Math.sin(this.t * 4.2) * 0.3; }
  }
  quita() { this.hay = this.cogida = false; this.g.visible = false; this.g.clear(); for (const q of this.sueltos) q.dispose(); this.sueltos.length = this.holo.length = this.ve.length = this.cadenas.length = 0; this.calavera = null; }
  dispose() { this.quita(); this.g.removeFromParent(); this.mt.dispose(); }
}
