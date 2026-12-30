"""Mundo 8, El Descenso: la calzada de la presa (módulos de `src/render/arquitectura.ts`) y lo que cuelga de ella.
x hacia fuera (o a la derecha), y hacia delante, z arriba; z = 0 es la cara que se pisa."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

L = 12.0

def losa(b, s, c, slot='concrete', tint=.5, rot=None, seed=1, r=.12):
    b.box(s, c, slot, bevel=.05, tint=tint, **({'rot': rot} if rot else {}))

def hierro(b, pts, r=.035, slot='rust', tint=.4):
    b.tube([Vector(p) for p in pts], [r] * len(pts), slot, sides=5, angle=70, tint=tint)

def armadura(b, x0, x1, y, z, n, rng, largo=(.4, 1.5), dy=1):
    """varillas dobladas que asoman del hormigón roto"""
    for i in range(n):
        x = lerp(x0, x1, (i + .5) / n) + rng.uniform(-.08, .08)
        l = rng.uniform(*largo)
        hierro(b, [(x, y - .15 * dy, z), (x + rng.uniform(-.05, .05), y + l * .5 * dy, z + rng.uniform(-.06, .05)), (x + rng.uniform(-.25, .25), y + l * dy, z - rng.uniform(.05, .55) * l)], .028)

def valla(b, y0, y1, rota=False, rng=None):
    """bionda de carretera, baja: se ve que está, y no tapa"""
    n = max(2, int((y1 - y0) / 1.0))
    P = lambda t, z, x: Vector((x + (.45 * t * t if rota else 0) + (.10 * sin(t * 7) if rota else 0), lerp(y0, y1, t), z - (.42 * t * t if rota else 0)))
    fil = [[P(i / n, z, x) for z, x in ((.34, .74), (.40, .66), (.47, .74), (.54, .66), (.60, .74), (.60, .80), (.34, .80))] for i in range(n + 1)]
    b.loft(fil, 'metal_plate', angle=30, tint=.35 if rota else .6)

def labio(b, rota):
    rng = random.Random(9 if rota else 4)
    n = 12
    # imposta: canto de hormigón comido a bocados, con goterón
    filas = []
    for i in range(n * 2 + 1):
        y = L * i / (n * 2)
        m = 0 if i in (0, n * 2) else (rng.uniform(.0, .30) if rng.random() < (.55 if rota else .25) else 0)
        filas.append([Vector(p) for p in ((-.02, y, -.10), (.04, y, .16), (.20, y, .20), (.92 - m, y, .20 - m * .3), (1.0 - m, y, .10 - m * .4), (1.0 - m * 1.2, y, -.52), (.80, y, -.60), (.78, y, -.46), (.3, y, -.80), (-.02, y, -.86))])
    b.loft(filas, 'concrete', angle=26, tint=.45)
    for y in (.02, 4, 8, 11.98):
        b.box((.22, .10, .5), (.96, y, -.18), 'rust', bevel=0, tint=.3)
    # pintura a franjas gastada: lo que dice dónde acaba el suelo
    for k in range(6):
        if rota and k in (2, 3):
            continue
        b.box((.10, 1.1, .05), (.12, 1 + k * 2, .205), 'glow', bevel=0, tint=.5)
    if rota:
        valla(b, .3, 3.6)
        valla(b, 3.6, 5.6, True, rng)
        armadura(b, .86, .98, 0, 0, 0, rng)
        for y in (4.6, 5.3, 6.1, 6.8, 7.5):
            l = rng.uniform(.5, 1.3)
            hierro(b, [(.7, y, -.2), (.7 + l * .6, y + rng.uniform(-.1, .1), -.22), (.7 + l, y + rng.uniform(-.3, .3), -.22 - rng.uniform(.1, .7))])
        valla(b, 9.2, 11.8)
    else:
        valla(b, .1, 11.9)
    for y in ((1, 3, 10, 11.4) if rota else (1, 3, 5, 7, 9, 11)):
        b.box((.12, .14, .52), (.86, y, .36), 'rust', bevel=0, tint=.4)
        b.box((.14, .06, .10), (.72, y, .62), 'glow2', bevel=0, tint=.5)
    # conducto bajo el canto, con abrazaderas
    b.tube([(.62, 0, -1.02), (.62, 6, -1.05 if not rota else -1.18), (.62, 12, -1.02)], [.17] * 3, 'rust', sides=8, angle=60, tint=.6)
    for y in (2, 6, 10):
        b.box((.5, .16, .5), (.62, y, -.95), 'steel', bevel=0, tint=.3)

def labio_a(b): labio(b, False)
def labio_b(b): labio(b, True)

def costilla(b, grande):
    """ménsula: sale de la viga central (x 0) y llega al borde (x 8)"""
    w = .5 if grande else .32
    h0 = -4.2 if grande else -2.9
    perfil = [(0, -.6), (7.9, -.6), (8.7, -.72), (8.7, -1.05), (7.6, -1.35), (4.5, h0 * .62), (1.6, h0), (0, h0)]
    V = [(x, s * w, z) for s in (-1, 1) for x, z in perfil]
    n = len(perfil)
    b.add(V, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [((i + 1) % n, i, i + n, (i + 1) % n + n) for i in range(n)], 'concrete', angle=25, tint=.55)
    if grande:
        b.tube([(.3, 0, h0 - .1), (4.4, 0, h0 * .62 - .25), (9.0, 0, -1.2)], [.13] * 3, 'rust', sides=6, angle=60, tint=.5)
        b.box((.5, 1.5, .5), (8.9, 0, -1.1), 'rust', bevel=.03, tint=.5)
        b.box((.16, .5, .16), (9.2, 0, -1.1), 'glow', bevel=0, tint=.5)
        for x in (2.4, 5.2):
            b.box((.35, 1.35, .35), (x, 0, -1.5), 'rust', bevel=0, tint=.3)

def costilla_g(b): costilla(b, True)
def costilla_p(b): costilla(b, False)

def rotura(b):
    """fin de calzada: hormigón partido con la armadura al aire, siempre por debajo de lo que se pisa"""
    rng = random.Random(7)
    x = -4.0
    while x < 3.95:
        w = min(rng.uniform(.6, 1.5), 4 - x); l = rng.uniform(.1, .95); g = rng.uniform(.5, .95); k = rng.uniform(.2, .8); z = -.14
        b.add([(x, -.5, z), (x + w, -.5, z), (x + w, .02, z), (x + w * k, l, z - .25 * l), (x, .02, z), (x, -.5, z - g), (x + w, -.5, z - g), (x + w, -.05, z - g), (x + w * k, l * .55, z - g * .9), (x, -.05, z - g)],
              [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 5, 6, 1), (1, 6, 7, 2), (2, 7, 8, 3), (3, 8, 9, 4), (4, 9, 5, 0)], 'concrete', angle=20, tint=rng.uniform(.3, .8))
        x += w
    armadura(b, -3.9, 3.9, .1, -.38, 15, rng, (.6, 2.0))
    armadura(b, -3.9, 3.9, 0, -.75, 11, rng, (.5, 1.6))
    for x in (-3, 0, 3):
        b.box((.8, .16, .05), (x, -.12, -.10), 'glow', bevel=0, tint=.5)
    p = [Vector((1.6, .3, -.6)), Vector((1.8, .9, -1.6)), Vector((1.7, 1.0, -3.0))]
    b.tube(p, [.05] * 3, 'steel', sides=5, angle=70, tint=.4)
    b.box((1.1, .7, .6), (1.7, 1.0, -3.2), 'concrete', bevel=.08, tint=.4)

def boca(b):
    """borde de llegada: viga con chapa a franjas y tira de luz, de cara a quien viene"""
    b.box((8, .5, .9), (0, .16, -.52), 'concrete', bevel=.05, tint=.5)
    b.box((8, .14, .16), (0, -.14, -.12), 'steel', bevel=0, tint=.6)
    b.box((8, .10, .22), (0, -.16, -.36), 'glow2', bevel=0, tint=.8)
    for k in range(8):
        x = -3.5 + k
        b.add([(x - .5, -.12, -.9), (x, -.12, -.9), (x + .5, -.12, -.52), (x, -.12, -.52)], [(0, 1, 2, 3)], 'glow' if k % 2 else 'metal_painted', angle=20, tint=.5)
    for x in (-3, 0, 3):
        b.add([(x - .5, -.1, -.95), (x + .5, -.1, -.95), (x + .5, 1.2, -.95), (x - .5, 1.2, -.95), (x - .3, .5, -3.3), (x + .3, .5, -3.3), (x + .3, 1.2, -3.3), (x - .3, 1.2, -3.3)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], 'concrete', angle=20, tint=.4)
        b.box((.2, .1, 1.6), (x, -.0, -1.9), 'rust', bevel=0, tint=.4)

def muro(b):
    """obstáculo de 6 × 5 × 4,5: bloque de hormigón volcado, con zunchos y armadura arriba; la señal va en arco delante"""
    rng = random.Random(11)
    b.stone_block((5.7, 4.6, 4.0), (0, 2.6, 2.0), 'concrete')
    for x in (-2.2, 2.2):
        b.box((.5, 4.9, 4.2), (x, 2.55, 2.1), 'rust', bevel=.04, tint=.4)
    b.box((6.0, .5, .5), (0, .3, .3), 'metal_painted', bevel=.04, tint=.4)
    for i in range(12):
        x = -2.6 + i * .47
        hierro(b, [(x, rng.uniform(.8, 4.2), 3.9), (x + rng.uniform(-.1, .1), rng.uniform(1, 4), 4.3), (x + rng.uniform(-.3, .3), rng.uniform(1, 4), 4.5)], .035)
    for x in (-2.75, 2.75):
        b.box((.22, .12, 1.2), (x, .02, 2.2), 'glow', bevel=0, tint=.5)

def pared_t(b):
    """pared de galería: 1,2 de grueso, 5 de largo, 5,7 de alto; la cara buena, en x = 0"""
    b.box((.7, 5, 5.7), (.75, 2.5, 2.85), 'concrete', bevel=0, max_edge=2.5, tint=.4)
    b.box((1.0, .8, 5.7), (.55, .5, 2.85), 'concrete', bevel=.06, tint=.6)
    b.tube([(.28, 0, 1.6), (.28, 5, 1.6)], [.16, .16], 'rust', sides=8, angle=60, tint=.5)
    b.tube([(.28, 0, 2.1), (.28, 5, 2.1)], [.09, .09], 'metal_painted', sides=6, angle=60, tint=.5)
    b.box((.1, 2.2, .14), (.36, 2.9, 3.8), 'glow', bevel=0, tint=.5)

def techo_t(b):
    b.box((6, 5, .6), (0, 2.5, .55), 'concrete', bevel=0, max_edge=2.5, tint=.4)
    b.box((6, .7, .9), (0, .5, .5), 'concrete', bevel=.06, tint=.6)
    for x in (-1.8, 1.8):
        b.tube([(x, 0, .12), (x, 5, .12)], [.12, .12], 'rust', sides=7, angle=60, tint=.5)
    b.box((1.6, .3, .08), (0, 2.8, .2), 'glow2', bevel=0, tint=.5)

# --- lo que cuelga, sostiene o avisa -----------------------------------------------------------
def pila(b):
    """pila que sostiene la calzada: z 0 es la panza; baja 60 m abriéndose, con encofrado, zunchos y un costado comido"""
    rng = random.Random(3)
    fil = []
    for i in range(16):
        t = i / 15; z = -60 * t; w = 2.6 + 2.2 * t; d = 1.7 + 1.5 * t; q = .5
        k = lambda: rng.uniform(-.10, .10)
        fil.append([Vector((x + k(), y + k(), z)) for x, y in ((-w, -d + q), (-w + q, -d), (w - q, -d), (w, -d + q), (w, d - q), (w - q, d), (-w + q, d), (-w, d - q))])
    b.loft([[*f] for f in fil], 'concrete', angle=28, tint=.5)
    b.box((8.6, 4.6, 1.6), (0, 0, -.6), 'concrete', bevel=.12, tint=.6)
    for z in (-9, -22, -36, -50):
        t = -z / 60; w = 2.6 + 2.2 * t + .18; d = 1.7 + 1.5 * t + .18
        b.box((2 * w, 2 * d, .7), (0, 0, z), 'rust', bevel=.05, tint=.4)
    b.tube([(2.2, -1.9, -1), (2.9, -2.4, -20), (3.6, -3.0, -40), (4.2, -3.5, -58)], [.24] * 4, 'rust', sides=8, angle=60, tint=.6)
    for i in range(9):
        z = -4 - i * 1.1
        hierro(b, [(-2.6, rng.uniform(-1, 1), z), (-3.1, rng.uniform(-1, 1), z), (-3.4, rng.uniform(-1, 1), z - rng.uniform(.2, 1))], .05)
    b.box((.5, .3, .5), (0, -2.1, -4), 'glow', bevel=0, tint=.5)

def tubo_roto(b):
    """tubería que corre bajo el borde y revienta hacia fuera (+x); la boca mira a x+ y un poco abajo"""
    b.tube([(0, -7, 0), (0, -2, 0), (.3, 0, -.1), (1.4, 1.5, -.4), (2.8, 2.2, -.9)], [.95, .95, .95, .98, 1.12], 'rust', sides=14, angle=50, tint=.5)
    b.tube([(2.7, 2.15, -.86), (2.9, 2.25, -.95)], [1.0, 1.0], 'basalt', sides=14, angle=50, tint=.1)
    for i in range(9):
        a = i * 2 * pi / 9
        c = Vector((2.8, 2.2, -.9)); u = Vector((-.42, .88, 0)); w = Vector((.25, .1, .95))
        p = c + (u * cos(a) + w * sin(a)) * 1.1
        q = p + Vector((.8, .4, -.2)) + (u * cos(a) + w * sin(a)) * .5
        n = (u * cos(a + .3) + w * sin(a + .3)) * .33
        b.add([p - n, p + n, q, p - n * .9 + Vector((.05, 0, 0))], [(0, 1, 2), (2, 1, 0)], 'steel', angle=20, tint=.4)
    for y in (-6, -3):
        b.box((2.5, .5, 2.5), (0, y, 0), 'steel', bevel=.05, tint=.3)
        b.box((.5, .5, 3), (-.4, y, 2.2), 'rust', bevel=0, tint=.4)
    b.tube([(.95, -4.5, .6), (1.3, -4.5, .9)], [.35, .5], 'metal_painted', sides=10, angle=50, tint=.6)

def senal(b):
    """señal de curva: poste torcido, panel con galones y remiendo; de cara a quien viene (-y); punta a la derecha"""
    b.tube([(0, 0, -1.6), (.05, 0, 1.6), (.22, .05, 4.6)], [.11] * 3, 'rust', sides=7, angle=60, tint=.5)
    b.box((3.4, .12, 1.7), (.2, -.12, 3.7), 'metal_plate', bevel=.03, tint=.3)
    b.box((3.6, .08, .12), (.2, -.14, 4.6), 'steel', bevel=0, tint=.4)
    b.box((3.6, .08, .12), (.2, -.14, 2.8), 'steel', bevel=0, tint=.4)
    for x in (-1.0, .1, 1.2):
        b.add([(x - .35, -.2, 4.4), (x + .05, -.2, 4.4), (x + .5, -.2, 3.7), (x + .05, -.2, 3.0), (x - .35, -.2, 3.0), (x + .1, -.2, 3.7)], [(0, 1, 2, 5), (5, 2, 3, 4)][::1], 'glow', angle=20, tint=.6)
        b.add([(x - .35, -.2, 4.4), (x + .05, -.2, 4.4), (x + .5, -.2, 3.7), (x + .05, -.2, 3.0), (x - .35, -.2, 3.0), (x + .1, -.2, 3.7)], [(5, 2, 1, 0), (4, 3, 2, 5)], 'glow', angle=20, tint=.6)
    b.box((.9, .1, .7), (-1.2, -.08, 2.9), 'rust', bevel=.02, tint=.5)
    b.box((1.2, 1.2, .5), (0, 0, -1.5), 'concrete', bevel=.06, tint=.5)

def guarda_rota(b):
    """veinte metros de guardarraíl arrancado que cuelgan del borde hacia el vacío (+x)"""
    n = 14
    P = lambda t: Vector((1.2 + 3.2 * t ** 1.5, -6 + 12 * t + 1.2 * sin(t * 6), .4 - 7.5 * t ** 2.2))
    fil = [[P(i / n) + Vector((o * .5, 0, z)) for z, o in ((-.26, .2), (-.13, 0), (0, .2), (.13, 0), (.26, .2), (.26, .34), (-.26, .34))] for i in range(n + 1)]
    b.loft(fil, 'metal_plate', angle=30, tint=.5)
    for i in (1, 4, 7, 10, 13):
        p = P(i / n)
        b.tube([p + Vector((.2, 0, .3)), p + Vector((.25, .1, -1.1))], [.10, .10], 'rust', sides=6, angle=60, tint=.4)
    hierro(b, [(1.0, -6, -.2), (2.6, 0, -3), (4.6, 5, -8)], .05, 'steel')

def losa_rota(b):
    """losa colgada de su armadura: z 0 es el canto de la calzada, cuelga hacia fuera y abajo"""
    rng = random.Random(21)
    V = []
    for z in (0, -.8):
        V += [(1.4, -4.2, -1.6 + z), (1.9, 3.4, -1.5 + z), (4.6, 4.4, -6.8 + z), (5.6, .6, -8.6 + z), (4.4, -3.6, -7.2 + z)]
    n = 5
    b.add(V, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [((i + 1) % n, i, i + n, (i + 1) % n + n) for i in range(n)], 'concrete', angle=20, tint=.6)
    for i in range(9):
        y = -3.8 + i * .85
        hierro(b, [(.7, y, -.5), (1.3, y + rng.uniform(-.1, .1), -.9 - rng.uniform(0, .4)), (1.7, y + rng.uniform(-.2, .2), -2.0)], .045)
    for i in range(7):
        y = -2.8 + i * .9
        x = 4.9 - abs(y - .6) * .12
        hierro(b, [(x, y, -7.9), (x + .3, y, -8.8), (x + .2 + rng.uniform(-.3, .5), y + rng.uniform(-.4, .4), -10)], .045)
    b.box((.1, 1.8, .3), (3.3, 0, -3.9), 'glow', bevel=0, tint=.5)

def caseta(b):
    """caseta de saqueadores colgada del borde (x 0 pega a la calzada): chapa, toldo, antena y luz"""
    b.box((5, 7, .4), (3.2, 0, -.7), 'rust', bevel=.04, tint=.4)
    b.box((3.6, 5.4, 2.8), (3.5, 0, .9), 'metal_painted', bevel=.05, tint=.5)
    for i in range(9):
        b.box((.12, .18, 2.8), (1.66, -2.5 + i * .62, .9), 'metal_plate', bevel=0, tint=.35)
    b.box((4.6, 6.4, .16), (3.3, 0, 2.5), 'rust', bevel=0, tint=.6)
    b.box((.1, 1.5, .8), (1.6, .9, 1.2), 'glow', bevel=0, tint=.5)
    b.box((1.2, .1, .8), (3.4, -2.75, 1.2), 'glow', bevel=0, tint=.5)
    b.tube([(5, 2, 2.4), (5, 2, 8)], [.08, .05], 'steel', sides=5, angle=60)
    for z in (5, 6, 7):
        b.tube([(4.3, 2, z), (5.7, 2, z)], [.04, .04], 'steel', sides=4, angle=60)
    b.box((.3, .3, .3), (5, 2, 8.1), 'glow', bevel=0)
    for y in (-2.8, 2.8):
        b.tube([(.2, y, -3.6), (5.4, y, -.8)], [.16, .16], 'steel', sides=6, angle=60)
    b.tube([(4.6, -1.5, 2.5), (4.6, -1.5, 4.0)], [.28, .28], 'rust', sides=8, angle=60)
    b.tube([(2.2, 3.6, -.3), (2.2, 3.6, .8)], [.45, .45], 'metal_painted', sides=12, angle=50)

def pasarela(b):
    """pasarela colgada de 16 m, suelo de rejilla y tablones, un tramo roto"""
    for x in (-.9, .9):
        b.tube([(x, -8, 0), (x, 0, -.35), (x, 8, 0)], [.09] * 3, 'steel', sides=6, angle=60)
        b.tube([(x, -8, 1.1), (x, 0, .7), (x, 8, 1.1)], [.05] * 3, 'steel', sides=5, angle=60)
    for i in range(22):
        if i in (9, 10, 14):
            continue
        y = -7.7 + i * .73
        b.box((1.9, .55, .07), (0, y, .05 - .35 * (1 - abs(y) / 8)), 'rust' if i % 3 else 'metal_plate', bevel=0, tint=(i % 5) / 5)
        if i % 3 == 0:
            for x in (-.9, .9):
                b.box((.06, .06, 1.1), (x, y, .5 - .35 * (1 - abs(y) / 8)), 'steel', bevel=0)

def compuerta(b):
    """compuerta de aliviadero de dos hojas, entreabierta: marco de hormigón de 14 × 16"""
    for x in (-8, 8):
        b.box((2.4, 4, 18), (x, 0, 8), 'concrete', bevel=.15, tint=.5)
        b.box((.4, 4.3, 16), (x * .84, 0, 8), 'rust', bevel=0, tint=.4)
    b.box((19, 5, 2.6), (0, 0, 17.6), 'concrete', bevel=.15, tint=.6)
    b.box((19, 6, 1.6), (0, -.6, -.6), 'concrete', bevel=.15, tint=.4)
    for z0, h, y in ((3.2, 5.8, -.5), (10.2, 6, .5)):
        b.box((13.4, .5, h), (0, y, z0 + h / 2), 'metal_painted', bevel=.05, tint=.5)
        for i in range(6):
            b.box((.35, .5, h), (-6 + i * 2.4, y - .4, z0 + h / 2), 'metal_painted', bevel=0, tint=.4)
        for z in (.5, h / 2, h - .5):
            b.box((13.4, .4, .4), (0, y - .45, z0 + z), 'rust', bevel=0, tint=.5)
    for x in (-5, 5):
        b.tube([(x, -.4, 15), (x, -.4, 20)], [.28, .28], 'steel', sides=8, angle=60)
        b.tube([(x - 1.2, -.4, 20), (x + 1.2, -.4, 20)], [1.1, 1.1], 'rust', sides=14, angle=50)
    b.box((4, .3, .6), (0, -2.7, 17.6), 'glow', bevel=0)

NO = (None, None, None)
def P(fn, budget, **k): return dict(fn=fn, size=NO, budget=budget, ao_dist=k.pop('ao', 1.2), **k)
PIECES = {
    'pre_labio_a': P(labio_a, 1500, ao=.8), 'pre_labio_b': P(labio_b, 1500, ao=.8),
    'pre_costilla_g': P(costilla_g, 460, view=(.3, -1, .5)), 'pre_costilla_p': P(costilla_p, 140, view=(.3, -1, .5)),
    'pre_rotura': P(rotura, 1500, view=(.4, 1, .5)), 'pre_boca': P(boca, 900, view=(.3, -1, .25)), 'pre_muro': P(muro, 2900, view=(.4, -1, .3)),
    'pre_pared': P(pared_t, 900, view=(-1, -.5, .3)), 'pre_techo': P(techo_t, 900, view=(.4, -1, .4)),
    'pre_pila': P(pila, 2500), 'pre_tubo': P(tubo_roto, 2500, view=(1, .6, .4)), 'pre_senal': P(senal, 1500, view=(.3, -1, .2)), 'pre_guarda': P(guarda_rota, 1500, view=(1, -.4, .3)),
    'pre_losa': P(losa_rota, 1500, view=(1, -.4, .3)), 'pre_caseta': P(caseta, 2500, view=(-1, -.6, .4)), 'pre_pasarela': P(pasarela, 2000), 'pre_compuerta': P(compuerta, 3500, view=(.4, -1, .2)),
}
if __name__ == '__main__':
    run_group('presa', PIECES)
