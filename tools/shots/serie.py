# Hoja con las mejores fotos de serie.ts: enemigos delante, explosión (derribo reciente), color y contraste, sin repetir sitio. Uso: uv run --with pillow,numpy python tools/shots/serie.py <nivel> <salida.jpg> [cuántas=12] [metros entre dos=250]
import json, sys
import numpy as np
from PIL import Image, ImageDraw
lv, sal, n, sep = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 12, int(sys.argv[4]) if len(sys.argv) > 4 else 250
F = json.load(open(f'tools/shots/out/z{lv}.json')); antes = 0
for f in F:
    a = np.asarray(Image.open(f'tools/shots/out/z{lv}_{f["s"]}.jpg').convert('RGB').resize((320, 180)), float)[:148]
    rg, yb = a[..., 0] - a[..., 1], (a[..., 0] + a[..., 1]) / 2 - a[..., 2]; l = a.mean(2)
    color = np.hypot(rg.std(), yb.std()) + 0.3 * np.hypot(rg.mean(), yb.mean()); f['nota'] = color / 60 + l.std() / 60 + min(f['n'], 6) * 0.16 + (0.35 if f['rotos'] > antes else 0) + (0.8 if f['jefe'] else 0) - (0.6 if l.mean() < 32 or l.mean() > 190 else 0); antes = f['rotos']
eleg = []
for f in sorted(F, key=lambda f: -f['nota']):
    if all(abs(f['s'] - e['s']) >= sep for e in eleg): eleg.append(f)
    if len(eleg) >= n: break
eleg.sort(key=lambda f: f['s']); W, H, C = 480, 270, 4; im = Image.new('RGB', (W * C, H * ((len(eleg) + C - 1) // C)))
for i, f in enumerate(eleg):
    q = Image.open(f'tools/shots/out/z{lv}_{f["s"]}.jpg').convert('RGB').resize((W, H), Image.LANCZOS); d = ImageDraw.Draw(q); d.rectangle((0, 0, 120, 14), fill=(0, 0, 0)); d.text((4, 1), f'{lv} m {f["s"]} n{f["n"]}{" J" if f["jefe"] else ""}', fill=(255, 255, 0)); im.paste(q, ((i % C) * W, (i // C) * H))
im.save(sal, quality=86); print(lv, len(F), 'fotos;', ' '.join(str(f['s']) for f in eleg))
