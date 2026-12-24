"""Small helpers for the 3D props of the reel. Blender as a Python module (pip install bpy), Cycles on the processor.
Everything is lit with white light and has grey materials, so a render is black and white by itself; one thing in it is red."""
import math
import os
import sys
import time
import bpy
import numpy as np
from mathutils import Vector
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
OUT, TEX = os.path.join(HERE, '../assets/3d'), os.path.join(HERE, '../assets/tex')
TMP = os.environ.get('TMP3D', '/tmp/reel3d'); os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)
Q = float(os.environ.get('Q', 1))   # Q=0.3 renders a small, quick proof
RED, PAPER = (.578, .0080, .0123), (.80, .765, .70)


def reset(w=1080, h=1920, spp=64, alpha=False, bounces=6, thr=.02, world=0.0, quick=False):
    """quick: for the moving props, a lighter clean-up of the noise that saves five seconds a picture"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    c.device = 'CPU'; c.samples = spp if Q == 1 else max(12, spp // 3); c.use_adaptive_sampling = True; c.adaptive_threshold = thr; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    if quick: c.denoising_prefilter = 'FAST'; c.denoising_quality = 'BALANCED'
    c.max_bounces = bounces; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 3; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4
    r = s.render; r.film_transparent = alpha; r.resolution_x = round(w * Q); r.resolution_y = round(h * Q); r.resolution_percentage = 100; r.use_persistent_data = True
    r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '16'
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True; b = wd.node_tree.nodes.get('Background') or wd.node_tree.nodes.new('ShaderNodeBackground')
    b.inputs[0].default_value = (1, 1, 1, 1); b.inputs[1].default_value = world
    return s


def aim(o, target):
    o.rotation_euler = (Vector(target) - Vector(o.location)).to_track_quat('-Z', 'Y').to_euler(); return o


def link(o):
    bpy.context.scene.collection.objects.link(o); return o


def camera(loc, target, lens=50, ortho=None, fstop=None, focus=None):
    c = bpy.data.cameras.new('cam'); o = link(bpy.data.objects.new('cam', c)); o.location = loc; aim(o, target); c.sensor_fit = 'VERTICAL'; c.sensor_height = 36; c.lens = lens
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = (Vector(focus or target) - Vector(loc)).length
    bpy.context.scene.camera = o; return o


def area(loc, target, size, power, size_y=None, name='area', color=(1, 1, 1)):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.size = size; l.color = color
    if size_y: l.shape = 'RECTANGLE'; l.size_y = size_y
    o = link(bpy.data.objects.new(name, l)); o.location = loc; return aim(o, target)


def spot(loc, target, angle, power, blend=.5, soft=.1, name='spot', color=(1, 1, 1)):
    l = bpy.data.lights.new(name, 'SPOT'); l.energy = power; l.spot_size = math.radians(angle); l.spot_blend = blend; l.shadow_soft_size = soft; l.color = color
    o = link(bpy.data.objects.new(name, l)); o.location = loc; return aim(o, target)


def mat(name, color=(.5, .5, .5), rough=.5, metal=0.0, coat=0.0, sheen=0.0, emit=None, power=0.0, bump=None, sss=0.0, image=None, spec=None, vary=0.0, fine=7):
    """bump = (scale, distance, kind); vary = how much the colour changes over the surface; image = file laid on by its UVs;
    fine = how deep the pattern goes, 3 is enough where one pixel is half a centimetre and takes a third of the time"""
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    s = lambda k, v: k in b.inputs and setattr(b.inputs[k], 'default_value', v)
    s('Base Color', (*color, 1)); s('Roughness', rough); s('Metallic', metal); s('Coat Weight', coat); s('Coat Roughness', .08); s('Sheen Weight', sheen); s('Subsurface Weight', sss)
    if spec is not None: s('Specular IOR Level', spec)
    if emit: s('Emission Color', (*emit, 1)); s('Emission Strength', power)
    co = n.new('ShaderNodeTexCoord')
    if image:
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(image); l.new(co.outputs['UV'], t.inputs['Vector']); l.new(t.outputs['Color'], b.inputs['Base Color'])
    if vary:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 3; t.inputs['Detail'].default_value = fine + 1; l.new(co.outputs['Object'], t.inputs['Vector'])
        r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7
        r.color_ramp.elements[0].color = (*[c * (1 - vary) for c in color], 1); r.color_ramp.elements[1].color = (*[min(1, c * (1 + vary)) for c in color], 1); l.new(t.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs['Base Color'])
    if bump:
        sc, dist, kind = bump; t = n.new({'noise': 'ShaderNodeTexNoise', 'wave': 'ShaderNodeTexWave', 'voronoi': 'ShaderNodeTexVoronoi'}[kind]); t.inputs['Scale'].default_value = sc
        if kind == 'noise': t.inputs['Detail'].default_value = fine
        l.new(co.outputs['Object'], t.inputs['Vector']); p = n.new('ShaderNodeBump'); p.inputs['Distance'].default_value = dist; p.inputs['Strength'].default_value = 1; l.new(t.outputs[0], p.inputs['Height']); l.new(p.outputs[0], b.inputs['Normal'])
    return m


def done(o, m=None, smooth=True):
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if smooth and o.type == 'MESH': o.data.shade_smooth()
    return o


def box(size, loc=(0, 0, 0), m=None, bevel=.03, seg=5, rot=(0, 0, 0), sub=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0)); o = bpy.context.object; o.data.transform(__import__('mathutils').Matrix.Diagonal((*size, 1))); o.location = loc; o.rotation_euler = rot
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = min(bevel, min(size) * .499); b.segments = seg; b.limit_method = 'NONE'
    if sub: s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = sub
    return done(o, m)


def cyl(r, h, loc=(0, 0, 0), m=None, rot=(0, 0, 0), r2=None, bevel=.004, v=64):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r, radius2=r if r2 is None else r2, depth=h, location=loc, rotation=rot); o = bpy.context.object
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40)
    o.data.shade_smooth(); w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = False; return done(o, m)


def ball(r, loc=(0, 0, 0), m=None, scale=(1, 1, 1), sub=5, rough=0.0, freq=9.0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=loc); o = bpy.context.object; o.scale = scale
    if rough:
        t = bpy.data.textures.new('n', 'CLOUDS'); t.noise_scale = r / freq; d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = rough; d.mid_level = .5
    return done(o, m)


def tube(points, r, m=None, closed=False, res=24, radii=None):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; c.resolution_u = res; c.use_fill_caps = True; s = c.splines.new('NURBS' if len(points) > 3 else 'POLY'); s.points.add(len(points) - 1)
    for i, p in enumerate(points): s.points[i].co = (*p, 1); s.points[i].radius = radii[i] if radii else 1
    if s.type == 'NURBS': s.order_u = 4; s.use_endpoint_u = not closed; s.use_cyclic_u = closed
    o = link(bpy.data.objects.new('t', c)); c.materials.append(m) if m else None; return o


def sheet(w, h, nx, ny, fn, m=None):
    """a sheet of paper facing the camera (-Y): fn(u, v) says how far each point comes forward"""
    vs, fs, uv = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1): u, v = i / nx, j / ny; vs.append(((u - .5) * w, -fn(u, v), (v - .5) * h)); uv.append((u, v))
    for j in range(ny):
        for i in range(nx): a = j * (nx + 1) + i; fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new('sheet'); me.from_pydata(vs, [], fs); L = me.uv_layers.new(name='UVMap')
    for lp in me.loops: L.data[lp.index].uv = uv[lp.vertex_index]
    o = link(bpy.data.objects.new('sheet', me)); return done(o, m)


def shoot(tag='x'):
    """renders and gives back the light itself: height x width x (r, g, b, alpha), linear, colours multiplied by alpha"""
    t = time.time(); f = os.path.join(TMP, f'{tag}_{os.getpid()}.exr'); s = bpy.context.scene; s.render.filepath = f; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f, check_existing=False); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); os.remove(f)
    print(f'[{tag}] {time.time() - t:.1f} s', flush=True); return a.reshape(h, w, 4)[::-1].copy()


def film(x, ev=0.0, black=0.0):
    x = np.maximum(x, 0) * 2 ** ev; y = np.clip(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0, 1)
    return np.clip((y ** (1 / 2.2) - black) / (1 - black), 0, 1)


def save(name, a, ev=0.0, black=0.0, alpha=False):
    rgb = a[..., :3]
    if alpha: rgb = rgb / np.maximum(a[..., 3:4], 1e-4)
    o = (film(rgb, ev, black) * 255 + .5).astype('uint8')
    if alpha: o = np.dstack([o, (np.clip(a[..., 3], 0, 1) * 255 + .5).astype('uint8')])
    f = os.path.join(OUT, name); os.makedirs(os.path.dirname(f), exist_ok=True); im = Image.fromarray(o)
    im.save(f, quality=93, subsampling=0) if f.endswith('.jpg') else im.save(f); print('saved', name, im.size, flush=True)
