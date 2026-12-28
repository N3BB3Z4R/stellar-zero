# Lámina recortada: uv run --with pillow python tools/shots/lamina.py salida.jpg ancho columnas x0,y0,x1,y1 a.jpg b.jpg ...   (recorte en fracciones de cada imagen)
import sys; from PIL import Image
o,w,c,r,*f=sys.argv[1:]; w,c=int(w),int(c); r=[float(x) for x in r.split(',')]; im=[Image.open(x).convert('RGB') for x in f]; im=[i.crop((int(r[0]*i.width),int(r[1]*i.height),int(r[2]*i.width),int(r[3]*i.height))) for i in im]; tw=w//c; th=tw*im[0].height//im[0].width
S=Image.new('RGB',(w,th*-(-len(im)//c)))
for i,m in enumerate(im): S.paste(m.resize((tw-2,th-2),Image.LANCZOS),((i%c)*tw,(i//c)*th))
S.save(o,quality=86)
