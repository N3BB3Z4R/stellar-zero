# Recortes ampliados de la zona de la nave, en lámina: uv run --with pillow python tools/shots/crops.py salida.jpg a.jpg b.jpg ...
import sys; from PIL import Image
o,*f=sys.argv[1:]; S=Image.new('RGB',(640*3,480*(-(-len(f)//3))))
for i,x in enumerate(f): S.paste(Image.open(x).convert('RGB').crop((640,380,1280,860)),((i%3)*640,(i//3)*480))
S.save(o,quality=88)
