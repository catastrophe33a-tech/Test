"""A dark room and a door that opens on the light; a suitcase tied with the red thread waits in front of it."""
from kit3d import *
from functools import partial
mat = partial(mat, fine=3)
A, B = int(sys.argv[1]) if len(sys.argv) > 1 else 0, int(sys.argv[2]) if len(sys.argv) > 2 else 48
step = int(sys.argv[3]) if len(sys.argv) > 3 else 1
s = reset(810, 1440, 14, bounces=4, thr=.09, quick=True)
wall = mat('wall', (.16, .16, .16), .9, bump=(14, .004, 'noise'), vary=.35); floor = mat('floor', (.10, .10, .10), .28, bump=(5, .0015, 'noise'), vary=.5); wood = mat('wood', (.20, .20, .20), .45, coat=.15, bump=(11, .002, 'noise')); steel = mat('steel', (.6, .6, .6), .25, metal=1)
leather = mat('leather', (.10, .10, .10), .46, coat=.2, bump=(34, .004, 'noise'), vary=.4); strap = mat('strap', (.035, .035, .035), .5); yarn = mat('yarn', (.55, .008, .012), .7, sheen=.4, bump=(140, .006, 'wave'), emit=(.6, .008, .012), power=.10); sky = mat('sky', (1, 1, 1), 1, emit=(1, .985, .95), power=5.5)
yarn.cycles.emission_sampling = 'NONE'   # it glows a little so that its red stays visible, but it is no lamp
D, T, X0 = 1.06, 2.30, -.53                                    # width and height of the opening, its left side
WALL = []
for size, loc in (((3.4, .22, 4.6), (X0 - 1.7, 0, 2.3)), ((3.4, .22, 4.6), (X0 + D + 1.7, 0, 2.3)), ((D, .22, 2.3), (X0 + D / 2, 0, T + 1.15))): WALL.append(done(box(size, loc, wall, 0), None, False)); WALL[-1].data.shade_flat()
for o in WALL: o.select_set(True)
bpy.context.view_layer.objects.active = WALL[0]; bpy.ops.object.join()      # one wall, so its stains run on over the door
box((12, 9, .1), (0, -4.39, -.05), floor, 0); box((3, 4, .1), (0, 2.1, -.05), floor, 0)
for x in (X0 - .05, X0 + D + .05): box((.11, .27, T), (x, 0, T / 2), wood, .008)
box((D + .21, .27, .11), (X0 + D / 2, 0, T + .055), wood, .008)
bpy.ops.mesh.primitive_plane_add(size=9, location=(0, 3.4, 2), rotation=(math.pi / 2, 0, 0)); done(bpy.context.object, sky, False)
hinge = link(bpy.data.objects.new('hinge', None)); hinge.location = (X0 + .005, .07, 0)     # it swings away from us, into the light
def leaf(size, loc, m, bevel=.008): o = box(size, loc, m, bevel); o.parent = hinge; return o
leaf((D - .01, .045, T - .012), (D / 2, 0, T / 2 + .004), wood)
for x in (.29, .77):
    for z, h in ((.46, .62), (1.16, .58), (1.82, .54)): leaf((.36, .012, h), (x, -.026, z), wood, .005); leaf((.29, .014, h - .07), (x, -.031, z), wood, .006)
o = cyl(.013, .05, (D - .09, -.05, 1.04), steel, (math.pi / 2, 0, 0)); o.parent = hinge; leaf((.13, .018, .022), (D - .145, -.075, 1.04), steel, .008); leaf((.05, .006, .17), (D - .09, -.026, 1.02), steel, .003)
# the suitcase
c = link(bpy.data.objects.new('case', None)); c.location = (.40, -1.55, 0); c.rotation_euler = (0, 0, math.radians(-24)); C = lambda *a, **k: setattr(box(*a, **k), 'parent', c)
C((.70, .21, .47), (0, 0, .255), leather, .035, 6)
for x in (-.21, .21): C((.045, .222, .482), (x, 0, .255), strap, .006); C((.06, .012, .05), (x, -.113, .33), steel, .004)
for x in (-.335, .335):
    for z in (.045, .465): C((.05, .216, .05), (x, 0, z), strap, .014)
h = tube([(-.10, 0, .49), (-.10, 0, .535), (-.06, 0, .555), (.06, 0, .555), (.10, 0, .535), (.10, 0, .49)], .012, strap); h.parent = c
for pts in ([(0.0, -.112, .02), (0.0, -.112, .49), (0.0, .112, .49), (0.0, .112, .02)], [(-.356, -.112, .235), (.356, -.112, .245)]): t = tube([p for p in pts], .0085, yarn); t.data.splines[0].type = 'POLY'; t.parent = c
for a, b in (((0, -.120, .24), (.07, -.125, .29)), ((0, -.120, .24), (-.07, -.125, .285)), ((0, -.120, .24), (.045, -.125, .13)), ((0, -.120, .24), (-.035, -.125, .11))): t = tube([a, b], .008, yarn); t.parent = c
k = ball(.018, (0, -.122, .24), yarn); k.parent = c
sun = area((.05, 4.6, 3.1), (0, -2.2, 0), 1.0, 1500); fill = area((-2.4, -5.0, 3.6), (0, -.4, .9), 3, 34); fill2 = spot((1.6, -4.6, 3.0), (.40, -1.55, .25), 15, 95, .8, .2)
camera((0, -7.4, 1.42), (0, 0, 1.52), lens=50)
def ease(q): q = min(1, max(0, q)); return q * q * (3 - 2 * q)
for f in range(A, B, step):
    q = f / 47; hinge.rotation_euler = (0, 0, math.radians(1.2 + 97 * ease(q) ** .85 if q else .6)); save(f'door/{f:03d}.jpg', shoot(f'door{f}'), .55, .015)
