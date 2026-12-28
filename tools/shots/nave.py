# Nave ampliada ×2,4 desde capturas 1080: uv run --with pillow python tools/shots/nave.py salida.png a.jpg …
import sys; from PIL import Image
o,*f=sys.argv[1:]; S=Image.new('RGB',(1720,520*(-(-len(f)//2))))
for i,x in enumerate(f): S.paste(Image.open(x).crop((780,600,1138,816)).resize((860,520),Image.LANCZOS),((i%2)*860,(i//2)*520))
S.save(o)
