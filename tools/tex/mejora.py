"""Suma detalle a las texturas de metal, óxido y hormigón sin cambiarlas por otras: juntas, remaches, abolladuras, arañazos, desconchones, chorretones y
suciedad, con su relieve, su rugosidad y su oclusión. Parte siempre de arte/tex_base (los escaneos de prepare.py) y escribe en arte/tex; el color medio se conserva.

  uv run --offline --with numpy --with pillow python -I tools/tex/mejora.py [ranura ...]      y luego   node tools/empaqueta.mjs
"""
import json, sys, zlib
from pathlib import Path
import numpy as np
from PIL import Image

R = Path(__file__).resolve().parents[2]; DE, A = R / "arte" / "tex_base", R / "arte" / "tex"; N = 1024
Y, X = np.mgrid[0:N, 0:N].astype(np.float32); FY, FX = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.rfftfreq(N) * N, indexing="ij"); FR = np.hypot(FX, FY)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: (lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055))(np.clip(c, 0, 1))
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mezcla = lambda a, b, t: a * (1 - t) + b * t
fil = lambda a, k: np.fft.irfft2(np.fft.rfft2(a) * k, s=(N, N)).astype(np.float32)
blur = lambda a, s: fil(a, np.exp(-2 * (np.pi * s * FR / N) ** 2))


class Az:
    def __init__(self, s): self.r = np.random.default_rng(zlib.crc32(s.encode()))
    def ruido(self, a, b, caida=1.0, ex=1.0, ey=1.0):
        """Ruido que casa por los bordes, con ondas de a..b píxeles (ex, ey: estirado). De 0 a 1, repartido por igual."""
        f = np.hypot(FX * ex, FY * ey) + 1e-6; k = np.where((f >= N / b) & (f <= N / a), f ** -caida, 0); k[0, 0] = 0
        v = fil(self.r.standard_normal((N, N)), k); o = np.argsort(v, axis=None); u = np.empty(N * N, np.float32); u[o] = np.linspace(0, 1, N * N); return u.reshape(N, N)
    def baja(self, a, largo):
        """Lo que chorrea: arrastra hacia abajo con cola."""
        k = np.zeros((N, N), np.float32); r = np.arange(N); k[:, 0] = np.exp(-r / largo) / largo; return np.fft.irfft2(np.fft.rfft2(a) * np.fft.rfft2(k), s=(N, N)).astype(np.float32)
    def rayas(self, n, largo, inclina=None):
        """Arañazos finos: intensidad y signo."""
        m = np.zeros(N * N, np.float32)
        for _ in range(n):
            L = int(self.r.uniform(*largo)); a = self.r.uniform(0, np.pi) if inclina is None else inclina + self.r.normal(0, .12); c = self.r.normal(0, .0012); t = np.arange(L * 2) / 2; x0, y0 = self.r.uniform(0, N, 2)
            an = a + c * t; x = x0 + np.cumsum(np.cos(an)) / 2; y = y0 + np.cumsum(np.sin(an)) / 2; f = self.r.uniform(.25, 1) * np.clip(np.sin(np.pi * t / t[-1]), 0, 1) ** .5
            xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - xi, y - yi
            for dx, dy, w in ((0, 0, (1 - u) * (1 - v)), (1, 0, u * (1 - v)), (0, 1, (1 - u) * v), (1, 1, u * v)): np.maximum.at(m, ((yi + dy) % N) * N + (xi + dx) % N, w * f)
        return m.reshape(N, N)


def panos(z, filas, cols, corre):
    """Paños: distancia a la junta, id de cada uno y dónde van los remaches. `filas`, alturas de 0 a 1; `cols`, cortes de cada fila."""
    ys = np.array(filas) * N; dh = np.min([np.abs((Y - y + N / 2) % N - N / 2) for y in ys], 0); f = (np.searchsorted(ys, Y[:, 0], "right") - 1) % len(ys)
    dv = np.zeros((N, N), np.float32); idp = np.zeros((N, N), np.float32); P = []
    for j in range(len(ys)):
        xs = np.array(cols[j]) * N; m = f == j; d = np.min([np.abs((X[m] - x + N / 2) % N - N / 2) for x in xs], 0); dv[m] = d; q = (np.searchsorted(xs, X[m], "right") - 1) % len(xs); t = z.r.uniform(0, 1, len(xs)); idp[m] = t[q]
        y0, y1 = ys[j], ys[(j + 1) % len(ys)] + (N if j == len(ys) - 1 else 0)
        for x in xs:
            for s in (-1, 1): P += [(x + s * corre[1], y) for y in np.arange(y0 + corre[1], y1 - corre[1] / 2, corre[0])]
        for y, s in ((y0, 1), (y1, -1)): P += [(x, y + s * corre[1]) for x in np.arange(corre[0] / 2, N, corre[0])]
    return dh, dv, np.minimum(dh, dv), idp, P


def bultos(P, r, z, falta=.06):
    """Remaches: casquetes; alguno se ha perdido y deja el agujero."""
    h = np.zeros((N, N), np.float32); R2 = int(r + 3)
    for x, y in P:
        s = -1.2 if z.r.random() < falta else 1; xi, yi = int(x), int(y); q = np.arange(-R2, R2 + 1); g, k = np.meshgrid(q + xi - x, q + yi - y); d = np.hypot(g, k); c = s * np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1)); i = np.ix_((q + yi) % N, (q + xi) % N); h[i] = np.where(d < r, c, h[i])
    return h


def lee(s, k): return np.asarray(Image.open(DE / f"{s}_{k}.jpg").convert("RGB"), np.float32) / 255
def pend(h): return -(np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2  # x a la derecha, y hacia arriba

OXIDO, HIERRO = np.array([.17, .052, .017]), np.array([.24, .235, .23])
# relieve: por cuánto se multiplica el del escaneo; pano: filas, cortes y (cada, separación, radio) de los remaches; abolla: grados; raya: cuántos y cuánto; salta: pintura que falta; sucio, llora: de 0 a 1; paso: junta (media anchura, hondo)
QUE = {
    "metal_painted": dict(relieve=2.2, filas=[0, .34, .7], cols=[[.05, .55], [.3, .8], [.12, .47, .77]], rem=(33, 13, 4.2), abolla=2.6, raya=(170, (20, 170), .5), salta=.045, sucio=.75, llora=.8, junta=(2.4, 3.2), tono=.09, rug=(.26, .34)),
    "metal_plate": dict(relieve=1.25, abolla=1.1, raya=(260, (30, 260), .55), sucio=.7, llora=.5, tono=0, rug=(.0, .3), oxida=.22),
    "steel": dict(relieve=2.0, filas=[0, .5], cols=[[.08, .62], [.35, .85]], rem=(42, 12, 3.6), abolla=2.0, raya=(420, (30, 320), .8), sucio=.65, llora=.45, junta=(1.9, 2.6), tono=.13, rug=(-.02, .36), oxida=.05),
    "brass": dict(relieve=3.0, filas=[0, .42], cols=[[.1, .6], [.35, .85]], rem=(36, 12, 4), abolla=2.4, raya=(300, (30, 260), .7), sucio=.9, llora=.7, junta=(2, 2.8), tono=.12, rug=(.12, .4)),
    "rust": dict(relieve=1.9, filas=[0, .47], cols=[[.15, .7], [.42, .93]], rem=(40, 14, 4.6), abolla=2.8, raya=(60, (20, 120), .3), sucio=.55, llora=.5, junta=(2.4, 3), tono=.12, rug=(.0, .16), escama=1),
    "concrete": dict(relieve=1.5, abolla=1.2, raya=(0, (1, 2), 0), sucio=.6, llora=.75, tono=0, rug=(.05, .2), obra=1),
    "grate": dict(relieve=1.5, abolla=1.6, raya=(200, (30, 200), .5), sucio=.85, llora=.2, tono=0, rug=(.0, .3), punta=1),
}


def mejora(s):
    q, z = QUE[s], Az(s); c0 = lin(lee(s, "c")); n0 = lee(s, "n") * 2 - 1; m0 = lee(s, "m"); medio = c0.mean((0, 1)); ao, rug, alt = (m0[..., i].copy() for i in range(3)); c = c0.copy()
    lum = c0 @ np.array([.2126, .7152, .0722]); grande, media, fina = z.ruido(120, 900, 1.6), z.ruido(24, 260, 1.4), z.ruido(3, 60, 1.3); veta = z.ruido(5, 700, 1.1, 1, 9)  # veta: estirada hacia abajo
    H = np.zeros((N, N), np.float32); fuente = np.zeros((N, N), np.float32); cerca = np.zeros((N, N), np.float32); hoyo = np.zeros((N, N), np.float32)
    if "filas" in q:
        dh, dv, d, idp, P = panos(z, q["filas"], q["cols"], q["rem"][:2]); w, hondo = q["junta"]; rem = bultos(P, q["rem"][2], z)
        surco = 1 - ss(w * .55, w * 1.5, d); H += -hondo * surco + .9 * np.exp(-((d - w * 2.6) / (w * 1.1)) ** 2) + 5.5 * np.exp(-d / 34) * .5 + rem * 2.3; tono = (idp - .5) * 2 * q["tono"]; c *= (1 + tono)[..., None]
        cerca = np.maximum(np.exp(-d / 11), np.clip(blur(np.abs(rem), 5) * 2.2, 0, 1)); hoyo = np.maximum(surco, np.clip(blur(np.abs(rem), 2.2) - np.abs(rem), 0, 1) * 1.3); fuente += (1 - ss(1, 5, dh)) * .45 + np.clip(-rem, 0, 1) + np.clip(rem, 0, 1) * (z.ruido(40, 300) > .6) * .8; rug = rug + (idp - .5) * .1
    h0 = blur(alt, 1.2) - blur(alt, 9)  # lo que ya sobresalía o se hundía en el escaneo
    if "filas" not in q: hoyo = np.clip(-h0 * 7, 0, 1); cerca = np.clip(np.abs(h0) * 6, 0, 1); fuente += np.clip(-h0 * 5, 0, 1) * .6
    if q.get("salta"):  # pintura saltada: el hierro debajo, óxido hacia abajo, imprimación en el borde y el escalón de su grosor
        campo = z.ruido(4, 150, 1.5) * .72 + media * .28; u = np.quantile(campo, q["salta"]); falta = ss(.018, -.004, campo - u - .16 * cerca * (grande > .3) - .05 * (grande - .5)); viejo = 1 - ss(.30, .5, lum); falta = np.maximum(falta, viejo)
        ox = falta * ss(.3, .54, media * .55 + fina * .45 + .15 * blur(falta, 9)); base = HIERRO * (.7 + .6 * fina[..., None]); nuevo = mezcla(base, OXIDO * (.55 + .9 * fina[..., None]), ox[..., None])
        c = mezcla(c, nuevo, (falta * (1 - viejo * .35))[..., None]); borde = np.clip(blur(falta, 1.6) * (1 - falta) * 3, 0, 1); c = mezcla(c, np.minimum(c * 1.25 + .05, 1), (borde * .6)[..., None]); H += -1.5 * blur(falta, .8); rug = mezcla(rug, mezcla(.3 + .25 * fina, .86, ox), falta); fuente += ox * .9
    if q.get("escama"):  # óxido viejo: capas que se levantan, unas sobre otras
        e = z.ruido(16, 260, 2.0) * .88 + fina * .12; k = e * 4; esc = np.floor(k) + ss(.0, .3, k % 1); H += esc * 1.5; b = np.clip(blur(esc, 3) - esc, -1, 1); c *= (1 - .75 * np.clip(b, 0, 1) + .45 * np.clip(-b, 0, 1))[..., None]; c = mezcla(c, c * np.array([.42, .5, .62]), (ss(.45, .95, grande * .55 + media * .45) * .6)[..., None])
    if q.get("oxida"):  # focos de óxido sueltos
        k = z.ruido(3, 130, 1.5) * .7 + fina * .3; f = ss(.03, -.02, k - q["oxida"] * (.4 + 1.2 * grande) - .14 * cerca); c = mezcla(c, OXIDO * (.6 + .9 * fina[..., None]), (f * .85)[..., None]); rug = mezcla(rug, .88, f); H += f * fina * 1.6; fuente += f * .8
    if q.get("obra"):  # hormigón: taladros del encofrado, coqueras, grietas y esquirlas en las juntas
        P = [((i + a) * N / 4, (j + b) * N / 4) for i in range(4) for j in range(4) for a, b in ((.22, .22), (.78, .22), (.22, .78), (.78, .78))]; tal = -bultos(P, 7, z, 0); H += tal * 6; aro = np.clip(blur(-tal, 5), 0, 1); c *= (1 - .7 * np.clip(-tal * 1.4, 0, 1) - .25 * aro)[..., None]; fuente += -tal * .9; hoyo = np.maximum(hoyo, -tal)
        poro = ss(.035, .012, z.ruido(5, 26, .6)); H -= poro * 2.6; c *= (1 - .6 * poro)[..., None]; g = np.abs(z.ruido(30, 700, 1.5) - .5); gr = ss(.0075, .0015, g + .004 * fina) * ss(.5, .62, grande); H -= gr * 3.2; c *= (1 - .75 * gr)[..., None]; fuente += gr * .3
        jd = np.minimum(np.abs((X + N / 8) % (N / 4) - N / 8), np.abs((Y + N / 8) % (N / 4) - N / 8)); saltado = ss(.02, -.02, z.ruido(8, 120, 1.4) - .3 * np.exp(-jd / 9)) * (jd < 30); H -= saltado * (2.5 + 2.5 * fina); c = mezcla(c, np.minimum(c * 1.35 + .02, 1) * (.7 + .6 * fina[..., None]), (saltado * .8)[..., None]); rug = mezcla(rug, .95, saltado)
        c = mezcla(c, c * np.array([.5, .5, .48]), (ss(.5, .85, grande) * .6)[..., None]); hum = ss(.62, .9, media); rug -= hum * .22; c *= (1 - .3 * hum)[..., None]; H += (fina - .5) * .45
    if q.get("punta"): t = ss(.5, .9, alt); c = mezcla(c, np.minimum(c * 2.1 + .05, 1), (t * .75 * (1 - .5 * media))[..., None]); rug = mezcla(rug, .24, t * .8)
    # abolladuras de verdad: el reflejo de una chapa grande nunca es recto
    ab = z.ruido(110, 640, 1.8); gx, gy = pend(ab); H += ab * np.tan(np.radians(q["abolla"])) / np.sqrt((gx ** 2 + gy ** 2).mean() + 1e-12)
    n, largo, f = q["raya"]
    if n: ry = z.rayas(n, largo) * f; claro = z.ruido(60, 500) > .45; c = mezcla(c, np.where(claro[..., None], np.minimum(c * 1.5 + .04, 1), c * .55), (ry * .7)[..., None]); H -= ry * 1.1; rug = mezcla(rug, np.where(claro, .22, .75), ry * .7)
    llora = np.clip(z.baja(fuente * (.35 + veta), 120) * 5, 0, 1) * ss(.25, .8, veta * .7 + media * .3) * q["llora"]; tinta = OXIDO * 1.5 if not q.get("obra") else np.array([.035, .032, .028]); c = mezcla(c, c * mezcla(np.ones(3), tinta * 4, .55) * .8 + tinta * .1, (llora * .85)[..., None]); rug = mezcla(rug, .82, llora * .7)
    mugre = np.clip(hoyo * 1.1 + cerca * media * .75, 0, 1) * q["sucio"]; c *= (1 - .8 * mugre)[..., None] * (1 - .04 * np.array([0, .5, 1])); rug = mezcla(rug, .92, mugre * .75)
    polvo = ss(.45, .9, grande * .6 + veta * .4); c *= (1 + (.2 * (media - .5) + .16 * (veta - .5)) * q["sucio"] * 1.6)[..., None]; a, b = q["rug"]; rug = rug + a * (1 - (rug > .7)) + b * (polvo * .55 + media * .45 - .5)  # el brillo cambia dentro de cada pieza: roce, grasa y polvo
    c *= np.clip(medio / np.maximum(c.mean((0, 1)), 1e-4), .7, 1.35)  # el color del mapa se queda como estaba
    gx, gy = pend(H); nx = n0[..., 0] * q["relieve"] + gx; ny = n0[..., 1] * q["relieve"] + gy; lg = np.sqrt(nx ** 2 + ny ** 2 + 1); nx, ny = nx / lg, ny / lg; nz = np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0, 1))
    H2 = H - H.mean(); cav = np.clip(blur(H, 6) - H, 0, 4) / 4; ao = ao * (1 - .65 * cav) * (1 - .45 * np.clip(hoyo, 0, 1)); alt = np.clip(alt + np.clip(H2 - blur(H2, 20), -3, 3) * .07, 0, 1)
    if q.get("salta"): alt = mezcla(np.clip(.46 + (alt - alt.mean()) * .8, .34, 1), .05 + .08 * fina, falta)  # donde falta pintura, por debajo de 0,14: el sombreador lo lee así a escala menor
    ga = lambda im: (np.clip(im, 0, 1) * 255).round().astype(np.uint8)
    Image.fromarray(ga(srgb(c))).save(A / f"{s}_c.jpg", quality=92); Image.fromarray(ga(np.stack([nx, ny, nz], -1) * .5 + .5)).save(A / f"{s}_n.jpg", quality=93, subsampling=0); Image.fromarray(ga(np.stack([ao, np.clip(rug, .06, 1), alt], -1))).save(A / f"{s}_m.jpg", quality=92, subsampling=0)
    g = lambda x, y: float(np.degrees(np.arctan(np.hypot(x, y) / np.sqrt(np.clip(1 - x ** 2 - y ** 2, 1e-4, 1)))).mean()); L = c @ np.array([.2126, .7152, .0722]); print(f"{s}: relieve {g(n0[..., 0], n0[..., 1]):.1f} -> {g(nx, ny):.1f} grados; color ±{lum.std() / lum.mean():.2f} -> ±{L.std() / L.mean():.2f}; brillo ±{m0[..., 1].std():.2f} -> ±{np.clip(rug, .06, 1).std():.2f}")
    return s, [round(float(v), 4) for v in c.mean((0, 1))], round(float(np.clip(rug, .06, 1).mean()), 4)


if __name__ == "__main__":
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(7) as p: S = list(p.map(mejora, sys.argv[1:] or list(QUE)))
    f = R / "public" / "tex" / "manifest.json"; M = json.loads(f.read_text(encoding="utf8"))
    for s, col, r in S:
        e = next(x for x in M if x["slot"] == s); e["meanColorLinear"], e["meanRoughness"] = col, r; t = "wear, seams and relief added on top of the scan (tools/tex/mejora.py)"; e["note"] = t if not e.get("note") or t in e["note"] else e["note"] + "; " + t
    f.write_text(json.dumps(M, indent=2, ensure_ascii=False) + "\n", encoding="utf8")
