#!/usr/bin/env python3
"""Gives the Photoshop results (assets/img/ps-*) the reel's colours and saves them as assets/img/d-*.
   python3 prep.py        needs numpy and Pillow. Plain recolouring, cropping and resizing only."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

D = Path(__file__).parent / 'assets/img'
INK, CREAM, PAPER, RED = (20, 18, 16), (244, 239, 230), (236, 228, 212), (217, 53, 43)
load = lambda n: np.asarray(Image.open(D / n).convert('RGB'), np.float32) / 255


def duo(a, dark, light, lo=0.03, hi=0.97):
    """black -> dark, white -> light, channel by channel, so the red/cyan split of a glitch picture survives"""
    a = np.clip((a - lo) / (hi - lo), 0, 1)
    d, l = np.array(dark, np.float32), np.array(light, np.float32)
    return Image.fromarray((d + (l - d) * a + .5).astype('uint8'))


def save(im, name):
    im.save(D / name, quality=93, subsampling=0) if name.endswith('jpg') else im.save(D / name)
    print(name, im.size)


save(duo(load('ps-map1.jpg'), INK, CREAM), 'd-map1.jpg')
save(duo(load('ps-map2.jpg'), INK, CREAM), 'd-map2.jpg')
for n in ('tanks', 'tanks-glitch', 'camp', 'camp-glitch'):
    save(duo(load(f'ps-{n}.jpg'), INK, PAPER), f'd-{n}.jpg')
save(duo(load('ps-fire-bw.jpg'), (22, 8, 7), RED), 'd-fire-end.jpg')

g = load('ps-grads.jpg')
corner, rise, smoke = g[:, :1080], g[:, 1080:2160], g[:, 2160:]
save(duo(corner, INK, RED), 'd-bg-who.jpg')
save(duo(rise, RED, INK), 'd-bg-why.jpg')
save(duo(smoke, INK, (128, 32, 26)), 'd-bg-days.jpg')
save(duo(corner[:, ::-1], RED, CREAM), 'd-bg-visit.jpg')
save(duo(rise, INK, (92, 84, 74)), 'd-bg-react.jpg')
save(duo(smoke[::-1], (150, 30, 25), RED), 'd-bg-page.jpg')
save(duo(corner, PAPER, RED), 'd-bg-quote.jpg')

# the three countries: brightness becomes opacity, so each one can lie on any background
s = load('ps-shapes.jpg').mean(2)
for i, (name, col) in enumerate((('iran', RED), ('usa', CREAM), ('iraq', CREAM))):
    a = np.clip((s[:, i * 1080:(i + 1) * 1080] - .07) / .86, 0, 1)
    a[:, :8] = a[:, -8:] = 0
    save(Image.fromarray(np.dstack([np.full(a.shape, c, np.uint8) for c in col] + [(a * 255).astype('uint8')])), f'd-{name}.png')


def cutout(name, out, scale, gain, lift, border):
    """crop, enlarge and brighten a black-and-white cutout; border = width of the cream paper edge"""
    im = Image.open(D / name).convert('RGBA')
    x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    im = im.crop((x0, y0, x1, y1))
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    a, al = np.asarray(im.convert('L'), np.float32) / 255, im.getchannel('A')
    grey = Image.fromarray((np.clip(a * gain + lift, 0, 1) * 255).astype('uint8'))
    top = Image.merge('RGBA', (grey, grey, grey, al))
    if border:
        m = border * 2
        edge = Image.new('L', (im.width + 2 * m, im.height + 2 * m), 0)
        edge.paste(al.point(lambda v: 255 if v > 110 else 0), (m, m))
        edge = edge.filter(ImageFilter.MaxFilter(border * 2 + 1)).filter(ImageFilter.GaussianBlur(1.6)).point(lambda v: max(0, min(255, int((v - 70) * 2.2))))
        base = Image.merge('RGBA', [Image.new('L', edge.size, c) for c in CREAM] + [edge])
        lay = Image.new('RGBA', edge.size); lay.paste(top, (m, m))
        top = Image.alpha_composite(base, lay)
    save(top, out)


cutout('ps-tank.png', 'd-tank.png', 1.36, 1.22, .03, 0)
cutout('ps-visit.png', 'd-visit.png', 1.16, 1.3, .035, 7)
