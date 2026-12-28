"""Explosiones con suelo (gas de Blender, sin ventana): hongo, gasolina y llama. Mismas rejillas .npz que blast.py, pero con caja alargada; las empaqueta blast_atlas.py.
blender --background --factory-startup --python blast_suelo.py -- <variante> <carpeta> [res] [fotogramas]"""
import bpy, sys, os, math, random, time
import numpy as np
A = sys.argv[sys.argv.index('--') + 1:]; kind, out = A[0], A[1]; res = int(A[2]) if len(A) > 2 else 160; NF = int(A[3]) if len(A) > 3 else 64
os.makedirs(out, exist_ok=True); random.seed(11); U = random.uniform
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = NF + 1; sc.render.fps = 30; sc.gravity = (0, 0, -9.8)
V = { # medias medidas de la caja, quemado, humo de llama, remolinos (gas y llama), temperatura, flotación (humo y calor), fotogramas que tarda en irse el humo
 'hongo':    dict(dim=(1, 1, 1.75), burn=.34, smoke=2.6, vort=.25, fvort=.32, tmax=3.2, a=.06, b=.68, fade=120),
 'gasolina': dict(dim=(1.7, 1.25, .9), burn=.38, smoke=3.4, vort=.4, fvort=.4, tmax=2.6, a=.04, b=.4, fade=90),
 'llama':    dict(dim=(.95, .7, 1.3), burn=.6, smoke=1.5, vort=.35, fvort=.42, tmax=2.4, a=.05, b=.6, fade=60)}[kind]
bx, by, bz = V['dim']; Z = -bz
bpy.ops.mesh.primitive_cube_add(size=2); dom = bpy.context.object; dom.scale = V['dim']; bpy.ops.object.transform_apply(scale=True)
bpy.ops.object.modifier_add(type='FLUID'); m = dom.modifiers[-1]; m.fluid_type = 'DOMAIN'; d = m.domain_settings
d.domain_type = 'GAS'; d.resolution_max = res; d.use_adaptive_domain = False; d.cache_directory = os.path.join(out, 'cache_' + kind); d.cache_type = 'REPLAY'; d.cache_frame_start = 1; d.cache_frame_end = NF + 1
d.alpha = V['a']; d.beta = V['b']; d.vorticity = V['vort']; d.burning_rate = V['burn']; d.flame_smoke = V['smoke']; d.flame_vorticity = V['fvort']; d.flame_max_temp = V['tmax']; d.flame_ignition = 1.2
d.use_dissolve_smoke = True; d.dissolve_speed = V['fade']; d.time_scale = 1; d.use_adaptive_timesteps = True; d.timesteps_max = 4; d.cfl_condition = 3
for a in ('front', 'back', 'left', 'right', 'top', 'bottom'): setattr(d, 'use_collision_border_' + a, a == 'bottom')
def foco(p, r, v, fuel, on, off, dens=.6, temp=1.5):
    """Bola que suelta gas ardiendo; `on` y `off` pueden ser listas para que chisporrotee."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=(p[0], p[1], Z + p[2])); o = bpy.context.object
    bpy.ops.object.modifier_add(type='FLUID'); f = o.modifiers[-1]; f.fluid_type = 'FLOW'; s = f.flow_settings; s.flow_type = 'BOTH'; s.flow_behavior = 'INFLOW'; s.fuel_amount = fuel; s.density = dens; s.temperature = temp; s.surface_distance = 1.1
    s.use_initial_velocity = True; s.velocity_coord = v; s.subframes = 2; pul = sorted([(k, True) for k in (on if isinstance(on, list) else [on])] + [(k, False) for k in (off if isinstance(off, list) else [off])])
    if pul[0][0] > 1: s.use_inflow = False; s.keyframe_insert('use_inflow', frame=1)
    for k, q in pul: s.use_inflow = q; s.keyframe_insert('use_inflow', frame=k)
if kind == 'hongo':
    # el centro sube mucho más deprisa que el borde: ese desgarro es lo que enrolla la bola en un anillo
    for i in range(13):
        a = i * 2.399963; q = .17 * math.sqrt((i + .5) / 13); up = 5.6 * (1 - (q / .21) ** 2) + 1.2; foco((math.cos(a) * q, math.sin(a) * q, .26 + U(-.05, .05)), U(.085, .13), (math.cos(a) * 1.5 + U(-.4, .4), math.sin(a) * 1.5 + U(-.4, .4), up * U(.85, 1.1)), 2.5, 1, 6 + i % 3)
    for i in range(10): a = i * math.tau / 10 + U(-.2, .2); foco((math.cos(a) * .2, math.sin(a) * .2, .08), U(.05, .08), (math.cos(a) * U(2.2, 3.6), math.sin(a) * U(2.2, 3.6), U(.2, .8)), 1.3, 1, 5)
    for i in range(4): a = i * math.tau / 4; foco((math.cos(a) * .06, math.sin(a) * .06, .09), .075, (U(-.3, .3), U(-.3, .3), U(2.2, 3.2)), .75, 4 + i, 21 + i * 2, .9)
elif kind == 'gasolina':
    # estallido a ras: cada chorro con su fuerza, tres muy largos, y charcos que prenden cuando les llega el fuego
    for i in range(18): a = i * 2.399963 + U(-.5, .5); q = .03 + .2 * math.sqrt((i + .5) / 18); w = U(2.2, 4.2) * U(.8, 1.6); foco((math.cos(a) * q * 1.4, math.sin(a) * q, U(.06, .1)), U(.05, .1), (math.cos(a) * w, math.sin(a) * w * .75, U(.1, 1.5)), 2.3, 1 + i % 3, 6 + i % 5)
    for i in range(6): a = i * math.tau / 6; foco((math.cos(a) * .16 * U(.3, 1.2), math.sin(a) * .1, .07), U(.07, .12), (math.cos(a) * U(.2, 1.2), U(-.4, .4), U(1.2, 2.8)), U(1.2, 1.9), 2 + i, 12 + int(U(0, 14)))
    for a in (.35, 2.75, 4.4): foco((math.cos(a) * .15, math.sin(a) * .1, .08), .075, (math.cos(a) * 8.5, math.sin(a) * 5, U(.6, 1.6)), 2.4, 2, 9)
    for i in range(12): a = U(0, math.tau); q = U(.25, 1); on = 4 + int(q * 9); foco((math.cos(a) * q * 1.3, math.sin(a) * q * .85, .06), U(.045, .11), (math.cos(a) * U(.2, 1.4), math.sin(a) * .5, U(.6, 2)), U(.9, 1.5), on, on + int(U(9, 24)))
else:
    for i in range(9): x = -.62 + 1.24 * (i + .5) / 9 + U(-.04, .04); w = 1 - (abs(x) / .75) ** 2; on = 1 + int(abs(x) * 7) + i % 2; T = [on + j * 9 + int(U(0, 4)) for j in range(4)]; foco((x, U(-.16, .16), .07), .05 + .08 * w * U(.7, 1.1), (U(-.6, .6), U(-.3, .3), .5 + 2.4 * w * U(.7, 1.1)), .6 + w * U(.6, .9), T, [t + int(U(4, 6 + 3 * w)) for t in T])
t0 = time.time()
for f in range(1, NF + 2):
    sc.frame_set(f); e = dom.evaluated_get(bpy.context.evaluated_depsgraph_get()).modifiers[-1].domain_settings; R = tuple(e.domain_resolution)
    def G(n, c=1):
        g = getattr(e, n); a = np.empty(len(g), np.float32); g.foreach_get(a); return a.reshape((R[2], R[1], R[0]) + ((c,) if c > 1 else ()))
    if f == 1: continue
    try: D, F, T, W = G('density_grid'), G('flame_grid'), G('temperature_grid'), G('velocity_grid', 3)
    except Exception as x: print('PIECE sin rejilla', f, x); continue
    np.savez(os.path.join(out, f'{kind}_{f - 2:03d}.npz'), d=D.astype(np.float16), f=F.astype(np.float16), t=T.astype(np.float16), u=W.astype(np.float16))
    if f % 8 == 0 or f == 2: print('PIECE', kind, f, R, 'd', round(float(D.max()), 2), 'f', round(float(F.max()), 2), 't', round(float(T.max()), 2), round(time.time() - t0, 1), 's', flush=True)
