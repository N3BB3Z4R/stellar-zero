"""World 5, Forja."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from shared import ring, lamp

def flange(b, p, r, axis, slot='metal_plate'):
    """pipe flange with bolts, centred at p, normal = axis"""
    q = Vector(axis).normalized().to_track_quat('Z', 'Y')
    mat = Matrix.Translation(Vector(p)) @ q.to_matrix().to_4x4()
    b.lathe([(r * 1.32, -r * .16), (r * 1.32, r * .16)], slot, 16, mat=mat, bevel=r * .05)
    if b.hi:
        b.bolts([mat @ Vector((cos(i * pi / 4) * r * 1.16, sin(i * pi / 4) * r * 1.16, r * .17)) for i in range(8)], r * .09, axis)

def ladder(b, x, y, z0, z1, w=.6, face=(0, -1, 0)):
    side = Vector(face).cross(Vector((0, 0, 1))).normalized() * w / 2
    c = Vector((x, y, 0))
    for s in (side, -side):
        b.beam(c + s + Vector((0, 0, z0)), c + s + Vector((0, 0, z1)), .09, 'steel', bevel=0)
    n = int((z1 - z0) / (.45 if b.hi else 1.4))
    for i in range(n):
        z = z0 + (i + .5) * (z1 - z0) / n
        b.beam(c + side + Vector((0, 0, z)), c - side + Vector((0, 0, z)), .05, 'steel', bevel=0)

def railing(b, pts, h=1.1, closed=False):
    pts = [Vector(p) for p in pts]
    for p in pts:
        b.beam(p, p + Vector((0, 0, h)), .09, 'metal_plate', bevel=0)
    for k in (h, h * .55):
        b.tube([p + Vector((0, 0, k)) for p in pts], .05, 'steel', sides=5, closed=closed)

def press_head(b):
    b.box((5.7, 4.7, 1.0), (0, 0, .85), 'metal_plate', bevel=.16, max_edge=.7)
    for i in range(5):
        for j in range(4):
            b.box((.85, .9, .36), (-2.2 + i * 1.1, -1.65 + j * 1.1, .18), 'steel', taper=(1.2, 1.2), bevel=.05)
    b.box((6.0, 5.0, .34), (0, 0, 1.52), 'steel', bevel=.09, max_edge=.7)
    for i in range(12):
        b.box((.24, .05, .26), (-2.75 + i * .5, -2.52, 1.52), 'glow2' if i % 2 == 0 else 'rubber', rot=(0, 35, 0), bevel=.01)
        b.box((.24, .05, .26), (-2.75 + i * .5, 2.52, 1.52), 'glow2' if i % 2 == 0 else 'rubber', rot=(0, 35, 0), bevel=.01)
    b.box((5.0, 4.0, 1.9), (0, 0, 2.6), 'metal_painted', taper=(.78, .8), bevel=.2, max_edge=.6)
    for sg in (1, -1):
        for x in (-1.6, -.55, .55, 1.6):
            b.prism([(-.12, 1.68), (.12, 1.68), (.08, 3.5), (-.08, 3.5)], .55, 'metal_plate', mat=M((x * .9, sg * 1.85, 0), (sg * 12, 0, 0)), bevel=.035)
        b.box((.5, 2.2, 1.0), (sg * 2.75, 0, 2.2), 'rust', bevel=.1)
        b.cyl(.34, .5, (sg * 2.75, 0, 2.2), 'brass', rot=(0, 90, 0), segs=16)
        b.cyl(.16, .2, (sg * 2.95, 0, 2.2), 'glow', rot=(0, 90, 0), segs=12)
    b.lathe([(1.7, 3.55), (1.55, 3.9), (1.15, 4.0), (1.15, 4.5), (1.3, 4.55), (1.3, 4.85), (.95, 4.9), (.95, 6.0)], 'metal_plate', 32, bevel=.04)
    b.lathe([(.98, 5.0), (1.08, 5.1), (1.08, 5.3), (.98, 5.4)], 'brass', 32, bevel=.02)
    b.bolts([(cos(i * pi / 6) * 1.5, sin(i * pi / 6) * 1.5, 3.92) for i in range(12)], .11)
    b.bolts([(i * 2.75, j * 2.25, 1.72) for i in (-1, 0, 1) for j in (-1, 1)], .13)
    for sg in (1, -1):
        b.tube([(sg * 1.2, -1.2, 3.55), (sg * 1.6, -1.5, 4.3), (sg * 1.3, -.9, 5.1), (sg * .9, -.3, 5.2)], .13, 'rubber', sides=10)

def press_frame(b):
    for sg in (1, -1):
        x = sg * 4.25
        b.box((1.5, 3.0, .9), (x, 0, .45), 'concrete', bevel=.16, max_edge=.8)
        for y in (-.62, .62):
            b.box((1.3, .24, 13.6), (x, y, 7.7), 'metal_painted', bevel=.05, max_edge=1.0)
        b.box((.3, 1.1, 13.6), (x, 0, 7.7), 'metal_plate', bevel=.04, max_edge=1.0)
        for i in range(11):
            z = 1.6 + i * 1.22
            b.box((1.18, 1.0, .12), (x, 0, z), 'metal_plate', bevel=.025)
            b.bolts([(x + j * .42, -.76, z) for j in (-1, 1)], .09, (0, -1, 0))
        b.box((.22, .5, 11.4), (x - sg * .72, 0, 7.0), 'steel', bevel=.05, max_edge=1.0)
        b.box((.1, .12, 8.0), (x - sg * .45, -.8, 7.0), 'glow', bevel=.02, max_edge=1.0)
        for y in (-1, 1):
            b.beam((x + sg * .5, y * 1.35, .7), (x + sg * .35, y * .55, 5.0), .3, 'metal_plate', max_edge=1.0)
        b.box((1.7, 1.9, .5), (x, 0, .98), 'metal_plate', bevel=.1)
        ladder(b, x + sg * .78, -.3, 1.2, 13.6, face=(sg, 0, 0))
    b.box((10.0, 2.4, 1.9), (0, 0, 14.4), 'metal_painted', bevel=.22, max_edge=.9)
    b.box((8.0, 2.55, .7), (0, 0, 14.4), 'metal_plate', bevel=.08, max_edge=.9)
    for i in range(9):
        b.box((.3, .1, .5), (-3.2 + i * .8, -1.3, 14.4), 'glow2' if i % 2 == 0 else 'brass', rot=(0, 30, 0), bevel=.02)
    b.lathe([(1.15, 15.35), (1.15, 15.55), (.85, 15.6), (.85, 15.85), (.5, 16.0), (0, 16.0)], 'metal_plate', 28, bevel=.04)
    b.lathe([(.9, 12.4), (.9, 13.45), (1.1, 13.47), (1.1, 13.5)], 'steel', 28, bevel=.04)
    b.lathe([(.5, 11.6), (.6, 11.75), (.6, 12.4)], 'brass', 28, bevel=.03)
    for sg in (1, -1):
        b.tube([(sg * .9, -.3, 13.0), (sg * 2.2, -.9, 12.7), (sg * 3.2, -1.3, 13.2), (sg * 3.3, -1.25, 13.8)], .13, 'rubber', sides=10)
        b.beam((sg * 3.6, 0, 11.4), (sg * 1.6, 0, 13.5), .36, 'metal_plate', max_edge=1.0)
        lamp(b, (sg * 2.4, -.9, 13.45), 1.0)
        b.cyl(.55, 1.6, (sg * 2.8, .2, 15.55), 'rust', rot=(0, 90, 0), segs=18)
        flange(b, (sg * 3.6, .2, 15.55), .42, (1, 0, 0))

def blade(b, r0=1.3, L=11.0):
    n, m = 22 if b.hi else 10, 24
    rings = []
    for i in range(n + 1):
        t = i / n
        z = lerp(r0, L, t)
        chord = interp([(0, .8), (.12, 1.2), (.35, 2.35), (.65, 2.15), (.88, 1.45), (1, .35)], t)
        th = interp([(0, .75), (.12, .45), (.35, .24), (1, .05)], t)
        tw = radians(lerp(42, 12, t ** .7))
        sweep = .5 * t * t
        ring_ = []
        for j in range(m):
            a = 2 * pi * j / m
            u = cos(a)
            x = chord / 2 * u + sweep
            y = th / 2 * sin(a) * (1 - .55 * (-u if u < 0 else 0)) * (1 + .2 * u) + .12 * chord * (1 - u * u) * t
            ring_.append(Vector((x * cos(tw) - y * sin(tw), x * sin(tw) + y * cos(tw), z)))
        rings.append(ring_)
    b.loft(rings, 'metal_painted', angle=50, slot_fn=lambda c, nn: 'brass' if c.z > r0 + (L - r0) * 19 / n else ('rust' if c.z < r0 + (L - r0) * 3 / n else 'metal_painted'))
    le = [r[m // 2] for r in rings]
    b.tube(le[2:-1], .07, 'steel', sides=8)
    return rings

def propeller_blade(b):
    rings = blade(b)
    b.lathe([(.62, .2), (.62, .65), (.48, .75), (.48, 1.25), (.58, 1.32), (.55, 1.5)], 'metal_plate', 24, bevel=.04)
    b.bolts([(cos(i * pi / 5) * .63, sin(i * pi / 5) * .63, .45) for i in range(10)], .07, (0, 0, 1))
    for k, t in ((3, .2), (8, .3), (13, .4)):
        r = rings[min(k, len(rings) - 1)]
        pts = r[1:len(r) // 2]
        b.tube([p * 1.0 + Vector((0, .02, 0)) for p in pts], .045, 'metal_plate', sides=6)
    tip = rings[-1][0]
    b.lathe([(0, -.1), (.1, 0), (0, .18)], 'glow2', 10, mat=M(tuple(rings[-1][len(rings[-1]) // 4] + Vector((0, 0, .03)))))

def propeller_hub(b):
    mat = M((0, 0, 0), (90, 0, 0))      # local +Z = forward(-Y blender) ; spinner points to the viewer
    b.lathe([(.55, -1.1), (.95, -.95), (1.05, -.75), (1.35, -.7), (1.35, .45), (1.1, .5), (1.05, .65), (.95, .7), (.72, 1.15), (.4, 1.5), (0, 1.68)], 'metal_painted', 48, mat=mat, bevel=.04)
    b.lathe([(1.38, -.58), (1.47, -.5), (1.38, -.42)], 'brass', 48, mat=mat, closed=True)
    b.lathe([(1.38, .2), (1.47, .28), (1.38, .36)], 'brass', 48, mat=mat, closed=True)
    b.lathe([(.98, .66), (1.02, .75), (.9, .78)], 'glow', 48, mat=mat, closed=True)
    for i in range(3):
        a = pi / 2 + i * 2 * pi / 3
        d = Vector((cos(a), 0, sin(a)))
        rot = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        b.lathe([(.66, 1.05), (.66, 1.42), (.56, 1.5)], 'metal_plate', 24, mat=rot, bevel=.03)
        b.bolts([rot @ Vector((cos(j * pi / 4) * .72, sin(j * pi / 4) * .72, 1.34)) for j in range(8)], .06, d)
        a2 = a + pi / 3
        p = Vector((cos(a2) * 1.37, 0, sin(a2) * 1.37))
        b.box((.5, .55, .16), tuple(p), 'metal_plate', rot=(0, -math.degrees(a2) + 90, 0), bevel=.05)
    b.bolts([mat @ Vector((cos(i * pi / 6) * .82, sin(i * pi / 6) * .82, 1.0)) for i in range(12)], .07, (0, -1, .5))
    b.cyl(.4, .5, (0, 1.3, 0), 'steel', rot=(90, 0, 0), segs=24)

def propeller_ring(b):
    n = 24
    for i in range(n):
        a0, a1 = 360 * i / n + .5, 360 * (i + 1) / n - .5
        path = b.arc((0, 0, 0), 12.75, a0, a1, b.segs(7, 3), 'Y')
        b.sweep(path, [(-.9, -.55), (-.62, -.75), (.62, -.75), (.9, -.55), (.9, .55), (.62, .75), (-.62, .75), (-.9, .55)],
                'metal_painted' if i % 3 else 'metal_plate', bevel=.1, bevel_angle=30, max_edge=1.2)
        a = radians(360 * i / n)
        d = Vector((cos(a), 0, sin(a)))
        rot = (0, 90 - 360 * i / n, 0)
        b.box((.7, 2.15, 1.75), tuple(d * 12.8), 'metal_plate', rot=rot, bevel=.14)
        b.bolts([d * 12.8 + Vector((0, -1.1, 0)) + Vector((-d.z, 0, d.x)) * k * .22 for k in (-1, 1)], .09, (0, -1, 0))
        am = a + pi / n
        dm = Vector((cos(am), 0, sin(am)))
        if i % 2 == 0:
            b.box((.5, .12, 1.3), tuple(dm * 12.45 + Vector((0, -.92, 0))), 'glow', rot=(0, 90 - math.degrees(am), 0), bevel=.03)
        else:
            b.box((.5, .14, 1.1), tuple(dm * 12.7 + Vector((0, -.95, 0))), 'brass', rot=(0, 90 - math.degrees(am), 0), bevel=.05)
            b.cyl(.18, .9, tuple(dm * 13.7), 'rust', rot=(0, 90 - math.degrees(am), 0), segs=10)
    for r, y, rad, s in ((12.1, -.45, .1, 'steel'), (13.75, .35, .22, 'rust'), (13.6, -.45, .12, 'rubber'), (12.05, .5, .13, 'brass')):
        ring(b, (0, y, 0), r, rad, s, 'Y', 96, 8)

def furnace(b):
    b.lathe([(8.2, 0), (8.2, .8), (7.0, 1.0), (7.0, 1.6)], 'concrete', 32, bevel=.2, max_edge=1.6)
    prof = [(5.6, 1.5), (6.3, 4.5), (6.5, 8), (5.6, 13), (4.4, 17), (3.6, 19.5), (3.9, 20), (3.9, 21), (3.0, 21.3), (2.8, 22.3), (3.4, 22.8), (3.4, 23.4), (2.6, 23.4), (2.3, 21.5)]
    b.lathe(prof, 'rust', 40, max_edge=1.3, bevel=.08, angle=30)
    for r, z in ((6.0, 2.6), (6.45, 5.6), (6.55, 9.4), (5.85, 12.4), (4.85, 15.4), (3.95, 18.6)):
        b.lathe([(r - .1, z - .3), (r + .18, z - .22), (r + .18, z + .22), (r - .1, z + .3)], 'metal_plate', 40, bevel=.05)
        b.bolts([(cos(i * pi / 10) * (r + .2), sin(i * pi / 10) * (r + .2), z) for i in range(20) if i % 1 == 0], .13, (0, 0, 1))
    b.lathe([(0, 21.8), (2.35, 21.9), (0, 22.2)], 'glow2', 32)
    ring(b, (0, 0, 7.2), 7.6, .55, 'metal_plate', segs=48, sides=14)
    for i in range(10):
        a = i * 2 * pi / 10 + .2
        d = Vector((cos(a), sin(a), 0))
        b.tube([d * 7.6 + Vector((0, 0, 7.2)), d * 7.5 + Vector((0, 0, 5.2)), d * 6.9 + Vector((0, 0, 4.2)), d * 6.0 + Vector((0, 0, 4.0))], [.3, .28, .24, .18], 'brass', sides=10)
        b.beam(d * 7.9 + Vector((0, 0, .9)), d * 7.7 + Vector((0, 0, 6.8)), .45, 'metal_plate', max_edge=1.5)
    for a in (-pi / 2, pi / 2 + .5):
        d = Vector((cos(a), sin(a), 0))
        rz = math.degrees(a) + 90
        b.box((3.2, 1.6, 3.6), tuple(d * 6.0 + Vector((0, 0, 2.9))), 'metal_plate', rot=(0, 0, rz), bevel=.3, max_edge=.9)
        b.box((2.2, .2, 2.4), tuple(d * 6.85 + Vector((0, 0, 2.6))), 'glow2', rot=(0, 0, rz), bevel=.05)
        for k in (-.7, 0, .7):
            b.box((.18, .25, 2.5), tuple(d * 6.95 + Vector((-d.y, d.x, 0)) * k + Vector((0, 0, 2.6))), 'metal_plate', rot=(0, 0, rz), bevel=.03)
    n = 24
    for z, r in ((13.4, 6.9), (20.2, 5.2)):
        b.lathe([(r - 1.6, z), (r, z), (r, z + .2), (r - 1.6, z + .2)], 'metal_plate', 32, closed=True, max_edge=1.6)
        railing(b, [(cos(i * 2 * pi / n) * r, sin(i * 2 * pi / n) * r, z + .2) for i in range(n)], closed=True)
        for i in range(8):
            a = i * pi / 4
            b.beam((cos(a) * (r - .1), sin(a) * (r - .1), z), (cos(a) * (r - 2.0), sin(a) * (r - 2.0), z - 1.6), .25, 'metal_plate')
    ladder(b, 0, -7.0, .8, 13.4, 1.0)
    pts = [(2.0, 1.5, 22.6), (4.5, 3.4, 24.6), (7.0, 5.2, 24.0), (7.8, 5.8, 19), (7.8, 5.8, 3)]
    b.tube(pts, .9, 'metal_painted', sides=16, max_edge=1.6)
    for z in (4.0, 9, 14, 18.5):
        flange(b, (7.8, 5.8, z), .9, (0, 0, 1))
    b.box((3.0, 3.0, 2.4), (7.8, 5.8, 1.9), 'metal_plate', bevel=.3, max_edge=1.0)
    b.tube([(-2.0, 1.0, 22.6), (-3.6, 1.8, 24.2), (-5.6, 2.8, 23.0), (-7.2, 3.6, 16), (-7.4, 3.7, 1)], .45, 'brass', sides=12, max_edge=1.6)

def pipes(b):
    L = 20.0
    for x in (-8.5, 0, 8.5):
        for y in (-1.7, 1.7):
            b.box((.9, .9, .45), (x, y, .22), 'concrete', bevel=.08)
            b.beam((x, y, .4), (x, y, 6.4), .34, 'metal_plate', max_edge=1.0)
        for z in (2.1, 4.2, 6.2):
            b.beam((x, -2.0, z), (x, 2.0, z), .3, 'metal_plate', max_edge=1.0)
        b.beam((x, -1.7, .5), (x, 1.7, 2.0), .14, 'steel')
        b.beam((x, 1.7, 2.3), (x, -1.7, 4.0), .14, 'steel')
    specs = [(-1.2, 2.73, .48, 'rust'), (.1, 2.62, .36, 'metal_painted'), (1.25, 2.85, .58, 'metal_painted'),
             (-1.15, 4.7, .34, 'brass'), (-.15, 4.62, .26, 'steel'), (.95, 4.98, .62, 'rust'),
             (-.7, 6.8, .44, 'metal_painted'), (.5, 6.65, .29, 'rust'), (1.35, 6.58, .22, 'brass')]
    for y, z, r, slot in specs:
        b.cyl(r, L - b.rng.uniform(0, .4), (0, y, z), slot, rot=(0, 90, 0), segs=14, bevel=r * .1, max_edge=2.4)
        for x in (-9.6, -4.4 + b.rng.uniform(-1, 1), 4.4 + b.rng.uniform(-1.5, 1.5), 9.6):
            flange(b, (x, y, z), r, (1, 0, 0))
        for x in (-8.5, 0, 8.5):
            b.tube(b.arc((x, y, z), r + .05, 0, 180, 8, 'X'), .05, 'steel', sides=4)
    for x, y, z, r in ((-6.3, -1.2, 2.73, .48), (2.8, .95, 4.98, .62), (6.2, -1.15, 4.7, .34)):
        b.cyl(r * 1.3, r * 1.7, (x, y, z), 'metal_plate', rot=(0, 90, 0), segs=16)
        b.rod((x, y, z + r), (x, y, z + r + .75), .09, 'steel', 8)
        ring(b, (x, y, z + r + .75), .42, .06, 'glow2', 'Z', 20, 6)
        for k in range(2):
            b.beam((x - .4 * (k == 0), y - .4 * k, z + r + .75), (x + .4 * (k == 0), y + .4 * k, z + r + .75), .06, 'steel')
    b.tube([(3.0, -1.2, 2.73), (3.0, -2.3, 2.9), (3.0, -2.3, 5.6), (3.0, -1.15, 6.7), (3.0, -.7, 6.8)], .2, 'brass', sides=10, max_edge=1.0)
    for x in (-5, 1.5, 7):
        b.box((.6, .2, .4), (x, -2.0, 4.2), 'glow', bevel=.05)
    b.box((1.8, 1.0, 1.9), (-3.2, -1.3, .95), 'metal_painted', bevel=.14, max_edge=.5)
    b.greebles((-4.0, -1.81, .3), (1.6, 0, 0), (0, 0, 1.4), 10, .28)

def chimney(b):
    b.box((9, 9, 2.4), (0, 0, 1.2), 'concrete', bevel=.4, max_edge=1.6)
    b.lathe([(4.2, 2.3), (4.2, 4), (3.7, 4.4)], 'metal_plate', 8, bevel=.15, max_edge=1.8, phase=pi / 8)
    b.lathe([(3.4, 4.3), (2.9, 16), (2.55, 28), (2.3, 38), (2.15, 47), (2.6, 47.8), (2.6, 49.4), (2.9, 49.6), (2.9, 50), (2.0, 50), (1.8, 46)], 'concrete', 28, max_edge=1.9, bevel=.08)
    for z in (9, 16, 22, 28, 33, 38, 43):
        r = interp([(4.3, 3.4), (16, 2.9), (28, 2.55), (38, 2.3), (47, 2.15)], z)
        b.lathe([(r - .05, z - .28), (r + .16, z - .2), (r + .16, z + .2), (r - .05, z + .28)], 'rust', 28, bevel=.04)
    for z in (20, 36, 45.5):
        r = interp([(4.3, 3.4), (16, 2.9), (28, 2.55), (38, 2.3), (47, 2.15)], z)
        b.lathe([(r, z), (r + 1.3, z), (r + 1.3, z + .18), (r, z + .18)], 'metal_plate', 24, closed=True)
        n = 16
        railing(b, [(cos(i * 2 * pi / n) * (r + 1.25), sin(i * 2 * pi / n) * (r + 1.25), z + .18) for i in range(n)], closed=True)
        for i in range(8):
            a = i * pi / 4
            b.beam((cos(a) * (r + 1.1), sin(a) * (r + 1.1), z), (cos(a) * r, sin(a) * r, z - 1.4), .2, 'metal_plate')
        for i in range(4):
            a = i * pi / 2 + .5
            b.lathe([(0, -.3), (.26, 0), (0, .34)], 'glow2', 8, mat=M((cos(a) * (r + 1.35), sin(a) * (r + 1.35), z + .5)))
    for z0, z1 in ((4.4, 20), (20, 36), (36, 45.5)):
        ladder(b, 0, -interp([(4.3, 3.5), (16, 3.0), (28, 2.65), (47, 2.3)], (z0 + z1) / 2) - .2, z0, z1 + 1, .8)
    b.tube([(3.9, 0, 1.5), (3.6, 0, 6), (3.05, 0, 20), (2.5, 0, 38), (2.35, 0, 47)], .34, 'metal_painted', sides=10, max_edge=2.0)
    ring(b, (0, 0, 49.7), 2.45, .2, 'glow2', segs=28, sides=8)

def gear(b):
    """axis Y (glTF Z), centred"""
    N = 24
    Ro, Rr = 4.0, 3.45
    def pol(r, a):
        return (r * cos(a), r * sin(a))
    for i in range(N):
        a0, st = 2 * pi * i / N, 2 * pi / N
        poly = [pol(2.75, a0), pol(Rr, a0), pol(Rr, a0 + st * .14), pol(Ro, a0 + st * .28), pol(Ro, a0 + st * .62),
                pol(Rr, a0 + st * .78), pol(Rr, a0 + st), pol(2.75, a0 + st)]
        b.prism(poly, 1.0, 'metal_plate' if i % 6 else 'rust', bevel=.07, bevel_angle=25, max_edge=.55)
    for y in (-.56, .56):
        ring(b, (0, y, 0), 3.08, .09, 'brass', 'Y', 64, 8)
        b.bolts([(cos(i * pi / 12) * 2.92, y, sin(i * pi / 12) * 2.92) for i in range(24) if i % 2 == 0], .1, (0, 1 if y > 0 else -1, 0))
    for i in range(6):
        a = i * pi / 3
        d = Vector((cos(a), 0, sin(a)))
        b.beam(d * 1.0, d * 2.85, .62, 'metal_painted', h=.62, max_edge=.55)
        b.beam(d * 1.1 + Vector((0, -.36, 0)), d * 2.7 + Vector((0, -.36, 0)), .18, 'steel', h=.12)
        b.beam(d * 1.1 + Vector((0, .36, 0)), d * 2.7 + Vector((0, .36, 0)), .18, 'steel', h=.12)
    mat = M((0, 0, 0), (90, 0, 0))
    b.lathe([(.55, -.85), (1.05, -.8), (1.25, -.62), (1.25, .62), (1.05, .8), (.55, .85)], 'metal_painted', 36, mat=mat, bevel=.05, closed=True)
    b.lathe([(.5, -.95), (.62, -.9), (.62, .9), (.5, .95)], 'steel', 36, mat=mat, closed=True, bevel=.02)
    for y in (-.83, .83):
        b.bolts([(cos(i * pi / 4) * .88, y, sin(i * pi / 4) * .88) for i in range(8)], .11, (0, 1 if y > 0 else -1, 0))
        ring(b, (0, y * .98, 0), 1.1, .035, 'glow', 'Y', 48, 6)

PIECES = {
    'press_head': dict(fn=press_head, size=(6, 6, 5), budget=12000),
    'press_frame': dict(fn=press_frame, size=(10, 16, None), budget=25000, view=(.45, -1, .2)),
    'propeller_blade': dict(fn=propeller_blade, size=(None, None, None), origin='centre', budget=12000, view=(.3, -1, .1)),
    'propeller_hub': dict(fn=propeller_hub, size=(None, None, None), origin='centre', budget=12000, view=(.55, -1, .3)),
    'propeller_ring': dict(fn=propeller_ring, size=(28, 28, None), origin='centre', budget=25000, view=(.35, -1, .15)),
    'furnace': dict(fn=furnace, size=(None, 25, None), budget=25000),
    'pipes': dict(fn=pipes, size=(20, None, None), budget=25000),
    'chimney': dict(fn=chimney, size=(None, 50, None), budget=25000, view=(.75, -1, .25)),
    'gear': dict(fn=gear, size=(8, 8, None), origin='centre', budget=12000, view=(.45, -1, .2)),
}
if __name__ == '__main__':
    run_group('w5', PIECES)
