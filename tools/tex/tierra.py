"""La Tierra vista desde la luna, sin luz puesta (la pone el sombreador). Hecha a ruido sobre un contorno de costas a mano; no usa ninguna foto.
Salen dos imágenes del disco: public/fx/tierra.webp (color con las nubes) y public/fx/tierra_n.webp (rojo, luces de ciudad; verde, agua a la vista; azul, nubes).
Uso: uv run --with numpy --with pillow python tools/tex/tierra.py [lado]"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
N = int(sys.argv[1]) if len(sys.argv) > 1 else 2048
LAT0, LON0 = 16., 27.                              # centro del disco: África y Arabia de frente, Europa arriba
AQUI = os.path.dirname(os.path.abspath(__file__)); SALE = os.path.join(AQUI, '..', '..', 'public', 'fx')

# --- contornos [lon, lat]
AFRICA = [(-6,35.8),(-2,35.1),(3,36.8),(10,37.3),(11,34),(15,32.3),(20,30.8),(23,32.7),(29,31),(32.3,31.3),(34,28),(35.5,24),(37.3,20.8),(38.5,18),(40.5,15),(43.2,12),(43.5,11.3),(47,11.2),(51.2,11.9),(50.5,9),(48,4.5),(44,1),(41,-2.2),(39.2,-5),(39.5,-9),(40.6,-13),(40.5,-15.8),(36.5,-18.5),(35,-20.5),(35.5,-23.8),(32.8,-26),(32.5,-28.5),(30,-31.5),(26,-33.9),(20,-34.8),(18.3,-34),(17.8,-31),(15.2,-27),(14.3,-22),(11.8,-17.5),(13.4,-12.5),(12.2,-6),(9.2,-2),(9.4,1.5),(9.6,4),(7,4.4),(4.5,6.3),(1,6),(-4,5.2),(-7.7,4.4),(-11,6.8),(-13.3,9),(-15,11),(-16.8,13),(-17.4,14.7),(-16.3,18),(-17,21),(-14.8,25),(-12.9,27.8),(-9.8,30),(-9.2,32.5)]
EURASIA = [(-9,38.7),(-9,43),(-1.8,43.4),(-1.2,46),(-4.6,48.4),(1.6,50.2),(4,51.8),(8.3,53.8),(8.2,57),(10.6,57.6),(11,54.3),(14,54),(18.5,54.7),(21,56.5),(24,57.5),(24,59.3),(30,59.9),(23,60),(21.4,61.5),(25,65),(22,65.8),(17.3,62),(18.6,60),(16.5,57),(14.2,55.5),(12.8,55.8),(11,59),(7,58),(5,60),(6,62.8),(12,66),(15,68.6),(21,70.2),(28,71),(33,69.4),(41,67),(40,64.6),(37,64),(44,66.2),(46,68.2),(54,68.4),(60,69),(68,69),(70,73),(80,73.5),(90,75.5),(104,77.7),(115,74),(130,71.5),(150,72),(170,70),(180,68.5),(180,64),(163,58),(156,51.5),(156,58),(142,59),(136,54.5),(141,50),(132,43),(128,40),(129.4,36),(126.4,34.6),(125,39.5),(121,40.5),(118,38.8),(122.4,37),(119.5,35),(121.8,31.5),(120,26),(114,22.4),(108.3,21.5),(106,18.5),(109.2,13),(107,10.3),(105,8.7),(104.6,10.4),(100.6,13.4),(100,9),(103.4,4.5),(104.2,1.4),(101.3,2.8),(98.4,8),(98.6,12),(97.4,16.6),(94.3,16),(92.2,21),(89,21.8),(86.8,20.8),(82.4,16.7),(80.2,15),(79.8,10.4),(77.6,8.1),(76,10.8),(73.4,16.5),(72.7,21),(70.3,20.9),(69,22.3),(67,24.8),(61.8,25.1),(57.2,25.7),(56.3,27.1),(51.5,27.8),(50,30.2),(48,30),(48.4,28.2),(50.2,26.5),(51,24.6),(54.2,24.2),(56.3,26.2),(56.7,24.1),(59.8,22.5),(57.7,19),(55.2,17.3),(52,15.6),(48,14),(45,12.8),(43.3,12.8),(42.8,16.4),(39.1,21.4),(37,25),(35,28),(34.4,29.5),(34.3,31.3),(36,35),(36,36.8),(30.6,36.8),(27.4,36.8),(26.3,39.2),(29,41.1),(35,42),(41.5,41.4),(37.5,44.8),(39,47.2),(35,46.3),(33.4,44.6),(32.6,46),(30.6,46),(28,43.5),(28.6,41.3),(26,40.8),(23,40.4),(24,37.7),(22.5,36.5),(21.2,37.8),(19.4,41.8),(15,44.5),(13.4,45.6),(12.4,44.4),(14,42.5),(18.4,40.2),(16.8,39.6),(16.1,38),(15.6,40),(12.3,41.7),(10.3,43.7),(8,43.9),(4,43.4),(3.2,42),(-.2,39.6),(-.6,37.8),(-2.2,36.8),(-5.6,36.1)]
SUELTAS = [
 [(49.3,-12),(50.4,-15.7),(47.8,-23.5),(45.2,-25.5),(43.4,-22.5),(44.3,-17)], [(80,9.7),(81.8,7.5),(80.6,6),(79.8,7.7)], [(-5.5,50.2),(1.3,51.2),(.3,53),(-3,56),(-2,57.6),(-5,58.6),(-5,55),(-3,53.5),(-5,52)],
 [(-10,52),(-6,52.2),(-6,55),(-10,54)], [(-22,64),(-14,65),(-16,66.4),(-23,66)], [(8.3,39),(9.7,39.2),(9.6,41.2),(8.3,41)], [(12.5,37.9),(15.5,38.1),(15.1,36.7)], [(23.6,35.4),(26.2,35.2),(25,34.9)], [(32.4,35),(34.4,35.5),(33.6,34.6)],
 [(-55,60),(-43,60),(-22,70),(-18,77),(-30,83),(-60,82),(-70,77),(-54,69)], [(-35,-6),(-39,-14),(-41,-22),(-48,-27),(-54,-34),(-62,-39),(-68,-52),(-74,-48),(-71,-20),(-81,-5),(-77,4),(-72,12),(-60,9),(-50,0),(-40,-3)],
 [(95.4,5.5),(104,-2),(105.7,-6),(102,-4),(98,2)], [(109,1),(117,7),(118,0),(114,-4),(110,-2)], [(114,-22),(114,-34),(124,-33),(135,-35),(150,-37),(153,-27),(142,-11),(131,-12),(122,-18)]]
AGUAS = [[(47,45),(51,46.8),(53,45),(51,43),(53,40),(54,37.2),(50.5,37.3),(49,40),(47.5,43)], [(31.8,-.5),(34,.2),(33.8,-2.5),(32,-2.4)], [(29.3,-3.5),(30.6,-8.4),(30.2,-4)], [(34.2,-10),(35,-14),(34.2,-13)]]
W, H = 4096, 2048; im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im); q = lambda P: [((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y in P]
for P in [AFRICA, EURASIA, *SUELTAS]: d.polygon(q(P), fill=255)
for P in AGUAS: d.polygon(q(P), fill=0)
d.rectangle((0, (90 + 71) / 180 * H, W, H), fill=255)
costa = np.asarray(im.filter(ImageFilter.GaussianBlur(5)), np.float32) / 255; ancha = np.asarray(im.filter(ImageFilter.GaussianBlur(46)), np.float32) / 255
def lee(T, lon, lat):
    u = (lon / 360 + .5) % 1 * W - .5; v = np.clip((.5 - lat / 180) * H - .5, 0, H - 1.01); a, b = np.floor(u).astype(int), np.floor(v).astype(int); f, g = u - a, v - b; a2 = (a + 1) % W; a = a % W
    return (T[b, a] * (1 - f) + T[b, a2] * f) * (1 - g) + (T[b + 1, a] * (1 - f) + T[b + 1, a2] * f) * g

# --- ruido de gradiente en tres dimensiones
R = np.random.default_rng(7); TAB = R.permutation(256).astype(np.int32); TAB = np.concatenate([TAB, TAB, TAB]); G = R.normal(size=(256, 3)).astype(np.float32); G /= np.linalg.norm(G, axis=1)[:, None]
def ruido(P):
    I = np.floor(P).astype(np.int32); F = (P - I).astype(np.float32); I &= 255; w = F * F * F * (F * (F * 6 - 15) + 10); s = 0
    for k in range(8):
        o = np.array([k & 1, k >> 1 & 1, k >> 2]); h = TAB[TAB[TAB[I[..., 0] + o[0]] + I[..., 1] + o[1]] + I[..., 2] + o[2]]; g = G[h]; D = F - o
        s = s + (g * D).sum(-1) * np.prod(np.where(o, w, 1 - w), axis=-1)
    return s * 1.5
def fbm(P, n, lac=2.07, gan=.52):
    s, a = 0, 1.
    for i in range(n): s = s + a * ruido(P + i * 17.3); P = P * lac; a *= gan
    return s
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); mz = lambda a, b, t: a + (b - a) * t[..., None]; C = lambda *c: np.array(c, np.float32) / 255

# --- cada punto del disco, en la esfera
y, x = np.mgrid[0:N, 0:N].astype(np.float32); x = (x + .5) / N * 2 - 1; y = 1 - (y + .5) / N * 2; r = np.sqrt(x * x + y * y); k = np.minimum(1, .9995 / np.maximum(r, 1e-6)); x, y = x * k, y * k; z = np.sqrt(np.maximum(0, 1 - x * x - y * y))
la, lo = np.radians(LAT0), np.radians(LON0); Y = y * np.cos(la) + z * np.sin(la); Z = z * np.cos(la) - y * np.sin(la); P = np.stack([x * np.cos(lo) + Z * np.sin(lo), Y, Z * np.cos(lo) - x * np.sin(lo)], -1)
def ll(P): return np.degrees(np.arctan2(P[..., 0], P[..., 2])), np.degrees(np.arcsin(np.clip(P[..., 1], -1, 1)))
lon, lat = ll(P)
j1, j2, j3 = fbm(P * 9, 6), fbm(P * 9 + 40, 6), fbm(P * 26 + 9, 5)
tierra = sm(.42, .58, lee(costa, lon + j1 * 1.1, lat + j2 * 1.1)); dentro = lee(ancha, lon, lat)

# --- color del suelo por latitud y humedad
n1, n2 = fbm(P * 5 + 3, 6), fbm(P * 22 + 5, 5); la2 = lat + n1 * 5
arido = sm(12.5, 18, la2) * sm(37 + 0 * lon, 30, la2) * sm(74, 64, lon + n1 * 6); arido = np.maximum(arido, sm(36, 44, lon) * sm(4, 11, la2) * sm(56, 50, lon) * .8); arido = np.maximum(arido, sm(-15, -21, la2) * sm(25, 17, lon + n1 * 6) * sm(8, 12, lon) * .95); arido = np.maximum(arido, sm(52, 60, lon) * sm(47, 40, la2) * sm(24, 30, la2) * sm(112, 96, lon) * .8); arido = np.maximum(arido, sm(112, 120, lon) * sm(-17, -22, la2) * .9)
selva = np.exp(-((la2 - 0) / 6.5) ** 2) * sm(33, 27, lon + n1 * 5); selva = np.maximum(selva, sm(90, 97, lon) * sm(26, 18, abs(la2)))
suelo = mz(np.broadcast_to(C(126, 112, 66), P.shape), C(74, 84, 44), sm(-.5, .6, n2 + n1 * .4)); suelo = mz(suelo, C(28, 58, 28), selva * (.88 + .1 * n2))
arena = mz(np.broadcast_to(C(214, 166, 108), P.shape), C(172, 116, 70), sm(-.2, .75, n1 + n2 * .5)); arena = mz(arena, C(120, 88, 62), sm(.35, .9, fbm(P * 13 + 70, 5) + n2 * .3) * .7); suelo = mz(suelo, arena, np.clip(arido, 0, 1))
suelo = mz(suelo, C(76, 92, 52), sm(37, 46, la2) * sm(44, 30, lon) * .85); suelo = mz(suelo, C(58, 72, 50), sm(50, 58, la2)); suelo = mz(suelo, C(150, 146, 128), sm(63, 72, la2) * .7)
suelo = mz(suelo, C(112, 92, 72), sm(27, 30, la2) * sm(40, 34, la2) * sm(72, 78, lon) * .8); suelo = suelo * (1 + .22 * n2 + .12 * j3)[..., None]
for a, b, w in ((31.2, 27, .8), (32.6, 19, .6)): suelo = mz(suelo, C(40, 72, 34), np.exp(-((lon - a - j1 * 2.2) / w) ** 2) * sm(6, 2, abs(lat - b)) * .85)   # el Nilo
nieve = np.maximum(sm(72, 78, abs(lat) + n1 * 4) * (lat < 0), np.maximum(sm(76, 82, lat + n1 * 5), sm(60, 63, lat) * sm(-16, -22, lon) * sm(-74, -68, lon)))
nieve = np.maximum(nieve, sm(27, 28.5, la2) * sm(37, 34, la2) * sm(74, 79, lon) * sm(102, 95, lon) * sm(.1, .5, fbm(P * 30, 5)) * .9); nieve = np.maximum(nieve, sm(1.4, .3, np.hypot((lon - 9.5) / 3.2, (lat - 46.3) / .9)) * sm(-.1, .3, j3) * .8)
suelo = mz(suelo, C(236, 242, 248), np.clip(nieve, 0, 1))
bajo = sm(.0, .5, lee(costa, lon + j1 * 1.1, lat + j2 * 1.1)) * .6 + np.clip(dentro, 0, .5) * .5
mar = mz(np.broadcast_to(C(6, 20, 52), P.shape), C(12, 44, 84), np.clip(bajo + n1 * .18 + .15, 0, 1)); mar = mz(mar, C(28, 104, 122), sm(.35, .8, bajo) * sm(38, 26, abs(lat)) * .7)
color = mz(mar, suelo, tierra)

# --- nubes: bandas por latitud y borrascas que enroscan el ruido
Q = P.copy()
def gira(Q, lon, lat, r, a):
    lo, la = np.radians(lon), np.radians(lat); c = np.array([np.cos(la) * np.sin(lo), np.sin(la), np.cos(la) * np.cos(lo)], np.float32); D = np.linalg.norm(Q - c, axis=-1); t = a * np.exp(-(D / r) ** 1.35); s, co = np.sin(t)[..., None], np.cos(t)[..., None]; return Q * co + np.cross(c, Q) * s + c * (Q @ c)[..., None] * (1 - co)
BOR = [(-28, 47, .26, 5), (12, 58, .2, 4.4), (48, 56, .24, 4.6), (84, 52, .24, 4.4), (-20, -44, .27, -5), (22, -50, .24, -5), (58, -46, .27, -5), (92, -42, .24, -4.6), (66, -16, .13, -7.5), (88, 14, .12, 7), (-42, 16, .12, 6.5), (-8, 30, .2, -2), (35, -62, .2, -4)]
for b in BOR: Q = gira(Q, *b)
S = Q * np.array([1, 1.7, 1], np.float32); w1 = fbm(S * 2.1 + 11, 5); w2 = fbm(S * 2.1 + 31, 5); S = S + np.stack([w1, w2 * .5, w2], -1) * .2
gor = fbm(S * 3.4, 9, gan=.56); fin = fbm(P * 24 + 90, 6, gan=.62); hil = fbm(Q * np.array([5, 17, 5], np.float32) + 60, 7)
banda = .34 * np.exp(-((lat - 3 - n1 * 5) / 7) ** 2) + .46 * sm(33, 50, abs(lat)) - .5 * np.exp(-((abs(lat + 0) - 22) / 9) ** 2) - .5 * np.clip(arido, 0, 1) * tierra + .1 * selva
for lo_, la_, r_, a_ in BOR[:-2]:
    c = np.array([np.cos(np.radians(la_)) * np.sin(np.radians(lo_)), np.sin(np.radians(la_)), np.cos(np.radians(la_)) * np.cos(np.radians(lo_))]); D = np.linalg.norm(P - c, axis=-1); banda = banda + .42 * np.exp(-(D / (r_ * .8)) ** 2) * (1 - (np.exp(-(D / .012) ** 2) * 1.6 if abs(a_) > 6 else 0))
nu = sm(.02, .85, gor * .95 + fin * .28 + banda - .02) ; velo = sm(.15, 1., hil + banda * .8 + gor * .4) * .34; pop = sm(.2, .6, fbm(P * 60, 4) + .2 * n1 - .15) * sm(36, 20, abs(lat)) * .16 * (1 - .8 * np.clip(arido, 0, 1)); nub = 1 - (1 - nu) * (1 - velo) * (1 - pop)
blanco = np.clip(.80 + .26 * sm(.2, 1, nu) + .12 * fin + .08 * gor, .55, 1.0)[..., None] * C(250, 252, 255); som = np.roll(nu, (3 * N // 2048, -5 * N // 2048), (0, 1))   # las nubes tapan la luz a un lado
color = color * (1 - .4 * som * (1 - nu))[..., None]; color = color * (1 - nub[..., None]) + blanco * nub[..., None]

# --- ciudades de noche
cel = sm(.42, 1.1, fbm(P * 70 + 5, 4) + fbm(P * 11 + 8, 4) * .8); pob = np.maximum.reduce([sm(35, 42, lat) * sm(62, 53, lat) * sm(-12, -6, lon) * sm(60, 30, lon), sm(6, 12, lat) * sm(34, 28, lat) * sm(66, 72, lon) * sm(92, 86, lon), .45 * sm(1, 0, abs(lat - 6.5) / 5) * sm(-10, -5, lon) * sm(14, 9, lon), .5 * sm(-24, -28, lat) * sm(22, 27, lon), .5 * sm(22, 26, lat) * sm(45, 50, lon) * sm(58, 54, lon) * sm(32, 28, lat), .22 * np.ones_like(lat)])
nilo = np.exp(-((lon - 31.3 - j1 * .8) / .5) ** 2) * sm(24, 25, lat) * sm(31.6, 31, lat); luces = np.clip((cel * pob * 1.3 + nilo) * tierra * (1 - .85 * nub) * (1 - nieve), 0, 1)
a = np.clip(color, 0, 1); b = np.stack([luces, (1 - tierra) * (1 - nub), nub], -1)
os.makedirs(SALE, exist_ok=True)
Image.fromarray((a * 255 + .5).astype(np.uint8)).save(os.path.join(SALE, 'tierra.webp'), 'WEBP', quality=84, method=6)
Image.fromarray((np.clip(b, 0, 1) * 255 + .5).astype(np.uint8)).resize((N // 2, N // 2), Image.LANCZOS).save(os.path.join(SALE, 'tierra_n.webp'), 'WEBP', quality=80, method=6)
