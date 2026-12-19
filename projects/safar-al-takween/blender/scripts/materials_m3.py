"""M3 materials: the Cycles node recipes of ART_DIRECTION.md section 19. Imported by build_scene.py.

Every colour comes from spec/palette.json (linear). Every texture comes from blender/textures, made by the
numpy scripts (heightmap_from_mask.py, bake_strip.py, paint_strip.py). Nothing here is random at render time.
"""
from __future__ import annotations

import json
import os

import bpy

from spec_io import hex_to_linear


class Nodes:
    """A little node-building helper: nodes by type, links by socket, positions ignored."""

    def __init__(self, mat):
        self.nt = mat.node_tree
        for n in list(self.nt.nodes):
            if n.type != "OUTPUT_MATERIAL":
                self.nt.nodes.remove(n)
        self.out = next(n for n in self.nt.nodes if n.type == "OUTPUT_MATERIAL")
        self.out.target = "CYCLES"

    def new(self, kind, **props):
        n = self.nt.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        self.nt.links.new(a, b)

    def math(self, op, a, b=None, clamp=False):
        n = self.new("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                self.link(v, n.inputs[i])
        return n.outputs[0]

    def map_range(self, value, a, b, c, d, interp="LINEAR"):
        n = self.new("ShaderNodeMapRange", interpolation_type=interp, clamp=True)
        for sock, v in zip(("Value", "From Min", "From Max", "To Min", "To Max"), (value, a, b, c, d)):
            if isinstance(v, (int, float)):
                n.inputs[sock].default_value = v
            else:
                self.link(v, n.inputs[sock])
        return n.outputs["Result"]

    def attr(self, name, kind="GEOMETRY", out="Fac"):
        n = self.new("ShaderNodeAttribute", attribute_type=kind, attribute_name=name)
        return n.outputs[out]

    def rgb(self, colour):
        n = self.new("ShaderNodeRGB")
        n.outputs[0].default_value = (*colour, 1.0)
        return n.outputs[0]

    def mix_rgb(self, fac, a, b, blend="MIX"):
        n = self.new("ShaderNodeMix", data_type="RGBA", blend_type=blend, clamp_result=True)
        for sock, v in ((0, fac), (6, a), (7, b)):
            if isinstance(v, (int, float)):
                n.inputs[sock].default_value = v
            elif isinstance(v, tuple):
                n.inputs[sock].default_value = (*v, 1.0) if len(v) == 3 else v
            else:
                self.link(v, n.inputs[sock])
        return n.outputs[2]

    def mix_shader(self, fac, a, b):
        n = self.new("ShaderNodeMixShader")
        if isinstance(fac, (int, float)):
            n.inputs[0].default_value = fac
        else:
            self.link(fac, n.inputs[0])
        self.link(a, n.inputs[1])
        self.link(b, n.inputs[2])
        return n.outputs[0]

    def image(self, path, colour_space, extension="EXTEND", interp="Linear"):
        img = bpy.data.images.load(path, check_existing=True)
        img.colorspace_settings.name = colour_space
        return self.new("ShaderNodeTexImage", image=img, extension=extension, interpolation=interp)


def lin(spec, token):
    return hex_to_linear(spec["palette"][token])


# ------------------------------------------------------------------ strip (19.3)
def strip_materials(spec, tex_dir, lamp_dir):
    """M_strip (the front: ink and paper) and M_strip_back (bare paper, and the rims).

    Section 19.3 picks the face with Geometry > Backfacing. On a solidified strip both shells face the camera, so
    the face is the material slot instead: the original faces (up on the clay, outward on the ball, and the outer
    side of the solidified paper) are the front, slot 0; Solidify's shell and rims take slot 1 (material offsets 1),
    the back. Returns (front, back)."""
    st = spec["world"]["strip"]
    width = st["width"]
    front_path = os.path.join(tex_dir, "T_strip_front.png")
    relief_path = os.path.join(tex_dir, "T_strip_relief.png")
    for pth in (front_path, relief_path):
        if not os.path.exists(pth):
            raise SystemExit(f"{pth} is missing: run blender/scripts/paint_strip.py")
    mats = []
    for face in ("front", "back"):
        m = bpy.data.materials.new("M_strip" if face == "front" else "M_strip_back")
        N = Nodes(m)
        s = N.attr("s")
        s_lift = N.attr("s_lift", "OBJECT")
        L = N.attr("L", "OBJECT")
        uv = N.new("ShaderNodeUVMap", uv_map="UVMap").outputs["UV"]
        sep = N.new("ShaderNodeSeparateXYZ")
        N.link(uv, sep.inputs[0])
        v_r = N.math("MULTIPLY", sep.outputs["Y"], width)  # r across, from the left edge
        # lift = 1 - smoothstep(s_lift - liftOffLength, s_lift, s): 1 lifted (body), 0 on the clay (drawn).
        lift = N.map_range(s, N.math("SUBTRACT", s_lift, st["liftOffLength"]), s_lift, 1.0, 0.0, "SMOOTHSTEP")

        tex = N.image(front_path, "sRGB")
        N.link(uv, tex.inputs["Vector"])
        rel = N.image(relief_path, "Non-Color")
        N.link(uv, rel.inputs["Vector"])
        relief = rel.outputs["Color"] if face == "front" else N.math("SUBTRACT", 1.0, rel.outputs["Color"])
        if face == "front":
            albedo = tex.outputs["Color"]
        else:
            fib = N.new("ShaderNodeTexNoise", noise_dimensions="3D")
            fib.inputs["Scale"].default_value = 0.6
            fib.inputs["Detail"].default_value = 3.0
            cxyz = N.new("ShaderNodeCombineXYZ")
            N.link(s, cxyz.inputs["X"])
            N.link(v_r, cxyz.inputs["Y"])
            N.link(cxyz.outputs[0], fib.inputs["Vector"])
            mott = N.map_range(fib.outputs["Fac"], 0.3, 0.7, 0.96, 1.04)
            albedo = N.mix_rgb(1.0, N.rgb(lin(spec, "PAPER_DAY")), mott, "MULTIPLY")

        # Seam crust: CLAY_BURR within 0.04 r of the edges, where gathered dust landed and is already wound.
        crust = N.attr("crust")
        wound = N.math("LESS_THAN", s, L)
        edge_d = N.math("MINIMUM", v_r, N.math("SUBTRACT", width, v_r))
        edge = N.map_range(edge_d, 0.0, 0.04, 1.0, 0.0, "SMOOTHSTEP")
        crust_w = N.math("MULTIPLY", N.math("MULTIPLY", crust, wound), N.math("MULTIPLY", edge, 0.85), clamp=True)
        albedo = N.mix_rgb(crust_w, albedo, N.rgb(lin(spec, "CLAY_BURR")))

        # Paper fibre on top of the painted relief.
        fibre = N.new("ShaderNodeTexNoise", noise_dimensions="3D")
        fibre.inputs["Scale"].default_value = 140.0
        fibre.inputs["Detail"].default_value = 2.0
        fx = N.new("ShaderNodeCombineXYZ")
        N.link(s, fx.inputs["X"])
        N.link(N.math("MULTIPLY", v_r, 3.0), fx.inputs["Y"])
        N.link(fx.outputs[0], fibre.inputs["Vector"])
        height = N.math("ADD", relief, N.math("MULTIPLY", fibre.outputs["Fac"], 0.35))
        bump = N.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.35
        bump.inputs["Distance"].default_value = 0.0015
        N.link(height, bump.inputs["Height"])

        # Drawn: lit evenly (normal = the constant direction to the lamp), no form shading, still shadowed.
        flat = N.new("ShaderNodeBsdfDiffuse")
        N.link(albedo, flat.inputs["Color"])
        ldir = N.new("ShaderNodeCombineXYZ")
        for i, c in enumerate(lamp_dir):
            ldir.inputs[i].default_value = c
        N.link(ldir.outputs[0], flat.inputs["Normal"])
        # Body: fibrous paper, thin-walled; light passes where there is no ink.
        body = N.new("ShaderNodeBsdfPrincipled")
        N.link(albedo, body.inputs["Base Color"])
        body.inputs["Roughness"].default_value = 0.85
        body.inputs["Sheen Weight"].default_value = 0.1
        body.inputs["Specular IOR Level"].default_value = 0.2  # matte paper: the default 0.5 gave a glassy Fresnel rim
        N.link(bump.outputs["Normal"], body.inputs["Normal"])
        trans = N.new("ShaderNodeBsdfTranslucent")
        N.link(albedo, trans.inputs["Color"])
        N.link(bump.outputs["Normal"], trans.inputs["Normal"])
        body_mix = N.mix_shader(0.25, body.outputs[0], trans.outputs[0])
        shaded = N.mix_shader(lift, flat.outputs[0], body_mix)
        cut = N.new("ShaderNodeBsdfTransparent")
        final = N.mix_shader(tex.outputs["Alpha"], cut.outputs[0], shaded)  # the deckle, on both faces
        N.link(final, N.out.inputs["Surface"])
        aov = N.new("ShaderNodeOutputAOV", aov_name="flat")
        N.link(N.math("SUBTRACT", 1.0, lift), aov.inputs["Value"])
        mats.append(m)
    return mats


# ------------------------------------------------------------------ clay (19.1)
def clay_material(spec, tex_dir):
    m = bpy.data.materials.new("M_clay")
    N = Nodes(m)
    geo = N.new("ShaderNodeNewGeometry")
    sep = N.new("ShaderNodeSeparateXYZ")
    N.link(geo.outputs["Position"], sep.inputs[0])
    big = N.new("ShaderNodeTexNoise", noise_dimensions="3D")
    big.inputs["Scale"].default_value = 0.15
    big.inputs["Detail"].default_value = 3.0
    N.link(geo.outputs["Position"], big.inputs["Vector"])
    value = N.map_range(big.outputs["Fac"], 0.3, 0.7, 0.94, 1.06)  # +-6% value
    k = spec["world"]["clay"].get("albedoScale", 1.0)  # v002: darker land (world.clay.albedoNote)
    albedo = N.mix_rgb(1.0, N.rgb(tuple(c * k for c in lin(spec, "CLAY"))), value, "MULTIPLY")
    # Burrs: the clay pushed above the plane by the pressing (Blender Z is the clay's up).
    burr = N.map_range(sep.outputs["Z"], 0.02, 0.08, 0.0, 1.0, "SMOOTHSTEP")
    # Trail: where the tail lay (T_trail, row 0 = zMin; spec z = -Blender Y).
    with open(os.path.join(tex_dir, "T_trail.json"), encoding="utf-8") as fh:
        tr = json.load(fh)
    F = tr["field"]
    u = N.math("DIVIDE", N.math("SUBTRACT", sep.outputs["X"], F["xMin"]), F["xMax"] - F["xMin"])
    v = N.math("ADD", 1.0, N.math("DIVIDE", N.math("ADD", sep.outputs["Y"], F["zMin"]), F["zMax"] - F["zMin"]))
    uvt = N.new("ShaderNodeCombineXYZ")
    N.link(u, uvt.inputs["X"])
    N.link(v, uvt.inputs["Y"])
    trail_img = N.image(os.path.join(tex_dir, tr["file"]), "Non-Color", extension="CLIP")
    N.link(uvt.outputs[0], trail_img.inputs["Vector"])
    trail = trail_img.outputs["Color"]
    albedo = N.mix_rgb(N.math("MULTIPLY", trail, 0.08), albedo, N.rgb((1, 1, 1)), "SCREEN")  # lightened ~8%
    rough = N.math("ADD", N.math("SUBTRACT", 0.78, N.math("MULTIPLY", burr, 0.16)), N.math("MULTIPLY", trail, 0.08))
    # Fine grain, and faint dry cracks.
    fine = N.new("ShaderNodeTexNoise", noise_dimensions="3D")
    fine.inputs["Scale"].default_value = 40.0
    fine.inputs["Detail"].default_value = 4.0
    N.link(geo.outputs["Position"], fine.inputs["Vector"])
    vor = N.new("ShaderNodeTexVoronoi", voronoi_dimensions="3D", feature="DISTANCE_TO_EDGE")
    vor.inputs["Scale"].default_value = 1.3
    N.link(geo.outputs["Position"], vor.inputs["Vector"])
    crack = N.map_range(vor.outputs["Distance"], 0.0, 0.015, 1.0, 0.0, "SMOOTHSTEP")
    height = N.math("SUBTRACT", N.math("MULTIPLY", fine.outputs["Fac"], 0.5), N.math("MULTIPLY", crack, 0.35))
    bump = N.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.2
    bump.inputs["Distance"].default_value = 0.004
    N.link(height, bump.inputs["Height"])
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    N.link(albedo, bsdf.inputs["Base Color"])
    N.link(rough, bsdf.inputs["Roughness"])
    N.link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Specular IOR Level"].default_value = spec["world"]["clay"].get("specular", 0.5)  # v002: matte
    N.link(bsdf.outputs[0], N.out.inputs["Surface"])
    aov = N.new("ShaderNodeOutputAOV", aov_name="flat")
    aov.inputs["Value"].default_value = 0.0
    return m


# ------------------------------------------------------------------ dust (19.4)
def dust_materials(spec):
    out = []
    m = bpy.data.materials.new("M_dust_grain")
    N = Nodes(m)
    rnd = N.new("ShaderNodeObjectInfo").outputs["Random"]
    b = N.new("ShaderNodeBsdfPrincipled")
    N.link(N.mix_rgb(1.0, N.rgb(lin(spec, "CLAY_BURR")), N.map_range(rnd, 0, 1, 0.9, 1.1), "MULTIPLY"), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.9
    N.link(b.outputs[0], N.out.inputs["Surface"])
    out.append(m)
    m = bpy.data.materials.new("M_dust_fibre")
    N = Nodes(m)
    d = N.new("ShaderNodeBsdfDiffuse")
    d.inputs["Color"].default_value = (*lin(spec, "PAPER_DAY"), 1)
    t = N.new("ShaderNodeBsdfTranslucent")
    t.inputs["Color"].default_value = (*lin(spec, "PAPER_DAY"), 1)
    N.link(N.mix_shader(0.5, d.outputs[0], t.outputs[0]), N.out.inputs["Surface"])
    out.append(m)
    m = bpy.data.materials.new("M_dust_ink")
    N = Nodes(m)
    b = N.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (*lin(spec, "INK_NIGHT"), 1)
    b.inputs["Roughness"].default_value = 0.15
    N.link(b.outputs[0], N.out.inputs["Surface"])
    out.append(m)
    return out


# ------------------------------------------------------------------ ember (19.5)
def ember_material(spec):
    m = bpy.data.materials.new("M_ember")
    N = Nodes(m)
    e = N.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*lin(spec, "EMBER"), 1)
    N.link(e.outputs[0], N.out.inputs["Surface"])
    return m, e.inputs["Strength"]


# ------------------------------------------------------------------ air (18, 19.6)
def air_material(spec, n_frames):
    vol = spec["world"]["volume"]
    m = bpy.data.materials.new("M_air")
    N = Nodes(m)
    geo = N.new("ShaderNodeNewGeometry")
    nz = N.new("ShaderNodeTexNoise", noise_dimensions="4D")
    nz.inputs["Scale"].default_value = 0.08
    nz.inputs["Detail"].default_value = 3.0
    N.link(geo.outputs["Position"], nz.inputs["Vector"])
    # W = frame x 0.002: keyed, linear, so the drift is exact at every frame.
    w = nz.inputs["W"]
    prefs = bpy.context.preferences.edit
    old = prefs.keyframe_new_interpolation_type
    prefs.keyframe_new_interpolation_type = "LINEAR"
    for f in (0, n_frames - 1):
        w.default_value = f * 0.002
        w.keyframe_insert("default_value", frame=f)
    prefs.keyframe_new_interpolation_type = old
    # Patchy: most of the air is nearly clear; denser drifts where the noise is high (dust, not fog).
    dens = N.map_range(nz.outputs["Fac"], 0.45, 0.72, vol["density"][0], vol["density"][1], "SMOOTHSTEP")
    sxyz = N.new("ShaderNodeSeparateXYZ")
    N.link(geo.outputs["Position"], sxyz.inputs["Vector"])
    band = vol["band"]  # v002: a band behind the action (world.volume.bandNote); spec x = Blender X, spec -z = Blender Y

    def window(value, e):
        rise = N.map_range(value, e[0], e[1], 0.0, 1.0, "SMOOTHSTEP")
        fall = N.map_range(value, e[2], e[3], 1.0, 0.0, "SMOOTHSTEP")
        return N.math("MULTIPLY", rise, fall)

    shape = N.math("MULTIPLY", window(sxyz.outputs["Z"], band["heightR"]), window(sxyz.outputs["Y"], band["behindR"]))
    shape = N.math("MULTIPLY", shape, window(sxyz.outputs["X"], band["acrossR"]))
    dens = N.math("MULTIPLY", dens, shape)
    # Out over the ascent (world.volume.fadeOut): a keyed factor, linear.
    fade = N.new("ShaderNodeValue")
    fade.label = "air fade"
    f0, f1 = vol["fadeOut"]
    prefs.keyframe_new_interpolation_type = "LINEAR"
    for f, val in ((f0, 1.0), (f1, 0.0)):
        fade.outputs[0].default_value = val
        fade.outputs[0].keyframe_insert("default_value", frame=f)
    prefs.keyframe_new_interpolation_type = old
    dens = N.math("MULTIPLY", dens, fade.outputs[0])
    pv = N.new("ShaderNodeVolumePrincipled")
    N.link(dens, pv.inputs["Density"])
    pv.inputs["Anisotropy"].default_value = vol["anisotropy"]
    lamp = lin(spec, "LAMP")
    mean = sum(lamp) / 3
    pv.inputs["Color"].default_value = (*[mean + 0.2 * (c - mean) for c in lamp], 1.0)  # LAMP at 20% saturation
    N.link(pv.outputs["Volume"], N.out.inputs["Volume"])
    return m
