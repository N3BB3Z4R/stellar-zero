// Se ejecuta dentro del juego (Vite 5180): pinta de rojo lo que se ve por detrás en materiales de una sola cara y dice de qué malla es.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
const { frontFacing, vec4, color, float } = TSL as any;
const W = 480, H = 270; let ids: any[] = [];
export function preparar(g: any) {
  const buena = new Map<any, any>(), quitar: any[] = []; ids = [];
  g.scene.traverse((o: any) => {
    if (o.isSprite || o.isPoints || o.isLine) { quitar.push(o); return; } if (!o.isMesh) return; const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m.transparent || !m.depthWrite || m.side === THREE.BackSide || o.name === 'cielo') { quitar.push(o); return; }
    ids.push(o); const id = ids.length, k = id; const q = new THREE.MeshBasicNodeMaterial(); q.side = THREE.DoubleSide; q.fog = false; q.toneMapped = false; if (m.positionNode) q.positionNode = m.positionNode;
    const r = Math.floor(id / 256) / 255, b = (id % 256) / 255; q.colorNode = m.side === THREE.DoubleSide ? vec4(0, 1, 0, 1) : frontFacing.select(vec4(0, 1, 0, 1), vec4(float(r), 0, float(b), 1)); buena.set(o, o.material); o.userData.mat0 = m.name; o.material = q; void k; void color;
  });
  for (const o of quitar) o.layers.disableAll(); return { mallas: ids.length };
}
export async function mirar(g: any) {
  const rt = new THREE.RenderTarget(W, H, { type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace }); const R = g.renderer, bg = g.scene.background, bn = g.scene.backgroundNode, f = g.scene.fog, fn = g.scene.fogNode; g.scene.background = null; g.scene.backgroundNode = null; g.scene.fog = null; g.scene.fogNode = null; const cc = new THREE.Color(); R.getClearColor(cc); const ca = R.getClearAlpha(); R.setClearColor(0x00ff00, 1); const tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping; const ac = R.autoClear; R.autoClear = true; const mrt = R.getMRT?.(); R.setMRT?.(null);
  R.setRenderTarget(rt); await R.renderAsync(g.scene, g.camera); R.setRenderTarget(null); const px = await R.readRenderTargetPixelsAsync(rt, 0, 0, W, H) as Uint8Array; R.setMRT?.(mrt); R.toneMapping = tm; R.autoClear = ac; R.setClearColor(cc, ca); g.scene.background = bg; g.scene.backgroundNode = bn; g.scene.fog = f; g.scene.fogNode = fn; rt.dispose();
  const n = new Map<number, number>(); const paso = px.length / H; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * paso + x * 4; if (px[i + 1]! < 128) { const id = px[i]! * 256 + px[i + 2]!; n.set(id, (n.get(id) ?? 0) + 1); } }
  const nom = (o: any) => { const c: string[] = []; let q = o; for (let k = 0; q && k < 4; k++, q = q.parent) if (q.name) c.push(q.name); return [o.userData.pieza, o.userData.mat0, c.join(' < ')].filter(Boolean).join(' · '); };
  return [...n].map(([id, c]) => ({ px: c, malla: ids[id - 1] ? nom(ids[id - 1]) : '?' + id, tris: ids[id - 1] ? Math.round((ids[id - 1].geometry.index?.count ?? ids[id - 1].geometry.attributes.position.count) / 3) : 0, inst: ids[id - 1]?.count })).filter((q) => q.px > 6).sort((a, b) => b.px - a.px);
}
