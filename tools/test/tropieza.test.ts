// La nave cae hacia una pieza del decorado y esa pieza se rompe (encogida a cero) antes de tocarla: nunca puede salir un NaN de ahí. Era el velo rosa de The Diagonal (31-12).
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three/webgpu';
import { Tropieza } from '../../src/fx/tropieza.ts';
const monta = () => { const t = new Tropieza() as any, m = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), 2); m.setMatrixAt(0, new THREE.Matrix4()); m.setMatrixAt(1, new THREE.Matrix4().makeTranslation(0, -3, 0)); m.updateMatrixWorld();
  for (const g of [0, 1]) { t.T.set([-5, 0, -5, 5, 0, -5, 0, 0, 5], g * 9); t.gM[g] = m; t.gI[g] = g; t.gA[g] = g; } t.nG = 2; t.nT = 2; t.gA[2] = 2; t.A.set(0, 4, 0); t.B.set(0, -4, 0); t.R.set(1, 0, 0); return { t, m }; };
const lv = { bIndex: [], blocks: [] } as any, st = { s: 0, x: 0, y: 0 } as any;
test('entera, se toca donde está', () => { const { t } = monta(); assert.ok(Math.abs(t.rayo(lv, st) - 0.5) < 1e-6); assert.equal(t.cual, 0); });
test('rota a mitad de la caída, no cuenta y se toca la siguiente', () => { const { t, m } = monta(); m.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0)); assert.ok(Math.abs(t.rayo(lv, st) - 7 / 8) < 1e-6); assert.equal(t.cual, 1); });
test('todas rotas: no se toca nada', () => { const { t, m } = monta(); for (const i of [0, 1]) m.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); assert.equal(t.rayo(lv, st), 2); });
