"""Ayudantes de los caudillos 6 a 10, encima de jefe_base."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_base import *

def celosia(b, p0, p1, w0, w1, n=5, slot='metal_painted', g=.165, tint=1.0, up=(0, 1, 0), rell=None):
    """pluma de grúa que se afila: cuatro largueros, aros y zigzag; `rell` = ranura para alguna chapa atornillada"""
    p0, p1 = Vector(p0), Vector(p1)
    t = (p1 - p0).normalized()
    a = t.cross(Vector(up)).normalized()
    c = a.cross(t).normalized()
    S = ((1, 1), (-1, 1), (-1, -1), (1, -1))
    q = lambda k, s: p0.lerp(p1, s) + (a * S[k % 4][0] + c * S[k % 4][1]) * lerp(w0, w1, s) / 2
    for k in range(4):
        Builder.tube(b, [q(k, 0), q(k, 1)], [w0 * g, w1 * g], slot, sides=4, tint=tint)
    for i in range(n):
        s0, s1 = i / n, (i + 1) / n
        r = lerp(w0, w1, s0) * g * .62
        for k in range(4):
            u, v = (k, k + 1) if i % 2 else (k + 1, k)
            Builder.tube(b, [q(u, s0), q(v, s1)], r, slot, sides=3, cap=False, tint=tint)
        if rell and i % 2 == 0:
            m = (q(2, s0) + q(3, s1)) / 2
            chapa(b, recto(lerp(w0, w1, s0) * .95, (p1 - p0).length / n * .7), m, (q(2, s0) + q(3, s0)) / 2 - p0.lerp(p1, s0), .12, rell, giro=0, bevel=0)

def bola(b, p, r, slot, sub=2, esc=(1, 1, 1), **kw):
    v, f = b.ico(sub)
    return b.add([Vector(p) + Vector((x.x * esc[0], x.y * esc[1], x.z * esc[2])) * r for x in v], f, slot, angle=60, **kw)

def foco(b, p, d, r, slot='metal_plate', tint=0, luz='glow2'):
    """foco de obra: cuba, aro, cristal y visera"""
    m = Matrix.Translation(Vector(p)) @ base(d)
    b.lathe([(r * .45, -r * .95), (r * .95, -r * .35), (r * 1.12, r * .1), (r * 1.12, r * .3), (r * .94, r * .22)], slot, 10, mat=m, angle=30, tint=tint)
    b.lathe([(r * .94, r * .1), (r * .5, r * .22), (0, r * .26)], luz, 10, mat=m, tint=1.0)
    b.beam(m @ Vector((0, -r, r * .32)), m @ Vector((0, r, r * .32)), r * .12, 'steel', bevel=0)
    b.beam(m @ Vector((-r, 0, r * .32)), m @ Vector((r, 0, r * .32)), r * .12, 'steel', bevel=0)

def poleas(b, p, r, w, eje=(0, 1, 0), slot='metal_plate', centro='brass', segs=12, **kw):
    """rótula de grúa: dos discos con garganta y su bulón"""
    m = Matrix.Translation(Vector(p)) @ base(eje)
    b.lathe([(r * .9, -w / 2), (r, -w * .4), (r, -w * .14), (r * .78, 0), (r, w * .14), (r, w * .4), (r * .9, w / 2)], slot, segs, mat=m, angle=30, **kw)
    b.lathe([(r * .42, -w * .72), (r * .42, w * .72)], centro, 6, mat=m)

def poliedro(b, anillos, slot, **kw):
    return b.loft([[Vector(p) for p in a] for a in anillos], slot, **kw)
