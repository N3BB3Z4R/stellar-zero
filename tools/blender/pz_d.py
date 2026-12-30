"""Las ocho pequeñas: un detalle bien hecho cada una, en un sitio donde se vea por detrás."""
from pz_base import *

def torno(b):
    """cabrestante con el cable enrollado y el gancho listo"""
    b.box((.5, .3, .06), (0, 0, -.12), 'metal_plate')
    for s in (1, -1):
        b.cyl(.17, .05, (s * .2, 0, .04), 'sandstone', (0, 90, 0), 12)
    b.lathe([(.115 + .018 * (i % 2), -.17 + i * .34 / 12) for i in range(13)], 'steel', 12, mat=M((0, 0, .04), (0, 90, 0)))
    b.cyl(.07, .14, (.29, 0, .04), 'brass', (0, 90, 0), 10)
    b.box((.05, .05, .05), (.29, -.1, .1), 'glow')
    b.tube([(0, -.13, .04), (.02, -.3, .0), (.02, -.42, -.03)], .02, 'steel')
    b.tube([Vector((.02, -.46 + .09 * cos(a), -.10 + .09 * sin(a))) for a in (1.4, .4, -.6, -1.6, -2.6, -3.4)], [.03, .034, .034, .03, .024, .008], 'coral', 6)

def cable_():
    nodo('cable', 123, 'b', 'fijo', 0, torno, (.0, -1.30, 1.10), (0, 0, 0), 1.0)

def recambio(b):
    """tobera de repuesto atada con cinchas"""
    b.lathe([(.18, -.16), (.25, -.12), (.30, .10), (.27, .14), (.22, .10), (.17, -.10)], 'metal_painted', 14, closed=True)
    aro(b, (0, 0, .02), .285, .022, 'glow', (0, 0, 0), 16, 4)
    for a in (30, 150):
        q = radians(a)
        b.beam((cos(q) * .36, sin(q) * .36, -.12), (-cos(q) * .02, -sin(q) * .02, .17), .06, 'coral', h=.02, bevel=0)
        b.beam((-cos(q) * .36, -sin(q) * .36, -.12), (cos(q) * .02, sin(q) * .02, .17), .06, 'coral', h=.02, bevel=0)
    b.cyl(.05, .05, (0, 0, .18), 'steel', segs=8)

def repuesto():
    for tam, c in ((123, (-1.35, -.35, .74)), (23, (1.35, -.35, .74)), (3, (-1.45, -1.05, .74))):
        nodo('repuesto', tam, 'b', 'fijo', 0, recambio, c, (0, 0, c[0] * 40))

def anilla(b, R=.3):
    b.lathe([(R - .03, -.035), (R + .03, -.035), (R + .035, .035), (R - .03, .035)], 'brass', 20, closed=True)
    b.lathe([(R + .032, -.012), (R + .045, 0), (R + .032, .012), (R + .02, 0)], 'glow', 20, closed=True)
    for a in range(4):
        b.box((.09, .05, .10), (cos(a * pi / 2) * R, sin(a * pi / 2) * R, 0), 'metal_plate', (0, 0, a * 90))

def nucleo(b):
    b.lathe([(0, -.11), (.08, -.08), (.11, 0), (.08, .08), (0, .11)], 'snow', 10)
    b.beam((0, 0, -.5), (0, 0, -.36), .08, 'metal_plate')
    b.lathe([(.30, -.42), (.16, -.30), (.13, -.34), (.26, -.46)], 'metal_painted', 12, closed=True)

def warp():
    c = (0, -2.05, 1.12)
    nodo('warp', 123, 'b', 'fijo', 0, nucleo, c)
    a = nodo('warp', 123, 'b', 'plato', 100, anilla, c, (70, 0, 0), 1.05)
    nodo('warp', 123, 'b', 'plato', -100, con(anilla, R=.22), (0, 0, 0), (75, 0, 0), 1, a)

def herradura(b):
    """imán de herradura; las puntas, a +Y"""
    p = [Vector((cos(radians(a)) * .22, sin(radians(a)) * .22, 0)) for a in range(180, 361, 30)]
    sec = [(-.07, -.07), (.07, -.07), (.07, .07), (-.07, .07)]
    b.sweep([(-.22, .16, 0)] + p + [(.22, .16, 0)], sec, 'coral', up=(0, 0, 1))
    for s in (1, -1):
        b.box((.145, .16, .145), (s * .22, .24, 0), 'steel')
        b.box((.11, .03, .11), (s * .22, .335, 0), 'glow')
    b.tube([(-.13, .02, .09), (0, -.13, .10), (.13, .02, .09)], .03, 'brass')
    b.beam((0, -.2, -.05), (0, -.12, -.36), .07, 'sandstone')

def iman():
    nodo('iman', 123, 'bm', 'torreta', 0, herradura, (1.15, .55, .86), (18, 0, 0), 1.05)

def bidon(b):
    b.lathe([(0, -.52), (.13, -.50), (.18, -.42), (.18, .42), (.13, .50), (0, .52)], 'sandstone', 14, mat=M((0, 0, 0), ADEL))
    for y in (-.25, .25):
        b.lathe([(.182, -.035), (.20, -.035), (.20, .035), (.182, .035)], 'steel', 14, mat=M((0, y, 0), ADEL), closed=True)
    b.beam((.10, -.34, .165), (.10, .1, .165), .05, 'glow', bevel=0)
    b.cyl(.05, .06, (0, .36, .19), 'coral', segs=8)
    b.lathe([(0, -.525), (.07, -.52), (.07, -.50), (0, -.50)], 'glow', 10, mat=M((0, 0, 0), ADEL))
    b.tube([(0, .5, 0), (-.04, .62, -.04), (-.2, .66, -.14)], .03, 'brass')
    numero(b, '3', (-.08, -.0, .17), (-.4, 0, 1), .18, 'rubber')

def deposito():
    nodo('deposito', 123, 'bm', 'fijo', 0, bidon, (.86, -.95, .92), (0, 0, 2))
    nodo('deposito', 23, 'bm', 'fijo', 0, bidon, (1.24, -.95, .82), (0, 0, 2), .92)

def resorte(b):
    """muelle a la vista entre dos platos, con patín"""
    b.tube([(cos(i * pi / 4) * .115, sin(i * pi / 4) * .115, .12 - i * .36 / 40) for i in range(41)], .026, 'coral', 4)
    b.rod((0, 0, .2), (0, 0, -.30), .04, 'steel')
    for z in (.15, -.25):
        b.cyl(.15, .04, (0, 0, z), 'metal_plate', segs=12)
    b.box((.26, .5, .05), (0, 0, -.32), 'sandstone')
    b.beam((-.12, -.27, -.30), (.12, -.27, -.30), .04, 'glow', bevel=0)

def muelles():
    for x, y in ((1.35, -1.45), (.9, 1.0)):
        nodo('muelles', 123, 'bm', 'muelle', 200, resorte, (x, y, .38))

def escapes(b):
    """tres trompas de escape que asoman hacia arriba y atrás, con la boca encendida"""
    b.box((.44, .3, .14), (0, .06, -.02), 'metal_plate')
    for i, (x, h) in enumerate(((-.16, .34), (0, .44), (.16, .54))):
        b.tube([(x, .06, 0), (x * 1.1, .0, h * .5), (x * 1.35, -.2, h)], [.055, .06, .075], 'rust' if i == 1 else 'brass', 8)
        m = M((x * 1.37, -.215, h + .01), (50, 0, 0))
        b.lathe([(.06, -.02), (.09, -.02), (.09, .04), (.06, .04)], 'steel', 10, mat=m, closed=True)
        b.lathe([(0, .02), (.06, .02), (.06, 0), (0, 0)], 'glow', 8, mat=m)
        aro(b, (x * 1.1, .0, h * .5), .065, .015, 'steel', (15, 0, 0), 8, 4)

def furia():
    nodo('furia', 123, 'bm', 'fijo', 0, escapes, (.52, -1.55, 1.08), (0, 12, 0), 1)

def eslabones(b, n=7):
    """cadena que cuelga del origen con una chapa de cazador al final"""
    for i in range(n):
        q = [Vector((cos(a) * .035, 0, sin(a) * .06)) for a in (0, 1.05, 2.1, 3.14, 4.2, 5.25)]
        m = M((0, 0, -.05 - i * .095), (0, 0, 90 * (i % 2)))
        b.tube([m @ p for p in q], .013, 'steel', 4, closed=True)
    z = -.05 - n * .095
    b.add([(-.09, -.012, z), (.09, -.012, z), (.07, -.012, z - .2), (0, -.012, z - .27), (-.07, -.012, z - .2), (-.09, .012, z), (.09, .012, z), (.07, .012, z - .2), (0, .012, z - .27), (-.07, .012, z - .2)], [(4, 3, 2, 1, 0), (5, 6, 7, 8, 9)] + [(i, (i + 1) % 5, (i + 1) % 5 + 5, i + 5) for i in range(5)], 'brass')
    b.box((.07, .03, .05), (0, 0, z - .1), 'glow')

def cadena():
    for i, (x, y, n) in enumerate(((1.35, -1.75, 4), (1.62, -1.72, 5), (1.88, -1.70, 4))):
        nodo('cadena', 123, 'wm', 'pende', 0, con(eslabones, n=n), (x, y, .66 + i * .05), (0, 0, 0), 1.0)

TODAS = [cable_, repuesto, warp, iman, deposito, muelles, furia, cadena]
