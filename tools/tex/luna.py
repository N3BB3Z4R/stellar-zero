"""La luna entera, vista desde la órbita: mapa de toda la bola (lon, lat) hecho a ruido y cráteres; no usa ninguna foto. La luz la pone el sombreador (src/decorado/w13l3.ts).
Sale public/fx/luna.webp: rojo y verde, pendiente hacia el este y hacia el norte; azul, claridad.
Uso: uv run --offline --with numpy --with pillow python tools/tex/luna.py"""
import os
import numpy as np
from PIL import Image
W, H = 2048, 1024; r = np.random.default_rng(1969)
lon = (np.arange(W) + .5) / W * 2 * np.pi - np.pi; lat = np.pi / 2 - (np.arange(H) + .5) / H * np.pi
LO, LA = np.meshgrid(lon, lat); P = np.stack([np.cos(LA) * np.sin(LO), np.sin(LA), np.cos(LA) * np.cos(LO)], -1).astype(np.float32)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
T = r.random((64, 64, 64)).astype(np.float32) * 2 - 1
def ruido(p):
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); s = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                s = s + T[(i[..., 0] + dx) & 63, (i[..., 1] + dy) & 63, (i[..., 2] + dz) & 63] * (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
    return s
fbm = lambda p, n: sum(ruido(p * 2 ** k + 17.3 * k) * .5 ** k for k in range(n))
alto = fbm(P * 5, 7) * .012; claro = .62 + fbm(P * 9 + 5, 6) * .07
# mares: cuencas oscuras y lisas, casi todas en la cara de la Tierra
mar = np.zeros((H, W), np.float32); borde = fbm(P * 4 + 40, 5)
for lo, la, R in [(-18, 34, .32), (-55, 18, .34), (-40, -8, .26), (18, 28, .2), (31, 8, .22), (50, -4, .2), (59, 17, .13), (34, -15, .13), (-23, -21, .2), (-39, -24, .13), (2, 56, .14), (-62, 42, .18), (148, 27, .1), (160, -36, .16)]:
    a, b = np.radians(lo), np.radians(la); c = np.array([np.cos(b) * np.sin(a), np.sin(b), np.cos(b) * np.cos(a)]); d = np.arccos(np.clip(P @ c, -1, 1)); mar = np.maximum(mar, sm(1.12, .86, d / R + borde * .22))
claro = claro * (1 - mar * .5) + mar * fbm(P * 14 + 9, 5) * .035; alto = alto * (1 - mar * .8) - mar * .006
# cráteres: pocos grandes, muchísimos pequeños; los frescos, con rayos
N = 9000
for k in range(N):
    R = min(.13, .0036 / (r.random() * .999 + .001) ** .52); z = r.random() * 2 - 1; a = r.random() * 2 * np.pi - np.pi; b = np.arcsin(z); f = .3 + .7 * r.random() ** 1.6; ray = R > .013 and r.random() < .07 or k < 3
    if k < 3: a, b, R, f = [(np.radians(-11), np.radians(-43), .036, 1), (np.radians(-20), np.radians(10), .034, 1), (np.radians(-38), np.radians(8), .016, 1)][k]
    j = int((np.pi / 2 - b) / np.pi * H); i = int((a + np.pi) / (2 * np.pi) * W)
    if not ray and mar[min(H - 1, j), min(W - 1, i)] > .5 and r.random() < .72: continue
    E = R * (13 if ray else 2.4); dj = int(E / np.pi * H) + 2; di = min(W // 2 - 1, int(E / (2 * np.pi) * W / max(.03, np.cos(b))) + 2); J = np.arange(max(0, j - dj), min(H, j + dj + 1)); I = np.arange(i - di, i + di + 1) % W; c = np.array([np.cos(b) * np.sin(a), np.sin(b), np.cos(b) * np.cos(a)], np.float32); q = P[np.ix_(J, I)]; d = np.linalg.norm(q - c, axis=-1); t = d / R
    hondo = .3 if R < .02 else .14; plano = np.minimum(1, 1 - ((np.maximum(t, .45) - .45) / .55) ** 2) if R > .02 else 1 - t * t
    h = np.where(t < 1, .07 * t ** 3 - hondo * np.maximum(plano, 0) + (.09 * np.maximum(0, 1 - (t / .2) ** 2) if R > .02 else 0), .07 / np.maximum(t, 1) ** 3) * np.clip(2.4 - t, 0, 1); alto[np.ix_(J, I)] += h * R * f
    e = np.array([np.cos(a), 0, -np.sin(a)]); n = np.cross(c, e); an = np.arctan2((q - c) @ n, (q - c) @ e)
    if ray: s = r.random() * 9; claro[np.ix_(J, I)] += np.clip(1 - t / 13, 0, 1) ** 1.5 * (.12 + .5 * np.maximum(0, np.sin(an * 5 + s) * .5 + np.sin(an * 11 + s * 2) * .35 + np.sin(an * 23 + s * 3) * .25)) * (.55 if k < 3 else .4) + sm(1.3, .8, t) * .14
    elif f > .8: claro[np.ix_(J, I)] += sm(1.6, .9, t) * .05
gx = (np.roll(alto, -1, 1) - np.roll(alto, 1, 1)) / (2 * 2 * np.pi / W * np.maximum(.04, np.cos(LA))); gy = -np.gradient(alto, np.pi / H, axis=0)
c8 = lambda x: np.clip(x * 255 + .5, 0, 255).astype(np.uint8); out = np.stack([c8(.5 + gx * .8), c8(.5 + gy * .8), c8(claro)], -1)
AQUI = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(AQUI, '..', '..', 'public', 'fx', 'luna.webp'); Image.fromarray(out).save(D, quality=88, method=6)
L = np.clip(-gx * .8 + .75, 0, 2) * claro; Image.fromarray(c8(np.clip(L, 0, 1))).save(os.path.join(AQUI, '..', 'shots', 'out', 'luna_ver.jpg')); print(os.path.getsize(D) // 1024, 'KB')
