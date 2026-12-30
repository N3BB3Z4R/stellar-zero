// Piezas que trabajan. Las planchas de las alas y los cañones se recortan de la propia malla al cargar (cada plancha suelta es una isla) y se cuelgan de su bisagra; el forro de cada plancha y los pétalos de las toberas se fabrican aquí. Todo acaba en la malla única de la nave.
import * as THREE from 'three/webgpu';
const { PI, cos, sin, max, min, abs, hypot } = Math, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export interface Aleta { o: THREE.Object3D; q: THREE.Quaternion; /** −1 izquierda, 1 derecha */ lado: number; /** 0 junto al casco, 1 en la punta */ fuera: number; a: number; v: number }
/** Clases de `aMore.w` propias de estas piezas. */
export const FORRO = 5, PETALO = 6, /** esmalte y luces de las placas de escudo */ PLACA = 7;
/** Fila trasera de planchas del ala derecha: nodo y caja [x, y, z] donde cabe entera. */
const PLANCHAS: [string, number, number, number, number, number, number][] = [
  ['in', 0.495, 0.685, 0.37, 0.505, 0.68, 1.32], ['in', 0.68, 0.88, 0.37, 0.46, 0.67, 1.2], ['in', 0.88, 1.08, 0.375, 0.46, 0.77, 1.17], ['in', 1.08, 1.3, 0.38, 0.456, 0.88, 1.29],
  ['out', 1.34, 1.525, 0.4, 0.5, 0.93, 1.46], ['out', 1.52, 1.705, 0.42, 0.53, 1.13, 1.62], ['out', 1.695, 1.855, 0.47, 0.59, 1.35, 1.78], ['out', 1.845, 1.985, 0.555, 0.68, 1.25, 1.76],
];

/** Trozos sueltos de una malla: isla de cada vértice y caja de cada isla, en ejes de la nave. */
function islas(g: THREE.BufferGeometry, M: THREE.Matrix4) {
  const p = g.attributes.position!, n = p.count, up = Int32Array.from({ length: n }, (_, i) => i), raiz = (a: number) => { while (up[a] !== a) a = up[a] = up[up[a]!]!; return a; }, visto = new Map<string, number>(), W = new Float32Array(n * 3), v = v3();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p as THREE.BufferAttribute, i); const k = `${Math.round(v.x * 5000)},${Math.round(v.y * 5000)},${Math.round(v.z * 5000)}`, o = visto.get(k); if (o === undefined) visto.set(k, i); else up[raiz(i)] = raiz(o); v.applyMatrix4(M).toArray(W, i * 3); }
  const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const a = raiz(ix.getX(i)); up[raiz(ix.getX(i + 1))] = a; up[raiz(ix.getX(i + 2))] = raiz(a); }
  const cajas = new Map<number, { v: number[]; b: THREE.Box3 }>(); for (let i = 0; i < n; i++) { const r = raiz(i); let c = cajas.get(r); if (!c) cajas.set(r, (c = { v: [], b: new THREE.Box3() })); c.v.push(i); c.b.expandByPoint(v.fromArray(W, i * 3)); } return { W, cajas: [...cajas.values()] };
}
const pieza = (slot: string, P: number[], N: number[], C: number[], I: number[], extra: Record<string, [number[], number]> = {}) => { const g = new THREE.BufferGeometry(), set = (k: string, a: number[], w: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, w)); set('position', P, 3); set('normal', N, 3); set('color', C, 4); for (const k in extra) set(k, extra[k]![0], extra[k]![1]); g.setIndex(I); const m = new THREE.MeshBasicMaterial(); m.name = slot; return new THREE.Mesh(g, m); };

export class Piezas {
  aletas: Aleta[] = []; canones: THREE.Object3D[] = []; nodos: THREE.Object3D[] = []; /** Vértices que cambian de dueño: malla → nodo de cada vértice. */ mapa = new Map<THREE.Mesh, (THREE.Object3D | null)[]>();
  constructor(model: THREE.Object3D, nodes: Record<string, THREE.Object3D>) {
    model.updateMatrixWorld(true); const inv = model.matrixWorld.clone().invert(), M = new THREE.Matrix4(), cache = new Map<THREE.Mesh, ReturnType<typeof islas>>(), de = (n: string) => { const o = nodes[n]; return !o ? [] : [o, ...o.children].filter((q: any) => q.isMesh) as THREE.Mesh[]; };
    const dentro = (n: string, c: THREE.Box3) => de(n).flatMap((m) => { let I = cache.get(m); if (!I) cache.set(m, (I = islas(m.geometry, M.multiplyMatrices(inv, m.matrixWorld)))); return I.cajas.filter((q) => c.containsBox(q.b)).map((q) => ({ m, W: I!.W, ...q })); });
    const cede = (L: ReturnType<typeof dentro>, o: THREE.Object3D) => { for (const q of L) { let a = this.mapa.get(q.m); if (!a) this.mapa.set(q.m, (a = new Array(q.m.geometry.attributes.position!.count).fill(null))); for (const i of q.v) a[i] = o; } this.nodos.push(o); };
    for (const lado of [-1, 1]) {
      const S = lado < 0 ? 'L' : 'R';
      PLANCHAS.forEach(([ala, x0, x1, y0, y1, z0, z1], i) => {
        const padre = nodes[`wing${S}_${ala}`], L = dentro(`wing${S}_${ala}`, new THREE.Box3(v3(min(x0 * lado, x1 * lado), y0, z0), v3(max(x0 * lado, x1 * lado), y1, z1))); if (!padre || !L.length) return;
        // la plancha es la isla más grande: su canto delantero es la bisagra
        const G = L.reduce((a, q) => { const s = (b: THREE.Box3) => (b.max.x - b.min.x) * (b.max.z - b.min.z); return s(q.b) > s(a.b) ? q : a; }), pts = G.v.map((k) => v3().fromArray(G.W, k * 3)), punta = (x: number, d: number) => pts.filter((q) => abs(q.x - x) < 0.022).reduce((a, q) => (q.z * d > a.z * d ? q : a)), a = punta(G.b.min.x, -1), b = punta(G.b.max.x, -1), c = punta(G.b.min.x, 1), d = punta(G.b.max.x, 1);
        const X = b.clone().sub(a).normalize(), Y = v3().crossVectors(c.clone().add(d).sub(a).sub(b), X).normalize(); if (Y.y < 0) Y.negate(); const Z = v3().crossVectors(X, Y), o = new THREE.Object3D(), T = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(a.clone().add(b).multiplyScalar(0.5)); o.name = `aleta${S}${i}`;
        M.multiplyMatrices(inv, padre.matrixWorld).invert().multiply(T).decompose(o.position, o.quaternion, o.scale); padre.add(o); nodes[o.name] = o; o.updateMatrixWorld(true); cede(L, o); this.aletas.push({ o, q: o.quaternion.clone(), lado, fuera: i / 7, a: 0, v: 0 });
        // el forro: rojo de aviso y con su luz de freno, solo se ve con la plancha abierta
        const R = T.clone().invert(), P: number[] = [], Q: number[] = [], e = [a, b, c, d].map((q) => q.clone().applyMatrix4(R)), n = 4, m = 2, I: number[] = [], N: number[] = [], C: number[] = []; for (let j = 0; j <= m; j++) for (let k = 0; k <= n; k++) { const u = 0.03 + (k / n) * 0.94, w = 0.02 + (j / m) * 0.95, q = e[0]!.clone().lerp(e[1]!, u).lerp(e[2]!.clone().lerp(e[3]!, u), w); P.push(q.x, q.y - 0.004, q.z); N.push(0, -1, 0); C.push(1, 0.3, (i * 0.37 + (lado > 0 ? 0.2 : 0)) % 1, 1); Q.push(u, w, i / 8); if (j < m && k < n) { const h = j * (n + 1) + k; I.push(h, h + 1, h + n + 2, h, h + n + 2, h + n + 1); } }
        const f = pieza('metal_plate', P, N, C, I, { marca: [Q, 3] }); f.userData.clase = FORRO; f.name = `forro${S}${i}`; o.add(f);
      });
      // cañón: el tubo corre hacia atrás al disparar
      const L = dentro('body', new THREE.Box3(v3(0.41 * lado - 0.05, 0.76, -0.53), v3(0.41 * lado + 0.05, 0.93, 0.115))), cuerpo = nodes.body; if (cuerpo && L.length) { const o = new THREE.Object3D(); o.name = `canon${S}`; cuerpo.add(o); nodes[o.name] = o; o.updateMatrixWorld(true); cede(L, o); this.canones.push(o); }
      const t = nodes[`nozzle${S}`]; if (t) { const p = petalos(lado); t.add(p); p.updateMatrixWorld(true); }
    }
  }
}

/** Iris de la tobera: doce pétalos y doce juntas detrás, con la bisagra en el aro. `palanca` es cuánto se abre cada vértice y hacia dónde. */
function petalos(sd: number): THREE.Mesh {
  const P: number[] = [], N: number[] = [], C: number[] = [], I: number[] = [], K: number[] = [], Q: number[] = [], n = 12, m = 4, z0 = 0.115, z1 = 0.335, r0 = 0.196, r1 = 0.17;
  for (let h = 0; h < n * 2; h++) {
    const junta = h >= n, an = ((h % n) + (junta ? 0.5 : 0)) * ((2 * PI) / n) + 0.13 * sd, ab = (PI / n) * (junta ? 0.5 : 0.9), dr = junta ? -0.011 : 0, rnd = (h * 0.618) % 1, corto = junta ? 0.02 : 0.006 * ((h * 7) % 3), c = cos(an), s = sin(an);
    // dos caras (fuera y dentro) y el canto de la punta y los lados
    const pon = (a: number, k: number, d: number, nx: number, ny: number, nz: number, ed: number) => { const f = k / m, z = z0 + (z1 - corto - z0) * f, r = r0 + (r1 - r0) * f * f + dr - d; P.push(cos(a) * r, sin(a) * r, z); N.push(nx, ny, nz); C.push(d > 0 ? 0.65 : 1 - 0.25 * (1 - f), ed, rnd, 1); const p = (z - z0) / (z1 - z0); K.push(c * p, s * p); Q.push(p, d > 0 ? 1 : 0, rnd); return P.length / 3 - 1; }, tira = (f: (k: number, l: number) => number, rev: boolean) => { let q0 = -1, q1 = -1; for (let k = 0; k <= m; k++) { const a = f(k, 0), b = f(k, 1); if (k) rev ? I.push(q0, a, b, q0, b, q1) : I.push(q0, b, a, q0, q1, b); q0 = a; q1 = b; } };
    const g = 0.01, a0 = an - ab, a1 = an + ab, mz = 0.12; for (const [x0, x1] of [[a0, an], [an, a1]] as const) { const q = (x0 + x1) / 2; tira((k, l) => pon(l ? x1 : x0, k, 0, cos(q) * 0.99, sin(q) * 0.99, mz, 0.5 + 0.5 * +(k === m || (l ? x1 === a1 : x0 === a0))), false); tira((k, l) => pon(l ? x1 : x0, k, g, -cos(q), -sin(q), 0.1, 0.4), true); }
    if (!junta) { tira((k, l) => pon(a0, k, l ? 0 : g, s, -c, 0, 0.95), false); tira((k, l) => pon(a1, k, l ? g : 0, -s, c, 0, 0.95), false); const e = [pon(a0, m, 0, 0, 0, 1, 1), pon(a1, m, 0, 0, 0, 1, 1), pon(a1, m, g, 0, 0, 1, 1), pon(a0, m, g, 0, 0, 1, 1)]; I.push(e[0]!, e[1]!, e[2]!, e[0]!, e[2]!, e[3]!);
      // nervio que lo refuerza y hace de bisagra
      const w = 0.011, al = 0.014, cz = (u: number, lz: number, d: number, nx: number, ny: number, nz: number) => { const f = lz, z = z0 - 0.02 + (z1 - 0.05 - z0) * f, r = r0 + (r1 - r0) * f * f + d; P.push(c * r - s * u, s * r + c * u, z); N.push(nx, ny, nz); C.push(1, 0.9, rnd, 1); const p = max(0, (z - z0) / (z1 - z0)); K.push(c * p, s * p); Q.push(p * 0.8, 0, rnd); return P.length / 3 - 1; };
      const t = [cz(-w, 0, al, c, s, 0), cz(w, 0, al, c, s, 0), cz(w, 1, al * 0.5, c, s, 0), cz(-w, 1, al * 0.5, c, s, 0)]; I.push(t[0]!, t[1]!, t[2]!, t[0]!, t[2]!, t[3]!); for (const q of [-1, 1]) { const l = [cz(w * q, 0, -0.004, -s * q, c * q, 0), cz(w * q, 0, al, -s * q, c * q, 0), cz(w * q, 1, al * 0.5, -s * q, c * q, 0), cz(w * q, 1, -0.004, -s * q, c * q, 0)]; q > 0 ? I.push(l[0]!, l[2]!, l[1]!, l[0]!, l[3]!, l[2]!) : I.push(l[0]!, l[1]!, l[2]!, l[0]!, l[2]!, l[3]!); } }
  }
  const o = pieza('steel', P, N, C, I, { palanca: [K, 2], marca: [Q, 3] }); o.userData.clase = PETALO; o.name = `petalos${sd}`; void hypot; return o;
}
