"""The tear-off calendar that hangs on the thread. One picture per day, on nothing (alpha)."""
from kit3d import *
days = [int(a) for a in sys.argv[1:]] or [21]
s = reset(1000, 1330, 64, alpha=True, world=.16)
black = mat('black', (.012, .012, .012), .35, coat=.4); steel = mat('steel', (.55, .55, .55), .28, metal=1); edge = mat('edge', (.62, .60, .56), .9, bump=(60, .004, 'noise'))
box((2.12, .10, 2.72), (0, .24, .10), black, .03)                                    # back board
box((2.0, .22, 2.36), (0, .10, -.05), edge, .008, 2)                                 # the pad
for i in range(26): box((2.0, .0035, 2.36), (.0025 * math.sin(i * 2.4), -.005 + i * .0082, -.05 - .004 * math.cos(i * 1.7)), edge, 0)   # edges of single leaves
curl = lambda u, v: .012 + .42 * max(0, (u * .75 + (1 - v) - 1.12) / .63) ** 2 + .010 * math.sin(3 * u + 5 * v)
paper = mat('paper', PAPER, .85, image=os.path.join(TEX, f'page{days[0]}.png'))
leaf = sheet(2.0, 2.36, 90, 110, curl, paper); leaf.location = (0, -.015, -.05)
bar = box((2.12, .17, .30), (0, .045, 1.27), black, .035)                            # the holder on top
for x in (-.78, .78): cyl(.045, .05, (x, -.055, 1.27), steel, (math.pi / 2, 0, 0))
bpy.ops.mesh.primitive_torus_add(major_radius=.115, minor_radius=.024, location=(0, .1, 1.52), rotation=(math.pi / 2, 0, 0), major_segments=64, minor_segments=24); done(bpy.context.object, steel)
camera((0, -14, -.9), (0, 0, .22), lens=164)
area((-4.4, -3.2, 4.4), (0, 0, 0), 1.8, 640); area((4, -5, .5), (0, 0, 0), 4, 40)
img = [n for n in paper.node_tree.nodes if n.type == 'TEX_IMAGE'][0]
for d in days:
    img.image = bpy.data.images.load(os.path.join(TEX, f'page{d}.png')); save(f'cal{d}.png', shoot(f'cal{d}'), -.15, alpha=True)
