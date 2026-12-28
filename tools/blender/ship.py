"""ship.glb: scrap-built manta glider (v2, previous recipe in ship_v1.py).
blender --background --factory-startup --python ship.py [-- norender] [chase quarter front top belly rear]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

RES = .125          # panel grid spacing (m), controls the triangle count
rng = random.Random(7)

class Lite(Builder):
    """same kit, cheaper: fewer segments, no bevel on small bits, pyramid rivets"""
    def add(self, verts, faces, slot='metal_painted', mat=None, bevel=0.0, **kw):
        if bevel > 0:
            d = max(max(v[i] for v in verts) - min(v[i] for v in verts) for i in range(3))
            if d < .34:
                bevel = 0
        return super().add(verts, faces, slot, mat=mat, bevel=bevel, **kw)

    def lathe(self, profile, slot='metal_painted', segs=24, mat=None, closed=False, phase=0.0, **kw):
        return super().lathe(profile, slot, max(5, int(segs * .5)), mat, closed, phase, **kw)

    def tube(self, pts, radius, slot='metal_plate', sides=8, closed=False, cap=True, thin=True, **kw):
        pts = list(pts)
        rm = max(radius) if isinstance(radius, (list, tuple)) else radius
        if thin and rm < .03 and len(pts) > 8:
            keep = list(range(0, len(pts) - 1, 2)) if not closed else list(range(0, len(pts), 2))
            if not closed:
                keep.append(len(pts) - 1)
            pts = [pts[i] for i in keep]
            if isinstance(radius, (list, tuple)):
                radius = [radius[i] for i in keep]
        sides = 3 if rm < .009 else (4 if rm < .017 else max(5, sides // 2 + 1))
        return super().tube(pts, radius, slot, sides=sides, closed=closed, cap=cap, **kw)

    def bolts(self, centers, r, axis=(0, 0, 1), slot='steel'):
        for c in centers:
            rivet(self, Vector(c), Vector(axis), r, slot)

def rivet(b, p, n, r=.009, slot='steel'):
    q = Vector(n).to_track_quat('Z', 'Y')
    v = [p + q @ Vector((cos(i * pi / 2) * r, sin(i * pi / 2) * r, -.002)) for i in range(4)] + [p + q @ Vector((0, 0, r * .8))]
    b.add(v, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], slot, recalc=False)

# ------------------------------------------------------------ body surfaces
W  = [(-1.75, .56), (-1.3, .72), (-.5, .80), (.3, .72), (1.1, .52), (1.9, .27), (2.3, .13), (2.5, .025)]
ZT = [(-1.75, .53), (-1.1, .63), (-.3, .69), (.5, .66), (1.3, .52), (2.0, .37), (2.5, .265)]
ZB = [(-1.75, .20), (-1.1, .08), (-.1, .0), (.9, .035), (1.8, .14), (2.5, .235)]
ZC = [(-1.75, .34), (-.3, .31), (1.3, .28), (2.5, .25)]

def body_top(u, y):
    """u -1..1 across the upper hull, chine to chine"""
    w, zt, zc = interp(W, y), interp(ZT, y), interp(ZC, y)
    a = u * pi / 2
    x = w * math.copysign(abs(sin(a)) ** .85, u)
    z = zc + (zt - zc) * max(0, cos(a)) ** 1.15
    fade = smooth01((1.3 - y) / .9)
    z += .055 * math.exp(-((abs(u) - .52) / .16) ** 2) * fade           # shoulder muscles
    z -= .022 * math.exp(-((abs(u) - .24) / .08) ** 2) * fade           # channel
    z += .030 * math.exp(-(u / .09) ** 2) * fade                        # spine
    return Vector((x, y, z))

def body_bot(u, y):
    w, zb, zc = interp(W, y), interp(ZB, y), interp(ZC, y)
    a = u * pi / 2
    x = w * math.copysign(abs(sin(a)) ** .85, u)
    z = zc - (zc - zb) * max(0, cos(a)) ** .8
    return Vector((x, y, z))

def body_hull(b):
    ys = [-1.75, -1.72, -1.6] + [-1.45 + i * .197 for i in range(19)] + [2.3, 2.4, 2.47, 2.5]
    n = 20
    rings = []
    for y in ys:
        top = [body_top(-1 + 2 * i / n, y) for i in range(n + 1)]
        bot = [body_bot(1 - 2 * i / n, y) for i in range(1, n)]
        rings.append(top + bot)
    b.loft(rings, 'metal_plate', angle=42, tint=.35)

# ------------------------------------------------------------ wing surfaces
XR, XS = .50, 1.50
LE = [(0, 1.22), (.22, .82), (.55, .06), (.8, -.66), (.93, -1.17), (1, -1.52)]
TE = [(0, -1.38), (.25, -1.16), (.55, -1.34), (.8, -1.66), (1, -1.94)]
WZ = [(0, .31), (.35, .325), (.65, .355), (.85, .44), (1, .585)]
TH = [(0, .20), (.3, .14), (.55, .095), (1, .022)]
HS = .55

def wx(s):
    return XR + XS * s

def airfoil(t):
    return max(0, t) ** .5 * max(0, 1 - t) / .385

def wing_pt(s, t, upper=True, off=0.0):
    le, te = interp(LE, s), interp(TE, s)
    th = interp(TH, s)
    z = interp(WZ, s)
    f = airfoil(t)
    y = lerp(le, te, t)
    zz = z + (th * .66 * f + .006 + off) if upper else z - (th * .34 * f + .006 + off)
    return Vector((wx(s), y, zz))

def wing_core(b, s0, s1):
    ts = [0, .02, .08, .18, .34, .52, .70, .86, 1]
    ns = max(4, int((s1 - s0) * 17))
    rings = []
    for i in range(ns + 1):
        s = lerp(s0, s1, i / ns)
        rings.append([wing_pt(s, t, True) for t in ts] + [wing_pt(s, t, False) for t in reversed(ts[1:-1])])
    b.loft(rings, 'metal_plate', angle=45, tint=.3)

# ------------------------------------------------------------ armour panels
def panel(b, surf, quad, hint, slot='metal_painted', thick=.016, gap=.012, ch=.010, off=.0, res=None, bolts=False):
    """quad = 4 (u,v) corners, counter-clockwise; raised chamfered plate following surf(u,v)"""
    res = res * 1.9 if res else RES
    q = [Vector((a, c, 0)) for a, c in quad]
    def uv(a, c):
        return q[0].lerp(q[1], a).lerp(q[3].lerp(q[2], a), c)
    def P(a, c):
        p = uv(a, c)
        return surf(p.x, p.y)
    def length(f):
        pts = [f(i / 6) for i in range(7)]
        return sum((pts[i + 1] - pts[i]).length for i in range(6))
    La = max(length(lambda a: P(a, 0)), length(lambda a: P(a, 1)))
    Lc = max(length(lambda c: P(0, c)), length(lambda c: P(1, c)))
    ga, gc = min(.3, gap / max(La, 1e-4)), min(.3, gap / max(Lc, 1e-4))
    na, nc = max(1, int(La / res)), max(1, int(Lc / res))
    A = [lerp(ga, 1 - ga, i / na) for i in range(na + 1)]
    C = [lerp(gc, 1 - gc, i / nc) for i in range(nc + 1)]
    def nrm(a, c):
        e = .004
        du = P(min(a + e, 1), c) - P(max(a - e, 0), c)
        dv = P(a, min(c + e, 1)) - P(a, max(c - e, 0))
        n = du.cross(dv)
        h = hint(P(a, c))
        if n.length < 1e-10:
            return h.normalized()
        n.normalize()
        return n if n.dot(h) >= 0 else -n
    verts, faces = [], []
    M_, N_ = len(A), len(C)
    for i, a in enumerate(A):
        for j, c in enumerate(C):
            verts.append(P(a, c) + nrm(a, c) * (off + thick))
    def I(i, j):
        return i * N_ + j
    for i in range(M_ - 1):
        for j in range(N_ - 1):
            faces.append((I(i, j), I(i + 1, j), I(i + 1, j + 1), I(i, j + 1)))
    ring = [I(i, 0) for i in range(M_)] + [I(M_ - 1, j) for j in range(1, N_)] + \
           [I(i, N_ - 1) for i in range(M_ - 2, -1, -1)] + [I(0, j) for j in range(N_ - 2, 0, -1)]
    base = len(verts)
    for k in ring:
        i, j = divmod(k, N_)
        verts.append(P(A[i], C[j]) + nrm(A[i], C[j]) * (off - .012))
    for r in range(len(ring)):
        s = (r + 1) % len(ring)
        faces.append((ring[s], ring[r], base + r, base + s))
    # orientation from a middle face
    f = faces[((M_ - 1) // 2) * (N_ - 1) + (N_ - 1) // 2]
    fn = (verts[f[1]] - verts[f[0]]).cross(verts[f[2]] - verts[f[0]])
    if fn.dot(hint(verts[f[0]])) < 0:
        faces = [tuple(reversed(x)) for x in faces]
    part = b.add(verts, faces, slot, recalc=False, angle=50)
    if bolts:
        for a, c in ((.07, .08), (.93, .08), (.07, .92), (.93, .92)):
            a2, c2 = lerp(ga, 1 - ga, a), lerp(gc, 1 - gc, c)
            b.bolts([P(a2, c2) + nrm(a2, c2) * (off + thick)], .012, nrm(a2, c2))
    return part

def up_hint(p):
    return Vector((0, 0, 1))

def hull_hint(p):
    return Vector((p.x, 0, (p.z - interp(ZC, p.y)) * 2.5 + .02))

def down_hint(p):
    return Vector((0, 0, -1))

# ------------------------------------------------------------ assemblies
def build_body(b):
    body_hull(b)
    def pt(u, y):
        return body_top(u, y)
    # mirrored side armour, chevron-cut
    ycuts = [-1.72, -1.12, -.52, .10, .74, 1.36, 1.92, 2.40]
    bands = [(.085, .215, .03), (.26, .50, .10), (.515, .73, .20), (.755, .985, .30)]
    for k, (u0, u1, sw) in enumerate(bands):
        for i in range(len(ycuts) - 1):
            y0, y1 = ycuts[i], ycuts[i + 1]
            s0, s1 = (0 if i == 0 else sw), (0 if i == len(ycuts) - 2 else sw)
            a, c = y0 - s0 * .25, y0 - s0
            d, e = y1 - s1, y1 - s1 * .25
            if k < 2 and -.0 < (y0 + y1) / 2 < 1.6:
                continue                                  # cockpit
            slot = 'metal_painted'
            if (k == 2 and i in (1, 4)) or (k == 0 and i == 0):
                slot = 'metal_plate'
            if k == 3 and i == 2:
                slot = 'brass'
            for sg in (1, -1):
                panel(b, pt, [(sg * u0, y0 - (0 if i == 0 else sw * .2)), (sg * u1, c if i else y0), (sg * u1, d), (sg * u0, y1 - (0 if s1 == 0 else sw * .2))],
                      hull_hint, slot, thick=.018 if k % 2 else .024, bolts=(k == 1))
    # spine
    for y0, y1, slot in ((-1.72, -1.25, 'metal_painted'), (-1.22, -.62, 'brass'), (-.59, -.04, 'metal_painted'), (1.62, 2.02, 'metal_painted'), (2.05, 2.46, 'brass')):
        panel(b, pt, [(-.07, y0), (.07, y0), (.055, y1), (-.055, y1)], up_hint, slot, thick=.032)
    # engine cowls: raised second layer with cooling slats
    for sg in (1, -1):
        panel(b, pt, [(sg * .28, -1.70), (sg * .49, -1.70), (sg * .46, -.75), (sg * .33, -.48)], hull_hint, 'metal_painted', thick=.05, off=.012, ch=.022)
        for i in range(7):
            y = -1.58 + i * .10
            p = body_top(sg * .39, y)
            b.box((.17, .040, .030), p + Vector((0, 0, .066)), 'metal_plate', rot=(22, sg * 14, sg * -6), bevel=.008)
        b.greebles(body_top(sg * .12, -1.62) + Vector((-.035, 0, .004)), (.07, 0, 0), (0, .9, .06), 14, .035)
        # under-side armour
        for y0, y1 in ((-1.55, -.95), (-.92, -.2), (-.17, .6), (.63, 1.35), (1.38, 2.05)):
            panel(b, body_bot, [(sg * .56, y0), (sg * .93, y0 - .14), (sg * .93, y1 - .14), (sg * .56, y1)],
                  lambda p: Vector((p.x, 0, -.6)), 'metal_painted' if y0 < .6 else 'metal_plate', thick=.014, res=.085)
        # chine strake and light line
        pts = [body_top(sg, y) + Vector((sg * .012, 0, 0)) for y in [-1.72 + i * .14 for i in range(31)]]
        pts = [p for p in pts if p.y < 2.47]
        b.tube(pts, .026, 'metal_plate', sides=6, angle=50)
        b.tube([p + Vector((sg * .022, 0, .012)) for p in pts if -1.5 < p.y < 2.2], .009, 'glow', sides=6)
    # belly gills
    for sg in (1, -1):
        for i in range(8):
            y = -.12 + i * .135
            p = body_bot(sg * .28, y)
            b.box((.30, .055, .020), p + Vector((0, 0, -.004)), 'metal_plate', rot=(-32, sg * -6, sg * 14), bevel=.006)
        for u in (.10, .47):
            b.tube([body_bot(sg * u, -.24 + i * .14) + Vector((0, 0, -.008)) for i in range(10)], .022, 'steel', sides=8)
        b.tube([body_bot(sg * .14, -.2 + i * .14) + Vector((0, 0, .004)) for i in range(8)], .012, 'glow', sides=6)
    # keel
    b.tube([body_bot(0, -1.6 + i * .2) for i in range(19)], [.03] * 17 + [.02, .01], 'brass', sides=8)
    b.lathe([(.0, -.03), (.10, -.02), (.14, .01), (.10, .05)], 'metal_plate', 24, mat=M((0, -.55, interp(ZB, -.55) + .01)))
    b.lathe([(.075, -.038), (.095, -.030), (.075, -.022)], 'glow', 24, mat=M((0, -.55, interp(ZB, -.55) + .008)), closed=True)
    # rear bulkhead
    b.box((.84, .09, .17), (0, -1.73, .38), 'metal_plate', bevel=.03)
    b.greebles((-.10, -1.775, .30), (.20, 0, 0), (0, 0, .17), 26, .04)
    for i in range(3):
        b.box((.16, .03, .016), (0, -1.79, .325 + i * .05), 'glow2' if i == 1 else 'steel', bevel=.004)
    for sg in (1, -1):
        # nozzle shroud on the hull
        b.lathe([(.205, -.14), (.228, -.06), (.218, .05), (.19, .07), (.18, .0)], 'metal_painted', 32,
                mat=M((sg * .26, -1.68, .36), (90, 0, 0)), closed=True, bevel=.006)
        # tail boom (split tail)
        path = [(sg * .48, -.85, .42), (sg * .53, -1.4, .41), (sg * .56, -1.95, .39), (sg * .57, -2.35, .385), (sg * .575, -2.5, .385)]
        rings = []
        for (x, y, z), (rw, rh) in zip(path, ((.13, .12), (.115, .11), (.082, .082), (.047, .05), (.008, .012))):
            rings.append([Vector((x + rw * cos(a * pi / 8 + pi / 8), y, z + rh * sin(a * pi / 8 + pi / 8))) for a in range(16)])
        b.loft(rings, 'metal_painted', bevel=0, max_edge=.09, angle=40)
        b.tube([Vector(p) + Vector((sg * .10 * (1 - i / 4.3), 0, .012)) for i, p in enumerate(path)], [.016, .016, .013, .009, .004], 'brass', sides=8)
        b.tube([(sg * .50, -1.5, .515), (sg * .545, -1.95, .472), (sg * .565, -2.28, .437)], .008, 'glow', sides=6)
        b.lathe([(.0, -.03), (.022, -.015), (.022, .015), (0, .035)], 'glow2', 10, mat=M((sg * .575, -2.47, .385), (90, 0, 0)))
        # fin seat fairing
        b.lathe([(0, -.24), (.05, -.16), (.068, 0), (.055, .14), (0, .26)], 'metal_plate', 16, mat=M((sg * .56, -2.06, .452), (-90, 0, 0), (1, .6, 1)))
        # wing root fairing
        ys = [-1.42 + i * .12 for i in range(23)]
        rings = []
        for i, y in enumerate(ys):
            t = i / (len(ys) - 1)
            r = .018 + .082 * sin(pi * min(1, t * 1.05 + .02)) ** .6
            cx = sg * min(.655, interp(W, y) * .93)
            cz = interp(ZC, y) + .055
            rings.append([Vector((cx + r * 1.15 * cos(a * pi / 9), y, cz + r * .78 * sin(a * pi / 9))) for a in range(18)])
        b.loft(rings, 'metal_painted', angle=45)
        b.tube([(sg * min(.71, interp(W, y) * .93 + .06), y, interp(ZC, y) + .13) for y in [-1.1 + i * .15 for i in range(14)]], .007, 'glow', sides=6)
    # belly plating, dorsal blade, exhaust slots and boom hardware
    for sg in (1, -1):
        for y0, y1, u1, slot in ((-1.68, -1.14, .50, 'metal_painted'), (-1.11, -.72, .50, 'metal_painted'), (-.68, -.34, .50, 'metal_plate'), (1.10, 1.52, .48, 'metal_painted'), (1.55, 1.98, .46, 'metal_painted')):
            panel(b, body_bot, [(sg * .07, y0), (sg * u1, y0 - .10), (sg * u1, y1 - .10), (sg * .07, y1)], down_hint, slot, thick=.012, res=.07, bolts=True)
        b.greebles(body_bot(sg * .2, -.70) + Vector((-.09, 0, -.006)), (0, .3, 0), (.18, 0, 0), 9, .045)
        for i in range(6):
            y = -1.50 + i * .10
            p = body_top(sg * .325, y)
            b.box((.022, .060, .008), p + Vector((0, 0, .030)), 'glow', rot=(12, sg * 10, sg * -5), bevel=.002)
        for y, x, r in ((-1.55, .545, .112), (-1.95, .562, .086), (-2.25, .570, .058)):
            b.lathe([(r - .006, -.028), (r + .012, -.018), (r + .012, .018), (r - .006, .028)], 'metal_plate', 24,
                    mat=M((sg * x, y, .39), (90, 0, 0), (1, 1, 1)), closed=True)
            b.bolts([(sg * x, y, .39 + r + .012)], .012)
    base_y = [-.62, -.95, -1.42, -1.70]
    hts = [.004, .075, .12, .004]
    rings = []
    for y, h in zip(base_y, hts):
        z = body_top(0, y).z + .028
        rings.append([Vector((-.022, y, z)), Vector((.022, y, z)), Vector((.004, y - h * .9, z + h)), Vector((-.004, y - h * .9, z + h))])
    b.loft(rings, 'metal_painted', bevel=.003, max_edge=.1)
    b.tube([r[2].lerp(r[3], .5) + Vector((0, 0, .006)) for r in rings[1:]], .006, 'glow2', sides=5)
    # canopy surround
    sway_mounts(b)
    base = canopy_outline()
    b.tube(base, .030, 'metal_plate', sides=10, closed=True)
    b.tube([p + Vector((0, 0, .026)) for p in base], .009, 'brass', sides=6, closed=True)
    b.greebles((-.09, -.02, interp(ZT, 0) + .012), (.18, 0, 0), (0, .2, 0), 16, .035)
    b.box((.035, .11, .10), (0, -.20, .74), 'metal_plate', bevel=.01, taper=(.6, .5), shift=(0, -.04))
    b.lathe([(0, -.012), (.016, 0), (0, .022)], 'glow2', 8, mat=M((0, -.25, .80)))
    # nose sensor
    b.lathe([(.0, -.04), (.028, -.015), (.02, .04), (0, .06)], 'glow', 16, mat=M((0, 2.40, .245), (-90, 0, 0)))
    for sg in (1, -1):
        b.box((.028, .22, .018), (sg * .16, 2.07, .325), 'glow', rot=(-9, 0, sg * 13), bevel=.005)

CY0, CY1 = .14, 1.62
CW = [(CY0, .10), (.35, .225), (.7, .26), (1.1, .205), (CY1, .03)]

def canopy_halfw(y):
    return interp(CW, y)

def canopy_outline():
    n = 26
    ys = [lerp(CY0, CY1, i / n) for i in range(n + 1)]
    def pt(x, y):
        w = interp(W, y)
        u = math.asin(min(.99, (abs(x) / w) ** (1 / .85))) * 2 / pi
        p = body_top(math.copysign(u, x), y)
        return p + Vector((0, 0, .008))
    right = [pt(canopy_halfw(y), y) for y in ys]
    left = [pt(-canopy_halfw(y), y) for y in reversed(ys)]
    return right + left

def build_canopy(b):
    n, m = 22, 14
    rings = []
    for i in range(n + 1):
        y = lerp(CY0, CY1, i / n)
        t = i / n
        hw = canopy_halfw(y)
        base = body_top(0, y).z - .06
        h = .075 + .15 * sin(pi * min(1, max(0, t * .86 + .07))) ** .9 * (1 - .3 * t)
        ring = []
        for j in range(m + 1):
            a = pi * j / m
            x = hw * cos(a)
            ring.append(Vector((x, y, base + (h + .02) * sin(a) ** .72)))
        rings.append(ring)
    b.loft(rings, 'glass', angle=60, tint=.5)
    # spars
    def top(y, a):
        t = (y - CY0) / (CY1 - CY0)
        h = .075 + .15 * sin(pi * min(1, max(0, t * .86 + .07))) ** .9 * (1 - .3 * t)
        return Vector((canopy_halfw(y) * cos(a), y, body_top(0, y).z - .06 + (h + .02) * sin(a) ** .72 + .004))
    for a in (pi / 2,):
        b.tube([top(lerp(CY0, CY1, i / 24), a) for i in range(25)], .011, 'metal_painted', sides=8)
    for y in (.42, 1.08):
        b.tube([top(y, pi * j / 20) for j in range(21)], .014, 'metal_painted', sides=8)

def build_wing_in(b):
    wing_core(b, -.06, HS - .006)
    def up(s, t):
        return wing_pt(s, t, True)
    def lo(s, t):
        return wing_pt(s, t, False)
    cuts = [0, .12, .25, .39, .535]
    for i in range(4):
        s0, s1 = cuts[i], cuts[i + 1]
        panel(b, up, [(s0, .035), (s1, .045), (s1, .215), (s0, .20)], up_hint, 'metal_painted', thick=.020, bolts=True)
        panel(b, up, [(s0, .215), (s1, .23), (s1, .50), (s0, .57)], up_hint, 'metal_painted', thick=.013)
        panel(b, up, [(s0, .585), (s1, .515), (s1, .735), (s0, .79)], up_hint, 'metal_plate' if i == 1 else 'metal_painted', thick=.012)
        panel(b, up, [(s0, .805), (s1, .75), (s1, .975), (s0, .975)], up_hint, 'metal_painted', thick=.010)
        panel(b, lo, [(s0, .05), (s1, .05), (s1, .5), (s0, .5)], down_hint, 'metal_painted', thick=.010, res=.11)
        panel(b, lo, [(s0, .52), (s1, .52), (s1, .95), (s0, .95)], down_hint, 'metal_plate', thick=.008, res=.11)
    # livery chevron sweeping back across the wing
    panel(b, up, [(.02, .34), (.535, .56), (.535, .70), (.02, .45)], up_hint, 'metal_plate', thick=.006, off=.019, gap=.0, ch=.003, res=.045)
    panel(b, up, [(.02, .47), (.535, .725), (.535, .755), (.02, .49)], up_hint, 'brass', thick=.006, off=.019, gap=.0, ch=.002, res=.06)
    # second armour layer and louvres
    panel(b, up, [(.06, .25), (.30, .27), (.36, .44), (.09, .50)], up_hint, 'metal_painted', thick=.022, off=.014, ch=.014)
    panel(b, up, [(.09, .275), (.27, .29), (.275, .305), (.092, .29)], up_hint, 'brass', thick=.008, off=.034, gap=.0, ch=.003)
    for i in range(6):
        t = .60 + i * .025
        a, c = wing_pt(.15, t, True, .024), wing_pt(.235, t - .008, True, .024)
        b.beam(a, c, .022, 'metal_plate', h=.012)
    b.tube([wing_pt(lerp(.02, .53, i / 16), .006, True, .003) for i in range(17)], .019, 'metal_plate', sides=8)
    led_row(b, lambda k: (lerp(.06, .50, k), .035), 7, .075, .014, 'glow', .021)
    b.tube([wing_pt(lerp(.04, .52, i / 14), .985, True, .004) for i in range(15)], .011, 'brass', sides=8)
    # hinge fairing covering the flex joint
    le, te = interp(LE, HS), interp(TE, HS)
    rings = []
    n = 24
    for i in range(n + 1):
        t = i / n
        tt = lerp(-.015, .96, t)
        r = .008 + .040 * sin(pi * (t * .96 + .02)) ** .5
        c = wing_pt(HS, max(0, tt), True)
        zl = wing_pt(HS, max(0, tt), False).z
        cz = (c.z + zl) / 2
        hz = (c.z - zl) / 2 + r * .75
        y = lerp(le, te, tt)
        rings.append([Vector((wx(HS) + r * 1.1 * cos(a * pi / 8), y, cz + hz * sin(a * pi / 8))) for a in range(16)])
    b.loft(rings, 'metal_painted', angle=45)
    for t in (.14, .42, .70):
        p = wing_pt(HS, t, True, .06)
        b.tube([p + Vector((0, -.07, 0)), p + Vector((0, .07, 0))], .022, 'rubber', sides=10)
        b.tube([p + Vector((0, -.045, .012)), p + Vector((0, .045, .012))], .016, 'brass', sides=10)
    b.greebles(wing_pt(.40, .80, True, .012), (.10, -.02, 0), (0, .12, 0), 10, .03)

def build_wing_out(b):
    wing_core(b, HS + .006, 1.0)
    def up(s, t):
        return wing_pt(s, t, True)
    def lo(s, t):
        return wing_pt(s, t, False)
    cuts = [.565, .68, .80, .90, .985]
    for i in range(4):
        s0, s1 = cuts[i], cuts[i + 1]
        panel(b, up, [(s0, .05), (s1, .07), (s1, .30), (s0, .26)], up_hint, 'metal_painted', thick=.016, bolts=(i < 3))
        panel(b, up, [(s0, .275), (s1, .315), (s1, .63), (s0, .68)], up_hint, 'brass' if i == 2 else 'metal_painted', thick=.011)
        panel(b, up, [(s0, .695), (s1, .645), (s1, .95), (s0, .96)], up_hint, 'metal_plate' if i == 0 else 'metal_painted', thick=.009)
        panel(b, lo, [(s0, .06), (s1, .06), (s1, .93), (s0, .93)], down_hint, 'metal_painted', thick=.007, res=.11)
    b.tube([wing_pt(lerp(.565, 1, i / 16), .008, True, .002) for i in range(17)], [lerp(.018, .009, i / 16) for i in range(17)], 'metal_plate', sides=8)
    led_row(b, lambda k: (lerp(.60, .95, k), .055), 5, .07, .012, 'glow', .017)
    b.tube([wing_pt(lerp(.57, .99, i / 14), .985, True, .004) for i in range(15)], .009, 'brass', sides=8)
    led_row(b, lambda k: (lerp(.60, .93, k), .93), 7, .022, .022, 'glow2', .012)
    panel(b, up, [(.567, .575), (.90, .72), (.90, .84), (.567, .715)], up_hint, 'metal_plate', thick=.006, off=.015, gap=.0, ch=.003, res=.045)
    panel(b, up, [(.567, .74), (.90, .865), (.90, .89), (.567, .77)], up_hint, 'brass', thick=.006, off=.015, gap=.0, ch=.002, res=.06)
    # tip pod
    c = wing_pt(1.0, .5, True)
    rings = []
    for i, (dy, r) in enumerate(((.30, .004), (.24, .022), (.12, .034), (-.05, .036), (-.18, .026), (-.27, .008))):
        rings.append([Vector((1.966 + r * cos(a * pi / 8), c.y + dy, c.z - .004 + r * sin(a * pi / 8))) for a in range(16)])
    b.loft(rings, 'metal_plate', angle=45)
    b.lathe([(0, -.03), (.018, -.012), (.014, .02), (0, .035)], 'glow2', 12, mat=M((1.966, c.y - .26, c.z - .004), (90, 0, 0)))
    # small winglet fence
    a = wing_pt(.80, .62, True, .008)
    b.add([a + Vector(v) for v in ((-.008, .22, 0), (.008, .22, 0), (.008, -.22, 0), (-.008, -.22, 0),
                                   (-.004, -.04, .075), (.004, -.04, .075), (.004, -.2, .075), (-.004, -.2, .075))],
          [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'metal_painted', bevel=.004)

def build_fin(b):
    """right fin, base at (.56,-2.08,.45), canted outwards"""
    base = Vector((.56, -2.08, .455))
    cant = radians(27)
    up = Vector((sin(cant), 0, cos(cant)))
    side = Vector((cos(cant), 0, -sin(cant)))
    H = .66
    def surf_f(sg):
        def f(s, t):
            le = lerp(.30, -.20, s ** .85)
            te = lerp(-.22, -.40, s)
            th = lerp(.032, .008, s) * airfoil(min(.98, t * .96 + .02))
            return base + up * (s * H) + Vector((0, lerp(le, te, t), 0)) + side * (sg * (th + .004))
        return f
    fr, fl = surf_f(1), surf_f(-1)
    ts = [0, .03, .1, .22, .38, .55, .72, .88, 1]
    rings = []
    for i in range(8):
        s = i / 7
        rings.append([fr(s, t) for t in ts] + [fl(s, t) for t in reversed(ts[1:-1])])
    b.loft(rings, 'metal_plate', angle=45)
    for sg, f in ((1, fr), (-1, fl)):
        hint = lambda p, sg=sg: side * sg
        panel(b, f, [(.02, .06), (.45, .08), (.40, .62), (.02, .66)], hint, 'metal_painted', thick=.008, gap=.008, ch=.006)
        panel(b, f, [(.47, .08), (.95, .10), (.95, .62), (.42, .62)], hint, 'metal_painted', thick=.007, gap=.008, ch=.006)
        panel(b, f, [(.02, .68), (.95, .645), (.95, .95), (.02, .95)], hint, 'brass' if sg > 0 else 'metal_painted', thick=.006, gap=.008, ch=.005)
        b.tube([f(lerp(.15, .85, i / 8), .635) + side * sg * .006 for i in range(9)], .0055, 'glow', sides=5)
    b.tube([fr(i / 10, 0) for i in range(11)], .011, 'metal_painted', sides=8)
    b.lathe([(0, -.05), (.016, -.02), (.014, .04), (0, .07)], 'glow2', 10, mat=M(tuple(fr(1.0, .4)), (90, 0, 0)))

def build_nozzle(b):
    """right nozzle, axis -Y, at (.26,-1.75,.36)"""
    mat = M((.26, -1.72, .36), (90, 0, 0))            # local +Z = rearwards
    b.lathe([(.176, -.02), (.182, .14), (.170, .22), (.152, .245), (.138, .235), (.134, .13), (.12, .05), (.0, .04)],
            'metal_plate', 48, mat=mat, angle=45)
    b.lathe([(.186, .15), (.194, .175), (.178, .20)], 'brass', 48, mat=mat, closed=True)
    b.lathe([(.152, .245), (.166, .262), (.140, .258)], 'brass', 48, mat=mat, closed=True)
    b.lathe([(0, .072), (.108, .082), (.10, .098), (0, .105)], 'glow', 40, mat=mat)
    b.lathe([(.114, .115), (.130, .13), (.114, .14)], 'glow', 40, mat=mat, closed=True)
    b.lathe([(.045, .09), (.035, .17), (0, .23)], 'steel', 20, mat=mat)
    for i in range(10):
        a = i * 2 * pi / 10
        c, s = cos(a), sin(a)
        p0 = mat @ Vector((c * .048, s * .048, .13))
        p1 = mat @ Vector((c * .134, s * .134, .165))
        b.beam(p0, p1, .010, 'steel', h=.055)
    for i in range(12):
        a = i * 2 * pi / 12 + pi / 12
        p0 = mat @ Vector((cos(a) * .186, sin(a) * .186, -.01))
        p1 = mat @ Vector((cos(a) * .190, sin(a) * .190, .14))
        b.beam(p0, p1, .032, 'metal_painted', h=.018)

# ------------------------------------------------------------ swinging parts (spring animated by the game)
TAIL_Y = [-1.78, -2.19, -2.60, -3.01, -3.42, -3.83]
TAIL_Z = [.25, .225, .20, .175, .15, .13]

def tail_pt(i):
    return Vector((0, TAIL_Y[i], TAIL_Z[i]))

def tail_seg(b, i):
    a, c = tail_pt(i), tail_pt(i + 1)
    d = c - a
    k = 1 - .09 * i
    # joint ball and pin at the pivot
    b.cyl(.036 * k, .15 * k, tuple(a), 'brass', rot=(0, 90, 0), segs=14, bevel=.006)
    b.rod(a, a + d * .93, .026 * k, 'steel', 8)
    rings = []
    for t, r in ((.12, .030), (.2, .062), (.55, .072), (.78, .048), (.84, .028)):
        p = a + d * t
        rings.append([p + Vector((cos(j * pi / 6 + pi / 12) * r * k * 1.25, 0, sin(j * pi / 6 + pi / 12) * r * k * .85)) for j in range(12)])
    b.loft(rings, 'metal_painted' if i % 2 == 0 else 'metal_plate', bevel=.005, bevel_angle=25, max_edge=.09)
    for sg in (1, -1):
        p = a + d * .45
        b.prism([(0, -.008), (sg * .10 * k, -.008), (sg * .12 * k, .0), (0, .008)], .12, 'metal_plate', mat=M(tuple(p + Vector((sg * .07 * k, 0, 0)))), bevel=.003)
        b.tube([a + d * .24 + Vector((sg * .082 * k, 0, .012)), a + d * .66 + Vector((sg * .086 * k, 0, .012))], .006, 'glow', sides=5)
    ring_ = [a + d * .5 + Vector((cos(j * pi / 8) * .094 * k, 0, sin(j * pi / 8) * .066 * k)) for j in range(16)]
    b.tube(ring_, .009, 'brass', sides=5, closed=True)
    if i == 4:
        e = a + d * .9
        b.lathe([(0, -.04), (.075, .02), (.105, .12), (.09, .2), (.045, .25), (0, .27)], 'brass', 20, mat=M(tuple(e), (90, 0, 0)), bevel=.006)
        b.lathe([(.108, .1), (.118, .12), (.108, .14)], 'metal_plate', 20, mat=M(tuple(e), (90, 0, 0)), closed=True)
        b.lathe([(0, .262), (.03, .275), (0, .305)], 'glow2', 10, mat=M(tuple(e), (90, 0, 0)))
        for r in (0, 90, 180, 270):
            u = Vector((cos(radians(r)), 0, sin(radians(r))))
            b.beam(e + u * .07 + Vector((0, -.08, 0)), e + u * .17 + Vector((0, -.25, 0)), .008, 'metal_painted', h=.06)

def ballast_pivot(sg):
    s = (1.02 - XR) / XS
    p = wing_pt(s, .52, False)
    return Vector((sg * 1.02, p.y, p.z - .004))

def ballast(b, sg):
    p = ballast_pivot(sg)
    b.cyl(.022, .10, tuple(p), 'steel', rot=(0, 90, 0), segs=10, bevel=.004)
    for y in (-.035, .035):
        b.beam(p + Vector((0, y, 0)), p + Vector((0, y * 2.2, -.115)), .022, 'metal_plate')
    c = p + Vector((0, 0, -.175))
    mat = M(tuple(c), (90, 0, 0))
    b.lathe([(0, -.20), (.042, -.16), (.078, -.07), (.082, .05), (.062, .14), (.028, .19), (0, .21)], 'brass', 20, mat=mat, angle=45)
    for z in (-.05, .06):
        b.lathe([(.08, z - .014), (.092, z), (.08, z + .014)], 'metal_plate', 20, mat=mat)
    b.lathe([(0, .205), (.016, .215), (0, .235)], 'glow2', 8, mat=mat)
    b.box((.012, .12, .045), tuple(c + Vector((0, -.12, .085))), 'metal_painted', rot=(-8, 0, 0), bevel=.003)

def cable_pts(sg):
    a = Vector((sg * .66, -1.47, .36))
    c = Vector((sg * 1.945, interp(TE, .975) - .05, interp(WZ, .975) + .01))
    pts = []
    for i in range(5):
        t = i / 4
        p = a.lerp(c, t)
        s = 4 * t * (1 - t)
        pts.append(p + Vector((0, -.27 * s, -.13 * s)))
    return pts

def cable_seg(b, sg, i):
    pts = cable_pts(sg)
    def at(u):
        k = min(3, int(u))
        p0, p1, p2, p3 = pts[max(0, k - 1)], pts[k], pts[k + 1], pts[min(4, k + 2)]
        t = u - k
        return (p1 * 2 + (p2 - p0) * t + (p0 * 2 - p1 * 5 + p2 * 4 - p3) * t * t + (p1 * 3 - p0 - p2 * 3 + p3) * t ** 3) * .5
    n = 12
    for s in range(3):
        path = []
        for j in range(n + 1):
            u = i + j / n
            p = at(u)
            t = (at(min(4, u + .02)) - at(max(0, u - .02))).normalized()
            x = t.cross(Vector((0, 0, 1))).normalized()
            y = x.cross(t)
            a = u * 9.4 + s * 2.094
            path.append(p + (x * cos(a) + y * sin(a)) * .0135)
        b.tube(path, .0135, 'rubber' if s else 'steel', sides=5, angle=60)
    d = (at(i + .08) - at(i)).normalized()
    b.rod(at(i) - d * .02, at(i) + d * .06, .037, 'brass', 10)
    if i == 3:
        d = (at(4) - at(3.9)).normalized()
        b.rod(at(4) - d * .08, at(4) + d * .02, .036, 'metal_plate', 10)

def ant_base(sg):
    p = body_top(sg * .42, -1.30)
    return p + Vector((0, 0, .045))

def antenna_whip(b, sg):
    a = ant_base(sg)
    pts = [a, a + Vector((sg * .01, -.07, .13)), a + Vector((sg * .045, -.24, .29)), a + Vector((sg * .09, -.47, .39)), a + Vector((sg * .13, -.70, .43))]
    b.tube(pts, [.013, .010, .008, .006, .0045], 'steel', sides=6)
    b.lathe([(.018, -.005), (.022, .025), (.012, .05)], 'rubber', 10, mat=M(tuple(a), (22, 0, 0)))
    b.lathe([(0, -.022), (.017, 0), (0, .022)], 'glow2', 8, mat=M(tuple(pts[-1])))

# flaps: (u0, u1, y_front, y_back)
FLAPS = {'sw_flap1': (.56, .80, -.22, -.60), 'sw_flap2': (-.80, -.56, -.22, -.60), 'sw_flap3': (.55, .78, -.80, -1.16), 'sw_flap4': (-.78, -.55, -.80, -1.16)}
FLAP_OFF = .045

def flap_pivot(name):
    u0, u1, yf, yb = FLAPS[name]
    return body_top((u0 + u1) / 2, yf) + Vector((0, 0, FLAP_OFF))

def flap(b, name):
    u0, u1, yf, yb = FLAPS[name]
    panel(b, body_top, [(u0, yb + .04), (u1, yb), (u1, yf), (u0, yf)], hull_hint, 'rust' if name == 'sw_flap3' else 'metal_painted',
          thick=.014, off=FLAP_OFF - .006, ch=.007, res=.075, bolts=True)
    p0, p1 = body_top(u0, yf), body_top(u1, yf)
    up = Vector((0, 0, FLAP_OFF))
    b.rod(p0.lerp(p1, .04) + up, p0.lerp(p1, .96) + up, .014, 'brass', 8)

def tags_pivot():
    return Vector((0, -.31, body_top(0, -.31).z + .15))

def tags(b):
    p = tags_pivot()
    for k, (x, h, slot) in enumerate(((-.065, .075, 'steel'), (0, .095, 'brass'), (.065, .062, 'steel'))):
        q = p + Vector((x, 0, 0))
        b.tube([q + Vector((cos(j * pi / 5) * .0, sin(j * pi / 5) * .014, -.012 + cos(j * pi / 5) * .014)) for j in range(10)], .0035, slot, sides=4, closed=True)
        T = M(tuple(q + Vector((0, 0, -.024))), (0, (k - 1) * -5, 0))
        b.prism([(-.022, 0), (.022, 0), (.027, -h + .012), (.012, -h), (-.012, -h), (-.027, -h + .012)], .006, slot, mat=T, bevel=.0015)

def sway_mounts(b):
    """fixed brackets on the hull that carry the swinging parts"""
    b.box((.13, .12, .075), tuple(tail_pt(0) + Vector((0, .065, 0))), 'metal_plate', bevel=.02)
    for x in (-.085, .085):
        b.box((.022, .09, .10), tuple(tail_pt(0) + Vector((x, .012, 0))), 'brass', bevel=.007)
    for sg in (1, -1):
        a = cable_pts(sg)[0]
        b.beam((sg * .56, a.y + .06, a.z), tuple(a), .07, 'metal_plate')
        b.lathe([(.05, -.03), (.06, 0), (.04, .035)], 'brass', 12, mat=M(tuple(a), (90, 0, sg * -40)))
        q = ant_base(sg)
        b.lathe([(.045, -.06), (.035, -.012), (.018, 0)], 'metal_plate', 12, mat=M(tuple(q)))
    p = tags_pivot()
    b.rod(p + Vector((-.10, 0, 0)), p + Vector((.10, 0, 0)), .007, 'metal_plate', 6)
    for x in (-.10, .10):
        b.rod(p + Vector((x, 0, .004)), (x * .9, p.y + .02, body_top(.12, p.y).z - .01), .009, 'steel', 6)

SWAY = {}      # name -> (builder fn, pivot, parent)
for i in range(5):
    SWAY['sw_tail_%d' % (i + 1)] = (lambda b, i=i: tail_seg(b, i), tail_pt(i), 'sw_tail_%d' % i if i else 'body')
for sg, S in ((-1, 'L'), (1, 'R')):
    SWAY['sw_ballast' + S] = (lambda b, sg=sg: ballast(b, sg), None, 'wing%s_in' % S)
    for i in range(4):
        SWAY['sw_cable%s_%d' % (S, i + 1)] = (lambda b, sg=sg, i=i: cable_seg(b, sg, i), None, 'sw_cable%s_%d' % (S, i) if i else 'body')
    SWAY['sw_ant' + S] = (lambda b, sg=sg: antenna_whip(b, sg), None, 'body')
for n in FLAPS:
    SWAY[n] = (lambda b, n=n: flap(b, n), None, 'body')
SWAY['sw_tags'] = (tags, None, 'body')

def sway_pivot(name):
    fn, piv, parent = SWAY[name]
    if piv is not None:
        return piv
    sg = -1 if 'L' in name else 1
    if 'ballast' in name:
        return ballast_pivot(sg)
    if 'cable' in name:
        return cable_pts(sg)[int(name[-1]) - 1]
    if 'ant' in name:
        return ant_base(sg)
    if 'flap' in name:
        return flap_pivot(name)
    return tags_pivot()


# ------------------------------------------------------------ scrap kit helpers
UP = Vector((0, 0, 1))

def mat_at(p, n, t):
    """X along t, Z along n"""
    z = Vector(n).normalized()
    x = Vector(t) - z * Vector(t).dot(z)
    x.normalize()
    return Matrix.Translation(Vector(p)) @ Matrix((x, z.cross(x), z)).transposed().to_4x4()

def slab(b, p, n, t, size, slot, lift=0.0, **kw):
    return b.box(size, (0, 0, 0), slot, bevel=0, **kw) if p is None else b.add(
        [(x * size[0] / 2, y * size[1] / 2, lift + z * size[2]) for z in (0, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
        [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], slot, mat=mat_at(p, n, t), **kw)

def led(b, p, n, t, l=.05, w=.022, slot='glow', frame='rubber'):
    """small lamp sunk in a dark bezel"""
    slab(b, p, n, t, (l + .016, w + .016, .012), frame)
    slab(b, p, n, t, (l, w, .008), slot, lift=.009)

def wing_n(s, t):
    e = .01
    du = wing_pt(min(1, s + e), t) - wing_pt(max(0, s - e), t)
    dv = wing_pt(s, min(1, t + e)) - wing_pt(s, max(0, t - e))
    n = du.cross(dv).normalized()
    return n if n.z > 0 else -n

def led_row(b, st, count, l, w, slot, off):
    for i in range(count):
        k = (i + .5) / count
        s, t = st(k)
        s2, t2 = st(k + .02)
        led(b, wing_pt(s, t, True, off), wing_n(s, t), wing_pt(s2, t2) - wing_pt(s, t), l, w, slot)

def body_n(u, y):
    e = .01
    n = (body_top(u + e, y) - body_top(u - e, y)).cross(body_top(u, y + e) - body_top(u, y - e)).normalized()
    return n if n.z > 0 else -n

def top_x(x, y, off=0.0):
    """point on the upper hull at (x, y)"""
    w = interp(W, y)
    u = math.asin(min(.97, (abs(x) / w) ** (1 / .85))) * 2 / pi
    p = body_top(math.copysign(u, x), y)
    return p + Vector((0, 0, off))

def patch(b, surf, quad, slot, off=.026, thick=.008, n=3, weld=False, hint=up_hint):
    """riveted (optionally welded) scrap plate laid over the armour"""
    panel(b, surf, quad, hint, slot, thick=thick, off=off, gap=0, ch=.006, res=.09)
    q = [Vector((a, c, 0)) for a, c in quad]
    cen = sum(q, Vector()) / 4
    def P(v, o):
        p = surf(v.x, v.y)
        return p + Vector((0, 0, o))
    for k in range(4):
        a, c = q[k].lerp(cen, .13), q[(k + 1) % 4].lerp(cen, .13)
        for i in range(n):
            rivet(b, P(a.lerp(c, i / n), off + thick), UP, .011, 'brass' if slot in ('metal_plate', 'rust') else 'steel')
    if weld:
        path = []
        for k in range(4):
            for i in range(5):
                p = P(q[k].lerp(q[(k + 1) % 4], i / 5), off + thick * .6)
                path.append(p + Vector((rng.uniform(-.006, .006), rng.uniform(-.006, .006), rng.uniform(-.002, .004))))
        b.tube(path, .007, 'steel', closed=True, thin=False)

def cone(b, p, d, r, h, slot='steel', collar='rust'):
    """spike"""
    p, d = Vector(p), Vector(d).normalized()
    b.rod(p - d * .02, p + d * .025, r * 1.35, collar, 8)
    b.rod(p + d * .02, p + d * h, r, slot, 8, r2=.002)

def hose(b, pts, r, slot='rubber', clamps=0):
    """smooth catmull-rom hose"""
    P = [Vector(p) for p in pts]
    out = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for j in range(4):
            t = j / 4
            out.append((p1 * 2 + (p2 - p0) * t + (p0 * 2 - p1 * 5 + p2 * 4 - p3) * t * t + (p1 * 3 - p0 - p2 * 3 + p3) * t ** 3) * .5)
    out.append(P[-1])
    b.tube(out, r, slot, sides=8, thin=False)
    for i in range(1, clamps + 1):
        k = int(i * (len(out) - 1) / (clamps + 1))
        d = (out[k + 1] - out[k - 1]).normalized()
        b.rod(out[k] - d * .012, out[k] + d * .012, r * 1.4, 'brass', 8)

def grate(b, p, n, t, l, w, bars=6):
    slab(b, p, n, t, (l, w, .008), 'rubber')
    m = mat_at(p, n, t)
    R = m.to_3x3()
    for i in range(bars):
        x = lerp(-l / 2, l / 2, (i + .5) / bars)
        slab(b, m @ Vector((x, 0, 0)), n, t, (l / bars * .42, w, .012), 'steel', lift=.008)
    for y in (-w / 2, w / 2):
        slab(b, m @ Vector((0, y, 0)), n, t, (l + .03, .022, .026), 'metal_plate')

GUN_X, GUN_Y = .41, -.20

def gun_muzzle(sg):
    z = top_x(GUN_X, GUN_Y).z + .135
    return Vector((sg * GUN_X, GUN_Y + .70, z))

def turret(b, sg):
    base = top_x(sg * GUN_X, GUN_Y, .012)
    m = gun_muzzle(sg)
    b.lathe([(.11, 0), (.10, .045), (.075, .06)], 'metal_plate', 24, mat=M(tuple(base)))
    b.lathe([(.108, .018), (.12, .028), (.108, .038)], 'brass', 24, mat=M(tuple(base)), closed=True)
    z = m.z
    b.rod((base.x, GUN_Y, base.z + .04), (base.x, GUN_Y, z - .03), .035, 'steel', 8)
    b.box((.115, .23, .085), (base.x, GUN_Y - .01, z), 'metal_painted' if sg > 0 else 'rust', bevel=0, taper=(.75, .85))
    b.box((.14, .03, .10), (base.x, GUN_Y + .11, z), 'metal_plate', bevel=0)
    b.rod((m.x, GUN_Y + .10, z), (m.x, m.y - .04, z), .022, 'steel', 8)
    b.rod((m.x, GUN_Y + .10, z), (m.x, GUN_Y + .32, z), .036, 'metal_plate', 8)
    for k in range(4):
        y = GUN_Y + .15 + k * .045
        b.rod((m.x, y, z), (m.x, y + .016, z), .044, 'rubber', 8)
    b.rod((m.x, m.y - .07, z), (m.x, m.y, z), .036, 'metal_plate', 8)
    b.lathe([(.014, 0), (.020, .006), (0, .007)], 'rubber', 10, mat=M(tuple(m), (-90, 0, 0)))
    b.box((.07, .11, .075), (base.x + sg * .095, GUN_Y - .06, z - .02), 'brass' if sg > 0 else 'metal_plate', bevel=0)
    hose(b, [(base.x + sg * .10, GUN_Y - .10, z + .01), (base.x + sg * .11, GUN_Y + .0, z + .085), (base.x + sg * .04, GUN_Y + .02, z + .045)], .016, 'brass')
    led(b, Vector((base.x, GUN_Y - .126, z + .005)), (0, -1, 0), (1, 0, 0), .045, .022, 'glow2')

def roll_cage(b):
    def cp(y, a, grow=.045):
        t = (y - CY0) / (CY1 - CY0)
        h = .075 + .15 * sin(pi * min(1, max(0, t * .86 + .07))) ** .9 * (1 - .3 * t)
        hw = canopy_halfw(y) + grow
        return Vector((hw * cos(a), y, body_top(0, y).z - .06 + (h + .02 + grow) * max(0, sin(a)) ** .72))
    for y, r in ((.20, .024), (.62, .020), (1.12, .018)):
        pts = [cp(y, pi * j / 10) for j in range(11)]
        pts = [top_x(pts[0].x + .035, y, .02)] + pts + [top_x(pts[-1].x - .035, y, .02)]
        b.tube(pts, r, 'rust' if y == .62 else 'steel', sides=8, thin=False)
        for p in (pts[0], pts[-1]):
            slab(b, p - Vector((0, 0, .012)), UP, (1, 0, 0), (.07, .07, .014), 'metal_plate')
        led(b, pts[6] + Vector((0, -r, .006)), (0, -1, .5), (1, 0, 0), .05, .016, 'glow' if y != .62 else 'glow2')
    for a in (pi * .27, pi * .73):
        b.tube([cp(y, a, .05) for y in (.20, .42, .62, .87, 1.12, 1.34)], .016, 'steel', sides=8, thin=False)
    b.tube([cp(.20, pi * .27), top_x(.30, -.04, .03)], .016, 'steel')
    b.tube([cp(.20, pi * .73), top_x(-.30, -.04, .03)], .016, 'steel')

def exhausts(b, sg):
    ys = (-.92, -1.10, -1.28)
    for i, y in enumerate(ys):
        a = top_x(sg * .34, y, .055)
        c = Vector((sg * .53, y - .14, top_x(.50, y).z + .095))
        hose(b, [a, a + Vector((sg * .03, -.02, .09)), c + Vector((-sg * .06, .03, .045)), c], .030, 'rust')
        b.rod(a - Vector((0, 0, .03)), a + Vector((0, 0, .025)), .045, 'metal_plate', 8)
    path = [Vector((sg * .53, -.98, top_x(.50, -1.0).z + .095)), Vector((sg * .535, -1.40, top_x(.50, -1.4).z + .10)),
            Vector((sg * .52, -1.66, .61)), Vector((sg * .50, -1.90, .66))]
    b.tube(path, [.038, .052, .058, .062], 'rust' if sg > 0 else 'steel', sides=10, thin=False)
    e, d = path[-1], (path[-1] - path[-2]).normalized()
    b.rod(e - d * .05, e + d * .04, .075, 'metal_plate', 10)
    b.rod(e + d * .035, e + d * .045, .052, 'rubber', 10)
    b.lathe([(.050, 0), (.066, .012), (.050, .024)], 'brass', 20, mat=mat_at(e + d * .03, d, (1, 0, 0)), closed=True)
    for k in (.3, .65):
        p = path[1].lerp(path[2], k)
        b.rod(p - Vector((0, .016, 0)), p + Vector((0, .016, 0)), .065, 'brass', 8)
    b.beam(top_x(sg * .47, -1.62, .02), (sg * .51, -1.68, .57), .035, 'metal_plate')

def aux_tank(b):
    x, z = -.215, top_x(-.215, -1.02).z + .125
    mat = M((x, -1.02, z), (-90, 0, 0))
    b.lathe([(0, -.34), (.08, -.325), (.115, -.29), (.118, -.27), (.11, -.255), (.11, .25), (.118, .265), (.115, .29), (.08, .325), (0, .34)], 'brass', 28, mat=mat, angle=35)
    for y in (-1.19, -.86):
        b.tube([(x + cos(a) * .122, y, z + sin(a) * .122) for a in [pi * (-.2 + 1.4 * j / 10) for j in range(11)]], .016, 'fabric', thin=False)
        slab(b, Vector((x, y, z + .132)), UP, (1, 0, 0), (.05, .045, .016), 'steel')
        for sg in (1, -1):
            b.beam((x + sg * .10, y, z - .07), top_x(x + sg * .13, y, .02), .03, 'metal_plate')
    b.lathe([(.035, .0), (.035, .035), (.045, .04), (.045, .06), (0, .065)], 'steel', 16, mat=M((x, -.86, z + .10)))
    hose(b, [(x, -.86, z + .16), (x + .07, -.80, z + .20), (x + .12, -.62, z + .02), (-.07, -.45, top_x(0, -.45).z + .03)], .018, 'rubber', 3)
    hose(b, [(x, -1.35, z), (x + .01, -1.46, z + .04), (x - .03, -1.55, z - .02), (-.27, -1.64, .57)], .024, 'rubber', 2)
    led(b, Vector((x, -1.362, z)), (0, -1, 0), (1, 0, 0), .045, .03, 'glow2', 'metal_plate')

def cargo(b):
    # right shoulder: tarp roll, jerrycan and vent grate
    z = top_x(.21, -.98).z + .09
    b.tube([(.215, -1.30, z - .01), (.22, -1.22, z + .012), (.205, -1.05, z), (.22, -.90, z + .014), (.215, -.80, z - .012)], [.05, .082, .074, .084, .05], 'fabric', sides=12, thin=False)
    for y in (-1.20, -.91):
        b.tube([(.215 + cos(a) * .09, y, z + sin(a) * .09) for a in [pi * (-.25 + 1.5 * j / 10) for j in range(11)]], .011, 'rubber', thin=False)
        slab(b, Vector((.215, y, z + .094)), UP, (1, 0, 0), (.04, .035, .012), 'brass')
    p = top_x(.22, -.52, .055)
    b.box((.12, .20, .10), tuple(p), 'rust', rot=(0, 7, -5), bevel=0, taper=(.85, .9))
    b.rod(p + Vector((-.03, .05, .05)), p + Vector((-.03, .05, .085)), .018, 'steel', 8)
    b.tube([p + Vector((0, -.07, .045)), p + Vector((0, -.05, .085)), p + Vector((0, .0, .085)), p + Vector((0, .02, .045))], .010, 'steel')
    grate(b, top_x(-.20, -.50, .026), body_n(-.3, -.50), (0, 1, 0), .24, .17, 6)
    grate(b, top_x(.17, -1.50, .022), body_n(.2, -1.50), (1, 0, 0), .16, .15, 5)

def looms(b):
    for k, (dx, r, slot) in enumerate(((0, .016, 'rubber'), (.032, .011, 'rubber'), (.058, .008, 'brass'))):
        hose(b, [top_x(-.13 - dx, .10, .035), top_x(-.085 - dx * .6, -.24, .05 + dx * .3), top_x(-.10 - dx, -.62, .045),
                 top_x(-.05 - dx * .4, -1.30, .055), Vector((-.05 - dx, -1.68, .57)), Vector((-.07 - dx, -1.79, .50))], r, slot, 0 if k else 4)
        hose(b, [top_x(.13 + dx, .06, .035), top_x(.29 + dx * .5, -.34, .05), top_x(.31 + dx * .4, -.66, .075), top_x(.24 + dx * .5, -.82, .09)], r, slot, 0 if k else 2)
    for sg in (1, -1):
        hose(b, [top_x(sg * .30, -.02, .03), top_x(sg * .50, .02, .09), top_x(sg * .46, .34, .045), top_x(sg * .30, .62, .025)], .016, 'rubber', 2)

def tail_lights(b):
    # light bar on a bracket above the nozzles, facing back
    z = .625
    b.box((.56, .055, .075), (0, -1.73, z), 'metal_plate', bevel=.012)
    for x in (-.21, .21):
        b.beam((x, -1.62, top_x(x, -1.62).z), (x, -1.72, z), .03, 'steel')
    for i, x in enumerate((-.225, -.165, -.105, .105, .165, .225)):
        led(b, Vector((x, -1.758, z)), (0, -1, 0), (1, 0, 0), .034, .034, 'glow2')
    for i, x in enumerate((-.045, 0, .045)):
        led(b, Vector((x, -1.758, z)), (0, -1, 0), (1, 0, 0), .024, .024, 'glow' if i != 1 else 'glow2')
    for x in (-.255, .255):
        b.bolts([(x, -1.73, z + .04)], .012)
    # square pilot rows along spine flanks and hull sides
    for sg in (1, -1):
        for i in range(7):
            y = -.05 - i * .085
            led(b, top_x(sg * .075, y, .036), UP, (0, 1, 0), .028, .028, 'glow2' if i % 3 == 0 else 'glow')
        for i in range(8):
            y = .45 + i * .13
            x = min(.50, interp(W, y) * .72)
            led(b, top_x(sg * x, y, .026), body_n(sg * .55, y), top_x(sg * min(.50, interp(W, y + .05) * .72), y + .05) - top_x(sg * x, y), .055, .018, 'glow')

def nose_gear(b):
    for sg in (1, -1):
        # headlight with grille
        p = top_x(sg * .205, 1.86, .062)
        d = Vector((sg * .06, 1, -.02)).normalized()
        m = mat_at(p, d, (1, 0, 0))
        b.lathe([(.03, -.16), (.068, -.06), (.082, .0), (.082, .045), (.066, .045), (.062, .02)], 'metal_painted' if sg > 0 else 'rust', 24, mat=m, closed=False)
        b.lathe([(.062, .018), (.045, .032), (0, .04)], 'glow', 20, mat=m)
        b.lathe([(.078, .038), (.095, .052), (.078, .066)], 'metal_plate', 20, mat=m, closed=True)
        for k in (-.032, 0, .032):
            h = sqrt(.08 ** 2 - k ** 2)
            b.tube([m @ Vector((k, -h, .056)), m @ Vector((k, 0, .072)), m @ Vector((k, h, .056))], .006, 'steel')
        b.beam(top_x(sg * .17, 1.80), p + Vector((0, -.07, -.045)), .05, 'metal_plate')
        # bull bar with spikes
        pts = [top_x(sg * .34, 1.55, .03), Vector((sg * .37, 1.86, .30)), Vector((sg * .27, 2.19, .27)), Vector((sg * .11, 2.47, .26)), Vector((0, 2.53, .26))]
        b.tube(pts, .025, 'rust', sides=8, thin=False)
        for q, t in ((pts[1], (sg * .9, .5, 0)), (pts[2], (sg * .75, .75, .05)), (pts[3], (sg * .45, 1, .05))):
            cone(b, q + Vector(t).normalized() * .012, t, .022, .12)
            b.beam(q, (q.x * .72, q.y - .06, q.z + .015), .028, 'metal_plate')

def hull_scrap(b):
    nose = lambda x, y: top_x(x, y)
    patch(b, nose, [(-.20, 1.42), (-.03, 1.36), (-.02, 1.76), (-.14, 1.82)], 'rust', .028, weld=True)
    patch(b, nose, [(.06, 1.62), (.17, 1.58), (.13, 1.98), (.05, 2.02)], 'steel', .026)
    patch(b, body_top, [(.55, .25), (.86, .20), (.84, .72), (.56, .80)], 'brass', .028, n=4)
    patch(b, body_top, [(-.90, -.05), (-.60, .05), (-.62, .52), (-.92, .44)], 'rust', .026, n=4, weld=True)
    patch(b, body_top, [(-.48, .82), (-.14, .86), (-.18, 1.22), (-.50, 1.14)], 'metal_plate', .03, weld=True)
    patch(b, body_top, [(.08, -.78), (.26, -.74), (.25, -.62), (.09, -.60)], 'brass', .028, n=2)
    patch(b, body_top, [(-.27, -.36), (-.08, -.32), (-.10, -.12), (-.26, -.15)], 'rust', .03, n=2)
    patch(b, body_top, [(-.52, -1.62), (-.34, -1.66), (-.33, -1.38), (-.50, -1.34)], 'rust', .068, n=2)
    # rivet seams
    for x in (-.075, .075):
        for i in range(16):
            rivet(b, top_x(x * 1.25, -1.6 + i * .1, .03), UP, .010)
    # static bent aerials
    for x, y, h, sg in ((-.34, -1.48, .34, -1), (.10, -1.36, .24, 1)):
        a = top_x(x, y, .03)
        c = a + Vector((sg * .02, -.09, h))
        b.lathe([(.028, -.02), (.022, .03), (.01, .05)], 'metal_plate', 10, mat=M(tuple(a)))
        b.tube([a, a + Vector((0, -.015, h * .5)), c], [.009, .006, .004], 'steel')
        for k in (.55, .75):
            p = a.lerp(c, k)
            b.tube([p - Vector((.045, 0, 0)), p + Vector((.045, 0, 0))], .005, 'brass')
        led(b, c, UP, (1, 0, 0), .014, .014, 'glow2')

def build_extras(b):
    hull_scrap(b)
    roll_cage(b)
    for sg in (1, -1):
        turret(b, sg)
        exhausts(b, sg)
    aux_tank(b)
    cargo(b)
    looms(b)
    tail_lights(b)
    nose_gear(b)

def wing_st(s, t):
    return wing_pt(s, t, True)

def wing_in_extras(b, right):
    if right:
        patch(b, wing_st, [(.10, .55), (.34, .52), (.36, .78), (.12, .84)], 'rust', .026, n=4, weld=True)
        patch(b, wing_st, [(.36, .12), (.50, .15), (.49, .34), (.37, .33)], 'steel', .032, n=2)
        grate(b, wing_pt(.40, .62, True, .026), wing_n(.40, .62), wing_pt(.5, .62) - wing_pt(.3, .62), .24, .18, 7)
    else:
        patch(b, wing_st, [(.22, .10), (.46, .14), (.43, .40), (.20, .36)], 'brass', .034, n=3)
        patch(b, wing_st, [(.04, .62), (.24, .66), (.22, .92), (.05, .90)], 'metal_plate', .028, n=3, weld=True)
    # tubular ribs clamped over the wing
    for s, slot in ((.19, 'steel'), (.47, 'rust')):
        pts = [wing_pt(s, t, True, .055) for t in (.03, .16, .34, .52, .70, .88, .985)]
        b.tube(pts, .019, slot, sides=8, thin=False)
        for k in (0, 2, 4, 6):
            p = pts[k]
            slab(b, p - Vector((0, 0, .045)), UP, (1, 0, 0), (.075, .05, .035), 'metal_plate')
            rivet(b, p + Vector((.028, 0, -.008)), UP, .010)
        for t in (.25, .61):
            led(b, wing_pt(s, t, True, .072), wing_n(s, t), wing_pt(s, t + .05) - wing_pt(s, t), .075, .014, 'glow')
    hose(b, [wing_pt(.02, .14, True, .05), wing_pt(.14, .23, True, .085), wing_pt(.28, .20, True, .05), wing_pt(.42, .30, True, .055), wing_pt(.54, .28, True, .065)], .017, 'rubber', 3)
    hose(b, [wing_pt(.02, .17, True, .045), wing_pt(.15, .28, True, .05), wing_pt(.29, .24, True, .045), wing_pt(.42, .34, True, .05), wing_pt(.54, .33, True, .06)], .009, 'brass')
    # leading edge spikes and trailing pilot row
    for s in (.14, .30, .45):
        a = wing_pt(s, .0, True)
        cone(b, a + Vector((0, -.01, .005)), (.45, 1, .08), .024, .16)
    led_row(b, lambda k: (lerp(.05, .50, k), .935), 9, .024, .024, 'glow2', .022)

def wing_out_extras(b, right):
    if right:
        patch(b, wing_st, [(.70, .34), (.84, .36), (.83, .60), (.71, .62)], 'rust', .022, n=3, weld=True)
    else:
        # repaired wing: big welded sheet of another colour, two cross straps
        patch(b, wing_st, [(.575, .13), (.775, .17), (.80, .64), (.585, .70)], 'brass', .028, n=5, weld=True)
        patch(b, wing_st, [(.77, .30), (.91, .34), (.90, .66), (.78, .60)], 'rust', .032, n=4, weld=True)
        for t in (.30, .50):
            patch(b, wing_st, [(.565, t), (.93, t + .05), (.93, t + .10), (.565, t + .06)], 'metal_plate', .042, thick=.006, n=4)
    pts = [wing_pt(.66, t, True, .05) for t in (.04, .25, .50, .75, .97)]
    b.tube(pts, .014, 'steel' if right else 'rust', sides=8, thin=False)
    for k in (0, 2, 4):
        slab(b, pts[k] - Vector((0, 0, .04)), UP, (1, 0, 0), (.06, .04, .03), 'metal_plate')
    # wing tip: guard, spikes, position light
    tipc = wing_pt(1.0, .5, True)
    a, c = wing_pt(.90, .0, True), Vector((1.985, tipc.y + .36, tipc.z))
    b.tube([a + Vector((0, -.02, .01)), a.lerp(c, .55) + Vector((.01, .10, .01)), c], .018, 'rust', sides=8)
    cone(b, c, (.05, 1, .05), .024, .17)
    cone(b, wing_pt(.90, .0, True) + Vector((0, .02, .01)), (.4, 1, .12), .020, .13)
    p = Vector((1.968, tipc.y + .02, tipc.z + .038))
    led(b, p, UP, (0, 1, 0), .10, .030, 'glow' if right else 'glow2')
    led(b, Vector((1.968, tipc.y - .16, tipc.z + .032)), (0, -.4, 1), (1, 0, 0), .028, .034, 'glow' if right else 'glow2')
    hose(b, [wing_pt(.57, .30, True, .06), wing_pt(.70, .24, True, .05), wing_pt(.82, .30, True, .045), wing_pt(.95, .46, True, .03)], .010, 'rubber', 2)

# ------------------------------------------------------------ assembly
def mirror_parts(parts):
    return [Part([Vector((-p.x, p.y, p.z)) for p in q.v], [tuple(reversed(f)) for f in q.f], list(q.s),
                 list(q.wear), list(q.sharp), q.tint) for q in parts]

def make(fn, seed):
    b = Lite(0, seed)
    fn(b)
    return b.parts

reset()
groups = {'body': make(build_body, 1), 'canopy': make(build_canopy, 2)}
for base, fn, seed in (('wing_in', build_wing_in, 3), ('wing_out', build_wing_out, 4), ('fin', build_fin, 5), ('nozzle', build_nozzle, 6)):
    r = make(fn, seed)
    l = mirror_parts(r)
    a, _, c = base.partition('_')
    groups[a + 'R' + (_ + c if c else '')] = r
    groups[a + 'L' + (_ + c if c else '')] = l

for n_ in SWAY:
    groups[n_] = make(SWAY[n_][0], 7 + len(groups))
allparts = [p for g in groups.values() for p in g]
lo, hi = bounds(allparts)
dz = -lo.z          # from the base hull only, so origins do not move when detail is added
groups['body'] += make(build_extras, 101)
for sg, S in ((1, 'R'), (-1, 'L')):
    for stem, fn, seed in (('in', wing_in_extras, 102), ('out', wing_out_extras, 104)):
        r = make(lambda b: fn(b, sg > 0), seed + (sg < 0))
        groups['wing%s_%s' % (S, stem)] += r if sg > 0 else mirror_parts(r)
allparts = [p for g in groups.values() for p in g]
for p in allparts:
    p.v = [q + Vector((0, 0, dz)) for q in p.v]
ao = bake_ao(allparts, 40, dist=.42, strength=1.15)

hy = (interp(LE, HS) + interp(TE, HS)) / 2
pivots = {'body': (0, 0, 0), 'canopy': (0, (CY0 + CY1) / 2, .6),
          'wingR_in': (.56, -.1, .33), 'wingR_out': (wx(HS), hy, interp(WZ, HS) + .01),
          'finR': (.56, -2.06, .455), 'nozzleR': (.26, -1.75, .36)}
for k in list(pivots):
    if 'R' in k:
        x, y, z = pivots[k]
        pivots[k.replace('R', 'L', 1)] = (-x, y, z)
for n_ in SWAY:
    pivots[n_] = sway_pivot(n_)
pivots = {k: Vector(v) + Vector((0, 0, dz)) for k, v in pivots.items()}

col = bpy.context.scene.collection
objs, k0 = {}, 0
aoi = {}
for name, parts in groups.items():
    aoi[name] = ao[k0:k0 + len(parts)]
    k0 += len(parts)
order = ['body', 'canopy', 'wingL_in', 'wingL_out', 'wingR_in', 'wingR_out', 'finL', 'finR', 'nozzleL', 'nozzleR'] + list(SWAY)
for name in order:
    if name in SWAY:
        parent = objs[SWAY[name][2]]
    else:
        parent = objs.get(name.replace('_out', '_in')) if name.endswith('_out') else None
    objs[name] = make_object(name, groups[name], aoi[name], pivots[name], parent=parent)

def empty(name, pos, parent=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = .1
    col.objects.link(e)
    p = Vector(pos) + Vector((0, 0, dz))
    if parent:
        e.parent = parent
        p -= Vector(parent['pivot'])
    e.location = p
    return e

tip = wing_pt(1.0, .5, True)
empties = []
for sg, S in ((1, 'R'), (-1, 'L')):
    empties.append(empty('fx_nozzle' + S, (sg * .26, -1.99, .36), objs['nozzle' + S]))
    empties.append(empty('fx_tip' + S, (sg * 1.985, tip.y - .28, tip.z), objs['wing%s_out' % S]))
for sg, S in ((1, 'R'), (-1, 'L')):
    empties.append(empty('fx_gun' + S, tuple(gun_muzzle(sg)), objs['body']))
empties.append(empty('fx_belly', (0, -.3, .0)))
empties.append(empty('fx_holo', (0, -.25, 1.3)))

problems = []
check_parts(allparts, problems, 'ship')
tris = sum(tri_count(o) for o in objs.values())
lo, hi = bounds([p for n_, g in groups.items() if not n_.startswith("sw_tail") for p in g])
size = hi - lo
for got, want, ax in ((size.x, 4.0, 'width'), (size.y, 5.0, 'length'), (size.z, 1.1, 'height')):
    if abs(got - want) > .1 * want:
        problems.append('%s %.2f, spec %.2f' % (ax, got, want))
if tris > 47000:
    problems.append('tris %d over 45k' % tris)
lo, hi = bounds(allparts)
slots = sorted({m.name for o in objs.values() for m in o.data.materials})
path = os.path.join(MODELS, 'ship.glb')
export_glb(path, list(objs.values()) + empties)
check_glb(path, problems)
gmin, gmax = [lo.x, lo.z, -hi.y], [hi.x, hi.z, -lo.y]
with open(os.path.join(META, 'ship.json'), 'w') as f:
    json.dump({'size': [round(gmax[i] - gmin[i], 3) for i in range(3)], 'min': [round(x, 3) for x in gmin],
               'max': [round(x, 3) for x in gmax], 'tris0': tris, 'tris1': 0, 'slots': slots}, f)
write_manifest()
print('SHIP tris', tris, {k: tri_count(v) for k, v in objs.items()}, 'size', [round(x, 2) for x in size])
print('PROBLEMS' if problems else 'CHECKS ok', problems, flush=True)

if 'norender' not in sys.argv:
    add_vcol_preview()
    setup_render(900, 24, 12)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'ship.blend'), compress=True)
    c = (0, 0, .4)
    want = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for nm, d in (('chase', (.12, -1, .55)), ('quarter', (.8, -.75, .65)), ('front', (-.7, 1, .4)), ('top', (0.001, -.05, 1)), ('belly', (.5, .4, -.8)), ('rear', (.05, -1, .75))):
        if want and nm not in want:
            continue
        render(os.path.join(PREV, 'ship_%s.png' % nm), c, 2.45 if nm == 'top' else 2.3, d, 70)
