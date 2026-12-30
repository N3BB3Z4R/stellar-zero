"""Hoja con rótulos: uv run --with pillow python tools/shots/hoja_piezas.py salida.jpg ancho columnas rótulo=imagen …"""
import sys; from PIL import Image, ImageDraw, ImageFont
o, w, c, *f = sys.argv[1:]; w, c = int(w), int(c); P = [a.split('=', 1) for a in f]; im = [Image.open(p).convert('RGB') for _, p in P]; tw = w // c; th = tw * im[0].height // im[0].width; S = Image.new('RGB', (w, th * -(-len(im) // c))); d = ImageDraw.Draw(S); F = ImageFont.load_default(22)
for i, m in enumerate(im): x, y = i % c * tw, i // c * th; S.paste(m.resize((tw, th), Image.LANCZOS), (x, y)); d.text((x + 10, y + 6), P[i][0], fill='white', font=F, stroke_width=2, stroke_fill='black')
S.save(o, quality=87)
