// Mundo 10, El Convoy: la llanura de sal al anochecer. Aquí va lo que casi no se mueve: el Acorazado dentro de su tormenta, el planeta con anillos y la escolta diminuta que dice cuánto mide.
// Lo que corre por debajo (suelo, torres, molinos, pasos) y los vehículos están en `src/render/convoy.ts`. Todo sale del metro de la nave y del reloj; nada se crea en carrera.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uFogCol, uFogSun, uSun } from '../environment.ts';
import { mulberry } from '../geo.ts';
import { shared } from '../shared.ts';
import type { Mueve, Mundo } from './index.ts';
import type { Taller } from '../caida.ts';
type V = any;
const { Fn, abs, attribute, dot, exp, float, floor, fract, length, max, mix, mx_noise_float, normalize, positionGeometry, positionLocal, pow, sin, smoothstep, sqrt, step, varying, vec2, vec3 } = TSL as any;

/** Vehículos por módulos: los monta `src/render/convoy.ts`. */
export const VEHICULOS = ['cv_caja', 'cv_tren', 'cv_lona', 'cv_cisterna', 'cv_plata', 'cv_volquete', 'cv_barcaza', 'cv_caja_cola', 'cv_cisterna_cola', 'cv_plata_cola', 'cv_barcaza_cola', 'cv_cabeza', 'cv_ejes', 'cv_rueda', 'cv_escape'];
/** Piezas grandes para los tres mapas (tools/blender/convoy.py): grúa y su pinza (z = 0, el techo que agarra), vagón de tren con techo pisable a 7,9 m, vano de puente de 60 m, cubierta de 60 × 26 m con el piso en 0, torreta triple que gira sobre su eje, el gran cañón con carril arriba, y chimenea. */
export const GRANDES = ['cv_grua', 'cv_pinza', 'cv_vagon', 'cv_puente', 'cv_cubierta', 'cv_torreta', 'cv_canon', 'cv_chimenea'];
export const PIEZAS_CONVOY: string[] = [...VEHICULOS, 'cv_torre', 'cv_molino', 'cv_aspas', 'cv_paso', 'cv_grua', 'cv_vagon', 'cv_torreta', 'cv_chimenea', 'cv_acz_medio', 'cv_acz_isla', 'cv_acz_popa', 'cv_canon', 'cv_puente', 'container', 'boulder_a', 'boulder_b'];

/** Sitio de cada mapa del mundo 10: 0, llanura de sal al ocaso con el Acorazado en el horizonte; 1, paso de montaña de noche; 2, dentro de la tormenta, a su costado. */
export const sitioDe = (lv: { index: number }) => lv.index % 3;
/** Tamaño del Acorazado, tramos de casco, qué tramos son castillo, a qué distancia va y lo que corre por cada metro de la nave. */
const E = 2.3, TRAMOS = 20, ISLAS = [7, 13], SUELO = -7, LEJOS = { lado: -1080, atras: 620, paso: 0.9 }, CERCA = { lado: -215, atras: 1500, paso: 0.95 };
const uRayo = shared(new THREE.Vector4()), uSeg = shared(0);
const azar = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

/** Lejanía: siluetas de sierra una detrás de otra, cada una más comida por el aire. */
function sierras(t: Taller, capas: [dist: number, alto: number, tono: number, grano: number][], nieve: number): THREE.Object3D[] {
  return capas.map(([D, H, k, f], i) => { const g = new THREE.CylinderGeometry(D, D, 1, 96, 1, true).translate(0, 0.5, 0), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide }), q: V = positionGeometry, y: V = varying(q.y), a: V = varying(normalize(vec3(q.x, 0, q.z))); m.fog = false; m.name = 'sierra';
    const c = Fn(() => { const p = a.mul(f).toVar(), n = abs(mx_noise_float(p.add(i * 7))).oneMinus().mul(0.62).add(abs(mx_noise_float(p.mul(3.1).add(i * 3))).oneMinus().mul(0.26)).add(mx_noise_float(p.mul(11)).mul(0.07)).toVar(), cima = smoothstep(0.34, 1, n).mul(0.86).add(0.08), sol = pow(max(dot(a, normalize(vec3(uSun.x, 0, uSun.z))), 0), 3), aire = mix(uFogCol, uFogSun, sol.mul(0.8)), falda = mx_noise_float(vec3(p.x.mul(16), y.mul(9).add(n.mul(6)), p.z.mul(16))), roca = aire.mul(float(k).add(falda.mul(0.16 * (1 - k)))), blanco = smoothstep(nieve, nieve + 0.12, y.add(falda.mul(0.1))).mul(1 - k).mul(0.75); return TSL.vec4(mix(mix(roca, vec3(0.34, 0.4, 0.58), blanco), aire, smoothstep(0.3, 0, y).mul(0.6)), smoothstep(cima, cima.sub(0.006), y)); })(); m.colorNode = c.xyz; m.opacityNode = c.w;
    const o = new THREE.Mesh(g, m); o.scale.y = H; o.userData.queda = true; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = -8 + i; t.root.add(o); return o; });
}

export const convoy: Mundo = (t) => {
  const { env, look } = t, sitio = sitioDe(env.lv), A = env.assets, m0 = t.marco(0), O = new THREE.Vector3().setFromMatrixPosition(m0), raiz = new THREE.Group(), r = mulberry(1941); raiz.name = 'acorazado'; t.root.add(raiz); if (sitio === 1) return paso(t, O); const cerca = sitio === 2, V0 = cerca ? CERCA : LEJOS;
  const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), queda = <Q extends THREE.Object3D>(o: Q): Q => { o.userData.queda = true; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; return o; };
  const base = env.mats.slot('kit', 0xa79aa2, look) as any, piel = base.clone(); for (const k of Object.keys(base)) if (k.endsWith('Node')) piel[k] = base[k]; piel.name = 'acorazado';
  { const w: V = (attribute('aSlot', 'vec4') as V).w, brilla = step(0.5, w).mul(step(w, 2.5)); piel.emissiveNode = base.emissiveNode.mul(brilla.mul(2.4).add(1)); /* a este tamaño el metal pelado al sol deslumbra: chapa mate y oscura */ piel.colorNode = mix(vec3(0.2, 0.165, 0.18), vec3(base.colorNode), cerca ? 0.38 : 0.16).mul(cerca ? 0.5 : 0.42); piel.metalnessNode = float(base.metalnessNode ?? 0.3).mul(0.2); piel.roughnessNode = max(float(base.roughnessNode ?? 0.6), 0.72); }
  const copias = (n: string, M: THREE.Matrix4[]) => { const g = A.get(n)?.lod[0][0]?.geo; if (!g || !M.length) return; const o = queda(new THREE.InstancedMesh(g, piel, M.length)); M.forEach((q, i) => o.setMatrixAt(i, q)); o.name = n; raiz.add(o); return o; };
  const L = 120 * E, en = (i: number) => new THREE.Matrix4().compose(new THREE.Vector3(0, 0, -i * L), new THREE.Quaternion(), new THREE.Vector3(E, E, E));
  copias('cv_acz_popa', [en(0)]); copias('cv_acz_medio', Array.from({ length: TRAMOS }, (_, i) => i).filter((i) => !ISLAS.includes(i)).map(en)); copias('cv_acz_isla', ISLAS.map(en));
  // la artillería principal: tubos de medio kilómetro en parejas, levantados y vueltos hacia nosotros, que es lo que dice «buque de guerra» de lejos
  const TIRO: THREE.Matrix4[] = []; for (const [i, alza, giro] of [[1.6, 0.3, -0.5], [3.6, 0.36, -0.62], [5.4, 0.42, -0.4], [9.4, 0.34, -0.55], [11.2, 0.4, -0.45], [15, 0.36, -0.5]] as const) for (const d of [-1, 1]) { const K = cerca ? 2.4 : 3.6, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(alza, giro, 0, 'YXZ')), a = new THREE.Vector3(d * 11 * K, 0, -52 * K).applyQuaternion(q); TIRO.push(new THREE.Matrix4().compose(new THREE.Vector3(4 * E + a.x, 90 * E + 20 + a.y, -i * L + a.z), q, new THREE.Vector3(K, K, K))); }
  copias('cv_canon', TIRO);
  raiz.rotation.y = cerca ? 0 : -0.055;

  // --- la tormenta que levanta: una cortina oscura detrás, con los relámpagos, y otra clara por delante que se come las ruedas
  const cortina = (x: number, alto: number, z0: number, z1: number, tras: boolean, tapa = 1) => {
    const g = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.fog = false; m.name = tras ? 'tormenta' : 'polvareda';
    const largo = z1 - z0, q: V = varying(positionGeometry), Z = q.x.add(0.5).mul(largo).add(z0), Y = q.y.mul(alto), k = tras ? 1 / 420 : 1 / 150;
    m.positionNode = vec3(float(x), positionGeometry.y.mul(alto), positionGeometry.x.add(0.5).mul(largo).add(z0));
    const c = Fn(() => {
      const p = vec3(Z.mul(k), Y.mul(k * 1.5), 0).toVar(), va = uSeg.mul(tras ? 0.05 : 0.34), n1 = mx_noise_float(p.add(vec3(va.negate(), va.mul(-0.2), uSeg.mul(0.05)))).toVar(), n2 = mx_noise_float(p.mul(2.7).add(vec3(va.mul(-2.2), n1, uSeg.mul(0.09).add(7)))).toVar(), n3 = mx_noise_float(p.mul(6.8).add(vec3(va.mul(-4.5), n2, 3))).toVar(), n = n1.mul(0.6).add(n2.mul(0.34)).add(n3.mul(0.16)).toVar();
      const h = q.y, techo = tras ? float(0.62).add(n1.mul(0.42)).add(n2.mul(0.16)) : float(0.42).add(n1.mul(0.55)).add(n2.mul(0.25)), punta = smoothstep(0, 0.1, q.x.add(0.5)).mul(smoothstep(1, 0.86, q.x.add(0.5)));
      const a = smoothstep(techo, techo.sub(tras ? 0.24 : 0.5), h).mul(tras ? 0.94 : 0.9).mul(punta).mul(smoothstep(-0.02, 0.05, h)).mul(tapa).toVar();
      const luz = smoothstep(-0.35, 0.5, n.add(h.mul(tras ? 0.35 : 0.2))), sombra = uFogCol.mul(tras ? 0.34 : 0.72), sol = mix(uFogCol, uFogSun, tras ? 0.42 : 0.62).mul(tras ? 0.62 : 0.95), col = mix(sombra, sol, luz).toVar();
      if (tras) { const d = Z.sub(uRayo.x), e = Y.sub(uRayo.z), halo = exp(d.mul(d).add(e.mul(e).mul(1.6)).div(-90000)), quiebro = mx_noise_float(vec3(Y.mul(0.012), uRayo.w, 0)).mul(120).add(mx_noise_float(vec3(Y.mul(0.05), uRayo.w, 4)).mul(26)), hilo = smoothstep(9, 1.5, abs(d.sub(quiebro))).mul(smoothstep(uRayo.z.add(60), uRayo.z, Y)); col.addAssign(vec3(0.62, 0.5, 1).mul(halo.mul(1.5).mul(smoothstep(-0.5, 0.4, n)).add(hilo.mul(6))).mul(uRayo.y)); }
      return TSL.vec4(col, a);
    })(); m.colorNode = c.xyz; m.opacityNode = c.w; const o = queda(new THREE.Mesh(g, m)); o.renderOrder = tras ? -3 : -2; o.name = m.name; raiz.add(o); return o;
  };
  if (cerca) { cortina(-460, 1500, 2600, -TRAMOS * L, true); cortina(860, 900, 2600, -TRAMOS * L, true); cortina(46 * E + 26, 62, 1700, -TRAMOS * L, false, 0.75); cortina(330, 120, 1700, -TRAMOS * L, false, 0.8); }
  else { cortina(-520, 1050, 1500, -TRAMOS * L - 500, true); cortina(46 * E + 60, 190, 700, -TRAMOS * L, false); cortina(46 * E + 190, 95, 1000, -TRAMOS * L, false); }

  // dentro de la tormenta no hay cielo: un muro de polvo que gira alrededor, con claros por donde se cuela el sol
  let muro: THREE.Mesh | null = null; if (cerca) { const g = new THREE.CylinderGeometry(3600, 4300, 1, 64, 1, true).translate(0, 0.5, 0), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide }), q: V = positionGeometry, y: V = varying(q.y), a: V = varying(normalize(vec3(q.x, 0, q.z))); m.fog = false; m.name = 'muro';
    const c = Fn(() => { const p = vec3(a.x.mul(2.6), y.mul(3.4), a.z.mul(2.6)).toVar(), n1 = mx_noise_float(p.add(vec3(uSeg.mul(0.05), uSeg.mul(-0.03), 0))).toVar(), n2 = mx_noise_float(p.mul(2.8).add(vec3(uSeg.mul(0.16), n1.mul(1.3), 5))).toVar(), n3 = mx_noise_float(p.mul(7).add(vec3(uSeg.mul(0.36), n2, 2))), n = n1.mul(0.6).add(n2.mul(0.38)).add(n3.mul(0.2)).toVar(), sol = pow(max(dot(a, normalize(vec3(uSun.x, 0, uSun.z))), 0), 4), luz = smoothstep(-0.5, 0.6, n.add(sol.mul(0.5))), fl = uRayo.y.mul(smoothstep(-0.1, 0.5, n2)).mul(pow(max(dot(a, normalize(vec3(sin(uRayo.w), 0, -1))), 0), 6)); return TSL.vec4(mix(uFogCol.mul(0.42), mix(uFogCol, uFogSun, sol.mul(0.8).add(0.12)), luz).mul(y.mul(-0.45).add(1)).add(vec3(0.7, 0.55, 1).mul(fl).mul(0.9)), smoothstep(1, 0.72, y.add(n.mul(0.3))).mul(0.97)); })(); m.colorNode = c.xyz; m.opacityNode = c.w; muro = queda(new THREE.Mesh(g, m)); muro.scale.y = 5200; muro.renderOrder = -9; t.root.add(muro); }

  // --- humo de las chimeneas del castillo, tumbado hacia atrás
  { const P: number[] = [], U: number[] = [], S: number[] = [], I: number[] = []; for (const [i, k] of ISLAS.entries()) for (const [y, h] of [[14, 177], [-2, 163]] as const) { const x = 6 * E, Y = h * E, z = -k * L - y * E + 30, n = P.length / 3; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) { P.push(x, Y - 12 + (b ? 210 : -20) * a + b * 22, z + a * 780); U.push(a, b); S.push(i * 3 + y); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('sem', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.fog = false; m.name = 'humareda'; const u: V = varying(attribute('uv', 'vec2')), s: V = varying(attribute('sem', 'float')), n = mx_noise_float(vec3(u.x.mul(5).sub(uSeg.mul(0.5)), u.y.mul(1.6), s)).add(mx_noise_float(vec3(u.x.mul(14).sub(uSeg.mul(1.1)), u.y.mul(4), s.add(5))).mul(0.5));
    m.colorNode = mix(uFogCol.mul(0.22), mix(uFogCol, uFogSun, 0.5).mul(0.7), u.y.mul(0.6).add(n.mul(0.4)).clamp(0, 1)); m.opacityNode = smoothstep(0, 0.35, float(0.5).sub(abs(u.y.sub(0.5))).add(n.mul(0.22)).sub(0.06)).mul(smoothstep(1, 0.35, u.x)).mul(0.85); const o = queda(new THREE.Mesh(g, m)); o.renderOrder = -2; raiz.add(o); }

  // --- escolta: camiones de verdad, a tamaño real, entre la pista y el casco
  const escolta = new THREE.Group(); t.root.add(escolta); if (!cerca) { const g = A.get('cv_cabeza')?.lod[1][0]?.geo, c = A.get('cv_tren')?.lod[1][0]?.geo, M: THREE.Matrix4[] = [], C: THREE.Matrix4[] = []; for (let i = 0; i < 26; i++) { const x = -(170 + r() * 560), z = -(i * 58 + r() * 40) + 120, q = new THREE.Quaternion(), e = new THREE.Vector3(1.5, 1.5, 1.5); M.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), q, e)); for (let k = 0; k < 2; k++) C.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z + 19 + k * 18.6), q, e)); }
    for (const [G, l] of [[g, M], [c, C]] as const) if (G) { const o = queda(new THREE.InstancedMesh(G, piel, l.length)); l.forEach((q, i) => o.setMatrixAt(i, q)); escolta.add(o); }
    // su cola de polvo, una lengua baja por camión
    const pg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0); pg.index = pl.index; pg.setAttribute('position', pl.attributes.position!); pg.setAttribute('uv', pl.attributes.uv!); pg.instanceCount = M.length; pg.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(M.flatMap((q) => [q.elements[12]!, q.elements[14]! + 30, 90 + r() * 120, r() * 9])), 4));
    const pm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), a: V = attribute('aP', 'vec4'), q: V = positionGeometry, u: V = varying(attribute('uv', 'vec2')), s: V = varying(a.w); pm.fog = true; pm.name = 'colas'; pm.positionNode = vec3(a.x.add(4), q.y.mul(q.x.mul(17).add(5)), a.y.add(q.x.mul(a.z)));
    const n = mx_noise_float(vec3(u.x.mul(5).sub(uSeg.mul(1.4)), u.y.mul(1.5), s)); pm.colorNode = mix(uFogCol, uFogSun, 0.6).mul(0.85); pm.opacityNode = smoothstep(1, 0.1, u.y.add(n.mul(0.6))).mul(smoothstep(1, 0.2, u.x)).mul(0.6); const o = queda(new THREE.Mesh(pg, pm)); o.renderOrder = -1; escolta.add(o); }
  // el mercancías de la vía, que va casi a nuestro paso, y al otro lado las sierras del borde de la sal
  const tren = new THREE.Group(), lejos = cerca ? [] : sierras(t, [[5200, 620, 0.72, 2.6], [4400, 330, 0.5, 4.2]], 9); t.root.add(tren);
  if (!cerca) { const g = A.get('cv_vagon')?.lod[0][0]?.geo; if (g) { const o = queda(new THREE.InstancedMesh(g, piel, 22)); for (let i = 0; i < 22; i++) o.setMatrixAt(i, new THREE.Matrix4().makeTranslation(46, 0.3, -i * 33.4)); tren.add(o); } }

  // --- el planeta: un solo cuadro muy lejos, siempre en el mismo sitio del cielo
  const D = 7200, dir = new THREE.Vector3(-0.3, 0.33, -0.9).normalize(), pg = new THREE.PlaneGeometry(2, 2), pm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), pl = queda(new THREE.Mesh(pg, pm)); pm.fog = false; pm.name = 'planeta'; pl.renderOrder = -9; pl.scale.setScalar(D * 0.36); pl.visible = !cerca; t.root.add(pl);
  { const q0: V = varying(positionGeometry.xy).mul(2.5), ca = Math.cos(0.42), sa = Math.sin(0.42);
    const f = Fn(() => {
      const q = vec2(q0.x.mul(ca).add(q0.y.mul(sa)), q0.y.mul(ca).sub(q0.x.mul(sa))).toVar(), R = length(q).toVar(), disco = smoothstep(1.006, 0.99, R), z = sqrt(max(R.mul(R).oneMinus(), 0)), N = vec3(q.x, q.y, z), dia = smoothstep(-0.12, 0.75, dot(N, vec3(0.74, -0.42, 0.52)));
      const lat = N.y.mul(0.95).add(z.mul(0.3)), b = mx_noise_float(vec3(lat.mul(9), 0.5, 0)).mul(0.6).add(mx_noise_float(vec3(lat.mul(24), N.x.mul(1.2), 4)).mul(0.35)), tor = mx_noise_float(vec3(N.x.mul(3), lat.mul(14), 9)).mul(0.2), suelo = mix(vec3(0.42, 0.2, 0.42), vec3(1, 0.6, 0.42), smoothstep(-0.5, 0.5, b.add(tor)));
      const e = length(vec2(q.x, q.y.div(0.24))).toVar(), banda = smoothstep(1.32, 1.4, e).mul(smoothstep(2.32, 2.22, e)).mul(smoothstep(0.025, 0.05, abs(e.sub(1.86)))).mul(mx_noise_float(vec3(e.mul(13), 2, 0)).mul(0.5).add(0.62).clamp(0.12, 1)).toVar(), delante = step(q.y, 0), sombra = smoothstep(0.8, 1.05, length(vec2(q.x.add(0.55), q.y.mul(2.2).sub(0.2)))).mul(0.75).add(0.25);
      const anillo = banda.mul(max(delante, disco.oneMinus())), raya = smoothstep(0.1, 0, abs(q.y.sub(0.13).add(q.x.mul(q.x).mul(0.12)))).mul(0.45), cp = suelo.mul(dia.mul(1.15).add(0.05)).mul(raya.oneMinus()).add(vec3(1, 0.55, 0.45).mul(pow(z.oneMinus(), 3)).mul(dia).mul(0.8)), ap = disco.mul(dia.mul(0.62).add(0.3)), cr = mix(vec3(0.8, 0.52, 0.62), vec3(1, 0.82, 0.68), fract(e.mul(3.1))).mul(sombra).mul(1.05);
      const al = max(ap, anillo.mul(0.86)), col = mix(cp, cr, anillo); return TSL.vec4(col, al.mul(0.95));
    })(); pm.colorNode = f.xyz; pm.opacityNode = f.w; }

  // con curvas: el Acorazado sigue el rumbo general (el camino repartido en 3 km); la escolta va recta, se separa en la primera curva y vuelve a alcanzarnos en la recta del final; el tren va por su vía, vagón a vagón
  const cu = env.cu, a = new Float64Array(12), curvo = env.lv.curve.some((k) => k.yaw || k.pitch), N = Math.ceil(env.lv.length / 100) + 1, medio: number[][] = [], vias = tren.children[0] as THREE.InstancedMesh | undefined, M = new THREE.Matrix4(), e = [v3(), v3(), v3()] as const;
  if (curvo) for (let i = 0; i < N; i++) { const m = [0, 0, 0]; for (let j = -15; j <= 15; j++) { cu.at(Math.max(-190, i * 100 + j * 100), 0, 0, a); m[0]! += a[0]! / 31; m[1]! += a[1]! / 31; m[2]! += (a[2]! + i * 100 + j * 100) / 31; } medio.push(m); }
  const ANCLA = 4500, giro = (() => { cu.at(ANCLA, 0, 0, a, true); return -Math.atan2(a[9]!, -a[11]!); })(), pieAncla = v3(a[0]!, a[1]!, a[2]!);
  return (s, seg, cam) => {
    uSeg.value = seg % 3600; raiz.position.set(O.x + V0.lado, O.y + SUELO - 3, O.z - s * V0.paso + V0.atras); escolta.position.set(O.x, O.y + SUELO, O.z - s * 0.985); muro?.position.set(cam.x, O.y - 260, cam.z); tren.position.set(O.x, O.y + SUELO, O.z - s * 0.93 + 60 - 420); let Y = O.y; if (curvo) {
      const q = Math.max(0, Math.min(N - 1.001, s / 100)), i = Math.floor(q), t = q - i, m = (j: number) => medio[i]![j]! + (medio[i + 1]![j]! - medio[i]![j]!) * t; raiz.position.x = m(0) + V0.lado; raiz.position.z += m(2) - O.z; cu.at(s, 0, 0, a); Y = a[1]!; raiz.position.y = m(1) + SUELO - 3;
      escolta.visible = s < 2450 || s > 3500; if (s > 2450) { const k = Math.min(1, Math.max(0, (s - 3700) / 1300)), d = s * 0.985 - ANCLA - 1900 * (1 - k * k * (3 - 2 * k)); escolta.rotation.y = giro; escolta.position.set(pieAncla.x - Math.sin(giro) * d, Y + SUELO, pieAncla.z - Math.cos(giro) * d); } else escolta.rotation.y = 0;
      if (vias) { tren.position.set(0, 0, 0); for (let k = 0; k < 22; k++) { cu.at(s * 0.93 + 360 + k * 33.4, 0, 0, a, true); const l = Math.hypot(a[9]!, a[11]!), fx = a[9]! / l, fz = a[11]! / l; M.makeBasis(e[0].set(-fz, 0, fx), e[1].set(0, 1, 0), e[2].set(-fx, 0, -fz)).setPosition(a[0]! - fz * 46, a[1]! + SUELO + 0.3, a[2]! + fx * 46); vias.setMatrixAt(k, M); } vias.instanceMatrix.needsUpdate = true; } }
    for (const o of lejos) o.position.set(cam.x, Y - 30, cam.z);
    pl.position.copy(cam).addScaledVector(dir, D); pl.lookAt(cam);
    const k = Math.floor(seg / 1.35), f = seg - k * 1.35, on = azar(k) > 0.38 ? 1 : 0, golpe = Math.exp(-f * 7) + 0.75 * Math.exp(-Math.abs(f - 0.17) * 22); uRayo.value.set(-(600 + azar(k + 0.3) * (cerca ? 1900 : 3600)) - s * (1 - V0.paso) - (cerca ? 1500 : 0), on * golpe * (0.5 + azar(k + 0.7)), 330 + azar(k + 0.5) * 330, (k % 97) * 3.1);
  };
};

/** El paso de montaña, de noche: luna llena entre las nubes, estrellas y tres sierras nevadas; al fondo del valle, las luces de otra columna que sube. */
const paso = (t: Taller, O: THREE.Vector3): Mueve => {
  const queda = <Q extends THREE.Object3D>(o: Q): Q => { o.userData.queda = true; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; t.root.add(o); return o; };
  const cielo = new THREE.Group(); queda(cielo); const lejos = sierras(t, [[5200, 2300, 0.8, 2.2], [4200, 1500, 0.56, 3.1], [3200, 820, 0.32, 4.6]], 0.42);
  const D = 7200, dir = new THREE.Vector3(0.36, 0.34, -0.87).normalize(), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), luna = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); m.fog = false; m.name = 'luna'; luna.renderOrder = -9; luna.scale.setScalar(D * 0.36); luna.userData.queda = true; luna.frustumCulled = false; cielo.add(luna);
  { const q: V = varying(positionGeometry.xy).mul(3.2), f = Fn(() => {
      const R = length(q).toVar(), disco = smoothstep(1.004, 0.988, R).toVar(), z = sqrt(max(R.mul(R).oneMinus(), 0)), N = vec3(q.x, q.y, z), mar = smoothstep(-0.12, 0.34, mx_noise_float(N.mul(1.7).add(4)).add(mx_noise_float(N.mul(4.6)).mul(0.4))), w = (TSL as any).mx_worley_noise_float(N.mul(4.2)), w2 = (TSL as any).mx_worley_noise_float(N.mul(10)), aro = smoothstep(0.2, 0.26, w).mul(smoothstep(0.36, 0.27, w)).mul(0.22).add(smoothstep(0.16, 0.24, w2).mul(smoothstep(0.36, 0.25, w2)).mul(0.13)).sub(smoothstep(0.22, 0.1, w).mul(0.14)), dia = smoothstep(-0.35, 0.5, dot(N, vec3(-0.55, 0.3, 0.78)));
      const cara = vec3(0.92, 0.95, 1.06).mul(mix(float(1), float(0.56), mar).add(aro).add(mx_noise_float(N.mul(16)).mul(0.06))).mul(dia.mul(0.97).add(0.03)).mul(1.9), halo = exp(R.sub(1).max(0).mul(-2.3)).mul(smoothstep(3.2, 2, R)).mul(0.42), anillo = smoothstep(0.1, 0, abs(R.sub(2.1))).mul(0.05), al = max(disco, halo.add(anillo));
      return TSL.vec4(mix(vec3(0.42, 0.52, 0.95), cara, disco), al); })(); m.colorNode = f.xyz; m.opacityNode = f.w; }
  { const r = mulberry(77), N = 620, g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1), P = new Float32Array(N * 4), e = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), a: V = attribute('aP', 'vec4'), u: V = varying(attribute('uv', 'vec2')), k: V = varying(a.w); g.index = b.index; g.setAttribute('position', b.attributes.position!); g.setAttribute('uv', b.attributes.uv!); g.instanceCount = N;
    for (let i = 0; i < N; i++) { const h = r() * 2.6 - 1.3, y = 0.12 + r() * 0.75, c = Math.sqrt(1 - y * y); P.set([Math.sin(h) * c * 7600, y * 7600, -Math.cos(h) * c * 7600, 0.25 + r() ** 5 * 2.4], i * 4); } g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4));
    e.fog = false; e.name = 'estrellas'; e.positionNode = a.xyz.add(positionGeometry.mul(a.w.mul(9).add(15))); e.colorNode = vec3(0.8, 0.88, 1.2).mul(k.mul(sin(uSeg.mul(3).add(a.x)).mul(0.2).add(0.9))).mul(smoothstep(0.5, 0.05, length(u.sub(0.5)))); const o = new THREE.Mesh(g, e); o.frustumCulled = false; o.renderOrder = -10; o.userData.queda = true; cielo.add(o); }
  return (_s, seg, cam) => { uSeg.value = seg % 3600; cielo.position.copy(cam); luna.position.copy(dir).multiplyScalar(D); luna.lookAt(cam); for (const o of lejos) o.position.set(cam.x, O.y - 160, cam.z); };
};
