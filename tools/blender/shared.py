"""Shared pieces. Run: blender --background --factory-startup --python shared.py [-- names|norender]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

def ring(b, c, R, r, slot, axis='Z', segs=48, sides=10, **kw):
    b.tube(b.arc(c, R, 0, 360, b.segs(segs, 20), axis)[:-1], r, slot, sides=sides, closed=True, **kw)

def lamp(b, p, s=1.0, down=True):
    """hooded lamp; p = top attach point"""
    x, y, z = p
    b.lathe([(.05*s, 0), (.14*s, -.08*s), (.42*s, -.34*s), (.46*s, -.46*s), (.34*s, -.44*s), (.30*s, -.36*s)], 'metal_painted', 20, mat=M(p), closed=False, angle=45)
    b.lathe([(.30*s, -.45*s), (.24*s, -.58*s), (.0, -.64*s)], 'glow', 20, mat=M(p))
    b.lathe([(.06*s, -.02*s), (.09*s, .05*s), (.04*s, .14*s), (0, .15*s)], 'brass', 12, mat=M(p))

def post(b):
    b.lathe([(.72, 0), (.72, .22), (.55, .34), (.40, .38)], 'concrete', 8, bevel=.05)
    b.bolts([(.52*cos(i*pi/4+.39), .52*sin(i*pi/4+.39), .36) for i in range(8)], .06)
    b.lathe([(.34, .36), (.34, .62), (.24, .72), (.21, 1.1), (.135, 5.6), (.19, 5.66), (.19, 5.86), (.12, 5.92)], 'metal_painted', 16, bevel=.02, max_edge=.8)
    for i in range(4):
        a = i*pi/2
        b.add([(cos(a)*.2 - sin(a)*t, sin(a)*.2 + cos(a)*t, z) for t in (-.035, .035) for z in (.6, 1.6)] +
              [(cos(a)*.6 - sin(a)*t, sin(a)*.6 + cos(a)*t, .36) for t in (-.035, .035)],
              [(0, 1, 3, 2), (0, 4, 1), (2, 3, 5), (0, 2, 5, 4), (1, 4, 5, 3)], 'metal_plate', bevel=.01)
    for z in (1.5, 3.2, 4.8):
        ring(b, (0, 0, z), .19 - z*.009, .035, 'brass', segs=20, sides=8)
    b.tube([(.25, 0, .5), (.22, 0, 1.4), (.165, 0, 4.0), (.15, 0, 5.5), (.3, 0, 6.2), (.4, 0, 6.45)], .03, 'rubber', sides=6)
    b.box((.42, .36, .62), (-.27, 0, 1.9), 'metal_plate', bevel=.05)
    b.box((.05, .2, .1), (-.49, 0, 2.05), 'glow2', bevel=.01)
    b.tube([(0, 0, 5.8), (0, 0, 6.5), (.15, 0, 6.85), (.45, 0, 7.0), (.75, 0, 6.92)], [.1, .09, .085, .08, .07], 'metal_painted', sides=10)
    lamp(b, (.78, 0, 6.94), 1.0)
    for i in range(3):
        b.box((.04, .5, .06), (0, 0, 4.2 + i*.22), 'glow', bevel=.008)

def arch(b, half, height, sec, nlamps, big=False):
    """gantry: tapered legs + curved truss top"""
    d = 1.1 if big else .62
    leg_h = height * .62
    for sg in (1, -1):
        x = sg * half
        b.box((d*2.6, d*3.0, d*.7), (x, 0, d*.35), 'concrete', bevel=d*.12, max_edge=1.2)
        b.bolts([(x + i*d*.9, j*d*1.1, d*.72) for i in (-1, 1) for j in (-1, 1)], d*.13)
        for j in (1, -1):
            b.beam((x, j*d, d*.6), (x, j*d*.45, leg_h), d*.5, 'metal_painted', h=d*.34, max_edge=1.2)
            b.beam((x + sg*d*1.4, j*d*.9, d*.7), (x + sg*d*.1, j*d*.5, leg_h*.55), d*.2, 'metal_plate')
        nb = 7 if big else 5
        for i in range(nb):
            z0 = d*.9 + (leg_h - d)*i/nb
            z1 = d*.9 + (leg_h - d)*(i + 1)/nb
            w0 = d*(1 - .55*z0/leg_h)
            w1 = d*(1 - .55*z1/leg_h)
            b.beam((x, -w0, z0), (x, w0, z0), d*.16, 'metal_plate')
            b.beam((x, (-w0 if i % 2 else w0), z0), (x, (w1 if i % 2 else -w1), z1), d*.13, 'steel')
        b.box((d*.9, d*1.6, d*1.3), (x, 0, leg_h), 'metal_plate', bevel=d*.15)
        b.box((d*.12, d*.8, d*.5), (x - sg*d*.48, 0, leg_h), 'glow2', bevel=d*.03)
        b.box((d*.14, d*.14, leg_h*.55), (x - sg*d*.42, 0, leg_h*.5), 'glow', bevel=d*.03, max_edge=1.5)
        b.greebles((x - d*.3, -d*.5, leg_h + d*.66), (d*.6, 0, 0), (0, d, 0), 10, d*.3)
    # curved top: two chords
    n = 16 if big else 12
    def pt(t, off):
        a = pi * (1 - t)
        rise = height - leg_h - off
        return Vector((half * cos(a), 0, leg_h + rise * sin(a) ** .55))
    for off, w, slot in ((d*.3, d*.55, 'metal_painted'), (d*1.7, d*.36, 'metal_plate')):
        path = [pt(i / (n*3), off) for i in range(n*3 + 1)]
        b.sweep(path, [(-w, -w*.45), (w, -w*.45), (w, w*.45), (-w, w*.45)], slot, up=(0, 1, 0), bevel=w*.1, bevel_angle=60)
    for i in range(n + 1):
        t = i / n
        p, q = pt(t, d*.3), pt(t, d*1.7)
        for j in (1, -1):
            b.beam(p + Vector((0, j*d*.3, 0)), q + Vector((0, j*d*.2, 0)), d*.16, 'steel')
            if i < n:
                b.beam((p if i % 2 else q) + Vector((0, j*d*.25, 0)), (pt((i+1)/n, d*1.7 if i % 2 else d*.3)) + Vector((0, j*d*.25, 0)), d*.12, 'metal_plate')
        if 0 < i < n:
            b.box((d*.55, d*1.35, d*.3), p + Vector((0, 0, d*.04)), 'brass' if i % 4 == 2 else 'metal_painted', bevel=d*.08)
    for k in range(nlamps):
        t = (k + 1) / (nlamps + 1)
        q = pt(t, d*1.7)
        q = Vector((q.x, 0, q.z - d*.2))
        lamp(b, tuple(q), d*1.25)
    path = [pt(i / 60, d*.3) + Vector((0, 0, d*.56)) for i in range(6, 55)]
    b.tube(path, d*.07, 'glow', sides=6)
    top = pt(.5, d*.3)
    b.lathe([(d*.3, 0), (d*.16, d*.4), (d*.06, d*.55), (0, d*1.1)], 'brass', 12, mat=M(tuple(top + Vector((0, 0, d*.4)))))

def arch_s(b):
    arch(b, 4.9, 8.0, None, 2)

def arch_l(b):
    arch(b, 17.4, 14.6, None, 5, big=True)

def cell(b):
    v, f = b.ico(1 if not b.hi else 1)
    b.add([p * .36 for p in v], f, 'glow', mat=M((0, 0, 0), (0, 0, 0), (1, 1, 1.35)), angle=20, bevel=.03, bevel_angle=20)
    ring(b, (0, 0, 0), .72, .055, 'brass', 'Z', 48, 12)
    ring(b, (0, 0, 0), .63, .040, 'brass', 'Y', 48, 10)
    ring(b, (0, 0, 0), .55, .030, 'steel', 'X', 40, 8)
    for s in (1, -1):
        mat = M((0, 0, s*.62), (0 if s > 0 else 180, 0, 0))
        b.lathe([(.0, -.12), (.13, -.08), (.26, .02), (.27, .10), (.16, .13), (.12, .18), (0, .19)], 'metal_plate', 24, mat=mat, bevel=.012)
        b.lathe([(.285, .02), (.31, .055), (.285, .09)], 'brass', 24, mat=mat, closed=True)
    for i in range(4):
        a = i*pi/2 + pi/4
        pts = [Vector((cos(a)*r, sin(a)*r, z)) for r, z in ((.17, -.66), (.48, -.5), (.62, -.2), (.58, 0), (.62, .2), (.48, .5), (.17, .66))]
        b.tube(pts, .034, 'metal_painted', sides=8)
        b.box((.11, .11, .11), (cos(a)*.62, sin(a)*.62, 0), 'metal_plate', rot=(0, 0, math.degrees(a)), bevel=.02)
        b.lathe([(.035, 0), (.02, .025), (0, .03)], 'glow2', 8, mat=M((cos(a)*.66, sin(a)*.66, 0), (0, 90, math.degrees(a))))
    for i in range(4):
        a = i*pi/2
        b.beam((cos(a)*.72, sin(a)*.72, 0), (cos(a)*.80, sin(a)*.80, 0), .12, 'steel')

def finish_gate(b):
    H, W = 18.6, 15.4
    def pt(t, k=1.0):
        a = radians(lerp(190, -10, t))
        c, s = cos(a), sin(a)
        z = 3.6 + (H - 3.6) * math.copysign(abs(s) ** .75, s) * k if s > 0 else 3.6 + s * 14
        return Vector((W * k * math.copysign(abs(c) ** .75, c), 0, z))
    n = 16
    for i in range(n):
        t0, t1 = i / n + .006, (i + 1) / n - .006
        path = [pt(lerp(t0, t1, j / 4)) for j in range(5)]
        b.sweep(path, [(-1.1, -.8), (-.6, -1.05), (.6, -1.05), (1.1, -.8), (1.1, .8), (.6, 1.05), (-.6, 1.05), (-1.1, .8)],
                'metal_painted' if i % 4 != 1 else 'metal_plate', bevel=.14, bevel_angle=30, max_edge=2.0)
        m = pt((i + .5) / n)
        tang = (pt((i + .5) / n + .01) - m).normalized()
        out = tang.cross(Vector((0, 1, 0))).normalized()
        if out.dot(m - Vector((0, 0, 6))) < 0:
            out = -out
        ang = math.degrees(math.atan2(out.x, out.z))
        for yy in (-1.15, 1.15):
            b.box((1.7, .14, .5), m + Vector((0, yy, 0)), 'glow2' if i % 4 == 0 else 'brass', rot=(0, ang, 0), bevel=.05)
            b.greebles(m + Vector((-.5, yy, -.8)) if yy < 0 else m + Vector((.5, yy, -.8)), (1.0 if yy < 0 else -1.0, 0, 0), (0, 0, .5), 4, .35)
        b.beam(m, m + out * 1.9, .45, 'metal_plate')
    b.tube([pt(i / 90, .91) for i in range(91)], .22, 'glow', sides=8)
    b.tube([pt(i / 90, .935) for i in range(91)], .32, 'metal_plate', sides=8)
    outer = [pt(i / 48) + (pt(i / 48) - Vector((0, 0, 6))).normalized() * 2.0 for i in range(2, 47)]
    b.tube(outer, .32, 'brass', sides=10)
    for sg in (1, -1):
        x = sg * 15.3
        b.box((3.4, 4.2, 1.4), (x, 0, .7), 'concrete', bevel=.25, max_edge=1.2)
        b.box((2.6, 3.0, 2.2), (x, 0, 2.3), 'metal_plate', bevel=.2, taper=(.8, .8), max_edge=1.2)
        for y in (-1.4, 1.4):
            b.beam((x + sg*.9, y*1.5, 1.2), (x, y*.6, 6.5), .5, 'metal_painted', max_edge=1.5)
            b.box((.3, .3, 2.4), (x - sg*1.3, y, 2.6), 'glow', bevel=.08)
        b.bolts([(x + i*1.3, j*1.7, 1.42) for i in (-1, 1) for j in (-1, 1)], .18)
    top = pt(.5)
    b.lathe([(1.5, -.4), (1.9, 0), (1.5, .4)], 'brass', 8, mat=M(tuple(top), (90, 0, 0)), closed=False, bevel=.12)
    b.lathe([(0, -.65), (1.1, -.5), (1.1, .5), (0, .65)], 'glow', 8, mat=M(tuple(top), (90, 0, 0)))

def banner_pole(b):
    b.lathe([(.6, 0), (.6, .18), (.36, .3), (.3, .7), (.17, .9)], 'concrete', 8, bevel=.04)
    b.bolts([(.45*cos(i*pi/3), .45*sin(i*pi/3), .24) for i in range(6)], .06)
    b.lathe([(.17, .8), (.15, 4), (.11, 8), (.075, 11.5)], 'steel', 14, max_edge=.8)
    for z in (1.1, 4.0, 8.0):
        b.lathe([(.2, -.09), (.23, -.05), (.23, .05), (.2, .09)], 'brass', 16, mat=M((0, 0, z)), bevel=.008)
    for z, L in ((11.1, 2.6), (4.6, 2.2)):
        b.tube([(-.25, 0, z), (L*.6, 0, z + .06), (L, 0, z + .02)], [.07, .06, .045], 'metal_painted', sides=10)
        b.tube([(0, 0, z - .7), (L*.45, 0, z)], .03, 'metal_plate', sides=6)
        b.lathe([(0, -.09), (.09, 0), (0, .09)], 'brass', 10, mat=M((L + .04, 0, z + .02)))
        for x in (.5, L - .25):
            ring(b, (x, 0, z - .08), .07, .018, 'steel', 'Y', 12, 6)
    b.lathe([(.09, 11.5), (.16, 11.62), (.07, 11.75), (.11, 11.82), (0, 12.0)], 'brass', 16)
    b.lathe([(0, 11.55), (.05, 11.6), (0, 11.66)], 'glow', 8, mat=M((.22, 0, -.06)))
    b.tube([(.12, .05, 1.2), (.22, .05, 5), (.14, .05, 11.2)], .012, 'rubber', sides=5)
    b.box((.12, .2, .22), (.2, 0, 1.25), 'metal_plate', bevel=.02)

def cable_anchor(b):
    b.box((2.4, 2.4, .7), (0, 0, .35), 'concrete', bevel=.14, max_edge=.45)
    b.box((1.6, 1.6, .5), (0, 0, .92), 'concrete', bevel=.12, taper=(.75, .75), max_edge=.45)
    b.box((1.0, 1.0, .12), (0, 0, 1.22), 'metal_plate', bevel=.03)
    b.bolts([(i*.38, j*.38, 1.3) for i in (-1, 1) for j in (-1, 1)], .09)
    for y in (-.2, .2):
        b.prism([(-.45, 1.25), (.3, 1.25), (.52, 1.75), (.42, 2.02), (.18, 2.05)], .1, 'metal_painted', mat=M((0, y, 0)), bevel=.025)
    b.cyl(.09, .72, (.33, 0, 1.83), 'steel', rot=(90, 0, 0), segs=16)
    for y in (-.38, .38):
        b.cyl(.14, .06, (.33, y, 1.83), 'brass', rot=(90, 0, 0), segs=6)
    d = Vector((.62, 0, .5)).normalized()
    p = Vector((.36, 0, 1.85))
    ring(b, p + d*.14, .15, .04, 'steel', 'Y', 20, 8)
    b.rod(p + d*.28, p + d*.95, .09, 'metal_plate', 12)
    b.rod(p + d*.34, p + d*.45, .13, 'brass', 6)
    b.rod(p + d*.78, p + d*.89, .13, 'brass', 6)
    b.rod(p + d*.95, p + d*1.55, .05, 'steel', 10)
    for k in range(3):
        b.tube([p + d*1.45 + Vector((0, 0, 0)) + Vector((-d.z, 0, d.x))*.03*cos(k*2.1) + Vector((0, .03*sin(k*2.1), 0)), p + d*2.1 + Vector((-d.z, 0, d.x))*.03*cos(k*2.1 + 1) + Vector((0, .03*sin(k*2.1 + 1), 0))], .028, 'rubber', sides=6)
    b.box((.22, .06, .14), (-.72, -.82, .76), 'glow2', bevel=.02)
    b.greebles((-.9, -.9, .7), (.4, 0, 0), (0, .4, 0), 8, .18)

PIECES = {
    'post': dict(fn=post, size=(None, 7.0, None), budget=12000),
    'arch_s': dict(fn=arch_s, size=(11.0, 9.0, None), budget=25000, view=(.45, -1, .2)),
    'arch_l': dict(fn=arch_l, size=(36.5, 16.0, None), budget=25000, view=(.4, -1, .2)),
    'cell': dict(fn=cell, size=(1.6, 1.6, 1.6), origin='centre', budget=12000),
    'finish_gate': dict(fn=finish_gate, size=(34.0, 20.0, None), budget=25000, fit=True, view=(.4, -1, .15)),
    'banner_pole': dict(fn=banner_pole, size=(None, 12.0, None), budget=12000),
    'cable_anchor': dict(fn=cable_anchor, size=(None, None, None), budget=12000),
}
if __name__ == '__main__':
    run_group('shared', PIECES)
