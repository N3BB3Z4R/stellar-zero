"""9 · Rey Peaje: tres cabinas de camión soldadas, un cancerbero de autopista: la del medio, amarilla y enorme; a un lado una blanca y al otro una roja, más bajas y abiertas; encima, la calzada. El parabrisas mira, el morro muerde, el parachoques es la quijada; collar de pinchos y chapa de perro en cada cuello."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_espalda import *

def en(b, W, fn):
    """dibuja fn en su sitio y lo lleva con W"""
    n = len(b.parts)
    fn()
    for p in b.parts[n:]:
        p.v = [W @ Vector(q) for q in p.v]

def cabeza(b, L=6.0, abre=16, pinta='metal_painted', tp=1, sec='metal_plate', enfado=1.0, tuerto=0, oreja=(8, 8), num='9', lengua=1, cuernos=1, collar=1):
    """cabina con cara de perro: origen en la base del parabrisas, -Y hacia delante"""
    r = b.rng
    # cabina
    R = lambda y, w, z0, z1, k=.8: [Vector((x, y, z)) for x, z in ((-w, z0), (w, z0), (w * 1.02, z1 * .55), (w * .93, z1 - .5), (w * k, z1), (-w * k, z1), (-w * .93, z1 - .5), (-w * 1.02, z1 * .55))]
    b.loft([R(.35, 3.5, -2.2, 4.7), R(1.0, 3.65, -2.4, 5.3), R(4.6, 3.7, -2.4, 5.6), R(5.4, 3.3, -2.0, 5.0)], pinta, bevel=.16, angle=30, tint=tp)
    b.box((7.7, 3.4, .5), (0, 3.0, 1.2), sec, bevel=.08, tint=0)
    for sg in (1, -1):
        remaches(b, (sg * 3.78, 1.4, .3), (sg * 3.78, 4.6, .3), 5, (sg, 0, 0), .15)
        # el parabrisas partido son los ojos
        dz = .75 * enfado
        cam = [(.3, 1.0), (3.05, 1.25), (3.15, 3.55 + dz * .4), (.3, 3.3 - dz)]
        cam = cam if sg > 0 else [(-x, z) for x, z in cam[::-1]]
        chapa(b, cam, (0, .4, 0), F, .22, 'glow2', bevel=0, tint=1 if tuerto != sg else .2)
        mar = [Vector((x, .1, z)) for x, z in cam]
        b.tube(mar, .24, 'rust', sides=5, closed=True, tint=0, angle=60)
        if tuerto == sg:      # ventanilla cegada con tablones
            for z, g in ((1.6, 14), (2.35, -9), (3.0, 11)):
                b.box((3.3, .3, .55), (sg * 1.7, -.1, z), 'sandstone' if g > 0 else 'steel', rot=(0, g, 0), bevel=0, tint=0)
        else:
            p = Vector((sg * 1.35, .12, 1.95))
            b.lathe([(.66, 0), (.6, .16), (0, .2)], 'rubber', 10, mat=Matrix.Translation(p) @ base(F), tint=0)
            b.lathe([(.24, .2), (0, .3)], 'glow', 7, mat=Matrix.Translation(p + Vector((-.05, 0, .1))) @ base(F), tint=1)
            b.beam((sg * .5, -.2, .95), (sg * 2.5, -.25, 2.15), .13, 'rubber', bevel=0)      # limpiaparabrisas
        # visera: las cejas
        v = [(sg * .1, 3.35 - dz), (sg * 3.7, 3.65 + dz * .45), (sg * 3.75, 4.6 + dz * .4), (sg * .1, 4.4 - dz * .7)]
        q = [Vector((x, .3, z)) for x, z in v] + [Vector((x, -1.25 if k < 2 else -.1, z - (.12 if k < 2 else 0))) for k, (x, z) in enumerate(v)]
        b.add(q, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], pinta if tp else 'metal_painted', bevel=.1, tint=1)
        # orejas: retrovisores gachos
        a = radians(oreja[0 if sg > 0 else 1])
        e = Vector((sg * 4.5, .2, 3.9))
        for z in (4.2, 2.4):
            b.beam((sg * 3.6, .6, z), e + Vector((0, 0, z - 3.6)), .22, 'steel', bevel=0)
        m = Matrix.Translation(e) @ Matrix.Rotation(sg * a, 4, 'Y')
        b.box((1.15, .55, 2.9), (0, 0, 0), sec, mat=None, bevel=.12, tint=0) if False else b.loft([[m @ Vector((x, y * d, z)) for x, y in ((-w, -1), (w, -1), (w, 1), (-w, 1))] for z, w, d in ((-1.5, .45, .3), (-.6, .62, .36), (1.0, .55, .34), (1.7, .2, .2))], sec, bevel=.1, tint=0)
        b.add([m @ Vector((x, -.4, z)) for x, z in ((-.36, -1.1), (.42, -.6), (.36, .9), (-.36, .9))], [(0, 1, 2, 3)], 'steel', recalc=False, tint=0)
        # aletas, faros y ascuas
        b.tube(cr([(sg * 3.3, .4, -1.6), (sg * 3.7, -.3, .4), (sg * 3.6, -1.8, .75), (sg * 3.4, -3.1 if L > 4 else -2.4, -.2)], 3), [.5, .62, .7, .75, .75, .75, .7, .62, .5, .4], pinta, sides=6, angle=50, tint=tp)
        c = Vector((sg * 3.45, -min(L, 5) * .62 - .4, -.55))
        if cuernos:
            foco(b, c, (sg * .1, -1, 0), .78, 'steel')
        else:
            b.lathe([(.5, -.7), (.85, .1), (.72, .2)], 'steel', 8, mat=Matrix.Translation(c) @ base(F), tint=0)
            b.lathe([(.72, .15), (0, .3)], 'glow2', 8, mat=Matrix.Translation(c) @ base(F), tint=1)
    # luces de gálibo
    for i in range(5):
        b.box((.42, .4, .3), ((i - 2) * 1.2, .75, 5.25 - .05 * abs(i - 2)), 'glow2', bevel=0, tint=1)
    # el morro
    S = lambda y, w, z0, z1: [Vector((x, y, z)) for x, z in ((-w, z0), (w, z0), (w * 1.05, lerp(z0, z1, .55)), (w * .72, z1), (-w * .72, z1), (-w * 1.05, lerp(z0, z1, .55)))]
    b.loft([S(.6, 3.0, -1.6, 1.05), S(-L * .5, 2.75, -1.5, .95), S(-L * .88, 2.5, -1.35, .72), S(-L, 2.3, -1.2, .4)], pinta, bevel=.18, angle=30, tint=tp)
    b.beam((0, .4, 1.1), (0, -L * .9, .85), .3, 'brass', bevel=0)
    for sg in (1, -1):
        for i in range(3):      # branquias
            b.box((.2, .28, 1.0), (sg * 2.86, -L * .3 - i * .55, -.1), 'rubber', rot=(20, 0, 0), bevel=0)
        b.lathe([(.5, -.2), (.55, .2), (.38, .22), (.3, -.05), (0, -.1)], 'steel', 10, mat=Matrix.Translation((sg * .95, -L - .02, .05)) @ base((sg * .2, -1, .25)), angle=30)      # ollares
        b.lathe([(.32, .0), (0, .06)], 'glow2', 7, mat=Matrix.Translation((sg * .95, -L - .02, .05)) @ base((sg * .2, -1, .25)), tint=.5)
    for i in range(7):      # parrilla: los barrotes bajan y son colmillos
        x = (i - 3) * .72
        gr = i in (1, 5)
        diente(b, (x, -L - .1, -.75), (r.uniform(-.05, .05), -.05, -1), 2.5 if gr else r.uniform(1.0, 1.5), .4 if gr else .3, 'snow' if gr or i % 2 == 0 else 'brass', 5)
    b.tube([(-2.45, -L + .1, -.75), (-1.6, -L - .22, -.6), (1.6, -L - .22, -.6), (2.45, -L + .1, -.75)], .3, 'steel', sides=6)
    # garganta
    n0 = len(b.parts)
    boca_brasa(b, (0, -L * .82, -2.75), 4.5, 2.7, min(2.4, L * .55), lados=16 if cuernos else 12)
    if not cuernos:    # en las cabezas pequeñas, la mitad de escoria
        b.parts[n0 + 2:] = b.parts[n0 + 2::3]
    # quijada: parachoques con bisagra
    J = Matrix.Translation((0, .4, -2.6)) @ Matrix.Rotation(radians(abre), 4, 'X')
    def quijada():
        b.box((5.0, L * .92, .9), (0, -L * .48, -1.0), sec, bevel=.14, tint=0)
        P_ = [(-3.9, -L * .55, -.75), (-3.4, -L * .92, -.8), (-1.7, -L - .75, -.85), (1.7, -L - .75, -.85), (3.4, -L * .92, -.8), (3.9, -L * .55, -.75)]
        b.sweep(P_, [(-.75, -.28), (.75, -.28), (.6, .3), (-.6, .3)], 'steel', up=(0, 0, 1), angle=30, tint=0)
        for i in range(6):
            x = (i - 2.5) * .92
            gr = i in (0, 5)
            diente(b, (x * (1.12 if gr else 1), -L - .45 + .12 * abs(i - 2.5), -.25), (0, -.08, 1), 2.6 if gr else r.uniform(.9, 1.4), .5 if gr else .32, 'snow' if i != 2 else 'brass', 6)
        for sg in (1, -1):
            for k in range(2):
                diente(b, (sg * 2.3, -L * (.35 + .28 * k), -.55), (0, 0, 1), 1.0, .3, 'snow', 5)
        chapa(b, recto(2.5, 1.15), (0, -L - 1.05, -.9), F, .14, 'snow', bevel=0, tint=0)     # matrícula
        numero(b, num, (0, -L - 1.2, -.9), F, .85, 'rubber')
        if lengua:
            T = cr([(0, -L * .3, -.3), (.2, -L * .75, .1), (.5 * lengua, -L - 1.15, .0), (.8 * lengua, -L - 1.75, -1.3), (.75 * lengua, -L - 1.6, -2.5)], 3)
            b.loft([[p + Vector((x * w, 0, z)) for x, z in ((-1, 0), (0, -.12), (1, 0), (1, .26), (0, .14), (-1, .26))] for p, w in zip(T, [1.2 - .055 * i for i in range(len(T))])], 'coral', angle=60, tint=0)
    en(b, J, quijada)
    for sg in (1, -1):
        b.cyl(.75, .7, (sg * 3.0, .1, -2.4), 'brass', rot=(0, 90, 0), segs=8, bevel=0)
        b.rod((sg * 2.9, -.3, -1.1), J @ Vector((sg * 2.7, -L * .55, -.7)), .2, 'steel', 6)
    # collar de pinchos con su chapa
    K = [] if not collar else [Vector((cos(a) * 4.7, 5.2, sin(a) * 4.6 + .9)) for a in [2 * pi * i / 20 for i in range(20)]]
    if K:
        b.tube(K, .72, 'rubber', sides=6, closed=True, tint=0)
    for i in range(0, len(K), 2):
        p = K[i]
        d = (p - Vector((0, 5.2, .9))).normalized()
        diente(b, p + d * .4 + Vector((0, -.3, 0)), d + Vector((0, -.45, 0)), 1.9, .5, 'steel', 5)
    if cuernos:
        for sg in (1, -1):
            b.lathe([(.12, 0), (.16, 1.2), (.3, 1.8), (.62, 2.2), (.55, 2.2), (0, 1.7)], 'brass', 9, mat=Matrix.Translation((sg * 1.5, 3.4, 6.0)) @ base((sg * .1, -1, .05)), angle=40)
            b.rod((sg * 1.5, 3.0, 5.3), (sg * 1.5, 3.0, 6.0), .15, 'steel', 4)

def rueda(b, p, R, w, eje=(1, 0, 0), tacos=13):
    m = Matrix.Translation(Vector(p)) @ base(eje)
    b.lathe([(R * .55, -w / 2), (R * .92, -w / 2), (R, -w * .36), (R, w * .36), (R * .92, w / 2), (R * .55, w / 2), (R * .5, w * .2), (R * .2, w * .1), (R * .2, w * .4), (0, w * .4)], 'rubber', 13, mat=m, angle=30)
    b.lathe([(R * .55, w * .3), (R * .6, w * .52), (R * .5, w * .52), (R * .45, w * .25)], 'steel', 10, mat=m, closed=True)
    for i in range(tacos):
        a = 2 * pi * i / 13
        b.beam(m @ Vector((cos(a) * R * .99, sin(a) * R * .99, -w * .4)), m @ Vector((cos(a + .1) * R * .99, sin(a + .1) * R * .99, w * .4)), R * .16, 'rubber', h=R * .1, bevel=0)
    for i in range(5):
        a = 2 * pi * i / 5
        diente(b, m @ Vector((cos(a) * R * .3, sin(a) * R * .3, w * .15)), eje, w * .75, R * .1, 'brass', 4)

def colocar(x, y, z, giro, ladeo, cab, k):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(radians(giro), 4, 'Z') @ Matrix.Rotation(radians(ladeo), 4, 'Y') @ Matrix.Rotation(radians(cab), 4, 'X') @ Matrix.Scale(k, 4)

TRONCO = tubular([(-1.5, 8.0, 4.6, 5.6, -1.6), (2, 9.6, 6.0, 6.4, -1.6), (7, 9.6, 6.4, 6.2, -1.4), (11.4, 7.8, 5.4, 5.0, -1.2)], 2.8)
D = 9.3   # altura de la calzada: el techo de la cabina grande y del remolque
CEN = colocar(0, -4.6, 1.6, 0, 0, 0, 1.36)
DER = colocar(12.6, -5.4, -4.3, 26, 7, 3, .86)
IZQ = colocar(-12.6, -5.0, -4.9, -24, -9, -5, .88)

def cuerpo(b):
    r = b.rng
    alma(b, TRONCO, 20, 6, 'rubber', .1)
    piel(b, TRONCO, 14, 4, ('metal_plate', 'rubber', 'metal_plate', 'steel'), t=.26, pinta=0, falta=.05, baila=.2, sub=(1, 1), rem=.2, lado=-1)
    en(b, CEN, lambda: cabeza(b, 5.2, 17, num='9', lengua=0, oreja=(-10, -10), collar=0))
    boca = b.marcas['boca'][0]
    en(b, DER, lambda: cabeza(b, 4.6, 9, 'snow', 0, 'metal_plate', 1.35, 0, (22, 4), '66', 0, 0, 1))
    en(b, IZQ, lambda: cabeza(b, 3.9, 27, 'coral', 0, 'steel', .3, -1, (-4, 62), '13', -1, 0))
    b.marca('boca', CEN @ boca, 2.2)
    for k, sg in ((1, 1), (2, -1)):
        b.marca('ojo_%d' % k, CEN @ Vector((sg * 1.35, -.35, 2.05)), 1.35)
    # soldaduras entre cuellos: chapas y cadenas
    for sg in (1, -1):
        # cuellos negros de fuelle: el hueco oscuro que separa las cabezas
        p, q = Vector((sg * 5.2, 1.6, -2.6)), Vector((sg * 10.6, -1.8, -4.2))
        b.tube([p.lerp(q, i / 10) for i in range(11)], [2.7 if i % 2 else 2.25 for i in range(11)], 'rubber', sides=10, angle=20, tint=0)
        cadena(b, CEN @ Vector((sg * 3.0, 1.6, -3.0)), (sg * 9.4, -4.4, -2.0), 1.4, .5)
        for y, R in ((3.2, 2.7), (8.8, 2.9)):
            rueda(b, (sg * 9.6, y, -7.6 + (y > 5) * .4), R, 2.3, (sg, 0, 0), 0)
        b.beam((-9 * sg, 4.6, -7.0), (sg * 1, 4.6, -7.0), 1.6, 'metal_plate', bevel=.12)
        b.cyl(1.7, 6.4, (sg * 6.0, 5.0, -8.2), 'steel', rot=(90, 0, 0), segs=12, bevel=.2)
        for y in (3,):
            b.lathe([(1.75, -.2), (1.9, -.15), (1.9, .15), (1.75, .2)], 'brass', 12, mat=Matrix.Translation((sg * 6.0, y, -8.2)) @ base(F), closed=True)
        tobera(b, 1 if sg > 0 else 2, (sg * 3.6, 1.0, -8.6), 1.9, 2.4)
        hueco(b, (sg * 9.4, 2.4, 2.4), (sg, -.35, .2), 1.9, vigas=3, petalos=6, brasas=4)
        hueco(b, (sg * 8.6, 6.4, 4.4), (sg * .7, -.2, 1), 1.6, vigas=4, petalos=6, brasas=3)
        bandera(b, (sg * 9.6, 10.6, 5.0), 3.4, 4.2, (0, 1, 0), (sg * .4, .2, -1), n=5, tint=0)
    # el remolque: costados a franjas de barrera, que aguantan la calzada
    for sg in (1, -1):
        for i in range(8):
            y = 3.4 + i * 1.2
            b.box((.5, 1.2, 4.2), (sg * 6.9, y, D - 2.9), 'metal_painted' if i % 2 else 'snow', bevel=0, tint=i % 2)
    b.box((13.2, 9.6, 4.0), (0, 7.6, D - 2.9), 'metal_plate', bevel=.2, tint=0)
    b.box((8.4, .4, 3.4), (0, 12.6, D - 2.9), 'rust', bevel=.1, tint=0)
    # pecho: rejilla y semáforo que cuelga
    b.box((8.6, 3.0, 4.0), (0, -2.6, -6.4), 'metal_plate', bevel=.25, taper=(1.15, 1.2))
    for i in range(6):
        b.beam((-3.4 + i * 1.36, -4.3, -8.0), (-3.6 + i * 1.44, -4.6, -4.9), .4, 'steel' if i % 2 else 'rust', bevel=0)
    hueco(b, (0, -5.0, -7.4), (0, -.9, -.4), 1.6, vigas=3, cables=3)
    # cobrador en su garita, entre dos cabezas
    m = Matrix.Translation((5.8, -4.8, -7.0)) @ base(F)
    b.lathe([(1.0, -.08), (1.0, .08), (0, .08)], 'metal_painted', 8, mat=m, tint=1, angle=30)
    b.box((1.3, .1, .32), (5.8, -4.95, -7.0), 'snow', bevel=0, tint=0)
    b.rod((5.8, -4.6, -7.0), (4.6, -2.8, -6.0), .16, 'steel', 4)
    def conos(b, sg, y, i):    # conos de obra y pivotes a los lados
        if i % 2 or y < -1:
            b.box((1.1, 1.1, .16), (sg * 7.9, y, D - .2), 'rubber', bevel=0)
            b.lathe([(.48, 0), (.08, 1.7)], 'metal_painted', 7, mat=M((sg * 7.9, y, D - .12)), tint=1, angle=60)
            b.lathe([(.4, .5), (.27, 1.05)], 'snow', 7, mat=M((sg * 7.9, y, D - .12)), tint=0, angle=60)
    calzada(b, D, -6.4, 12.9, ('asphalt', 'asphalt'), 'snow', costilla='steel', baja=2.0, mete=.2, adorno=conos, herida=(0, -2.6, 2.1))

def altavoz(b, m, R, slot='rubber', aro='steel'):
    b.lathe([(R * 1.12, -.1), (R * 1.12, .25), (R * .98, .32), (R * .92, .1), (R * .4, -R * .35), (R * .34, -R * .12), (0, R * .02)], slot, 13, mat=m, angle=30, tint=0)
    b.lathe([(R * .98, .2), (R * 1.14, .22), (R * 1.14, .42), (R * .98, .4)], aro, 13, mat=m, closed=True, tint=1 if aro == 'metal_painted' else 0)
    b.lathe([(R * .3, -R * .1), (R * .22, R * .1), (0, R * .15)], 'glow2', 8, mat=m, tint=.4)
    b.bolts([m @ Vector((cos(i * pi / 4) * R * 1.06, sin(i * pi / 4) * R * 1.06, .42)) for i in range(0, 8, 2)], .16, m.to_3x3() @ UP, 'brass')

def muro(b):
    """muro de altavoces con su racimo de trompetas de aire"""
    r = b.rng
    W = Matrix.Translation((14.0, 1.6, 5.6)) @ Matrix.Scale(.86, 4) @ Matrix.Rotation(radians(9), 4, 'Z') @ Matrix.Rotation(radians(6), 4, 'Y')
    def f():
        b.box((5.6, 3.4, 6.2), (0, 0, 1.6), 'metal_plate', bevel=.2, tint=0)
        b.box((4.8, 3.0, 3.6), (.3, .1, -3.6), 'rust', bevel=.2, tint=1)
        b.box((3.3, 2.6, 2.5), (-.7, .1, 6.0), 'metal_painted', bevel=.18, tint=1)
        d = lambda x, z, y=-1.75: Matrix.Translation((x, y, z)) @ base(F)
        altavoz(b, d(0, 1.6), 2.35, aro='metal_painted')
        for x in (-.95, 1.55):
            altavoz(b, d(x, -3.6, -1.45), 1.05)
        altavoz(b, d(-.7, 6.0, -1.25), .95, aro='brass')
        for x in (-2.75, 2.75):
            b.beam((x, -1.8, -1.6), (x, -1.8, 4.8), .32, 'steel', bevel=0)
        for i in range(4):      # rejilla reventada
            b.tube([(-2.3 + i * 1.55, -2.15, 4.4), (-2.3 + i * 1.55, -2.5 - .3 * (i == 2), 1.6 + r.uniform(-.5, .5)), (-2.2 + i * 1.5 + (i == 1) * .5, -2.2, -1.2)], .07, 'steel', sides=3)
        for i, (x, z, L, a) in enumerate(((1.5, 5.6, 2.6, .05), (1.7, 7.1, 3.1, .12), (.6, 8.0, 2.3, -.05))):    # trompetas
            m = Matrix.Translation((x, .9, z)) @ base((a, -1, .12 + .06 * i))
            b.lathe([(.2, 0), (.22, L * .5), (.36, L * .75), (.62, L * .92), (.98, L), (.88, L), (.4, L * .8), (0, L * .7)], 'brass' if i % 2 == 0 else 'steel', 9, mat=m, angle=50, tint=0)
            b.lathe([(.38, -.5), (.38, .3)], 'metal_painted', 8, mat=m, tint=1)
        tubo(b, [(1.7, 1.2, 5.6), (1.0, 1.6, 4.4), (.6, 1.7, 2.6)], .22, 'rubber', 5)
        cable(b, (-.9, -2.0, -2.6), (2.4, -1.9, -1.4), .9, .1)
        cable(b, (1.4, -2.0, -2.6), (-2.4, -1.9, -1.2), 1.3, .1)
        parche(b, (1.9, -1.72, 4.0), F, 1.2, 1.0, 'rust', 14, tint=0)
        numero(b, '9', (-2.05, -1.72, 4.1), F, 1.0)
        for i in range(5):      # vúmetro
            b.box((.5, .16, .24), (-2.1, -1.5, -5.0 + i * .36), 'glow2' if i < 4 else 'glow', bevel=0, tint=1)
        cadena(b, (-2.4, -1.4, -5.2), (2.5, -1.4, -5.3), 1.0, .4)
        bandera(b, (1.8, -1.7, -5.3), 2.2, 2.8, (1, 0, 0), n=4, tint=0)
    en(b, W, f)
    b.rod((9.4, 2.4, 2.4), (13.0, 2.0, 3.4), 1.1, 'metal_plate', 10)
    b.lathe([(1.4, -.4), (1.9, 0), (1.4, .4)], 'brass', 10, mat=Matrix.Translation((10.4, 2.3, 2.6)) @ base((1, 0, 0)))

def escapes(b):
    """batería de escapes cromados que escupen fuego"""
    O = Vector((8.9, 6.4, 4.8))
    b.box((3.6, 2.6, 1.3), O, 'metal_plate', rot=(0, 14, 0), bevel=.18)
    for i, (x, y, h, k) in enumerate(((-.9, -.3, 5.2, .1), (.5, -.6, 6.2, .24), (1.9, -.3, 5.0, .46), (.9, .9, 5.3, .3))):
        p = O + Vector((x, y, .3))
        d = Vector((k, .06, 1)).normalized()
        q = p + d * h
        R = .62 if i != 1 else .72
        b.tube([p, p + d * h * .5, q], [R * .8, R, R], 'steel' if i % 2 == 0 else 'brass', sides=10, angle=50, tint=0)
        m = Matrix.Translation(q) @ base(d + Vector((0, -.12, 0)))
        b.lathe([(R * .95, -.6), (R * 1.32, -.4), (R * 1.32, .1), (R * 1.1, .35), (R * .8, .35), (R * .78, -.1), (0, -.15)], 'steel', 10, mat=m, angle=30)
        f = [Vector((0, 0, 0)), d * .7 + Vector((.05, 0, 0)), d * 1.4 + Vector((.22, .1, 0)), d * (2.0 + .3 * (i == 1)) + Vector((.2, .3, 0))]
        b.tube([q + z for z in f], [R * .72, R * .95, R * .5, .04], 'glow2', sides=6, angle=60, tint=.8)
        b.tube([q + z * .62 + Vector((0, -.06, 0)) for z in f], [R * .5, R * .7, R * .34, .03], 'glow', sides=5, angle=60, tint=1)
        s = Matrix.Translation(p + d * h * .46) @ base(d)      # camisa agujereada
        b.lathe([(R * 1.3, -1.2), (R * 1.36, -1.1), (R * 1.36, 1.1), (R * 1.3, 1.2)], ('metal_painted', 'rust')[i % 2], 10, mat=s, closed=True, angle=30, tint=1 if i % 2 == 0 else 0)
        for z in (-.7, 0, .7):
            for a in (-1.9, -1.2):
                b.lathe([(.17, 0), (0, .03)], 'rubber', 5, mat=s @ Matrix.Translation((cos(a) * R * 1.35, sin(a) * R * 1.35, z)) @ base((cos(a), sin(a), 0)))
    b.tube([O + Vector((-1.6, -1.2, 2.3)), O + Vector((3.2, -1.4, 2.3)), O + Vector((3.4, 1.4, 2.3)), O + Vector((-1.4, 1.6, 2.3))], .2, 'metal_plate', sides=4, closed=True)

def corona(b):
    """corona de conos sobre la cabina del medio y dos barreras de peaje cruzadas detrás"""
    O = Vector((0, -2.6, 9.4))
    el = lambda k, z: [O + Vector((cos(2 * pi * i / 18) * 4.1 * k, sin(2 * pi * i / 18) * 2.7 * k, z)) for i in range(18)]
    b.loft([el(1, -.5), el(1.06, -.2), el(1.04, .7), el(1.12, 1.0), el(.98, 1.0), el(.94, -.4)], 'brass', angle=35, tint=0)
    for i in range(9):
        a = 2 * pi * i / 9 - pi / 2
        p = O + Vector((cos(a) * 4.15, sin(a) * 2.75, .9))
        d = Vector((cos(a) * .22, sin(a) * .22, 1)).normalized()
        h = 2.5 if i % 9 == 0 else 2.0
        m = Matrix.Translation(p) @ base(d)
        b.box((1.25, 1.25, .2), p, 'rubber', bevel=0)
        b.lathe([(.55, 0), (.1, h)], 'metal_painted', 7, mat=m, tint=1, angle=60)
        b.lathe([(.46, h * .3), (.31, h * .62)], 'snow', 7, mat=m, tint=0, angle=60)
        a2 = a + pi / 9
        p2 = O + Vector((cos(a2) * 4.35, sin(a2) * 2.9, .25))
        bola(b, p2, .42, 'glow2' if i % 2 else 'coral', 1, tint=1)
    for sg in (1, -1):      # barreras a franjas
        p0, p1 = Vector((-sg * 6.4, .3 + sg * .45, 8.6)), Vector((sg * 9.4, .3 + sg * .45, 13.0 if sg > 0 else 12.6))
        N = 9
        for i in range(N):
            b.beam(p0.lerp(p1, i / N), p0.lerp(p1, (i + 1) / N), 1.0, 'metal_painted' if i % 2 else 'snow', h=.8, bevel=0, tint=1 if i % 2 else 0)
        for i in (3, 6, 8):
            q = p0.lerp(p1, (i + .5) / N)
            b.lathe([(.34, -.2), (.34, .2), (.24, .34), (0, .36)], 'glow2', 8, mat=Matrix.Translation(q + Vector((0, -.6, 0))) @ base(F), tint=1)
        b.box((1.7, 1.5, 2.2), p0, 'rust', rot=(0, -sg * 24, 0), bevel=.14, tint=0)
        for i in range(4):      # flecos de cadena
            q = p0.lerp(p1, .5 + i * .13)
            b.tube([q, q + Vector((.05, -.1, -1.3 - .2 * (i % 2)))], .09, 'steel', sides=3)
    m = Matrix.Translation((0, -.9, 11.75)) @ base(F)        # señal de alto, abollada
    b.lathe([(2.0, -.12), (2.0, .12), (0, .2)], 'metal_painted', 8, mat=m, angle=30, tint=1, phase=pi / 8)
    b.lathe([(1.86, .13), (1.86, .24), (1.62, .24), (1.62, .13)], 'snow', 8, closed=True, mat=m, angle=30, tint=0, phase=pi / 8)
    b.box((2.3, .14, .62), (0, -1.15, 11.75), 'snow', bevel=0, tint=0)

def bola_demolicion(b):
    """bola de demolición con una sonrisa pintada a brocha"""
    r = b.rng
    C = Vector((0, -10.6, -13.6))
    v, f = b.ico(3)
    R = 3.5
    b.add([C + p * R * (1 + .018 * sin(p.x * 9 + p.z * 5) - .06 * max(0, 1 - (p - Vector((.75, -.45, .48)).normalized()).length * 2.2)) for p in v], f, 'metal_plate', angle=60, tint=0)
    b.lathe([(R * .985, -.45), (R * 1.05, -.35), (R * 1.05, .35), (R * .985, .45)], 'metal_painted', 24, mat=Matrix.Translation(C) @ base((.28, .1, 1)) @ Matrix.Translation((0, 0, 1.55)) @ Matrix.Diagonal((.9, .9, 1, 1)), closed=True, tint=1)
    pt = lambda x, z, k=1.02: C + Vector((x, -sqrt(max(.01, 1 - x * x - z * z)), z)).normalized() * R * k
    for x in (-.36, .34):       # ojos de aspa
        for s in (1, -1):
            b.tube([pt(x - .13, .12 - s * .13), pt(x, .12), pt(x + .13, .12 + s * .13)], .17, 'snow', sides=4, tint=0)
    b.tube([pt(-.55 + 1.1 * i / 8, -.28 - .22 * sin(pi * i / 8) + .03 * (i % 2)) for i in range(9)], .19, 'snow', sides=4, tint=0)
    for i in range(1, 8, 2):
        x = -.55 + 1.1 * i / 8
        b.tube([pt(x, -.2 - .2 * sin(pi * i / 8)), pt(x, -.4 - .2 * sin(pi * i / 8))], .12, 'snow', sides=4, tint=0)
    for d in ((1, 0, .1), (-1, 0, 0), (.62, .3, -.75), (-.62, .3, -.75), (0, .2, -1), (.7, .3, .6), (-.7, .3, .6), (.7, .75, 0), (-.7, .75, 0), (.55, -.62, -.62), (-.55, -.62, -.62)):
        d = Vector(d).normalized()
        b.lathe([(.85, -.25), (.85, .12), (.6, .2), (.45, .35), (.06, 1.5)], 'steel', 7, mat=Matrix.Translation(C + d * R * .98) @ base(d), angle=30, tint=0)
    b.lathe([(1.5, -.3), (1.5, .4), (1.0, .7), (.8, 1.3), (0, 1.3)], 'brass', 12, mat=M(C + Vector((0, 0, R * .96))), angle=30)
    b.tube([C + Vector((cos(a) * .85, 0, R + 1.6 + sin(a) * .95)) for a in [2 * pi * i / 10 for i in range(10)]], .3, 'steel', sides=6, closed=True)
    cadena(b, C + Vector((0, 0, R + 2.2)), C + Vector((0, 3.2, 6.6)), .1, .72, g=.34)

if __name__ == '__main__':
    monta(9, {'cuerpo': cuerpo, 'pieza_1': muro, 'pieza_2': espejo(muro), 'pieza_3': escapes, 'pieza_4': espejo(escapes), 'pieza_5': corona, 'pieza_6': bola_demolicion}, D, -6.4, 12.9, pint=(.72, .35, .01))
