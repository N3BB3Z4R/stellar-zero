"""Shared helpers for the Stellar Zero model recipes (Blender 5.2, background).
Blender space here: Z up, +Y forward, X right -> glTF Y up, -Z forward."""
import bpy, bmesh, math, random, json, os, struct, sys
from math import sin, cos, pi, radians, sqrt
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
MODELS = os.path.join(ROOT, 'arte', 'models')  # originales: luego, node tools/empaqueta.mjs
PREV = os.path.join(HERE, 'previews')
META = os.path.join(PREV, 'meta')
for d in (MODELS, PREV, META):
    os.makedirs(d, exist_ok=True)

# slot: (rgb, metallic, roughness, emission)
SLOTS = {
    'metal_plate': ((.10, .11, .13), .8, .45, 0), 'metal_painted': ((.50, .53, .56), .35, .35, 0),
    'rust': ((.28, .10, .04), .5, .75, 0), 'steel': ((.40, .42, .45), .9, .3, 0),
    'brass': ((.62, .40, .13), 1., .3, 0), 'concrete': ((.33, .32, .30), 0, .85, 0),
    'sandstone': ((.52, .34, .18), 0, .9, 0), 'rock': ((.22, .19, .17), 0, .9, 0),
    'basalt': ((.07, .07, .09), 0, .75, 0), 'ice': ((.45, .68, .82), 0, .12, 0),
    'snow': ((.80, .84, .90), 0, .7, 0), 'coral': ((.75, .18, .16), 0, .55, 0),
    'moss': ((.10, .25, .06), 0, .95, 0), 'asphalt': ((.04, .04, .045), 0, .9, 0),
    'glass': ((.03, .10, .14), .6, .05, 0), 'fabric': ((.45, .08, .06), 0, .9, 0),
    'rubber': ((.02, .02, .022), 0, .7, 0), 'glow': ((.10, .75, 1.0), 0, .4, 4.0),
    'glow2': ((1.0, .32, .05), 0, .4, 4.0),
}

def V(*a):
    return Vector(a if len(a) > 1 else a[0])

def M(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    from mathutils import Euler
    return (Matrix.Translation(Vector(loc)) @ Euler([radians(a) for a in rot], 'XYZ').to_matrix().to_4x4()
            @ Matrix.Diagonal((*scale, 1)))

def fbm(p, octaves=4, lac=2.1, gain=.5):
    s, a, f = 0.0, 1.0, 1.0
    for _ in range(octaves):
        s += a * noise.noise(p * f)
        a *= gain
        f *= lac
    return s

def smooth01(t):
    t = max(0., min(1., t))
    return t * t * (3 - 2 * t)

def lerp(a, b, t):
    return a + (b - a) * t

def interp(table, x):
    """piecewise smooth interpolation (catmull-rom) of [(x, value)] sorted by x"""
    if x <= table[0][0]:
        return table[0][1]
    if x >= table[-1][0]:
        return table[-1][1]
    for i in range(len(table) - 1):
        x0, x1 = table[i][0], table[i + 1][0]
        if x0 <= x <= x1:
            break
    p0 = table[max(i - 1, 0)]
    p3 = table[min(i + 2, len(table) - 1)]
    y0, y1 = table[i][1], table[i + 1][1]
    m0 = (y1 - p0[1]) / (x1 - p0[0]) * (x1 - x0)
    m1 = (p3[1] - y0) / (p3[0] - x0) * (x1 - x0)
    t = (x - x0) / (x1 - x0)
    t2, t3 = t * t, t * t * t
    return (2*t3 - 3*t2 + 1)*y0 + (t3 - 2*t2 + t)*m0 + (-2*t3 + 3*t2)*y1 + (t3 - t2)*m1


class Part:
    def __init__(self, verts, faces, slots, wear, sharp, tint):
        self.v, self.f, self.s, self.wear, self.sharp, self.tint = verts, faces, slots, wear, sharp, tint


class Builder:
    def __init__(self, lod=0, seed=1):
        self.lod = lod
        self.hi = lod == 0
        self.rng = random.Random(seed)
        self.parts = []
        self.tint_override = None

    def segs(self, n, lo=None):
        return n if self.hi else (lo or max(5, n // 2))

    # ---------------------------------------------------------- core
    def add(self, verts, faces, slot='metal_painted', mat=None, bevel=0.0, bseg=1, max_edge=None,
            angle=38, tint=None, recalc=True, bevel_angle=40, slot_fn=None, inset=0.0):
        bm = bmesh.new()
        vs = [bm.verts.new((mat @ Vector(p)) if mat else Vector(p)) for p in verts]
        for i, f in enumerate(faces):
            if len(set(f)) < 3:
                continue
            try:
                bm.faces.new([vs[k] for k in f])
            except ValueError:
                pass
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context='VERTS')
        if recalc:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            if all(len(e.link_faces) == 2 for e in bm.edges) and bm.calc_volume(signed=True) < 0:
                bmesh.ops.reverse_faces(bm, faces=bm.faces)
        if bevel > 0 and self.hi:
            bm.normal_update()
            es = [e for e in bm.edges if len(e.link_faces) == 2
                  and e.calc_face_angle(0) > radians(bevel_angle)]
            if es:
                bmesh.ops.bevel(bm, geom=es, offset=bevel, offset_type='OFFSET', segments=bseg,
                                profile=.5, affect='EDGES', clamp_overlap=True)
        if inset:  # un marco dentro de cada cara grande: el desgaste se queda en el canto y no come la chapa entera
            gr = [f for f in bm.faces if f.calc_area() > 14 * inset * inset and f.calc_area() / f.calc_perimeter() > inset * .8]
            if gr:
                bmesh.ops.inset_individual(bm, faces=gr, thickness=inset, use_even_offset=True)
        if max_edge:
            me_ = max_edge if self.hi else max_edge * 2.5
            for _ in range(7):
                long = [e for e in bm.edges if e.calc_length() > me_]
                if not long:
                    break
                bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
                bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY', ngon_method='BEAUTY')
        bm.normal_update()
        bm.verts.index_update()
        out_v = [v.co.copy() for v in bm.verts]
        out_f = [tuple(v.index for v in f.verts) for f in bm.faces]
        wear = [0.0] * len(out_v)
        sharp = []
        for e in bm.edges:
            if len(e.link_faces) != 2:
                continue
            a = e.calc_face_angle_signed(0)
            if abs(a) > radians(angle):
                sharp.append((e.verts[0].index, e.verts[1].index))
            if a > radians(12):
                w = min(1.0, a / radians(40))
                for v in e.verts:
                    wear[v.index] = max(wear[v.index], w)
        slots = [slot_fn(f.calc_center_median(), f.normal) if slot_fn else slot for f in bm.faces]
        bm.free()
        if tint is None:
            tint = self.tint_override if self.tint_override is not None else self.rng.random()
        self.parts.append(Part(out_v, out_f, slots, wear, sharp, tint))
        return self.parts[-1]

    # ---------------------------------------------------------- primitives
    def box(self, size, loc=(0, 0, 0), slot='metal_painted', rot=(0, 0, 0), bevel=None, taper=(1, 1),
            shift=(0, 0), **kw):
        sx, sy, sz = (s / 2 for s in size)
        tx, ty = taper
        ox, oy = shift
        v = [(-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz),
             (-sx*tx+ox, -sy*ty+oy, sz), (sx*tx+ox, -sy*ty+oy, sz), (sx*tx+ox, sy*ty+oy, sz), (-sx*tx+ox, sy*ty+oy, sz)]
        f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        if bevel is None:
            bevel = min(size) * .12
        return self.add(v, f, slot, mat=M(loc, rot), bevel=bevel, **kw)

    def beam(self, p0, p1, w, slot='metal_plate', h=None, bevel=None, **kw):
        """rectangular bar between two points"""
        p0, p1 = Vector(p0), Vector(p1)
        d = p1 - p0
        L = d.length
        q = d.to_track_quat('Z', 'Y')
        h = h or w
        sx, sy = w / 2, h / 2
        v = [(-sx, -sy, 0), (sx, -sy, 0), (sx, sy, 0), (-sx, sy, 0), (-sx, -sy, L), (sx, -sy, L), (sx, sy, L), (-sx, sy, L)]
        f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        return self.add(v, f, slot, mat=Matrix.Translation(p0) @ q.to_matrix().to_4x4(),
                        bevel=min(w, h) * .15 if bevel is None else bevel, **kw)

    def prism(self, poly, depth, slot='metal_painted', mat=None, bevel=0.0, **kw):
        """poly: [(x,z)] in the XZ plane, extruded along Y, centred"""
        n = len(poly)
        d = depth / 2
        v = [(x, -d, z) for x, z in poly] + [(x, d, z) for x, z in poly]
        f = [tuple(range(n)), tuple(range(2*n-1, n-1, -1))]
        for i in range(n):
            j = (i + 1) % n
            f.append((i, i + n, j + n, j))
        return self.add(v, f, slot, mat=mat, bevel=bevel, **kw)

    def loft(self, rings, slot='metal_painted', cap=True, loop=False, **kw):
        n = len(rings[0])
        v = [p for r in rings for p in r]
        f = []
        m = len(rings)
        for i in range(m if loop else m - 1):
            a, b = i * n, ((i + 1) % m) * n
            for j in range(n):
                k = (j + 1) % n
                f.append((a + j, a + k, b + k, b + j))
        if cap and not loop:
            f.append(tuple(range(n - 1, -1, -1)))
            f.append(tuple(range((m - 1) * n, m * n)))
        return self.add(v, f, slot, **kw)

    def lathe(self, profile, slot='metal_painted', segs=24, mat=None, closed=False, phase=0.0, **kw):
        """profile [(r,z)] revolved about Z. r=0 ends are poles; closed=True joins last to first (ring)"""
        segs = self.segs(segs)
        v, f, idx = [], [], []
        for r, z in profile:
            if r < 1e-6:
                idx.append([len(v)] * segs)
                v.append((0, 0, z))
            else:
                idx.append(list(range(len(v), len(v) + segs)))
                v += [(r * cos(2*pi*j/segs + phase), r * sin(2*pi*j/segs + phase), z) for j in range(segs)]
        m = len(profile)
        for i in range(m if closed else m - 1):
            a, b = idx[i], idx[(i + 1) % m]
            for j in range(segs):
                k = (j + 1) % segs
                q = []
                for x in (a[j], a[k], b[k], b[j]):
                    if x not in q:
                        q.append(x)
                if len(q) > 2:
                    f.append(tuple(q))
        if not closed:
            if profile[0][0] > 1e-6:
                f.append(tuple(idx[0][::-1]))
            if profile[-1][0] > 1e-6:
                f.append(tuple(idx[-1]))
        return self.add(v, f, slot, mat=mat, **kw)

    def cyl(self, r, h, loc=(0, 0, 0), slot='metal_plate', rot=(0, 0, 0), segs=16, r2=None, bevel=None, **kw):
        r2 = r if r2 is None else r2
        if bevel is None:
            bevel = min(r, h) * .08
        return self.lathe([(r, -h/2), (r2, h/2)], slot, segs, mat=M(loc, rot), bevel=bevel, **kw)

    def rod(self, p0, p1, r, slot='metal_plate', segs=8, r2=None, **kw):
        return self.tube([p0, p1], [r, r if r2 is None else r2], slot, sides=segs, **kw)

    def tube(self, pts, radius, slot='metal_plate', sides=8, closed=False, cap=True, **kw):
        sides = self.segs(sides, max(4, sides // 2))
        pts = [Vector(p) for p in pts]
        n = len(pts)
        rad = radius if isinstance(radius, (list, tuple)) else [radius] * n
        tans = []
        for i in range(n):
            a = pts[(i - 1) % n] if (closed or i > 0) else pts[i]
            b = pts[(i + 1) % n] if (closed or i < n - 1) else pts[i]
            tans.append((b - a).normalized())
        ref = Vector((0, 0, 1)) if abs(tans[0].z) < .9 else Vector((1, 0, 0))
        nrm = (ref - tans[0] * ref.dot(tans[0])).normalized()
        rings = []
        for i in range(n):
            if i:
                q = tans[i - 1].rotation_difference(tans[i])
                nrm = q @ nrm
            bi = tans[i].cross(nrm).normalized()
            rings.append([pts[i] + (nrm * cos(2*pi*j/sides) + bi * sin(2*pi*j/sides)) * rad[i] for j in range(sides)])
        return self.loft(rings, slot, cap=cap, loop=closed, **kw)

    def arc(self, center, radius, a0, a1, n, axis='Y'):
        """points on an arc in the XZ (axis Y), XY (axis Z) or YZ (axis X) plane; degrees"""
        c = Vector(center)
        out = []
        for i in range(n + 1):
            a = radians(a0 + (a1 - a0) * i / n)
            u, w = cos(a) * radius, sin(a) * radius
            out.append(c + Vector({'Y': (u, 0, w), 'Z': (u, w, 0), 'X': (0, u, w)}[axis]))
        return out

    def sweep(self, path, section, slot='metal_painted', up=(0, 1, 0), closed=False, scale=None, **kw):
        """section [(a,b)] swept along path: a along `up`, b along tangent x up"""
        up = Vector(up).normalized()
        pts = [Vector(p) for p in path]
        n = len(pts)
        rings = []
        for i in range(n):
            a = pts[(i - 1) % n] if (closed or i > 0) else pts[i]
            b = pts[(i + 1) % n] if (closed or i < n - 1) else pts[i]
            t = (b - a).normalized()
            side = t.cross(up).normalized()
            s = scale(i / max(1, n - 1)) if scale else 1.0
            rings.append([pts[i] + up * (u * s) + side * (w * s) for u, w in section])
        return self.loft(rings, slot, loop=closed, **kw)

    def truss(self, p0, p1, w, slot='metal_plate', chord=None, bays=None, up=(0, 0, 1), braces=True):
        """square lattice girder"""
        p0, p1 = Vector(p0), Vector(p1)
        d = p1 - p0
        L = d.length
        t = d.normalized()
        up = Vector(up)
        if abs(t.dot(up.normalized())) > .95:
            up = Vector((0, 1, 0))
        a = t.cross(up).normalized()
        b = a.cross(t).normalized()
        chord = chord or w * .12
        bays = bays or max(1, round(L / w))
        cs = [a*w/2 + b*w/2, -a*w/2 + b*w/2, -a*w/2 - b*w/2, a*w/2 - b*w/2]
        for c in cs:
            self.beam(p0 + c, p1 + c, chord, slot, bevel=chord * .2 if self.hi else 0)
        if not braces:
            return
        for i in range(bays + 1):
            q = p0 + d * (i / bays)
            for k in range(4):
                if self.hi:
                    self.beam(q + cs[k], q + cs[(k+1) % 4], chord * .6, slot, bevel=0)
                if i < bays:
                    q2 = p0 + d * ((i + 1) / bays)
                    c0, c1 = (cs[k], cs[(k+1) % 4]) if i % 2 == 0 else (cs[(k+1) % 4], cs[k])
                    if self.hi or k % 2 == 0:
                        self.beam(q + c0, q2 + c1, chord * .55, slot, bevel=0)

    def bolts(self, centers, r, axis=(0, 0, 1), slot='steel'):
        if not self.hi:
            return
        q = Vector(axis).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        for c in centers:
            mat = Matrix.Translation(Vector(c)) @ q
            self.lathe([(r, -r*.3), (r, r*.45), (r*.65, r*.75)], slot, 6, mat=mat)

    def greebles(self, origin, u, v, n, size, slots=('metal_plate', 'steel', 'brass'), height=None):
        """random small boxes and cylinders on the rectangle origin + a*u + b*v (normal = u x v)"""
        if not self.hi:
            return
        o, u, v = Vector(origin), Vector(u), Vector(v)
        nz = u.cross(v).normalized()
        xa = u.normalized()
        ya = nz.cross(xa)
        R = Matrix((xa, ya, nz)).transposed().to_4x4()
        r = self.rng
        for _ in range(n):
            p = o + u * r.random() + v * r.random()
            h = (height or size) * r.uniform(.25, .7)
            mat = Matrix.Translation(p) @ R
            s = r.choice(slots)
            if r.random() < .7:
                sx, sy = size * r.uniform(.5, 1.8), size * r.uniform(.3, 1.0)
                pts = [(-sx/2, -sy/2), (sx/2, -sy/2), (sx/2, sy/2), (-sx/2, sy/2)]
                vs = [(x, y, -h*.3) for x, y in pts] + [(x*.85, y*.85, h) for x, y in pts]
                self.add(vs, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], s, mat=mat)
            else:
                rr = size * r.uniform(.2, .5)
                self.lathe([(rr, -h*.3), (rr, h), (rr*.6, h*1.15)], s, 8, mat=mat)

    # ---------------------------------------------------------- rocks
    def ico(self, sub):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
        v = [p.co.copy() for p in bm.verts]
        f = [tuple(x.index for x in fc.verts) for fc in bm.faces]
        bm.free()
        return v, f

    def rock(self, size, loc=(0, 0, 0), slot='rock', sub=5, facets=14, noise_amp=.12, strata=0.0,
             strata_h=None, seed=None, rot=(0, 0, 0), angle=32, craters=0, flat_top=None, slot_fn=None):
        """faceted rock: icosphere clipped by random planes, then noise, strata and craters"""
        if not self.hi:
            sub = max(1, sub - 1)
        r = random.Random(self.rng.random() if seed is None else seed)
        off = Vector((r.uniform(-50, 50), r.uniform(-50, 50), r.uniform(-50, 50)))
        planes = []
        for _ in range(facets):
            n = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized()
            planes.append((n, r.uniform(.68, .95)))
        cr = [(Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(), r.uniform(.18, .48)) for _ in range(craters)]
        v, f = self.ico(sub)
        sx, sy, sz = (s / 2 for s in size)
        out = []
        for p in v:
            d = p.copy()
            q = p * (1 + .18 * noise.noise(p * 1.4 + off))
            for n, k in planes:
                e = q.dot(n) - k
                if e > 0:
                    q -= n * e * .93
            q += d * noise_amp * fbm(d * 2.2 + off, 5 if self.hi else 3)
            for c, rad in cr:
                t = (d - c).length / rad
                if t < 1.35:
                    bowl = -(1 - min(t, 1) ** 2) * .45 * rad
                    rim = .12 * rad * math.exp(-((t - 1) / .16) ** 2)
                    q += d * (bowl + rim)
            w = Vector((q.x * sx, q.y * sy, q.z * sz))
            if strata:
                h = strata_h or size[2] / 7
                t = w.z / h + .35 * noise.noise(d * 1.7 + off)
                lay = math.floor(t)
                fr = t - lay
                k = noise.noise(Vector((lay * 7.31, off.x, 0))) - .9 * max(0, 1 - fr * 6)
                w.x *= 1 + strata * k
                w.y *= 1 + strata * k
            if flat_top is not None and w.z > flat_top:
                w.z = flat_top + (w.z - flat_top) * .08
            out.append(w)
        return self.add(out, f, slot, mat=M(loc, rot), angle=angle, slot_fn=slot_fn)

    def stone_block(self, size, loc, slot='sandstone', rot=(0, 0, 0), res=None, amp=None, bevel=None,
                    chip=0.0, seed=None, angle=40):
        """weathered carved block: subdivided box with rounded noisy surface"""
        r = random.Random(self.rng.random() if seed is None else seed)
        off = Vector((r.uniform(-50, 50), r.uniform(-50, 50), r.uniform(-50, 50)))
        sx, sy, sz = size
        res = res or max(size) / 12
        if not self.hi:
            res *= 2.6
        bev = min(size) * .06 if bevel is None else bevel
        amp = min(size) * .03 if amp is None else amp
        nx, ny, nz = (max(2, round(s / res)) for s in size)
        def axis(s, n):
            a = [-s/2 + s * i / n for i in range(n + 1)]
            return [a[0], a[0] + bev] + a[1:-1] + [a[-1] - bev, a[-1]] if (self.hi and s > 3 * bev) else a
        ax, ay, az = axis(sx, nx), axis(sy, ny), axis(sz, nz)
        verts, faces, ids = [], [], {}
        def vid(p):
            k = (round(p[0], 5), round(p[1], 5), round(p[2], 5))
            if k not in ids:
                ids[k] = len(verts)
                verts.append(Vector(p))
            return ids[k]
        for u, w, c, make in ((ax, ay, az, lambda a, b, c: (a, b, c)), (ay, az, ax, lambda a, b, c: (c, a, b)),
                              (az, ax, ay, lambda a, b, c: (b, c, a))):
            for side in (c[0], c[-1]):
                for i in range(len(u) - 1):
                    for j in range(len(w) - 1):
                        faces.append((vid(make(u[i], w[j], side)), vid(make(u[i+1], w[j], side)),
                                      vid(make(u[i+1], w[j+1], side)), vid(make(u[i], w[j+1], side))))
        out = []
        for p in verts:
            inner = Vector((max(-sx/2 + bev, min(sx/2 - bev, p.x)), max(-sy/2 + bev, min(sy/2 - bev, p.y)),
                            max(-sz/2 + bev, min(sz/2 - bev, p.z))))
            d = p - inner
            q = inner + (d.normalized() * bev if d.length > 1e-6 else d)
            nrm = d.normalized() if d.length > 1e-6 else Vector()
            s = 3.0 / max(size)
            k = fbm(q * s * 2 + off, 4)
            chipn = max(0.0, noise.noise(q * s * 1.6 - off) - .15) * chip
            edge = sum(1 for a, h in zip(q, (sx/2, sy/2, sz/2)) if abs(a) > h - bev * 1.5) >= 2
            q = q + nrm * (k * amp - (chipn if edge else chipn * .25))
            out.append(q)
        return self.add(out, faces, slot, mat=M(loc, rot), angle=angle)


# -------------------------------------------------------------- mesh assembly
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def material(slot):
    m = bpy.data.materials.get(slot)
    if m:
        return m
    rgb, met, rough, emit = SLOTS[slot]
    m = bpy.data.materials.new(slot)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Metallic'].default_value = met
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1)
        b.inputs['Emission Strength'].default_value = emit
    return m

def fit_parts(parts, size, origin='base'):
    """scale the parts so the bbox is exactly `size` (glTF x,y,z; None = keep) and recentre"""
    lo, hi = bounds(parts)
    d = hi - lo
    tgt = (size[0], size[2], size[1])
    s = [(t / d[i]) if t else 1.0 for i, t in enumerate(tgt)]
    c = (lo + hi) / 2
    off = Vector((c.x, c.y, {'base': lo.z, 'centre': c.z, 'top': hi.z}[origin]))
    for p in parts:
        p.v = [Vector(((q.x - off.x) * s[0], (q.y - off.y) * s[1], (q.z - off.z) * s[2])) for q in p.v]

def bounds(parts):
    lo = Vector((1e9,) * 3)
    hi = Vector((-1e9,) * 3)
    for p in parts:
        for q in p.v:
            for i in range(3):
                if q[i] < lo[i]:
                    lo[i] = q[i]
                if q[i] > hi[i]:
                    hi[i] = q[i]
    return lo, hi

def hemi_dirs(n):
    out = []
    ga = pi * (3 - sqrt(5))
    for i in range(n):
        r = sqrt((i + .5) / n)
        a = i * ga
        out.append((r * cos(a), r * sin(a), sqrt(max(0, 1 - r * r))))
    return out

def bake_ao(parts, rays=32, dist=None, strength=1.0, extra=None):
    """per-vertex ray-cast AO over all parts together. returns list per part"""
    verts, faces = [], []
    for p in list(parts) + list(extra or []):
        base = len(verts)
        verts += p.v
        faces += [tuple(base + i for i in f) for f in p.f]
    tree = BVHTree.FromPolygons(verts, faces)
    lo, hi = bounds(parts)
    dim = max(hi - lo)
    dist = dist or dim * .18
    eps = max(dim * .0008, .002)
    dirs = [Vector(d) for d in hemi_dirs(rays)]
    rng = random.Random(5)
    out = []
    for p in parts:
        nrm = [Vector() for _ in p.v]
        for f in p.f:
            a, b, c = (p.v[i] for i in f)
            n = (b - a).cross(c - a)
            for i in f:
                nrm[i] += n
        ao = []
        for i, q in enumerate(p.v):
            n = nrm[i].normalized() if nrm[i].length > 1e-12 else Vector((0, 0, 1))
            rot = n.to_track_quat('Z', 'Y') @ Matrix.Rotation(rng.random() * 6.283, 3, 'Z').to_quaternion()
            o = q + n * eps
            occ = 0.0
            for d in dirs:
                hit = tree.ray_cast(o, rot @ d, dist)
                if hit[0] is not None:
                    occ += 1 - .6 * hit[3] / dist
            ao.append(max(.08, min(1.0, 1 - strength * occ / rays)))
        out.append(ao)
    return out

def make_object(name, parts, ao, pivot=(0, 0, 0), parent=None, col=None):
    pivot = Vector(pivot)
    verts, faces, fslot, colors, sharp = [], [], [], [], set()
    for p, a in zip(parts, ao):
        base = len(verts)
        verts += [q - pivot for q in p.v]
        faces += [tuple(base + i for i in f) for f in p.f]
        fslot += p.s
        colors += [(a[i], p.wear[i], p.tint, 1.0) for i in range(len(p.v))]
        sharp |= {frozenset((base + i, base + j)) for i, j in p.sharp}
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    used = sorted(set(fslot))
    for s in used:
        me.materials.append(material(s))
    me.polygons.foreach_set('material_index', [used.index(s) for s in fslot])
    me.shade_smooth()
    attr = me.attributes.new('sharp_edge', 'BOOLEAN', 'EDGE') if 'sharp_edge' not in me.attributes else me.attributes['sharp_edge']
    attr.data.foreach_set('value', [frozenset(e.vertices) in sharp for e in me.edges])
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', [c for rgba in colors for c in rgba])
    me.color_attributes.active_color_index = 0
    me.color_attributes.render_color_index = 0
    me.update()
    ob = bpy.data.objects.new(name, me)
    (col or bpy.context.scene.collection).objects.link(ob)
    mod = ob.modifiers.new('wn', 'WEIGHTED_NORMAL')
    mod.keep_sharp = True
    mod.weight = 50
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=mod.name)
    if parent:
        ob.parent = parent
        ob.location = pivot - Vector(parent["pivot"])
    else:
        ob.location = pivot
    ob['pivot'] = list(pivot)
    return ob

def tri_count(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)

def decimate_to(ob, target):
    n = tri_count(ob)
    if n <= target:
        return
    mod = ob.modifiers.new('d', 'DECIMATE')
    mod.ratio = target / n
    mod.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=mod.name)

# El exportador glTF de Blender 5.2 apunta mal el segundo material de cada malla (guarda «ColCol» donde va COLOR_0) y le borra el color de
# vértice: sombra de contacto, desgaste y tono quedaban a 1 en casi todas las piezas. Se arregla en memoria, sin tocar Blender.
class _Usa(dict):
    def get(self, k, d=None):
        v = super().get(k, d)
        return 'COLOR_0' if v is not None and not str(v).startswith('COLOR_') else v

def _arregla_exportador():
    from io_scene_gltf2.blender.exp import primitive_extract as pe
    C = pe.PrimitiveCreator
    if getattr(C, '_sz', False):
        return
    ini = C.__init__
    def __init__(self, *a, **k):
        ini(self, *a, **k)
        self.material_idxs_using_vc = _Usa()
    C.__init__ = __init__
    C._sz = True

def export_glb(path, objs):
    _arregla_exportador()
    for o in bpy.data.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    for o in objs:
        if 'pivot' in o:
            del o['pivot']
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=False, export_normals=True, export_texcoords=False,
                              export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True,
                              export_draco_mesh_compression_enable=False, export_extras=False,
                              export_animations=False)

def read_glb(path):
    with open(path, 'rb') as f:
        data = f.read()
    n = struct.unpack_from('<I', data, 12)[0]
    return json.loads(data[20:20 + n])

def check_glb(path, problems):
    g = read_glb(path)
    for m in g.get('meshes', []):
        for pr in m['primitives']:
            a = pr['attributes']
            if 'COLOR_0' not in a or 'NORMAL' not in a:
                problems.append('%s: missing COLOR_0/NORMAL %s' % (m['name'], list(a)))
                return
    for m in g.get('materials', []):
        if m['name'] not in SLOTS:
            problems.append('bad slot ' + m['name'])
    if g.get('images'):
        problems.append('has images')

def check_parts(parts, problems, label):
    bad, info = 0, []
    for p in parts:
        if any(not math.isfinite(c) for q in p.v for c in q):
            problems.append(label + ': NaN')
        vol = 0.0
        c = sum(p.v, Vector()) / max(1, len(p.v))
        for f in p.f:
            a, b, d = (p.v[i] - c for i in f)
            vol += a.dot(b.cross(d))
        if vol < -1e-6:
            bad += 1
            info.append((p.s[0], round(vol, 4), len(p.f), tuple(round(x, 1) for x in c)))
    if bad:
        problems.append('%s: %d parts with inward normals %s' % (label, bad, info))

# -------------------------------------------------------------- piece pipeline
def build_piece(name, fn, size, origin='base', budget=12000, fit=False, seed=None, rays=32, ao_dist=None):
    seed = seed or (sum((i + 1) * ord(c) for i, c in enumerate(name)) % 100000)
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    problems, objs, tris = [], [], []
    bbox = None
    for lod in (0, 1):
        b = Builder(lod, seed)
        fn(b)
        if fit:
            fit_parts(b.parts, size, origin)
        check_parts(b.parts, problems, '%s_lod%d' % (name, lod))
        ao = bake_ao(b.parts, rays if lod == 0 else 20, ao_dist)
        ob = make_object('%s_lod%d' % (name, lod), b.parts, ao, col=col)
        if lod == 1:
            decimate_to(ob, int(tris[0] * .25))
        elif tri_count(ob) > budget:
            if tri_count(ob) > budget * 1.35:
                problems.append("%s: %d tris before decimation" % (name, tri_count(ob)))
            decimate_to(ob, int(budget * .98))
        tris.append(tri_count(ob))
        objs.append(ob)
    pts = [v.co for v in objs[0].data.vertices]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    gmin = [lo.x, lo.z, -hi.y]
    gmax = [hi.x, hi.z, -lo.y]
    gsize = [gmax[i] - gmin[i] for i in range(3)]
    for i, s in enumerate(size):
        if s and abs(gsize[i] - s) > .1 * s:
            problems.append('%s: size axis %s = %.2f, spec %.2f' % (name, 'xyz'[i], gsize[i], s))
    if tris[0] > budget:
        problems.append('%s: %d tris over budget %d' % (name, tris[0], budget))
    path = os.path.join(MODELS, name + '.glb')
    export_glb(path, objs)
    check_glb(path, problems)
    slots = sorted({m.name for m in objs[0].data.materials})
    meta = {'size': [round(x, 3) for x in gsize], 'min': [round(x, 3) for x in gmin],
            'max': [round(x, 3) for x in gmax], 'tris0': tris[0], 'tris1': tris[1], 'slots': slots}
    with open(os.path.join(META, name + '.json'), 'w') as f:
        json.dump(meta, f)
    print('PIECE', name, tris, meta['size'], 'PROBLEMS' if problems else 'ok', problems, flush=True)
    objs[1].hide_render = True
    objs[1].hide_viewport = True
    return objs[0]

def write_manifest():
    man = {}
    for fn in sorted(os.listdir(META)):
        if fn.endswith('.json'):
            with open(os.path.join(META, fn)) as f:
                man[fn[:-5]] = json.load(f)
    tmp = os.path.join(ROOT, 'public', 'models', 'manifest.json.%d' % os.getpid())
    with open(tmp, 'w') as f:
        f.write('{\n' + ',\n'.join(' %s: %s' % (json.dumps(k), json.dumps(v)) for k, v in man.items()) + '\n}\n')
    os.replace(tmp, os.path.join(ROOT, 'public', 'models', 'manifest.json'))

# -------------------------------------------------------------- previews
def setup_render(res, samples=16, threads=10):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = threads
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.view_settings.view_transform = 'AgX'
    w = sc.world or bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (.20, .27, .40, 1)
    bg.inputs['Strength'].default_value = 1.0
    if 'sun' not in bpy.data.objects:
        for nm, rot, e, colr in (('sun', (42, 18, 35), 3.6, (1, .92, .82)), ('fill', (65, 0, -120), 1.2, (.6, .75, 1))):
            l = bpy.data.lights.new(nm, 'SUN')
            l.energy = e
            l.color = colr
            o = bpy.data.objects.new(nm, l)
            o.rotation_euler = [radians(a) for a in rot]
            sc.collection.objects.link(o)
        cam = bpy.data.cameras.new('cam')
        co = bpy.data.objects.new('cam', cam)
        sc.collection.objects.link(co)
        sc.camera = co

def add_vcol_preview():
    """multiply base colour by AO and lighten worn edges (preview only, after export)"""
    for m in bpy.data.materials:
        if m.name not in SLOTS or m.get('vc'):
            continue
        nt = m.node_tree
        b = nt.nodes['Principled BSDF']
        rgb, met, rough, emit = SLOTS[m.name]
        if emit:
            continue
        at = nt.nodes.new('ShaderNodeAttribute')
        at.attribute_name = 'Col'
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(at.outputs['Color'], sep.inputs['Color'])
        def math_(op, a, bb):
            n = nt.nodes.new('ShaderNodeMath')
            n.operation = op
            for i, x in enumerate((a, bb)):
                if isinstance(x, float):
                    n.inputs[i].default_value = x
                else:
                    nt.links.new(x, n.inputs[i])
            return n.outputs[0]
        k = math_('ADD', .25, math_('MULTIPLY', sep.outputs['Red'], .75))
        k = math_('MULTIPLY', k, math_('ADD', .85, math_('MULTIPLY', sep.outputs['Blue'], .3)))
        k = math_('MULTIPLY', k, math_('ADD', 1.0, math_('MULTIPLY', sep.outputs['Green'], .35)))
        vm = nt.nodes.new('ShaderNodeVectorMath')
        vm.operation = 'SCALE'
        vm.inputs[0].default_value = rgb
        nt.links.new(k, vm.inputs['Scale'])
        nt.links.new(vm.outputs[0], b.inputs['Base Color'])
        m['vc'] = 1

def render(path, center, radius, direction, lens=65):
    sc = bpy.context.scene
    cam = sc.camera
    cam.data.lens = lens
    d = Vector(direction).normalized()
    fov = 2 * math.atan(18 / lens)
    dist = radius / math.sin(fov / 2) * .98
    cam.location = Vector(center) + d * dist
    cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    cam.data.clip_end = dist * 4 + 100
    cam.data.clip_start = max(.05, dist / 200)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)

def sheet(paths, out, cols=3):
    import numpy as np
    imgs = []
    for p in paths:
        im = bpy.data.images.load(p)
        w, h = im.size
        a = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(a)
        imgs.append(a.reshape(h, w, 4))
        bpy.data.images.remove(im)
    h, w = imgs[0].shape[:2]
    rows = (len(imgs) + cols - 1) // cols
    canvas = np.zeros((rows * h, cols * w, 4), dtype=np.float32)
    canvas[..., 3] = 1
    for i, a in enumerate(imgs):
        r, c = i // cols, i % cols
        y = (rows - 1 - r) * h
        canvas[y:y + h, c * w:(c + 1) * w] = a
    im = bpy.data.images.new('sheet', cols * w, rows * h, alpha=True)
    im.pixels.foreach_set(canvas.ravel())
    im.filepath_raw = out
    im.file_format = 'PNG'
    im.save()

def run_group(tag, pieces, res=384, threads=10, views=None):
    """pieces: {name: dict(fn=..., size=..., ...)}. CLI after '--': piece names to limit, 'norender'"""
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    norender = 'norender' in args
    names = [a for a in args if a in pieces] or list(pieces)
    reset()
    objs = {}
    for n in names:
        kw = dict(pieces[n])
        view = kw.pop('view', None)
        objs[n] = (build_piece(n, **kw), view)
    write_manifest()
    if norender:
        return objs
    add_vcol_preview()
    setup_render(res, 12, threads)
    for o in bpy.context.scene.collection.all_objects:
        if o.type == 'MESH':
            o.hide_render = True
    paths = []
    for n, (o, view) in objs.items():
        o.hide_render = False
        pts = [v.co for v in o.data.vertices]
        lo = Vector([min(p[i] for p in pts) for i in range(3)])
        hi = Vector([max(p[i] for p in pts) for i in range(3)])
        p = os.path.join(PREV, 'piece_%s.png' % n)
        render(p, (lo + hi) / 2, (hi - lo).length / 2 * .95, view or (.75, -1, .45))
        paths.append(p)
        o.hide_render = True
    for i in range(0, len(paths), 9):
        sheet(paths[i:i + 9], os.path.join(PREV, 'sheet_%s_%d.png' % (tag, i // 9)))
    return objs
