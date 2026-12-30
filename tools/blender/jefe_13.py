"""13 · Abuela Ventisca: quitanieves rotativa vestida de abuela. Gafas redondas que son focos, carrillos colorados y una gota en la nariz; la boca es el rotor, con dientes de hielo y la caldera detrás. Chal de ganchillo con flecos de carámbano, moño de nieve con redecilla y dos agujas. La espalda, el techo con nieve pisada.
Nodo propio `rotor` (malla; su origen es el eje y gira sobre él): lo mueve src/fx/jefe.ts."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_lomo import *

D = 6.5
CARA = -10.6
BOCA, E = Vector((0, CARA - .9, -4.4)), .88     # centro y escala de la boca
CASCO = tubular([(CARA + .2, 8.0, 5.7, 6.4, .2), (-8, 8.6, 5.8, 6.8, .2), (6, 8.6, 5.8, 6.8, .2), (12.9, 8.0, 5.7, 6.2, .2)], 3.6)

def punto(b, pts, r, slot='snow', **kw):
    """cordón de lana gorda: a grumos, como punto de media"""
    o = cr(pts, 3)
    Builder.tube(b, o, [r * (1.12 if i % 2 else .84) for i in range(len(o))], slot, sides=5, angle=60, tint=0, **kw)

def rizo(b, p, r, slot='snow'):
    bola(b, p, r, slot, 1, (1.05, .9, .95), tint=0)

def caramb(b, p, L, r, slot='ice'):
    b.lathe([(r, 0), (r * .62, -L * .45), (0, -L)], slot, 5, mat=Matrix.Translation(Vector(p)), angle=40, tint=0)

def chal(u, v):
    """el chal por el lado +X: u, de delante atrás; v, del cuello al borde"""
    y = lerp(-10.2, 9.0, u)
    x = lerp(7.4, 13.0 - 2.2 * u, sin(pi / 2 * v)) + .25 * sin(u * 19) * v
    pico = 1.5 * abs(sin(u * pi * 3)) * v
    return Vector((x, y - .7 * v * (1 - u), lerp(6.2, -1.7, v ** 1.5) - pico))

def rueda(b, x, y, z, R, sg):
    m = Matrix.Translation((x, y, z)) @ base((sg, 0, 0))
    b.lathe([(R * .82, -.5), (R * 1.08, -.5), (R * 1.08, -.25), (R, -.2), (R, .45), (R * .82, .45)], 'steel', 18, mat=m, closed=True, angle=30, tint=0)
    for i in range(8):
        a = pi * i / 4
        b.beam(m @ Vector((cos(a) * .4, sin(a) * .4, 0)), m @ Vector((cos(a) * R * .85, sin(a) * R * .85, 0)), .4, 'metal_painted', h=.3, bevel=0, tint=1)
    b.lathe([(.8, -.3), (.8, .5), (.5, .8), (0, .8)], 'brass', 9, mat=m, angle=30)

def cuerpo(b):
    r = b.rng
    alma(b, CASCO, 24, 6, 'rubber', .1)
    piel(b, CASCO, 18, 5, ('rubber', 'basalt', 'rubber', 'metal_painted'), t=.22, pinta=.22, falta=.02, baila=.1, lado=-1, rem=.5, zona=lambda u, v: not .13 < u < .37)
    # frente: disco de caldera negro, con su aro rojo y remaches
    chapa(b, [(-8.0, -6.0), (8.0, -6.0), (8.7, -2), (8.5, 3.4), (7.0, 6.0), (4.8, 6.75), (-4.8, 6.75), (-7.0, 6.0), (-8.5, 3.4), (-8.7, -2)], (0, CARA + .3, 0), F, .5, 'rubber', bevel=.18, tint=0)
    for x0, z0, x1, z1 in ((8.2, 3.3, 6.8, 5.6), (8.35, -1.8, 8.2, 3.0)):
        for sg in (1, -1):
            remaches(b, (sg * x0, CARA - .22, z0), (sg * x1, CARA - .22, z1), 5, F, .17, 'brass')
    # campana del rotor: embudo cuadrado con los labios pintados
    def q(k, y, e=3.4):
        o = []
        for i in range(32):
            a = 2 * pi * i / 32
            g = (abs(cos(a)) ** e + abs(sin(a)) ** e) ** (-1 / e)
            o.append(BOCA + Vector((cos(a) * g * k * E, y, sin(a) * g * k * E)))
        return o
    c = lambda k, y: q(k, y, 2)
    b.loft([q(6.1, 1.2), q(6.9, -.9), q(7.1, -1.9), q(6.75, -2.0), c(6.15, -1.2), c(6.05, .4), c(5.6, 1.0), c(3, 1.1)], 'metal_painted', angle=35, tint=1)
    lab = [(p + s) / 2 for p, s in zip(q(6.95, -2.05), c(6.6, -2.05))]
    b.tube(lab, .5, 'coral', sides=7, closed=True, angle=60, tint=0)
    b.lathe([(5.3, -.6), (4.0, -.45), (2.0, -.25), (0, -.2)], 'glow2', 20, mat=Matrix.Translation(BOCA) @ base(F), tint=.75)
    for i in range(12):          # escoria sobre la brasa
        a, k = r.uniform(0, 2 * pi), r.uniform(1.6, 4.4)
        s, (v, f) = r.uniform(.4, .8), b.ico(1)
        b.add([x * s for x in v], f, 'lava', mat=Matrix.Translation(BOCA + Vector((cos(a) * k, .3, sin(a) * k))), angle=20, tint=0)
    for sg in (1, -1):           # dentadura postiza: dos colmillos arriba y dos abajo, fijos en el labio
        for x, z, L, w in ((3.1, 1, 2.7, .55), (4.4, 1, 1.5, .45), (3.8, -1, 1.7, .5)):
            p = BOCA + Vector((sg * x * E, -2.2, z * 5.85 * E))
            diente(b, p, (-sg * .12, -.05, -z), L, w, 'ice', 6)
    b.marca('boca', BOCA + Vector((0, -1.6, 0)), 2.6)
    # gafas redondas: aro de latón, foco cálido y pupila de aguja
    for k, sg in ((1, 1), (2, -1)):
        O = Vector((sg * 3.15, CARA - .9, 4.55))
        m = Matrix.Translation(O) @ base((sg * .06, -1, -.05))
        b.lathe([(1.7, -1.3), (2.1, -.9), (2.2, .1), (2.0, .2)], 'metal_plate', 18, mat=m, angle=30, tint=0)
        b.lathe([(2.12, .0), (1.5, .42), (.7, .62), (0, .66)], 'glow2', 18, mat=m, tint=1)
        b.tube([m @ Vector((cos(a) * 2.35, sin(a) * 2.35, .35)) for a in [2 * pi * i / 22 for i in range(22)]], .33, 'brass', sides=7, closed=True, angle=60, tint=0)
        b.add([m @ Vector(p) for p in ((-.2, 0, .6), (0, -1.05, .5), (.2, 0, .6), (0, 1.05, .5), (0, 0, .95))], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)], 'rubber', tint=0)
        b.tube([m @ Vector((sg * 2.6, .3, .3)), m @ Vector((sg * 4.4, .7, -.2)), (sg * 8.9, CARA + 1.6, 4.6), (sg * 9.0, CARA + 4.4, 4.4)], .22, 'brass', sides=5)
        b.marca('ojo_%d' % k, m @ Vector((0, 0, .8)), 1.35)
        # ceja de lana, de buena persona; y el párpado de abajo, que no lo es
        punto(b, [O + Vector((sg * x, -.75, z)) for x, z in ((-1.5, 2.65), (.2, 2.75), (1.7, 2.1), (2.7, 1.2))], .42)
        chapa(b, [(cos(a) * 2.12, sin(a) * 2.12) for a in [radians(-150 + 120 * i / 6) for i in range(7)]], m @ Vector((0, 0, .45)), m.to_3x3() @ UP, .3, 'metal_painted', giro=sg * 12, bevel=0, tint=1)
        # carrillo colorado
        b.lathe([(1.15, 0), (.95, .32), (0, .5)], 'coral', 13, mat=Matrix.Translation((sg * 7.1, CARA - .15, 2.3)) @ base(F), angle=60, tint=0)
        for i in range(5):      # rizos de nieve por la sien
            rizo(b, (sg * (6.0 + i * .55), CARA - .3 + .1 * i, 6.1 - i * .72), .85 - .05 * i)
        rizo(b, (sg * 1.4, CARA - .5, 6.45), .75)
    rizo(b, (0, CARA - .5, 6.55), .8)
    b.tube([(-.95, CARA - 1.4, 4.8), (0, CARA - 1.55, 5.25), (.95, CARA - 1.4, 4.8)], .26, 'brass', sides=6)
    bola(b, (0, CARA - 1.5, 3.35), .85, 'coral', 2, (1, 1.1, .9), tint=0)     # nariz con su gota
    caramb(b, (.1, CARA - 2.2, 2.75), 1.6, .3)
    # el chal: ganchillo abierto, ribete de lana y flecos de hielo
    for sg in (1, -1):
        g = lambda u, v, sg=sg: Vector((sg * chal(u, v).x, chal(u, v).y, chal(u, v).z))
        n = 13
        for i in range(n + 4):
            for s in (1, -1):
                P_ = []
                for j in range(6):
                    u = (i - 2) / n + s * (j / 5 - .5) * .3 + .02
                    if 0 <= u <= 1: P_.append(g(u, j / 5))
                if len(P_) > 1:
                    b.tube(P_, .17, 'snow', sides=4, cap=False, tint=0)
        for v, w in ((0, .5), (.5, .24), (1, .4)):
            punto(b, [g(i / 12, v) for i in range(13)] if v == 1 else [g(i / 9, v) for i in range(10)], w, 'snow' if v != .5 else 'coral')
        for i in range(19):
            u = i / 18
            caramb(b, g(u, 1) - Vector((0, 0, .2)), r.uniform(1.3, 2.0) + 1.3 * (i % 3 == 0), .34)
        punto(b, [g(0, j / 5) for j in range(6)], .42)
        b.tube([g(i / 14, .75) * .985 for i in range(15)], .5, 'rubber', sides=3, tint=0)
        # ruedas motrices y bielas
        for y in (-4.4, 1.2, 6.8):
            rueda(b, sg * 8.3, y, -7.9, 2.75, sg)
        b.beam((sg * 9.3, -4.9, -8.9), (sg * 9.3, 7.2, -8.9), .7, 'steel', h=.4, bevel=.06)
        b.rod((sg * 9.4, -8.4, -6.3), (sg * 9.4, -4.4, -8.4), .3, 'brass', 6)
        b.lathe([(1.25, -1.7), (1.35, -1.5), (1.35, 1.5), (1.25, 1.7)], 'metal_painted', 10, mat=Matrix.Translation((sg * 8.6, -7.6, -6.4)) @ base(F), angle=30, tint=1)
        tobera(b, 1 if sg > 0 else 2, (sg * 3.6, 4.0, -8.2), 1.9, 2.4)
        hueco(b, (sg * 9.6, -5.6, -1.6), (sg, -.4, 0), 1.9, vigas=5, petalos=7)
        hueco(b, (sg * 8.9, 3.0, 5.7), (sg * .5, 0, 1), 1.3, vigas=3, petalos=6, brasas=3)
        # canalón del techo: rojo, para ver dónde se acaba
        b.beam((sg * 7.45, CARA + .6, D + .05), (sg * 7.45, 13.0, D + .05), .62, 'metal_painted', h=.7, bevel=.08, tint=1)
        for i in range(6):
            caramb(b, (sg * 7.9, -8 + i * 4.1 + r.uniform(-.5, .5), D - .2), r.uniform(1.0, 1.8), .3)
    b.box((9.6, 21, 2.0), (0, 1.8, -7.4), 'metal_plate', bevel=.2)
    hueco(b, BOCA + Vector((0, -2.2, -5.7)), (0, -1, -.35), .85, vigas=3, cables=1, petalos=6)
    # techo: nieve pisada, con dos rodadas azules y huellas de zapatilla
    X = [-7.1, -5.2, -4.7, -4.1, -3.3, -2.7, -2.2, 0, 2.2, 2.7, 3.3, 4.1, 4.7, 5.2, 7.1]
    y0, y1, ny = CARA + .5, 13.0, 30
    v, f, W = [], [], len(X)
    for lado in (0, 1):
        for j in range(ny + 1):
            for i, x in enumerate(X):
                rod = i in (3, 4, 10, 11)
                bor = i in (2, 5, 9, 12)
                z = D + (-.16 if rod else .16 if bor else .04) + r.uniform(-.05, .06)
                v.append((x + (r.uniform(-.1, .1) if 0 < i < W - 1 else 0), lerp(y0, y1, j / ny), z if not lado else D - .7))
    N = W * (ny + 1)
    for j in range(ny):
        for i in range(W - 1):
            a = j * W + i
            f.append((a, a + 1, a + 1 + W, a + W))
    ab = [(0 * W + i) for i in range(W)] + [(j * W + W - 1) for j in range(1, ny + 1)] + [(ny * W + i) for i in range(W - 2, -1, -1)] + [(j * W) for j in range(ny - 1, 0, -1)]
    f += [(ab[(k + 1) % len(ab)], ab[k], ab[k] + N, ab[(k + 1) % len(ab)] + N) for k in range(len(ab))]
    f.append(tuple(N + k for k in ab[::-1]))
    b.add(v, f, 'snow', angle=50, tint=0)
    for sg in (1, -1):
        b.box((.95, y1 - y0 - .1, .1), (sg * 3.72, (y0 + y1) / 2, D - .1), 'ice', bevel=0, tint=0)
        for j in range(26):     # dibujo de la oruga
            b.box((.95, .22, .1), (sg * 3.72, y0 + .6 + j * .88, D - .02), 'steel' if j % 5 == 0 else 'snow', rot=(0, 0, 18 * sg), bevel=0, tint=0)
    for i in range(9):
        y, sg = -8.4 + i * 1.95, 1 if i % 2 else -1
        if abs(y + 6) < 2.6 or y > 6.6: continue
        for dy, w, h in ((.3, .42, .62), (-.55, .3, .34)):
            b.lathe([(1, 0), (.9, .05), (0, .05)], 'ice', 10, mat=Matrix.Translation((sg * .75, y + dy, D + .08)) @ Matrix.Diagonal((w, h, 1, 1)), tint=0)
    for y in (-3.2, 1.0, 5.2):  # costillas del techo, a ras
        for x0, x1 in ((-7.1, -5.2), (5.2, 7.1)):
            b.beam((x0, y, D + .08), (x1, y, D + .08), .5, 'metal_painted', h=.3, bevel=0, tint=1)
    hueco_raso(b, (0, -6.0, D), 1.8, .12)
    hueco_raso(b, (0, 9.4, D), 2.4, .12)
    # trasera: puerta de la cabina, ventana con luz y su número
    chapa(b, recto(12.6, 9.6), (0, 12.5, -.6), (0, 1, 0), .35, 'metal_painted', bevel=.12, tint=1)
    for x in (-3.6, 3.6):
        b.box((2.6, .3, 2.6), (x, 12.85, 1.4), 'glow2', bevel=0, tint=.6)
        b.beam((x, 13.05, .1), (x, 13.05, 2.7), .22, 'rubber', bevel=0)
        b.beam((x - 1.3, 13.05, 1.4), (x + 1.3, 13.05, 1.4), .22, 'rubber', bevel=0)
    numero(b, '13', (0, 12.85, -2.4), (0, 1, 0), 2.6)
    b.marca('lomo', (0, 1.0, D), 7.0)

def rotor(b):
    """ocho palas alabeadas con filo de hielo: la boca que gira"""
    m = Matrix.Translation(BOCA + Vector((0, -.6, 0))) @ base(F) @ Matrix.Scale(E, 4)
    for i in range(8):
        t = m @ Matrix.Rotation(pi * i / 4, 4, 'Z')
        A = []
        for k, g, w in ((1.0, 50, .95), (2.6, 40, 1.25), (4.2, 32, 1.45), (5.55, 26, 1.5)):
            u = Vector((0, cos(radians(g)), sin(radians(g))))
            n = Vector((0, -u.z, u.y)) * .12
            c = Vector((k, 0, 0))
            A.append([c - u * w * .7 - n, c + u * w * .7 - n, c + u * w * .7 + n, c - u * w * .7 + n])
        b.loft([[t @ p for p in a] for a in A], 'metal_painted' if i % 2 else 'steel', angle=30, tint=1 if i % 2 else 0)
        for k, L in ((2.0, 1.0), (2.95, 1.25), (3.9, 1.5), (4.85, 1.8)):      # dientes en el filo que mira
            g = radians(lerp(46, 28, (k - 1) / 4.5))
            u = Vector((0, cos(g), sin(g)))
            p = Vector((k, 0, 0)) + u * lerp(.7, 1.0, (k - 1) / 4.5)
            diente(b, t @ p, t.to_3x3() @ (u + Vector((-.25, 0, 0))), L * .85, .33, 'ice', 5)
    b.lathe([(1.5, -.5), (1.6, .3), (1.25, 1.1), (.6, 1.75), (0, 1.95)], 'metal_painted', 16, mat=m, angle=40, tint=1)
    b.tube([m @ Vector((cos(a) * lerp(1.62, .15, a / 11), sin(a) * lerp(1.62, .15, a / 11), lerp(.35, 1.98, (a / 11) ** .8))) for a in [11 * i / 22 for i in range(23)]], .15, 'snow', sides=4, tint=0)
    b.lathe([(5.5, -.1), (5.72, -.1), (5.72, .15), (5.5, .15)], 'steel', 32, mat=m, closed=True, angle=30, tint=0)

def mano(b):
    """pala quitanieves agarrada con una manopla de lana"""
    r = b.rng
    H, C, K = Vector((10.2, -5.8, -1.8)), Vector((14.6, -5.4, -4.6)), Vector((14.0, -8.6, -.4))
    b.lathe([(1.7, -.7), (1.9, -.2), (1.8, .4), (0, .9)], 'metal_plate', 11, mat=Matrix.Translation(H) @ base((1, 0, 0)), angle=30)
    for p0, p1 in ((H, C), (C, K)):     # mangas de lana a vueltas
        n = 6
        for i in range(n):
            p = p0.lerp(p1, (i + .5) / n)
            b.lathe([(.8, -.42), (1.18, -.2), (1.18, .2), (.8, .42)], 'snow' if i % 3 else 'coral', 9, mat=Matrix.Translation(p) @ base(p1 - p0), angle=60, tint=0)
    bola(b, C, 1.35, 'snow', 2, tint=0)
    # la pala, cóncava, roja con galón crema
    P_ = lambda x, z: Vector((14.05 + x, -10.6 + .085 * (z - .4) ** 2 - .05 * x * x, -3.4 + z))
    def paño(x0, x1, z0, z1, g0, g1, slot, nz=6, **kw):
        A = []
        for i in range(nz + 1):
            z = lerp(z0, z1, i / nz)
            A.append([P_(x0, z) + Vector((0, -g0, 0)), P_(x1, z) + Vector((0, -g0, 0)), P_(x1, z) + Vector((0, -g1, 0)), P_(x0, z) + Vector((0, -g1, 0))])
        b.loft(A, slot, angle=30, **kw)
    for x in range(4):
        paño(-3.4 + x * 1.7, -3.4 + x * 1.7 + 1.7, -3.5, 3.6, 0, .35, 'metal_painted', tint=1)
    for z in (-1.0, .9):
        for sg in (1, -1):
            n = 4
            for i in range(n):
                a, c = P_(sg * 3.2 * i / n, z + 1.5 * i / n), P_(sg * 3.2 * (i + 1) / n, z + 1.5 * (i + 1) / n)
                b.beam(a + Vector((0, -.4, 0)), c + Vector((0, -.4, 0)), .16, 'snow', h=.62, bevel=0, tint=0)
    b.beam(P_(-3.5, -3.6), P_(3.5, -3.6), .7, 'steel', h=.6, bevel=.08)
    for i in range(7):
        diente(b, P_(-3 + i, -3.8), (0, -.25, -1), r.uniform(1.0, 1.7), .4, 'ice', 5)
    for x in (-3.45, 3.45):
        b.tube([P_(x, z) + Vector((0, -.2, 0)) for z in (-3.5, -1.5, .5, 2.5, 3.7)], .3, 'metal_plate', sides=5)
    # manopla: agarra el canto de arriba
    T = P_(0, 3.6)
    b.loft([[T + Vector((x * w, y, z)) for x, y in ((-1, -.9), (0, -1.15), (1, -.9), (1.12, 0), (1, .9), (0, 1.15), (-1, .9), (-1.12, 0))] for z, w in ((-1.5, 1.3), (-.6, 1.75), (.6, 1.85), (1.5, 1.45), (1.95, .8))], 'snow', angle=60, tint=0)
    b.tube([T + Vector((-1.5, -.4, .6)), T + Vector((-2.6, -.9, .5)), T + Vector((-2.9, -1.1, -.6))], [.75, .72, .5], 'snow', sides=8, angle=60, tint=0)
    for a in range(3):          # copo bordado
        d = Vector((cos(a * pi / 3 + pi / 2), 0, sin(a * pi / 3 + pi / 2))) * .85
        c = T + Vector((0, -1.2, .2))
        b.beam(c - d, c + d, .22, 'coral', h=.22, bevel=0, tint=0)
    b.lathe([(1.35, -.4), (1.6, 0), (1.35, .4)], 'coral', 11, mat=Matrix.Translation(K.lerp(T, .45)) @ base(T - K), angle=60, tint=0)

def chimenea(b):
    """chimenea con gorro de lana, borla y nieve"""
    O = Vector((9.0, 3.0, 5.4))
    b.lathe([(1.7, 0), (1.7, .4), (1.15, .8), (1.1, 3.2), (1.75, 4.6), (1.85, 4.9), (1.5, 4.9), (1.0, 4.0), (0, 3.9)], 'rubber', 14, mat=Matrix.Translation(O), angle=30, tint=0)
    for z in (1.4, 2.5):
        b.lathe([(1.1, -.18), (1.34, -.14), (1.34, .14), (1.1, .18)], 'metal_painted' if z < 2 else 'brass', 14, mat=Matrix.Translation(O + Vector((0, 0, z))), closed=True, tint=1 if z < 2 else 0)
    b.lathe([(1.45, 4.55), (1.2, 4.75), (0, 4.8)], 'glow2', 12, mat=Matrix.Translation(O), tint=.8)
    g = Matrix.Translation(O + Vector((.1, 0, 4.7))) @ Matrix.Rotation(radians(13), 4, 'Y')
    for k, (R, z, w, s) in enumerate(((1.95, .3, .5, 'snow'), (1.86, .95, .4, 'coral'), (1.62, 1.55, .4, 'snow'), (1.2, 2.1, .4, 'coral'))):
        n = 16
        b.tube([g @ Vector((cos(2 * pi * i / n) * R, sin(2 * pi * i / n) * R, z)) for i in range(n)], [w * (1.1 if i % 2 else .88) for i in range(n)], s, sides=6, closed=True, angle=60, tint=0)
    b.lathe([(1.8, .3), (1.7, 1.2), (1.1, 2.2), (0, 2.5)], 'snow', 12, mat=g, tint=0)
    bola(b, g @ Vector((0, 0, 2.95)), .72, 'snow', 2, tint=0)
    for i in range(7):
        a = 2 * pi * i / 7
        caramb(b, O + Vector((cos(a) * 1.8, sin(a) * 1.8, 4.55)), b.rng.uniform(.8, 1.9), .24)
    tubo(b, [O + Vector((.9, -.6, 1.0)), O + Vector((1.9, -1.0, .2)), O + Vector((1.6, -1.4, -1.6))], .28, 'brass', 6)

def mono(b):
    """moño de nieve apelmazada, redecilla y dos agujas cruzadas"""
    C, R = Vector((0, -6.0, 9.3)), 3.0
    v, f = b.ico(3)
    b.add([C + Vector((p.x * 1.12, p.y, p.z * .92)) * R * (1 + .03 * noise.noise(p * 3)) for p in v], f, 'snow', angle=60, tint=0)
    for s in (1, -1):           # redecilla
        for i in range(7):
            P_ = []
            for j in range(9):
                t = lerp(-1.15, 1.35, j / 8)
                a = 2 * pi * i / 7 + s * t * .9
                P_.append(C + Vector((cos(a) * cos(t) * 1.12, sin(a) * cos(t), sin(t) * .92)) * R * 1.025)
            b.tube(P_, .12, 'rubber', sides=3, cap=False, tint=0)
    b.lathe([(2.0, -2.8), (2.75, -2.3), (2.5, -1.75), (1.9, -1.9)], 'coral', 18, mat=Matrix.Translation(C), closed=True, angle=60, tint=0)
    for sg in (1, -1):          # lazo
        b.loft([[C + Vector((sg * x, -2.7 - .2 * q, -2.2 + z * h)) for z, q in ((-1, 0), (0, 1), (1, 0), (0, -1))] for x, h in ((.2, .3), (1.5, 1.0), (2.6, 1.25), (3.0, .9))], 'coral', angle=50, tint=0)
    bola(b, C + Vector((0, -3.0, -2.2)), .5, 'brass', 1, tint=0)
    for sg in (1, -1):          # agujas
        p0, p1 = Vector((-sg * 7.6, -6.0 + sg * .7, 6.95)), Vector((sg * 7.2, -6.0 + sg * .7, 12.9))
        d = (p1 - p0).normalized()
        b.tube([p0, p0 + d * 1.6, p1], [.06, .36, .36], 'metal_plate', sides=8, angle=50, tint=0)
        bola(b, p1, .85, 'metal_painted', 2, tint=1)
        b.lathe([(.4, -.2), (.55, 0), (.4, .2)], 'brass', 8, mat=Matrix.Translation(p1 - d * .9) @ base(d))
        for t in (.34, .4, .66):       # puntos que se han quedado en la aguja
            q = p0.lerp(p1, t)
            b.tube([q + Vector((cos(a) * .5, -.1, sin(a) * .5 - .15)) for a in [2 * pi * i / 7 for i in range(7)]], .15, 'coral', sides=4, closed=True, tint=0)
    b.lathe([(1.9, 0), (1.5, .5), (1.4, 1.0)], 'metal_plate', 12, mat=Matrix.Translation((0, -6.0, D + .1)), angle=30)

def aguja(b):
    """aguja de punto de quince metros con punta de barrena de hielo, y el ovillo ensartado"""
    m = Matrix.Translation((.3, CARA - 1.0, -16.4)) @ base(F) @ Matrix.Rotation(radians(57), 4, 'Z')
    n0 = len(b.parts)
    q = Matrix.Rotation(-pi / 2, 4, 'X')    # z del torno -> +y
    b.lathe([(.5, -1.2), (.5, 6.6)], 'steel', 10, mat=q, angle=30, tint=0)
    b.lathe([(0, -7.4), (.55, -5.6), (1.05, -3.0), (1.2, -1.2), (.9, -.7), (.5, -.6)], 'ice', 12, mat=q, angle=40, tint=0)
    for s in (0, pi):           # rosca
        H_ = []
        for i in range(27):
            t = i / 26
            y, a = lerp(-7.2, -.9, t), s + t * 5.5 * pi
            R = interp([(-7.4, .1), (-5.6, .6), (-3, 1.12), (-.9, 1.25)], y)
            e, w = Vector((cos(a), 0, sin(a))), .5 * min(1, t * 4 + .15)
            H_.append([e * (R - .1) + Vector((0, y - .22, 0)), e * (R + w) + Vector((0, y - .02, 0)), e * (R - .1) + Vector((0, y + .22, 0))])
        b.loft(H_, 'snow' if s else 'steel', angle=40, tint=0)
    b.lathe([(1.35, -1.1), (1.5, -.7), (1.2, -.2), (.5, 0)], 'metal_painted', 12, mat=q, angle=30, tint=1)
    # ovillo
    O = Vector((0, 2.5, 0))
    bola(b, O, 1.9, 'coral', 2, tint=0)
    R = b.rng
    for i in range(11):
        ax = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized()
        k = base(ax)
        b.tube([O + k @ Vector((cos(a) * 1.93, sin(a) * 1.93, (i % 3 - 1) * .4)) for a in [2 * pi * j / 14 for j in range(14)]], .17, 'coral' if i % 4 else 'snow', sides=4, closed=True, tint=0)
    bola(b, (0, 7.0, 0), 1.15, 'metal_painted', 2, tint=1)
    b.lathe([(.55, 5.4), (.85, 5.7), (.55, 6.0)], 'brass', 10, mat=q)
    for p in b.parts[n0:]:
        p.v = [m @ Vector(x) for x in p.v]
    punto(b, [m @ Vector((1.6, 2.2, .6)), m @ Vector((3.2, .2, .4)), m @ Vector((2.6, -2.6, .3)), m @ Vector((3.6, -4.6, .2))], .17, 'coral')
    cadena(b, m @ Vector((.3, 4.6, 0)), (-2.6, CARA - 1.2, -9.8), .1, .42)
    cadena(b, m @ Vector((.4, .4, 0)), (.6, CARA - 1.2, -9.8), .1, .42)

def estufa(b):
    """el corazón: una salamandra de hierro al rojo"""
    m = Matrix.Translation((0, 9.4, D))
    b.lathe([(1.3, .5), (1.75, 1.2), (1.85, 2.0), (1.5, 2.8), (1.0, 3.3), (0, 3.4)], 'glow2', 16, mat=m, tint=1)
    for z, R in ((.45, 1.55), (1.15, 1.92), (2.05, 2.02), (2.85, 1.65)):
        b.lathe([(R - .3, -.16), (R, -.13), (R, .13), (R - .3, .16)], 'metal_plate', 16, mat=m @ Matrix.Translation((0, 0, z)), closed=True, angle=30, tint=0)
    for i in range(8):
        a = pi * i / 4 + pi / 8
        b.tube([m @ Vector((cos(a) * R, sin(a) * R, z)) for R, z in ((1.42, .5), (1.86, 1.2), (1.95, 2.0), (1.6, 2.8), (1.1, 3.35))], .14, 'metal_plate', sides=4, tint=0)
    forma_corazon(b, .8, m @ Matrix.Translation((0, -1.85, 1.65)), 'glow', tint=1)
    b.tube([m @ Vector((1.02 * (16 * sin(t) ** 3) / 16, -2.1, 1.65 + 1.02 * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t) + 2) / 16)) for t in [2 * pi * i / 18 for i in range(18)]], .15, 'brass', sides=5, closed=True, tint=0)
    b.lathe([(1.25, 3.2), (1.3, 3.45), (.55, 3.6), (.5, 4.5), (.7, 4.6), (.7, 4.8), (0, 4.8)], 'metal_plate', 11, mat=m, angle=30, tint=0)
    for i in range(4):
        a = pi / 4 + i * pi / 2
        b.tube([m @ Vector((cos(a) * 1.2, sin(a) * 1.2, .6)), m @ Vector((cos(a) * 1.8, sin(a) * 1.8, .3)), m @ Vector((cos(a) * 1.7, sin(a) * 1.7, -.2))], .22, 'brass', sides=5)

if __name__ == '__main__':
    caudillo_lomo(13, {'cuerpo': cuerpo, 'pieza_1': mano, 'pieza_2': espejo(mano), 'pieza_3': chimenea, 'pieza_4': espejo(chimenea), 'pieza_5': mono, 'pieza_6': aguja, 'corazon': estufa, 'rotor': rotor}, D, CARA + .8, 13, pint=(.45, .02, .015))
