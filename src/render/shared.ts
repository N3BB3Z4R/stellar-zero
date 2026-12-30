// Lo que se manda a la gráfica en cada fotograma, reducido al mínimo. En Firefox cada envío cuesta: con ~1.200 por fotograma se iba a 30 imágenes por segundo.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { MOVIL } from './movil.ts'; import { cuboRuido } from './ruido-movil.ts';
const { uniform, uniformArray, renderGroup, materialEnvIntensity, mx_noise_float, vec3, ivec3, float, floor, mix, select, uint, Loop } = TSL as any;
// ningún material lleva cielo propio: la intensidad de la luz de ambiente es la misma para todos
materialEnvIntensity?.setGroup?.(renderGroup);
// el ruido de three repite escrito ocho veces (una por esquina del cubo) el mismo cálculo, y compilarlo era más de la mitad de lo que tardaba la nave: en bucle da el mismo número
let cubo: any, ruido: any; mx_noise_float(vec3(0)).traverse((n: any) => { ruido ??= n.functionNodes?.find((f: any) => f.shaderNode.layout.inputs[0].type === 'vec3'); });
if (ruido) ruido.shaderNode.jsFunc = ([P]: any) => {
  if (MOVIL) { const T: any = (TSL as any).texture3D((cubo ??= cuboRuido())); return T.sample(vec3(P).div(16)).level(0).r.mul(2).sub(1); }
  const p = vec3(P).toVar(), c = floor(p).toVar(), q = p.sub(c).toVar(), w = q.mul(q).mul(q).mul(q.mul(q.mul(6).sub(15)).add(10)).toVar(), sum = float(0).toVar();
  Loop(8, ({ i }: any) => {
    const o = ivec3(i.bitAnd(1), i.shiftRight(1).bitAnd(1), i.shiftRight(2)).toVar(), k = ivec3(c).add(o).toVar(), v = [k.x, k.y, k.z].map((x) => uint(x).add(uint(3735928584)).toVar()), d = q.sub(vec3(o)).toVar();
    for (const [a, b, n] of [[2, 1, 14], [0, 2, 11], [1, 0, 25], [2, 1, 16], [0, 2, 4], [1, 0, 14], [2, 1, 24]] as const) { v[a]!.assign(v[a]!.bitXor(v[b]!)); v[a]!.subAssign(v[b]!.shiftLeft(uint(n)).bitOr(v[b]!.shiftRight(uint(32 - n)))); }
    const h = v[2]!.bitAnd(uint(15)).toVar(), s = select(h.lessThan(uint(8)), d.x, d.y).toVar(), t = select(h.lessThan(uint(4)), d.y, select(h.equal(uint(12)).or(h.equal(uint(14))), d.x, d.z)).toVar(), m = mix(vec3(1).sub(w), w, vec3(o)).toVar();
    sum.addAssign(select(h.bitAnd(uint(1)).equal(uint(0)), s, s.negate()).add(select(h.bitAnd(uint(2)).equal(uint(0)), t, t.negate())).mul(m.x).mul(m.y).mul(m.z));
  });
  return sum.mul(0.982);
};
/** Variable global: viaja una vez por pasada, no una por objeto. */
export const shared = (v: any): any => uniform(v).setGroup(renderGroup), sharedArray = (v: any[], type: string): any => uniformArray(v, type).setGroup(renderGroup);
/** three manda cada variable que cambia por separado; juntas en un solo tramo es un único envío por bloque. */
export function coalesce(backend: any) {
  // un sombreador compilado no se tira: al cambiar de nivel, three soltaba los de la nave y las partículas y los volvía a pedir iguales
  // three ordena las variables comunes por antigüedad del nodo, que depende de por qué mapas se haya pasado: el mismo material salía con el mismo código en otro orden y se compilaba entero otra vez. Aquí mandan en el orden en que las pide el primer sombreador que use ese mismo juego de variables
  const bi = backend.renderer._bindings, orden = new Map<string, Map<number, number>>(); bi.getSharedBindGroup = function (g: any, ctx: any = null) {
    ctx ??= backend.renderer._currentRenderContext || backend.renderer; let k = '';
    for (const b of g.bindings) if (b.isNodeUniformsGroup) { const ids: number[] = b.uniforms.map((u: any) => u.nodeUniform.node.id), j = [...ids].sort((x, y) => x - y).join(); let o = orden.get(j); if (!o) orden.set(j, (o = new Map(ids.map((id, i) => [id, i])))); b.uniforms.sort((x: any, y: any) => o!.get(x.nodeUniform.node.id)! - o!.get(y.nodeUniform.node.id)!); k += b.uniforms.map((u: any) => u.nodeUniform.node.id) + ';'; } else k += b.nodeUniform.id + ',';
    let m = this._sharedBindGroups.get(ctx); if (!m) this._sharedBindGroups.set(ctx, (m = new Map())); let s = m.get(k); if (!s) { m.set(k, (s = this.has(g) ? g.clone() : g)); const d = this.get(s); d.renderContext = ctx; d.cacheKey = k; } return s;
  };
  const p = backend.renderer._pipelines; p._releasePipeline = p._releaseProgram = () => {};
  // lo que suma luz (focos, chispas, halos) no toca el alfa de la imagen: ahí va apuntado dónde hay polvo de la estela (`uEstela` en pipeline.ts)
  const pu = backend.pipelineUtils, mezcla = pu._getBlending; pu._getBlending = function (m: any) { const r = mezcla.call(this, m); if (m.blending === THREE.AdditiveBlending && r?.alpha) r.alpha = { srcFactor: 'zero', dstFactor: 'one', operation: 'add' }; return r; };
  const u = backend.bindingUtils, was = u.updateBinding; u.updateBinding = function (b: any) { const r = b.updateRanges; if (r.length > 1) { let a = Infinity, z = 0; for (const q of r) { a = Math.min(a, q.start); z = Math.max(z, q.start + q.count); } r.length = 0; r.push({ start: a, count: z - a }); }
    // las tablas (tacto, fogonazos, quemaduras, cascadas) se mandaban enteras por cada material y cada fotograma aunque no cambiaran: unas 70 escrituras
    else if (!r.length && b.isUniformBuffer && !b.isUniformsGroup) { const d = backend.get(b), a = b.buffer; let v = d.visto; if (v && d.vistoEn === d.buffer && v.length === a.length) { let i = 0; while (i < a.length && a[i] === v[i]) i++; if (i === a.length) return; } if (!v || v.length !== a.length) d.visto = a.slice(); else v.set(a); d.vistoEn = d.buffer; }
    was.call(this, b); };
}
/** Lo transparente de dos caras se dibujaba (y se compilaba) dos veces, primero por detrás y luego por delante. Si suma luz o es una lámina, con una sola pasada sale lo mismo. */
export const unaPasada = (r?: THREE.Object3D | null) => r?.traverse((o: any) => { for (const m of [o.material].flat()) if (m?.transparent && m.side === THREE.DoubleSide && !m.depthWrite && (m.blending === THREE.AdditiveBlending || /^(Plane|Ring|Circle)/.test(o.geometry.type))) m.forceSinglePass = true; });
