"""La insignia de cada mapa, por capas: la placa con sus galones (sin medalla, bronce, plata y oro), las llamas de Rush, la calavera de Three Lives, las alas de no caerse y el laurel de tenerlo todo.
1) `sh tools/blender/run.sh insignia.py` pinta cada capa en tools/shots/out/insignia_<capa>.png (con `rapido`, a media nitidez).
2) `uv run --with pillow --with numpy python tools/blender/insignia.py` las monta en public/ui: chapa_capas (para clavarlas una a una en la meta), chapa (las 32 combinaciones ya montadas), chapa_mini (lo mismo para la tira de mundos) y chapa_pieza (llamas, calavera y alas sueltas).
El lienzo es de 64 x 44, con la y hacia abajo, y es el mismo para todas las capas."""
import os, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(os.path.dirname(AQUI)); TMP = os.path.join(RAIZ, 'tools', 'shots', 'out')
CAPAS = ('m0', 'm1', 'm2', 'm3', 'rush', 'tres', 'alas', 'todo')
try:
    import bpy
except ImportError:
    bpy = None

def pinta():
    from math import cos, sin, pi, hypot
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    RAP, SOLO = 'rapido' in args, [a for a in args if a in CAPAS] or CAPAS
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; S = .1; de = {c: [] for c in CAPAS}

    # ---------------------------------------------------------- materiales
    def nodos(nm):
        m = bpy.data.materials.new(nm); m.use_nodes = True; t = m.node_tree; return m, t, t.nodes['Principled BSDF']
    def metal(nm, col, rug=.24, luz=0.):
        m, t, b = nodos(nm); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = 1
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.2; n.inputs['Detail'].default_value = 8; r = t.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value = rug * .6; r.inputs[4].default_value = rug * 1.7
        o = t.nodes.new('ShaderNodeTexCoord'); t.links.new(o.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Roughness'])
        b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = luz; return m
    def mate(nm, col, rug=.5, esp=.4):
        m, t, b = nodos(nm); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rug; b.inputs['Specular IOR Level'].default_value = esp; return m
    def luz(nm, col, e):
        m, t, b = nodos(nm); b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = e; return m
    def fuego(nm, r0, r1, paradas):
        """da luz propia: el color sale de lo lejos que está del corazón de la placa, y cada cara, más clara u oscura según mire"""
        m, t, b = nodos(nm); N, L = t.nodes, t.links; g = N.new('ShaderNodeNewGeometry'); d = N.new('ShaderNodeVectorMath'); d.operation = 'DISTANCE'; d.inputs[1].default_value = (0, -.35, .15)
        r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value = r0 * S; r.inputs[2].default_value = r1 * S; c = N.new('ShaderNodeValToRGB')
        while len(c.color_ramp.elements) < len(paradas):
            c.color_ramp.elements.new(.5)
        for q, (p, col) in zip(c.color_ramp.elements, paradas):
            q.position = p; q.color = (*col, 1)
        p = N.new('ShaderNodeVectorMath'); p.operation = 'DOT_PRODUCT'; p.inputs[1].default_value = (-.62, .5, .6); f = N.new('ShaderNodeMapRange'); f.inputs[1].default_value = -.1; f.inputs[2].default_value = 1; f.inputs[3].default_value = .5; f.inputs[4].default_value = 1.32
        L.new(g.outputs['Position'], d.inputs[0]); L.new(d.outputs['Value'], r.inputs[0]); L.new(r.outputs[0], c.inputs[0]); L.new(g.outputs['Normal'], p.inputs[0]); L.new(p.outputs['Value'], f.inputs[0])
        L.new(c.outputs[0], b.inputs['Emission Color']); L.new(f.outputs[0], b.inputs['Emission Strength']); b.inputs['Base Color'].default_value = (.02, .004, .0, 1); b.inputs['Specular IOR Level'].default_value = 0; return m
    MET = {0: metal('hierro', (.085, .105, .12), .42), 1: metal('bronce', (.80, .36, .14), .26, .10), 2: metal('plata', (.80, .87, .93), .2, .06), 3: metal('oro', (1., .66, .17), .2, .07)}
    ESMALTE, HUECO, ACERO, FILO = mate('esmalte', (.006, .026, .038), .6, .15), metal('hueco', (.03, .05, .06), .5), metal('acero', (.66, .78, .86), .26, .14), luz('filo', (.10, .85, 1.), 1.5)
    HUESO, HONDO, OJO = mate('hueso', (.80, .74, .60), .42, .5), mate('hondo', (.012, .008, .010), .8, .1), luz('ojo', (1., .045, .012), 1.25)
    LLAMA = fuego('llama', 13, 27, [(0, (1., .50, .06)), (.42, (1., .20, .012)), (.8, (.80, .045, .004)), (1, (.55, .015, .004))]); BRASA = fuego('brasa', 12, 23, [(0, (1., .92, .50)), (.45, (1., .68, .12)), (1, (1., .32, .02))])

    # ---------------------------------------------------------- formas
    def malla(capa, V, F, mat):
        me = bpy.data.meshes.new(capa); me.from_pydata([((x - 32) * S, (22 - y) * S, z * S) for x, y, z in V], [], F); me.materials.append(mat); o = bpy.data.objects.new(capa, me); sc.collection.objects.link(o); de[capa].append(o)
        me.update(); vueltas = [p.index for p in me.polygons if p.normal.z < 0]
        if vueltas:
            for i in vueltas:
                me.polygons[i].flip()
            me.update()
        return o
    def espejo(P):
        return [(64 - x, *r) for x, *r in P]
    def dentro(q, P):
        ok = False
        for (x0, y0), (x1, y1) in zip(P, P[1:] + P[:1]):
            if (y0 > q[1]) != (y1 > q[1]) and q[0] < (x1 - x0) * (q[1] - y0) / (y1 - y0) + x0:
                ok = not ok
        return ok
    def mete(P, d):
        """el mismo contorno, `d` más adentro"""
        n, R = len(P), []; area = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)); s = 1 if area > 0 else -1
        for i in range(n):
            a, b, c = Vector(P[i - 1]), Vector(P[i]), Vector(P[(i + 1) % n]); u, v = (b - a).normalized(), (c - b).normalized(); nu, nv = Vector((-u.y, u.x)) * s, Vector((-v.y, v.x)) * s; m = (nu + nv).normalized(); R.append(tuple(b + m * min(d / max(.25, m.dot(nu)), d * 3)))
        return R
    def anillos(capa, A, mat, tapa=True):
        """[(contorno, alto), …] del mismo número de puntos, de fuera adentro"""
        n = len(A[0][0]); V = [(x, y, z) for P, z in A for x, y in P]; F = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(A) - 1) for i in range(n)]
        return malla(capa, V, F + ([tuple((len(A) - 1) * n + i for i in range(n))] if tapa else []), mat)
    def hoja(capa, izq, lomo, der, mat, z=0., base=0.):
        """una cuchilla con lomo: tres filas de puntos de la base a la punta; el lomo lleva su alto"""
        n = len(lomo); V = [(x, y, z + base) for x, y in izq] + [(x, y, z + h) for x, y, h in lomo] + [(x, y, z + base) for x, y in der]; F = []
        for i in range(n - 1):
            F += [(i, i + 1, n + i + 1, n + i), (n + i, n + i + 1, 2 * n + i + 1, 2 * n + i)]
        return malla(capa, V, F, mat)
    def relieve(capa, V, lineas, fuera, huecos, mat, z=0.):
        """puntos con su alto, unidos en caras planas; `lineas` son aristas que hay que respetar"""
        E = [(a, b) for l in lineas for a, b in zip(l, l[1:])]; r = delaunay_2d_cdt([Vector((x, y)) for x, y, _ in V], E, [], 0, 1e-5); vs, fs, ov = r[0], r[2], r[3]; al = [(V[o[0]][2] if o else 0.) for o in ov]; F = []
        for f in fs:
            c = sum((vs[i] for i in f), Vector((0, 0))) / len(f)
            if dentro(c, fuera) and not any(dentro(c, h) for h in huecos):
                F.append(tuple(f))
        return malla(capa, [(v.x, v.y, z + h) for v, h in zip(vs, al)], F, mat)

    # ---------------------------------------------------------- la placa: escudo de blindaje, marco de su metal, hilo de luz y tres galones
    ESC = [(24.2, 7.4), (39.8, 7.4), (46.6, 13.2), (45.2, 29.8), (32, 43.2), (18.8, 29.8), (17.4, 13.2)]
    def galon(capa, y, w, h, g, mat, z, alto):
        for s in (0, 1):
            iz, lo, dr = [(32 - w, y - h), (32, y)], [(32 - w + .5, y - h - g * .5, alto), (32, y - g * .58, alto)], [(32 - w, y - h - g), (32, y - g * 1.16)]
            if s:
                iz, lo, dr = espejo(iz), espejo(lo), espejo(dr)
            hoja(capa, iz, lo, dr, mat, z); a, b, c = iz[0], lo[0], dr[0]; malla(capa, [(*a, z), (b[0], b[1], z + alto), (*c, z)], [(0, 1, 2)], mat)
    def estrella(capa, x, y, r, mat, z, alto):
        P = [(x + sin(k * pi / 5) * (r if k % 2 == 0 else r * .43), y - cos(k * pi / 5) * (r if k % 2 == 0 else r * .43), z) for k in range(10)]; malla(capa, P + [(x, y, z + alto)], [(k, (k + 1) % 10, 10) for k in range(10)], mat)
    GAL = [(37.2, 7.4, 5.9), (31.9, 9.0, 6.3), (26.6, 9.0, 6.3)]
    for m in range(4):
        c, M = 'm%d' % m, MET[m]
        anillos(c, [(ESC, -1.), (mete(ESC, .25), .4), (mete(ESC, 1.25), 1.9), (mete(ESC, 2.0), 1.9), (mete(ESC, 2.9), .5)], M, False)
        anillos(c, [(mete(ESC, 2.85), .5), (mete(ESC, 3.4), .5)], FILO if m else HUECO, False); I = mete(ESC, 3.35); anillos(c, [(I, .5), (mete(ESC, 3.7), .1)], ESMALTE)
        for s in (0, 1):  # refuerzos a los lados y tapa de arriba: el contorno de una pieza de máquina, no el de un escudo liso
            for P in ([(16.0, 16.2), (19.2, 14.6), (19.8, 24.8), (16.9, 26.4)],):
                P = espejo(P) if s else P; anillos(c, [(P, .2), (mete(P, .15), 1.6), (mete(P, .8), 2.6)], M)
            P = [(17.2, 18.6), (17.9, 18.2), (18.3, 23.4), (17.6, 23.9)]; P = espejo(P) if s else P; anillos(c, [(P, 2.75)], FILO if m else HUECO)
        P = [(27.6, 6.0), (36.4, 6.0), (38.6, 8.0), (36.2, 10.2), (27.8, 10.2), (25.4, 8.0)]; anillos(c, [(P, .4), (mete(P, .15), 2.), (mete(P, 1.), 3.)], M)
        P = [(32, 38.9), (34.6, 41.4), (32, 44), (29.4, 41.4)]; anillos(c, [(P, .4), (mete(P, .15), 2.), (mete(P, .9), 3.)], M)
        for k, (y, w, h) in enumerate(GAL):
            galon(c, y - .4, w, h, 3.5, M if k < m else HUECO, .25 if k < m else .12, 1.9 if k < m else .25)
        estrella(c, 32, 16.2, 4.6, M if m else HUECO, .3, 2. if m else .3)

    # ---------------------------------------------------------- llamas: once lenguas de cuchilla, y delante otras más cortas y claras
    def lengua(ax, ay, bx, by, px, py, ox, oy, tx, ty, mat, z, alto, k=1.):
        """de la base a-b a la punta p: sale hacia `o` y llega con la dirección `t`, casi siempre hacia arriba, que es lo que la hace fuego y no rayo de sol"""
        n, I, L_, D = 11, [], [], []; mx, my = (ax + bx) / 2, (ay + by) / 2; q = [(mx, my), (mx + ox * k, my + oy * k), (px - tx * k, py - ty * k), (px, py)]
        for i in range(n):
            u = i / (n - 1); v = 1 - u; c = [v ** 3, 3 * v * v * u, 3 * v * u * u, u ** 3]; d = [-3 * v * v, 3 * v * v - 6 * v * u, 6 * v * u - 3 * u * u, 3 * u * u]; cx, cy = (sum(c[j] * q[j][e] for j in range(4)) for e in (0, 1)); dx, dy = (sum(d[j] * q[j][e] for j in range(4)) for e in (0, 1)); l = hypot(dx, dy) or 1; nx, ny = -dy / l, dx / l
            an = hypot(bx - ax, by - ay) / 2 * (v ** .85) * (1 + .35 * sin(pi * min(1, u * 1.5))); I.append((cx - nx * an, cy - ny * an)); D.append((cx + nx * an, cy + ny * an)); L_.append((cx + nx * an * .15, cy + ny * an * .15, alto * (1 - u * .7)))
        hoja('rush', I, L_, D, mat, z)
    LEN = [(19.6, 30.6, 18.2, 24.6, 13.6, 18.6, -3.6, -.2, -.5, -4.2, .2), (19.2, 26.4, 17.6, 18.4, 9.8, 10.2, -5.8, -.2, .9, -6.2, .5), (18.4, 20.4, 18.8, 12.4, 13.2, 2.4, -6, -1.4, -1.5, -6.5, .8), (18.4, 16, 25.2, 9.2, 19.8, -1.2, -4, -4.5, 1.9, -5, 1.1), (24.4, 11, 31, 9.8, 26.0, .9, -1.6, -3, -1.3, -3.5, 1.4)]
    for ax, ay, bx, by, px, py, ox, oy, tx, ty, z in LEN:
        cx, cy = (ax + bx) / 2, (ay + by) / 2; q, e = .60, .58; I = (cx + (ax - cx) * e, cy + (ay - cy) * e, cx + (bx - cx) * e, cy + (by - cy) * e, cx + (px - cx) * q, cy + (py - cy) * q)
        for s in (0, 1):
            f = (lambda a, b, c, d, g, h, i, j, k, l: (64 - c, d, 64 - a, b, 64 - g, h, -i, j, -k, l)) if s else (lambda *w: w); lengua(*f(ax, ay, bx, by, px, py, ox, oy, tx, ty), LLAMA, z - 6, 1.7); lengua(*f(*I, ox, oy, tx, ty), BRASA, z - 4, 1.2, q)
    lengua(28.8, 11, 35.2, 11, 32, -1.9, 0, -4, 0, -4, LLAMA, -4.4, 1.7); lengua(30.2, 11, 33.8, 11, 32, 2.6, 0, -2, 0, -2, BRASA, -2.4, 1.2)

    # ---------------------------------------------------------- alas: cinco plumas de acero por lado, cada una con su filo encendido
    PLU = [((23, 17.5), (.4, 5.2), 5.4), ((22, 21.8), (1.0, 13.2), 5.2), ((21.5, 25.8), (3.0, 20.6), 4.9), ((21.5, 29.6), (6.4, 27.2), 4.5), ((22.5, 33.2), (10.8, 33.0), 4.0)]
    for k, ((bx, by), (px, py), g) in enumerate(PLU):
        dx, dy = px - bx, py - by; l = hypot(dx, dy); u, n = (dx / l, dy / l), (-dy / l, dx / l); n = n if n[1] > 0 else (-n[0], -n[1])
        def en(t, d):
            return (bx + dx * t + n[0] * d, by + dy * t + n[1] * d)
        arr, aba = [en(0, -g * .42), en(.55, -g * .46), en(1, 0)], [en(0, g * .58), en(.62, g * .55), en(.86, g * .34)]
        lom = [(*en(0, .05 * g), 1.5), (*en(.55, .02 * g), 1.5), (*en(.9, .06 * g), .7)]; z = -9 - k * 1.1
        fil = [en(.10, g * .60), en(.62, g * .56), en(.86, g * .35)]; fi2 = [en(.10, g * .84), en(.60, g * .82), en(.90, g * .42)]
        for s in (0, 1):
            e = espejo if s else (lambda q: q); hoja('alas', e(arr), e(lom), e(aba), ACERO, z); a, b, c = e(arr)[2], e(lom)[2], e(aba)[2]; malla('alas', [(*a, z), (b[0], b[1], z + b[2]), (*c, z)], [(0, 1, 2)], ACERO)
            f, h = e(fil), e(fi2); malla('alas', [(*q, z + .1) for q in f] + [(*q, z + .1) for q in h], [(0, 1, 4, 3), (1, 2, 5, 4)], FILO)

    # ---------------------------------------------------------- calavera: caras planas, cuencas en pico y ojos encendidos
    def calavera(X, Y, K, z0):
        c = 'tres'; T = lambda P: [(X + x * K, Y - y * K, *(r and [r[0] * K])) for x, y, *r in P]; mir = lambda P: [(-x, *r) for x, *r in P]
        BOR = [(0, 8.9, .4), (3.8, 8.3, .4), (6.9, 6.2, .3), (8.4, 2.6, .2), (8.3, -1.3, .2), (6.6, -3.6, .4), (4.9, -4.3, .8), (4.6, -7.0, .8), (3.3, -9.8, .6), (0, -10.6, .8)]
        CUE = [(1.2, -1.2, 2.5), (1.5, .3, 3.2), (3.7, 1.7, 3.1), (6.7, 3.4, 2.0), (6.7, .3, 1.8), (5.0, -2.2, 2.3), (2.6, -2.7, 2.9)]
        ENC = [(0, 6.4, 3.0), (0, 1.8, 4.2), (3.9, 5.4, 2.8), (4.4, 3.4, 3.7), (6.9, 3.4, 1.7), (0, -.7, 3.8), (1.6, -3.9, 3.0), (3.6, -3.6, 2.7), (0, -4.7, 3.2), (3.6, -5.4, 2.1), (0, -9.0, 2.2), (2.6, -8.6, 1.7)]
        NAR = [(0, -1.7, 3.4), (1.05, -3.9, 2.7), (.32, -3.6, 2.9), (0, -3.95, 2.9)]
        V, li = [], []
        def mas(P, cierra):
            i0 = len(V); V.extend(P); li.append(list(range(i0, i0 + len(P))) + ([i0] if cierra else []))
        borde = BOR + [p for p in mir(BOR)[::-1] if p[0]]; mas(borde, True); mas(CUE, True); mas(mir(CUE), True); nar = NAR + [p for p in mir(NAR)[::-1] if p[0]]; mas(nar, True)
        for p in ENC + [q for q in mir(ENC) if q[0]]:
            V.append(p)
        plano = lambda P: [(x, y) for x, y, *_ in T(P)]; relieve(c, T(V), li, plano(borde), [plano(CUE), plano(mir(CUE)), plano(nar)], HUESO, z0)
        malla(c, [(x, y, z0 + .9 * K) for x, y in plano([(-7.2, 3.6), (7.2, 3.6), (7.2, -4.4), (-7.2, -4.4)])], [(0, 1, 2, 3)], HONDO)
        for s in (0, 1):
            P = [(2.3, -1.1), (2.5, .0), (5.9, 1.9), (5.5, .1), (4.3, -1.2)]; P = mir(P) if s else P; malla(c, [(x, y, z0 + 1.7 * K) for x, y in plano(P)], [tuple(range(5))], OJO)
        for x, a, b in ((0, -5.6, -9.0), (1.25, -5.5, -8.8), (-1.25, -5.5, -8.8), (2.5, -5.3, -8.2), (-2.5, -5.3, -8.2)):  # rendijas entre los dientes
            malla(c, [(p, q, z0 + 3.6 * K) for p, q in plano([(x - .26, a), (x + .26, a), (x + .17, b), (x - .17, b)])], [(0, 1, 2, 3)], HONDO)
        gr = [(5.0, 6.9), (4.1, 5.2), (4.5, 4.7), (3.5, 3.0)]; malla(c, [(x, y, z0 + 4.0 * K) for x, y in plano([(a - .16, b) for a, b in gr] + [(a + .22, b) for a, b in gr])], [(i, i + 1, i + 5, i + 4) for i in range(3)], HONDO)  # la grieta de la frente
    calavera(32, 14.4, 1.04, 3.4)

    # ---------------------------------------------------------- laurel de oro, solo con todo ganado
    for k in range(6):
        u = k / 5; a = pi / 2 + .17 + u * 1.32; x, y = 32 + cos(a) * 21.5, 24.5 + sin(a) * 19.4; tx, ty = -sin(a), cos(a); l, g = 6.6, 1.9
        for q in (0, 1):  # dos hojas por nudo, una hacia fuera y otra hacia dentro
            f = .62 if q else -.35; c_, s_ = cos(f), sin(f); vx, vy = tx * c_ - ty * s_, tx * s_ + ty * c_; ex, ey = -vy, vx; p = lambda t, d: (x + vx * l * t + ex * g * d, y + vy * l * t + ey * g * d)
            iz, lo, dr = [p(0, 0), p(.4, -.8), p(1, 0)], [(*p(0, 0), .3), (*p(.42, 0), 1.3), (*p(1, 0), .2)], [p(0, 0), p(.4, .8), p(1, 0)]
            for s in (0, 1):
                e = espejo if s else (lambda w: w); hoja('todo', e(iz), e(lo), e(dr), MET[3], -14 + q)

    A = [(32 + cos(pi / 2 + .05 + k / 14 * 1.48) * 21.5, 24.5 + sin(pi / 2 + .05 + k / 14 * 1.48) * 19.4) for k in range(15)]
    for s in (0, 1):
        q = [(x + (x - 32) * .012, y + (y - 24.5) * .02) for x, y in A]; r = [(x - (x - 32) * .012, y - (y - 24.5) * .02) for x, y in A]; e = espejo if s else (lambda w: w); hoja('todo', e(q), e([(x, y, .5) for x, y in A]), e(r), MET[3], -14.5)

    # ---------------------------------------------------------- cámara, luces y pintado
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 6.8; co = bpy.data.objects.new('cam', cam); co.location = (0, 0, 8); sc.collection.objects.link(co); sc.camera = co
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; t = w.node_tree; N, L = t.nodes, t.links; tc, sx, r = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeValToRGB'); mr = N.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; mr.inputs[2].default_value = 1
    for q in range(2):
        r.color_ramp.elements.new(.5)
    for q, (p, col) in zip(r.color_ramp.elements, ((0, (.02, .05, .07)), (.42, (.05, .09, .12)), (.62, (.42, .52, .60)), (1, (1.5, 1.6, 1.7)))):
        q.position = p; q.color = (*col, 1)
    L.new(tc.outputs['Generated'], sx.inputs[0]); L.new(sx.outputs[1], mr.inputs[0]); L.new(mr.outputs[0], r.inputs[0]); L.new(r.outputs[0], N['Background'].inputs['Color']); N['Background'].inputs['Strength'].default_value = 1.
    # techo que reflejan las caras planas: degradado con una franja en diagonal
    m = bpy.data.materials.new('techo'); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; b = N['Principled BSDF']; b.inputs['Base Color'].default_value = (0, 0, 0, 1); tc, sx, r = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeVectorMath'), N.new('ShaderNodeValToRGB'); sx.operation = 'DOT_PRODUCT'; sx.inputs[1].default_value = (-.09, .15, 0); su = N.new('ShaderNodeMath'); su.inputs[1].default_value = .5
    for q in range(4):
        r.color_ramp.elements.new(.5)
    for q, (p, v) in zip(r.color_ramp.elements, ((0, .38), (.36, .42), (.52, .5), (.60, 1.5), (.70, 1.3), (1, .62))):
        q.position = p; q.color = (v * .94, v, v * 1.05, 1)
    L.new(tc.outputs['Object'], sx.inputs[0]); L.new(sx.outputs['Value'], su.inputs[0]); L.new(su.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.
    me = bpy.data.meshes.new('techo'); me.from_pydata([(-14, -14, 0), (14, -14, 0), (14, 14, 0), (-14, 14, 0)], [], [(0, 1, 2, 3)]); me.materials.append(m); o = bpy.data.objects.new('techo', me); o.location = (0, 0, 9); o.visible_shadow = o.visible_diffuse = o.visible_camera = False; sc.collection.objects.link(o)
    def foco(x, y, z, e, r, col):
        l = bpy.data.lights.new('foco', 'AREA'); l.energy = e; l.size = r; l.color = col; o = bpy.data.objects.new('foco', l); o.location = (x, y, z); o.rotation_euler = (-Vector((x, y, z))).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    foco(-4, 6, 7, 620, 2.2, (1, .97, .92)); foco(6, 1, 3, 150, 1.5, (.45, .85, 1)); foco(-6, -3, 3, 90, 1.5, (1, .62, .35))
    sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; ok = False
    for tipo in ('OPTIX', 'CUDA'):
        try:
            pr.compute_device_type = tipo; pr.get_devices()
            for d in pr.devices:
                d.use = d.type == tipo; ok = ok or d.use
            if ok:
                break
        except Exception as e:
            print('PIECE sin', tipo, e)
    c = sc.cycles; c.device = 'GPU' if ok else 'CPU'; c.samples = 32 if RAP else 96; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 4
    r = sc.render; r.resolution_x, r.resolution_y = 1360, 960; r.resolution_percentage = 50 if RAP else 100; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.use_persistent_data = True; sc.view_settings.view_transform = 'Standard'; r.threads_mode = 'FIXED'; r.threads = 8
    os.makedirs(TMP, exist_ok=True)
    for capa in SOLO:
        for q, l in de.items():
            for o in l:
                o.hide_render = q != capa
        r.filepath = os.path.join(TMP, f'insignia_{capa}.png'); bpy.ops.render.render(write_still=True); print('PIECE capa', capa, c.device, len(de[capa]), 'mallas')

def monta():
    import numpy as np
    from PIL import Image, ImageFilter
    # cada capa se pinta con 2 de margen por lado (68 x 48), para que el brillo y las puntas no se corten
    CA = {c: Image.open(os.path.join(TMP, f'insignia_{c}.png')).convert('RGBA') for c in CAPAS}; W, H = CA['m0'].size; u = W / 68
    def capa(c):
        """la capa con su borde de tinta y, si da luz, su resplandor"""
        im = CA[c]; a = im.getchannel('A'); base = Image.new('RGBA', im.size)
        for col, r, k in {'rush': [((255, 92, 14), 1.6, .5)], 'alas': [((40, 200, 235), 1.3, .28)], 'todo': [((255, 190, 60), 1.4, .4)]}.get(c, []):
            h = Image.new('RGBA', im.size, (*col, 0)); h.putalpha(a.filter(ImageFilter.GaussianBlur(r * u)).point(lambda v: int(v * k))); base.alpha_composite(h)
        t = Image.new('RGBA', im.size, (3, 12, 17, 0)); g = a.filter(ImageFilter.GaussianBlur(.42 * u)).point(lambda v: min(235, int(v * 2.3))); t.putalpha(g); base.alpha_composite(t); base.alpha_composite(im); return base
    CA2 = {c: capa(c) for c in CAPAS}; PON = os.path.join(RAIZ, 'public', 'ui'); os.makedirs(PON, exist_ok=True)
    def guarda(im, nm, q):
        f = os.path.join(PON, nm + '.webp'); im.save(f, 'WEBP', quality=q, alpha_quality=92, method=6); print(nm, im.size, os.path.getsize(f) // 1024, 'KB')
    def reduce(im, w, h, filo=0):
        p = np.asarray(im, np.float32) / 255; p = np.concatenate([p[..., :3] * p[..., 3:], p[..., 3:]], 2); q = np.stack([np.asarray(Image.fromarray(p[..., k]).resize((w, h), Image.LANCZOS)) for k in range(4)], 2)
        if filo:
            b = np.pad(q, ((1, 1), (1, 1), (0, 0)), 'edge'); b = (b[:-2] + 2 * b[1:-1] + b[2:]) / 4; b = (b[:, :-2] + 2 * b[:, 1:-1] + b[:, 2:]) / 4; q[..., :3] += (q[..., :3] - b[..., :3]) * filo
        a = np.clip(q[..., 3:], 0, 1); return Image.fromarray((np.concatenate([np.clip(q[..., :3] / np.maximum(a, 1e-3), 0, 1), a], 2) * 255 + .5).astype(np.uint8), 'RGBA')
    def junta(m, rush, tres, alas):
        q = Image.new('RGBA', (W, H)); l = (['todo'] if m == 3 and rush and tres and alas else []) + (['alas'] if alas else []) + (['rush'] if rush else []) + ['m%d' % m] + (['tres'] if tres else [])
        for c in l:
            q.alpha_composite(CA2[c])
        return q
    h = Image.new('RGBA', (4 * 544, 2 * 384))
    for k, c in enumerate(CAPAS):
        h.paste(reduce(CA2[c], 544, 384), (k % 4 * 544, k // 4 * 384))
    guarda(h, 'chapa_capas', 86); T = {(m, r, t, a): junta(m, r, t, a) for m in range(4) for r in (0, 1) for t in (0, 1) for a in (0, 1)}
    for nm, w, hh, q, filo in (('chapa', 170, 120, 88, .25), ('chapa_mini', 68, 48, 92, .7)):
        h = Image.new('RGBA', (8 * w, 4 * hh))
        for (m, r, t, a), im in T.items():
            h.paste(reduce(im, w, hh, filo), ((m + 4 * r) * w, (t + 2 * a) * hh))
        guarda(h, nm, q)
    h = Image.new('RGBA', (3 * 144, 96))
    for k, c in enumerate(('rush', 'tres', 'alas')):
        im = CA2[c]; x0, y0, x1, y1 = CA[c].getbbox(); s = min(140 / (x1 - x0), 92 / (y1 - y0)); im = im.crop((x0 - 8, y0 - 8, x1 + 8, y1 + 8)); w, hh = min(144, round(im.width * s)), min(96, round(im.height * s)); h.paste(reduce(im, w, hh, .3), (k * 144 + (144 - w) // 2, (96 - hh) // 2))
    guarda(h, 'chapa_pieza', 90)
    if 'lamina' in sys.argv:  # todo junto sobre dos fondos, para mirarlo
        q = Image.new('RGBA', (1720, 1240), (24, 52, 66, 255)); q.paste((196, 176, 150, 255), (0, 620, 1720, 1240))
        for j in range(2):
            for k, z in enumerate([(0, 0, 0, 0), (1, 0, 0, 0), (2, 1, 0, 0), (3, 1, 0, 1), (3, 1, 1, 0), (3, 1, 1, 1)]):
                im = T[z]; q.alpha_composite(reduce(im, 544, 384), (10 + k % 3 * 570, j * 620 - 10 + k // 3 * 0)) if k > 2 else None; q.alpha_composite(reduce(im, 170, 120, .25), (10 + k * 180, j * 620 + 380)); q.alpha_composite(reduce(im, 68, 48, .7), (1130 + k * 72, j * 620 + 380)); q.alpha_composite(reduce(im, 34, 24, .7), (1130 + k * 40, j * 620 + 440))
            q.alpha_composite(h, (1130, j * 620 + 480))
        q.convert('RGB').save(os.path.join(TMP, 'insignia_lamina.png')); print('lamina')

pinta() if bpy else monta()
