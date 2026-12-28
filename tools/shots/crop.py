# Recorte ampliado de la nave: uv run --with pillow python tools/shots/crop.py entrada.jpg salida.jpg
import sys; from PIL import Image
m=Image.open(sys.argv[1]); m.crop((680,520,1240,940)).resize((1120,840)).save(sys.argv[2],quality=88)
