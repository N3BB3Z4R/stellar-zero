// Las Muelas: ruedas de dientes de noventa metros por fuera del tubo, y el apagón: los tramos se apagan de lejos a cerca, el borde de cada placa se enciende un compás antes y la nave dispara a cada pulso para ver.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Propio } from '../render/propio.ts';
import type { Curve } from '../track/curve.ts';
import { RADIO, cierre } from '../sim/tubo.ts';
import { shared } from '../render/shared.ts';
import { uBeat } from '../render/materials.ts';
import { apagaTodo, uFaros, uOscuro, uTiros } from '../render/apagon.ts';
const { abs, attribute, cos, exp, fract, max, mix, mx_noise_float, positionLocal, smoothstep, vec3 } = TSL as any;
import { uHorno } from '../render/mundos/garganta.ts';
const TAU = Math.PI * 2, CHISPA = new THREE.Color(9, 3.4, 0.7);

/** Corona dentada: por dentro, muelas romas que asoman entre las placas; por fuera, dientes de engranaje. */
function corona(): THREE.BufferGeometry {
  const f = new THREE.Shape(), h = new THREE.Path(), N = 30, M = 14, diente = (k: number) => { k = Math.abs((k % 1) - 0.5) * 2; return k < 0.45 ? 1 : k > 0.7 ? 0 : 1 - (k - 0.45) / 0.25; };
  for (let i = 0; i <= N * 8; i++) { const a = (i / (N * 8)) * TAU, r = 40 + 5 * diente((i / 8) % 1); i ? f.lineTo(Math.cos(a) * r, Math.sin(a) * r) : f.moveTo(r, 0); }
  for (let i = 0; i <= M * 10; i++) { const a = -(i / (M * 10)) * TAU, k = (i / 10) % 1, r = 22.5 - 5 * diente(k) + 0.7 * Math.max(0, Math.cos((k - 0.5) * 22)) * diente(k); i ? h.lineTo(Math.cos(a) * r, Math.sin(a) * r) : h.moveTo(r, 0); }
  f.holes.push(h); const g = new THREE.ExtrudeGeometry(f, { depth: 7, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.9, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -3.5); return g;
}

const monta: Propio = (t, q) => {
  const lv = t.lv, cu = (t as unknown as { cu: Curve }).cu, o = new Float64Array(12), raiz = new THREE.Group(), D0 = lv.sections.find((z) => z.name === 'Los dientes')!.s, D1 = lv.sections.find((z) => z.name === 'Escupido')!.s, de = (n: string) => lv.sections.find((z) => z.name === n)!.s, seg = 60 / lv.bpm;
  const A = de('Se funde un plomo') + 60, Z0 = de('El apagón'), Z = de('La gran rueda') - 34, P = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), F = new THREE.Vector3(), m4 = new THREE.Matrix4(), giro = new THREE.Matrix4();
  // ruedas
  const S: number[] = []; for (let s = de('Molares') + 60; s < D0 - 40; /* en Los dientes, ninguna: llenaban la imagen y tapaban la placa que viene */ s += s > Z ? 74 : 118) S.push(s);
  const acero = new THREE.MeshStandardNodeMaterial({ metalness: 0.55, roughness: 0.48 }); acero.name = 'muela-rueda'; { const n = mx_noise_float(positionLocal.mul(0.35)).mul(0.5).add(0.5), r = positionLocal.xy.length(), filo = smoothstep(21.5, 17.6, r); (acero as any).colorNode = mix(mix(vec3(0.1, 0.095, 0.1), vec3(0.24, 0.13, 0.08), n), vec3(0.62, 0.55, 0.45), filo.mul(0.75)); (acero as any).emissiveNode = vec3(0.1, 0.055, 0.04).mul(filo.add(0.25)).mul(n.add(0.4)).add(vec3(1.2, 0.25, 0.05).mul(smoothstep(1.2, 0.3, abs(r.sub(31))).mul(fract(uBeat).oneMinus().mul(0.5).add(0.25)))); }
  const ruedas = new THREE.InstancedMesh(corona(), acero, S.length); ruedas.name = 'ruedas'; ruedas.frustumCulled = false; const base = S.map((s) => { cu.at(s, 0, RADIO, o, true); return new THREE.Matrix4().makeBasis(X.set(o[3]!, o[4]!, o[5]!), Y.set(o[6]!, o[7]!, o[8]!), F.set(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!); }); base.forEach((b, i) => ruedas.setMatrixAt(i, b));
  // bordes: cada placa del apagón, con el metro en que empieza para saber cuándo le toca
  const uFrente = shared(-1), p: number[] = [], w: number[] = [], ix: number[] = [], pon = (s: number, x: number, y: number, b0: number, c: number) => { cu.at(s, x, y, o); p.push(o[0]!, o[1]!, o[2]!); w.push(b0, c); return p.length / 3 - 1; };
  const llano = cu.tubo; cu.tubo = (s) => cierre(lv, s); // el juego enrolla la pista después de montar el decorado, y los bordes tienen que seguir la pared
  for (const b of lv.blocks) { if (b.role !== 'floor' || b.motion || b.s1 < Z0 + 1 || (b.s0 > Z - 4 && b.s0 < D0 + 40) || b.s0 > D1 - 160) continue; const y = b.y0 + 0.42, c = b.surf === 'impulso' ? 1 : 0, L = Math.ceil((b.s1 - b.s0) / 5), W = Math.ceil((b.x1 - b.x0) / 2);
    for (const [x, d] of [[b.x0, 1], [b.x1, -1]] as const) for (let i = 0, a = 0, e = 0; i <= L; i++) { const s = b.s0 + ((b.s1 - b.s0) * i) / L, u = pon(s, x - d * 0.3, y + 0.55, b.s0, c), v = pon(s, x + d * 0.25, y + 0.05, b.s0, c); if (i) ix.push(a, e, v, a, v, u); a = u; e = v; }
    for (const [s, d] of [[b.s0, 1.6], [b.s1, -1.6]] as const) for (let i = 0, a = 0, e = 0; i <= W; i++) { const x = b.x0 + ((b.x1 - b.x0) * i) / W, u = pon(s, x, y, b.s0, c), v = pon(s + d, x, y, b.s0, c); if (i) ix.push(a, e, v, a, v, u); a = u; e = v; }
    if (b.s0 > D0) for (let i = 0, a = 0, e = 0; i <= W; i++) { const x = b.x0 + ((b.x1 - b.x0) * i) / W, u = pon(b.s0 - 0.1, x, b.y0 + 0.5, b.s0, c), v = pon(b.s0 - 0.1, x, b.y0 - 1.3, b.s0, c); if (i) ix.push(a, e, v, a, v, u); a = u; e = v; } } // el canto de entrada, de pie y grueso: se ve de frente desde la placa anterior
  cu.tubo = llano; const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gb.setAttribute('turno', new THREE.Float32BufferAttribute(w, 2)); gb.setIndex(ix);
  const luz = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); luz.name = 'borde'; luz.forceSinglePass = true; { const T = attribute('turno', 'vec2'), d = uFrente.sub(T.x), on = smoothstep(0, 3, d); (luz as any).colorNode = mix(vec3(0.35, 2.4, 3), vec3(3.2, 1.5, 0.25), T.y).mul(exp(max(d, 0).div(-55)).mul(2).add(0.8)).mul(on); (luz as any).opacityNode = on; }
  const bordes = new THREE.Mesh(gb, luz); bordes.name = 'bordes'; bordes.frustumCulled = false; bordes.renderOrder = 3;
  // balas: tres trazadoras largas
  const fuego = new THREE.MeshBasicNodeMaterial(); fuego.name = 'bala'; (fuego as any).colorNode = vec3(2.5, 7, 9); const balas = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6).scale(0.22, 0.22, 7), fuego, 3); balas.frustumCulled = false; balas.name = 'balas';
  // encías: por donde va a morder cada muela, el suelo se enciende en rojo un segundo antes
  const M = [...new Map(lv.blocks.filter((b) => b.motion?.shape === 'dwell').map((b) => [b.s0, b])).keys()].map((s) => { const q = lv.blocks.filter((b) => b.motion && b.s0 === s), m = q[0]!.motion!; return { s, x0: Math.min(...q.map((b) => b.x0)), x1: Math.max(...q.map((b) => b.x1)), y: q[0]!.y0 - q[0]!.th, amp: m.amp, beats: m.beats, phase: m.phase }; }), pe: number[] = [], we: number[] = [], ie: number[] = [], uPulso = shared(0), da = new Float64Array(M.length);
  cu.tubo = (s) => cierre(lv, s); for (const m of M) for (const d of [-1, 1]) { const N = Math.ceil((m.x1 - m.x0) / 2); for (let i = 0; i <= N; i++) { const x = m.x0 + ((m.x1 - m.x0) * i) / N + d * m.amp; for (const [k, s] of [m.s - 46, m.s - 1].entries()) { cu.at(s, x, m.y + 0.16, o); pe.push(o[0]!, o[1]!, o[2]!); we.push(m.phase + (d > 0 ? 0 : 0.5), m.beats, k, x); } if (i) { const a = pe.length / 3 - 4; ie.push(a, a + 1, a + 3, a, a + 3, a + 2); } } } cu.tubo = llano;
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pe, 3)); ge.setAttribute('turno', new THREE.Float32BufferAttribute(we, 4)); ge.setIndex(ie);
  const roja = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); roja.name = 'encía'; roja.forceSinglePass = true; { const T = attribute('turno', 'vec4'), q = fract(uPulso.div(T.y).add(T.x)), on = smoothstep(0.04, 0.12, q).mul(smoothstep(0.72, 0.62, q)), raya = smoothstep(0.12, 0.3, abs(fract(T.z.mul(5).sub(uPulso)).sub(0.5))); (roja as any).colorNode = vec3(2.6, 0.12, 0.05).mul(on).mul(raya.mul(0.75).add(0.25)).mul(T.z.mul(0.8).add(0.2)).mul(smoothstep(0.5, 0.62, q).mul(1.2).add(0.8)); (roja as any).opacityNode = on; }
  const encias = new THREE.Mesh(ge, roja); encias.name = 'encías'; encias.frustumCulled = false; encias.renderOrder = 2; const HORNO = uHorno.value as number;
  raiz.add(ruedas, bordes, balas, encias); raiz.traverse((e: any) => { e.userData.dentro = true; e.castShadow = e.receiveShadow = false; }); apagaTodo(raiz); t.root.add(raiz);
  let paso = -1, tiro = -1, antes = 0;
  return {
    mueve: (s) => {
      const st = q.estado(), T = st?.t ?? 0, v = Math.max(40, st?.v ?? 80), pulso = T / seg, fr = pulso - Math.floor(pulso), salto = Math.abs(s - antes) > 60; antes = s;
      for (let i = 0; i < S.length; i++) { const d = S[i]! - s; if (d < -60 || d > 900) continue; const z = Math.floor(pulso / 2) + Math.min(1, (((pulso / 2) % 1) * 2.2)) ** 2; ruedas.setMatrixAt(i, m4.multiplyMatrices(base[i]!, giro.makeRotationZ(((i % 2 ? -1 : 1) * z * TAU) / 28))); } ruedas.instanceMatrix.needsUpdate = true; uPulso.value = pulso; for (let i = 0; i < M.length; i++) { const m = M[i]!, n = Math.floor((pulso / m.beats + m.phase) * 2), va = n !== da[i]; da[i] = n; if (!va || salto || m.s < s - 5 || m.s > s + 170 || !st || st.dead) continue; const d = n % 2 ? 1 : -1; q.suena('collapse', d * 0.5, (m.s - s) * 0.5); q.tiembla(0.12); for (const x of [m.x0, (m.x0 + m.x1) / 2, m.x1]) { cu.at(m.s - 1, x + d * m.amp, m.y + 0.6, o, true); P.set(o[0]!, o[1]!, o[2]!); F.set(-o[9]!, -o[10]!, -o[11]!); q.polvo.P.emit({ p: P, n: 26, v: F.multiplyScalar(-6), spread: 1, vel: 13, size: 0.17, life: 0.7, grav: 14, stretch: 0.05, color: CHISPA }); } } // medio diente cada dos pulsos, a golpes
      const negro = s > A && s < Z + 60; let n = -1;
      if (s < A) uOscuro.value = 1e6; else if (s < Z) { n = Math.min(11, Math.floor((s - A) / 17)); uOscuro.value = n === 11 ? -20 : 640 - 60 * n; } else if (s < Z + 170) { n = 12 + Math.floor((s - Z) / 14); uOscuro.value = 40 * (n - 11); } else uOscuro.value = 1e6;
      if (n !== paso && n >= 0 && !salto && s > A) { if (n < 11) { q.suena('collapse', n % 2 ? 0.5 : -0.5, 120 - n * 10); q.tiembla(0.12 + n * 0.02); } else if (n === 11) { q.suena('boom', 0, 12); q.tiembla(0.7); } else if (n === 12) { q.suena('boom', 0, 6); q.tiembla(1); q.empuja(1); } } paso = n;
      uHorno.value = HORNO * (1 - 0.55 * Math.max(0, Math.min(1, (s - D0 + 120) / 120, (D1 - 120 - s) / 120))); uFrente.value = (s > A + 60 && s < Z + 200) || (s > D0 - 260 && s < D1) ? s + v * (3.1 - fr * seg) : -1; uFaros.value = negro ? 1 : 0;
      const dispara = s > A + 187 && s < Z + 40; for (let i = 0; i < 3; i++) { const k = (((pulso - i) / 3) % 1 + 1) % 1, d = 6 + k * 520, on = dispara && st && !st.dead; uTiros.value.setComponent(i, on ? d + 9 : -999); if (on) { cu.at(s + d, st!.x, st!.y + 1.2, o, true); m4.makeBasis(X.set(o[3]!, o[4]!, o[5]!), Y.set(o[6]!, o[7]!, o[8]!), F.set(-o[9]!, -o[10]!, -o[11]!)).setPosition(P.set(o[0]!, o[1]!, o[2]!)); } else m4.makeTranslation(0, -9000, 0); balas.setMatrixAt(i, m4); } balas.instanceMatrix.needsUpdate = true;
      const b = Math.floor(pulso); if (dispara && b !== tiro && !st?.dead) q.suena('shot', 0, 4); tiro = b;
    },
    tira: () => { uOscuro.value = 1e6; uFaros.value = 0; uHorno.value = HORNO; uTiros.value.set(-999, -999, -999); raiz.removeFromParent(); for (const m of [ruedas, bordes, balas, encias]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } ruedas.dispose(); balas.dispose(); },
  };
};
export default monta;
