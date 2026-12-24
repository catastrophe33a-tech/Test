"""`lectern`: a lectern with two thin microphones and nobody behind it. `bunch`: microphones held out to a speaker, one of them red (alpha)."""
from kit3d import *
def foam(r, loc, m, rot=(0, 0, 0)): return ball(r, loc, m, (1, 1, 1.22), 6, .10 * r, 26)
def lectern():
    s = reset(1080, 1920, 72, thr=.02)
    floor = mat('floor', (.05, .05, .05), .30, bump=(20, .0012, 'noise'), vary=.4); wood = mat('wood', (.085, .085, .087), .34, coat=.35, bump=(7, .0014, 'noise')); steel = mat('steel', (.6, .6, .6), .24, metal=1); black = mat('foam', (.02, .02, .02), .95, sheen=.5)
    bpy.ops.mesh.primitive_plane_add(size=60); done(bpy.context.object, floor, False)
    box((.74, .46, .06), (0, 0, .03), wood, .012); box((.60, .36, 1.02), (0, .02, .56), wood, .014); box((.46, .02, .80), (0, -.165, .58), wood, .008); box((.80, .56, .045), (0, -.01, 1.115), wood, .012, rot=(math.radians(16), 0, 0)); box((.80, .02, .06), (0, -.285, 1.065), wood, .008, rot=(math.radians(16), 0, 0))
    for x in (-.10, .10): tube([(x, .12, 1.14), (x, .14, 1.30), (x * .9, .13, 1.44), (x * .6, .06, 1.53), (x * .45, .0, 1.56)], .0065, steel); foam(.026, (x * .42, -.02, 1.565), black)
    camera((0, -6.2, 1.55), (0, 0, 1.06), lens=80); on = [spot((0, -.5, 4.6), (0, -.05, .9), 25, 420, .6, .05)]; front = area((-2.2, -3.4, 2.6), (0, 0, .7), 1.4, 24); low = [area((0, 3.6, 2.4), (0, 0, .9), 2.6, 18, .8), area((2.8, 1.0, 1.4), (0, 0, .9), 1.2, 5)]
    a = shoot('lectern'); save('lectern_on.jpg', a, .6, .02)
    on[0].hide_render = front.hide_render = True; save('lectern_off.jpg', shoot('off'), .2, .02)
def bunch():
    s = reset(1296, 1200, 72, alpha=True, world=.18, thr=.02)
    foamk = mat('foam', (.025, .025, .026), .96, sheen=.6, bump=(120, .004, 'noise')); foamg = mat('foamg', (.20, .20, .20), .96, sheen=.6, bump=(120, .004, 'noise')); foamr = mat('foamr', tuple(c * .9 for c in RED), .95, sheen=.4, bump=(120, .004, 'noise'))
    body = mat('body', (.018, .018, .018), .35, coat=.3); steel = mat('steel', (.55, .55, .55), .3, metal=1); mesh = mat('mesh', (.45, .45, .45), .35, metal=1, bump=(75, .012, 'voronoi')); plain = mat('plain', (.62, .60, .57), .5)
    def mic(tip, foot, r, top, kind, ring=None):
        t, f = Vector(tip), Vector(foot); d = (f - t).normalized(); L = (f - t).length; q = d.to_track_quat('-Z', 'Y').to_euler(); at = lambda k: t + d * k
        h = ball(r, t, top, (1, 1, 1.24 if kind == 'foam' else 1.05), 6, .07 * r if kind == 'foam' else 0, 26); h.rotation_euler = q
        if kind == 'mesh': cyl(r * 1.02, r * .16, at(r * .30), steel, q)
        cyl(r * .62, L - r * .8, at(r * .8 + (L - r * .8) / 2), body, q, r * .74 if kind == 'mesh' else r * .60)
        if ring: box((r * 2.1, r * 2.1, r * 1.5), at(r * 2.6), ring, .02, rot=q)
    mic((-.02, -.35, .62), (.10, -.05, -1.5), .235, foamr, 'foam')
    mic((-.62, -.10, .34), (-.30, .0, -1.5), .190, foamk, 'foam', plain); mic((.58, -.16, .40), (.38, .0, -1.5), .175, mesh, 'mesh')
    mic((-.98, .22, .74), (-.45, .1, -1.5), .165, mesh, 'mesh'); mic((.98, .20, .80), (.55, .1, -1.5), .195, foamg, 'foam', plain)
    mic((-.38, .42, 1.06), (-.15, .2, -1.5), .150, foamg, 'foam'); mic((.36, .46, 1.12), (.15, .2, -1.5), .150, foamk, 'foam', plain); mic((1.36, .3, .28), (.75, .1, -1.5), .140, foamk, 'foam'); mic((-1.38, .3, .20), (-.8, .1, -1.5), .145, foamk, 'foam')
    camera((0, -9, 1.0), (0, 0, .28), lens=128); area((-3.6, -3.4, 4.4), (0, 0, .4), 1.6, 420); area((3.8, -2, 1.5), (0, 0, .4), 2, 60); area((0, 3, 4), (0, 0, .6), 2, 150)
    save('mics.png', shoot('mics'), .2, .0, True)
for k in sys.argv[1:] or ('lectern', 'bunch'): globals()[k]()
