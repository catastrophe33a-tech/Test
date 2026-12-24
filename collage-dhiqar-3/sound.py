"""Soundtrack: a low pulse on the beat, air under it, and one sound for every move in sfx.json (written by build.mjs). All of it is
synthesised here or comes from the paper sounds of the collage skill; no music.   python3 sound.py renders/sound.wav"""
import json
import subprocess
import sys
from pathlib import Path
import numpy as np
HERE = Path(__file__).parent; OLD = HERE.parent / 'collage-dhiqar-2'; R = 48000
DUR = float((HERE / 'duration').read_text()); N = int(R * DUR); T = lambda d: np.arange(int(R * d)) / R; db = lambda v: 10 ** (v / 20)
# the generators of the second reel, up to where its own mix starts
src = (OLD / 'sound.py').read_text().split("CFG = {")[0].replace("open('duration')", f"open({str(HERE / 'duration')!r})").replace("assets/sfx/", f"{OLD}/assets/sfx/"); exec(src)
norm = lambda a: a / np.abs(a).max()
env = lambda t, a, k: np.minimum(1, t / a) * np.exp(-t / k)
ping = lambda t, f, k: np.sin(2 * np.pi * f * t) * np.exp(-t / k)


def grains(d, n, lo, hi, long, dens, seed):   # many short grains: sand, paper, sparks
    g = np.random.default_rng(seed); o = np.zeros(int(R * d)); m = int(R * long); w = np.hanning(m); b = band(d + long, lo, hi, seed)
    for k in range(n): i = int(dens(g.random()) * (len(o) - m - 1)); j = g.integers(0, len(b) - m); o[i:i + m] += b[j:j + m] * w * g.uniform(.2, 1)
    return o


t = T(.42); tear = band(.42, 900, 7500, 41) * (.35 + .65 * np.repeat(np.random.default_rng(5).random(len(t) // 160 + 1), 160)[:len(t)]) * np.minimum(1, t / .03) * np.exp(-np.maximum(0, t - .16) / .07) + .4 * band(.42, 200, 900, 42) * np.exp(-t / .08)
t = T(.5); rope = band(.5, 500, 2600, 43) * (.3 + .7 * np.abs(np.sin(2 * np.pi * (26 * t + 30 * t * t)))) * np.sin(np.pi * np.clip(t / .5, 0, 1)) ** 1.2
t = T(.35); knotS = .8 * sweep(.35, 320, 120, .03) * np.exp(-t / .05) + .6 * band(.35, 700, 3800, 44) * np.exp(-t / .035) + .25 * band(.35, 500, 2200, 45) * env(t, .05, .08)
t = T(2.6); road = (band(2.6, 45, 320, 46) + .30 * band(2.6, 700, 3400, 47)) * np.minimum(1, t / .3) * np.minimum(1, (2.6 - t) / .25) * (.85 + .15 * np.sin(2 * np.pi * 3.1 * t))
t = T(1.5); f = 118 - 26 * np.clip((t - .55) / .35, 0, 1); ph = 2 * np.pi * np.cumsum(f) / R; drone = sum(np.sin(k * ph + k) / k for k in range(1, 9)) * np.exp(-((t - .68) / .34) ** 2) * (.8 + .2 * np.sin(2 * np.pi * 31 * t)) + .35 * band(1.5, 300, 2400, 48) * np.exp(-((t - .7) / .22) ** 2)
t = T(2.4); hum = (np.sin(2 * np.pi * 100 * t) + .7 * np.sin(2 * np.pi * 200 * t + 1) + .5 * np.sin(2 * np.pi * 300 * t) + .3 * np.sin(2 * np.pi * 700 * t) + .25 * band(2.4, 900, 4200, 50)) * (1 - .25 * sum(np.clip((t - u) / .012, 0, 1) for u in (.3, .6, .9, 1.2))) * np.minimum(1, t / .02)   # four lamps, one quieter with each that goes
t = T(.6); bulb = 1.1 * band(.6, 2400, 11000, 49) * np.exp(-t / .0045) + .50 * ping(t, 3170, .045) + .32 * ping(t, 4730, .030) + .20 * ping(t, 6120, .020) + .9 * sweep(.6, 230, 62, .03) * np.exp(-t / .07) + .30 * band(.6, 300, 1900, 51) * np.exp(-t / .05)
t = T(1.6); strike = np.tanh(2.6 * sweep(1.6, 210, 30, .06) * np.exp(-t / .42)) + .95 * band(1.6, 300, 9000, 52) * np.exp(-t / .05) + .7 * band(1.6, 60, 700, 53) * np.exp(-t / .5)
t = T(.5); outS = band(.5, 250, 5000, 54) * np.exp(-t / .07) + .7 * sweep(.5, 150, 40, .10) * np.exp(-t / .14)
t = T(.9); lamp = .9 * band(.9, 500, 6000, 55) * np.exp(-t / .007) + .9 * ping(t, 142, .05) + .45 * ping(t, 1180, .016) + .30 * np.concatenate([np.zeros(int(.052 * R)), (band(.9, 900, 5000, 56) * np.exp(-t / .010))[:len(t) - int(.052 * R)]]) + .10 * (np.sin(2 * np.pi * 100 * t) + .5 * np.sin(2 * np.pi * 200 * t)) * np.exp(-t / .22) + .12 * band(.9, 150, 900, 57) * np.exp(-t / .3)
t = T(.8); twang = sum(ping(t, 96 * k * (1 + .0008 * k * k), .30 / k ** .8) / k ** .7 for k in range(1, 9)) * (1 + .5 * np.sin(2 * np.pi * 5.5 * t)) + .5 * band(.8, 700, 4000, 58) * np.exp(-t / .012)
t = T(.5); q = t / .5; strain = band(.5, 350, 1700, 59) * (np.sin(2 * np.pi * (14 * t + 60 * t * t)) > .2) * q ** 1.5 + .35 * np.sin(2 * np.pi * np.cumsum(170 + 260 * q ** 2) / R) * q ** 2
t = T(.7); snap = 1.2 * band(.7, 1200, 11000, 60) * np.exp(-t / .006) + .9 * sweep(.7, 900, 110, .018) * np.exp(-t / .05) + .5 * sum(ping(t, 143 * k, .12 / k) for k in range(1, 6)) + .5 * np.concatenate([np.zeros(int(.03 * R)), (band(.7, 1500, 8000, 61) * np.exp(-t / .03))[:len(t) - int(.03 * R)]])
t = T(.6); thudS = np.tanh(1.8 * sweep(.6, 120, 42, .05) * np.exp(-t / .16)) + .55 * band(.6, 120, 1100, 62) * np.exp(-t / .05)
t = T(1.3); q = t / 1.3; f = 210 + 130 * np.sin(2 * np.pi * .9 * t) + 120 * q; saw = lambda f: 2 * ((np.cumsum(f) / R) % 1) - 1; creak = saw(f * .25) * (.35 + .65 * (np.sin(2 * np.pi * np.cumsum(17 + 22 * q) / R) > -.1)); F = np.fft.rfft(creak); fr = np.fft.rfftfreq(len(t), 1 / R); creak = np.fft.irfft(F * (np.exp(-((fr - 620) / 210) ** 2) + .8 * np.exp(-((fr - 1350) / 320) ** 2) + .4 * np.exp(-((fr - 2500) / 500) ** 2)), len(t)) * np.sin(np.pi * np.clip(q, 0, 1)) ** .7
t = T(1.8); shine = sum(ping(t, f0, .9) * a for f0, a in ((523.3, .5), (784, .4), (1046.5, .3), (1568, .18))) * np.minimum(1, t / .5) * np.exp(-np.maximum(0, t - .6) / .5) + .25 * band(1.8, 3000, 11000, 63) * np.minimum(1, t / .8) * np.exp(-np.maximum(0, t - .8) / .3)
t = T(1.1); dust = 1.5 * grains(1.1, 900, 1500, 9500, .009, lambda q: q ** 1.4, 64) * np.exp(-t / .5) + .5 * band(1.1, 500, 4200, 65) * env(t, .05, .30)
t = T(.75); q = t / .75; swell = (band(.75, 60, 700, 66) + .5 * np.sin(2 * np.pi * np.cumsum(45 + 60 * q) / R)) * q ** 2.2
t = T(.4); rattle = sum(np.concatenate([np.zeros(int(d * R)), (band(.4, 1400, 7000, 67 + i) * np.exp(-t / .006) + .8 * ping(t, 2100 + 260 * i, .010) + .5 * ping(t, 880 + 70 * i, .014))[:len(t) - int(d * R)]]) * g for i, (d, g) in enumerate(((0, 1), (.041, .55), (.093, .7), (.17, .35))))
FX |= {k: st(norm(v)) for k, v in {'tear': tear, 'rope': rope, 'knot': knotS, 'road': road, 'hum': hum, 'bulb': bulb, 'strike': strike, 'out': outS, 'lamp': lamp, 'twang': twang, 'strain': strain, 'snap': snap, 'thud': thudS, 'creak': creak, 'shine': shine, 'dust': dust, 'swell': swell, 'dice': rattle}.items()}
d = norm(drone); p = np.clip((T(1.5) - .3) / .8, 0, 1); FX['drone'] = np.stack([d * np.sqrt(1 - .7 * p), d * np.sqrt(.3 + .7 * p)], 1)
LEVEL = {'boom': -9, 'hit': -10, 'paper-flick': -13, 'paper-slide': -14, 'pop': -16, 'rewind': -17, 'riser': -13, 'rumble': -14, 'tick': -15, 'whoosh': -12, 'impact': -8, 'stamp': -10,
         'tear': -13, 'rope': -19, 'knot': -12, 'road': -17, 'drone': -13, 'hum': -21, 'bulb': -9, 'strike': -6, 'out': -12, 'lamp': -9, 'twang': -14, 'strain': -17, 'snap': -7, 'thud': -8, 'creak': -20, 'shine': -21, 'dust': -14, 'swell': -11, 'dice': -13}
cues = json.loads((HERE / 'sfx.json').read_text()); AT = json.loads((HERE / 'sound.json').read_text()); Q0, Q1 = AT['quiet']   # the silence after "no comment"
mix, fx = np.zeros((N, 2)), np.zeros((N, 2))


def put(bus, at, a, g=1.0):
    i = int(round(at * R)); k = max(0, -i); m = min(len(a) - k, N - max(0, i))
    if m > 0: bus[max(0, i):max(0, i) + m] += a[k:k + m] * g


for at, name, g in cues: put(fx, at, riser(min((c for c in AT['cuts'] if c > at + .05), default=at + 1) - at) if name == 'riser' else FX[name], db(LEVEL[name]) * g)
quiet = lambda s: Q0 - .01 < s < Q1 - .01
t = T(.34); kn = np.sin(2 * np.pi * 175 * t) * np.exp(-t / .03); low = st(np.tanh(1.8 * sweep(.34, 150, 58, .03)) * np.exp(-t / .10) * .8 + .5 * kn); deep = st(np.tanh(2 * sweep(.34, 180, 50, .035)) * np.exp(-t / .13) * .8 + .6 * kn); t = T(.05); air = band(.05, 5000, 12000, 16) * np.exp(-t / .011)
duck = np.ones(N)
for b in range(int(DUR / .6 + 1e-6)):
    s = b * .6
    if quiet(s): continue
    put(mix, s, deep if b % 4 == 0 else low, .20 if b % 4 == 0 else .13); put(mix, s + .3, st(air, .35 if b % 2 else -.35), .06); put(mix, s + .15, st(air, .5), .02); put(mix, s + .45, st(air, -.5), .02)
    i = int(s * R); m = min(int(.3 * R), N - i); duck[i:i + m] = np.minimum(duck[i:i + m], .35 + .65 * np.clip(np.arange(m) / (.24 * R), 0, 1))
t = np.arange(N) / R; bed = np.sin(2 * np.pi * 55 * t) * .4 + np.sin(2 * np.pi * 82.6 * t + 1) * .25; wind = np.stack([band(DUR, 160, 900, 17), band(DUR, 160, 900, 18)], 1) * (.6 + .4 * np.sin(2 * np.pi * t / 7.2))[:, None]
hush = np.interp(t, [0, Q0 - .01, Q0 + .05, Q1 - .02, Q1 + .1, DUR], [1, 1, .06, .06, 1, 1])[:, None]
mix += (bed[:, None] * .05 + wind * .12) * duck[:, None] * hush; mix = np.tanh((mix + fx) * 1.15)
# most people hear this from a phone, which plays nothing below 150 Hz: less rumble, a little more of what a phone can play
F = np.fft.rfftfreq(N, 1 / R); tone = db(np.interp(np.log2(np.maximum(F, 10)), np.log2([10, 25, 40, 70, 120, 220, 1000, 3000, 8000, 16000]), [-24, -12, -5, -3.5, -2, 0, 1, 2, 1.5, 0])); mix = np.fft.irfft(np.fft.rfft(mix, axis=0) * tone[:, None], N, axis=0)


def limit(a, top):   # looks 5 ms ahead
    B = 48; m = len(a) // B; pk = np.abs(a[:m * B]).max(1).reshape(m, B).max(1); w = 5
    g = np.minimum(1, top / np.maximum(pk, 1e-9)); g = np.min([np.roll(g, k) for k in range(-w, w + 1)], 0); g = np.convolve(np.pad(g, w, 'edge'), np.ones(2 * w + 1) / (2 * w + 1), 'valid')
    return np.clip(a * np.interp(np.arange(len(a)), np.arange(m) * B + B / 2, g)[:, None], -top, top)


def loud(a):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=a.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    return float(r.rsplit('I:', 1)[1].split('LUFS')[0])


gain = 1.0
for _ in range(4): out = limit(mix * gain, db(-4.2)); gain *= db(np.clip(-15 - loud(out), -8, 8))
out = limit(mix * gain, db(-4.2)); f = int(.01 * R); out[:f] *= np.linspace(0, 1, f)[:, None]; f = int(.25 * R); out[-f:] *= np.linspace(1, 0, f)[:, None]
Path(sys.argv[1]).parent.mkdir(exist_ok=True); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', sys.argv[1]], input=out.astype(np.float32).tobytes(), check=True)
print('ok', round(len(out) / R, 2), 's, peak', round(float(np.abs(out).max()), 3), 'LUFS', round(loud(out), 1), len(cues), 'sounds', sorted({c[1] for c in cues} - set(LEVEL)))
