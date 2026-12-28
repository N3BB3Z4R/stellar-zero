# Recortes a tamaño real de una captura 4K: uv run --with pillow python tools/shots/z.py salida.png a.jpg b.jpg … (nave a la izquierda, farola/árbol a la derecha)
import sys; from PIL import Image
o,*f=sys.argv[1:]; S=Image.new('RGB',(1800,500*len(f)))
for i,x in enumerate(f):
  m=Image.open(x)
  for j,b in enumerate([(1470,1150,2370,1650),(300,500,1200,1000)]): S.paste(m.crop(b),(j*900,i*500))
S.save(o)
