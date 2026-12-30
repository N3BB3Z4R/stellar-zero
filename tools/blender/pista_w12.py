"""Mundo 12, Selva colosal: la pista es una rama. Módulos que `src/render/arquitectura.ts` repite y dobla con la curva.
x hacia fuera (o a la derecha), y hacia delante, z arriba; z = 0 es la cara que se pisa. Nada sube de 0,4 m junto a la calzada."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

L = 12.0
COR, MUS, MAD = 'rock', 'moss', 'sandstone'   # corteza, musgo y madera viva

def onda(y, *fa):
    return sum(a * sin(2 * pi * k * y / L + p) for k, a, p in fa)

def raiz(b, pts, radios, slot=COR, sides=6, **kw):
    b.tube([Vector(p) for p in pts], radios, slot, sides=sides, angle=65, **kw)

def bola(b, p, r, slot=MUS, alto=.6, tint=.5):
    v, f = b.ico(1)
    b.add([Vector((q.x * r, q.y * r, q.z * r * alto)) for q in v], f, slot, mat=M(tuple(p)), angle=80, tint=tint)

def seta(b, p, r, lado=1, tint=.5):
    """seta de estante: media luna con el canto claro y luz por debajo"""
    n = 9
    fil = []
    for i in range(n + 1):
        a = -pi / 2 + pi * i / n
        c, s = cos(a) * lado, sin(a)
        fil.append([Vector(p) + Vector(q) for q in ((0, s * r * .3, .16 * r), (c * r * .6, s * r * .7, .17 * r), (c * r, s * r, .02 * r), (c * r * .92, s * r * .92, -.07 * r), (0, s * r * .3, -.22 * r))])
    b.loft(fil, MAD, angle=40, tint=tint)

# --- borde: labio de corteza con musgo por encima y la veta de luz pegada a la calzada
def labio(b, semilla):
    rng = random.Random(semilla)
    n = 36
    filas = []
    for i in range(n + 1):
        y = L * i / n
        g = .07 if i % 2 else -.05
        w = .92 + onda(y, (1, .10, .4), (2, .09, 2.1), (5, .05, 1)) + g
        h = .27 + onda(y, (1, .04, 1.2), (3, .035, 0))
        filas.append([Vector(p) for p in ((-.02, y, -.12), (.05, y, h * .35), (.24, y, h * .8), (.48, y, h), (w * .84, y, h * .62 + g * .4), (w + .06, y, -.06 + g),
                                          (w * 1.02, y, -.42 - g), (w * .8, y, -.86 + g), (-.02, y, -1.0))])
    b.loft(filas, COR, angle=30, tint=.45, slot_fn=lambda c, nn: MUS if c.z > .1 and .26 < c.x else COR)
    # veta de resina encendida: la línea que se lee a doscientos metros
    b.loft([[Vector(p) for p in ((.02, y, .10), (.10, y, .20), (.22, y, .22), (.22, y, .08))] for y in (0, 3, 6, 9, L)], 'glow2', angle=30, tint=.8)
    for k in range(5):                                          # cojines de musgo
        y = .9 + k * 2.4 + rng.uniform(-.5, .5)
        bola(b, (.62 + rng.uniform(-.1, .22), y, .16), rng.uniform(.26, .42), alto=.55, tint=rng.random())
    for k in range(3):                                          # raíces que abrazan el canto y siguen hacia atrás
        y = 1.6 + k * 4 + rng.uniform(-.6, .6)
        raiz(b, [(.55, y + 1.5, .12), (.95, y + .6, .1), (1.12, y - .2, -.3), (.9, y - .9, -.95), (.4, y - 1.3, -1.4)], [.05, .15, .19, .16, .06], sides=5, tint=rng.random())
    return rng

def labio_a(b):
    labio(b, 12)
    for y, r in ((3.2, .55), (3.9, .38), (9.4, .6)):
        seta(b, (1.0, y, -.42 - .3 * r), r, tint=.7)

def labio_b(b):
    rng = labio(b, 12)
    for k in range(4):                                          # raicillas que cuelgan
        y = 1.4 + k * 3
        l = rng.uniform(1.2, 2.6)
        raiz(b, [(.95, y, -.5), (1.12, y - .1, -.6 - l * .5), (1.0, y - .3, -.6 - l)], [.09, .06, .02], sides=4, tint=rng.random())
    raiz(b, [(.9, 6.2, -.3), (1.5, 6.6, -.1), (2.1, 7.4, .12), (2.5, 8.5, .16)], [.2, .15, .1, .03], sides=6, tint=.3)
    bola(b, (2.05, 7.35, .2), .3, tint=.3)

# --- por debajo: ramas que se abrazan al tronco de la pista
def costilla_g(b):
    raiz(b, [(0, 0, -4.4), (2.2, .4, -4.15), (4.6, .9, -3.3), (6.6, 1.1, -2.1), (8.1, 1.0, -1.05), (9.2, .5, -.45), (9.9, -.3, -.5)], [.75, .72, .62, .52, .42, .28, .08], sides=8, tint=.55)
    raiz(b, [(3.2, .6, -3.9), (4.6, -.5, -3.7), (6.2, -1.3, -2.7), (7.6, -1.5, -1.6), (8.7, -1.2, -.8)], [.34, .32, .27, .2, .07], sides=6, tint=.3)
    raiz(b, [(5.4, 1.0, -2.9), (5.9, 1.4, -4.0), (5.7, 1.6, -5.4), (5.9, 1.5, -6.6)], [.24, .16, .09, .02], sides=5, tint=.7)
    raiz(b, [(2.4, .3, -4.4), (2.7, -.2, -5.6), (2.4, -.4, -7.4)], [.2, .11, .02], sides=5, tint=.2)
    bola(b, (6.9, 1.1, -1.6), .62, tint=.4)
    seta(b, (7.6, .9, -1.9), .8, tint=.8)

def costilla_p(b):
    raiz(b, [(0, 0, -3.9), (2.8, -.3, -3.4), (5.4, -.2, -2.4), (7.4, .1, -1.35), (8.7, .5, -.6)], [.46, .42, .34, .26, .07], sides=6, tint=.6)
    raiz(b, [(4.4, -.3, -2.8), (4.7, -.6, -3.8), (4.5, -.7, -5.0)], [.17, .1, .02], sides=4, tint=.35)

def rotura(b):
    """borde de salida, 8 m de ancho: la rama partida en astillas de madera clara, y raíces que cuelgan"""
    rng = random.Random(12)
    x = -4.0
    while x < 3.95:
        w = min(rng.uniform(.32, .8), 4 - x)
        l = rng.uniform(.3, 1.7)
        z, g, k = -.14 - rng.uniform(0, .1), rng.uniform(.25, .5), rng.uniform(.3, .7)
        b.add([(x, -.5, z), (x + w, -.5, z), (x + w, .05, z), (x + w * k, l, z - .12 * l), (x, .05, z),
               (x, -.5, z - g), (x + w, -.5, z - g), (x + w, 0, z - g), (x + w * k, l * .8, z - g * .6 - .2 * l), (x, 0, z - g)],
              [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 5, 6, 1), (1, 6, 7, 2), (2, 7, 8, 3), (3, 8, 9, 4), (4, 9, 5, 0)], MAD, angle=20, tint=rng.uniform(.3, .9))
        b.add([(x, -.4, z - g), (x + w, -.4, z - g), (x + w * .5, l * .55, z - g - .35), (x, -.4, z - g - .8), (x + w, -.4, z - g - .8)], [(0, 2, 1), (0, 3, 2), (1, 2, 4), (3, 4, 2)], COR, angle=20, tint=rng.random())
        x += w
    for i in range(8):
        q = Vector((-3.6 + i * 1.03 + rng.uniform(-.3, .3), -.3, -.7))
        l = rng.uniform(1.6, 3.8)
        raiz(b, [q, q + Vector((rng.uniform(-.3, .3), .6, -l * .4)), q + Vector((rng.uniform(-.5, .5), .5, -l))], [.2, .12, .03], sides=5, tint=rng.random())

def boca(b):
    """borde de llegada, 8 m de ancho y de cara a quien viene (-y): rama serrada, madera clara con sus anillos y ribete de luz"""
    n = 24
    b.loft([[Vector((-4 + 8 * i / n, y, z)) for y, z in ((.3, -.05), (-.08, -.05), (-.34, -.14), (-.38, -.40), (.3, -.46))] for i in range(n + 1)], MAD, angle=40, tint=.95)
    b.loft([[Vector((-4 + 8 * i / 16, y, z)) for y, z in ((-.36, -.44), (-.36, -.74), (.1, -.74), (.1, -.44))] for i in range(17)], 'glow2', angle=50, tint=.9)
    for c in (-2, 2):                                           # dos troncos cortados: anillos hundidos y corteza alrededor
        for k, (r0, r1, d) in enumerate(((2.02, 1.62, 0), (1.56, 1.08, .06), (1.02, .55, .11), (.5, .02, .17))):
            m = 22
            b.add([Vector((c + cos(pi + pi * i / m) * r * 1.0, -.2 + d + (.05 if r == r1 else 0), -.74 + sin(pi + pi * i / m) * r * 1.15)) for r in (r0, r1) for i in range(m + 1)],
                  [(i, i + m + 1, i + m + 2, i + 1) for i in range(m)], MAD, angle=30, tint=.85 - k * .16)
        raiz(b, [(c + cos(pi + pi * i / 12) * 2.08, 0, -.74 + sin(pi + pi * i / 12) * 2.42) for i in range(13)], [.24 + .05 * (i % 2) for i in range(13)], sides=6, tint=.4)
    for x in (-3.9, -.1, 3.8):
        raiz(b, [(x, .2, -.7), (x * .98, -.2, -1.9), (x * .96, .1, -3.2), (x * .9, .5, -4.6)], [.34, .28, .16, .04], sides=6, tint=.5)

def muro(b):
    """bloque de 6 × 5 × 4,5 m (lo que choca): cepa enorme con las raíces por delante; la señal va en arco sobre el corte"""
    b.stone_block((5.7, 4.4, 4.3), (0, 2.7, 2.15), COR, res=.95, bevel=.55, amp=.34, seed=12)
    m, fil = 28, []
    for j, r in enumerate((.35, 1.3, 2.2, 3.1, 3.9, 4.3)):      # el corte, con anillos que se hunden
        fil.append([Vector((sin(radians(-88 + 176 * i / m)) * r * .715, (.12, .02, .1, 0, .08, .3)[j], .12 + max(.02, cos(radians(-88 + 176 * i / m))) * r)) for i in range(m + 1)] + [Vector((0, .95, .12 + r * .5))])
    b.loft(fil, MAD, angle=24, tint=.8)
    rng = random.Random(5)
    for sg in (1, -1):
        raiz(b, [(sg * 2.5, 1.2, 4.1), (sg * 2.86, .5, 3.0), (sg * 2.75, .15, 1.5), (sg * 2.9, -.1, .3)], [.3, .42, .44, .3], sides=7, tint=.4)
        raiz(b, [(sg * 1.5, .1, .35), (sg * 2.2, -.1, .3), (sg * 2.9, .1, .22)], [.16, .26, .2], sides=6, tint=.6)
        for z, r in ((1.2, .62), (1.75, .46), (3.3, .55)):
            seta(b, (sg * 2.85, .5, z), r, lado=sg, tint=.8)
    for i in range(9):
        bola(b, (-2.5 + i * .62, .9 + rng.random() * 3, 4.25), rng.uniform(.4, .75), tint=rng.random())

def pared(b):
    """pared de túnel: 1,2 m de grueso (x 0 = cara de dentro), 5 m de largo y 5,7 de alto; el árbol hueco por dentro, con hongos que alumbran"""
    H = 5.7
    b.box((.5, 5.0, H), (.76, 2.5, H / 2), MAD, bevel=0, max_edge=1.4, tint=.2)
    for y, r, t in ((.5, .34, .4), (1.55, .26, .7), (2.6, .42, .5), (3.6, .28, .3), (4.5, .33, .8)):
        raiz(b, [(.62, y, -.1), (.36, y + .12, 1.3), (.44, y - .1, 2.9), (.28, y + .08, 4.3), (-.2, y, 5.1)], [r * 1.25, r, r * .85, r, r * .9], sides=6, tint=t)
    for y, z, r in ((1.0, 1.5, .34), (1.2, 2.1, .24), (3.1, 2.9, .36), (3.3, 2.3, .22), (4.1, 1.2, .3)):
        seta(b, (.32, y, z), r, lado=-1, tint=.9)
        b.tube([Vector((.22, y - r * .6, z - .13 * r - .05)), Vector((.12, y, z - .13 * r - .06)), Vector((.22, y + r * .6, z - .13 * r - .05))], [.02, .06, .02], 'glow2', sides=5, angle=70, tint=.4)

def techo(b):
    """techo de túnel: 6 m de ancho, 1 de grueso (z 0 abajo) y 5 de largo; costillas de madera y raicillas"""
    b.box((6.0, 5.0, .5), (0, 2.5, .5), MAD, bevel=0, max_edge=1.6, tint=.2)
    for y, r in ((.55, .3), (1.9, .24), (3.1, .34), (4.4, .25)):
        raiz(b, [(-3 + 6 * i / 8, y + .1 * sin(i * 2), .27 + .05 * cos(i * 1.7)) for i in range(9)], [r * (.8 + .2 * (i % 2)) for i in range(9)], sides=6, tint=r * 2)
    for i, x in enumerate((-2.2, -.9, .7, 2.1)):
        raiz(b, [(x, 1.2 + i * .8, 1.0), (x * 1.1, .9 + i * .8, 1.6), (x * 1.3, .3 + i * .8, 2.0)], [.3, .2, .04], sides=5, tint=.4)
        bola(b, (x * .9, 1.6 + i * .7, .9), .55, tint=.5)

P = lambda f, n, v: dict(fn=f, size=(None, None, None), budget=n, ao_dist=1.5, view=v)
PIECES = {
    'sel_labio_a': P(labio_a, 1500, (1, -.6, .5)), 'sel_labio_b': P(labio_b, 1500, (1, -.6, .5)),
    'sel_costilla_g': P(costilla_g, 620, (.3, -1, .5)), 'sel_costilla_p': P(costilla_p, 160, (.3, -1, .5)),
    'sel_rotura': P(rotura, 900, (.4, 1, .5)), 'sel_boca': P(boca, 1200, (.3, -1, .25)), 'sel_muro': P(muro, 2900, (.4, -1, .3)),
    'sel_pared': P(pared, 1100, (-1, -.5, .3)), 'sel_techo': P(techo, 1000, (.4, -1, .4)),
}
if __name__ == '__main__':
    run_group('pista_w12', PIECES)
