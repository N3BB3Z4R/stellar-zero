// El valle encendido: un río de lava entre paredones y, enterrado hasta el pecho, un coloso de piedra. Se le entra por el hombro, se ve el horno que lleva dentro y se baja por su brazo hasta la mano.
// El brazo es pista: sus trozos salen de los mismos bloques que pisa la simulación (`propio`), y bajan con la misma cuenta. Lo de antes de pisarlo va en función del metro de la nave.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { detonate } from '../fx/blast.ts';
import type { Block, Level } from '../sim/types.ts';
import type { Taller } from '../render/caida.ts';
import { casts } from '../render/farshadow.ts';
import { escultura } from '../render/esculturas.ts';
import { fbm, ridge } from '../render/geo.ts';
import { beam, box, prep, trunk, v3, type Part } from '../render/mega.ts';
import type { Propio, Sitio } from '../render/propio.ts';
import { deGolpe, type Trozos } from '../render/trozos.ts';
import { shared } from '../render/shared.ts'; import { MOVIL } from '../render/movil.ts';
import { MANO } from '../levels/nuevos/w3l3.ts';
const { abs, attribute, cameraPosition, float, length, mix, mx_noise_float, normalGeometry, positionGeometry, positionWorld, pow, smoothstep, time, varying, vec2, vec3 } = TSL as any; type V = any;
type Pieza = Part & { tile?: number; panel?: number }; type M4 = THREE.Matrix4;
const brazoDe = (lv: Level) => lv.blocks.filter((b) => b.propio), sua = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const PIEDRA = 0xc9b49a, OSCURA = 0x6c6470;

export const sitio: Sitio = {
  sin: ['vistas', 'siembra'],
  look: { weather: 'ash', sun: [0.62, 0.24, -0.75], sunCol: 0xff9a58, sunI: 8.5, skyGain: 0.2, envGain: 0.26, zenith: 0x241a4a, fog: 0x4a2c3a, fogSun: 0xff6a2a, fogD: 0.0006, fogH: 0.005, fogBase: -90, trim: 'metal_painted', line: 0xc4f0ff, accent: 0x58d4ff, inlay: 0xffa040, deckTint: 0x8a8078, key: 0.14, shadow: [0.92, 0.96, 1.12], light: [1.1, 1, 0.9],
    acts: [{ at: 0, sunI: 11, fog: 0x5c3c4a, fogSun: 0xc85a2c }, { at: 0.3, fog: 0x4a2830, fogSun: 0x94401f }, { at: 0.35, sunI: 9.5, fogSun: 0xa84a26 }, { at: 0.425, fog: 0x35202c, fogSun: 0x7a3420, fogD: 0.0005 }, { at: 0.52, fog: 0x3a1c22, fogD: 0.0008, sunI: 6 }, { at: 0.8, fog: 0x40202a, sunI: 7 }, { at: 1, fog: 0x6a4650, fogSun: 0xffa060, sunCol: 0xffb878, sunI: 13 }] },
};

/** La lava del río: placas de costra negra que derivan, con las juntas al rojo; de lejos las vetas finas se funden en un resplandor, o hacen aguas. */
function lava(m: THREE.MeshStandardNodeMaterial, mats: any) {
  const a: V = attribute('color', 'vec4').a, roca: V = mats.tri('basalt', { tile: 18, bump: 1.4 }), p: V = positionWorld.xz, d: V = length(positionWorld.sub(cameraPosition)), t: V = time.mul(0.05);
  const suave = (f: V): V => (MOVIL ? varying(f) : f), ola: V = suave(mx_noise_float(vec3(p.mul(0.0055), t))).toVar(), q: V = p.add(vec2(ola.mul(46), t.mul(60).add(ola.mul(-34)))), g: V = mx_noise_float(vec3(q.mul(0.021), t.mul(0.6))).toVar(), f: V = mx_noise_float(vec3(q.mul(0.085), t)).toVar();
  const junta: V = pow(abs(g).oneMinus().max(0), 13), fina: V = mix(pow(abs(f).oneMinus().max(0), 9), float(0.3), smoothstep(160, 520, d)), vivo: V = smoothstep(-0.15, 0.55, ola), bajo: V = smoothstep(0.8, 0.94, a.add(g.mul(0.05))).toVar();
  // Paredones: estratos, grietas al rojo cerca del río y el resplandor de la lava que sube por la piedra
  const alto: V = attribute('alto', 'float'), estrato: V = mx_noise_float(vec3(p.mul(0.004), alto.mul(0.075))).mul(0.5).add(mx_noise_float(vec3(p.mul(0.02), alto.mul(0.3))).mul(0.25)).toVar(), cerca: V = alto.mul(-0.028).exp().toVar();
  const roto0: V = mx_noise_float(vec3(p.mul(0.16), alto.mul(0.14))).mul(0.16), roto: V = MOVIL ? roto0 : roto0.add(mx_noise_float(vec3(p.mul(0.5), alto.mul(0.45))).mul(0.05)), grieta: V = smoothstep(float(0.036), float(0.004), abs(mx_noise_float(vec3(p.mul(0.03), alto.mul(0.022))).add(roto))).mul(suave(smoothstep(0.05, 0.4, mx_noise_float(vec3(p.mul(0.007).add(7), alto.mul(0.01))).add(cerca.mul(0.35))))).mul(alto.mul(-0.02).exp()).mul(1.25).mul(bajo.oneMinus()).toVar(), muro: V = roca.col.mul(estrato.mul(0.9).add(0.95)).toVar();
  const calor: V = junta.mul(1.1).add(fina.mul(vivo.mul(0.55).add(0.05))).add(vivo.mul(vivo).mul(0.22)).toVar(); m.colorNode = mix(muro.mul(0.85), vec3(0.018, 0.013, 0.014), bajo); m.normalNode = roca.nrm; m.roughnessNode = mix(roca.orm.g, float(0.55), bajo);
  m.emissiveNode = mix(vec3(0.9, 0.06, 0.008), vec3(1, 0.42, 0.07), calor.clamp(0, 1)).mul(calor.mul(5.2).mul(mix(float(0.6), float(1), smoothstep(40, 95, abs(TSL.uv().x)))).add(0.05)).mul(bajo).add(vec3(1, 0.2, 0.03).mul(pow(a.clamp(0, 1), 3)).mul(0.3).mul(bajo.oneMinus())).add(muro.mul(vec3(0.2, 0.13, 0.17).add(vec3(1.5, 0.42, 0.12).mul(cerca))).mul(bajo.oneMinus())).add(vec3(1, 0.2, 0.03).mul(grieta).mul(2.4));
}

/** Peñasco: caja redondeada y abollada. */
function pena(w: number, h: number, d: number, z: number, redondo = 0.55) {
  const g = new THREE.BoxGeometry(2, 2, 2, 7, 7, 7), a = g.attributes.position!; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), e = a.getZ(i), l = Math.hypot(x, y, e), m = Math.max(Math.abs(x), Math.abs(y), Math.abs(e)), q = redondo * (m / l) * 1.12 + 1 - redondo, k = q * (1 + fbm(x * 1.4 + z, y * 1.4 - z, e * 1.4 + z * 0.3, 4) * 0.3); a.setXYZ(i, x * k * w / 2, y * k * h / 2, e * k * d / 2); } return g;
}

/** Lo que arde por dentro del coloso: sube al cerrar la mano. */
const uCalor = shared(0.4);
/** Piedra viva de la mano: basalto con grietas al rojo que corren por la pieza (y no por el mundo: los dedos se mueven). En el alfa del vértice, cuánta grieta; con más de 1,5, lava suelta. */
function piel(mats: any) {
  const m = new THREE.MeshStandardNodeMaterial(); m.name = 'piel w3l3'; const vc: V = attribute('color', 'vec4'), a: V = vc.a, cae: V = smoothstep(2.4, 2.6, a).toVar(), p0: V = positionGeometry, p: V = mix(p0, vec3(p0.x.mul(2.1), p0.y.mul(0.34).add(time.mul(9)), p0.z), cae).toVar(), roca: V = mats.tri('basalt', { tile: 15, bump: 1.7 }), fino: V = mats.tri('concrete', { tile: 5, bump: 1.1 }), t: V = time.mul(0.12);
  const g: V = mx_noise_float(p.mul(0.052).add(vec3(3.1, t.mul(0.2), 0))).toVar(), f: V = mx_noise_float(p.mul(0.19)).toVar(), pozo: V = smoothstep(1.2, 1.8, a).toVar(), k: V = a.min(1);
  const mancha: V = smoothstep(0.02, 0.34, mx_noise_float(p.mul(0.021).add(vec3(7.7, 0, 2.3))).add(k.mul(0.5)).sub(0.32)).mul(k).toVar(), ancha: V = mix(smoothstep(float(0.05), float(0.008), abs(g)).mul(mancha), pow(abs(g).oneMinus().max(0), 11).mul(0.8), pozo), fina: V = smoothstep(float(0.05), float(0.01), abs(f)).mul(mancha).mul(mancha).mul(0.35), late: V = mx_noise_float(vec3(p.x.mul(0.02), p.y.mul(0.02).sub(t.mul(4)), p.z.mul(0.02))).mul(0.45).add(0.8), calor: V = ancha.add(fina).add(pozo.mul(mx_noise_float(p.mul(0.4)).mul(0.16).add(0.15))).mul(late).mul(uCalor).toVar(), borde: V = pow(abs(g).oneMinus().max(0), 12).mul(0.75), canto: V = pow(TSL.normalView.dot(TSL.positionViewDirection).clamp(0, 1).oneMinus(), 3);
  const veta: V = mx_noise_float(p.mul(vec3(0.03, 0.11, 0.03))).mul(0.3).add(0.92), col: V = mix(roca.col.mul(1.55), fino.col.mul(0.9), 0.45).mul(vec3(1.12, 0.94, 0.78)).mul(veta).mul(vc.r).toVar();
  m.colorNode = mix(col.mul(borde.oneMinus()), vec3(0.02, 0.012, 0.01), pozo); m.normalNode = roca.nrm; m.roughnessNode = mix(roca.orm.g, float(0.6), pozo);
  const rojo: V = mix(vec3(0.95, 0.07, 0.01), vec3(1, 0.46, 0.09), calor.clamp(0, 1)); // rebote: la lava de la palma alumbra lo que mira hacia ella
  m.emissiveNode = rojo.mul(calor.mul(5.5)).add(col.mul(vec3(1, 0.3, 0.09)).mul(vc.g).mul(uCalor).mul(0.42).mul(pozo.oneMinus())).add(col.mul(vec3(0.1, 0.075, 0.11).add(vec3(1, 0.52, 0.3).mul(canto).mul(0.75))).mul(pozo.oneMinus())); return m;
}
/** Pinta los vértices: r, hueco oscuro; g, cuánto le da la luz de la palma; a, grieta. */
function pinta(g: THREE.BufferGeometry, f: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => [number, number, number]) { const p = g.attributes.position!, n = g.attributes.normal!, c = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const [a, b, d] = f(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); c[i * 4] = a; c[i * 4 + 1] = b; c[i * 4 + 2] = 1; c[i * 4 + 3] = d; } g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g; }
/** Cierra la costura de una malla de `u` gajos por `w` anillos: la primera y la última columna comparten normal. */
function costura(g: THREE.BufferGeometry, u: number, w: number) { const n = g.attributes.normal!; for (let j = 0; j <= w; j++) { const a = j * (u + 1), b = a + u, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
/** Falange de `L` metros hacia +Y: nudillo gordo abajo, cintura y yema; labrada en lajas, con pliegues por dentro (+Z). */
function falange(L: number, r0: number, r1: number, sem: number, punta: boolean, U = 60, W = 64) {
  const g = new THREE.PlaneGeometry(1, 1, U, W), p = g.attributes.position!, T0 = L + r1 * 0.9;
  for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) {
    const v = j / W, th = (i / U) * Math.PI * 2, y = -r0 * 0.9 + v * (T0 + r0 * 0.9), k = y / L, base = r0 + (r1 - r0) * Math.max(0, Math.min(1, k)); let R = base * (1 - 0.13 * Math.sin(Math.PI * Math.max(0, Math.min(1, k))));
    if (y < 0) R = r0 * Math.sqrt(Math.max(0, 1 - (y / (r0 * 0.9)) ** 2)); else if (y > L) R = r1 * Math.sqrt(Math.max(0, 1 - ((y - L) / (r1 * 0.9)) ** 2));
    const c = Math.cos(th), s = Math.sin(th), q = 1 / (Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2) ** (1 / 3.2), x = c * q, z = s * q, dentro = Math.max(0, s), liso = Math.min(1, R / (r1 * 0.5)); // sección cuadrada, de estatua
    const laja = Math.floor(fbm(x * 1.1 + sem, y * 0.05, z * 1.1 - sem, 3) * 9) / 9, pliegue = dentro * (Math.exp(-(((k - 0.02) * L) ** 2) / 5) + Math.exp(-(((k - 0.09) * L) ** 2) / 4)) * 1.9, una = punta && s < -0.35 && k > 0.62 ? 1.3 : 0;
    const e = 1 + (laja * 0.17 + ridge(x * 0.9 + sem, y * 0.045, z * 0.9, 5) * 0.12 - 0.06 + fbm(x * 3, y * 0.22, z * 3 + sem, 4) * 0.05) * liso, D = R * e - pliegue + una; p.setXYZ(j * (U + 1) + i, x * D, y, z * D);
  }
  g.computeVertexNormals(); { const n = g.attributes.normal!, m = Math.floor(W / 2) * (U + 1); if (n.getX(m) * p.getX(m) + n.getZ(m) * p.getZ(m) < 0) { const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } g.computeVertexNormals(); } } costura(g, U, W);
  return pinta(g, (x, y, z, nx, _y, nz) => { const k = y / L, l = Math.max(0, Math.abs(nx) - 0.35); return [0.55 + 0.45 * Math.min(1, Math.hypot(x, z) / (r1 * 1.02)) ** 3, Math.min(1, Math.max(0, nz) * 0.8 + l * 1.3 + 0.08), Math.min(1, 0.12 + l * 0.7 + Math.exp(-((k * 4.2) ** 2)) * 0.8 + Math.exp(-(((k - 1) * 4.6) ** 2)) * 0.6 + Math.max(0, nz) * 0.25)]; });
}
/** Peñasco fino, para tenerlo a quince metros: el de `pena`, con lajas y grano. */
function monte(w: number, h: number, d: number, sem: number, seg = 36) {
  const g = new THREE.SphereGeometry(1, seg * 2, seg), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 / (Math.abs(x) ** 3 + Math.abs(y) ** 3 + Math.abs(z) ** 3) ** (1 / 3), X = (x * q * w) / 2, Y = (y * q * h) / 2, Z = (z * q * d) / 2, e = 1 + Math.floor(fbm(X * 0.022 + sem, Y * 0.05, Z * 0.022, 3) * 8) / 8 * 0.26 + ridge(X * 0.03, Y * 0.03 + sem, Z * 0.03, 5) * 0.14 - 0.07 + fbm(X * 0.14, Y * 0.14, Z * 0.14 + sem, 3) * 0.04; p.setXYZ(i, X * e, Y * e, Z * e); }
  g.computeVertexNormals(); costura(g, seg * 2, seg); return g;
}

const monta: Propio = (v: Taller, q) => {
  const { lv, env } = v, B = brazoDe(lv), s0 = Math.min(...B.map((b) => b.s0)), s1 = Math.max(...B.map((b) => b.s1)), y0 = B[0]!.y0, dy = B[0]!.trigger!.dy!, dur = B[0]!.trigger!.dur!, r = () => v.R(), o = new Float64Array(12);
  const en = (s: number, x: number, y: number) => { env.cu.at(s, x, y, o as any, true); const U = v3(o[6], o[7], o[8]), F = v3(o[9], o[10], o[11]).normalize(), D = v3().crossVectors(F, U).normalize(); return new THREE.Matrix4().makeBasis(D, U, F.negate()).setPosition(o[0]!, o[1]!, o[2]!); }, C = en(s0, 0, y0);
  const P = (L: Pieza[], slot: string, g: THREE.BufferGeometry, tint = PIEDRA, tile = 9, suave = false) => { L.push({ slot, g: prep(g, r(), !suave), tint, tile }); };
  const malla = (L: Pieza[], padre: THREE.Object3D, sombra = true) => { const m = v.gigante(L, new THREE.Matrix4(), { poda: false, sombra: false })!; m.removeFromParent(); m.matrixAutoUpdate = true; m.matrix.identity(); m.position.set(0, 0, 0); m.receiveShadow = true; m.userData.lejos = true; padre.add(m); if (sombra) casts(m); return m; };
  const estatua = (n: string, traje: any, padre: THREE.Object3D, p: THREE.Vector3, e: number, giro: [number, number, number]) => { const m = new THREE.Mesh(escultura(n, traje), v.surface()); m.name = 'obra ' + n; m.position.copy(p); m.scale.setScalar(e); m.rotation.set(...giro); m.receiveShadow = true; m.castShadow = false; m.userData.lejos = true; padre.add(m); return m; };

  // --- el valle: río de lava que se abre en lago alrededor del coloso, con paredones de basalto
  const lago = (s: number) => sua((s - s0 + 900) / 500) * (1 - sua((s - s1 - 500) / 700)), cauce = (x: number, s: number) => { const n = Math.max(lago(s), 0.42 * sua((s - 5150) / 400) * (1 - sua((s - 7300) / 400))), w = 74 + n * 190, u = Math.abs(x + Math.sin(s * 0.0042) * 40 * (1 - n)), e = u - w - fbm(x * 0.01, s * 0.012, 5, 3) * 40; if (e < 0) { const i = fbm(x * 0.017, s * 0.017, 9, 3); return i > 0.27 ? Math.min(16, (i - 0.27) * 260) : -4; } return -2 + Math.min(210, e * 1.7) + ridge(x * 0.009, s * 0.009, 8) * Math.min(1, e / 70) * 80 + Math.max(0, e - 150) * 0.3; };
  const n0 = env.root.children.length; deGolpe((env as any).terrain('basalt', 'lava', -92, cauce, true) as Trozos);
  for (const m of env.root.children.slice(n0) as THREE.Mesh[]) { const c = m.geometry.attributes.color!, u = m.geometry.attributes.uv!, alto = new Float32Array(c.count); for (let i = 0; i < c.count; i++) { const h = cauce(u.getX(i), u.getY(i)) + 2; alto[i] = Math.max(0, h); c.setW(i, Math.max(0, Math.min(1, 1 - h / 6))); } m.geometry.setAttribute('alto', new THREE.BufferAttribute(alto, 1)); } // cuánta lava, contado desde el río y no desde la salida: si no, donde la pista baja la lava trepaba por la orilla
  lava((env.root.children[env.root.children.length - 1] as THREE.Mesh).material as THREE.MeshStandardNodeMaterial, (env as any).mats);
  for (let s = 100; s < lv.length + 300; s += 250) for (const d of [-1, 1]) v.bruma(v3().setFromMatrixPosition(v.marco(Math.min(s, lv.length), d * v.entre(90, 200), -84 + v.entre(-8, 6))), 420, 60, 0.3, [1.5, 0.5, 0.24]);

  const PIEL = piel((env as any).mats), gorda = (g: THREE.BufferGeometry, padre: THREE.Object3D, sombra = true) => { const m = new THREE.Mesh(g, PIEL); m.name = 'mano w3l3'; m.receiveShadow = true; m.castShadow = false; m.userData.lejos = true; padre.add(m); if (sombra) casts(m); return m; };
  /** Colada que cae: chorro con cuerpo, partido en hebras, que se abre y se deshilacha abajo. `m` mira hacia +Z; `y`, el labio. */
  const colada = (m: THREE.Matrix4, y: number, z: number, w: number, h: number) => { const f = r() * 90, U = 20, W = 44, g = new THREE.PlaneGeometry(1, 1, U, W), p = g.attributes.position!; for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) { const k = j / W, u = (i / U) * 2 - 1, borde = 0.74 + 0.3 * k + fbm(k * 5 + f, u > 0 ? 3 : 9, 1, 3) * 0.75, hebra = Math.abs(Math.sin(u * 5.2 + fbm(k * 2.5, f, u, 2) * 3)); p.setXYZ(j * (U + 1) + i, u * w * 0.5 * borde + fbm(k * 3, f, 4, 2) * w * 0.3, y - h * k ** 1.25 - Math.abs(u) ** 3 * 4, z + 26 * Math.sqrt(k) + (Math.sqrt(Math.max(0, 1 - u * u)) * 0.26 + hebra * 0.1) * w); }
    g.computeVertexNormals(); const o = gorda(pinta(g, () => [1, 0, 3]), env.root, false); o.name = 'colada w3l3'; o.applyMatrix4(m); };
  // --- a los lados: cascadas de lava, guardianes hundidos y arcos de roca que cruzan por encima
  for (let s = 260, i = 0; s < lv.length - 200; s += s > 5000 && s < 7400 ? 360 : 430, i++) { const d = i % 2 ? 1 : -1; if (s > s0 - 700 && s < s1 + 200) continue; const x = d * v.entre(215, 260), m = v.marco(s, x, 60, -d * Math.PI / 2 * 0.8), G: Pieza[] = []; for (const e of [-1, 1]) P(G, 'basalt', pena(60, 260, 70, r() * 90).translate(e * 42, -60, -14), 0x8a8088, 16, true); P(G, 'basalt', pena(120, 34, 60, r() * 90).translate(0, 74, -20), 0x8a8088, 16, true); v.gigante(G, m); colada(m, 62, -6, 46, 200); v.bruma(v3(0, -112, 40).applyMatrix4(m), 210, 130, 0.8, [3.2, 1, 0.3]); }
  for (const d of [-1, 1]) { const m = v.marco(s1 + 420, d * 232, 96, -d * Math.PI / 2 * 0.7), G: Pieza[] = []; for (const e of [-1, 1]) P(G, 'basalt', pena(90, 420, 100, 31 + e + d).translate(e * 68, -110, -22), 0x8a8088, 16, true); P(G, 'basalt', pena(210, 56, 90, 71 + d).translate(0, 92, -26), 0x8a8088, 16, true); v.gigante(G, m); colada(m, 76, -10, 84, 290); v.bruma(v3(0, -170, 60).applyMatrix4(m), 380, 110, 0.35, [3.2, 1.5, 0.7]); } // las dos cataratas que aparecen al salir de la mano
  const TR = { tile: 7, tinte: 0xb8a494, oro: 0x9a7448, ojos: 3 as const };
  for (const [s, x, e, gz, y] of [[540, 104, 1.6, -0.16, -118], [1190, -112, 1.9, 0.2, -140], [1950, 108, 1.7, -0.12, -124], [4500, -150, 2.2, 0.12, -150], [5120, 160, 2.4, -0.18, -160], [5400, -165, 2.8, 0.1, -165], [6760, -165, 2.8, 0.16, -170], [5750, -150, 2.2, 0.18, -170], [6420, 160, 2.6, -0.1, -165], [7560, -120, 2, 0.12, -130], [7700, 124, 2, -0.12, -130]] as const) { const m = new THREE.Group(); m.applyMatrix4(v.marco(s, x, y)); estatua('guardia', TR, m, v3(), e, [0.05, -Math.sign(x) * 0.75, gz]); v.root.add(m); v.vis.push({ m, s0: s - 100, s1: s + 160 }); if (s > 4400 && s < 7400) v.bruma(v3().setFromMatrixPosition(v.marco(s, x * 1.05, -60)), 190, 150, 0.8, [3.2, 1, 0.3]); } // los del duelo, con el resplandor de la lava a los pies
  for (const [s, R0, h] of [[810, 74, 66], [1660, 84, 70]] as const) { const L: Pieza[] = [], m = v.marco(s, 0, 0, 0, 0.16); P(L, 'basalt', trunk([v3(-R0 * 1.5, -110, 10), v3(-R0, 10, 4), v3(-R0 * 0.45, h * 0.86, 0), v3(R0 * 0.2, h, -4), v3(R0 * 0.85, h * 0.5, 0), v3(R0 * 1.3, -110, 6)], (t) => 25 - Math.sin(t * Math.PI) * 11, 44, 14, 0.4, r() * 90), 0x9a8c88, 14, true); v.gigante(L, m); }

  // --- el coloso. Todo cuelga de `coloso`, que se hunde entero con el brazo; el origen, donde acaba el hombro
  const coloso = new THREE.Group(); coloso.applyMatrix4(C); v.root.add(coloso); let cabeza: THREE.Object3D | null = null; const cuerpo = new THREE.Group(), brazo = new THREE.Group(); coloso.add(cuerpo, brazo);
  { const L: Pieza[] = [], N = 9, Z = (i: number) => 14 + i * 25;
    for (let i = 0; i < N; i++) { const w = 30 + Math.sin((i / (N - 1)) * Math.PI) * 13, h = 30 + Math.sin((i / (N - 1)) * Math.PI) * 24, K = 13; // costillas labradas y, por fuera, los peñascos del pecho
      for (let j = 0; j < K; j++) { const a = -0.25 + (j / K) * (Math.PI + 0.5), b = -0.25 + ((j + 1) / K) * (Math.PI + 0.5), p = (t: number, e: number) => v3(Math.cos(t) * w * e, Math.sin(t) * h * e, Z(i)); P(L, 'sandstone', beam(p(a, 1), p(b, 1), 8, 9), PIEDRA, 6); if (j % 2 === i % 2 && j > 1 && j < K - 2) P(L, 'fuego', beam(p(a, 0.9), p(b, 0.9), 1, 1.4)); const c = p((a + b) / 2, 1.42); if (!(i > 2 && i < 6 && j > 8 && j < 11)) P(L, 'concrete', pena(26, 30, 34, i * 13 + j * 7).rotateZ((a + b) / 2).translate(c.x, c.y, c.z), j % 3 ? 0xffdcb4 : 0xd0b496, 14, true); } }
    for (const [x, y, z, w, h, d] of [[-78, -60, 60, 90, 150, 130], [74, -64, 70, 84, 150, 140], [-70, -70, 170, 96, 130, 120], [70, -70, 176, 90, 130, 110], [-64, 66, 70, 74, 62, 96], [62, 64, 70, 66, 58, 90], [0, 96, 120, 130, 44, 150], [-66, 52, 176, 60, 60, 70], [66, 48, 178, 60, 60, 70], [-150, 0, 120, 130, 150, 130], [-205, 44, 120, 110, 90, 100], [128, 8, 120, 100, 120, 120], [-140, -84, 120, 200, 80, 170]] as const) P(L, 'concrete', pena(w, h, d, x + z).translate(x, y, z), 0xffdcb4, 18, true); P(L, 'concrete', trunk([v3(-128, -10, 128), v3(-130, 40, 120), v3(-132, 96, 112)], (k) => 66 - k * 18, 14, 16, 0.22, 7), 0xffdcb4, 18, true);
    for (const [x, y, z, e] of [[-104, 18, 160, 26], [98, -14, 170, 24], [-172, -40, 150, 26]] as const) P(L, 'fuego', new THREE.IcosahedronGeometry(e, 2).translate(x, y, z)); // el fuego de dentro, por las juntas
    P(L, 'concrete', trunk([v3(-215, 40, 120), v3(-300, 34, 190), v3(-318, -30, 270), v3(-262, -96, 330)], (k) => 44 - k * 17, 26, 14, 0.3, 21), 0xffdcb4, 18, true); // el otro brazo
    // hombro del que sale el brazo: anillo de dovelas
    for (let j = 0; j < 16; j++) { const a = (j / 16) * Math.PI * 2, c = v3(Math.cos(a) * 46, Math.sin(a) * 46 + 4, 6); P(L, 'sandstone', pena(26, 24, 30, j * 3.1, 0.3).rotateZ(a).translate(c.x, c.y, c.z), 0xd2bea2, 8, true); }
    // el horno: ascua entre barrotes, a la izquierda
    P(L, 'fuego', new THREE.IcosahedronGeometry(15, 3).scale(0.7, 1.15, 1.6).translate(-38, 14, 118)); for (let j = -3; j <= 3; j++) P(L, 'basalt', beam(v3(-25, -8, 118 + j * 7), v3(-27, 38, 118 + j * 8), 2.4), 0x5a5056, 5); P(L, 'fuego', new THREE.BoxGeometry(70, 1, 220).translate(0, -26, 120));
    malla(L, cuerpo); cabeza = estatua('boca', { ...TR, tile: 11 }, cuerpo, v3(-132, 158, 118), 1.42, [0.16, 0.3, 0.07]);
    v.bruma(v3(-30, 8, 118).applyMatrix4(C), 120, 90, 0.7, [3.4, 1.1, 0.3]); v.bruma(v3(0, -86, 120).applyMatrix4(C), 640, 150, 0.8, [2.6, 0.8, 0.26]);
    // la otra mano, que sale de la lava y se agarra a la orilla
    estatua('mano', { tile: 9, tinte: 0xc0ac96, oro: 0x9a7448 }, v.root, v3(-258, -34, 336).applyMatrix4(C), 1.2, [0, new THREE.Euler().setFromRotationMatrix(C, 'YXZ').y + 0.3, -0.14]); }

  // --- el brazo: por debajo, el hueso, que no se cae; encima, un trozo por fila
  const R = 18, filas = new Map<number, Block[]>(); for (const b of B) { const i = Math.round((b.s0 - s0) / R); (filas.get(i) ?? filas.set(i, []).get(i)!).push(b); }
  { const L: Pieza[] = [], hueso = (a: number, z: number, g: number, h: number) => P(L, 'basalt', trunk([v3(0, -36, -a), v3(2, -32, -(a + z) / 2), v3(0, -34, -z)], (t) => g + (h - g) * t + Math.sin(t * Math.PI) * 3, 14, 16, 0.2, a), PIEDRA, 9, true); hueso(-30, 12.5 * R, 25, 20); hueso(13.5 * R, 19.5 * R, 21, 17); hueso(19.5 * R, 25 * R, 17, 24);
    for (const [i, g] of [[13, 15], [19.5, 11]] as const) P(L, 'fuego', new THREE.IcosahedronGeometry(g, 2).scale(1.5, 1, 1).translate(0, -38, -i * R)); // codo y muñeca, al rojo
    P(L, 'sandstone', pena(56, 50, 44, 3, 0.95).translate(0, -31, -11.6 * R), PIEDRA, 9, true); for (const e of [-1, 1]) P(L, 'sandstone', pena(20, 24, 30, 5 + e, 0.95).translate(e * 27, -6, -11.6 * R), 0xd8c2a4, 7, true); // el codo asoma por los dos lados
    for (const e of [-1, 1]) for (const [a, z, X] of [[0.5, 10.4, 23], [13.8, 18.8, 19], [20, 23, 18]] as const) { let p0 = v3(e * X, -24, -a * R); for (let u = a + 0.8; u <= z; u += 0.8) { const p1 = v3(e * (X + Math.sin(u * 2.3) * 1.5), -22 + Math.sin(u * 4.1 + e) * 7, -u * R); P(L, 'fuego', beam(p0, p1, 1.5)); p0 = p1; } } // venas
    for (let i = 0; i < 26; i++) { const e = i % 2 ? 1 : -1, z = -(25.6 + (i >> 1) * 0.92) * R, x = e * (43 + Math.sin(i * 2.7) * 5), h = 5 + ((i * 7) % 5) * 1.6; P(L, 'sandstone', beam(v3(x, 22, z), v3(x + Math.sin(i) * 0.6, 24 + h, z), 1.7), 0xd8c2a4, 4); P(L, 'sandstone', box(3, 0.9, 3, v3(x, 24 + h, z)), 0xd8c2a4, 4); if (i % 5 === 2) P(L, 'glow', new THREE.OctahedronGeometry(1.1).translate(x, 26.5 + h, z), 0xffb060); } // columnas de un templo en el canto de la mano: al lado, lo que mide
    for (let j = 0; j < 14; j++) { const p = (k: number) => { const g = -3.45 + (k / 14) * 3.76; return v3(Math.cos(g) * 24, -10 + Math.sin(g) * 24, -19 * R); }; P(L, 'brass', beam(p(j), p(j + 1), 8, 4), 0xd8a860, 6); } // la muñeca: pulsera ancha de bronce, por debajo y a los lados
    for (const [i, a] of [[4.5, 34]] as const) { P(L, 'brass', new THREE.TorusGeometry(a, 3.4, 10, 44).translate(0, -7, -i * R), 0xd8a860, 7, true); for (let j = 0; j < 14; j++) { const g = (j / 14) * 6.283; P(L, j % 2 ? 'glow' : 'brass', new THREE.OctahedronGeometry(j % 2 ? 1.5 : 2.6).translate(Math.cos(g) * a, -7 + Math.sin(g) * a, -i * R + 3.2), 0xe8c080); } } // el brazalete: se pasa por dentro
    malla(L, brazo); }
  // --- la mano: palma con un charco de lava, canto y monte del pulgar a los lados, y cinco dedos de tres falanges que se cierran sobre la pista
  const roca = (w: number, h: number, d: number, x: number, y: number, z: number, sem: number) => { const g = monte(w, h, d, sem); g.translate(x, y, z); g.computeVertexNormals(); return gorda(pinta(g, (X, _Y, _z, nx, ny) => [0.8, Math.max(0, -nx * Math.sign(X)) * 0.8 + Math.max(0, -ny) * 0.3, 0.42]), brazo); };
  const PZ = -MANO.palma * R, NZ = -MANO.nudillo * R, GR = -28.5 * R; // muñeca, nudillos y grieta de la palma
  roca(230, 46, 280, 0, -52, (PZ + NZ) / 2 - 10, 11); roca(66, 74, 190, -72, -6, PZ - 128, 23); roca(62, 70, 226, 70, -8, PZ - 118, 37); roca(64, 118, 128, -88, 0, NZ + 74, 61); roca(74, 40, 60, -52, -24, PZ - 6, 5); roca(70, 38, 60, 52, -24, PZ - 4, 8);
  { const g = new THREE.PlaneGeometry(96, 262, 24, 60).rotateX(-Math.PI / 2).translate(0, -25, (PZ + NZ) / 2 - 6), p = g.attributes.position!; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (p.getX(i) / 30) ** 2 * 3 + fbm(p.getX(i) * 0.06, 0, p.getZ(i) * 0.06, 3) * 2 + 5 * Math.exp(-(((p.getZ(i) - GR) / 9) ** 2))); g.computeVertexNormals(); gorda(pinta(g, () => [1, 0, 2]), brazo, false); }
  type Dedo = { raiz: THREE.Group; N: THREE.Group[]; x: number; pul: boolean; tarde: number; lado: number }; const dedos: Dedo[] = [];
  for (const [x, y, z, Ls, Rs, pul, tarde, lado] of [[-34, -12, NZ, [50, 95, 58], [18.5, 17.5, 16, 13], false, 0, -1], [34, -12, NZ - 5, [52, 98, 60], [18.5, 17.5, 16, 13], false, 0.05, 1], [67, -14, NZ + 6, [48, 88, 54], [17, 16, 14.5, 12], false, 0.1, 1], [98, -20, NZ + 24, [40, 66, 44], [14.5, 13.5, 12, 10], false, 0.16, 1], [-80, -8, PZ - 66, [44, 74, 46], [21, 19, 17, 14], true, 0, -1]] as [number, number, number, number[], number[], boolean, number, number][]) {
    const raiz = new THREE.Group(); raiz.position.set(x, y, z); if (pul) raiz.rotation.y = Math.PI / 2; brazo.add(raiz); const N: THREE.Group[] = []; let padre: THREE.Object3D = raiz;
    for (let i = 0; i < 3; i++) { const n = new THREE.Group(); if (i) n.position.y = Ls[i - 1]!; padre.add(n); const m = gorda(falange(Ls[i]!, Rs[i]!, Rs[i + 1]!, x * 0.13 + i * 7.7, i === 2), n); if (pul) m.scale.x = 1.7; else if (i < 2 && Math.abs(x) < 70) { const g = falange(Ls[i]! * 0.98, 2.4, 2, x + i, false, 14, 36).translate(-lado * (Rs[i]! * 0.5 + Rs[i + 1]! * 0.5) * 0.84, 0, -3); gorda(pinta(g, () => [1, 0, 2]), n, false); } N.push(n); // la junta entre dos dedos, al rojo: es la luz de dentro
      padre = n; }
    dedos.push({ raiz, N, x, pul, tarde, lado });
  }
  // piedras: las que se sueltan de las juntas mientras se cierra, y los bloques que escupe el puño y te adelantan por los lados
  const NC = 64, NB = 34, cantos = new THREE.InstancedMesh(pinta(prep(pena(10, 8, 9, 4, 0.3), 0.5), () => [0.95, 0.25, 0.9]), PIEL, NC + NB); cantos.name = 'cantos w3l3'; cantos.frustumCulled = false; cantos.castShadow = false; cantos.receiveShadow = true; brazo.add(cantos); casts(cantos); cantos.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dados = new Float32Array((NC + NB) * 5); for (let i = 0; i < dados.length; i++) dados[i] = r(); const MC = new THREE.Matrix4(), QC = new THREE.Quaternion(), EC = new THREE.Euler(), PC = v3(), SC = v3();
  // pájaros: lo primero que se va
  const pico = new THREE.BufferGeometry(); pico.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1.2, 0, 0, 0.9, 3.4, 0.9, 0.5, 0, 0, -1.2, -3.4, 0.9, 0.5, 0, 0, 0.9], 3)); pico.computeVertexNormals(); const pluma = new THREE.MeshBasicNodeMaterial(); pluma.name = 'pajaros w3l3'; pluma.side = THREE.DoubleSide; pluma.colorNode = vec3(0.03, 0.02, 0.028); const NP = 46, pajaros = new THREE.InstancedMesh(pico, pluma, NP); pajaros.name = 'pajaros w3l3'; pajaros.frustumCulled = false; brazo.add(pajaros);
  const PU = MANO.palma * R + 20; q.remate({ at: s0 + PU, dentro: 240, voz: 'tierra', cristal: 'ceniza', cuanto: 0.6, tinte: [1.18, 0.82, 0.66], sacude: 0.9, foto: 0.5 });
  /** La mano con la nave en el metro `u` del brazo. Los dedos esperan abiertos, tiemblan, se vencen hacia ti cada vez más deprisa y, ya detrás, cierran el puño. */
  const cierra = (u: number, s: number) => {
    const p = (a: number, b: number) => Math.max(0, Math.min(1, (u - a) / (b - a))), puno = p(704, 730) ** 2.4, salto = u > 730 ? Math.exp(-(u - 730) / 30) * Math.sin((u - 730) * 0.2) * 0.05 : 0; uCalor.value = 0.35 + 0.75 * sua(p(20, 420)) + 0.7 * Math.exp(-(((u - PU) / 40) ** 2)) + 1.2 * puno * (1 - p(800, 1000));
    for (const d of dedos) { const tiembla = Math.sin(u * 0.21 + d.x) * 0.006 * p(60, 200) * (1 - p(560, 640));
      if (d.pul) { const k = p(120, PU - 6) ** 2.1, g = u > PU - 6 ? Math.exp(-(u - PU + 6) / 26) * Math.sin((u - PU + 6) * 0.16) * 0.035 : 0; d.N[0]!.rotation.set(-0.62 + 0.7 * k + tiembla + g + puno * 0.2, 0, 0); d.N[1]!.rotation.x = -0.12 + 1.5 * k + g; d.N[2]!.rotation.x = 0.12 + 0.36 * k + puno * 0.6; continue; }
      const k = p(150 + d.tarde * 260, 556 + d.tarde * 200) ** 1.9, tras = p(636 + d.tarde * 60, 712) ** 2; d.raiz.position.x = d.x + d.lado * 13 * (1 - sua(p(240, 640))) - d.lado * puno * 9; d.N[0]!.rotation.set(-0.42 + 0.6 * k + tiembla + salto, 0, d.lado * (-0.14 + 0.4 * k)); // lado +: al girar en Z se vence hacia el centro
      d.N[1]!.rotation.x = 0.16 + 1.12 * k + puno * 0.35 + salto; d.N[2]!.rotation.x = 0.14 - 0.12 * k + 1.2 * tras + puno * 0.3; }
    const hay = u > -60 && u < 1300; cantos.visible = hay; pajaros.visible = u > -300 && u < 560; if (hay) { for (let i = 0; i < NC + NB; i++) { const a = dados[i * 5]!, b = dados[i * 5 + 1]!, c = dados[i * 5 + 2]!, e = dados[i * 5 + 3]!, f = dados[i * 5 + 4]!, l = i % 2 ? 1 : -1;
      if (i < NC) { const w = (u - (250 + a * 400)) / 90, z = PZ - 20 - (a * 0.8 + b * 0.2) * 250; if (w < 0 || w > 2.6) SC.setScalar(0); else { PC.set(l * (17 + c * 22), 46 - 21 * w * w, z); SC.setScalar(0.09 + e * e * 0.5); EC.set(w * (2 + f * 4), w * 3 * f, a * 6); } }
      else { const w = (u - 722 - a * 26) / 90; if (w < 0 || w > 5) SC.setScalar(0); else { PC.set(l * (26 + w * (20 + c * 42)), 14 + w * (30 + e * 46) - 21 * w * w, NZ - 10 - w * (150 + b * 130)); SC.setScalar(0.22 + f * f * 0.95); EC.set(w * (1 + f * 2), w * 2 * a, b * 6); } }
      cantos.setMatrixAt(i, MC.compose(PC, QC.setFromEuler(EC), SC)); } cantos.instanceMatrix.needsUpdate = true; }
    if (pajaros.visible) { for (let i = 0; i < NP; i++) { const a = dados[i * 3]!, b = dados[i * 3 + 1]!, c = dados[i * 3 + 2]!, w = Math.max(0, (u - 90 - a * 90) / 90), g = (b - 0.5) * 2.2, ala = 0.35 + 0.65 * Math.abs(Math.sin(u * 0.12 + i)); if (w <= 0) SC.setScalar(0); else SC.set(0.8, 0.8 * ala * 2, 0.8); PC.set((b - 0.5) * 150 + Math.sin(g) * w * 34, 70 + c * 90 + w * (16 + a * 14), NZ + 10 - Math.cos(g) * w * 22 + Math.sin(w * 3 + i) * 5); EC.set(0.2, -g, 0); pajaros.setMatrixAt(i, MC.compose(PC, QC.setFromEuler(EC), SC)); } pajaros.instanceMatrix.needsUpdate = true; }
    if (antes < s0 + 726 && s >= s0 + 726 && s < s0 + 790) { q.tiembla(1); q.empuja(1); brazo.updateWorldMatrix(true, false); detonate(q.blasts, q.polvo, mano.set(0, 16, NZ + 20).applyMatrix4(brazo.matrixWorld), 5, v3(), v3(0, 1, 0)); }
    for (const [e, l, X, k] of [[768, 1, 74, 1.8], [806, -1, 62, 2.6], [858, 1, 96, 3.2], [905, -1, 84, 2]] as const) if (antes < s0 + e && s >= s0 + e && s < s0 + e + 60) { q.tiembla(0.25); detonate(q.blasts, q.polvo, mano.set(l * X, -84, -(e + 175)).applyMatrix4(C), k, v3(), v3(0, 1, 0)); } // los bloques, al caer en el lago
    if (antes < s0 + PU && s >= s0 + PU && s < s0 + PU + 60) { brazo.updateWorldMatrix(true, false); for (const l of [-1, 1]) detonate(q.blasts, q.polvo, mano.set(l * 52, 30, PZ - 80).applyMatrix4(brazo.matrixWorld), 1.6, v3(), v3(0, 1, 0)); }
  };
  const trozos: { m: THREE.Mesh; i: number; d: number; ha: boolean }[] = [];
  for (const [i, bs] of filas) { const L: Pieza[] = []; for (const b of bs) { const w = b.x1 - b.x0, c = (b.x0 + b.x1) / 2, z = -(i + 0.5) * R, dedo = w < 9, liso = (a: number, h: number, d: number, X: number, Y: number, Zz: number, t: number) => P(L, 'sandstone', box(a, h, d, v3(X, Y, Zz)), t, 6);
      liso(w, 1.6, R - 0.35, c, -0.8, z, i % 2 ? 0xfff2dc : 0xe6d4bc); P(L, 'sandstone', pena(w + 5, dedo ? 11 : 20, R + 5, i * 5 + c, dedo ? 0.7 : 0.35).translate(c, dedo ? -7.6 : -12.4, z), PIEDRA, 8, true);
      for (const e of [-1, 1]) P(L, 'glow2', box(0.24, 0.22, R - 1.2, v3(c + e * (w / 2 - 0.2), 0.1, z))); for (let x = b.x0 + 4.5; x < b.x1 - 3; x += 6) P(L, 'brass', box(0.35, 0.08, R * 0.5, v3(x + 1.5, 0.05, z)), 0xb08850, 4);
      const n = filas.get(i + 1); if (!n || !n.some((k) => k.x0 < b.x1 - 1 && k.x1 > b.x0 + 1)) P(L, 'glow2', box(w - 0.6, 0.2, 0.5, v3(c, 0.1, z - R / 2 + 0.6))); }
    trozos.push({ m: malla(L, brazo, i % 2 === 0), i, d: bs[0]!.trigger!.delay!, ha: false }); }

  // --- lo que pasa. Antes de pisarlo, según el metro: el brazo está en alto y encaja cuando la nave va por el pecho
  const GOLPE = s0 - 150, ALTO = new THREE.Quaternion().setFromUnitVectors(v3(0, 0, -1), v3(0.56, 0.8, -0.22).normalize()), LLANO = new THREE.Quaternion(), EJE = v3(1, 0, 0), QT = new THREE.Quaternion(), id = B[0]!.id, mano = v3(); let antes = -1e9;
  const revienta = (z: number, x: number, y: number, k: number) => detonate(q.blasts, q.polvo, mano.set(x, y, z).applyMatrix4(coloso.matrixWorld), k, v3(), v3(0, 1, 0));
  const mueve = (s: number) => {
    const cerca = s > s0 - 2600 && s < s1 + 1300; coloso.visible = cerca; if (!cerca) { antes = s; return; }
    const k = (s - (s0 - 900)) / (GOLPE - s0 + 900), a = k <= 0 ? 0 : k >= 1 ? 1 : 0.3 * sua(k / 0.7) + 0.7 * Math.max(0, (k - 0.62) / 0.38) ** 2.2, temblor = k > 1 ? Math.exp(-(s - GOLPE) / 40) * Math.sin((s - GOLPE) * 0.16) * 0.012 : 0; brazo.quaternion.slerpQuaternions(ALTO, LLANO, a).multiply(QT.setFromAxisAngle(EJE, temblor));
    const st = q.estado(); let t = -1; if (st) for (const m of st.marks) if (m[0] === id) { t = st.t - m[1]; break; }
    const cae = t < 0 ? 0 : dy * sua(t / dur); coloso.position.setFromMatrixPosition(C); coloso.position.y -= cae; cierra(s - s0, s);
    if (antes < GOLPE && s >= GOLPE && s < GOLPE + 60) { q.tiembla(1); q.empuja(0.6); coloso.updateMatrixWorld(true); revienta(-6, 34, -6, 1.5); revienta(-6, -34, -6, 1.5); }
    for (const p of trozos) { const e = t < 0 ? -1 : t - p.d, ha = e > 0; p.m.position.y = ha ? -0.5 * lv.g * e * e : 0; p.m.rotation.z = ha ? Math.sin(p.i * 2.4) * 0.05 * e * e : 0; p.m.visible = e < 4; if (ha && !p.ha && p.i % 4 === 1 && s < s1 + 200) revienta(-(p.i + 0.5) * R, 0, -8, 0.8); p.ha = ha; }
    if (cabeza) { const u = s - s0, w = Math.max(-1, Math.min(1, u / 500)); cabeza.rotation.y = 0.3 + 0.42 * sua((u + 1300) / 900) - 0.9 * Math.max(0, w); cabeza.rotation.x = 0.16 + 0.24 * sua((u + 900) / 700); } // te sigue con la vista
    antes = s;
  };
  return { mueve };
};
export default monta;
