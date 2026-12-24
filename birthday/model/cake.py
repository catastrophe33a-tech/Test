"""Builds the birthday cake, bakes its light in Blender and writes src/model.js.

    pip install bpy numpy scikit-image
    python birthday/model/cake.py [--quick] [--render folder]

Every vertex stores three light values: the left candle, the right candle and
daylight. The page mixes them, so the light really moves when a candle goes out.
Blender axes: z is up and the front of the cake faces -y. The file uses y up, front +z.
"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from skimage import measure

OUT = Path(__file__).resolve().parent.parent / "src/model.json"
QUICK = "--quick" in sys.argv
RENDER = Path(sys.argv[sys.argv.index("--render") + 1]) if "--render" in sys.argv else None
rng = np.random.default_rng(24)

R, H, EDGE = 1.0, 0.98, 0.10          # cake radius, height, rounded top edge
GLAZE = 0.036                          # glaze thickness
TOP = H + GLAZE                        # where candles and cream stand
GROUND = -0.56                         # table level; the plate top is z = 0
FLAMES = [(-0.27, 0.0, TOP + 0.80), (0.27, 0.0, TOP + 0.80)]

PARTS = ["frosting", "glaze", "cream", "cherry", "stem", "nut", "plate", "ground"]
meshes = []                            # (name, vertices, triangles)


def add(part, v, f):
    v, f = np.asarray(v, float), np.asarray(f, int)
    if f.shape[1] == 4:
        f = np.vstack([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
    meshes.append((part, v, f))


def grid(rows, cols, closed=True, flip=False):
    """Triangles for rows x cols points, wrapping round when closed."""
    out = []
    for i in range(rows - 1):
        for j in range(cols if closed else cols - 1):
            a, b = i * cols + j, i * cols + (j + 1) % cols
            c, d = b + cols, a + cols
            out.append((a, d, c, b) if flip else (a, b, c, d))
    return np.array(out)


def lathe(profile, cols, wobble=None):
    """Turn a list of (radius, z) round the z axis. Bottom to top gives outward faces."""
    ang = np.arange(cols) / cols * 2 * np.pi
    v = []
    for r, z in profile:
        rr = np.full(cols, r) if wobble is None else wobble(r, z, ang)
        v.append(np.stack([rr * np.cos(ang), rr * np.sin(ang), np.full(cols, z)], 1))
    return np.vstack(v), grid(len(profile), cols)


# ---------------------------------------------------------------- frosting
side = [(R, z) for z in np.linspace(-0.01, H - EDGE, 26)]
arc = [(R - EDGE + EDGE * math.cos(a), H - EDGE + EDGE * math.sin(a)) for a in np.linspace(0, math.pi / 2, 7)[1:]]


def hand_smoothed(r, z, a):
    if r < R - EDGE:
        return np.full(a.shape, r)
    return r + 0.005 * np.sin(3 * a + 5 * z) + 0.0035 * np.sin(7 * a - 11 * z + 1) + 0.002 * np.sin(17 * a + 23 * z)


add("frosting", *lathe(side + arc, 192, hand_smoothed))      # the glaze covers the top


# ---------------------------------------------------------------- glaze with drips
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def drips():
    out, a = [], -math.pi
    while a < math.pi - 0.16:
        front = abs(((a + math.pi / 2) + math.pi) % (2 * math.pi) - math.pi)
        long = rng.uniform(0.05, 0.17) if front < 0.95 else rng.uniform(0.10, 0.46)
        out.append((a, long, rng.uniform(0.046, 0.074)))
        a += rng.uniform(0.21, 0.40)
    return out


DRIPS = drips()
S0 = (R - EDGE) + EDGE * math.pi / 2 + 0.055                  # the glaze always reaches just over the edge


def glaze_field(x, y, z):
    r, a = np.hypot(x, y), np.arctan2(y, x)
    qx, qz = r - (R - EDGE), z - (H - EDGE)
    height = np.hypot(np.maximum(qx, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qx, qz), 0) - EDGE
    phi = np.arctan2(np.maximum(qx, 0), np.maximum(qz, 1e-9))
    s = np.where(qx <= 0, r, np.where(qz >= 0, (R - EDGE) + EDGE * phi, (R - EDGE) + EDGE * math.pi / 2 - qz))
    d = s - S0 - 0.018 * np.sin(5 * a + 0.6) - 0.012 * np.sin(11 * a)
    bulge = np.zeros_like(s)
    for da, long, w in DRIPS:
        u = ((a - da + math.pi) % (2 * math.pi) - math.pi) * R
        end = S0 + long
        cap = np.hypot(u, np.maximum(s - end, 0) + np.minimum(s - (S0 - 0.1), 0)) - w
        d = smin(d, cap, 0.075)
        bulge += 0.034 * np.exp(-(u ** 2 + (s - end) ** 2) / (w * 0.85) ** 2)
    inside = np.clip(-d / 0.05, 0, 1)
    thick = (GLAZE + bulge) * np.sqrt(np.clip(1 - (1 - inside) ** 2, 0, 1))
    thick = np.where(d > 0, -d * 3.5, thick)                   # a steep lip where the glaze meets the cake
    return thick - height


step = 0.026 if QUICK else 0.0185
lo, hi = np.array([-1.14, -1.14, 0.18]), np.array([1.14, 1.14, H + 0.11])
n = np.ceil((hi - lo) / step).astype(int) + 1
axes = [lo[i] + np.arange(n[i]) * step for i in range(3)]
field = glaze_field(*np.meshgrid(*axes, indexing="ij"))
v, f, _, _ = measure.marching_cubes(field, 0, spacing=(step,) * 3)
v, f = v + lo, f[:, ::-1]                                    # marching_cubes returns faces that look inwards
r3 = np.hypot(v[:, 0], v[:, 1])
below = (r3 < R - 0.03) & (v[:, 2] < H - 0.03)
f = f[~below[f].any(1)]
used = np.unique(f)
remap = np.full(len(v), -1)
remap[used] = np.arange(len(used))
v, f = v[used], remap[f]


def decimate(v, f, ratio):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m = bpy.data.meshes.new("d")
    m.from_pydata(v.tolist(), [], f.tolist())
    o = bpy.data.objects.new("d", m)
    bpy.context.scene.collection.objects.link(o)
    o.modifiers.new("d", "DECIMATE").ratio = ratio
    m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    out = np.empty(len(m.vertices) * 3)
    m.vertices.foreach_get("co", out)
    m.calc_loop_triangles()
    tri = np.empty(len(m.loop_triangles) * 3, int)
    m.loop_triangles.foreach_get("vertices", tri)
    return out.reshape(-1, 3), tri.reshape(-1, 3)


# the flat top gets even triangles of its own, so shadows on it stay smooth
flat = np.hypot(v[:, 0], v[:, 1]) < 0.80
v2, f2 = f[~flat[f].all(1)], None
used = np.unique(v2)
remap = np.full(len(v), -1)
remap[used] = np.arange(len(used))
add("glaze", *decimate(v[used], remap[v2], 0.62))
disc = np.concatenate([[0.0], np.linspace(0.08, 0.835, 17)])
a = np.arange(96) / 96 * 2 * np.pi
add("glaze", np.vstack([np.stack([r * np.cos(a), r * np.sin(a), np.full(96, TOP + 0.0006)], 1) for r in disc]), grid(len(disc), 96, flip=True))


# ---------------------------------------------------------------- piped cream
def kiss(cx, cy, z, radius, height, lobes=7, twist=1.35, cols=49, rings=15, cut=1.0, spin=0.0):
    """A star-nozzle swirl. cut below 1 leaves a nest for a cherry."""
    v, t = [], np.linspace(0, 1, rings) ** 0.85 * cut
    a = np.arange(cols) / cols * 2 * np.pi
    for k in t:
        belly = (1 - k) ** 0.72 * (1 + 0.55 * k) if k < 1 else 0
        base = 0.86 + 0.14 * min(1, k * 9)
        ridge = 1 + 0.15 * np.cos(lobes * (a + twist * k * 2.2 + spin)) * (1 - 0.45 * k)
        rr = radius * belly * base * ridge
        lean = 0.05 * radius * k * k
        v.append(np.stack([cx + rr * np.cos(a) + lean, cy + rr * np.sin(a), np.full(cols, z + height * k)], 1))
    if cut < 1:
        v.append(np.stack([np.full(cols, cx), np.full(cols, cy), np.full(cols, z + height * cut * 0.8)], 1))
    return np.vstack(v), grid(len(v), cols)


def front_angle(deg):
    """0 is the front of the cake, positive to the viewer's right."""
    return math.radians(deg - 90)


CHERRY_AT, ring = [], 0.79
for deg in range(48, 313, 24):
    a = front_angle(deg)
    x, y = ring * math.cos(a), ring * math.sin(a)
    with_cherry = deg in (48, 96, 264, 312)
    v, f = kiss(x, y, TOP - 0.012, 0.150, 0.27, cut=0.52 if with_cherry else 1.0, spin=rng.uniform(0, 6))
    add("cream", v, f)
    if with_cherry:
        CHERRY_AT.append((x, y, TOP + 0.215, rng.uniform(0, 6.28)))

beads = 34
for i in range(beads):
    a = (i + 0.5) / beads * 2 * math.pi
    v, f = kiss(1.035 * math.cos(a), 1.035 * math.sin(a), -0.004, 0.088, 0.125, lobes=6, cols=30, rings=8, spin=rng.uniform(0, 6))
    add("cream", v, f)


# ---------------------------------------------------------------- cherries
def cherry(cx, cy, cz, turn, r=0.112):
    rows, cols, v = 17, 26, []
    a = np.arange(cols) / cols * 2 * np.pi
    for p in np.linspace(math.pi, 0, rows):
        dip = 1 - 0.20 * math.exp(-(p / 0.42) ** 2) - 0.05 * math.exp(-((math.pi - p) / 0.4) ** 2)
        heart = 1 + 0.035 * np.cos(2 * (a - turn)) * math.sin(p)
        rr = r * math.sin(p) * heart
        v.append(np.stack([cx + rr * np.cos(a), cy + rr * np.sin(a), np.full(cols, cz + r * 0.94 * math.cos(p) * dip)], 1))
    add("cherry", np.vstack(v), grid(rows, cols))
    rows, cols, v = 11, 7, []
    a = np.arange(cols) / cols * 2 * np.pi
    for k in np.linspace(0, 1, rows):
        off, w = 0.13 * k ** 1.9, 0.0085 + 0.007 * k ** 7 + 0.004 * (1 - k) ** 6
        c = np.array([cx + off * math.cos(turn), cy + off * math.sin(turn), cz + r * 0.72 + 0.265 * k])
        v.append(c + np.stack([w * np.cos(a), w * np.sin(a), np.zeros(cols)], 1))
    v.append(np.repeat(v[-1].mean(0)[None], cols, 0))
    add("stem", np.vstack(v), grid(rows + 1, cols))


for c in CHERRY_AT:
    cherry(*c)


# ---------------------------------------------------------------- chopped nuts
def chip(x, y, z, s):
    p = (1 + math.sqrt(5)) / 2
    v = np.array([(-1, p, 0), (1, p, 0), (-1, -p, 0), (1, -p, 0), (0, -1, p), (0, 1, p),
                  (0, -1, -p), (0, 1, -p), (p, 0, -1), (p, 0, 1), (-p, 0, -1), (-p, 0, 1)]) / 1.9
    f = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6),
                  (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)])
    v = v * rng.uniform(0.55, 1.25, 3) * (1 + rng.uniform(-0.22, 0.22, (12, 1)))
    q, _ = np.linalg.qr(rng.normal(size=(3, 3)))
    if np.linalg.det(q) < 0:
        q[:, 0] *= -1
    v = v @ q.T * s
    v += (x, y, z - v[:, 2].min() * 0.8)
    flat = v[f].reshape(-1, 3)                                  # hard edges
    add("nut", flat, np.arange(len(flat)).reshape(-1, 3))


count = 0
while count < (40 if QUICK else 105):
    a, r = rng.uniform(0, 2 * math.pi), rng.triangular(0.42, 0.66, 0.97)
    x, y = r * math.cos(a), r * math.sin(a)
    if y < -0.30 or (abs(y) < 0.17 and abs(x) < 0.62):
        continue
    chip(x, y, TOP - 0.004, rng.uniform(0.012, 0.026))
    count += 1
for _ in range(16 if QUICK else 46):
    a, r = rng.uniform(0, 2 * math.pi), rng.uniform(1.15, 1.32)
    chip(r * math.cos(a), r * math.sin(a), 0.004, rng.uniform(0.011, 0.024))


# ---------------------------------------------------------------- cake stand and table
def scallop(r, z, a):
    return r + (0.034 * np.abs(np.cos(13 * a)) - 0.02) * np.clip((r - 1.18) / 0.27, 0, 1)


stand = [(0.0, GROUND + 0.05), (0.30, GROUND + 0.012), (0.56, GROUND + 0.002), (0.60, GROUND + 0.012), (0.605, GROUND + 0.032),
         (0.57, GROUND + 0.052), (0.42, GROUND + 0.075), (0.27, GROUND + 0.115), (0.185, GROUND + 0.18), (0.155, GROUND + 0.26),
         (0.16, GROUND + 0.34), (0.21, GROUND + 0.41), (0.33, GROUND + 0.455), (0.60, -0.075), (0.95, -0.062), (1.25, -0.046),
         (1.40, -0.022), (1.455, 0.004), (1.468, 0.022), (1.458, 0.036), (1.425, 0.036), (1.36, 0.016), (1.28, 0.002), (1.16, 0.0),
         (1.05, 0.0), (0.94, 0.0)]
add("plate", *lathe(stand, 156, scallop))

rings = np.concatenate([[0.0], np.linspace(0.3, 0.75, 12), np.linspace(0.8, 2.2, 26), np.geomspace(2.35, 9, 16)])
cols, ang = 112, np.arange(112) / 112 * 2 * np.pi
v = np.vstack([np.stack([r * np.cos(ang), r * np.sin(ang), np.full(cols, GROUND)], 1) for r in rings])
add("ground", v, grid(len(rings), cols, flip=True))


# ---------------------------------------------------------------- one mesh, with smooth normals
V, F, P = [], [], []
base = 0
for part, v, f in meshes:
    V.append(v), F.append(f + base), P.append(np.full(len(v), PARTS.index(part)))
    base += len(v)
V, F, P = np.vstack(V), np.vstack(F), np.concatenate(P)
print("vertices", len(V), "triangles", len(F), {p: int((P == i).sum()) for i, p in enumerate(PARTS)})

# faces that look inwards would be baked black, so stop here if a round part is inside out
for part in ("frosting", "glaze"):
    t = V[F[P[F[:, 0]] == PARTS.index(part)]]
    out = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])[:, :2] * t.mean(1)[:, :2]
    assert out.sum() > 0, part + " is inside out"

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
me = bpy.data.meshes.new("cake")
me.from_pydata(V.tolist(), [], F.tolist())
me.polygons.foreach_set("use_smooth", [True] * len(F))
colours = {"frosting": (0.56, 0.68, 0.27), "glaze": (0.36, 0.006, 0.03), "cream": (0.92, 0.84, 0.68), "cherry": (0.42, 0.006, 0.02),
           "stem": (0.16, 0.22, 0.05), "nut": (0.30, 0.38, 0.08), "plate": (0.86, 0.82, 0.76), "ground": (0.60, 0.75, 0.32)}
for p in PARTS:
    m = bpy.data.materials.new(p)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*colours[p], 1)
    b.inputs["Roughness"].default_value = 0.16 if p in ("glaze", "cherry", "plate") else 0.7
    me.materials.append(m)
me.polygons.foreach_set("material_index", P[F[:, 0]])
me.update()
cake = bpy.data.objects.new("cake", me)
scene.collection.objects.link(cake)

world = bpy.data.worlds.new("w")
world.use_nodes = True
scene.world = world
sky = world.node_tree.nodes.get("Background") or world.node_tree.nodes.new("ShaderNodeBackground")


def light(kind, name, at, energy, size, to=(0, 0, 0.5)):
    d = bpy.data.lights.new(name, kind)
    d.energy = energy
    if kind == "AREA":
        d.shape, d.size = "DISK", size
    else:
        d.shadow_soft_size = size
    o = bpy.data.objects.new(name, d)
    o.location = at
    if kind == "AREA":
        from mathutils import Vector
        o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)
    return o


lamps = {"left": light("POINT", "left", FLAMES[0], 26, 0.05), "right": light("POINT", "right", FLAMES[1], 26, 0.05),
         "key": light("AREA", "key", (-3.4, -2.9, 4.6), 520, 2.6), "rim": light("AREA", "rim", (3.6, 2.8, 3.4), 150, 2.2)}
cy = scene.cycles
scene.render.engine = "CYCLES"
cy.device = "CPU"
cy.samples = 96 if QUICK else 480
cy.use_denoising = False
cy.diffuse_bounces, cy.max_bounces = 5, 8
bake = scene.render.bake
bake.target = "VERTEX_COLORS"
bake.use_pass_color, bake.use_pass_direct, bake.use_pass_indirect = False, True, True
bpy.context.view_layer.objects.active = cake
cake.select_set(True)


def bake_light(name, on, air):
    for k, o in lamps.items():
        o.hide_render = k not in on
    sky.inputs[0].default_value, sky.inputs[1].default_value = (1, 1, 1, 1), air
    at = me.color_attributes.new(name, "FLOAT_COLOR", "POINT")
    me.color_attributes.active_color = at
    me.color_attributes.render_color_index = me.color_attributes.find(name)
    bpy.ops.object.bake(type="DIFFUSE")
    out = np.empty(len(V) * 4, np.float32)
    me.color_attributes[name].data.foreach_get("color", out)
    lum = out.reshape(-1, 4)[:, :3] @ np.array([0.30, 0.55, 0.15])
    print(name, "min %.4f median %.4f 99%% %.4f max %.4f" % (lum.min(), np.median(lum), np.quantile(lum, 0.99), lum.max()), flush=True)
    return lum


L = np.stack([bake_light("left", ["left"], 0), bake_light("right", ["right"], 0), bake_light("day", ["key", "rim"], 0.42)], 1)
far = np.hypot(V[:, 0], V[:, 1]) > 6
L[:, 2] /= np.median(L[(P == PARTS.index("ground")) & far, 2])       # 1 is the empty table
# points hidden inside another part would draw dark lines, so they borrow light from their neighbours
edges = np.unique(np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
edges = np.vstack([edges, edges[:, ::-1]])


def spread(weight, values):
    w, t = np.zeros(len(V)), np.zeros_like(values)
    np.add.at(w, edges[:, 0], weight[edges[:, 1]])
    np.add.at(t, edges[:, 0], values[edges[:, 1]] * weight[edges[:, 1], None])
    return w, t / np.maximum(w, 1e-9)[:, None]


hidden = L[:, 2] < 0.035
for _ in range(4):
    w, t = spread((~hidden).astype(float), L)
    fill = hidden & (w > 0)
    L[fill] = t[fill] * 0.72
    hidden &= ~fill
smooth = np.isin(P, [PARTS.index(p) for p in ("frosting", "glaze", "ground", "plate")])
for _ in range(2):
    L[smooth] = 0.5 * L[smooth] + 0.5 * spread(np.ones(len(V)), L)[1][smooth]
top = np.array([1.6, 1.6, 2.4])
L8 = np.round(np.sqrt(np.clip(L / top, 0, 1)) * 255).astype(np.uint8)

normals = np.zeros_like(V)
fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
for k in range(3):
    np.add.at(normals, F[:, k], fn)
# points that share a place (seams, poles) share a normal, except hard-edged nuts
key = np.round(V, 5)
key[P == PARTS.index("nut")] += np.arange((P == PARTS.index("nut")).sum())[:, None] * 10 + 100
_, inv = np.unique(np.c_[key, P], axis=0, return_inverse=True)
s = np.zeros((inv.max() + 1, 3))
np.add.at(s, inv.ravel(), normals)
normals = s[inv.ravel()]
# the glaze is a formula, so its exact slope gives cleaner highlights than its triangles do
g = P == PARTS.index("glaze")
slope = [glaze_field(*(V[g] - e).T) - glaze_field(*(V[g] + e).T) for e in np.eye(3) * 0.004]
normals[g] = np.stack(slope, 1)
normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-12)

# ---------------------------------------------------------------- write, y up
to_y = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
Vy, Ny = to_y(V), to_y(normals)
order = np.lexsort((np.arange(len(F)), P[F[:, 0]]))
F = F[order]
first = {}
for i in F.ravel():
    if i not in first:
        first[i] = len(first)
old = np.array(list(first))
new = np.empty(len(V), int)
new[old] = np.arange(len(old))
F, Vy, Ny, P2, L8 = new[F], Vy[old], Ny[old], P[old], L8[old]
lo, hi = Vy.min(0), Vy.max(0)
q = np.round((Vy - lo) / (hi - lo) * 65535).astype(np.uint16)
n8 = np.round(np.clip(Ny, -1, 1) * 127).astype(np.int8)
ABOUT = ("The 3D cake, its plate and the table, made by model/cake.py and read by scene.js. Each line after this one is a part. "
         "x, y and z go from 0 to 65535 between lo and hi. normal goes from -127 to 127. light goes from 0 to 255: the left candle, "
         "the right candle and daylight, as square roots. Every list holds the difference from the number before it, which keeps the file small.")
lines = [{"about": ABOUT, "lo": lo.round(5).tolist(), "hi": hi.round(5).tolist(), "light": top.tolist(),
          "top": round(TOP, 4), "ground": GROUND, "r": R, "flameY": round(FLAMES[0][2], 4), "flameX": FLAMES[1][0]}]
steps = lambda a: np.diff(a.astype(int), prepend=0).tolist()
for k, name in enumerate(PARTS):
    own = np.flatnonzero(P2 == k)                                    # the points of a part stand together
    assert (np.diff(own) == 1).all()
    lines.append({"part": name, **{axis: steps(q[own, c]) for c, axis in enumerate("xyz")}, "normal": [steps(n8[own, c]) for c in range(3)],
                  "light": [steps(L8[own, c]) for c in range(3)], "triangles": steps((F[P2[F[:, 0]] == k] - own[0]).ravel())})
OUT.write_text("[\n" + ",\n".join(json.dumps(line, separators=(",", ":")) for line in lines) + "\n]\n")
print(OUT.name, OUT.stat().st_size // 1024, "KB")

if RENDER:
    from mathutils import Vector
    RENDER.mkdir(parents=True, exist_ok=True)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens, cam.data.sensor_width = 62, 36
    cam.location = (0, -6.3, 2.35)
    cam.rotation_euler = (Vector((0, 0, 0.55)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = 1100, 900
    cy.samples = 48 if QUICK else 160
    for name, on, air in (("day", ["key", "rim"], 0.42), ("night", ["left", "right"], 0.01)):
        for k, o in lamps.items():
            o.hide_render = k not in on
        sky.inputs[1].default_value = air
        scene.render.filepath = str(RENDER / (name + ".png"))
        bpy.ops.render.render(write_still=True)
