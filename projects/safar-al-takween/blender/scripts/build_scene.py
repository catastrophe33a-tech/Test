"""Build the EXP 01 scene from the spec and the caches (ART_DIRECTION.md sections 25, 27).

    blender -b -P blender/scripts/build_scene.py -- --spec exp01-kuwwirat/spec --out blender/exp01.blend
    (or, with the bpy module from PyPI:  python blender/scripts/build_scene.py --out ...)

Run bake_strip.py and bake_dust.py first (or pass --no-caches for the M1 scene); for M3 also paint_strip.py and
bake_bounce.py.

What it builds (M0 skeleton, M1 grey-box, M2 motion)
- Scene settings: units (1 m = 1 r), frames 0-335 at 24 fps, 1920x1080, Cycles and its
  sampling/light-path settings, film transparent, motion blur, AgX colour management in a
  Linear Rec.709 working space.
- Collections and names from section 25.3.
- CAM_main: one key per frame from camera_math.py (position, rotation, lens, focus, f-stop).
- L_lamp: spot at the spec position aimed at world.lamp.aimPoint, power keyed per frame = exposure x lamp(f) x flicker(f).
- M1: the clay with the word pressed in (T_word_height.png through a Displace modifier on a 0.02 r
  grid over world.word.field), the S anchor, the volume box.
- M2: GEO_strip (fixed topology, Mesh Cache <- cache/strip.pc2, Solidify to the paper's thickness, attribute
  s and UVs for the M3 shader); S_pivot, keyed CONSTANT per frame with the ball's rotation, carrying
  GEO_ember (the seam, emission keyed per frame by ember(f), in LG_ember); GEO_dust_points (Mesh Cache <-
  cache/dust.pc2) with GN_dust_instances (a grain, a fibre or an ink droplet per point). Grey materials.
  Motion blur is off on all of them: the camera alone blurs.
- M3: the Cycles materials of section 19 (materials_m3.py): M_clay with burrs, cracks and the trail; M_strip and
  M_strip_back (the drawn <-> body shader, driven by the keyed object properties L and s_lift, the deckle, the
  seam crust from the 'crust' attribute); the dust; M_ember on the edge itself; M_air with its slow 4D noise,
  low and near S. A 3400 K view white balance. L_bounce (the bounce pulse, from cache/bounce.json; light-linked
  to the clay) and L_clay_fill (the lit clay bouncing onto the ball; light-linked to the strip and dust).
  --grey builds the M2 grey materials instead (render_greybox.py, render_motion_test.py).
- View layers VL_world and VL_volume with light groups, the 'flat' AOV and mist.

Left for later milestones (each marked TODO(Mn) below)
- M3/M4: compositor File Output nodes for the passes.json contract.

The build is deterministic: same spec, same scene. Nothing is rendered.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys

import bpy
import mathutils

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import numpy as np  # noqa: E402

from cache_io import read_pc2  # noqa: E402
from camera_math import CameraRig  # noqa: E402
from spec_io import SPEC_TO_BLENDER, hex_to_linear, load_spec, to_blender  # noqa: E402
from timeline_math import Timeline, seed_int  # noqa: E402
import materials_m3  # noqa: E402

TEX_DIR = os.path.normpath(os.path.join(HERE, "..", "textures"))

BLENDER_SERIES = (5, 3)
COLLECTIONS = ["CAM", "LIGHT", "CLAY", "STRIP", "SPHERE_FX", "DUST", "AIR"]
REVIEW_FRAMES = [0, 40, 72, 100, 114, 150, 190, 228, 250, 288, 312, 333]


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    root = os.path.normpath(os.path.join(HERE, ".."))
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--spec", default=os.path.normpath(os.path.join(root, "..", "exp01-kuwwirat", "spec")))
    p.add_argument("--out", default=os.path.join(root, "exp01.blend"))
    p.add_argument("--word-grid", type=float, default=0.02, help="clay grid spacing over the word, in r (spec: 0.02)")
    p.add_argument("--lamp-power", type=float, default=None, help="override world.lamp.powerW (exposure, set at M1 and frozen)")
    p.add_argument("--allow-flat-clay", action="store_true", help="build without the word height map")
    p.add_argument("--lookdev", action="store_true", help="128 samples instead of the final 1024")
    p.add_argument("--report", default=os.path.join(root, "review", "build_report.json"))
    p.add_argument("--no-verify", action="store_true")
    p.add_argument("--cache", default=os.path.join(root, "cache"), help="bake_strip.py / bake_dust.py output")
    p.add_argument("--no-caches", action="store_true", help="build without the strip, ball and dust (M0/M1 scene)")
    p.add_argument("--ember-gain", type=float, default=40.0, help="emission strength at ember = 1")
    p.add_argument("--grey", action="store_true", help="the M2 grey materials (grey-box and motion tests)")
    return p.parse_args(argv)


# ------------------------------------------------------------------ helpers
def bl_vec(v) -> mathutils.Vector:
    return mathutils.Vector(to_blender(v).tolist())


def bl_matrix(rot_spec: np.ndarray) -> mathutils.Matrix:
    """A rotation whose columns are axes in spec space -> the same rotation in Blender space."""
    return mathutils.Matrix((SPEC_TO_BLENDER @ rot_spec).tolist())


def link(obj, coll_name):
    for c in obj.users_collection:
        c.objects.unlink(obj)
    bpy.data.collections[coll_name].objects.link(obj)


def principled(name: str, colour_hex: str, roughness: float):
    m = bpy.data.materials.new(name)
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*hex_to_linear(colour_hex), 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    return m


# ------------------------------------------------------------------ scene
def setup_scene(spec, args):
    tl = spec["timeline"]
    sc = bpy.context.scene
    sc.name = "EXP01"
    sc.unit_settings.system = "METRIC"
    sc.unit_settings.scale_length = 1.0  # 1 m = 1 r
    sc.unit_settings.length_unit = "METERS"
    sc.frame_start, sc.frame_end = 0, tl["durationInFrames"] - 1
    sc.render.fps, sc.render.fps_base = tl["fps"], 1.0
    sc.frame_current = 0
    r = sc.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = tl["width"], tl["height"], 100
    r.engine = "CYCLES"
    r.film_transparent = True
    r.use_motion_blur = True
    r.motion_blur_shutter = 0.5
    c = sc.cycles
    c.device = "GPU"  # OptiX / HIP / Metal is chosen in the machine's preferences; CPU if none
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.01
    c.samples = 128 if args.lookdev else 1024
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 8, 4, 4
    c.transmission_bounces, c.volume_bounces = 8, 2
    c.sample_clamp_indirect = 6.0
    c.caustics_reflective = c.caustics_refractive = False
    c.volume_step_rate = 1.0
    c.volume_max_steps = 1024
    c.use_animated_seed = True  # deterministic per frame
    # Colour management: AgX view, Linear Rec.709 working space.
    sc.display_settings.display_device = "sRGB"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0  # frozen at M1: exposure is world.lamp.powerW
    sc.view_settings.gamma = 1.0
    # M3: partial white balance, display-side only (world.lamp.whiteBalanceNote). Grey builds keep the M1/M2 view.
    sc.view_settings.use_white_balance = not args.grey
    if not args.grey:
        sc.view_settings.white_balance_temperature = spec["world"]["lamp"]["viewWhiteBalanceK"]
    # The working space is read-only from Python in 5.3 (set in File > Color Management).
    # A fresh file is Linear Rec.709; check it rather than assume.
    ws = getattr(getattr(bpy.data, "colorspace", None), "working_space", None)
    if ws is not None and ws != "Linear Rec.709":
        raise SystemExit(f"working colour space is {ws!r}; the spec needs 'Linear Rec.709'")
    # World: black, strength 0. All light is motivated. Mist for the mist pass.
    w = bpy.data.worlds.new("WORLD_void")
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0, 0, 0, 1)
    bg.inputs["Strength"].default_value = 0.0
    passes = {layer["name"]: layer for layer in spec["passes"]["layers"]}
    w.mist_settings.start = 2.0
    w.mist_settings.depth = 60.0
    w.mist_settings.falloff = "LINEAR"
    sc.world = w
    assert "Mist" in passes["mist"]["contents"]
    return sc


def setup_collections(sc):
    for name in COLLECTIONS:
        coll = bpy.data.collections.new(name)
        sc.collection.children.link(coll)


# ------------------------------------------------------------------ camera
def build_camera(sc, spec):
    rig = CameraRig(spec["camera"], spec["timeline"], spec["world"])
    data = bpy.data.cameras.new("CAM_main")
    data.sensor_fit = spec["camera"]["sensor"]["fit"]
    data.sensor_width = spec["camera"]["sensor"]["widthMm"]
    data.clip_start, data.clip_end = 0.05, 500.0
    data.dof.use_dof = True
    cam = bpy.data.objects.new("CAM_main", data)
    bpy.data.collections["CAM"].objects.link(cam)
    sc.camera = cam
    cam.rotation_mode = "QUATERNION"
    # One key per frame. LINEAR, not CONSTANT: values at integer frames are exactly camera_math's,
    # and the sub-frame motion that motion blur samples stays continuous (the camera alone blurs).
    prefs = bpy.context.preferences.edit
    old = prefs.keyframe_new_interpolation_type
    prefs.keyframe_new_interpolation_type = "LINEAR"
    prev_q = None
    baked = rig.bake()
    for s in baked:
        q = bl_matrix(s.rotation).to_quaternion()
        if prev_q is not None and q.dot(prev_q) < 0:
            q.negate()
        prev_q = q.copy()
        cam.location = bl_vec(s.position)
        cam.rotation_quaternion = q
        data.lens = s.lens_mm
        data.dof.focus_distance = s.focus_distance
        data.dof.aperture_fstop = s.f_stop
        cam.keyframe_insert("location", frame=s.frame)
        cam.keyframe_insert("rotation_quaternion", frame=s.frame)
        data.keyframe_insert("lens", frame=s.frame)
        data.dof.keyframe_insert("focus_distance", frame=s.frame)
        data.dof.keyframe_insert("aperture_fstop", frame=s.frame)
    prefs.keyframe_new_interpolation_type = old
    return cam, baked


# ------------------------------------------------------------------ lights
def build_lights(sc, spec, args):
    world, tl = spec["world"], Timeline(spec["timeline"])
    lp = world["lamp"]
    S = bl_vec(world["sphere"]["centre"])
    power = args.lamp_power if args.lamp_power is not None else lp["powerW"]
    data = bpy.data.lights.new("L_lamp", type="SPOT")
    data.spot_size = math.radians(lp["spotSizeDeg"])
    data.spot_blend = lp["spotBlend"]
    data.shadow_soft_size = lp["radius"]
    data.color = hex_to_linear(spec["palette"][lp["colour"]])
    lamp = bpy.data.objects.new("L_lamp", data)
    lamp.location = bl_vec(lp["position"])
    lamp.rotation_mode = "QUATERNION"
    aim = bl_vec(lp["aimPoint"]) if "aimPoint" in lp else S  # M1: the word's centre (world.lamp.aimNote)
    lamp.rotation_quaternion = (aim - lamp.location).to_track_quat("-Z", "Y")
    lamp.lightgroup = "LG_lamp"
    bpy.data.collections["LIGHT"].objects.link(lamp)
    prefs = bpy.context.preferences.edit
    old = prefs.keyframe_new_interpolation_type
    prefs.keyframe_new_interpolation_type = "CONSTANT"  # flicker is on twos; never interpolate it
    for f in range(sc.frame_start, sc.frame_end + 1):
        data.energy = power * tl.lamp(f) * tl.flicker(f)
        data.keyframe_insert("energy", frame=f)
    prefs.keyframe_new_interpolation_type = old
    data["power_w"] = power
    if args.grey or args.no_caches:
        # Fallback bounce under the sphere (section 18): present, disabled, as at M1/M2.
        b = bpy.data.lights.new("L_bounce", type="AREA")
        b.size = 2.0
        b.color = hex_to_linear(spec["palette"]["PAPER_DAY"])
        b.energy = 0.0
        bounce = bpy.data.objects.new("L_bounce", b)
        bounce.location = bl_vec([0.0, 0.02, 0.0])
        bounce.lightgroup = "LG_lamp"
        bounce.hide_render = bounce.hide_viewport = True
        bpy.data.collections["LIGHT"].objects.link(bounce)
    return lamp


def _area(name, size, colour, spec):  # noqa: ARG001
    d = bpy.data.lights.new(name, type="AREA")
    d.shape = "DISK"
    d.size = size
    d.color = colour
    ob = bpy.data.objects.new(name, d)
    ob.lightgroup = "LG_lamp"
    ob.rotation_mode = "QUATERNION"
    bpy.data.collections["LIGHT"].objects.link(ob)
    return ob, d


def _light_link(light, receivers):
    """Light linking: the light reaches (and is shadowed by) only these objects."""
    coll = bpy.data.collections.new(f"LL_{light.name}")
    for o in receivers:
        coll.objects.link(o)
    light.light_linking.receiver_collection = coll
    light.light_linking.blocker_collection = coll


def build_bounce_lights(sc, spec, args):
    """M3, section 18 (world.lamp.bounceFallback, world.lamp.clayFill). Both scale with the lamp: lamp(f) x flicker(f).

    L_bounce: the bounce pulse. A disc at the sphere's centre facing down, light-linked to the clay only, energy x the
    baked bounce (cache/bounce.json: the lit, downward-facing albedo of the ball, / its B3 mean).
    L_clay_fill: the lit clay in front of the ball, bouncing onto it. A disc on the clay, distanceR from S towards the
    camera (keyed per frame), aimed at S, light-linked to the strip and dust only.
    """
    world, tl = spec["world"], Timeline(spec["timeline"])
    lp, pal = world["lamp"], spec["palette"]
    S = bl_vec(world["sphere"]["centre"])
    with open(os.path.join(args.cache, "bounce.json"), encoding="utf-8") as fh:
        pulse = json.load(fh)["perFrame"]
    bf, cf = lp["bounceFallback"], lp["clayFill"]
    lamp_c = hex_to_linear(pal[lp["colour"]])

    def lit(token):  # a surface's colour under the lamp, normalised
        c = [a * b for a, b in zip(hex_to_linear(pal[token]), lamp_c)]
        return [x / max(c) for x in c]
    bounce, bd = _area("L_bounce", bf["sizeR"], lit(bf["colour"]), spec)
    bounce.location = S
    bounce.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)  # an area light emits along its -Z: straight down
    fill, fd = _area("L_clay_fill", cf["sizeR"], lit(cf["colour"]), spec)
    cam = sc.camera

    def key():
        for f in range(sc.frame_start, sc.frame_end + 1):
            k = tl.lamp(f) * tl.flicker(f)
            bd.energy = bf["energyW"] * k * pulse[f]
            bd.keyframe_insert("energy", frame=f)
            fd.energy = cf["energyW"] * k
            fd.keyframe_insert("energy", frame=f)
            sc.frame_set(f)
            c = cam.matrix_world.translation
            g = mathutils.Vector((c.x - S.x, c.y - S.y, 0.0)).normalized()
            fill.location = (S.x + g.x * cf["distanceR"], S.y + g.y * cf["distanceR"], cf["heightR"])
            fill.rotation_quaternion = (S - fill.location).to_track_quat("-Z", "Y")
            fill.keyframe_insert("location", frame=f)
            fill.keyframe_insert("rotation_quaternion", frame=f)
        sc.frame_set(0)
    keyed("CONSTANT", key)  # flicker is on twos; never interpolate it
    no_motion_blur(fill)
    clay_objs = [bpy.data.objects[n] for n in ("GEO_clay_far", "GEO_clay_word")]
    _light_link(bounce, clay_objs)
    _light_link(fill, [bpy.data.objects[n] for n in ("GEO_strip", "GEO_dust_points") if n in bpy.data.objects])
    return {"bounce": bf, "clayFill": cf}


# ------------------------------------------------------------------ geometry placeholders
def build_clay(spec, args):
    world = spec["world"]
    clay_mat = principled("M_clay", spec["palette"]["CLAY"], 0.78) if args.grey else materials_m3.clay_material(spec, TEX_DIR)
    size_x, size_z = world["clay"]["size"]
    cx, _, cz = world["clay"]["centre"]
    bpy.ops.mesh.primitive_plane_add(size=1.0)
    far = bpy.context.active_object
    far.name = far.data.name = "GEO_clay_far"
    far.scale = (size_x, size_z, 1.0)
    far.location = bl_vec([cx, -0.002, cz])  # just under the word grid, so the two never z-fight
    far.data.materials.append(clay_mat)
    link(far, "CLAY")
    # The fine grid covers world.word.field exactly, the rectangle the height map was rendered over.
    F = world["word"]["field"]
    x0, x1, z0, z1 = F["xMin"], F["xMax"], F["zMin"], F["zMax"]
    nx = max(2, int(round((x1 - x0) / args.word_grid)))
    nz = max(2, int(round((z1 - z0) / args.word_grid)))
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=nx, y_subdivisions=nz, size=1.0, calc_uvs=True)
    grid = bpy.context.active_object
    grid.name = grid.data.name = "GEO_clay_word"
    # Local +X -> spec +x, local +Y -> Blender +Y = spec -z. UV u = 0 at xMin; v = 1 at local +Y = zMin,
    # and Blender puts an image's first row at v = 1: image row 0 = zMin, as written.
    grid.scale = (x1 - x0, z1 - z0, 1.0)
    grid.location = bl_vec([(x0 + x1) / 2, 0.0, (z0 + z1) / 2])
    grid.data.materials.append(clay_mat)
    link(grid, "CLAY")
    tex_dir = os.path.normpath(os.path.join(HERE, "..", "textures"))
    tex_path = os.path.join(tex_dir, "T_word_height.png")
    side_path = os.path.join(tex_dir, "T_word_height.json")
    grid["word_height_map"] = tex_path
    grid["word_height_map_present"] = os.path.exists(tex_path)
    displace = None
    if os.path.exists(tex_path) and os.path.exists(side_path):
        with open(side_path, encoding="utf-8") as fh:
            side = json.load(fh)
        if side["field"] != F:
            raise SystemExit("T_word_height.json was made for another word.field; rerun make_word_mask.js and heightmap_from_mask.py")
        img = bpy.data.images.load(tex_path, check_existing=True)
        img.name = "T_word_height"
        img.colorspace_settings.name = side["displace"]["colourSpace"]
        tex = bpy.data.textures.new("TX_word_height", type="IMAGE")
        tex.image = img
        tex.extension = "EXTEND"
        tex.use_interpolation = True
        mod = grid.modifiers.new("DISP_word", type="DISPLACE")
        mod.texture = tex
        mod.texture_coords = "UV"
        mod.direction = "Z"  # local Z = spec +Y, the clay's up
        mod.strength = side["displace"]["strength"]
        mod.mid_level = side["displace"]["midLevel"]
        grid.data.shade_smooth()
        displace = {"strength": mod.strength, "mid_level": mod.mid_level, "lo": side["lo"], "hi": side["hi"]}
    elif not args.allow_flat_clay:
        raise SystemExit(f"{tex_path} is missing: run exp01-kuwwirat/tools/make_word_mask.js, then blender/scripts/heightmap_from_mask.py (or pass --allow-flat-clay)")
    return far, grid, (nx + 1) * (nz + 1), displace


def build_anchors_and_air(spec, args):
    world = spec["world"]
    s_anchor = bpy.data.objects.new("S_anchor", None)
    s_anchor.empty_display_type = "SPHERE"
    s_anchor.empty_display_size = world["sphere"]["finalRadius"]
    s_anchor.location = bl_vec(world["sphere"]["centre"])
    bpy.data.collections["SPHERE_FX"].objects.link(s_anchor)
    vol = world["volume"]
    cx, _, cz = world["clay"]["centre"]
    bpy.ops.mesh.primitive_cube_add(size=1.0)
    air = bpy.context.active_object
    air.name = air.data.name = "VOL_air"
    air.location = bl_vec([cx, vol["size"][1] / 2, cz])
    air.scale = (vol["size"][0], vol["size"][2], vol["size"][1])  # Blender X, Y(=spec Z), Z(=spec Y)
    air.data.materials.append(materials_m3.air_material(spec, spec["timeline"]["durationInFrames"]))
    link(air, "AIR")
    return s_anchor, air


# ------------------------------------------------------------------ M2: strip, ball, ember, dust (from the caches)
def cache_ref(path, out_blend):
    """A '//'-relative path from the saved .blend to a cache file."""
    return "//" + os.path.relpath(os.path.abspath(path), os.path.dirname(os.path.abspath(out_blend))).replace(os.sep, "/")


def no_motion_blur(obj):
    obj.cycles.use_motion_blur = False  # stop-motion: the camera alone blurs (section 25.2)


def keyed(prefs_type, fn):
    prefs = bpy.context.preferences.edit
    old = prefs.keyframe_new_interpolation_type
    prefs.keyframe_new_interpolation_type = prefs_type
    try:
        fn()
    finally:
        prefs.keyframe_new_interpolation_type = old


def mesh_cache(obj, path, out_blend):
    mod = obj.modifiers.new("MC_" + obj.name, type="MESH_CACHE")
    mod.cache_format = "PC2"
    mod.filepath = cache_ref(path, out_blend)
    mod.frame_start = 0.0
    mod.frame_scale = 1.0
    mod.interpolation = "NONE"  # on twos where the bake holds; never blend frames
    mod.time_mode = "FRAME"
    mod.play_mode = "SCENE"
    mod.forward_axis, mod.up_axis = "POS_Y", "POS_Z"  # the caches are already in Blender axes
    return mod


def build_strip(spec, args):
    with open(os.path.join(args.cache, "strip_L.json"), encoding="utf-8") as fh:
        meta = json.load(fh)
    rest = read_pc2(os.path.join(args.cache, "strip.pc2"))[0].astype(float)
    n = meta["n_segments"] + 1
    if rest.shape[0] != 3 * n:
        raise SystemExit("strip.pc2 does not match strip_L.json; rebake")
    faces = []
    for i in range(n - 1):
        a = 3 * i
        faces += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    me = bpy.data.meshes.new("GEO_strip")
    me.from_pydata(rest.tolist(), [], faces)
    s_vals = np.repeat(np.linspace(0.0, meta["S_total"], n), 3)
    attr = me.attributes.new("s", "FLOAT", "POINT")  # material coordinate, r (section 19.3)
    attr.data.foreach_set("value", s_vals.astype(np.float32))
    uv = me.uv_layers.new(name="UVMap")
    loop_v = np.empty(len(me.loops), dtype=np.int32)
    me.loops.foreach_get("vertex_index", loop_v)
    u = s_vals[loop_v] / meta["S_total"]
    v = (loop_v % 3) / 2.0
    uv.data.foreach_set("uv", np.column_stack([u, v]).ravel().astype(np.float32))
    me.update()
    me.shade_smooth()
    obj = bpy.data.objects.new("GEO_strip", me)
    bpy.data.collections["STRIP"].objects.link(obj)
    mesh_cache(obj, os.path.join(args.cache, "strip.pc2"), args.out)
    sol = obj.modifiers.new("SOL_paper", type="SOLIDIFY")
    sol.thickness = spec["world"]["strip"]["thickness"]
    sol.offset = 0.0
    sol.use_even_offset = True
    if args.grey:
        me.materials.append(principled("M_grey_paper", spec["palette"]["PAPER_DAY"], 0.85))
    else:
        lp = spec["world"]["lamp"]
        lamp_dir = bl_vec(lp["position"]) - bl_vec(lp["aimPoint"])
        lamp_dir.normalize()
        front, back = materials_m3.strip_materials(spec, TEX_DIR, tuple(lamp_dir))
        # Slot 0, the original faces (up on the clay, outward on the ball, and on the outside of the solidified
        # paper: offset 0 still leaves them at the larger radius): the front. Solidify's shell and rims: the back.
        me.materials.append(front)
        me.materials.append(back)
        sol.material_offset = 1
        sol.material_offset_rim = 1
    # Seam crust (section 19.3): where gathered dust lands along s, smoothed, 0..1.
    with open(os.path.join(args.cache, "dust_attrs.json"), encoding="utf-8") as fh:
        land = np.array(json.load(fh).get("landS", []), float)
    crust = np.zeros(n)
    if land.size:
        grid_s = np.linspace(0.0, meta["S_total"], n)
        crust = np.exp(-0.5 * ((grid_s[:, None] - land[None, :]) / 0.3) ** 2).sum(axis=1)
        crust = np.clip(crust / np.percentile(crust, 95), 0, 1)
    ca = me.attributes.new("crust", "FLOAT", "POINT")
    ca.data.foreach_set("value", np.repeat(crust, 3).astype(np.float32))
    # The shader's drivers (section 19.3): L and s_lift per frame, CONSTANT (they already hold where the bake holds).
    obj["L"] = 0.0
    obj["s_lift"] = 0.0

    def key_drivers():
        for row in meta["frames"]:
            obj["L"] = row["L"]
            obj["s_lift"] = row["s_lift"]
            obj.keyframe_insert('["L"]', frame=row["frame"])
            obj.keyframe_insert('["s_lift"]', frame=row["frame"])
    keyed("CONSTANT", key_drivers)
    no_motion_blur(obj)
    obj["strip_L_json"] = cache_ref(os.path.join(args.cache, "strip_L.json"), args.out)
    return obj, meta


def build_ball(sc, spec, args):
    """S_pivot carries the ball's rotation R(f); the ember seam rides it."""
    with open(os.path.join(args.cache, "sphere_rotation.json"), encoding="utf-8") as fh:
        rot = json.load(fh)
    with open(os.path.join(args.cache, "ember_curve.json"), encoding="utf-8") as fh:
        ember = json.load(fh)
    pivot = bpy.data.objects.new("S_pivot", None)
    pivot.empty_display_type = "ARROWS"
    pivot.empty_display_size = 1.2
    pivot.location = rot["pivot"]
    pivot.rotation_mode = "QUATERNION"
    bpy.data.collections["SPHERE_FX"].objects.link(pivot)

    def key_rotation():
        for row in rot["frames"]:
            pivot.rotation_quaternion = row["quat_wxyz"]
            pivot.keyframe_insert("rotation_quaternion", frame=row["frame"])
    keyed("CONSTANT", key_rotation)  # the bake already holds on twos where it should
    no_motion_blur(pivot)

    cu = bpy.data.curves.new("GEO_ember", type="CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.006  # on the edge itself (bake_strip.py: EMBER_OUTSET)
    cu.bevel_resolution = 2
    sp = cu.splines.new("POLY")
    pts = ember["points"]
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (*q, 1.0)
    if args.grey:
        m = bpy.data.materials.new("M_grey_ember")
        b = next(nd for nd in m.node_tree.nodes if nd.type == "BSDF_PRINCIPLED")
        b.inputs["Base Color"].default_value = (0, 0, 0, 1)
        b.inputs["Emission Color"].default_value = (*hex_to_linear(spec["palette"]["EMBER"]), 1.0)
        strength = b.inputs["Emission Strength"]
    else:
        m, strength = materials_m3.ember_material(spec)
    cu.materials.append(m)
    eo = bpy.data.objects.new("GEO_ember", cu)
    eo.parent = pivot
    eo.lightgroup = "LG_ember"
    bpy.data.collections["SPHERE_FX"].objects.link(eo)
    no_motion_blur(eo)

    def key_ember():
        for f, e in enumerate(ember["ember"]):
            strength.default_value = args.ember_gain * e
            strength.keyframe_insert("default_value", frame=f)
            eo.hide_render = eo.hide_viewport = e <= 1e-6
            eo.keyframe_insert("hide_render", frame=f)
            eo.keyframe_insert("hide_viewport", frame=f)
    keyed("CONSTANT", key_ember)
    return pivot, eo


def _dust_tree(spec, fibre_radius, grey):
    ng = bpy.data.node_groups.new("GN_dust_instances", "GeometryNodeTree")
    ng.interface.new_socket(name="Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket(name="Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, L = ng.nodes, ng.links
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    join = N.new("GeometryNodeJoinGeometry")
    kind = N.new("GeometryNodeInputNamedAttribute"); kind.data_type = "INT"; kind.inputs["Name"].default_value = "kind"
    scl = N.new("GeometryNodeInputNamedAttribute"); scl.data_type = "FLOAT_VECTOR"; scl.inputs["Name"].default_value = "scale3"
    rot = N.new("GeometryNodeInputNamedAttribute"); rot.data_type = "FLOAT_VECTOR"; rot.inputs["Name"].default_value = "rot"
    pal = spec["palette"]
    shapes = []
    mats = ([principled("M_dust_grain", pal["CLAY_BURR"], 0.9), principled("M_dust_fibre", pal["PAPER_DAY"], 0.8),
             principled("M_dust_ink", pal["INK_NIGHT"], 0.15)] if grey else materials_m3.dust_materials(spec))
    g = N.new("GeometryNodeMeshIcoSphere"); g.inputs["Radius"].default_value = 0.5; g.inputs["Subdivisions"].default_value = 1
    shapes.append((g.outputs["Mesh"], mats[0]))
    c = N.new("GeometryNodeMeshCylinder"); c.inputs["Vertices"].default_value = 6
    c.inputs["Radius"].default_value = 1.0; c.inputs["Depth"].default_value = 1.0
    shapes.append((c.outputs["Mesh"], mats[1]))
    d = N.new("GeometryNodeMeshUVSphere"); d.inputs["Segments"].default_value = 12; d.inputs["Rings"].default_value = 6
    d.inputs["Radius"].default_value = 0.5
    shapes.append((d.outputs["Mesh"], mats[2]))
    for k, (mesh_out, mat) in enumerate(shapes):
        sm = N.new("GeometryNodeSetMaterial"); sm.inputs["Material"].default_value = mat
        L.new(mesh_out, sm.inputs["Geometry"])
        cmp = N.new("FunctionNodeCompare"); cmp.data_type = "INT"; cmp.operation = "EQUAL"
        ints = [i for i in cmp.inputs if i.type == "INT"]
        L.new(kind.outputs["Attribute"], ints[0]); ints[1].default_value = k
        iop = N.new("GeometryNodeInstanceOnPoints")
        L.new(gi.outputs[0], iop.inputs["Points"])
        L.new(cmp.outputs["Result"], iop.inputs["Selection"])
        L.new(sm.outputs["Geometry"], iop.inputs["Instance"])
        L.new(rot.outputs["Attribute"], iop.inputs["Rotation"])
        L.new(scl.outputs["Attribute"], iop.inputs["Scale"])
        L.new(iop.outputs["Instances"], join.inputs["Geometry"])
    L.new(join.outputs["Geometry"], go.inputs[0])
    return ng


def build_dust(spec, args):
    with open(os.path.join(args.cache, "dust_attrs.json"), encoding="utf-8") as fh:
        at = json.load(fh)
    rest = read_pc2(os.path.join(args.cache, "dust.pc2"))[0].astype(float)
    me = bpy.data.meshes.new("GEO_dust_points")
    me.from_pydata(rest.tolist(), [], [])
    kind = np.array(at["kind"], np.int32)
    size = np.array(at["size"], float)
    # Unit shapes scaled per point: grains and droplets a little uneven, fibres long and thin.
    rng = np.random.default_rng(seed_int(spec["world"]["dust"]["attrSeed"] + "-shape"))
    squash = 0.7 + 0.3 * rng.random((len(size), 3))
    scale3 = size[:, None] * squash
    fib = kind == 1
    scale3[fib] = np.column_stack([np.full(fib.sum(), at["fibreRadius"])] * 2 + [size[fib]])
    for name, typ, vals, field in (("kind", "INT", kind, "value"), ("scale3", "FLOAT_VECTOR", scale3.astype(np.float32), "vector"),
                                   ("rot", "FLOAT_VECTOR", np.array(at["rotation"], np.float32), "vector")):
        a = me.attributes.new(name, typ, "POINT")
        a.data.foreach_set(field, np.ascontiguousarray(vals).ravel())
    obj = bpy.data.objects.new("GEO_dust_points", me)
    bpy.data.collections["DUST"].objects.link(obj)
    mesh_cache(obj, os.path.join(args.cache, "dust.pc2"), args.out)
    gn = obj.modifiers.new("GN_dust_instances", type="NODES")
    gn.node_group = _dust_tree(spec, at["fibreRadius"], args.grey)
    no_motion_blur(obj)
    return obj, int(kind.size)


def build_motion(sc, spec, args):
    need = ["strip.pc2", "strip_L.json", "sphere_rotation.json", "ember_curve.json", "dust.pc2", "dust_attrs.json"]
    missing = [n for n in need if not os.path.exists(os.path.join(args.cache, n))]
    if missing:
        raise SystemExit(f"missing caches in {args.cache}: {missing}. Run bake_strip.py and bake_dust.py (or pass --no-caches)")
    strip, meta = build_strip(spec, args)
    pivot, ember = build_ball(sc, spec, args)
    dust, n_dust = build_dust(spec, args)
    return {"strip_vertices": len(strip.data.vertices), "strip_segments": meta["n_segments"], "dust_points": n_dust,
            "mesh_cache": {o.name: o.modifiers[0].filepath for o in (strip, dust)},
            "ember_points": len(ember.data.splines[0].points), "pivot_keys": sc.frame_end - sc.frame_start + 1}


# ------------------------------------------------------------------ view layers
def setup_view_layers(sc):
    vl = sc.view_layers[0]
    vl.name = "VL_world"
    vl.use_pass_combined = True
    vl.use_pass_mist = True
    vl.use_pass_z = True
    aov = vl.aovs.add()
    aov.name, aov.type = "flat", "VALUE"
    for g in ("LG_lamp", "LG_ember"):
        vl.lightgroups.add(name=g)
    vl.layer_collection.children["AIR"].exclude = True
    vv = sc.view_layers.new("VL_volume")
    vv.use_pass_combined = True
    for name in COLLECTIONS:
        lc = vv.layer_collection.children[name]
        if name == "AIR":
            lc.exclude = False
        elif name not in ("CAM", "LIGHT"):
            lc.holdout = True
    # TODO(M3/M4): compositor File Output nodes writing world/volume/ember/matte/mist PNGs
    # and the multilayer EXR to remotion/public/exp01/blender/v<NNN>/ (spec/passes.json).
    return vl, vv


# ------------------------------------------------------------------ verification
def verify_camera(sc, cam, baked):
    worst_pos = worst_rot = worst_lens = 0.0
    for f in list(range(sc.frame_start, sc.frame_end + 1, 7)) + REVIEW_FRAMES:
        sc.frame_set(f)
        s = baked[f]
        mw = cam.matrix_world
        worst_pos = max(worst_pos, (mw.translation - bl_vec(s.position)).length)
        want = bl_matrix(s.rotation)
        got = mw.to_3x3().normalized()
        worst_rot = max(worst_rot, max(abs(got[i][j] - want[i][j]) for i in range(3) for j in range(3)))
        worst_lens = max(worst_lens, abs(cam.data.lens - s.lens_mm))
    ok = worst_pos < 1e-4 and worst_rot < 1e-4 and worst_lens < 1e-4
    return {"ok": ok, "maxPositionError": worst_pos, "maxRotationError": worst_rot, "maxLensErrorMm": worst_lens}


def main():
    args = parse_args()
    version = tuple(bpy.app.version[:2])
    if version != BLENDER_SERIES:
        print(f"WARNING: built with Blender {bpy.app.version_string}; the pin is {BLENDER_SERIES[0]}.{BLENDER_SERIES[1]}.x")
    spec = load_spec(args.spec)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = setup_scene(spec, args)
    setup_collections(sc)
    cam, baked = build_camera(sc, spec)
    lamp = build_lights(sc, spec, args)
    _, _, grid_verts, displace = build_clay(spec, args)
    build_anchors_and_air(spec, args)
    motion = None if args.no_caches else build_motion(sc, spec, args)
    bounce_lights = None if (args.grey or args.no_caches) else build_bounce_lights(sc, spec, args)
    vl, vv = setup_view_layers(sc)
    sc["exp01_spec_dir"] = os.path.relpath(args.spec, os.path.dirname(os.path.abspath(args.out)))
    sc["exp01_milestone"] = "M1 grey-box" if args.no_caches else ("M2 strip and dust caches" if args.grey else "M3 look-dev")
    report = {
        "blender": bpy.app.version_string,
        "pin": open(os.path.join(HERE, "..", "BLENDER_VERSION"), encoding="utf-8").read().strip(),
        "frames": [sc.frame_start, sc.frame_end],
        "fps": sc.render.fps / sc.render.fps_base,
        "resolution": [sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage],
        "units": {"system": sc.unit_settings.system, "scale_length": sc.unit_settings.scale_length},
        "engine": sc.render.engine,
        "cycles": {
            "samples": sc.cycles.samples, "adaptive_threshold": sc.cycles.adaptive_threshold,
            "denoiser": sc.cycles.denoiser, "bounces": [sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.glossy_bounces,
                                                         sc.cycles.transmission_bounces, sc.cycles.volume_bounces],
            "clamp_indirect": sc.cycles.sample_clamp_indirect, "animated_seed": sc.cycles.use_animated_seed,
        },
        "film_transparent": sc.render.film_transparent,
        "motion_blur": [sc.render.use_motion_blur, sc.render.motion_blur_shutter],
        "colour": {
            "display": sc.display_settings.display_device, "view": sc.view_settings.view_transform,
            "look": sc.view_settings.look, "exposure": sc.view_settings.exposure, "gamma": sc.view_settings.gamma,
            "working_space": getattr(getattr(bpy.data, "colorspace", None), "working_space", "n/a"),
        },
        "collections": {c.name: sorted(o.name for o in c.objects) for c in bpy.data.collections},
        "view_layers": {
            v.name: {
                "lightgroups": [g.name for g in v.lightgroups], "aovs": [a.name for a in v.aovs],
                "excluded": [lc.name for lc in v.layer_collection.children if lc.exclude],
                "holdout": [lc.name for lc in v.layer_collection.children if lc.holdout],
                "mist": v.use_pass_mist,
            }
            for v in sc.view_layers
        },
        "camera_keys": len(baked),
        "lamp_energy_at_review_frames": {},
        "word_grid": {"spacing_r": args.word_grid, "vertices": grid_verts, "displace": displace},
        "lamp_power_w": lamp.data["power_w"],
        "motion": motion,
        "materials": "grey (M2)" if args.grey else "M3 (materials_m3.py)",
        "ember_gain": args.ember_gain,
        "bounce_lights": bounce_lights,
        "todo": ["M3/M4 compositor File Outputs per spec/passes.json"],
    }
    if not args.no_verify:
        report["camera_verification"] = verify_camera(sc, cam, baked)
    for f in REVIEW_FRAMES:
        sc.frame_set(f)
        report["lamp_energy_at_review_frames"][f] = round(lamp.data.energy, 3)
    sc.frame_set(0)
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.out), compress=True)
    if args.report:
        os.makedirs(os.path.dirname(os.path.abspath(args.report)), exist_ok=True)
        with open(args.report, "w", encoding="utf-8", newline="\n") as fh:
            json.dump(report, fh, indent=1, sort_keys=True)
            fh.write("\n")
    print(json.dumps({"saved": os.path.abspath(args.out), "camera_verification": report.get("camera_verification")}, indent=1))
    if not args.no_verify and not report["camera_verification"]["ok"]:
        raise SystemExit("camera bake does not match camera_math.py")


if __name__ == "__main__":
    main()
