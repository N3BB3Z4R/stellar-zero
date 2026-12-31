"""La pintura de la nave, por capas, sobre los mapas de medidas de tools/blender/nave_hornea.py: metal, imprimación, pintura, desconchones, óxido, grasa, hollín y calor.
Todo sale del sitio 3D de cada punto (ejes del juego: x derecha, y arriba, z hacia la cola), así que las costuras del despliegue no se ven.
Uso: uv run --with numpy --with pillow python tools/nave_pinta.py <carpeta de los mapas> <lado> [vista.png]  → arte/tex/nave{4,2,1}_{c,n,m}.jpg (con vista, solo la vista)"""
import os, sys, math, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

D, L = sys.argv[1], int(sys.argv[2]); VISTA = sys.argv[3] if len(sys.argv) > 3 else ''
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); rg = np.random.default_rng(7)
lee = lambda k: np.load(os.path.join(D, f'{k}_{L}.npy'), mmap_mode='r')
juego = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1).astype(np.float32)
Tq = np.array(lee('T')); M = np.abs(Tq).sum(-1) > 0; T = juego(Tq[M]); del Tq
B = -juego(np.array(lee('B'))[M]); P = juego(np.array(lee('P'))[M][:, :3]); N = juego(np.array(lee('N'))[M]); RD = juego(np.array(lee('R'))[M])
I = np.array(lee('I'))[M]; O = np.array(lee('O'))[M]; C = np.array(lee('C'))[M]; parte = np.rint(np.array(lee('H'))[M][:, 0]).astype(int)
nom = json.load(open(os.path.join(D, 'partes.json'))); cl = np.rint(I[:, 0]).astype(int); isla = np.rint(I[:, 1]).astype(np.int32); eje = np.rint(I[:, 2]).astype(int); n = len(P)
lista = lambda f: np.isin(parte, [i for i, s in enumerate(nom) if f(s)])
ES_PIL = lista(lambda s: s.startswith('pil')); ES_PLA = lista(lambda s: s.startswith(('placa', 'marco', 'herrajes'))); ES_TOB = lista(lambda s: s.startswith('nozzle')); ES_ALA = lista(lambda s: s.startswith('wing')); ES_COLA = lista(lambda s: s.startswith('sw_tail'))
lt, lb = np.linalg.norm(T, axis=1) + 1e-9, np.linalg.norm(B, axis=1) + 1e-9; area = np.bincount(isla, np.minimum(lt * lb, 1e3) / L / L)[isla]
print('puntos', n, 'lleno', round(float(M.mean()), 3), 'área', round(float((lt * lb / L / L).sum()), 1))

# ---------------------------------------------------------------- útiles
G = 64; CUBO = rg.random((G, G, G), np.float32)
def ruido(e, d=0.0):
    q = P * np.asarray(e, np.float32) + np.float32(d); i = np.floor(q).astype(np.int32); f = q - i; f = f * f * (3 - 2 * f); i &= G - 1; j = (i + 1) & (G - 1); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + CUBO[(j if a else i)[:, 0], (j if b else i)[:, 1], (j if c else i)[:, 2]] * (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
    return r.astype(np.float32)
def fbm(e, d=0.0, o=3):
    r, k, s = 0, 1.0, 0
    for i in range(o): r = r + ruido(np.asarray(e, np.float32) * 2.03 ** i * np.ones(3, np.float32), d + i * 7.3) * k; s += k; k *= 0.55
    return r / s
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mez(a, b, k): return a + (b - a) * k
azar = lambda ids, s: np.random.default_rng(s).random(int(ids.max()) + 1).astype(np.float32)[ids]

# ---------------------------------------------------------------- planchas: juntas, remaches, tornillos, soldaduras y rejillas dibujados a escala, una por eje
E = 1024; X, Y, Z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
PL = {0: (Z + 2.7, Y + .05, 6.8, 1.65), 1: (Z + 2.7, X, 6.8, 2.1), 2: (X, Y + .05, 2.1, 1.65)}  # u (a lo largo), v, tamaño
def plancha(k):
    w, h = PL[k][2], PL[k][3]; W, H = int(w * E), int(h * E); q = np.random.default_rng(20 + k); cor, sol, rem, tor, gor = (Image.new('L', (W, H), 0) for _ in range(5)); lam = Image.new('F', (W, H), 0); tono = Image.new('L', (W, H), 128); dc, ds, dr, dt, dg, dl, dn = (ImageDraw.Draw(i) for i in (cor, sol, rem, tor, gor, lam, tono))
    def parte_(x0, y0, x1, y1, g):
        a, b = x1 - x0, y1 - y0; m = q.uniform(.17, .42) * (1 if k else .8)
        if (a > m * 1.6 or b > m) and g < 9:
            if a / 1.6 > b: c = x0 + a * q.uniform(.34, .66); r1, r2, li = (x0, y0, c, y1), (c, y0, x1, y1), (c, y0, c, y1)
            else: c = y0 + b * q.uniform(.34, .66); r1, r2, li = (x0, y0, x1, c), (x0, c, x1, y1), (x0, c, x1, c)
            parte_(*r1, g + 1); parte_(*r2, g + 1); s = [v * E for v in li]
            if g < 4: dg.line(s, 255, 11)
            if q.random() < .16: ds.line(s, 255, 9)
            else: dc.line(s, 255, 4 if g > 3 else 6)
            return
        dn.rectangle([x0 * E, y0 * E, x1 * E, y1 * E], int(q.integers(60, 200))); t = q.random(); o = .017; pt = lambda x, y, r, d: d.ellipse([x * E - r, y * E - r, x * E + r, y * E + r], 255)
        if t < .62:
            for lado in (0, 1, 2, 3):
                if q.random() < .3: continue
                hz = lado < 2; l = (a if hz else b) - 2 * o; c = max(2, int(l / .042))
                for i in range(c + 1):
                    s = o + l * i / c; pt(x0 + s if hz else (x0 + o if lado == 2 else x1 - o), (y0 + o if lado == 0 else y1 - o) if hz else y0 + s, 6.0, dr)
        elif t < .84:
            for x in (x0 + .024, x1 - .024):
                for y in (y0 + .024, y1 - .024): pt(x, y, 10, dt)
        if q.random() < .06 and min(a, b) > .1:  # rejilla de lamas
            gx, gy, gw, gh = x0 + a * .22, y0 + b * .24, a * .56, b * .52; c = max(3, int(gw / .026)); p = gw / c
            for i in range(c):
                for z in range(12): dl.rectangle([(gx + p * (i + z / 12)) * E, gy * E, (gx + p * (i + (z + 1) / 12)) * E, (gy + gh) * E], fill=float(1 + z / 11))
    parte_(0, 0, w, h, 0); sua = lambda i, r: np.asarray(i.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
    # la herrumbre y la mugre salen de juntas y remaches y se corren hacia la cola
    fu = np.maximum(sua(cor, 1), sua(rem, 1) * .8) * (np.asarray(Image.fromarray((q.random((H // 9 + 1, W // 70 + 1)) * 255).astype(np.uint8)).resize((W, H), Image.BILINEAR), np.float32) / 255 > .56); r = np.zeros_like(fu)
    if k != 2:
        a = np.zeros(H, np.float32)
        for x in range(W): a = np.maximum(a * .972, fu[:, x]); r[:, x] = a
        r = np.asarray(Image.fromarray((r * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6)), np.float32) / 255
    return dict(cor=sua(cor, 1.5), gor=sua(gor, 2.5), hue=sua(cor, 9), sol=sua(sol, 2.5), rem=sua(rem, 1.6), tor=sua(tor, 1.4), lam=np.asarray(lam, np.float32), tono=np.asarray(tono, np.float32) / 255, corre=r)
def lee_pl(im, u, v):
    x, y = np.clip(u * E - .5, 0, im.shape[1] - 2.01), np.clip(v * E - .5, 0, im.shape[0] - 2.01); i, j = x.astype(np.int32), y.astype(np.int32); f, g = x - i, y - j
    return ((im[j, i] * (1 - f) + im[j, i + 1] * f) * (1 - g) + (im[j + 1, i] * (1 - f) + im[j + 1, i + 1] * f) * g).astype(np.float32)
W = {k: np.zeros(n, np.float32) for k in ('cor', 'gor', 'hue', 'sol', 'rem', 'tor', 'lam', 'tono', 'corre')}
for k in (0, 1, 2):
    s = eje == k; p = plancha(k)
    for c in W: W[c][s] = lee_pl(p[c], PL[k][0][s], PL[k][1][s]) if c != 'lam' else p[c][np.clip((PL[k][1][s] * E).astype(int), 0, p[c].shape[0] - 1), np.clip((PL[k][0][s] * E).astype(int), 0, p[c].shape[1] - 1)]
mira = np.abs(np.take_along_axis(N, eje[:, None], 1)[:, 0]); chapa = ss(.45, .62, mira) * ss(.006, .016, area) * (~ES_PIL) * np.isin(cl, (1, 2, 4, 5, 10)) * (~ES_TOB)
for c in ('cor', 'gor', 'hue', 'sol', 'rem', 'tor', 'corre'): W[c] *= chapa
lam = W['lam'] * (chapa > .5) * (area > .03) * np.isin(cl, (1, 2)) * (~ES_COLA); reja = (lam >= 1).astype(np.float32); lam = np.where(lam >= 1, lam - 1, 0)

# ---------------------------------------------------------------- rótulos de plantilla (los nuestros): se leen desde detrás
def rotulos():
    A_ = Image.new('L', (int(4.2 * E), int(6.8 * E)), 0); S_ = Image.new('L', (int(6.8 * E), int(1.65 * E)), 0); d = ImageDraw.Draw(A_); f = lambda t: ImageFont.truetype('C:/Windows/Fonts/bahnschrift.ttf', int(t * E))
    p = lambda x, z: ((x + 2.1) * E, (z + 2.7) * E)
    def texto(im, q, s, t, giro=0):
        F = f(t); b = F.getbbox(s); i = Image.new('L', (b[2] + 8, b[3] + 8), 0); e = ImageDraw.Draw(i); e.text((4, 4), s, 255, F)
        if t > .1:  # puentes de la plantilla
            for y in (.36, .72): e.rectangle([0, b[1] + (b[3] - b[1]) * y, i.width, b[1] + (b[3] - b[1]) * y + t * E * .035], 0)
        i = i.rotate(giro, expand=True); im.paste(255, (int(q[0] - i.width / 2), int(q[1] - i.height / 2)), i)
    # el cero con la estrella dentro
    x, z = p(-.93, .52); r, a = .25 * E, .055 * E; d.ellipse([x - r * .82, z - r, x + r * .82, z + r], 255); d.ellipse([x - r * .82 + a, z - r + a, x + r * .82 - a, z + r - a], 0)
    d.polygon([(x + math.sin(i * math.pi / 4) * (r * .6 if i % 2 == 0 else r * .14), z - math.cos(i * math.pi / 4) * (r * .68 if i % 2 == 0 else r * .14)) for i in range(8)], 255)
    for g in (45, 135): d.line([x - math.cos(math.radians(g)) * r * 1.2, z - math.sin(math.radians(g)) * r * 1.2, x + math.cos(math.radians(g)) * r * 1.2, z + math.sin(math.radians(g)) * r * 1.2], 0, int(.016 * E))
    texto(A_, p(.98, .5), '07', .3)
    for x, z, s, t, g in ((.98, .72, 'SZ-07 / 0', .034, 0), (-.93, .82, 'SZ-07 / 0', .034, 0), (.36, -.95, '28V', .05, 0), (-.36, -.95, 'O2', .05, 0), (.62, .2, 'R2 40kN', .032, 0), (-.62, .2, 'L2 40kN', .032, 0), (.5, .86, '5.5 BAR', .034, 90), (-.5, .86, '5.5 BAR', .034, 90), (1.35, 1.0, 'III', .06, 0), (-1.35, 1.0, 'III', .06, 0), (.2, -1.75, '+Z', .04, 0), (1.12, .12, 'N 3', .04, 0), (-1.12, .12, 'N 4', .04, 0), (.75, 1.2, 'H-114', .034, 0), (-.75, 1.2, 'H-113', .034, 0)): texto(A_, p(x, z), s, t, g)
    for x in (-1.06, 1.06): q = p(x, .98); d.polygon([(q[0], q[1] - .03 * E), (q[0] - .02 * E, q[1] + .01 * E), (q[0] + .02 * E, q[1] + .01 * E)], 255)
    for z, y, s, t in ((-.9, .56, 'SZ-07', .07), (.1, .56, '28V  5.5 BAR', .034), (-1.5, .5, 'N 1', .036), (2.0, .95, '07', .2), (.9, .6, 'H-120', .036), (-.2, .3, 'III', .05), (.7, .3, 'SZ-07', .05)): texto(S_, ((z + 2.7) * E, (1.6 - y) * E), s, t)
    s = lambda i: np.asarray(i.filter(ImageFilter.GaussianBlur(1)), np.float32) / 255
    return s(A_), s(S_)
ra, rs = rotulos(); rot = np.zeros(n, np.float32); s = (eje == 1) & (N[:, 1] > 0); rot[s] = lee_pl(ra, P[s, 0] + 2.1, Z[s] + 2.7); s = eje == 0; lado = np.sign(N[:, 0]); rot[s] = lee_pl(rs, 4.1 + (-Z[s] - 1.4) if False else np.where(lado[s] < 0, Z[s] + 2.7, 6.8 - (Z[s] + 2.7) * 1.0) , 1.6 - Y[s])
del ra, rs

# ---------------------------------------------------------------- qué pide cada sitio
canto = ss(.015, .2, 1 - C[:, 0]) * ss(.45, .85, C[:, 1]); hueco = np.clip(1 - O[:, 0], 0, 1); hondo = np.clip(1 - O[:, 1], 0, 1)
ataque = np.clip(-N[:, 2], 0, 1) * ss(.3, .7, O[:, 1]); pisa = ss(.55, .8, N[:, 1]) * ss(.75, .45, X) * ss(-.5, -.1, Z) * ss(1.0, .5, Z)
g1, g2, g3, fino = fbm(2.1, 3, 3), fbm(8.5, 11, 4), fbm(34, 5, 3), ruido(120, 9); peina = fbm((44, 44, 2.0), 17, 3); peina2 = fbm((16, 16, .8), 31, 2)
lomo = P[:, 1]; tz = np.clip((Z - .9) / 1.1, 0, 1); boca = np.hypot(X - .26, Y - .424); hollin = np.maximum(ss(1.6, 2.15, Z) * ss(.55, .2, X) * .6, ss(1.2, 1.75, Z) * ss(.34, .2, boca)) * ss(.2, .55, g1 * .5 + peina * .5) * (~ES_COLA) * (~ES_PIL)
c = np.zeros((n, 3), np.float32); r = np.full(n, .5, np.float32); m = np.zeros(n, np.float32); h = np.zeros(n, np.float32)
def capa(k, col, ru, me):
    global c, r, m
    k = np.clip(k, 0, 1).astype(np.float32); col = np.asarray(col, np.float32); c += (col - c) * k[:, None]; r += (ru - r) * k; m += (me - m) * k
def tinte(base, k): return np.asarray(base, np.float32) * k[:, None]
HUESO, ROJO, IMPRIM, OXIDO, OXIDO2 = (.52, .478, .405), (.37, .034, .018), (.12, .118, .115), (.17, .052, .017), (.055, .021, .011)

# 1. metal de cada pieza
var = .78 + .44 * peina; isl = azar(isla, 3)
capa(np.ones(n), tinte((.15, .152, .158), var * (.75 + .6 * isl)), .42 + .25 * (g2 - .5) + .16 * (peina - .5), .92)                        # plancha oscura
motor = ss(.8, 1.0, Z) * ss(.64, .54, X) * (~ES_COLA) * (~ES_PIL); capa((cl == 2) * motor, tinte((.43, .425, .42), var * (.7 + .5 * isl)), .36 + .3 * (g2 - .4), 1)  # motores: metal desnudo
capa(cl == 3, tinte((.4, .39, .375), var * (.7 + .4 * isl)), .34 + .3 * (peina - .3), 1)
capa(cl == 4, tinte((.36, .22, .085), var), .36 + .3 * (g2 - .4), 1); capa((cl == 4) * ss(.5, .66, g2 + hueco * .3), (.07, .05, .026), .7, .3)
capa(cl == 5, tinte((.2, .19, .18), var), .5, .9)
ox5 = (cl == 5) * ss(.34, .52, g2 * .6 + g1 * .4 + hueco * .2 - canto * .35); capa(ox5, mez(np.array(OXIDO, np.float32), np.array(OXIDO2, np.float32), ss(.35, .65, g3)[:, None]), .88, .05)
# 2. pintura: hueso casi todo, rojo viejo en paños, y encima los rótulos
ancha = np.isin(cl, (2, 4, 5)) & (area > .012) & (ES_ALA | (cl == 2) & lista(lambda s: s == 'body')) & (mira > .7) & (Z > -1.6) & (N[:, 1] > -.3) & (motor < .5)
pinta = (((cl == 1) | ancha) & ~ES_PIL).astype(np.float32); acero = ES_PLA & np.isin(cl, (1, 10)); pinta[acero] = 0
ondas = (g1 - .5) * .012; corte = Z - .62 * X + ondas; caja = lambda v, a, b: ss(a - .004, a + .004, v) * ss(b + .004, b - .004, v)
rojo = np.maximum(caja(corte, -.86, -.08) * (X > .42), caja(X + ondas, -1, .19) * (Y > .45) * (Z < 1.35) * (~ES_COLA)); rojo = np.maximum(rojo, lista(lambda s: s.startswith('fin')) * ss(.98, .99, Y)); rojo = np.maximum(rojo, ES_COLA * caja(Z, 2.55, 2.75)); rojo *= ~ES_PLA
rojo = np.maximum(rojo, (cl == 7) & ~ES_PIL); pinta = np.maximum(pinta, (cl == 7) & ~ES_PIL); hilo = caja(corte, -.06, -.035) * (X > .42) * (~ES_PLA)
paso = (P[:, 2] + X) * 11; haz = ((np.floor(paso) % 2) == 0); aviso = ((X > 1.5) & (Z > 1.12) & (Z < 1.24) & ES_ALA) | ((X < .5) & (Z > -.32) & (Z < -.24) & (Y > .7) & ~ES_PIL & False) | (ES_PLA & False)
pin = tinte(HUESO, (.94 + .09 * W['tono'] * chapa + .05 * isl) * (.9 + .2 * g1)); pin *= np.stack([np.ones(n), 1 - .06 * (g2 - .3), 1 - .1 * (g1 - .3)], 1).astype(np.float32)
pin = mez(pin, tinte(ROJO, (.86 + .28 * g1) * (.93 + .14 * W['tono'])), rojo[:, None]); pin = mez(pin, np.array((.035, .034, .034), np.float32), (hilo * .9)[:, None])
pin = np.where(aviso[:, None], np.where(haz[:, None], np.array((.36, .2, .022), np.float32), np.array((.025, .025, .025), np.float32)), pin)
capa(acero, tinte((.105, .125, .155), .86 + .28 * g1), .4 + .16 * (g1 - .5) + .1 * (g2 - .5), .9)  # placas de escudo: acero pavonado, liso
sol = ss(.35, .75, g1 * .6 + peina2 * .4) * ss(.2, .8, N[:, 1]); pin = mez(pin, pin * .72 + np.array((.1, .088, .07), np.float32), (sol * .5 * ~ES_PLA)[:, None])
rt = rot * ss(.3, .42, g2 + .12) * pinta * (~ES_PLA) * (~aviso); pin = mez(pin, np.where(rojo[:, None] > .5, np.array((.4, .36, .28), np.float32), np.array((.04, .036, .034), np.float32)), (rt * .92)[:, None])
limpia = pin.copy(); rusa = .47 + .26 * (g1 - .5) + .36 * (g2 - .5) + rojo * .12 + pisa * .1
# lo que la arranca: cantos, borde de ataque, pisadas, remaches y roces
cerca = np.maximum(np.maximum(canto, W['hue'] * 1.6), np.maximum(W['rem'], hueco * .6)).clip(0, 1)
quita = g2 * .62 + g3 * .3 + canto * .42 + ataque * .1 * (.5 + g1) + pisa * .07 + W['rem'] * .1 + W['cor'] * .1 + W['tor'] * .16 + (g1 - .5) * .16 + (cerca - .45) * .16 + ss(.9, 2, Z) * .04 + rojo * .015
roce = ss(.66, .74, fbm((60, 60, 1.6), 3, 2)) * ss(.5, .62, g1)
salta = ss(.668, .686, quita + roce * .09); borde = ss(.618, .636, quita + roce * .09)
capa(pinta * borde, tinte(IMPRIM, .8 + .4 * g3), .72, .05); capa(pinta * (1 - borde), pin, rusa, .03); capa(pinta * salta, tinte((.34, .325, .3), .7 + .6 * peina), .36 + .2 * g3, .95)
ox = salta * pinta * ss(.42, .56, g1 * .5 + g3 * .5 - canto * .1) * ss(.25, .6, cerca); capa(ox, mez(np.array(OXIDO, np.float32), np.array(OXIDO2, np.float32), g3[:, None]), .88, .08)
h -= .0006 * salta * pinta + .0002 * borde * pinta
# filo pulido en lo que no lleva pintura
capa((1 - pinta) * canto * ss(.3, .6, g2 + .15) * np.isin(cl, (2, 3, 4, 5, 10)) * .85, np.where((cl == 4)[:, None], np.array((.55, .36, .15), np.float32), np.array((.5, .48, .45), np.float32)), .27, 1)
# 3. goma y tela
capa(cl == 6, tinte((.02, .019, .018), .7 + .6 * g2), .78, 0); capa((cl == 6) * canto * .5, (.06, .056, .05), .85, 0)
# 4. relieve de las planchas
h += -.0034 * W['cor'] + .0028 * W['rem'] + .0026 * W['sol'] * (.65 + .7 * ruido(95, 2)) + .0034 * W['tor'] - .009 * reja * lam + (fbm(5.5, 40, 2) - .5) * .007 * chapa * pinta + (g2 - .5) * .0012 + (g3 - .5) * .0007
h += np.where(np.isin(cl, (2, 3)) & ~ES_PIL, (peina - .5) * .0004, 0)
capa(reja * ss(.3, 1, lam) * .93, (.008, .008, .008), .8, .2); capa(W['cor'] * .8, (.014, .012, .011), .82, .1); capa(W['tor'] * .75, (.2, .19, .18), .42, .95)
capa(W['sol'] * .7, tinte((.19, .15, .11), .7 + .6 * g3), .5, .85)
# 5. lo que mancha: óxido que chorrea, grasa en los huecos, churretes hacia la cola, hollín y calor
fuera = (~ES_PIL).astype(np.float32); capa(W['corre'] * ss(.35, .6, g1 + .1) * .62 * (pinta > .5), mez(np.array(OXIDO, np.float32), np.array((.04, .034, .03), np.float32), ss(.4, .6, g2)[:, None]), .74, .05)
capa(ss(.6, .8, peina * .7 + peina2 * .3 + hueco * .12) * (.5 - .14 * pinta) * (1 - pinta) * (1 - acero) * fuera * ss(.15, .6, mira), (.05, .04, .03), .5, .1)
capa(np.clip(W['hue'] * 1.4, 0, 1) * ss(.25, .6, g2) * .62, (.05, .042, .033), .7, .1)
gr = ss(.42, .95, hueco * .75 + hondo * .25 + (g2 - .5) * .5 - .12 * pinta) * fuera; capa(gr * (.88 - .3 * pinta), (.017, .014, .011), .3 + .4 * g3, .1)
capa(hollin * .9, tinte((.012, .011, .0105), .7 + .6 * g3), .85, .05)
k = ss(1.35, 1.72, Z) * ss(.36, .22, boca) * fuera * np.isin(cl, (2, 3, 4)) * ~ES_COLA; q = np.clip((Z - 1.4) / .6 + (g2 - .5) * .5, 0, 1); cal = np.stack([np.interp(q, [0, .34, .45, .56, .8, 1], v) for v in ((.3, .36, .2, .13, .17, .2), (.27, .25, .13, .17, .2, .2), (.22, .12, .19, .24, .24, .2))], 1).astype(np.float32); capa(k * (1 - gr) * .8, cal, .34, 1)
capa(ss(.5, .8, N[:, 1] * .5 + g1 * .5) * hondo * ss(.4, .6, g3) * .25 * fuera, (.2, .16, .115), .92, 0)
# 6. quien pilota: casco hueso con la franja roja y roces, bufanda granate y cuero
raya = np.maximum(caja(P[:, 0], -.03, .03), caja(X, .043, .05)) * (Y > 1.1); ca = ES_PIL & (cl == 1); u = mez(tinte((.47, .42, .34), .85 + .3 * g1), np.array((.21, .024, .013), np.float32), raya[:, None]); roz = ss(.62, .68, g2 * .5 + g3 * .5 + canto * .22)
capa(ca, u, .34 + .25 * g2, .02); capa(ca * roz, (.1, .09, .08), .6, .3); capa(ca * ss(.35, .9, hueco), (.03, .025, .02), .7, 0)
capa(ES_PIL & (cl == 7), tinte((.44, .03, .02), (.7 + .6 * fbm((90, 90, 7), 1, 2)) * (.8 + .4 * g1)), .9, 0); capa(ES_PIL & (cl == 6), tinte((.045, .028, .018), .6 + .8 * g2), .55 + .2 * g3, 0)
h += np.where(ES_PIL & (cl == 7), (ruido((210, 210, 60), 4) - .5) * .0016, 0)
tope = c.max(1); limpia = np.clip(limpia, .004, .52); c *= np.minimum(1, .52 / np.maximum(tope, 1e-6))[:, None] ** (m < .5)[:, None]; c = np.clip(c, .004, .6); r = np.clip(r + (fino - .5) * .06, .16, .95); m = np.clip(m, 0, 1)
v = (pinta > .5) & (N[:, 1] > .2) & ~ES_PLA & ~ES_PIL; print('rojo sobre lo pintado (arriba)', round(float(((rojo > .5) & v).sum() / v.sum()), 3))

# ---------------------------------------------------------------- normales: canto redondeado + relieve
hh = np.zeros((L, L), np.float32); hh[M] = h; II = np.zeros((L, L), np.int32); II[M] = isla
def deriva(ej):
    a, b = np.roll(hh, -1, ej), np.roll(hh, 1, ej); ka, kb = np.roll(II, -1, ej) == II, np.roll(II, 1, ej) == II; d = np.where(ka, a - hh, 0) + np.where(kb, hh - b, 0); return (d / np.maximum(1, ka.astype(np.float32) + kb))[M]
t_, b_ = T / lt[:, None], B / lb[:, None]
rn = RD / (np.linalg.norm(RD, axis=1, keepdims=True) + 1e-9); z_ = np.maximum((rn * N).sum(1), .25); rx, ry = (rn * t_).sum(1) / z_, (rn * b_).sum(1) / z_
def normales(alto):
    hh[M] = alto; nx, ny = rx - np.clip(deriva(1) / (lt / L), -1.6, 1.6), ry - np.clip(deriva(0) / (lb / L), -1.6, 1.6); k = 1 / np.sqrt(nx * nx + ny * ny + 1); return np.stack([nx * k, ny * k, k], 1).astype(np.float32)
NT = normales(h)
aO = np.clip(O[:, 0] * .65 + O[:, 1] * .35, 0, 1) ** .8 * (1 - .6 * W['cor']) * (1 - .65 * reja * lam)

# carrera: en lo pintado y en las placas, zonas grandes con pocas juntas gruesas; lo pequeño se queda en motores, tubos y cabina
z = np.maximum(pinta > .5, acero) * (~ES_PIL) * (1 - .5 * gr) * (1 - hollin * .6); filo = ss(.45, .7, canto + (g2 - .5) * .5) * z
cR = np.where(acero[:, None], tinte((.105, .125, .155), .9 + .2 * g1), np.minimum(limpia * 1.08, .52)); rR = np.where(acero, .42, .44 + .3 * (g1 - .5) + .1 * rojo); mR = np.where(acero, .9, .03)
for q, co, ru, me in ((W['gor'] * .85, (.02, .018, .017), .8, .1), (filo * .8, (.42, .41, .39), .32, .95)): cR = mez(cR, np.array(co, np.float32), q[:, None]); rR = mez(rR, ru, q); mR = mez(mR, me, q)
cR, rR, mR = mez(c, cR, z[:, None]).astype(np.float32), mez(r, rR, z).astype(np.float32), mez(m, mR, z).astype(np.float32); aR = np.clip(O[:, 0] * .65 + O[:, 1] * .35, 0, 1) ** .8 * (1 - .6 * mez(W['cor'], W['gor'], z)); NR = normales(mez(h, -.005 * W['gor'] + (g1 - .5) * .003, z))

if VISTA:
    if len(sys.argv) > 4: c, r, m, aO, NT = cR, rR, mR, aR, NR
    lz = np.array([.35, .75, .55], np.float32); lz /= np.linalg.norm(lz); tn = np.stack([T, B], 1); nn = t_ * NT[:, :1] + b_ * NT[:, 1:2] + N * NT[:, 2:]; nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    S = int(L * .16)
    def vista(a, b, d, li):
        lu = lz if d[1] or d[0] else np.array([.3, .6, .75]); H2 = lu + d; H2 = H2 / np.linalg.norm(H2); df = (nn @ lu).clip(0, 1); sp = (nn @ H2).clip(0, 1) ** (2 / np.maximum(r, .2) ** 3); f0 = mez(np.full((n, 3), .04, np.float32), c, m[:, None]); amb = .35 * (nn @ d).clip(0, 1) * aO
        co = c * (1 - m[:, None]) * (df * 1.5 + amb * 2)[:, None] + f0 * (df * sp * (.5 / np.maximum(r, .2) ** 2) + amb * 1.3 + df * .5)[:, None]
        x, y = ((P @ a - li[0]) * S).astype(int), ((P @ b - li[2]) * S).astype(int); w_, h_ = int((li[1] - li[0]) * S), int((li[3] - li[2]) * S); ok = (x >= 0) & (x < w_) & (y >= 0) & (y < h_) & ((N @ d) > .03); im = np.full((h_, w_, 3), .12, np.float32); o = np.argsort((P @ d)[ok]); im[y[ok][o], x[ok][o]] = co[ok][o]
        return Image.fromarray(((im / (im + .55) * 1.35).clip(0, 1) ** .4545 * 255).astype(np.uint8))
    e = np.eye(3); a = vista(e[0], e[2], e[1], (-2.1, 2.1, -2.65, 2.5)); b = vista(-e[2], -e[1], e[0], (-2.5, 2.7, -1.55, .1)); d = vista(e[0], -e[1], e[2], (-2.1, 2.1, -1.55, .1)); q = Image.new('RGB', (a.width + b.width, a.height)); q.paste(a, (0, 0)); q.paste(b, (a.width, 0)); q.paste(d, (a.width, b.height)); q.save(VISTA); print(q.size); sys.exit()

# ---------------------------------------------------------------- salida: bordes extendidos y los tres tamaños
def llena(im, k):  # extiende cada isla hacia fuera para que los niveles de detalle no traigan el fondo
    im, k = im.copy(), k.copy(); niv = [(im * k[..., None], k.astype(np.float32))]
    while niv[-1][1].shape[0] > 4: a, w = niv[-1]; s = a.shape[0] // 2; niv.append((a.reshape(s, 2, s, 2, -1).sum((1, 3)), w.reshape(s, 2, s, 2).sum((1, 3))))
    a, w = niv[-1]; x = a / np.maximum(w, 1e-6)[..., None]
    for a, w in niv[-2::-1]: x = np.repeat(np.repeat(x, 2, 0), 2, 1); x = np.where(w[..., None] > 0, a / np.maximum(w, 1e-6)[..., None], x)
    return x
def lleva(v): a = np.zeros((L, L, v.shape[1]), np.float32); a[M] = v; return a
srgb = lambda x: np.where(x < .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055)
for s, let in ((L, 4 if L == 4096 else 2), (2048, 2), (1024, 1)):
    if s > L or (s == L and let != (4 if L == 4096 else 2)): continue
    f = L // s; k = M.reshape(s, f, s, f).any((1, 3))
    def baja(v): a = lleva(v).reshape(s, f, s, f, -1).sum((1, 3)); w = M.reshape(s, f, s, f).sum((1, 3)); return llena(a / np.maximum(w, 1)[..., None], k)
    # de lejos el desgaste fino solo ensucia: en carrera la pintura va más limpia que en la foto
    c_, r_, m_, a_, n_ = (c, r, m, aO, NT) if s == 4096 else (cR, rR, mR, aR, NR)
    cc = srgb(baja(c_)); nn = baja(n_); ln = np.linalg.norm(nn, axis=2, keepdims=True); mm = baja(np.stack([a_, r_, m_], 1)); mm[..., 1:2] = np.sqrt(mm[..., 1:2] ** 2 + .35 * (1 - ln.clip(0, 1))); nn = nn / (ln + 1e-6)
    for suf, a in (('c', cc), ('n', nn * .5 + .5), ('m', mm)):
        Image.fromarray((a.clip(0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(R, 'arte', 'tex', f'nave{let}_{suf}.jpg'), quality=95, subsampling=0)
    print('atlas', s)
