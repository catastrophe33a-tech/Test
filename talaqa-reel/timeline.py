"""Shared clock for picture and sound. Video time in seconds -> scene time (slowed at the first hit)."""
import numpy as np

FPS = 30
DUR = 4.8
LANDS = [0.10, 0.27, 0.43, 0.58, 0.74, 0.90]   # each letter lands (video seconds)
HIT = 2.10                                     # the tip touches the T
SLOW = 0.55                                    # length of the slow motion
SLOW_RATE = 0.10
SPEED = 10.0                                   # bullet, letter heights per scene second


def rate(t):
    down = np.clip((t - (HIT - 0.035)) / 0.07, 0, 1)
    up = np.clip((t - (HIT + SLOW - 0.03)) / 0.16, 0, 1)
    ease = lambda u: u * u * (3 - 2 * u)
    return 1 - (1 - SLOW_RATE) * (ease(down) - ease(up))


_t = np.linspace(-1, DUR + 1, 60001)
_s = np.concatenate([[0], np.cumsum((rate(_t[1:]) + rate(_t[:-1])) / 2 * np.diff(_t))])
_s -= np.interp(HIT, _t, _s)                   # scene time 0 = first contact


def scene_time(t):
    return np.interp(t, _t, _s)


def video_time(s):
    return np.interp(s, _s, _t)
