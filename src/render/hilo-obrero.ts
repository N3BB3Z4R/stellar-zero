// Corre en otro hilo: baja una imagen y devuelve sus bytes, o un cielo ya reconstruido en medios flotantes. Los formatos los escribe tools/empaqueta_img.py.
import { DataUtils } from 'three';
const RAW: ImageBitmapOptions = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
const lienzo = (w: number, h: number) => new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!;
/** [largo][json][webp de la base][webp de la ganancia]: color de 8 bits por 2 elevado a la ganancia. */
async function cielo(a: ArrayBuffer) {
  const n = new DataView(a).getUint32(0, true), c = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, n))) as { w: number; h: number; k: number; G: number; base: number; gan: number };
  const pix = async (o: number, len: number) => { const b = await createImageBitmap(new Blob([new Uint8Array(a, o, len)], { type: 'image/webp' }), RAW), g = lienzo(c.w, c.h); g.drawImage(b, 0, 0); b.close(); return g.getImageData(0, 0, c.w, c.h).data; };
  const [base, gan] = await Promise.all([pix(4 + n, c.base), pix(4 + n + c.base, c.gan)]);
  const T = new Uint16Array(65536); for (let g = 0; g < 256; g++) { const m = 2 ** ((g / 255) * c.G) / c.k; for (let v = 0; v < 256; v++) T[(g << 8) | v] = DataUtils.toHalfFloat(Math.min(65504, (v / 255) ** 2.2 * m)); }
  const data = new Uint16Array(c.w * c.h * 4), uno = DataUtils.toHalfFloat(1);
  for (let i = 0; i < data.length; i += 4) { const g = gan[i]! << 8; data[i] = T[g | base[i]!]!; data[i + 1] = T[g | base[i + 1]!]!; data[i + 2] = T[g | base[i + 2]!]!; data[i + 3] = uno; }
  return { data, width: c.w, height: c.h };
}
self.onmessage = async ({ data: { id, url, n, gira } }: MessageEvent) => {
  try {
    const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`);
    if (!n) { const v = await cielo(await r.arrayBuffer()); (self as any).postMessage({ id, ...v }, [v.data.buffer]); return; }
    const b = await createImageBitmap(await r.blob(), RAW), g = lienzo(n, n); if (gira) { g.translate(0, n); g.scale(1, -1); }
    // más alta que ancha: son planchas grises, un canal cada una (rojo, verde, azul); si faltan, ese canal va a 255
    const p = Math.round(b.height / b.width); let data: Uint8ClampedArray;
    if (p < 2) { g.drawImage(b, 0, 0, n, n); data = g.getImageData(0, 0, n, n).data; }
    else { data = new Uint8ClampedArray(n * n * 4).fill(255); for (let c = 0; c < p; c++) { g.drawImage(b, 0, (c * b.height) / p, b.width, b.height / p, 0, 0, n, n); const s = g.getImageData(0, 0, n, n).data; for (let i = 0; i < s.length; i += 4) data[i + c] = s[i]!; } }
    b.close(); (self as any).postMessage({ id, data }, [data.buffer]);
  } catch (e) { (self as any).postMessage({ id, e: String(e) }); }
};
