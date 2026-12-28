"""Explosiones simuladas (gas de Blender, sin ventana) -> rejillas por fotograma en .npz. Las convierte en atlas blast_atlas.py.
blender --background --factory-startup --python blast.py -- <variante> <carpeta> [res] [fotogramas]"""
import bpy, sys, os, math, random, time
import numpy as np
A = sys.argv[sys.argv.index('--') + 1:]; kind, out = A[0], A[1]; res = int(A[2]) if len(A) > 2 else 128; NF = int(A[3]) if len(A) > 3 else 64
os.makedirs(out, exist_ok=True); random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = NF + 1; sc.render.fps = 30
V = { # gravedad, quemado, humo de llama, remolino, temperatura, focos, radio, fotogramas de emisión, empuje, combustible, flotación
 'bola':   dict(g=-9.8, burn=.33, smoke=2.4, vort=.4, tmax=3.2, n=12, r=.085, emit=5, vel=3.0, fuel=2.6, buoy=.3),
 'racimo': dict(g=-9.8, burn=.35, smoke=2.0, vort=.35, tmax=2.8, n=17, r=.055, emit=6, vel=5.4, fuel=2.8, buoy=.1),
 'vacio':  dict(g=0.0,  burn=.42, smoke=1.1, vort=.3, tmax=2.0, n=24, r=.06, emit=4, vel=4.7, fuel=2.6, buoy=0.0),
 'humo':   dict(g=-9.8, burn=1.1, smoke=2.4, vort=.6, tmax=1.8, n=6, r=.1, emit=10, vel=1.8, fuel=.8, buoy=.26)}[kind]
bpy.ops.mesh.primitive_cube_add(size=2, location=(0, 0, 0)); dom = bpy.context.object
bpy.ops.object.modifier_add(type='FLUID'); m = dom.modifiers[-1]; m.fluid_type = 'DOMAIN'; d = m.domain_settings
d.domain_type = 'GAS'; d.resolution_max = res; d.use_adaptive_domain = False; d.cache_directory = os.path.join(out, 'cache_' + kind); d.cache_type = 'REPLAY'; d.cache_frame_start = 1; d.cache_frame_end = NF + 1
d.alpha = V['buoy']; d.beta = V['buoy'] * 1.6; d.vorticity = V['vort']; d.burning_rate = V['burn']; d.flame_smoke = V['smoke']; d.flame_vorticity = .7; d.flame_max_temp = V['tmax']; d.flame_ignition = 1.2
d.use_dissolve_smoke = True; d.dissolve_speed = 90 if kind != 'vacio' else 34; d.time_scale = .95; d.use_adaptive_timesteps = True; d.timesteps_max = 4; d.cfl_condition = 3
for a in ('front', 'back', 'left', 'right', 'top', 'bottom'): setattr(d, 'use_collision_border_' + a, False)
sc.gravity = (0, 0, V['g'])
z0 = -.45 if kind == 'bola' else -.35 if kind == 'humo' else -.15 if kind == 'racimo' else 0
for i in range(V['n']):
    a = i * 2.399963; h = 1 - 2 * (i + .5) / V['n']; q = math.sqrt(1 - h * h); D = (math.cos(a) * q, math.sin(a) * q, h if kind == 'vacio' else abs(h) * .75 + .05); k = random.uniform(*((.45, 1.15) if kind == 'racimo' else (.8, 1.05)))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=V['r'] * random.uniform(.7, 1.3), location=(D[0] * .1, D[1] * .1, z0 + D[2] * .08)); o = bpy.context.object
    bpy.ops.object.modifier_add(type='FLUID'); f = o.modifiers[-1]; f.fluid_type = 'FLOW'; s = f.flow_settings; s.flow_type = 'BOTH'; s.flow_behavior = 'INFLOW'; s.fuel_amount = V['fuel']; s.density = .6; s.temperature = 1.5; s.surface_distance = 1.2
    s.use_initial_velocity = True; s.velocity_coord = tuple(c * V['vel'] * k for c in D); s.subframes = 2
    s.use_inflow = True; s.keyframe_insert('use_inflow', frame=1); s.use_inflow = False; s.keyframe_insert('use_inflow', frame=V['emit'] + (i % 3))
t0 = time.time()
for f in range(1, NF + 2):
    sc.frame_set(f); e = dom.evaluated_get(bpy.context.evaluated_depsgraph_get()).modifiers[-1].domain_settings; R = tuple(e.domain_resolution)
    def G(n, c=1):
        g = getattr(e, n); a = np.empty(len(g), np.float32); g.foreach_get(a); return a.reshape((R[2], R[1], R[0]) + ((c,) if c > 1 else ()))
    if f == 1: continue
    try: D, F, T, U = G('density_grid'), G('flame_grid'), G('temperature_grid'), G('velocity_grid', 3)
    except Exception as x: print('PIECE sin rejilla', f, x); continue
    np.savez(os.path.join(out, f'{kind}_{f - 2:03d}.npz'), d=D.astype(np.float16), f=F.astype(np.float16), t=T.astype(np.float16), u=U.astype(np.float16))
    if f % 8 == 0 or f == 2: print('PIECE', kind, f, R, 'd', round(float(D.max()), 2), 'f', round(float(F.max()), 2), 't', round(float(T.max()), 2), round(time.time() - t0, 1), 's', flush=True)
