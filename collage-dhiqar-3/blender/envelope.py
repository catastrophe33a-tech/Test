"""The letter: an envelope tied with the red thread, sealed with red wax that carries a question mark."""
from kit3d import *
s = reset(1296, 2304, 80, thr=.015)
table = mat('table', (.030, .030, .031), .42, bump=(38, .004, 'noise'), vary=.5); paper = mat('paper', PAPER, .82, bump=(70, .0035, 'noise'), vary=.07); fold = mat('fold', tuple(c * .93 for c in PAPER), .82, bump=(70, .0035, 'noise'), vary=.07)
wax = mat('wax', RED, .30, coat=.55, sss=.05, bump=(9, .012, 'noise')); yarn = mat('yarn', (.47, .007, .011), .75, sheen=.4, bump=(46, .02, 'wave'))
bpy.ops.mesh.primitive_plane_add(size=60); done(bpy.context.object, table, False)
W, H = 3.5, 2.42
g = bpy.data.objects.new('env', None); link(g)
def poly(pts, z, t, m, bevel=.012):
    me = bpy.data.meshes.new('p'); n = len(pts); me.from_pydata([(x, y, z) for x, y in pts], [], [tuple(range(n))]); o = link(bpy.data.objects.new('p', me))
    sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = t; sol.offset = 1; b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; b.limit_method = 'ANGLE'; done(o, m, False); o.parent = g; return o
def soft(a, b, c, r=.16, n=8):   # rounded tip of a flap
    a, b, c = map(Vector, (a, b, c)); p, q = b + (a - b).normalized() * r, b + (c - b).normalized() * r; return [tuple((1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q) for t in [i / n for i in range(n + 1)]]
w, h = W / 2, H / 2
poly([(-w, -h), (w, -h), (w, h), (-w, h)], .02, .05, paper, .03)
poly([(-w, -h), *soft((-w, -h), (-.10, -.05), (-w, h)), (-w, h)][::1], .072, .012, fold); poly([(w, h), *soft((w, h), (.10, -.05), (w, -h)), (w, -h)], .072, .012, fold)
poly([(w, -h), *soft((w, -h), (0, .22), (-w, -h)), (-w, -h)], .086, .013, paper)
poly([(-w, h), *soft((-w, h), (0, -.30), (w, h), .24), (w, h)], .101, .016, paper)
# the thread: once around each way, under the seal
for pts in ([(-w - .035, -.12, -.02), (-w - .035, -.12, .06), (-w + .01, -.12, .125), (-w * .8, -.13, .128), (-w * .4, -.11, .134), (0, -.10, .140), (w * .4, -.08, .140), (w * .8, -.09, .128), (w - .01, -.10, .125), (w + .035, -.10, .06), (w + .035, -.10, -.02)], [(-.03, -h - .035, -.02), (-.03, -h - .035, .06), (-.03, -h + .01, .118), (-.05, -h * .7, .128), (-.03, -h * .3, .150), (.0, .2, .152), (.03, h * .55, .150), (.03, h * .85, .142), (.02, h - .01, .135), (.02, h + .035, .06), (.02, h + .035, -.02)]):
    t = tube(pts, .034, yarn); t.parent = g
# the seal: a pressed disc with a raised rim; the question mark stands up from it
im = Image.open(os.path.join(TEX, 'mark.png')).convert('L').crop((190, 40, 810, 1000)); mk = np.asarray(im.resize((220, 270), Image.LANCZOS), np.float32) / 255
from PIL import ImageFilter
mk = np.asarray(Image.fromarray((mk * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(2.2)), np.float32) / 255
rng = np.random.default_rng(4); ph = rng.uniform(0, 6.28, 6)
R, N, M = .50, 150, 300; vs, fs = [(0, 0, 0)], []
def edge(a): return R * (1 + .045 * math.sin(3 * a + ph[0]) + .035 * math.sin(5 * a + ph[1]) + .018 * math.sin(9 * a + ph[2]))
def height(x, y, q):
    dome = .085 * (1 - q ** 7) ** .5 if q < 1 else 0; rim = .040 * math.exp(-((q - .80) / .075) ** 2); dent = -.034 if q < .72 else -.034 * math.exp(-((q - .72) / .03) ** 2)
    u, v = (x / .50 + .5) * 219, (.5 - y / .70) * 269; e = mk[int(np.clip(v, 0, 269)), int(np.clip(u, 0, 219))] if abs(x) < .25 and abs(y) < .35 else 0
    return dome + rim + dent + .050 * e
vs[0] = (0, 0, height(0, 0, 0))
for i in range(1, N + 1):
    for k in range(M): a = 2 * math.pi * k / M; q = i / N; r = q * edge(a); x, y = r * math.cos(a), r * math.sin(a); vs.append((x, y, height(x, y, q)))
for k in range(M): fs.append((0, 1 + k, 1 + (k + 1) % M))
for i in range(N - 1):
    for k in range(M): a, b = 1 + i * M + k, 1 + i * M + (k + 1) % M; fs.append((a, a + M, b + M, b))
me = bpy.data.meshes.new('seal'); me.from_pydata(vs, [], fs); seal = link(bpy.data.objects.new('seal', me)); done(seal, wax); seal.location = (0, -.10, .178); seal.rotation_euler = (0, 0, math.radians(5)); seal.parent = g
skirt = cyl(.47, .10, (0, -.10, .13), wax, bevel=.02); skirt.parent = g
for i in range(5): a = 1.1 + i * 1.31; b = ball(.018 + .012 * (i % 3), (.60 * math.cos(a) * (1 + .1 * i), -.10 + .60 * math.sin(a), .115), wax, (1, 1, .5), 4); b.parent = g
g.rotation_euler = (0, 0, math.radians(-7))
camera((0, -4.9, 11.0), (0, .74, 0), lens=60, fstop=2.2, focus=(0, -.1, .15))
spot((-2.6, 2.6, 6.4), (0, -.1, 0), 36, 900, .75, .35); area((4, 3, 3), (0, 0, 0), 1.6, 26); area((0, 7, 2.2), (0, 0, 0), 3, 40)
save('envelope.jpg', shoot('envelope'), .35, .012)
