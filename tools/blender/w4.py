"""World 4, Cinturon."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from shared import ring, lamp
from w5 import ladder, railing, flange

def asteroid(b, shape):
    sub = 6 if b.hi else 4
    v, f = b.ico(6 if b.hi else 5)
    r = random.Random(shape * 977)
    off = Vector((r.uniform(-30, 30), r.uniform(-30, 30), r.uniform(-30, 30)))
    def rv():
        return Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized()
    cfg = {
        1: dict(sc=(10, 8.6, 9), planes=9, k=(.72, .95), noise=.16, craters=13, cr=(.14, .42)),
        2: dict(sc=(13.5, 7, 6.6), planes=12, k=(.7, .96), noise=.11, craters=8, cr=(.14, .35)),
        3: dict(sc=(9.5, 9, 12), planes=30, k=(.55, .82), noise=.04, craters=3, cr=(.12, .24)),
        4: dict(sc=(11.5, 10.5, 6.2), planes=14, k=(.7, .94), noise=.09, craters=7, cr=(.1, .25)),
    }[shape]
    planes = [(rv(), r.uniform(*cfg['k'])) for _ in range(cfg['planes'])]
    craters = [(rv(), r.uniform(*cfg['cr'])) for _ in range(cfg['craters'])]
    if shape == 4:
        craters.insert(0, (Vector((.15, -.45, .88)).normalized(), .78))
    out = []
    for p in v:
        d = p.copy()
        q = p * (1 + .22 * noise.noise(p * 1.3 + off))
        for n, k in planes:
            e = q.dot(n) - k
            if e > 0:
                q -= n * e * .92
        for c, rad in craters:
            t = (d - c).length / rad
            if t < 1.4:
                depth = .34 if rad < .6 else .6
                q += d * (-(1 - min(t, 1) ** 2) * depth * rad + .09 * rad * math.exp(-((t - 1) / .15) ** 2))
        q += d * cfg['noise'] * fbm(d * 2.3 + off, 5)
        q += d * .018 * fbm(d * 9 + off, 3)
        if shape == 2:
            waist = 1 - .42 * math.exp(-((d.x - .12) / .22) ** 2)
            q.y *= waist
            q.z *= waist
            q.z += .28 * d.x * d.x
        if shape == 3:
            q += d * .12 * max(0, noise.noise(d * 3.1 + off))
        out.append(Vector((q.x * cfg['sc'][0], q.y * cfg['sc'][1], q.z * cfg['sc'][2])))
    def slot_at(c, n):
        k = noise.noise(c * .17 + off)
        return 'basalt' if k < -.22 else ('ice' if shape == 3 and k > .35 else 'rock')
    b.add(out, f, 'rock', angle=31, slot_fn=slot_at)
    # a few embedded boulders
    for i in range(7):
        d = rv()
        k = min(range(len(v)), key=lambda j: -v[j].dot(d))
        s = r.uniform(1.2, 2.8)
        b.rock((s, s * 1.2, s * .9), tuple(out[k] * .96), 'basalt' if i % 3 == 0 else 'rock', sub=3 if b.hi else 2, facets=18, noise_amp=.06)

def asteroid_a(b): asteroid(b, 1)
def asteroid_b(b): asteroid(b, 2)
def asteroid_c(b): asteroid(b, 3)
def asteroid_d(b): asteroid(b, 4)

def mining_rig(b):
    b.box((11, 9, 1.0), (0, 0, 5.0), 'metal_plate', bevel=.2, max_edge=1.4)
    b.box((11.4, 9.4, .25), (0, 0, 5.62), 'steel', bevel=.07, max_edge=1.4)
    for i in range(20):
        b.box((.3, .06, .5), (-5.2 + i * .55, -4.73, 5.55), 'glow2' if i % 2 == 0 else 'rubber', rot=(0, 35, 0), bevel=.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            hip = Vector((sx * 4.8, sy * 3.8, 4.8))
            knee = Vector((sx * 7.4, sy * 5.8, 4.3))
            foot = Vector((sx * 8.2, sy * 6.4, .6))
            b.beam(hip, knee, .8, 'metal_painted', max_edge=1.2)
            b.beam(knee, foot, .66, 'metal_painted', max_edge=1.2)
            b.rod(hip + Vector((0, 0, -.6)), knee.lerp(foot, .5), .22, 'steel', 10)
            for p in (hip, knee):
                b.cyl(.62, 1.1, tuple(p), 'brass', rot=(90, 0, math.degrees(math.atan2(sy, sx))), segs=14)
            b.lathe([(1.25, 0), (1.3, .35), (.6, .8), (.35, .9)], 'metal_plate', 12, mat=M((foot.x, foot.y, 0)), bevel=.08)
            for a in range(3):
                an = a * 2.09 + math.atan2(sy, sx)
                b.rod((foot.x + cos(an) * 1.0, foot.y + sin(an) * 1.0, .4), (foot.x + cos(an) * 1.7, foot.y + sin(an) * 1.7, -.0), .18, 'rust', 6, r2=.04)
    # drill derrick
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.beam((sx * 2.0 - 1.5, sy * 2.0, 5.7), (sx * .55 - 1.5, sy * .55, 18.5), .3, 'rust', max_edge=2)
    for k in range(6):
        z = 5.7 + k * 2.1
        w = lerp(2.0, .55, (z - 5.7) / 12.8)
        w2 = lerp(2.0, .55, (z + 2.1 - 5.7) / 12.8)
        cs = [(-w - 1.5, -w), (w - 1.5, -w), (w - 1.5, w), (-w - 1.5, w)]
        cs2 = [(-w2 - 1.5, -w2), (w2 - 1.5, -w2), (w2 - 1.5, w2), (-w2 - 1.5, w2)]
        for i in range(4):
            b.beam((*cs[i], z), (*cs[(i + 1) % 4], z), .15, 'steel', bevel=0)
            if z + 2.1 <= 18.6:
                b.beam((*cs[i], z), (*cs2[(i + 1) % 4], z + 2.1), .11, 'metal_plate', bevel=0)
    b.box((1.8, 1.8, .9), (-1.5, 0, 18.9), 'metal_plate', bevel=.18)
    b.cyl(.55, .4, (-1.5, 0, 19.5), 'brass', rot=(90, 0, 0), segs=16)
    b.lathe([(0, -.2), (.22, 0), (0, .3)], 'glow2', 10, mat=M((-1.5, 0, 19.95)))
    b.cyl(.34, 14.5, (-1.5, 0, 10.8), 'steel', segs=14, max_edge=2)
    b.cyl(.95, 1.8, (-1.5, 0, 12.0), 'metal_painted', segs=18)
    ring(b, (-1.5, 0, 12.0), .98, .08, 'glow', segs=28, sides=6)
    b.lathe([(1.5, 4.5), (1.5, 3.8), (.9, 3.5), (1.15, 3.0), (.55, 2.2), (.75, 1.8), (0, .3)], 'rust', 16, mat=M((-1.5, 0, 0)), bevel=.08)
    for i in range(8):
        a = i * pi / 4
        b.box((.25, .5, 1.4), (-1.5 + cos(a) * 1.0, sin(a) * 1.0, 2.6), 'steel', rot=(0, 18, math.degrees(a)), taper=(.4, .6), bevel=.05)
    # cabin, tanks, solar wings
    b.box((3.4, 3.0, 2.6), (3.4, -2.4, 7.05), 'metal_painted', bevel=.4, taper=(.86, .86), max_edge=1.0)
    for x in (2.4, 3.4, 4.4):
        b.box((.72, .14, .9), (x, -3.82, 7.4), 'glow', rot=(-9, 0, 0), bevel=.04)
    b.box((3.0, 2.6, .25), (3.4, -2.4, 8.5), 'metal_plate', bevel=.08)
    b.rod((4.4, -1.6, 8.5), (4.4, -1.6, 11.2), .08, 'steel', 6)
    b.lathe([(0, 0), (.55, .18), (.7, .42), (.62, .42), (.48, .24), (0, .14)], 'metal_painted', 16, mat=M((4.4, -1.6, 11.0), (35, 0, 0)))
    for y, r_ in ((1.3, 1.25), (3.6, 1.0)):
        b.lathe([(0, -2.3), (r_ * .7, -2.1), (r_, -1.6), (r_, 1.6), (r_ * .7, 2.1), (0, 2.3)], 'metal_painted' if y < 2 else 'rust', 22,
                mat=M((2.9, y, 5.75 + r_), (0, 90, 0)), max_edge=1.2)
        for x in (1.6, 4.2):
            b.cyl(r_ + .09, .28, (x, y, 5.75 + r_), 'metal_plate', rot=(0, 90, 0), segs=22)
    b.tube([(.9, 1.3, 7.0), (0, 1.0, 7.6), (-.6, .4, 9.5), (-1.2, .2, 11.6)], .18, 'rubber', sides=10)
    for sx in (-1, 1):
        b.beam((sx * 5.4, 1.5, 5.4), (sx * 7.0, 1.5, 7.4), .28, 'steel')
        T = M((sx * 8.0, 1.5, 8.2), (0, -sx * 28, 0))
        start = len(b.parts)
        b.box((4.0, 5.4, .14), (0, 0, 0), 'metal_plate', bevel=.03, max_edge=1.0)
        for i in range(4):
            for j in range(6):
                b.box((.86, .8, .06), (-1.45 + i * .97, -2.25 + j * .9, .1), 'glass', bevel=.012)
        for p in b.parts[start:]:
            p.v = [T @ q for q in p.v]
    railing(b, [(x, -4.6, 5.7) for x in (-5.4, -4.2, -3.0, -1.8, -.6, .6)])
    railing(b, [(x, 4.6, 5.7) for x in (-5.4, -3.6, -1.8, 0, 1.8, 3.6, 5.4)])
    b.greebles((-5.0, -3.8, 5.75), (2.0, 0, 0), (0, 7.4, 0), 40, .7)
    ladder(b, -5.75, 0, .6, 5.7, .8, (-1, 0, 0))
    for sx in (-1, 1):
        lamp(b, (sx * 4.6, -4.8, 4.6), 1.1)

def dish(b):
    b.lathe([(3.4, 0), (3.4, .5), (2.4, 1.1), (1.6, 1.4)], 'concrete', 12, bevel=.15, max_edge=1.0)
    b.lathe([(1.5, 1.35), (1.2, 2.0), (1.0, 4.0), (1.45, 4.2), (1.45, 4.7), (.9, 4.8)], 'metal_painted', 24, bevel=.08, max_edge=1.0)
    b.lathe([(1.5, 4.3), (1.6, 4.45), (1.5, 4.6)], 'brass', 24, closed=True)
    b.bolts([(cos(i * pi / 6) * 2.8, sin(i * pi / 6) * 2.8, .85) for i in range(12)], .14)
    for sx in (-1, 1):
        b.prism([(-.8, 4.7), (.8, 4.7), (.45, 7.6), (-.45, 7.6)], .5, 'metal_plate', mat=M((sx * 1.9, 0, 0), (0, 0, 90)), bevel=.1, max_edge=.9)
        b.cyl(.55, .5, (sx * 2.2, 0, 7.3), 'brass', rot=(0, 90, 0), segs=16)
        b.box((.7, 1.8, .5), (sx * 1.6, 0, 4.9), 'metal_plate', bevel=.1)
    b.cyl(.28, 3.8, (0, 0, 7.3), 'steel', rot=(0, 90, 0), segs=14)
    start = len(b.parts)
    R, D = 6.0, 1.9
    n = 14
    def zz(r):
        return D * (r / R) ** 2
    prof = [(R * i / n, zz(R * i / n)) for i in range(1, n + 1)]
    b.lathe([(0, 0)] + prof + [(R + .08, D + .12)] + [(r, z + .2) for r, z in reversed(prof)] + [(0, .2)], 'metal_painted', 56, angle=35)
    b.lathe([(R - .1, D - .08), (R + .18, D + .06), (R + .05, D + .34), (R - .2, D + .2)], 'brass', 56, closed=True)
    for rr in (2.0, 4.0):
        b.tube([(cos(a) * rr, sin(a) * rr, zz(rr) + .22) for a in (i * 2 * pi / 40 for i in range(40))], .045, 'metal_plate', sides=5, closed=True)
    for i in range(12):
        a = i * pi / 6
        c, s = cos(a), sin(a)
        b.tube([(c * r, s * r, zz(r) + .23) for r in (.5, 2, 3.5, 5, 5.95)], .045, 'metal_plate', sides=5)
        b.tube([(c * .9, s * .9, -1.0), (c * 3.0, s * 3.0, zz(3.0) - .45), (c * 5.2, s * 5.2, zz(5.2) - .08)], .09, 'steel', sides=6)
        b.tube([(c * 3.0, s * 3.0, zz(3.0) - .45), (c * 3.0, s * 3.0, zz(3.0))], .06, 'steel', sides=5)
    b.lathe([(1.4, -.1), (1.0, -1.0), (.6, -1.25), (0, -1.25)], 'metal_plate', 24, bevel=.08)
    for i in range(3):
        a = i * 2 * pi / 3 + .5
        b.rod((cos(a) * 4.4, sin(a) * 4.4, zz(4.4) + .2), (cos(a) * .35, sin(a) * .35, 4.4), .09, 'steel', 8)
    b.lathe([(0, 3.8), (.5, 4.0), (.45, 4.6), (.2, 4.85), (0, 4.9)], 'metal_plate', 16, bevel=.04)
    b.lathe([(0, 3.62), (.3, 3.82), (0, 3.9)], 'glow', 16)
    b.lathe([(0, 4.86), (.1, 5.0), (0, 5.2)], 'glow2', 8)
    T = M((0, -.9, 7.9), (38, 0, 0))
    for p in b.parts[start:]:
        p.v = [T @ q for q in p.v]

PIECES = {
    'asteroid_a': dict(fn=asteroid_a, size=(20, 18, 17), origin='centre', budget=25000, fit=True),
    'asteroid_b': dict(fn=asteroid_b, size=(24, 13, 12), origin='centre', budget=25000, fit=True, view=(.4, -1, .4)),
    'asteroid_c': dict(fn=asteroid_c, size=(17, 21, 16), origin='centre', budget=25000, fit=True),
    'asteroid_d': dict(fn=asteroid_d, size=(21, 11, 19), origin='centre', budget=25000, fit=True, view=(.35, -.7, .8)),
    'mining_rig': dict(fn=mining_rig, size=(None, 20, None), budget=25000, view=(.6, -1, .35)),
    'dish': dict(fn=dish, size=(12, None, None), budget=12000, view=(.7, -1, .5)),
}
if __name__ == '__main__':
    run_group('w4', PIECES)
