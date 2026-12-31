"""Imágenes de arte/ -> public/. Lo llama tools/empaqueta.mjs con la lista de ficheros cambiados; no hace falta lanzarlo a mano.
Cada canal que guarda datos (luz por direcciones, calor, movimiento, relieve, rugosidad) va como una plancha gris aparte, una debajo de otra:
así el WebP no lo mezcla con los vecinos ni le quita resolución (con color de verdad sí: 4:2:0). La calidad se busca por fichero."""
import io, os, sys, json, struct, shutil
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image

def psnr(a, b):
    m = ((a.astype(np.float32) - b.astype(np.float32)) ** 2).mean()
    return 99.0 if m == 0 else float(10 * np.log10(255 * 255 / m))

def webp(img, **kw):
    b = io.BytesIO(); img.save(b, 'WEBP', method=5, **kw); return b.getvalue()

def lee(b): return np.array(Image.open(io.BytesIO(b)).convert('RGB'))

def busca(codifica, mide, objetivo):
    """La menor calidad que llega al objetivo."""
    lo, hi = 30, 100
    while lo < hi:
        m = (lo + hi) // 2
        if mide(codifica(m)) >= objetivo: hi = m
        else: lo = m + 1
    return codifica(lo)

def planchas(a, canales, objetivo):
    h = a.shape[0]
    img = Image.fromarray(np.concatenate([a[..., c] for c in canales], 0), 'L')
    mide = lambda b: min(psnr(a[..., c], lee(b)[i * h:(i + 1) * h, :, 0]) for i, c in enumerate(canales))
    return busca(lambda q: webp(img, quality=q), mide, objetivo)

def fx(src, dst):
    a = np.array(Image.open(src).convert('RGB')); k = os.path.basename(src)[-5]
    # e y l usan los tres canales; o (opacidad, luz de abajo) y m (movimiento) solo rojo y verde
    open(dst, 'wb').write(planchas(a, (0, 1) if k in 'om' else (0, 1, 2), 44.0 if k == 'm' else 41.0))

# el atlas de la nave tiene tope de peso (2 MB más de descarga en carrera): calidad fija por lado y dato
NAVE = dict(nave1=(78, 60, 55), nave2=(75, 40, 36), nave4=(75, 60, 60))

def tex(src, dst):
    a = np.array(Image.open(src).convert('RGB')); k = os.path.basename(src)[-5]; n = os.path.basename(src)[:5]
    if n in NAVE:
        q = NAVE[n]['cnm'.index(k)]; img = Image.fromarray(a) if k == 'c' else Image.fromarray(np.concatenate([a[..., c] for c in ((0, 1) if k == 'n' else (0, 1, 2))], 0), 'L')
        open(dst, 'wb').write(webp(img, quality=q, **(dict(use_sharp_yuv=True) if k == 'c' else {}))); return
    if k == 'c' or k == 'e':
        b = busca(lambda q: webp(Image.fromarray(a), quality=q, use_sharp_yuv=True), lambda b: psnr(a, lee(b)), 34.5 if k == 'c' else 36.2)
    else:
        b = planchas(a, (0, 1) if k == 'n' else (0, 1, 2), 36.2)  # del normal solo se leen rojo y verde
    # si no gana nada, se queda el original (el navegador mira los bytes, no el nombre)
    if len(b) >= os.path.getsize(src): shutil.copyfile(src, dst)
    else: open(dst, 'wb').write(b)

def rgbe(src):
    """Lector de .hdr (RGBE con compresión por filas). Devuelve flotantes, filas de arriba abajo."""
    f = open(src, 'rb').read(); i = f.index(b'\n\n') + 2; j = f.index(b'\n', i); d = f[i:j].split(); h, w = int(d[1]), int(d[3]); p = j + 1
    out = np.zeros((h, 4, w), np.uint8)
    for y in range(h):
        assert f[p] == 2 and f[p + 1] == 2 and (f[p + 2] << 8 | f[p + 3]) == w, 'formato hdr no previsto'
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = f[p]; p += 1
                if n > 128: n -= 128; out[y, c, x:x + n] = f[p]; p += 1
                else: out[y, c, x:x + n] = np.frombuffer(f, np.uint8, n, p); p += n
                x += n
    e = out[:, 3, :].astype(np.int32)
    s = np.where(e > 0, np.exp2(e - 136.0), 0.0).astype(np.float32)
    return out[:, :3, :].transpose(0, 2, 1).astype(np.float32) * s[..., None]

# exposición con la que se ve cada cielo en el juego (para medir el error donde importa)
VE = dict(w1=.7, w2=.4, w3=.65, w4=8.0, w5=.3, w6=.2, w7=.25)
G = 17.0  # pasos de luz que cubre el mapa de ganancia

def cielo(src, dst):
    """Base de 8 bits (color, hasta 1) + ganancia logarítmica sin pérdida (el sol, 65.000 veces más): [largo][json][webp base][webp ganancia]."""
    nom = os.path.basename(src)[:-4]; h = np.minimum(rgbe(src), 65504.0); alto, ancho = h.shape[:2]
    k = float(np.clip(1.0 / max(1e-3, np.percentile(h.max(-1), 99.0)), 0.25, 8.0))
    x = h * k; g = np.maximum(1.0, x.max(-1))
    B = Image.fromarray(np.round(np.clip(x / g[..., None], 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
    gan = webp(Image.fromarray(np.round(np.clip(np.log2(g) / G, 0, 1) * 255).astype(np.uint8), 'L'), lossless=True)
    esc = np.exp2(lee(gan)[..., 0] / 255.0 * G)[..., None]
    def ve(c):
        c = c * (VE.get(nom, .6) * 0.9)
        c = np.clip((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0, 1)
        return np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055) * 255
    ref = ve(h)
    def mide(b):
        r = (lee(b) / 255.0) ** 2.2 * esc / k
        return float(10 * np.log10(255 ** 2 / ((ref - ve(r)) ** 2).mean()))
    base = busca(lambda q: webp(B, quality=q, use_sharp_yuv=True), mide, 44.0 if nom != 'w4' else 39.0)
    cab = json.dumps(dict(w=ancho, h=alto, k=k, G=G, base=len(base), gan=len(gan))).encode()
    open(dst, 'wb').write(struct.pack('<I', len(cab)) + cab + base + gan)

def uno(t):
    tipo, src, dst = t
    dict(fx=fx, tex=tex, hdri=cielo)[tipo](src, dst)
    return f'{dst}: {os.path.getsize(src) // 1024} -> {os.path.getsize(dst) // 1024} KB'

if __name__ == '__main__':
    lista = json.load(open(sys.argv[1]))
    with ProcessPoolExecutor(max(2, (os.cpu_count() or 4) // 2)) as p:
        for s in p.map(uno, lista): print(s, flush=True)
