"""TALAQA opening shot. Builds the scene in Blender (bpy, Cycles) and renders PNG frames.

python scene.py --font stripes --out renders/stripes            all frames
python scene.py --font deco --frames 66 --out renders/look      single frames
"""
import argparse, math, os, random, sys, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
from mathutils import Matrix, Vector, Quaternion
from mathutils.geometry import tessellate_polygon
from shapely.geometry import Point
from glyphs import word, shatter, polys
import textures
import timeline as T

ap = argparse.ArgumentParser()
ap.add_argument("--font", default="stripes")
ap.add_argument("--bullet", default="slim", choices=["slim", "wide"])
ap.add_argument("--frames", default="")
ap.add_argument("--out", required=True)
ap.add_argument("--pct", type=int, default=100)
ap.add_argument("--samples", type=int, default=16)
a = ap.parse_args()

F = os.path.join(HERE, "..", "fonts")
FONTS = {   # file, height of the bullet's path, extra space between letters
    "stripes": ("restricted/traced-stripes/TracedStripes.ttf", .74, .0),
    "deco": ("restricted/traced-deco/TracedDeco.ttf", .50, .03),
    "cutout": ("restricted/traced-cutout/TracedCutoutMono.ttf", .42, .03),
}
file, ZB, gap = FONTS[a.font]
shapes = word(os.path.join(F, file), gap=gap)
WORD = shapes[-1].bounds[2]
T.SPEED = T.SPEED * WORD / 6.83        # the same pace per word, whatever the font
np.save(os.path.join(HERE, "renders", a.font + "_edges.npy"), [(s.bounds[0], s.bounds[2]) for s in shapes])
THICK, BACK = .17, .11                 # board thickness, distance from the wall
YB = -(BACK + THICK / 2)               # the bullet flies through the middle of the board
NF = int(T.DUR * T.FPS)
tex = os.path.join(HERE, "renders", "tex"); os.makedirs(tex, exist_ok=True); os.makedirs(a.out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection


# ---------- materials ----------
def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree
    return m, nt, nt.nodes["Principled BSDF"]


def node(nt, kind, **kw):
    n = nt.nodes.new(kind)
    for k, v in kw.items():
        if k in n.inputs: n.inputs[k].default_value = v
        else: setattr(n, k, v)
    return n


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [((x + .055) / 1.055) ** 2.4 if x > .04 else x / 12.92 for x in c] + [1]


def paper(name, colour, scale=60, bump=.25, rough=.92, mottled=.06):
    m, nt, b = mat(name)
    co = node(nt, "ShaderNodeTexCoord")
    n1 = node(nt, "ShaderNodeTexNoise", Scale=scale, Detail=6.0, Roughness=.65)
    n2 = node(nt, "ShaderNodeTexNoise", Scale=1.7, Detail=3.0)
    nt.links.new(co.outputs["Object"], n1.inputs["Vector"]); nt.links.new(co.outputs["Object"], n2.inputs["Vector"])
    hsv = node(nt, "ShaderNodeHueSaturation"); hsv.inputs["Color"].default_value = lin(colour)
    mr = node(nt, "ShaderNodeMapRange"); mr.inputs["To Min"].default_value = 1 - mottled; mr.inputs["To Max"].default_value = 1 + mottled
    mr.inputs["From Min"].default_value = .3; mr.inputs["From Max"].default_value = .7
    add = node(nt, "ShaderNodeMath", operation="ADD"); half = node(nt, "ShaderNodeMath", operation="MULTIPLY"); half.inputs[1].default_value = .5
    nt.links.new(n1.outputs[0], add.inputs[0]); nt.links.new(n2.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], half.inputs[0]); nt.links.new(half.outputs[0], mr.inputs["Value"])
    nt.links.new(mr.outputs[0], hsv.inputs["Value"]); nt.links.new(hsv.outputs[0], b.inputs["Base Color"])
    bp = node(nt, "ShaderNodeBump", Strength=bump, Distance=.004)
    nt.links.new(n1.outputs[0], bp.inputs["Height"]); nt.links.new(bp.outputs[0], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = rough; b.inputs["Specular IOR Level"].default_value = .22
    return m, nt, b, hsv


BLACK = paper("ink", "#0D0C0A", 45, .5, .88, .3)[0]
RED = paper("core", "#DB2A14", 38, .9, .9, .16)[0]

x0, x1, z0, z1 = textures.sketch(shapes, os.path.join(tex, a.font + "_sketch.png"))
textures.engraving(os.path.join(tex, "engraving.png"), os.path.join(F, "aref-ruqaa/ArefRuqaa-Bold.ttf"))

WALL, nt, b, hsv = paper("wall", "#E6DDCF", 55, .35, .95, .045)
img = node(nt, "ShaderNodeTexImage"); img.image = bpy.data.images.load(os.path.join(tex, a.font + "_sketch.png")); img.extension = "CLIP"
img.image.colorspace_settings.name = "Non-Color"
co = node(nt, "ShaderNodeTexCoord"); sep = node(nt, "ShaderNodeSeparateXYZ"); comb = node(nt, "ShaderNodeCombineXYZ")
nt.links.new(co.outputs["Object"], sep.inputs[0])
for ax, lo, hi, i in (("X", x0, x1, 0), ("Z", z0, z1, 1)):
    r = node(nt, "ShaderNodeMapRange", clamp=False); r.inputs["From Min"].default_value = lo; r.inputs["From Max"].default_value = hi
    nt.links.new(sep.outputs[ax], r.inputs["Value"]); nt.links.new(r.outputs[0], comb.inputs[i])
nt.links.new(comb.outputs[0], img.inputs["Vector"])
mx = node(nt, "ShaderNodeMix", data_type="RGBA"); mx.inputs[7].default_value = lin("#2B2927")
nt.links.new(img.outputs["Color"], mx.inputs[0]); nt.links.new(hsv.outputs[0], mx.inputs[6]); nt.links.new(mx.outputs[2], b.inputs["Base Color"])


def metal(name, colour, rough, engraved=False):
    m, nt, b = mat(name)
    b.inputs["Base Color"].default_value = lin(colour); b.inputs["Metallic"].default_value = 1
    uv = node(nt, "ShaderNodeTexCoord")
    n = node(nt, "ShaderNodeTexNoise", Scale=1.0, Detail=5.0, Roughness=.7)
    mp = node(nt, "ShaderNodeMapping"); mp.inputs["Scale"].default_value = (7, 60, 1)
    nt.links.new(uv.outputs["UV"], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs["Vector"])
    r = node(nt, "ShaderNodeMapRange"); r.inputs["From Min"].default_value = .35; r.inputs["From Max"].default_value = .7
    r.inputs["To Min"].default_value = rough * .7; r.inputs["To Max"].default_value = rough * 1.7
    nt.links.new(n.outputs[0], r.inputs["Value"]); nt.links.new(r.outputs[0], b.inputs["Roughness"])
    bp = node(nt, "ShaderNodeBump", Strength=.10, Distance=.002)
    nt.links.new(n.outputs[0], bp.inputs["Height"]); nt.links.new(bp.outputs[0], b.inputs["Normal"])
    if engraved:
        im = node(nt, "ShaderNodeTexImage"); im.image = bpy.data.images.load(os.path.join(tex, "engraving.png")); im.image.colorspace_settings.name = "Non-Color"
        nt.links.new(uv.outputs["UV"], im.inputs["Vector"])
        b2 = node(nt, "ShaderNodeBump", Strength=.8, Distance=.004)
        nt.links.new(im.outputs["Color"], b2.inputs["Height"]); nt.links.new(bp.outputs[0], b2.inputs["Normal"]); nt.links.new(b2.outputs[0], b.inputs["Normal"])
        ramp = node(nt, "ShaderNodeMapRange"); ramp.inputs["From Min"].default_value = .1; ramp.inputs["From Max"].default_value = .6
        mix = node(nt, "ShaderNodeMix", data_type="RGBA"); mix.inputs[6].default_value = lin("#2B1705"); mix.inputs[7].default_value = lin(colour)
        nt.links.new(im.outputs["Color"], ramp.inputs["Value"]); nt.links.new(ramp.outputs[0], mix.inputs[0]); nt.links.new(mix.outputs[2], b.inputs["Base Color"])
    return m


# ---------- bullet: (position along the axis from the tip, radius) ----------
def ogive(length, r, n=26, blunt=.05):
    out = []
    for i in range(n + 1):
        u = i / n
        out.append((-length * u, r * (blunt * math.sqrt(min(1, u * 14)) * (1 - u) + math.sin(math.pi / 2 * u) ** .80 * (1 - blunt * (1 - u)))))
    out[0] = (0, 0)
    return out


if a.bullet == "slim":                # long brass case, narrowing to a copper-red point
    R, L = .100, 1.05
    head = ogive(.27, .066) + [(-.30, .066)]
    case = [(-.29, .0665), (-.292, .071), (-.385, .072), (-.46, .0935), (-.48, .0955), (-.95, .1), (-.955, .099), (-.965, .084), (-.993, .084), (-1.0, .098), (-1.004, .1), (-1.044, .1), (-1.05, .095), (-1.05, .03), (-1.046, .028), (-1.046, 0)]
    MC, MH = metal("case", "#CDA25A", .17, True), metal("head", "#C2562F", .15)
else:                                 # short wide dark-gold case, silver point
    R, L = .150, .80
    head = ogive(.30, .134) + [(-.33, .134)]
    case = [(-.31, .1345), (-.313, .142), (-.70, .15), (-.705, .148), (-.715, .128), (-.742, .128), (-.75, .147), (-.754, .15), (-.792, .15), (-.80, .143), (-.80, .045), (-.795, .042), (-.795, 0)]
    MC, MH = metal("case", "#9A6B24", .20, True), metal("head", "#D9DADC", .13)


def lathe(name, prof, m, seg=144):
    pts = []
    for (x, r), (x2, r2) in zip(prof, prof[1:]):          # hold hard edges with close rings
        pts += [(x, r)]
        if len(prof) < 24 and math.hypot(x2 - x, r2 - r) > .01:
            for u in (.03, .97): pts.append((x + (x2 - x) * u, r + (r2 - r) * u))
    pts.append(prof[-1])
    v, f, uv = [], [], []
    for x, r in pts:
        for j in range(seg):
            t = 2 * math.pi * j / seg
            v.append((x, r * math.cos(t), r * math.sin(t)))
    lo, hi = prof[-1][0], prof[0][0]
    for i in range(len(pts) - 1):
        for j in range(seg):
            k = (j + 1) % seg
            f.append((i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j))
            va, vb = (pts[i][0] - lo) / (hi - lo), (pts[i + 1][0] - lo) / (hi - lo)
            uv += [(j / seg, va), ((j + 1) / seg, va), ((j + 1) / seg, vb), (j / seg, vb)]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f)
    lay = me.uv_layers.new(name="UVMap"); lay.data.foreach_set("uv", np.array(uv, np.float32).ravel())
    me.materials.append(m); me.polygons.foreach_set("use_smooth", [True] * len(f))
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    return o


bullet = bpy.data.objects.new("bullet", None); col.objects.link(bullet)
for o in (lathe("head", head, MH), lathe("case", case, MC)):
    o.parent = bullet

# ---------- wall ----------
bpy.ops.mesh.primitive_plane_add(size=60, rotation=(math.pi / 2, 0, 0)); wall = bpy.context.object
wall.data.transform(wall.matrix_basis); wall.matrix_basis = Matrix(); wall.data.materials.append(WALL)


# ---------- letters ----------
def slab(name, poly, origin, outline):
    """Extruded piece. Cut faces and back are red, the printed front and outer edge are black."""
    ox, oz = origin
    loops = [list(poly.exterior.coords)[:-1]] + [list(r.coords)[:-1] for r in poly.interiors]
    flat = [p for l in loops for p in l]
    n = len(flat)
    v = [(x - ox, -THICK / 2, z - oz) for x, z in flat] + [(x - ox, THICK / 2, z - oz) for x, z in flat]
    f, mi = [], []
    back = int(rng.random() < .5)
    for t in tessellate_polygon([[Vector((x, z, 0)) for x, z in l] for l in loops]):
        p, q, r = (flat[i] for i in t)
        cr = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
        t = t if cr > 0 else t[::-1]
        f += [tuple(t), tuple(i + n for i in t[::-1])]; mi += [0, back]
    s = 0
    for l in loops:
        for i in range(len(l)):
            j = (i + 1) % len(l)
            f.append((s + i, s + j, s + j + n, s + i + n))
            mid = Point((l[i][0] + l[j][0]) / 2, (l[i][1] + l[j][1]) / 2)
            mi.append(0 if outline.distance(mid) < 6e-4 else 1)
        s += len(l)
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f)
    me.materials.append(BLACK); me.materials.append(RED)
    me.polygons.foreach_set("material_index", mi)
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    return o


def curves(o, frames, values, path, interp="LINEAR"):
    if o.animation_data is None:
        o.animation_data_create(); o.animation_data.action = bpy.data.actions.new(o.name)
    act = o.animation_data.action
    code = {"CONSTANT": 0, "LINEAR": 1}[interp]
    for i in range(values.shape[1]):
        fc = act.fcurve_ensure_for_datablock(o, path, index=i)
        fc.keyframe_points.add(len(frames))
        co = np.empty(len(frames) * 2, np.float32); co[0::2] = frames; co[1::2] = values[:, i]
        fc.keyframe_points.foreach_set("co", co)
        fc.keyframe_points.foreach_set("interpolation", [code] * len(frames))
        fc.update()


K = np.arange(0, NF + 2)                  # one key per frame
S = T.scene_time(K / T.FPS)               # scene clock at every frame
rng = np.random.default_rng(11)
G = 5.5
ROLL = -30                                # the word climbs to the right in the wide view


def fly(o, start, ta, vel, spin_axis, omega, drag=1.1, floor=-.03):
    """Closed-form flight, so the clock can be slowed freely."""
    tau = np.maximum(0, S - ta)[:, None]
    e = (1 - np.exp(-drag * tau)) / drag
    p = np.array(start)[None] + np.array(vel)[None] * e
    fall = .5 * G * tau[:, 0] ** 2                       # straight down on screen, although the word climbs
    p[:, 0] += fall * math.sin(math.radians(ROLL)); p[:, 2] -= fall * math.cos(math.radians(ROLL))
    p[:, 1] = np.minimum(p[:, 1], floor)
    ang = omega * (1 - np.exp(-.5 * tau[:, 0])) / .5
    ax = np.array(spin_axis) / np.linalg.norm(spin_axis)
    q = np.concatenate([np.cos(ang / 2)[:, None], np.sin(ang / 2)[:, None] * ax[None]], 1)
    o.rotation_mode = "QUATERNION"
    curves(o, K, p, "location"); curves(o, K, q, "rotation_quaternion")


count = 0
for li, shape in enumerate(shapes):
    # hand-placed entrance: three held poses, then a slight boil on every fourth frame
    cx, cz = shape.centroid.x, shape.centroid.y
    rig = bpy.data.objects.new(f"rig{li}", None); col.objects.link(rig)
    land = round(T.LANDS[li] * T.FPS)
    r2 = random.Random(li * 7 + 1)
    side = (-1) ** li
    keys = [(-1, (cx, 5, cz), 0),
            (land - .5, (cx + side * .16, -1.25, cz + .30), side * .32),
            (land + 1.5, (cx - side * .035, -.42, cz - .05), -side * .11),
            (land + 3.5, (cx + side * .012, -.02, cz + .012), side * .030)]
    f = land + 5.5
    while f < T.HIT * T.FPS - 3:
        keys.append((f, (cx + r2.uniform(-.006, .006), 0, cz + r2.uniform(-.006, .006)), r2.uniform(-.011, .011)))
        f += 4
    keys.append((T.HIT * T.FPS - 2.5, (cx, 0, cz), 0))
    curves(rig, np.array([k[0] for k in keys]), np.array([k[1] for k in keys], float), "location", "CONSTANT")
    curves(rig, np.array([k[0] for k in keys]), np.array([(0, k[2], 0) for k in keys], float), "rotation_euler", "CONSTANT")

    outline = shape.boundary
    for pi, piece in enumerate(shatter(shape, ZB, 100 + li)):
        c = piece.representative_point(); px, pz = c.x, c.y
        o = slab(f"p{li}_{pi}", piece, (px, pz), outline); o.parent = rig
        size = math.sqrt(piece.area)
        dz = pz - ZB
        near = math.exp(-abs(dz) / .20)
        ta = (px - .05) / T.SPEED + max(0, abs(dz) - R * .6) / 9.0 + rng.uniform(0, .008)
        light = min(2.0, .13 / (size + .03))
        push = (.35 + 3.9 * near) * (.65 + .35 * light)
        vel = (push * rng.uniform(.15, .95) + .25,
               -push * rng.uniform(.25, 1.05) - .15,
               math.copysign(1, dz + 1e-6) * push * rng.uniform(.35, 1.0) + rng.uniform(-.2, .7))
        fly(o, (px - cx, YB, pz - cz), ta, vel, rng.normal(size=3), rng.uniform(3, 9) * (.4 + near) * (.5 + .5 * light))
        count += 1

# crumbs torn out along the path
crumb = []
for m in (RED, BLACK):
    for k in range(3):
        v = rng.normal(size=(6, 3)); v /= np.linalg.norm(v, axis=1)[:, None]; v *= [1, .45, .8]
        me = bpy.data.meshes.new("crumb"); me.from_pydata(v.tolist(), [], [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 1), (5, 2, 1), (5, 3, 2), (5, 4, 3), (5, 1, 4)])
        me.materials.append(m); crumb.append(me)
for li, shape in enumerate(shapes):
    x, _, X, _ = shape.bounds
    done = 0
    while done < 60:
        px = rng.uniform(x, X)
        if not shape.buffer(.02).contains(Point(px, ZB)): continue
        done += 1
        o = bpy.data.objects.new("c", crumb[rng.integers(0, 6) if rng.random() < .5 else rng.integers(0, 3)]); col.objects.link(o)
        o.scale = [rng.uniform(.004, .017)] * 3
        th = rng.uniform(0, 2 * math.pi); sp = rng.uniform(.8, 6.0)
        fly(o, (px, YB + R * .7 * math.cos(th), ZB + R * .7 * math.sin(th)), px / T.SPEED + .004,
            (sp * rng.uniform(-.5, .9), -abs(math.cos(th)) * sp * .8, math.sin(th) * sp), rng.normal(size=3), rng.uniform(5, 25), 2.2)
        tau = S - px / T.SPEED - .004
        hidden = np.where(tau > 0, o.scale[0], 0.0)
        curves(o, K, np.repeat(hidden[:, None], 3, 1), "scale", "CONSTANT")

# ---------- bullet flight ----------
bx = T.SPEED * S
curves(bullet, K, np.stack([bx, np.full_like(bx, YB), np.full_like(bx, ZB)], 1), "location")
spin = math.pi / 2 + 20 * (S - T.scene_time(T.HIT + .28)) + 1.6 * (K / T.FPS - T.HIT - .28)         # scene spin plus a visible turn during the slow motion
curves(bullet, K, np.stack([spin, 0 * spin, 0 * spin], 1), "rotation_euler")

# ---------- camera ----------
cam = bpy.data.cameras.new("cam"); co_ = bpy.data.objects.new("cam", cam); col.objects.link(co_); sc.camera = co_
cam.lens = 50; cam.sensor_fit = "HORIZONTAL"; cam.sensor_width = 24
H, E = T.HIT, T.HIT + T.SLOW
t5 = float(T.video_time(WORD * .62 / T.SPEED)); t6 = float(T.video_time((WORD + .3) / T.SPEED))
full, mid = (WORD * math.cos(math.radians(30)) + .5) * 1.16, WORD / 2
tw = shapes[0].bounds[2]
# video time, look-at x, look-at z, visible width, yaw, pitch, roll (degrees)
CAM = np.array([
    (0.00, tw * .62, .50, 1.75, 6, 0, -12),
    (0.35, tw * .95, .50, 2.8, 5, 0, -18),
    (1.05, mid, .47, full, 0, 0, ROLL),
    (1.55, mid, .47, full * .985, 0, 0, ROLL),
    (H - .06, T.SPEED * .055 - .45, ZB - .04, 2.0, -16, 3, -9),
    (E, T.SPEED * .055 - .39, ZB - .05, 1.62, -28, 7, -3),
    (t5, WORD * .56, ZB - .10, 3.7, -14, 3, -14),
    (t6 + .14, mid + .2, .42, full * .98, -3, 0, ROLL),
    (T.DUR + .1, mid, .47, full * 1.03, 0, 0, ROLL)])


def pchip(t, k, v):
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(k, v)(t)


tv = K / T.FPS
c = [pchip(tv, CAM[:, 0], np.log(CAM[:, i]) if i == 3 else CAM[:, i]) for i in range(1, 7)]
c[2] = np.exp(c[2])
# hand-held drift, plus a kick at the shot and at each letter
hits = [(float(T.video_time(s.bounds[0] / T.SPEED)), 1.0 if i == 0 else .55) for i, s in enumerate(shapes)]
kick = np.zeros((2, len(tv)))
for i, (h, amp) in enumerate(hits):
    d = np.clip(tv - h, 0, None); env = np.where(tv >= h, amp * np.exp(-d * 11), 0)
    kick += np.stack([env * np.sin(d * 75 + i), env * np.cos(d * 61 + 2 * i)])
drift = np.stack([np.sin(tv * 2.1) + .5 * np.sin(tv * 4.7 + 1), np.cos(tv * 1.7) + .5 * np.sin(tv * 3.9)])
loc, rot = [], []
for i in range(len(tv)):
    w = c[2][i]; dist = w * cam.lens / cam.sensor_width
    tgt = Vector((c[0][i] + w * (.0035 * drift[0, i] + .016 * kick[0, i]), YB, c[1][i] + w * (.0035 * drift[1, i] + .013 * kick[1, i])))
    q = Quaternion((0, 0, 1), math.radians(c[3][i])) @ Quaternion((1, 0, 0), math.radians(-c[4][i]))
    back = q @ Vector((0, -dist, 0))
    base = (-back).to_track_quat("-Z", "Y")
    loc.append(tgt + back); rot.append(base @ Quaternion((0, 0, 1), math.radians(c[5][i] + .5 * kick[0, i])))
co_.rotation_mode = "QUATERNION"
for i in range(1, len(rot)):
    if rot[i].dot(rot[i - 1]) < 0: rot[i].negate()
curves(co_, K, np.array(loc), "location"); curves(co_, K, np.array([tuple(q) for q in rot]), "rotation_quaternion")
cam.dof.use_dof = True; cam.dof.aperture_fstop = 1.0
cam.dof.focus_object = None
if cam.animation_data is None: cam.animation_data_create(); cam.animation_data.action = bpy.data.actions.new("cam")
fc = cam.animation_data.action.fcurve_ensure_for_datablock(cam, "dof.focus_distance")
fs = cam.animation_data.action.fcurve_ensure_for_datablock(cam, "dof.aperture_fstop")
for i in range(len(tv)):
    d = c[2][i] * cam.lens / cam.sensor_width
    fc.keyframe_points.insert(i, d - .08); fs.keyframe_points.insert(i, .9 * 3.6 / d)


# ---------- light: one large window from the upper left, dark cards for the metal ----------
def area(name, loc, target, size, power, colour=(1, 1, 1), size_y=None):
    l = bpy.data.lights.new(name, "AREA"); l.energy = power; l.size = size; l.color = colour
    if size_y: l.shape = "RECTANGLE"; l.size_y = size_y
    o = bpy.data.objects.new(name, l); col.objects.link(o); o.location = loc
    o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y")
    o.visible_camera = False
    return o


sun = bpy.data.lights.new("key", "SUN"); sun.energy = 3.0; sun.angle = math.radians(5); sun.color = (1, .955, .89)
so = bpy.data.objects.new("key", sun); col.objects.link(so)
so.rotation_mode = "QUATERNION"; so.rotation_quaternion = Vector((.62, .95, -.85)).to_track_quat("-Z", "Y")
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; nt = w.node_tree
bg = nt.nodes["Background"]; bg.inputs[0].default_value = (.80, .88, 1, 1); bg.inputs[1].default_value = .42
g = node(nt, "ShaderNodeBackground"); tc = node(nt, "ShaderNodeTexCoord"); sp_ = node(nt, "ShaderNodeSeparateXYZ")
ramp = node(nt, "ShaderNodeValToRGB"); mr = node(nt, "ShaderNodeMapRange"); mr.inputs["From Min"].default_value = -1
nt.links.new(tc.outputs["Generated"], sp_.inputs[0]); nt.links.new(sp_.outputs["Z"], mr.inputs["Value"]); nt.links.new(mr.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], g.inputs[0])
el = ramp.color_ramp.elements                   # studio strips, seen only in reflections
stops = [(0, .02), (.24, .03), (.30, .75), (.36, .8), (.40, .03), (.60, .02), (.66, 2.6), (.80, 3.2), (.84, .06), (1, .25)]
el[0].position, el[1].position = 0, 1
for p, v in stops[1:-1]: el.new(p)
for e, (p, v) in zip(el, stops): e.color = (v, v * .97, v * .92, 1)
lp = node(nt, "ShaderNodeLightPath"); ms = node(nt, "ShaderNodeMixShader")
nt.links.new(lp.outputs["Is Glossy Ray"], ms.inputs[0]); nt.links.new(bg.outputs[0], ms.inputs[1]); nt.links.new(g.outputs[0], ms.inputs[2])
nt.links.new(ms.outputs[0], nt.nodes["World Output"].inputs[0])

# ---------- render ----------
r = sc.render; r.engine = "CYCLES"; r.fps = T.FPS
r.resolution_x, r.resolution_y, r.resolution_percentage = 1080, 1920, a.pct
r.use_motion_blur = True; r.motion_blur_shutter = .45; r.use_persistent_data = True
cy = sc.cycles; cy.device = "CPU"; cy.samples = a.samples; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .05
cy.use_denoising = True; cy.denoiser = "OPENIMAGEDENOISE"; cy.max_bounces = 4; cy.diffuse_bounces = 2; cy.glossy_bounces = 3
cy.caustics_reflective = False; cy.caustics_refractive = False; cy.sample_clamp_indirect = 3
sc.view_settings.view_transform = "Standard"; sc.view_settings.exposure = 0
r.image_settings.file_format = "PNG"
print("pieces", count, "word", round(WORD, 2), "hits", [round(h, 2) for h, _ in hits], flush=True)
frames = range(NF)
if a.frames:
    frames = []
    for p in a.frames.split(","):
        lo, _, hi = p.partition("-"); frames += range(int(lo), int(hi or lo) + 1)
for f in frames:
    out = os.path.join(a.out, f"{f:04d}.png")
    if os.path.exists(out) and not a.frames: continue
    t0 = time.time(); sc.frame_set(f); r.filepath = out
    bpy.ops.render.render(write_still=True)
    print("frame", f, round(time.time() - t0, 1), "s", flush=True)
