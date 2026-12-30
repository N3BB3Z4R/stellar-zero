// Dónde cae en pantalla (−1 a 1) un punto del decorado, desde la cámara de juego a 80.
import * as THREE from 'three'; import mapa, { SIERPE as Z } from '../../src/levels/nuevos/w12l3.ts'; import { Curve } from '../../src/track/curve.ts';
const lv = mapa!(), cu = new Curve(lv.curve, lv.length), o = new Float64Array(12), v = (i = 0) => new THREE.Vector3(o[i], o[i + 1], o[i + 2]);
const yS = (s: number) => { let y = 0, d = 1e9; for (const b of lv.blocks) if (b.role === 'floor' && s > b.s0 - 40 && s < b.s1 + 40) { const e = Math.max(0, b.s0 - s, s - b.s1); if (e < d) { d = e; y = b.y0; } } return y; };
const P = process.argv[2]!.split(';').map((q) => new THREE.Vector3(...(q.split(',').map(Number) as [number, number, number])));
cu.at(Z.rosca + 150, 0, -30, o); const a = v(); cu.at(Z.z - 300, 0, -32, o); const b = v(); console.log('centro', a.clone().add(b).multiplyScalar(0.5).toArray().map(Math.round), 'y', Math.round(b.y));
const c = new THREE.PerspectiveCamera(85, 16 / 9, 0.1, 9000);
for (let s = 2190; s < 4200; s += 90) { const y = yS(s); cu.at(s - 8, 0, y + 3.35, o); c.position.copy(v()); cu.at(s + 2, 0, 0, o, true); c.up.copy(v(6)); cu.at(s + 25.7, 0, y - 0.75, o); c.lookAt(v()); c.updateMatrixWorld(true); console.log(s, 'nave', c.position.toArray().map(Math.round).join(','), ...P.map((p) => { const q = p.clone().applyMatrix4(c.matrixWorldInverse), d = Math.round(-q.z); q.applyMatrix4(c.projectionMatrix); return ' | ' + (d < 0 ? 'detrás' : q.x.toFixed(2) + ' ' + q.y.toFixed(2)) + ' a ' + d; })); }
