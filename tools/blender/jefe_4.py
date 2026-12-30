"""4 · Madre Escoria: alto horno con delantal de cadenas, barriga de metal fundido y la permanente hecha de chimeneas."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_extra import *
from jefe_espalda import calzada, monta

D = 10.0   # altura de la calzada de la espalda

PF = [(0, 6.6), (.12, 8.4), (.3, 9.4), (.46, 8.6), (.58, 7.9), (.74, 8.3), (.88, 7.4), (1, 5.4)]
def horno(u, v):
    a, q = 2 * pi * u, interp(PF, v)
    return Vector((cos(a) * q, sin(a) * q, lerp(-10.4, 8.6, v)))

def rueda(b, m, R, slot='rust', n=5, **kw):
    """volante de válvula"""
    b.tube([m @ Vector((cos(i * pi / 6) * R, sin(i * pi / 6) * R, .3)) for i in range(12)], R * .13, slot, sides=6, closed=True, **kw)
    for i in range(n):
        a = i * 2 * pi / n
        b.rod(m @ Vector((0, 0, .15)), m @ Vector((cos(a) * R, sin(a) * R, .3)), R * .09, slot, 4, **kw)
    b.lathe([(R * .22, -.5), (R * .24, .4), (0, .5)], 'brass', 8, mat=m)

def cuerpo(b):
    r = b.rng
    b.lathe([(q * .965, lerp(-10.4, 8.6, v)) for v, q in PF], 'lava', 24, angle=40, tint=0)
    barriga = lambda u, v: not (.12 < v < .5 and .64 < u < .86) and not (.52 < v < .72 and .66 < u < .84)
    piel(b, horno, 18, 8, ('rust', 'metal_plate', 'rust', 'concrete'), t=.32, pinta=.25, falta=.03, baila=.2, sub=(1, 1), rem=.35, zona=barriga)
    for v, w, s, t in ((.02, .5, 'metal_plate', 0), (.51, .55, 'rust', 1), (.99, .6, 'metal_plate', 0)):   # zunchos
        q = interp(PF, v)
        b.tube([Vector((cos(i * pi / 13) * (q + .15), sin(i * pi / 13) * (q + .15), lerp(-10.4, 8.6, v))) for i in range(26)], w, s, sides=6, closed=True, tint=t)
    # barriga: la ventana del crisol, con el metal que rebosa
    m = Matrix.Translation((0, -8.3, -4.9)) @ base((0, -1, -.03))
    el = lambda k, z, dy=0: [m @ Vector((cos(2 * pi * i / 22) * 5.2 * k, sin(2 * pi * i / 22) * 3.6 * k + dy, z)) for i in range(22)]
    b.loft([el(1.02, -1.2), el(1.2, -.4), el(1.22, 1.3), el(1.1, 1.75), el(1.0, 1.5), el(.96, .2)], 'metal_plate', angle=30, tint=0)
    b.loft([el(1.0, .1), el(.97, .6), el(.8, 1.15), el(.4, 1.5), el(.08, 1.6)], 'glow2', angle=60, tint=.35)
    b.bolts([m @ Vector((cos(a) * 6.0, sin(a) * 4.15, 1.6)) for a in [i * pi / 8 for i in range(16)]], .3, F, 'steel')
    for _ in range(9):   # costras de escoria flotando
        a, k = r.uniform(0, 6.28), r.uniform(.1, .78)
        v, f = b.ico(1)
        s = r.uniform(.45, 1.0)
        b.add([m @ Vector((cos(a) * 5.0 * k + q.x * s * 1.5, sin(a) * 3.4 * k + q.y * s, 1.55 - k * k * .5 + q.z * .25)) for q in v], f, 'lava', tint=0, angle=20)
    for x, L in ((-2.6, 2.0), (-.9, 1.2), (1.4, 2.3), (2.9, 1.5)):   # chorretones
        p = m @ Vector((x, -3.4, 1.6))
        b.tube([p + Vector((0, .3, .6)), p + Vector((0, -.55, -.2)), p + Vector((0, -.5, -L * .6)), p + Vector((0, -.4, -L))], [.36, .42, .3, .42], 'glow2', sides=6, tint=.5)
    for x in (-3.0, 0, 3.0):   # rejas del crisol
        h = sqrt(1 - (x / 5.4) ** 2) * 3.8
        b.beam(m @ Vector((x, -h, 1.95)), m @ Vector((x, h, 1.95)), .34, 'steel', bevel=0)
    # delantal de cadenas recogido a los lados como una cortina
    for sg in (1, -1):
        for i in range(6):
            a = radians(-90 + sg * (27 + i * 13))
            R0 = 9.1
            p = Vector((cos(a) * R0, sin(a) * R0 - .5, -.9))
            e = radians(-90 + sg * (46 + i * 10))
            q = Vector((cos(e) * 10.1, sin(e) * 10.1, -6.2 + i * .25))
            cadena(b, p, q, -.4, .56, g=.3)
            cadena(b, q, q + Vector((r.uniform(-.3, .3), 0, -3.9 + i * .3)), 0, .56, g=.3)
        a = radians(-90 + sg * 62)
        b.box((2.2, 1.2, 1.5), (cos(a) * 10.3, sin(a) * 10.3, -5.9), 'brass', rot=(0, 0, math.degrees(a) + 90), bevel=.2)
    # cara: morro, labios pintados, pestañas y un lunar
    chapa(b, [(-6.6, -2.7), (-4.6, -3.5), (4.6, -3.5), (6.6, -2.7), (7.4, 1.4), (6.2, 5.2), (2.4, 6.1), (-2.4, 6.1), (-6.2, 5.2), (-7.4, 1.4)], (0, -7.6, 2.9), (0, -1, -.02), .9, 'metal_plate', bevel=.25, tint=0)
    for sg in (1, -1):
        pm = [(1.2, -.9), (6.8, -.6), (6.4, 1.2), (5.8, 4.7), (2.3, 5.5), (.7, 2.2)]
        pm = pm if sg > 0 else [(-x, z) for x, z in pm[::-1]]
        chapa(b, rota(b, pm, .2, 2), (0, -8.45, 2.9), (0, -1, -.02), .45, 'rust', bevel=.1, tint=0 if sg > 0 else 1)
        b.lathe([(1.7, -.2), (1.75, .2), (1.2, .6), (0, .75)], 'metal_painted', 12, mat=Matrix.Translation((sg * 5.5, -8.7, 1.0)) @ base((sg * .25, -1, 0)), angle=50, tint=1)   # colorete
        k = 1 if sg > 0 else 2
        rendija(b, k, (sg * 3.5, -9.3, 4.9), 4.4, 1.0, (sg * .14, -1, -.08), giro=15)
        q = Matrix.Translation((sg * 3.5, -9.7, 5.1)) @ base((sg * .14, -1, -.08))
        for i in range(4):   # pestañas de varilla
            a = radians((-28 + i * 19) if sg > 0 else (208 - i * 19))
            e = q.to_3x3() @ Vector((cos(a), sin(a), .35))
            diente(b, q @ Vector((cos(a) * 2.7, sin(a) * 1.5, .1)), e, 1.7, .2, 'rubber', 4, curva=0)
        tubo(b, [(sg * 6.7, -7.6, -.2), (sg * 8.6, -6.6, 1.6), (sg * 8.4, -6.0, 5.4), (sg * 6.4, -6.2, 7.6)], .45, 'brass', 8, bridas=2)
    b.lathe([(1.15, -.6), (1.2, 1.4), (.95, 2.0), (0, 2.1)], 'rust', 10, mat=Matrix.Translation((0, -9.0, 3.1)) @ base((0, -1, -.22)), angle=30, tint=1)   # nariz: tapón de colada
    b.cyl(1.4, .5, (0, -9.7, 3.0), 'brass', rot=(80, 0, 0), segs=6, bevel=.08)
    boca_brasa(b, (0, -11.0, .55), 7.4, 2.5, 1.5)
    for i in range(7):
        x = (i - 3) * 1.02
        h = sqrt(1 - (x / 4.2) ** 2) * 1.2
        b.box((.86, .55, r.uniform(.8, 1.25)), (x, -11.3, .55 + h * .72), 'brass' if i == 5 else 'snow', rot=(0, r.uniform(-7, 7), 0), bevel=.08, tint=0)
        if i % 3 != 1:
            b.box((.86, .55, r.uniform(.6, 1.0)), (x + .3, -11.3, .55 - h * .78), 'snow', rot=(0, r.uniform(-7, 7), 0), bevel=.08, tint=0)
    P_ = [(-4.6, .6), (-3.4, 1.9), (-1.2, 2.55), (0, 2.05), (1.2, 2.55), (3.4, 1.9), (4.6, .6), (2.8, -.9), (0, -1.5), (-2.8, -.9)]
    b.tube(cr([Vector((x, -11.55, z)) for x, z in P_ + P_[:1]], 2)[:-1], .48, 'metal_painted', sides=6, closed=True, tint=1)   # labios
    b.bolts([(4.9, -9.9, -.5)], .55, F, 'rubber')
    numero(b, '4', (-5.2, -9.15, 3.4), (-.05, -1, 0), 1.6)
    # moño por detrás, garganta y tripas
    b.lathe([(6.4, 0), (6.6, .8), (5.4, 1.2), (4.6, 1.9)], 'rust', 18, mat=M((0, 0, 8.2)), angle=30, tint=1)
    for sg in (1, -1):
        tobera(b, 1 if sg > 0 else 2, (sg * 4.4, 4.0, -10.0), 1.8, 1.8)
        hueco(b, (sg * 8.0, -2.2, 1.4), (sg, -.3, .15), 1.9, vigas=5)
        hueco(b, (sg * 6.0, -1.4, 7.4), (sg * .8, -.3, .8), 1.6, vigas=5)
        escape(b, [(sg * 6, 6, -5), (sg * 8.6, 8.4, -4), (sg * 9.2, 9.2, 2.0)], .8)
        tubo(b, [(sg * 5.4, 6.6, -8), (sg * 7.4, 8.4, -2), (sg * 5.0, 7.4, 5), (sg * 2.0, 5.0, 8.4)], .9, 'metal_plate', 8, bridas=3)
        bandera(b, (sg * 9.6, -1.4, -1.0), 2.6, 4.4, (.2 * sg, 1, 0), n=4, tint=0)
        monigote(b, (sg * 7.2, -3.8, 5.9), 2.0, brazo=1.6) if sg > 0 else None
    hueco(b, (0, -3.6, 9.4), (0, -.45, 1), 2.4, vigas=7, petalos=9)
    b.rod((0, -7.0, -9.3), (0, -10.4, -9.5), 1.0, 'metal_plate', 10)
    hueco(b, (0, -10.3, -9.4), (0, -1, -.35), 1.4, vigas=4)
    def bocas(b, sg, y, i):    # chimeneas chatas con su rescoldo
        m = M((sg * 7.9, y, D - .3))
        b.lathe([(.7, -.6), (.6, .9), (.78, 1.0), (.78, 1.3), (.5, 1.3), (.45, .8), (0, .8)], 'rust' if i % 2 else 'metal_plate', 8, mat=m, angle=30, tint=i % 2)
        b.lathe([(.46, 1.05), (0, 1.15)], 'glow2', 8, mat=m, tint=1)
    calzada(b, D, -6.2, 12.2, ('grate', 'steel'), 'metal_painted', costilla='metal_plate', baja=3.4, mete=1.2, adorno=bocas, herida=(0, -2.6, 2.1))


def brazo(b):
    """brazo en jarras con la cuchara de colada, a punto de volcarla"""
    r = b.rng
    A, C_, D = Vector((8.8, -2.2, 1.6)), Vector((14.6, .6, -2.6)), Vector((13.5, -7.4, -.2))
    b.cyl(2.2, 2.0, A + Vector((.8, 0, 0)), 'rust', rot=(0, 90, 10), segs=14, bevel=.18, tint=1)
    b.cyl(1.0, 2.6, A + Vector((1.0, 0, 0)), 'brass', rot=(0, 90, 10), segs=6, bevel=0)
    for p, q, w in ((A + Vector((1, 0, 0)), C_, 1.25), (C_, D, 1.05)):
        d = (q - p).normalized()
        b.tube([p, p.lerp(q, .5), q], [w, w * 1.15, w * .9], 'metal_plate', sides=8, tint=0)
        for t in (.25, .5, .75):
            b.rod(p.lerp(q, t) - d * .22, p.lerp(q, t) + d * .22, w * 1.3, 'rust', 9, tint=1 if t == .5 else 0)
    b.cyl(1.7, 2.3, C_, 'rust', rot=(0, 70, 0), segs=12, bevel=.15, tint=1)
    b.cyl(.75, 2.8, C_, 'brass', rot=(0, 70, 0), segs=6, bevel=0)
    b.rod(A + Vector((1.4, -.9, -1.6)), C_ + Vector((-.4, -1.4, .2)), .4, 'steel', 7)
    # la cuchara: caldero con asa, rebosando
    q = Matrix.Translation(D + Vector((.2, -1.9, 1.6))) @ Matrix.Rotation(radians(17), 4, 'Y') @ Matrix.Rotation(radians(16), 4, 'X')
    b.lathe([(0, -2.7), (1.9, -2.6), (2.35, -1.8), (2.9, 1.9), (3.2, 2.0), (3.2, 2.5), (2.6, 2.5), (2.5, 1.7), (0, 1.6)], 'metal_plate', 16, mat=q, angle=30, tint=0)
    b.lathe([(2.62, -.4), (2.95, -.35), (3.05, .5), (2.75, .55)], 'rust', 16, mat=q, closed=True, angle=30, tint=1)
    b.lathe([(2.52, 2.0), (1.4, 2.12), (0, 2.18)], 'glow2', 16, mat=q, tint=.5)
    b.bolts([q @ Vector((cos(i * pi / 4 + .2) * 3.0, sin(i * pi / 4 + .2) * 3.0, .1)) for i in range(8)], .3, (0, -1, 0), 'steel')
    b.tube([q @ Vector((sin(t) * 3.35, 0, 1.2 + cos(t) * 3.6)) for t in [radians(-90 + i * 22.5) for i in range(9)]], .3, 'steel', sides=6)
    for x, L in ((-1.5, 2.2), (-.2, 3.4), (1.0, 1.6)):   # por el labio de delante
        p = q @ Vector((x, -2.9 + abs(x) * .22, 2.4))
        b.tube([p + Vector((0, .6, .05)), p + Vector((0, -.35, -.1)), p + Vector((0, -.35, -L * .6)), p + Vector((0, -.2, -L))], [.34, .42, .28, .4], 'glow2', sides=6, tint=.5)
    for _ in range(4):
        a = r.uniform(0, 6.28)
        v, f = b.ico(1)
        b.add([q @ Vector((cos(a) * 1.4 + p.x * .8, sin(a) * 1.4 + p.y * .6, 2.2 + p.z * .25)) for p in v], f, 'lava', tint=0, angle=20)
    numero(b, '4', q @ Vector((.3, -2.95, -.9)), (.1, -1, -.2), 1.4)
    cadena(b, C_ + Vector((0, -1.2, -1.2)), D + Vector((0, 0, -.9)), 1.6, .46)

def rulos(b):
    """los rulos: rollos de tubo con su pasador de válvula, y una tubería que los enreda"""
    r = b.rng
    for i, (c, L, R, g) in enumerate(((Vector((7.6, -3.4, 7.4)), 4.6, 1.55, 12), (Vector((8.6, -.4, 9.9)), 4.4, 1.65, -6), (Vector((7.0, -4.2, 10.6)), 4.0, 1.4, 20), (Vector((9.6, 2.6, 7.3)), 4.4, 1.6, 4))):
        m = Matrix.Translation(c) @ base((1, -.25, math.tan(radians(g))))
        b.lathe([(R * .6, -L / 2), (R, -L / 2 + .05), (R, L / 2 - .05), (R * .6, L / 2), (R * .55, L / 2 - .7), (0, L / 2 - .8)], ('rust', 'brass', 'metal_plate', 'rust')[i], 12, mat=m, angle=30, tint=(1, 0, 0, 0)[i])
        for z in (-.36, 0, .36):
            b.lathe([(R, z * L - .22), (R * 1.13, z * L - .12), (R * 1.13, z * L + .12), (R, z * L + .22)], 'steel' if i % 2 else 'metal_plate', 12, mat=m, closed=True, angle=30, tint=0)
        b.lathe([(R * .5, L / 2 - .62), (0, L / 2 - .5)], 'glow2', 8, mat=m, tint=.4)
        b.rod(m @ Vector((R * .5, -R * 1.25, -L * .55)), m @ Vector((-R * .3, -R * 1.25, L * .5)), .16, 'brass', 5)   # la horquilla
    rueda(b, Matrix.Translation((10.4, -4.2, 7.7)) @ base((.8, -.6, .2)), 1.35, 'metal_painted', tint=1)
    rueda(b, Matrix.Translation((8.8, -6.3, 10.7)) @ base((.4, -1, .3)), 1.1, 'metal_painted', tint=1)
    tubo(b, [(5.8, -4.6, 6.4), (6.6, -6.4, 8.6), (9.0, -4.6, 9.0), (10.6, -1.8, 8.4), (11.4, 1.0, 9.6)], .3, 'brass', 7, bridas=3)
    tubo(b, [(11.6, 3.0, 7.0), (12.4, 1.0, 5.4), (11.0, -1.6, 4.4)], .34, 'rust', 7, bridas=1)   # mechón suelto
    escape(b, [(9.4, 2.8, 8.6), (11.4, 3.4, 10.4), (12.6, 3.4, 12.0)], .5)

def peinado(b):
    """abanico de chimeneas cardadas, con hollín y ascuas en las puntas"""
    r = b.rng
    O = Vector((0, -3.2, 6.0))
    b.box((11.0, 3.6, 1.6), (0, -3.4, 9.2), 'metal_painted', bevel=.3, tint=1)
    b.lathe([(1.5, -.3), (1.6, .3), (1.0, .8), (0, .9)], 'glow2', 10, mat=Matrix.Translation((0, -5.3, 9.6)) @ base(F), tint=.6)   # la peineta
    b.lathe([(1.5, -.2), (2.1, .1), (2.1, .6), (1.6, .7)], 'brass', 10, mat=Matrix.Translation((0, -5.3, 9.6)) @ base(F), closed=True)
    for i in range(9):
        t = (i - 4) / 4
        a = radians(90 - t * 58)
        d = Vector((cos(a), -.10 - .1 * (i % 2), sin(a))).normalized()
        p0 = O + d * 3.6 + Vector((0, .8 * (i % 2) - .4, 0))
        L = min(6.2 + .9 * (i % 2) + 1.7 * abs(t), (12.95 - p0.z) / d.z)
        R = (.98, .8)[i % 2]
        m = Matrix.Translation(p0) @ base(d)
        b.lathe([(R * .85, 0), (R * .8, L * .72), (R * .86, L * .74), (R * 1.35, L - .55), (R * 1.35, L), (R * 1.05, L), (R * .8, L - .8), (0, L - .9)], ('metal_plate', 'rust', 'brass', 'metal_plate', 'rust')[i % 5], 11, mat=m, angle=30, tint=0)
        for z in (.36, .56):
            b.lathe([(R * .82, L * z), (R * 1.02, L * z + .1), (R * 1.02, L * z + .5), (R * .82, L * z + .6)], 'rust', 11, mat=m, closed=True, angle=30, tint=1)
        b.lathe([(R * 1.0, L - .28), (0, L - .1)], 'glow2', 9, mat=m, tint=.6)
    for sg in (1, -1):   # cable que las ata, como una cinta
        b.tube(cr([O + Vector((sg * cos(radians(90 - k)) * 5.9, -1.5, sin(radians(90 - k)) * 5.9)) for k in (0, 18, 36, 56)], 2), .26, 'metal_painted', sides=5, tint=1)
        cadena(b, O + Vector((sg * 5.4, -1.2, 4.6)), O + Vector((sg * 1.4, -2.2, 3.6)), 1.0, .4)

def yunque(b):
    """yunque martillo: el mazo con que da de comer al horno"""
    r = b.rng
    C_ = Vector((0, -12.4, -13.4))
    m = Matrix.Translation(C_) @ Matrix.Rotation(radians(-5), 4, 'Y')
    pol = [(-3.3, -2.9), (3.3, -2.9), (3.2, -1.9), (1.9, -1.0), (1.8, .1), (3.0, .7), (3.6, 1.2), (6.4, 1.95), (6.8, 2.75), (3.6, 2.9), (-4.7, 2.9), (-4.8, 1.6), (-3.0, .9), (-1.8, .1), (-1.9, -1.0), (-3.2, -1.9)]
    b.prism(pol, 4.2, 'metal_plate', mat=m, bevel=.22, tint=0)
    b.prism([(-4.6, 2.05), (3.5, 2.05), (3.5, 2.98), (-4.6, 2.98)], 4.7, 'rust', mat=m, bevel=.12, tint=1)   # banda pintada
    b.prism([(-3.5, -3.1), (3.5, -3.1), (3.4, -2.2), (-3.4, -2.2)], 4.7, 'steel', mat=m, bevel=.12, tint=0)
    for x in (-2.6, -.9, .9, 2.6):   # tacos en la pisada
        b.box((1.0, 4.0, .6), m @ Vector((x, 0, -3.3)), 'steel', rot=(0, 5, 0), bevel=.08, tint=0)
    numero(b, '4', m @ Vector((0, -2.13, -.35)), F, 1.9)
    b.bolts([m @ Vector((x, -2.4, 2.5)) for x in (-4.0, -2.0, 0, 2.0)], .3, F, 'brass')
    b.tube([m @ Vector(p) for p in ((-1.9, -2.2, 1.9), (-1.4, -2.25, .9), (-1.9, -2.2, .2))], [.05, .2, .05], 'glow2', sides=4, tint=.5)
    # mango hidráulico
    H = Vector((0, -10.6, -7.6))
    q = m @ Vector((0, .2, 2.9))
    b.rod(q, H, .75, 'steel', 10)
    b.rod(q.lerp(H, .42), H + (H - q).normalized() * .9, 1.25, 'metal_painted', 12, tint=1)
    b.lathe([(1.7, 0), (1.8, .5), (1.1, .9)], 'brass', 10, mat=Matrix.Translation(q) @ base(H - q), angle=30)
    b.cyl(.9, 3.6, H + Vector((0, .3, .5)), 'metal_plate', rot=(0, 90, 0), segs=10, bevel=.08)
    for sg in (1, -1):
        cadena(b, H + Vector((sg * 1.8, 0, .4)), m @ Vector((sg * 3.2, -.6, 3.1)), .5, .46)
        tubo(b, [H + Vector((sg * .9, -.9, .3)), H + Vector((sg * 1.6, -1.7, -1.4)), q + Vector((sg * .8, -1.0, .6))], .17, 'rubber', 5)

if __name__ == '__main__':
    monta(4, {'cuerpo': cuerpo, 'pieza_1': brazo, 'pieza_2': espejo(brazo), 'pieza_3': rulos, 'pieza_4': espejo(rulos), 'pieza_5': peinado, 'pieza_6': yunque}, D, -6.2, 12.2, pint=(.74, .07, .01))
