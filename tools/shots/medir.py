# Mide por que la imagen parece apagada: luminancia, contraste, saturacion y reparto de tonos, sin cabina ni brujula.
import sys, colorsys
import numpy as np
from PIL import Image
for f in sys.argv[1:]:
    im = Image.open(f).convert('RGB'); w, h = im.size
    a = np.asarray(im.crop((0, int(h * .10), w, int(h * .78))).resize((640, 245), Image.BOX)).astype(float) / 255
    lin = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); Y = lin @ [.2126, .7152, .0722]
    L = np.where(Y > .008856, 116 * np.cbrt(Y) - 16, 903.3 * Y); p = np.percentile(L, [1, 5, 50, 95, 99])
    mx, mn = a.max(2), a.min(2); S = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0); C = mx - mn
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; hue = (np.degrees(np.arctan2(np.sqrt(3) * (g - b), 2 * r - g - b)) + 360) % 360
    hist, _ = np.histogram(hue, 12, (0, 360), weights=C); q = hist / hist.sum(); ent = np.exp(-(q[q > 0] * np.log(q[q > 0])).sum())
    top = np.argsort(q)[::-1][:3]
    print(f"{f.split('/')[-1]:18s} L* 1/5/50/95/99: {p[0]:3.0f} {p[1]:3.0f} {p[2]:3.0f} {p[3]:3.0f} {p[4]:3.0f}  negro<10: {100*(L<10).mean():4.1f}%  blanco>90: {100*(L>90).mean():4.1f}%  croma med {C.mean():.2f}  p95 {np.percentile(C,95):.2f}  tonos efectivos {ent:.1f}/12  dominante {q[top[0]]*100:.0f}% en {top[0]*30}")
