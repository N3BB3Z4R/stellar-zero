"""Armazones: reforzada (1), acorazada (2) y bestia (3). Cada uno lleva lo del anterior y añade lo suyo."""
from pz_base import *

def costilla(b, W=1.0, H=1.18):
    """arco de tubo sobre el lomo, en el plano XZ, con pies soldados al casco"""
    p = [(W, 0, .42), (W * .99, 0, .72), (W * .74, 0, H * .96), (W * .34, 0, H), (-W * .34, 0, H), (-W * .74, 0, H * .96), (-W * .99, 0, .72), (-W, 0, .42)]
    b.tube(p, .085, 'sandstone', 8)
    b.tube([(x * .93, .07, z - .05) for x, y, z in p], .03, 'steel', 6)
    for s in (1, -1):
        b.box((.26, .34, .05), (s * W, 0, .44), 'metal_plate')
        b.bolts([(s * W + d, e, .47) for d in (-.08, .08) for e in (-.12, .12)], .026)
        cordon(b, [(s * W - .1, -.18, .47), (s * W + .1, -.18, .47)])
        b.beam((s * W * .74, -.075, H * .97), (s * W * .98, -.075, .74), .035, 'glow', bevel=0)
        parche(b, (s * W * .88, 0, H * .72), (s * .8, -.1, .5), .3, .24, 'rust' if s > 0 else 'metal_painted', 8)

def hombrera(b):
    """chapa curva, remachada y doblada a golpes, sobre el arranque del ala; hacia +X"""
    R = []
    for i in range(5):
        u = i / 4
        R.append([Vector((.0 + u * .78, y - .16 * u, z + .16 * sin(u * 2.2) - .10 * u)) for y, z in ((.42, 0), (.36, .05), (-.40, .05), (-.52, -.02), (-.40, 0), (.36, 0))])
    b.loft(R, 'metal_painted', angle=30)
    b.bolts([(u * .78, y - .16 * u, .055 + .16 * sin(u * 2.2) - .10 * u) for u in (.12, .5, .88) for y in (.3, -.34)], .03)
    parche(b, (.42, -.12, .15), (.1, 0, 1), .32, .26, 'rust', 14)
    numero(b, '4', (.18, .02, .135), (-.3, 0, 1), .26, 'coral', 0)
    b.beam((.05, -.50, .06), (.72, -.64, .07), .04, 'glow', bevel=0)

def jaula(b):
    """larguero de tubo de la popa al morro por un costado"""
    p = [(1.0, -1.7, .95), (1.04, -.75, 1.02), (.98, .3, .96), (.80, 1.2, .78), (.52, 2.05, .56)]
    b.tube(p, .058, 'metal_painted', 8)
    b.tube([(x + .10, y, z - .20) for x, y, z in p], .042, 'steel', 6)
    for (x, y, z), s in zip(p, ('coral', 'steel', 'steel', 'coral', 'steel')):
        b.beam((x, y, z), (x + .10, y + .12, z - .20), .05, s, bevel=0)
        b.beam((x, y, z), (x - .12, y, z - .42), .05, 'metal_plate', bevel=0)
    franjas(b, (1.05, -1.6, 1.02), (1.09, -.8, 1.09), .07, 7, .05)

def foco(b):
    """faro que mira adelante; por detrás, carcasa con piloto"""
    b.lathe([(0, -.16), (.07, -.15), (.13, -.02), (.145, .08), (.13, .10), (.11, .06), (0, .05)], 'metal_painted', 12, mat=M((0, 0, 0), ADEL))
    b.lathe([(0, .075), (.105, .075), (.105, .06), (0, .06)], 'snow', 12, mat=M((0, 0, 0), ADEL))
    b.lathe([(0, -.185), (.04, -.18), (.045, -.15), (0, -.15)], 'glow', 8, mat=M((0, 0, 0), ADEL))
    b.beam((0, 0, -.12), (0, 0, -.26), .04, 'steel', bevel=0)

def barra_focos(b):
    b.beam((-.42, 0, 0), (.42, 0, 0), .06, 'metal_plate')
    b.beam((0, 0, 0), (-.25, .1, -.5), .055, 'sandstone')

def coraza(b):
    """faldón de chapas solapadas en el costado; cuelga del larguero"""
    for i in range(4):
        y = -.95 + i * .52
        s = ('metal_plate', 'coral', 'metal_painted', 'rust')[i]
        o = .03 * (i % 2)
        v = [(1.06 + o, y - .30, .90), (1.06 + o, y + .28, .90 - .05 * i), (1.30 + o, y + .25, .46), (1.34 + o, y - .24, .42), (1.32 + o, y - .30, .5)]
        n = Vector((.05, 0, .025))
        b.add([Vector(p) + n for p in v] + v, [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(i_, (i_ + 1) % 5, (i_ + 1) % 5 + 5, i_ + 5) for i_ in range(5)], s)
        b.bolts([Vector(p) + n * 1.05 + Vector((.02, 0, 0)) for p in ((1.09 + o, y - .2, .83), (1.09 + o, y + .18, .81), (1.27 + o, y - .16, .52))], .028, (.85, 0, .45))
    cordon(b, [(1.12, -1.2, .88), (1.12, 1.0, .80)])

def cresta(b):
    """espina de púas de chapa, que mengua hacia la popa"""
    for i in range(4):
        y, h = -.75 - i * .36, .42 - i * .05
        for s in (1, -1):
            b.add([(s * .52, y + .16, .92), (s * .56, y - .16, .92), (s * (.62 + .1), y - .30, .98 + h), (s * .60, y + .16, .92), (s * .64, y - .16, .92)], [(0, 1, 2), (3, 2, 4), (0, 2, 3), (1, 4, 2), (0, 3, 4, 1)], 'steel' if i % 2 else 'metal_painted')

def trofeo(b):
    """cabeza de merodeador clavada en una pica: careta partida, ojo apagado y cuernos de cable"""
    b.rod((0, 0, -.9), (0, 0, .30), .045, 'rust')
    b.lathe([(0, -.24), (.16, -.20), (.27, -.02), (.25, .14), (.12, .26), (0, .28)], 'metal_plate', 10, mat=M((0, 0, .32), (10, 0, 0)))
    b.add([(-.24, -.18, .28), (.24, -.18, .28), (.12, -.34, .05), (-.12, -.34, .05), (-.20, -.02, .2), (.20, -.02, .2), (.10, -.12, .02), (-.10, -.12, .02)], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'metal_painted')
    for s in (1, -1):
        b.lathe([(0, .02), (.055, .02), (.07, -.01), (0, -.02)], 'glow' if s > 0 else 'rubber', 8, mat=M((s * .11, -.245, .33), ATRAS))
        b.tube([(s * .20, 0, .42), (s * .40, .02, .50), (s * .48, -.04, .72)], [.06, .045, .008], 'steel', 6)
        b.tube([(s * .08, -.2, .06), (s * .10, -.24, -.14), (s * .06, -.2, -.3)], .02, 'rubber', 4)
    b.bolts([(x, -.26, .16) for x in (-.09, 0, .09)], .025, (0, -1, 0))

def banderin(b):
    """pendón roto que ondea hacia atrás desde el origen"""
    n = 5
    v = []
    for i in range(n + 1):
        u = i / n
        for z in (.0, -.42 + .20 * u + (.06 if i % 2 else 0)):
            v.append((.05 * sin(u * 5), -u * .95, z - .06 * u))
    f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]
    b.add([(x + .008, y, z) for x, y, z in v] + [(x - .008, y, z) for x, y, z in v], f + [tuple(q + len(v) for q in reversed(g)) for g in f], 'fabric', recalc=False)

def mastil(b, H=1.0):
    b.tube([(0, 0, 0), (.02, -.05, H * .6), (.05, -.16, H)], [.04, .03, .015], 'steel', 6)
    b.box((.06, .06, .06), (.05, -.16, H + .03), 'snow')

def colmillo(b):
    """púa grande de viga afilada, hacia +X y atrás"""
    b.tube([(0, 0, 0), (.45, -.12, .06), (.95, -.55, .30)], [.13, .10, .01], 'metal_painted', 6)
    b.lathe([(.15, -.05), (.17, 0), (.15, .05), (.12, 0)], 'glow', 10, mat=M((.12, -.02, .01), (0, 80, 0)), closed=True)
    parche(b, (.2, -.05, .12), (0, 0, 1), .22, .16, 'rust', 20)

def armazon():
    P = 'armazon'
    # 1: dos costillas detrás de la cabina y una hombrera por ala
    nodo(P, 123, 'b', 'fijo', 0, costilla, (0, -.62, 0))
    nodo(P, 123, 'b', 'fijo', 0, con(costilla, W=1.0, H=1.10), (0, -1.75, .04))
    nodo(P, 123, 'wm', 'fijo', 0, hombrera, (1.02, .02, .62), (0, 4, 0))
    # 2: jaula hasta el morro, faldones y focos
    nodo(P, 23, 'bm', 'fijo', 0, jaula)
    nodo(P, 23, 'bm', 'fijo', 0, coraza)
    nodo(P, 23, 'bm', 'fijo', 0, barra_focos, (1.42, .35, 1.22), (0, -8, 0))
    for x in (-.32, 0, .32):
        nodo(P, 23, 'bm', 'fijo', 0, foco, (1.42 + x, .35, 1.36 + x * .14), (4, 0, 0), .95)
    # 3: púas, trofeos y pendones
    nodo(P, 3, 'bm', 'fijo', 0, cresta)
    nodo(P, 3, 'bm', 'fijo', 0, trofeo, (1.72, -.8, 1.80), (0, 24, 0), 1.2)
    nodo(P, 3, 'wm', 'fijo', 0, colmillo, (1.75, -1.0, .70), (0, 0, 0), 1.6)
    nodo(P, 3, 'wm', 'fijo', 0, colmillo, (1.65, -.2, .62), (0, 0, 16), 1.2)
    m = nodo(P, 3, 'bm', 'fijo', 0, con(mastil, H=1.5), (1.05, -1.9, .95), (0, 16, 0))
    nodo(P, 3, 'bm', 'pende', 0, banderin, (1.48, -2.06, 2.38), (0, 0, 0), 1.6)

TODAS = [armazon]
