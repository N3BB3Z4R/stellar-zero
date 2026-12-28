"""World 2, Astillero helado."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from shared import ring, lamp
from w5 import ladder, railing, flange

def icicles(b, p0, p1, n, L):
    if not b.hi:
        n = n // 4
    p0, p1 = Vector(p0), Vector(p1)
    for _ in range(n):
        p = p0.lerp(p1, b.rng.random())
        l = L * b.rng.uniform(.3, 1.0)
        b.lathe([(0, -l), (l * .04, -l * .55), (l * .09, 0), (l * .05, l * .03)], 'ice', 6, mat=M(tuple(p)), angle=50)

def snowcap(b, loc, size, rot=(0, 0, 0)):
    b.rock(size, loc, 'snow', sub=3 if max(size) > 5 else 2, facets=6, noise_amp=.07, rot=rot, angle=55)

def hull_rib(b):
    R = 13.3
    n = 30
    def pt(t, r=R):
        a = pi * (1 - t)
        return Vector((r * cos(a), 0, r * sin(a)))
    sec_web = [(-.12, -1.0), (.12, -1.0), (.12, 1.0), (-.12, 1.0)]
    for i in range(6):
        t0, t1 = i / 6 + .002, (i + 1) / 6 - .002
        path = [pt(lerp(t0, t1, j / 6)) for j in range(7)]
        b.sweep(path, sec_web, 'metal_painted' if i % 3 != 1 else 'rust', bevel=.04, max_edge=.9)
        for dr, w, th in ((-1.12, .72, .14), (1.12, .55, .14)):
            p2 = [pt(lerp(t0, t1, j / 6), R + dr) for j in range(7)]
            b.sweep(p2, [(-w, -th), (w, -th), (w, th), (-w, th)], 'metal_plate', bevel=.04, max_edge=1.1)
    for i in range(n + 1):
        t = i / n
        d = pt(t, 1.0)
        for y in (-.3, .3):
            b.beam(pt(t, R - 1.0) + Vector((0, y, 0)), pt(t, R + 1.0) + Vector((0, y, 0)), .14, 'metal_plate', h=.34)
        if i % 3 == 0 and 0 < i < n:
            p = pt(t, R + 1.7)
            tang = Vector((-d.z, 0, d.x))
            b.box((.7, 3.2, .45), tuple(p), 'steel', rot=(0, math.degrees(math.atan2(d.x, d.z)), 0), bevel=.08)
            b.beam(pt(t, R + 1.2), pt(t, R + 1.9), .5, 'metal_plate')
            b.bolts([p + d * .24 + Vector((0, y, 0)) for y in (-1.3, -.8, .8, 1.3)], .11, tuple(d))
            if 8 < i < 22:
                snowcap(b, tuple(p + d * .3), (2.0, 2.6, .7), (0, math.degrees(math.atan2(d.x, d.z)), 0))
                icicles(b, p + Vector((-.3, -1.5, -.25)), p + Vector((.3, 1.5, -.25)), 9, 1.3)
    b.tube([pt(i / 80, R - .72) + Vector((0, -.2, 0)) for i in range(3, 78)], .06, 'glow', sides=6)
    b.tube([pt(i / 60, R - .2) + Vector((0, .22, 0)) for i in range(2, 59)], .16, 'rubber', sides=8)
    for sg in (1, -1):
        x = sg * R
        b.box((3.6, 3.2, .9), (x, 0, .45), 'concrete', bevel=.18, max_edge=.9)
        b.box((2.8, 2.0, .7), (x, 0, 1.2), 'metal_plate', bevel=.14, max_edge=.9)
        b.bolts([(x + i * 1.15, j * .8, 1.57) for i in (-1, 0, 1) for j in (-1, 1)], .14)
        b.box((.2, .9, .5), (x - sg * 1.42, 0, 1.2), 'glow2', bevel=.05)
        for y in (-1, 1):
            b.beam((x + sg * .4, y * 1.3, 1.2), (x + sg * .2, y * .35, 5.2), .34, 'metal_plate', max_edge=1.2)
        snowcap(b, (x + sg * .8, .6, 1.5), (2.4, 2.6, .9))
    for t in (.36, .64):
        icicles(b, pt(t - .08, R - 1.3), pt(t + .08, R - 1.3), 14, 1.6)

def hull_wreck(b):
    """40 m broken hull section lying on its keel, long axis along X"""
    def hull(x, th):                       # th: angle around the section, 0 = keel
        u = x / 20.0
        k = 1 - .22 * u * u - .08 * max(0, u) ** 3
        ry, rz = 8.6 * k, 7.8 * k
        c, s = cos(th), sin(th)
        return Vector((x, ry * math.copysign(abs(s) ** .72, s), 8.0 - rz * math.copysign(abs(c) ** .72, c)))
    TH0, TH1 = radians(-128), radians(150)
    def torn(th, end):
        return end * 19 + 3.0 * fbm(Vector((th * 2.2, end * 3, 1.7)), 4) - (end * 6.5 * smooth01((th - .9) / 1.6))
    nx, nt = 14, 24
    for i in range(nx):
        for j in range(nt):
            th0, th1 = lerp(TH0, TH1, j / nt), lerp(TH0, TH1, (j + 1) / nt)
            def xs(a, th):
                return lerp(torn(th, -1), torn(th, 1), (i + a) / nx)
            d = noise.noise(Vector((i * .45, j * .45, 9.3)))
            d2 = noise.noise(Vector((i * 1.7, j * 1.7, 2.3)))
            edge_top = j >= nt - 2 or j < 1
            if d > .36 or (edge_top and d2 > -.05) or (i in (0, nx - 1) and d2 > .1):
                continue
            q = []
            for a, th in ((0, th0), (1, th0), (1, th1), (0, th1)):
                p = hull(xs(a, th), th)
                n = Vector((0, p.y, p.z - 8.0)).normalized()
                q.append((p + n * .16, p - n * .16))
            c = sum((a for a, _ in q), Vector()) / 4
            shrink = .975
            v = [c + (a - c) * shrink for a, _ in q] + [c + (a - c) * shrink + (bb - a) for a, bb in q]
            slot = 'rust' if (d2 > .42 or j in (6, 7)) else ('metal_plate' if (j % 9 == 0) else 'metal_painted')
            b.add(v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], slot,
                  bevel=.05, bevel_angle=60, max_edge=4.2, tint=b.rng.random())
    # ribs, stringers, decks
    for i in range(11):
        x = -16.5 + i * 3.3
        a0, a1 = TH0 - .05 + .25 * noise.noise(Vector((x, 1, 1))), TH1 + .2 * noise.noise(Vector((x, 2, 2)))
        def inner(t):
            p = hull(x, lerp(a0, a1, t))
            c = Vector((x, 0, 8.0))
            return c + (p - c) * .93
        b.sweep([inner(t / 20) for t in range(21)], [(-.16, -.42), (.16, -.42), (.16, .42), (-.16, .42)], 'rust' if i in (1, 9) else 'metal_plate', up=(1, 0, 0), bevel=.04, max_edge=2.2)
    for th in (-2.0, -1.2, -.45, .45, 1.2, 2.0, 2.45):
        x0 = torn(th, -1) - b.rng.uniform(-.5, 1.5)
        x1 = torn(th, 1) + b.rng.uniform(-1.5, 1.0)
        b.tube([hull(lerp(x0, x1, t / 16), th) * .975 + Vector((0, 0, .2)) for t in range(17)], .17, 'steel', sides=6, max_edge=3.0)
    for z, w, x0, x1 in ((5.0, 15.0, -15, 9), (9.6, 16.4, -11, 3)):
        b.box((x1 - x0, w, .26), ((x0 + x1) / 2, 0, z), 'metal_plate', bevel=.05, max_edge=1.4)
        for k in range(int((x1 - x0) / 2.6)):
            b.beam((x0 + 1 + k * 2.6, -w / 2, z - .25), (x0 + 1 + k * 2.6, w / 2, z - .25), .2, 'rust', h=.35)
        railing(b, [(x1 - .3, -w / 2 + .5 + k * (w - 1) / 8, z + .13) for k in range(9)])
    for k in range(13):
        x = -12 + k * 2.0
        for sg in (1, -1):
            p = hull(x, sg * 1.5) + Vector((0, sg * .2, 0))
            if noise.noise(Vector((k * .9, sg, 4))) < -.2:
                continue
            ring(b, tuple(p), .46, .12, 'brass', 'Y', 10, 5)
            b.cyl(.4, .12, tuple(p), 'glow' if k % 5 == 2 else 'glass', rot=(90, 0, 0), segs=12)
    for k in range(7):
        y = -4 + k * 1.3
        pts = [Vector((13 + b.rng.uniform(-2, 2), y, 5.0))]
        for s in range(4):
            pts.append(pts[-1] + Vector((b.rng.uniform(.4, 1.6), b.rng.uniform(-.5, .5), -b.rng.uniform(.3, 1.2))))
        b.tube(pts, .12, 'rubber' if k % 2 else 'rust', sides=6)
    for x, y, s in ((-9, -5, 7), (4, -7.5, 8), (12, 6, 6), (-15, 4, 5), (17, -3, 4), (-3, 7.5, 7)):
        snowcap(b, (x, y, .5), (s, s * .8, s * .3))
    for k in range(9):
        x = -14 + k * 3.4
        p = hull(x, pi * .84)
        snowcap(b, (x, p.y - .3, p.z + .1), (3.6, 2.4, .7), (12, 0, 0))
        icicles(b, hull(x - 1.5, 2.45), hull(x + 1.5, 2.45), 5, 1.8)

def crane_tower(b):
    b.box((10, 10, 1.6), (0, 0, .8), 'concrete', bevel=.3, max_edge=1.8)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box((1.6, 1.6, 1.0), (sx * 3.6, sy * 3.6, 2.0), 'metal_plate', bevel=.14)
            b.beam((sx * 3.6, sy * 3.6, 2.2), (sx * 1.6, sy * 1.6, 9), .55, 'metal_painted', max_edge=2.5)
    b.truss((0, 0, 2.0), (0, 0, 36), 3.2, 'metal_painted', chord=.34, bays=11)
    ladder(b, 0, -1.25, 2, 36, .7)
    b.box((4.6, 4.6, .6), (0, 0, 36.2), 'metal_plate', bevel=.12)
    b.cyl(2.1, .9, (0, 0, 36.9), 'steel', segs=24)
    b.box((4.2, 3.6, .5), (0, 0, 37.5), 'rust', bevel=.1)
    b.box((2.4, 2.2, 2.3), (1.0, -2.1, 38.6), 'metal_painted', bevel=.25, taper=(.92, .82), max_edge=1.0)
    b.box((2.0, .16, 1.2), (1.0, -3.12, 38.9), 'glass', rot=(-6, 0, 0), bevel=.04)
    b.box((.16, 1.6, 1.1), (2.25, -2.1, 38.9), 'glow', bevel=.04)
    b.truss((0, 0, 38.8), (26, 0, 38.8), 1.8, 'metal_painted', chord=.24, bays=14)
    b.truss((0, 0, 38.8), (-11, 0, 38.8), 2.0, 'metal_painted', chord=.26, bays=5)
    for i in range(4):
        b.box((1.1, 3.0, 2.3), (-7.6 - i * 1.15, 0, 37.0), 'concrete' if i % 2 else 'metal_plate', bevel=.15, max_edge=1.0)
    b.truss((0, 0, 39.6), (0, 0, 44.6), 1.4, 'metal_painted', chord=.22, bays=3)
    for x in (24, 13, -10):
        b.tube([(0, 0, 44.6), (x, 0, 39.8)], .09, 'steel', sides=6)
    b.lathe([(0, -.3), (.35, 0), (0, .45)], 'glow2', 10, mat=M((0, 0, 44.9)))
    b.lathe([(0, -.25), (.28, 0), (0, .3)], 'glow2', 10, mat=M((26.2, 0, 39.9)))
    b.box((1.6, 2.2, .8), (19, 0, 37.5), 'metal_plate', bevel=.14)
    for y in (-.5, .5):
        b.tube([(19, y, 37.2), (19, y * .6, 25)], .07, 'rubber', sides=5)
    b.box((1.0, 1.3, 1.2), (19, 0, 24.6), 'brass', bevel=.2)
    b.tube([(19, 0, 24.0), (19, 0, 23.2), (19.5, 0, 22.7), (19.8, 0, 23.2), (19.7, 0, 23.6)], [.2, .2, .18, .13, .08], 'steel', sides=10)
    for i in range(7):
        snowcap(b, (3 + i * 3.5, 0, 39.8), (2.4, 1.6, .45))
    snowcap(b, (-9, 0, 38.3), (4, 3, .8))
    icicles(b, (2, -.9, 37.8), (24, -.9, 37.8), 34, 1.5)

def crane_hook(b):
    """6 x 6 x 4 (Blender x, z, y), origin at centre"""
    b.box((5.7, 3.7, 1.7), (0, 0, -.9), 'metal_painted', bevel=.28, max_edge=.6)
    b.box((6.0, 4.0, .34), (0, 0, -1.9), 'metal_plate', bevel=.1, max_edge=.6)
    b.box((5.9, 3.9, .26), (0, 0, .0), 'metal_plate', bevel=.08, max_edge=.6)
    for i in range(11):
        for y in (-1.86, 1.86):
            b.box((.26, .08, 1.2), (-2.5 + i * .5, y, -.95), 'glow2' if i % 2 == 0 else 'rubber', rot=(0, 38, 0), bevel=.015)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p = Vector((sx * 2.5, sy * 1.6, .2))
            b.box((.6, .5, .25), tuple(p), 'steel', bevel=.06)
            ring(b, tuple(p + Vector((0, 0, .32))), .24, .07, 'steel', 'Y', 16, 8)
            b.tube([p + Vector((0, 0, .45)), Vector((sx * .35, sy * .25, 2.2))], .07, 'rubber', sides=8)
            b.box((.28, .28, .34), tuple(p.lerp(Vector((sx * .35, sy * .25, 2.2)), .14)), 'brass', bevel=.06)
        b.cyl(.75, .3, (sx * 2.95, 0, -.9), 'brass', rot=(0, 90, 0), segs=8)
        b.cyl(.34, .34, (sx * 2.98, 0, -.9), 'glow', rot=(0, 90, 0), segs=16)
    b.box((1.2, 1.0, .9), (0, 0, 2.55), 'metal_plate', bevel=.2)
    b.cyl(.7, .36, (0, 0, 2.55), 'brass', rot=(90, 0, 0), segs=24)
    b.cyl(.16, 1.2, (0, 0, 2.55), 'steel', rot=(90, 0, 0), segs=12)
    b.tube([(0, 0, 2.9), (0, 0, 4.0)], .11, 'rubber', sides=8)
    b.bolts([(i * 1.2, j * 1.5, .15) for i in (-1, 0, 1) for j in (-1, 1)], .13)
    b.greebles((-1.6, -.9, .14), (3.2, 0, 0), (0, 1.8, 0), 18, .4)

def scaffold(b):
    W, D = 6.0, 2.4
    for x in (-W / 2, 0, W / 2):
        for y in (-D / 2, D / 2):
            b.tube([(x, y, 0), (x, y, 11.9)], .085, 'steel', sides=8, max_edge=1.2)
            b.box((.4, .4, .08), (x, y, .04), 'rust', bevel=.02)
            b.lathe([(0, 0), (.09, .03), (0, .12)], 'brass', 8, mat=M((x, y, 11.88)))
    for k, z in enumerate((2.8, 5.6, 8.4, 11.0)):
        for y in (-D / 2, D / 2):
            b.tube([(-W / 2 - .15, y, z), (W / 2 + .15, y, z)], .065, 'steel', sides=6, max_edge=1.2)
            b.tube([(-W / 2, y, z + 1.0), (W / 2, y, z + 1.0)], .05, 'metal_painted', sides=6, max_edge=1.2) if z < 11 else None
        for x in (-W / 2, 0, W / 2):
            b.tube([(x, -D / 2, z), (x, D / 2, z)], .065, 'steel', sides=6)
            for y in (-D / 2, D / 2):
                b.cyl(.13, .2, (x, y, z), 'metal_plate', segs=8)
        for i in range(6):
            if (k, i) in ((1, 4), (3, 1)):
                continue
            b.box((W / 1 - .1, .36, .09), (0, -D / 2 + .22 + i * .39, z + .11), 'rust' if (i + k) % 4 == 0 else 'metal_plate', rot=(0, 0, b.rng.uniform(-.5, .5)), bevel=.02, max_edge=1.0)
        b.box((W, .06, .24), (0, -D / 2 - .06, z + .26), 'metal_painted', bevel=.015, max_edge=1.0)
    for z0 in (0, 2.8, 5.6, 8.4):
        for i, x in enumerate((-W / 2, 0)):
            flip = (int(z0 / 2.8) + i) % 2
            b.tube([(x + (W / 2 if flip else 0), D / 2, z0 + .15), (x + (0 if flip else W / 2), D / 2, z0 + 2.7)], .045, 'steel', sides=5, max_edge=1.2)
        for x in (-W / 2, W / 2):
            b.tube([(x, -D / 2, z0 + .15), (x, D / 2, z0 + 2.7)], .045, 'steel', sides=5)
    ladder(b, -2.0, -D / 2 - .25, .1, 11.9, .6)
    lamp(b, (2.6, -D / 2 - .2, 10.9), .8)
    lamp(b, (-.4, -D / 2 - .2, 5.5), .8)
    b.box((1.1, .8, .8), (2.2, .3, 3.35), 'metal_painted', bevel=.12)
    b.box((.5, .05, .25), (2.2, -.12, 3.45), 'glow', bevel=.01)
    b.cyl(.35, 1.0, (-1.4, .4, 6.2), 'rust', segs=14)
    for x in (-2, 1.2):
        snowcap(b, (x, .4, 11.3), (2.4, 1.6, .4))
    icicles(b, (-3, -D / 2, 10.95), (3, -D / 2, 10.95), 20, .9)

def container(b):
    """6 x 3 x 3, base centre"""
    W, D, H = 6.0, 3.0, 3.0
    for x in (-W / 2 + .14, W / 2 - .14):
        for y in (-D / 2 + .14, D / 2 - .14):
            b.box((.28, .28, H - .2), (x, y, H / 2), 'metal_plate', bevel=.035, max_edge=.5)
            for z in (.15, H - .15):
                b.box((.34, .34, .3), (x + math.copysign(.0, x), y, z), 'steel', bevel=.05)
                b.box((.14, .02, .12), (x, math.copysign(D / 2 + .022, y), z), 'rubber', bevel=0)
    for y in (-D / 2 + .1, D / 2 - .1):
        for z in (.16, H - .16):
            b.box((W - .5, .2, .22), (0, y, z), 'metal_plate', bevel=.03, max_edge=.6)
    for x in (-W / 2 + .1, W / 2 - .1):
        for z in (.16, H - .16):
            b.box((.2, D - .5, .22), (x, 0, z), 'metal_plate', bevel=.03, max_edge=.6)
    def corrug(p0, p1, n, h, depth, slot):
        p0, p1 = Vector(p0), Vector(p1)
        d = p1 - p0
        t = d.normalized()
        nv = t.cross(Vector((0, 0, 1))).normalized()
        prof = []
        for i in range(n):
            for a, off in ((0, 0), (.3, 0), (.45, depth), (.8, depth), (.95, 0)):
                prof.append(p0 + d * ((i + a) / n) + nv * off)
        prof.append(p1)
        front = prof
        back = [p - nv * .06 for p in reversed(prof)]
        ringpts = front + back
        rings = [[Vector((p.x, p.y, z)) for p in ringpts] for z in (.27, .9, 1.5, 2.1, h)]
        b.loft(rings, slot, angle=30)
    corrug((-2.72, -D / 2 + .09, 0), (2.72, -D / 2 + .09, 0), 12, H - .27, .085, 'metal_painted')
    corrug((2.72, D / 2 - .09, 0), (-2.72, D / 2 - .09, 0), 12, H - .27, .085, 'metal_painted')
    corrug((-W / 2 + .09, D / 2 - .28, 0), (-W / 2 + .09, -D / 2 + .28, 0), 5, H - .27, .07, 'rust')
    for sg in (1, -1):
        b.box((.12, 1.18, 2.46), (W / 2 - .1, sg * .61, 1.5), 'metal_painted', bevel=.035, max_edge=.5)
        for y in (.3, .86):
            b.rod((W / 2 + .01, sg * y, .25), (W / 2 + .01, sg * y, 2.75), .035, 'steel', 8)
            for z in (.45, 2.55):
                b.box((.09, .16, .1), (W / 2 - .01, sg * y, z), 'metal_plate', bevel=.01)
            b.box((.05, .34, .07), (W / 2 + .035, sg * (y + .1), 1.3), 'brass', bevel=.012)
    for i in range(10):
        b.box((.34, D - .5, .07), (-2.45 + i * .545, 0, H - .09), 'metal_painted', bevel=.02, max_edge=.6)
    b.box((W - .4, D - .3, .1), (0, 0, H - .15), 'metal_painted', bevel=.02, max_edge=.5)
    b.box((W - .4, D - .3, .14), (0, 0, .14), 'rust', bevel=.02, max_edge=.5)
    b.box((1.2, .04, .5), (-1.4, -D / 2 - .02, 1.9), 'brass', bevel=.012)
    b.box((.3, .06, .12), (2.2, -D / 2 - .02, 2.45), 'glow2', bevel=.012)
    snowcap(b, (-1.2, .1, H - .05), (3.0, 2.4, .3))

def engine_bell(b):
    """10 m nozzle standing on its mouth"""
    def prof(off):
        return [(4.3 + off, 0), (3.95 + off, 1.2), (3.3 + off, 2.8), (2.4 + off, 4.4), (1.55 + off, 5.8), (1.25 + off, 6.6), (1.55 + off, 7.3)]
    outer = prof(0)
    inner = [(r - .22, z) for r, z in reversed(prof(0))]
    b.lathe(outer + inner, 'metal_plate', 48, closed=True, max_edge=.9, angle=40)
    b.lathe([(4.28, -.02), (4.55, .12), (4.5, .45), (4.15, .55)], 'brass', 48, closed=True, bevel=.04)
    for r, z in ((3.8, 1.6), (2.9, 3.5), (1.95, 5.1)):
        b.lathe([(r - .08, z - .18), (r + .24, z - .12), (r + .2, z + .14), (r - .14, z + .2)], 'steel', 48, closed=True, bevel=.03)
        b.bolts([(cos(i * pi / 12) * (r + .25), sin(i * pi / 12) * (r + .25), z) for i in range(24)], .08, (0, 0, 1))
    n = 40 if b.hi else 14
    for i in range(n):
        a = i * 2 * pi / n
        b.tube([(cos(a) * (r + .03), sin(a) * (r + .03), z) for r, z in outer[:6]], .085, 'rust' if i % 8 == 0 else 'metal_painted', sides=5, max_edge=1.6)
    b.lathe([(3.2, 2.9), (.9, 6.0), (0, 6.2)], 'glow', 32)
    b.lathe([(1.5, 7.1), (1.95, 7.3), (1.95, 8.0), (1.6, 8.3), (1.6, 8.8), (1.0, 9.3), (0, 9.4)], 'metal_painted', 28, bevel=.08)
    for i in range(4):
        a = i * pi / 2 + pi / 4
        d = Vector((cos(a), sin(a), 0))
        b.rod(d * 3.2 + Vector((0, 0, 3.3)), d * 2.3 + Vector((0, 0, 9.3)), .2, 'steel', 10)
        b.rod(d * 3.2 + Vector((0, 0, 3.3)), d * 2.8 + Vector((0, 0, 6.1)), .3, 'brass', 10)
        b.box((.8, .8, .5), tuple(d * 2.3 + Vector((0, 0, 9.5))), 'metal_plate', rot=(0, 0, math.degrees(a)), bevel=.1)
        b.tube([d * 1.8 + Vector((0, 0, 7.6)), d * 2.5 + Vector((0, 0, 6.6)), d * 2.3 + Vector((0, 0, 5.4)), d * 1.7 + Vector((0, 0, 5.3))], .25, 'rubber', sides=10)
    b.box((5.0, 5.0, .4), (0, 0, 9.8), 'metal_plate', bevel=.1, max_edge=1.0)
    for i in range(3):
        a = i * 2.1
        b.lathe([(0, -.55), (.4, -.4), (.55, 0), (.4, .4), (0, .55)], 'brass', 16, mat=M((cos(a) * 1.9, sin(a) * 1.9, 8.6)))
    snowcap(b, (1.2, .8, 10.0), (3.0, 3.2, .45))

PIECES = {
    'hull_rib': dict(fn=hull_rib, size=(30, None, None), budget=25000, view=(.35, -1, .2)),
    'hull_wreck': dict(fn=hull_wreck, size=(40, None, None), budget=25000, view=(.7, -1, .5)),
    'crane_tower': dict(fn=crane_tower, size=(None, 45, None), budget=25000, view=(.45, -1, .2)),
    'crane_hook': dict(fn=crane_hook, size=(6, 6, 4), origin='centre', budget=12000, fit=True),
    'scaffold': dict(fn=scaffold, size=(None, 12, None), budget=25000),
    'container': dict(fn=container, size=(6, 3, 3), budget=12000),
    'engine_bell': dict(fn=engine_bell, size=(None, 10, None), budget=25000),
}
if __name__ == '__main__':
    run_group('w2', PIECES)
