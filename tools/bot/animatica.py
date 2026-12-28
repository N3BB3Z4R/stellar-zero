"""Dibuja el ensayo de bandas.ts como una lámina: cajas de los enemigos vistas por la cámara del juego. uv run --with pillow python tools/bot/animatica.py entrada.json salida.jpg [desde] [hasta] [columnas] [cuadros]"""
import json, sys
from PIL import Image, ImageDraw
f, o = sys.argv[1:3]; a, b, c, n = (float(x) for x in (sys.argv[3:] + ['0', '99', '6', '24'][len(sys.argv) - 3:])); D = [q for q in json.load(open(f)) if a <= q['t'] <= b]; c, n = int(c), int(n); D = [D[int(i * (len(D) - 1) / max(1, n - 1))] for i in range(n)]
W, H = 400, 225; L = Image.new('RGB', (c * W, H * -(-n // c))); C = dict(moto='#ff9a3c', buggy='#ffd23c', truck='#c98a5a', wasp='#58e0ff', hound='#ff5a5a', vulture='#c58bff', urchin='#7dff7a', rueda='#ff7ad8', boss='#ffffff')
P = lambda q: (W / 2 + q[0] * W / 2, H / 2 - q[1] * H / 2)
for i, q in enumerate(D):
    I = Image.new('RGB', (W, H), '#1b2436'); d = ImageDraw.Draw(I)
    for b in q['p']:
        if all(b): d.polygon([P(z) for z in b], fill='#3a4152', outline='#66708a')
    d.polygon([(W / 2 - 24, H / 2 + 52), (W / 2 + 24, H / 2 + 52), (W / 2, H / 2 + 36)], fill='#e8f4ff')
    for k in sorted(q['o'], key=lambda k: -k[8]):
        x0, y1 = P((k[1], k[2])); x1, y0 = P((k[3], k[4])); d.rectangle((x0, y0, max(x1, x0 + 1), max(y1, y0 + 1)), outline=C[k[0]], width=3 if k[5] > 1 and k[5] != 3 else 1, fill='#a02a10' if k[5] in (2, 4, 5, 6) else '#5a4a10' if k[7] else None); d.text((x0 + 2, y0), f"{k[0][0]}{k[8]:.0f}", fill=C[k[0]])
    for z in q['tr']:
        if z: x, y = P(z); d.ellipse((x - 3, y - 3, x + 3, y + 3), fill='#b0ff60')
    for z, para in q['ge']:
        if z: x, y = P(z); d.line((x, y - 5, x, y + 5), fill='#ffffff', width=2); para and d.arc((x - 9, y - 18, x + 9, y - 2), 180, 360, fill='#ff80c0', width=3)
    d.text((4, 3), f"{q['t']:.2f} s", fill='white'); L.paste(I, (i % c * W, i // c * H))
L.save(o, quality=88)
