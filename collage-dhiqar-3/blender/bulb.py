"""One light bulb on a cable, for the scene of the strike: four of them hang in the dark and go out one after the other.
Three pictures on black that the browser adds up: the glass in the dark, the wire while it burns, the wire as it cools down in red."""
from kit3d import *
from scipy.interpolate import PchipInterpolator
W, H = 720, 1200                      # the bulb takes the middle of the picture, the rest is room for its glow
s = reset(W, H, 220, bounces=8, thr=.006); s.cycles.transparent_max_bounces = 16
CAP = 1.02                            # where the glass goes into the cap; the bulb hangs down from there
prof = [(.118, 0), (.128, .05), (.150, .13), (.196, .26), (.250, .40), (.293, .54), (.309, .66), (.300, .77), (.262, .875), (.196, .955), (.105, 1.002), (.0, 1.012)]
d = np.array([0] + list(np.cumsum([math.dist(a, b) for a, b in zip(prof, prof[1:])]))); u = np.linspace(0, d[-1], 90); R = np.maximum(PchipInterpolator(d, [p[0] for p in prof])(u), 0); Z = CAP - PchipInterpolator(d, [p[1] for p in prof])(u); N = 128
vs = [(r * math.cos(2 * math.pi * k / N), r * math.sin(2 * math.pi * k / N), z) for r, z in zip(R, Z) for k in range(N)]; fs = [(j * N + k, j * N + (k + 1) % N, (j + 1) * N + (k + 1) % N, (j + 1) * N + k) for j in range(len(R) - 1) for k in range(N)]
me = bpy.data.meshes.new('glass'); me.from_pydata(vs, [], fs); glass = link(bpy.data.objects.new('glass', me))
m = bpy.data.materials.new('thin'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear()   # a thin wall: clear in the middle, mirror-like towards its edge
o, mix, clear, shine, edge = (n.new('ShaderNode' + k) for k in ('OutputMaterial', 'MixShader', 'BsdfTransparent', 'BsdfGlossy', 'Fresnel')); clear.inputs[0].default_value = (.93, .93, .93, 1); shine.inputs['Roughness'].default_value = .035; edge.inputs[0].default_value = 1.5
l.new(edge.outputs[0], mix.inputs[0]); l.new(clear.outputs[0], mix.inputs[1]); l.new(shine.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], o.inputs[0]); done(glass, m)
brass = mat('brass', (.42, .42, .42), .28, metal=1); black = mat('black', (.012, .012, .012), .34, coat=.6); wire = mat('wire', (.3, .3, .3), .3, metal=1); stem = mat('stem', (.55, .55, .55), .15, spec=.8)
cyl(.128, .20, (0, 0, CAP + .085), brass, bevel=.02)
for i in range(4): bpy.ops.mesh.primitive_torus_add(major_radius=.128, minor_radius=.0145, major_segments=96, minor_segments=14, location=(0, 0, CAP + .028 + i * .040)); done(bpy.context.object, brass)
cyl(.172, .27, (0, 0, CAP + .285), black, bevel=.03); cyl(.150, .05, (0, 0, CAP + .44), black, bevel=.02); cyl(.10, .12, (0, 0, CAP + .50), black, r2=.03, bevel=.012); cyl(.0165, 2.0, (0, 0, CAP + 1.5), mat('cable', (.05, .05, .05), .6), bevel=0)
# what is inside: a glass foot, two wires that carry the current, and the long glowing wire between an upper and a lower ring of hooks
cyl(.040, .27, (0, 0, CAP - .13), stem, r2=.022, bevel=.006); top, low, K = CAP - .30, CAP - .80, 9
for x in (-1, 1): tube([(x * .018, 0, CAP - .24), (x * .05, 0, CAP - .27), (x * .078, -.02, top)], .0042, wire)
tube([(0, 0, CAP - .26), (0, 0, low - .03)], .0052, stem)
pts = [((.080 if k % 2 == 0 else .118) * math.sin(-1.95 + 3.9 * k / (K - 1)), -(.080 if k % 2 == 0 else .118) * math.cos(-1.95 + 3.9 * k / (K - 1)), top if k % 2 == 0 else low) for k in range(K)]
for k, p in enumerate(pts): tube([(0, 0, top + .02 if k % 2 == 0 else low - .02), p], .0024, wire)
hot = mat('hot', (1, 1, 1), .5); fil = tube(pts, .0062, hot); fil.data.splines[0].type = 'POLY'
E = hot.node_tree.nodes['Principled BSDF'].inputs; # light that only shows on the glass and the metal: a ring behind the lamp draws one unbroken line around the glass, a window high on the left
bpy.ops.mesh.primitive_torus_add(major_radius=1.9, minor_radius=.26, major_segments=96, minor_segments=16, location=(0, 1.05, .45), rotation=(math.pi / 2, 0, 0)); ring = done(bpy.context.object, mat('ring', (0, 0, 0), 1, emit=(1, 1, 1), power=.40)); ring.visible_camera = False
rim = [ring, area((-1.5, -2.3, 2.0), (0, 0, .55), .42, 7, 1.1), area((1.9, .2, 1.6), (0, 0, 1.2), .5, 4.5, .9)]
camera((0, -9, .62), (0, 0, .62), ortho=2.35)
def pas(tag, light, col=(1, 1, 1), power=0):
    for a in rim: a.hide_render = not light
    E['Emission Color'].default_value = (*col, 1); E['Emission Strength'].default_value = power; return shoot(tag)[..., :3]
def glow(a, parts):                   # light that spreads in the lens, and ends before the picture does
    from scipy.ndimage import gaussian_filter
    y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]] / Q; d = np.clip(np.minimum(np.minimum(x, W - x), np.minimum(y, H - y)) / 200, 0, 1); d = (d * d * (3 - 2 * d))[..., None]
    return a + d * sum(g * np.dstack([gaussian_filter(np.minimum(a[..., c], 40), r * Q) for c in range(3)]) for r, g in parts)
dark = pas('dark', True); save('bulb_off.jpg', dark, .6, .004)
save('bulb_on.jpg', glow(pas('on', False, (1, .955, .89), 9), ((4, .50), (13, .20), (42, .17), (105, .17))), -.15, .004)
save('bulb_red.jpg', glow(pas('red', False, RED, 6), ((4, .7), (14, .5), (46, .34))), .6, .004)
