"""Mundo 1, arquitectura de la pista: módulos que `src/render/arquitectura.ts` repite y dobla con la curva.
x hacia fuera (o a la derecha), y hacia delante, z arriba; z = 0 es la cara que se pisa. Nada sube de 0,38 m junto a la calzada."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

L = 12.0  # largo del módulo de labio: todo lo que ondula lleva un número entero de vueltas, para que case con el siguiente

def onda(y, *fa):
    return sum(a * sin(2 * pi * k * y / L + p) for k, a, p in fa)

def bola(b, p, r, slot, alto=1.0):
    v, f = b.ico(1)
    b.add([Vector((q.x * r, q.y * r, q.z * r * alto)) for q in v], f, slot, mat=M(tuple(p)), angle=80)

def cuerno(b, pts, radios, slot='coral', sides=6, punta=None, **kw):
    b.tube(pts, radios, slot, sides=sides, angle=70, **kw)
    if punta:
        bola(b, pts[-1], punta, 'glow2', 1.25)

def labio(b, fase, polipos):
    """borde de concha: festón que se abre hacia fuera, con costurones, y pólipos con luz en los senos"""
    n = 40
    filas = []
    for i in range(n + 1):
        y = L * i / n
        g = .05 if i % 2 else -.03                              # nervios de la valva
        fest = abs(sin(pi * 4 * y / L + fase)) ** .6            # cuatro valvas por módulo
        w = .66 + .62 * fest + onda(y, (1, .08, fase), (3, .05, 1)) + g * 1.4
        h = .21 + .12 * fest + onda(y, (2, .03, fase * 2))
        filas.append([Vector(p) for p in ((-.02, y, -.10), (.05, y, h * .55), (.26, y, h), (w * .62, y, h * .72 + g), (w, y, h * .2 - .06 + g),
                                          (w * .93, y, -.24), (w * .5, y, -.62 - .16 * fest), (-.02, y, -.72))])
    b.loft(filas, 'snow', angle=24, tint=.45, slot_fn=lambda c, nn: 'snow' if c.x < .2 and c.z > -.05 else 'coral')
    for y, x, r in polipos:
        for k, (dx, dy, m) in enumerate(((0, 0, 1), (.16, .3, .62))):
            q = Vector((x + dx, y + dy, .15))
            b.tube([q + Vector((0, 0, -.2)), q + Vector((.03, 0, .10 * m))], [r * m * .75, r * m * 1.02], 'coral', sides=6, angle=70, tint=.2)
            bola(b, q + Vector((.03, 0, .10 * m)), r * m * .86, 'glow2', .8)

def labio_a(b):
    labio(b, 0.0, [(1.5, .55, .19), (7.5, .6, .15)])

def labio_b(b):
    labio(b, .0, [(4.5, .55, .15), (10.5, .52, .20)])

def costilla(b, grande):
    """media costilla: sale de la espina (x 0, z -4) y se abre hasta el borde (x 8); lo que pasa de 8 asoma por fuera"""
    if grande:
        pts = [(0, 0, -4.3), (2.2, .1, -4.0), (4.6, .25, -3.1), (6.6, .3, -1.9), (8.2, .25, -.95), (9.7, .1, -.40), (11.1, -.3, .0), (12.0, -.9, .22)]
        cuerno(b, pts, [.62, .56, .5, .46, .42, .36, .24, .10], sides=7, punta=.2, tint=.75)
        cuerno(b, [(6.2, .3, -2.1), (7.4, 1.0, -2.2), (8.7, 1.7, -1.75), (9.6, 2.1, -1.1)], [.26, .2, .14, .07], sides=5, punta=.12, tint=.3)
        cuerno(b, [(4.4, .2, -3.1), (5.4, -.8, -3.8), (6.0, -1.3, -4.9)], [.26, .17, .05], sides=5, tint=.4)
        cuerno(b, [(8.4, .2, -.9), (9.4, 1.0, -.72), (10.1, 1.5, -.35)], [.17, .12, .06], sides=5, punta=.1, tint=.5)
    else:
        pts = [(0, 0, -3.8), (2.6, 0, -3.3), (5.2, .1, -2.3), (7.2, .15, -1.3), (8.8, .1, -.62), (10.3, -.3, -.12)]
        cuerno(b, pts, [.4, .36, .3, .27, .22, .06], sides=6, tint=.6)
        cuerno(b, [(5.2, .1, -2.3), (5.9, .6, -3.0), (6.2, .8, -3.7)], [.16, .1, .03], sides=4, tint=.35)

def costilla_g(b):
    costilla(b, True)

def costilla_p(b):
    costilla(b, False)

def rotura(b):
    """borde de salida, 8 m de ancho: la concha partida en lascas y ramas que cuelgan, siempre por debajo de lo que se pisa"""
    rng = random.Random(4)
    x = -4.0
    while x < 3.95:
        w = min(rng.uniform(.7, 1.5), 4 - x)
        l = rng.uniform(.25, 1.15)
        z = -.16
        g = rng.uniform(.2, .42)
        k = rng.uniform(.25, .75)
        b.add([(x, -.5, z), (x + w, -.5, z), (x + w, .02, z), (x + w * k, l, z - .3 * l), (x, .02, z),
               (x, -.5, z - g), (x + w, -.5, z - g), (x + w, 0, z - g), (x + w * k, l * .8, z - g * .5 - .4 * l), (x, 0, z - g)],
              [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 5, 6, 1), (1, 6, 7, 2), (2, 7, 8, 3), (3, 8, 9, 4), (4, 9, 5, 0)], 'snow', angle=25, tint=rng.uniform(.2, .8))
        x += w
    for i in range(6):
        x = -3.4 + i * 1.36 + rng.uniform(-.3, .3)
        q = Vector((x, -.2, -.6))
        d = Vector((rng.uniform(-.5, .5), rng.uniform(.5, 1.3), -1))
        largo = rng.uniform(1.0, 2.5)
        p1, p2 = q + d * largo * .45, q + Vector((d.x * 1.3, d.y * .75, -1.25)) * largo
        cuerno(b, [q, p1, p2], [.24, .16, .05], sides=5, punta=.12 if i % 3 == 1 else None, tint=rng.random())
        cuerno(b, [p1, p1 + Vector((rng.uniform(-.7, .7), .55, -.35))], [.11, .03], sides=4, tint=rng.random())

def boca(b):
    """borde de llegada, 8 m de ancho y de cara a quien viene (-y): labio encendido, y debajo la valva en abanico"""
    n = 32
    filas = []
    for i in range(n + 1):
        x = -4 + 8 * i / n
        f = abs(cos(pi * x / 2)) ** .5                          # valvas de 2 m, seno en ±1 y ±3
        filas.append([Vector(p) for p in ((x, .3, -.06), (x, -.05, -.05), (x, -.30 - .12 * f, -.16), (x, -.34 - .14 * f, -.34), (x, -.2, -.46), (x, .3, -.46))])
    b.loft(filas, 'snow', angle=50, tint=.6)
    b.loft([[Vector((x, -.30 - .02 * (k % 2), z)) for x, z in ((-4 + 8 * k / 16, -.44), (-4 + 8 * k / 16, -.72))] + [Vector((-4 + 8 * k / 16, .1, -.72)), Vector((-4 + 8 * k / 16, .1, -.44))] for k in range(17)], 'glow2', angle=50, tint=.9)
    # abanicos: nervios que bajan y se juntan
    for c in (-2, 2):
        m = 14
        fil = []
        for k in range(6):
            t = k / 5
            z = -.70 - 2.5 * t
            fil.append([Vector((c + (2.0 * (1 - t) ** .75 + .12) * (2 * i / m - 1), -.26 + 1.1 * t * t - (.16 if i % 2 else 0) * (1 - t * .6) - .3 * (1 - (2 * i / m - 1) ** 2) * (1 - t), z)) for i in range(m + 1)]
                       + [Vector((c, 1.2, z))])
        b.loft(fil, 'snow', angle=28, tint=.35, slot_fn=lambda q, nn: 'snow' if q.z > -1.5 else 'coral')
        bola(b, (c, .55, -3.15), .24, 'glow2')
    for x in (-3.9, 0, 3.9):
        cuerno(b, [(x, .2, -.6), (x * .98, -.25, -1.5), (x * .95, .1, -2.7), (x * .9, .5, -3.9)], [.3, .26, .17, .05], sides=5, tint=.5)

def muro(b):
    """bloque de 6 × 5 × 4,5 m (lo que choca): almeja gigante de cara a quien viene; la señal va en arco sobre el borde de la valva"""
    b.stone_block((5.9, 4.5, 4.35), (0, 2.65, 2.17), 'coral', res=.95, bevel=.5, amp=.3, seed=7)
    m, k = 30, 7
    fil = []
    for j in range(k + 1):
        t = j / k
        r = .35 + 3.95 * t
        fila = []
        for i in range(m + 1):
            a = radians(-88 + 176 * i / m)
            borde = 1 + (.035 if i % 2 else -.02) * t
            bulto = .62 * sin(pi * min(1, t * .6 + .12))
            fila.append(Vector((sin(a) * r * .715 * borde, .42 - bulto - (.05 + .11 * t if i % 2 else 0), .12 + max(.02, cos(a)) * r * borde)))
        fil.append(fila + [Vector((0, .95, .12 + r * .5))])
    b.loft(fil, 'snow', angle=24, tint=.9)
    b.tube([(-1.0, .1, .1), (-.4, -.22, .22), (.4, -.22, .22), (1.0, .1, .1)], [.2, .34, .34, .2], 'snow', sides=7, angle=60, tint=.7)
    for sg in (1, -1):                                          # racimos de pólipos en las esquinas y ramas que trepan
        for x, z, r, luz in ((2.62, .35, .42, 0), (2.2, .2, .3, 0), (2.78, 1.1, .34, 0), (2.5, .85, .17, 1), (2.72, 3.75, .36, 0), (2.35, 4.05, .3, 0), (2.62, 3.25, .16, 1), (1.95, 4.12, .13, 1)):
            bola(b, (sg * x, .12 - r * .5, z), r, 'glow2' if luz else 'coral')
        cuerno(b, [(sg * 2.75, .3, 3.6), (sg * 2.95, .2, 4.3), (sg * 2.7, .3, 4.85)], [.26, .17, .06], sides=6, tint=.4)
        cuerno(b, [(sg * 2.6, 4.4, .2), (sg * 2.85, 4.7, 2.2), (sg * 2.5, 4.5, 4.4)], [.5, .34, .2], sides=6, tint=.7)
    for i in range(7):
        bola(b, (-2.4 + i * .8, 1.0 + (i * 1.7) % 3.4, 4.2), .34 + .1 * (i % 3), 'coral')

def torax_l(b):
    """pared de túnel: 1,2 m de grueso (x 0 = cara de dentro), 5 m de largo y 5,7 de alto; costilla que se cierra en bóveda y membrana con luz"""
    H = 5.7
    b.box((.5, 5.0, H), (.72, 2.5, H / 2), 'coral', bevel=0, max_edge=2.0, tint=.2)
    pts = [(.62, 2.5, -.1), (.26, 2.5, .7), (.14, 2.45, 2.0), (.12, 2.5, 3.3), (-.02, 2.5, 4.0), (-.34, 2.5, 4.55), (-.95, 2.5, 4.95)]
    b.tube(pts, [.62, .46, .36, .34, .36, .36, .3], 'snow', sides=8, angle=60, tint=.8)
    b.tube([(1.3, 2.5, 0), (1.0, 2.5, 2.8), (1.15, 2.5, H)], [.5, .36, .4], 'coral', sides=6, angle=60, tint=.5)
    for y, z0, z1 in ((.55, 1.2, 3.3), (1.25, .9, 3.7), (3.75, .9, 3.7), (4.45, 1.2, 3.3)):  # agallas encendidas entre costillas, tumbadas hacia atrás
        b.tube([(.45, y - .35, z0), (.4, y - .05, lerp(z0, z1, .4)), (.4, y + .15, lerp(z0, z1, .75)), (.45, y + .3, z1)], [.03, .085, .07, .03], 'glow2', sides=5, angle=70, tint=.2)

def torax_t(b):
    """techo de túnel: 6 m de ancho, 1 de grueso (z 0 abajo) y 5 de largo; la costilla sigue por encima y remata en púas"""
    b.box((6.0, 5.0, .55), (0, 2.5, .42), 'coral', bevel=0, max_edge=2.0, tint=.2)
    b.tube([(-3 + 6 * i / 10, 2.5, .22 + .10 * cos(pi * (i / 10 - .5)) * 1.0) for i in range(11)], [.34] * 11, 'snow', sides=7, angle=60, tint=.6)
    b.tube([(-4.0 + 8 * i / 12, 2.5, .55 + .75 * sin(pi * i / 12)) for i in range(13)], [.34 + .2 * sin(pi * i / 12) for i in range(13)], 'snow', sides=7, angle=60, tint=.7)
    for x, h in ((-2.4, 1.0), (0, 1.7), (2.4, 1.0)):
        cuerno(b, [(x, 2.5, 1.0), (x * 1.08, 2.1, 1.2 + h * .6), (x * 1.12, 1.3, 1.2 + h)], [.34, .2, .06], sides=6, punta=.13, tint=.5)
    for x in (-1.5, 1.5):
        b.tube([(x, .3, .16), (x, 1.0, .10), (x, 1.75, .16)], [.03, .08, .03], 'glow2', sides=5, angle=70, tint=.2)

PIECES = {
    'arr_labio_a': dict(fn=labio_a, size=(None, None, None), budget=860, ao_dist=.8),
    'arr_labio_b': dict(fn=labio_b, size=(None, None, None), budget=860, ao_dist=.8),
    'arr_costilla_g': dict(fn=costilla_g, size=(None, None, None), budget=460, ao_dist=1.5, view=(.3, -1, .5)),
    'arr_costilla_p': dict(fn=costilla_p, size=(None, None, None), budget=140, ao_dist=1.5, view=(.3, -1, .5)),
    'arr_rotura': dict(fn=rotura, size=(None, None, None), budget=560, ao_dist=1, view=(.4, 1, .5)),
    'arr_boca': dict(fn=boca, size=(None, None, None), budget=1300, ao_dist=1, view=(.3, -1, .25)),
    'arr_muro': dict(fn=muro, size=(None, None, None), budget=2900, ao_dist=1.5, view=(.4, -1, .3)),
    'arr_torax_l': dict(fn=torax_l, size=(None, None, None), budget=800, ao_dist=1.5, view=(-1, -.5, .3)),
    'arr_torax_t': dict(fn=torax_t, size=(None, None, None), budget=900, ao_dist=1.5, view=(.4, -1, .4)),
}
if __name__ == '__main__':
    run_group('pista_w1', PIECES)
