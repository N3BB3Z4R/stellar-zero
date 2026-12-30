"""Mundo 7, Horizonte: nadie sabe quién lo hizo. Piedra negra tallada en piezas que encajan sin tocarse, con la luz en las juntas y agujas hacia abajo (módulos de `src/render/arquitectura.ts`).
x hacia fuera (o a la derecha), y hacia delante, z arriba; z = 0 es la cara que se pisa. Nada sube de 0,4 m junto a la calzada."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

L = 12.0

def aguja(b, p, q, r, slot='basalt', cuello=.16, lados=4, giro=45, plano=1.0, tint=.3):
    """cristal de dos puntas de `p` a `q`: hombro cerca de `p` y remate larguísimo; `plano` lo aplasta"""
    p, q = Vector(p), Vector(q); d = q - p; R = d.to_track_quat('Z', 'Y').to_matrix(); l = d.length; g = radians(giro)
    aro = lambda t, k: [p + R @ Vector((cos(g + 2 * pi * i / lados) * r * k, sin(g + 2 * pi * i / lados) * r * k * plano, l * t)) for i in range(lados)]
    b.loft([aro(0, .55), aro(cuello, 1), aro(cuello + .12, .94), aro(1, .03)], slot, angle=18, tint=tint)

def losa(b, x0, x1, y0, y1, z0, z1, slot='basalt', ch=.05, tint=.3, sesgo=0.0):
    """bloque de canto vivo con el chaflán pulido; `sesgo` inclina sus testas a lo largo"""
    s = sesgo; v = [(x0, y0, z0), (x1, y0 + s, z0), (x1, y1 + s, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0 + s, z1), (x1, y1 + s, z1), (x0, y1, z1)]
    b.add(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], slot, bevel=ch, angle=20, tint=tint)

# --- borde: sillares que no se tocan, la veta entre ellos y una hilera de hojas flotando por fuera -----------
def labio(b, k):
    rng = random.Random(70 + k)
    b.box((.10, L, .60), (.13, L / 2, -.17), 'glow2', bevel=0, tint=.7)                       # veta: asoma por arriba, de punta a punta, y por cada junta
    cortes = ([0, 2.6, 4.2, 7.4, 9.4, 12], [0, 1.5, 4.8, 6.6, 10.2, 12])[k]
    for i in range(5):
        y0, y1 = cortes[i] + .07, cortes[i + 1] - .07; h = (.34, .25, .37, .28, .33)[(i + k) % 5]; w = (.95, .74, 1.05, .80, .90)[(i + 2 * k) % 5]; s = (.18, -.14, .10, -.2, .15)[i]
        b.loft([[Vector((x, y + (s if x > .5 else 0), z)) for x, z in ((.20, -.10), (.22, h - .06), (.30, h), (w * .72, h * .8), (w, -.12), (w * .86, -.62), (.45, -1.05), (.20, -.85))] for y in (y0, y1)], 'basalt', angle=18, tint=rng.uniform(.1, .9))
    losa(b, -.02, .07, 0, L, -.55, .06, 'steel', 0, .5)
    for i in range(4):                                                                     # hojas: largas, afiladas, cada una con su aire
        y = 1.5 + i * 3 + rng.uniform(-.2, .2); l = (2.5, 1.7, 2.2, 1.4)[(i + k) % 4]; z = -.35 - .25 * ((i + k) % 2)
        b.loft([[Vector((x, y + t * l / 2 * m, zz)) for x, zz, m in ((1.28, z + .28, .55), (1.52, z + .10, .9), (1.44, z - .55, 1.0), (1.24, z - .75, .6), (1.20, z - .2, .7))] for t in (-1, 1)], 'steel' if (i + k) % 4 == 0 else 'basalt', angle=18, tint=rng.uniform(.2, .9))

def labio_a(b): labio(b, 0)
def labio_b(b): labio(b, 1)

# --- agujas ----------------------------------------------------------------------------------------------
def costilla(b, grande):
    if grande:
        for x, r, z, l, g in ((1.9, 1.25, -4.0, 9.5, 45), (5.3, .95, -3.8, 6.2, 30), (7.9, .62, -2.6, 4.0, 45)):
            aguja(b, (x, 0, z), (x * .96, 0, z - l), r, giro=g, tint=.2 + .1 * x % .7)
            b.lathe([(r * .60, -.05), (r * .60, .05)], 'glow2', 4, mat=M((x, 0, z + .16), (0, 0, g)), bevel=0, tint=.4)      # la luz queda en la junta, entre la losa y la aguja
            aro = [(r * 1.5, 0), (r * 1.32, .10), (r * 1.2, -.02), (r * 1.34, -.14)]
            if x < 6: b.lathe(aro, 'steel', 4, mat=M((x, 0, z - l * .30), (0, 0, g)), closed=True, angle=18, tint=.6)       # argolla que la rodea sin tocarla
        # la que asoma: hoja en voladizo, suelta del borde
        b.loft([[Vector((x, u * w, z + v * h)) for u, v in ((-1, 0), (0, .55), (1, 0), (0, -1))] for x, z, w, h in ((8.9, -.95, .10, .10), (9.5, -.80, .62, .52), (10.6, -.42, .42, .34), (12.3, .26, .03, .03))], 'basalt', angle=18, tint=.7)
        b.loft([[Vector((x, u * .06, z + v * .05)) for u, v in ((-1, 0), (0, 1), (1, 0), (0, -1))] for x, z in ((9.45, -.47), (10.6, -.20), (11.9, .20))], 'glow2', angle=40, tint=.6)
    else:
        aguja(b, (3.6, 0, -3.9), (3.4, 0, -8.2), .72, giro=45, tint=.4); aguja(b, (7.2, 0, -2.9), (7.1, 0, -5.4), .46, giro=30, tint=.6)
        b.lathe([(.42, -.05), (.42, .05)], 'glow2', 4, mat=M((3.6, 0, -3.72), (0, 0, 45)), bevel=0, tint=.3)

def costilla_g(b): costilla(b, True)
def costilla_p(b): costilla(b, False)

# --- extremos ----------------------------------------------------------------------------------------------
def rotura(b):
    """la losa no se rompe: se separa. Astillas cada vez más pequeñas y más hondas, con la veta viva en el corte"""
    rng = random.Random(23); x = -4.0
    b.box((8, .10, .55), (0, -.02, -.50), 'glow2', bevel=0, tint=.5)
    while x < 3.95:
        w = min(rng.uniform(.8, 1.7), 4 - x); u0, u1 = x + .05, x + w - .05; l = rng.uniform(.25, 1.0); k = rng.uniform(.2, .8); h = rng.uniform(.7, 1.7)
        b.add([(u0, -.5, -.13), (u1, -.5, -.13), (u1, .10, -.13), (lerp(u0, u1, k), l, -.15), (u0, .10, -.13), (u0, -.5, -h), (u1, -.5, -h), (u1, -.05, -h), (lerp(u0, u1, k), l * .5, -h * .8), (u0, -.05, -h)],
              [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 5, 6, 1), (1, 6, 7, 2), (2, 7, 8, 3), (3, 8, 9, 4), (4, 9, 5, 0)], 'basalt', bevel=.03, angle=18, tint=rng.random()); x += w
    for fila, n in ((1, 6), (2, 5), (3, 3)):
        for i in range(n):
            x = -3.6 + 7.2 * (i + rng.uniform(.2, .8)) / n; y = .55 + fila * .95 + rng.uniform(-.25, .25); z = -.55 - fila * .55 + rng.uniform(-.2, .2); r = (.52, .36, .24)[fila - 1] * rng.uniform(.8, 1.2)
            aguja(b, (x, y - r * .6, z + r * .9), (x + rng.uniform(-.4, .4), y + r * rng.uniform(.4, 1.6), z - r * rng.uniform(2.2, 4.2)), r, 'steel' if rng.random() < .25 else 'basalt', giro=rng.uniform(0, 90), plano=.55, tint=rng.random())
    for x, z, l in ((-2.8, -2.3, 3.4), (.3, -2.5, 5.0), (2.7, -2.2, 3.0)): aguja(b, (x, -.2, z), (x, .1, z - l), .42, tint=.4)

def boca(b):
    """frente de órgano de cara a quien viene (-y): filo pulido, veta de lado a lado y prismas colgados cada uno a su altura"""
    for x0, x1 in ((-4, -1.45), (-1.38, 1.9), (1.97, 4)): losa(b, x0 + .02, x1 - .02, -.42, .5, -.34, -.02, 'steel', .05, .9)
    b.box((8, .5, .24), (0, .02, -.47), 'glow2', bevel=0, tint=1)
    n = 9
    for i in range(n):
        x = -4 + 8 * (i + .5) / n; w = 8 / n - .12; l = (1.9, 2.8, 2.2, 3.5, 4.3, 3.2, 2.4, 3.0, 1.8)[i]; y = -.30 + .16 * (i % 2)
        b.loft([[Vector((x + u * w / 2 * k, yy + v, z)) for u, v in ((-1, .5), (-1, 0), (0, -.24 * k), (1, 0), (1, .5))] for z, yy, k in ((-.64, y, 1), (-.64 - l * .6, y + .12, 1), (-.64 - l, y + .6, .12))], 'basalt', angle=18, tint=.15 + .7 * ((i * 4) % 9) / 9)
    b.box((7.6, .06, 1.5), (0, .22, -1.35), 'glow2', bevel=0, tint=.0)

# --- obstáculo -----------------------------------------------------------------------------------------------
def muro(b):
    """monolito de 6 × 5 × 4,5 partido en diagonal: la grieta arde y el dintel flota encima con la franja de aviso, y nada pasa de lo que se choca"""
    def trozo(poly, y0, y1, tint, dx=0, dz=0):
        b.prism([(x + dx, z + dz) for x, z in poly], y1 - y0, 'basalt', mat=M((0, (y0 + y1) / 2, 0)), bevel=.09, angle=18, tint=tint)
    trozo([(-2.95, .0), (-.55, .0), (.15, 1.25), (-.35, 1.65), (.75, 2.86), (-2.95, 2.86)], -.20, 4.7, .3)
    trozo([(2.95, .10), (-.15, .10), (.52, 1.28), (.02, 1.68), (1.12, 2.80), (2.95, 2.80)], .12, 4.95, .65)
    b.box((2.6, .2, 2.7), (.25, .75, 1.42), 'glow2', bevel=0, tint=.6)
    P = lambda a, r, y: Vector((sin(a) * r, y, -7.15 + cos(a) * r))
    for a0, a1, t in ((-14.8, -4.2, .5), (-3.9, 6.6, .2), (6.9, 14.8, .8)):                    # dintel en tres dovelas
        b.loft([[P(radians(a), r, y) for r, y in ((11.62, 4.6), (11.62, -.27), (10.10, -.27), (10.10, 4.6))] for a in (a0, (a0 + a1) / 2, a1)], 'basalt', angle=18, tint=t)
    b.box((5.7, 4.2, .07), (0, 2.6, 2.88), 'glow2', bevel=0, tint=.2)
    for x, z0, z1 in ((-1.75, .35, 2.5), (2.15, .4, 2.45)):                                    # surcos tallados
        for d in (0, .28, .56): b.box((.07, .10, z1 - z0 - d * .9), (x + d, -.20 if x < 0 else .12, (z0 + z1) / 2 + d * .2), 'steel', bevel=0, tint=.8)
    for sg in (-1, 1): aguja(b, (sg * 2.7, -.05, 1.6), (sg * 2.72, -.05, .1), .16, 'steel', tint=.7)

# --- túnel: aros girados unos respecto a otros -------------------------------------------------------------------
def pared_t(b):
    b.box((.4, 5, 5.7), (.98, 2.5, 2.85), 'basalt', bevel=0, max_edge=2.6, tint=.2)
    b.box((.08, 5, .10), (.72, 2.5, 1.7), 'glow2', bevel=0, tint=.5); b.box((.08, 5, .10), (.72, 2.5, 3.9), 'glow2', bevel=0, tint=.2)
    for z0, z1, d in ((.0, 1.58, 0), (1.82, 3.78, .7), (4.02, 5.7, -.4)):
        for y in (0, 2.5): losa(b, .42 + .1 * (y > 0), .76, y + .06, y + 2.44, z0, z1, 'basalt', .05, .3 + .1 * z0 + .1 * y, d * .15)
    for y, g, s in ((1.0, .75, 'steel'), (3.4, -.75, 'basalt')):                                # dos aros por módulo, inclinados al revés
        b.loft([[Vector((x + u, y + g * (z - 2.6) / 2.6 + v, z)) for u, v in ((0, -.30), (.34, -.34), (.34, .34), (0, .30), (-.14, 0))] for x, z in ((.30, -.05), (.12, 1.6), (.08, 3.2), (-.12, 4.3), (-.62, 5.0))], s, angle=18, tint=.6)

def techo_t(b):
    for x0, x1 in ((-3, -1.06), (-.98, .98), (1.06, 3)): losa(b, x0, x1, .04, 4.96, .32, .85, 'basalt', .05, .4 + .1 * x0)
    b.box((6, 5, .08), (0, 2.5, .62), 'glow2', bevel=0, tint=.3)
    for y, g, s in ((1.75, .5, 'steel'), (3.0, -.5, 'basalt')):
        b.loft([[Vector((x, y + g * x / 3 + v, z + w)) for v, w in ((-.30, .34), (-.30, .06), (0, -.08), (.30, .06), (.30, .34))] for x, z in ((-3, .06), (0, .14), (3, .06))], s, angle=18, tint=.6)
    for x, h in ((-2.4, 1.6), (0, 2.8), (2.4, 1.6)): aguja(b, (x, 2.5, 1.25), (x * 1.12, 2.5, 1.25 + h), .5, tint=.5)
    aro = [(-4.6, .1), (-3.6, 1.3), (-1.8, 2.0), (0, 2.2), (1.8, 2.0), (3.6, 1.3), (4.6, .1)]
    b.loft([[Vector((x + u * .3 * x / 4.6, 2.5 + .22 * x + v, z + u * .35)) for u, v in ((-1, -.3), (1, -.2), (1, .2), (-1, .3))] for x, z in aro], 'basalt', angle=18, tint=.7)

NO = (None, None, None)
def P_(fn, budget, **k): return dict(fn=fn, size=NO, budget=budget, ao_dist=k.pop('ao', 1.2), **k)
PIECES = {
    'hor_labio_a': P_(labio_a, 700, ao=.6, view=(1, -.8, .4)), 'hor_labio_b': P_(labio_b, 700, ao=.6, view=(1, -.8, .4)),
    'hor_costilla_g': P_(costilla_g, 500, view=(.3, -1, .1)), 'hor_costilla_p': P_(costilla_p, 160, view=(.3, -1, .1)),
    'hor_rotura': P_(rotura, 1100, view=(.4, 1, .3)), 'hor_boca': P_(boca, 600, view=(.3, -1, -.1)), 'hor_muro': P_(muro, 1500, view=(.4, -1, .3)),
    'hor_pared': P_(pared_t, 700, view=(-1, -.5, .3)), 'hor_techo': P_(techo_t, 700, view=(.4, -1, .3)),
}
if __name__ == '__main__':
    run_group('pista_w7', PIECES)
