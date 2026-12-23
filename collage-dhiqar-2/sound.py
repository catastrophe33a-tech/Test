"""Soundtrack of the reel. Sound effects only: a low pulse on the beat, air under it, and one sound for every move in sfx.json
(written by build.mjs). Usage: python3 sound.py out.wav
It works on the folder it is run from. An optional sound.json there moves the silence and the ends of the risers."""
import json
import os
import subprocess
import sys
import numpy as np
R = 48000
DUR = float(open('duration').read())
N = int(R * DUR)
rng = np.random.default_rng(7)
T = lambda d: np.arange(int(R * d)) / R
db = lambda v: 10 ** (v / 20)


def band(d, lo, hi, seed=None):  # noise between two frequencies, peak 1
    n = int(R * d); g = np.random.default_rng(seed) if seed else rng
    f = np.fft.rfftfreq(n, 1 / R); s = np.fft.rfft(g.standard_normal(n))
    s *= 1 / (1 + (lo / np.maximum(f, 1)) ** 6) / (1 + (f / hi) ** 6)
    o = np.fft.irfft(s, n); return o / np.abs(o).max()


def sweep(d, a, b, k):  # tone that falls (or climbs) from a to b
    return np.sin(2 * np.pi * np.cumsum(b + (a - b) * np.exp(-T(d) / k)) / R)


def st(m, w=0.0):  # mono to stereo; w > 0 leans it to one side
    return np.stack([m * (1 - max(0, w)), m * (1 + min(0, w))], 1)


def wav(name):
    o = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'assets/sfx/{name}.wav', '-f', 'f32le', '-ac', '2', '-ar', str(R), '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(o, np.float32).reshape(-1, 2).astype(float); return a / np.abs(a).max()


def glitch():
    n = int(R * .13); o = np.zeros(n); g = np.random.default_rng(31); step = int(R / 75)
    for i in range(0, n, step):
        k = g.integers(0, 4); m = min(step, n - i); t = np.arange(m) / R
        if k == 0: continue
        o[i:i + m] = np.sign(np.sin(2 * np.pi * g.choice([90, 180, 430, 1100, 2600]) * t)) * .5 if k < 3 else np.repeat(g.uniform(-1, 1, m // 9 + 1), 9)[:m] * .8
    f = np.fft.rfftfreq(n, 1 / R); o = np.fft.irfft(np.fft.rfft(o) / (1 + (f / 6500) ** 4), n)
    return st(o * np.minimum(1, (n - np.arange(n)) / 300))


def thud(a):  # the knock on top of a low hit: what a phone speaker can play of it
    n = len(a); t = np.arange(n) / R; return np.sin(2 * np.pi * (190 * t + 6 * (1 - np.exp(-t / .02)))) * np.exp(-t / .05) + .5 * np.pad(band(.2, 250, 1800, 29), (0, max(0, n - int(.2 * R))))[:n] * np.exp(-t / .03)


def shape(d, up, down, k=2):  # swells for `up` seconds, then falls away
    t = T(d); return np.where(t < up, (t / up) ** k, np.exp(-(t - up) / down))


def whoosh():  # three layers of air that pass from one ear to the other, the bright one last
    a = .55 * band(.5, 180, 800, 21) * shape(.5, .16, .10) + .8 * band(.5, 700, 2600, 22) * shape(.5, .21, .07) + .6 * band(.5, 2400, 9000, 23) * shape(.5, .25, .05)
    p = np.linspace(.15, .85, len(a)); return np.stack([a * np.sqrt(1 - p), a * np.sqrt(p)], 1)


def riser(d):  # lasts until the cut it leads to, shaking faster and faster
    t = T(d); q = t / d; a = sum(g * band(d, lo, hi, k) * np.clip((q - o) / (1 - o), 0, 1) ** 2 for g, lo, hi, o, k in ((.7, 90, 400, 0, 24), (.6, 400, 1800, .2, 25), (.7, 1800, 8000, .45, 26)))
    a *= .72 + .28 * np.sin(2 * np.pi * (5 * t + 9 * t * q)); a += .35 * np.sin(2 * np.pi * np.cumsum(70 + 260 * q ** 2) / R) * q ** 2; k = int(.012 * R); a[-k:] *= np.linspace(1, 0, k)
    return st(a / np.abs(a).max())


t = T(.55); marker = band(.55, 1400, 6500, 27) * (.35 + .65 * np.abs(np.sin(2 * np.pi * 5.5 * t))) * np.minimum(1, t / .02) * np.minimum(1, (.55 - t) / .06) + .25 * band(.55, 250, 900, 28) * np.minimum(1, (.55 - t) / .06)
t = T(2.2); impact = np.tanh(2.2 * sweep(2.2, 130, 34, .07) * np.exp(-t / .6)) + .75 * band(2.2, 60, 1100, 11) * np.exp(-t / .32) + .4 * band(2.2, 1500, 7000, 12) * np.exp(-t / .05)
t = T(.22); stamp = sweep(.22, 170, 62, .02) * np.exp(-t / .06) + .5 * band(.22, 300, 2600, 13) * np.exp(-t / .018)
t = T(.5); cut = (sweep(.5, 260, 28, .11) * .8 + .25 * band(.5, 80, 900, 14)) * np.exp(-t / .16)
t = T(.2); slash = band(.2, 1800, 9000, 15) * np.where(t < .1, (t / .1) ** 2, np.exp(-(t - .1) / .022))
FX = {n: wav(n) for n in ('boom', 'hit', 'paper-flick', 'paper-slide', 'paper-tap', 'pop', 'rewind', 'rumble', 'tick')}
FX['boom'], FX['hit'] = FX['boom'] + .30 * st(thud(FX['boom'][:, 0])), FX['hit'] + .45 * st(thud(FX['hit'][:, 0]))
FX |= {'glitch': glitch(), 'whoosh': whoosh(), 'marker': st(marker / np.abs(marker).max()), 'impact': st(impact / np.abs(impact).max()), 'stamp': st(stamp / np.abs(stamp).max()), 'cut': st(cut / np.abs(cut).max()), 'slash': st(slash / np.abs(slash).max())}
CFG = {'cuts': [4.8, 7.2], 'quiet': [28.75, 29.95]} | (json.load(open('sound.json')) if os.path.exists('sound.json') else {})
CUTS, (Q0, Q1) = CFG['cuts'], CFG['quiet']  # where the two risers end; the silence while the reel asks "why now?"
LEVEL = {'boom': -9, 'hit': -10, 'marker': -20, 'paper-flick': -13, 'paper-slide': -14, 'paper-tap': -15, 'pop': -17, 'rewind': -17, 'riser': -12, 'rumble': -14, 'tick': -15, 'whoosh': -13, 'glitch': -19, 'impact': -6, 'stamp': -9, 'cut': -8, 'slash': -15}
mix, fx = np.zeros((N, 2)), np.zeros((N, 2))


def put(bus, at, a, g=1.0):
    i = int(round(at * R)); k = max(0, -i); m = min(len(a) - k, N - max(0, i))
    if m > 0: bus[max(0, i):max(0, i) + m] += a[k:k + m] * g


for at, name, g in json.load(open('sfx.json')):
    early = {'slash': .1}.get(name, 0)  # its edge, not its start, belongs on the cue
    put(fx, at - early, riser(min(c for c in CUTS if c > at) - at) if name == 'riser' else FX[name], db(LEVEL[name]) * g)

# the pulse: every beat, heavier at the head of a bar
quiet = lambda s: Q0 < s < Q1
t = T(.34); knock = np.sin(2 * np.pi * 175 * t) * np.exp(-t / .03); low = st(np.tanh(1.8 * sweep(.34, 150, 58, .03)) * np.exp(-t / .10) * .8 + .5 * knock); deep = st(np.tanh(2 * sweep(.34, 180, 50, .035)) * np.exp(-t / .13) * .8 + .6 * knock); t = T(.05); air = band(.05, 5000, 12000, 16) * np.exp(-t / .011)
duck = np.ones(N)
for b in range(int(DUR / .6 + 1e-6)):
    s = b * .6
    if quiet(s): continue
    put(mix, s, deep if b % 4 == 0 else low, .22 if b % 4 == 0 else .15)
    put(mix, s + .3, st(air, .35 if b % 2 else -.35), .07); put(mix, s + .15, st(air, .5), .022); put(mix, s + .45, st(air, -.5), .022)
    i = int(s * R); m = min(int(.3 * R), N - i); duck[i:i + m] = np.minimum(duck[i:i + m], .35 + .65 * np.clip(np.arange(m) / (.24 * R), 0, 1))
# air under everything: two low tones a little apart, and wind
t = np.arange(N) / R; bed = np.sin(2 * np.pi * 55 * t) * .4 + np.sin(2 * np.pi * 82.6 * t + 1) * .25
wind = np.stack([band(DUR, 160, 900, 17), band(DUR, 160, 900, 18)], 1) * (.6 + .4 * np.sin(2 * np.pi * t / 7.2))[:, None]
hush = np.interp(t, [0, Q0 - .01, Q0 + .05, Q1, Q1 + .15, DUR], [1, 1, .12, .12, 1, 1])[:, None]
mix += (bed[:, None] * .05 + wind * .13) * duck[:, None] * hush
mix += fx

# overall level, then a limiter that looks 5 ms ahead. Its top is -4.2 dB because AAC adds almost 3 dB of peak at the strike
mix = np.tanh(mix * 1.15)


def limit(a, top):
    B = 48; m = len(a) // B; pk = np.abs(a[:m * B]).max(1).reshape(m, B).max(1); w = 5
    g = np.minimum(1, top / np.maximum(pk, 1e-9)); g = np.min([np.roll(g, k) for k in range(-w, w + 1)], 0); g = np.convolve(np.pad(g, w, 'edge'), np.ones(2 * w + 1) / (2 * w + 1), 'valid')
    return np.clip(a * np.interp(np.arange(len(a)), np.arange(m) * B + B / 2, g)[:, None], -top, top)


def loud(a):  # integrated loudness, measured by ffmpeg
    r = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=a.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    return float(r.rsplit('I:', 1)[1].split('LUFS')[0])


gain = 1.0
for _ in range(4):
    out = limit(mix * gain, db(-4.2)); gain *= db(np.clip(-15 - loud(out), -8, 8))
out = limit(mix * gain, db(-4.2)); f = int(.01 * R); out[:f] *= np.linspace(0, 1, f)[:, None]; out[-f:] *= np.linspace(1, 0, f)[:, None]
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', sys.argv[1]], input=out.astype(np.float32).tobytes(), check=True)
print('ok', round(len(out) / R, 2), 's', 'peak', round(float(np.abs(out).max()), 3), 'LUFS', round(loud(out), 1))
