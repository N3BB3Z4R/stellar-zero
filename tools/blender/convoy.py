"""Mundo 10, El Convoy: vehículos por módulos (los monta `src/render/convoy.ts`), el Acorazado y las piezas grandes que usarán sus tres mapas.
x a la derecha, y hacia delante, z arriba; z = 0 es el suelo de sal. Lo que se pisa no sale de aquí: los módulos llegan hasta debajo de la losa.
Techos (z): plataforma y barcaza 5.6 · cisterna 6.75 · caja 7.9. Cada módulo de costado mide 12 m de largo y casa consigo mismo."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

L = 12.0

def viga(b, x, z0=2.05, z1=2.7, slot='metal_plate', l=L):
    b.box((.34, l, z1 - z0), (x, l / 2, (z0 + z1) / 2), slot, bevel=0, tint=.3)

def chasis(b, w, l=L):
    for d in (-1, 1):
        viga(b, d * w * .3, l=l)
        # calderines, cajón de herramientas y cadenas que cuelgan
        b.cyl(.42, 2.6, (d * w * .43, l * .3, 2.0), 'steel', rot=(90, 0, 0), segs=10, bevel=.05)
        b.box((.9, 1.7, .95), (d * w * .43, l * .62, 1.95), 'rust', bevel=.06, tint=.4)
    for y in (1.5, 5.5, 9.5):
        b.box((w * .84, .3, .4), (0, y, 2.4), 'metal_plate', bevel=0, tint=.3)

def cadena(b, x, y, z, n, slot='rust'):
    for i in range(n):
        b.box((.07 if i % 2 else .2, .2 if i % 2 else .07, .34), (x, y, z - i * .27), slot, bevel=0, tint=.45)

def luz(b, x, y, z, s=(.12, .5, .16), slot='glow2'):
    b.box((s[0] + .1, s[1] + .14, s[2] + .12), (x * .996, y, z), 'rubber', bevel=0)
    b.box(s, (x, y, z), slot, bevel=0)

# ------------------------------------------------------------------ costados
def caja(b):
    """contenedor de chapa plegada, con tensores y luces de gálibo"""
    w, z0, z1 = 3.3, 2.7, 7.9
    n = 24
    for d in (-1, 1):
        sec = []
        for i in range(n * 2 + 1):
            y = L * i / (n * 2)
            x = w - (.22 if (i // 2) % 2 else 0)
            sec.append([Vector((d * x, y, z0 + .3)), Vector((d * x, y, z1 - .35))])
        b.loft(sec, 'metal_painted', cap=False, angle=20, tint=.55, recalc=False) if d > 0 else b.loft([list(reversed(r)) for r in sec], 'metal_painted', cap=False, angle=20, tint=.55, recalc=False)
        b.box((.34, L, .34), (d * w, L / 2, z0 + .16), 'metal_painted', bevel=0, tint=.35)
        b.box((.34, L, .4), (d * w, L / 2, z1 - .18), 'metal_painted', bevel=0, tint=.35)
        for y in (.25, L - .25):
            b.box((.42, .5, z1 - z0), (d * w, y, (z0 + z1) / 2), 'metal_painted', bevel=.05, tint=.4)
        b.box((.1, 3.6, 2.3), (d * (w + .02), 6, 5.4), 'metal_plate', bevel=.03, tint=.7)
        b.rod((d * (w + .1), .6, z0 + .3), (d * (w + .1), 4.6, z1 - .5), .05, 'steel', segs=5)
        b.rod((d * (w + .1), L - .6, z0 + .3), (d * (w + .1), L - 4.6, z1 - .5), .05, 'steel', segs=5)
        for y in (3, 9):
            luz(b, d * (w + .22), y, z1 - .2)
    chasis(b, 7)

def tren(b):
    """vagón de mercancías: cuadernas, puerta corredera y diagonales remachadas"""
    w, z0, z1 = 3.2, 2.7, 7.9
    b.box((w * 2, L, z1 - z0), (0, L / 2, (z0 + z1) / 2), 'rust', bevel=0, tint=.5)
    for d in (-1, 1):
        for y in (.2, 3, 9, 11.8):
            b.box((.26, .3, z1 - z0), (d * (w + .1), y, (z0 + z1) / 2), 'metal_plate', bevel=0, tint=.35)
        for a, c in ((.2, 3), (11.8, 9)):
            b.beam((d * (w + .1), a, z0 + .2), (d * (w + .1), c, z1 - .3), .22, 'metal_plate', bevel=0, tint=.35)
        b.box((.2, 5.0, 4.4), (d * (w + .16), 6.3, 5.3), 'metal_painted', bevel=.05, tint=.6)
        for z in (3.9, 5.3, 6.7):
            b.box((.12, 4.7, .16), (d * (w + .3), 6.3, z), 'metal_painted', bevel=0, tint=.35)
        b.rod((d * (w + .34), 3.2, 7.65), (d * (w + .34), 11.4, 7.65), .08, 'steel', segs=6)
        b.box((.12, .16, 1.0), (d * (w + .38), 4.3, 5.2), 'steel', bevel=0)
        luz(b, d * (w + .26), 1.6, z1 - .4)
    chasis(b, 7)

def lona(b):
    """remolque con lona: arcos marcados por debajo y cinchas"""
    w, z0, z1 = 3.25, 2.9, 7.8
    n = 16
    for d in (-1, 1):
        filas = []
        for i in range(n + 1):
            y = L * i / n
            s = abs(sin(y / 3 * pi))
            filas.append([Vector((d * (w - .02 - .26 * s * h), y, lerp(z0, z1, t))) for t, h in ((0, .4), (.3, 1), (.65, 1), (1, .1))])
        b.loft([list(reversed(r)) for r in filas] if d < 0 else filas, 'fabric', cap=False, angle=50, tint=.6, recalc=False)
        for y in (0.1, 3, 6, 9, 11.9):
            b.box((.1, .16, z1 - z0), (d * (w + .03), y, (z0 + z1) / 2), 'steel', bevel=0, tint=.4)
        b.box((.3, L, .5), (d * w, L / 2, z0 - .1), 'metal_painted', bevel=0, tint=.35)
        for y in (1.5, 7.5):
            luz(b, d * (w + .2), y, z0 - .1)
    chasis(b, 7)

def cisterna(b):
    """depósito pulido con cinchas, pasarela y tubos de descarga"""
    r, zc = 2.62, 4.35
    b.lathe([(r, 0), (r, L)], 'steel', segs=22, mat=M((0, 0, zc), (-90, 0, 0)), angle=40, tint=.7)
    for y in (1, 4.3, 7.7, 11):
        b.lathe([(r, -.18), (r + .12, -.16), (r + .12, .16), (r, .18)], 'metal_painted', segs=22, mat=M((0, y, zc), (-90, 0, 0)), angle=40, tint=.45)
    for d in (-1, 1):
        b.tube([(d * 2.75, 0, 2.6), (d * 2.75, 6, 2.55), (d * 2.75, 12, 2.6)], [.17] * 3, 'brass', sides=7)
        b.box((.5, L, .1), (d * 2.8, L / 2, 5.5), 'metal_plate', bevel=0, tint=.4)
        for y in (0.6, 4.6, 8.6):
            b.rod((d * 3.0, y, 5.5), (d * 3.0, y, 6.7), .045, 'steel', segs=5)
            b.beam((d * 2.5, y, 4.6), (d * 3.0, y, 5.45), .1, 'metal_plate', bevel=0)
        b.rod((d * 3.0, 0, 6.65), (d * 3.0, L, 6.65), .05, 'steel', segs=5)
        luz(b, d * 3.06, 6.4, 5.5)
        b.cyl(.36, .2, (d * 2.8, 2.6, 3.1), 'rust', rot=(0, 90, 0), segs=10)
    chasis(b, 5.4)

def plata(b):
    """góndola de vigas: alma aligerada, puntales y carga trincada por debajo"""
    w, z1 = 4.75, 5.6
    for d in (-1, 1):
        b.box((.2, L, 1.5), (d * (w - .5), L / 2, z1 - .8), 'metal_painted', bevel=0, tint=.5)
        for z in (z1 - .1, z1 - 1.55):
            b.box((.8, L, .16), (d * (w - .5), L / 2, z), 'metal_painted', bevel=0, tint=.4)
        for y in (0.2, 2.4, 4.8, 7.2, 9.6, 11.8):
            b.box((.62, .16, 1.4), (d * (w - .3), y, z1 - .85), 'metal_painted', bevel=0, tint=.4)
        for y in (3.6, 8.4):
            b.lathe([(.32, 0), (.52, 0), (.52, .12), (.32, .12)], 'rust', segs=10, closed=True, mat=M((d * (w - .42), y, z1 - .8), (0, 90 * d, 0)))
        for y in (1.2, 6, 10.8):
            cadena(b, d * (w + .05), y, z1 - .3, 6)
        luz(b, d * (w + .02), 6, z1 - .12)
    b.box((8.2, L, .3), (0, L / 2, 3.95), 'rust', bevel=0, tint=.3)
    # rollos de acero y tubos entre el chasis y el piso
    for y in (2.6, 6, 9.4):
        for d in (-1, 1):
            b.cyl(1.05, 2.1, (d * 2.9, y, 3.0), 'steel' if d > 0 else 'rust', rot=(0, 90, 0), segs=14, bevel=.08, tint=.55)
    chasis(b, 9)

def volquete(b):
    """tolva de mineral: costados inclinados con cuadernas y dientes de barro"""
    z0, z1 = 2.7, 5.6
    for d in (-1, 1):
        b.prism([(d * 2.6, z0), (d * 4.8, z1 - .1), (d * 4.4, z1 - .1), (d * 2.2, z0)], L, 'metal_painted', mat=M((0, L / 2, 0)), tint=.55)
        for y in (.3, 3, 6, 9, 11.7):
            b.prism([(d * 2.7, z0), (d * 5.0, z1), (d * 5.0, z1 - .9), (d * 3.1, z0)], .3, 'metal_painted', mat=M((0, y, 0)), tint=.35)
        b.box((.5, L, .4), (d * 4.8, L / 2, z1 - .15), 'metal_plate', bevel=.04, tint=.5)
        for y in (4.5, 10.3):
            luz(b, d * 5.08, y, z1 - .16)
        cadena(b, d * 4.7, 7.6, z1 - .5, 8)
    chasis(b, 8.6)

def barcaza(b):
    """plataforma pesada de 25 m: faldón blindado, rejillas de motor, tubería y escaleras"""
    w, z1 = 12.2, 5.6
    b.box((22, L, 1.0), (0, L / 2, z1 - .55), 'metal_plate', bevel=0, tint=.25)
    for d in (-1, 1):
        b.prism([(d * (w - 1.4), 2.3), (d * w, 3.1), (d * w, z1), (d * (w - 1.4), z1)], L - .16, 'metal_painted', mat=M((0, L / 2, 0)), tint=.55, bevel=.05)
        for k in range(7):
            b.box((.16, 3.4, .16), (d * (w + .04), 3, 3.5 + k * .27), 'rubber', rot=(0, 30 * d, 0), bevel=0)
        b.box((.12, 3.7, .14), (d * (w + .06), 3, 5.4), 'steel', bevel=0)
        b.tube([(d * (w + .25), 0, 5.0), (d * (w + .25), 5.6, 5.0), (d * (w + .25), 6.2, 3.9), (d * (w + .25), 11.4, 3.9), (d * (w + .25), 12, 5.0)], [.2] * 5, 'brass', sides=7)
        for z in (2.7, 3.3, 3.9, 4.5, 5.1):
            b.rod((d * (w + .34), 7.6, z), (d * (w + .34), 8.5, z), .05, 'steel', segs=5)
        luz(b, d * (w + .1), 10.2, 5.25, (.12, .9, .2))
        luz(b, d * (w + .1), 6.9, 5.25, (.12, .5, .2))
    for x in (-7.5, -2.5, 2.5, 7.5):
        viga(b, x, 1.9, z1 - 1)

# ------------------------------------------------------------------ colas (y = 0 es la cara que se ve al llegar; crecen hacia delante)
def cola_base(b, w, z=2.35):
    b.box((w, .35, .75), (0, .1, z), 'metal_painted', bevel=.06, tint=.35)
    n = int(w / 1.1)
    for i in range(n):
        if i % 2:
            b.box((w / n * .9, .06, .5), ((i + .5) * w / n - w / 2, -.1, z), 'metal_plate', bevel=0, tint=.9)
    for d in (-1, 1):
        for k in range(3):
            b.cyl(.23, .16, (d * (w / 2 - .5 - k * .58), -.12, z + .02), 'glow2', rot=(90, 0, 0), segs=10, bevel=0)
        b.box((1.5, .07, 1.5), (d * (w / 2 - .9), .4, 1.25), 'rubber', bevel=0)
    # enganche con su cadena y el gancho del siguiente
    b.box((.7, 1.6, .5), (0, -.5, 1.75), 'rust', bevel=.08)
    b.lathe([(.2, -.12), (.44, -.12), (.44, .12), (.2, .12)], 'steel', segs=10, closed=True, mat=M((0, -1.35, 1.75), (0, 0, 0)))
    for d in (-1, 1):
        cadena(b, d * .8, -.25, 2.2, 5)

def caja_cola(b):
    w, z0, z1 = 3.3, 2.7, 7.9
    cola_base(b, 7)
    b.box((w * 2, .3, z1 - z0), (0, .2, (z0 + z1) / 2), 'metal_painted', bevel=0, tint=.5)
    for x in (-w, 0, w):
        b.box((.34, .4, z1 - z0), (x, .06, (z0 + z1) / 2), 'metal_painted', bevel=.04, tint=.3)
    for z in (z0 + .15, z1 - .2):
        b.box((w * 2 + .3, .44, .4), (0, .05, z), 'metal_painted', bevel=.04, tint=.3)
    for x in (-2.4, -.85, .85, 2.4):
        b.rod((x, -.12, z0 + .1), (x, -.12, z1 - .1), .07, 'steel', segs=6)
        for z in (3.6, 5.3, 7.0):
            b.box((.34, .16, .2), (x, -.08, z), 'steel', bevel=0)
        b.box((.7, .1, .12), (x + (.3 if x < 0 else -.3), -.2, 4.7), 'steel', bevel=0)
    for d in (-1, 1):
        for z in (3.6, 4.5, 5.4, 6.3, 7.2):
            b.box((1.1, .1, .5), (d * 1.62, .03, z), 'metal_painted', bevel=0, tint=.65)
        luz_h(b, d * 2.9, -.2, 7.6)
    luz_h(b, 0, -.2, 7.62)

def luz_h(b, x, y, z, w=.7):
    b.box((w + .16, .1, .34), (x, y + .03, z), 'rubber', bevel=0)
    b.box((w, .12, .2), (x, y, z), 'glow2', bevel=0)

def cisterna_cola(b):
    r, zc = 2.62, 4.35
    cola_base(b, 5.6)
    b.lathe([(0, -1.0), (.9, -.92), (1.7, -.66), (2.3, -.2), (r, .45), (r, 1.2)], 'steel', segs=22, mat=M((0, .9, zc), (-90, 0, 0)), angle=60, tint=.7)
    b.cyl(.62, .3, (0, -.2, zc + .5), 'metal_painted', rot=(90, 0, 0), segs=14, tint=.4)
    b.lathe([(.34, -.06), (.46, -.06), (.46, .06), (.34, .06)], 'rust', segs=12, closed=True, mat=M((0, -.45, zc + .5), (90, 0, 0)))
    for x in (-.35, .35):
        b.rod((x + 1.5, -.35, 2.6), (x + 1.5, -.1, 6.6), .06, 'steel', segs=5)
    for k in range(8):
        b.rod((1.15, -.33 + k * .03, 2.9 + k * .48), (1.85, -.33 + k * .03, 2.9 + k * .48), .045, 'steel', segs=5)
    for d in (-1, 1):
        b.tube([(d * 1.6, -.1, 2.8), (d * 1.6, -.5, 2.7), (d * 1.6, -.6, 2.0)], [.2, .2, .2], 'brass', sides=8)
        luz_h(b, d * 1.9, -.15, 6.2, .5)
    luz_h(b, -1.4, -.36, 3.6, .8)

def plata_cola(b):
    w, z1 = 4.75, 5.6
    cola_base(b, 9.6, 2.5)
    b.box((w * 2, .4, .95), (0, .2, z1 - .5), 'metal_painted', bevel=.06, tint=.45)
    for i in range(9):  # franjas del canto, gastadas
        b.box((.55, .05, .66), (-4.4 + i * 1.1, -.02, z1 - .5), 'metal_plate', rot=(0, 28, 0), bevel=0, tint=.85)
    for d in (-1, 1):
        b.beam((d * 4.2, .3, 2.8), (d * 3.2, .3, z1 - .9), .3, 'metal_plate', bevel=0)
        b.beam((d * 1.2, .3, 2.8), (d * 2.2, .3, z1 - .9), .3, 'metal_plate', bevel=0)
        luz_h(b, d * 4.2, -.1, 4.35, .6)
        cadena(b, d * 2.7, -.1, z1 - 1, 9)
    # cabrestante con el cable enrollado
    b.cyl(.72, 1.9, (0, .3, 3.9), 'rust', rot=(0, 90, 0), segs=14)
    for x in (-1.05, 1.05):
        b.cyl(1.0, .16, (x, .3, 3.9), 'metal_painted', rot=(0, 90, 0), segs=16, tint=.4)

def barcaza_cola(b):
    w, z1 = 12.2, 5.6
    b.box((w * 2, .7, 1.5), (0, .35, z1 - .75), 'metal_painted', bevel=.1, tint=.45)
    b.box((w * 2, .5, .9), (0, .3, 2.0), 'metal_painted', bevel=.1, tint=.35)
    for i in range(16):
        b.box((.8, .06, .5), (-11.4 + i * 1.52, -.02, 2.0), 'metal_plate', rot=(0, 30, 0), bevel=0, tint=.85)
    for x in (-8.2, -4.1, 4.1, 8.2):  # toberas de turbina
        b.lathe([(.55, .8), (.75, .6), (1.15, -.5), (1.3, -.55), (1.2, .7)], 'steel', segs=18, mat=M((x, .3, 3.45), (90, 0, 0)), tint=.4)
        b.lathe([(0, .1), (.8, .1)], 'glow2', segs=14, mat=M((x, .5, 3.45), (90, 0, 0)))
        for a in range(6):
            b.box((.08, .1, .7), (x + cos(a * pi / 3) * .45, .2, 3.45 + sin(a * pi / 3) * .45), 'metal_plate', rot=(0, 90 - a * 60, 0), bevel=0)
    for d in (-1, 1):
        for k in range(4):
            b.cyl(.3, .14, (d * (11.4 - k * .75), -.06, 4.85), 'glow2', rot=(90, 0, 0), segs=10, bevel=0)
        cadena(b, d * 10.6, -.1, 4.2, 9)
        cadena(b, d * 6.2, -.1, 4.2, 10)
        b.box((1.7, .1, 1.7), (d * 11.0, .4, 1.0), 'rubber', bevel=0)
    b.box((1.2, 2, .7), (0, -.7, 1.9), 'rust', bevel=.12)
    for d in (-1, 1):
        b.box((.35, 1.2, 1.5), (d * 1.1, -.2, 2.2), 'metal_plate', bevel=.05)
    luz_h(b, 0, -.08, 4.85, 4.5)

# ------------------------------------------------------------------ tracción, rodaje y escapes
def cabeza(b):
    """cabeza tractora vista por delante y de lado: morro con parrilla, defensa de quitanieves, visera y sirenas. y = 0 atrás, 9 delante"""
    b.box((5.4, 4.0, 3.6), (0, 2.8, 3.7), 'metal_painted', bevel=.22, tint=.55, taper=(.92, .9), shift=(0, -.1))
    b.box((4.0, 3.6, 2.2), (0, 6.6, 2.9), 'metal_painted', bevel=.25, tint=.55, taper=(.9, .94))
    b.box((4.3, .2, 1.1), (0, 4.78, 4.5), 'glass', rot=(-8, 0, 0), bevel=0)
    for d in (-1, 1):
        b.box((.12, 1.5, 1.1), (d * 2.62, 3.5, 4.5), 'glass', bevel=0)
        b.box((1.35, 3.4, .22), (d * 2.55, 6.9, 3.0), 'metal_painted', bevel=.08, tint=.4)
        b.box((1.35, .22, 1.4), (d * 2.55, 5.3, 2.4), 'metal_painted', bevel=.06, tint=.4)
        b.cyl(.55, 2.2, (d * 2.6, 1.6, 1.7), 'steel', rot=(90, 0, 0), segs=14, bevel=.08)
        b.beam((d * 2.6, 4.6, 4.9), (d * 3.3, 5.1, 4.9), .1, 'steel')
        b.box((.16, .3, .9), (d * 3.35, 5.1, 4.7), 'rubber', bevel=0)
        for k in (0, 1):
            b.cyl(.34, .2, (d * (1.55 - k * .02), 8.62, 2.15 + k * .8), 'glow', rot=(90, 0, 0), segs=12, bevel=0)
        b.cyl(.2, .9, (d * 1.1, 3.2, 5.7), 'brass', rot=(82, 0, 0), segs=10, r2=.34)
    for k in range(9):
        b.box((2.2, .1, .1), (0, 8.42, 2.0 + k * .2), 'steel', bevel=0)
    b.box((5.0, .5, .3), (0, 4.9, 5.35), 'metal_painted', rot=(18, 0, 0), bevel=.05, tint=.35)
    for x in (-2, -1, 0, 1, 2):
        b.cyl(.2, .2, (x, 5.1, 5.65), 'glow', rot=(90, 0, 0), segs=10, bevel=0)
    # quitasal: cuña con dientes
    b.prism([(-3.1, .45), (3.1, .45), (3.3, 1.7), (-3.3, 1.7)], .3, 'metal_plate', mat=M((0, 8.9, 0)), tint=.5, bevel=.04)
    for i in range(9):
        b.box((.34, .5, .7), (-2.8 + i * .7, 9.05, .6), 'rust', rot=(-25, 0, 0), bevel=0, taper=(.4, .5))
    b.tube([(-2.6, 9, 1.8), (-2.4, 9.1, 3.2), (2.4, 9.1, 3.2), (2.6, 9, 1.8)], [.11] * 4, 'steel', sides=7)
    viga(b, -1.6, 1.4, 2.0, l=8.4)
    viga(b, 1.6, 1.4, 2.0, l=8.4)

def ejes(b):
    """un costado de tándem de tres ejes con su ballesta y su guardabarros; x = 0 es el canto de fuera, hacia dentro es -x"""
    for y in (-3.6, 0, 3.6):
        pts = [Vector((-.75, y + cos(a) * 1.95, 1.5 + sin(a) * 1.8)) for a in [radians(18 + k * 24) for k in range(7)]]
        for p, q in zip(pts, pts[1:]):
            m = (p + q) / 2
            b.box((1.5, (q - p).length + .06, .1), m, 'metal_painted', rot=(math.degrees(math.atan2((q - p).z, (q - p).y)), 0, 0), bevel=0, tint=.4)
        b.rod((-3.2, y, 1.5), (-.4, y, 1.5), .2, 'steel', segs=8)
    for k in range(4):
        b.box((.4, 6.4 - k * 1.3, .13), (-2.0, 0, 2.15 - k * .14), 'steel', bevel=0, tint=.35)
    for y in (-1.8, 1.8):
        b.rod((-2.3, y, 2.6), (-1.9, y, 1.2), .15, 'brass', segs=8)

def rueda(b):
    """rueda con su llanta, centrada, mirando a +x"""
    r, w = 1.5, .62
    m = M((0, 0, 0), (0, 90, 0))
    b.lathe([(.86, -w), (1.36, -w), (r, -w * .74), (r, w * .74), (1.36, w), (.86, w)], 'rubber', segs=20, mat=m, angle=30, closed=True)
    for k in range(10):
        a = k * pi / 5
        b.box((w * 1.7, .3, .12), (0, cos(a) * (r + .02), sin(a) * (r + .02)), 'rubber', rot=(math.degrees(a) - 90, 0, 0), bevel=0)
    b.lathe([(0, .3), (.3, .3), (.36, .12), (.72, .2), (.86, w * .96), (.9, w), (.9, -w), (.0, -w * .9)], 'metal_painted', segs=14, mat=m, angle=30, tint=.75)
    for k in range(5):
        a = k * 2 * pi / 5
        b.box((.14, .34, .34), (.26, cos(a) * .55, sin(a) * .55), 'rust', bevel=0)
    b.cyl(.2, .3, (.42, 0, 0), 'steel', rot=(0, 90, 0), segs=8)

def escape(b):
    """dos chimeneas de escape con su pantalla; z = 0 en el piso de la pista, y baja por fuera"""
    for y in (0, 1.4):
        b.tube([(0, y, -4.6), (0, y, 2.2), (0, y - .2, 2.9), (0, y - .7, 3.4)], [.3, .3, .3, .34], 'steel', sides=10, tint=.6)
        for z in (-3, -1.4, .2):
            b.lathe([(.3, -.1), (.4, -.1), (.4, .1), (.3, .1)], 'rust', segs=10, closed=True, mat=M((0, y, z)))
        b.lathe([(.36, -.9), (.44, -.9), (.44, .9), (.36, .9)], 'metal_plate', segs=10, closed=True, mat=M((0, y, 1.1)), tint=.3)
    b.box((.2, 2.1, .3), (0, .7, -.6), 'metal_painted', bevel=0, tint=.35)

# ------------------------------------------------------------------ al lado del camino
def torre(b):
    """torre de alta tensión de 62 m, con tres crucetas y sus aisladores"""
    P = [(0, 7), (22, 3.4), (40, 1.7), (62, .5)]
    for (z0, r0), (z1, r1) in zip(P, P[1:]):
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            b.beam((sx * r0, sy * r0, z0), (sx * r1, sy * r1, z1), .5, 'metal_plate', bevel=0, tint=.45)
        n = 3 if z0 < 40 else 4
        for k in range(n):
            a, c = k / n, (k + 1) / n
            ra, rc, za, zc = lerp(r0, r1, a), lerp(r0, r1, c), lerp(z0, z1, a), lerp(z0, z1, c)
            for e in range(4):
                s = ((-1, -1), (1, -1), (1, 1), (-1, 1))
                p, q = s[e], s[(e + 1) % 4]
                b.beam((p[0] * ra, p[1] * ra, za), (q[0] * rc, q[1] * rc, zc), .24, 'metal_plate', bevel=0, tint=.4)
                b.beam((q[0] * ra, q[1] * ra, za), (p[0] * rc, p[1] * rc, zc), .24, 'metal_plate', bevel=0, tint=.4)
    for z, w in ((40, 13), (48, 10.5), (56, 8)):
        for d in (-1, 1):
            b.beam((0, 0, z + 2.4), (d * w, 0, z), .3, 'metal_plate', bevel=0)
            b.beam((0, 1, z), (d * w, 0, z), .3, 'metal_plate', bevel=0)
            b.beam((0, -1, z), (d * w, 0, z), .3, 'metal_plate', bevel=0)
            for k in range(4):
                b.cyl(.34, .16, (d * w, 0, z - .5 - k * .5), 'brass', segs=8, bevel=0)
    b.box((.7, .7, .7), (0, 0, 62.4), 'glow2', bevel=0)

def molino(b):
    """aerogenerador de 120 m: fuste y góndola mirando a +y"""
    b.lathe([(4.6, 0), (3.6, 40), (2.7, 90), (2.3, 120)], 'metal_painted', segs=14, angle=60, tint=.8)
    for z in (30, 60, 90):
        b.lathe([(3.4, -.3), (4.2, -.3), (4.2, .3), (3.4, .3)], 'rust', segs=14, closed=True, mat=M((0, 0, z)), tint=.4)
    b.box((5.4, 15, 5.6), (0, -2, 122.4), 'metal_painted', bevel=.9, tint=.7, taper=(.8, .9))
    b.box((1, 1, 1), (0, -7, 126), 'glow2', bevel=0)

def aspas(b):
    """rotor de 58 m de radio, centrado, con el eje en y"""
    b.lathe([(0, 4.2), (1.4, 3.7), (2.5, 2), (2.8, 0), (2.4, -1.4)], 'metal_painted', segs=14, mat=M((0, 0, 0), (-90, 0, 0)), angle=60, tint=.6)
    for k in range(3):
        a = k * 2 * pi / 3
        R = Matrix.Rotation(a, 4, 'Y')
        filas = []
        for t, c, g in ((0, 1.6, 40), (.12, 4.6, 24), (.4, 3.4, 12), (.75, 2.1, 5), (1, .5, 0)):
            z = 2 + 56 * t
            ca, sa = cos(radians(g)), sin(radians(g))
            e = c * .13 + .1
            filas.append([R @ Vector((u * ca - v * sa, u * sa + v * ca, z)) for u, v in ((-c * .3, 0), (0, e), (c * .7, 0), (0, -e))])
        b.loft(filas, 'metal_painted', angle=60, tint=.85)

def paso(b):
    """paso elevado de hormigón de 78 m de luz con sus pilas, roto por una punta, y tráfico parado encima"""
    b.box((84, 11, 2.6), (0, 0, 33.5), 'concrete', bevel=.15, tint=.5)
    b.box((84, 12.6, .7), (0, 0, 35.1), 'concrete', bevel=.1, tint=.65)
    for d in (-1, 1):
        b.box((84, .4, 1.3), (0, d * 6.1, 36), 'concrete', bevel=.05, tint=.45)
        b.box((3.4, 8.5, 33), (d * 34, 0, 16.4), 'concrete', bevel=.3, tint=.5, taper=(.85, 1))
        b.box((7, 11.4, 2.6), (d * 34, 0, 31.4), 'concrete', bevel=.3, tint=.45, taper=(1.5, 1))
        b.box((9, 13, 1.6), (d * 34, 0, .4), 'concrete', bevel=.2, tint=.4)
        for k in range(5):
            b.rod((d * 42, -4 + k * 2, 33.6), (d * 44.6, -4 + k * 2.1, 32.4 + (k % 2) * .8), .12, 'rust', segs=5)
    for x, l, s in ((-18, 13, 'rust'), (3, 7, 'metal_painted'), (20, 10, 'metal_plate')):
        b.box((l, 3, 3.6), (x, -1.5, 37.9), s, bevel=.15, tint=.5)

# ------------------------------------------------------------------ piezas grandes de los tres mapas
def grua(b):
    """grúa pórtico rodante que engancha un camión: 46 m de luz, 40 de alto, sobre ocho ruedas; el gancho, aparte (cv_pinza)"""
    for d in (-1, 1):
        for y in (-9, 9):
            b.truss((d * 23, y, 4), (d * 21, y * .55, 38), 2.6, 'metal_painted')
        b.box((3.4, 26, 2.4), (d * 23, 0, 3.6), 'metal_painted', bevel=.2, tint=.45)
        for y in (-11, -8, 8, 11):
            b.cyl(1.7, 1.5, (d * 23, y, 1.7), 'rubber', rot=(0, 90, 0), segs=16, bevel=.12)
            b.cyl(.8, 1.7, (d * 23, y, 1.7), 'metal_painted', rot=(0, 90, 0), segs=10)
        b.box((3, 4, 3), (d * 23, 0, 7), 'metal_plate', bevel=.15)
        b.beam((d * 22, -8, 12), (d * 22, 8, 12), .8, 'metal_plate', bevel=0)
    for y in (-4.5, 4.5):
        b.truss((-27, y, 39), (27, y, 39), 3.4, 'metal_painted')
    b.box((9, 13, 3.2), (3, 0, 42.4), 'metal_painted', bevel=.2, tint=.35)
    b.box((4, 3.4, 3.2), (-12, -6.8, 36), 'glass', bevel=.1)
    b.box((4.4, 3.8, .4), (-12, -6.8, 37.8), 'metal_painted', bevel=.05)
    for x in (-24, -8, 8, 24):
        b.box((1.2, .5, .5), (x, -6.4, 37), 'glow2', bevel=0)
    for x in (1, 5):
        b.cyl(1.2, 9, (x, 0, 41), 'rust', rot=(90, 0, 0), segs=14)

def pinza(b):
    """la pinza que baja: marco con cuatro garras; z = 0 es el techo que agarra"""
    b.box((7.6, 13, .9), (0, 0, 2.4), 'metal_painted', bevel=.12, tint=.5)
    b.box((3, 5, 1.8), (0, 0, 3.7), 'metal_plate', bevel=.15)
    for d in (-1, 1):
        for y in (-5.4, 5.4):
            b.beam((d * 3.6, y, 2.4), (d * 4.4, y, -.6), .7, 'metal_painted', tint=.4)
            b.beam((d * 4.4, y, -.6), (d * 3.5, y, -1.7), .6, 'rust')
            b.rod((d * 2.2, y, 3), (d * 4.2, y, .8), .18, 'steel')
        for y in (-3, 3):
            b.rod((d * 1.6, y, 4), (d * 1.6, y, 34), .14, 'steel', segs=6)
        b.box((.3, 9, .3), (d * 3.85, 0, 2.4), 'glow2', bevel=0)

def vagon(b):
    """vagón de viajeros blindado, 30 m, para correr por el techo: el techo plano queda en z = 7.9"""
    b.box((6.4, 29, 4.6), (0, 0, 5.4), 'metal_painted', bevel=.35, tint=.5)
    b.box((6.7, 29.3, .35), (0, 0, 7.72), 'metal_plate', bevel=.05, tint=.6)
    for d in (-1, 1):
        for k in range(8):
            y = -12.2 + k * 3.5
            b.box((.16, 2.0, 1.3), (d * 3.22, y, 6.1), 'glass' if k % 3 else 'glow2', bevel=0)
            b.box((.24, .3, 4.4), (d * 3.24, y + 1.75, 5.4), 'metal_painted', bevel=0, tint=.35)
        b.box((.3, 29, .5), (d * 3.25, 0, 4.6), 'rust', bevel=0)
        for y in (-10, -7.4, 7.4, 10):
            b.cyl(1.15, .5, (d * 2.5, y, 1.15), 'steel', rot=(0, 90, 0), segs=18, bevel=.06)
        for y in (-8.7, 8.7):
            b.box((.5, 5.6, .9), (d * 3.0, y, 1.6), 'metal_plate', bevel=.08)
    b.box((4, 28, .9), (0, 0, 2.6), 'metal_plate', bevel=0, tint=.3)
    for y in (-14.8, 14.8):
        b.box((1.8, .5, 2.6), (0, y, 4.8), 'rubber', bevel=.05)
        b.box((.7, 1.6, .6), (0, y * 1.02, 2.2), 'rust', bevel=.08)

def puente(b):
    """vano de 60 m de puente de celosía por el que pasan los dos trenes: paso libre de 34 × 26 m"""
    b.box((36, 60, 1.8), (0, 0, -1), 'metal_plate', bevel=0, tint=.35)
    for x in (-10, -6, 6, 10):
        b.box((.4, 60, .5), (x, 0, .1), 'steel', bevel=0)
    for d in (-1, 1):
        x = d * 18
        b.box((1.6, 60, 1.6), (x, 0, 0), 'rust', bevel=.05)
        b.box((1.6, 60, 1.6), (x, 0, 26), 'rust', bevel=.05)
        for k in range(5):
            y = -30 + k * 15
            b.box((1.1, 1.3, 26), (x, y, 13), 'rust', bevel=0, tint=.45)
            if k < 4:
                b.beam((x, y, 0), (x, y + 15, 26), .8, 'rust', bevel=0, tint=.5)
                b.beam((x, y + 15, 0), (x, y, 26), .8, 'rust', bevel=0, tint=.5)
    for k in range(5):
        b.box((36, 1.1, 1.3), (0, -30 + k * 15, 26), 'rust', bevel=0, tint=.45)
    for d in (-1, 1):
        for y in (-30, 30):
            b.box((5, 5, 60), (d * 18, y * .93, -31), 'concrete', bevel=.3, taper=(.8, .8))

def torreta(b):
    """torreta triple del Acorazado: 26 m de barbeta, cañones de 40 m hacia +y; gira sobre z"""
    b.lathe([(13, -5), (13, 0), (12.2, .6), (0, .6)], 'metal_plate', segs=28, angle=30, tint=.4)
    b.prism([(-11, -11), (11, -11), (12.5, -3), (8.5, 12), (-8.5, 12), (-12.5, -3)], 7, 'metal_painted', mat=M((0, 0, 4.4), (-90, 0, 0)), bevel=.5, tint=.5)
    b.box((16, 13, 1.4), (0, -2, 8.3), 'metal_painted', bevel=.3, tint=.4)
    for x in (-5.6, 0, 5.6):
        b.box((3.6, 3, 3.6), (x, 12, 4.6), 'rubber', bevel=.3)
        b.lathe([(1.35, 0), (1.35, 9), (1.05, 10), (.85, 34), (1.15, 34.5), (1.15, 37), (.6, 37), (.55, 30)], 'metal_plate', segs=14, mat=M((x, 12.5, 4.6), (-86, 0, 0)), angle=30, tint=.55)
    for d in (-1, 1):
        b.box((2.4, 4, 2), (d * 12.4, -5, 6), 'metal_plate', bevel=.2)
        b.box((.4, 5, .5), (d * 11.4, 3.5, 7), 'glow2', bevel=0)
    b.bolts([(cos(a) * 12.4, sin(a) * 12.4, .7) for a in [k * pi / 12 for k in range(24)]], .3)

def canon(b):
    """el gran cañón: el tubo es pista. 150 m de largo, 13 de ancho, con carril plano arriba (z = 0) y culata atrás"""
    b.lathe([(8.5, 0), (8.5, 26), (7, 30), (7, 60), (6.4, 62), (6.4, 142), (7.4, 143), (7.4, 150), (4.4, 150), (4.2, 120)], 'metal_plate', segs=28, mat=M((0, -75, -7.4), (-90, 0, 0)), angle=30, tint=.5)
    b.box((8, 146, 1.0), (0, 0, -.5), 'metal_painted', bevel=.08, tint=.45)
    for y in range(-60, 71, 13):
        b.lathe([(6.8, -.6), (7.3, -.5), (7.3, .5), (6.8, .6)], 'metal_painted', segs=28, mat=M((0, y, -7.4), (-90, 0, 0)), angle=30, tint=.35)
    for d in (-1, 1):
        b.cyl(1.3, 60, (d * 6.6, -40, -13), 'steel', rot=(90, 0, 0), segs=14)
        b.box((.4, 130, .3), (d * 3.9, 4, .1), 'glow2', bevel=0)

def cubierta(b):
    """tramo de 60 m de cubierta del Acorazado, 26 de ancho, piso en z = 0: brazolas, respiraderos y barandilla caída"""
    b.box((26, 60, 1.4), (0, 0, -.7), 'metal_plate', bevel=0, tint=.45)
    for y in range(-24, 25, 12):
        b.box((26.6, .8, 2.4), (0, y, -2.4), 'metal_plate', bevel=0, tint=.3)
    for d in (-1, 1):
        b.prism([(d * 13, -9), (d * 14.4, -1.5), (d * 13.4, .5), (d * 12.8, .5), (d * 12.4, -9)], 60, 'metal_painted', mat=M((0, 0, 0)), bevel=.08, tint=.5)
        for y in range(-27, 28, 6):
            b.box((.5, .5, 6), (d * 14.2, y, -4.6), 'metal_plate', bevel=0, tint=.35)
        for y in (-20, 4, 22):
            b.cyl(.9, 1.5, (d * 13.6, y, 1.0), 'metal_painted', segs=12, bevel=.15)
        b.tube([(d * 13.5, -30, -3), (d * 13.9, 0, -3.4), (d * 13.5, 30, -3)], [.5] * 3, 'brass', sides=8)
        for y in (-12, 13):
            b.box((.3, 1.6, .6), (d * 14.5, y, -1.5), 'glow2', bevel=0)

def chimenea(b):
    """chimenea del Acorazado: 14 × 20 m de planta y 46 de alto, inclinada hacia atrás"""
    def r(z, k, s):
        return [Vector((cos(a) * 7 * k, sin(a) * 10 * k + s, z)) for a in [i * 2 * pi / 18 for i in range(18)]]
    b.loft([r(0, 1.1, 0), r(8, 1, -.8), r(38, .92, -5), r(38.5, 1.06, -5), r(45, 1.06, -6), r(45, .9, -6), r(36, .8, -5)], 'metal_painted', cap=False, angle=30, tint=.5)
    for z in (12, 20, 28):
        b.loft([r(z, 1.0, -z / 8), r(z + .2, 1.05, -z / 8), r(z + 1.2, 1.05, -z / 8 - .15), r(z + 1.4, 1.0, -z / 8 - .2)], 'rust', cap=False, angle=30, tint=.4)
    for d in (-1, 1):
        b.tube([(d * 7, 5, 0), (d * 6.9, 1, 30), (d * 6.9, -2, 49)], [.7] * 3, 'steel', sides=10)
    b.loft([r(36.5, .8, -5), r(37, .1, -5)], 'glow2', cap=True)

# ------------------------------------------------------------------ el Acorazado en el horizonte: módulos de 120 m, siluetas gruesas
def rodaje(b, l, R=9, n=6):
    """dos filas de ruedas del tamaño de una casa, con su faldón"""
    for i in range(n):
        y = l * (i + .5) / n
        b.cyl(R, 9, (43, y, R), 'rubber', rot=(0, 90, 0), segs=18, bevel=.8)
        b.cyl(R * .55, 10.4, (43, y, R), 'metal_plate', rot=(0, 90, 0), segs=12, tint=.6)
        b.cyl(R * .2, 12, (43, y, R), 'rust', rot=(0, 90, 0), segs=8)
        b.beam((40, y, R), (38, y + l / n * .5, R * 2 + 6), 2.6, 'metal_plate', bevel=0)
    b.box((60, l, 14), (0, l / 2, R * 2), 'metal_plate', bevel=0, tint=.2)

def costado(z0=19, z1=64):
    return [(38, z0), (44, z0 + 10), (46, z0 + 13), (46, z0 + 18), (41, z0 + 22), (38, z1 - 4), (40, z1)]

def acz_medio(b):
    """tramo de casco: cinturón blindado, casamatas, portillos con luz y una torreta encima"""
    l = 120
    P = costado()
    b.loft([[Vector((x, y, z)) for x, z in P] + [Vector((-40, y, 64)), Vector((-40, y, 19))] for y in (0, l)], 'metal_plate', angle=20, tint=.45)
    rodaje(b, l)
    for y in range(0, l, 20):  # cuadernas y planchas del cinturón, cada una a su aire
        b.box((3, 2.2, 42), (41.5, y + 1, 41), 'metal_painted', bevel=0, tint=.35)
        b.box((2.4, 16.4, 12 + (y % 40) * .1), (46.6, y + 10.6, 34), 'metal_painted', bevel=.4, tint=.4 + (y * 7 % 30) / 100)
    for y in range(6, l, 5):
        if y % 20 > 3:
            b.box((.8, 1.8, 1.3), (39.2, y, 53.5), 'glow2' if (y * 13) % 7 < 4 else 'glass', bevel=0)
            if (y * 5) % 3:
                b.box((.8, 1.8, 1.3), (39.8, y, 47.5), 'glow2' if (y * 11) % 5 < 2 else 'glass', bevel=0)
    for y in (18, 58, 98):  # casamatas de costado
        b.lathe([(7, 0), (7, 5), (5.5, 7.5), (0, 8)], 'metal_painted', segs=14, mat=M((40, y, 55)), angle=30, tint=.5)
        b.cyl(.9, 17, (52, y + 3, 58), 'metal_plate', rot=(0, 86, 14), segs=8)
    b.box((84, l, 2), (0, l / 2, 64.6), 'metal_plate', bevel=0, tint=.35)
    # torreta de dos pisos con la batería apuntando a proa
    b.lathe([(17, 0), (17, 9), (15, 10)], 'metal_plate', segs=20, mat=M((12, 48, 65)), angle=30, tint=.4)
    b.prism([(-15, -15), (15, -15), (17, -4), (11, 17), (-11, 17), (-17, -4)], 11, 'metal_painted', mat=M((12, 48, 80), (-90, 0, 0)), bevel=.8, tint=.5)
    for x in (-7, 0, 7):
        b.lathe([(2.2, 0), (2.2, 12), (1.5, 14), (1.3, 50), (1.9, 50.5), (1.9, 54), (0, 54)], 'metal_plate', segs=10, mat=M((12 + x, 64, 80), (-83, 0, 0)), angle=30, tint=.55)
    for y in (94, 106):
        b.cyl(1.0, 26, (30, y, 78), 'metal_plate', segs=8, tint=.5)
        b.box((10, .8, .8), (30, y, 86), 'metal_plate', bevel=0)

def acz_isla(b):
    """castillo: puente escalonado, cofas, radares, dos chimeneas y grúas. Es lo que hace la silueta"""
    acz_casco_liso(b, 120)
    pisos = [(66, 60, 92, 20), (50, 44, 74, 40), (40, 34, 56, 62), (28, 26, 36, 84), (20, 20, 24, 108)]
    z = 65
    for i, (w, _, l, _z) in enumerate(pisos):
        h = (19, 20, 21, 23, 17)[i]
        y = 52 + i * 3
        b.box((w, l, h), (4, y, z + h / 2), 'metal_painted' if i % 2 else 'metal_plate', bevel=.8, tint=.45, taper=(.94, .92))
        b.box((w + 5, l + 5, 1.6), (4, y, z + h), 'metal_plate', bevel=0, tint=.3)
        for k in range(int(l / 5)):
            if (k * 7 + i) % 5 < 3:
                b.box((1, 2.4, 1.6), (4 + w / 2 * .985 + .2, y - l / 2 + 4 + k * 4.7, z + h * .62), 'glow2', bevel=0)
        for d in (-1, 1):
            b.cyl(3, 4, (4 + d * (w / 2 + 1), y + l / 2 - 4, z + h + 2.4), 'metal_painted', segs=10, tint=.4)
            b.cyl(.6, 12, (4 + d * (w / 2 + 1), y + l / 2 + 3, z + h + 3.4), 'metal_plate', rot=(-80, 0, 0), segs=6)
        z += h
    # visera del puente de mando, mástil y radar
    b.box((30, 6, 5), (4, 78, z - 8), 'glow', bevel=0)
    b.box((34, 9, 1.4), (4, 78, z - 4.6), 'metal_plate', bevel=.2)
    b.rod((4, 62, z), (4, 56, z + 62), 1.7, 'metal_plate', segs=8, r2=.6)
    for k, w in ((12, 34), (26, 24), (40, 16)):
        b.box((w, 1.4, 1.4), (4, 61 - k * .1, z + k), 'metal_plate', bevel=0)
        b.box((1.4, w * .8, 1.4), (4, 61 - k * .1, z + k + 1), 'metal_plate', bevel=0)
    b.box((2.2, 2.2, 2.2), (4, 56, z + 63), 'glow2', bevel=0)
    b.box((3, 26, 9), (8, 66, z + 9), 'metal_plate', rot=(0, 0, 24), bevel=.3)
    for y, h in ((14, 112), (-14 + 12, 98)):  # chimeneas inclinadas
        s = -14
        r = lambda zz, k, o: [Vector((6 + cos(a) * 11 * k, y + sin(a) * 9 * k + o, zz)) for a in [i * pi / 7 for i in range(14)]]
        b.loft([r(65, 1.25, 0), r(80, 1, s * .1), r(65 + h - 14, .9, s), r(65 + h - 14, 1.12, s), r(65 + h, 1.12, s * 1.15), r(65 + h, .85, s * 1.15), r(65 + h - 20, .7, s)], 'metal_painted', cap=False, angle=30, tint=.4)
        b.loft([r(65 + h - 8, .84, s * 1.05), r(65 + h - 7, .05, s)], 'glow2', cap=True)

def acz_casco_liso(b, l):
    P = costado()
    b.loft([[Vector((x, y, z)) for x, z in P] + [Vector((-40, y, 64)), Vector((-40, y, 19))] for y in (0, l)], 'metal_plate', angle=20, tint=.45)
    rodaje(b, l)
    for y in range(0, l, 20):
        b.box((3, 2.2, 42), (41.5, y + 1, 41), 'metal_painted', bevel=0, tint=.35)
        b.box((2.4, 16.4, 13), (46.6, y + 10.6, 34), 'metal_painted', bevel=.4, tint=.4 + (y * 7 % 30) / 100)
    for y in range(6, l, 5):
        if y % 20 > 3:
            b.box((.8, 1.8, 1.3), (39.2, y, 53.5), 'glow2' if (y * 13) % 7 < 5 else 'glass', bevel=0)
    b.box((84, l, 2), (0, l / 2, 64.6), 'metal_plate', bevel=0, tint=.35)

def acz_popa(b):
    """la popa, por donde se ve que acaba: espejo con toberas y grúa de recogida. Crece hacia -y desde 0"""
    P = costado()
    f = lambda y, k, dz: [Vector((x * k, y, max(19 + dz, z))) for x, z in P] + [Vector((-40 * k, y, 64)), Vector((-40 * k, y, 19 + dz))]
    b.loft([f(-70, .72, 20), f(-40, .93, 6), f(0, 1, 0)], 'metal_plate', angle=20, tint=.45)
    b.box((80, 66, 2), (0, -34, 64.6), 'metal_plate', bevel=0, tint=.35)
    for x in (-24, -8, 8, 24):
        b.lathe([(4, 4), (5, 0), (7.4, -8), (8, -8), (6, 4)], 'steel', segs=16, mat=M((x, -70, 50), (-90, 0, 0)), angle=40)
        b.lathe([(0, 1), (5, 1)], 'glow2', segs=12, mat=M((x, -69, 50), (90, 0, 0)))
    for i in range(3):
        b.cyl(9, 9, (40, -8 - i * 17, 9), 'rubber', rot=(0, 90, 0), segs=18, bevel=.8)
        b.cyl(5, 10.4, (40, -8 - i * 17, 9), 'metal_plate', rot=(0, 90, 0), segs=12)
    b.truss((24, -30, 66), (30, -86, 104), 5, 'metal_painted')
    b.rod((30, -86, 104), (30, -86, 60), .6, 'steel')

NO = (None, None, None)
def P(fn, budget, **k): return dict(fn=fn, size=NO, budget=budget, ao_dist=k.pop('ao', 1.4), **k)
PIECES = {
    'cv_caja': P(caja, 1100, view=(1, -.6, .35)), 'cv_tren': P(tren, 900, view=(1, -.6, .35)), 'cv_lona': P(lona, 900, view=(1, -.6, .35)), 'cv_cisterna': P(cisterna, 1300, view=(1, -.6, .35)),
    'cv_plata': P(plata, 1500, view=(1, -.6, .35)), 'cv_volquete': P(volquete, 1100, view=(1, -.6, .35)), 'cv_barcaza': P(barcaza, 1500, view=(1, -.6, .35)),
    'cv_caja_cola': P(caja_cola, 1700, view=(.4, -1, .3)), 'cv_cisterna_cola': P(cisterna_cola, 1700, view=(.4, -1, .3)), 'cv_plata_cola': P(plata_cola, 1900, view=(.4, -1, .3)), 'cv_barcaza_cola': P(barcaza_cola, 3400, view=(.4, -1, .3)),
    'cv_cabeza': P(cabeza, 2600, view=(.6, 1, .35)), 'cv_ejes': P(ejes, 500, view=(1, -.6, .35)), 'cv_rueda': P(rueda, 620, view=(1, -.5, .3)), 'cv_escape': P(escape, 850, view=(1, -.6, .35)),
    'cv_torre': P(torre, 1600, ao=2), 'cv_molino': P(molino, 700, ao=3), 'cv_aspas': P(aspas, 400, ao=2, view=(.3, 1, .1)), 'cv_paso': P(paso, 1300, ao=3),
    'cv_grua': P(grua, 5200, ao=3), 'cv_pinza': P(pinza, 1400), 'cv_vagon': P(vagon, 2200), 'cv_puente': P(puente, 1800, ao=4),
    'cv_torreta': P(torreta, 2600, ao=4), 'cv_canon': P(canon, 2600, ao=4), 'cv_cubierta': P(cubierta, 1900, ao=3), 'cv_chimenea': P(chimenea, 1500, ao=5),
    'cv_acz_medio': P(acz_medio, 4200, ao=10, view=(1, -.5, .25)), 'cv_acz_isla': P(acz_isla, 5200, ao=12, view=(1, -.5, .25)), 'cv_acz_popa': P(acz_popa, 1700, ao=10, view=(1, -.6, .25)),
}
if __name__ == '__main__':
    run_group('convoy', PIECES)
