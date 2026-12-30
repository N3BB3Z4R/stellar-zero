"""7 · La Viuda del Embalse: araña de grúas con cara de hormigón empolvado, vientre negro y falda de rodete de turbina. Rímel corrido, labios pintados y ocho ojos."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_espalda import *

VIENTRE = tubular([(-7.5, 6.0, 4.8, 5.0, 1.2), (-4.5, 8.8, 6.2, 6.4, 1.4), (1, 10.0, 6.8, 7.0, 1.4), (7, 8.8, 6.6, 5.8, 1.4), (11, 5.4, 4.8, 3.8, 1.4), (12.4, 2.6, 2.4, 1.8, 1.4)], 2.0)
D = 8.5   # altura de la calzada

def pata(b, cad, rod, pie, w=1.7, media=False):
    """pata de araña: muslo de pluma de grúa roja, rótula de polea, caña blanca con ligas negras y tacón de aguja. Lo claro es lo que se lee a 60 m"""
    cad, rod, pie = Vector(cad), Vector(rod), Vector(pie)
    sg = 1 if rod.x > 0 else -1
    celosia(b, cad, rod, w * 1.25, w * 1.0, 4, tint=1, g=.21)
    n = Vector((0, -1, 0))
    u = (rod - cad).normalized()
    chapa(b, recto((rod - cad).length * .74, w * .62), cad.lerp(rod, .52) + n * w * .5, n, .25, 'snow', giro=math.degrees(math.atan2(u.z, u.x)), bevel=0, tint=0)
    tob = rod.lerp(pie, .72)
    d = (pie - rod).normalized()
    gr = lambda k: interp([(0, .5), (.3, .66), (.75, .46), (1, .34)], k) * w
    KK = (0, .16, .3, .44, .58, .72, .86, 1)    # la sombra va por vértice: las ligas caen entre medias
    b.tube([rod.lerp(tob, k) for k in KK], [gr(k) for k in KK], 'snow', sides=7, angle=40, tint=0)
    for k in (.23, .51, .79):
        c = rod.lerp(tob, k)
        q = gr(k) * 1.12
        b.tube([c - d * w * .2, c + d * w * .2], [q, q * .96], 'rubber', sides=7, tint=0)
    poleas(b, rod, w * .95, w * 1.4, tint=1, slot='metal_painted')
    poleas(b, cad, w * .8, w * 1.5, tint=0)
    b.tube([tob - d * .4, tob + d * .3, tob + d * .7, pie], [w * .4, w * .55, w * .42, .07], 'metal_painted', sides=7, angle=25, tint=1)
    q = rod + Vector((sg, 0, .8)).normalized() * w * 1.3      # espolón de la rodilla y tirante
    b.tube([rod, q], [w * .42, .06], 'steel', sides=5, tint=0)
    if not media:
        b.tube([q, tob + Vector((w * .3 * sg, 0, 0))], .1, 'rubber', sides=3)

def cuerpo(b):
    r = b.rng
    # el vientre: esfera de tubería forzada, negra, con zunchos
    alma(b, VIENTRE, 20, 8, 'rubber', .1)
    piel(b, VIENTRE, 14, 6, ('metal_plate', 'metal_plate', 'metal_plate', 'rubber'), t=.26, pinta=0, falta=.04, baila=.2, sub=(2, 1), rem=.4, lado=-1)
    for y in (-2.6, 3.2):
        v = (y + 7.5) / 19.9
        b.tube([VIENTRE(i / 20, v) * 1.0 + (VIENTRE(i / 20, v) - Vector((0, y, 1.3))).normalized() * .35 for i in range(20)], .42, 'metal_painted', sides=5, closed=True, tint=1)
    # faldas: rodete de turbina, campana con álabes torcidos
    b.lathe([(4.6, -4.4), (5.6, -5.4), (7.0, -7.0), (8.9, -8.9), (10.9, -10.0), (11.2, -10.6), (10.2, -10.5), (7.4, -9.0), (0, -8.2)], 'rubber', 22, mat=M((0, -1, 0)), angle=30, tint=0)
    for i in range(18):    # álabes blancos y rojos, como volantes
        a = 2 * pi * i / 18
        P_ = []
        for k in range(5):
            t = k / 4
            P_.append((a + t * .42, interp([(0, 5.2), (.35, 6.7), (.7, 9.2), (1, 11.5)], t), lerp(-4.6, -10.7, t)))
        A = [Vector((cos(q) * R, sin(q) * R - 1, z)) for q, R, z in P_]
        B = [Vector((cos(q - .13) * (R + 1.0), sin(q - .13) * (R + .9) - 1, z + .5)) for q, R, z in P_]
        C, E = [[p + Vector((-sin(a), cos(a), 0)) * .3 for p in Q] for Q in (B, A)]
        b.loft([[A[k], B[k], C[k], E[k]] for k in range(5)], 'metal_painted' if i % 2 else 'snow', angle=25, tint=i % 2)
    b.lathe([(11.7, -10.95), (12.1, -10.65), (12.1, -10.2), (11.7, -9.95)], 'brass', 22, mat=M((0, -1, 0)), closed=True)
    for sg in (1, -1):    # nervios de latón que sujetan la cara al vientre
        tubo(b, [(sg * 4.6, -10.6, 3.8), (sg * 7.2, -9.0, 3.6), (sg * 8.4, -5.0, 2.8)], .42, 'brass', 7, bridas=2)
        tubo(b, [(sg * 4.0, -10.4, -4.2), (sg * 6.6, -8.8, -3.8), (sg * 7.8, -5.0, -2.4)], .42, 'brass', 7, bridas=2)
    # la cara, de hormigón empolvado
    ov = [(-5.2, 2.6), (-5.0, -1.5), (-3.9, -4.3), (-2.0, -6.0), (0, -6.5), (2.0, -6.0), (3.9, -4.3), (5.0, -1.5), (5.2, 2.6), (3.4, 5.0), (-3.4, 5.0)]
    b.loft([[Vector((x * k, y, z * k)) for x, z in ov] for y, k in ((-6.5, .9), (-9.6, 1.06), (-10.6, 1.06), (-11.3, .94), (-11.6, .72))], 'snow', bevel=0, angle=35, tint=0)
    b.loft([[Vector((x * w, y, z)) for x, y in ((-1, -11.4), (1, -11.4), (.4, -12.2 - d), (-.4, -12.2 - d))] for z, w, d in ((-1.5, .75, .55), (-.9, .7, .8), (1.0, .42, .1), (2.4, .4, -.3))], 'snow', bevel=.1, tint=0)
    for sg in (1, -1):    # colorete: tapas de registro
        m = Matrix.Translation((sg * 3.55, -11.45, -2.15)) @ base((sg * .3, -1, -.12))
        b.lathe([(.95, -.3), (.95, .14), (.72, .24), (0, .24)], 'metal_painted', 12, mat=m, angle=30, tint=1)
        for a in range(5):
            b.bolts([m @ Vector((cos(a * 1.257) * .78, sin(a * 1.257) * .78, .2))], .1, (sg * .3, -1, -.1))
    b.cyl(.24, .3, (1.75, -11.75, -5.2), 'rubber', rot=(90, 0, 0), segs=8)    # el lunar
    # ojos: dos grandes y seis de araña
    for sg in (1, -1):
        c = Vector((sg * 2.65, -11.9, 1.05))
        d = Vector((sg * .12, -1, -.05)).normalized()
        ojo(b, 1 if sg > 0 else 2, c, 1.62, d, giro=9, ceja=1.0, parrilla=0, slot='rubber')
        m = Matrix.Translation(c) @ base(d)
        b.lathe([(.62, .34), (.5, .52), (0, .56)], 'rubber', 10, mat=m, tint=0)      # pupila
        for i in range(6):   # pestañas de ferralla
            a = radians((-38 + i * 14) if sg > 0 else (218 - i * 14))
            p = m @ Vector((cos(a) * 1.85, sin(a) * 1.75, .7))
            u = m.to_3x3() @ Vector((cos(a), sin(a), .55))
            b.tube([p - u * .5, p + u * .55, p + u * .95 + Vector((0, 0, .6))], [.2, .17, .05], 'rubber', sides=4, tint=0)
        for i, (x, L) in enumerate(((-.85, 1.7), (-.2, 3.3), (.5, 2.3), (1.05, 1.2))):   # rímel corrido
            P0 = c + Vector((sg * x, .25, -1.5))
            b.tube([P0, P0 + Vector((sg * .1, .2, -L * .5)), P0 + Vector((sg * .02, .5 + .1 * L, -L))], [.24, .19, .13], 'rubber', sides=5, tint=0)
            bola(b, P0 + Vector((sg * .02, .42 + .1 * L, -L)), .25, 'rubber', 1, tint=0)
        for x, z, R, y in ((4.75, -.2, .72, -11.3), (4.3, -3.75, .6, -11.5), (.85, 3.05, .62, -12.2)):
            foco(b, (sg * x, y, z), (sg * (.35 if x > 2 else .05), -1, 0), R, 'rubber')
    # labios de corazón, brasa y colmillos
    boca_brasa(b, (.15, -13.0, -4.0), 4.1, 1.9, 1.5)
    cx = lambda a: Vector((.15 + cos(a) * 2.6, -13.45 + .35 * abs(cos(a)), -4.0 + (sin(a) * (1.25 + .42 * abs(cos(a)) ** 1 * 1.0 - .55 * max(0, 1 - abs(cos(a)) * 3.2)) if sin(a) > 0 else sin(a) * 1.55) + .22 * cos(a) ** 3))
    N = 22
    b.tube([cx(2 * pi * i / N) for i in range(N)], [.42 + .26 * abs(sin(2 * pi * i / N)) for i in range(N)], 'metal_painted', sides=7, closed=True, tint=1, angle=50)
    for i in range(6):
        diente(b, (-1.35 + i * .6, -13.55, -3.1), (0, -.05, -1), .95 + .2 * (i % 2), .3, 'brass' if i == 1 else 'snow', 5)
    for sg in (1, -1):    # quelíceros: ganchos de grúa
        x = .15 + sg * 2.0
        b.tube([(x, -12.6, -3.2), (x + sg * .5, -13.9, -3.6), (x + sg * .25, -14.3, -5.2), (x - sg * .55, -14.0, -6.9)], [.5, .52, .4, .05], 'steel', sides=7, angle=30, tint=0)
        b.lathe([(.62, -.25), (.62, .25)], 'brass', 8, mat=Matrix.Translation((x + sg * .45, -13.95, -3.7)) @ base((0, -.3, -1)))
    # collar de perlas: boyas del embalse
    for i in range(13):
        t = i / 12
        a = lerp(-1, 1, t)
        p = Vector((a * 5.2, -12.0 - .6 * (1 - a * a), -7.6 + 2.6 * a * a))
        bola(b, p, .78 - .16 * abs(a), 'snow' if i != 6 else 'glow2', 1, tint=0)
    # el tocado: compuerta en pico de viuda, con puntilla blanca
    G = Matrix.Translation((0, -11.9, 5.0))
    pico = [(0, -1.5), (3.2, -.2), (5.9, .5), (6.1, 1.8), (4.4, 3.0), (0, 3.4), (-4.4, 3.0), (-6.1, 1.8), (-5.9, .5), (-3.2, -.2)]
    chapa(b, pico, G.to_translation(), F, .7, 'rubber', bevel=0, tint=0)
    b.tube([G @ Vector((x, -.75, z)) for x, z in pico], .3, 'metal_painted', sides=5, closed=True, tint=1, angle=60)
    for i in range(13):
        x = -5.4 + i * .9
        z = interp([(0, -1.5), (3.2, -.2), (5.9, .5)], abs(x))
        b.lathe([(.56, -.1), (.56, .16), (.22, .16), (.22, -.1)], 'snow', 8, mat=G @ Matrix.Translation((x, -.7, z - .45)) @ base(F), closed=True, tint=0)
    m = G @ Matrix.Translation((0, -.9, 1.5)) @ base(F)     # volante de la compuerta: el broche
    b.tube([m @ Vector((cos(2 * pi * i / 14) * 1.2, sin(2 * pi * i / 14) * 1.2, .1)) for i in range(14)], .24, 'brass', sides=5, closed=True)
    for i in range(3):
        a = pi * i / 3
        b.rod(m @ Vector((cos(a) * 1.15, sin(a) * 1.15, .1)), m @ Vector((-cos(a) * 1.15, -sin(a) * 1.15, .1)), .14, 'brass', 4)
    b.lathe([(.5, -.2), (.42, .4), (0, .5)], 'glow2', 8, mat=m, tint=1)
    for sg in (1, -1):
        remaches(b, G @ Vector((sg * 1.9, -.7, 2.4)), G @ Vector((sg * 4.9, -.7, 1.6)), 5, F, .2)
    for sg in (1, -1):
        hueco(b, (sg * 9.2, -4.8, -.6), (sg * 1, -.6, .15), 1.9)
        hueco(b, (sg * 8.0, -4.6, 6.0), (sg * .5, -.35, 1), 1.4, vigas=5)
        pata(b, (sg * 8.6, 2.6, 1.6), (sg * 11.4, 4.2, 11.0), (sg * 13.4, 5.4, -10.6), 1.5, True)
        pata(b, (sg * 8.0, 7.0, .8), (sg * 14.6, 9.4, 4.0), (sg * 16.4, 11.4, -10.4), 1.4, True)
        tobera(b, 1 if sg > 0 else 2, (sg * 4.6, 1.0, -9.6), 1.9, 2.4)
        pass
    hueco(b, (0, -10.0, -7.5), (0, -.8, -.5), 1.5, vigas=3, cables=3)
    def pelos(b, sg, y, i):    # cerdas de araña y perlas a los lados de la calzada
        diente(b, (sg * 7.5, y, D - .2), (sg, 0, .9), 1.7 + .5 * (i % 2), .42, 'snow', 5)
        diente(b, (sg * 7.5, y + 1.5, D - .4), (sg, .1, .3), 1.5, .36, 'metal_painted', 5)
    calzada(b, D, -8.6, 12.4, ('concrete', 'steel'), 'metal_painted', costilla='metal_plate', adorno=pelos, herida=(0, -5.4, 2.0), baja=2.6)

def patas(b):
    pata(b, (9.0, -6.0, .6), (12.6, -8.4, 11.2), (15.0, -11.6, -10.6), 1.75)
    pata(b, (9.4, -3.4, .2), (16.0, -3.4, 7.4), (17.5, -3.4, -10.9), 1.6)
    b.lathe([(1.3, -.8), (1.9, -.3), (1.9, .4), (1.1, .9)], 'rust', 12, mat=Matrix.Translation((9.2, -4.9, -.4)) @ base((1, -.5, .15)), angle=30, tint=1)
    foco(b, (12.6, -9.9, 11.2), (-.1, -1, -.2), .9, 'metal_painted', 1)

def focos(b):
    """racimo de focos de obra en un mástil, como un ramo"""
    O = Vector((7.6, -5.4, 6.4))
    top = Vector((8.0, -7.0, 10.0))
    b.lathe([(1.2, -.5), (1.35, 0), (.8, .5), (.6, .9)], 'metal_plate', 10, mat=Matrix.Translation(O) @ base((.3, 0, 1)))
    b.tube([O, top], [.55, .4], 'metal_painted', sides=6, tint=1)
    for i, (x, z, R) in enumerate(((0, .1, 1.15), (1.75, .75, .85), (-1.55, .65, .8), (.9, -1.45, .8), (-1.1, -1.3, .7), (.35, 1.65, .72), (2.0, -.85, .6))):
        p = top + Vector((x, -1.6 - .3 * (i % 2), z))
        b.tube([top + Vector((0, .2, -.2)), p + Vector((0, .6, 0))], .15, 'steel', sides=4)
        foco(b, p, (x * .12, -1, z * .08 - .06), R, ('rust', 'metal_plate', 'metal_painted')[i % 3], 1 if i % 3 == 2 or i == 0 else 0)
    b.tube([top + Vector((cos(a) * 1.9 + .3, -.7, sin(a) * 1.5)) for a in [i * pi / 5 for i in range(10)]], .16, 'brass', sides=4, closed=True)
    cable(b, top + Vector((1.4, -1, -.6)), O + Vector((.8, -.3, .3)), .7, .1)

def mantilla(b):
    """peineta de andamio con su velo de red y trapo negro"""
    r = b.rng
    O = Vector((0, -6.0, 6.5))
    A = [radians(8 + i * 164 / 10) for i in range(11)]
    R = lambda a, k: O + Vector((cos(a) * 7.2 * k, .4 + 1.4 * k * k, sin(a) * 6.3 * k))
    for i, a in enumerate(A):
        b.tube([R(a, .26), R(a, 1.0 if i % 2 else 1.03)], .17, 'brass' if i % 2 else 'snow', sides=4, tint=0)
    for k, g, s in ((.3, .34, 'metal_painted'), (.55, .15, 'steel'), (.78, .3, 'metal_painted'), (.98, .42, 'snow')):
        b.tube([R(lerp(A[0], A[-1], i / 20), k) for i in range(21)], g, s, sides=4 if g < .3 else 6, tint=1 if s == 'metal_painted' else 0)
    for i in range(10):    # encaje de aspas y tablones
        a, c = A[i], A[i + 1]
        for k0, k1 in ((.55, .78), (.78, .98)):
            b.tube([R(a, k0), R(c, k1)], .09, 'steel', sides=3)
            b.tube([R(c, k0), R(a, k1)], .09, 'steel', sides=3)
        m = (a + c) / 2
        p = R(m, 1.04)
        b.lathe([(.8, -.14), (.8, .14), (.36, .14), (.36, -.14)], 'metal_painted' if i % 2 else 'snow', 8, mat=Matrix.Translation(p) @ base(F), closed=True, tint=i % 2)
        if i in (1, 4, 7):
            b.beam(R(a, .56) + Vector((0, -.3, 0)), R(c, .56) + Vector((0, -.3, 0)), .7, 'sandstone', h=.14, bevel=0)
        if i in (0, 2, 3, 6, 9):    # paños de red negra
            q = [R(a, .32), R(c, .32), R(c, .54), R(a, .54)]
            b.add(q + [p + Vector((0, .3, 0)) for p in q], [(3, 2, 1, 0), (4, 5, 6, 7)], 'fabric', tint=0, recalc=False)
    for sg in (1, -1):    # el velo cae por los lados
        for j in range(3):
            p = R(radians(90 - sg * (46 + j * 20)), .97)
            bandera(b, p + Vector((sg * (.6 + j * .9), .6 + j * .4, 0)), 3.2, 7.0 + j * 2.0, (1, .15, -.5 * sg), (sg * .3, .1, -1), 'rubber', 6, tint=0)
    b.box((4.0, 1.5, 1.6), O + Vector((0, .3, 1.6)), 'metal_plate', bevel=.2)
    for i in range(5):    # rosa de chapa a un lado
        a = i * 2 * pi / 5
        chapa(b, [(-.55, 0), (.55, 0), (.75, .9), (0, 1.35), (-.75, .9)], O + Vector((2.2 + cos(a) * .3, -.9, 1.3 + sin(a) * .3)), (cos(a) * .7, -1, sin(a) * .7), .14, 'metal_painted', giro=math.degrees(a) - 90, bevel=0, tint=1)
    bola(b, O + Vector((2.2, -1.2, 1.3)), .5, 'glow2', 1, tint=1)

def guillotina(b):
    """hoja de compuerta con filo sesgado, reloj de arena de viuda negra y dos ganchos"""
    C_ = Vector((0, -13.6, -12.2))
    pol = [(-4.6, 2.6), (4.6, 2.6), (4.6, -2.0), (-4.6, -3.9)]
    b.prism(pol, .9, 'metal_plate', mat=Matrix.Translation(C_), bevel=.14, tint=0)
    fi = [Vector((-4.6, 0, -3.5)), Vector((4.6, 0, -1.6)), Vector((4.6, 0, -3.2)), Vector((-4.6, 0, -5.2))]
    v = [C_ + p + Vector((0, y, 0)) for y in (-.55, .55) for p in fi[:2]] + [C_ + fi[2], C_ + fi[3]]
    b.add(v, [(0, 5, 4, 1), (2, 3, 4, 5), (0, 1, 3, 2), (0, 2, 5), (1, 4, 3)], 'steel', tint=0, angle=20)
    for x in (-4.4, 4.4):
        b.beam(C_ + Vector((x, 0, 2.9)), C_ + Vector((x, 0, -1.7 if x > 0 else -3.6)), .7, 'metal_painted', h=1.7, bevel=.1, tint=1)
        b.bolts([C_ + Vector((x, -.9, z)) for z in (2.2, 1, -.2, -1.3)], .2, F, 'brass')
    b.beam(C_ + Vector((-4.8, 0, 2.7)), C_ + Vector((4.8, 0, 2.7)), 1.0, 'metal_painted', h=1.9, bevel=.14, tint=1)
    b.beam(C_ + Vector((-4.2, -.6, .9)), C_ + Vector((4.2, -.6, .9)), .35, 'metal_plate', bevel=0)
    chapa(b, [(-1.5, 1.7), (-.2, .05), (-1.5, -1.6), (1.5, -1.6), (.2, .05), (1.5, 1.7)][::-1], C_ + Vector((0, -.45, -.4)), F, .35, 'metal_painted', bevel=.06, tint=1)
    remaches(b, C_ + Vector((-3.8, -.45, 1.7)), C_ + Vector((3.8, -.45, 1.7)), 9, F, .2)
    remaches(b, C_ + Vector((-3.8, -.45, -2.9)), C_ + Vector((3.8, -.45, -1.3)), 9, F, .2)
    parche(b, C_ + Vector((-2.9, -.45, -.9)), F, 1.6, 1.5, 'rust', 11, tint=0)
    parche(b, C_ + Vector((2.9, -.45, -.2)), F, 1.4, 1.2, 'steel', -9, tint=0)
    for sg in (1, -1):
        cadena(b, C_ + Vector((sg * 2.8, 0, 3.1)), C_ + Vector((sg * .9, 1.2, 5.4)), .1, .55)
        b.lathe([(.8, -.3), (.8, .3), (.35, .3), (.35, -.3)], 'brass', 10, mat=Matrix.Translation(C_ + Vector((sg * 2.8, 0, 3.4))) @ base(F), closed=True)
    b.box((2.8, 1.3, .9), C_ + Vector((0, 1.3, 5.6)), 'rust', bevel=.14, tint=1)

if __name__ == '__main__':
    monta(7, {'cuerpo': cuerpo, 'pieza_1': patas, 'pieza_2': espejo(patas), 'pieza_3': focos, 'pieza_4': espejo(focos), 'pieza_5': mantilla, 'pieza_6': guillotina}, D, -8.6, 12.4, pint=(.52, .03, .012))
