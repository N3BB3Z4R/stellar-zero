"""10 · Doña Hambre: el corazón de la máquina. Un horno remendado que late dentro de un costillar abierto como un cepo, con monóculo, gorguera de colmillos, cinta transportadora por lengua y babero."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_espalda import *

D = 8.3   # altura de la calzada de la espalda

ZR = [(0, 1.2), (.1, 3.6), (.28, 6.3), (.5, 7.7), (.7, 7.7), (.87, 5.9), (1, 2.6)]
def CORAZON(u, v):
    """corazón de carne y caldera: punta abajo y ladeada, dos lóbulos arriba"""
    a = 2 * pi * u
    R = interp(ZR, v) * (1 + .05 * cos(3 * a + 1) + .06 * max(0, v - .5) * 2 * abs(cos(a)))
    z = lerp(-8.6, 5.7, v) + (.9 * max(0, v - .75) * 4 * (abs(cos(a)) - .5) if v > .75 else 0)
    return Vector((cos(a) * R + 1.3 * (1 - v) ** 2, sin(a) * R * .82 - 2.2, z))

CALDERA = tubular([(1.5, 7.0, 6.0, 6.0, -.5), (4, 8.6, 7.4, 7.4, -.5), (9, 8.0, 6.8, 6.8, -.4), (12.2, 4.6, 4.0, 4.0, -.2)], 2.2)

def costilla(b, sg, z, W, tip, r=.95, slot='snow'):
    """hueso forjado: nace en el espinazo, abraza y acaba en colmillo"""
    P_ = cr([(sg * .8, 11.2, z + 1.2), (sg * W * .72, 8.6, z + 1.3), (sg * W, 2.0, z + .5), (sg * W * .97, -5.0, z), tip[0], tip[1]], 4)
    n = len(P_) - 1
    R = [r * interp([(0, .8), (.3, 1.05), (.55, 1.0), (.8, .85), (.92, .5), (1, .06)], i / n) for i in range(n + 1)]
    b.tube(P_, R, slot, sides=7, angle=50, tint=0)
    for k in (n * 45 // 100, n * 62 // 100):     # férulas de chapa: están rotas y recosidas
        d = (P_[k + 1] - P_[k - 1]).normalized()
        b.rod(P_[k] - d * .55, P_[k] + d * .55, R[k] * 1.22, 'metal_painted' if k % 2 else 'rust', 8, tint=1 if k % 2 else 0)
    return P_

def cuerpo(b):
    r = b.rng
    # el corazón: metal fundido por dentro, chapas remendadas por fuera; la luz sale por las juntas
    alma(b, CORAZON, 22, 10, 'glow2', .12, tint=.35)
    piel(b, CORAZON, 13, 8, ('metal_painted', 'metal_plate', 'rust', 'metal_painted', 'metal_plate'), t=.38, junta=.06, pinta=.5, falta=.03, baila=.25, sub=(2, 1), rem=.35, lado=1, zona=lambda u, v: v > .04)
    alma(b, CALDERA, 18, 6, 'rubber', .1)
    piel(b, CALDERA, 12, 4, ('metal_plate', 'rust', 'metal_plate'), t=.28, pinta=.1, falta=.04, baila=.2, sub=(2, 1), rem=.3, lado=-1)
    # espinazo
    for i in range(7):
        z = -7 + i * 2.5
        b.box((2.4, 1.8, 1.7), (0, 11.3, z), 'snow', bevel=.25, tint=0)
        diente(b, (0, 11.9, z), (0, .1, .6), 1.2, .5, 'snow', 5)
    # costillas: seis por lado, abiertas como un cepo alrededor de la cara
    for sg in (1, -1):
        costilla(b, sg, 6.9, 8.6, ((sg * 7.4, -9.4, 7.6), (sg * 4.6, -11.4, 5.7)), .8)
        costilla(b, sg, 5.0, 10.4, ((sg * 10.2, -9.6, 5.0), (sg * 6.0, -12.2, 3.6)), .92)
        costilla(b, sg, 1.9, 11.4, ((sg * 11.4, -9.6, 1.6), (sg * 6.0, -12.6, .6)), 1.0)
        costilla(b, sg, -1.4, 11.5, ((sg * 11.5, -9.4, -2.0), (sg * 6.3, -12.6, -2.0)), 1.0)
        costilla(b, sg, -4.8, 10.4, ((sg * 10.6, -9.0, -5.8), (sg * 6.9, -11.4, -4.6)), .95)
        costilla(b, sg, -7.8, 8.2, ((sg * 8.0, -8.4, -9.4), (sg * 4.6, -10.6, -7.8)), .85)
        # venas de latón por la cara
        tubo(b, [(sg * 5.6, -7.2, 5.6), (sg * 6.6, -8.0, 3.2), (sg * 6.3, -8.2, .2), (sg * 7.0, -7.0, -3)], .3, 'brass', 6, bridas=3)
    # ojos desparejados: mirilla de horno con monóculo y ojillo de cerdo
    ojo(b, 1, (3.0, -9.5, 2.1), 2.2, (.12, -1, -.06), giro=11, ceja=1.1, parrilla=0, slot='rust')
    ojo(b, 2, (-2.9, -9.3, 2.5), 1.4, (-.14, -1, -.06), giro=20, ceja=1.2, parrilla=0, slot='rust')
    for c, d, R, k in (((3.0, -9.5, 2.1), (.12, -1, -.06), 2.2, 1), ((-2.9, -9.3, 2.5), (-.14, -1, -.06), 1.4, 2)):
        m = Matrix.Translation(Vector(c)) @ base(d)
        b.rod(Vector(c) + Vector((0, 3.4, 0)), Vector(c) + Vector((0, .5, 0)), R * 1.05, 'metal_plate', 10)
        b.lathe([(R * .3, R * .2), (R * .24, R * .36), (0, R * .4)], 'rubber', 10, mat=m, tint=0)
        chapa(b, [(-R * 1.15, -R * .62), (R * 1.15, -R * .62), (R * .95, -R * 1.12), (-R * .95, -R * 1.12)][::-1], m @ Vector((0, 0, R * .12)), d, R * .3, 'coral', bevel=.05, tint=1)    # ojera
    m = Matrix.Translation((3.0, -9.5, 2.1)) @ base((.12, -1, -.06))
    b.tube([m @ Vector((cos(2 * pi * i / 18) * 2.75, sin(2 * pi * i / 18) * 2.75, 1.5)) for i in range(18)], .27, 'brass', sides=6, closed=True, angle=60)
    cadena(b, m @ Vector((2.6, -1.0, 1.5)), (7.6, -11.6, -4.4), 1.3, .36, 'brass')
    # nariz de cerdo: dos toberas de aire
    b.lathe([(1.5, -1.4), (1.35, .2), (1.15, .5), (0, .45)], 'metal_painted', 12, mat=Matrix.Translation((.1, -10.6, .2)) @ base((0, -1, .12)) @ Matrix.Diagonal((1.15, .78, 1, 1)), angle=30, tint=1)
    for sg in (1, -1):
        b.lathe([(.4, .3), (.34, .62), (0, .5)], 'rubber', 8, mat=Matrix.Translation((.1 + sg * .58, -10.62, .2)) @ base((0, -1, .12)), tint=0)
    # la bocaza
    B = Vector((0, -11.0, -3.7))
    boca_brasa(b, B, 9.6, 4.4, 2.6, lados=24)
    for i in range(10):      # muelas de arriba y de abajo: ninguna igual, una de oro y un hueco
        x = (i - 4.5) * .98
        h = (max(0, 1 - (abs(x) / 5.2) ** 2.6)) ** .4 * 2.1
        for s, no in ((1, 6), (-1, 3)):
            if i == no:
                continue
            L, w = r.uniform(1.0, 1.7) * (.75 if abs(i - 4.5) > 3 else 1), r.uniform(.74, .92)
            q = Matrix.Translation(B + Vector((x, -.35 + r.uniform(-.1, .1), s * h))) @ Matrix.Rotation(radians(r.uniform(-9, 9)), 4, 'Y')
            sl = 'brass' if (i, s) in ((2, 1), (7, -1)) else 'snow'
            b.loft([[q @ Vector((x_ * w / 2 * k, y_ * .42 * k, -s * z)) for x_, y_ in ((-1, -.7), (-.6, -1), (.6, -1), (1, -.7), (1, 1), (-1, 1))] for z, k in ((-.35, .8), (L * .3, 1.0), (L * .85, 1.05), (L, .8))], sl, angle=35, tint=0)
    # lengua: cinta transportadora con chatarra camino del horno
    T = cr([(0, -9.4, -4.2), (0, -11.6, -4.6), (0, -13.4, -5.6), (0, -14.1, -7.6)], 4)
    for i in range(len(T) - 1):
        d = (T[i + 1] - T[i]).normalized()
        n = Vector((0, d.z, -d.y))
        n = n if n.z > 0 or n.y < 0 else -n
        c = (T[i] + T[i + 1]) / 2
        b.beam(c - Vector((1.65, 0, 0)), c + Vector((1.65, 0, 0)), .62, 'coral' if i % 2 else 'metal_painted', h=.34, bevel=0, tint=1)
        for sg in (1, -1):
            b.beam(T[i] + Vector((sg * 1.8, 0, 0)), T[i + 1] + Vector((sg * 1.8, 0, 0)), .32, 'metal_plate', bevel=0)
    b.rod((-2.1, -14.1, -7.7), (2.1, -14.1, -7.7), .48, 'steel', 8)
    for x, k, s in ((-.6, 3, .75), (.7, 6, .85), (-.4, 9, .7)):
        p = T[k] + Vector((x, -.35, .55))
        b.prism([(-s * 1.3, 0), (0, -s * .5), (s * 1.3, .05), (.2, s * .6)], s * .6, 'steel', mat=Matrix.Translation(p) @ Matrix.Rotation(k, 4, 'Z'), tint=0)
        b.box((s * .6, s * .9, s * .5), p + Vector((.1, 0, .25)), 'metal_plate', rot=(20, 15, 40 * k), bevel=0)
    # fogoneros que la ceban, uno a cada lado
    for sg in (1, -1):
        p = Vector((sg * 6.1, -12.9, -6.6))
        b.box((2.5, 2.1, .25), p, 'grate', bevel=.05)
        b.beam(p + Vector((0, .6, 0)), (sg * 6.0, -8.0, -7.4), .4, 'metal_plate', bevel=0)
        monigote(b, p + Vector((0, 0, .12)), 2.1, (-sg, -.5), 1.3)
        q = p + Vector((-sg * .3, -.75, 1.6))
        b.tube([q + Vector((sg * .9, .1, .7)), q + Vector((-sg * 1.1, -.1, -.2))], .1, 'sandstone', sides=4)
        b.box((.7, .6, .14), q + Vector((-sg * 1.4, -.1, -.35)), 'steel', rot=(0, sg * 25, 0), bevel=0)
        bola(b, q + Vector((-sg * 1.4, -.1, -.15)), .32, 'glow2', 1, tint=1)
        b.tube([p + Vector((sg * 1.15, y, z)) for y, z in ((-.95, 0), (-.95, 1.3), (.95, 1.3), (.95, 0))], .08, 'steel', sides=3)
    # grapas y costurones del corazón
    for x0, z0, x1, z1 in ((-5.4, -.4, -4.2, 1.0), (5.2, -.7, 6.6, -1.6), (-1.2, 4.4, .6, 5.6)):
        a, c = Vector((x0, 0, z0)), Vector((x1, 0, z1))
        for k in range(4):
            p = a.lerp(c, k / 3)
            p.y = -2.2 - .82 * sqrt(max(.1, 7.9 ** 2 - p.x ** 2 - (p.z * .55) ** 2)) - .4
            t = (c - a).cross(F).normalized() * .55
            b.tube([p - t + Vector((0, .5, 0)), p - t, p + t, p + t + Vector((0, .5, 0))], .13, 'steel', sides=4)
    # babero y tolva de ceniza
    b.box((9.0, 7.5, 3.0), (0, .6, -8.6), 'metal_plate', bevel=.35, taper=(1.35, 1.2), rot=(0, 0, 0))
    bandera(b, (0, -9.7, -6.6), 10.0, 4.1, (1, 0, 0), n=9, tint=0)
    for sg in (1, -1):
        numero(b, '1' if sg < 0 else '0', (sg * 3.9 - .3, -10.35, -8.6), F, 1.6)
        tobera(b, sg if sg > 0 else 2, (sg * 6.2, 2.6, -8.6), 2.1, 2.6)
        hueco(b, (sg * 11.0, -2.0, 3.4), (sg, -.45, .2), 2.0)
        hueco(b, (sg * 6.2, .4, 5.9), (sg * .5, -.25, 1), 1.75, vigas=5)
        escape(b, [(sg * 6.6, 8, 4), (sg * 8.6, 9.8, 6), (sg * 9.2, 10.4, 9)], .62)
        cadena(b, (sg * 8.4, -7.5, -8.6), (sg * 3.4, -9.4, -9.4), 1.0, .46)
        tubo(b, [(sg * 7.5, 6, 6), (sg * 9.6, 4, 6.4), (sg * 9.6, 0, 6.0), (sg * 6.4, -1.6, 5.4)], .42, 'rust', 7, bridas=2)
    hueco(b, (0, -2.6, 6.0), (0, -.4, 1), 2.2, vigas=6, petalos=9)
    hueco(b, (0, -9.6, -8.3), (0, -.8, -.5), 1.5, vigas=3, cables=3)
    def dientes(b, sg, y, i):    # la espalda también muerde
        diente(b, (sg * 7.6, y, D - .3), (sg * .45, 0, 1), 1.9 - .5 * (i % 2), .55, 'snow', 5, -.3 * sg)
        diente(b, (sg * 7.7, y + 1.3, D - .4), (sg * .8, 0, 1), 1.2, .42, 'sandstone', 5)
    calzada(b, D, -7.4, 12.2, ('concrete', 'steel'), 'metal_painted', costilla='snow', baja=2.6, mete=.2, adorno=dientes, herida=(0, -2.6, 2.1))


def muela(b):
    """una muela del juicio picada, con raíces como garras, en un brazo hidráulico"""
    r = b.rng
    A, E = Vector((11.6, -2.4, 3.7)), Vector((15.4, -3.2, 5.9))
    H = Vector((15.0, -8.2, .2))
    b.lathe([(1.4, -1.0), (2.0, -.4), (2.0, .4), (1.1, 1.0)], 'metal_painted', 12, mat=Matrix.Translation(A) @ base((1, -.35, .2)), angle=30, tint=1)
    b.beam(A, E, 1.9, 'metal_painted', h=1.5, bevel=.2, tint=1)
    poleas(b, E, 1.55, 2.5, (.2, 1, 0), 'metal_plate')
    b.beam(E, H, 1.7, 'rust', h=1.4, bevel=.2, tint=0)
    b.rod(A + Vector((1.2, -1.4, -1.5)), H + Vector((-.6, 1.8, 1.0)), .5, 'steel', 8)
    b.rod(A + Vector((.6, -1.0, -1.7)), A.lerp(H, .5) + Vector((.4, -.2, -.9)), .8, 'brass', 8)
    C = Matrix.Translation((14.9, -9.9, -3.0)) @ Matrix.Rotation(radians(8), 4, 'Y')
    sec = lambda w, d, z, n=16, e=3.2: [C @ Vector((cos(a) * w * k, sin(a) * d * k, z)) for a in [2 * pi * i / n for i in range(n)] for k in [(abs(cos(a)) ** e + abs(sin(a)) ** e) ** (-1 / e)]]
    b.loft([sec(1.7, 1.5, -1.9), sec(2.15, 1.9, -1.1), sec(2.75, 2.3, .6), sec(2.8, 2.35, 1.9), sec(2.35, 1.9, 2.75), sec(1.4, 1.1, 2.45)], 'snow', angle=50, tint=0)
    for i, (x, y) in enumerate(((-1.45, -1.0), (1.4, -1.0), (-1.4, 1.0), (1.45, 1.0))):
        bola(b, C @ Vector((x, y, 2.45)), 1.12, 'brass' if i == 1 else 'snow', 2, (1, 1, .85), tint=0)
        q = [C @ Vector(p) for p in ((x * .75, y * .8, -1.4), (x * 1.25, y * 1.1, -3.4), (x * 1.15, y * 1.05, -5.0), (x * .55, y * .8, -6.7 + .5 * (i % 2)))]
        b.tube(cr(q, 2), [1.05, 1.0, .88, .72, .5, .3, .06], 'snow', sides=7, angle=50, tint=0)
    m = C @ Matrix.Translation((-1.0, -2.2, .7)) @ base(F)      # la caries
    b.lathe([(.95, -.4), (.85, .28), (.55, .25), (.4, -.1), (0, -.15)], 'lava', 9, mat=m, tint=0)
    b.lathe([(.45, .1), (0, .16)], 'glow2', 7, mat=m, tint=1)
    b.tube([C @ Vector(p) for p in ((.7, -2.42, 2.6), (.4, -2.5, 1.5), (.9, -2.5, .6), (.5, -2.35, -.4), (.8, -2.1, -1.2))], [.05, .11, .13, .1, .04], 'lava', sides=4, tint=0)
    P_ = [C @ Vector((cos(a) * 2.95 * k, sin(a) * 2.5 * k, -.55)) for a in [2 * pi * i / 14 for i in range(14)] for k in [(abs(cos(a)) ** 3 + abs(sin(a)) ** 3) ** (-1 / 3) * .87]]
    b.tube(P_, .42, 'metal_painted', sides=5, closed=True, tint=1)   # el fleje
    b.bolts([p + Vector((0, -.4, 0)) for p in P_ if p.y < -10.5], .2, F, 'brass')
    b.box((2.4, 1.5, 2.0), H + Vector((0, -.2, -.8)), 'metal_plate', bevel=.2)
    tubo(b, [A + Vector((0, -1.2, 1)), (13.2, -5.0, 6.6), (15.8, -7.4, 3.8), H + Vector((1, 0, -.6))], .24, 'rubber', 5)

def arterias(b):
    """aorta de tubería: codo grueso con dos ramas, bridas y las bocas echando fuego"""
    O = Vector((6.2, .4, 5.9))
    G = cr([O, O + Vector((.7, -.2, 2.0)), O + Vector((2.6, -.8, 3.7)), O + Vector((4.9, -2.0, 3.7)), O + Vector((6.6, -4.4, 2.9))], 4)
    b.tube(G, [1.7 - .035 * i for i in range(len(G))], 'metal_painted', sides=11, angle=50, tint=1)
    def boca(p, d, R):
        m = Matrix.Translation(p) @ base(d)
        b.lathe([(R * .95, -.4), (R * 1.35, -.35), (R * 1.35, .1), (R * 1.1, .2), (R * 1.1, .6), (R * .82, .6), (R * .8, 0), (0, -.1)], 'steel', 12, mat=m, angle=30, tint=0)
        b.lathe([(R * .8, .2), (0, .45)], 'glow2', 10, mat=m, tint=1)
        b.bolts([m @ Vector((cos(i * pi / 3) * R * 1.22, sin(i * pi / 3) * R * 1.22, .12)) for i in range(6)], .15, d, 'brass')
    boca(G[-1], G[-1] - G[-2], 1.2)
    for k, R in ((3, 1.72), (8, 1.62), (12, 1.45)):
        d = (G[k + 1] - G[k - 1]).normalized()
        b.lathe([(R * .9, -.3), (R * 1.25, -.3), (R * 1.25, -.04), (R * 1.1, 0), (R * 1.25, .04), (R * 1.25, .3), (R * .9, .3)], 'brass' if k == 8 else 'rust', 12, mat=Matrix.Translation(G[k]) @ base(d), angle=30, tint=0)
    for k, p1, p2, R, s in ((5, (1.6, -.4, 3.6), (2.4, -.6, 5.2), .85, 'coral'), (10, (4.6, .4, 4.6), (5.6, .6, 6.1), .72, 'rust')):
        P_ = cr([G[k], O + Vector(p1), O + Vector(p2)], 4)
        b.tube(P_, [R * 1.25] + [R] * (len(P_) - 1), s, sides=8, tint=1)
        boca(P_[-1], P_[-1] - P_[-2], R * .85)
    m = Matrix.Translation(G[6] + Vector((0, -1.9, 0))) @ base(F)      # llave de paso
    b.rod(G[6], m @ Vector((0, 0, .1)), .3, 'steel', 6)
    b.tube([m @ Vector((cos(2 * pi * i / 12) * 1.05, sin(2 * pi * i / 12) * 1.05, 0)) for i in range(12)], .18, 'brass', sides=4, closed=True)
    for i in range(3):
        a = pi * i / 3 + .3
        b.rod(m @ Vector((cos(a), sin(a), 0)), m @ Vector((-cos(a), -sin(a), 0)), .12, 'brass', 4)
    tubo(b, [O + Vector((-.6, -1.6, .2)), O + Vector((.4, -2.4, 1.8)), G[7] + Vector((.8, -1.8, -1.2)), G[12] + Vector((.2, -.9, -1.2))], .2, 'rubber', 5)

def gorguera(b):
    """collar de colmillos ensartados: detrás de la cabeza hace de corona"""
    r = b.rng
    O = Vector((0, -3.2, 3.7))
    pt = lambda a, k: O + Vector((cos(a) * 6.5 * k, 0, sin(a) * 5.0 * k))
    AA = [radians(-6 + 192 * i / 24) for i in range(25)]
    b.tube([pt(a, 1.0) for a in AA], .62, 'metal_painted', sides=8, tint=1)
    b.tube([pt(a, .82) for a in AA], .3, 'brass', sides=6)
    N = 13
    for i in range(N):
        a = radians(4 + 172 * i / (N - 1))
        p, u = pt(a, 1.0), Vector((cos(a), -.12, sin(a) * 1.0)).normalized()
        L = (4.8 if i % 2 == 0 else 2.8) * (1 - .22 * abs(i - 6) / 6) * (.62 if i == 9 else 1)
        w = .95 if i % 2 == 0 else .7
        s = u.cross(F).normalized() * (.5 if i < 6 else -.5) * (0 if i == 6 else 1)
        P_ = [p - u * .8, p + u * L * .25, p + u * L * .6 + s * .35, p + u * L + s * 1.1]
        b.tube(P_, [w * .8, w, w * .68, .06 if i != 9 else .5], 'snow' if i != 4 else 'brass', sides=7, angle=50, tint=0)
        b.rod(p - u * .15, p + u * .55, w * 1.12, 'steel' if i % 2 else 'metal_painted', 8, tint=0 if i % 2 else 1)
        if i % 2:
            bola(b, p + Vector((0, -.8, 0)), .36, 'glow2', 1, tint=1)
    for i in range(0, 12, 3):
        a, c = radians(4 + 172 * i / 12), radians(4 + 172 * (i + 2) / 12)
        cadena(b, pt(a, 1.12) + Vector((0, -.9, 0)), pt(c, 1.12) + Vector((0, -.9, 0)), .7, .34)
    b.box((4.6, 1.8, 1.8), O + Vector((0, .6, 3.2)), 'metal_plate', bevel=.2)
    for sg in (1, -1):
        b.beam(O + Vector((sg * 1.8, -.2, 2.6)), pt(radians(90 - sg * 38), 1), .7, 'rust', bevel=.08)

def piston(b):
    """émbolo con cabeza de maza de ablandar carne"""
    C_ = Vector((0, -11.3, -11.6))
    up = M(C_)
    b.lathe([(1.0, 3.9), (1.7, 3.7), (1.7, 3.1), (1.45, 3.0), (1.45, .9), (1.8, .8), (1.8, .2), (.9, .1)][::-1], 'metal_painted', 14, mat=up, angle=30, tint=1)
    for z in (1.4, 1.95, 2.5):
        b.lathe([(1.4, z - .13), (1.66, z - .1), (1.66, z + .1), (1.4, z + .13)], 'brass', 14, mat=up, closed=True)
    b.rod(C_ + Vector((0, 0, .6)), C_ + Vector((0, 0, -2.0)), .85, 'steel', 12)
    b.lathe([(1.2, -1.2), (2.3, -1.6), (3.3, -1.9), (3.45, -2.2), (3.45, -2.5), (3.2, -2.6), (3.2, -2.8), (3.45, -2.9), (3.45, -3.2), (3.2, -3.3), (3.2, -3.5), (3.45, -3.6), (3.45, -4.3), (3.2, -4.5)][::-1], 'metal_plate', 18, mat=up, angle=30, tint=0)
    b.lathe([(3.5, -3.95), (3.62, -3.9), (3.62, -3.65), (3.5, -3.6)], 'metal_painted', 18, mat=up, closed=True, tint=1)
    for i in range(-3, 4):       # pirámides
        for j in range(-3, 4):
            if i * i + j * j > 11:
                continue
            c = C_ + Vector((i * .92, j * .92, -4.4))
            b.add([c + Vector((x * .46, y * .46, 0)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [c + Vector((0, 0, -1.15))], [(0, 1, 2, 3), (1, 0, 4), (2, 1, 4), (3, 2, 4), (0, 3, 4)], 'steel', tint=0, angle=20)
    for sg in (1, -1):
        b.rod(C_ + Vector((sg * 2.3, 0, 2.9)), C_ + Vector((sg * 2.3, 0, -1.7)), .3, 'steel', 7)
        b.box((2.4, 1.2, .7), C_ + Vector((sg * 1.5, 0, 2.9)), 'rust', bevel=.1, tint=0)
        b.cyl(.55, .5, C_ + Vector((sg * 2.3, 0, 3.4)), 'brass', segs=6, bevel=0)
        tubo(b, [C_ + Vector((sg * 1.2, -1.0, 2.4)), C_ + Vector((sg * 3.2, -1.2, 1.6)), C_ + Vector((sg * 3.0, -1.0, -.6)), C_ + Vector((sg * 2.0, -1.0, -1.6))], .2, 'rubber', 5)
    m = Matrix.Translation(C_ + Vector((0, -1.75, 2.0))) @ base(F)     # manómetro a tope
    b.lathe([(.9, -.4), (.95, .1), (.8, .16), (.78, .02), (0, .02)], 'brass', 12, mat=m, angle=30)
    b.lathe([(.76, .05), (0, .07)], 'snow', 12, mat=m, tint=0)
    b.beam(m @ Vector((-.1, -.1, .12)), m @ Vector((.5, .42, .12)), .12, 'metal_painted', bevel=0, tint=1)
    b.rod(C_ + Vector((0, 0, 3.6)), C_ + Vector((0, 1.1, 4.8)), .7, 'steel', 8)

if __name__ == '__main__':
    monta(10, {'cuerpo': cuerpo, 'pieza_1': muela, 'pieza_2': espejo(muela), 'pieza_3': arterias, 'pieza_4': espejo(arterias), 'pieza_5': gorguera, 'pieza_6': piston}, D, -7.4, 12.2, pint=(.48, .012, .008))
