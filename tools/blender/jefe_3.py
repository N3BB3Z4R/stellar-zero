"""3 · Tragalunas: boca de tuneladora con dos coronas de fresas y la garganta ardiendo a la vista, la broca colgando del labio como una lengua, orejas de antena y un collar de lunas."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_extra import *
from jefe_espalda import calzada, monta

D = 10.0   # altura de la calzada, a ras del labio

CZ = -.6
def aro(a, R, y):
    return Vector((cos(a) * R, y, CZ + sin(a) * R))
def rad(a):
    return Vector((cos(a), 0, sin(a)))
TUBO = lambda u, v: Vector((cos(2 * pi * u) * (q := interp([(0, 9.9), (.1, 9.3), (.6, 9.0), (.85, 8.0), (1, 6.0)], v)), lerp(-8.2, 11.6, v), CZ + sin(2 * pi * u) * q))

def corona_f(b, R, y, n, w, slot, tint, giro):
    """una corona de fresas: anillo, garras y rodillos dentados, un poco ladeada"""
    r = b.rng
    m = Matrix.Translation((0, y, CZ)) @ base(F) @ Matrix.Rotation(giro, 4, 'Z') @ Matrix.Rotation(r.uniform(-.05, .05), 4, 'X')
    b.lathe([(R + w, -1.2), (R + w, .3), (R + w * .55, .75), (R - w * .55, .55), (R - w, -.2), (R - w, -1.2)], slot, 26, mat=m, closed=True, angle=30, tint=tint)
    for i in range(n):
        a = 2 * pi * i / n
        c, d = m @ Vector((cos(a) * R, sin(a) * R, .55)), m.to_3x3() @ Vector((-cos(a), -sin(a), .55)).normalized()
        if i % 2:
            q = Matrix.Translation(c) @ base(d)
            s = w * .95
            b.lathe([(s * .75, -.2), (s * .95, .25 * s), (s * .85, .9 * s), (s * .35, 1.75 * s), (0, 1.85 * s)], 'steel', 8, mat=q, angle=30, tint=0)
            for j in range(9):   # botones de carburo
                t, z = j * 2.4, (.35, .85, 1.35)[j % 3] * s
                g = interp([(.3 * s, .95 * s), (.9 * s, .85 * s), (1.75 * s, .35 * s)], z)
                e = Vector((cos(t), sin(t), .35))
                b.bolts([q @ Vector((cos(t) * g * .97, sin(t) * g * .97, z))], s * .24, q.to_3x3() @ e, 'brass')
        else:
            diente(b, c, d + Vector((0, -.1, 0)), w * r.uniform(2.0, 2.7), w * .62, 'steel' if i % 4 else 'brass', 6)
        t = a + pi / n
        b.bolts([m @ Vector((cos(t) * (R + w * .5), sin(t) * (R + w * .5), .7))], .3, F)

def cuerpo(b):
    r = b.rng
    b.lathe([(9.2, -2.7), (8.8, 3), (7.8, 9), (5.6, 11.4), (0, 11.4)], 'metal_plate', 24, mat=Matrix.Translation((0, 0, CZ)) @ Matrix.Rotation(-pi / 2, 4, 'X'), angle=30, tint=0)
    piel(b, TUBO, 16, 5, ('rust', 'metal_plate', 'metal_painted'), t=.32, pinta=.4, falta=.04, baila=.2, sub=(1, 1), rem=.4, lado=-1)
    # embudo de la boca: tres escalones hasta la caldera
    m = Matrix.Translation((0, 0, CZ)) @ base(F)
    b.lathe([(9.6, 2.9), (9.8, 7.4), (10.3, 8.2), (10.3, 9.9), (9.9, 10.5), (9.2, 10.4), (8.2, 8.6), (7.0, 8.2), (6.5, 6.0), (5.9, 5.6), (0, 5.3)], 'lava', 28, mat=m, angle=30, tint=0)
    b.lathe([(9.9, 8.3), (10.6, 8.5), (10.7, 9.9), (10.1, 10.8), (9.2, 10.5), (9.5, 9.6)], 'rust', 28, mat=m, closed=True, angle=30, tint=1)
    for i in range(14):   # franjas de aviso en el labio
        a = 2 * pi * i / 14
        chapa(b, [(-.9, -.42), (.5, -.42), (.9, .42), (-.5, .42)], m @ Vector((cos(a) * 9.75, sin(a) * 9.75, 10.62)), F, .12, 'metal_plate', giro=math.degrees(a) + 90, bevel=0, tint=0)
    # la garganta: horno a la vista, con costra partida en remolino
    b.lathe([(5.9, 6.0), (4.4, 6.5), (2.4, 6.9), (0, 7.0)], 'glow2', 24, mat=m, tint=1)
    b.lathe([(2.3, 6.95), (1.4, 7.2), (0, 7.3)], 'glow', 16, mat=m, tint=1)
    for i in range(7):
        a = 2 * pi * i / 7
        q = [(cos(a + t * .9) * k, sin(a + t * .9) * k) for t, k in ((0, 5.9), (.45, 4.5), (1, 2.9))]
        b.tube([m @ Vector((x, y, z)) for (x, y), z in zip(q, (6.1, 6.7, 7.0))], [.55, .42, .08], 'lava', sides=5, tint=0)
    corona_f(b, 8.6, -9.3, 14, 1.0, 'rust', 1, .1)
    corona_f(b, 6.7, -7.6, 14, .75, 'snow', 0, .3)
    b.marca('boca', (0, -8.6, CZ), 4.8)
    for _ in range(9):   # luna masticada entre los dientes
        a, k = r.uniform(3.4, 6.0), r.uniform(6.6, 8.2)
        v, f = b.ico(1)
        s = r.uniform(.5, 1.1)
        b.add([aro(a, k, -8.8) + Vector((q.x * s * 1.2, q.y * s, q.z * s)) * r.uniform(.8, 1.1) for q in v], f, 'concrete', tint=0, angle=20)
    # ojos dentro de la boca, en tallos que salen de la garganta
    for sg in (1, -1):
        k = 1 if sg > 0 else 2
        c = Vector((sg * 3.5, -10.2, CZ + 5.6))
        tubo(b, [(sg * 4.6, -5.0, CZ + 6.6), (sg * 4.0, -7.6, CZ + 6.4), c + Vector((0, 1.0, 0))], .7, 'rubber', 8, bridas=2)
        ojo(b, k, c, 1.5, (sg * .1, -1, -.1), giro=20, parrilla=2)
        # mofletes: placas de empuje con gatos hidráulicos
        for z in (-3.6, .2):
            b.rod((sg * 9.0, -6.6, z), (sg * 10.6, 4.2, z * .8), .55, 'steel', 8)
            b.rod((sg * 9.4, -3.4, z * .95), (sg * 10.7, 5.0, z * .8), .85, 'metal_painted', 9, tint=1)
        chapa(b, rota(b, recto(5.6, 3.4), .25, 2), (sg * 9.4, 4.5, -4.8), (sg * .85, 0, -.5), .6, 'rust', giro=90, bevel=.12, tint=1)
        numero(b, '3', (sg * 9.75, -5.7, 3.6), (sg, -.12, .42), 2.2)
        hueco(b, (sg * 9.0, -2.4, 2.4), (sg, -.35, .2), 2.0, vigas=5)
        hueco(b, (sg * 8.0, 3.4, 4.4), (sg, -.15, .7), 1.8, vigas=5)
        tobera(b, 1 if sg > 0 else 2, (sg * 4.2, 6.0, -8.6), 1.9, 2.3)
        escape(b, [(sg * 6.0, 8.4, 2.0), (sg * 8.6, 10.0, 4.4), (sg * 9.0, 10.4, 8.4)], .65)
        cadena(b, aro(-pi / 2 + sg * .95, 10.4, -9.4), aro(-pi / 2 + sg * .35, 10.4, -9.6), 1.5, .5)
        bandera(b, (sg * 9.6, 1.0, -5.6), 3.0, 4.0, (.15, 1, 0), n=5, tint=0)
    # hueco del collar y del husillo
    # herida de la broca: el muñón de la lengua, en el labio de abajo
    hueco(b, (0, -9.6, CZ - 7.0), (0, -1, -.35), 1.5, vigas=4, cables=3)
    def lunas(b, sg, y, i):    # lunas de repuesto en sus copas
        b.lathe([(.35, -.5), (.75, 0), (.8, .25), (.6, .25)], 'brass', 9, mat=M((sg * 8.0, y, D - .3)), angle=30)
        b.beam((sg * 6.9, y, D - .5), (sg * 8.0, y, D - .7), .4, 'steel', bevel=0)
        v, f = b.ico(2 if i % 2 else 1)
        b.add([Vector((sg * 8.0, y, D + .45)) + q * (.95 + .1 * sin(q.x * 5 + q.z * 4 + i)) for q in v], f, 'snow' if i % 2 else 'concrete', angle=40, tint=0)
    calzada(b, D, -8.3, 12.2, ('concrete', 'concrete'), 'metal_painted', costilla='steel', baja=3.4, mete=1.0, adorno=lunas, herida=(0, -5.2, 1.9))
    # alguien le limpia los dientes
    monigote(b, aro(-pi / 2 - .32, 9.6, -10.5), 2.4, brazo=1.9)
    p = aro(-pi / 2 - .32, 9.6, -11.3) + Vector((1.0, 0, 2.6))
    b.rod(p + Vector((-.4, 0, -1.6)), p + Vector((.5, 0, 2.2)), .12, 'brass', 5)
    b.box((1.5, .6, .5), p + Vector((.5, .1, 2.4)), 'snow', rot=(0, -15, 0), bevel=0, tint=0)

def antena(b):
    """oreja: parabólica abollada con su bocina, sobre un brazo de celosía"""
    r = b.rng
    c, n = Vector((13.0, -3.4, 3.2)), Vector((.32, -1, .12)).normalized()
    m = Matrix.Translation(c) @ base(n)
    pf = [(0, 0), (1.4, .12), (2.8, .62), (3.9, 1.3), (4.6, 1.95)]
    N = 18
    falta = {3, 4}   # sector arrancado
    for i in range(N):
        a0, a1 = 2 * pi * i / N, 2 * pi * (i + 1) / N
        L = pf if i not in falta else pf[:3]
        q = [[m @ Vector((cos(a) * R, sin(a) * R, z + dz)) for R, z in L] for dz in (0, -.22) for a in (a0, a1)]
        k = len(L)
        v = sum(q, [])
        fc = []
        for j in range(k - 1):
            fc += [(j, k + j, k + j + 1, j + 1), (2 * k + j, 2 * k + j + 1, 3 * k + j + 1, 3 * k + j)]
        fc += [(k - 1, 2 * k - 1, 4 * k - 1, 3 * k - 1)]
        for s0, s1, inv in ((0, 2 * k, 0), (k, 3 * k, 1)):
            fc += [((s0 + j, s0 + j + 1, s1 + j + 1, s1 + j) if not inv else (s0 + j + 1, s0 + j, s1 + j, s1 + j + 1)) for j in range(k - 1)]
        b.add(v, [q_[::-1] for q_ in fc], 'metal_painted' if i % 6 > 1 else 'rust', recalc=False, angle=25, tint=(0, 0, 1)[i // 2 % 3])
    b.tube([m @ Vector((cos(t) * 4.62, sin(t) * 4.62, 1.95)) for t in [2 * pi * (4.9 + i * .92) / N for i in range(18)]], .2, 'steel', sides=6)
    for i in range(6):   # costillas por detrás
        a = i * pi / 3
        b.tube([m @ Vector((cos(a) * R, sin(a) * R, z - .4)) for R, z in ((.4, -.1), (2.6, .45), (4.4, 1.7))], .18, 'rust', sides=4)
    for i in range(3):
        a = i * 2 * pi / 3 + .4
        b.rod(m @ Vector((cos(a) * 3.6, sin(a) * 3.6, 1.2)), m @ Vector((0, 0, 4.0)), .13, 'steel', 4)
    b.lathe([(.35, 3.2), (.75, 3.5), (.75, 4.3), (.3, 4.6)], 'brass', 10, mat=m, angle=30)
    b.lathe([(.62, 3.45), (0, 3.2)], 'glow2', 8, mat=m, tint=1)
    b.rod(m @ Vector((0, 0, -1.6)), m @ Vector((0, 0, .1)), 1.1, 'metal_plate', 10)
    b.truss((8.8, -1.6, 1.6), m @ Vector((0, 0, -1.4)), 1.4, 'rust', chord=.3, bays=2)
    b.cyl(1.4, 1.6, m @ Vector((0, 0, -1.9)), 'brass', segs=10, bevel=.1)
    parche(b, m @ Vector((-2.2, -1.3, .75)), n + Vector((.25, 0, .1)), 1.8, 1.5, 'steel', 20)
    cable(b, m @ Vector((0, 0, 3.9)), (9.4, -4.6, .4), 1.2, .11)
    numero(b, '3', m @ Vector((1.9, -2.0, .98)), n + Vector((-.3, 0, .25)), 1.7)

def deposito(b):
    """depósitos esféricos con sus zunchos, escalerilla y manómetro"""
    r = b.rng
    for c, R in ((Vector((9.8, -1.4, 9.2)), 3.0), (Vector((12.6, 2.8, 6.8)), 2.0)):
        b.lathe([(0, -R)] + [(R * cos(t), R * sin(t)) for t in [radians(-60 + i * 30) for i in range(5)]] + [(0, R)], 'metal_painted', 16, mat=M(c, (6, -10, 0)), angle=50, tint=0)
        b.lathe([(R * 1.0, -.32), (R * 1.07, -.26), (R * 1.07, .26), (R * 1.0, .32)], 'rust', 18, mat=M(c, (6, -10, 0)), closed=True, angle=30, tint=1)
        b.tube([c + Vector((sin(t) * R * 1.03, 0, cos(t) * R * 1.03)) for t in [2 * pi * i / 16 for i in range(16)]], .16, 'steel', sides=4, closed=True)
        for i in range(3):
            a = i * 2.1 + .6
            b.rod(c + Vector((cos(a) * R * .8, sin(a) * R * .8, -R * .5)), c + Vector((cos(a) * R * .9, sin(a) * R * .9, -R - 1.2)), .22, 'steel', 6)
        b.lathe([(.5, 0), (.5, .5), (.8, .55), (.8, .75), (.2, .8), (.2, 1.1), (0, 1.1)], 'brass', 8, mat=M(c + Vector((0, 0, R - .05))), angle=30)
    c, R = Vector((9.8, -1.4, 9.2)), 3.0
    m = Matrix.Translation(c + Vector((-.6, -R * .94, .5))) @ base((-.18, -1, .15))
    b.lathe([(1.0, -.2), (1.1, .1), (1.1, .4), (.9, .4), (.85, .25)], 'brass', 12, mat=m, angle=30)
    b.lathe([(.88, .22), (0, .24)], 'glow2', 10, mat=m, tint=.7)
    b.beam(m @ Vector((-.1, -.2, .32)), m @ Vector((.45, .5, .32)), .12, 'rubber', bevel=0)
    for sg in (-.4, .4):   # escalerilla
        b.tube([c + Vector((1.7 + sg, -sin(t) * R * 1.12, cos(t) * R * 1.1)) for t in [radians(10 + i * 25) for i in range(6)]], .09, 'steel', sides=4)
    for i in range(6):
        t = radians(16 + i * 21)
        b.rod(c + Vector((1.3, -sin(t) * R * 1.12, cos(t) * R * 1.1)), c + Vector((2.1, -sin(t) * R * 1.12, cos(t) * R * 1.1)), .08, 'steel', 4)
    tubo(b, [c + Vector((0, 0, R + .6)), c + Vector((1.8, 1.2, R + .5)), (12.6, 2.8, 9.6), (12.6, 2.8, 8.6)], .3, 'brass', 7, bridas=2)
    tubo(b, [c + Vector((-1.2, -2.4, -1.6)), c + Vector((-2.4, -3.4, -2.6)), c + Vector((-3.2, -3.0, -4.4))], .34, 'rust', 7, bridas=1)

def collar(b):
    """las lunas que se ha comido, ensartadas en una cadena de ancla"""
    r = b.rng
    pt = lambda a: Vector((cos(a) * 10.7, -9.6 - 1.7 * max(0, 1 - sin(a)) ** .5, CZ + (10.9 + .9 * max(0, sin(a)) ** 6) * sin(a)))
    LU = [(-44, 1.0), (-24, 1.35), (-2, 1.55), (21, 1.35), (90, 2.1), (159, 1.35), (182, 1.55), (204, 1.35), (224, 1.0)]
    for a, R in LU:
        c = pt(radians(a))
        v, f = b.ico(3 if R > 2 else 2)
        cr_ = [(Vector((r.gauss(0, 1), -abs(r.gauss(0, 1)) - .4, r.gauss(0, 1))).normalized(), r.uniform(.25, .5)) for _ in range(5)]
        def cr2(q):
            h = 1 + .05 * noise.noise(q * 2.3 + Vector((a, 0, 0)))
            for d, w in cr_:
                x = (q - d).length / w
                h += (-.13 * (1 - x * x) if x < 1 else .05 * max(0, 1 - (x - 1) * 4))
            return q * R * h
        b.add([c + cr2(q) for q in v], f, 'concrete' if a % 2 else 'snow', angle=30, tint=0)
        t = Vector((-sin(radians(a)), 0, cos(radians(a))))
        b.lathe([(R * .42, -R * 1.12), (R * .42, -R * .9), (R * .2, -R * .86)], 'brass', 8, mat=Matrix.Translation(c) @ base(t), closed=True)
        b.lathe([(R * .42, R * .9), (R * .42, R * 1.12), (R * .2, R * 1.1)], 'brass', 8, mat=Matrix.Translation(c) @ base(t), closed=True)
    c = pt(pi / 2)   # la del centro va mordida y arde por dentro
    for i in range(3):
        b.tube([c + Vector((-1.4 + i * .9, -2.1 + abs(i - 1) * .3, 1.2)), c + Vector((-1.0 + i * .9, -2.4 + abs(i - 1) * .3, .2)), c + Vector((-1.3 + i * 1.0, -2.2 + abs(i - 1) * .3, -.9))], [.05, .24, .05], 'glow2', sides=4, tint=.6)
    for (a, R), (e, S) in zip(LU, LU[1:]):
        k = 4 if e - a > 40 else 1   # por detrás de los ojos da la vuelta por el lomo del labio
        P_ = [pt(radians(lerp(a, e, i / k))) + Vector((0, 4.2 if 0 < i < k else 0, 0)) for i in range(k + 1)]
        P_[0] += (P_[1] - P_[0]).normalized() * R
        P_[-1] += (P_[-2] - P_[-1]).normalized() * S
        for p, q in zip(P_, P_[1:]):
            cadena(b, p, q, 0, .42, g=.36)
    for a in (-44, 224):
        cadena(b, pt(radians(a)) + Vector((0, 0, -.9)), pt(radians(a)) + Vector((0, 0, -4.2)), 0, .42, g=.36)

def broca(b):
    """la broca del centro, colgando como una lengua: husillo, hélice y punta de carburo"""
    r = b.rng
    O, d = Vector((0, -10.0, CZ - 6.6)), Vector((0, -.16, -1)).normalized()
    m = Matrix.Translation(O) @ base(d) @ Matrix.Diagonal((.68, .68, .7, 1))    # de menos cuerpo: no tapa la garganta
    L = 14.6
    R = lambda z: interp([(0, 2.7), (3.5, 2.55), (10, 1.35), (L, .08)], z)
    b.lathe([(2.0, -2.0), (2.6, -1.6), (3.3, -1.0), (3.3, .1), (2.7, .5)], 'metal_plate', 14, mat=m, angle=30, tint=0)
    b.lathe([(3.35, -.8), (3.6, -.7), (3.6, -.2), (3.35, -.1)], 'rust', 14, mat=m, closed=True, angle=30, tint=1)
    b.bolts([m @ Vector((cos(i * pi / 4) * 3.55, sin(i * pi / 4) * 3.55, -.45)) for i in range(8)], .4, F, 'brass')
    b.lathe([(R(z) * .8, z) for z in (0, 3, 6, 9, 12)] + [(0, L)], 'steel', 14, mat=m, angle=30, tint=0)
    N, V_ = 64, 3.4
    for ph, s, t in ((0, 'rust', 1), (pi, 'steel', 0)):   # dos hélices, una pintada
        rg = []
        for i in range(N + 1):
            z = lerp(.4, L - .9, i / N)
            a = ph + V_ * 2 * pi * (i / N) ** 1.15
            e, k = Vector((cos(a), sin(a), 0)), R(z)
            rg.append([m @ (e * k * .7 + Vector((0, 0, z - .42 * k ** .5))), m @ (e * k * 1.42 + Vector((0, 0, z - .1))), m @ (e * k * 1.42 + Vector((0, 0, z + .14))), m @ (e * k * .7 + Vector((0, 0, z + .42 * k ** .5)))])
        b.loft(rg, s, angle=35, tint=t)
        for i in range(4, N - 6, 5):
            z, a = lerp(.4, L - .9, i / N), ph + V_ * 2 * pi * (i / N) ** 1.15
            e = Vector((cos(a), sin(a), .15))
            diente(b, m @ (Vector((cos(a), sin(a), 0)) * R(z) * 1.36 + Vector((0, 0, z))), m.to_3x3() @ e, .5 + R(z) * .32, .2 + R(z) * .1, 'brass', 4)
    b.lathe([(R(12.4) * 1.0, 12.6), (.62, 13.0), (0, L + .5)], 'glow2', 8, mat=m, tint=.3)
    for i in range(3):
        a = i * 2.1
        cable(b, m @ Vector((cos(a) * 2.6, sin(a) * 2.6, -1.2)), O + Vector((cos(a) * 2.2, 2.0, .4 + sin(a) * .8)), .5, .16)

if __name__ == '__main__':
    monta(3, {'cuerpo': cuerpo, 'pieza_1': antena, 'pieza_2': espejo(antena), 'pieza_3': deposito, 'pieza_4': espejo(deposito), 'pieza_5': collar, 'pieza_6': broca}, D, -8.3, 12.2, pint=(.6, .05, .02))
