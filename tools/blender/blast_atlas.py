"""Rejillas de blast.py y blast_suelo.py -> por variante, atlas de 8x8 fotogramas: <v>_l.png (luz desde +x, -x y arriba), <v>_e.png (luz de cámara, contraluz, calor), <v>_o.png (opacidad, luz de abajo) y <v>_m.png con el movimiento.
El calor es el que se ve de verdad: lo caliente asoma entre el hollín que ya se ha enfriado, y de ahí sale el relieve del fuego. blast.json guarda la ventana de cada fotograma: media anchura, centro, media altura y cuánto arde.
Sin canal alfa a propósito: el lienzo del navegador multiplicaría por él y se perderían los bordes.
uv run --with numpy --with pillow --with scipy python blast_atlas.py <carpeta> <salida> [variante...]
Los <v>_?.png van a arte/fx y blast.json a public/fx; luego, node tools/empaqueta.mjs."""
import sys, os, glob
import numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
from scipy.ndimage import zoom, gaussian_filter, map_coordinates as mc
C, N = 256, 8
# opacidad del humo, opacidad de la llama y ancho de la caja en la escala común (1 = la caja cúbica de blast.py)
K = dict(bola=(30, 26, 1), racimo=(34, 26, 1), vacio=(16, 16, 1), humo=(26, 14, 1), hongo=(30, 26, 1), gasolina=(34, 20, 1.6), llama=(20, 17, .95))
SUELO = ('hongo', 'gasolina', 'llama')
def load(f): z = np.load(f); return {k: z[k].astype(np.float32) for k in ('d', 'f', 'u')}
def cuts(D, k): h = K[k][2] / D.shape[2]; return h, D.shape[0] * h  # lado de la celda y alto de la caja
def box(a):
    f, k = a; z = np.load(f); D, F = z['d'].astype(np.float32), z['f'].astype(np.float32); h, H = cuts(D, k); g = (D.sum(1) + F.sum(1)) * h; g = g / (g.max() + 1e-6) > .06; y, x = np.nonzero(g); c = (g.shape[1] - 1) / 2; return (max(np.abs(x - c).max(), 4) * h, y.min() * h, (y.max() + 1) * h, H)
def frame(a):
    f, k, W, HH, cz = a; z = load(f); D, F, U = z['d'], np.clip(z['f'], 0, 1.5), z['u']; nz, ny, nx = D.shape; h, _ = cuts(D, k); ks, kf, _ = K[k]
    # ejes: [z, y, x]; la cámara mira hacia +y (de y menor a mayor). El gas se deshace en jirones antes de tocar la pared de la caja (menos el suelo): si no, el humo tardío sale cortado en recto
    e1 = lambda n, piso=False: np.clip((n - .5 - np.arange(n) if piso else np.minimum(np.arange(n) + .5, n - .5 - np.arange(n))) / (nx * .2 / (K[k][2])), 0, 1)
    e = np.minimum(np.minimum(e1(nz, k in SUELO)[:, None, None], e1(ny)[None, :, None]), e1(nx)[None, None, :]); r = np.random.default_rng(7); m0 = max(nz, ny, nx)
    q = sum(zoom(r.random((c, c, c)).astype(np.float32), (m0 + .5) / c, order=1)[:nz, :ny, :nx] * w for c, w in ((9, .5), (19, .3), (37, .2))); w = np.clip(e * 1.7 - q * .7, 0, 1); m = w * w * (3 - 2 * w); D = np.maximum(D * m - .004, 0); F = F * m
    ll = np.clip(F / .22, 0, 1); ll = ll * ll * (3 - 2 * ll); tau = (D * ks + ll * kf) * h * 3.2; ts = D * ks * h * 3.2
    cs = lambda ax, rev: np.exp(-(np.flip(np.cumsum(np.flip(ts, ax), ax), ax) if rev else np.cumsum(ts, ax)) * .62); g3 = 3 * nx / 128 / K[k][2]
    sm = lambda L: L * .82 + zoom(gaussian_filter(L[::2, ::2, ::2], g3 / 2), (2, 2, 2), order=0)[:nz, :ny, :nx] * .18  # algo de luz dispersa dentro del humo
    T = np.exp(-(np.cumsum(tau, 1) - tau)); A = T * (1 - np.exp(-tau)); al = A.sum(1); q = np.maximum(al, 1e-4); im = lambda L: (A * sm(L)).sum(1) / q
    ls = [im(cs(2, True)), im(cs(2, False)), im(cs(0, True)), im(cs(0, False)), im(cs(1, False)), im(cs(1, True))]
    em = (A * np.clip(F, 0, 1) ** 1.25 * ll).sum(1); vis = A + 1e-5; g = vis.sum(1) + 1e-4; mx = (vis * U[..., 0]).sum(1) / g; my = (vis * U[..., 2]).sum(1) / g
    def cut(x, c, o): g = (np.arange(c) + .5) / c; Y, X = np.meshgrid((cz + (g - .5) * 2 * HH) / h - .5, nx / 2 + (g - .5) * 2 * W / h - .5, indexing='ij'); return mc(x, [Y, X], order=o, mode='constant')
    Z = lambda x: np.clip(cut(x, C, 3), 0, 1)[::-1]
    return np.stack([Z(x) for x in (*ls, em, al)], -1), np.stack([cut(gaussian_filter(v, 1.5), 64, 1)[::-1] for v in (mx, my)], -1)
def ramp(e):
    """Color del fuego de la vista previa: rojo apagado, naranja, amarillo y blanco."""
    s = lambda a, b: np.clip((e - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((e - a) / (b - a), 0, 1)); m = lambda a, b, t: a + (b - a) * t[..., None]; c = m(np.zeros(3), np.array([.5, .05, .01]), s(.02, .16)); c = m(c, np.array([3, .75, .08]), s(.12, .42)); c = m(c, np.array([9, 4, .8]), s(.38, .72)); return m(c, np.array([20, 14, 6]), s(.68, 1))
def main():
    import json
    src, out, *ks = sys.argv[1:]; os.makedirs(out, exist_ok=True); TAB = {}
    for k in ks or list(K):
        fs = sorted(glob.glob(f'{src}/{k}_*.npz'))[:64]
        if not fs: print('sin rejillas de', k); continue
        with ProcessPoolExecutor(6) as ex:
            B = np.array(list(ex.map(box, [(f, k) for f in fs]))); Hc = B[0, 3]; sq = k not in SUELO; hx = B[:, 0] + .035; hy = (B[:, 2] - B[:, 1]) / 2 + .035
            if sq: hx = hy = np.maximum(hx, hy)
            grow = lambda v, lim: np.minimum(np.maximum.accumulate(gaussian_filter(v, 2, mode='nearest')), lim); hx, hy = grow(hx, K[k][2] / 2), grow(hy, Hc / 2)
            mid = hy.copy() if not sq else np.clip(gaussian_filter((B[:, 1] + B[:, 2]) / 2, 3, mode='nearest'), hy, Hc - hy); y0 = 0 if not sq else mid[0]
            R = list(ex.map(frame, [(f, k, hx[i], hy[i], mid[i]) for i, f in enumerate(fs)]))
        L = np.zeros((C * N, C * N, 4)); E = np.zeros_like(L); M = np.zeros((64 * N, 64 * N, 3)) + .5; sc = max(np.percentile(np.abs(r[1]), 99.7) for r in R) + 1e-6
        for i, (a, v) in enumerate(R):
            y, x = i // N, i % N; L[y*C:y*C+C, x*C:x*C+C] = a[..., :4]; E[y*C:y*C+C, x*C:x*C+C] = a[..., 4:]; M[y*64:y*64+64, x*64:x*64+64, :2] = np.clip(v / sc, -1, 1) * .5 + .5
        TAB[k] = [[round(float(a), 4), round(float(b - y0), 4), round(float(c), 4), round(float((r[0][..., 6].sum() + 1e-3) / (r[0][..., 7].sum() + 1)), 4)] for a, b, c, r in zip(hx, mid, hy, R)]
        O = np.stack([E[..., 3], L[..., 3], np.zeros_like(E[..., 0])], -1)
        # cuánto se mueve el gas entre fotogramas, en unidades de la caja: se busca la escala que mejor lleva uno al siguiente
        best = (9e9, 0); Y, X = np.mgrid[0:C, 0:C].astype(np.float32)
        for s in np.linspace(0, .16, 17):
            er = 0
            for i in range(3, min(26, len(R) - 1), 3):
                v = zoom(np.clip(R[i + 1][1] / sc, -1, 1), (4, 4, 1), order=1); px = ((X / C - .5) * 2 * hx[i + 1] - v[..., 0] * s) / (2 * hx[i]) * C + C / 2; py = ((Y / C - .5) * 2 * hy[i + 1] + v[..., 1] * s - (mid[i + 1] - mid[i])) / (2 * hy[i]) * C + C / 2
                er += np.abs(mc(R[i][0][..., 7], [py, px], order=1) - R[i + 1][0][..., 7]).mean()
            best = min(best, (er, s))
        TAB[k + '_v'] = float(best[1]); print(k, 'movimiento', best)
        for n, a in (('l', L[::2, ::2, :3] * .25 + L[1::2, ::2, :3] * .25 + L[::2, 1::2, :3] * .25 + L[1::2, 1::2, :3] * .25), ('e', E[..., :3]), ('o', O), ('m', M)): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{k}_{n}.png', optimize=False, compress_level=9)
        # vista previa: humo iluminado desde arriba a la derecha y el fuego con su calor
        a = E[..., 3:]; lit = (L[..., :1] * .6 + L[..., 2:3] * .7 + E[..., :1] * .12); f = E[..., 2]; c = a * lit * np.array([.16, .15, .15]) + ramp(f) + (1 - a) * np.array([.12, .16, .24]); c = c / (1 + c * .8)
        Image.fromarray((np.clip(c, 0, 1) ** .6 * 255).astype(np.uint8)).save(f'{out}/{k}_vista.jpg', quality=88); print(k, len(fs), 'vel', round(float(sc), 2), 'alfa', round(float(E[..., 3].max()), 2), 'calor', round(float(E[..., 2].max()), 2), flush=True)
    f = f'{out}/blast.json'; old = json.load(open(f)) if os.path.exists(f) else {}; old.update(TAB); json.dump(old, open(f, 'w'))
if __name__ == '__main__': main()
