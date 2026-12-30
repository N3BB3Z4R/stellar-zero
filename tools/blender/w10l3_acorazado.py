"""w10l3, El Acorazado visto desde encima: bordas, torretas, tubos, castillo, chimeneas y el gran cañón. El mismo barco que `cv_acz_*` (chapa azul de noche, castillo gris, portillos naranja, ruedas con buje naranja).
x a la derecha, y hacia delante, z arriba; z = 0 es la altura de la pista."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from math import radians
from kit import *

def caja(b, s, c, slot='metal_painted', tint=.45, bevel=0, **k): b.box(s, c, slot, bevel=bevel, tint=tint, **k)

def borda(b, v):
    """34 m de costado derecho: del foso (x = 21) al canto de fuera (x = 62). La cubierta queda 3 m por debajo de la pista"""
    l = 34; rng = random.Random(7 + v)
    b.loft([[Vector((x, y, z)) for x, z in ((21, -3), (58, -3), (63, -9), (61, -30), (54, -52), (21, -52))] for y in (0, l)], 'metal_plate', angle=20, tint=.42)
    caja(b, (1.4, l, 1.5), (21.4, l / 2, -2.5), 'metal_painted', .6)  # brocal del foso
    for i in range(6): caja(b, (.3, 2.6, .25), (20.6, 2.6 + i * 5.7, -2.3), 'glow2', .5)
    for y in (3, 20): # cuadernas y planchas dentro del foso, con luces de obra
        caja(b, (1.8, 2.2, 46), (20.6, y, -27), 'metal_painted', .35)
        caja(b, (.5, 1.2, 2.4), (19.6, y + 6, -14 - v * 9), 'glow2', .5)
        b.rod((20, y + 9, -4), (20, y + 9, -50), .7, 'rust', segs=6)
    caja(b, (1, l, 1.2), (20.2, l / 2, -22), 'rust', .4)
    # regala: candeleros y cable, bajos
    for i in range(9): b.rod((57, 1 + i * 4, -3), (57, 1 + i * 4, .2), .14, 'steel', segs=5)
    for z in (-.9, .1): b.rod((57, 0, z), (57, l, z), .09, 'steel', segs=5)
    # cinturón y portillos por fuera
    for y in (0, 17): caja(b, (2.4, 15.6, 11), (62.2, y + 8.4, -18), 'metal_painted', .42, .3)
    for i in range(7):
        if rng.random() < .7: caja(b, (.8, 1.8, 1.3), (62.4, 2 + i * 4.7, -10.6), 'glow2', .5)
    b.cyl(9, 8, (52, 17, -58), 'rubber', rot=(0, 90, 0), segs=18, bevel=.7); b.cyl(4.6, 9.4, (52, 17, -58), 'glow2' if v else 'metal_painted', rot=(0, 90, 0), segs=10)
    # trastos de cubierta: lo que dice cuánto mide
    for i in range(4):
        x, y = rng.uniform(27, 34), 4 + i * 8 + rng.uniform(-1, 1); k = rng.choice((0, 1, 2))
        if k == 0: b.lathe([(1.5, 0), (1.5, 1), (.9, 1.4), (.9, 2.6), (1.7, 3.2), (1.7, 3.8), (0, 4)], 'metal_painted', segs=10, mat=M((x, y, -3)), angle=30, tint=.5)
        elif k == 1: caja(b, (3.4, 4.6, 2.6), (x, y, -1.7), 'metal_painted', .5, .15); caja(b, (.2, 1.2, .5), (x - 1.75, y, -1.2), 'glow2')
        else:
            for d in (-.7, .7): b.lathe([(.7, 0), (.7, 1.8), (1, 2), (1, 2.4), (0, 2.4)], 'steel', segs=8, mat=M((x + d, y, -3)), angle=30)
    if v == 0:  # batería antiaérea que apunta fuera
        b.lathe([(6, 0), (6, 3), (4.6, 5.4), (0, 6)], 'metal_painted', segs=14, mat=M((44, 17, -3)), angle=30, tint=.5)
        for d in (-1.4, 1.4): b.rod((46, 17 + d, 1), (60, 17 + d, 9), .5, 'steel', segs=8, r2=.35); b.rod((58.4, 17 + d, 8.2), (60, 17 + d, 9), .7, 'metal_plate', segs=8)
    else:  # caseta con portillos y respiradero
        caja(b, (13, 20, 7), (44, 16, .4), 'metal_painted', .5, .4); caja(b, (15, 22, .8), (44, 16, 4.2), 'metal_plate', .3)
        for i in range(4): caja(b, (.3, 2, 1.3), (37.4, 9 + i * 4.6, 1.4), 'glow2')
        b.lathe([(1.4, 0), (1.4, 6), (2.6, 8), (2.8, 9.6), (2, 9.6)], 'metal_painted', segs=10, mat=M((46, 10, 4)), angle=40)
        b.rod((42, 22, 4), (42, 22, 22), .3, 'steel', segs=6, r2=.1); caja(b, (.7, .7, .7), (42, 22, 22), 'glow2')

def torreta(b):
    """casa de la torreta, sin tubos; gira sobre z. Mira a +y"""
    b.lathe([(15, -6), (15, 0), (13.4, 1)], 'metal_plate', segs=24, angle=30, tint=.4)
    b.prism([(-14, -15), (14, -15), (17, -4), (11, 15), (-11, 15), (-17, -4)], 9, 'metal_painted', mat=M((0, 0, 9), (-90, 0, 0)), bevel=.7, tint=.5)
    b.prism([(-9, -11), (9, -11), (10, -2), (6, 7), (-6, 7), (-10, -2)], 2.4, 'metal_plate', mat=M((0, 0, 11), (-90, 0, 0)), bevel=.4, tint=.4)
    for d in (-1, 1): caja(b, (5, 2, 1.6), (d * 14.6, -3, 7), 'metal_plate', .4, .2); caja(b, (.5, 1.4, .9), (d * 17.2, -3, 7), 'glow')
    for x in (-7, 0, 7): caja(b, (4, 3, 4.4), (x, 14, 4.4), 'metal_plate', .3, .3)
    b.rod((5, -8, 11), (5, -10, 24), .25, 'steel', segs=6); caja(b, (.6, .6, .6), (5, -10, 24), 'glow2')

def tubo(b):
    """tubo de 50 m, de la culata (y = 0) a la boca (y = 50); 0,85 de radio delante"""
    b.lathe([(1.7, 0), (1.7, 9), (1.25, 11), (1.15, 26), (.85, 27), (.85, 45), (1.1, 45.6), (1.1, 49.6), (.95, 50), (.62, 50), (.62, 46), (0, 46)], 'metal_painted', segs=16, mat=M((0, 0, 0), (-90, 0, 0)), angle=30, tint=.55)
    for y in (12, 20, 28, 34, 40): b.lathe([(1.32, 0), (1.32, .8)], 'glow2', segs=16, mat=M((0, y, 0), (-90, 0, 0)))

def media(r, zc, y, plano): return [Vector((cos(a) * r, y, min(plano, zc + sin(a) * r))) for a in [pi / 2 - i * 2 * pi / 28 for i in range(28)]]

def puente(b):
    """tubo tendido de 88 m por el que se corre: 8 m de ancho arriba"""
    P = [(0, 3.2), (14, 3.2), (15, 4.4), (22, 4.4), (23, 3.9), (60, 3.7), (61, 4.3), (70, 4.3), (71, 3.7), (80, 3.7), (81, 4.8), (88, 4.8)]
    b.loft([media(r, -4.1, y, -.12) for y, r in P], 'metal_plate', angle=30, tint=.55)
    for y in range(2, 88, 6): caja(b, (.3, 3.4, .2), (-3.7, y, 0), 'glow2'); caja(b, (.3, 3.4, .2), (3.7, y, 0), 'glow2')
    caja(b, (7, 88, .16), (0, 44, -.08), 'metal_painted', .55)
    b.cyl(2.4, 1, (0, 88.2, -4.2), 'glow2', rot=(90, 0, 0), segs=16)

R, ZC = 13, -13.7
def cierre(b):
    """cierre del gran cañón, 120 m hasta y = 0: bloque, recuperadores y engranajes"""
    b.loft([media(r, ZC, y, -.7) for y, r in ((-120, 11), (-116, 19), (-96, 19), (-95, 16), (-70, 16), (-69, 21), (-20, 21), (-14, 17), (0, 15))], 'metal_plate', angle=30, tint=.5)
    for d in (-1, 1):
        b.lathe([(4.4, 0), (4.4, 60), (3, 62), (3, 118)], 'steel', segs=14, mat=M((d * 20, -110, -11), (-90, 0, 0)), angle=30)
        b.lathe([(16, 0), (16, 5), (13, 6), (5, 6), (5, 9), (0, 9)], 'metal_painted', segs=26, mat=M((d * 22, -46, -16), (0, d * 90, 0)), angle=30, tint=.5)
        for k in range(16): a = k * pi / 8; caja(b, (5, 2.6, 2.6), (d * 24.5, -46 + cos(a) * 17, -16 + sin(a) * 17), 'metal_painted', .45)
        for y in range(-112, 0, 8): caja(b, (.5, 4, .5), (d * 14.5, y, -1.4), 'glow2')
    caja(b, (46, 26, 22), (0, -46, -40), 'metal_plate', .35, 1)

RT, ZT = 16, -13.2   # el tubo por el que se corre: arriba, un plano de 18 m a la altura de la pista
def tramo(b):
    """40 m del tubo del gran cañón, con su camino pulido encima, el aro de refuerzo y las luces del borde"""
    b.loft([media(r, ZT, y, 0) for y, r in ((0, RT), (27, RT), (28, RT + .9), (37, RT + .9), (38, RT), (40, RT))], 'metal_plate', angle=30, tint=.5)
    caja(b, (13, 40, .12), (0, 20, .02), 'metal_painted', .35)
    for y in range(0, 40, 10):
        caja(b, (18, .5, .14), (0, y + 5, .02), 'rust', .3)
        for d in (-1, 1): caja(b, (.5, 6, .3), (d * 8.7, y + 4, .06), 'glow2')
    for d in (-1, 1):
        caja(b, (.35, 40, .14), (d * 6.5, 20, .03), 'steel', .6)
        for a in (20, -8, -35):
            x, z = cos(radians(a)) * RT, ZT + sin(radians(a)) * RT
            b.rod((d * x, 0, z), (d * x, 40, z), .7, 'steel', segs=6)
        for y in (6, 20): caja(b, (2.2, 1.6, 6), (d * 15.4, y, -9), 'rust', .4)

def boca(b):
    """la boca: 90 m con el freno, el ánima encendida por dentro"""
    b.loft([media(r, ZT, y, -.3) for y, r in ((0, RT), (4, RT), (6, RT + 2.4), (22, RT + 2.4), (24, RT), (50, RT), (54, RT + 5), (88, RT + 6), (90, RT + 4), (90, 12), (60, 11))], 'metal_plate', angle=30, tint=.5, cap=False)
    b.cyl(11.4, .6, (0, 64, ZT), 'glow2', rot=(90, 0, 0), segs=24)
    for y in (60, 70, 80):
        for d in (-1, 1): caja(b, (3, 5, 11), (d * (RT + 4.6), y, ZT), 'glow2')
    for d in (-1, 1): caja(b, (.5, 86, .5), (d * 9.6, 44, -.3), 'glow2')

def castillo(b):
    """el castillo entero, a caballo de la pista: hueco de 46 x 34 m. 70 m de largo; la cima, a 190"""
    for d in (-1, 1):
        caja(b, (26, 70, 90), (d * 36, 35, -8), 'metal_plate', .42, .8)
        for y in range(3, 70, 8): caja(b, (1.6, 2, 84), (d * 22.6, y, -8), 'metal_painted', .4)
        for z in (6, 14, 22, 30):
            for k in range(8):
                if (k * 5 + z) % 3: caja(b, (.6, 3, 1.5), (d * 22.8, 7 + k * 8, z), 'glow2')
                if (k * 7 + z) % 4: caja(b, (2.4, .6, 1.5), (d * (27 + k * 2.6), -.4, z), 'glow2')
        for z in (12, 27): caja(b, (30, 76, 1.4), (d * 36, 35, z), 'metal_plate', .3)
        b.lathe([(6, 0), (6, 4), (4.6, 7), (0, 8)], 'metal_painted', segs=12, mat=M((d * 44, 6, 38)), angle=30)
        for k in (-1.6, 1.6): b.rod((d * 44 + k, 2, 42), (d * 44 + k, -22, 48), .8, 'steel', segs=8)
    z = 34
    for i, (w, l, h) in enumerate(((104, 74, 17), (76, 60, 18), (58, 48, 19), (42, 36, 21), (28, 26, 16))):
        caja(b, (w, l, h), (0, 36 + i * 2, z + h / 2), 'metal_painted' if i % 2 else 'metal_plate', .5, .8, taper=(.95, .93))
        caja(b, (w + 7, l + 7, 1.6), (0, 36 + i * 2, z + h), 'metal_plate', .3)
        n = int(w / 6)
        for k in range(n):
            for f in (.35, .7):
                if (k * 7 + i * 3 + int(f * 10)) % 5 < 4: caja(b, (3, .8, 1.8), (-w / 2 + 4 + k * (w - 8) / max(1, n - 1), 36 + i * 2 - l / 2 + .9 * f * 1.6 - .3, z + h * f), 'glow2')
        for d in (-1, 1): b.cyl(3, 4, (d * (w / 2 + 1), 38 + i * 2 - l / 2, z + h + 2.4), 'metal_painted', segs=10); b.rod((d * (w / 2 + 1), 36 + i * 2 - l / 2, z + h + 3), (d * (w / 2 + 1), 22 + i * 2 - l / 2, z + h + 7), .6, 'steel', segs=6)
        z += h
    caja(b, (30, 5, 5), (0, 27, z - 8), 'glow'); caja(b, (34, 9, 1.4), (0, 27, z - 4.6), 'metal_plate', .3)
    b.rod((0, 46, z), (0, 52, z + 60), 1.7, 'metal_plate', segs=8, r2=.6)
    for k, w in ((12, 34), (26, 24), (40, 16)): caja(b, (w, 1.4, 1.4), (0, 47 + k * .1, z + k), 'metal_plate')
    caja(b, (2.4, 2.4, 2.4), (0, 52, z + 61), 'glow2'); caja(b, (30, 3, 9), (0, 42, z + 9), 'metal_plate', .4, .3, rot=(0, 0, 20))

def cuaderna(b):
    """marco por dentro del castillo: costillas, viga y lámparas"""
    for d in (-1, 1):
        caja(b, (2.6, 3.4, 68), (d * 23, 0, -6), 'metal_painted', .45); b.beam((d * 23, 0, 24), (d * 12, 0, 33), 2.2, 'metal_plate')
        caja(b, (.8, 1.6, 7), (d * 21, 0, 9), 'glow2'); b.rod((d * 21.4, -2, -40), (d * 21.4, -2, 30), .8, 'rust', segs=6)
    caja(b, (30, 3, 3), (0, 0, 34), 'metal_plate', .4); caja(b, (9, 1.4, .6), (0, 0, 31.4), 'glow2')

def chimenea(b):
    """chimenea inclinada hacia atrás, 100 m, con collar claro y brasa dentro"""
    r = lambda z, k, o: [Vector((cos(a) * 12 * k, sin(a) * 10 * k + o, z)) for a in [i * pi / 9 for i in range(18)]]
    b.loft([r(-6, 1.35, 0), r(12, 1.05, -2), r(80, .95, -16), r(80, 1.16, -16), r(97, 1.16, -20), r(97, .9, -20), r(74, .75, -15)], 'metal_painted', cap=False, angle=30, tint=.55)
    b.loft([r(88, .9, -18), r(89, .05, -18)], 'glow2', cap=True)
    for z in (20, 40, 60): b.loft([r(z, 1.07, -2 - (z - 12) * .206), r(z + 1.6, 1.07, -2.3 - (z - 12) * .206)], 'metal_plate', angle=30, tint=.3)
    for d in (-1, 1): b.rod((d * 13, -2, -3), (d * 11.6, -17, 82), .5, 'steel', segs=6)
    for z in range(16, 78, 10): caja(b, (1, 1, 1.6), (12.6, -2 - (z - 12) * .206, z), 'glow2')

NO = (None, None, None)
def P(fn, budget, **k): return dict(fn=fn, size=NO, budget=budget, ao_dist=k.pop('ao', 6), **k)
PIECES = {
    'aco_borda_a': P(lambda b: borda(b, 0), 2600, view=(-1, -.8, .6)), 'aco_borda_b': P(lambda b: borda(b, 1), 2600, view=(-1, -.8, .6)),
    'aco_torreta': P(torreta, 1800, view=(.6, 1, .5)), 'aco_tubo': P(tubo, 900, view=(1, .4, .3)), 'aco_puente': P(puente, 1800, view=(1, .6, .6)),
    'aco_cierre': P(cierre, 3600, ao=10, view=(1, -.8, .7)), 'aco_tramo': P(tramo, 900, view=(1, -.4, .5)), 'aco_boca': P(boca, 1600, ao=10, view=(.8, 1, .4)),
    'aco_castillo': P(castillo, 7000, ao=12, view=(.5, -1, .3)), 'aco_cuaderna': P(cuaderna, 1400, view=(.4, -1, .2)), 'aco_chimenea': P(chimenea, 1400, ao=10, view=(1, -.5, .2)),
}
if __name__ == '__main__':
    run_group('w10l3', PIECES)
