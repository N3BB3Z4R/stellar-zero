// Marejada: lo que hay en el mar. Barcos partidos, plataformas y contenedores que suben y bajan con la misma ola que se ve; un faro de trescientos metros que da la vuelta a compás; y, abajo, el pecio y la ballena.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Taller } from '../caida.ts';
import { uBolt, uFogCol, uFogSun, uSun } from '../environment.ts';
import { uBeat } from '../materials.ts';
import { ondas } from '../ola.ts';
import { shared } from '../shared.ts';
import { altura } from './agua.ts';
import { n1, uHondo, uTemp } from './temporal.ts';
const { Fn, abs, attribute, cameraPosition, dot, float, length, max, mix, modelWorldMatrix, normalWorld, normalize, positionGeometry, positionLocal, positionWorld, pow, sin, smoothstep, time, uv, vec2, vec3, vec4 } = TSL as any;
type V = any; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), RY = (a: number) => new THREE.Matrix4().makeRotationY(a);
export const PIEZAS_FLOTA = ['mar_petrolero', 'mar_popa', 'mar_plataforma', 'mar_remolcador', 'mar_deriva', 'mar_faro', 'mar_costillar', 'mar_ballena'];
/** Hacia dónde alumbra el faro grande (y al revés: son dos haces) y dónde está la lámpara. */
export const uFaro = shared(v3(0, 0, -1)), uLampara = shared(v3());

/** Superficie de lo que está bajo el agua: color plano, sombra de contacto del modelo y la luz de arriba bailando encima. */
function hundida(a: number, b: number, nada = false) {
  const m = new THREE.MeshBasicNodeMaterial(); m.name = 'hundida'; m.side = THREE.DoubleSide; const A = new THREE.Color(a), B = new THREE.Color(b);
  if (nada) m.positionNode = Fn(() => { const p = positionLocal.toVar(), cola = smoothstep(6, 34, p.z), aleta = smoothstep(6, 18, abs(p.x)).mul(cola.oneMinus()); return p.add(vec3(0, sin(time.mul(1.5).sub(p.z.mul(0.075))).mul(cola.mul(cola).mul(5.5)).add(sin(time.mul(1.5).add(0.9)).mul(aleta).mul(3.4)), 0)); })();
  m.colorNode = Fn(() => { const w: V = positionWorld, N = normalize(normalWorld), k = attribute('color', 'vec4').x, o = float(1).sub(abs(n1(w.xz.mul(0.13).add(time.mul(0.35))).mul(2).sub(1))), q = float(1).sub(abs(n1(w.zx.mul(0.17).sub(time.mul(0.28))).mul(2).sub(1))), red = pow(o.mul(q), 5).mul(2.4).mul(smoothstep(-0.1, 0.7, N.y)), man = n1(w.xz.mul(0.3).add(w.y.mul(0.35))); return mix(vec3(A.r, A.g, A.b), vec3(B.r, B.g, B.b), nada ? smoothstep(0.25, -0.35, N.y) : man).mul(k.mul(0.8).add(0.35)).mul(N.y.mul(0.35).add(0.75)).mul(uFogCol.mul(1.3).add(uFogSun.mul(red.add(0.16)))); })(); return m;
}
/** Un modelo del kit que flota: su sitio sale de la matriz, así que un solo material vale para todos. */
function flotante(t: Taller) {
  const m0: any = (t.env as any).mats.slot('kit', 0xffffff, t.look), m = m0.clone(); for (const k of Object.keys(m0)) if (k.endsWith('Node')) m[k] = m0[k]; m.name = 'flota';
  const O = ondas, c = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz, d = c.sub(O.uP), lado = vec3(O.uF.z.negate(), 0, O.uF.x), s = O.uS.x.add(dot(d, O.uF)), x = dot(d, lado), h = altura(O, x, s).x, hs = altura(O, x, s.add(24)).x.sub(h).div(24), antes = m0.positionNode;
  m.positionNode = Fn(() => { const p = (antes ? vec3(antes) : positionLocal).toVar(), e = length(modelWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz), w = modelWorldMatrix.mul(vec4(p, 0)).xyz; return p.add(vec3(0, h.add(O.uN.x).sub(c.y).add(dot(w, O.uF).mul(hs).mul(0.45)).add(sin(time.mul(0.7).add(c.x)).mul(0.6)).div(e), 0)); })(); return m;
}

export function flota(t: Taller): (s: number, seg: number, cam: THREE.Vector3) => void {
  const { lv, env, root } = t, as = (env as any).assets, geo = (n: string): THREE.BufferGeometry | null => as.get(n)?.lod[0][0]?.geo ?? null, L = lv.length, libre = (s: number) => !(lv.aguas ?? []).some((a) => s > a.a - 260 && s < a.z + 160);
  const pon = (g: THREE.BufferGeometry | null, m: THREE.Material, M: THREE.Matrix4, n: string) => { if (!g) return null; const o = new THREE.Mesh(g, m); o.name = n; o.matrixAutoUpdate = false; o.matrix.copy(M); o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.userData.mar = true; root.add(o); return o; };
  { // a la deriva: lo grande lejos y en turnos, lo pequeño junto a la pista para que pase deprisa
    const m = flotante(t), f = (n: string, s: number, x: number, giro: number, e = 1, ve = 2300) => { if (s > L + 500 || !libre(s)) return; const o = pon(geo(n), m, t.marco(s, x).multiply(RY(giro)).scale(v3(e, e, e)), n); if (o) t.vis.push({ m: o, s0: s - ve + 1000, s1: s + 160 }); };
    f('mar_remolcador', 330, -74, 0.5, 1.3); for (let s = 760, i = 0; s < L; s += 1750, i++) { const d = i % 2 ? 1 : -1; f('mar_popa', s, d * 215, d * 0.9, 1.5); f('mar_petrolero', s + 330, d * 330, -d * 0.5, 1.6); f('mar_remolcador', s + 210, d * 120, d * 2.2, 1.2); f('mar_plataforma', s + 1000, -d * 300, i * 1.3, 1.7); }
    for (let s = 170; s < L; s += t.entre(150, 330)) f('mar_deriva', s, (t.R() < 0.5 ? -1 : 1) * t.entre(46, 105), t.R() * 6, t.entre(0.8, 1.4), 1000);
  }
  // faro: siempre a dos kilómetros y medio, hasta que de verdad se llega a él
  const gf = geo('mar_faro'), mf = new THREE.MeshBasicNodeMaterial(); mf.name = 'faro'; mf.fog = false; {
    const y = positionGeometry.y, N = normalize(normalWorld), col = mix(vec3(0.75, 0.74, 0.7), vec3(0.62, 0.09, 0.04), smoothstep(0.2, 0.3, sin(y.sub(8).mul(0.1257)).mul(0.5).add(0.5)).mul(smoothstep(52, 56, y))), roca = smoothstep(44, 34, y), luz = uFogCol.mul(0.5).add(uFogSun.mul(max(dot(N, uSun), 0).mul(1.1).add(pow(max(dot(N, uSun).add(0.5), 0), 3).mul(0.1)))).add(uBolt.mul(0.25)), lamp = smoothstep(246, 248, y).mul(smoothstep(266, 264, y)).mul(smoothstep(9.6, 9.2, length(positionGeometry.xz)));
    mf.colorNode = mix(mix(mix(col, vec3(0.09, 0.1, 0.1), roca).mul(luz).mul(attribute('color', 'vec4').x.mul(0.7).add(0.3)), uFogCol.mul(0.85), mix(float(0.3), float(0.5), uTemp).add(smoothstep(60, -10, y).mul(0.3))), vec3(9, 7.4, 4.4), lamp);
  }
  const faro = pon(gf, mf, new THREE.Matrix4(), 'mar_faro'), mh = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); mh.name = 'haz del faro'; mh.fog = false; {
    const u: V = uv(), n = normalize(normalWorld), d = normalize(positionWorld.sub(cameraPosition)), canto = pow(abs(dot(n, d)), 1.6), l = u.y; mh.colorNode = vec3(1, 0.86, 0.6).mul(canto.mul(pow(l, 2.2)).mul(mix(float(0.42), float(0.9), uTemp)).mul(n1(vec2(l.mul(14).add(time.mul(0.4)), u.x.mul(6))).mul(0.5).add(0.6)));
  }
  const gh = new THREE.CylinderGeometry(9, 150, 2600, 24, 1, true).translate(0, -1300, 0).rotateX(Math.PI / 2), g2 = gh.clone().rotateY(Math.PI), haz = pon(gh, mh, new THREE.Matrix4(), 'haz'), haz2 = pon(g2, mh, new THREE.Matrix4(), 'haz'), md = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); md.name = 'destello'; md.fog = false;
  { const r = length(uv().sub(0.5)).mul(2), a = pow(abs(dot(normalize(cameraPosition.sub(uLampara)), uFaro)), 60); md.colorNode = vec3(1, 0.84, 0.56).mul(pow(max(r.oneMinus(), 0), 3).mul(a.mul(5).add(0.35))); } const destello = pon(new THREE.PlaneGeometry(520, 520), md, new THREE.Matrix4(), 'destello');
  for (const o of [haz, haz2, destello]) if (o) o.renderOrder = 4;
  // bajo el agua: el pecio que la pista cruza por dentro, medio barco más allá y la ballena
  const ball: { o: THREE.Mesh; a: number; b: number }[] = [];
  for (const a of lv.aguas ?? []) {
    const mp = hundida(0x4a3426, 0x6c7460), te = lv.blocks.filter((q) => q.role === 'roof' && q.s0 > a.s0 && q.s1 < a.s1)[0], gc = geo('mar_costillar'), ve = (o: THREE.Object3D | null) => { if (o) t.vis.push({ m: o, s0: a.a + 1000, s1: a.z }); };
    if (te && gc) { const s0 = te.s0 - 40, n = Math.ceil((te.s1 - te.s0 + 80) / 24), im = new THREE.InstancedMesh(gc, mp, n), y = te.y0 - 9; for (let i = 0; i < n; i++) im.setMatrixAt(i, t.marco(s0 + i * 24, 0, y - 2).multiply(new THREE.Matrix4().makeScale(i % 2 ? -1 : 1, 1, 1))); im.frustumCulled = false; im.castShadow = im.receiveShadow = false; im.userData.mar = true; im.name = 'pecio'; root.add(im); ve(im); ve(pon(geo('mar_petrolero'), mp, t.marco(te.s1 + 330, 150, y - 16).multiply(RY(0.7)).multiply(new THREE.Matrix4().makeRotationZ(0.5)), 'pecio')); ve(pon(geo('mar_popa'), mp, t.marco(te.s0 - 170, -120, y - 20).multiply(RY(-0.6)).multiply(new THREE.Matrix4().makeRotationZ(-0.35)), 'pecio')); }
    const gb = geo('mar_ballena'), mb = hundida(0x24343c, 0xb8c4b8, true); for (const [k, e] of [[0, 1.5], [1, 0.62]] as const) { const o = pon(gb, mb, new THREE.Matrix4(), 'ballena'); if (o) { ball.push({ o, a: a.s0 + 40, b: k }); o.scale.setScalar(e); ve(o); } }
  }
  const P = v3(), M = new THREE.Matrix4(), E = 1.8;
  return (s, _seg, cam) => {
    const lejos = Math.min(L + 620, s + 2500), h = uHondo.value as number; if (faro) {
      P.setFromMatrixPosition(t.marco(lejos, -330)); P.y = ondas.uN.value.x - 14; faro.matrix.makeScale(E, E, E).setPosition(P.x, P.y, P.z); faro.matrixWorldNeedsUpdate = true; const a = (uBeat.value as number) * (Math.PI / 16); uLampara.value.set(P.x, P.y + 256 * E, P.z); uFaro.value.set(-Math.sin(a), 0, -Math.cos(a)); M.copy(RY(a)).setPosition(P.x, P.y + 256 * E, P.z); for (const o of [haz, haz2]) if (o) { o.matrix.copy(M); o.matrixWorldNeedsUpdate = true; }
      if (destello) { destello.matrix.lookAt(cam, uLampara.value, v3(0, 1, 0)).setPosition(P.x, P.y + 256 * E, P.z); destello.matrixWorldNeedsUpdate = true; } for (const o of [faro, haz, haz2, destello]) if (o) o.visible = h < 0.5;
    }
    for (const b of ball) { const e = s - b.a, q = b.a + 190 + b.b * 26 + e * 0.74, x = -Math.max(34, 92 - e * 0.11) - b.b * 30; b.o.matrix.copy(t.marco(q, x, 15 + b.b * 9 + Math.sin(e * 0.006) * 5)).multiply(RY(-0.12)).scale(b.o.scale); b.o.matrixWorldNeedsUpdate = true; }
  };
}
