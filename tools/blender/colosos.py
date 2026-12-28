"""Colossi of Stellar Zero: sky leviathan, temple guardian, derelict dreadnought.
Blender space: Z up, +Y forward -> glTF Y up, -Z forward. 1 unit = 1 m.
blender --background --factory-startup --python colosos.py -- [names] [norender]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *

kit.SLOTS.update({'fuego': ((1.0, .30, .02), 0, .4, 5.0), 'grate': ((.05, .05, .06), .7, .6, 0)})
SHOTS = os.path.join(kit.ROOT, 'tools', 'shots', 'out')
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))


# ================================================================ raw closed meshes (for remesh)
def loft_raw(rings):
    n, m = len(rings[0]), len(rings)
    v = [Vector(p) for r in rings for p in r]
    f = []
    for i in range(m - 1):
        a, c = i * n, (i + 1) * n
        for j in range(n):
            k = (j + 1) % n
            f.append((a + j, a + k, c + k, c + j))
    f.append(tuple(range(n - 1, -1, -1)))
    f.append(tuple(range((m - 1) * n, m * n)))
    return v, f

def ball(c, r, rot=(0, 0, 0), sub=3):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    r = (r, r, r) if not isinstance(r, (tuple, list)) else r
    mat = M(c, rot, r)
    v = [mat @ p.co for p in bm.verts]
    f = [tuple(x.index for x in fc.verts) for fc in bm.faces]
    bm.free()
    return v, f

def capsule(pts, radii, sides=14):
    """tapered round limb: list of raw meshes (tube + joint balls)"""
    pts = [Vector(p) for p in pts]
    out = []
    for i in range(len(pts) - 1):
        a, c = pts[i], pts[i + 1]
        q = (c - a).to_track_quat('Z', 'Y')
        rings = [[p + q @ Vector((cos(2*pi*j/sides) * r, sin(2*pi*j/sides) * r, 0)) for j in range(sides)]
                 for p, r in ((a, radii[i]), (c, radii[i + 1]))]
        out.append(loft_raw(rings))
    out += [ball(p, r, sub=3) for p, r in zip(pts, radii)]
    return out

def slab_raw(c, size, rot=(0, 0, 0), taper=(1, 1), shift=(0, 0)):
    sx, sy, sz = (s / 2 for s in size)
    tx, ty = taper
    ox, oy = shift
    v = [(-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz), (-sx*tx+ox, -sy*ty+oy, sz),
         (sx*tx+ox, -sy*ty+oy, sz), (sx*tx+ox, sy*ty+oy, sz), (-sx*tx+ox, sy*ty+oy, sz)]
    mat = M(c, rot)
    return [mat @ Vector(p) for p in v], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]

def mesh_object(v, f):
    me = bpy.data.meshes.new('tmp')
    me.from_pydata([tuple(p) for p in v], [], f)
    me.update()
    ob = bpy.data.objects.new('tmp', me)
    bpy.context.scene.collection.objects.link(ob)
    return ob

def evaluated(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)
    return me

def sculpt(raws, voxel, smooth=4, disp=None, target=20000):
    """union of closed meshes -> voxel remesh -> smooth -> displace -> decimate"""
    v, f = [], []
    for rv, rf in raws:
        base = len(v)
        v += rv
        f += [tuple(base + i for i in face) for face in rf]
    ob = mesh_object(v, f)
    mod = ob.modifiers.new('r', 'REMESH')
    mod.mode = 'VOXEL'
    mod.voxel_size = voxel
    mod.adaptivity = 0
    if smooth:
        s = ob.modifiers.new('s', 'SMOOTH')
        s.factor = .6
        s.iterations = smooth
    me = evaluated(ob)
    if disp:
        nrm = [n.vector.copy() for n in me.vertex_normals]
        for p, n in zip(me.vertices, nrm):
            p.co = disp(p.co.copy(), n)
        me.update()
    n = sum(len(p.vertices) - 2 for p in me.polygons)
    if n > target:
        d = ob.modifiers.new('d', 'DECIMATE')
        d.ratio = target / n
        d.use_collapse_triangulate = True
        me = evaluated(ob)
    me.calc_loop_triangles()
    out_v = [p.co.copy() for p in me.vertices]
    out_f = [tuple(t.vertices) for t in me.loop_triangles]
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return out_v, out_f


class Surf:
    """ray-cast view of a sculpted mesh, for laying details on it"""
    def __init__(self, v, f):
        self.t = BVHTree.FromPolygons(v, f)

    def hit(self, origin, d):
        """outermost surface point from `origin` towards d, with normal"""
        d = Vector(d).normalized()
        o = Vector(origin) + d * 400
        h = self.t.ray_cast(o, -d)
        if h[0] is None:
            h = self.t.find_nearest(Vector(origin))
        return h[0], h[1].normalized()


def shell(b, fn, nu, nv, lift, thick, slot, jag=0.0, angle=50, **kw):
    """closed curved plate laid on a surface. fn(u,v in 0..1) -> (point, normal)"""
    G = [[fn(i / nu, j / nv) for j in range(nv + 1)] for i in range(nu + 1)]
    r = b.rng
    verts = []
    for layer in (0, 1):
        for i in range(nu + 1):
            for j in range(nv + 1):
                p, n = G[i][j]
                edge = i in (0, nu) or j in (0, nv)
                if layer:
                    verts.append(p - n * thick)
                else:
                    h = lift * (.55 if edge else 1.0) * (1 + jag * r.uniform(-1, 1))
                    verts.append(p + n * h)
    W = nv + 1
    N = (nu + 1) * W
    faces = []
    for i in range(nu):
        for j in range(nv):
            a = i * W + j
            faces.append((a, a + W, a + W + 1, a + 1))
            faces.append((N + a, N + a + 1, N + a + W + 1, N + a + W))
    border = ([(i, 0) for i in range(nu)] + [(nu, j) for j in range(nv)]
              + [(i, nv) for i in range(nu, 0, -1)] + [(0, j) for j in range(nv, 0, -1)])
    for k, (i, j) in enumerate(border):
        i2, j2 = border[(k + 1) % len(border)]
        a, c = i * W + j, i2 * W + j2
        faces.append((a, c, N + c, N + a))
    return b.add(verts, faces, slot, angle=angle, **kw)

def dome(b, p, n, r, slot, h=.5, segs=8):
    q = Vector(n).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    return b.lathe([(r, -r * .5), (r, r * h * .35), (r * .65, r * h), (0, r * h * 1.25)], slot, segs,
                   mat=Matrix.Translation(Vector(p)) @ q, angle=60)

def curved(p, d, length, bend, n=5):
    """points of a curving spike from p along d, curving towards bend"""
    p, d, bend = Vector(p), Vector(d).normalized(), Vector(bend)
    out = [p]
    for i in range(1, n + 1):
        p = p + (d + bend * (i / n)).normalized() * (length / n)
        out.append(p)
    return out

def horn(b, p, d, length, r, slot, bend=(0, -.7, 0), sides=7, n=5, **kw):
    pts = curved(p, d, length, bend, n)
    rad = [max(.04, r * (1 - i / n) ** .8) for i in range(n + 1)]
    b.tube(pts, rad, slot, sides=sides, angle=55, **kw)

def hang(b, p, length, r, slot='rock', sides=5, n=6, sway=1.0):
    """root / vine / icicle string hanging from p"""
    R = b.rng
    p = Vector(p)
    off = Vector((R.uniform(-9, 9), R.uniform(-9, 9), R.uniform(-9, 9)))
    pts, rad = [], []
    for i in range(n + 1):
        t = i / n
        q = p + Vector((noise.noise(off + Vector((t * 2.3, 0, 0))), noise.noise(off + Vector((0, t * 2.3, 0))), 0)) * sway * length * .18 * t
        pts.append(q - Z * length * t)
        rad.append(max(.05, r * (1 - t * .85)))
    b.tube(pts, rad, slot, sides=sides, angle=60)


# ================================================================ LEVIATHAN
# y, half width, top, bottom, centre z
LEV = [(150, 4.5, 3.5, -1.0), (146, 10, 7.5, -2.5), (136, 16, 13, -3.5), (120, 20, 17, -5), (104, 21, 17.5, -10),
       (90, 21.5, 18.5, -18), (68, 24, 20, -21), (40, 25, 21, -21), (10, 22.5, 19.5, -18), (-25, 16.5, 15.5, -12),
       (-60, 10.5, 11, -7), (-95, 6, 7.5, -4), (-122, 3.8, 4.8, -2.6), (-138, 3.0, 3.0, -2.0), (-145, 1.6, 1.6, -1.2)]

def lev_at(y):
    tab = sorted(LEV)
    return [interp([(r[0], r[k]) for r in tab], y) for k in (1, 2, 3)]

def lev_ring(y, w, top, bot, n=32, flat=.0):
    zc = (top + bot) / 2
    out = []
    for j in range(n):
        a = 2 * pi * j / n
        c, s = cos(a), sin(a)
        e = 2 / 2.35
        x = w * math.copysign(abs(c) ** e, c)
        z = zc + ((top - zc) if s > 0 else (zc - bot)) * math.copysign(abs(s) ** e, s)
        out.append(Vector((x, y, z)))
    return out

def lev_belly_angle(p):
    w, top, bot = lev_at(p.y)
    zc = (top + bot) / 2
    return math.degrees(math.atan2(abs(p.x) / max(w, .1), (p.z - zc) / max((top - bot) / 2, .1)))

def stage(b, label):
    n = sum(len(p.f) for p in b.parts)
    print('INFO stage', label, n - getattr(b, 'seen', 0), flush=True)
    b.seen = n

def leviatan(b):
    r = b.rng
    ys = [150, 148, 144, 138, 130, 120, 108, 96, 84, 68, 52, 40, 24, 10, -8, -25, -42, -60, -78, -95, -110, -122, -132, -140, -145]
    raws = [loft_raw([lev_ring(y, *lev_at(y)) for y in ys][::-1])]
    # lower jaw: open wedge under the head
    jaw = [(147, 5, -7.5, -11), (142, 12, -8.5, -16), (130, 17.5, -10, -21), (116, 20, -10, -23), (102, 20, -6, -23), (86, 19, 0, -20), (70, 16, 0, -16)]
    raws.append(loft_raw([lev_ring(y, w, t, bt) for y, w, t, bt in jaw][::-1]))
    # cheek / skull masses
    for s in (1, -1):
        raws.append(ball((s * 13, 112, 4), (8.5, 17, 7.5), (0, 0, s * 8)))
        raws.append(ball((s * 8, 132, 7), (6, 14, 5), (8, 0, s * 12)))
        raws.append(ball((s * 17, 62, -6), (9, 20, 9)))
    raws.append(ball((0, 46, 12), (15, 34, 10)))

    off = Vector((3.1, 7.7, 1.9))
    def disp(p, n):
        d = .75 * fbm(p * .085 + off, 4) + .3 * fbm(p * .33 - off, 2)
        th = lev_belly_angle(p)
        if th < 80 and -90 < p.y < 100:      # craggy island back
            d += 1.5 * max(0, noise.noise(p * .12 + off * 3)) * smooth01((80 - th) / 30)
        if th < 115:                          # skin folds
            d -= .5 * max(0, 1 - abs(noise.noise(Vector((p.x * .06, p.y * .22, p.z * .06)))) * 6)
        return p + n * d
    v, f = sculpt(raws, 1.05, 4, disp, 20000)
    S = Surf(v, f)

    def skin(c, n):
        th = lev_belly_angle(c)
        wob = 7 * noise.noise(c * .06)
        if c.y > 96 and -12 < c.z < -3 and n.z * (1 if c.z < -8 else -1) > .5 and abs(c.x) < 17:
            return 'coral'                    # inside of the mouth
        if th > 112 + wob:
            return 'sandstone'
        if th < 48 + wob * 3 and -80 < c.y < 90 and noise.noise(c * .075 + off) > .02:
            return 'moss' if noise.noise(c * .11 - off) > -.05 else 'rock'
        return 'basalt'
    b.add(v, f, 'basalt', angle=75, recalc=False, slot_fn=skin, tint=.5, max_edge=5.9)

    stage(b, 'body')
    def at(y, th, x_sign=1):
        w, top, bot = lev_at(y)
        a = radians(th)
        return S.hit((0, y, (top + bot) / 2), (x_sign * sin(a) * max(w, 1), 0, cos(a) * max((top - bot) / 2, 1)))

    def plate_at(y0, y1, th0, th1, lift, thick, slot, side=1, nu=4, nv=4, jag=.25, taper=.35, sweep=0.0):
        def fn(u, vv):
            mid = (th0 + th1) / 2
            th = mid + (th0 + (th1 - th0) * vv - mid) * (1 - taper * u)
            y = y0 + (y1 - y0) * u - sweep * abs(vv - .5) * 2
            return at(y, th, side)
        shell(b, fn, nu, nv, lift, thick, slot, jag=jag, angle=45, max_edge=5.9)

    # pleated pale belly
    for k in range(8):
        for s in (1, -1):
            th = 178 - k * 8.6 - 3
            y0, y1 = 140 - k * 2, -28 - 9 * ((k * 3) % 5)
            if k >= 3:
                y0 = 90
            n = int((y0 - y1) / 5.4)
            pts, rad = [], []
            for i in range(n + 1):
                t = i / n
                y = y0 + (y1 - y0) * t
                p, nn = at(y, th + 1.5 * noise.noise(Vector((y * .03, k, s))), s)
                pts.append(p + nn * .15)
                rad.append(.95 * sin(pi * (.06 + .88 * t)) ** .5 * (1 if abs(y) < 120 else .5))
            b.tube(pts, rad, 'sandstone', sides=5, angle=70, max_edge=5.9)

    stage(b, 'pleats')
    # bioluminescent spots: two orderly lines per flank
    for s in (1, -1):
        for th, y0, y1, step, rr in ((106, 98, -72, 6.5, .75), (116, 90, -40, 9.5, .5)):
            y = y0
            while y > y1:
                p, n = at(y, th, s)
                dome(b, p + n * .25, n, rr * (.6 + .4 * sin(pi * (y - y1) / (y0 - y1))), 'glow', segs=6)
                y -= step

    stage(b, 'spots')
    # brow plates, snout armour and jaw line
    for i, (y0, y1, a, c) in enumerate(((150, 136, 0, 40), (139, 124, 0, 36), (127, 111, 0, 32), (114, 98, 0, 28), (101, 86, 0, 24))):
        for s in (1, -1):
            plate_at(y0, y1, a + 1, c, 1.3 + i * .25, 1.0, 'basalt' if i % 2 else 'rock', s, 4, 4, sweep=4)
    for s in (1, -1):
        for y0, y1, a, c in ((136, 122, 50, 68), (125, 108, 48, 66), (111, 94, 46, 68)):   # heavy brow
            plate_at(y0, y1, a, c, 2.8, 1.2, 'rock', s, 5, 4, taper=.2)
        y = 147.0
        while y > 92:                                                                      # knobbed lip
            w = interp([(92, 21), (104, 20), (122, 19), (136, 15), (148, 8)], y)
            p, n = S.hit((0, y, -2.0 - (150 - y) * .02), (s, 0, 0))
            b.rock((2.6, 4.6, 2.2), tuple(p - n * .2), 'rock', sub=1, facets=6, noise_amp=.2, angle=40)
            y -= 4.3
        # eyes: three per side, stepped rims
        for i, (y, th, rr) in enumerate(((119, 78, 2.5), (110.5, 80, 1.9), (104, 83, 1.4))):
            p, n = at(y, th, s)
            q = n.to_track_quat('Z', 'Y').to_matrix().to_4x4()
            m = Matrix.Translation(p + n * .4) @ q
            b.lathe([(rr * 1.7, -2), (rr * 1.75, .3), (rr * 1.35, 1.0), (rr * 1.1, .55), (rr * .8, -1)], 'rock', 14, mat=m, closed=True, angle=55)
            dome(b, p + n * .7, n, rr, 'glow', h=.55, segs=12)
            b.lathe([(rr * .16, rr * .5), (rr * .16, rr * .78), (0, rr * .84)], 'basalt', 6,
                    mat=m @ Matrix.Diagonal((1, 3.2, 1, 1)), angle=60)
        # baleen / teeth
        y = 143.5
        k = 0
        while y > 100:
            w = interp([(100, 17.5), (110, 18), (125, 16.5), (136, 14), (144, 9)], y)
            ztop = S.t.ray_cast(Vector((s * w * .9, y, -8.0)), Z, 30)
            if ztop[0] is not None:
                top = ztop[0] + Z * .7
                ln = interp([(100, 2.0), (115, 5.2), (135, 5.0), (144, 3.0)], y) * (1 if k % 2 else .78)
                b.tube([top, top + Vector((-s * .25, -.35, -ln * .55)), top + Vector((-s * .9, -1.1, -ln))],
                       [.62, .42, .06], 'sandstone', sides=5, angle=60)
            zb = S.t.ray_cast(Vector((s * w * .86, y - .9, -7.5)), -Z, 30)
            if zb[0] is not None and k % 2 == 0:
                b.rod(zb[0] - Z * .6, zb[0] + Vector((-s * .3, -.3, 2.1)), .5, 'concrete', 5, r2=.05)
            y -= 2.15
            k += 1
        # chin barbels
        for i, y in enumerate((140, 131, 121)):
            p, n = S.hit((0, y, -16), (s * .5, 0, -1))
            hang(b, p + Z, 10 + i * 2.5, .8, 'basalt', 6, 7, 1.3)

    stage(b, 'head')
    # dorsal ridge of bony spines
    y = 96
    i = 0
    while y > -126:
        p, n = at(y, 0)
        hh = interp([(-126, 2.0), (-80, 5), (-30, 10), (20, 11.5), (60, 8), (96, 3.5)], y) * (1.0 if i % 2 == 0 else .62)
        horn(b, p - n * 1.5, (0, -.45, 1), hh + 1.5, hh * .24 + .4, 'concrete', (0, -1.0, -.1), 7, 6, max_edge=5.9)
        dome(b, p, n, min(2.85, hh * .3 + .7), 'rock', h=.4, segs=9)
        y -= 3.5 + hh * .55
        i += 1
    for y in range(80, -105, -13):
        for s in (1, -1):
            p, n = at(y - 3, 30, s)
            horn(b, p - n, n + Vector((0, -.6, .2)), 4.2 + r.uniform(-1, 2) - (3 if y < -50 else 0) * .5, 1.1, 'concrete', (0, -.8, 0), 6, 4)

    # flank scutes
    for s in (1, -1):
        y = 76
        while y > -105:
            ln = interp([(-105, 7), (0, 13), (76, 12)], y)
            plate_at(y, y - ln, 42 + r.uniform(-5, 4), 64 + r.uniform(-4, 6), 1.1, .9, 'basalt', s, 2, 3, taper=.6, sweep=-2)
            y -= ln * .8

    stage(b, 'spine+scutes')
    # ---- the island on its back
    def seat(y, th, s):
        p, n = at(y, th, s)
        return p, (n + Z * .7).normalized()

    def coral_tree(p, up, size, depth=3, slot='coral'):
        def branch(p0, d, ln, rad, lv):
            mid = p0 + d * ln * .5 + Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-.3, .6))) * ln * .15
            p1 = mid + (d + Z * .6).normalized() * ln * .55
            b.tube([p0, mid, p1], [rad, rad * .8, rad * .55], slot, sides=5, angle=60)
            if lv:
                for _ in range(2 if lv < depth else 3):
                    nd = (d * .5 + Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(0, 1)))).normalized()
                    branch(mid if r.random() < .5 else p1, nd, ln * .7, rad * .55, lv - 1)
        branch(p - up * .8, up, size, size * .14, depth - 1)

    def tubes(p, up, size, slot):
        for _ in range(r.randint(4, 7)):
            d = (up + Vector((r.uniform(-.6, .6), r.uniform(-.6, .6), 0))).normalized()
            base = p + Vector((r.uniform(-1, 1), r.uniform(-1, 1), 0)) * size * .45 - up * 1.0
            h = size * r.uniform(.5, 1.3)
            rr = size * r.uniform(.14, .26)
            q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
            b.lathe([(rr * 1.2, 0), (rr * .8, h * .55), (rr, h), (rr * .65, h), (rr * .5, h * .45)], slot, 8,
                    mat=Matrix.Translation(base) @ q, closed=True, angle=55)

    for i in range(15):
        y = r.uniform(-62, 82)
        s = r.choice((1, -1))
        p, up = seat(y, r.uniform(12, 50), s)
        coral_tree(p, up, r.uniform(3.2, 6.0), 3 if i < 9 else 2, 'coral')
    for i in range(14):
        p, up = seat(r.uniform(-70, 85), r.uniform(8, 60), r.choice((1, -1)))
        tubes(p, up, r.uniform(2.2, 4.2), r.choice(('concrete', 'concrete', 'coral', 'sandstone')))
    for i in range(30):
        p, up = seat(r.uniform(-78, 84), r.uniform(5, 52), r.choice((1, -1)))
        sz = r.uniform(3, 5.8)
        b.rock((sz, sz * 1.3, sz * .75), tuple(p - up * sz * .12), 'moss' if i % 3 else 'rock', sub=2, facets=8, noise_amp=.25, angle=50)
    for i in range(34):     # barnacle clusters on head and flanks
        y = r.uniform(30, 140)
        p, n = at(y, r.uniform(20, 62) if y > 95 else r.uniform(62, 100), r.choice((1, -1)))
        rr = r.uniform(.45, 1.2)
        q = n.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        b.lathe([(rr, -.5), (rr * .6, rr * .7), (rr * .35, rr * .75), (rr * .25, rr * .2)], 'concrete', 6, mat=Matrix.Translation(p) @ q, angle=55)

    stage(b, 'island')
    def carved_box(size, loc, slot, rot=(0, 0, 0)):
        j = lambda: r.uniform(-4, 4)
        b.box(size, loc, slot, rot=(rot[0] + j(), rot[1] + j(), rot[2] + j()), bevel=min(size) * .14,
              taper=(r.uniform(.9, 1.04), r.uniform(.9, 1.04)), angle=50, max_edge=5.9)
    # ruined arches
    def arch(y, s, th, span, hgt, broken):
        c, _ = at(y, th, s)
        base = c.z - 1.5
        for k, e in enumerate((-1, 1)):
            h = hgt if not (broken and e > 0) else hgt * .55
            n = 4 if h == hgt else 2
            for i in range(n):
                carved_box((2.8 - i * .12, 2.8 - i * .12, h / n * .97), (c.x, y + e * span / 2, base + h / n * (i + .5)), 'sandstone',
                              rot=(0, 0, r.uniform(-8, 8)))
            carved_box((3.6, 3.6, 1.0), (c.x, y + e * span / 2, base + h), 'concrete')
        N = 7
        for i in range(N if not broken else 4):
            a = pi * (i + .5) / N
            rad = span / 2
            carved_box((2.6, rad * pi / N * 1.04, 2.0), (c.x, y - cos(a) * rad, base + hgt + .5 + sin(a) * rad * .8), 'sandstone',
                          rot=(90 - math.degrees(a), 0, 0))
    arch(52, 1, 24, 13, 11, False)
    arch(34, -1, 30, 11, 9, True)
    arch(12, 1, 34, 9, 8, True)
    arch(-22, -1, 18, 10, 8.5, False)
    for y, s, th, h in ((66, -1, 22, 9), (44, -1, 14, 6), (-4, -1, 40, 7), (24, 1, 14, 10)):
        p, _ = at(y, th, s)
        carved_box((2.6, 2.6, h), (p.x, y, p.z + h / 2 - 1.5), 'sandstone', rot=(r.uniform(-8, 8), r.uniform(-8, 8), 20))

    stage(b, 'arches')
    # hanging roots and weed under the flanks and belly
    for i in range(56):
        s = r.choice((1, -1))
        if i < 34:
            y, th = r.uniform(-55, 70), r.uniform(68, 100)
        else:
            y, th = r.uniform(-75, 40), r.uniform(140, 176)
        p, n = at(y, th, s)
        hang(b, p - n * .4, r.uniform(6, 17) if i >= 34 else r.uniform(4, 11), r.uniform(.3, .65), 'moss' if i % 3 == 0 else 'rock', 4, 6)
        if i % 6 == 0:
            b.rock((3.5, 5, 2.5), tuple(p), 'moss', sub=2, facets=6, noise_amp=.3)

    stage(b, 'roots')
    # ---- fins
    def blade(sec, s, tn, ribs=4, spots=0, scallop=0.0):
        """sec(t) -> (x, y_lead, y_trail, z, thickness); mirrored by s"""
        n = 12
        rings = []
        for i in range(tn + 1):
            t = i / tn
            x, yl, yt, z, th = sec(t)
            yl += scallop * max(0, sin(t * pi * 11)) * (1 - t) ** .3
            ch = yl - yt
            top, bot = [], []
            for j in range(n + 1):
                u = .5 - .5 * cos(pi * j / n)          # 0 leading .. 1 trailing
                y = yl - ch * u
                h = th * max(.06, (sin(pi * u ** .65)) ** .8) * .5
                ripple = .18 * th * u * sin(u * 3 + t * 34)
                top.append(Vector((s * x, y, z + h + ripple)))
                bot.append(Vector((s * x, y, z - h * .75 + ripple)))
            rings.append(top + bot[::-1][1:-1])
        b.loft(rings, 'basalt', angle=55, max_edge=7.8, tint=.5,
               slot_fn=lambda c, nn: 'sandstone' if nn.z < -.45 else 'basalt')
        for k in range(ribs):
            u = .1 + k * .19
            pts, rad = [], []
            for i in range(0, tn - 1):
                t = i / tn
                x, yl, yt, z, th = sec(t)
                uu = u * (1 - .25 * t)
                h = th * (sin(pi * uu ** .65)) ** .8 * .5
                pts.append(Vector((s * x, yl - (yl - yt) * uu, z + h + .18 * th * uu * sin(uu * 3 + t * 34))))
                rad.append(max(.15, (1.3 - k * .2) * (1 - t * .85)))
            b.tube(pts, rad, 'rock', sides=5, angle=60, max_edge=7.9)
        for i in range(spots):
            t = .1 + .82 * i / spots
            x, yl, yt, z, th = sec(t)
            u = .72
            h = th * (sin(pi * u ** .65)) ** .8 * .5 * .75
            p = Vector((s * x, yl - (yl - yt) * u, z - h + .18 * th * u * sin(u * 3 + t * 34)))
            dome(b, p, (0, 0, -1), .75 * (1 - .45 * t), 'glow', segs=7)
        for i in range(9):   # barnacle knobs on the leading edge
            t = .08 + .1 * i
            x, yl, yt, z, th = sec(t)
            b.rock((th * .7 + .5,) * 3, (s * x, yl + scallop * max(0, sin(t * pi * 11)) * (1 - t) ** .3 - .5, z), 'rock', sub=1, facets=5, noise_amp=.2)

    for s in (1, -1):
        def pect(t):
            x = 17 + 68 * t
            yl = interp([(0, 84), (.2, 76), (.45, 60), (.7, 38), (.9, 14), (1, -2)], t)
            yt = interp([(0, 44), (.2, 46), (.45, 36), (.7, 20), (.9, 4), (1, -4)], t)
            z = -9 - 20 * smooth01(t * 1.25) + 9 * t ** 3
            th = interp([(0, 9), (.2, 5.5), (.6, 2.8), (1, .7)], t)
            return x, yl, yt, z, th
        blade(pect, s, 26, 4, 16, 2.4)

        def rear(t):
            x = 7 + 31 * t
            yl = interp([(0, -34), (.4, -45), (.75, -60), (1, -74)], t)
            yt = interp([(0, -56), (.4, -62), (.75, -70), (1, -76)], t)
            return x, yl, yt, -5 - 7 * t, interp([(0, 4.5), (.4, 2), (1, .5)], t)
        blade(rear, s, 14, 3, 7, 1.0)

        def fluke(t):
            x = .2 + 34.8 * t
            yl = interp([(0, -124), (.15, -126), (.45, -130), (.75, -137), (1, -147.5)], t)
            yt = interp([(0, -141), (.12, -144), (.45, -146.5), (.75, -148), (1, -150)], t)
            return x, yl, yt, -.5 + 3 * t ** 2, interp([(0, 5), (.3, 2.6), (1, .5)], t)
        blade(fluke, s, 16, 3, 6, .6)


# ================================================================ COLOSSUS
def cracks_fn(paths, width, depth):
    segs = [(Vector(a), Vector(c)) for p in paths for a, c in zip(p, p[1:])]
    def near(p):
        best = 1e9
        for a, c in segs:
            d = c - a
            t = max(0, min(1, (p - a).dot(d) / d.length_squared))
            best = min(best, (p - a - d * t).length)
        return best
    def f(p):
        q = p + Vector((noise.noise(p * .25), noise.noise(p * .25 + Vector((9, 0, 0))), noise.noise(p * .25 + Vector((0, 9, 0))))) * width
        return depth * max(0, 1 - near(q) / width)
    return f

def stone_disp(off, grain=1.0, extra=None):
    def disp(p, n):
        big = fbm(p * .06 + off, 4) * .9
        # carved courses: horizontal joints between stone blocks
        row = p.z / 9.0 + .12 * noise.noise(p * .08)
        joint = max(0, 1 - abs(row - round(row)) * 9.0 / .55)
        lay = math.floor(row)
        col = (math.atan2(p.x, p.y + 1) * 22 + lay * 2.3) / 7.0
        joint = max(joint, max(0, 1 - abs(col - round(col)) * 7.0 / .55) * .8)
        d = big + .28 * fbm(p * .3 - off, 3) - .75 * joint
        d -= max(0, noise.noise(p * .14 + off * 2) - .35) * 5.0     # spalled patches
        d *= grain
        if extra:
            d -= extra(p)
        return p + n * d
    return disp

def vein(b, S, axis_pt, pts2, r=.45, slot='glow2', step=2.2):
    """glowing thread laid on the surface along a path of (point) guides, projected from axis"""
    out = []
    for a, c in zip(pts2, pts2[1:]):
        a, c = Vector(a), Vector(c)
        n = max(2, int((c - a).length / step))
        for i in range(n):
            q = a.lerp(c, i / n)
            o = axis_pt(q)
            p, nn = S.hit(o, q - o)
            out.append(p + nn * .12 + Vector((noise.noise(q * .5), 0, noise.noise(q * .5 + Vector((5, 5, 5))))) * .5)
    b.tube(out, [max(.12, r * sin(pi * (i + .5) / len(out)) ** .5) for i in range(len(out))], slot, sides=4, angle=60)

def moss_on(b, S, n, box, size, hang_p=.4):
    """moss cushions + roots on upward ledges inside box ((x0,x1),(y0,y1),(z0,z1))"""
    r = b.rng
    done, tries = 0, 0
    while done < n and tries < n * 30:
        tries += 1
        o = Vector((r.uniform(*box[0]), r.uniform(*box[1]), box[2][1]))
        h = S.t.ray_cast(o, -Z, box[2][1] - box[2][0])
        if h[0] is None or h[1].z < .5:
            continue
        sz = size * r.uniform(.6, 1.5)
        b.rock((sz * 1.5, sz * 1.3, sz * .45), tuple(h[0]), 'moss', sub=2, facets=5, noise_amp=.35, angle=55)
        if r.random() < hang_p:
            d = Vector((h[0].x, h[0].y, 0))
            hang(b, h[0] + Vector((0, sz * .55, 0)), r.uniform(5, 18), .55, 'moss', 4, 6, .6)
        done += 1

def pauldron(b, c, s, scale=1.0):
    """stepped shoulder plates: overlapping curved tiers arching over the joint"""
    c = Vector(c)
    tiers = [(22.5, -8, 52, 'sandstone'), (25.5, 24, 74, 'sandstone'), (27.5, 52, 98, 'concrete')]
    for k, (rad, a0, a1, slot) in enumerate(tiers):
        rad *= scale
        def fn(u, v, rad=rad, a0=a0, a1=a1):
            phi = radians(a0 + (a1 - a0) * v) if a0 > 0 else radians(-38 + 90 * v)
            th = radians(-100 + 200 * u)
            d = Vector((s * sin(phi), cos(phi) * sin(th), cos(phi) * cos(th)))
            return c + Vector((d.x * rad, d.y * rad * .95, d.z * rad)), d
        shell(b, fn, 18, 4, 1.2, 3.0, slot, jag=.35, angle=40)
        def rim(u, v, rad=rad, a0=a0, a1=a1):
            phi = radians((a1 - 5 + 6 * v) if a0 > 0 else (46 + 7 * v))
            th = radians(-100 + 200 * u)
            d = Vector((s * sin(phi), cos(phi) * sin(th), cos(phi) * cos(th)))
            return c + Vector((d.x * rad, d.y * rad * .95, d.z * rad)), d
        shell(b, rim, 18, 1, 2.2, 1.0, 'brass', angle=40)

def fist(off, c, s):
    """closed fist, knuckles down, c = wrist point; s = +-1 thumb side"""
    c = Vector(c)
    raws = [slab_raw(c + Vector((0, 0, -8)), (25, 18, 14), taper=(.8, .85))]
    for i in range(4):
        x = (i - 1.5) * 6.6
        raws += capsule([c + Vector((x, 2, -10)), c + Vector((x, 11, -16.5)), c + Vector((x, 5, -23.5)), c + Vector((x, -3, -20))],
                        [3.4, 3.9, 3.5, 2.8], 10)
    raws += capsule([c + Vector((-s * 11, 0, -4)), c + Vector((-s * 13, 9, -11)), c + Vector((-s * 7, 13, -18))], [5.5, 4.3, 3.2], 10)
    return raws

def forearm_raws(off, elbow, wrist):
    e, w = Vector(elbow), Vector(wrist)
    raws = capsule([e, e.lerp(w, .28), e.lerp(w, .75), w], [12, 13.5, 9.5, 8.5], 12)
    raws.append(ball(e, 12.8))
    raws += capsule([e.lerp(w, .12) + Vector((0, 3, 0)), e.lerp(w, .45) + Vector((0, 4, 0))], [11.5, 9], 10)
    return raws

def band(b, S, axis_pt, z0, z1, slot, a0=-180, a1=180, lift=.9, nu=40, nv=2, rad=60):
    def fn(u, v):
        a = radians(a0 + (a1 - a0) * u)
        z = z0 + (z1 - z0) * v
        o = axis_pt(z)
        p, n = S.hit(o, (sin(a), cos(a), 0))
        return p, n
    shell(b, fn, nu, nv, lift, 1.5, slot, jag=.12, angle=45)

def col_torso(b):
    r = b.rng
    off = Vector((11.3, 4.2, 8.8))
    raws = [loft_raw([[Vector((w * math.copysign(abs(cos(a)) ** .8, cos(a)), y + d * math.copysign(abs(sin(a)) ** .8, sin(a)), z))
                       for a in [2 * pi * j / 28 for j in range(28)]]
                      for z, w, d, y in ((-14, 28, 19, 0), (6, 26, 17, 0), (30, 20, 14.5, 0), (55, 24, 17, 1), (84, 34, 22, 1),
                                         (118, 46, 24, 1), (138, 46, 20, 0), (150, 34, 16, 0), (160, 16, 12, 2))])]
    for s in (1, -1):
        raws.append(ball((s * 18, 15, 117), (20, 11, 15), (0, s * 12, -s * 10)))           # pectorals
        raws += capsule([(s * 8, 2, 158), (s * 30, -2, 150), (s * 45, 0, 144)], [10, 11, 9])  # trapezius
        raws.append(ball((s * 26, -8, 108), (15, 14, 28), (0, s * 18, 0)))                  # lats
        for i, z in enumerate((76, 62, 48)):
            raws.append(ball((s * 7.5, 16 - i * .6, z), (7.6, 5.5, 6.4)))                     # abdomen
        raws.append(ball((s * 17, 9, 56), (7, 9, 20), (0, -s * 14, 0)))
        raws += capsule([(s * 42, 0, 146), (s * 46, 2, 147)], [14, 13])                       # sockets
    raws += capsule([(0, 2, 150), (0, 5, 166)], [13, 11])
    raws += capsule([(0, -15, 40), (0, -18, 100), (0, -16, 140)], [6, 9, 8])
    crk = cracks_fn([[(2, 30, 128), (6, 28, 112), (2, 27, 100), (9, 24, 86), (5, 22, 70), (10, 20, 56)],
                     [(2, 30, 110), (-9, 28, 104), (-16, 28, 92), (-14, 22, 78)],
                     [(9, 24, 86), (20, 26, 84), (26, 22, 70)]], 2.4, 2.8)
    v, f = sculpt(raws, 1.15, 1, stone_disp(off, 1.1, crk), 15500)
    S = Surf(v, f)
    b.add(v, f, 'sandstone', angle=50, recalc=False, tint=.45,
          slot_fn=lambda c, n: 'rock' if noise.noise(c * .11 + off * 2) > .55 else ('moss' if n.z > .8 and noise.noise(c * .1) > .1 else 'sandstone'))
    axis = lambda q: Vector((0, -2, q.z))
    vein(b, S, axis, [(2, 40, 128), (6, 40, 112), (2, 40, 100), (9, 40, 86), (5, 40, 70), (10, 40, 56)], .65)
    vein(b, S, axis, [(2, 40, 110), (-9, 40, 104), (-16, 40, 92), (-14, 40, 78)], .5)
    vein(b, S, axis, [(9, 40, 86), (20, 40, 84), (26, 40, 70)], .4)

    ax = lambda z: Vector((0, -1, z))
    band(b, S, ax, 27, 35, 'brass', nv=2, lift=1.4)
    band(b, S, ax, 24.5, 27, 'concrete', lift=2.2, nv=1)
    band(b, S, ax, 35, 37.5, 'concrete', lift=2.2, nv=1)
    band(b, S, ax, 4, 16, 'concrete', lift=2.0, nv=2)
    band(b, S, ax, 143, 148, 'brass', -70, 70, 1.4, 24)
    for i in range(18):   # carved studs on the belt
        a = 2 * pi * i / 18
        p, n = S.hit((0, -1, 10), (sin(a), cos(a), 0))
        dome(b, p + n * 2.0, n, 2.6, 'brass' if i % 3 == 0 else 'sandstone', h=.5, segs=10)

    # chest relief: sun medallion with rays and an ember core
    p, n = S.hit((0, 0, 121), (0, 1, 0))
    c = Vector((0, max(p.y, S.hit((10, 0, 121), (0, 1, 0))[0].y) - 1.2, 121))
    q = Matrix.Translation(c) @ Y.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    b.lathe([(11.5, -4), (11.5, 1.6), (10.2, 3.0), (8.6, 2.2), (8.0, -4)], 'brass', 32, mat=q, closed=True, angle=42)
    b.lathe([(8.4, -4), (8.4, 1.0), (6.8, 1.9), (6.0, .9), (5.0, 2.4), (3.6, 1.4)], 'sandstone', 28, mat=q, angle=42)
    dome(b, c + Y * 2.4, Y, 2.8, 'glow2', h=.6, segs=14)
    for i in range(14):
        a = 2 * pi * i / 14
        d = Vector((sin(a), 0, cos(a)))
        ln = 9 if i % 2 == 0 else 6
        p0 = c + d * 11
        p1 = c + d * (11 + ln)
        hit, hn = S.hit((p1.x * .8, -5, p1.z), (p1.x * .2 + .001, 30, 0))
        p1.y = max(hit.y + .6, c.y - 6)
        b.beam(p0 + Y * .4, p1, 3.0, 'brass' if i % 2 == 0 else 'concrete', h=2.0, bevel=.4, angle=50)
    # collar plates
    for i in range(-4, 5):
        x = i * 8.6
        z = 141 - abs(i) * .4 - (4 - abs(i)) * 1.0
        p, n = S.hit((x * .7, -2, z), (x * .3, 30, 0))
        b.box((7.6, 3.2, 8.5), (p.x, p.y + .3, z - 2), 'concrete', rot=(-18, 0, -i * 6), bevel=.8, taper=(1.15, 1), angle=50)
        b.box((2.6, 1.6, 2.6), (p.x, p.y + 2.2, z - 3), 'brass', rot=(0, 45, -i * 6), bevel=.4, angle=50)

    # carved armour: breastplates, abdomen blocks, flank ribs
    def carved(x0, x1, z0, z1, lift, slot, nu=6, nv=4, slant=0.0, back=False, ys=30):
        def fn(u, v):
            x = x0 + (x1 - x0) * u
            z = z0 + (z1 - z0) * v + slant * u
            return S.hit((x * .75, -2, z), (x * .25, -ys if back else ys, 0))
        shell(b, fn, nu, nv, lift, 2.5, slot, jag=.14, angle=38)
    for s in (1, -1):
        carved(s * 3, s * 37, 104, 133, 3.0, 'sandstone', 8, 6, 5)
        carved(s * 6, s * 32, 109, 128, 4.6, 'concrete', 6, 4, 5)
        carved(s * 4, s * 39, 99.5, 103.5, 4.2, 'brass', 8, 1, 5)
        for i, z in enumerate((82, 68, 54, 41)):
            carved(s * 1.6, s * (15 - i * 1.2), z - 11, z, 2.4 - i * .2, 'sandstone', 4, 3, 1.5)
        for i, z in enumerate((92, 79, 66)):
            carved(s * (22 - i * 2), s * (37 - i * 4), z, z + 8.5, 2.6, 'concrete', 4, 2, 9, ys=24)
        carved(s * 5, s * 34, 108, 138, 2.5, 'sandstone', 5, 4, back=True)
    # tabard hanging over the skirt
    for i, (w, z0, z1, slot) in enumerate(((17, -46, 5, 'sandstone'), (12, -38, 4, 'concrete'), (6, -30, 3, 'brass'))):
        yy = 26.5 + i * 1.3
        rows = []
        for k in range(6):
            t = k / 5
            z = z1 + (z0 - z1) * t
            hw = w / 2 * (1 - .28 * t)
            y = yy - 10 * t ** 2
            tip = 7 if k == 5 else 0
            rows.append([Vector((-hw, y - 2.5, z)), Vector((0, y - 2.5, z - tip)), Vector((hw, y - 2.5, z)),
                         Vector((hw, y, z)), Vector((0, y + 1.2, z - tip)), Vector((-hw, y, z))])
        b.loft(rows, slot, angle=38)

    # back spine blocks
    for i, z in enumerate(range(40, 150, 14)):
        p, n = S.hit((0, 0, z), (0, -1, 0))
        b.stone_block((9 - i * .2, 8, 10), (0, p.y - 1, z), 'concrete', res=3, amp=.4, chip=1.5)

    # shoulders: plates on both, and the resting left arm
    pauldron(b, (56, 4, 148), 1, 1.14)
    pauldron(b, (-56, 4, 148), -1, 1.1)
    elbow, wrist = Vector((-62, -2, 70)), Vector((-55, 18, 14))
    up = [ball((-56, 4, 148), 16.5)] + capsule([(-56, 4, 145), (-61, 1, 122), (-62, -2, 70)], [13, 13.5, 10], 12) + [ball(elbow, 11.5)]
    v2, f2 = sculpt(up, 1.25, 2, stone_disp(off * 2), 4200)
    b.add(v2, f2, 'sandstone', angle=50, recalc=False, tint=.5)
    v3, f3 = sculpt(forearm_raws(off, elbow, wrist) + fist(off, wrist, -1), 1.15, 2, stone_disp(off * 3, .75), 5500)
    b.add(v3, f3, 'sandstone', angle=50, recalc=False, tint=.4)
    S3 = Surf(v3, f3)
    for t0 in (.18, .72):
        a0, a1 = elbow.lerp(wrist, t0), elbow.lerp(wrist, t0 + .09)
        def fn(u, vv, a0=a0, a1=a1):
            o = a0.lerp(a1, vv)
            d = (wrist - elbow).normalized()
            x = d.orthogonal().normalized()
            return S3.hit(o, x * cos(2 * pi * u) + d.cross(x) * sin(2 * pi * u))
        shell(b, fn, 24, 1, 1.3, 1.5, 'brass', angle=45)
    S2 = Surf(v2, f2)

    for z0, z1, lift in ((112, 128, 2.6), (90, 110, 1.8)):
        def fn(u, v, z0=z0, z1=z1):
            z = z0 + (z1 - z0) * v - 5 * sin(pi * u)
            a = radians(-190 + 200 * u)
            return S2.hit((-59.5 - (128 - z) * .03, 1, z), (sin(a), cos(a), 0))
        shell(b, fn, 14, 2, lift, 1.6, 'concrete', jag=.15, angle=40)

    # ---- skirt: broken stone tapering into the abyss
    core = [(-108, 4, 3), (-92, 8, 7), (-64, 15, 11), (-30, 22, 15), (2, 25, 17)]
    v4, f4 = sculpt([loft_raw([[Vector((cos(a) * w, sin(a) * d, z + 4 * noise.noise(Vector((a * 3, z, 0))))) for a in [2 * pi * j / 20 for j in range(20)]]
                               for z, w, d in core])], 2.2, 1, stone_disp(off * 4, 2.6), 2600)
    b.add(v4, f4, 'rock', angle=38, recalc=False)

    def lappet(a, z_bot, rx, ry, width, thick, slot, trim):
        rows = []
        n = 9
        ca, sa = cos(a), sin(a)
        out = Vector((sa / rx, ca / ry, 0)).normalized()
        tang = Vector((out.y, -out.x, 0))
        base = Vector((sa * rx, ca * ry, 0))
        ph = r.uniform(0, 9)
        for i in range(n + 1):
            t = i / n
            z = 6 + (z_bot - 6) * t
            k = 1 - .55 * smooth01((t * -z_bot) / 125) - .02
            flare = 4.5 * sin(pi * min(1, t * 1.6)) * .5
            w = width * (1 - .55 * t ** 3) * (.55 + .45 * k)
            ctr = base * k + out * flare + Z * z
            j0 = noise.noise(Vector((ph, t * 4, 0))) * 2.2 * t
            j1 = noise.noise(Vector((ph, t * 4, 5))) * 2.2 * t
            cl = ctr - tang * (w / 2 + j0)
            cr = ctr + tang * (w / 2 + j1)
            if i == n:
                cl += Z * r.uniform(0, 9)
                cr += Z * r.uniform(0, 9)
                ctr -= Z * r.uniform(1, 6)
            rows.append([cl - out * thick / 2, ctr - out * thick * .3, cr - out * thick / 2,
                         cr + out * thick / 2, ctr + out * thick * .9, cl + out * thick / 2])
        b.loft(rows, slot, angle=38)
        if trim:
            for t0, h in ((3, .28), (5, .2)):
                q = [rows[t0][3], rows[t0][4], rows[t0][5]]
                q2 = [p.lerp(o, h) for p, o in zip(q, [rows[t0 + 1][3], rows[t0 + 1][4], rows[t0 + 1][5]])]
                for s0, s1 in ((0, 1), (1, 2)):
                    cs = [q[s0], q[s1], q2[s1], q2[s0]]
                    vv = [p - out * .5 for p in cs] + [p + out * .9 for p in cs]
                    b.add(vv, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'brass', bevel=.3, angle=50)

    N = 16
    for i in range(N):
        a = 2 * pi * i / N
        zb = -r.uniform(72, 120) if i % 4 else -r.uniform(40, 62)
        if i == 2:
            zb = -120
        lappet(a, zb, 27, 19.5, 11.5, 3.6, 'sandstone', False)
    for i in range(N // 2):
        a = 2 * pi * (i + .0) / (N // 2)
        lappet(a, -r.uniform(34, 58) if i else -68, 30.5, 22.5, 10.5 if i else 14, 3.2, 'concrete', True)
    for i in range(18):
        a = r.uniform(0, 2 * pi)
        z = -r.uniform(2, 60)
        k = 1 - .5 * smooth01(-z / 125)
        hang(b, (sin(a) * 31 * k, cos(a) * 23 * k, z), r.uniform(14, 42), r.uniform(.45, .9), 'moss' if i % 2 else 'rock', 4, 7, .5)

    # broken masonry still clinging to the shoulders and ribs
    for x, y, z, sz in ((-72, -6, 170, 12), (23, 7, 8, 9), (-22, 13, -14, 8)):
        b.rock((sz, sz * .8, sz * 1.1), (x, y, z), 'rock', sub=2, facets=16, noise_amp=.14, angle=30)
    moss_on(b, S, 18, ((-48, 48), (-24, 30), (20, 185)), 3.6)
    moss_on(b, S2, 8, ((-80, -40), (-14, 20), (90, 180)), 3.0)
    for s in (1, -1):
        for i in range(9):
            a = radians(r.uniform(-60, 80))
            x = s * (56 + r.uniform(0, 26))
            z = 148 + sqrt(max(0, 27 ** 2 - (x - s * 56) ** 2)) * cos(a) * .9
            y = 4 + sin(a) * sqrt(max(0, 27 ** 2 - (x - s * 56) ** 2))
            b.rock((5, 4.5, 2), (x, y, z - 1.5), 'moss', sub=2, facets=5, noise_amp=.35)
            if i % 2 == 0:
                hang(b, (x, y + 2, z - 2), r.uniform(8, 22), .6, 'moss', 4, 6, .6)

def col_head(b):
    r = b.rng
    off = Vector((2.2, 9.1, 3.3))
    raws = [ball((0, 3, 184), (16, 15.5, 17)), ball((0, 10, 176), (13.5, 12, 13))]
    raws += capsule([(0, 4, 150), (0, 6, 170)], [10, 10])
    raws.append(slab_raw((0, 14.5, 171), (17, 11, 9), taper=(1.35, 1.1)))                      # jaw
    raws.append(slab_raw((0, 21, 167.5), (8, 6, 5), taper=(1.3, 1.1)))                          # chin
    for s in (1, -1):
        raws.append(slab_raw((s * 7.0, 19.5, 189.6), (15, 8, 5.4), rot=(0, -s * 11, -s * 13)))  # heavy brow
        raws.append(ball((s * 10, 17, 179), (5.5, 5.5, 4.2), (0, -s * 20, 0)))                   # cheekbone
        raws.append(slab_raw((s * 16, 5, 180), (5, 9, 18), taper=(.7, .8)))                      # ear guards
    raws.append(slab_raw((0, 21.8, 181), (6.2, 6, 14), taper=(.55, .7), shift=(0, -2)))       # nose
    raws.append(slab_raw((0, 20.5, 172.4), (12, 5.5, 2.6)))                                    # upper lip
    raws.append(slab_raw((0, 20, 168.9), (10.5, 5.5, 2.4)))                                    # lower lip
    crk = cracks_fn([[(5, 20, 199), (3, 24, 192), (6, 25, 187), (7, 23, 182), (10, 22, 177), (8, 22, 171), (11, 18, 164)],
                     [(7, 23, 182), (14, 17, 184)], [(-13, 18, 173), (-8, 23, 176), (-9, 21, 181)]], 1.1, 1.8)
    def carve(p):
        d = crk(p)
        if p.y > 10:
            for s in (1, -1):
                e = Vector(((p.x - s * 7.4) / 6.0, (p.z - 184.0 - s * (p.x - s * 7.4) * .16) / 3.5))
                if e.length < 1:
                    d += 5.5 * smooth01((1 - e.length) * 2.6)
            if abs(p.x) < 8 and abs(p.z - 170.8 - .5 * cos(p.x * .35)) < .9:
                d += 2.0 * (1 - (abs(p.x) / 8) ** 4)
        return d
    def disp(p, n):
        d = fbm(p * .09 + off, 4) * .45 + .18 * fbm(p * .4, 3) - max(0, noise.noise(p * .22 + off) - .4) * 3.0
        row = (p.z - 196) / 7.5
        if p.z > 191:
            d -= .5 * max(0, 1 - abs(row - round(row)) * 7.5 / .4)
        if abs(p.x) < .45 and p.z > 187:
            d -= .9
        return p + n * d - Y * carve(p)
    v, f = sculpt(raws, .62, 2, disp, 12500)
    S = Surf(v, f)
    b.add(v, f, 'sandstone', angle=42, recalc=False, tint=.6,
          slot_fn=lambda c, n: 'rock' if (noise.noise(c * .22 + off) > .6 or carve(c + n * .5) > 1.0 and c.z < 180) else 'sandstone')
    axis = lambda q: Vector((0, 4, q.z))
    vein(b, S, axis, [(5, 40, 196), (3, 40, 192), (6, 40, 187)], .22, step=1.4)
    vein(b, S, axis, [(7, 40, 181), (10, 40, 177), (8, 40, 171), (11, 30, 165)], .22, step=1.4)
    for s in (1, -1):
        c = Vector((s * 7.4, 3, 184))
        h = S.t.ray_cast(Vector((c.x, 60, 184)), -Y)
        y = h[0].y if h[0] is not None else 17
        b.lathe([(2.0, 0), (1.7, .8), (0, 1.15)], 'glow', 14, mat=Matrix.Translation((c.x, y + .25, 184)) @ Y.to_track_quat('Z', 'Y').to_matrix().to_4x4()
                @ Matrix.Diagonal((1.45, .7, 1, 1)), angle=60)
        # brass brow trim
        pts = []
        for i in range(7):
            x = s * (1.2 + i * 2.35)
            z = 188.6 + abs(x) * .17
            p, n = S.hit((x * .6, 3, z), (x * .4, 20, 0))
            pts.append(p + n * .35)
        b.tube(pts, [.4, .6, .65, .6, .55, .45, .25], 'brass', sides=6, angle=55)
        # temple discs and hanging pendants
        q = Matrix.Translation((s * 17.6, 6, 181)) @ (X * s).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        b.lathe([(5.4, -2), (5.4, .8), (4.2, 1.8), (3.2, .9), (2.0, 2.0), (0, 2.4)], 'brass', 20, mat=q, angle=42)
        for i in range(4):
            b.box((3.4 - i * .35, 3.6, 3.6), (s * (18 + i * .25), 6.5, 173 - i * 4.1), 'brass' if i == 3 else 'concrete',
                  rot=(0, -s * 4 * i, 0), bevel=.6, taper=(1.12, 1.1), angle=50)
    # crown: forehead band, stepped tiara and a sunburst of stone blades
    band(b, S, lambda z: Vector((0, 3, z)), 192.5, 196, 'brass', lift=1.0, nu=36, nv=1)
    band(b, S, lambda z: Vector((0, 3, z)), 196, 197.6, 'concrete', lift=1.7, nu=36, nv=1)
    for i in range(-4, 5):
        a = radians(i * 23)
        ln = 14 - abs(i) * 1.7 - (6 if i == -3 else 0)
        base = Vector((sin(a) * 15.5, -1.5 + cos(i * .3) * 2, 186 + cos(a) * 13))
        d = Vector((sin(a), -.1, cos(a)))
        tip = base + d * ln
        side = d.cross(Y).normalized()
        secs = [(0, 2.6, 2.0), (.45, 3.1, 1.6), (.62, 1.9, 1.5), (1.0, 1.2 if i != -3 else 2.2, .7)]
        rows = []
        for t, w, th in secs:
            c = base.lerp(tip, t)
            rows.append([c - side * w - Y * th, c + side * w - Y * th, c + side * w + Y * th * .4, c + Y * th, c - side * w + Y * th * .4])
        b.loft(rows, 'concrete' if i % 2 else 'sandstone', angle=35)
        b.beam(base + Y * 1.9, base.lerp(tip, .7) + Y * 1.5, 1.2, 'brass', h=.9, bevel=.2, angle=50)
    p, n = S.hit((0, 3, 193), (0, 1, 0))
    b.box((6, 2.4, 9), (0, p.y + .6, 195), 'brass', bevel=.8, taper=(.55, 1), angle=50)
    dome(b, (0, p.y + 2.0, 194), Y, 1.5, 'glow', h=.6, segs=12)
    # beard of stone tablets
    for i in range(-2, 3):
        ln = 11 - abs(i) * 2.2
        b.box((3.3, 2.6, ln), (i * 3.6, 20.5 - abs(i) * 1.4, 166.5 - ln / 2), 'concrete', rot=(6, i * 3, -i * 9), bevel=.55, taper=(1.15, 1), angle=50)
        b.box((3.5, 3.0, 1.2), (i * 3.6, 20.6 - abs(i) * 1.4, 165.3), 'brass', rot=(6, i * 3, -i * 9), bevel=.3, angle=50)
    moss_on(b, S, 6, ((-18, 18), (-12, 8), (165, 215)), 2.2, 0)

def col_arm(b):
    off = Vector((7.7, 1.2, 5.4))
    sh, el = Vector((56, 4, 148)), Vector((56, 4, 68))
    raws = [ball(sh, 17.0)] + capsule([sh, (57, 4, 128), (56, 5.5, 105), (56, 4, 68)], [14, 14.5, 11.5, 9.5], 12) + [ball(el, 11.2)]
    raws.append(ball((57, 9, 112), (9, 8, 20)))
    raws.append(ball((57, -3, 118), (10, 8, 22)))
    crk = cracks_fn([[(62, 18, 138), (57, 19, 124), (60, 18, 110), (55, 15, 96), (58, 14, 80)], [(60, 18, 110), (68, 9, 100), (68, 4, 86)]], 1.8, 2.0)
    v, f = sculpt(raws, 1.05, 3, stone_disp(off, .85, crk), 8500)
    S = Surf(v, f)
    b.add(v, f, 'sandstone', angle=50, recalc=False, tint=.55,
          slot_fn=lambda c, n: 'rock' if noise.noise(c * .11 + off * 2) > .55 else 'sandstone')
    axis = lambda q: Vector((56, 4, q.z))
    vein(b, S, axis, [(62, 34, 138), (57, 34, 124), (60, 34, 110), (55, 34, 96), (58, 34, 80)], .55)
    vein(b, S, axis, [(60, 34, 110), (84, 14, 100), (86, 4, 86)], .4)
    ax = lambda z: Vector((56, 4, z))
    for z0, z1, lift in ((132, 146, 3.0), (108, 120, 2.0), (92, 106, 1.5)):
        def fn(u, v, z0=z0, z1=z1):
            z = z0 + (z1 - z0) * v - 6 * sin(pi * u)
            a = radians(-10 + 200 * u)
            return S.hit((56, 4, z), (sin(a), cos(a), 0))
        shell(b, fn, 14, 2, lift, 1.6, 'concrete' if z0 > 100 else 'sandstone', jag=.15, angle=40)
    band(b, S, ax, 122, 127.5, 'brass', lift=1.3, nu=30, nv=1)
    band(b, S, ax, 127.5, 130, 'concrete', lift=2.0, nu=30, nv=1)
    band(b, S, ax, 82, 90, 'concrete', lift=1.4, nu=30, nv=1)
    for i in range(8):
        a = 2 * pi * i / 8
        p, n = S.hit((56, 4, 86), (sin(a), cos(a), 0))
        dome(b, p + n * 1.2, n, 2.0, 'brass', segs=10)
    moss_on(b, S, 7, ((38, 76), (-14, 20), (95, 175)), 2.6)

def col_forearm(b):
    off = Vector((4.4, 8.2, 2.6))
    el, wr = Vector((56, 4, 68)), Vector((56, 4, 8))
    crk = cracks_fn([[(61, 18, 58), (56, 20, 44), (59, 19, 30), (54, 16, 18), (57, 16, 6), (52, 18, -4)],
                     [(59, 19, 30), (68, 11, 24), (70, 4, 10)]], 1.8, 2.0)
    v, f = sculpt(forearm_raws(off, el, wr) + fist(off, wr, 1), .95, 3, stone_disp(off, .7, crk), 12500)
    S = Surf(v, f)
    b.add(v, f, 'sandstone', angle=50, recalc=False, tint=.4,
          slot_fn=lambda c, n: 'rock' if noise.noise(c * .11 + off * 2) > .55 or c.z < -12 and noise.noise(c * .2) > .1 else 'sandstone')
    axis = lambda q: Vector((56, 4, q.z))
    vein(b, S, axis, [(61, 40, 58), (56, 40, 44), (59, 40, 30), (54, 40, 18), (57, 40, 6), (52, 40, -4)], .6)
    vein(b, S, axis, [(59, 40, 30), (86, 16, 24), (90, 4, 10)], .45)
    ax = lambda z: Vector((56, 4, z))
    # bracer
    band(b, S, ax, 17, 22, 'brass', lift=2.2, nu=32, nv=1)
    band(b, S, ax, 46, 51, 'brass', lift=1.8, nu=32, nv=1)
    for i in range(10):
        a = 360 / 10 * i
        if i == 0:
            continue
        band(b, S, ax, 23, 45, 'concrete' if i % 2 else 'sandstone', a - 15, a + 15, 1.9 if i % 2 else 1.3, 3, 4)
    # elbow guard discs on both sides of the joint, and a spur behind
    for s in (1, -1):
        q = Matrix.Translation(el + X * s * 11.6) @ (X * s).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        b.lathe([(9.5, -3), (9.5, 1.2), (7.5, 2.8), (6.0, 1.4), (3.4, 2.8), (0, 3.6)], 'concrete', 22, mat=q, angle=40)
        b.lathe([(7.4, 1.4), (7.4, 3.2), (6.2, 3.2), (6.2, 1.4)], 'brass', 22, mat=q, closed=True, angle=40)
    horn(b, el + Vector((0, -10, 0)), (0, -1, .5), 16, 4.5, 'concrete', (0, 0, .8), 8, 5)
    for i in range(4):      # brass knuckle plates
        x = 56 + (i - 1.5) * 6.6
        p, n = S.hit((x, 6, -6), (0, .55, -1))
        b.box((5.4, 5.4, 2.6), tuple(p + n * .2), 'brass', rot=(140, 0, 0), bevel=.8, angle=50)

COLOSO = [('torso', col_torso, (0, 0, 0), None), ('cabeza', col_head, (0, 4, 160), 'torso'),
          ('brazo', col_arm, (56, 4, 148), 'torso'), ('antebrazo', col_forearm, (56, 4, 68), 'brazo')]


# ================================================================ DREADNOUGHT
# y: half width, keel z, deck z
HULL = [(-210, 24, -26, 16), (-190, 29, -34, 18), (-150, 31, -40, 18), (-60, 31, -40, 18), (30, 31, -40, 18),
        (90, 29, -39, 18), (135, 23, -36, 18), (170, 15, -33, 18), (184, 9, -31, 16), (196, 1.2, -27, 11)]

def hull_sec(y, side=1, shrink=0.0):
    """half section, deck edge -> keel"""
    w, k, d = (interp([(r[0], r[i]) for r in HULL], y) for i in (1, 2, 3))
    w = max(.8, w - shrink)
    k += shrink
    d -= shrink * .25
    pts = [(w * .78, d), (w * .93, d - 9), (w, d - 17), (w * .93, d - 29), (w * .62, k + 7), (w * .22, k)]
    return [Vector((side * x, y, z)) for x, z in pts]

def solid8(b, outer, inner, slot, bevel=.25, **kw):
    v = list(inner) + list(outer)
    return b.add(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], slot, bevel=bevel, angle=50, **kw)

def chain(b, p0, p1, sag=0.0, L=3.4, r=.45, slot='steel'):
    p0, p1 = Vector(p0), Vector(p1)
    ln = (p1 - p0).length
    n = max(2, int(ln / (L * .72)))
    at_ = lambda t: p0.lerp(p1, t) - Z * sag * 4 * t * (1 - t)
    for i in range(n):
        c = at_((i + .5) / n)
        d = (at_(min(1, (i + 1) / n)) - at_(i / n)).normalized()
        u = d.orthogonal().normalized()
        if i % 2:
            u = d.cross(u)
        pts = [c + d * cos(a) * L / 2 + u * sin(a) * L * .27 for a in [2 * pi * j / 8 for j in range(8)]]
        b.tube(pts, r, slot, sides=4, closed=True, angle=60)

def icicle(b, p, ln, r_):
    lean = Vector((b.rng.uniform(-.12, .12), b.rng.uniform(-.12, .12), -1))
    b.lathe([(r_, 0), (r_ * .45, ln * .45), (0, ln)], 'ice', 5,
            mat=Matrix.Translation(Vector(p)) @ lean.normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4(), angle=55)

def turret(b, c, fwd):
    """triple gun turret; c = rotation centre on barbette top; fwd = +1/-1 along y"""
    c = Vector(c)
    s = fwd
    def P(x, y, z):
        return c + Vector((x * s, y * s, z))
    def ring(z, k):
        return [P(x * k, y * k, z) for x, y in ((-9, 17), (9, 17), (15, 7), (15, -13), (11, -18), (-11, -18), (-15, -13), (-15, 7))]
    b.lathe([(13.5, 0), (13.5, 2.2), (12.5, 2.6)], 'steel', 24, mat=Matrix.Translation(c), angle=45)
    b.loft([ring(2.0, .9), ring(3.5, 1.0), ring(9.5, .97), ring(12.5, .74)], 'metal_plate', angle=30)
    b.loft([ring(3.8, 1.02), ring(6.0, 1.02)], 'metal_painted', angle=30)
    b.box((18, 15, 2.2), tuple(P(0, -5, 13.2)), 'metal_plate', bevel=.6, taper=(.85, .85), angle=50)
    for x in (-7.5, 7.5):
        b.box((5, 8, 3), tuple(P(x, -12, 12.6)), 'metal_painted', bevel=.6, angle=50)
    b.cyl(2.6, 2.5, tuple(P(5, 0, 14.4)), 'steel', segs=14, angle=45)
    b.tube([P(-13, -17, 10), P(13, -17, 10)], .7, 'steel', sides=6)
    for i, x in enumerate((-7.2, 0, 7.2)):
        b.box((5.6, 7, 6.6), tuple(P(x, 15.5, 7)), 'steel', bevel=1.2, angle=50)
        elev = 2.6 if i == 1 else 1.0 + i * .5
        def Q(y, x=x, elev=elev):
            return P(x, y, 7 + elev * max(0, y - 17) / 28)
        brk = 36 if i == 2 else 47
        b.tube([Q(17), Q(25), Q(25.2), Q(brk)], [2.5, 2.3, 1.7, 1.45], 'metal_plate', sides=10, cap=False, angle=45)
        d = (Q(brk) - Q(17)).normalized()
        q = Matrix.Translation(Q(brk)) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        b.lathe([(1.45, -.3), (2.0, -.2), (2.0, 2.2), (1.1, 2.2), (1.0, -.3)], 'steel' if i != 2 else 'rust', 10, mat=q, closed=True, angle=45)
        b.tube([Q(29), Q(31)], 2.1, 'rust' if i == 2 else 'steel', sides=10, angle=45)
    for k in range(14):
        icicle(b, P(-14 + k * 2.15, 14.5 - abs(-14 + k * 2.15) * .5, 3.4), b.rng.uniform(1, 3.5), .4)
    b.rock((16, 13, 2.0), tuple(P(-3, -6, 14.4)), 'snow', sub=2, facets=4, noise_amp=.2, angle=70)

def dreadnought(b):
    r = b.rng
    ys = [-210, -190, -170, -150, -120, -90, -60, -30, 0, 30, 60, 90, 112, 135, 152, 170, 184, 196]
    # inner pressure hull (seen wherever armour is missing)
    b.loft([hull_sec(y, 1, 2.6) + hull_sec(y, -1, 2.6)[::-1] for y in ys], 'grate', angle=30,
           slot_fn=lambda c, n: 'metal_plate' if n.z > .9 else ('rust' if noise.noise(c * .06) > .15 else 'grate'))
    # deck plating
    for i in range(len(ys) - 1):
        a, c = hull_sec(ys[i])[0], hull_sec(ys[i + 1])[0]
        q = [Vector((-a.x, a.y, a.z - 1.2)), Vector((a.x, a.y, a.z - 1.2)), Vector((c.x, c.y, c.z - 1.2)), Vector((-c.x, c.y, c.z - 1.2))]
        solid8(b, [p + Z * 1.4 for p in q], q, 'metal_plate', .3)

    def quad(y0, y1, s, band_i, t0=0.0, t1=1.0):
        a, c = hull_sec(y0, s), hull_sec(y1, s)
        p = [a[band_i].lerp(a[band_i + 1], t0), c[band_i].lerp(c[band_i + 1], t0),
             c[band_i].lerp(c[band_i + 1], t1), a[band_i].lerp(a[band_i + 1], t1)]
        n = (p[1] - p[0]).cross(p[3] - p[0]).normalized()
        mid = sum(p, Vector()) / 4
        if n.dot(Vector((mid.x, 0, mid.z + 8))) < 0:
            n = -n
        return p, n

    # holes blown in the armour: (side, band, y0, y1)
    holes = [(1, 1, 38, 66), (1, 2, 46, 74), (1, 0, 52, 62), (-1, 1, -90, -62), (-1, 2, -84, -50), (1, 4, -40, -8),
             (-1, 4, 60, 92), (-1, 3, 66, 84), (1, 3, -150, -128), (-1, 1, 110, 126), (1, 4, 108, 122)]
    def holed(s, bi, y):
        return any(h[0] == s and h[1] == bi and h[2] <= y <= h[3] for h in holes)

    bands = [('metal_plate', 13.0, 1.7), ('metal_plate', 17.5, 2.9), ('metal_plate', 13.0, 2.2), ('metal_plate', 16.0, 1.9), ('metal_plate', 19.0, 1.6)]
    for bi, (slot, step, lift) in enumerate(bands):
        for s in (1, -1):
            y = -208.0 + bi * 2.3
            k = 0
            while y < 191:
                L = step * r.choice((.55, .8, 1.0, 1.0, 1.35, 1.7))
                y1 = min(195, y + L)
                mid = (y + y1) / 2
                if holed(s, bi, mid):
                    y = y1
                    continue
                p, n = quad(y + .25, y1 - .25, s, bi, .015, .985)
                off = (lift + (.45 if k % 2 else 0) + r.uniform(-.1, .1)) * (1 - .8 * smooth01((mid - 160) / 32))
                sl = slot
                if -135 < mid < -112 or 118 < mid < 140:
                    sl = 'metal_painted'                       # hull bands
                elif r.random() < .1:
                    sl = 'rust'
                inner = [q - n * 1.0 for q in p]
                solid8(b, [q + n * off for q in p], inner, sl, .35)
                if bi == 1:       # belt: double layered
                    p2, _ = quad(y + .8, y1 - 1.4, s, bi, .14, .48)
                    solid8(b, [q + n * (off + .9) for q in p2], [q + n * (off - .3) for q in p2], 'metal_painted' if sl == 'metal_painted' else 'steel', .25)
                elif r.random() < .38:
                    t = r.uniform(.15, .45)
                    p2, _ = quad(y + L * .15, y1 - L * .3, s, bi, t, t + r.uniform(.25, .45))
                    solid8(b, [q + n * (off + .55) for q in p2], [q + n * (off - .3) for q in p2], 'steel' if r.random() < .4 else 'metal_plate', .2)
                y = y1
                k += 1
    # painted waterline stripe along the belt
    for s in (1, -1):
        for i in range(34):
            y = -204 + i * 11.8
            if holed(s, 1, y + 5):
                continue
            p, n = quad(y, y + 11.3, s, 1, .62, .86)
            solid8(b, [q + n * 3.95 for q in p], [q + n * 2.6 for q in p], 'metal_painted', .2)
    # ribs and decks behind the holes
    for s, bi, y0, y1 in holes:
        y = y0 - 2
        while y < y1 + 3:
            a = hull_sec(y, s, 2.8)
            c = hull_sec(y, s, -1.0)
            for j in (bi,):
                b.beam(a[j].lerp(c[j], .75), a[j + 1].lerp(c[j + 1], .75), 1.0, 'rust', h=1.4, bevel=.2, angle=50)
            y += 4.6
        for t in (.3, .72):
            a, c = hull_sec(y0 - 2, s, .2), hull_sec(y1 + 2, s, .2)
            p0, p1 = a[bi].lerp(a[bi + 1], t), c[bi].lerp(c[bi + 1], t)
            b.beam(p0, p1, 1.5, 'steel', h=.7, bevel=.15, angle=50)
        for i in range(7):     # torn wires, broken pipes, cabin lights
            y = r.uniform(y0, y1)
            a = hull_sec(y, s, 2.0)
            p = a[bi].lerp(a[bi + 1], r.uniform(.1, .8))
            if i < 4:
                hang(b, p + Vector((s * .8, 0, 0)), r.uniform(5, 13), .35, 'rust' if i % 2 else 'steel', 4, 6, 1.4)
            elif i < 6:
                b.box((.8, 2.6, .9), tuple(a[bi].lerp(a[bi + 1], .5) + Vector((s * .9, 0, 0))), 'glow2', bevel=.2, angle=50)
        for y in (y0 - .5, y1 + .5):    # peeled plate at each end
            p, n = quad(y - 2.2, y + 2.2, s, bi, .1, .9)
            curl = [p[0] + n * 3.0, p[1] + n * (3.0), p[2] + n * 6.0, p[3] + n * 4.5]
            solid8(b, [q + n * .5 for q in curl], curl, 'rust', .12)

    # portholes: tiny, few, in tidy rows
    for s in (1, -1):
        for y0, y1, t in ((-95, -35, .45), (10, 34, .45), (78, 112, .45), (-180, -150, .6)):
            y = y0
            while y < y1:
                p, n = quad(y - .6, y + .6, s, 0, t - .04, t + .04)
                if r.random() < .75:
                    solid8(b, [q + n * 2.35 for q in p], [q + n * 1.4 for q in p], 'glow2', 0)
                y += 3.2

    # bilge pipes with flanges along the underside
    for s in (1, -1):
        for bi, t, rad, y0, y1 in ((3, .5, 1.5, -170, 130), (4, .35, 2.1, -160, 96), (4, .72, .9, -120, 150), (2, .9, .8, -190, 60)):
            pts = []
            n_ = int((y1 - y0) / 14)
            for i in range(n_ + 1):
                p, n = quad(y0 + (y1 - y0) * i / n_, y0 + (y1 - y0) * i / n_ + .1, s, bi, t, t + .01)
                pts.append(p[0] + n * (2.2 + rad + (-3.0 if i in (0, n_) else 0)))
            b.tube(pts, rad, 'steel' if rad < 1.2 else 'rust', sides=8, angle=55)
            for i in range(1, n_):
                d = (pts[i + 1] - pts[i - 1]).normalized()
                b.tube([pts[i] - d * .7, pts[i] + d * .7], rad * 1.35, 'metal_plate', sides=8, angle=45)

    # keel: spine, fins and ventral machinery
    for y0 in range(-176, 150, 18):
        k0 = interp([(q[0], q[2]) for q in HULL], y0)
        k1 = interp([(q[0], q[2]) for q in HULL], y0 + 17)
        b.beam((0, y0, k0 - .6), (0, y0 + 16.6, k1 - .6), 7.5, 'metal_painted' if -135 < y0 < -110 else 'metal_plate', h=3.4, bevel=.8, angle=50)
    def fin(x, y, z, ln, h, th, lean, slot='metal_plate'):
        poly = [(y + ln * .5, z), (y - ln * .28, z - h), (y - ln * .5, z - h * .92), (y - ln * .42, z)]
        a = [Vector((x - th / 2, yy, zz)) for yy, zz in poly]
        c = [Vector((x + th / 2, yy, zz)) for yy, zz in poly]
        for p in a + c:
            p.x += lean * (z - p.z)
        solid8(b, c, a, slot, .3)
        b.tube([(a[1] + c[1]) / 2, (a[2] + c[2]) / 2], th * .75, 'steel', sides=6, angle=50)
    fin(0, -150, -41, 56, 11, 3.0, 0)
    fin(0, 70, -40, 30, 9, 2.0, 0)
    for s in (1, -1):
        fin(s * 15, -140, -36, 40, 11, 1.8, s * .45, 'metal_painted')
        fin(s * 17, 40, -36, 22, 8, 1.4, s * .5)
    for y, sx in ((-95, 1), (-55, -1), (8, 1), (112, -1)):
        k = interp([(q[0], q[2]) for q in HULL], y)
        x = sx * 9
        b.box((11, 20, 5), (x, y, k + 1), 'metal_plate', bevel=1.2, taper=(1.35, 1.2), angle=50)
        b.greebles((x - 4.5, y - 8.5, k - 1.5), (0, 17, 0), (9, 0, 0), 26, 2.2, ('metal_plate', 'steel', 'rust'))
        b.cyl(3.0, 3.0, (x, y + 4, k - 2.6), 'steel', segs=14, angle=45)
        b.lathe([(2.2, 0), (1.6, 1.2), (0, 1.6)], 'glow2' if y == 8 else 'grate', 14, mat=M((x, y + 4, k - 4.0), (180, 0, 0)), angle=50)
    for i in range(46):
        y = r.uniform(-180, 150)
        s = r.choice((1, -1))
        p, n = quad(y, y + 3, s, 4, r.uniform(.3, .7), .75)
        q = sum(p, Vector()) / 4 + n * 2.0
        R = n.to_track_quat('Z', 'Y').to_euler()
        b.box((r.uniform(2, 5), r.uniform(2, 6), r.uniform(.8, 2.4)), tuple(q), r.choice(('metal_plate', 'steel', 'rust', 'grate')),
              rot=tuple(math.degrees(a) for a in R), bevel=.3, angle=50)

    # ram bow: prow blade, torn edge
    prow = [(178, 16), (199, 15), (210, 9), (198, 4), (207, -1), (195, -8), (208, -18), (199, -23), (210, -36), (188, -36), (170, -30), (176, 0)]
    b.prism([(y, z) for y, z in prow], 5.0, 'metal_plate', mat=Matrix.Rotation(radians(90), 4, 'Z'), bevel=.7, angle=50)
    b.prism([(y, z) for y, z in ((172, 12), (198, 11), (193, 6), (170, 4))], 9.0, 'metal_painted', mat=Matrix.Rotation(radians(90), 4, 'Z'), bevel=.8, angle=50)
    b.prism([(y, z) for y, z in ((172, -18), (204, -28), (210, -34), (178, -34))], 7.0, 'steel', mat=Matrix.Rotation(radians(90), 4, 'Z'), bevel=.9, angle=50)
    for i in range(12):
        y, z = prow[1 + i % 7]
        b.tube([(r.uniform(-1.5, 1.5), y - 4, z - r.uniform(0, 3)), (r.uniform(-4, 4), min(209.6, y + r.uniform(-1, 2)), z + r.uniform(-5, 3))],
               [.6, .15], 'rust', sides=5, angle=55)

    # stern block and engines
    b.loft([hull_sec(y, 1, 1.0) + hull_sec(y, -1, 1.0)[::-1] for y in (-210, -205)], 'metal_plate', angle=30)
    for i, (x, z, R_) in enumerate(((11.5, 3, 9.5), (-11.5, 3, 9.5), (9.5, -18, 8.5), (-9.5, -18, 8.5))):
        q = Matrix.Translation((x, -209, z)) @ (-Y).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        b.lathe([(R_ * .55, -1), (R_ * .62, 3), (R_ * .82, 9), (R_, 17), (R_ * .9, 17), (R_ * .72, 9), (R_ * .45, 2), (R_ * .3, -1)], 'steel' if i != 2 else 'brass', 28, mat=q, closed=True, angle=45)
        for zz, rr in ((3.2, R_ * .66), (9, R_ * .86), (16, R_ * 1.01)):
            b.lathe([(rr - .7, zz - .8), (rr + .6, zz - .6), (rr + .6, zz + .6), (rr - .7, zz + .8)], 'metal_plate' if zz < 15 else 'rust', 28, mat=q, closed=True, angle=45)
        lit = i == 2
        b.lathe([(R_ * .5, -.5), (R_ * .42, 2.5), (R_ * .2, 3.4), (0, 3.6)], 'fuego' if lit else 'grate', 20, mat=q, angle=55)
        if lit:
            for k in range(9):
                a = 2 * pi * k / 9
                b.lathe([(1.5, 0), (.8, 6 + 3 * (k % 3)), (0, 10 + 4 * (k % 3))], 'fuego', 6,
                        mat=q @ M((cos(a) * R_ * .3, sin(a) * R_ * .3, 3)), angle=60)
        else:
            for k in range(6):
                a = pi * k / 6
                d = Vector((cos(a), 0, sin(a))) * R_ * .55
                c = Vector((x, -213.0, z))
                b.rod(c - d, c + d, .45, 'rust', 5)
    b.greebles((-20, -210.2, -2), (40, 0, 0), (0, 0, 14), 40, 3.0, ('metal_plate', 'steel', 'rust'))

    # barbettes for the turrets
    for y in (95, -125):
        b.lathe([(17, 15), (17, 19), (14, 20), (14, 23)], 'metal_plate', 28, mat=Matrix.Translation((0, y, 0)), angle=40)
        for i in range(12):
            a = 2 * pi * i / 12
            b.box((2.6, 2.6, 4.4), (cos(a) * 16.6, y + sin(a) * 16.6, 19.6), 'steel', rot=(0, 0, math.degrees(a)), bevel=.5, angle=50)

    # ---- superstructure: stepped, asymmetric
    def block(x, y, z0, w, ln, h, slot='metal_plate', cham=3.0, top=.9, windows=False):
        def ring(z, k):
            hw, hl = w / 2 * k, ln / 2 * k
            return [Vector((x + u, y + v, z)) for u, v in ((-hw + cham, hl), (hw - cham, hl), (hw, hl - cham * 1.4), (hw, -hl + cham),
                                                           (hw - cham, -hl), (-hw + cham, -hl), (-hw, -hl + cham), (-hw, hl - cham * 1.4))]
        b.loft([ring(z0, 1), ring(z0 + h - .8, top), ring(z0 + h, top - .04)], slot, angle=28)
        b.loft([ring(z0 + h - .2, top + .04), ring(z0 + h + .7, top + .02)], 'steel', angle=28)
        if windows:
            k = 1 - (1 - top) * .6
            for i in range(int((w - cham * 2) / 2.2)):
                xx = x - w / 2 + cham + 1.1 + i * 2.2
                b.box((1.3, .7, .9), (xx, y + ln / 2 * k + .15, z0 + h * .62), 'glow2', bevel=.15, angle=50)
            for i in range(int((ln - cham * 2) / 4)):
                for sg in (1, -1):
                    if r.random() < .5:
                        b.box((.7, 1.4, .9), (x + sg * (w / 2 * k + .1), y - ln / 2 + cham + 1.5 + i * 4, z0 + h * .62), 'glow2', bevel=.15, angle=50)
    block(0, -28, 18, 48, 112, 6, 'metal_plate', 6, .93)
    block(1, -34, 24, 36, 80, 7, 'metal_plate', 5, .9, True)
    block(2, -24, 24.5, 30, 30, 6.2, 'metal_painted', 4, .95)
    block(4, -40, 31, 25, 50, 7, 'metal_plate', 4, .9, True)
    block(7, -34, 38, 18, 30, 6, 'metal_plate', 3, .92, True)
    block(9, -28, 44, 27, 14, 5.4, 'metal_painted', 3.5, 1.06, True)      # flying bridge
    block(8, -40, 49.4, 10, 14, 3.6, 'metal_plate', 2, .85)
    block(-13, -56, 31, 9, 18, 13, 'metal_plate', 2, .75)                  # funnel
    b.cyl(3.6, 6, (-13, -58, 46), 'rust', segs=16, angle=45)
    block(-9, 16, 24, 14, 20, 9, 'metal_plate', 3, .85, True)
    for x, y, z0, z1, rr in ((8, -42, 52, 56.5, .7), (13, -28, 49, 54, .4), (-2, -44, 38, 55, .5), (3, -26, 44, 53, .35), (-13, -58, 48, 54, .3), (-9, 14, 33, 47, .45)):
        b.tube([(x, y, z0 - 2), (x, y, (z0 + z1) / 2), (x, y, z1)], [rr, rr * .7, rr * .3], 'steel', sides=6, angle=50)
        for k, h in enumerate((.45, .75)):
            zz = z0 + (z1 - z0) * h
            b.rod((x - 4 + k * 1.5, y, zz), (x + 4 - k * 1.5, y, zz), .2, 'steel', 4)
    for x, y, z, rr, tilt in ((-16, -20, 37, 6.5, (-50, -25, 0)), (16, -60, 34, 4.0, (30, 50, 0))):
        b.rod((x, y, z - 12), (x, y, z), .8, 'steel', 8)
        b.lathe([(.4, 0), (rr * .6, rr * .14), (rr, rr * .42), (rr * .94, rr * .46), (rr * .55, rr * .22), (.3, .35)], 'metal_painted', 20, mat=M((x, y, z), tilt), closed=True, angle=45)
        b.rod((x, y, z), tuple(M((x, y, z), tilt) @ Vector((0, 0, rr * .8))), .2, 'brass', 5)
    for x0, y0, w, ln, z, n in ((-22, -82, 14, 40, 24.6, 30), (8, -5, 13, 34, 24.6, 26), (-12, -70, 24, 30, 31.6, 24), (-28, 24, 56, 40, 19, 60),
                                (-24, 118, 48, 34, 19, 40), (-27, -200, 54, 50, 19, 60)):
        b.greebles((x0, y0, z), (w, 0, 0), (0, ln, 0), n, 3.2, ('metal_plate', 'steel', 'rust', 'metal_plate'))
    for s in (1, -1):    # small secondary turrets and deck rails
        for y in (-70, -44, -8, 40, 128):
            x = s * (interp([(q[0], q[1]) for q in HULL], y) * .78 - 4)
            b.cyl(3.0, 1.6, (x, y, 19.6), 'steel', segs=14, angle=45)
            b.box((4.6, 5.4, 2.6), (x, y, 21.6), 'metal_plate', bevel=.8, taper=(.75, .75), angle=50)
            for dx in (-.9, .9):
                b.rod((x + dx, y + 2, 21.8), (x + dx + s * 2.2, y + 8, 22.6), .35, 'steel', 6)

    # ---- ice and snow
    def edge(y, s):
        return hull_sec(y, s)[0]
    for s in (1, -1):
        y = -205.0
        while y < 185:
            L = r.uniform(10, 24)
            a, c = edge(y, s), edge(min(190, y + L), s)
            def fn(u, v, a=a, c=c, s=s):
                p = a.lerp(c, u)
                lip = noise.noise(Vector((p.y * .11, s * 3, 0)))
                x = v * (8.5 + 3 * lip) - 5.5
                z = .9 if x < 0 else .9 - (x / 3.0) ** 2 * 3.0
                q = p + Vector((s * min(x, 3.0), 0, z - (max(0, x - 3) * 1.4)))
                n = Vector((s * smooth01(x / 3.5), 0, 1 - .8 * smooth01(x / 3.5))).normalized()
                return q, n
            if r.random() < .8:
                shell(b, fn, 5, 4, .9 + r.uniform(0, .5), .5, 'snow' if r.random() < .65 else 'ice', jag=.5, angle=65)
            y += L * r.uniform(.9, 1.3)
        y = -204.0
        while y < 188:
            cluster = r.random()
            if cluster < .6:
                for k in range(r.randint(3, 8)):
                    yy = y + k * 1.1
                    p = edge(yy, s)
                    icicle(b, p + Vector((s * 2.7, 0, -1.6)), r.uniform(1.2, 6.5) * (1.6 if k == 2 else 1), r.uniform(.35, .7))
            y += r.uniform(7, 15)
        for y0 in range(-190, 180, 9):      # belt lower lip
            if r.random() < .45 and not holed(s, 2, y0):
                for k in range(r.randint(2, 6)):
                    p, n = quad(y0 + k * 1.1, y0 + k * 1.1 + .1, s, 2, .02, .03)
                    icicle(b, p[0] + n * 2.6, r.uniform(1, 5), r.uniform(.3, .6))
        for y0, ln in ((-168, 26), (-20, 30), (84, 22), (140, 20)):    # ice sheets down the flank
            y1 = y0 + ln * (1 if s > 0 else .8)
            def fn(u, v, y0=y0, y1=y1, s=s):
                y = y0 + (y1 - y0) * u
                depth = .9 + .7 * noise.noise(Vector((y * .2, s, 7)))
                t = v * depth
                bi = 0 if t < 1 else 1
                p, n = quad(y, y + .1, s, bi, min(1, t) if bi == 0 else min(1, t - 1), 1)
                return p[0] + n * (2.6 if bi == 0 else 3.9), n
            shell(b, fn, 8, 6, .7, .9, 'ice', jag=.8, angle=60)
    for y in range(-198, 180, 21):
        w = interp([(q[0], q[1]) for q in HULL], y) * .6
        if -80 < y < 30:
            continue
        b.rock((r.uniform(14, 26), r.uniform(12, 24), 3.2), (r.uniform(-w, w) * .6, y, 18.4), 'snow', sub=2, facets=5, noise_amp=.25, angle=70)
    for x, y, z, sz in ((1, -52, 31.5, 17), (6, -38, 44.6, 10), (-10, 14, 33.6, 9), (8, -42, 53.4, 6), (-8, 4, 24.8, 14)):
        b.rock((sz, sz * 1.3, 2.2), (x, y, z), 'snow', sub=2, facets=4, noise_amp=.2, angle=70)

    # ---- broken mooring clamps and chains
    def clamp(y, s, torn):
        p, n = quad(y - 4, y + 4, s, 1, .2, .8)
        c = sum(p, Vector()) / 4 + n * 2.0
        w = interp([(q[0], q[1]) for q in HULL], y)
        def P(x, z, dy=0):
            return (s * (w + x), y + dy, c.z + z)
        for dz, ln in ((8.5, 9.0 if not torn else 5.0), (-8.5, 9.0 if torn else 6.0)):
            b.box((8, 9, 4.2), P(3, dz), 'metal_plate', bevel=.8, angle=50)
            b.beam(P(6, dz), P(6 + ln * .55, dz * .62), 4.6, 'metal_painted', h=5.4, bevel=.8, angle=50)
            b.box((8.4, 2.4, 4.6), P(3.2, dz), 'rust', bevel=.4, angle=50)
            b.beam(P(6 + ln * .55, dz * .62), P(6 + ln * .6, dz * .15 if not torn else dz * .9, 2), 3.2, 'rust', h=4, bevel=.6, angle=50)
        b.box((4, 13, 19), P(1.2, 0), 'metal_plate', bevel=1.1, angle=50)
        b.cyl(2.2, 10.5, P(6.5, 0), 'steel', rot=(90, 0, 0), segs=12, angle=45)
    # armoured casemates and sponsons break the flank line
    def sponson(y, s, ln, out, glow):
        w = interp([(q[0], q[1]) for q in HULL], y) + 1.5
        def ring(x, hl, z0, z1):
            return [Vector((s * x, y - hl, z0 + 2)), Vector((s * x, y - hl * .7, z0)), Vector((s * x, y + hl * .5, z0)), Vector((s * x, y + hl, z0 + 3)),
                    Vector((s * x, y + hl, z1 - 3)), Vector((s * x, y + hl * .6, z1)), Vector((s * x, y - hl * .8, z1)), Vector((s * x, y - hl, z1 - 2))]
        b.loft([ring(w - 4, ln / 2, -16, 8), ring(w + out * .55, ln / 2 * .92, -15, 7), ring(w + out, ln / 2 * .6, -11, 3)], 'metal_plate', angle=30)
        b.loft([ring(w - 4, ln / 2 * 1.03, -5.5, -2.0), ring(w + out * 1.04, ln / 2 * .63, -5.5, -2.5)], 'metal_painted', angle=30)
        for i in range(5):
            yy = y - ln * .2 + i * ln * .1
            b.box((.8, ln * .06, 1.6), (s * (w + out + .1), yy, 0), 'glow2' if glow and i != 2 else 'grate', bevel=.2, angle=50)
        for dy in (-ln * .18, ln * .14):
            b.tube([(s * (w + out - 1), y + dy, -8), (s * (w + out + 5), y + dy + 4, -8.5), (s * (w + out + 9), y + dy + 7, -9)], [1.6, 1.1, .9], 'steel', sides=8, angle=50)
        icicle(b, (s * (w + out * .6), y, -15), 6, .8)
        for k in range(5):
            icicle(b, (s * (w + out * .55), y - ln * .25 + k * 2, -14.5), r.uniform(1.5, 4), .5)
        b.rock((out * 1.1, ln * .6, 2), (s * (w + out * .25), y, 7.6), 'snow', sub=2, facets=4, noise_amp=.2, angle=65)
    for y, s, ln, out, glow in ((-55, 1, 40, 9, True), (90, 1, 26, 7, False), (-10, -1, 46, 10, True), (-130, -1, 26, 7, False), (145, -1, 20, 5, True)):
        sponson(y, s, ln, out, glow)
    # open ventral hangar with a lit throat
    for s in (1, -1):
        b.beam((s * 9.5, -28, -41.5), (s * 9.5, 26, -41.5), 3.0, 'metal_painted', h=4.0, bevel=.6, angle=50)
        for i in range(9):
            b.box((.6, 2.6, .7), (s * 8.0, -23 + i * 6, -42.6), 'glow2', bevel=.15, angle=50)
    for y in (-28, -10, 8, 26):
        b.beam((-10, y, -42.0), (10, y, -42.0), 2.6, 'metal_plate', h=2.6, bevel=.5, angle=50)
    b.box((17, 52, 1.0), (0, -1, -40.2), 'grate', bevel=.2, angle=50)

    for y, s, torn in ((112, 1, False), (12, 1, True), (-105, 1, False), (80, -1, True), (-30, -1, False), (-160, -1, True)):
        clamp(y, s, torn)
    for y, s, dz, dy in ((112, 1, 44, -6), (-105, 1, 52, 14), (-30, -1, 38, -10), (80, -1, 56, 8)):
        w = interp([(q[0], q[1]) for q in HULL], y)
        p0 = Vector((s * (w + 7), y, 1))
        chain(b, p0, p0 + Vector((s * 5, dy, -dz)))
    chain(b, (27, 150, 8), (31, 196, -4), 26)
    chain(b, (-6, 206, 2), (-9, 198, -44))


# ================================================================ assembly
def lengthwise(parts, limit, axis=1):
    worst = 0.0
    for p in parts:
        for f in p.f:
            for i in range(3):
                worst = max(worst, abs(p.v[f[i]][axis] - p.v[f[i - 1]][axis]))
    return worst

def gl(v):
    return [round(v[0], 2), round(v[2], 2), round(-v[1], 2)]

def build(name):
    built = {}
    if name == 'leviatan':
        b = Builder(0, 41)
        leviatan(b)
        print('INFO leviatan max lengthwise edge %.2f' % lengthwise(b.parts, 6), flush=True)
        for p_ in b.parts:
            w_ = lengthwise([p_], 6)
            if w_ > 6.0:
                print('INFO long', p_.s[0], round(w_, 2), len(p_.f), [round(x) for x in sum(p_.v, Vector()) / len(p_.v)], flush=True)
        # snap nose and tail to the spec length
        built = {'leviatan': (b.parts, (0, 0, 0), None)}
    elif name == 'coloso':
        for node, fn, piv, par in COLOSO:
            b = Builder(0, 100 + len(built))
            fn(b)
            built[node] = (b.parts, piv, par)
            print('INFO', node, 'built', sum(len(p.f) for p in b.parts), flush=True)
    else:
        b = Builder(0, 7)
        dreadnought(b)
        built = {'acorazado': (b.parts, (0, 0, 0), None)}
        for node, y, fwd in (('torreA', 95, 1), ('torreB', -125, -1)):
            t = Builder(0, 9 + fwd)
            turret(t, (0, y, 23), fwd)
            built[node] = (t.parts, (0, y, 23), 'acorazado')
        for p in b.parts:     # keep the engines inside the 420 m length
            p.v = [Vector((q.x, -150 + (q.y + 150) * .755 if q.y < -150 else q.y, q.z)) for q in p.v]
    problems = []
    for node, (parts, piv, par) in built.items():
        check_parts(parts, problems, node)
    every = [p for v in built.values() for p in v[0]]
    dist = {'leviatan': 22, 'coloso': 26, 'acorazado': 20}[name]
    objs = {}
    for node, (parts, piv, par) in built.items():
        # joints that swing do not bake each other's shadow
        if node == 'torso':
            extra = built['cabeza'][0]
        elif node == 'brazo':
            extra = built['antebrazo'][0]
        elif node == 'antebrazo':
            extra = built['brazo'][0]
        elif node == 'cabeza':
            extra = built['torso'][0]
        else:
            extra = None
        ao = bake_ao(parts, 24, dist, 1.0, extra)
        ob = make_object(node, parts, ao, pivot=piv, parent=objs.get(par))
        ob['pivot'] = list(piv)
        objs[node] = ob
    bpy.context.view_layer.update()
    info = {}
    for node, ob in objs.items():
        pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
        lo = [min(p[i] for p in pts) for i in range(3)]
        hi = [max(p[i] for p in pts) for i in range(3)]
        info[node] = {'tris': tri_count(ob), 'pivot': gl(ob.matrix_world.translation), 'local_pos': gl(ob.location),
                      'min': [round(lo[0], 2), round(lo[2], 2), round(-hi[1], 2)], 'max': [round(hi[0], 2), round(hi[2], 2), round(-lo[1], 2)],
                      'slots': sorted(m.name for m in ob.data.materials)}
    path = os.path.join(kit.MODELS, name + '.glb')
    export_glb(path, list(objs.values()))
    check_glb(path, problems)
    g = read_glb(path)
    tris = verts = 0
    for m in g['meshes']:
        for pr in m['primitives']:
            verts += g['accessors'][pr['attributes']['POSITION']]['count']
            tris += g['accessors'][pr['indices']]['count'] // 3
    for node, d in info.items():
        print('NODE', node, json.dumps(d), flush=True)
    print('MODEL', name, 'tris', tris, 'verts', verts, 'ratio %.2f' % (verts / tris), 'kB', os.path.getsize(path) // 1024,
          'problems', problems[:6], flush=True)
    return objs

# (tag, camera position, target, lens) in Blender space
VIEWS = {
    'leviatan': [('low', (100, 215, -48), (0, 62, -2), 30), ('under', (48, -20, -105), (-6, 40, 0), 24),
                 ('far', (330, 300, 75), (0, 0, -5), 60), ('head', (62, 205, 4), (0, 118, -2), 45)],
    'coloso': [('low', (135, 245, -25), (6, 0, 102), 26), ('far', (230, 690, 90), (0, 0, 45), 40),
               ('face', (34, 118, 168), (0, 10, 181), 60), ('punch', (185, 130, 60), (30, 0, 75), 38)],
    'acorazado': [('low', (125, 190, -38), (0, 45, -2), 30), ('under', (62, -40, -135), (0, 10, -22), 22),
                  ('far', (480, 330, 110), (0, -5, 0), 60), ('stern', (95, -350, -25), (0, -150, 0), 45), ('bow', (95, 330, -15), (0, 165, -6), 45)],
}

def shoot(name):
    add_vcol_preview()
    setup_render(960, 14, 8)
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = 960, 540
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.image_settings.quality = 90
    cam = sc.camera
    args = sys.argv[sys.argv.index('--') + 1:]
    only = [a[2:] for a in args if a.startswith('v=')]
    for tag, pos, tgt, lens in VIEWS[name]:
        if only and tag not in only:
            continue
        cam.data.lens = lens
        cam.location = Vector(pos)
        cam.rotation_euler = (Vector(pos) - Vector(tgt)).to_track_quat('Z', 'Y').to_euler()
        cam.data.clip_start, cam.data.clip_end = 1, 5000
        sc.render.filepath = os.path.join(SHOTS, 'col_%s_%s.jpg' % (name, tag))
        bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    names = [a for a in args if a in VIEWS] or list(VIEWS)
    for name in names:
        reset()
        build(name)
        if 'norender' not in args:
            shoot(name)
