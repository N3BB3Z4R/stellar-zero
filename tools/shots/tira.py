"""Junta capturas en una lámina. uv run --with pillow python tools/shots/tira.py salida.jpg columnas ancho a.jpg b.jpg …"""
import sys
from PIL import Image
o, c, w, f = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
I = [Image.open(x).convert('RGB') for x in f]; h = round(w * I[0].height / I[0].width); L = Image.new('RGB', (c * w, h * -(-len(I) // c)))
for i, a in enumerate(I): L.paste(a.resize((w, h), Image.LANCZOS), (i % c * w, i // c * h))
L.save(o, quality=86)
