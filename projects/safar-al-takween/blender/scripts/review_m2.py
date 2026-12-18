"""M2 review: the gate in numbers (ART_DIRECTION.md section 27), from the caches themselves.

    python3 blender/scripts/review_m2.py      (system Python with numpy + PIL; after bake_*.py and render_greybox.py)

Gate lines and what measures them
- "The winding reads as being around nothing": the nearest geometry to S each frame (strip, dust), and the
  first surface a camera ray through S meets (render_greybox.py's report). Nothing may sit inside the layers.
- "The seam lands level by f252": the seam plane's tilt from level, per frame from the tuck.
- "Nothing pops": the largest vertex step per update (at wind.cadence while winding, ones in the settle) against the
  steps either side; the ball's turn per update; dust teleports; holds where there should be holds.
- "All travel is right to left": screen-space motion (the world's own, through the camera of that frame) of the
  tail on the clay, the top of the ball, free dust and dust in flight, weighted by distance travelled.
Writes review/m2/m2_gate.json, motion_m2.svg (rasterise with svg_to_jpg.mjs) and contact_m2.jpg.
"""
from __future__ import annotations

import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cache_io import read_pc2, write_json  # noqa: E402
from camera_math import CameraRig  # noqa: E402
from spec_io import SPEC_TO_BLENDER, load_spec  # noqa: E402
from strip_math import StripRig  # noqa: E402

ROOT = os.path.normpath(os.path.join(HERE, ".."))
CACHE = os.path.join(ROOT, "cache")
OUT = os.path.join(ROOT, "review", "m2")
PANELS = os.path.normpath(os.path.join(ROOT, "..", "exp01-kuwwirat", "storyboard", "panels"))
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BEATS = [("B0", 0, 47), ("B1", 48, 107), ("B2", 108, 167), ("B3", 168, 239), ("B4", 240, 269), ("B5", 270, 335)]
POP_RATIO, POP_FLOOR = 3.0, 0.05  # a step 3x the larger of its neighbours, and over 0.05 r, is a pop


def to_spec(p_bl):
    return np.asarray(p_bl) @ SPEC_TO_BLENDER  # inverse of to_blender for row vectors (orthogonal)


def project(sample, P, w=1920, h=1080):
    d = (P - sample.position) @ sample.rotation
    z = -d[:, 2]
    fx = sample.lens_mm / 36.0 * w
    with np.errstate(divide="ignore", invalid="ignore"):
        return np.column_stack([w / 2 + fx * d[:, 0] / z, h / 2 - fx * d[:, 1] / z]), z > 0


def angle_of(R):
    return math.degrees(math.acos(max(-1.0, min(1.0, (np.trace(R) - 1) / 2))))


def main():
    spec = load_spec()
    rig = StripRig(spec)
    cam = CameraRig(spec["camera"], spec["timeline"], spec["world"])
    strip = to_spec(read_pc2(os.path.join(CACHE, "strip.pc2")).astype(float))
    dust = to_spec(read_pc2(os.path.join(CACHE, "dust.pc2")).astype(float))
    nF = strip.shape[0]
    tuck, s0, s1 = rig.tuck, rig.settle_start, rig.settle_end
    gate = {}

    # ---- around nothing
    near = []
    for f in range(nF):
        ds = np.linalg.norm(strip[f] - rig.S, axis=1).min()
        dd = np.linalg.norm(dust[f] - rig.S, axis=1).min()
        near.append((f, float(ds), float(dd)))
    wind_frames = [n for n in near if 120 <= n[0] < tuck]
    gate["aroundNothing"] = {
        "nearestStripToS_r_min_while_winding": round(min(n[1] for n in wind_frames), 4),
        "nearestDustToS_r_min": round(min(n[2] for n in near), 4),
        "innermostLayerRadius_r": rig.rho0,
        "note": "Nothing but the strip's own layers is ever within the innermost layer radius of S: there is no core.",
    }
    rep_path = os.path.join(OUT, "greybox_report.json")
    if os.path.exists(rep_path):
        rep = json.load(open(rep_path, encoding="utf-8"))
        gate["aroundNothing"]["rayThroughS"] = {f: v["ray_through_S_first_hit"] for f, v in rep["frames"].items()}

    # ---- seam level
    tilt = []
    for f in range(tuck, nF):
        n = rig.R_of(f) @ rig.seam_axis_local()
        tilt.append((f, math.degrees(math.acos(max(-1.0, min(1.0, float(n[1])))))))
    monotone = all(b <= a + 1e-9 for (_, a), (_, b) in zip(tilt, tilt[1:]))
    gate["seamLevel"] = {"tiltDeg": {f: round(t, 4) for f, t in tilt if f in (228, 232, 236, 240, 244, 248, 250, 251, 252, 270, 335)},
                         "maxTiltFrom252Deg": round(max(t for f, t in tilt if f >= s1), 6), "monotone": monotone}

    # ---- pops and holds
    k = 2 if rig.tl.wind_cadence == "twos" else 1  # the winding's frames per update (wind.cadence)
    wind_start = next(f for f in range(nF) if rig.L_of(f) > 0)
    updates = [f for f in range(1, nF) if (f < s0 and f % k == 0) or (s0 <= f)]
    step = {f: float(np.linalg.norm(strip[f] - strip[f - (k if f < s0 else 1)], axis=1).max()) for f in updates}
    pops = []
    ks = sorted(step)
    for i, f in enumerate(ks):
        nb = [step[ks[j]] for j in (i - 2, i - 1, i + 1, i + 2) if 0 <= j < len(ks)]
        if step[f] > POP_FLOOR and step[f] > POP_RATIO * max(nb):
            pops.append({"frame": f, "step_r": round(step[f], 4), "neighbours_max_r": round(max(nb), 4)})
    # On twos, every odd frame holds until the settle. On ones the winding moves every frame, but what comes
    # before it (the tip breath, the peel) is still on twos: odd frames hold until the winding starts.
    held = [f for f in range(1, s0 if k == 2 else wind_start) if f % 2 == 1 and not np.array_equal(strip[f], strip[f - 1])]
    still = [f for f in range(s1 + 1, nF) if not (np.array_equal(strip[f], strip[s1]) and np.array_equal(dust[f], dust[s1]))]
    turn = []
    for f in range(122, nF):
        prev = f - k if f <= s0 else f - 1
        turn.append((f, angle_of(rig.R_of(f) @ rig.R_of(prev).T)))
    turn_upd = [(f, a) for f, a in turn if a > 0]
    peak_turn = max(turn_upd, key=lambda t: t[1])
    dstep = np.linalg.norm(np.diff(dust, axis=0), axis=2)  # (nF-1, n)
    free = slice(rig.dust_captured, None)
    gate["pops"] = {
        "strip": {"pops": pops, "largestUpdate_r": round(max(step.values()), 4), "largestUpdateFrame": max(step, key=step.get)},
        "windCadence": rig.tl.wind_cadence, "oddFramesNotHeldWhereOnTwos": held, "framesMovingAfter252": still,
        "ballTurnPerUpdateDeg": {"peak": round(peak_turn[1], 2), "peakFrame": peak_turn[0],
                                 "atSettleStart": round(dict(turn)[s0 + 1], 3) if s0 + 1 in dict(turn) else None,
                                 "over60": [f for f, a in turn_upd if a > 60]},
        "dust": {"largestStepPerFrame_r": round(float(dstep.max()), 4), "freeLargestStep_r": round(float(dstep[:, free].max()), 4),
                 "teleports_over_0_25r": int((dstep > 0.25).sum())},
    }

    # ---- right to left (screen space, world motion only)
    rng = np.random.default_rng(7)
    groups = {"tail": [], "ballTop": [], "dustFree": [], "dustFlight": []}
    for f in range(0, nF - 2, 2):
        smp = cam.sample(f)
        st = rig.state(f)
        nxt = rig.state(f + 2)
        idx = np.arange(0, len(st.s), 7)
        sel = {}
        on_clay = idx[(~st.wound[idx]) & (st.lift[idx] <= 1e-9)]
        sel["tail"] = (st.centre[on_clay], nxt.centre[on_clay])
        wnd = idx[st.wound[idx] & nxt.wound[idx]]
        if len(wnd):
            P0, P1 = st.centre[wnd], nxt.centre[wnd]
            facing = np.sum((P0 - rig.S) * (smp.position - P0), axis=1) > 0
            up = (P0 - rig.S) @ smp.rotation[:, 1] > 0.3  # the top of the ball, as framed
            k = facing & up
            sel["ballTop"] = (P0[k], P1[k])
        e = np.clip((f - rig.dust_tc) / rig.dust_dur, 0, 1)
        flying = np.flatnonzero((e > 0) & (e < 1))
        sel["dustFlight"] = (dust[f][flying], dust[f + 2][flying])
        fr = rig.dust_captured + rng.choice(rig.dust_count - rig.dust_captured, 300, replace=False)
        sel["dustFree"] = (dust[f][fr], dust[f + 2][fr])
        for g, (A, B) in sel.items():
            if len(A) == 0:
                continue
            a, oka = project(smp, A)
            b, okb = project(smp, B)
            ok = oka & okb & np.all(np.isfinite(a), axis=1) & np.all(np.isfinite(b), axis=1)
            ok &= (a[:, 0] >= 0) & (a[:, 0] <= 1920) & (a[:, 1] >= 0) & (a[:, 1] <= 1080)  # on screen only
            dx = (b - a)[ok]
            mag = np.linalg.norm(dx, axis=1)
            if mag.sum() > 1e-6:
                groups[g].append((f, float(mag.sum()), float(mag[dx[:, 0] < 0].sum())))
    rtl = {}
    for g, rows in groups.items():
        by_beat = {}
        for name, a, b in BEATS:
            r = [x for x in rows if a <= x[0] <= b]
            tot = sum(x[1] for x in r)
            if tot > 1e-3:
                by_beat[name] = round(sum(x[2] for x in r) / tot, 3)
        tot = sum(x[1] for x in rows)
        rtl[g] = {"leftwardShare": round(sum(x[2] for x in rows) / tot, 3) if tot else None, "byBeat": by_beat}
    gate["rightToLeft"] = rtl
    os.makedirs(OUT, exist_ok=True)
    write_json(os.path.join(OUT, "m2_gate.json"), gate)

    # ---- plot
    W, H, pad = 1400, 760, 60
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="DejaVu Sans, sans-serif">',
           f'<rect width="{W}" height="{H}" fill="#0e0c0a"/>']

    def panel(y0, h, title, series, ymax, unit, marks=()):
        x0, x1 = pad + 40, W - pad
        sx = lambda f: x0 + (x1 - x0) * f / (nF - 1)  # noqa: E731
        sy = lambda v: y0 + h - h * min(v, ymax) / ymax  # noqa: E731
        svg.append(f'<text x="{pad}" y="{y0 - 10}" fill="#dcd2be" font-size="15">{title}</text>')
        svg.append(f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{h}" fill="none" stroke="#3a342c"/>')
        for name, a, b in BEATS:
            svg.append(f'<line x1="{sx(a):.1f}" y1="{y0}" x2="{sx(a):.1f}" y2="{y0 + h}" stroke="#2a2520"/>')
            svg.append(f'<text x="{sx(a) + 4:.1f}" y="{y0 + 14}" fill="#6d6458" font-size="11">{name}</text>')
        for v in (0, ymax / 2, ymax):
            svg.append(f'<text x="{x0 - 6}" y="{sy(v) + 4:.1f}" fill="#8c8273" font-size="11" text-anchor="end">{v:g}</text>')
        svg.append(f'<text x="{x0 - 6}" y="{y0 + h + 16}" fill="#8c8273" font-size="11" text-anchor="end">{unit}</text>')
        for col, label, pts in series:
            d = " ".join(f"{'M' if i == 0 else 'L'}{sx(f):.1f},{sy(v):.1f}" for i, (f, v) in enumerate(pts))
            svg.append(f'<path d="{d}" fill="none" stroke="{col}" stroke-width="2"/>')
            fl, vl = pts[-1]
            svg.append(f'<text x="{sx(fl) - 4:.1f}" y="{sy(vl) - 6:.1f}" fill="{col}" font-size="12" text-anchor="end">{label}</text>')
        for f, text in marks:
            svg.append(f'<line x1="{sx(f):.1f}" y1="{y0}" x2="{sx(f):.1f}" y2="{y0 + h}" stroke="#8c8273" stroke-dasharray="3 3"/>')
            svg.append(f'<text x="{sx(f) + 4:.1f}" y="{y0 + h - 6}" fill="#8c8273" font-size="11">{text}</text>')
        for f in range(0, nF, 48):
            svg.append(f'<text x="{sx(f):.1f}" y="{y0 + h + 16}" fill="#6d6458" font-size="11" text-anchor="middle">{f}</text>')

    panel(70, 170, f"Largest strip vertex step per update (r): {rig.tl.wind_cadence} while winding, ones in the settle",
          [("#e0b070", "strip", sorted(step.items()))], max(step.values()) * 1.05, "r", [(tuck, "tuck"), (s1, "settled")])
    panel(320, 150, "Ball turn per update (degrees)", [("#c9c3b5", "turn", turn_upd)], max(a for _, a in turn_upd) * 1.05, "deg",
          [(peak_turn[0], f"peak {peak_turn[1]:.0f}°")])
    panel(550, 150, "Seam tilt from level (degrees), from the tuck",
          [("#ff8a3d", "seam", [(0, tilt[0][1])] + [(f, t) for f, t in tilt] if False else [(f, t) for f, t in tilt])],
          max(t for _, t in tilt) * 1.05, "deg", [(s1, "f252")])
    svg.append("</svg>")
    with open(os.path.join(OUT, "motion_m2.svg"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write("\n".join(svg) + "\n")

    # ---- contact sheet
    if os.path.exists(rep_path):
        rep = json.load(open(rep_path, encoding="utf-8"))
        frames = sorted(int(f) for f in rep["frames"])
        names = {int(n.split("_f")[1][:3]): n for n in os.listdir(PANELS) if n.endswith(".jpg")}
        tw, th, padc, label = 560, 315, 12, 230
        sheet = Image.new("RGB", (label + 2 * tw + 4 * padc, len(frames) * (th + padc) + padc + 40), (14, 12, 10))
        dr = ImageDraw.Draw(sheet)
        fnt = lambda s: ImageFont.truetype(FONT, s)  # noqa: E731
        dr.text((padc, 10), f"M2 grey-box from the caches (EEVEE, {rep['samples']} samples, {rep['resolution'][0]}x{rep['resolution'][1]}). Left: storyboard panel. Right: render.",
                fill=(220, 210, 190), font=fnt(18))
        for i, f in enumerate(frames):
            y = 40 + padc + i * (th + padc)
            info = rep["frames"][str(f)]
            if f in names:
                sheet.paste(Image.open(os.path.join(PANELS, names[f])).convert("RGB").resize((tw, th), Image.LANCZOS), (label + padc, y))
            sheet.paste(Image.open(os.path.join(OUT, info["file"])).convert("RGB").resize((tw, th), Image.LANCZOS), (label + 2 * padc + tw, y))
            lines = [names.get(f, "")[:3] + f"  f{f}", f"{info['lens_mm']} mm", f"L {info['L']} r  peel {info['peel']}",
                     f"wound {info['wound_fraction'] * 100:.0f}%", f"lamp {info['lamp_energy_w'] / 1000:.0f} kW"]
            for j, t in enumerate(lines):
                dr.text((padc, y + 6 + j * 24), t, fill=(220, 210, 190) if j == 0 else (150, 140, 125), font=fnt(18 if j == 0 else 15))
        sheet.save(os.path.join(OUT, "contact_m2.jpg"), quality=90)
    print(json.dumps(gate, indent=1)[:6000])


if __name__ == "__main__":
    main()
