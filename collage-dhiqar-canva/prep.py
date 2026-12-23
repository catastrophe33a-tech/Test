#!/usr/bin/env python3
"""Two-colour prints of the photos for the Canva reel: every brightness becomes a walk through the ten shades of palette.json.
   python3 prep.py     reads the pictures of collage-dhiqar and collage-dhiqar-2, writes assets/img. Recolour, crop and resize only."""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
HERE = Path(__file__).parent
ONE, TWO, OUT = HERE.parent / 'collage-dhiqar/assets/img', HERE.parent / 'collage-dhiqar-2/assets/img', HERE / 'assets/img'
P = {k: np.array([int(v[i:i + 2], 16) for i in (1, 3, 5)], np.float32) for k, v in json.loads((HERE / 'palette.json').read_text()).items()}
WALK = {
    'fire': ((0, 'night'), (.22, 'burgundy'), (.46, 'blushed'), (.66, 'honey'), (.84, 'nude'), (1, 'ivory')),
    'red': ((0, 'night'), (.35, 'burgundy'), (.75, 'blushed'), (1, 'rose')),
    'gold': ((0, 'olive'), (.5, 'honey'), (1, 'ivory')),
    'green': ((0, 'night'), (.3, 'olive'), (.62, 'sage'), (1, 'ivory')),
    'paper': ((0, 'night'), (.55, 'feathers'), (.93, 'ivory'), (1, 'ivory')),
    'stone': ((0, 'night'), (.5, 'feathers'), (1, 'ivory'))}


def light(im):
    return np.asarray(im.convert('RGB'), np.float32) @ np.array([.299, .587, .114], np.float32) / 255


def tone(v, walk, gamma=1.0):
    v = np.clip(v, 0, 1) ** gamma; x = [s[0] for s in WALK[walk]]; c = np.array([P[s[1]] for s in WALK[walk]])
    return np.stack([np.interp(v, x, c[:, i]) for i in range(3)], -1)


def pic(a):
    return Image.fromarray(np.clip(a + .5, 0, 255).astype('uint8'))


def stretch(v, lo=1, hi=99):
    a, b = np.percentile(v, (lo, hi)); return np.clip((v - a) / (b - a), 0, 1)


def save(im, name):
    im.save(OUT / name, quality=92, subsampling=0) if name.endswith('jpg') else im.save(OUT / name)
    print(name, im.size)


# the burning car, 72 frames of 640x611 in 8 columns. A soft blur first: it is enlarged on screen, and blocks would show
sheet = Image.open(TWO / 'fire-colour.jpg'); v = light(sheet.filter(ImageFilter.GaussianBlur(1.1)))
save(pic(tone(v, 'fire', .92)), 'fire.jpg')
fw, fh = sheet.width // 8, sheet.height // 9
cell = lambda n: (slice(n // 8 * fh, (n // 8 + 1) * fh), slice(n % 8 * fw, (n % 8 + 1) * fw))
for name, walk, start in (('red', 'red', 30), ('gold', 'gold', 30), ('green', 'green', 30)):  # 18 frames for the three stripes
    save(pic(np.concatenate([np.concatenate([tone(v[cell(start + r * 6 + c)], walk) for c in range(6)], 1) for r in range(3)])), f'fire-{name}.jpg')
for name, src, walk, g in (('camp', ONE / 'camp.jpg', 'green', .85), ('page', ONE / 'st2.jpg', 'paper', 1), ('page-gold', ONE / 'st2.jpg', 'gold', 1)):
    im = Image.open(src); im = im.resize((round(im.width * 1.6), round(im.height * 1.6)), Image.LANCZOS)
    save(pic(tone(stretch(light(im)) if name == 'camp' else light(im), walk, g)), f'{name}.jpg')
for name, src, scale, gain, lift in (('tank', 'ps-tank.png', 1.36, 1.25, .02), ('visit', 'ps-visit.png', 1.3, 1.3, .03)):
    im = Image.open(TWO / src).convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox())
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    o = pic(tone(light(im) * gain + lift, 'stone')); o.putalpha(im.getchannel('A')); save(o, f'{name}.png')
# paper grain, laid over everything
g = np.random.default_rng(5).normal(0, 1, (960, 540)); g = np.asarray(Image.fromarray(((g * 40) + 128).clip(0, 255).astype('uint8')).resize((1080, 1920), Image.BICUBIC).filter(ImageFilter.GaussianBlur(.7)), np.float32) - 128
a = np.zeros((1920, 1080, 4), 'uint8'); a[..., :3] = np.where(g > 0, 255, 0)[..., None]; a[..., 3] = np.clip(np.abs(g) * .30, 0, 22); Image.fromarray(a).save(OUT / 'grain.png'); print('grain.png')
