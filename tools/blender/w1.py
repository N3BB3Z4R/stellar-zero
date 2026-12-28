"""World 1, Arrecife de nubes."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from shared import ring

def knobby(b, pts, radii, slot='coral', sides=10, knobs=0.22, seed=0, spots=True):
    """irregular coral trunk: catmull path resampled, lumpy radius, polyps"""
    pts = [Vector(p) for p in pts]
    n = len(pts) - 1
    seg = (4 if b.hi else 2)
    path, rad = [], []
    for i in range(n):
        p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(n, i + 2)]
        for k in range(seg + (i == n - 1)):
            t = k / seg
            t2, t3 = t * t, t * t * t
            path.append(((p1 * 2) + (p2 - p0) * t + (p0 * 2 - p1 * 5 + p2 * 4 - p3) * t2 + (p1 * 3 - p0 - p2 * 3 + p3) * t3) * .5)
            rad.append(lerp(radii[i], radii[i + 1], t))
    rad = [r * (1 + knobs * noise.noise(Vector((i * .55, seed * 3.7, 0))) + .08 * sin(i * 1.9)) for i, r in enumerate(rad)]
    b.tube(path, rad, slot, sides=sides, angle=55)
    return path, rad

def tipball(b, p, r, slot='coral'):
    v, f = b.ico(2 if b.hi and r > .3 else 1)
    b.add([q * r * (1 + .18 * noise.noise(q * 2.3)) for q in v], f, slot, mat=M(tuple(p)), angle=60)

def branch(b, p, d, length, r, depth, rng, plane=None, slot='coral', sides=7, tips=None):
    d = Vector(d).normalized()
    pts = [Vector(p)]
    cur = d.copy()
    for k in range(3):
        j = Vector((rng.uniform(-.35, .35), rng.uniform(-.35, .35), rng.uniform(-.1, .45)))
        if plane is not None:
            j -= plane * j.dot(plane) * .85
        cur = (cur + j * .75).normalized()
        pts.append(pts[-1] + cur * (length / 3))
    knobby(b, pts, [r, r * .85, r * .7, r * .55], slot, sides if depth > 1 else (5 if depth else 4), .2, rng.randrange(99))
    if depth > 0:
        for k, m in ((3, 2), (2, 1)):
            for c in range(m):
                nd = cur + Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-.25, .8)))
                if plane is not None:
                    nd -= plane * nd.dot(plane) * .9
                branch(b, pts[k], nd, length * rng.uniform(.6, .78), r * (.55 if k == 3 else .45), depth - 1, rng, plane, slot, sides, tips)
    else:
        tipball(b, pts[-1], r * .85, tips or slot)

def coral_arch(b):
    rng = random.Random(5)
    def arc_pt(t, dy=0.0, k=1.0):
        a = pi * (1 - t)
        return Vector((11 * cos(a) * k, dy + 1.0 * sin(t * 7), 17.5 * max(0, sin(a)) ** .8 * k))
    n = 12
    for dy, r0, seed, slot in ((0, 2.2, 1, 'coral'), (1.1, 1.1, 2, 'coral'), (-1.0, .75, 3, 'rock')):
        pts = [arc_pt(i / n, dy * cos(i * 1.3), 1 + .045 * sin(i * 2.1 + seed)) for i in range(n + 1)]
        radii = [r0 * (1 - .5 * sin(pi * i / n)) for i in range(n + 1)]
        knobby(b, pts, radii, slot, 14 if seed == 1 else 9, .3, seed)
    for i in range(13):
        t = .07 + .86 * i / 12
        p = arc_pt(t)
        out = (p - Vector((0, 0, 3))).normalized()
        side = Vector((0, rng.choice((-1, 1)), 0))
        d = out + side * rng.uniform(.1, .8) + Vector((0, 0, rng.uniform(0, .6)))
        branch(b, p, d, rng.uniform(2.4, 4.6), rng.uniform(.34, .55), 2 if i % 2 == 0 else 1, rng, tips='glow2' if i % 4 == 1 else None)
    for i in range(5):
        t = .2 + .15 * i
        p = arc_pt(t)
        q = p + Vector((rng.uniform(-.6, .6), rng.uniform(-1, 1), -rng.uniform(2.5, 5.5)))
        b.tube([p, p.lerp(q, .5) + Vector((.4, 0, 0)), q], [.14, .08, .03], 'moss', sides=5)
        tipball(b, q, .2, 'glow')
    for sg in (1, -1):
        for _ in range(5):
            s = rng.uniform(2.0, 4.6)
            b.rock((s, s, s * .7), (sg * 11 + rng.uniform(-2, 2), rng.uniform(-2.2, 2.2), s * .2), 'rock', sub=3, facets=12)
        for k in range(4):
            x = sg * 11 + rng.uniform(-2.6, 2.6)
            y = rng.uniform(-2.8, 2.8)
            for j in range(4):
                b.tube([(x + j * .3, y, .5), (x + j * .5, y + (j - 2) * .2, 1.4 + j * .35), (x + j * .8 - .5, y + (j - 2) * .5, 2.3 + j * .5)], [.2, .15, .11], 'coral', sides=6)

def coral_fan(b):
    rng = random.Random(21)
    plane = Vector((0, 1, 0))
    knobby(b, [(0, 0, 0), (.3, 0, 1.2), (-.1, 0, 2.6)], [1.0, .75, .55], 'coral', 14, .25, 1)
    for a, L in ((-62, 3.6), (-30, 4.4), (0, 4.8), (30, 4.3), (63, 3.5)):
        d = (sin(radians(a)), rng.uniform(-.1, .1), cos(radians(a)))
        branch(b, (0, rng.uniform(-.15, .15), 2.2), d, L, .4, 2, rng, plane, tips='glow2' if a == 30 else None)
    # net of thin ribs between the branches
    base = Vector((0, 0, 2.0))
    def fan(a, r):
        return base + Vector((sin(a) * r * 1.0, .12 * sin(a * 5 + r), cos(a) * r))
    for r in (2.4, 3.6, 4.8, 6.0, 7.2):
        b.tube([fan(radians(-66 + 132 * i / 30), r * (1 + .07 * noise.noise(Vector((i * .4, r, 0))))) for i in range(31)], .055, 'coral', sides=5)
    for i in range(27):
        a = radians(-66 + 132 * i / 26)
        b.tube([fan(a + .025 * sin(k * 2 + i), 1.4 + k * 1.1) for k in range(7 if abs(a) < .7 else 6)], .04, 'coral', sides=4)
    for _ in range(5):
        s = rng.uniform(1.0, 2.4)
        b.rock((s, s, s * .65), (rng.uniform(-1.8, 1.8), rng.uniform(-1.2, 1.2), s * .15), 'rock', sub=3, facets=12)

def islet(b, seed, W, D, H, lobes):
    rng = random.Random(seed)
    off = Vector((rng.uniform(-30, 30), rng.uniform(-30, 30), rng.uniform(-30, 30)))
    n = 96 if b.hi else 32
    def rim(a):
        return (1 + .22 * fbm(Vector((cos(a) * 1.6, sin(a) * 1.6, seed)), 4) + .07 * sin(a * lobes + seed))
    levels = [(0.0, .12), (.012, .55), (.008, .85), (0.0, .97), (-.015, 1.02), (-.05, 1.0), (-.09, .93), (-.10, .97), (-.17, .92), (-.19, .80),
              (-.24, .83), (-.33, .72), (-.35, .60), (-.42, .63), (-.53, .46), (-.55, .38), (-.62, .40), (-.75, .24), (-.88, .13), (-1.0, .03)]
    if b.hi:
        fine = []
        for (z0, r0), (z1, r1) in zip(levels, levels[1:]):
            fine += [(z0, r0), (lerp(z0, z1, .5), lerp(r0, r1, .5))]
        levels = fine + [levels[-1]]
    rings = []
    for li, (z, r) in enumerate(levels):
        ring_ = []
        for j in range(n):
            a = 2 * pi * j / n
            p = Vector((cos(a) * r, sin(a) * r, z))
            d, _ = noise.voronoi(Vector((cos(a) * 3.4, sin(a) * 3.4, z * 3.5)) + off)
            k = rim(a) * (1 + .16 * fbm(p * 3.2 + off, 4) - .14 * max(0, 1 - (d[1] - d[0]) * 5) * (z < -.04))
            zz = z * H + (H * .025 * fbm(p * 5 + off, 3) if z < -.02 else .8 * fbm(p * 3 + off, 3))
            x, y = cos(a) * r * k * W / 2, sin(a) * r * k * D / 2
            if z < -.3:
                x += (-z - .3) * W * .1 * sin(seed)
            ring_.append(Vector((x, y, zz)))
        rings.append(ring_)
    def slot_at(c, nn):
        if nn.z > .7 and c.z > -H * .12:
            return 'moss' if noise.noise(c * .11 + off) > -.25 else 'sandstone'
        if c.z > -H * .08:
            return 'sandstone'
        return 'basalt' if noise.noise(Vector((c.z * .35, seed, 0))) > .15 else 'rock'
    b.loft(rings, 'rock', slot_fn=slot_at, angle=34, tint=.5)
    def zrim(a, r):
        return rim(a) * r
    # hanging roots
    for i in range(30):
        a = rng.uniform(0, 2 * pi)
        r = rng.uniform(.35, .98)
        z = interp([(.03, -1.0), (.24, -.75), (.46, -.53), (.72, -.33), (.92, -.17), (1.0, -.05)], r)
        p = Vector((cos(a) * zrim(a, r) * W / 2 * .97, sin(a) * zrim(a, r) * D / 2 * .97, z * H + .8))
        L = rng.uniform(.18, .55) * H * (1 + z * .5)
        pts = [p]
        for k in range(1, 6):
            pts.append(p + Vector((cos(a) * sin(k * .5) * 1.6 + rng.uniform(-.7, .7), sin(a) * sin(k * .5) * 1.6 + rng.uniform(-.7, .7), -L * k / 5)))
        r0 = rng.uniform(.12, .36)
        b.tube(pts, [r0 * (1 - k / 5.6) for k in range(6)], 'moss' if i % 3 == 0 else 'rust', sides=6)
        if i % 7 == 0:
            tipball(b, pts[-1], .4, 'glow')
    # hanging boulders
    for i in range(5):
        a = i * 1.3 + seed
        s = rng.uniform(2.0, 4.2)
        b.rock((s, s, s * 1.3), (cos(a) * W * .2, sin(a) * D * .2, -H * rng.uniform(.62, .95)), 'basalt', sub=3, facets=16)
    # top dressing: rocks, corals, shrubs
    for i in range(14):
        a = rng.uniform(0, 2 * pi)
        r = rng.uniform(.45, .85)
        x, y = cos(a) * r * rim(a) * W / 2, sin(a) * r * rim(a) * D / 2
        base = Vector((x, y, H * .02))
        if i % 3 == 0:
            s = rng.uniform(2.0, 4.5)
            b.rock((s, s * 1.2, s * .9), (x, y, H * .02), 'rock', sub=2 if s < 3.4 else 3, facets=14)
        elif i % 3 == 1:
            for k in range(3):
                branch(b, base, (rng.uniform(-.6, .6), rng.uniform(-.6, .6), 1), rng.uniform(1.6, 3.2), .28, 1, rng, sides=7, tips='glow2' if i % 6 == 1 else None)
        else:
            for k in range(9):
                aa = k * 2 * pi / 9
                d = Vector((cos(aa), sin(aa), 0))
                b.tube([base, base + d * 1.0 + Vector((0, 0, 1.6)), base + d * 2.2 + Vector((0, 0, 1.3))], [.2, .11, .02], 'moss', sides=5)

def islet_a(b): islet(b, 4, 40, 36, 26, 5)
def islet_b(b): islet(b, 9, 42, 30, 34, 3)

def organ_tubes(b):
    rng = random.Random(8)
    for i in range(7):
        s = rng.uniform(2.0, 3.8)
        b.rock((s, s, s * .6), (rng.uniform(-3, 3), rng.uniform(-1.8, 1.8), s * .15), 'rock', sub=2, facets=14)
    hs = [6.0, 8.4, 11.2, 14.8, 12.6, 9.6, 7.0, 5.0, 4.0]
    xs = [-3.8, -2.85, -1.75, -.45, .9, 2.1, 3.15, -1.0, 1.7]
    ys = [.2, 0, .1, .35, .1, -.05, .15, -1.3, -1.25]
    for i, (h, x, y) in enumerate(zip(hs, xs, ys)):
        r = .34 + .018 * h
        slot = 'coral' if i % 3 == 0 else ('brass' if i % 3 == 1 else 'sandstone')
        lean = x * .035
        def at(z):
            return (x + lean * z / h * 2, y, z)
        def tube_ring(prof, sl, **kw):
            b.lathe(prof, sl, 24, mat=M((x + lean * 2 * .8, y, 0)), **kw)
        b.lathe([(r * 1.25, .2), (r * 1.3, 1.0), (r, 1.3), (r, h - .5), (r * 1.18, h - .3), (r * 1.22, h), (r * .94, h + .05), (r * .86, h - .9), (0, h - 1.0)],
                slot, 18, mat=M((x, y, 0)), bevel=.04, max_edge=1.8)
        for z in (1.5, h * .55, h - .75):
            b.lathe([(r - .02, z - .14), (r + .09, z - .08), (r + .09, z + .08), (r - .02, z + .14)], 'brass' if slot != 'brass' else 'metal_plate', 18, mat=M((x, y, 0)), bevel=0)
        mz = 2.1 + (i % 3) * .25
        b.box((r * 1.15, .12, .3), (x, y - r - .02, mz), 'glow', bevel=.04)
        b.box((r * 1.45, .3, .14), (x, y - r - .1, mz + .27), 'metal_plate', rot=(22, 0, 0), bevel=.03)
        b.box((r * 1.45, .22, .1), (x, y - r - .07, mz - .22), 'metal_plate', bevel=.02)
        for k in range(1, int((h - 4) / 2.4) + 1):
            b.cyl(.09, .1, (x, y - r - .01, 3.0 + k * 2.2), 'rubber', rot=(90, 0, 0), segs=8, bevel=0)
        if i % 2 == 0:
            b.lathe([(r * 1.5, h + .55), (r * .9, h + .9), (0, h + 1.15)], 'metal_painted', 16, mat=M((x, y, 0)), bevel=.02)
            for k in range(3):
                a = k * 2.09
                b.rod((x + cos(a) * r, y + sin(a) * r, h - .1), (x + cos(a) * r * 1.2, y + sin(a) * r * 1.2, h + .65), .045, 'brass', 6)
    for z in (3.6, 5.2):
        b.tube([(x, y + .42, z + .1 * sin(x * 2)) for x, y in zip(xs[:7], ys[:7])], .11, 'metal_plate', sides=8, max_edge=.8)
    for k in range(3):
        x = -3 + k * 2.6
        b.tube([(x, -1.4, .4), (x + .6, -1.9, 1.6), (x + .3, -1.2, 2.7), (x + .7, -.6, 3.0)], [.3, .24, .18, .13], 'coral', sides=8)
        branch(b, (x * 1.15, -1.5, .5), (x * .2, -.6, 1), 1.5, .2, 0, rng, sides=7)

PIECES = {
    'coral_arch': dict(fn=coral_arch, size=(None, 25, None), budget=25000, fit=False, view=(.35, -1, .15)),
    'coral_fan': dict(fn=coral_fan, size=(None, 12, None), budget=12000, view=(.25, -1, .12)),
    'islet_a': dict(fn=islet_a, size=(44, None, None), origin='top', budget=25000, view=(.6, -1, .28)),
    'islet_b': dict(fn=islet_b, size=(50, None, None), origin='top', budget=25000, view=(.4, -1, .28)),
    'organ_tubes': dict(fn=organ_tubes, size=(None, 15, None), budget=12000, view=(.35, -1, .2)),
}
if __name__ == '__main__':
    run_group('w1', PIECES)
