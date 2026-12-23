#!/usr/bin/env python3
"""Closes the hairlines between joined letters in the film that Canva exported, and changes nothing else.
   python3 seal.py exported.mp4 finished.mp4     (needs ffmpeg, node, numpy)
Joined letters of Canva's Cairo touch without overlapping, so where a join misses a whole pixel the picture shows a thin upright line.
type.mjs knows where every join is. There, and only in rows with ink on both sides, three columns are filled in from the ink beside them."""
import json
import subprocess
import sys
from pathlib import Path
import numpy as np
src, out = sys.argv[1:3]; W, H = 1080, 1920; here = Path(__file__).parent
pages = json.loads(subprocess.check_output(['node', '-e', "import('./type.mjs').then(async (m) => console.log(JSON.stringify(await m.layout())))", 'x'], cwd=here))
rgb = {k: [int(v[i:i + 2], 16) for i in (1, 3, 5)] for k, v in json.loads((here / 'palette.json').read_text()).items()}
luma = lambda c: 16 + 219 / 255 * (.2126 * c[0] + .7152 * c[1] + .0722 * c[2])
read = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-'], stdout=subprocess.PIPE, bufsize=1 << 24)
write = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-s', f'{W}x{H}', '-r', '30', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-i', '-', '-i', src,
                          '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'copy', '-movflags', '+faststart', out], stdin=subprocess.PIPE, bufsize=1 << 24)
size = W * H * 3 // 2; n = filled = 0


def across(plane, rows, a, b):
    """columns a..b of these rows become a straight blend of the columns just outside them"""
    left, right = plane[rows, a - 1].astype(float), plane[rows, b + 1].astype(float)
    for c in range(a, b + 1):
        k = (c - a + 1) / (b - a + 2); plane[rows, c] = np.rint(left * (1 - k) + right * k).astype(np.uint8)


for page in pages:
    last = round(page['end'] * 30); seams = [(int(x), t['ink'][1], t['ink'][3], luma(rgb[t['color']])) for t in page['text'] for x in t['seams']]
    while n < last:
        f = np.frombuffer(read.stdout.read(size), np.uint8).copy(); assert f.size == size, f'the film ends at frame {n}'
        y, u, v = f[:W * H].reshape(H, W), f[W * H:W * H * 5 // 4].reshape(H // 2, W // 2), f[W * H * 5 // 4:].reshape(H // 2, W // 2); jobs = []
        for x, top, tall, ink in seams:
            lo, hi = max(0, top - 2), min(H, top + tall + 2); side = y[lo:hi, [x - 3, x - 2, x + 2, x + 3]].astype(float)
            same = np.abs(side - ink).max(1) < 26                                                       # ink on both sides
            edge = (np.roll(same, 1) | np.roll(same, -1)) & (np.abs(side[:, 1] - side[:, 2]) < 20)      # the soft row above and below it
            rows = np.flatnonzero(same | edge) + lo; whole = np.flatnonzero(same) + lo
            jobs.append((x, rows, np.intersect1d(whole[whole % 2 == 0] // 2, whole[whole % 2 == 1] // 2))); filled += rows.size
        for x, rows, half in jobs:
            across(y, rows, x - 1, x + 1)
            for plane in (u, v):
                across(plane, half, (x - 1) // 2, (x + 1) // 2)
        write.stdin.write(f.tobytes()); n += 1
write.stdin.close(); read.stdout.close(); assert write.wait() == 0
print(n, 'frames,', sum(len(t['seams']) for p in pages for t in p['text']), 'joins,', filled // n, 'rows filled in per frame')
