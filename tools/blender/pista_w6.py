"""Mundo 6, Ciudad en la tormenta: autopista elevada a la que le han ido colgando cosas (módulos de `src/render/arquitectura.ts`).
x hacia fuera (o a la derecha), y hacia delante, z arriba; z = 0 es la cara que se pisa. Nada sube de 0,4 m junto a la calzada.
`glow` aquí es ventana o pantalla: cada tono (tint) sale de un color, y un tercio, apagado; `glow2` es el neón del mundo."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

L = 12.0

def cable(b, p, q, cae, r=.045, n=6, slot='rubber', sides=4):
    p, q = Vector(p), Vector(q)
    b.tube([p.lerp(q, i / n) - Vector((0, 0, cae * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)], r, slot, sides=sides, angle=80, tint=.4)

def tubo_y(b, x, z, r, y0, y1, slot='steel', sides=7, bridas=()):
    b.tube([(x, y0, z), (x, y1, z)], r, slot, sides=sides, angle=70, tint=.5)
    for y in bridas: b.tube([(x, y - .07, z), (x, y + .07, z)], r * 1.28, slot, sides=sides, angle=50, tint=.8)

def pantalla(b, y0, y1, z0, z1, x, nx, nz, rng, rota=.25, fondo=True):
    """cajón de pantalla que mira hacia fuera, hecho de paños; los rotos dejan ver el hueco"""
    if fondo: b.box((.20, y1 - y0 + .16, z1 - z0 + .16), (x - .10, (y0 + y1) / 2, (z0 + z1) / 2), 'metal_plate', bevel=0, tint=.2)
    w, h = (y1 - y0) / nx, (z1 - z0) / nz
    for i in range(nx):
        for j in range(nz):
            if rng.random() < rota: continue
            b.box((.06, w * .92, h * .90), (x + .02, y0 + (i + .5) * w, z0 + (j + .5) * h), 'glow', bevel=0, tint=rng.random())

def aparato(b, p, s=1.0):
    """aire acondicionado con su rejilla redonda"""
    x, y, z = p; b.box((.7 * s, 1.1 * s, .8 * s), p, 'metal_painted', bevel=0, tint=.7)
    b.cyl(.31 * s, .08, (x + .37 * s, y - .16 * s, z), 'metal_plate', rot=(0, 90, 0), segs=8, bevel=0, tint=.1)

# --- borde: pretil bajo, valla de doble onda con tubo de neón y pantallas colgadas del canto -----------
def labio(b, k):
    rng = random.Random(31 + k)
    b.loft([[Vector((x, y, z)) for x, z in ((-.02, -.12), (.03, .10), (.17, .17), (.40, .17), (.46, .08), (.46, -1.05), (.30, -1.30), (-.02, -1.30))] for y in (0, 6, L)], 'concrete', angle=25, tint=.6)
    # valla: chapa de doble onda, por fuera del pretil
    perfil = ((.60, -.44), (.78, -.36), (.78, -.20), (.63, -.10), (.78, .0), (.78, .16), (.60, .26), (.53, .26), (.70, .13), (.70, .03), (.55, -.10), (.70, -.23), (.70, -.33), (.53, -.44))
    tramos = [(0, L)] if k != 1 else [(0, 5.0), (8.6, L)]
    for y0, y1 in tramos:
        b.loft([[Vector((x, y, z)) for x, z in perfil] for y in (y0, (y0 + y1) / 2, y1)], 'steel', angle=25, tint=.75)
    if k == 1:                                                     # el golpe: la valla doblada hacia fuera y el tubo arrancado
        for y0, d in ((5.0, 1), (8.6, -1)):
            b.loft([[Vector((x + 1.1 * t * t, y0 + d * 1.5 * t, z - .55 * t * t)) for x, z in perfil] for t in (0, .35, .7, 1)], 'steel', angle=25, tint=.4)
        cable(b, (.62, 5.0, .30), (.62, 8.6, .30), .65)
    for y in range(6):
        y = 1 + 2 * y
        if k == 1 and 5 < y < 8.6: continue
        b.box((.16, .16, 1.3), (.52, y, -.42), 'metal_plate', bevel=0, tint=.3)
    # neón: tubo sobre la valla, en tramos con sus casquillos
    for i in range(3):
        y0, y1 = i * 4 + .12, i * 4 + 3.88
        if k == 1 and i == 1: y0, y1 = 4.12, 5.0
        b.tube([(.62, y0, .32), (.62, y1, .32)], .065, 'glow2', sides=5, angle=80, tint=.7)
        for y in (y0, y1): b.box((.18, .16, .17), (.62, y, .30), 'metal_plate', bevel=0, tint=.2)
    # lo que han ido colgando del canto
    if k == 0:
        pantalla(b, .8, 5.2, -1.55, -.35, 1.02, 6, 2, rng); aparato(b, (.86, 7.2, -.95)); aparato(b, (.86, 8.7, -.95))
        tubo_y(b, .72, -1.55, .13, 5.4, 12, bridas=(6.4, 9.6)); cable(b, (.75, 9.4, -.6), (.75, 12, -.7), .35)
    elif k == 1:
        pantalla(b, .6, 2.6, -2.0, -.5, .98, 3, 3, rng, .4); tubo_y(b, .70, -.85, .16, 2.8, 12, 'rust', bridas=(4.2, 7.4, 10.6)); tubo_y(b, .66, -1.2, .09, 0, 12)
        for y, l in ((5.6, 1.3), (6.3, 2.0), (7.9, 1.6)): cable(b, (.5, y, -.4), (.95, y + .3, -.6 - l), .1, .035)
        aparato(b, (.90, 10.2, -1.35), 1.15)
    else:
        pantalla(b, 6.4, 11.4, -1.35, -.45, 1.02, 7, 1, rng, .15); pantalla(b, 3.6, 5.8, -2.3, -.5, 1.16, 2, 3, rng, .35); aparato(b, (.86, 1.6, -.95), 1.1); tubo_y(b, .70, -1.62, .11, 0, 12, 'rust', bridas=(2.8, 6.2))

def labio_a(b): labio(b, 0)
def labio_b(b): labio(b, 1)
def labio_c(b): labio(b, 2)

# --- por debajo: viga de cajón, haz de tuberías y rótulos en bandera -----------------------------------
def costilla(b, grande):
    rng = random.Random(44)
    if grande:
        b.prism([(0, -2.6), (0, -4.3), (3.4, -4.3), (8.0, -2.5), (10.2, -1.05), (10.2, -.5), (7.9, -.5), (7.4, -2.4)], 1.1, 'concrete', angle=25, tint=.55, bevel=.05)
        for x, z, r, s in ((1.2, -4.75, .42, 'steel'), (2.3, -4.62, .28, 'rust'), (3.0, -4.55, .18, 'steel'), (5.6, -3.85, .34, 'rust')):
            tubo_y(b, x, z, r, -4.2, 4.2, s, bridas=(-2.1, 2.1)); b.box((r * 2.5, .16, r * 1.4), (x, 0, z + r * .7), 'metal_plate', bevel=0, tint=.2)
        aparato(b, (7.3, 1.5, -3.2), 1.5); b.box((1.2, 1.4, 1.1), (6.9, -1.5, -3.3), 'metal_plate', bevel=0, tint=.5)
        # rótulo en bandera colgado de la ménsula: se ve de frente a lo lejos
        b.box((1.35, .34, 5.0), (9.75, -.1, -3.7), 'metal_plate', bevel=.04, tint=.2)
        for s in (-1, 1):
            y = -.1 + s * .20
            for j in range(5):
                if j == 3: continue
                b.box((.92, .06, .74), (9.75, y, -1.85 - j * .93), 'glow', bevel=0, tint=(.13, .52, .13, 0, .81)[j])
            for x in (9.12, 10.38): b.box((.09, .10, 4.9), (x, y, -3.7), 'glow2', bevel=0, tint=.5)
        for x in (9.3, 10.2): b.beam((x, -.1, -1.25), (x, -.1, -.6), .12, 'steel', tint=.5)
        cable(b, (9.7, .1, -6.2), (4.2, .3, -4.2), 1.1, .05); cable(b, (8.4, .4, -2.2), (3.4, 2.8, -4.4), .8, .04)
        b.beam((10.1, 0, -.6), (11.3, 0, .15), .2, 'steel', tint=.6); b.box((.8, .5, .16), (11.4, 0, .2), 'metal_plate', bevel=0, tint=.3); b.box((.6, .34, .06), (11.4, 0, .10), 'glow2', bevel=0, tint=.8)
    else:
        b.prism([(0, -2.6), (0, -4.0), (3.2, -4.0), (7.9, -2.2), (8.3, -.7), (7.6, -.7), (7.2, -2.0)], .7, 'concrete', angle=25, tint=.4)
        for x, z, r, s in ((1.2, -4.75, .42, 'steel'), (5.6, -3.85, .34, 'rust')): tubo_y(b, x, z, r, -4.2, 4.2, s, sides=6)

def costilla_g(b): costilla(b, True)
def costilla_p(b): costilla(b, False)

# --- extremos ---------------------------------------------------------------------------------------
def rotura(b):
    """tablero partido: hormigón mellado, la ferralla retorcida y los cables que aún dan corriente"""
    rng = random.Random(17); x = -4.0
    while x < 3.95:
        w = min(rng.uniform(.7, 1.6), 4 - x); l = rng.uniform(.05, .8); m = rng.uniform(-.1, .6); h = rng.uniform(.8, 1.5)
        b.add([(x, -.6, -.12), (x + w, -.6, -.12), (x + w, l * .4, -.12), (x + w * .5, l, -.14), (x, l * .3, -.12), (x, -.6, -h - .3), (x + w, -.6, -h - .3), (x + w, m * .5, -h), (x + w * .45, m, -h * .8), (x, m * .3, -h)],
              [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 5, 6, 1), (1, 6, 7, 2), (2, 7, 8, 3), (3, 8, 9, 4), (4, 9, 5, 0)], 'concrete', angle=20, tint=rng.uniform(.3, .9)); x += w
    b.box((8, .8, 1.3), (0, -.5, -1.9), 'concrete', bevel=0, tint=.3)
    for i in range(17):                                            # ferralla en dos capas
        x = -3.8 + i * .475 + rng.uniform(-.1, .1); z = -.36 if i % 2 else -.95; l = rng.uniform(.8, 2.3); c = rng.uniform(.2, 1.5); d = rng.uniform(-.4, .4)
        b.tube([(x, -.1, z), (x + d * .1, l * .5, z - c * .08), (x + d * .5, l * .85, z - c * .45), (x + d, l, z - c)], .042, 'rust', sides=4, angle=80, tint=rng.random())
    for x, z, l in ((-2.2, -1.7, 1.6), (2.6, -1.9, 1.1)): b.tube([(x, -.3, z), (x, l, z)], .3, 'steel', sides=8, angle=60, tint=.5)
    for x, dx, l in ((-3.1, .4, 3.4), (-.9, -.3, 2.2), (.2, .3, 4.3), (1.5, -.2, 2.9), (3.4, .2, 3.6)):
        b.tube([(x, -.2, -1.2), (x + dx * .3, .7, -1.35), (x + dx * .7, 1.0, -1.4 - l * .4), (x + dx, .9, -1.4 - l)], .055, 'rubber', sides=4, angle=80, tint=.4)
        b.box((.13, .13, .26), (x + dx, .9, -1.45 - l), 'glow2', bevel=0, tint=.8)
    b.loft([[Vector((-3.4 + 2.6 * t, .5 + .5 * sin(3 * t), -.75 - 1.5 * t + u)) for u in (0,)] + [Vector((-3.4 + 2.6 * t, .56 + .5 * sin(3 * t), -.75 - 1.5 * t + u)) for u in (.0, .34)] + [Vector((-3.4 + 2.6 * t, .5 + .5 * sin(3 * t), -.41 - 1.5 * t))] for t in (0, .3, .6, 1)], 'steel', angle=30, tint=.7)

def boca(b):
    """junta de dilatación de cara a quien viene (-y): peine de acero, neón de lado a lado y, debajo, la fila de pantallas"""
    rng = random.Random(8)
    b.box((8, .8, .30), (0, .12, -.17), 'steel', bevel=.04, tint=.9)
    for i in range(10): b.box((.42, .24, .16), (-3.6 + i * .8, -.36, -.10), 'steel', bevel=0, tint=.8)
    b.box((8, .16, .26), (0, -.24, -.33), 'glow2', bevel=0, tint=1)
    b.prism([(.5, -.45), (-.12, -.50), (-.12, -2.2), (.5, -2.9), (2.2, -2.9), (2.2, -.45)], 8, 'concrete', mat=Matrix.Rotation(radians(90), 4, 'Z'), angle=25, tint=.6)
    b.box((7.7, .2, 1.2), (0, -.2, -1.22), 'metal_plate', bevel=0, tint=.15)
    for i in range(10):
        for j in range(2):
            if rng.random() < .15: continue
            b.box((.70, .06, .50), (-3.42 + i * .76, -.33, -.94 - j * .57), 'glow', bevel=0, tint=rng.random())
    for x in (-3.98, 3.98): b.box((.30, .7, 2.6), (x * .965, -.05, -1.75), 'metal_painted', bevel=0, tint=.6)
    b.tube([(-4, -.18, -2.10), (4, -.18, -2.10)], .13, 'rust', sides=6, angle=70, tint=.5)
    for x in (-2.6, .4, 2.2): b.tube([(x, -.18, -2.1), (x, -.10, -2.6), (x + .1, .3, -3.6 - .4 * (x > 0))], .10, 'steel', sides=6, angle=70, tint=.5)

# --- obstáculo ----------------------------------------------------------------------------------------
def muro(b):
    """barricada de 6 × 5 × 4,5: contenedor cruzado, bloques de hormigón, chatarra y encima un rótulo; la franja de aviso va en su marquesina"""
    rng = random.Random(3)
    b.box((5.9, 4.3, 2.7), (0, 2.8, 1.5), 'metal_painted', bevel=.05, max_edge=3, tint=.2)
    for i in range(14): b.box((.20, .12, 2.4), (-2.73 + i * .42, .62, 1.55), 'metal_painted', bevel=0, tint=.35)       # chapa ondulada
    for x in (-1.98, 0, 1.98):                                     # new jersey
        b.prism([(-.62, 0), (.62, 0), (.50, .28), (.26, .5), (.20, 1.15), (-.20, 1.15), (-.26, .5), (-.50, .28)], 1.88, 'concrete', mat=M((x, .40, 0), (0, 0, 90 + rng.uniform(-3, 3))), angle=25, tint=rng.random())
    for x in (-2.7, 2.7):
        b.box((.42, .5, 4.5), (x, .25, 2.25), 'steel', bevel=.04, tint=.5)
        for z in (1.0, 2.0): b.box((.10, .12, .7), (x, -.04, z + .1), 'glow2', bevel=0, tint=.6)
    # marquesina en arco rebajado: apoyo de la franja
    P = lambda a, r, y: Vector((sin(a) * r, y, -3.62 + cos(a) * r))
    b.loft([[P(a, 8.10, 1.6), P(a, 8.10, -.27), P(a, 6.60, -.27), P(a, 6.60, .2), P(a, 6.60, 1.6)] for a in (radians(-21.5 + 43 * i / 10) for i in range(11))], 'metal_plate', angle=35, tint=.4)
    # rótulo
    b.box((4.3, .3, 1.25), (.1, .12, 2.02), 'metal_plate', bevel=.03, tint=.1)
    for (x0, z0), (x1, z1) in (((-2.02, 1.46), (2.22, 1.46)), ((-2.02, 2.58), (2.22, 2.58)), ((-2.02, 1.46), (-2.02, 2.58)), ((2.22, 1.46), (2.22, 2.58))):
        b.tube([(x0, -.07, z0), (x1, -.07, z1)], .055, 'glow2', sides=5, angle=80, tint=.8)
    for i in range(5):
        b.box((.60, .06, .78), (-1.50 + i * .80, -.06, 2.02), 'glow', bevel=0, tint=(.13, .13, .52, .13, .81)[i])
    for x, y, z, r in ((-2.0, -.05, .32, 80), (2.15, -.02, .34, 74)):   # neumáticos
        b.tube(b.arc((x, y, z), .27, 0, 360, 9)[:-1], .12, 'rubber', sides=5, closed=True, angle=80, tint=.3)
    for p, q in (((-2.4, -.1, .1), (-.7, .1, 1.7)), ((2.6, -.12, .2), (.9, .1, 1.5)), ((-1.0, -.14, .1), (.6, .0, 1.35))): b.beam(p, q, .13, 'rust', tint=.5)
    aparato(b, (1.6, 2.4, 3.3), 1.3); b.box((2.0, 1.8, 1.1), (-1.3, 3.2, 3.4), 'rust', bevel=.05, tint=.5); tubo_y(b, .4, 3.05, .2, .7, 4.8, 'steel')

# --- túnel: metro con aros de luz -----------------------------------------------------------------------
def pared_t(b):
    rng = random.Random(5)
    b.box((.5, 5, 5.7), (.85, 2.5, 2.85), 'concrete', bevel=0, max_edge=2.4, tint=.5)
    b.box((.42, 5, .55), (.42, 2.5, .28), 'concrete', bevel=.05, tint=.8)                 # andén de servicio
    aro = [(.40, .0), (.28, 1.4), (.24, 2.9), (.10, 3.9), (-.25, 4.65), (-.95, 5.05)]
    def tira(sec, slot, tint):
        P = [Vector((x, 0, z)) for x, z in aro]; fil = []
        for i, p in enumerate(P):
            t = (P[min(5, i + 1)] - P[max(0, i - 1)]).normalized(); s = Vector((-t.z, 0, t.x)); fil.append([p + Vector((0, .5 + u, 0)) + s * w for u, w in sec])
        b.loft(fil, slot, angle=30, tint=tint)
    tira([(-.42, -.5), (-.42, .06), (-.20, .12), (-.16, .02), (.16, .02), (.20, .12), (.42, .06), (.42, -.5)], 'metal_plate', .4)
    tira([(-.13, .0), (-.13, .07), (.13, .07), (.13, .0)], 'glow2', .3)
    for i, z in enumerate((3.55, 3.85, 4.12)): b.tube([(.44, 0, z), (.44, 5, z)], (.07, .10, .07)[i], ('rubber', 'steel', 'rust')[i], sides=5, angle=70, tint=.5)
    b.box((.16, 3.0, 1.7), (.56, 2.85, 2.15), 'metal_plate', bevel=.03, tint=.2)          # anuncio del andén
    for i in range(3): b.box((.06, .90, 1.48), (.46, 1.90 + i * .95, 2.15), 'glow', bevel=0, tint=(.52, .13, .33)[i])
    b.box((.10, 3.6, .10), (.20, 2.9, .50), 'steel', bevel=0, tint=.7)

def techo_t(b):
    b.box((6, 5, .5), (0, 2.5, .55), 'concrete', bevel=0, max_edge=2.4, tint=.45)
    b.box((6, .84, .30), (0, .5, .30), 'metal_plate', bevel=0, tint=.4); b.box((6, .26, .08), (0, .5, .13), 'glow2', bevel=0, tint=.3)
    for x, r, s in ((-1.6, .16, 'steel'), (-1.2, .10, 'rust'), (1.5, .20, 'steel')): tubo_y(b, x, .18, r, 0, 5, s, 6)
    b.box((.9, 3.4, .12), (0, 2.9, .28), 'grate' if 'grate' in SLOTS else 'metal_plate', bevel=0, tint=.3)
    # por fuera: aparatos, antena y tubo
    b.prism([(-4.2, .3), (-4.0, .9), (-2.6, 1.35), (2.6, 1.35), (4.0, .9), (4.2, .3)], 5, 'concrete', mat=M((0, 2.5, 0)), angle=25, tint=.6)
    aparato(b, (-1.8, 1.6, 1.8), 1.2); aparato(b, (-1.8, 3.4, 1.8), 1.2); b.box((1.6, 2.2, .9), (1.5, 2.6, 1.8), 'metal_painted', bevel=.04, tint=.4); tubo_y(b, 3.1, 1.5, .24, 0, 5, 'rust', 7)
    b.tube([(.2, 4.2, 1.3), (.2, 4.2, 4.0)], [.07, .03], 'steel', sides=4, angle=80, tint=.5); b.box((.14, .14, .2), (.2, 4.2, 4.05), 'glow2', bevel=0, tint=.8)

NO = (None, None, None)
def P_(fn, budget, **k): return dict(fn=fn, size=NO, budget=budget, ao_dist=k.pop('ao', 1.2), **k)
PIECES = {
    'ciu_labio_a': P_(labio_a, 900, ao=.8, view=(1, -.8, .3)), 'ciu_labio_b': P_(labio_b, 900, ao=.8, view=(1, -.8, .3)), 'ciu_labio_c': P_(labio_c, 900, ao=.8, view=(1, -.8, .3)),
    'ciu_costilla_g': P_(costilla_g, 1000, view=(.3, -1, -.35)), 'ciu_costilla_p': P_(costilla_p, 160, view=(.3, -1, -.35)),
    'ciu_rotura': P_(rotura, 1100, view=(.4, 1, .3)), 'ciu_boca': P_(boca, 700, view=(.3, -1, -.1)), 'ciu_muro': P_(muro, 1800, view=(.4, -1, .3)),
    'ciu_pared': P_(pared_t, 600, view=(-1, -.5, .3)), 'ciu_techo': P_(techo_t, 700, view=(.4, -1, .4)),
}
if __name__ == '__main__':
    run_group('pista_w6', PIECES)
