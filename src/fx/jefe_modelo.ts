// Los modelos de los caudillos (`tools/blender/jefe_<n>.py`): cada nodo del GLB pasa a ser una pieza del kit, `jefe_<n>/cuerpo` y `jefe_<n>/pieza_1` … `pieza_6`, y los vacíos dan dónde están ojos, boca y toberas.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Assets, suelda } from '../render/assets.ts';
import { glb } from '../render/glb.ts';
import { insiste } from '../render/hilo.ts';
import { resplandor, slotCode } from '../render/materials.ts';
import type { Level } from '../sim/types.ts';
type P = THREE.Vector3;
export interface Marca { p: P; r: number }
export interface Modelo { n: number; /** centro de cada pieza, por orden */ casas: P[]; /** lo que baja el arma desde su centro */ pie: number; ojos: Marca[]; boca: Marca; toberas: Marca[]; /** centro de la calzada de su espalda, a la altura que se pisa (r, semiancho), y dónde va el corazón: pieza `jefe_<n>/corazon` */ lomo: Marca | null; corazon: P | null; /** lo que gira solo sobre su eje: la boca del 13 */ rotor: P | null }
/** Pintura de guerra de cada tribu, por mundos. */
export const PINTURA = [0xff3c58, 0xd8401c, 0xd89018, 0xc82818, 0x9c1e18, 0xc8a010, 0xa81c1c, 0xc83410, 0xc04018, 0xe0a010, 0xb81410, 0x628f1c, 0xf2b63a, 0xb0201a];
const H = new Map<number, Promise<Modelo | null>>();
/** Qué caudillo toca: el del nivel o, para probar, el de `&jefe=3`. */
export const cual = (lv: Level) => { const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('jefe'); return q ? +q : lv.duelo!.jefe; };
export const listos = new Map<number, Modelo>();
/** Carga el modelo y lo deja en `assets`; null si aún no está hecho. */
export function cargaJefe(n: number, assets: Assets): Promise<Modelo | null> {
  const ya = H.get(n); if (ya) return ya;
  const p = insiste(() => glb('jefe_' + n)).then((g) => {
    g.scene.updateMatrixWorld(true); const V = new Map<string, Marca>(), partes = new Map<string, { gs: THREE.BufferGeometry[]; c: P }>();
    g.scene.traverse((o: any) => {
      if (/^(ojo|boca|tobera|lomo)/.test(o.name)) V.set(o.name, { p: o.getWorldPosition(new THREE.Vector3()), r: o.getWorldScale(new THREE.Vector3()).x }); if (!o.isMesh) return;
      let k = o; while (k && !/^(cuerpo|corazon|rotor|pieza_\d)$/.test(k.name)) k = k.parent; if (!k) return; const e = partes.get(k.name) ?? { gs: [], c: k.getWorldPosition(new THREE.Vector3()) as P }; partes.set(k.name, e);
      const s = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, m = s.attributes.position.count, q = new THREE.BufferGeometry(), c = s.attributes.color, col = new Float32Array(m * 4).fill(1), cod = slotCode(o.material.name.replace(/\.\d+$/, '')), a = new Float32Array(m * 4); for (let i = 0; i < m; i++) { a.set(cod, i * 4); col[i * 4] = c.getX(i); col[i * 4 + 1] = c.getY(i); col[i * 4 + 2] = c.getZ(i); }
      q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(s.attributes.position.array), 3)); q.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(s.attributes.normal.array), 3)); q.setAttribute('color', new THREE.BufferAttribute(col, 4)); q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(m * 2), 2)); q.setAttribute('aSlot', new THREE.BufferAttribute(a, 4)); e.gs.push(q);
    });
    let pie = 4; for (const [k, { gs }] of partes) { const geo = suelda(resplandor(mergeGeometries(gs)!)); geo.computeBoundingBox(); const b = geo.boundingBox!; if (k === 'pieza_6') pie = -b.min.y; const l = [{ geo, slot: 'kit' }]; assets.pieces.set(`jefe_${n}/${k}`, { name: `jefe_${n}/${k}`, lod: [l, l], size: b.getSize(new THREE.Vector3()), min: b.min.clone(), max: b.max.clone() }); }
    const M: Modelo = { n, pie, casas: [1, 2, 3, 4, 5, 6].map((i) => partes.get('pieza_' + i)!.c), ojos: [V.get('ojo_1')!, V.get('ojo_2')!], boca: V.get('boca')!, toberas: [V.get('tobera_1')!, V.get('tobera_2')!], lomo: V.get('lomo') ?? null, corazon: partes.get('corazon')?.c ?? null, rotor: partes.get('rotor')?.c ?? null }; listos.set(n, M); return M;
  }).catch((e) => { console.info('caudillo sin modelo:', n, e?.message ?? e); H.delete(n); return null; });
  H.set(n, p); return p;
}
