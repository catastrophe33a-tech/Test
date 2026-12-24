#!/usr/bin/env python3
"""Pictures and grounds of the reel, all in black, paper and one red.
   python3 prep.py     reads the pictures of collage-dhiqar and collage-dhiqar-2, writes assets/img. Crop, resize and recolour only."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter as blur, label, map_coordinates
Image.MAX_IMAGE_PIXELS = None
HERE = Path(__file__).parent; ONE, TWO, OUT = HERE.parent / 'collage-dhiqar/assets/img', HERE.parent / 'collage-dhiqar-2/assets/img', HERE / 'assets/img'
OUT.mkdir(parents=True, exist_ok=True)
NIGHT, PAPER, RED = (np.array(c, np.float32) for c in ((14, 14, 14), (234, 227, 219), (200, 22, 29)))
grey = lambda im: np.asarray(im.convert('RGB'), np.float32) @ np.array([.299, .587, .114], np.float32) / 255
pic = lambda a: Image.fromarray(np.clip(a + .5, 0, 255).astype('uint8'))
rng = np.random.default_rng(3)


def curve(v, lo, hi, g=1.0, s=.0):   # stretch, lift the middle, then a soft S
    v = np.clip((v - lo) / (hi - lo), 0, 1) ** g; return v + s * (v * v * (3 - 2 * v) - v)


def noise(w, h, lo, hi):             # clouds between two sizes (in pixels) that tile without a seam, mean 0, about -1 to 1
    f = np.hypot(np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]); s = np.fft.rfft2(rng.standard_normal((h, w))); s *= np.exp(-(f * lo) ** 2) * (1 - np.exp(-(f * hi) ** 2))
    a = np.fft.irfft2(s, (h, w)); return (a / (a.std() * 2.5)).astype(np.float32)


def along(v, wide, reach, sig):      # averages along the edges of a picture, never across them
    gy, gx = np.gradient(blur(v, 1.2)); a, b, c = (blur(q, wide) for q in (gx * gx, gx * gy, gy * gy)); ang = .5 * np.arctan2(2 * b, a - c) + np.pi / 2
    tx, ty, sure = np.cos(ang).astype(np.float32), np.sin(ang).astype(np.float32), np.clip(np.sqrt((a - c) ** 2 + 4 * b * b) / (a + c + 2e-5), 0, 1) ** .7
    h, w = v.shape; y0, x0 = np.mgrid[0:h, 0:w].astype(np.float32); tot, wt = v.copy(), 1
    for way in (1, -1):
        x, y, px, py = x0.copy(), y0.copy(), tx * way, ty * way
        for k in range(1, reach + 1):
            x += px; y += py; i, j = np.clip(np.rint(y), 0, h - 1).astype(int), np.clip(np.rint(x), 0, w - 1).astype(int); s = np.where(tx[i, j] * px + ty[i, j] * py < 0, -1, 1); px, py = tx[i, j] * s, ty[i, j] * s
            g = float(np.exp(-k * k / (2 * sig * sig))); tot += g * map_coordinates(v, (y, x), order=1, mode='nearest'); wt += g
    return v + (tot / wt - v) * sure


def enlarge(im, box, size):          # the visit photo came 450 pixels wide: made larger without steps at its edges. Nothing is added to it
    v = blur(grey(im.resize((im.width // 3, im.height // 3), Image.BOX)), .5).astype(np.float32); v = np.asarray(Image.fromarray(v).resize(size, Image.BICUBIC, box=[q / 3 for q in box]), np.float32)
    v = along(along(v, 5, 9, 4.5), 4, 6, 3); v = along(np.clip(v + 1.4 * (v - blur(v, 2.4)), 0, 1).astype(np.float32), 3, 4, 2)
    return v + .038 * blur(np.random.default_rng(5).standard_normal(v.shape), .75) * (.35 + v * (1 - v) * 2.6)   # and the grain of a print, so that it stays a photo


# cutouts: the photo in black and white, with the outline made for the second reel
for name, photo, cut, up, lo, hi, g in (('tank', 'tank1.jpg', 'ps-tank.png', 1.45, .03, .80, .92), ('visit', 'visit.jpg', 'ps-visit.png', 1.45, .02, .84, .88)):
    im, a = Image.open(ONE / photo).convert('RGB'), Image.open(TWO / cut).getchannel('A'); box = a.point(lambda v: 255 if v > 24 else 0).getbbox(); a = a.crop(box); size = [round(v * up) for v in a.size]
    v = curve(enlarge(im, box, size) if name == 'visit' else grey(im.crop(box).resize(size, Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 70, 2))), lo, hi, g, .45); a = a.resize(size, Image.LANCZOS); soft = np.asarray(a, np.float32) / 255; a = np.asarray(a.filter(ImageFilter.GaussianBlur(3.2 if name == 'visit' else 1.7)), np.float32) / 255; a = np.clip((a - .54) / .34, 0, 1); part, n = label(a < .98); big = np.bincount(part.ravel()) > 900; a = np.where(big[part] | (part == 0), a, 1)   # a smooth edge just inside the outline, pinholes closed
    if name == 'tank':   # its front is hidden by real dust, which should fade and not end in an edge
        yy, xx = np.mgrid[0:size[1], 0:size[0]]; near = np.clip((xx / size[0] - .56) / .10, 0, 1) * np.clip((yy / size[1] - .56) / .10, 0, 1); a = a * (1 - near) + near * np.clip((soft - .06) / .86, 0, 1) ** 1.25
    o = pic(np.repeat((v * 236 + 8)[..., None], 3, 2)); o.putalpha(pic(a * 255)); o.save(OUT / f'{name}.png'); print(name, o.size)
if len(__import__("sys").argv) > 1: raise SystemExit   # python3 prep.py cut: only the cut-outs
im = Image.open(ONE / 'camp.jpg').convert('RGB'); im = im.resize([round(v * 1.6) for v in im.size], Image.LANCZOS); v = curve(grey(im), .02, .93, .95, .5); pic(np.repeat((v * 228 + 10)[..., None], 3, 2)).save(OUT / 'camp.jpg', quality=92)
# grounds
W, H = 1080, 1920; y, x = np.mgrid[0:H, 0:W].astype(np.float32); r = np.hypot((x - W / 2) / W, (y - H * .46) / H)
soft, fine = noise(W, H, 60, 500), noise(W, H, 1.2, 5); fibre = np.asarray(pic(128 + 60 * noise(W, H, .8, 3)).filter(ImageFilter.GaussianBlur(.7)), np.float32) / 128 - 1
pic(PAPER * (1 + .012 * soft + .010 * fine + .016 * fibre - .16 * np.clip(r - .28, 0, 1) ** 1.3)[..., None]).save(OUT / 'paper.jpg', quality=94, subsampling=0)
pic(PAPER * (.985 + .012 * soft + .010 * fine + .016 * fibre)[..., None]).save(OUT / 'plain.jpg', quality=94, subsampling=0)      # without dark corners, for the long page
glow = np.exp(-(((x - W * 1.02) / 620) ** 2 + ((y - H * .10) / 760) ** 2)); pic(np.array([19, 18, 18]) * (1 - .55 * np.clip(r / .62, 0, 1) ** 1.6 + .05 * soft)[..., None] + np.array([34, 3, 5]) * glow[..., None] * .55).save(OUT / 'room.jpg', quality=94, subsampling=0)
pic(RED * (1.04 + .02 * soft + .02 * fine - .52 * np.clip(r - .16, 0, 1) ** 1.25)[..., None]).save(OUT / 'red.jpg', quality=94, subsampling=0)
# a stretch of road, 1080 x 1920 = 9 x 16 m, that joins itself; blurred down its length as the car goes
stone, wear, stain = noise(W, H, 1.0, 5), noise(W, H, 5, 60), noise(W, H, 50, 700); v = .40 + .13 * stone + .06 * wear + .06 * stain
for c, s, d in ((235, 46, -.05), (440, 46, -.05), (640, 46, -.05), (845, 46, -.05), (540, 20, -.05)): v += d * np.exp(-((x - c) / s) ** 2)
worn = np.clip(.86 + .30 * noise(W, H, 2, 14), 0, 1); line = lambda c, w: np.clip((w / 2 - np.abs(x - c)) / 1.5 + .5, 0, 1); dash = (((y + 120) % 960) < 400).astype(np.float32)
paint = np.clip(line(120, 17) + line(960, 17) + 0 * dash, 0, 1) * worn; v = v * (1 - paint) + .92 * paint; v[:, :70] *= .55; v[:, 1010:] *= .72
def drag(a, n): c = np.cumsum(np.concatenate([a[-n:], a]), 0); return (c[n:] - c[:-n]) / n
pic(np.repeat((drag(v, 14) * 255)[..., None], 3, 2)).save(OUT / 'road.jpg', quality=92); m = pic(drag(worn, 6)[:700] * 255).resize((540, 350), Image.LANCZOS); o = Image.new('LA', m.size, 255); o.putalpha(m); o.save(OUT / 'worn.png')     # where the paint is worn off
# a faint grain for the dark scenes
g = noise(540, 960, .8, 3.2); a = np.zeros((960, 540, 4), 'uint8'); a[..., :3] = np.where(g > 0, 255, 0)[..., None]; a[..., 3] = np.clip(np.abs(g) * 9, 0, 16); Image.fromarray(a).save(OUT / 'grain.png')
# soft dust and a cone of light
c = np.clip(1 - np.abs(x - W / 2) / (70 + y * .30), 0, 1) ** 1.4 * np.clip(1 - y / 1500, 0, 1) ** 1.3 * np.clip(y / 60, 0, 1); a = np.zeros((H, W, 4), 'uint8'); a[..., :3] = 255; a[..., 3] = np.clip(c * 74 * (1 + .25 * noise(W, H, 30, 300)), 0, 255); Image.fromarray(a).filter(ImageFilter.GaussianBlur(9)).save(OUT / 'cone.png'); print('done')
