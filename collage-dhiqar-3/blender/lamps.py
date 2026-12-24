"""Adds the lamps of seats.py up: dark, one on, all on, and all on with the first seat grey."""
from kit3d import *
L = {k: np.load(os.path.join(TMP, f'seats_{k}.npy')).astype(np.float32) for k in ('rim', 'l0', 'l1', 'l2', 'l3', 'g0', 'grim')}
def plain(a):
    """the light of a lamp that also falls on the red seat, as if that seat were grey: what is redder than it is green came off the red hide"""
    e = np.maximum(a[..., 0] - a[..., 1], 0) / (.532 - .0074); g = a[..., 1] - .0074 * e + .115 * e
    return np.repeat(g[..., None], 3, 2)


for name, a in (('dark', L['rim']), ('one', L['rim'] + L['l0']), ('two', L['rim'] + L['l0'] + L['l1']), ('three', L['rim'] + L['l0'] + L['l1'] + L['l2']), ('all', L['rim'] + L['l0'] + L['l1'] + L['l2'] + L['l3']), ('grey', L['grim'] + L['g0'] + plain(L['l1']) + plain(L['l2']) + plain(L['l3']))): save(f'seats_{name}.jpg', a, .55, .02)
