"""World 3, Montana Caida: cliffs, boulders, ruins, glow plants."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

def vor(y, z, seed):
    """column-fracture pattern: (per-cell offset, distance to joint)"""
    d, pts = noise.voronoi(Vector((y, z, seed)))
    k = noise.noise(pts[0] * 3.7 + Vector((seed, 1.3, 2.1)))
    return k, d[1] - d[0]

def cliff(b, seed, overhang, lean, notch):
    r = random.Random(seed)
    H, HW = 60.0, 20.0
    bounds_ = [0.0]
    while bounds_[-1] < H - 4:
        bounds_.append(min(H, bounds_[-1] + r.uniform(3.0, 8.5)))
    bounds_[-1] = H
    nl = len(bounds_) - 1
    prot = [r.uniform(-2.2, 2.2) for _ in range(nl)]
    for i in overhang:
        prot[min(i, nl - 1)] += 4.0
        if i:
            prot[i - 1] -= 1.6
    slots = [r.choice(('rock', 'sandstone', 'rock')) for _ in range(nl)]
    wl = [r.uniform(-3.2, 1.2) for _ in range(nl)]
    wr = [r.uniform(-3.2, 1.2) for _ in range(nl)]
    def drop(y, z):
        k = max(0.0, (z - (H - 22)) / 22)
        return z - k * 15 * max(0.0, .12 + noise.noise(Vector((y * .075, seed * 1.7, 0))) + .25 * noise.noise(Vector((y * .2, seed, 5))))
    zs = []
    step = 1.15 if b.hi else 3.4
    for i in range(nl):
        z0, z1 = bounds_[i], bounds_[i + 1]
        n = max(2, int((z1 - z0) / step))
        zs += [(z0 + .06 + (z1 - z0 - .12) * k / n, i) for k in range(n + 1)]
    ny = 62 if b.hi else 24
    off = Vector((r.uniform(-40, 40), r.uniform(-40, 40), r.uniform(-40, 40)))
    def front(y, z, i):
        q = Vector((0, y, z))
        x = 6 + prot[i] * (1 + .4 * noise.noise(Vector((y * .09, i * 3.3, seed))))
        x += 3.4 * fbm(Vector((y * .055, z * .022, seed * .37)), 3)           # buttresses
        k, joint = vor(y * .24 + .25 * noise.noise(q * .2), z * .055 + i * 2.7, seed)
        x += k * 2.6 - 1.5 * max(0, 1 - joint * 7)
        x += .55 * fbm(q * .33 + off, 4)
        x += lean * (z / H)
        x -= notch * math.exp(-((y - off.x * .2) / 4.0) ** 2) * (1 - .5 * z / H)
        rel = (z - bounds_[i]) / (bounds_[i + 1] - bounds_[i])
        x -= .9 * max(0, 1 - rel * 5) - .25 * (rel > .9)
        return x
    rings = []
    for z, i in zs:
        side = HW * (1 - .16 * (z / H) ** 2) + 1.6 * noise.noise(Vector((z * .11, seed, 0)))
        side += wr[i]
        side_l = HW * (1 - .12 * (z / H) ** 2) + 1.6 * noise.noise(Vector((z * .09, seed + 9, 0)))
        side_l += wl[i]
        ring_ = []
        for j in range(ny + 1):
            y = -side_l + (side_l + side) * j / ny
            edge = min(j, ny - j) / ny
            x = front(y, z, i) - 5.0 * max(0, 1 - edge * 9) ** 2
            ring_.append(Vector((x, y + .5 * noise.noise(Vector((y, z, 3)) * .3), drop(y, z) + .35 * noise.noise(Vector((y * .13, z * .13, seed))))))
        nb = 9
        for j in range(nb, -1, -1):
            y = -side_l + (side_l + side) * j / nb
            x = -8.5 - 2.5 * fbm(Vector((y * .08, z * .05, seed + 3)), 3) + prot[i] * .3
            ring_.append(Vector((x, y * .96, drop(y, z))))
        rings.append(ring_)
    def slot_at(c, n):
        if n.z > .72 and c.z > 3:
            return 'moss' if noise.noise(c * .16 + off) > -.05 else 'rock'
        i = 0
        while i < nl - 1 and c.z > bounds_[i + 1]:
            i += 1
        return slots[i]
    b.loft(rings, 'rock', slot_fn=slot_at, angle=34, tint=.5)
    # protruding blocks and talus
    for _ in range(7):
        y, z = r.uniform(-15, 15), r.uniform(4, 46)
        i = max(k for k in range(nl) if bounds_[k] <= z)
        s = r.uniform(3, 6)
        b.rock((s * .8, s, s * r.uniform(.9, 1.8)), (front(y, z, i) - .8, y, z), slots[i], sub=3, facets=16, noise_amp=.08)
    for _ in range(12):
        y = r.uniform(-17, 17)
        s = r.uniform(2, 5.5)
        b.rock((s, s * r.uniform(.8, 1.4), s * .7), (front(y, 2, 0) + r.uniform(-.5, 1.5), y, s * .2), 'rock', sub=3, facets=15)
    for _ in range(5):
        y = r.uniform(-14, 14)
        b.rock((r.uniform(4, 8), r.uniform(4, 8), r.uniform(2, 4)), (r.uniform(-4, 3), y, drop(y, H) - .8), 'rock', sub=3, facets=14)

def cliff_a(b):
    cliff(b, 3, (7, 4), -2.0, 0)

def cliff_b(b):
    cliff(b, 11, (5,), 2.5, 4.5)

def cliff_c(b):
    cliff(b, 29, (8, 6, 2), -4.0, 2.5)

def boulder_a(b):
    b.rock((5.6, 5.0, 4.4), (0, 0, 1.9), 'rock', sub=4, facets=20, noise_amp=.1, strata=.06, strata_h=.9, flat_top=1.9,
           slot_fn=lambda c, n: 'moss' if n.z > .8 and c.z > 2.6 else 'rock')
    for p, s in (((2.3, -1.4, .5), 1.7), ((-2.2, 1.6, .35), 1.2), ((1.4, 2.0, .25), .9)):
        b.rock((s, s * 1.1, s * .75), p, 'rock', sub=3, facets=12)

def boulder_b(b):
    b.rock((3.6, 3.4, 6.0), (0, 0, 2.6), 'sandstone', sub=4, facets=18, noise_amp=.09, strata=.11, strata_h=.75, rot=(7, -9, 20))
    b.rock((3.0, 3.6, 2.6), (1.5, .8, .9), 'rock', sub=4, facets=16, strata=.06, strata_h=.6, rot=(0, 14, 40))
    for p, s in (((-2.0, -1.1, .35), 1.4), ((.3, -2.2, .2), .8)):
        b.rock((s, s * 1.2, s * .7), p, 'rock', sub=3, facets=12)

def drum(b, z0, h, r0, r1, flutes=16, off=(0, 0), rot=0.0, jag=0.0, slot='sandstone'):
    n = flutes * (6 if b.hi else 3)
    m = max(3, int(h / .28)) if b.hi else 3
    seed = b.rng.uniform(0, 50)
    rings = []
    for i in range(m + 1):
        t = i / m
        z = z0 + h * t
        R = lerp(r0, r1, t) * (1 - (.04 if i in (0, m) else 0))
        ring = []
        for j in range(n):
            a = 2 * pi * j / n + rot
            fl = 1 - .075 * abs(sin(a * flutes / 2 - rot * flutes / 2)) ** .5
            p = Vector((cos(a), sin(a), z * .7 + seed))
            k = 1 + .025 * fbm(p * 2.5, 3) - .28 * max(0, noise.noise(p * 1.7) - .34)
            zz = z
            if jag and i == m:
                zz += jag * fbm(Vector((cos(a) * 1.6, sin(a) * 1.6, seed)), 3)
            elif jag and i == m - 1:
                zz += jag * .4 * fbm(Vector((cos(a) * 1.6, sin(a) * 1.6, seed)), 3)
            ring.append(Vector((off[0] + cos(a) * R * fl * k, off[1] + sin(a) * R * fl * k, zz)))
        rings.append(ring)
    b.loft(rings, slot, angle=34)

def column_base(b):
    b.stone_block((3.4, 3.4, .8), (0, 0, .4), chip=.25, res=.34)
    b.stone_block((2.9, 2.9, .55), (0, 0, 1.05), chip=.2, res=.45)
    b.lathe([(1.35, 1.3), (1.42, 1.48), (1.25, 1.62), (1.12, 1.7), (1.18, 1.82), (1.02, 1.9)], 'sandstone', 40, bevel=.02)

def column(b):
    column_base(b)
    z = 1.88
    for i, h in enumerate((2.4, 2.1, 2.3, 2.0, 1.7)):
        drum(b, z, h - .03, 1.04 - i * .035, 1.04 - (i + 1) * .035,
             off=(b.rng.uniform(-.06, .06), b.rng.uniform(-.06, .06)), rot=b.rng.uniform(-.05, .05))
        z += h
    b.lathe([(.86, z), (.9, z + .18), (1.25, z + .55), (1.3, z + .72)], 'sandstone', 40, bevel=.03)
    b.stone_block((3.0, 3.0, .7), (0, 0, z + 1.07), chip=.45, res=.3, amp=.05)
    for a in range(4):
        d = Vector((cos(a * pi / 2), sin(a * pi / 2), 0))
        for k in (-1, 0, 1):
            p = d * 1.5 + Vector((-d.y, d.x, 0)) * k * .75 + Vector((0, 0, z + 1.07))
            b.lathe([(.22, -.03), (.2, .07), (.1, .09), (.07, .05), (0, .12)], 'brass' if k == 0 else 'sandstone', 12,
                    mat=Matrix.Translation(p) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    ring_z = 6.4
    b.lathe([(1.0, ring_z), (1.07, ring_z + .08), (1.07, ring_z + .34), (1.0, ring_z + .42)], 'brass', 40, bevel=.02)
    b.lathe([(1.05, ring_z + .17), (1.095, ring_z + .21), (1.05, ring_z + .25)], 'glow', 40)
    b.rock((1.4, 1.1, .8), (1.9, -1.1, .3), 'sandstone', sub=3, facets=16)

def column_broken(b):
    column_base(b)
    drum(b, 1.88, 2.4, 1.04, 1.0)
    drum(b, 4.29, 2.3, 1.0, .97, off=(.12, -.05), rot=.08, jag=1.4)
    # fallen drum and rubble
    start = len(b.parts)
    drum(b, -1.2, 2.4, .97, .94, jag=.5)
    T = M((2.7, .9, .8), (88, 0, 32))
    for p in b.parts[start:]:
        p.v = [T @ q for q in p.v]
    for _ in range(9):
        a = b.rng.uniform(0, 2 * pi)
        d = b.rng.uniform(1.8, 3.4)
        s = b.rng.uniform(.3, 1.0)
        b.rock((s, s * 1.3, s * .7), (cos(a) * d, sin(a) * d, s * .2), 'sandstone', sub=3, facets=18, noise_amp=.06)

def ruin_arch(b):
    for sg in (1, -1):
        x = sg * 7.3
        b.stone_block((4.2, 4.0, 1.1), (x, 0, .55), 'rock', chip=.45, res=.45, amp=.08)
        z = 1.1
        rows = 7 if sg < 0 else 7
        for i in range(rows):
            h = 1.25
            if i % 2:
                b.stone_block((3.2, 3.0, h - .04), (x + b.rng.uniform(-.1, .1), b.rng.uniform(-.1, .1), z + h/2), chip=.4, res=.45, amp=.05, rot=(0, 0, b.rng.uniform(-2.5, 2.5)))
            else:
                for k, w in ((-1, 1.55), (1, 1.55)):
                    b.stone_block((w, 3.05, h - .04), (x + k * .8, b.rng.uniform(-.1, .1), z + h/2), chip=.4, res=.45, amp=.05, rot=(0, 0, b.rng.uniform(-2, 2)))
            z += h
        b.stone_block((3.9, 3.6, .7), (x, 0, z + .35), 'rock', chip=.35, res=.4, amp=.05)
    zc, R = 10.55, 7.3
    n = 15
    for i in range(n):
        if i in (10, 11):
            continue
        a0, a1 = pi * i / n + .006, pi * (i + 1) / n - .006
        key = i == n // 2
        ro = R + (2.4 if key else 1.55) + (0 if i % 2 else .15)
        ri = R - (1.9 if key else 1.5)
        d = 1.65 if key else 1.45
        poly = []
        for k in range(5):
            a = lerp(a0, a1, k / 4)
            poly.append((ri * cos(a), zc + ri * sin(a) * .72))
        for k in range(4, -1, -1):
            a = lerp(a0, a1, k / 4)
            poly.append((ro * cos(a), zc + ro * sin(a) * .72))
        b.prism(poly, d * 2, 'sandstone', bevel=.14, max_edge=.85, angle=34)
        if key:
            b.lathe([(.75, -.1), (.7, .2), (.45, .28), (.38, .15), (0, .3)], 'brass', 6, mat=M((0, -d - .05, zc + R * .72), (90, 0, 0)))
            b.lathe([(.25, .22), (0, .42)], 'glow', 6, mat=M((0, -d - .05, zc + R * .72), (90, 0, 0)))
    for p, s in (((3.0, -1.5, .5), (2.0, 1.6, 1.2)), ((1.4, .9, .35), (1.3, 1.2, .9)), ((-9.6, -2.2, .4), (1.8, 1.4, 1.0))):
        b.stone_block(s, p, chip=.4, res=.25, rot=(b.rng.uniform(-18, 18), b.rng.uniform(-18, 18), b.rng.uniform(0, 90)))

def ruin_head(b):
    """colossal fallen mask; built upright (face to -Y), then laid back and tilted"""
    start = len(b.parts)
    HW, HH = 7.6, 10.0
    nu, nv = (70, 92) if b.hi else (40, 52)
    def outline(v):     # half width against v (-1 chin .. 1 crown)
        return HW * interp([(-1, .34), (-.75, .66), (-.35, .84), (.15, 1.0), (.6, .97), (.85, .82), (1, .55)], v)
    def box_(x, z, cx, cz, hx, hz, soft=.18):
        dx = abs(x - cx) - hx
        dz = abs(z - cz) - hz
        d = math.hypot(max(dx, 0), max(dz, 0)) + min(max(dx, dz), 0)
        return smooth01(.5 - d / soft / 2)
    def depth(u, v):
        x, z = u * outline(v), v * HH
        ax = abs(x)
        d = 3.4 * (1 - min(1, abs(u)) ** 2.6) ** .55 + .5
        d += 1.0 * box_(x, z, 0, 3.55, 5.6 - .2 * abs(z - 3.55), .55, .35)                   # brow slab
        d -= 1.5 * box_(ax, z - (ax - 3.0) * .12, 3.0, 2.15, 1.75, .55, .3)                 # eye trench
        d += .75 * box_(ax, z - (ax - 3.0) * .12, 3.0, 2.15, 1.25, .12, .2)                 # lid bar
        nose = smooth01((3.4 - z) / 6.0)
        d += (1.1 + 1.2 * nose) * box_(x, z, 0, .55, .55 + .5 * nose, 2.7, .25)             # nose prism
        d += .55 * box_(x, z, 0, -4.0, 2.9, 1.15, .3)                                       # mouth block
        d -= .85 * box_(x, z, 0, -4.0, 2.35, .62, .18)
        d += .6 * box_(x, z, 0, -4.0, 2.2, .06, .12)
        for k in range(-3, 4):
            d += .35 * box_(x, z, k * .62, -4.0, .09, .55, .12)                             # pipes in mouth
        rr = math.hypot(ax - 4.7, z + 1.2)
        d += .38 * (1 if rr < 1.9 and int(rr / .38) % 2 == 0 else 0) * box_(rr, 0, 0, 0, 1.9, 1, .2)   # cheek rings
        for k in (-1, 0, 1):
            d += .45 * box_(x, z, k * 1.15, 6.4 - abs(k) * .5, .2, 1.7 - abs(k) * .4, .2)   # forehead bars
        d += .4 * box_(x, z, 0, 8.7, 4.2, .25, .2)
        d += .35 * box_(ax, z, 5.9, 1.0, .18, 4.0, .2)
        return d
    def surf(u, v, crack):
        x, z = u * outline(v), v * HH
        p = Vector((x, z, .0))
        y = -depth(u, v)
        y -= .12 * fbm(Vector((x, z, 1.5)) * .55, 4)
        dd, _ = noise.voronoi(Vector((x * .23, z * .23, 4.0)))
        y += .22 * max(0, 1 - (dd[1] - dd[0]) * 16) * (noise.noise(p * .2) > -.1)          # cracks
        y += 2.0 * max(0, noise.noise(Vector((x * .22, z * .22, 7.7))) - .42)                # spalls
        return Vector((x, y, z))
    verts, faces = [], []
    for j in range(nv + 1):
        v = -1 + 2 * j / nv
        for i in range(nu + 1):
            u = -1 + 2 * i / nu
            p = surf(u, v, 0)
            if j == nv:
                p.z += .8 * fbm(Vector((u * 3, 0, 2)), 3) - .8 * max(0, .5 - abs(u - .35)) * 3
            verts.append(p)
    def I(i, j):
        return j * (nu + 1) + i
    for j in range(nv):
        for i in range(nu):
            faces.append((I(i, j), I(i + 1, j), I(i + 1, j + 1), I(i, j + 1)))
    rim = [I(i, 0) for i in range(nu + 1)] + [I(nu, j) for j in range(1, nv + 1)] + \
          [I(i, nv) for i in range(nu - 1, -1, -1)] + [I(0, j) for j in range(nv - 1, 0, -1)]
    base = len(verts)
    for k in rim:
        p = verts[k]
        verts.append(Vector((p.x * 1.03, 1.6, p.z * 1.02)))
    n = len(rim)
    for r in range(n):
        s = (r + 1) % n
        faces.append((rim[s], rim[r], base + r, base + s))
    faces.append(tuple(base + r for r in range(n)))
    b.add(verts, faces, 'sandstone', angle=35, slot_fn=lambda c, nn: 'sandstone')
    # eyes
    for sg in (1, -1):
        b.lathe([(.52, -.1), (.46, .22), (.3, .3)], 'brass', 20, mat=M((sg * 3.0, -2.55, 2.0), (90, 0, 0)))
        b.lathe([(.29, .25), (.18, .42), (0, .46)], 'glow', 20, mat=M((sg * 3.0, -2.55, 2.0), (90, 0, 0)))
    b.lathe([(.7, -.15), (.6, .15), (.3, .25), (0, .25)], 'brass', 8, mat=M((0, -4.55, 5.2), (90, 0, 0)))
    b.lathe([(.28, .2), (0, .45)], 'glow', 8, mat=M((0, -4.55, 5.2), (90, 0, 0)))
    # radiating crown, partly broken off
    for i in range(11):
        if i in (7, 8):
            continue
        a = radians(10 + i * 16)
        c, s = cos(a), sin(a)
        p0 = Vector((c * 6.2, .2, 3.6 + s * 6.0))
        L = 3.0 - .8 * (i % 2)
        b.stone_block((1.35, 1.5, L), tuple(p0 + Vector((c, 0, s)) * L * .5), 'rock' if i % 2 else 'sandstone',
                      rot=(0, 90 - math.degrees(a), 0), chip=.3, res=.55)
    for sg in (1, -1):
        b.stone_block((1.5, 2.4, 6.0), (sg * 7.7, .2, -.5), 'rock', chip=.5, res=.45)
        b.lathe([(1.2, -.3), (1.0, .2), (.6, .3), (.45, .1), (0, .35)], 'brass', 12, mat=M((sg * 8.0, -1.1, 1.6), (90, 0, 0)))
    T = M((0, 0, 0), (-32, 13, 9))
    for p in b.parts[start:]:
        p.v = [T @ q for q in p.v]
    lo, hi = bounds(b.parts[start:])
    for p in b.parts[start:]:
        p.v = [q - Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z + 1.0)) for q in p.v]
    for _ in range(16):
        x = b.rng.uniform(-10, 10)
        y = b.rng.uniform(-6, 5)
        s = b.rng.uniform(1.0, 3.4)
        b.rock((s, s * 1.2, s * .8), (x, y, s * .15), 'sandstone' if b.rng.random() < .5 else 'rock', sub=3, facets=17, noise_amp=.07)

def leaf(b, base, az, length, width, rise, droop, slot, vein=True):
    n = 14
    d = Vector((cos(az), sin(az), 0))
    side = Vector((-d.y, d.x, 0))
    spine = [Vector(base) + d * (length * t) + Vector((0, 0, rise * sin(t * pi * .75) - droop * t ** 3)) for t in (i / n for i in range(n + 1))]
    rings = []
    for i, c in enumerate(spine):
        t = i / n
        w = width * max(.03, sin(pi * min(1, t * .9 + .08)) ** .8) * (1 - .35 * t)
        th = .05 * (1 - t) + .012
        rings.append([c + side * w + Vector((0, 0, w * .35)), c + side * w * .5 + Vector((0, 0, w * .1 + th)), c + Vector((0, 0, th * 2)),
                      c - side * w * .5 + Vector((0, 0, w * .1 + th)), c - side * w + Vector((0, 0, w * .35)),
                      c - side * w * .5 + Vector((0, 0, w * .1 - th)), c + Vector((0, 0, -th)), c + side * w * .5 + Vector((0, 0, w * .1 - th))])
    b.loft(rings, slot, angle=50)
    if vein:
        b.tube([p + Vector((0, 0, .11 * (1 - i / n) + .03)) for i, p in enumerate(spine[:-1])], [lerp(.035, .008, i / n) for i in range(n)], 'glow', sides=6)

def glowplant_a(b):
    for k in range(7):
        a = k * 2.4 + .3
        H = 5.0 if k == 0 else b.rng.uniform(2.0, 4.6)
        sp = 0 if k == 0 else b.rng.uniform(.6, 1.9)
        d = Vector((cos(a), sin(a), 0))
        pts = [d * (.3 * min(1, k)) + d * sp * t ** 2 + Vector((0, 0, H * sin(t * pi * .56) / sin(pi * .56))) for t in (i / 14 for i in range(15))]
        b.tube(pts, [lerp(.16, .05, i / 14) * (1.3 if k == 0 else 1) for i in range(15)], 'coral', sides=8)
        tip = pts[-1]
        s = 1.35 if k == 0 else .8
        b.lathe([(0, -.42*s), (.18*s, -.32*s), (.34*s, -.02*s), (.26*s, .26*s), (.08*s, .42*s), (0, .5*s)], 'glow' if k % 3 else 'glow2', 16, mat=M(tuple(tip + d * .05)))
        for j in range(5):
            aa = j * 2 * pi / 5 + a
            dd = Vector((cos(aa), sin(aa), 0))
            pp = [tip + Vector((0, 0, -.45*s)) + dd * .12 * s, tip + dd * .5 * s + Vector((0, 0, -.2*s)), tip + dd * .52 * s + Vector((0, 0, .25*s)), tip + dd * .32 * s + Vector((0, 0, .62*s))]
            b.tube(pp, [.09*s, .075*s, .045*s, .008], 'moss', sides=6)
        for j in (4, 8):
            ring_r = lerp(.16, .05, j / 14) * 1.35
            b.tube(b.arc(pts[j], ring_r, 0, 360, 10, 'Z')[:-1], .03, 'brass', sides=5, closed=True)
    for k in range(11):
        leaf(b, (0, 0, .05), k * 2.0 + .1, b.rng.uniform(1.2, 2.2), b.rng.uniform(.22, .38), b.rng.uniform(.5, 1.1), .3, 'moss', k % 2 == 0)
    b.rock((1.6, 1.6, .7), (0, 0, .1), 'rock', sub=3, facets=10)

def glowplant_b(b):
    pts = [Vector((.35 * sin(t * 4), .25 * sin(t * 3 + 1), 3.6 * t)) for t in (i / 12 for i in range(13))]
    b.tube(pts, [lerp(.38, .16, i / 12) * (1 + .12 * sin(i * 2.6)) for i in range(13)], 'coral', sides=12)
    top = pts[-1]
    for k in range(9):
        leaf(b, tuple(top), k * 2 * pi / 9 + .2, b.rng.uniform(2.0, 2.7), b.rng.uniform(.42, .6), b.rng.uniform(.9, 1.5), b.rng.uniform(1.2, 2.0), 'moss')
    for k in range(6):
        a = k * 1.9
        d = Vector((cos(a), sin(a), 0))
        p = top + d * b.rng.uniform(.6, 1.2) + Vector((0, 0, .5))
        L = b.rng.uniform(.9, 2.2)
        b.tube([top, p, p + d * .25 + Vector((0, 0, -L * .5)), p + d * .3 + Vector((0, 0, -L))], .022, 'coral', sides=5)
        b.lathe([(0, -.36), (.13, -.24), (.17, -.04), (.08, .12), (0, .16)], 'glow', 12, mat=M(tuple(p + d * .3 + Vector((0, 0, -L)))))
    b.lathe([(0, -.1), (.42, .1), (.5, .5), (.3, .9), (0, 1.15)], 'glow2', 16, mat=M(tuple(top)))
    for j in range(5):
        a = j * 2 * pi / 5
        d = Vector((cos(a), sin(a), 0))
        b.tube([top + d * .3, top + d * .72 + Vector((0, 0, .5)), top + d * .5 + Vector((0, 0, 1.15)), top + d * .12 + Vector((0, 0, 1.5))], [.13, .1, .06, .01], 'coral', sides=8)
        r0 = [Vector((0, 0, .9)), d * .6 + Vector((0, 0, .35)), d * 1.2 + Vector((0, 0, .05))]
        b.tube(r0, [.2, .14, .03], 'coral', sides=8)

def bridge_ruin(b):
    for x in (-10, 1.5):
        b.stone_block((3.6, 7.4, 1.2), (x, 0, .6), 'rock', chip=.5, res=.5)
        for i in range(4):
            b.stone_block((2.8 - i * .12, 6.0 - i * .2, 1.6), (x + b.rng.uniform(-.1, .1), 0, 2.0 + i * 1.62), chip=.45, res=.8, amp=.06, rot=(0, 0, b.rng.uniform(-2, 2)))
        for sg in (1, -1):
            b.prism([(-.9, 0), (.9, 0), (0, 6.0)], 1.4, 'sandstone', mat=M((x, sg * 3.3, 1.0), (sg * 7, 0, 0)), bevel=.12, max_edge=1.3)
    for a0 in (-10,):
        x0, x1, zs, rise = -8.6, .1, 6.2, 2.6
        n = 9
        for i in range(n):
            t0, t1 = i / n + .004, (i + 1) / n - .004
            def p(t, off):
                return (lerp(x0, x1, t), zs + rise * sin(pi * t) + off)
            b.prism([p(t0, 0), p((t0 + t1) / 2, 0), p(t1, 0), p(t1, 1.25), p(t0, 1.25)], 5.6, 'sandstone', bevel=.1, max_edge=1.6, angle=34)
    x = -13.6
    while x < 7.6:
        w = b.rng.uniform(1.5, 2.2)
        end = x > 4
        for k in (-1, 0, 1):
            if end and b.rng.random() < .45:
                continue
            b.stone_block((w - .08, 2.1, .75), (x + w / 2, k * 2.15, 10.3 - (.5 * (x - 4) / 4 if end else 0)), chip=.4, res=.75,
                          rot=(b.rng.uniform(-1.5, 1.5), 8 if end else b.rng.uniform(-1, 1), b.rng.uniform(-1, 1)))
        x += w
    for x in (-13, -9.8, -6.6, -3.4, -.2, 3.0):
        for sg in (1, -1):
            if (x, sg) in ((-3.4, 1), (3.0, -1)):
                continue
            b.stone_block((.7, .6, 1.3), (x, sg * 3.1, 11.25), 'rock', chip=.2, res=.45)
            b.lathe([(.28, 0), (.18, .25), (0, .5)], 'brass', 8, mat=M((x, sg * 3.1, 11.9)))
            if sg < 0 or x < 0:
                b.stone_block((2.4, .35, .3), (x + 1.6, sg * 3.1, 11.55), 'sandstone', chip=.2, res=.4)
    for k in range(7):
        b.rod((6.8 + b.rng.uniform(-.5, .5), -3 + k, 9.95), (8.3 + b.rng.uniform(-.3, .9), -3 + k + b.rng.uniform(-.4, .4), 9.2 - b.rng.uniform(0, 1.3)), .06, 'rust', 6)
    for _ in range(12):
        s = b.rng.uniform(.8, 2.4)
        b.rock((s, s * 1.2, s * .7), (b.rng.uniform(4, 13), b.rng.uniform(-4, 4), s * .2), 'sandstone', sub=3, facets=18, noise_amp=.06)
    for k in range(5):
        pts = [Vector((-6 + k * 1.3, -3.2, 10.4))]
        for i in range(5):
            pts.append(pts[-1] + Vector((b.rng.uniform(-.3, .3), -.06, -b.rng.uniform(.4, 1.1))))
        b.tube(pts, [.09, .08, .07, .05, .03, .01], 'moss', sides=5)

PIECES = {
    'cliff_a': dict(fn=cliff_a, size=(20, 60, 40), budget=25000, fit=True, view=(1, -.6, .12)),
    'cliff_b': dict(fn=cliff_b, size=(20, 60, 40), budget=25000, fit=True, view=(1, -.6, .12)),
    'cliff_c': dict(fn=cliff_c, size=(20, 60, 40), budget=25000, fit=True, view=(1, -.6, .12)),
    'boulder_a': dict(fn=boulder_a, size=(6, 4.6, 5.4), budget=12000, fit=True),
    'boulder_b': dict(fn=boulder_b, size=(5, 6, 4.8), budget=12000, fit=True),
    'column': dict(fn=column, size=(None, 14, None), budget=25000),
    'column_broken': dict(fn=column_broken, size=(None, None, None), budget=25000),
    'ruin_arch': dict(fn=ruin_arch, size=(20, None, None), budget=25000, fit=False, view=(.45, -1, .18)),
    'ruin_head': dict(fn=ruin_head, size=(20, None, None), budget=25000, fit=False, view=(.35, -1, .45)),
    'glowplant_a': dict(fn=glowplant_a, size=(None, 6, None), budget=12000),
    'glowplant_b': dict(fn=glowplant_b, size=(None, 5.2, None), budget=12000),
    'bridge_ruin': dict(fn=bridge_ruin, size=(None, None, None), budget=25000, view=(.4, -1, .3)),
}
if __name__ == '__main__':
    run_group('w3', PIECES)
