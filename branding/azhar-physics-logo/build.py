import math, random, sys
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

import os
HERE = os.path.dirname(os.path.abspath(__file__))
D = HERE + '/.build/'  # place the Cairo variable font from Google Fonts in .build/fonts/
OUT = HERE + '/'

def static_font(path, wght, out):
    f = TTFont(path)
    inst = instantiateVariableFont(f, {"wght": wght, **({"slnt": 0} if 'slnt' in [a.axisTag for a in f['fvar'].axes] else {})})
    inst.save(out); return out

CAIRO_B = static_font(D+'fonts/Cairo%5Bslnt,wght%5D.ttf', 800, D+'cairo800.ttf')
CAIRO_S = static_font(D+'fonts/Cairo%5Bslnt,wght%5D.ttf', 600, D+'cairo600.ttf')

def text_path(text, fontfile, size, cx, baseline):
    blob = hb.Blob.from_file_path(fontfile)
    face = hb.Face(blob); font = hb.Font(face)
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(font, buf, {"kern": True, "liga": True})
    tt = TTFont(fontfile); gs = tt.getGlyphSet(); order = tt.getGlyphOrder()
    upem = tt['head'].unitsPerEm; s = size/upem
    total = sum(p.x_advance for p in buf.glyph_positions)
    x0 = cx - total*s/2
    pen = SVGPathPen(gs); x = 0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        g = order[info.codepoint]
        tp = TransformPen(pen, (s, 0, 0, -s, x0 + (x+pos.x_offset)*s, baseline - pos.y_offset*s))
        gs[g].draw(tp); x += pos.x_advance
    return pen.getCommands(), total*s

def f(v): return f"{v:.2f}".rstrip('0').rstrip('.')
def pts(*p): return ' '.join(f"{f(x)},{f(y)}" for x, y in p)

# ---------- A monogram geometry ----------
CX = 512; TOP = 168; BASE = 548
OUT_HALF = 186          # half width of outer feet
LEG = 74                # horizontal leg thickness at the base
slope = OUT_HALF/(BASE-TOP)          # dx per dy
O  = (CX, TOP)
LF = (CX-OUT_HALF, BASE); RF = (CX+OUT_HALF, BASE)
LI = (CX-OUT_HALF+LEG, BASE); RI = (CX+OUT_HALF-LEG, BASE)
IY = BASE - (OUT_HALF-LEG)/slope     # inner apex y
I  = (CX, IY)
MT = (CX, (TOP+IY)/2)                # ridge top
LM = (CX-OUT_HALF+LEG/2, BASE); RM = (CX+OUT_HALF-LEG/2, BASE)
def inner_x(y): return (y-IY)*slope
def ridge_x(y): return (y-MT[1])*slope
CB_T, CB_B = 432, 478                # crossbar
def A_group():
    cb = [(CX-ridge_x(CB_T), CB_T), (CX+ridge_x(CB_T), CB_T), (CX+ridge_x(CB_B), CB_B), (CX-ridge_x(CB_B), CB_B)]
    cbm = (CB_T+CB_B)/2
    sil = f"M{pts(O)} L{pts(RF)} L{pts(RI)} L{pts((CX+inner_x(CB_B),CB_B))} L{pts((CX-inner_x(CB_B),CB_B))} L{pts(LI)} L{pts(LF)} Z " \
          f"M{pts(I)} L{pts((CX-inner_x(CB_T),CB_T))} L{pts((CX+inner_x(CB_T),CB_T))} Z"
    s = []
    # extrusion / depth
    s.append(f'<g transform="translate(7,12)"><path d="{sil}" fill="#06102e" fill-rule="evenodd"/></g>')
    s.append(f'<path d="{sil}" fill="url(#aBase)" fill-rule="evenodd"/>')
    # crossbar facets
    s.append(f'<polygon points="{pts(cb[0],cb[1],(CX+ridge_x(cbm),cbm),(CX-ridge_x(cbm),cbm))}" fill="url(#facetLight)"/>')
    s.append(f'<polygon points="{pts((CX-ridge_x(cbm),cbm),(CX+ridge_x(cbm),cbm),cb[2],cb[3])}" fill="url(#facetDark)"/>')
    # legs: outer/inner facets split along ridge
    s.append(f'<polygon points="{pts(O,LF,LM,MT)}" fill="url(#facetLight)"/>')
    s.append(f'<polygon points="{pts(MT,LM,LI,I)}" fill="url(#facetMid)"/>')
    s.append(f'<polygon points="{pts(O,MT,RM,RF)}" fill="url(#facetMid)"/>')
    s.append(f'<polygon points="{pts(MT,I,RI,RM)}" fill="url(#facetDark)"/>')
    # crisp edge + ridge highlights
    s.append(f'<path d="{sil}" fill="none" stroke="#0a1a4a" stroke-width="2.5" stroke-linejoin="round"/>')
    s.append(f'<path d="M{pts(O)} L{pts(LF)}" stroke="#9fc4ff" stroke-width="2" opacity=".75"/>')
    s.append(f'<path d="M{pts(MT)} L{pts(LM)} M{pts(MT)} L{pts(RM)}" stroke="#c9ddff" stroke-width="1.6" opacity=".55"/>')
    s.append(f'<path d="M{pts(cb[0])} L{pts(cb[1])}" stroke="#b8d3ff" stroke-width="1.6" opacity=".6"/>')
    return '\n'.join(s)

# ---------- orbit ----------
ORB_C = (512, 392); ORB_RX, ORB_RY, ORB_ROT = 236, 74, -24
def orbit(part):
    clip = 'orbBack' if part == 'back' else 'orbFront'
    w = 7 if part == 'front' else 6
    op = 1 if part == 'front' else .55
    return (f'<g clip-path="url(#{clip})"><g transform="translate({ORB_C[0]},{ORB_C[1]}) rotate({ORB_ROT})">'
            f'<ellipse rx="{ORB_RX}" ry="{ORB_RY}" fill="none" stroke="#0a1a4a" stroke-width="{w+4}" opacity="{op*.6}"/>'
            f'<ellipse rx="{ORB_RX}" ry="{ORB_RY}" fill="none" stroke="url(#orbitGrad)" stroke-width="{w}" opacity="{op}"/>'
            f'</g></g>')
def electron():
    t = math.radians(-38)  # parametric angle on ellipse (front, upper right after rotation)
    x, y = ORB_RX*math.cos(t), -ORB_RY*math.sin(t)*-1
    r = math.radians(ORB_ROT)
    ex = ORB_C[0] + x*math.cos(r) - y*math.sin(r); ey = ORB_C[1] + x*math.sin(r) + y*math.cos(r)
    return (f'<circle cx="{f(ex)}" cy="{f(ey)}" r="44" fill="url(#eGlow)"/>'
            f'<circle cx="{f(ex)}" cy="{f(ey)}" r="15" fill="url(#eCore)" stroke="#0b2a66" stroke-width="1.5"/>'
            f'<circle cx="{f(ex-5)}" cy="{f(ey-5)}" r="4.5" fill="#fff" opacity=".9"/>')

DEFS_COMMON = f'''
<radialGradient id="eGlow"><stop offset="0" stop-color="#bfe8ff" stop-opacity=".95"/><stop offset=".35" stop-color="#4fb4ff" stop-opacity=".55"/><stop offset="1" stop-color="#1e6bff" stop-opacity="0"/></radialGradient>
<radialGradient id="eCore" cx=".35" cy=".35"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#7cc8ff"/><stop offset="1" stop-color="#1d5fd6"/></radialGradient>
<linearGradient id="orbitGrad" x1="0" x2="1"><stop offset="0" stop-color="#1b3f9a"/><stop offset=".5" stop-color="#4f86ff"/><stop offset="1" stop-color="#9fd0ff"/></linearGradient>
<linearGradient id="aBase" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b55d8"/><stop offset="1" stop-color="#132f8f"/></linearGradient>
<linearGradient id="facetLight" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5f8dff"/><stop offset=".55" stop-color="#3561e6"/><stop offset="1" stop-color="#2346b8"/></linearGradient>
<linearGradient id="facetMid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f58d6"/><stop offset="1" stop-color="#1a3a9e"/></linearGradient>
<linearGradient id="facetDark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1c3fa8"/><stop offset="1" stop-color="#0f2670"/></linearGradient>
<filter id="aShadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="9"/><feOffset dx="6" dy="14"/><feComponentTransfer><feFuncA type="linear" slope=".45"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<clipPath id="orbBack"><rect transform="translate({ORB_C[0]},{ORB_C[1]}) rotate({ORB_ROT})" x="-400" y="-200" width="800" height="200"/></clipPath>
<clipPath id="orbFront"><rect transform="translate({ORB_C[0]},{ORB_C[1]}) rotate({ORB_ROT})" x="-400" y="0" width="800" height="200"/></clipPath>
'''

def monogram():
    return f'''{orbit("back")}
<g filter="url(#aShadow)">{A_group()}</g>
{orbit("front")}
{electron()}'''

def starfield(n, seed, r_excl=0):
    rnd = random.Random(seed); out = []
    for _ in range(n):
        x, y = rnd.uniform(0, 1024), rnd.uniform(0, 1024)
        if math.hypot(x-512, y-512) < r_excl: continue
        r = rnd.choice([.6, .8, 1, 1, 1.3, 1.8]); o = rnd.uniform(.35, .95)
        out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{r}" fill="#dfe9ff" opacity="{f(o)}"/>')
    return '\n'.join(out)

def brushed():
    rnd = random.Random(7); out = []
    r = 6
    while r < 400:
        c = '#ffffff' if rnd.random() < .5 else '#7a6a45'
        out.append(f'<circle r="{f(r)}" fill="none" stroke="{c}" stroke-width="{f(rnd.uniform(.4,1.2))}" opacity="{f(rnd.uniform(.03,.10))}"/>')
        r += rnd.uniform(1.6, 3.4)
    return '\n'.join(out)

def sheen():
    # anisotropic light wedges for a spun-metal look
    out = []
    for ang, op in [(-50, .55), (130, .45), (35, .18), (215, .15)]:
        a1, a2 = math.radians(ang-14), math.radians(ang+14)
        out.append(f'<path d="M0,0 L{f(400*math.cos(a1))},{f(400*math.sin(a1))} A400,400 0 0 1 {f(400*math.cos(a2))},{f(400*math.sin(a2))} Z" fill="url(#wedge)" opacity="{op}"/>')
    return '\n'.join(out)

def arc(r, a0, a1):
    a0r, a1r = math.radians(a0), math.radians(a1)
    large = 1 if (a1-a0) % 360 > 180 else 0
    return f"M{f(r*math.cos(a0r))},{f(r*math.sin(a0r))} A{r},{r} 0 {large} 1 {f(r*math.cos(a1r))},{f(r*math.sin(a1r))}"

def bezel_segments():
    out = []
    # four long tech segments with notched ends, rotated like the original
    for k in range(4):
        base = 45 + k*90
        out.append(f'<path d="{arc(474, base-36, base+36)}" stroke="url(#segGrad)" stroke-width="15" fill="none" stroke-linecap="butt"/>')
        out.append(f'<path d="{arc(474, base-36, base+36)}" stroke="#0b1530" stroke-width="15" fill="none" stroke-dasharray="2 22" opacity=".55"/>')
        for d in (-44, 44):
            out.append(f'<path d="{arc(474, base+d-3, base+d+3)}" stroke="#4d7fd9" stroke-width="15" fill="none"/>')
    # glowing hairlines
    out.append(f'<path d="{arc(458, 0, 359.9)}" stroke="#58a6ff" stroke-width="1.6" fill="none" opacity=".7" filter="url(#glow)"/>')
    for k in range(4):
        base = k*90
        out.append(f'<path d="{arc(491, base-22, base+22)}" stroke="#7cc4ff" stroke-width="2.2" fill="none" opacity=".85" filter="url(#glow)"/>')
    # tick marks
    for i in range(72):
        a = math.radians(i*5)
        r0, r1 = (444, 452) if i % 2 else (440, 452)
        out.append(f'<line x1="{f(r0*math.cos(a))}" y1="{f(r0*math.sin(a))}" x2="{f(r1*math.cos(a))}" y2="{f(r1*math.sin(a))}" stroke="#8ea6cf" stroke-width="1.4" opacity=".55"/>')
    return '\n'.join(out)

name_d, name_w = text_path("الأستاذ أزهر الطائي", CAIRO_B, 70, 512, 678)
subj_d, subj_w = text_path("علم الفيزياء", CAIRO_S, 44, 512, 748)
print('text widths', name_w, subj_w, file=sys.stderr)

emblem = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<title>الأستاذ أزهر الطائي - علم الفيزياء</title>
<defs>
{DEFS_COMMON}
<radialGradient id="space" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#16306e"/><stop offset=".45" stop-color="#0a1638"/><stop offset="1" stop-color="#02050f"/></radialGradient>
<radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset=".86" stop-color="#3b7bff" stop-opacity=".0"/><stop offset=".93" stop-color="#3b7bff" stop-opacity=".45"/><stop offset="1" stop-color="#3b7bff" stop-opacity="0"/></radialGradient>
<radialGradient id="bezel" cx=".5" cy=".5" r=".5"><stop offset=".86" stop-color="#2a3346"/><stop offset=".93" stop-color="#151b28"/><stop offset="1" stop-color="#3a4458"/></radialGradient>
<linearGradient id="bezelLight" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".22"/><stop offset=".5" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#ffffff" stop-opacity=".1"/></linearGradient>
<linearGradient id="segGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3f5f96"/><stop offset=".5" stop-color="#22355a"/><stop offset="1" stop-color="#3a5a90"/></linearGradient>
<linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f6fa"/><stop offset=".3" stop-color="#8d97a8"/><stop offset=".55" stop-color="#e6eaf1"/><stop offset=".8" stop-color="#6b7486"/><stop offset="1" stop-color="#c9cfda"/></linearGradient>
<radialGradient id="disc" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#f6efdc"/><stop offset=".55" stop-color="#e2d6b8"/><stop offset="1" stop-color="#b9a983"/></radialGradient>
<radialGradient id="wedge" cx="0" cy="0" r="400" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".35" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity=".15"/></radialGradient>
<radialGradient id="discShade" cx=".5" cy=".5" r=".5"><stop offset=".82" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3a2f17" stop-opacity=".35"/></radialGradient>
<filter id="blur8"><feGaussianBlur stdDeviation="8"/></filter>
<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="engrave"><feOffset dy="1.6" in="SourceAlpha" result="o"/><feFlood flood-color="#fffaf0" flood-opacity=".8"/><feComposite in2="o" operator="in" result="hl"/><feMerge><feMergeNode in="hl"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<clipPath id="discClip"><circle r="402"/></clipPath>
<linearGradient id="textGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2f6e"/><stop offset="1" stop-color="#0a1840"/></linearGradient>
</defs>

<rect width="1024" height="1024" fill="url(#space)"/>
<g>{starfield(260, 42)}</g>
<circle cx="512" cy="512" r="512" fill="url(#halo)"/>

<g transform="translate(512,512)">
  <circle r="503" fill="url(#bezel)"/>
  <circle r="503" fill="url(#bezelLight)"/>
  <circle r="502" fill="none" stroke="#6b7a96" stroke-width="2" opacity=".8"/>
  {bezel_segments()}
  <circle r="424" fill="none" stroke="#000" stroke-width="12" opacity=".45" filter="url(#blur8)"/>
  <circle r="414" fill="url(#rim)"/>
  <circle r="414" fill="none" stroke="#2b3240" stroke-width="1.5"/>
  <circle r="402" fill="url(#disc)"/>
  <g clip-path="url(#discClip)">{brushed()}{sheen()}</g>
  <circle r="402" fill="url(#discShade)"/>
  <circle r="402" fill="none" stroke="#5c513a" stroke-width="1.5" opacity=".7"/>
  <circle r="386" fill="none" stroke="#8c7c58" stroke-width="1" opacity=".35"/>
</g>

{monogram()}

<g filter="url(#engrave)" fill="url(#textGrad)">
  <path d="{name_d}"/>
</g>
<g transform="translate(512,724)" stroke="#a08f63" stroke-width="2" stroke-linecap="round">
  <line x1="{f(-subj_w/2-110)}" y1="0" x2="{f(-subj_w/2-22)}" y2="0"/>
  <line x1="{f(subj_w/2+22)}" y1="0" x2="{f(subj_w/2+110)}" y2="0"/>
  <circle cx="{f(-subj_w/2-14)}" r="3.5" fill="#2b55d8" stroke="none"/>
  <circle cx="{f(subj_w/2+14)}" r="3.5" fill="#2b55d8" stroke="none"/>
</g>
<g filter="url(#engrave)" fill="#2346b8"><path d="{subj_d}"/></g>
</svg>
'''

icon = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<title>Azhar Physics icon</title>
<defs>
{DEFS_COMMON}
<radialGradient id="ibg" cx=".42" cy=".36" r=".75"><stop offset="0" stop-color="#f8f2e2"/><stop offset=".7" stop-color="#e3d7ba"/><stop offset="1" stop-color="#c6b58e"/></radialGradient>
<linearGradient id="iring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f86ff"/><stop offset="1" stop-color="#0f2670"/></linearGradient>
</defs>
<circle cx="512" cy="512" r="512" fill="#0a1638"/>
<circle cx="512" cy="512" r="470" fill="url(#ibg)"/>
<circle cx="512" cy="512" r="470" fill="none" stroke="url(#iring)" stroke-width="22"/>
<g transform="translate(512,512) scale(1.32) translate(-512,-372)">{monogram()}</g>
</svg>
'''
open(OUT+'azhar-physics-emblem.svg', 'w').write(emblem)
open(OUT+'azhar-physics-icon.svg', 'w').write(icon)
print('written')
