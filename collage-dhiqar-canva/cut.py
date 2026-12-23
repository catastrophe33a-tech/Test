#!/usr/bin/env python3
"""Cuts the rendered picture layer and its sound into one clip per Canva page. A Canva page lasts exactly as long as its clip.
   python3 cut.py raw.mp4 sound.wav folder [I1,I2,...]     (needs ffmpeg; pages.mjs gives the times; the list picks single pages)"""
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
raw, wav, out, only = sys.argv[1], sys.argv[2], Path(sys.argv[3]), sys.argv[4].split(',') if len(sys.argv) > 4 else None; out.mkdir(parents=True, exist_ok=True)
pages = json.loads(subprocess.check_output(['node', '-e', "import('./pages.mjs').then(m => console.log(JSON.stringify(m.PAGES.map(p => [p.id, p.t, p.end]))))"], cwd=Path(__file__).parent))
# the renderer writes its colours with the older matrix; the finished clip must say and be BT.709
fix = 'scale=in_color_matrix=bt601:in_range=tv:out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p'


def cut(job):
    n, (name, a, b) = job
    f0, f1 = round(a * 30), round(b * 30); s0 = f0 * 1600; k = (f1 - f0) * 1600 // 1024 * 1024   # sound in whole AAC blocks, never longer than the picture
    f = out / f'{n:02d}-{name}.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-i', wav, '-filter_complex', f'[0:v]trim=start_frame={f0}:end_frame={f1},setpts=PTS-STARTPTS,{fix}[v];[1:a]atrim=start_sample={s0}:end_sample={s0 + k},asetpts=PTS-STARTPTS,afade=t=in:d=0.002,afade=t=out:st={k / 48000 - .003:.5f}:d=0.003[a]',
                    '-map', '[v]', '-map', '[a]', '-r', '30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', str(f)], check=True)
    got = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-count_packets', '-show_entries', 'stream=codec_type,nb_read_packets,duration', '-of', 'json', str(f)]))['streams']
    v = next(s for s in got if s['codec_type'] == 'video'); w = next(s for s in got if s['codec_type'] == 'audio')
    good = int(v['nb_read_packets']) == f1 - f0 and float(w['duration']) <= float(v['duration']) + 1e-3
    return f"{f.name} {v['nb_read_packets']} frames {'ok' if good else 'WRONG'} {f.stat().st_size // 1000} kB"


with ThreadPoolExecutor(4) as pool:
    for line in pool.map(cut, [(n, p) for n, p in enumerate(pages, 1) if not only or p[0] in only]):
        print(line, flush=True)
