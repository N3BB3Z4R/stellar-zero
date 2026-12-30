"""Mundo 9, Marejada: pista de pontones y cubiertas de barco (módulos de `arquitectura.ts`) y lo que flota o se hundió alrededor.
Pista: x hacia fuera, y hacia delante, z arriba; z = 0 es lo que se pisa. Lo grande: metros de verdad, z = 0 es la línea de agua."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from math import degrees

L = 12.0
_M = M
gr = lambda r: tuple(degrees(a) for a in r)  # el kit gira en grados; aquí todo va en radianes
def M(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)): return _M(loc, gr(rot), scale)

def tubo(b, pts, r, slot='steel', sides=6, tint=.5):
    b.tube([Vector(p) for p in pts], [r] * len(pts), slot, sides=sides, angle=60, tint=tint)

def cadena(b, p0, p1, n, cae=.6, r=.09):
    """eslabones alternos colgando entre dos puntos"""
    a, c = Vector(p0), Vector(p1)
    P = [a.lerp(c, i / n) - Vector((0, 0, cae * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]
    for i in range(n):
        d = P[i + 1] - P[i]; q = d.to_track_quat('X', 'Z').to_euler(); m = (P[i] + P[i + 1]) / 2; l = d.length
        b.box((l * 1.25, r * (3.2 if i % 2 else 1.1), r * (1.1 if i % 2 else 3.2)), m, 'rust', bevel=0, rot=gr(q), tint=.3 + .3 * (i % 2))

def labio(b, k):
    """borde de pontón: regala con defensa de neumáticos, cornamusas y boya"""
    rng = random.Random(20 + k)
    filas = []
    for i in range(13):
        y = L * i / 12; ab = 0 if i in (0, 12) else rng.uniform(-.05, .05)
        filas.append([Vector(p) for p in ((-.02, y, -.10), (.03, y, .15), (.22, y, .19), (.80, y, .19), (.95 + ab, y, .06), (1.0 + ab, y, -.5), (.86 + ab, y, -1.25), (.4, y, -1.45), (-.02, y, -1.3))])
    b.loft(filas, 'metal_painted', angle=30, tint=.45)
    for y in (.06, 6, 11.94):
        b.box((.16, .16, 1.5), (.98, y, -.6), 'rust', bevel=0, tint=.35)
    tubo(b, [(.12, 0, .22), (.12, 12, .22)], .055, 'glow', 5)
    tubo(b, [(1.06, .1, -.28), (1.06, 11.9, -.28)], .17, 'rubber', 7)
    for y in ((1.4, 3.6, 9.6) if k == 0 else (2.0, 7.4, 10.2)):  # neumáticos de defensa
        b.lathe([(.32, -.16), (.55, -.2), (.68, -.1), (.68, .1), (.55, .2), (.32, .16)], 'rubber', 12, mat=M((1.22, y, -.85), (0, pi / 2, 0)), closed=True, angle=50)
        tubo(b, [(.9, y, .1), (1.2, y, -.25)], .04, 'steel', 4)
    if k == 0:  # cornamusa y cadena
        for y in (6.6, 8.2):
            b.cyl(.11, .34, (.62, y, .32), 'steel', segs=8); b.box((.2, .8, .13), (.62, y, .5), 'steel', bevel=.03, tint=.6)
        cadena(b, (.98, 5.2, -.2), (.98, 9.0, -.2), 14)
    elif k == 1:  # boya amarrada
        b.lathe([(0, -.95), (.5, -.85), (.78, -.3), (.78, .25), (.5, .7), (.16, .85), (.12, 1.35), (0, 1.4)], 'metal_painted', 14, mat=M((1.95, 4.6, -1.2)), angle=40, tint=.95)
        b.cyl(.13, .2, (1.95, 4.6, .24), 'glow2', segs=8); cadena(b, (1.0, 3.2, -.5), (1.7, 4.4, -1.4), 8, .3)
        b.box((.5, 1.5, .5), (.62, 9.4, .4), 'metal_plate', bevel=.03, tint=.6)
    else:  # barandilla arrancada y red
        for y in (3, 4.2, 5.4):
            tubo(b, [(.7, y, .15), (.78 + .1 * (y - 3), y, .62)], .035)
        tubo(b, [(.78, 2.8, .6), (.9, 4.2, .62), (1.5, 5.8, .35), (1.9, 6.4, -.3)], .04)
        for i in range(9):
            tubo(b, [(.98, 7.4 + i * .3, -.05), (1.25 + .12 * sin(i), 7.4 + i * .3, -1.0), (1.1, 7.5 + i * .3, -2.0)], .025, 'rust', 3)

def labio_a(b): labio(b, 0)
def labio_b(b): labio(b, 1)
def labio_c(b): labio(b, 2)

def costilla(b, g):
    """flotador atravesado bajo la cubierta, con su cuna y tirantes"""
    if g:
        b.lathe([(0, -.1), (.8, 0), (1.25, .5), (1.3, 1.0), (1.3, 6.6), (1.22, 7.4), (.7, 8.1), (0, 8.25)], 'metal_painted', 12, mat=M((0, 0, -2.5), (0, pi / 2, 0)), angle=35, tint=.8)
        for x in (1.4, 4, 6.6):
            b.lathe([(1.3, -.12), (1.42, -.12), (1.42, .12), (1.3, .12)], 'rust', 12, mat=M((x, 0, -2.5), (0, pi / 2, 0)), closed=True, angle=30)
            b.box((.35, 1.9, 1.1), (x, 0, -1.2), 'metal_plate', bevel=0, tint=.4)
        b.box((8.3, .5, .35), (4.15, 0, -.8), 'rust', bevel=0, tint=.5)
    else:
        b.box((8.4, .26, .75), (4.2, 0, -1.0), 'rust', bevel=0, tint=.5); b.box((8.4, .7, .1), (4.2, 0, -1.4), 'rust', bevel=0, tint=.4)
        tubo(b, [(.4, 0, -2.6), (7.6, 0, -1.4)], .09)
def costilla_g(b): costilla(b, True)
def costilla_p(b): costilla(b, False)

def rotura(b):
    """la cubierta desgarrada: chapa doblada hacia abajo, vigas partidas y cadenas sueltas; nada por encima de lo que se pisa"""
    rng = random.Random(3); x = -4.0
    while x < 3.9:
        w = min(rng.uniform(.7, 1.5), 4 - x); l = rng.uniform(.4, 1.7); t = rng.uniform(-.3, .3)
        F = [[Vector((x, y, z)), Vector((x + w, y, z + t * k * .3)), Vector((x + w, y - .02, z - .09)), Vector((x, y - .02, z - .09))] for k, (y, z) in enumerate(((-.4, -.13), (.05, -.15), (l * .6, -.15 - l * .25), (l, -.2 - l * .75)))]
        b.loft(F, 'metal_plate', angle=30, tint=rng.uniform(.3, .8)); x += w
    for x in (-3.3, -1.1, 1.1, 3.3):
        l = rng.uniform(.5, 1.6); b.box((.12, l + .5, .9), (x, l / 2 - .25, -.8), 'rust', bevel=0, tint=.4); b.box((.5, l + .5, .1), (x, l / 2 - .25, -1.25), 'rust', bevel=0, tint=.4)
    for x in (-2.2, 2.4):
        cadena(b, (x, .3, -.7), (x + .4, 1.5, -4.2), 12, .1)
    for x in (-3, 0, 3):
        b.box((.8, .16, .05), (x, -.12, -.10), 'glow', bevel=0)

def boca(b):
    """canto de llegada: proa roma de gabarra con franjas y luz"""
    b.loft([[Vector((x, y, z)) for y, z in ((-.12, -.03), (-.42, -.35), (-.42, -1.0), (.3, -2.3), (1.4, -2.5), (1.4, -.1))] for x in (-4, -2, 0, 2, 4)], 'metal_painted', angle=30, tint=.5)
    b.box((8, .10, .2), (0, -.44, -.42), 'glow2', bevel=0, tint=.8)
    for k in range(8):
        x = -3.5 + k; b.add([(x - .5, -.45, -1.0), (x, -.45, -1.0), (x + .5, -.45, -.58), (x, -.45, -.58)], [(0, 1, 2, 3)], 'glow' if k % 2 else 'metal_painted', angle=20)
    for x in (-2.6, 0, 2.6):
        b.lathe([(.35, -.2), (.6, -.24), (.76, -.1), (.76, .1), (.6, .24), (.35, .2)], 'rubber', 14, mat=M((x, -.3, -1.7), (pi / 2 - .5, 0, 0)), closed=True, angle=50)

def cont(b, s, c, tint, rot=(0, 0, 0)):
    """contenedor de barco con su chapa grecada"""
    m = M(c, rot); X, Y, Z = s; n = 9
    def caja(q, p, sl, t=tint): b.box(q, tuple(m @ Vector(p)), sl, rot=gr(rot), bevel=0, tint=t)
    caja((X * .95, Y * .95, Z * .95), (0, 0, 0), 'metal_painted')
    for i in range(n):
        for d in (-1, 1): caja((X * .05, Y * .055, Z * .86), (d * X * .485, (i / (n - 1) - .5) * Y * .86, 0), 'metal_painted')
    for i in range(4):
        for d in (-1, 1): caja((X * .06, Y * .03, Z * .86), ((i / 3 - .5) * X * .7, d * Y * .49, 0), 'metal_plate')
    for x in (-1, 1):
        for z in (-1, 1): caja((X * .07, Y, Z * .07), (x * X * .48, 0, z * Z * .48), 'rust')

def muro(b):
    """obstáculo de 6 × 5 × 4,5: dos contenedores volcados uno sobre otro y trincados"""
    cont(b, (5.7, 4.6, 2.2), (0, 2.6, 1.12), .85); cont(b, (4.9, 4.2, 2.0), (-.3, 2.6, 3.25), .25, (0, 0, .07))
    for x in (-1.7, 1.7):
        tubo(b, [(x, .22, 0), (x, .3, 4.32), (x, 4.9, 4.32), (x, 4.95, 0)], .07, 'steel', 5)
    b.box((6.0, .4, .4), (0, .2, .2), 'rust', bevel=.04)

def pared_t(b):
    """costado de casco por dentro (x 0 a 1,2, largo 5, alto 5,7): cuaderna, longitudinales y ojo de buey"""
    b.box((.2, 5, 5.7), (1.05, 2.5, 2.85), 'metal_plate', bevel=0, tint=.4)
    for y in (.2, 2.5, 4.8):
        b.box((.75, .14, 5.7), (.6, y, 2.85), 'rust', bevel=0, tint=.5); b.box((.1, .5, 5.7), (.24, y, 2.85), 'rust', bevel=0, tint=.6)
    for z in (.5, 1.7, 4.5, 5.4):
        b.box((.35, 5, .1), (.8, 2.5, z), 'metal_plate', bevel=0, tint=.6)
    b.lathe([(.34, -.06), (.5, -.06), (.5, .1), (.34, .1)], 'brass', 14, mat=M((.92, 1.35, 3.1), (0, pi / 2, 0)), closed=True, angle=30); b.cyl(.34, .05, (.95, 1.35, 3.1), 'glow', rot=(0, 90, 0), segs=14)
    tubo(b, [(.45, 0, 4.95), (.45, 5, 4.95)], .11, 'rust')

def techo_t(b):
    """baos bajo la cubierta (6 × 5 × 1)"""
    b.box((6, 5, .2), (0, 2.5, .88), 'metal_plate', bevel=0, tint=.4)
    for y in (.2, 2.5, 4.8):
        b.box((6, .14, .75), (0, y, .45), 'rust', bevel=0, tint=.5); b.box((6, .5, .1), (0, y, .1), 'rust', bevel=0, tint=.6)
    for x in (-2, 0, 2):
        b.box((.1, 5, .4), (x, 2.5, .65), 'metal_plate', bevel=0, tint=.6)
    b.box((.3, 2, .1), (0, 1.35, .5), 'glow', bevel=0); tubo(b, [(1.4, 0, .4), (1.4, 5, .4)], .12, 'rust')

# ---------- lo grande
def casco(b, y0, y1, B, D, slot='rust', roto=0, rng=None):
    """tramo de casco: manga B, puntal D, de popa (y0) a proa (y1), con la rotura dentada en `y0`"""
    R = []; n = 16
    for i in range(n + 1):
        t = i / n; y = lerp(y0, y1, t); k = 1 - smooth01((t - .72) / .28) ** 1.4 * .96; h = 6 * smooth01((t - .7) / .3)
        R.append([Vector((x * B / 2 * k * (q ** .5 if q < 1 else 1), y + (rng.uniform(-9, 9) if roto and i == 0 else 0), z)) for x, z, q in ((-1, D * .55 + h, 1), (-1, 0, 1), (-1, -D * .32, .92), (-.72, -D * .45, .9), (.72, -D * .45, .9), (1, -D * .32, .92), (1, 0, 1), (1, D * .55 + h, 1))])
    b.loft(R, slot, angle=28, tint=.4)

def petrolero(b):
    """medio petrolero, de la rotura a la proa: se ha quedado de pie, con la proa al cielo (170 m)"""
    rng = random.Random(5); casco(b, -70, 100, 44, 30, 'metal_painted', 1, rng)
    for i in range(9):  # mamparos y cuadernas al aire en la rotura
        x = -19 + i * 4.75; l = rng.uniform(6, 18); b.box((.5, l, 26), (x, -70 - l / 2, 1), 'rust', bevel=0, tint=rng.random())
    for z in (-11, -4, 3, 10, 16):
        l = rng.uniform(5, 16); b.box((40, l, .6), (0, -70 - l / 2, z), 'rust', bevel=0, tint=rng.random())
    for y in range(-60, 70, 13):
        for d in (-1, 1): b.box((.6, 1, 28), (d * 22.1, y, 2), 'rust', bevel=0, tint=.4)
    for x in (-9, -5, 5, 9):
        tubo(b, [(x, -76, 18.5), (x, 0, 18.5), (x, 60, 18.5)], .9, 'rust', 6, rng.random())
    for y in (-40, -8, 26):
        b.box((30, 1.4, 2.4), (0, y, 18), 'metal_plate', bevel=0); b.truss((0, y, 17), (0, y, 38), 2.4, 'metal_plate', bays=5); tubo(b, [(0, y, 37), (13, y + 5, 30)], .5, 'rust')
    for k in range(5): cont(b, (6, 14, 6), (rng.uniform(-14, 14), rng.uniform(-50, 40), 20), rng.random(), (0, 0, rng.uniform(-.3, .3)))
    b.box((9, .8, 3), (0, 98, 21), 'metal_plate', bevel=0)

def popa(b):
    """la otra mitad: popa levantada, castillo, chimenea y dos hélices al aire"""
    rng = random.Random(8); R = []
    for i in range(9):
        t = i / 8; y = lerp(-60, 45, t); k = lerp(.62, 1, smooth01(t * 2)); f = lerp(.1, 1, smooth01(t * 1.6)); R.append([Vector((x * 22 * k, y + (rng.uniform(-7, 7) if i == 8 else 0), z)) for x, z in ((-1, 17), (-1, 0), (-1 * f, -10 * f), (-.7 * f, -13.5 * f), (.7 * f, -13.5 * f), (1 * f, -10 * f), (1, 0), (1, 17))])
    b.loft(R, 'metal_painted', angle=28, tint=.4)
    for h, w, l in ((6, 38, 22), (13, 34, 18), (20, 30, 15), (27, 40, 9)): b.box((w, l, 6), (0, -32, 14 + h), 'metal_plate', bevel=.2, tint=.7)
    for h in (6, 13, 20, 27): b.box((26, .4, 1.6), (0, -32 + (11 if h == 6 else 9.2 if h == 13 else 7.7 if h == 20 else 4.7), 14.6 + h), 'glow', bevel=0)
    b.lathe([(4.2, 0), (4, 15), (3.6, 16)], 'metal_painted', 14, mat=M((0, -50, 17)), angle=40, tint=.95); b.truss((0, -30, 44), (0, -30, 62), 2, 'steel', bays=5)
    for d in (-1, 1):
        tubo(b, [(d * 9, -30, -8), (d * 9, -62, -9)], 1.3, 'steel', 10)
        for a in range(4):
            q = a * pi / 2 + .4; c = Vector((d * 9, -63, -9)); u = Vector((cos(q), 0, sin(q))); v = Vector((-sin(q), .55, cos(q)))
            b.loft([[c + u * r + v * w * s + Vector((0, t, 0)) for s, t in ((-1, -.15), (1, -.15), (1, .15), (-1, .15))] for r, w in ((.8, .8), (3.5, 2.3), (6, 2.2), (7.4, .7))], 'brass', angle=40, tint=.6)
        b.box((1, 7, 14), (d * 9, -71, -8), 'rust', bevel=.1)

def plataforma(b):
    """plataforma de perforación vencida (110 m de alto), con su llama"""
    m = Matrix.Rotation(.2, 4, 'X') @ Matrix.Rotation(.1, 4, 'Y'); P = lambda *p: tuple(m @ Vector(p)); rot = gr(m.to_euler())
    for x in (-22, 22):
        for y in (-22, 22):
            b.cyl(5, 70, P(x, y, 0), 'metal_painted', rot=rot, segs=14, tint=.9)
            for z in (-6, 16): b.truss(P(x, -22, z), P(x, 22, z), 2.4, 'rust', bays=5); b.truss(P(-22, y, z), P(22, y, z), 2.4, 'rust', bays=5)
    for z, s, h in ((36, 62, 5), (46, 56, 3)): b.box((s, s, h), P(0, 0, z), 'metal_plate', rot=rot, bevel=.3, tint=.5)
    rng = random.Random(2)
    for i in range(16): b.box((rng.uniform(6, 14), rng.uniform(6, 14), rng.uniform(5, 14)), P(rng.uniform(-22, 22), rng.uniform(-22, 22), 52), ('metal_painted', 'rust', 'metal_plate')[i % 3], rot=rot, bevel=.2, tint=rng.random())
    for x, y in ((-7, -7), (7, -7), (7, 7), (-7, 7)): b.beam(P(x, y, 50), P(x * .25, y * .25, 108), 1.1, 'metal_painted')
    for i in range(7):
        k = 1 - i / 7 * .72; z = 52 + i * 8
        for (x, y), (u, v) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): b.beam(P(x * 7 * k, y * 7 * k, z), P(u * 7 * (k - .1), v * 7 * (k - .1), z + 8), .55, 'rust')
    b.truss(P(26, 0, 48), P(66, 0, 74), 3, 'rust', bays=8); b.cyl(1.6, 5, P(67, 0, 76), 'glow', segs=8)
    b.box((20, 20, 1), P(-34, 18, 50), 'metal_painted', rot=rot, bevel=.1)
    for x in (-20, -6, 8, 20): b.box((3, .5, 2), P(x, -31.3, 37), 'glow', rot=rot, bevel=0)

def remolcador(b):
    """remolcador de 24 m: el que dice lo grande que es lo demás"""
    casco(b, -12, 12, 8, 7, 'metal_painted'); b.box((5, 8, 3.4), (0, 0, 5), 'metal_plate', bevel=.15, tint=.9); b.box((4.2, 4.6, 2.8), (0, 1.4, 8), 'metal_plate', bevel=.15, tint=.9)
    b.box((4.4, 4.8, 1.1), (0, 1.4, 8.4), 'glow', bevel=0); b.cyl(.9, 4, (0, -2.6, 8.4), 'rust', segs=10); tubo(b, [(0, 1, 9), (0, 1, 14)], .12); b.box((.6, .6, .6), (0, 1, 14), 'glow', bevel=0)
    for i in range(8):
        for d in (-1, 1): b.lathe([(.5, -.3), (1, -.3), (1, .3), (.5, .3)], 'rubber', 8, mat=M((d * 4.1, -10 + i * 2.2, 2.4), (0, pi / 2, 0)), closed=True)

def deriva(b):
    """contenedores a la deriva, medio hundidos"""
    rng = random.Random(12)
    for i, (x, y) in enumerate(((0, 0), (15, 9), (-13, 16), (7, -19))): cont(b, (6, 14, 6), (x, y, rng.uniform(-1.2, .6)), (.9, .2, .55, .75)[i], (rng.uniform(-.4, .4), rng.uniform(-.3, .3), rng.uniform(0, 3)))

def faro(b):
    """faro de 300 m sobre su peñasco"""
    b.rock((150, 130, 90), (0, 0, -8), 'rock', noise_amp=.2)
    b.lathe([(24, 20), (20, 45), (16.5, 90), (14, 150), (12.6, 215), (12.4, 236), (17, 241), (17.5, 246), (0, 246)], 'concrete', 28, angle=30, tint=.8)
    for z in (75, 125, 175, 215): r = interp(((45, 20), (90, 16.5), (150, 14), (236, 12.4)), z); b.lathe([(r + .2, z - 9), (r + .7, z - 9), (r + .5, z + 9), (r + .1, z + 9)], 'metal_painted', 28, closed=True, tint=.95)
    b.cyl(9, 20, (0, 0, 256), 'glow', segs=20)
    for i in range(10): a = i * pi / 5; b.beam((10 * cos(a), 10 * sin(a), 245), (10 * cos(a), 10 * sin(a), 268), .7, 'steel')
    b.lathe([(13, 266), (12, 270), (6, 280), (1, 285), (.6, 300), (0, 300)], 'metal_painted', 20, angle=40, tint=.95)
    for i in range(7): b.box((2.4, 1, 4), (0, -interp(((45, 20.2), (90, 16.8), (150, 14.3), (236, 12.7)), 58 + i * 26), 58 + i * 26), 'glow', bevel=0)
    for i in range(6): b.box((9 + i % 3 * 3, 8, 7), (38 - i * 13, -34 + (i % 2) * 8, 38), 'concrete', bevel=.2, tint=i / 6)

def costillar(b):
    """tramo de 24 m de un pecio: cuadernas en arco alrededor de la pista y chapa comida por abajo; hueco libre de 40 × 30"""
    rng = random.Random(31)
    for y in (2, 8, 14, 20):
        a0 = rng.uniform(.62, .95)
        for d in (-1, 1):
            P = []
            for i in range(11):
                a = -pi / 2 + (i / 10) * pi * a0; P.append(Vector((d * cos(a) * 27, y, 8 + sin(a) * (24 if a < 0 else 25))))
            b.loft([[p + Vector((0, s * .5, 0)) + (p - Vector((0, y, 8))).normalized() * r for s, r in ((-1, 0), (1, 0), (1, 1.8), (-1, 1.8))] for p in P], 'rust', angle=30, tint=rng.random())
    for d in (-1, 1):
        for i in range(8):
            a = -pi / 2 + (i + .5) / 10 * pi * .8
            if rng.random() < .3 + i * .06: continue
            b.box((.4, rng.uniform(9, 24), 6.4), (d * cos(a) * 29, rng.uniform(8, 15), 8 + sin(a) * 26), 'metal_plate', rot=gr((0, d * (-a), 0)), bevel=0, tint=rng.random())
        tubo(b, [(d * 25, 0, -1), (d * 25.4, 12, -1.6), (d * 25, 24, -1)], .5, 'rust', 6)
    for i in range(6): x = rng.uniform(-24, 24); tubo(b, [(x, rng.uniform(0, 24), 31), (x + rng.uniform(-3, 3), 12, 22 + rng.uniform(0, 5))], .12, 'rust', 4)

def ballena(b):
    """ballena de 60 m, cabeza hacia +y"""
    P = ((-30, .5, .7, .6), (-26, 1.0, 1.5, .5), (-18, 2.2, 2.9, .3), (-8, 4.2, 4.8, .1), (4, 5.8, 6.0, 0), (14, 6.1, 5.8, -.3), (22, 5.2, 4.6, -.7), (27, 3.6, 3.0, -1.1), (30, 1.2, 1.2, -1.4)); R = []
    for y, w, h, z in P: R.append([Vector((cos(a) * w, y, z + sin(a) * h * (.85 if sin(a) < 0 else 1))) for a in [k * 2 * pi / 20 for k in range(20)]])
    b.loft(R, 'rock', angle=60, tint=.5)
    for d in (-1, 1):
        b.loft([[Vector((d * x, y + s * c, z + t)) for s, t in ((-1, 0), (0, .35), (1, 0), (0, -.35))] for x, y, z, c in ((4.5, 13, -3, 2.6), (9, 10, -4.6, 2.6), (15, 5, -5.6, 1.8), (19, 1, -5.6, .4))], 'rock', angle=50)
        b.loft([[Vector((d * x, y + s * c, .7 + t)) for s, t in ((-1, 0), (0, .3), (1, 0), (0, -.3))] for x, y, c in ((0, -29, 2.6), (3.6, -30.5, 2.6), (7.5, -33.5, 1.7), (10, -36, .3))], 'rock', angle=50)
    for i in range(9): x = -4 + i; tubo(b, [(x * .9, 27 - abs(x) * .5, -3.4), (x, 16, -5.1 + abs(x) * .22), (x * .8, 3, -5.1 + abs(x) * .12)], .13, 'bone' if 'bone' in SLOTS else 'rock', 4)

NO = (None, None, None)
def P(fn, budget, **k): return dict(fn=fn, size=NO, budget=budget, ao_dist=k.pop('ao', 1.2), **k)
PIECES = {
    'mar_labio_a': P(labio_a, 1800, ao=.8), 'mar_labio_b': P(labio_b, 1800, ao=.8), 'mar_labio_c': P(labio_c, 1500, ao=.8), 'mar_costilla_g': P(costilla_g, 700, view=(.3, -1, .5)), 'mar_costilla_p': P(costilla_p, 140, view=(.3, -1, .5)),
    'mar_rotura': P(rotura, 1500, view=(.4, 1, .5)), 'mar_boca': P(boca, 900, view=(.3, -1, .25)), 'mar_muro': P(muro, 2900, view=(.4, -1, .3)), 'mar_pared': P(pared_t, 900, view=(-1, -.5, .3)), 'mar_techo': P(techo_t, 900, view=(.4, -1, .4)),
    'mar_petrolero': P(petrolero, 6000, ao=6), 'mar_popa': P(popa, 5000, ao=6, view=(.7, -1, .1)), 'mar_plataforma': P(plataforma, 9000, ao=6), 'mar_remolcador': P(remolcador, 2500), 'mar_deriva': P(deriva, 3000, ao=2), 'mar_faro': P(faro, 6000, ao=8, view=(.4, -1, .1)), 'mar_costillar': P(costillar, 3500, ao=4), 'mar_ballena': P(ballena, 2500, ao=4, view=(1, .3, .1)),
}
if __name__ == '__main__':
    run_group('marejada', PIECES)
