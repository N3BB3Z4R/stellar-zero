"""Hanging pieces that swing: origin at the hanging point, they hang along glTF -Y."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from shared import ring

def link(b, c, L, W, r, turn, slot='steel', sides=6):
    """one chain link centred at c, long axis vertical, plane turned by `turn` radians"""
    c = Vector(c)
    u = Vector((cos(turn), sin(turn), 0))
    pts = []
    h = (L - W) / 2
    n = b.segs(7, 4)
    for sg in (1, -1):
        for i in range(n + 1):
            a = pi * i / n + (0 if sg > 0 else pi)
            pts.append(c + u * (cos(a) * W / 2) + Vector((0, 0, sg * h + sin(a) * W / 2)))
    b.tube(pts, r, slot, sides=sides, closed=True, angle=55)

def chain(b, top, length, L=.34, r=.045, slot='steel', turn0=0.0, sides=6):
    """vertical chain from `top` downwards"""
    W = L * .64
    pitch = L - 2 * r * 1.9
    n = max(1, round((length - L) / pitch) + 1)
    pitch = (length - L) / max(1, n - 1) if n > 1 else 0
    for i in range(n):
        link(b, Vector(top) - Vector((0, 0, L / 2 + i * pitch)), L, W, r, turn0 + (pi / 2 if i % 2 else 0),
             'rust' if i % 7 == 4 else slot, sides)

def shackle(b, z, r):
    """swivel at the hanging point (origin)"""
    ring(b, (0, 0, z - r), r, r * .28, 'metal_plate', 'Y', 20, 8)

def hang_chain(b):
    shackle(b, .03, .16)
    chain(b, (0, 0, -.22), 4.75, L=.42, r=.058)
    b.lathe([(0, -4.88), (.13, -4.92), (.16, -5.05), (.16, -5.25), (.11, -5.32), (0, -5.34)], 'metal_plate', 16, bevel=.02)
    b.lathe([(.17, -5.1), (.19, -5.13), (.19, -5.18), (.17, -5.21)], 'brass', 16)
    pts = [(0, 0, -5.3), (0, 0, -5.55), (.12, 0, -5.72), (.28, 0, -5.86), (.22, 0, -6.02), (.02, 0, -6.04), (-.2, 0, -5.9), (-.24, 0, -5.68)]
    b.tube(pts, [.085, .095, .1, .105, .1, .085, .06, .025], 'steel', sides=10)
    b.rod((.02, 0, -5.45), (-.22, 0, -5.68), .022, 'brass', 6)
    b.lathe([(0, -.04), (.045, 0), (0, .04)], 'glow2', 8, mat=M((0, -.17, -5.12)))

def hang_lamp(b):
    shackle(b, .02, .09)
    chain(b, (0, 0, -.13), 1.45, L=.22, r=.028)
    b.lathe([(0, -1.55), (.1, -1.57), (.12, -1.7), (.2, -1.75), (.2, -1.95), (.14, -2.0)], 'metal_plate', 20, bevel=.015)
    b.lathe([(.14, -1.98), (.34, -2.06), (.72, -2.34), (.84, -2.56), (.86, -2.64), (.80, -2.63), (.66, -2.40), (.30, -2.14), (.1, -2.12)], 'metal_painted', 36, closed=True, angle=45)
    ring(b, (0, 0, -2.62), .84, .035, 'brass', 'Z', 36, 8)
    b.lathe([(0, -2.22), (.26, -2.3), (.33, -2.55), (.24, -2.82), (0, -2.94)], 'glow', 20)
    for i in range(6):
        a = i * pi / 3
        b.tube([(cos(a) * r, sin(a) * r, z) for r, z in ((.62, -2.58), (.50, -2.8), (.30, -2.95), (.06, -3.0))], .02, 'metal_plate', sides=6)
    ring(b, (0, 0, -2.79), .5, .018, 'metal_plate', 'Z', 28, 6)
    b.lathe([(.07, -2.98), (.05, -3.03), (0, -3.06)], 'brass', 10)
    for i in range(8):
        a = i * pi / 4
        b.box((.07, .14, .03), (cos(a) * .44, sin(a) * .44, -2.14), 'rubber', rot=(0, 30, math.degrees(a)), bevel=.008)
    b.tube([(.06, 0, -.05), (.14, .03, -.7), (.05, -.04, -1.2), (.09, 0, -1.62)], .018, 'rubber', sides=6)

def hang_weight(b):
    shackle(b, .03, .14)
    for k in range(3):
        pts = [Vector((cos(z * 9 + k * 2.094) * .028, sin(z * 9 + k * 2.094) * .028, -.2 - z)) for z in (i * 2.35 / 40 for i in range(41))]
        b.tube(pts, .028, 'rubber' if k == 0 else 'steel', sides=6)
    for z in (-.3, -2.45):
        b.lathe([(.07, -.11), (.095, -.07), (.095, .07), (.07, .11)], 'brass', 12, mat=M((0, 0, z)), bevel=.008)
    ring(b, (0, 0, -2.7), .17, .045, 'metal_plate', 'Y', 20, 8)
    b.box((.62, .42, .22), (0, 0, -2.95), 'metal_plate', bevel=.06)
    b.box((1.25, 1.25, .95), (0, 0, -3.5), 'concrete', taper=(.82, .82), bevel=.1, max_edge=.35)
    for z, s in ((-3.08, 1.1), (-3.9, 1.34)):
        b.box((s, s, .16), (0, 0, z), 'rust', bevel=.035, max_edge=.45)
    for sx, sy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        b.box((.16 if sy else .08, .08 if sy else .16, 1.0), (sx * .6, sy * .6, -3.5), 'metal_painted', rot=(sy * 6.0, -sx * 6.0, 0), bevel=.02, max_edge=.4)
        b.bolts([(sx * .68, sy * .68, -3.9)], .06, (sx, sy, 0))
    b.box((.34, .04, .14), (0, -.63, -3.45), 'glow2', rot=(-6, 0, 0), bevel=.012)

def hang_sign(b):
    for x in (-1.15, 1.15):
        ring(b, (x, 0, -.07), .08, .025, 'metal_plate', 'Y', 16, 6)
        chain(b, (x, 0, -.12), .62, L=.19, r=.025)
        ring(b, (x, 0, -.77), .075, .024, 'brass', 'Y', 14, 6)
    b.box((3.0, .09, 1.5), (0, 0, -1.6), 'metal_painted', bevel=.025, max_edge=.45)
    for z in (-.88, -2.32):
        b.box((3.06, .15, .09), (0, 0, z), 'metal_plate', bevel=.022, max_edge=.5)
    for x in (-1.5, 1.5):
        b.box((.09, .15, 1.45), (x, 0, -1.6), 'metal_plate', bevel=.022, max_edge=.5)
    for y in (-.055, .055):
        b.box((2.5, .02, .09), (0, y, -1.15), 'glow', bevel=.006, max_edge=.6)
        b.box((2.5, .02, .09), (0, y, -2.05), 'glow', bevel=.006, max_edge=.6)
        for i in range(7):
            b.box((.2, .025, .42), (-1.05 + i * .35, y * .95, -1.6), 'brass' if i % 2 else 'rust', rot=(0, 30, 0), bevel=.006)
        b.bolts([(x, y * 1.4, z) for x in (-1.35, 1.35) for z in (-1.02, -2.18)], .045, (0, math.copysign(1, y), 0))
    b.lathe([(0, -.07), (.07, 0), (0, .07)], 'glow2', 10, mat=M((0, 0, -2.44)))

def hang_roots(b):
    rng = random.Random(17)
    b.rock((1.5, 1.4, .8), (0, 0, -.35), 'rock', sub=3, facets=14)
    for i in range(13):
        a = i * 2.4
        r0 = rng.uniform(.1, .55)
        L = 4.45 if i == 0 else rng.uniform(1.8, 4.4)
        pts = [Vector((cos(a) * r0, sin(a) * r0, -.4))]
        n = 9
        ph = rng.uniform(0, 6)
        for k in range(1, n + 1):
            t = k / n
            sp = .35 * sin(t * pi * .8)
            pts.append(Vector((cos(a) * (r0 + sp) + .14 * sin(t * 9 + ph), sin(a) * (r0 + sp) + .14 * cos(t * 7 + ph), -.4 - L * t)))
        thick = rng.uniform(.05, .13)
        slot = 'moss' if i % 3 else 'rust'
        b.tube(pts, [thick * (1 - .85 * k / n) for k in range(n + 1)], slot, sides=6)
        for k in (2, 4, 6):
            if rng.random() < .6:
                p = pts[k]
                d = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-.9, -.2))).normalized()
                b.tube([p, p + d * .25, p + d * .34 + Vector((0, 0, -.3))], [thick * .4, thick * .25, .006], slot, sides=4)
                b.add([p + d * .34 + Vector(v) for v in ((-.1, 0, -.3), (0, .03, -.2), (.1, 0, -.34), (0, -.03, -.55))],
                      [(0, 1, 2), (0, 2, 3), (0, 3, 1), (1, 3, 2)], 'moss', angle=50)
        if i % 4 == 1:
            b.lathe([(0, -.14), (.08, -.06), (.06, .05), (0, .08)], 'glow', 10, mat=M(tuple(pts[-1])))
    b.tube([(.0, 0, 0), (.02, .02, -.45)], [.17, .2], 'rust', sides=8)

def hang_bell(b):
    b.box((2.4, .42, .34), (0, 0, -.2), 'rust', bevel=.07, max_edge=.45)
    ring(b, (0, 0, -.02), .09, .035, 'metal_plate', 'Y', 16, 8)
    for x in (-1.14, 1.14):
        b.box((.2, .52, .46), (x, 0, -.2), 'metal_plate', bevel=.05)
    for x in (-.42, .42):
        b.box((.14, .5, .62), (x, 0, -.56), 'metal_plate', bevel=.035)
        b.bolts([(x, -.27, -.4), (x, -.27, -.72)], .045, (0, -1, 0))
    b.lathe([(0, -.62), (.34, -.66), (.44, -.82), (.36, -.92), (.55, -.98), (.78, -1.18), (.86, -1.6), (.93, -2.35), (1.08, -2.95),
             (1.36, -3.42), (1.45, -3.62), (1.38, -3.72), (1.22, -3.66), (1.0, -3.2), (.82, -2.4), (.72, -1.4), (.5, -1.1), (0, -1.05)], 'brass', 48, angle=42, max_edge=.45)
    for r, z in ((.875, -1.75), (.905, -2.05), (1.165, -3.12)):
        ring(b, (0, 0, z), r, .03, 'brass', 'Z', 48, 6)
    for i in range(12):
        a = i * pi / 6
        b.lathe([(.09, -.02), (.06, .05), (0, .065)], 'metal_plate', 8, mat=M((cos(a) * .93, sin(a) * .93, -2.45), (0, 96, math.degrees(a))))
    ring(b, (0, 0, -2.62), .985, .016, 'glow', 'Z', 48, 6)
    b.rod((0, 0, -1.05), (0, 0, -3.45), .06, 'steel', 8)
    b.lathe([(0, -3.32), (.2, -3.45), (.27, -3.68), (.18, -3.9), (0, -3.98)], 'metal_plate', 20)
    b.tube([(0, 0, -3.95), (.04, 0, -4.0)], .03, 'rubber', sides=6)

PIECES = {
    'hang_chain': dict(fn=hang_chain, size=(None, 6.1, None), origin='top', budget=12000, view=(.35, -1, .12)),
    'hang_lamp': dict(fn=hang_lamp, size=(None, 3.1, None), origin='top', budget=12000, view=(.35, -1, .12)),
    'hang_weight': dict(fn=hang_weight, size=(None, 4.0, None), origin='top', budget=12000, view=(.55, -1, .2)),
    'hang_sign': dict(fn=hang_sign, size=(3.1, 2.5, None), origin='top', budget=12000, view=(.3, -1, .1)),
    'hang_roots': dict(fn=hang_roots, size=(None, 5.0, None), origin='top', budget=12000, view=(.35, -1, .1)),
    'hang_bell': dict(fn=hang_bell, size=(None, 4.0, None), origin='top', budget=12000, view=(.55, -1, .15)),
}
if __name__ == '__main__':
    run_group('hang', PIECES)
