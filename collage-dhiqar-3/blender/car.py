"""The car from above at night, as the drone sees it. Two pictures that fit on each other: the light that falls on the road,
and the car itself on nothing. The road is drawn and moved in the browser and multiplied by the light."""
from kit3d import *
W, H = 9.0, 16.0          # metres shown by 1080 x 1920
CY = -2.6                 # middle of the car
def build(kind):
    s = reset(1080, 1920, 90, alpha=kind == 'car', bounces=4, thr=.015, world=.02 if kind == 'car' else .012)
    paint = mat('paint', (.012, .012, .013), .22, coat=1); glass = mat('glass', (.004, .004, .005), .05, coat=1); trim = mat('trim', (.03, .03, .03), .5); chrome = mat('chrome', (.6, .6, .6), .2, metal=1)
    head = mat('head', (1, 1, 1), .3, emit=(1, .97, .92), power=16); tail = mat('tail', RED, .3, emit=(1, .012, .02), power=2.6); parts = []
    P = lambda *a, **k: parts.append(box(*a, **k)) or parts[-1]
    P((1.90, 4.85, .62), (0, CY, .62), paint, .24, 10)                                       # body
    P((1.74, 1.15, .10), (0, CY + 1.72, .94), paint, .05, 6)                                 # bonnet
    for x in (-.42, .42): P((.05, 1.02, .05), (x, CY + 1.72, .985), paint, .02, 4)           # its two creases
    bpy.ops.mesh.primitive_cube_add(size=1); cab = bpy.context.object; cab.data.transform(__import__('mathutils').Matrix.Diagonal((1.70, 3.06, .62, 1)))
    for v in cab.data.vertices:
        if v.co.z > 0: v.co.x *= .82; v.co.y = v.co.y * .80 - (.06 if v.co.y > 0 else -.02)
    cab.location = (0, CY - .42, 1.18); b = cab.modifiers.new('b', 'BEVEL'); b.width = .10; b.segments = 6; done(cab, glass); parts.append(cab)
    P((1.36, 2.20, .07), (0, CY - .46, 1.50), paint, .034, 6)                                # roof
    for x in (-.60, .60): P((.045, 2.0, .05), (x, CY - .50, 1.56), chrome, .02, 4)           # roof rails
    P((.62, .70, .015), (0, CY + .08, 1.533), mat('sunroof', (.010, .010, .011), .30, coat=.4), .006, 3)                                # sunroof
    P((.05, .20, .10), (0, CY - 1.42, 1.56), paint, .02, 4)                                  # aerial
    for x in (-1, 1):
        P((.20, .13, .12), (x * 1.03, CY + .82, 1.02), paint, .05, 6)                        # mirrors
        P((.40, .16, .10), (x * .66, CY + 2.36, .78), head, .04, 5); P((.34, .13, .16), (x * .70, CY - 2.40, .86), tail, .03, 5)
        P((.10, .34, .10), (x * .92, CY - 2.24, .86), tail, .03, 5)
        for y in (1.45, -1.50): parts.append(cyl(.38, .24, (x * .86, CY + y, .38), trim, (0, math.pi / 2, 0), bevel=.03))
    bpy.ops.mesh.primitive_plane_add(size=80); road = done(bpy.context.object, mat('road', (.8, .8, .8), 1, spec=0), False)
    for x in (-.66, .66):                                                                    # what the lamps throw on the road
        spot((x, CY + 2.62, .82), (x * 2.1, CY + 13, -.5), 46, 1500, 1, .04); spot((x, CY + 2.62, .82), (x * 1.2, CY + 7, 0), 60, 160, 1, .05)
        area((x, CY - 2.62, .80), (x, CY - 6, 0), .5, 11, .2, color=(1, .018, .028))
    area((2.5, CY + 5, 13), (0, CY, 0), 6 if kind == 'light' else 15, 90 if kind == 'light' else 520)                   # a little of the night sky
    camera((0, 0, 40), (0, 0, 0), ortho=H); bpy.context.scene.camera.rotation_euler = (0, 0, 0)
    if kind == 'light':
        for o in parts: o.visible_camera = False
        save('car_light.jpg', shoot('light'), .1, .0)
    else:
        road.visible_camera = False; r = bpy.context.scene.render; r.use_border = True; r.use_crop_to_border = True   # only the car, twice as fine
        r.resolution_x *= 2; r.resolution_y *= 2; r.border_min_x, r.border_max_x = .5 - 1.35 / W, .5 + 1.35 / W; r.border_min_y, r.border_max_y = .5 + (CY - 2.7) / H, .5 + (CY + 2.7) / H
        save('car.png', shoot('car'), .75, .0, True)
for k in sys.argv[1:] or ('light', 'car'): build(k)
