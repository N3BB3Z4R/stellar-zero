"""Mundo 5, Forja estelar: losa de hierro fundido abrazada por yugos y colgada de cadenas (módulos de `src/render/arquitectura.ts`).
x hacia fuera (o a la derecha), y hacia delante, z arriba; z = 0 es la cara que se pisa. Nada sube de 0,4 m junto a la calzada.
El naranja vivo va solo por debajo, en el muro y en lo alto del túnel: el borde se marca en cian, que lo naranja es peligro."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

L = 12.0

def seccion(b, pts, sec, slot, **kw):
    """`sec` [(a lo largo de y, hacia fuera)] siguiendo una línea del plano x-z"""
    P = [Vector((x, 0, z)) for x, z in pts]; n = len(P); fil = []
    for i in range(n):
        t = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); s = Vector((t.z, 0, -t.x))
        fil.append([P[i] + Vector((0, u, 0)) + s * w for u, w in sec])
    return b.loft(fil, slot, **kw)

def eslabon(b, c, t, lado, paso, r, ancho, slot='steel', tint=.5, sides=3, n=4):
    """eslabón de contrete: dos rectas y dos medias vueltas en el plano (t, lado)"""
    c, t = Vector(c), Vector(t).normalized(); lado = Vector(lado); lado = (lado - t * lado.dot(t)).normalized(); R = ancho / 2 - r; m = (paso + 2 * r) / 2 - R; pts = []
    for s in (1, -1):
        for i in range(n):
            a = -pi / 2 + pi * i / (n - 1); pts.append(c + t * s * (m + R * cos(a)) + lado * s * R * sin(a))
    b.tube(pts, r, slot, sides=sides, closed=True, angle=80, tint=tint)

def cadena(b, pts, n, r, ancho, slot='steel', sides=3, k=4):
    """`n` eslabones repartidos por una línea, cada uno girado un cuarto respecto al anterior"""
    P = [Vector(p) for p in pts]; D = [0]
    for i in range(1, len(P)): D.append(D[-1] + (P[i] - P[i - 1]).length)
    def en(d):
        d = max(0, min(D[-1], d))
        for i in range(1, len(P)):
            if d <= D[i] + 1e-6: return P[i - 1].lerp(P[i], (d - D[i - 1]) / max(1e-6, D[i] - D[i - 1]))
        return P[-1]
    p = D[-1] / n
    for i in range(n):
        a, c = en(i * p), en((i + 1) * p); t = c - a; h = Vector((0, 0, 1)) if abs(t.normalized().z) < .8 else Vector((1, 0, 0)); q = t.cross(h).normalized()
        eslabon(b, (a + c) / 2, t, q if i % 2 else q.cross(t), p, r, ancho, slot, .35 + .3 * ((i * 7) % 5) / 5, sides, k)

def roblon(b, p, r, eje=(0, 0, 1), slot='steel', segs=5):
    q = Matrix.Translation(Vector(p)) @ Vector(eje).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    b.lathe([(r, -r * .1), (r * .72, r * .62), (0, r * .8)], slot, segs, mat=q, angle=70, tint=.6)

def chorreton(b, pts, r, slot='basalt', brasa=0):
    """colada que se quedó a medio caer: cuello y gota"""
    n = len(pts); rad = [r * (1.25 - .55 * i / (n - 1)) for i in range(n)]; rad[-2] = r * .95; rad[-1] = r * .3
    b.tube(pts, rad, slot, sides=6, angle=80, tint=.3)
    if brasa:
        b.tube([Vector(pts[-2]).lerp(Vector(pts[-1]), .45), Vector(pts[-1]) + Vector((0, 0, -r * .35))], [r * .72, r * .28], 'glow2', sides=6, angle=80, tint=.2)

# --- borde: canto de fundición con la cadena maestra corriendo por fuera ------------------------------
def labio(b, rota):
    sec = [(-.02, -.12), (.04, .10), (.20, .20), (.27, .30), (.52, .30), (.62, .18), (.62, -.55), (.86, -.78), (.86, -1.15), (.62, -1.38), (-.02, -1.38)]
    b.loft([[Vector((x, y, z)) for x, z in sec] for y in (0, 3, 6, 9, L)], 'metal_plate', angle=25, tint=.35)
    b.add([(.035, 0, .125), (.20, 0, .235), (.20, L, .235), (.035, L, .125), (.035, 0, .0), (.20, 0, .1), (.20, L, .1), (.035, L, .0)], [(0, 1, 2, 3), (0, 3, 7, 4), (1, 5, 6, 2), (0, 4, 5, 1), (3, 2, 6, 7)], 'glow', angle=20, tint=.7)
    for i in range(12):
        roblon(b, (.40, i + .5, .29), .135)
    for i in range(8):
        roblon(b, (.86, .75 + i * 1.5, -.96), .16, (1, 0, 0))
    for y in (0, 6):                                                # uñas que muerden la cadena
        for s in ((y + .02, y + .42), (y + 5.58, y + 5.98)):
            m = (s[0] + s[1]) / 2; b.prism([(.45, -.30), (.62, .30), (1.0, .36), (1.52, .33), (1.66, .10), (1.62, -.55), (1.35, -.74), (.55, -.95)], .40, 'rust', mat=M((0, m, 0)), angle=25, tint=.5)
    if not rota:
        cadena(b, [(1.12, 0, -.10), (1.12, L, -.10)], 10, .135, .92)
    else:                                                          # aquí cedió: la cadena cuelga en panza y la colada se derramó por el canto
        cadena(b, [(1.12, 0, -.10), (1.12, 6, -.10)], 5, .135, .92)
        cadena(b, [(1.12, 6.2, -.15), (1.2, 7.4, -1.1), (1.24, 9, -1.65), (1.2, 10.6, -1.1), (1.12, 11.8, -.15)], 6, .135, .92)
        for y, l, r in ((7.6, 1.5, .24), (8.25, 2.5, .30), (8.9, 1.0, .20), (9.7, 1.9, .27)):
            chorreton(b, [(.45, y, .20), (.72, y, .16), (.92, y + .04, -.5), (.95, y + .06, -.8 - l * .5), (.95, y + .05, -.8 - l)], r)

def labio_a(b): labio(b, False)
def labio_b(b): labio(b, True)

# --- yugos ------------------------------------------------------------------------------------------
def costilla(b, grande):
    if grande:
        pts = [(0, -4.55), (3.6, -4.55), (6.6, -4.35), (8.0, -3.75), (8.75, -2.7), (9.0, -1.5), (9.05, -.30)]
        # dos almas con la junta al rojo entre medias
        seccion(b, pts, [(-.95, -.45), (-.95, .55), (-.32, .75), (-.26, .12), (.26, .12), (.32, .75), (.95, .55), (.95, -.45)], 'metal_plate', angle=25, tint=.45)
        seccion(b, [(.1, -4.55), (3.6, -4.55), (6.6, -4.35), (8.0, -3.75), (8.75, -2.7), (8.95, -1.9)], [(-.25, .10), (-.25, .26), (.25, .26), (.25, .10)], 'glow2', angle=25, tint=.5)
        for x, z in ((1.6, -5.2), (4.4, -5.17)):
            for y in (-.63, .63): roblon(b, (x, y, z), .2, (0, 0, -1))
        for z in (-2.2, -1.2):
            for y in (-.63, .63): roblon(b, (9.62, y, z), .2, (1, 0, 0))
        # oreja, grillete y la cadena que lo abraza por debajo
        b.prism([(8.7, .0), (8.9, .34), (10.6, .34), (11.5, .02), (11.6, -.7), (10.9, -1.3), (9.3, -1.6)], .62, 'rust', mat=M((0, 0, 0)), bevel=.07, angle=25, tint=.55)
        b.cyl(.34, 1.05, (10.75, 0, -.48), 'steel', rot=(90, 0, 0), segs=10, bevel=.05, tint=.8)
        cadena(b, [(10.8, 0, -.9), (10.5, 0, -2.6), (9.6, 0, -4.6), (7.6, 0, -6.3), (4.6, 0, -7.4), (0, 0, -7.9)], 9, .19, 1.15, 'steel', k=4)
        b.box((1.3, .8, .8), (.4, 0, -7.9), 'rust', bevel=.08, tint=.4)
    else:
        seccion(b, [(0, -4.4), (6.4, -4.2), (7.9, -3.6), (8.55, -2.4), (8.7, -.35)], [(-.5, -.3), (-.5, .35), (-.17, .45), (-.14, .05), (.14, .05), (.17, .45), (.5, .35), (.5, -.3)], 'metal_plate', angle=25, tint=.35)
        seccion(b, [(.1, -4.4), (6.4, -4.2), (7.9, -3.6), (8.5, -2.5)], [(-.13, .04), (-.13, .17), (.13, .17), (.13, .04)], 'glow2', angle=25, tint=.4)

def costilla_g(b): costilla(b, True)
def costilla_p(b): costilla(b, False)

# --- extremos ---------------------------------------------------------------------------------------
def rotura(b):
    """por aquí se partió la colada: canto mellado y chorretones que se enfriaron cayendo, con la punta aún viva"""
    rng = random.Random(9); x = -4.0
    b.box((8, .7, 1.5), (0, -.30, -.95), 'metal_plate', bevel=0, tint=.3)
    while x < 3.95:
        w = min(rng.uniform(1.0, 2.1), 4 - x); l = rng.uniform(.2, .95); g = rng.uniform(.5, 1.0); k = rng.uniform(.3, .7)
        b.add([(x, -.4, -.12), (x + w, -.4, -.12), (x + w, .05, -.12), (x + w * k, l, -.16), (x, .05, -.12), (x + .05, -.4, -.12 - g), (x + w - .05, -.4, -.12 - g), (x + w - .1, 0, -.12 - g), (x + w * k, l * .6, -.10 - g * .8), (x + .1, 0, -.12 - g)],
              [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 5, 6, 1), (1, 6, 7, 2), (2, 7, 8, 3), (3, 8, 9, 4), (4, 9, 5, 0)], 'metal_plate', bevel=.05, angle=25, tint=rng.uniform(.2, .8)); x += w
    for i in range(11):
        x = -3.6 + i * .72 + rng.uniform(-.2, .2); l = rng.uniform(.6, 3.2) * (1.25 if i % 3 == 1 else .8); r = rng.uniform(.16, .30); a = rng.uniform(.25, .6)
        chorreton(b, [(x, -.1, -.35), (x, a * .8, -.42), (x + .04, a, -.95), (x + .02, a * 1.02, -.95 - l * .55), (x, a, -.95 - l)], r, brasa=i % 3 == 1)
    for x in (-2.7, 2.3):
        cadena(b, [(x, .55, -.7), (x + .05, .62, -4.4)], 4, .12, .72)

def boca(b):
    """frente de lingote de cara a quien viene (-y): labio de acero claro y franja cian de lado a lado; debajo, toberas al rojo entre machones"""
    b.box((8, .9, .34), (0, .12, -.19), 'steel', bevel=.05, tint=.9)
    b.box((8, .14, .30), (0, -.32, -.24), 'glow', bevel=0, tint=1)
    b.box((8, .5, .20), (0, -.12, -.49), 'steel', bevel=.03, tint=.7)
    b.prism([(-.02, -.55), (-.55, -.62), (-.55, -1.5), (-.1, -2.9), (1.4, -3.9), (1.6, -.55)], 8, 'metal_plate', mat=Matrix.Rotation(radians(90), 4, 'Z'), angle=25, tint=.3)
    for x in (-4, -1.34, 1.34, 4):
        w = .5 if abs(x) > 3 else .62; q = x * (.94 if abs(x) > 3 else 1)
        b.loft([[Vector((q + u * w / 2, y + v, z)) for u, v in ((-1, .3), (-1, -.12), (-.6, -.30), (.6, -.30), (1, -.12), (1, .3))] for y, z in ((-.50, -.60), (-.58, -1.5), (-.15, -2.95), (1.2, -4.1))], 'rust', angle=30, tint=.5)
        for z, y in ((-.95, -.84), (-1.4, -.88)): roblon(b, (q, y, z), .15, (0, -1, 0))
    for x in (-2.62, 0, 2.62):
        b.cyl(.52, .34, (x, -.60, -1.12), 'steel', rot=(90, 0, 0), segs=12, bevel=.05, tint=.4)
        b.cyl(.32, .10, (x, -.78, -1.12), 'glow2', rot=(90, 0, 0), segs=10, bevel=0, tint=.2)
        chorreton(b, [(x, -.75, -1.35), (x, -.72, -1.9), (x + .04, -.45, -2.5), (x, -.35, -3.1)], .17)

# --- obstáculo --------------------------------------------------------------------------------------
def muro(b):
    """tapa de crisol de 6 × 5 × 4,5 clavada de canto: nervios de fundición, rendijas al rojo y el asa; la franja de aviso va por el cerco"""
    b.box((5.96, 4.2, 4.2), (0, 2.85, 2.1), 'metal_plate', bevel=.25, max_edge=2.6, tint=.3)
    for x in (-2.72, 2.72):
        b.box((.56, .8, 4.5), (x, .42, 2.25), 'rust', bevel=.08, tint=.45)
        for z in (.5, 1.5, 2.5, 3.5): roblon(b, (x, .0, z), .16, (0, -1, 0))
    ex, N = .72, 16; P = lambda a, r, y: Vector((sin(a) * r * ex, y, .1 + max(0, cos(a)) * r))
    b.loft([[P(a, 4.26, .7), P(a, 4.26, -.27), P(a, 2.80, -.27), P(a, 2.68, .1), P(a, 2.68, .7)] for a in (radians(-90 + 180 * i / N) for i in range(N + 1))], 'steel', angle=35, tint=.5)
    fil = []                                                        # tapa abombada
    for j in range(5):
        t = j / 4; fil.append([P(radians(-90 + 180 * i / 18), .3 + 2.42 * t, .32 - .62 * (1 - t * t)) for i in range(19)])
    b.loft(fil, 'metal_plate', angle=30, tint=.2, cap=False)
    b.add([P(radians(-90 + 180 * i / 18), .3, -.30) for i in range(19)], [tuple(range(19))], 'metal_plate', tint=.2)
    for i, a in enumerate((-72, -36, 0, 36, 72)):                   # nervios y, entre ellos, las rendijas
        a = radians(a); b.loft([[P(a, r, y) + Vector((cos(a) * u, v, -sin(a) * u)) for u, v in ((-.13, .1), (-.10, -.20), (.10, -.20), (.13, .1))] for r, y in ((.35, -.32), (1.2, -.24), (2.0, -.02), (2.72, .26))], 'rust', angle=30, tint=.5)
    for a in (-54, -18, 18, 54):
        a = radians(a); b.loft([[P(a, r, y) + Vector((cos(a) * u * w, v, -sin(a) * u * w)) for u, v in ((-1, .06), (-1, -.05), (1, -.05), (1, .06))] for r, y, w in ((1.05, -.26, .07), (1.7, -.11, .17), (2.45, .16, .24))], 'glow2', angle=30, tint=.5)
    b.tube([(-.55, -.30, .95), (-.5, -.70, 1.0), (.5, -.70, 1.0), (.55, -.30, .95)], .11, 'steel', sides=6, angle=70, tint=.8)
    for sg in (-1, 1):
        cadena(b, [(sg * 2.2, .1, 4.25), (sg * 2.35, 2.4, 4.45), (sg * 2.3, 4.7, 4.3)], 4, .10, .6)
        chorreton(b, [(sg * 1.55, .5, 4.2), (sg * 1.6, -.02, 4.22), (sg * 1.62, -.12, 3.8), (sg * 1.6, -.10, 3.4)], .16)

# --- túnel: por dentro de un horno --------------------------------------------------------------------
def pared_t(b):
    b.box((.5, 5, 5.7), (.85, 2.5, 2.85), 'basalt', bevel=0, max_edge=2.2, tint=.3)
    for j, z in enumerate((.35, 1.25, 2.15, 3.05)):                 # sillares refractarios al tresbolillo
        for i in range(2):
            b.box((.30, 2.1, .78), (.52 + .05 * ((i + j) % 2), (1.55 if j % 2 else 2.0) + i * 2.25, z + .25), 'rust' if (i * 2 + j) % 3 == 0 else 'basalt', bevel=.05, tint=.25 + .13 * ((i * 3 + j) % 4))
    seccion(b, [(.42, -.1), (.30, 1.4), (.22, 3.1), (-.02, 4.15), (-.45, 4.75), (-1.1, 5.1)], [(-.42, .55), (-.42, -.05), (-.20, -.22), (.20, -.22), (.42, -.05), (.42, .55)], 'metal_plate', angle=30, tint=.55)
    for z, x in ((.7, .10), (1.9, .02), (3.0, -.04)): roblon(b, (x, 0, z), .14, (-1, 0, 0))
    b.box((.12, 4.0, .12), (.33, 2.75, .30), 'glow', bevel=0, tint=.6)
    b.box((.12, 2.9, .34), (.56, 2.75, 4.42), 'glow2', bevel=0, tint=.2)       # tragaluz al fuego, arriba
    for y in (1.8, 2.75, 3.7): b.box((.20, .12, .52), (.46, y, 4.42), 'steel', bevel=0, tint=.3)
    b.tube([(.38, 0, 4.98), (.38, 5, 4.98)], .16, 'steel', sides=6, angle=60, tint=.4)

def techo_t(b):
    b.box((6, 5, .5), (0, 2.5, .55), 'basalt', bevel=0, max_edge=2.4, tint=.3)
    b.box((6, .84, .46), (0, 0.42, .26), 'metal_plate', bevel=.06, tint=.55)
    for x in (-2.2, -1.1, 0, 1.1, 2.2): roblon(b, (x, .42, .04), .13, (0, 0, -1))
    b.box((1.5, 2.9, .10), (0, 2.9, .30), 'glow2', bevel=0, tint=.0)
    for y in (1.7, 2.5, 3.3, 4.1): b.box((1.9, .16, .18), (0, y, .22), 'steel', bevel=0, tint=.3)
    # por fuera: aros de hierro y chimenea
    pts = [(-4.2, .2), (-3.5, 1.1), (-1.9, 1.75), (0, 1.95), (1.9, 1.75), (3.5, 1.1), (4.2, .2)]
    seccion(b, pts[::-1], [(-.5, -.35), (-.5, .3), (.5, .3), (.5, -.35)], 'metal_plate', angle=30, tint=.5)
    b.prism([(-3.3, .6), (-1.8, 1.4), (0, 1.6), (1.8, 1.4), (3.3, .6)], 5, 'rust', mat=M((0, 2.5, 0)), angle=25, tint=.4)
    b.lathe([(.62, 1.3), (.5, 2.4), (.62, 2.5), (.62, 2.75), (.4, 2.75), (.36, 2.5)], 'steel', 10, mat=M((-1.2, 3.0, 0)), angle=35, tint=.4)

NO = (None, None, None)
def P_(fn, budget, **k): return dict(fn=fn, size=NO, budget=budget, ao_dist=k.pop('ao', 1.2), **k)
PIECES = {
    'for_labio_a': P_(labio_a, 1750, ao=.8), 'for_labio_b': P_(labio_b, 1950, ao=.8),
    'for_costilla_g': P_(costilla_g, 1250, view=(.3, -1, -.35)), 'for_costilla_p': P_(costilla_p, 160, view=(.3, -1, -.35)),
    'for_rotura': P_(rotura, 1500, view=(.4, 1, .3)), 'for_boca': P_(boca, 1300, view=(.3, -1, -.1)), 'for_muro': P_(muro, 2600, view=(.4, -1, .3)),
    'for_pared': P_(pared_t, 900, view=(-1, -.5, .3)), 'for_techo': P_(techo_t, 700, view=(.4, -1, -.3)),
}
if __name__ == '__main__':
    run_group('pista_w5', PIECES)
