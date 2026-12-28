// Corre en otro hilo: baja una imagen y devuelve sus bytes, o un cielo HDR ya descomprimido.
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
self.onmessage = async ({ data: { id, url, n, gira } }: MessageEvent) => {
  try {
    const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`);
    if (!n) { const { data, width, height } = new HDRLoader().parse(await r.arrayBuffer()) as any; (self as any).postMessage({ id, data, width, height }, [data.buffer]); return; }
    const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), g = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true })!; if (gira) { g.translate(0, n); g.scale(1, -1); } g.drawImage(b, 0, 0, n, n); b.close();
    const { data } = g.getImageData(0, 0, n, n); (self as any).postMessage({ id, data }, [data.buffer]);
  } catch (e) { (self as any).postMessage({ id, e: String(e) }); }
};
