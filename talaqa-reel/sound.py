"""Gunshot, slowed impact, six breaking letters and falling pieces. No music. All synthesised here."""
import sys, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
import timeline as T

SR = 48000
N = int(T.DUR * SR)
rng = np.random.default_rng(3)
mix = np.zeros((N + SR * 2, 2))


def filt(x, kind, f):
    return sosfilt(butter(2, f, kind, fs=SR, output="sos"), x)


def put(x, t, gain=1.0, pan=0.0):
    i = int(t * SR); x = x[: len(mix) - i]
    mix[i:i + len(x), 0] += x * gain * np.cos((pan + 1) * np.pi / 4)
    mix[i:i + len(x), 1] += x * gain * np.sin((pan + 1) * np.pi / 4)


def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)


def crack(slow=1.0, size=1.0):
    """One piece of stiff board snapping: a click plus a few short, non-harmonic modes."""
    n = int(.16 * slow * SR); t = np.arange(n) / SR
    f0 = rng.uniform(420, 1500) / size / slow ** .8
    x = sum(rng.uniform(.3, 1) * np.sin(2 * np.pi * f0 * r * t + rng.uniform(0, 6)) * np.exp(-t / (.016 * slow * rng.uniform(.4, 1.3) / r ** .5)) for r in (1, 1.83, 2.71, 4.13, 5.9))
    x += 1.8 * filt(rng.normal(size=n), "high", 2200 / slow) * np.exp(-t / (.0045 * slow))
    return x * np.minimum(1, t / (.0004 * slow))


def shot():
    n = int(1.5 * SR); t = np.arange(n) / SR
    snap = filt(rng.normal(size=n), "high", 1800) * env(n, .0002, .012) * 1.5
    body = filt(rng.normal(size=n), "band", [140, 2600]) * env(n, .0006, .055) * 2.3
    f = 48 + 120 * np.exp(-t / .028)
    thump = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, .001, .13) * 1.7
    tail = filt(rng.normal(size=n), "low", 850) * env(n, .02, .33) * .55
    return np.tanh(1.7 * (snap + body + thump + tail))


edges = np.load("renders/%s_edges.npy" % sys.argv[2])
T.SPEED *= edges[-1, 1] / 6.83
hits = [float(T.video_time(x / T.SPEED)) for x in edges[:, 0]]
exits = [float(T.video_time(x / T.SPEED)) for x in edges[:, 1]]
put(shot(), T.HIT - .10, .85, -.35)
# the air dragged down as time slows, then released
n = int((T.SLOW + .30) * SR); t = np.arange(n) / SR
sweep = 190 * np.exp(-t / .16) + 38 + 330 * np.clip((t - T.SLOW - .02) / .22, 0, 1) ** 2
low = np.sin(2 * np.pi * np.cumsum(sweep) / SR) * (.55 * np.exp(-t / .5) + .25)
air = filt(rng.normal(size=n), "band", [90, 420]) * 1.1
grow = .5 + 1.2 * np.clip((t - T.SLOW + .1) / .3, 0, 1)
put((low + air * grow) * np.minimum(1, t / .02) * np.clip((n / SR - t) / .06, 0, 1), T.HIT, .17)
# slow snaps inside the slow motion
for k in np.sort(rng.uniform(.0, T.SLOW - .03, 15)):
    put(crack(rng.uniform(2.2, 4.2), rng.uniform(.8, 1.6)), T.HIT + k, rng.uniform(.10, .30), rng.uniform(-.5, .2))
put(crack(3.2, 1.8), T.HIT, .55, -.2)
# each letter at full speed
for i, h in enumerate(hits):
    pan = -.6 + 1.2 * i / 5
    t0 = T.HIT + T.SLOW + .02 if i == 0 else h
    n = int(.4 * SR); tt = np.arange(n) / SR
    burst = filt(rng.normal(size=n), "band", [260, 5200]) * env(n, .0005, .045)
    knock = np.sin(2 * np.pi * np.cumsum(75 + 130 * np.exp(-tt / .02)) / SR) * env(n, .001, .06)
    put(np.tanh(1.6 * burst + 1.3 * knock), t0, .55 + .03 * i, pan)
    for k in rng.exponential(.055, 26):
        put(crack(1, rng.uniform(.7, 1.9)), t0 + k, rng.uniform(.06, .27), np.clip(pan + rng.uniform(-.3, .3), -1, 1))
# pieces landing below the frame: sparse, lighter and lighter
end = float(exits[-1])
for k in range(95):
    tt = end + .28 + rng.gamma(2.2, .27)
    if tt > T.DUR - .15: continue
    put(filt(crack(.7, rng.uniform(.45, 1.0)), "high", 700), tt, rng.uniform(.06, .26) * np.exp(-(tt - end) * .55), rng.uniform(-.8, .8))
# a small, hard room
ir_n = int(.55 * SR); ti = np.arange(ir_n) / SR
wet = np.stack([fftconvolve(mix[:, c], filt(rng.normal(size=ir_n), "low", 5200) * np.exp(-ti / .11))[: len(mix)] for c in (0, 1)], 1)
out = (mix + wet * .032)[:N]
out = np.tanh(out / np.abs(out).max() * 1.35)
fade = int(.25 * SR); out[-fade:] *= np.linspace(1, 0, fade)[:, None]
out *= .84 / np.abs(out).max()
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype("<i2").tobytes())
print("hits", np.round(hits, 2), "peak", round(float(np.abs(out).max()), 2))
