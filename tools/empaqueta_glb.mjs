// Un GLB de Blender -> .glbz: triángulos y vértices reordenados, KHR_meshopt_compression (la entiende GLTFLoader) y todo en gzip.
// Posiciones: flotantes con un exponente común por malla (error < 1/20.000 de su tamaño). Normales: octaédricas de 10 bits (src/render/glb.ts las devuelve a Float32). Color: 8 bits por dato (allí vuelve a 16).
import { MeshoptEncoder as E } from 'meshoptimizer/encoder';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

export async function glbz(src, dst) {
  await E.ready;
  const b = readFileSync(src), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl);
  if (j.images || j.animations || j.skins) throw new Error(src + ': imágenes, animaciones o esqueletos no previstos');
  const crudo = (i, paso) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); if (v.byteStride && v.byteStride !== paso) throw new Error(src + ': datos entrelazados'); return new Uint8Array(bin.subarray(o, o + a.count * paso)).slice(); };
  const trozos = [], vistas = [], acc = [], hechos = new Map(); let largo = 0, libre = 0;
  const vista = (datos, count, paso, mode, filter) => {
    const c = E.encodeGltfBuffer(datos, count, paso, mode, 1), v = { buffer: 1, byteOffset: libre, byteLength: count * paso, extensions: { KHR_meshopt_compression: { buffer: 0, byteOffset: largo, byteLength: c.length, byteStride: paso, count, mode, ...(filter ? { filter } : {}) } } };
    if (mode === 'ATTRIBUTES') v.byteStride = paso;
    libre += (v.byteLength + 3) & ~3; const r = (4 - (c.length & 3)) & 3; trozos.push(c, new Uint8Array(r)); largo += c.length + r; vistas.push(v); return vistas.length - 1;
  };
  for (const m of j.meshes) {
    // un solo paso de cuantización para toda la malla: las costuras entre superficies siguen juntas
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const p of m.primitives) { const a = j.accessors[p.attributes.POSITION]; a.min.forEach((v, k) => (lo[k] = Math.min(lo[k], v))); a.max.forEach((v, k) => (hi[k] = Math.max(hi[k], v))); }
    const ex = Math.floor(Math.log2(Math.max(...hi.map((v, k) => v - lo[k]), 1e-3) / 10000));
    for (const p of m.primitives) {
      const nombres = Object.keys(p.attributes), clave = [p.indices, ...nombres.map((n) => p.attributes[n]), ex].join(); let q = hechos.get(clave);
      if (!q) {
        const ai = j.accessors[p.indices], ap = j.accessors[p.attributes.POSITION]; if (p.targets || (p.mode ?? 4) !== 4 || ![5123, 5125].includes(ai.componentType)) throw new Error(src + ': malla no prevista');
        const corto = ai.componentType === 5123, c = crudo(p.indices, corto ? 2 : 4), ix = Uint32Array.from(corto ? new Uint16Array(c.buffer) : new Uint32Array(c.buffer));
        const [remap, n] = E.reorderMesh(ix, true, true);
        const mueve = (d, paso) => { const o = new Uint8Array(n * paso); for (let i = 0; i < ap.count; i++) if (remap[i] !== 0xffffffff) o.set(d.subarray(i * paso, i * paso + paso), remap[i] * paso); return o; };
        q = { attributes: {} };
        const si = corto ? Uint16Array.from(ix) : ix;
        acc.push({ bufferView: vista(new Uint8Array(si.buffer), si.length, corto ? 2 : 4, 'TRIANGLES'), componentType: ai.componentType, count: si.length, type: 'SCALAR' }); q.indices = acc.length - 1;
        for (const nom of nombres) {
          const a = j.accessors[p.attributes[nom]];
          if (nom === 'POSITION') {
            const f = new Float32Array(mueve(crudo(p.attributes[nom], 12), 12).buffer), e = new Int32Array(f.length), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
            for (let i = 0; i < f.length; i++) { const m2 = Math.round(f[i] / 2 ** ex), v = m2 * 2 ** ex, k = i % 3; e[i] = (ex << 24) | (m2 & 0xffffff); min[k] = Math.min(min[k], v); max[k] = Math.max(max[k], v); }
            acc.push({ bufferView: vista(new Uint8Array(e.buffer), n, 12, 'ATTRIBUTES', 'EXPONENTIAL'), componentType: 5126, count: n, type: 'VEC3', min, max });
          } else if (nom === 'NORMAL') {
            const f = new Float32Array(mueve(crudo(p.attributes[nom], 12), 12).buffer), f4 = new Float32Array(n * 4); for (let i = 0; i < n; i++) f4.set(f.subarray(i * 3, i * 3 + 3), i * 4);
            acc.push({ bufferView: vista(E.encodeFilterOct(f4, n, 8, 10), n, 8, 'ATTRIBUTES', 'OCTAHEDRAL'), componentType: 5122, normalized: true, count: n, type: 'VEC3' });
          } else if (nom === 'COLOR_0' && a.componentType === 5123 && a.type === 'VEC4') {
            // datos, no color: sombra de contacto y tono en 64 pasos, desgaste en 16 (se interpolan entre vértices, así que no se ven escalones)
            const d = new Uint16Array(mueve(crudo(p.attributes[nom], 8), 8).buffer), o = new Uint8Array(d.length), N = [63, 15, 63, 255]; for (let i = 0; i < d.length; i++) { const k = N[i & 3]; o[i] = Math.round((Math.round((d[i] * k) / 65535) * 255) / k); }
            acc.push({ bufferView: vista(o, n, 4, 'ATTRIBUTES'), componentType: 5121, normalized: true, count: n, type: 'VEC4' });
          } else if (nom === 'COLOR_0' && a.componentType === 5126 && a.type === 'VEC3') { // lo mismo, como lo saca Blender 5
            const d = new Float32Array(mueve(crudo(p.attributes[nom], 12), 12).buffer), o = new Uint8Array(n * 4).fill(255), N = [63, 15, 63]; for (let i = 0; i < d.length; i++) { const h = i % 3, k = N[h]; o[Math.floor(i / 3) * 4 + h] = Math.round((Math.round(Math.min(1, d[i]) * k) * 255) / k); }
            acc.push({ bufferView: vista(o, n, 4, 'ATTRIBUTES'), componentType: 5121, normalized: true, count: n, type: 'VEC4' });
          } else if (nom === 'TEXCOORD_0' && a.componentType === 5126) {
            const f = new Float32Array(mueve(crudo(p.attributes[nom], 8), 8).buffer), o = Uint16Array.from(f, (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535));
            acc.push({ bufferView: vista(new Uint8Array(o.buffer), n, 4, 'ATTRIBUTES'), componentType: 5123, normalized: true, count: n, type: 'VEC2' });
          } else throw new Error(`${src}: atributo ${nom} no previsto`);
          q.attributes[nom] = acc.length - 1;
        }
        hechos.set(clave, q);
      }
      p.indices = q.indices; p.attributes = q.attributes;
    }
  }
  j.accessors = acc; j.bufferViews = vistas;
  j.buffers = [{ byteLength: largo }, { byteLength: libre, extensions: { KHR_meshopt_compression: { fallback: true } } }];
  for (const k of ['extensionsUsed', 'extensionsRequired']) j[k] = [...new Set([...(j[k] ?? []), 'KHR_meshopt_compression'])];
  let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - (t.length & 3)) & 3, 32)]);
  const cab = Buffer.alloc(20), cab2 = Buffer.alloc(8);
  cab.write('glTF'); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(28 + t.length + largo, 8); cab.writeUInt32LE(t.length, 12); cab.write('JSON', 16);
  cab2.writeUInt32LE(largo, 0); cab2.write('BIN\0', 4);
  const z = gzipSync(Buffer.concat([cab, t, cab2, ...trozos]), { level: 9 });
  writeFileSync(dst, z); return [b.length, z.length];
}
