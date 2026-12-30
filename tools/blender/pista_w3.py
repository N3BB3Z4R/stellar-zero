"""Mundo 3, La Montaña Caída: calzada de sillares que levantaron gigantes (módulos de `src/render/arquitectura.ts`).
x hacia fuera (o a la derecha), y hacia delante, z arriba; z = 0 es la cara que se pisa. Nada sube de 0,4 m junto a la calzada."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

L = 12.0

def sillar(b, s, c, slot='sandstone', rng=None, rot=(0, 0, 0), bisel=.09, tint=.5):
    """piedra de cantos matados, algo ladeada: barata y con sombra en cada junta"""
    k = (lambda a: rng.uniform(-a, a)) if rng else (lambda a: 0)
    b.box(s, c, slot, rot=(rot[0] + k(.8), rot[1] + k(.8), rot[2] + k(1.2)), bevel=bisel, tint=tint + k(.28))

def raiz(b, rng, p, l, r, dx=0):
    p = Vector(p); q = [p]; n = 5
    for i in range(1, n + 1):
        t = i / n; q.append(p + Vector((dx * t + rng.uniform(-.14, .14) * l * .4, .35 * l * sin(t * 1.6) * .5 + rng.uniform(-.06, .06), -l * t)))
    b.tube(q, [r * (1 - .85 * i / n) for i in range(n + 1)], 'moss' if rng.random() < .45 else 'rock', sides=5, angle=70, tint=rng.uniform(.2, .7))
    return q

def surco(b, y0, y1, x=.30, z=.20):
    """la luz corre hundida en una acanaladura labrada"""
    b.add([(x - .10, y0, z), (x + .10, y0, z + .035), (x + .10, y1, z + .035), (x - .10, y1, z)], [(0, 1, 2, 3)], 'glow2', angle=20, tint=.7, recalc=False)

# --- borde: losas labradas -----------------------------------------------------------------------
def labio(b, rota):
    rng = random.Random(31 if rota else 14)
    b.box((.9, L, .55), (.43, 6, -.58), 'rock', bevel=0, tint=.3)
    y = 0
    for i, l in enumerate((2.6, 3.2, 2.2, 4.0) if not rota else (3.4, 2.3, 3.1, 3.2)):
        falta = rota and i == 1; w = 1.30 + rng.uniform(-.14, .22); y0, y1 = y + .035, y + l - .035; dz = rng.uniform(-.02, .03); y += l
        # cada losa: labio bajo, acanaladura, y lomo ancho a dos aguas con el canto comido
        S = ((-.02, -.32), (-.02, .06), (.12, .22), (.17, .23), (.18, .15), (.42, .17), (.43, .28), (.52, .33), (w * .80, .29), (w, .12), (w * .98, -.30), (.62, -.42)) if not falta else \
            ((-.02, -.32), (-.02, .06), (.12, .22), (.17, .23), (.18, .15), (.42, .17), (.43, .22), (.47, .20), (.50, .08), (.56, -.14), (.52, -.30), (.4, -.42))
        n = 4; fil = []
        for j in range(n + 1):
            t = j / n; c = .06 if j in (0, n) else 0
            fil.append([Vector((x - (c if x > .5 else 0) - (rng.uniform(0, .13) if x > w * .7 and not falta else 0), lerp(y0, y1, t), z + dz * (x > .2) - (c * .8 if z > .1 else 0))) for x, z in S])
        b.loft(fil, 'sandstone', angle=28, tint=.35 + .4 * rng.random())
        surco(b, y0 + .05, y1 - .05, z=.185)
        if not falta:                                           # greca: dientes labrados en el canto
            m = max(2, int(l / .8))
            for j in range(m):
                b.box((.10, .34, .20), (w - .02, y0 + (j + .5) * (y1 - y0) / m, -.10), 'rock', bevel=0, tint=.2)
        else:
            for x, yy, s in ((.8, .5, .34), (.95, 1.3, .24), (.72, 1.8, .18)):
                b.rock((s * 2, s * 1.7, s * 1.3), (x, y0 + yy, -.34), 'rock', sub=1, facets=5, angle=30)
            for yy in (.3, .9, 1.5):
                raiz(b, rng, (.6, y0 + yy, -.2), rng.uniform(1.0, 2.0), .07, .25)
    # ménsulas y musgo que cuelga
    for yy in (1.3, 4.3, 7.4, 10.3):
        b.add([(0, yy - .28, -.40), (1.05, yy - .28, -.40), (1.05, yy + .28, -.40), (0, yy + .28, -.40), (0, yy - .28, -1.35), (.35, yy - .28, -1.05), (.35, yy + .28, -1.05), (0, yy + .28, -1.35)],
              [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (4, 7, 6, 5), (0, 3, 7, 4)], 'sandstone', bevel=.05, tint=.45)
    for yy, l in ((2.9, 1.1), (5.9, .7), (9.0, 1.5)):
        b.loft([[Vector((x + .02 * k, yy + u * l * .5 * (1 - .6 * k / 3), z - .28 * k * (1 - abs(u) * .5))) for u in (-1, -.4, .3, 1)] + [Vector((x - .16, yy + u * l * .4 * (1 - .6 * k / 3), z - .28 * k)) for u in (1, -1)] for k, x, z in ((0, 1.12, .20), (1, 1.32, .02), (2, 1.32, -.05), (3, 1.26, -.12))], 'moss', angle=70, tint=.5)

def labio_a(b): labio(b, False)
def labio_b(b): labio(b, True)

# --- costillas: medio arco de acueducto ----------------------------------------------------------
def costilla(b, grande):
    rng = random.Random(3)
    if grande:
        # intradós en arco y dovelas sueltas, cada una más grande que un coche
        R, cx, cz = 7.2, 8.6, -7.9; n = 7
        for i in range(n):
            a0, a1 = [radians(lerp(172, 88, (i + k) / n)) for k in (.025, .975)]; r1 = R + 1.0 + (.18 if i % 2 else 0); w = .74 if i % 2 else .66; V = []
            for y in (-w, w):
                for a, r in ((a0, R), (a1, R), (a1, r1), (a0, r1)):
                    V.append((cx + cos(a) * r, y, min(-.45, cz + sin(a) * r)))
            b.add(V, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'sandstone', bevel=.07, tint=rng.uniform(.25, .8))
        # tímpano macizo entre el arco y la calzada
        P = [(0, -.45), (7.4, -.45)] + [(cx + cos(radians(a)) * (R + .7), cz + sin(radians(a)) * (R + .7)) for a in (102, 116, 130, 144, 158, 170)] + [(0, -6.6)]
        m = len(P); b.add([(x, s * .46, z) for s in (-1, 1) for x, z in P], [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))] + [((i + 1) % m, i, i + m, (i + 1) % m + m) for i in range(m)], 'rock', angle=25, tint=.4)
        # pilastra que asoma por fuera, con capitel y ojo de luz
        sillar(b, (1.7, 1.5, .55), (9.3, 0, -.55), rng=rng); sillar(b, (1.25, 1.15, .75), (9.2, 0, -1.22), 'rock', rng); sillar(b, (.85, .85, .8), (9.1, 0, -2.0), rng=rng)
        b.box((.10, .34, .34), (10.18, 0, -.55), 'glow2', rot=(45, 0, 0), bevel=0, tint=.8)
        for x, y, l in ((9.0, .3, 2.6), (8.6, -.4, 1.6), (6.0, .5, 1.8)):
            raiz(b, rng, (x, y, -1.8 if x > 7 else -1.3), l, .10)
    else:
        P = [(0, -.45), (8.4, -.45), (8.4, -.9), (7.0, -1.25), (4.6, -2.0), (2.2, -3.2), (1.2, -4.0), (0, -4.0)]; m = len(P)
        b.add([(x, s * .42, z) for s in (-1, 1) for x, z in P], [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))] + [((i + 1) % m, i, i + m, (i + 1) % m + m) for i in range(m)], 'sandstone', angle=25, tint=.5)
        sillar(b, (1.1, 1.1, .5), (8.7, 0, -.68), 'rock', rng, bisel=0)

def costilla_g(b): costilla(b, True)
def costilla_p(b): costilla(b, False)

# --- extremos ----------------------------------------------------------------------------------
def rotura(b):
    """acaba a saltos: sillares que faltan, otros a punto de caer y las raíces que los sujetaban"""
    rng = random.Random(17)
    for fila, (z, h) in enumerate(((-.42, .56), (-1.05, .66), (-1.75, .7))):
        x = -4.0
        while x < 3.95:
            w = min(rng.uniform(.95, 1.8), 4 - x)
            if 4 - x - w < .5: w = 4 - x
            l = rng.uniform(.0, 1.15) - fila * .22
            if fila == 0 or rng.random() < .72:
                sillar(b, (w - .05, 1.0 + l, h), (x + w / 2, -.5 + l / 2, z - .02), 'sandstone' if rng.random() < .65 else 'rock', rng, bisel=.08)
            x += w
    sillar(b, (1.3, 1.0, .7), (1.5, 1.5, -1.5), rng=rng, rot=(28, 12, 20)); sillar(b, (.9, .8, .6), (-2.4, 1.6, -2.6), 'rock', rng, rot=(-20, 30, 10))
    for x, l in ((-3.5, 2.4), (-2.5, 3.2), (-1.3, 1.6), (-.2, 3.8), (.9, 2.2), (1.7, 2.9), (2.6, 1.7), (3.5, 3.0)):
        q = raiz(b, rng, (x, rng.uniform(.2, .6), -.75), l, rng.uniform(.08, .15), rng.uniform(-.4, .4))
        raiz(b, rng, q[2], l * .4, .05, rng.uniform(-.5, .5))

def boca(b):
    """dintel tallado de cara a quien viene (-y): cornisa clara, surco de luz corrido y friso de dientes sobre el arco"""
    b.loft([[Vector((x, y, z)) for y, z in ((.4, -.05), (-.24, -.05), (-.32, -.12), (-.32, -.25), (-.2, -.29), (.4, -.29))] for x in (-4, -1.33, 1.33, 4)], 'sandstone', angle=25, tint=.95)
    b.box((8, .10, .25), (0, -.13, -.41), 'glow2', bevel=0, tint=1)
    b.box((8, .5, .20), (0, .06, -.62), 'sandstone', bevel=.03, tint=.8)
    for k in range(8):                                          # friso: glifo hundido y diente, alternos
        x = -3.5 + k
        b.box((.62, .42, .80), (x, .02, -1.12), 'sandstone', bevel=.05, tint=.75 if k % 2 else .5)
        for i, (dx, dz, w, h) in enumerate(((0, .2, .36, .10), (-.13, 0, .10, .30), (.13, -.06, .10, .36), (0, -.24, .36, .10))):
            b.box((w, .07, h), (x + dx * (1 if k % 2 else -1), -.215, -1.12 + dz), 'rock', bevel=0, tint=.1)
    b.box((8, .4, .95), (0, .25, -1.12), 'rock', bevel=0, tint=.2)
    b.box((8, .6, .28), (0, .10, -1.66), 'sandstone', bevel=.04, tint=.6)
    n = 9                                                       # arco rebajado de dovelas
    for i in range(n):
        t0, t1 = (i + .03) / n, (i + .97) / n; V = []
        for y in (-.12, 1.1):
            for t, d in ((t0, 0), (t1, 0), (t1, 1), (t0, 1)):
                x = -4 + 8 * t; z = -4.0 + 1.55 * sin(pi * t) ** .7; V.append((x, y, min(-1.8, z + (.75 if d else 0)) if d else z))
        b.add(V, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'sandstone' if i != 4 else 'rock', bevel=.05, tint=.35 + .3 * (i % 2))
    b.box((8, .9, 1.0), (0, .75, -2.2), 'rock', bevel=0, tint=.3)
    rng = random.Random(2)
    for x in (-3.8, -1.1, 2.2, 3.7):
        raiz(b, rng, (x, -.2, -1.7), rng.uniform(.8, 1.7), .07)

# --- obstáculo ---------------------------------------------------------------------------------
def muro(b):
    """la cara partida de un guardián, de 6 × 5 × 4,5: frente, cejas, nariz y los ojos encendidos bajo la franja en arco"""
    b.stone_block((5.9, 3.9, 4.3), (0, 3.0, 2.15), 'rock', res=1.1, bevel=.35, amp=.2, seed=5)
    n, m = (44, 36) if b.hi else (22, 18)
    caja = lambda x, z, cx, cz, hx, hz, s: smooth01(.5 - (math.hypot(max(abs(x - cx) - hx, 0), max(abs(z - cz) - hz, 0)) + min(max(abs(x - cx) - hx, abs(z - cz) - hz), 0)) / s / 2)
    def hondo(x, z):
        ax = abs(x); d = .55 * (1 - min(1, ax / 3.0) ** 3)
        d += .42 * caja(ax, z - ax * .10, 1.15, 2.50, 1.05, .17, .13)     # cejas
        d -= .42 * caja(ax, z - ax * .05, 1.12, 1.98, .72, .27, .14)      # cuencas
        d += (.30 + .32 * smooth01((2.7 - z) / 1.6)) * caja(x, z, 0, 1.75, .26 + .12 * smooth01((2.4 - z) / 1.3), .88, .14)
        d += .30 * caja(x, z, 0, .52, 1.15, .28, .12) - .30 * caja(x, z, 0, .52, .98, .07, .06)
        d += .16 * caja(ax, z, 2.05, 1.05, .28, .55, .12)                 # pómulos
        g = noise.voronoi(Vector((x * .55 + 3, z * .55, 1.7)))[0]; d -= .20 * max(0, 1 - (g[1] - g[0]) * 9)
        if x - z * .35 > 1.55: d -= .28 + .12 * noise.noise(Vector((x * 1.4, z * 1.4, 4)))   # le falta un trozo de cara
        return d + .06 * fbm(Vector((x, z, 2)) * 1.1, 3)
    P = lambda i, j: (-2.95 + 5.9 * i / n, .02 + 4.4 * j / m)
    V = [Vector((x, .72 - hondo(x, z), z)) for j in range(m + 1) for x, z in [P(i, j) for i in range(n + 1)]]; I = lambda i, j: j * (n + 1) + i
    F = [(I(i, j), I(i + 1, j), I(i + 1, j + 1), I(i, j + 1)) for j in range(m) for i in range(n)]
    borde = [I(i, 0) for i in range(n + 1)] + [I(n, j) for j in range(1, m + 1)] + [I(i, m) for i in range(n - 1, -1, -1)] + [I(0, j) for j in range(m - 1, 0, -1)]
    q = len(V); V += [Vector((V[k].x, 1.6, V[k].z)) for k in borde]; F += [(borde[(r + 1) % len(borde)], borde[r], q + r, q + (r + 1) % len(borde)) for r in range(len(borde))]
    b.add(V, F, 'sandstone', angle=30, tint=.75)
    for s in (-1, 1):
        b.rock((.62, .3, .30), (s * 1.10, .52, 2.03), 'glow', sub=1, facets=0, noise_amp=0, angle=80)
    # aureola tallada: en ella va la franja
    N = 13
    for i in range(N):
        a0, a1 = [radians(-88 + 176 * (i + k) / N) for k in (.02, .98)]; V = []
        for y in (-.26, .9):
            for a, r in ((a0, 2.78), (a1, 2.78), (a1, 4.26), (a0, 4.26)):
                V.append((sin(a) * r * .72, y, .1 + max(0, cos(a)) * r))
        b.add(V, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'sandstone', bevel=.05, tint=.3 + .35 * (i % 2))
    rng = random.Random(9)
    for x, z, s in ((-2.7, 4.0, .9), (2.65, 3.9, .8), (2.75, .3, .7), (-2.75, .25, .6)):
        b.rock((s, s, s * .8), (x, .35, z), 'rock', sub=1, facets=6, angle=30)
    for x in (-2.4, -1.2, .8, 2.3):
        b.rock((1.3, 1.6, .5), (x, 1.6 + rng.random() * 2, 4.32), 'moss', sub=1, facets=4, angle=70)

# --- túnel: galería de pilares --------------------------------------------------------------------
def pared_t(b):
    rng = random.Random(8)
    b.box((.4, 5, 5.7), (1.0, 2.5, 2.85), 'rock', bevel=0, max_edge=2.5, tint=.25)
    for z0, h in ((0, 1.35), (1.4, 1.5), (2.95, 1.45), (4.45, 1.25)):     # sillería al fondo
        for y0, y1 in (((2.0, 3.6), (3.6, 5.0)) if z0 in (0, 2.95) else ((2.0, 2.9), (2.9, 5.0))):
            b.box((.30, y1 - y0 - .06, h - .05), (.72, (y0 + y1) / 2, z0 + h / 2), 'sandstone', bevel=.05, tint=rng.uniform(.2, .6))
    # pilar gigante: basa, fuste acanalado con el surco de luz, y zapata que vuela hacia el techo
    b.box((.95, 1.95, .75), (.52, 1.0, .37), 'sandstone', bevel=.08, tint=.6)
    for y in (.42, .82, 1.22, 1.62):
        b.box((.70, .30, 3.2), (.58, y - .02, 2.3), 'sandstone', bevel=.07, tint=.7)
    b.box((.5, 1.5, 3.2), (.62, 1.0, 2.3), 'rock', bevel=0, tint=.2)
    b.box((.05, .12, 2.7), (.34, 1.0, 2.3), 'glow', bevel=0, tint=.7)
    b.add([(.05, .02, 3.9), (1.1, .02, 3.9), (1.1, 1.98, 3.9), (.05, 1.98, 3.9), (-.85, .02, 5.0), (1.1, .02, 5.0), (1.1, 1.98, 5.0), (-.85, 1.98, 5.0), (.0, .02, 4.25), (.0, 1.98, 4.25)],
          [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4, 8), (3, 9, 7, 6, 2), (0, 8, 9, 3), (8, 4, 7, 9), (1, 2, 6, 5)], 'sandstone', bevel=.07, tint=.6)
    b.box((.08, .5, .5), (.53, 3.5, 2.6), 'glow2', rot=(45, 0, 0), bevel=0, tint=.4)
    raiz(b, rng, (.45, 4.4, 5.2), 2.4, .10)

def techo_t(b):
    rng = random.Random(4)
    b.box((6, 5, .4), (0, 2.5, .72), 'rock', bevel=0, max_edge=2.5, tint=.25)
    for x0, x1 in ((-3, -1.1), (-1.1, .9), (.9, 3)):
        b.box((x1 - x0 - .06, 2.9, .30), ((x0 + x1) / 2, 3.5, .45), 'sandstone', bevel=.05, tint=rng.uniform(.2, .6))
    b.box((6, 1.9, .55), (0, 1.0, .33), 'sandstone', bevel=.08, tint=.65)
    b.box((2.4, .14, .05), (0, 1.0, .04), 'glow', bevel=0, tint=.6)
    for x, l in ((-2.0, 1.0), (1.4, .7)):
        raiz(b, rng, (x, 3.8, .4), l, .07)
    # por fuera: losas caídas unas sobre otras
    for x, y, z, s, r in ((-1.9, 1.4, 1.25, (3.2, 2.4, .8), 6), (1.6, 1.2, 1.2, (3.4, 2.2, .75), -5), (.2, 3.7, 1.3, (3.8, 2.0, .9), 3)):
        sillar(b, s, (x, y, z), rng=rng, rot=(0, r, r * 2))
    b.rock((3.0, 2.0, .7), (-1.2, 3.4, 1.75), 'moss', sub=2, facets=5, angle=70)

NO = (None, None, None)
def P(fn, budget, **k): return dict(fn=fn, size=NO, budget=budget, ao_dist=k.pop('ao', 1.2), **k)
PIECES = {
    'mon_labio_a': P(labio_a, 1100, ao=.7), 'mon_labio_b': P(labio_b, 1300, ao=.7),
    'mon_costilla_g': P(costilla_g, 720, view=(.3, -1, .1)), 'mon_costilla_p': P(costilla_p, 150, view=(.3, -1, .3)),
    'mon_rotura': P(rotura, 1500, view=(.4, 1, .5)), 'mon_boca': P(boca, 1700, view=(.3, -1, .1)), 'mon_muro': P(muro, 3800, view=(.4, -1, .3)),
    'mon_pared': P(pared_t, 1000, view=(-1, -.5, .3)), 'mon_techo': P(techo_t, 900, view=(.4, -1, .4)),
}
if __name__ == '__main__':
    run_group('pista_w3', PIECES)
