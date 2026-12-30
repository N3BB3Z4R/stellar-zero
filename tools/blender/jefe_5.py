"""5 · Don Apagón: frontal de tren elevado con traje de cables, bigote de pantógrafos y un neón muerto por sombrero."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_extra import *
from jefe_espalda import calzada, monta

D = 9.0   # altura de la calzada de la espalda

def aisla(b, p, d, n=4, r=.5, slot='snow', paso=.42, segs=9):
    """aislador de campanas de porcelana"""
    m = Matrix.Translation(Vector(p)) @ base(d)
    pf = [(r * .4, 0)]
    for i in range(n):
        z = i * paso
        pf += [(r, z + paso * .2), (r * .96, z + paso * .42), (r * .42, z + paso * .85)]
    b.lathe(pf + [(0, n * paso)], slot, segs, mat=m, angle=30, tint=0)
    return m @ Vector((0, 0, n * paso))

def marco(w, h, y, z, k=3.4, n=28):
    return [Vector((cos(a) * w / 2 * (q := (abs(cos(a)) ** k + abs(sin(a)) ** k) ** (-1 / k)), y, z + sin(a) * h / 2 * q)) for a in [2 * pi * i / n for i in range(n)]]
VAGON = lambda u, v: (lambda a: Vector((cos(a) * 7.7 * (q := (abs(cos(a)) ** 4 + abs(sin(a)) ** 4) ** -.25), lerp(-7.4, 11.4, v), 1.2 + sin(a) * 6.9 * q)))(2 * pi * u)

def cuerpo(b):
    r = b.rng
    # cabeza: el frontal del vagón
    b.loft([marco(14.2, 12.6, 11.2, 1.2), marco(15.0, 13.4, 9, 1.2), marco(15.2, 13.6, -8.0, 1.2), marco(14.6, 13.0, -9.4, 1.2), marco(12.4, 11.0, -10.2, 1.2)][::-1], 'metal_plate', angle=30, tint=0)
    piel(b, VAGON, 16, 5, ('metal_painted', 'rust', 'metal_painted', 'metal_plate'), t=.3, pinta=.3, falta=.04, baila=.16, sub=(1, 1), rem=.4, lado=-1)
    b.tube(marco(14.7, 13.1, -9.3, 1.2), .5, 'rust', sides=6, closed=True, tint=1)
    # la cara, por paños
    chapa(b, [(-6.4, .2), (6.4, .2), (6.2, 5.0), (5.0, 5.9), (-5.0, 5.9), (-6.2, 5.0)], (0, -10.0, 1.2), F, .5, 'metal_painted', bevel=.14, tint=0)
    for sg in (1, -1):
        pm = [(2.6, -5.6), (5.4, -5.4), (6.5, -4.0), (6.5, .3), (1.0, .3), (1.0, -1.4)]
        pm = pm if sg > 0 else [(-x, z) for x, z in pm[::-1]]
        chapa(b, rota(b, pm, .2, 2), (0, -9.9, 1.2), F, .45, 'rust' if sg > 0 else 'metal_plate', bevel=.1, tint=1 if sg > 0 else 0)
        k = 1 if sg > 0 else 2
        faro(b, k, (sg * 1.95, -11.9, 4.3), 1.6, (sg * .03, -1, -.05), giro=20)   # dos faros de tren, muy juntos
        ce = [(-1.75, .7), (2.3, .7), (2.5, 1.5), (1.6, 2.1), (-1.5, 1.7)]   # ceño: visera de chapa caída hacia la nariz
        chapa(b, ce if sg > 0 else [(-x, z) for x, z in ce[::-1]], (sg * 1.95, -12.5, 4.3), F, 1.1, 'metal_painted', giro=22 * sg, bevel=.12, tint=1)
        b.box((2.3, .5, 2.7), (sg * 5.15, -10.3, 4.2), 'steel', rot=(0, sg * -5, 0), bevel=.12, tint=0)   # lunas de cabina, a oscuras
        b.box((1.8, .3, 2.2), (sg * 5.15, -10.55, 4.2), 'rubber', rot=(0, sg * -5, 0), bevel=0, tint=0)
        b.rod((sg * 5.9, -10.8, 3.2), (sg * 4.7, -10.8, 4.9), .09, 'steel', 4)
        # ojeras: rejillas de ventilación
        for i in range(3):
            b.box((3.0 - i * .5, .3, .3), (sg * (3.9 + i * .1), -10.7, 1.25 - i * .52), 'rubber', rot=(0, sg * -8, 0), bevel=0)
        tubo(b, [(sg * 6.8, -9.6, 4.6), (sg * 8.4, -9.4, 2.6), (sg * 8.2, -9.2, -1.6), (sg * 6.4, -9.4, -4.4)], .3, 'brass', 7, bridas=2)
        numero(b, '5', (sg * 5.9, -10.5, -1.3), F, 1.7) if sg > 0 else parche(b, (-5.7, -10.5, -1.6), F, 1.8, 1.4, 'steel', -11)
    # nariz: enganche de vagón
    b.box((1.9, 2.6, 1.7), (0, -11.4, 1.4), 'rust', bevel=.25, taper=(.8, .9), tint=1)
    b.lathe([(1.1, 0), (1.35, .4), (1.35, .9), (.8, 1.2), (.75, .7), (0, .7)], 'steel', 12, mat=Matrix.Translation((0, -12.6, 1.2)) @ base((0, -1, -.1)), angle=30, tint=0)
    # bigote: dos pantógrafos plegados, con las guías rizadas en la punta
    for sg in (1, -1):
        P0 = Vector((sg * .9, -12.4, -.5))
        pt = [P0, P0 + Vector((sg * 2.4, -.5, -.9)), P0 + Vector((sg * 5.0, -.4, -.7)), P0 + Vector((sg * 7.4, .3, .7))]
        for i in range(3):   # tijeras
            p, q = pt[i], pt[i + 1]
            h = (.95, .8, .55)[i]
            for s in (1, -1):
                b.rod(p + Vector((0, -.15 * s, h * s)), q + Vector((0, -.15 * s, -h * .8 * s)), .24, 'steel' if s > 0 else 'metal_painted', 6, tint=0 if s > 0 else 1)
            b.rod(p.lerp(q, .5) + Vector((0, -.5, 0)), p.lerp(q, .5) + Vector((0, .5, 0)), .34, 'brass', 6)
        for s in (1, -1):   # patines
            o = [P0 + Vector((sg * .1, -.35, .5 * s - .1)), P0 + Vector((sg * 2.6, -1.0, -1.0 + .85 * s)), P0 + Vector((sg * 5.4, -.8, -.7 + .7 * s)), P0 + Vector((sg * 7.6, 0, .8 + .4 * s))]
            if s > 0:
                o += [P0 + Vector((sg * 8.5, .2, 2.3)), P0 + Vector((sg * 7.9, .2, 3.2)), P0 + Vector((sg * 7.2, .1, 2.6))]
            q = cr(o, 3)
            b.tube(q, [.42 - .2 * i / len(q) for i in range(len(q))], 'rubber', sides=6, tint=0)
        for i in range(8):   # escobillas que hacen de pelo
            t = i / 8
            p = P0 + Vector((sg * (.6 + t * 6.2), -.7, -1.35 - .5 * sin(t * 3.1) + t * 1.1))
            diente(b, p, (sg * (.25 + t * .3), -.1, -1), 1.5 - t * .5, .2, 'metal_plate', 4)
    # boca bajo el bigote, dientes de porcelana
    boca_brasa(b, (0, -11.6, -3.7), 7.0, 2.5, 1.5)
    for i in range(6):
        x = (i - 2.5) * 1.05
        b.box((.85, .5, r.uniform(.85, 1.2)), (x, -11.9, -2.95), 'snow' if i != 1 else 'brass', rot=(0, r.uniform(-6, 6), 0), bevel=.08, tint=0)
        if i != 3:
            b.box((.85, .5, r.uniform(.6, .95)), (x + .15, -11.9, -4.6), 'snow', rot=(0, r.uniform(-6, 6), 0), bevel=.08, tint=0)
    # traje: pechera blanca, solapas de mazos de cable y pajarita de aisladores
    b.box((15.6, 14.0, 5.0), (0, .6, -8.0), 'rubber', bevel=.6, taper=(.86, .92))
    chapa(b, [(-2.6, 2.6), (-.3, -2.8), (.3, -2.8), (2.6, 2.6)], (0, -6.6, -8.0), F, .5, 'snow', bevel=.08, tint=0)
    for i in range(3):
        b.lathe([(.32, 0), (.32, .2), (0, .3)], 'glow2' if i == 1 else 'brass', 8, mat=Matrix.Translation((0, -7.15, -6.9 - i * 1.15)) @ base(F), tint=1)
    for sg in (1, -1):
        for i in range(5):   # solapa
            x0, x1 = 2.7 + i * .62, .4 + i * .72
            b.tube(cr([(sg * (x0 + .5), -6.4 + .1 * i, -5.0), (sg * x0, -7.7, -6.1), (sg * lerp(x0, x1, .6), -7.6, -8.4), (sg * x1, -7.2, -10.6)], 3), .36, ('rubber', 'rust', 'rubber', 'rubber', 'metal_painted')[i], sides=6, tint=(0, 1, 0, 0, 1)[i])
        for i in range(7):   # mangas y espalda: cables gruesos que lo envuelven
            z = -5.9 - i * .74
            o = [(sg * 4.4, -7.1, z - .5), (sg * 7.4, -6.6, z - .1 + r.uniform(-.1, .1)), (sg * 8.3, -2, z + .2), (sg * 8.2, 4, z), (sg * 6.6, 7.8, z - .2)]
            b.tube(cr(o, 2), .4, 'rubber' if i % 3 else 'rust', sides=5, tint=1 if i % 6 == 0 else 0)
        for y in (-5.4, 1.5):   # abrazaderas
            b.box((.5, .9, 5.0), (sg * 8.6, y, -8.0), 'steel', rot=(0, sg * -6, 0), bevel=.08)
        m = Matrix.Translation((0, -8.6, -5.7)) @ base((sg, 0, .06))   # pajarita
        b.lathe([(.35, .3), (.8, 1.0), (1.25, 2.4), (1.15, 2.6), (0, 2.5)], 'metal_painted', 8, mat=m, angle=30, tint=1)
        cable(b, (sg * 7.6, -4, 5.0), (sg * 8.0, 5.5, -5.5), 1.2, .2)
        tobera(b, 1 if sg > 0 else 2, (sg * 4.6, 4.6, -9.8), 1.9, 1.9)
        hueco(b, (sg * 8.0, -2.6, -2.6), (sg, -.35, .1), 1.9, vigas=5)
        hueco(b, (sg * 6.0, 1.0, 7.8), (sg * .4, -.25, 1), 1.8, vigas=5)
        escape(b, [(sg * 6.4, 8.5, -1), (sg * 8.6, 10.2, 0), (sg * 9.0, 10.6, 4.4)], .6)
        # ruedas de la vía colgando detrás
        b.cyl(1.7, .7, (sg * 6.8, 8.6, -9.2), 'steel', rot=(0, 90, 0), segs=14, bevel=.1)
    b.lathe([(.7, -.6), (.8, .5), (0, .7)], 'brass', 8, mat=Matrix.Translation((0, -8.8, -5.7)) @ base(F), angle=30)
    hueco(b, (0, -3.4, 7.7), (0, -.55, 1), 2.1, vigas=6, petalos=8)
    b.rod((0, -5.4, -8.8), (0, -9.4, -9.4), .9, 'metal_plate', 10)
    hueco(b, (0, -9.4, -9.3), (0, -1, -.35), 1.4, vigas=4)
    # pasajeros que no han podido bajar
    monigote(b, (6.9, -6.6, 7.9), 2.1, brazo=1.6)
    monigote(b, (-4.4, 4.2, 8.0), 2.0, brazo=1.2)
    def catenaria(b, sg, y, i):    # aisladores de porcelana con su cable
        aisla(b, Vector((sg * 7.6, y, D - .3)), Vector((sg * .35, 0, 1)).normalized(), 3, .5)
        if i < 6:
            cable(b, (sg * 8.1, y, D + 1.1), (sg * 8.1, y + 20.4 / 7, D + 1.1), .35, .1)
    calzada(b, D, -8.0, 12.4, ('metal_plate', 'steel'), 'metal_painted', costilla='steel', baja=1.4, mete=-.6, adorno=catenaria, herida=(0, -3.4, 2.0))

    for i in range(6):   # ventanillas laterales, dos aún encendidas
        for sg in (1, -1):
            b.box((.25, 1.9, 2.2), (sg * 8.05, -4.4 + i * 2.6, 3.6), 'glow2' if (i * 3 + sg) % 5 == 0 else 'rubber', bevel=0, tint=.2)

def bobina(b):
    """bobina de transformador: arrollamiento de cobre, aletas y bornas que chisporrotean"""
    r = b.rng
    c = Vector((13.0, -2.6, -3.4))
    b.beam((8.6, -2.4, -2.6), c + Vector((0, 0, .6)), 1.9, 'rust', h=1.6, bevel=.15, tint=1)
    for z in (-3.6, 3.4):
        b.lathe([(3.0, 0), (3.5, .2), (3.5, .7), (3.0, .9)], 'metal_painted', 14, mat=M(c + Vector((0, 0, z - .4))), angle=30, tint=1)
    b.lathe([p for i in range(9) for p in ((2.5, -3.0 + i * .7), (2.95, -2.85 + i * .7), (2.95, -2.5 + i * .7), (2.5, -2.36 + i * .7))], 'brass', 16, mat=M(c), angle=30, tint=0)
    b.tube([c + Vector((cos(t) * 3.05, sin(t) * 3.05, -2.4 + t * .13)) for t in [i * .52 for i in range(18)]], .2, 'glow2', sides=4, tint=.3)   # una espira al rojo
    for i in range(7):   # aletas
        a = radians(-62 + i * 26)
        b.box((1.5, .22, 6.0), c + Vector((cos(a) * 3.6, sin(a) * 3.6 + .4, 0)), 'metal_plate' if i % 2 else 'rust', rot=(0, 0, math.degrees(a)), bevel=0, tint=0)
    q = []
    for i in range(3):
        a = radians(-110 + i * 75)
        d = Vector((cos(a) * .35, sin(a) * .35, 1))
        p = aisla(b, c + Vector((cos(a) * 1.7, sin(a) * 1.7, 3.8)), d, 5, .75, paso=.52)
        b.lathe([(0, -.3), (.5, 0), (0, .45)], 'brass', 8, mat=M(p + Vector((0, 0, .2))), angle=60)
        q.append(p)
    for u, v in ((0, 1), (1, 2)):   # arco eléctrico
        P_ = [q[u].lerp(q[v], t) + Vector((r.uniform(-.3, .3), r.uniform(-.3, .3), .5 + r.uniform(0, .7) * (t % 1 > 0))) for t in (0, .2, .4, .6, .8, 1)]
        b.tube(P_, [.08, .2, .13, .2, .13, .08], 'glow', sides=3, tint=1)
    chapa(b, [(0, 1.3), (-1.2, -.9), (1.2, -.9)][::1], c + Vector((-.6, -3.75, .4)), F, .2, 'metal_painted', bevel=0, tint=1)   # señal de peligro
    b.add([c + Vector((-.6 + x, -4.02, .4 + z)) for x, z in ((.05, .8), (-.4, .0), (-.05, .0), (-.2, -.65), (.4, .2), (.05, .2))], [(0, 1, 2, 5), (2, 3, 4, 5)], 'rubber', recalc=False, tint=0)
    cable(b, q[0], (8.0, -6.4, 2.0), 1.4, .15)
    cable(b, c + Vector((-1, -2.6, -4)), (7.6, -6.0, -8.6), 1.0, .2)
    b.lathe([(1.4, 0), (1.0, -.8), (0, -1.2)], 'rust', 10, mat=M(c + Vector((0, 0, -4.0))), angle=30, tint=0)

def torre(b):
    """torre eléctrica corta, plantada como una hombrera, con las crucetas torcidas"""
    r = b.rng
    O, T = Vector((8.4, 1.0, 7.0)), Vector((11.0, .2, 12.7))
    d = (T - O).normalized()
    esq = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    niv = [(t, lerp(1.9, .35, t ** .8)) for t in (0, .27, .52, .76, 1)]
    pt = lambda t, w, e: O.lerp(T, t) + Vector((e[0] * w, e[1] * w, 0))
    for e in esq:
        for (t0, w0), (t1, w1) in zip(niv, niv[1:]):
            b.beam(pt(t0, w0, e), pt(t1, w1, e), .3, 'steel', bevel=0, tint=0)
    for i, ((t0, w0), (t1, w1)) in enumerate(zip(niv, niv[1:])):
        for j in range(4):
            e, g = esq[j], esq[(j + 1) % 4]
            b.beam(pt(t0, w0, e), pt(t1, w1, g), .18, 'rust', bevel=0, tint=1 if i % 2 else 0)
            b.beam(pt(t1, w1, e), pt(t1, w1, g), .2, 'steel', bevel=0, tint=0)
    b.box((4.6, 4.6, .8), O + Vector((0, 0, -.2)), 'metal_painted', rot=(0, 14, 0), bevel=.14, tint=1)
    for t, w, g in ((.55, 3.9, 6), (.88, 2.9, -9)):   # crucetas
        c = O.lerp(T, t)
        q = Matrix.Translation(c) @ Matrix.Rotation(radians(g), 4, 'Y')
        b.add([q @ Vector(p) for p in ((-w, -.2, .1), (w, -.2, .1), (.9, -.5, .75), (-.9, -.5, .75), (-w, .2, .1), (w, .2, .1), (.9, .5, .75), (-.9, .5, .75))], [(0, 1, 2, 3), (5, 4, 7, 6), (1, 0, 4, 5), (2, 1, 5, 6), (3, 2, 6, 7), (0, 3, 7, 4)], 'metal_painted', tint=1)
        for x in (-w + .3, w - .3):
            e = aisla(b, q @ Vector((x, 0, .1)), (0, 0, -1), 4, .5, paso=.4, segs=8)
            cable(b, e, e + Vector((r.uniform(-.6, .6), -2.4, -2.4 - r.random())), .6, .12)
            b.box((.35,) * 3, e + Vector((0, -.1, 0)), 'glow2', bevel=0, tint=1)
    b.lathe([(.45, 0), (.45, .3), (.25, .55), (0, .6)], 'glow2', 8, mat=M(T), tint=1)
    cable(b, O.lerp(T, .55) + Vector((-3.4, -.2, -1.6)), (4.6, -7.0, 7.6), .9, .13)
    for i in range(3):
        parche(b, pt(.1 + i * .1, 1.6, (0, -1)) + Vector((r.uniform(-.8, .8), -.2, 0)), F, 1.3, .9, ('steel', 'rust', 'metal_plate')[i], r.uniform(-20, 20), tint=(0, 1, 0)[i]) if i != 1 else None
    monigote(b, O.lerp(T, .78) + Vector((-1.1, -.7, 0)), 1.7, brazo=1.5)

def sombrero(b):
    """el cartel de neón apagado, con forma de bombín: ala, copa, flecha rota y tres letras que aún parpadean"""
    r = b.rng
    m = Matrix.Translation((0, -4.4, 8.4)) @ Matrix.Rotation(radians(-7), 4, 'Y') @ Matrix.Rotation(radians(-6), 4, 'X')
    def P3(x, z, y=0):
        return m @ Vector((x, y, z))
    copa = [(-4.5, .9), (4.5, .9), (4.3, 3.6), (3.5, 4.6), (2.0, 5.0), (-2.0, 5.0), (-3.5, 4.6), (-4.3, 3.6)]
    b.prism([(-7.6, -.1), (-6.6, -.5), (6.6, -.5), (7.6, -.1), (7.4, .7), (5.2, 1.0), (-5.2, 1.0), (-7.4, .7)], 4.4, 'rust', mat=m, bevel=.2, tint=1)
    b.prism(copa, 2.6, 'metal_plate', mat=m, bevel=.2, tint=0)
    b.prism([(-4.55, 1.0), (4.55, 1.0), (4.5, 1.75), (-4.5, 1.75)], 3.0, 'metal_painted', mat=m, bevel=.1, tint=1)   # la cinta
    P_ = [P3(x * .93, .3 + (z - .3) * .96, -1.55) for x, z in copa[2:]]
    b.tube([P3(4.2, 1.9, -1.55)] + P_ + [P3(-4.2, 1.9, -1.55)], .17, 'snow', sides=5, tint=0)   # neón muerto
    for i in range(13):   # bombillas del ala: casi todas fundidas
        b.lathe([(.3, 0), (.36, .25), (0, .5)], 'glow2' if i in (2, 7, 8, 12) else 'rubber', 6, mat=Matrix.Translation(P3(-6.6 + i * 1.1, .15, -2.25)) @ base(F), tint=1)
    # OFF
    def tr(pts, vivo):
        b.tube([P3(x, z, -1.7) for x, z in pts], .24, 'glow2' if vivo else 'snow', sides=5, tint=1)
    tr([(-2.9, 2.3), (-3.1, 3.2), (-2.5, 4.0), (-1.7, 3.9), (-1.3, 3.1), (-1.6, 2.3), (-2.3, 2.1), (-2.9, 2.3)], 1)
    for x, v in ((-.6, 1), (1.6, 0)):
        tr([(x, 2.05), (x, 3.95), (x + 1.4, 3.95)], v)
        tr([(x + .05, 3.0), (x + 1.1, 3.0)], v)
    for x in (-3.6, 3.3):   # tirantes por detrás
        b.rod(P3(x, 3.4, 1.0), P3(x * 1.1, -.4, 4.2), .2, 'steel', 5)
    b.rod(P3(4.0, 3.9, 0), P3(6.5, 4.2, -.3), .18, 'steel', 5)   # flecha que cuelga de un cable
    pol = [(5.2, 4.4), (6.9, 3.6), (6.9, 4.0), (8.4, 2.7), (6.5, 2.2), (6.7, 2.7), (5.0, 3.5)]
    b.prism(pol[::-1], .5, 'metal_painted', mat=m @ Matrix.Translation((0, -.6, .1)), bevel=.08, tint=1)
    for i in range(4):
        b.bolts([P3(5.7 + i * .62, 3.75 - i * .36, -.95)], .24, F, 'glow2' if i == 2 else 'rubber')
    cable(b, P3(-4.0, 3.0, .6), (-7.4, -3, 5.4), .8, .14)
    cable(b, P3(-7.2, .1, -1.6), (-6.4, -9.2, 4.4), .7, .12)
    for i in range(3):
        diente(b, P3(-1.4 + i * 1.4, 4.9, 0), (0, 0, 1), .4, .3, 'brass', 5)

def pinzas(b):
    """dos pinzas de batería, la roja y la negra, mordiendo el aire"""
    r = b.rng
    for sg, s, t in ((1, 'rust', 1), (-1, 'metal_plate', 0)):
        m = Matrix.Translation((sg * 2.75, -12.2, -10.6)) @ Matrix.Rotation(radians(-sg * 7), 4, 'Y')
        for h in (1, -1):   # cada pinza: dos medias palancas cruzadas en el muelle
            X = lambda pts: [(x * h, z) for x, z in pts][::h]
            b.prism(X([(.15, .9), (1.2, .5), (1.9, -1.2), (1.8, -3.6), (.75, -5.7), (.25, -5.5), (.5, -3.4), (.45, -1.4), (.1, -.5)]), 2.3, 'steel', mat=m, bevel=.12, tint=0)
            b.prism(X([(.1, .3), (1.2, .6), (2.0, 2.6), (2.3, 4.6), (1.4, 4.8), (1.0, 2.9), (.2, 1.3)]), 2.5, s, mat=m, bevel=.16, tint=t)
            for i in range(5):   # dientes
                z = -1.7 - i * .82
                x = interp([(-5.4, .25), (-3.4, .5), (-1.4, .45)], z)
                b.box((.8, 1.9, .42), m @ Vector((h * (x - .05), 0, z)), 'brass', rot=(0, h * 24 - sg * 7, 0), bevel=0, tint=0)
            b.tube([m @ Vector((h * x, -1.4, z)) for x, z in ((1.75, -1.0), (1.95, -2.4), (1.6, -3.9))], .22, s, sides=5, tint=t)
        b.cyl(1.05, 3.0, m @ Vector((0, 0, .3)), 'metal_plate', rot=(90, 0, 0), segs=12, bevel=.1)
        b.cyl(.55, 3.4, m @ Vector((0, 0, .3)), 'brass', rot=(90, 0, 0), segs=6, bevel=0)
        b.tube([m @ Vector((cos(i * 1.05) * 1.35, sin(i * .5) * .25 - 1.75, .3 + sin(i * 1.05) * 1.35)) for i in range(7)], .16, 'steel', sides=4)   # muelle
        P_ = [m @ Vector((-.35 + .7 * (i % 2), r.uniform(-.5, .5), -1.6 - i * .62)) for i in range(7)]   # chispa entre los dientes
        b.tube(P_, [.08, .2, .13, .22, .13, .18, .05], 'glow', sides=3, tint=1)
        # mazo de cable hasta el pecho
        tubo(b, [m @ Vector((sg * 1.7, 0, 4.4)), m @ Vector((sg * 1.5, .6, 6.0)), (sg * 1.2, -9.8, -5.6), (0, -9.4, -7.6)], .5, 'rubber' if not t else 'rust', 7, tint=t)
        for a, w in ((0, 1), (90, 1)):   # el signo: + y −
            if sg > 0 or a == 0:
                b.box((1.5, .3, .42), m @ Vector((sg * 1.45, -1.32, 3.0)), 'snow', rot=(0, a - sg * 7, 0), bevel=0, tint=0)
    b.box((3.6, 1.7, 1.5), (0, -11.4, -9.6), 'metal_painted', bevel=.2, tint=1)
    b.rod((0, -11.4, -9.6), (0, -9.5, -9.2), .8, 'steel', 9)
    cadena(b, (-3.8, -12.2, -6.4), (3.8, -12.2, -6.4), 1.4, .42)

if __name__ == '__main__':
    monta(5, {'cuerpo': cuerpo, 'pieza_1': bobina, 'pieza_2': espejo(bobina), 'pieza_3': torre, 'pieza_4': espejo(torre), 'pieza_5': sombrero, 'pieza_6': pinzas}, D, -8.0, 12.4, pint=(.58, .36, .01))
