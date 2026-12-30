"""1 · Quijada de Hielo: proa de rompehielos partida en dos mandíbulas, con dientes de ancla."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_extra import *
from jefe_espalda import calzada, monta

D = 9.9   # altura de la calzada de la espalda

def proa(z0, z1, W, T, ym, yp, pan=1.5):
    """casco en cuña: u de babor a estribor por la roda, v de abajo arriba. W, T: [(v, semimanga)], [(v, y de la punta)]"""
    def f(u, v):
        t = 2 * u - 1
        a, sg, w, tip = abs(t), 1 if t >= 0 else -1, interp(W, v), interp(T, v)
        if a < .66:
            q = a / .66
            return Vector((sg * w * (1 - (1 - q) ** pan), lerp(tip, ym, q ** 1.12), lerp(z0, z1, v)))
        q = (a - .66) / .34
        return Vector((sg * w * (1 - .14 * q * q), lerp(ym, yp, q), lerp(z0, z1, v)))
    return f

ALTA = proa(.6, 6.8, [(0, 8.6), (.5, 10.4), (1, 12.2)], [(0, -9.6), (.5, -11.0), (1, -13.4)], 1.0, 10.0)
BAJA = proa(-13.8, -5.6, [(0, 1.6), (.35, 5.2), (1, 9.0)], [(0, -8.6), (.35, -11.8), (1, -13.9)], -1.6, 2.2)

def casco(b, f, slot='lava', d=.25, n=20):
    b.loft([[f(i / n, v) + Vector((0, d, 0)) for i in range(n + 1)] for v in (0, .5, 1)], slot, tint=0)

def carambanos(b, f, n, L=(.7, 2.2), r=.26):
    R = b.rng
    for _ in range(n):
        p = Vector(f(R.random()))
        l = R.uniform(*L)
        b.lathe([(r * l * .55 + .06, .15), (r * l * .38, -l * .4), (0, -l)], 'snow', 5, mat=Matrix.Translation(p), angle=40, tint=R.random() * .25)

def nieve(b, c, w, d, h=.7):
    """tejadillo de nieve con el borde caído"""
    R = b.rng
    P_ = [(cos(a) ** 3 * .25 + cos(a) * .75, sin(a)) for a in [2 * pi * i / 10 for i in range(10)]]
    c = Vector(c)
    b.loft([[c + Vector((x * w / 2 * k, y * d / 2 * k, z * h * R.uniform(.85, 1.15))) for x, y in P_] for k, z in ((1, -.3), (1.06, .1), (.86, .7), (.4, 1))], 'snow', angle=60, tint=0)

def ancla(b, p, s, d=(0, -.35, -1), slot='steel'):
    """ancla de almirantazgo sin cepo: el diente de la casa"""
    m = Matrix.Translation(Vector(p)) @ base(d)
    b.tube([m @ Vector((0, 0, -s * .2)), m @ Vector((0, 0, s))], [s * .13, s * .16], slot, sides=6)
    for sg in (1, -1):
        b.tube([m @ Vector((0, 0, s)), m @ Vector((sg * s * .34, 0, s * .88)), m @ Vector((sg * s * .56, 0, s * .52))], [s * .17, s * .13, s * .1], slot, sides=6)
        b.add([m @ Vector(q) * 1.0 for q in ((sg * s * .36, -s * .2, s * .5), (sg * s * .78, -s * .2, s * .56), (sg * s * .62, 0, s * .1), (sg * s * .36, s * .2, s * .5), (sg * s * .78, s * .2, s * .56))], [(0, 1, 2), (4, 3, 2), (1, 0, 3, 4), (0, 2, 3), (1, 4, 2)], slot, tint=0)

def cuerpo(b):
    r = b.rng
    casco(b, ALTA)
    piel(b, ALTA, 14, 4, ('rust', 'metal_plate', 'metal_painted', 'metal_painted'), t=.34, pinta=.16, falta=.03, baila=.2, sub=(1, 1), rem=.5, zona=lambda u, v: .045 < u < .955)
    # cinta de hielo: la franja pintada que cierra el casco por abajo, y la regala
    for v, w, s, t in ((0, .55, 'rust', 1), (1, .5, 'metal_painted', 1)):
        P_ = [ALTA(i / 22, v) + Vector((0, -.25, 0)) for i in range(23)]
        b.tube(P_, w, s, sides=6, tint=t)
    # roda: la cuchilla
    b.loft([[ALTA(.5, v) + Vector(q) for q in ((-.75, .7, 0), (0, -1.1 - .3 * v, 0), (.75, .7, 0))] for v in (0, .25, .5, .75, 1)], 'steel', bevel=.1, tint=0)
    for v in (.2, .5, .8):
        for sg in (1, -1):
            cordon(b, [ALTA(.5 + sg * u, v) + Vector((0, -.4, 0)) for u in (.03, .1, .17)], .15)
    # garganta: la caldera al rojo entre las dos mandíbulas
    b.box((15.0, 13.0, 10.4), (0, 3.2, -4.4), 'metal_plate', bevel=.5, taper=(1.1, 1.05))
    b.box((14.0, 3.0, 8.0), (0, -4.2, -3.7), 'rust', bevel=.4)
    boca_brasa(b, (0, -7.6, -3.5), 14.0, 6.6, 2.0)   # media proa es boca
    for sg in (1, -1):   # costillas de la caldera
        for x in (4.4, 6.6):
            tubo(b, [(sg * x, -5.4, -7.6), (sg * (x + .9), -6.2, -4.6), (sg * x, -5.0, .4)], .34, 'steel', 7)
    # dientes de arriba: colmillos de ancla y cuñas
    for i in range(11):
        u = .5 + (i - 5) * .057
        p = ALTA(u, 0) + Vector((0, .3, -.1))
        if i in (2, 8):
            ancla(b, p, 3.5, ((u - .5) * 1.0, -.22, -1))
        elif i % 2:
            diente(b, p, ((u - .5) * .6, -.15, -1), r.uniform(1.8, 2.5), .62, 'steel', 5)
        else:
            diente(b, p, ((u - .5) * .6 + r.uniform(-.1, .1), -.1, -1), r.uniform(1.1, 1.7), .55, 'brass' if i == 5 else 'snow', 5)
    # ojos: dos escobenes pequeños y altos, pegados a la regala, con la cadena del ancla saliendo como una lágrima
    for sg in (1, -1):
        k = 1 if sg > 0 else 2
        c = Vector((sg * 4.7, -9.8, 4.5))
        d = Vector((sg * .42, -1, .02)).normalized()
        b.rod(c + d * -2.4, c + d * .1, 1.5, 'metal_plate', 12)
        ojo(b, k, c + d * .4, 1.3, d, giro=24, parrilla=1)
        cadena(b, c + Vector((sg * 1.2, -.3, -1.3)), c + Vector((sg * 4.3, 1.8, -6.4)), .5, .62)
        numero(b, '1', ALTA(.5 + sg * .235, .30) + d * .6 + Vector((sg * .6, 0, 0)), Vector((sg * .75, -1, 0)), 2.0)
        for j in range(4):   # marcas de calado
            p = ALTA(.5 + sg * .045, .12 + j * .2) + Vector((sg * .2, -.45, 0))
            b.box((.75, .1, .16), p, 'snow', rot=(0, 0, sg * 38), bevel=0, tint=0)
        parche(b, ALTA(.5 + sg * .12, .16) + Vector((sg * .25, -.42, 0)), Vector((sg * .9, -1, -.1)), 1.9, 1.5, 'steel' if sg > 0 else 'rust', 9 * sg)
    # cubierta y puente: ventanas encendidas tras la regala
    b.loft([[ALTA(i / 18, .93) for i in range(19)], [ALTA(i / 18, .97) for i in range(19)]], 'metal_plate')
    b.box((11.6, 6.4, 3.2), (0, 2.2, 7.9), 'metal_painted', bevel=.22, taper=(.94, .94), tint=0)
    b.box((12.4, 7.0, .5), (0, 2.0, 9.6), 'rust', bevel=.12, tint=1)
    for i in range(7):
        b.box((1.1, .2, .95), ((i - 3) * 1.5, -1.15, 8.3), 'glow2' if i not in (1, 4) else 'rubber', bevel=0, tint=.4)
    nieve(b, (-3.4, 2.4, 10.0), 5.0, 5.6, .8)
    nieve(b, (3.9, 2.6, 9.95), 3.6, 4.6, .5)
    b.box((7.4, .25, 1.1), (0, -1.5, 7.0), 'metal_painted', bevel=.05, tint=1)
    for sg in (1, -1):
        b.tube([ALTA(.5 + sg * u, 1) + Vector((-sg * .5, .8, 1.4)) for u in (.06, .16, .27, .38, .48)], .09, 'steel', sides=4)
        for u in (.06, .16, .27, .38, .48):
            p = ALTA(.5 + sg * u, 1) + Vector((-sg * .5, .8, 0))
            b.rod(p, p + Vector((0, 0, 1.5)), .1, 'steel', 4)
        monigote(b, ALTA(.5 + sg * .17, 1) + Vector((-sg * 1.4, 1.6, .1)), 2.0, brazo=1.5 * sg)
        tobera(b, 1 if sg > 0 else 2, (sg * 5.0, 5.6, -9.0), 2.0, 2.4)
        hueco(b, (sg * 11.6, 2.4, 4.0), (sg, -.3, .3), 2.0)
        hueco(b, (sg * 8.4, -.6, 7.0), (0, -.3, 1), 1.7, vigas=5, petalos=6)
        hueco(b, (sg * 8.2, -.6, -4.4), (sg, -.35, -.1), 1.7, vigas=5)
        bandera(b, (sg * 9.9, -1.6, -1.4), 2.2, 4.6, (.35, 1 * sg, 0), n=4, tint=0)
        escape(b, [(sg * 6.5, 9, -4), (sg * 9.4, 10.4, -3), (sg * 10.4, 11.2, 1.0)], .6)
        tubo(b, [(sg * 7.4, -3.2, -7.8), (sg * 9.0, -1.0, -6.8), (sg * 9.4, 2.0, -2.2)], .4, 'brass', 7, bridas=2)
    hueco(b, (0, .6, 9.9), (0, -.5, 1), 1.6, vigas=6, petalos=8)
    carambanos(b, lambda t: ALTA(.06 + .88 * t, 0) + Vector((0, -.2, -.4)), 20, (.6, 1.7))
    carambanos(b, lambda t: ALTA(.06 + .88 * t, 1) + Vector((0, -.65, -.3)), 20, (.8, 2.6))
    for i in range(7):   # costra de hielo en la regala
        u = r.uniform(.1, .9)
        nieve(b, ALTA(u, 1) + Vector((0, .3, .35)), r.uniform(1.6, 3.2), 1.8, .6)
    def hielo(b, sg, y, i):    # témpanos en las bordas
        diente(b, (sg * 7.6, y, D - .3), (sg * .5, 0, 1), 1.5 + .7 * (i % 2), .55, 'ice', 5)
        diente(b, (sg * 7.7, y + 1.1, D - .4), (sg * .9, .2, 1), 1.1, .4, 'snow', 5)
    calzada(b, D, -6.0, 12.2, ('steel', 'snow'), 'metal_painted', costilla='metal_plate', baja=3.0, mete=.6, adorno=hielo, herida=(0, .4, 1.8))


def grua(b):
    """grúa de cubierta con el garfio helado: brazo de celosía que sale en alto y se dobla hacia delante"""
    r = b.rng
    A, B_, C_ = Vector((12.4, 2.2, 4.0)), Vector((15.0, 0.4, 11.4)), Vector((16.2, -7.6, 8.6))
    b.cyl(1.5, 2.6, A, 'metal_plate', segs=12, bevel=.12)
    b.lathe([(1.9, -.4), (1.9, .3), (1.5, .5)], 'rust', 12, mat=M(A + Vector((0, 0, 1.0))), tint=1)
    b.box((2.3, 2.7, 2.6), A + Vector((.6, .5, 2.4)), 'metal_painted', rot=(0, 14, 8), bevel=.2, tint=1)
    b.box((1.5, .2, 1.0), A + Vector((.7, -.95, 2.8)), 'glow2', rot=(0, 14, 8), bevel=0, tint=.4)
    b.truss(A + Vector((0, 0, 1)), B_, 1.9, 'metal_painted', chord=.42, bays=4)
    b.truss(B_, C_, 1.6, 'rust', chord=.38, bays=5)
    b.cyl(1.3, 2.4, B_, 'brass', rot=(0, 90, 0), segs=10, bevel=.08)
    b.cyl(1.05, 1.4, C_, 'steel', rot=(0, 90, 0), segs=10, bevel=.06)
    b.box((2.2, 2.6, 2.0), B_ + Vector((-.3, 2.0, .3)), 'concrete', bevel=.25, rot=(12, 0, 6))   # contrapeso
    cable(b, A + Vector((.3, 2.0, 3.6)), B_ + Vector((0, .9, .8)), -.2, .1, 'steel', 3)
    cable(b, B_ + Vector((0, 0, 1.0)), C_ + Vector((0, 0, .7)), .3, .1, 'steel', 4)
    H = C_ + Vector((0, -.3, -6.6))
    for x in (-.35, .35):
        b.rod(C_ + Vector((x, -.3, 0)), H + Vector((x * .8, 0, 1.6)), .1, 'steel', 4)
    b.box((2.1, 1.4, 2.0), H + Vector((0, 0, 1.3)), 'rust', bevel=.18, tint=1)
    b.cyl(.55, 1.4, H + Vector((0, 0, 1.4)), 'brass', rot=(90, 0, 0), segs=8)
    # garfio
    a = [radians(100 - i * 32) for i in range(8)]
    b.tube([H + Vector((0, 0, .7))] + [H + Vector((-1.5 * cos(t) * 1.0, 0, -1.5 + 1.6 * sin(t))) for t in a], [.5, .55, .62, .72, .76, .7, .58, .4, .1], 'steel', sides=7, tint=0)
    carambanos(b, lambda t: H + Vector((lerp(-1.4, 1.5, t), 0, -2.9 + .8 * abs(t - .5))), 4, (.8, 1.8), .3)
    carambanos(b, lambda t: B_.lerp(C_, t) + Vector((r.uniform(-.4, .4), 0, -.5)), 9, (.6, 2.0))
    nieve(b, A + Vector((.6, .5, 3.8)), 2.8, 3.0, .6)
    nieve(b, B_ + Vector((-.3, 1.8, 1.3)), 2.4, 2.9, .5)
    bandera(b, B_.lerp(C_, .3) + Vector((0, 0, -.5)), 2.4, 3.0, (0, 1, .3), n=4, tint=0)

def chimenea(b):
    """chimenea gemela con franja pintada y hollín"""
    c = Vector((8.3, -.6, 7.4))
    m = Matrix.Translation(c) @ base((.16, .1, 1)) @ Matrix.Scale(1.65, 4)
    b.lathe([(1.75, -.4), (1.75, 0), (1.35, .4), (1.3, 1.0)], 'metal_plate', 12, mat=m, tint=0)
    b.lathe([(1.36, 1.0), (1.42, 1.1), (1.36, 2.1), (1.3, 2.2)], 'rust', 12, mat=m, angle=30, tint=1)
    b.lathe([(1.3, 1.9), (1.24, 2.6), (1.6, 2.7), (1.6, 3.15), (1.1, 3.15), (1.0, 2.2), (0, 2.1)], 'metal_plate', 12, mat=m, angle=30, tint=0)
    b.lathe([(1.0, 2.45), (0, 2.6)], 'glow2', 10, mat=m, tint=.7)
    for a in (0, 1, 2, 3):
        t = a * pi / 2 + .5
        b.rod(m @ Vector((1.45 * cos(t), 1.45 * sin(t), 0)), m @ Vector((1.5 * cos(t), 1.5 * sin(t), 3.0)), .12, 'steel', 4)
    tubo(b, [m @ Vector((0, -1.7, -.2)), m @ Vector((0, -2.0, 1.2)), m @ Vector((.3, -1.45, 2.3))], .24, 'brass', 6, bridas=1)
    b.lathe([(.12, 0), (.3, .5), (.62, .8), (.45, .75), (0, .5)], 'brass', 8, mat=Matrix.Translation(m @ Vector((-1.7, -.8, .9))) @ base((0, -1, .3)))   # sirena
    carambanos(b, lambda t: m @ Vector((1.6 * cos(t * 6.28), 1.6 * sin(t * 6.28), 2.7)), 8, (.6, 1.5))

def corona(b):
    """mástil de radares cubierto de carámbanos, con cofa"""
    r, c = b.rng, Vector((0, .6, 9.6))
    b.lathe([(1.2, 0), (1.2, .35), (.7, .5)], 'rust', 10, mat=M(c), tint=1)
    b.tube([c, c + Vector((0, 0, 3.7))], [.5, .26], 'metal_plate', sides=8)
    for z, w, t in ((1.2, 8.4, 6), (2.7, 5.4, -5)):   # vergas
        b.box((w, .5, .6), c + Vector((0, -.1, z)), 'metal_painted', rot=(0, t, 0), bevel=.05, tint=1)
        carambanos(b, lambda q, w=w, z=z, t=t: c + Vector((lerp(-w / 2, w / 2, q), -.1, z - .15 - lerp(-w / 2, w / 2, q) * math.tan(radians(t)))), 9, (.5, 1.35), .3)
    m = Matrix.Translation(c + Vector((-2.4, -.6, 2.3))) @ base((-.3, -1, .1)) @ Matrix.Scale(1.35, 4)   # plato
    b.lathe([(0, -.1), (.9, .15), (1.35, .6), (1.25, .62), (.8, .25), (0, .05)], 'metal_painted', 12, mat=m, angle=40, tint=0)
    b.rod(m @ Vector((0, 0, 0)), m @ Vector((0, 0, 1.0)), .1, 'steel', 4)
    b.box((.3,) * 3, m @ Vector((0, 0, 1.05)), 'glow2', bevel=0, tint=1)
    b.box((3.0, .5, .55), c + Vector((1.9, -.6, 2.0)), 'steel', rot=(0, 0, 24), bevel=.08)   # radar de barra
    b.lathe([(.5, 0), (.5, .3), (.3, .55), (0, .6)], 'glow2', 8, mat=M(c + Vector((0, 0, 3.4))), tint=1)
    for sg in (1, -1):
        cable(b, c + Vector((0, 0, 2.7)), c + Vector((sg * 4.8, .6, .1)), .1, .08, 'steel', 3)

def quijada(b):
    """la mandíbula de abajo: media proa llena de brasas y dientes"""
    r = b.rng
    casco(b, BAJA)
    piel(b, BAJA, 12, 3, ('rust', 'metal_plate', 'rust'), t=.34, pinta=.25, baila=.18, sub=(1, 1), rem=.5, zona=lambda u, v: .05 < u < .95)
    b.tube([BAJA(i / 20, 1) + Vector((0, -.2, 0)) for i in range(21)], .62, 'rust', sides=6, tint=1)
    b.loft([[BAJA(.5, v) + Vector(q) for q in ((-.7, .8, 0), (0, -1.2, 0), (.7, .8, 0))] for v in (0, .25, .5, .75, 1)], 'steel', bevel=.1, tint=0)
    b.loft([[BAJA(i / 18, .86) + Vector((0, .3, 0)) for i in range(19)], [BAJA(i / 18, .9) + Vector((0, .3, 0)) for i in range(19)]], 'glow2', tint=.0)
    for _ in range(9):
        p = Vector((r.uniform(-4.4, 4.4), r.uniform(-9.0, -3), -6.6))
        v, f = b.ico(1)
        b.add([p + Vector((q.x * 1.5, q.y * 1.4, q.z * .7)) * r.uniform(.6, 1) for q in v], f, 'lava', tint=0, angle=20)
    for i in range(10):
        u = .5 + (i - 4.5) * .064
        p = BAJA(u, 1) + Vector((0, .1, .2))
        if i in (1, 8):
            ancla(b, p, 3.0, ((u - .5) * .8, -.12, 1))
        else:
            diente(b, p, ((u - .5) * .5, -.12, 1), (1.7, 2.3)[i % 2], .6, 'steel' if i % 3 else 'snow', 5)
    for sg in (1, -1):   # bisagras y pistón
        c = Vector((sg * 8.7, -.2, -4.4))
        b.cyl(1.7, 1.5, c, 'metal_plate', rot=(0, 90, 0), segs=12, bevel=.12)
        b.cyl(.8, 2.0, c, 'brass', rot=(0, 90, 0), segs=6)
        b.beam(c, BAJA(.5 + sg * .36, .8), 1.7, 'rust', h=1.2, bevel=.1, tint=1)
        numero(b, '1' if sg > 0 else '3', BAJA(.5 + sg * .15, .62) + Vector((sg * .4, -.55, 0)), Vector((sg * .85, -1, -.35)), 1.7)
        cadena(b, BAJA(.5 + sg * .1, .5) + Vector((0, -.6, 0)), BAJA(.5 + sg * .32, .75) + Vector((sg * .5, -.4, 0)), 1.6, .5)
    carambanos(b, lambda t: BAJA(.1 + .8 * t, .98) + Vector((0, -.6, -.3)), 16, (.7, 2.2))
    ancla(b, (0, -7.7, -13.2), 2.7, (0, -.15, -1))

if __name__ == '__main__':
    monta(1, {'cuerpo': cuerpo, 'pieza_1': grua, 'pieza_2': espejo(grua), 'pieza_3': chimenea, 'pieza_4': espejo(chimenea), 'pieza_5': corona, 'pieza_6': quijada}, D, -6.0, 12.2, pint=(.65, .06, .015))
