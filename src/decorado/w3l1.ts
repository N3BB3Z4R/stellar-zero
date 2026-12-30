// La cumbre: templo sobre un mar de nubes al salir el sol. Las columnas del guion (bloques `propio`) están de pie, se vencen hacia delante según el metro de la nave y, caídas, son la pista.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Block } from '../sim/types.ts';
import { blockOffset } from '../sim/sim.ts';
import { ARQ } from '../render/arquitectura.ts';
import type { Taller } from '../render/caida.ts';
import { escultura } from '../render/esculturas.ts';
import { uFogCol, uFogSun, uSun } from '../render/environment.ts';
import { box, prep, v3 } from '../render/mega.ts';
import type { Propio, Sitio } from '../render/propio.ts';
import { shared } from '../render/shared.ts';
const { cameraPosition, dot, float, length, max, mix, mx_noise_float, normalize, positionWorld, pow, smoothstep, time, vec3 } = TSL as any;
type Pieza = Parameters<Taller['gigante']>[0][number];
const PIEDRA = 0xffe2bc, sube = (k: number) => Math.max(0, Math.min(1, k)), ALTO = 26;

export const sitio: Sitio = {
  cielo: 0, sin: ['vistas', 'siembra'], piezas: [...new Set(Object.values(ARQ.sillares!).flatMap((q: any) => q.piezas ?? q.pieza ?? []))] as string[],
  look: { arq: 'sillares', line: 0xc4f0ff, sun: [-0.62, 0.24, -0.75], sunCol: 0xffb274, sunI: 13, zenith: 0x2a5cae, fog: 0x9aa6d8, fogSun: 0xffb884, fogD: 0.00045, fogH: 0.004, fogBase: -80, weather: 'motes', acts: [{ at: 0, sunCol: 0xff9460, sunI: 9, fogSun: 0xff9a70, fog: 0x7f86c4 }, { at: 0.45 }, { at: 1, sunCol: 0xffd6a0, sunI: 16, fogSun: 0xffd0a0 }] },
};

const cilindro = (r0: number, r1: number, L: number, d: number, y: number, n = 20) => new THREE.CylinderGeometry(r0, r1, L, n, 1).rotateX(-Math.PI / 2).translate(0, y, -d - L / 2);
/** Columna tumbada: nace en el origen, va hacia -z y se pisa en y = 0. Fuste a tambores, basa, capitel y una senda plana con el filo encendido. */
function tumbada(b: Block, r: () => number): Pieza[] {
  const L = b.s1 - b.s0, W = b.x1 - b.x0, R = W * 0.56, y = -R - 0.15, P: Pieza[] = [], pon = (slot: string, g: THREE.BufferGeometry, tint = 0xfff2dc, tile = 9) => P.push({ slot, g: prep(g, r()), tint, tile }), n = Math.round(L / 13);
  for (let i = 0; i < n; i++) pon('sandstone', cilindro(R * (0.97 + r() * 0.03), R, L / n - 0.7, (i * L) / n + 0.35, y), i % 3 ? 0xfff2dc : 0xe6d2b4);
  pon('sandstone', cilindro(R * 0.9, R * 0.9, L - 1, 0.5, y, 12), 0xb89a78); pon('brass', cilindro(R * 1.16, R * 1.16, 2.4, 3, y - R * 0.2)); pon('brass', cilindro(R * 1.16, R * 1.16, 2.4, L - 8, y - R * 0.2));
  for (let i = 0; i < n; i++) pon('sand', box(W, 4, L / n - 0.5, v3(0, -2, (-(i + 0.5) * L) / n)), i % 2 ? 0xffffff : 0xf0dcc0, 8);
  for (const d of [-1, 1]) pon('glow', box(0.35, 0.3, L - 2, v3(d * (W / 2 - 0.2), 0.02, -L / 2)));
  return P;
}

const monta: Propio = (t, q) => {
  const { lv, env } = t, r = () => t.R(), cu = env.cu, o = new Float64Array(12), sec = (n: string) => lv.sections.find((e) => e.name === n)!.s;
  const base = (b: Block) => { cu.at(b.s0, (b.x0 + b.x1) / 2, b.y0, o as any, true); return new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!); };

  // --- las columnas que se pisan, dobladas con la curva para que lo que se ve sea lo que se pisa
  const cols = lv.blocks.filter((b) => b.propio).map((b) => {
    const M = base(b), I = M.clone().invert(), P = tumbada(b, r), p = v3(), c = (b.x0 + b.x1) / 2;
    for (const k of P) { const a = k.g.attributes.position!; for (let i = 0; i < a.count; i++) { cu.at(b.s0 - a.getZ(i), c + a.getX(i), b.y0 + a.getY(i), o as any, true); p.set(o[0]!, o[1]!, o[2]!).applyMatrix4(I); a.setXYZ(i, p.x, p.y, p.z); } }
    const m = t.gigante(P, M, { poda: false, sombra: false })!; m.castShadow = true; m.frustumCulled = false;
    return { b, m, M, u: v3().setFromMatrixColumn(M, 1), f: v3().setFromMatrixColumn(M, 2).negate(), cae: b.s0 - 40, desde: b.s0 - (b.trigger!.type === 'losa' ? 300 : 260), fue: false, cruje: false };
  });

  // --- mar de nubes: un solo plano que va con la cámara; el dibujo está clavado al mundo
  const uY = shared(0), mar = new THREE.MeshBasicNodeMaterial(); mar.fog = false;
  { const w: any = positionWorld, l: any = length(w.xz.sub(cameraPosition.xz)).toVar(), g: any = vec3(w.x.mul(0.0032), time.mul(0.012), w.z.mul(0.0032)).toVar(), a: any = mx_noise_float(g).toVar(), b: any = mx_noise_float(g.mul(3.1).add(7)).toVar(), h: any = a.add(b.mul(0.45)).mul(0.5).add(0.5).toVar(), lado: any = mx_noise_float(g.add(vec3(uSun.x.mul(0.16), 0, uSun.z.mul(0.16)))).sub(a).mul(-2.6).add(0.5).toVar();
    const v: any = normalize(w.sub(cameraPosition)).toVar(), s: any = pow(max(dot(v, uSun), 0), 5), c: any = mix(vec3(0.13, 0.17, 0.4), vec3(1.05, 0.8, 0.64), smoothstep(float(0.2), float(0.85), h.mul(0.45).add(lado.mul(0.65)).sub(0.05))).mul(0.8).toVar();
    mar.colorNode = mix(c.add(uFogSun.mul(s).mul(0.6)), mix(uFogCol, uFogSun, s.mul(0.8)), smoothstep(float(900), float(5200), l)); }
  const gm = new THREE.CircleGeometry(9000, 48).rotateX(-Math.PI / 2), nubes = new THREE.Mesh(gm, mar); nubes.name = 'mar de nubes'; nubes.frustumCulled = false; nubes.matrixAutoUpdate = false; t.root.add(nubes);
  const cota: number[] = []; { const Y: number[] = []; for (let s = 0; s <= lv.length + 600; s += 50) Y.push(t.marco(s).elements[13]!); for (let i = 0; i < Y.length; i++) { let m = 1e9; for (let j = Math.max(0, i - 9); j < Math.min(Y.length, i + 10); j++) m = Math.min(m, Y[j]!); cota.push(m - 58); } for (let k = 0; k < 4; k++) for (let i = 1; i < cota.length - 1; i++) cota[i] = (cota[i - 1]! + cota[i]! + cota[i + 1]!) / 3; }

  /** Banco de bruma apoyado en las nubes: su borde de abajo, ya transparente, es el que las toca. */
  const niebla = (s: number, x: number, w: number, h: number, op: number) => { const p = v3().setFromMatrixPosition(t.marco(s, x, 0)); p.y = cota[Math.max(0, Math.min(cota.length - 1, Math.round(s / 50)))]! + h * 0.5; t.bruma(p, w, h, op, [1, 0.88, 0.82]); };
  // cada columna está de pie sobre un pilar que baja hasta perderse
  for (const c of cols) { const R = (c.b.x1 - c.b.x0) * 0.56, L: Pieza[] = [{ slot: 'sandstone', g: prep(new THREE.CylinderGeometry(R * 1.25, R * 1.7, 260, 12).translate(0, -132 - R * 2.1, -R), 0.4), tint: 0xe8cca0, tile: 12 }, { slot: 'brass', g: prep(new THREE.CylinderGeometry(R * 1.5, R * 1.3, 3, 12).translate(0, -R * 2.1 - 1.5, -R), 0.6), tint: 0xffd890, tile: 6 }]; t.gigante(L, t.marco(c.b.s0, (c.b.x0 + c.b.x1) / 2, 0), { con: 60, poda: false }); }

  // --- una columna de adorno por hueco, al otro lado del puente: se parte y cae hacia fuera delante de la nave
  const rotas = cols.filter((c) => c.b.trigger!.type === 'arrive').map((c) => {
    const s = (c.b.s0 + c.b.s1) / 2, d = c.b.x0 < 0 ? 1 : -1, B = t.marco(s, d * 30, -5), T = (y: number, h: number, a = 5, slot = 'sandstone', tint = 0xfff2dc): Pieza => ({ slot, g: prep(new THREE.CylinderGeometry(a * 0.97, a, h, 20).translate(0, y + h / 2, 0), r()), tint, tile: 9 });
    t.gigante([T(-240, 236, 7.5, 'sandstone', 0xe8cca0), T(-4, 4, 7, 'brass', 0xffd890), T(0, 6.4), T(6.6, 5)], B, { con: 60, poda: false });
    const trozos = ([[0, 4], [4, 7], [7, 9]] as const).map(([a, z]) => { const P: Pieza[] = []; for (let i = a; i < z; i++) P.push(T((i - a) * 4.6, 4.3, 5 - i * 0.09, 'sandstone', i % 3 ? 0xfff2dc : 0xe6d2b4)); if (z === 9) P.push(T(9.2, 2.4, 6.4, 'brass', 0xffd890), T(11.6, 3, 7.4)); const m = t.gigante(P, B, { poda: false, sombra: false })!; m.frustumCulled = false; return { m, y: a * 4.6 }; });
    return { s, d, B, trozos, k: 0 };
  });

  // --- la montaña del templo: nave de columnas que se sube por dentro, y el frontón al salir
  const e0 = sec('La escalinata'), e1 = sec('El frontón'), piso = (s: number) => t.hy(s);
  for (let s = e0 + 40, i = 0; s < e1 + 60; s += 48, i++) {
    const L: Pieza[] = [], pon = (slot: string, g: THREE.BufferGeometry, tint = PIEDRA, tile = 10) => L.push({ slot, g: prep(g, r()), tint, tile }); void piso;
    for (const d of [-1, 1]) { pon('sandstone', new THREE.CylinderGeometry(5, 6, ALTO + 90, 16).translate(d * 29, (ALTO - 90) / 2, 0)); pon('brass', new THREE.CylinderGeometry(7, 5.4, 4, 16).translate(d * 29, ALTO, 0)); pon('sandstone', new THREE.CylinderGeometry(8, 10, ALTO + 150, 14).translate(d * 62, ALTO / 2 - 45, 0), 0xd8bc94); pon('fuego', box(1.4, 3, 1.4, v3(d * 22.5, 8, 0))); }
    pon('sandstone', box(150, 7, 13, v3(0, ALTO + 5.5, 0)), 0xe8cca0); pon('concrete', box(158, 3, 17, v3(0, ALTO + 10.5, 0)), 0xc8a87c);
    { const n = Math.round((e1 - e0) / 48), k = Math.min(i, n - i); for (let j = 0; j < k; j++) pon(j % 2 ? 'concrete' : 'sandstone', box(150 - j * 16, 11, 47, v3(0, ALTO + 17 + j * 11, 0)), j % 2 ? 0xe8d0a8 : PIEDRA, 14); } // por fuera, una pirámide de terrazas
    if (i % 2) for (const d of [-1, 1]) pon('fabric', box(7, 19, 0.3, v3(d * 14, ALTO - 8, 6.8)), 0xc83c28, 5);
    t.gigante(L, t.marco(s), { con: 10 + Math.floor(i / 5) });
  }
  { const L: Pieza[] = [], f = new THREE.Shape([new THREE.Vector2(-95, 0), new THREE.Vector2(95, 0), new THREE.Vector2(0, 46)]); L.push({ slot: 'sandstone', g: prep(new THREE.ExtrudeGeometry(f, { depth: 22, bevelEnabled: false }).translate(0, ALTO + 12, -11), 0.4), tint: PIEDRA, tile: 14 }, { slot: 'brass', g: prep(new THREE.CylinderGeometry(13, 13, 3, 28).rotateX(Math.PI / 2).translate(0, ALTO + 29, 12), 0.6), tint: 0xffd890, tile: 6 }); for (const s of [e0 + 30, e1 + 70]) t.gigante(L.map((p) => ({ ...p, g: p.g.clone() })), t.marco(s), {}); }

  // --- guardianes de piedra que salen de las nubes, y la cara que se ve desde la salida
  const estatua = (n: string, s: number, x: number, y: number, e: number, giro: number, peana = 0) => { const m = new THREE.Mesh(escultura(n, { tile: 5.5, tinte: 0xfff0dc, ...(peana ? { peana } : null) }), t.surface()); m.matrixAutoUpdate = false; m.matrix.copy(t.marco(s, x, y, 0, giro)).scale(v3(e, e, e)); m.receiveShadow = true; m.userData.lejos = true; t.root.add(m); };
  const d0 = sec('El dominó'); estatua('guardia', 620, -190, -60, 2.6, 0.7, 90); estatua('mano', sec('El alud') + 380, -230, -70, 3, 0.4); estatua('guardia', d0 + 360, 268, -70, 3.4, -0.8, 160); estatua('guardia', d0 + 780, -230, -90, 3.4, 0.8, 160); estatua('cara', lv.length + 420, 0, -60, 4.2, 0);
  // --- el alud: cortinas de nieve por fuera de la curva
  const a0 = sec('El alud'); for (let i = 0; i < 9; i++) { const d = i < 5 ? -1 : 1; t.cascada(t.marco(a0 + 60 + i * 80), d * 58, 70, 0, 70, 190, { giro: -d * Math.PI / 2, sal: 26, col: [1, 0.96, 0.95] }); niebla(a0 + 60 + i * 80, d * 70, 240, 90, 0.7); }

  // --- riscos que asoman de las nubes, con su templete, sus cipreses y su bandera: los planos medio y lejano
  for (let s = 60, i = 0; s < lv.length + 500; s += 105, i++) {
    const d = i % 2 ? 1 : -1, lejos = i % 3 === 0, R = lejos ? t.entre(45, 85) : t.entre(16, 30), dist = lejos ? t.entre(300, 620) : t.entre(85, 150), y = lejos ? t.entre(-20, 120) : t.entre(-34, 22), M0 = t.marco(s, d * dist, y, 0, r() * 6), L: Pieza[] = t.pilar(R, 220 + Math.max(0, y)), e = lejos ? 2.6 : 1.1, pon = (slot: string, g: THREE.BufferGeometry, tint: number, tile = 7) => L.push({ slot, g: prep(g.scale(e, e, e), r()), tint, tile });
    if (t.lejosDe(v3().setFromMatrixPosition(M0)) < R + 34) continue;
    for (const [x, z] of [[-5, -7], [5, -7], [-5, 0], [5, 0], [-5, 7], [5, 7]] as const) pon('concrete', new THREE.CylinderGeometry(0.9, 1.1, 11, 8).translate(x, 5, z), 0xfff2dc); pon('concrete', box(15, 1.4, 19, v3(0, 11, 0)), 0xe6d2b4); pon('sandstone', new THREE.ConeGeometry(11.5, 5, 4).rotateY(Math.PI / 4).translate(0, 14.2, 0), 0xc0684a); pon('fuego', box(3, 5, 3, v3(0, 3, 0)), 0xffffff);
    pon('steel', box(0.4, 26, 0.4, v3(8, 12, 0)), 0xb0a090); pon('fabric', box(9, 5, 0.2, v3(12.6, 22, 0)), i % 4 ? 0xc83c28 : 0xe0a030, 4);
    for (let k = 0; k < 4; k++) { const a = r() * 6.28, h = t.entre(6, 13); pon('moss', new THREE.ConeGeometry(h * 0.14, h, 6).translate(Math.cos(a) * 10.5, h * 0.4, Math.sin(a) * 10.5), 0x56683c); }
    t.gigante(L, M0, { con: 30 + Math.floor(s / 700) }); niebla(s, d * dist, lejos ? 620 : 300, lejos ? 130 : 70, 0.55);
  }

  const TIERRA = new THREE.Color(1.1, 0.86, 0.62), NIEVE = new THREE.Color(1.5, 1.42, 1.4), QUIETA = v3(0, 3, 0), a1 = a0 + 300, a2 = sec('La escalinata'), nieve = v3(), vn = v3();
  const M = new THREE.Matrix4(), G = new THREE.Matrix4(), p = v3();
  return {
    mueve(s, seg, cam) {
      const i = Math.max(0, Math.min(cota.length - 1.01, s / 50)), k = Math.floor(i), y = cota[k]! + (cota[k + 1]! - cota[k]!) * (i - k); uY.value = y; nubes.matrix.makeTranslation(cam.x, y, cam.z); nubes.matrixWorldNeedsUpdate = true;
      const st = q.estado();
      // el alud va con la nave por el lado de fuera: polvo de nieve que se despeña sobre los carriles que ceden
      if (s > a0 && s < a2 - 60) { const d = s < a1 ? -1 : 1; for (const e of [30, 75, 130]) { cu.at(s + e, d * (17 + Math.random() * 12), t.hy(s + e) + 9, o as any, true); nieve.set(o[0]!, o[1]!, o[2]!); vn.set(-d * o[3]! * 6, -9, -d * o[5]! * 6); q.polvo.P.emit({ p: nieve, v: vn, n: 420 * Math.min(0.05, seg), size: 0.9, color: NIEVE, vel: 7, spread: 9, life: 1.3, grav: 14, alpha: 0.5 }); } }
      // empieza a 130 m y termina a 10 m: a 80 m/s, segundo y medio
      for (const c of rotas) {
        const ve = s > c.s - 1500 && s < c.s + 200, a = sube((s - c.s + 130) / 120), giro = a * a * 1.75, suelta = Math.max(0, (s - c.s + 62) / 60);
        for (let j = 0; j < 3; j++) { const q3 = c.trozos[j]!; q3.m.visible = ve; if (!ve) continue; G.makeRotationZ(-c.d * (giro + suelta * j * 0.22)); p.set(c.d * (Math.sin(giro) * q3.y + suelta * (2 + j * 5)), 11.8 + Math.cos(giro) * q3.y - suelta * suelta * (9 + j * 3), 0); G.setPosition(p); q3.m.matrix.multiplyMatrices(c.B, G); q3.m.matrixWorldNeedsUpdate = true; }
        if (ve && a > c.k && a - c.k < 0.3) { const pasa = (x: number) => c.k <= x && a > x; if (pasa(0)) q.suena('crujido', c.d * 0.6, 60); if (pasa(0.12) || pasa(0.55)) { p.set(0, a < 0.5 ? 12 : 8, 0).applyMatrix4(c.B); q.polvo.P.emit({ p, v: QUIETA, n: 90, size: 1.3, color: TIERRA, vel: 12, spread: 7, life: 1.5, grav: 6, alpha: 0.6 }); } if (pasa(0.8)) { q.suena('ram', c.d * 0.7, 30); q.suena('collapse', c.d * 0.7, 30); q.tiembla(0.5); p.set(c.d * 26, 10, 0).applyMatrix4(c.B); q.polvo.P.emit({ p, v: QUIETA, n: 110, size: 1.4, color: TIERRA, vel: 13, spread: 10, life: 1.6, grav: 6, alpha: 0.6 }); } }
        c.k = a;
      }
      for (const c of cols) {
        c.m.visible = s > c.b.s0 - 1500 && s < c.b.s1 + 260; if (!c.m.visible) continue;
        // de pie, cruje y se vence cada vez más deprisa; termina 40 m antes de que llegue la nave
        const a = sube((s - c.desde) / (c.cae - c.desde)), g = (1 - Math.pow(a, 2.3)) * 1.5; G.makeRotationX(g); M.copy(c.M).multiply(G); let baja = 0; if (st && a >= 1) { const f = blockOffset(lv, st, c.b); if (c.b.trigger!.type === 'losa') baja = Math.max(-400, f.y); }
        p.setFromMatrixPosition(M).addScaledVector(c.u, baja); M.setPosition(p); c.m.matrix.copy(M); c.m.matrixWorldNeedsUpdate = true;
        if (a >= 1 && !c.fue && s < c.b.s1) { q.suena('ram', c.b.x0 < 0 ? -0.5 : 0.5, 30); q.suena('collapse', 0, 40); q.tiembla(0.8); for (let k = 1; k < 6; k++) { p.setFromMatrixPosition(c.M).addScaledVector(c.f, k * 20); q.polvo.P.emit({ p, v: QUIETA, n: 60, size: 1, color: TIERRA, vel: 11, spread: 8, life: 1.6, grav: 6, alpha: 0.6 }); } q.polvo.D.burst(p, QUIETA, 14, 10, 0.8, 1, false); }
        if (a > 0 && !c.cruje && a < 0.5) q.suena('crujido', c.b.x0 < 0 ? -0.5 : 0.5, 20); c.cruje = a > 0; c.fue = a >= 1;
      }
    },
    tira() { gm.dispose(); mar.dispose(); },
  };
};
export default monta;
