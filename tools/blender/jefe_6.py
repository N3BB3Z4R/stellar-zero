"""6 · El Último Acreedor: calavera de hueso claro con levita negra de contable, que es su propia balanza; lleva el libro mayor abierto por la espalda. Quevedos, nariz de plumín, dentadura de teclas de máquina y la factura saliéndole de la boca; ábaco por costillas y capa de cadenas."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_espalda import *

BRAZO = lambda x: Vector((x, -3.4, 1.9 - .115 * x))      # la cruz de la balanza, vencida hacia +X
NEGRO, HUESO = 'basalt', 'snow'
D = 9.7   # altura de la calzada: las páginas del libro

def hueso(b, p, q, r, slot=HUESO):
    """hueso largo con sus dos cabezas"""
    p, q = Vector(p), Vector(q)
    d = (q - p).normalized()
    L = (q - p).length
    b.tube([p, p + d * L * .1, p + d * L * .25, p + d * L * .75, p + d * L * .9, q], [r * 1.35, r * 1.4, r * .8, r * .72, r * 1.25, r * 1.15], slot, sides=8, angle=50, tint=0)

def engranaje(b, m, R, n, w=.5, slot='brass', tint=0, radios=4, ascua=0):
    pol = []
    for i in range(n):
        a = 2 * pi * i / n
        for da, k in ((-.26, .86), (-.16, 1), (.16, 1), (.26, .86)):
            t = a + da * 2 * pi / n * 1.6
            pol.append((cos(t) * R * k, sin(t) * R * k))
    k = len(pol)
    inn = [(x * .66 * R / max(.01, sqrt(x * x + y * y)), y * .66 * R / max(.01, sqrt(x * x + y * y))) for x, y in pol]
    v = [(x, y, z) for z in (-w / 2, w / 2) for x, y in pol] + [(x, y, z) for z in (-w / 2, w / 2) for x, y in inn]
    f = []
    for i in range(k):
        j = (i + 1) % k
        f += [(i, j, j + k, i + k), (i + k, j + k, j + 3 * k, i + 3 * k), (i + 2 * k, i + 3 * k, j + 3 * k, j + 2 * k), (j, i, i + 2 * k, j + 2 * k)]
    b.add(v, f, slot, mat=m, angle=30, tint=tint, recalc=False)
    for i in range(radios):
        a = 2 * pi * i / radios + .3
        b.beam(m @ Vector((0, 0, 0)), m @ Vector((cos(a) * R * .7, sin(a) * R * .7, 0)), R * .16, slot, h=w * .6, bevel=0, tint=tint)
    b.lathe([(R * .22, -w * .8), (R * .22, w * .8), (0, w)], 'steel' if not ascua else 'glow2', 8, mat=m, tint=1 if ascua else 0)

def pavesa(b, m, s, slot, tint):
    """nave aplastada: fuselaje doblado, un ala, la tobera y la cabina rota"""
    r = b.rng
    j = lambda: r.uniform(-.12, .12)
    an = [[m @ (Vector((x * w + j(), y, z * h + k + j())) * s) for x, z in ((-1, 0), (-.6, .8), (.6, .8), (1, 0), (.5, -.6), (-.5, -.6))] for y, w, h, k in ((-2.4, .12, .1, .5), (-1.0, .55, .42, .1), (.3, .75, .5, 0), (1.5, .6, .55, .35))]
    b.loft(an, slot, angle=25, tint=tint)
    for sg in (1, -1):
        L = r.uniform(.9, 2.0)
        b.add([m @ (Vector(p) * s) for p in ((sg * .5, -.6, 0), (sg * .5, 1.1, .1), (sg * (.5 + L), 1.3, .5 * sg + j()), (sg * (.5 + L * .8), .5, .4 * sg), (sg * .5, 0, .28))], [(0, 1, 2, 3), (1, 0, 4), (2, 1, 4), (3, 2, 4), (0, 3, 4)], 'steel' if sg > 0 else slot, tint=tint if sg < 0 else 0)
    q = m @ Matrix.Translation((0, 1.55 * s, .4 * s)) @ base((0, 1, .25))
    b.lathe([(.34 * s, -.2), (.5 * s, .3 * s), (.42 * s, .3 * s), (0, .1 * s)], 'metal_plate', 7, mat=q, angle=30, tint=0)
    b.lathe([(.38 * s, .16 * s), (0, .18 * s)], 'glow2', 6, mat=q, tint=.4)
    b.add([m @ (Vector(p) * s) for p in ((-.3, -1.1, .4), (.3, -1.1, .4), (.35, -.2, .55), (-.35, -.2, .55), (0, -.6, .85))], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)], 'glass', tint=0)

CR = [(8.5, 1.4, 1.9), (8.1, 2.6, 3.5), (7.2, 3.5, 4.7), (5.6, 3.85, 5.1), (4.0, 3.6, 4.8), (2.7, 3.9, 4.75), (1.5, 3.3, 4.4), (.2, 2.7, 4.2), (-1.6, 2.6, 4.1), (-3.4, 2.4, 3.7), (-4.5, 1.5, 2.8)]
def craneo(z, a, k=1.0):
    q = sorted(CR)
    w, d = interp([(c[0], c[1]) for c in q], z), interp([(c[0], c[2]) for c in q], z)
    return Vector((cos(a) * w * k, -6.2 + sin(a) * d * k, z))

def en_grande(b, n0, c, k):
    for p in b.parts[n0:]:
        p.v = [c + (Vector(q) - c) * k for q in p.v]
    b.marcas = {m: (c + (v - c) * k, r * k) for m, (v, r) in b.marcas.items()}

def cuerpo(b):
    r = b.rng
    # calavera de hueso, grande: es lo que se lee de lejos
    n0 = len(b.parts)
    b.loft([[craneo(z, 2 * pi * i / 18) for i in range(18)] for z, _, _ in CR[::-1]], HUESO, angle=50, tint=0)
    for i in range(-2, 3):      # costuras del cráneo
        a = radians(-90 + i * 22)
        b.tube([craneo(z, a + .05 * (k % 2), 1.0) for k, z in enumerate((8.3, 7.9, 7.5, 7.1))], .1, 'rubber', sides=4)
    for sg in (1, -1):
        c = Vector((sg * 2.05, -10.75, 4.2))
        d = Vector((sg * .2, -1, -.02)).normalized()
        m = Matrix.Translation(c) @ base(d)
        # cuenca honda con un ojillo de ascua al fondo
        b.lathe([(1.6, -.8), (2.25, .05), (2.15, .4), (1.8, .3), (1.35, -.25), (0, -.4)], 'rubber', 16, mat=m, angle=40, tint=0)
        b.lathe([(1.06, -.2), (.9, .2), (0, .46)], 'glow2', 12, mat=m, tint=1)
        b.lathe([(.4, .28), (.3, .5), (0, .56)], 'glow', 8, mat=m, tint=1)
        b.marca('ojo_%d' % (1 if sg > 0 else 2), m @ Vector((0, 0, .5)), .95)
        # quevedos
        b.tube([m @ Vector((cos(2 * pi * i / 18) * 1.98, sin(2 * pi * i / 18) * 1.98, .8)) for i in range(18)], .24, 'brass', sides=6, closed=True, angle=60)
        # ceja afilada
        q = m @ Matrix.Rotation(radians(24 * sg), 4, 'Z')
        pol = [(-2.0, 1.15), (2.0, 1.0), (2.75, 1.9), (0, 2.0), (-1.9, 1.85)] if sg > 0 else [(2.0, 1.15), (1.9, 1.85), (0, 2.0), (-2.75, 1.9), (-2.0, 1.0)]
        b.add([q @ Vector((x, y, z)) for z in (.3, 1.35) for x, y in pol], [(4, 3, 2, 1, 0), (5, 6, 7, 8, 9)] + [(i, (i + 1) % 5, (i + 1) % 5 + 5, i + 5) for i in range(5)], 'metal_painted', bevel=.08, tint=1)
        # pómulo y carrillo hundido con rescoldo
        b.tube(cr([craneo(3.0, radians(-90 + sg * 28), 1.02), craneo(2.0, radians(-90 + sg * 50), 1.09), craneo(2.5, radians(-90 + sg * 82), 1.08)], 3), [.3, .55, .7, .75, .7, .55, .35], HUESO, sides=6, angle=60, tint=0)
        for k in range(3):
            z = .8 - k * .85
            p, q2 = craneo(z, radians(-90 + sg * 44), 1.01), craneo(z + .25, radians(-90 + sg * 72), 1.01)
            b.tube([p, (p + q2) / 2 + Vector((sg * .15, -.15, 0)), q2], [.06, .24, .06], 'rubber', sides=4, tint=0)
        b.bolts([craneo(6.4, radians(-90 + sg * t), 1.0) for t in (50, 66, 82)], .24, (sg, -.5, 0), 'brass')
    b.tube(cr([(-.35, -11.95, 4.5), (0, -12.2, 5.0), (.35, -11.95, 4.5)], 3), .2, 'brass', sides=5)
    cable(b, (4.1, -11.0, 4.0), (5.0, -6.4, -1.0), 1.4, .1, 'brass')
    # nariz de plumín
    N = [(-.72, 3.9), (.72, 3.9), (1.08, 2.7), (.62, 1.4), (.08, .1), (-.08, .1), (-.62, 1.4), (-1.08, 2.7)]
    nr = lambda x, z, e: Vector((x, -11.0 - 1.9 * (3.9 - z) / 3.8 + .9 * abs(x) - e, z))
    b.add([nr(x, z, 0) for x, z in N] + [nr(x * .9, z, .35) for x, z in N] + [nr(0, 3.9, .75), nr(0, 1.4, .7), nr(0, .15, .3)], [(8 + i, 8 + (i + 1) % 8, (i + 1) % 8, i) for i in range(8)] + [(9, 8, 16), (10, 9, 16, 17), (11, 10, 17), (12, 11, 17, 18), (8, 15, 17, 16), (15, 14, 17), (14, 13, 18, 17)], 'brass', angle=30, tint=0)
    b.tube([nr(0, 2.6, .85), nr(0, 1.4, .8), nr(0, .3, .42)], .09, 'rubber', sides=4)
    bola(b, nr(0, 2.8, .72), .27, 'rubber', 1)
    bola(b, nr(0, -.25, .2), .3, 'rubber', 1, (1, 1, 1.5))
    # boca: dentadura apretada de teclas
    B = Vector((0, -12.1, -2.1))
    boca_brasa(b, B, 5.7, 2.5, 1.9)
    for f_ in (0, 1):
        for i in range(7):
            if (f_, i) == (1, 5):
                continue
            x = (i - 3) * .78
            z = B.z + (.62 if f_ == 0 else -.6) * (1 - .05 * abs(i - 3))
            m = Matrix.Translation((x + r.uniform(-.04, .04), -12.75 + .05 * abs(i - 3) + r.uniform(-.1, .06), z)) @ base((x * .05, -1, r.uniform(-.1, .1)))
            b.lathe([(.22, -.7), (.22, -.1), (.42, -.08), (.42, .16), (.3, .22), (0, .16)], 'snow' if (f_, i) != (0, 2) else 'brass', 9, mat=m, angle=40, tint=0)
            b.beam(m @ Vector((-.14, 0, .2)), m @ Vector((.14, 0, .2)), .1, 'rubber', h=.06, bevel=0)
    # visera de contable
    vis = [radians(-160 + 140 * i / 12) for i in range(13)]
    V_ = [craneo(6.7, a, 1.03) for a in vis] + [craneo(6.7, a, 1.0) + Vector((cos(a) * 1.0, sin(a) * 1.9, -.3 + .3 * cos(a) ** 2)) for a in vis[::-1]]
    b.add(V_ + [p + Vector((0, 0, .26)) for p in V_], [tuple(range(25, -1, -1)), tuple(range(26, 52))] + [(i, (i + 1) % 26, (i + 1) % 26 + 26, i + 26) for i in range(26)], 'metal_painted', angle=40, tint=1)
    b.tube([craneo(6.9, 2 * pi * i / 18, 1.04) for i in range(18)], .32, 'fabric', sides=5, closed=True, tint=0)
    en_grande(b, n0, Vector((0, -7.0, 3.4)), 1.2)
    # la factura: tira de papel que no se acaba
    T = cr([(1.7, -11.6, -2.7), (1.9, -13.4, -2.9), (2.6, -14.1, -4.2), (4.0, -13.8, -6.0), (4.6, -13.2, -8.4), (6.0, -13.2, -9.8), (7.4, -13.3, -9.0)], 4)
    b.loft([[p + Vector((x * .85, y, -.12 * x)) for x, y in ((-1, -.05), (1, -.05), (1, .05), (-1, .05))] for p in T], 'snow', angle=60, tint=0)
    for i in range(5, len(T) - 5):
        p = T[i] + Vector((0, -.1, 0))
        w = .6 if i % 3 else .3
        b.add([p + Vector((x, 0, z - .12 * x)) for x, z in ((-.62, -.09), (-.62 + w * 1.9, -.09), (-.62 + w * 1.9, .09), (-.62, .09))], [(0, 1, 2, 3)], 'rubber' if i != len(T) - 6 else 'metal_painted', recalc=False, tint=0 if i != len(T) - 6 else 1)
    # espinazo, cuello y ábaco por costillas
    for i in range(9):
        z = -3.2 - i * .92
        b.lathe([(.7, -.4), (.95, -.2), (.95, .2), (.7, .4)], HUESO, 8, mat=M((0, -3.6 + .16 * i, z)), angle=40, tint=0)
        diente(b, (0, -3.0 + .16 * i, z), (0, 1, .3), 1.2, .35, HUESO, 4)
    for sg in (1, -1):
        b.box((.85, 1.1, 7.0), (sg * 4.5, -6.2, -7.2), 'metal_painted', bevel=.12, tint=1)
        b.bolts([(sg * 4.5, -6.8, z) for z in (-4.4, -7.2, -9.9)], .22, F, 'brass')
        for z in (-4.6, -7.6):
            hueso(b, (sg * .5, -3.4, z + .5), (sg * 4.3, -5.8, z), .42)
    for z in (-4.0, -10.4):
        b.box((10.2, 1.3, .8), (0, -6.2, z), NEGRO, bevel=.12, tint=0)
    for k in range(4):
        z = -5.0 - k * 1.45
        b.rod((-4.2, -6.2, z), (4.2, -6.2, z), .13, 'steel', 5)
        for i in range(8):
            x = -3.75 + i * .82 + (1.55 if i >= (3, 6, 2, 5)[k] else 0)
            b.lathe([(.2, -.36), (.62, -.08), (.62, .08), (.2, .36)], ('brass', 'metal_painted', 'brass', 'snow')[k] if (i + k) % 5 else 'glow2', 6, mat=Matrix.Translation((x, -6.2, z)) @ base((1, 0, 0)), angle=40, tint=1 if k == 1 else 0)
    # la cruz de la balanza: hombros
    for sg in (1, -1):
        b.loft([[BRAZO(sg * x) + Vector((0, y * d, z * h)) for y, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))][::sg] for x, d, h in ((0, .9, 1.35), (6, .75, 1.0), (13.6, .5, .55), (15.2, .6, .7))], NEGRO, bevel=.12, tint=0)
        b.tube([BRAZO(sg * x) + Vector((0, -.95 + .025 * x, 0)) for x in (4.6, 9, 14)], .22, 'brass', sides=5)
        remaches(b, BRAZO(sg * 5) + Vector((0, -.85, .55)), BRAZO(sg * 13) + Vector((0, -.6, .3)), 8, F, .16, 'brass')
        engranaje(b, Matrix.Translation(BRAZO(sg * 11.0) + Vector((0, -1.0, 0))) @ base(F), 1.25, 9, .5, 'brass', 0, 3)
        hueco(b, BRAZO(sg * 14.9) + Vector((0, -.4, -.3)), (sg * .5, -.7, -.6), 1.05, vigas=3, cables=3, petalos=5, brasas=3)
        # hombreras de levita
        c = BRAZO(sg * 6.0)
        b.loft([[c + Vector((x * w, y * d, z)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w, d in ((-1.6, 2.7, 1.9), (.2, 2.9, 2.1), (1.5, 2.0, 1.5))], 'metal_plate', bevel=.2, tint=0)
        hueco(b, BRAZO(sg * 8.0) + Vector((0, -.8, 1.2)), (sg * .1, -.35, 1), 1.25, vigas=4)
        # brazos: codos fuera, manguitos, y las manos cerradas sobre el sello
        S_, E = c + Vector((0, -1.0, -1.3)), Vector((sg * 8.0, -8.6, -6.4))
        H = Vector((sg * 2.5, -12.4, -7.6))
        hueso(b, S_, E, .62)
        hueso(b, E, H, .5)
        bola(b, E, .95, 'brass', 1)
        b.tube([E.lerp(H, .16), E.lerp(H, .3), E.lerp(H, .72), E.lerp(H, .78)], [.7, 1.05, .82, .6], 'fabric', sides=8, angle=50, tint=0)
        b.box((1.5, 1.3, 1.6), H + Vector((-sg * .3, 0, 0)), HUESO, bevel=.2, tint=0)
        for k in range(4):
            z = H.z + .85 - k * .56
            b.tube([H + Vector((-sg * .8, -.35, z - H.z)), Vector((sg * 1.25, -13.75 - .1 * (k % 2), z + .05)), Vector((sg * .25, -14.05, z - .06)), Vector((-sg * .45, -13.75, z - .22))], [.32, .3, .25, .06], HUESO if k != 1 else 'brass', sides=5, angle=50, tint=0)
        # capa de cadenas
        for k in range(5):
            x = 4.4 + k * 1.25
            p = BRAZO(sg * x) + Vector((0, 1.0, -.6))
            fin = -9.95 + max(0, k - 1) * 1.7 + (.9 if k % 2 else 0)
            cadena(b, p, (sg * (x + .5 + .12 * k), .8 + .25 * k, fin), .0, .56, slot='steel' if k % 3 else 'rust', g=.27)
            if k % 2 == 0:
                b.box((1.2, .5, 1.5), (sg * (x + .5 + .12 * k), .8 + .25 * k, fin - .5), 'metal_plate' if k % 4 else 'brass', bevel=0)      # candados
        for k in range(3):
            x = 5.0 + k * 1.75
            bandera(b, BRAZO(sg * x) + Vector((0, 1.9, -.4)), 3.3, 11.4 - k * 2.0, (1, .1 * sg, 0), (sg * .1, .12, -1), 'rubber', 5, tint=0)
        tobera(b, 1 if sg > 0 else 2, (sg * 3.0, 1.6, -8.6), 1.8, 2.4)
    # la caja fuerte a cuestas
    b.box((8.6, 8.6, 12.4), (0, 5.4, -.6), 'metal_plate', bevel=.5, tint=0)
    for z in (-5.2, 4.2):
        b.box((9.0, 9.0, .8), (0, 5.4, z), 'metal_painted', bevel=.1, tint=1)
    m = Matrix.Translation((0, 9.9, -.6)) @ base((0, 1, 0))
    b.lathe([(3.4, -.2), (3.4, .3), (3.0, .45), (0, .45)], 'steel', 16, mat=m, angle=30)
    for i in range(3):
        a = pi * i / 3
        b.rod(m @ Vector((cos(a) * 2, sin(a) * 2, .9)), m @ Vector((-cos(a) * 2, -sin(a) * 2, .9)), .2, 'brass', 5)
    # hueco de la aureola y del sello
    # sobre la caja, libros de cuentas apilados; el de arriba, abierto, es la calzada
    for k, (w, l, z, s, g) in enumerate(((11.0, 13.5, 6.3, 'moss', 3), (12.4, 14.5, 7.9, 'metal_painted', -2))):
        b.box((w - .5, l - .5, 1.2), (0, 5.0, z), 'snow', rot=(0, 0, g), bevel=0, tint=0)
        for e in (-.72, .72):
            b.box((w, l, .3), (0, 5.0, z + e), s, rot=(0, 0, g), bevel=.06, tint=1 if k else 0)
    hueco(b, (0, -12.0, -8.2), (0, -.6, -.8), 1.15, vigas=3, cables=3, petalos=5)
    def lados(b, sg, y, i):    # cantos de hojas, marcapáginas y monedas
        b.box((.5, 1.9, .9), (sg * 7.5, y, D - .75), 'snow', bevel=0, tint=0)
        if i % 2:
            bandera(b, (sg * 7.75, y, D - .3), 1.2, 3.4, (0, 1, 0), (sg * .25, 0, -1), 'fabric', 3, tint=0)
        else:
            for k in range(2):
                b.lathe([(.62, -.13), (.62, .13), (0, .13)], 'brass', 8, mat=Matrix.Translation((sg * (7.9 + .12 * k), y + .1 * k, D + .1 + .27 * k)), angle=30)
    calzada(b, D, -7.4, 12.6, ('snow', 'sandstone'), 'metal_painted', costilla='brass', baja=2.4, adorno=lados, herida=(0, -.4, 2.0))

def platillo(sg):
    """platillo cargado de naves aplastadas; el de +X pesa más y cuelga más bajo"""
    def f(b):
        r = b.rng
        top = BRAZO(sg * 14.6) + Vector((0, -.6, -.4))
        C = Vector((sg * 14.2, -4.6, -7.8 if sg > 0 else -4.4))
        R = 3.35
        b.lathe([(.42, .9), (.6, .5), (.6, -.3), (.3, -.7)][::-1], 'brass', 9, mat=M(top), angle=30)
        b.tube([top + Vector((cos(a) * .7, 0, sin(a) * .7 - 1.1)) for a in [2 * pi * i / 10 for i in range(10)]], .2, 'steel', sides=5, closed=True)
        b.lathe([(0, -1.5), (1.1, -1.42), (2.3, -1.0), (3.1, -.35), (R, .1), (R + .22, .18), (R + .18, .42), (R - .1, .36), (2.9, -.1), (2.0, -.6), (0, -.85)], 'brass', 20, mat=M(C), angle=50, tint=0)
        b.lathe([(.6, -1.6), (.45, -2.0), (.2, -2.6), (0, -2.7)][::-1], 'brass', 8, mat=M(C), angle=40)
        b.tube([C + Vector((cos(2 * pi * i / 20) * (R + .1), sin(2 * pi * i / 20) * (R + .1), .3)) for i in range(20)], .2, 'metal_painted', sides=5, closed=True, tint=1)
        for i in range(4):
            a = 2 * pi * i / 4 + pi / 4
            cadena(b, top + Vector((0, 0, -1.7)), C + Vector((cos(a) * R, sin(a) * R, .4)), .05, .42, slot='steel' if i % 2 else 'brass', g=.28)
        n = 6 if sg > 0 else 3
        for i in range(n):
            a = 2 * pi * i / n * (1 if i < 4 else 1.4) + .5
            k = 1.55 if i < 4 else .5
            m = Matrix.Translation(C + Vector((cos(a) * k, sin(a) * k, .35 + .3 * (i % 2) + (1.5 if i >= 4 else 0)))) @ Matrix.Rotation(r.uniform(0, 6.3), 4, 'Z') @ Matrix.Rotation(r.uniform(-1.1, 1.1), 4, 'X') @ Matrix.Rotation(r.uniform(-1, 1), 4, 'Y')
            pavesa(b, m, r.uniform(.95, 1.25), ('snow', 'metal_painted', 'rust', 'steel')[i % 4], 1 if i % 4 == 1 else 0)
        if sg < 0:      # en el otro lado, un saco de monedas que no engaña a nadie
            b.lathe([(0, 0), (1.3, .1), (1.6, .9), (1.25, 1.9), (.5, 2.4), (.75, 2.9), (0, 2.8)], 'sandstone', 10, mat=M(C + Vector((.6, -1.2, -.3))), angle=60, tint=0)
            b.tube([C + Vector((.6 + cos(i) * .55, -1.2 + sin(i) * .55, 2.1)) for i in range(6)], .13, 'metal_painted', sides=4, closed=True, tint=1)
            for i in range(9):
                b.lathe([(.4, -.07), (.4, .07), (0, .07)], 'brass', 8, mat=Matrix.Translation(C + Vector((r.uniform(-2.2, 2.4), r.uniform(-2.6, -1.4), .25 + r.uniform(0, .3)))) @ base((r.uniform(-.6, .6), -.7, r.uniform(.2, 1))), angle=30)
        chapa(b, [(-.8, -.6), (.8, -.6), (.95, .5), (0, .95), (-.95, .5)], C + Vector((0, -R - .1, -.8)), (0, -1, -.35), .16, 'metal_painted', bevel=0, tint=1)
        numero(b, '6', C + Vector((0, -R - .3, -.8)), (0, -1, -.35), .95)
    f.__name__ = 'platillo'
    return f

def reloj(sg):
    """reloj de estación reventado: cristal roto, agujas dobladas, muelle fuera"""
    def f(b):
        r = b.rng
        C = BRAZO(sg * 8.6) + Vector((sg * .3, -1.4, 4.7))
        d = Vector((sg * .12, -1, .04)).normalized()
        m = Matrix.Translation(C) @ base(d, -12 * sg)
        R = 2.35
        b.lathe([(R * .8, 1.5), (R, 1.3), (R * 1.02, 0), (R * 1.12, -.25), (R * 1.12, -.6), (R * .96, -.7), (R * .94, -.2)][::-1], NEGRO, 20, mat=m @ Matrix.Rotation(pi, 4, 'X'), angle=35, tint=0)
        b.lathe([(R * .93, .24), (0, .3)], 'snow', 20, mat=m, tint=0)
        b.tube([m @ Vector((cos(2 * pi * i / 20) * R * 1.08, sin(2 * pi * i / 20) * R * 1.08, .55)) for i in range(20)], .24, 'metal_painted', sides=5, closed=True, tint=1)
        for i in range(12):
            a = 2 * pi * i / 12
            L = .55 if i % 3 == 0 else .32
            b.beam(m @ Vector((cos(a) * R * .84, sin(a) * R * .84, .34)), m @ Vector((cos(a) * (R * .84 - L), sin(a) * (R * .84 - L), .36)), .22 if i % 3 == 0 else .13, 'rubber', h=.1, bevel=0)
        # el boquete: se ven las ruedas y el fuego
        h = m @ Matrix.Translation((sg * .85, -.65, .28))
        b.lathe([(1.15, .1), (.95, .22), (.7, .14), (0, .1)], 'lava', 7, mat=h, angle=20, tint=0)
        b.lathe([(.68, .16), (0, .19)], 'glow2', 7, mat=h, tint=.6)
        engranaje(b, h @ Matrix.Translation((.15, .1, .32)), .8, 8, .2, 'brass', 0, 3)
        for i in range(5):
            a = i * 1.35
            b.tube([h @ Vector((cos(a) * 1.0, sin(a) * 1.0, .2)), h @ Vector((cos(a + .1) * 1.6, sin(a + .1) * 1.6, .2)), h @ Vector((cos(a - .1) * 2.1, sin(a - .1) * 2.1, .2))], [.07, .05, .02], 'rubber', sides=3)
        for a, L, w in ((radians(118), 2.0, .3), (radians(35), 1.45, .38)):
            b.tube([m @ Vector((0, 0, .5)), m @ Vector((cos(a) * L * .6, sin(a) * L * .6, .55)), m @ Vector((cos(a + .22) * L, sin(a + .22) * L, .95))], [w * .5, w, .04], 'metal_painted', sides=4, tint=1)
        b.lathe([(.36, .3), (.3, .75), (0, .8)], 'brass', 8, mat=m)
        q = [h @ Vector((.2 + cos(i * .9) * .42 + .1 * i, -.5 - .16 * i + sin(i * .9) * .42, .5 + .1 * i)) for i in range(20)]
        b.tube(q, .1, 'steel', sides=3)
        # campanas y martillo
        for s in (1, -1):
            p = m @ Vector((s * 1.45, R * 1.05, -.5))
            e = (m.to_3x3() @ Vector((s * .45, 1, 0))).normalized()
            b.rod(p, p + e * .8, .15, 'steel', 5)
            b.lathe([(1.05, 0), (1.0, .4), (.65, .8), (.16, .95), (.16, 1.2), (0, 1.25)], 'brass', 12, mat=Matrix.Translation(p + e * .5) @ base(e), angle=50, tint=0)
        b.beam(m @ Vector((0, R, -.5)), m @ Vector((.15, R + 1.3, -.5)), .2, 'steel', bevel=0)
        b.box((.8, .45, .45), m @ Vector((.15, R + 1.35, -.5)), 'steel', bevel=0)
        b.box((2.6, 2.0, 1.0), C + Vector((-sg * .3, .6, -2.8)), 'metal_plate', bevel=.14)
        for s in (1, -1):
            b.rod(m @ Vector((s * 1.6, -R * .8, -.6)), C + Vector((s * 1.2, .5, -3.0)), .3, 'brass', 6)
    f.__name__ = 'reloj'
    return f

def aureola(b):
    """medio anillo de engranaje partido: la santidad del que cobra"""
    r = b.rng
    O = Vector((0, -.6, 5.45))
    a0, a1, N = -24, 172, 28
    P_ = lambda a, k, y: O + Vector((cos(radians(a)) * k, y, sin(radians(a)) * k))
    AA = [lerp(a0, a1, i / N) for i in range(N + 1)]
    b.loft([[P_(a, 6.35, -.5), P_(a, 7.15, -.65), P_(a, 7.15, .65), P_(a, 6.35, .5)] for a in AA], 'brass', angle=30, tint=0)
    b.tube([P_(a, 5.85, 0) for a in AA[1:-2]], .16, 'steel', sides=4)
    for i in range(16):     # dientes; alguno falta
        a = lerp(a0 + 5, a1 - 5, i / 15)
        if i in (4, 11):
            continue
        b.loft([[P_(a - w, k, -d), P_(a + w, k, -d), P_(a + w, k, d), P_(a - w, k, d)] for k, w, d in ((7.05, 3.6, .55), (8.3, 2.3, .4))], 'metal_painted' if i % 3 == 0 else NEGRO, angle=25, tint=1 if i % 3 == 0 else 0)
    for i in range(8):      # rayos
        a = lerp(a0 + 14, a1 - 12, i / 7)
        b.tube([P_(a, 1.9, .3), P_(a, 6.4, 0)], [.26, .12], 'steel' if i % 2 else 'brass', sides=4)
    for a, s in ((a0, -1), (a1, 1)):       # los extremos rotos, al rojo
        c = P_(a, 6.75, 0)
        t = Vector((-sin(radians(a)), 0, cos(radians(a)))) * s
        for k in range(5):
            q = c + Vector((cos(radians(a)) * (k - 2) * .2, r.uniform(-.4, .4), sin(radians(a)) * (k - 2) * .2))
            b.tube([q - t * .2, q + t * r.uniform(.5, 1.5)], [.26, .03], 'glow2' if k % 2 else 'brass', sides=4, tint=1)
    for i in range(5):      # lamparitas de aureola
        a = 20 + 32 * i
        b.lathe([(.36, -.1), (.36, .15), (0, .45)], 'glow2', 8, mat=Matrix.Translation(P_(a, 6.75, -.6)) @ base(F), tint=1)
    cadena(b, P_(150, 6.3, -.2), P_(168, 6.4, -.2) + Vector((0, 0, -3.6)), .3, .4)
    m = Matrix.Translation(P_(168, 6.4, -.2) + Vector((0, 0, -4.4))) @ base(F)      # colgando, el trozo que falta
    b.add([m @ Vector(p) for p in ((-.8, .7, -.4), (.7, .9, -.4), (.9, -.6, -.4), (-.3, -1.1, -.4), (-.8, .7, .4), (.7, .9, .4), (.9, -.6, .4), (-.3, -1.1, .4))], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'brass', tint=0)
    b.lathe([(1.9, -.5), (2.1, 0), (1.9, .5), (.8, .7), (0, .7)], NEGRO, 14, mat=Matrix.Translation(O + Vector((0, .3, 0))) @ base(F), angle=30, tint=0)
    b.box((1.8, 1.4, 3.2), O + Vector((0, .9, -.6)), 'metal_plate', bevel=.15)

def sello(b):
    """tampón de cobrador en prensa: mango torneado, bloque de hierro y el signo del dinero en relieve"""
    C = Vector((0, -12.2, -12.9))
    b.lathe([(1.5, 1.4), (1.2, 1.8), (.7, 2.4), (.62, 3.4), (.8, 4.4), (.75, 5.2), (1.3, 5.9), (1.5, 6.6), (1.2, 7.3), (0, 7.6)], 'sandstone', 14, mat=M(C), angle=50, tint=0)
    for z, R in ((2.0, 1.2), (5.35, .95)):
        b.lathe([(R, z - .2), (R + .18, z - .1), (R + .18, z + .1), (R, z + .2)], 'brass', 14, mat=M(C), closed=True)
    b.box((7.4, 4.6, 2.6), C + Vector((0, 0, -.2)), NEGRO, bevel=.3, tint=0, taper=(.82, .8))
    b.box((8.2, 5.2, .9), C + Vector((0, 0, -1.8)), 'metal_painted', bevel=.18, tint=1)
    b.box((7.5, 4.5, .6), C + Vector((0, 0, -2.5)), 'rubber', bevel=.1)
    b.box((7.0, 4.0, .3), C + Vector((0, 0, -2.85)), 'glow2', bevel=0, tint=.15)
    # $ en la cara de delante y en la suela
    S = [(.95, .75), (.45, 1.15), (-.45, 1.15), (-.95, .65), (-.5, .08), (.5, -.08), (.95, -.65), (.45, -1.15), (-.45, -1.15), (-.95, -.75)]
    fr = lambda x, z: C + Vector((x, -2.25 + (z + .2) * .17, z * .82 - .1))
    b.tube([fr(x, z) for x, z in S], .22, 'snow', sides=5, tint=0)
    b.tube([fr(0, 1.45), fr(0, -1.3)], .16, 'snow', sides=4, tint=0)
    su = lambda x, z: C + Vector((-x * 1.4, z * 1.35, -3.05))
    b.tube([su(x, z) for x, z in S], .3, 'steel', sides=5, tint=0)
    b.tube([su(0, 1.4), su(0, -1.4)], .24, 'steel', sides=4, tint=0)
    for sg in (1, -1):
        for y in (-1.7, 1.7):
            b.cyl(.42, .5, C + Vector((sg * 3.55, y, -1.2)), 'brass', segs=6, bevel=0)
        b.rod(C + Vector((sg * 2.6, 0, .9)), C + Vector((sg * 1.0, 0, 3.2)), .26, 'steel', 6)
        engranaje(b, Matrix.Translation(C + Vector((sg * 2.55, -2.35, -.1))) @ base((0, -1, .17)), .85, 9, .3, 'brass', 0, 3)
        for k, (dx, L) in enumerate(((3.4, 1.1), (2.5, 1.7), (1.2, .8))):    # tinta que chorrea
            b.tube([C + Vector((sg * dx, -2.35, -2.5)), C + Vector((sg * dx, -2.35, -2.6 - L * .6)), C + Vector((sg * dx, -2.3, -2.6 - L))], [.2, .15, .1], 'metal_painted', sides=4, tint=1)

if __name__ == '__main__':
    monta(6, {'cuerpo': cuerpo, 'pieza_1': platillo(1), 'pieza_2': platillo(-1), 'pieza_3': reloj(1), 'pieza_4': reloj(-1), 'pieza_5': aureola, 'pieza_6': sello}, D, -7.4, 12.6, pint=(.38, .012, .012))
