# Lámina de capturas: uv run --with pillow python tools/shots/sheet.py salida.jpg ancho columnas a.jpg b.jpg ...
import sys; from PIL import Image
o,w,c,*f=sys.argv[1:]; w,c=int(w),int(c); im=[Image.open(x).convert('RGB') for x in f]; tw=w//c; th=tw*im[0].height//im[0].width; r=-(-len(im)//c); S=Image.new('RGB',(w,th*r))
for i,m in enumerate(im): S.paste(m.resize((tw,th),Image.LANCZOS),((i%c)*tw,(i//c)*th))
S.save(o,quality=85)
