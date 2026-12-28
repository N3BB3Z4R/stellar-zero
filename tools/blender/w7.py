"""World 7, Horizonte."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from shared import ring

def slab(b, secs, slot='basalt', bevel=.5, max_edge=3.0, off=(0, 0, 0)):
    """faceted prism from cross sections [(z, half_w, half_d, x_off, twist_deg)] (chamfered octagon)"""
    rings = []
    for z, w, d, x, tw in secs:
        c = min(w, d) * .38
        pts = [(-w + c, -d), (w - c, -d), (w, -d + c), (w, d - c), (w - c, d), (-w + c, d), (-w, d - c), (-w, -d + c)]
        a = radians(tw)
        rings.append([Vector((px * cos(a) - py * sin(a) + x + off[0], px * sin(a) + py * cos(a) + off[1], z + off[2])) for px, py in pts])
    b.loft(rings, slot, bevel=bevel, max_edge=max_edge, angle=30, bevel_angle=20)
    return rings

def inlay(b, rings, face, frac, r, slot='glow', z0=0, z1=99):
    """glowing line lying on face (between ring points face, face+1)"""
    pts = []
    for ring_ in rings:
        a, c = ring_[face], ring_[(face + 1) % 8]
        p = a.lerp(c, frac if isinstance(frac, float) else frac[len(pts) % len(frac)])
        n = Vector(((c - a).y, -(c - a).x, 0)).normalized()
        if z0 <= p.z <= z1:
            pts.append(p + n * r * .5)
    if len(pts) > 1:
        b.tube(pts, r, slot, sides=6, max_edge=4.0)
    return pts

def monolith_a(b):
    """leaning split blade"""
    secs = [(0, 8.0, 4.2, 0, 0), (6, 7.0, 3.6, .2, 3), (20, 6.2, 3.0, .8, 8), (34, 6.6, 2.6, 1.6, 13), (48, 5.0, 2.1, 2.6, 18), (56, 3.2, 1.4, 3.6, 21), (60, .5, .35, 4.6, 23)]
    rings = slab(b, secs)
    for face, fr in ((0, .3), (0, .7), (4, .5)):
        inlay(b, rings, face, fr, .14, z0=2, z1=57)
    # raised glyph plates
    for face in (0, 4, 6):
        for z in range(8, 50, 7):
            w, d, x, tw = (interp([(s[0], s[k]) for s in secs], z) for k in (1, 2, 3, 4))
            a = radians(tw)
            lx, ly, ww, dd = {0: (0, -d, w * .34, .5), 4: (0, d, w * .34, .5), 6: (-w, 0, .5, d * .5)}[face]
            for k, (du, dz, sw, sh) in enumerate(((-.5, 0, .5, 2.2), (.45, .7, .42, 1.0), (.45, -.8, .42, .5))):
                px, py = lx + (du * ww if face != 6 else 0), ly + (du * dd if face == 6 else 0)
                b.box((ww * sw * 1.4 if face != 6 else ww, dd if face != 6 else dd * sw * 1.4, sh * (1 + .3 * ((z + face) % 3 - 1))),
                      (px * cos(a) - py * sin(a) + x, px * sin(a) + py * cos(a), z + dz), 'brass' if (k == 2 and z % 3 == 0) else 'basalt', rot=(0, 0, tw), bevel=.16, max_edge=1.6)
    for face in (2, 6):
        inlay(b, rings, face, .5, .09, 'glow2', z0=6, z1=48)
    r2 = slab(b, [(0, 2.6, 2.2, 0, 0), (16, 1.9, 1.6, -.8, -8), (30, 1.2, 1.0, -2.0, -15), (38, .15, .15, -2.8, -20)], bevel=.3, off=(-10.0, -.6, 0))
    inlay(b, r2, 0, .5, .09)
    for i, (z, sc) in enumerate(((13, 1.12), (29, 1.14), (44, 1.16))):
        w, d, x, tw = (interp([(s[0], s[k]) for s in secs], z) for k in (1, 2, 3, 4))
        c = min(w, d) * .38
        pts = [(-w + c, -d), (w - c, -d), (w, -d + c), (w, d - c), (w - c, d), (-w + c, d), (-w, d - c), (-w, -d + c)]
        a = radians(tw)
        loop = [Vector((px * sc * cos(a) - py * sc * sin(a) + x, px * sc * sin(a) + py * sc * cos(a), z)) for px, py in pts]
        for k in range(8):
            if (k + i * 3) % 8 in (2, 3):
                continue
            p0, p1 = loop[k], loop[(k + 1) % 8]
            b.beam(p0.lerp(p1, .03), p0.lerp(p1, .97), .7, 'brass', h=1.1, max_edge=3)
    for _ in range(16):
        a = b.rng.uniform(0, 2 * pi)
        s = b.rng.uniform(1.6, 4.0)
        b.rock((s, s, s * 1.2), (cos(a) * 9.5 - 1, sin(a) * 5.5, s * .25), 'basalt', sub=2, facets=20, noise_amp=.04, angle=20)

def monolith_b(b):
    """twin tines holding a floating core"""
    for sg in (1, -1):
        secs = [(0, 3.6, 4.0, sg * 7.0, 0), (8, 2.8, 3.2, sg * 6.4, 0), (24, 2.4, 2.8, sg * 7.6, sg * 6), (40, 2.7, 2.4, sg * 8.0, sg * 10), (52, 1.8, 1.7, sg * 6.0, sg * 6),
                (60 if sg > 0 else 54, .25, .3, sg * 3.2, 0)]
        rings = slab(b, secs, bevel=.4)
        inlay(b, rings, 0, .5, .13, z0=2, z1=50)
        inlay(b, rings, 6 if sg > 0 else 2, .5, .1, 'glow2', z0=8, z1=40)
        for z in (8, 24, 40):
            w, x = (interp([(s[0], s[k]) for s in secs], z) for k in (1, 3))
            d = interp([(s[0], s[2]) for s in secs], z)
            b.box((w * 2.35, d * 2.35, 1.0), (x, 0, z), 'brass' if z == 24 else 'metal_plate', bevel=.25, max_edge=2.5)
            b.beam((x - sg * w, 0, z), (x - sg * (w + 2.0), 0, z), .9, 'metal_plate', max_edge=2)
    b.box((17, 9, 2.0), (0, 0, 1.0), 'basalt', bevel=.5, max_edge=2.5)
    b.box((10, 7.4, 1.4), (0, 0, 2.6), 'basalt', bevel=.4, max_edge=2.5)
    ring(b, (0, 0, 3.4), 2.8, .16, 'glow', segs=48, sides=6)
    v, f = b.ico(1)
    b.add([p * 2.6 for p in v], f, 'glow', mat=M((0, 0, 33), (10, 0, 20), (1, 1, 1.7)), angle=10, bevel=.2, bevel_angle=20, max_edge=2.0)
    for r, rx, rz in ((4.3, 72, 20), (5.0, 105, -35), (3.6, 20, 0)):
        T = M((0, 0, 33), (rx, 0, rz))
        b.tube([T @ Vector((cos(a) * r, sin(a) * r, 0)) for a in (i * 2 * pi / 56 for i in range(56))], .17, 'brass', sides=8, closed=True)
    for z, s in ((23, 1.2), (19, .7), (43.5, 1.0)):
        b.rock((s * 1.4, s * 1.4, s * 3), (0, 0, z), 'basalt', sub=2, facets=22, noise_amp=.02, angle=20)

def ring_segment(b):
    """30 degrees of a 60 m ring, axis Y (glTF Z); origin at the bottom centre"""
    R = 60.0
    def pt(deg, r, y=0.0):
        a = radians(deg)
        return Vector((r * sin(a), y, R - r * cos(a)))
    def band(a0, a1, rr, sec, slot, bev, n=8):
        b.sweep([pt(lerp(a0, a1, i / n), rr) for i in range(n + 1)], sec, slot, up=(0, 1, 0), bevel=bev, bevel_angle=25, max_edge=2.4)
    def octa(w, h):
        return [(-w, -h * .6), (-w * .6, -h), (w * .6, -h), (w, -h * .6), (w, h * .6), (w * .6, h), (-w * .6, h), (-w, h * .6)]
    band(-14.8, 14.8, R - 2.2, octa(2.6, 1.0), 'metal_plate', .2, 16)
    for i in range(5):
        a0 = -15 + i * 6
        band(a0 + .25, a0 + 5.75, R - 3.6, octa(2.9, .55), 'metal_painted', .18, 4)
        band(a0 + .6, a0 + 5.4, R - .6, octa(1.7, .7), 'basalt' if i % 2 else 'metal_painted', .2, 4)
        for y in (-3.0, 3.0):
            b.sweep([pt(lerp(a0 + .8, a0 + 5.2, k / 4), R - 2.2, y) for k in range(5)], octa(.3, .7), 'brass' if i == 2 else 'steel', bevel=.07, max_edge=2.4)
    for i in range(6):
        a = -15 + i * 6 + (.35 if i == 0 else (-.35 if i == 5 else 0))
        T = Matrix.Translation(pt(a, R - 2.0)) @ Matrix.Rotation(radians(-a), 4, 'Y')
        start = len(b.parts)
        b.box((1.0, 7.2, 4.8), (0, 0, 0), 'metal_plate', bevel=.25, max_edge=1.6)
        b.box((.6, 6.0, 5.4), (0, 0, 0), 'steel', bevel=.14, max_edge=1.6)
        b.box((.5, .25, 2.0), (0, -3.68, 0), 'glow2', bevel=.06)
        b.bolts([(x * .3, -3.63, z) for x in (-1, 1) for z in (-1.8, 1.8)], .16, (0, -1, 0))
        for p in b.parts[start:]:
            p.v = [T @ q for q in p.v]
    for y in (-1.5, 1.5):
        band(-14.4, 14.4, R - 4.35, [(y * 0 - .16, -.12), (.16, -.12), (.16, .12), (-.16, .12)], 'glow', 0, 24) if False else None
        b.tube([pt(lerp(-14.4, 14.4, i / 30), R - 4.25, y) for i in range(31)], .17, 'glow', sides=8, max_edge=4)
        b.tube([pt(lerp(-14.9, 14.9, i / 30), R + .35, y * .7) for i in range(31)], .32, 'rubber' if y < 0 else 'brass', sides=8, max_edge=4)
    for i in range(5):
        a = -12 + i * 6
        T = Matrix.Translation(pt(a, R - 4.2)) @ Matrix.Rotation(radians(-a), 4, 'Y')
        start = len(b.parts)
        b.box((2.4, 2.0, .5), (0, 0, 0), 'metal_plate', bevel=.12, max_edge=1.2)
        b.box((1.2, .9, .3), (0, 0, -.3), 'glow' if i == 2 else 'brass', bevel=.07)
        b.greebles((-1.1, -2.6, -.05), (2.2, 0, 0), (0, 1.2, 0), 7, .45)
        b.greebles((-1.1, 1.4, -.05), (2.2, 0, 0), (0, 1.2, 0), 7, .45)
        for p in b.parts[start:]:
            p.v = [T @ q for q in p.v]

def shard_cluster(b, specs, seed):
    rng = random.Random(seed)
    for (x, y, h, r, tx, ty, slot) in specs:
        start = len(b.parts)
        rings = []
        n = 6
        ph = rng.uniform(0, 1)
        for z, k in ((-.6, .8), (h * .28, 1.0), (h * .72, .82), (h * .86, .55), (h, .03)):
            rings.append([Vector((cos(a + ph) * r * k * (1 + .22 * sin(a * 2 + seed)), sin(a + ph) * r * k * (1 - .18 * sin(a * 3)), z + (rng.uniform(-.3, .3) if 0 < k < 1 else 0))) for a in (i * 2 * pi / n for i in range(n))])
        b.loft(rings, slot, bevel=r * .09, bevel_angle=18, max_edge=h / 9, angle=22)
        line = [rg[0] * 1.0 for rg in rings[1:4]]
        if slot != 'glow':
            b.tube(line, r * .045, 'glow', sides=5, max_edge=1.5)
        T = M((x, y, 0), (ty, tx, 0))
        for p in b.parts[start:]:
            p.v = [T @ q for q in p.v]
    for i in range(14):
        a = rng.uniform(0, 2 * pi)
        d = rng.uniform(1.0, 4.2)
        s = rng.uniform(.8, 2.4)
        b.rock((s, s * 1.2, s * .8), (cos(a) * d, sin(a) * d, s * .12), 'basalt', sub=2, facets=20, noise_amp=.04, angle=22)
    for i in range(7):
        a = i * .9 + seed
        b.tube([(0, 0, .25), (cos(a) * 2.2, sin(a) * 2.2, .5), (cos(a + .3) * 4.6, sin(a + .3) * 4.6, .05)], [.14, .09, .02], 'glow2' if i % 3 == 0 else 'glow', sides=5)

def shard_a(b):
    shard_cluster(b, [(0, 0, 14.6, 1.7, 4, -3, 'ice'), (2.1, .4, 9.0, 1.1, 24, 6, 'basalt'), (-2.0, -.5, 7.4, 1.0, -28, 10, 'ice'), (.4, -2.0, 5.2, .75, 8, 34, 'glow'), (-.8, 1.8, 6.4, .85, -12, -30, 'basalt'), (2.6, -1.5, 3.4, .55, 40, 26, 'ice')], 3)

def shard_b(b):
    shard_cluster(b, [(-1.0, 0, 9.0, 2.0, -16, 0, 'basalt'), (1.5, -.3, 8.2, 1.6, 20, 8, 'ice'), (.2, 1.6, 6.6, 1.2, 4, -28, 'ice'), (-3.2, -.8, 4.2, .9, -42, 16, 'glow'), (3.4, .9, 3.8, .8, 46, -12, 'basalt'), (.3, -2.1, 3.2, .7, 6, 40, 'ice')], 11)

PIECES = {
    'monolith_a': dict(fn=monolith_a, size=(None, 60, None), budget=25000, view=(.45, -1, .15)),
    'monolith_b': dict(fn=monolith_b, size=(None, 60, None), budget=25000, view=(.35, -1, .15)),
    'ring_segment': dict(fn=ring_segment, size=(31, None, None), budget=25000, view=(.35, -1, .45)),
    'shard_a': dict(fn=shard_a, size=(None, 15, None), budget=12000),
    'shard_b': dict(fn=shard_b, size=(None, 10, None), budget=12000),
}
if __name__ == '__main__':
    run_group('w7', PIECES)
