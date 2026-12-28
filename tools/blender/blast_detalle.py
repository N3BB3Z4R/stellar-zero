"""Grano fino de las explosiones (public/fx/detalle.png, se repite sin costura): rojo y verde deforman, azul son coliflores. Da nitidez de cerca a los atlas, que solo tienen 256 puntos por fotograma.
uv run --with numpy --with pillow --with scipy python blast_detalle.py <salida.png>"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
S = 256; r = np.random.default_rng(3); Y, X = np.mgrid[0:S, 0:S] / S
def fbm(): return sum(gaussian_filter(r.standard_normal((S, S)), s, mode='wrap') * s * w for s, w in ((14, 1), (7, .6), (3.5, .36), (1.8, .2)))
def cel(n):
    p = r.random((n, 2)); t = cKDTree(np.concatenate([p + (i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)])); d, _ = t.query(np.stack([Y.ravel(), X.ravel()], 1), k=2); d = d.reshape(S, S, 2) * np.sqrt(n); return np.sqrt(np.clip(1 - (d[..., 0] / .95) ** 2, 0, 1)) * np.clip((d[..., 1] - d[..., 0]) * 3 + .35, 0, 1)
def plano(a): q = a.ravel().argsort().argsort().reshape(S, S) / (S * S - 1); return q * .6 + np.clip((a - a.mean()) / a.std() * .2 + .5, 0, 1) * .4
b = cel(26) * .5 + cel(90) * .3 + cel(330) * .2
Image.fromarray((np.stack([plano(fbm()), plano(fbm()), plano(b)], -1) * 255 + .5).astype(np.uint8)).save(sys.argv[1], compress_level=9)
