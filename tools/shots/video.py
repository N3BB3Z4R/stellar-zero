"""Monta los fotogramas de tools/shots/video.ts en un WebP animado, con un fundido corto entre trozos.
Uso: uv run --with pillow python tools/shots/video.py <nombre> <salida.webp> [ancho=800] [fps=24] [calidad=55]"""
import sys, glob, os
from PIL import Image
nombre, sale = sys.argv[1], sys.argv[2]; ancho = int(sys.argv[3]) if len(sys.argv) > 3 else 800; fps = float(sys.argv[4]) if len(sys.argv) > 4 else 24; cal = int(sys.argv[5]) if len(sys.argv) > 5 else 55
trozos = {}
for f in sorted(glob.glob(f'tools/shots/out/video/{nombre}_*_*.jpg')): trozos.setdefault(int(os.path.basename(f)[len(nombre) + 1:].split('_')[0]), []).append(f)
def lee(f):
    im = Image.open(f).convert('RGB'); return im.resize((ancho, round(im.height * ancho / im.width)), Image.LANCZOS)
F = int(fps * 0.35); out = []
for k in sorted(trozos):
    q = [lee(f) for f in trozos[k]]
    if out:
        n = min(F, len(q), len(out))
        for i in range(n): out[-n + i] = Image.blend(out[-n + i], q[i], (i + 1) / (n + 1))
        q = q[n:]
    out += q
n = min(F, len(out) // 3)  # y otro fundido del final al principio, para que el bucle no dé un salto
for i in range(n): out[-n + i] = Image.blend(out[-n + i], out[i], (i + 1) / (n + 1))
out = out[n:]
out[0].save(sale, save_all=True, append_images=out[1:], duration=round(1000 / fps), loop=0, quality=cal, method=4)
print(f'{sale}: {len(out)} fotogramas, {len(out) / fps:.1f} s, {os.path.getsize(sale) / 1e6:.1f} MB')
