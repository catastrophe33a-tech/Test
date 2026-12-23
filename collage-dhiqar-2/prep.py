#!/usr/bin/env python3
"""Gives the Photoshop results (assets/img/ps-*) the ten shades of palette.json and saves them as assets/img/d-*.
   python3 prep.py [name ...]     needs numpy and Pillow. Plain recolouring, cropping and resizing only."""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).parent
D = HERE / 'assets/img'
PAL = {k: tuple(int(v[i:i + 2], 16) for i in (1, 3, 5)) for k, v in json.loads((HERE / 'palette.json').read_text()).items()}
NIGHT, BURGUNDY, BLUSHED, ROSE, NUDE, FEATHERS, IVORY, HONEY, SAGE, OLIVE = (PAL[k] for k in ('night', 'burgundy', 'blushed', 'rose', 'nude', 'feathers', 'ivory', 'honey', 'sage', 'olive'))
FIRE = ((0, NIGHT), (.2, BURGUNDY), (.4, BLUSHED), (.58, HONEY), (.78, NUDE), (1, IVORY))  # from the dark to the flame
load = lambda n: np.asarray(Image.open(D / n).convert('RGB'), np.float32) / 255
light = lambda a: a @ np.array([.299, .587, .114], np.float32)
pic = lambda a: Image.fromarray(np.clip(a + .5, 0, 255).astype('uint8'))


def tone(v, stops):
    """brightness 0-1 -> a walk through the given shades"""
    x, c = [s[0] for s in stops], np.array([s[1] for s in stops], np.float32)
    return np.stack([np.interp(v, x, c[:, i]).astype(np.float32) for i in range(3)], -1)


def duo(a, dark, bright, lo=.03, hi=.97):
    return pic(tone(np.clip((light(a) - lo) / (hi - lo), 0, 1), ((0, dark), (1, bright))))


def torn(a, stops):
    """a glitch picture: its brightness in the shades, its red and cyan ghosts in rose and gold"""
    o, d = tone(light(a), stops), a[..., 0] - (a[..., 1] + a[..., 2]) / 2
    for shade, k in ((ROSE, d), (HONEY, -d)):
        k = np.clip((k - .12) * 1.5, 0, .95)[..., None]; o = o * (1 - k) + np.array(shade, np.float32) * k
    return pic(o)


def inks(a):
    """colour print dots: yellow, magenta and cyan dots become gold, rose and olive ink on ivory paper"""
    o = np.broadcast_to(np.array(IVORY, np.float32), a.shape).copy()
    for i, ink in ((2, HONEY), (1, BLUSHED), (0, OLIVE)):
        o *= 1 - (1 - a[..., i:i + 1]) * (1 - np.array(ink, np.float32) / np.array(IVORY, np.float32))
    return o


def save(im, name):
    im.save(D / name, quality=93, subsampling=0) if name.endswith('jpg') else im.save(D / name)
    print(name, im.size)


def cutout(name, out, scale, gain, lift, border):
    """crop, enlarge and brighten a black-and-white cutout; border = width of the paper edge"""
    im = Image.open(D / name).convert('RGBA')
    x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    im = im.crop((x0, y0, x1, y1))
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    a, al = np.asarray(im.convert('L'), np.float32) / 255, im.getchannel('A')
    top = pic(tone(np.clip(a * gain + lift, 0, 1), ((0, NIGHT), (.62, FEATHERS), (1, IVORY)))).convert('RGBA'); top.putalpha(al)
    if border:
        m = border * 2
        edge = Image.new('L', (im.width + 2 * m, im.height + 2 * m), 0)
        edge.paste(al.point(lambda v: 255 if v > 110 else 0), (m, m))
        edge = edge.filter(ImageFilter.MaxFilter(border * 2 + 1)).filter(ImageFilter.GaussianBlur(1.6)).point(lambda v: max(0, min(255, int((v - 70) * 2.2))))
        base = Image.merge('RGBA', [Image.new('L', edge.size, c) for c in IVORY] + [edge])
        lay = Image.new('RGBA', edge.size); lay.paste(top, (m, m))
        top = Image.alpha_composite(base, lay)
    save(top, out)


def fire():
    a = load('ps-fire.jpg'); v = light(a)[..., None]
    save(pic(inks(a) * .45 + tone(np.clip(light(a) * 1.04, 0, 1), FIRE) * .55), 'd-fire.jpg')
    save(torn(load('ps-fire-glitch.jpg'), FIRE), 'd-fire-glitch.jpg')
    save(duo(load('ps-fire-bw.jpg'), NIGHT, BLUSHED), 'd-fire-end.jpg')


def clip():
    save(pic(tone(np.clip(light(load('fire-colour.jpg')) ** .88, 0, 1), FIRE)), 'd-clip.jpg')


def page():
    save(pic(tone(light(load('st2.jpg')), ((0, NIGHT), (.55, FEATHERS), (.94, IVORY), (1, IVORY)))), 'd-page.jpg')


def photos():
    for n, walk in (('tanks', ((0, NIGHT), (.55, FEATHERS), (1, IVORY))), ('camp', ((0, OLIVE), (1, IVORY)))):
        save(pic(tone(np.clip((light(load(f'ps-{n}.jpg')) - .03) / .94, 0, 1), walk)), f'd-{n}.jpg')
        save(torn(load(f'ps-{n}-glitch.jpg'), walk), f'd-{n}-glitch.jpg')
    cutout('ps-tank.png', 'd-tank.png', 1.36, 1.22, .03, 0)
    cutout('ps-visit.png', 'd-visit.png', 1.16, 1.3, .035, 7)


def grounds():
    g = load('ps-grads.jpg'); corner, rise, smoke = g[:, :1080], g[:, 1080:2160], g[:, 2160:]
    for name, a, dark, bright in (('who', corner, NIGHT, BURGUNDY), ('usa', rise, NIGHT, BLUSHED), ('page', smoke[::-1], tuple(int(v * .8) for v in HONEY), HONEY), ('quote', corner, IVORY, HONEY),
                                  ('why', rise, ROSE, BURGUNDY), ('days', smoke, NIGHT, BURGUNDY), ('visit', corner[:, ::-1], SAGE, IVORY), ('iran', rise, NIGHT, BURGUNDY), ('iraq', rise, NIGHT, OLIVE)):
        save(duo(a, dark, bright), f'd-bg-{name}.jpg')


def maps():
    save(duo(load('ps-map1.jpg'), NIGHT, IVORY), 'd-map1.jpg')
    save(duo(load('ps-map2.jpg'), NIGHT, IVORY), 'd-map2.jpg')
    # the three countries: brightness becomes opacity, so each one can lie on any background
    s = load('ps-shapes.jpg').mean(2)
    for i, (name, col) in enumerate((('iran', BLUSHED), ('usa', NUDE), ('iraq', IVORY))):
        a = np.clip((s[:, i * 1080:(i + 1) * 1080] - .07) / .86, 0, 1)
        a[:, :8] = a[:, -8:] = 0
        save(Image.fromarray(np.dstack([np.full(a.shape, c, np.uint8) for c in col] + [(a * 255).astype('uint8')])), f'd-{name}.png')


for f in (fire, clip, page, photos, grounds, maps):
    if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]:
        f()
