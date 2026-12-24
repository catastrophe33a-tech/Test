"""Four car seats on a dark stage, each with its own lamp. Each lamp is rendered alone; lamps.py adds them up in linear light."""
from kit3d import *
s = reset(1080, 1920, 72, bounces=5, thr=.02)
floor = mat('floor', (.045, .045, .046), .33, bump=(16, .0008, 'noise'), vary=.4); steel = mat('steel', (.5, .5, .5), .25, metal=1); plastic = mat('plastic', (.02, .02, .02), .4)
hide = mat('hide', (.115, .115, .118), .42, coat=.12, bump=(130, .0016, 'noise')); redhide = mat('redhide', tuple(c * .92 for c in RED), .40, coat=.12, bump=(130, .0016, 'noise'))
bpy.ops.mesh.primitive_plane_add(size=60); done(bpy.context.object, floor, False)
reds = []
def seat(x, y, m, tag=None):
    g = link(bpy.data.objects.new('seat', None)); parts = []
    P = lambda *a, **k: parts.append(box(*a, **k)) or parts[-1]
    P((.50, .52, .10), (0, 0, .17), plastic, .03)
    for i in (-1, 1): P((.05, .60, .05), (i * .19, .0, .06), steel, .01)                               # rails
    for i in range(4): P((.082, .46, .13), (-.120 + i * .080, -.02, .285), m, .036, 6)                 # cushion, four pleats
    for i in (-1, 1): P((.085, .52, .19), (i * .215, 0, .300), m, .042, 6)
    P((.50, .09, .15), (0, -.255, .275), m, .044, 6)
    r = math.radians(-13); back = link(bpy.data.objects.new('back', None)); back.location = (0, .21, .30); back.rotation_euler = (r, 0, 0); back.parent = g; bp = []
    B = lambda *a, **k: bp.append(box(*a, **k)) or bp[-1]
    B((.46, .10, .66), (0, .055, .37), m, .05, 6)
    for i in range(4): B((.082, .10, .50), (-.120 + i * .080, -.005, .33), m, .038, 6)
    for i in (-1, 1): B((.095, .17, .60), (i * .215, -.012, .33), m, .046, 6, (0, math.radians(i * 2), 0))
    B((.36, .11, .13), (0, .0, .640), m, .05, 6)
    B((.285, .105, .185), (0, .015, .835), m, .05, 7)
    for i in (-1, 1): bp.append(cyl(.0075, .14, (i * .075, .03, .72), steel, bevel=0))
    for o in parts: o.parent = g
    for o in bp: o.parent = back
    g.location = (x, y, 0)
    if m is redhide: reds.extend(o for o in parts + bp if o.data.materials[0] is redhide)
AT = [(.345, -.55), (-.345, -.55), (.345, .72), (-.345, .72)]     # first: front right, the first place an Arabic reader looks
for i, (x, y) in enumerate(AT): seat(x, y, redhide if i == 0 else hide)
camera((0, -4.9, 3.15), (0, .16, .90), lens=63)
lamps = [spot((x * 1.02, y - .35, 3.6), (x, y, .35), 23, 250, .5, .07, f'lamp{i}') for i, (x, y) in enumerate(AT)]
rim = [area((0, 5.2, 2.6), (0, 0, .6), 3.2, 46, 1.2), area((3.6, 1.2, 1.0), (0, 0, .5), 1.6, 8), area((-3.6, 1.2, 1.0), (0, 0, .5), 1.6, 8)]
def only(on):
    for l in lamps + rim: l.hide_render = l not in on
def keep(tag): np.save(os.path.join(TMP, f'seats_{tag}.npy'), shoot(tag)[..., :3].astype(np.float16))
only(rim); keep('rim')
for i in range(4): only([lamps[i]]); keep(f'l{i}')
for o in reds: o.data.materials[0] = hide
only([lamps[0]]); keep('g0'); only(rim); keep('grim')
