"""Three dice in the air, one of them red. They never land: the reel leaves the question open."""
from kit3d import *
A, B = int(sys.argv[1]) if len(sys.argv) > 1 else 0, int(sys.argv[2]) if len(sys.argv) > 2 else 54
step = int(sys.argv[3]) if len(sys.argv) > 3 else 1
s = reset(810, 1440, 18, alpha=True, bounces=4, thr=.07, quick=True); s.render.fps = 30
ivory = mat('ivory', (.72, .69, .64), .34, coat=.12); red = mat('red', RED, .2, coat=.6); ink = mat('ink', (.006, .006, .006), .35); white = mat('white', (.8, .78, .74), .4)
PIPS = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (-1, 1), (1, -1), (1, 1)], 5: [(-1, -1), (-1, 1), (1, -1), (1, 1), (0, 0)], 6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}
FACE = {1: ((0, 0, 1), (1, 0, 0)), 6: ((0, 0, -1), (1, 0, 0)), 2: ((0, -1, 0), (1, 0, 0)), 5: ((0, 1, 0), (1, 0, 0)), 3: ((1, 0, 0), (0, 1, 0)), 4: ((-1, 0, 0), (0, 1, 0))}
def die(m, pip):
    o = box((1, 1, 1), (0, 0, 0), m, .13, 8)
    for n, (d, u) in FACE.items():
        d, u = Vector(d), Vector(u); v = d.cross(u); q = d.to_track_quat('Z', 'Y').to_euler()
        for a, b in PIPS[n]: c = cyl(.086, .012, d * .4965 + u * a * .235 + v * b * .235, pip, q, bevel=0, v=40); c.parent = o
    return o
# where each one is: start, how it falls (units a second), how it turns
D = [(die(red, white), (-.15, 0, 1.55), (.16, 0, -.62), (.5, .35, .2), (2.3, 1.7, 1.1)), (die(ivory, ink), (1.16, 1.1, 3.30), (-.10, 0, -1.02), (.9, 1.6, .4), (-1.9, 2.4, 1.5)), (die(ivory, ink), (-1.16, .7, -.50), (-.05, 0, -.34), (2.2, .3, 1.1), (1.5, -2.0, 1.9))]
for o, p, v, r, w in D:
    for f in (-2, B + 3):
        q = f / 30; o.location = [p[i] + v[i] * q for i in range(3)]; o.rotation_euler = [r[i] + w[i] * q for i in range(3)]; o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)
    act = o.animation_data.action
    for lay in act.layers:
        for st in lay.strips:
            for cb in st.channelbags:
                for fc in cb.fcurves:
                    for k in fc.keyframe_points: k.interpolation = 'LINEAR'
s.render.use_motion_blur = True; s.render.motion_blur_shutter = .55
camera((0, -11, .6), (0, 0, .55), lens=62, fstop=1.1, focus=(-.15, -.5, 1))
area((-3.4, -2.2, 5.4), (0, 0, .8), 1.3, 520); area((4.6, 2.4, 1.2), (0, 0, .4), 1.6, 210); area((-4.5, 3, -1.5), (0, 0, 0), 1.5, 90); area((0, -9, 2), (0, 0, .5), 5, 55)
for f in range(A, B, step): s.frame_set(f); save(f'dice/{f:03d}.png', shoot(f'd{f}'), .25, .0, True)
