"""Cuts the engravings and the handwriting into stickers. Usage: python3 bake.py IMG_DIR HANDWRITING.jpg"""
import sys, json, cv2, numpy as np
from pathlib import Path
SRC, HAND = Path(sys.argv[1]), sys.argv[2]
OUT = Path(__file__).parent/'assets'; OUT.mkdir(exist_ok=True)
rng = np.random.default_rng(7); meta = {}
E = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2*k+1, 2*k+1))
hexc = lambda h: np.array([int(h[i:i+2], 16) for i in (5, 3, 1)], 'float32')

def biggest(m, fill=True):
    n, l, s, _ = cv2.connectedComponentsWithStats(m)
    m = (l == 1+s[1:, 4].argmax()).astype(np.uint8)*255
    if fill:
        c, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cv2.drawContours(m, c, -1, 255, -1)
    return m
def paper_mask(im, t, close=4, fill=True):
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype('float32')
    bg = np.median(np.concatenate([lab[:12].reshape(-1, 3), lab[-12:].reshape(-1, 3)]), 0)
    m = (np.linalg.norm(lab-bg, axis=2) > t).astype(np.uint8)*255
    return biggest(cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, E(close)), cv2.MORPH_OPEN, E(2)), fill)
def grab(im, rect, it=6):
    m = np.zeros(im.shape[:2], np.uint8); cv2.grabCut(im, m, rect, np.zeros((1, 65)), np.zeros((1, 65)), it, cv2.GC_INIT_WITH_RECT)
    return biggest(((m == 1) | (m == 3)).astype(np.uint8)*255)

def save(name, rgb, a, w=None, edge=9, pad=46, pop=1.08):
    """rgb+mask -> white sticker edge + soft shadow; meta keeps the art box inside the padded image."""
    if w: 
        s = w/rgb.shape[1]; k = cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC
        rgb = cv2.resize(rgb, None, fx=s, fy=s, interpolation=k); a = cv2.resize(a, (rgb.shape[1], rgb.shape[0]), interpolation=k)
    rgb = cv2.copyMakeBorder(rgb, *[pad]*4, cv2.BORDER_REPLICATE).astype('float32'); a = cv2.copyMakeBorder(a, *[pad]*4, cv2.BORDER_CONSTANT)
    a = cv2.GaussianBlur(a, (0, 0), .8).astype('float32')/255
    e = cv2.GaussianBlur(cv2.dilate((a*255).astype(np.uint8), E(edge)), (0, 0), .9).astype('float32')/255 if edge else a
    sh = np.roll(cv2.GaussianBlur(e, (0, 0), 11), 14, 0)*.45
    art = np.clip((rgb-128)*pop+130, 0, 255)*a[..., None] + hexc('#F7F1E3')*(1-a[..., None])
    al = e+sh*(1-e); col = art*(e/np.maximum(al, 1e-4))[..., None]
    out = np.dstack([col, al*255]).clip(0, 255).astype(np.uint8)
    cv2.imwrite(str(OUT/f'{name}.webp'), out, [cv2.IMWRITE_WEBP_QUALITY, 92]); meta[name] = [out.shape[1], out.shape[0], pad]

rd = lambda n: cv2.imread(str(SRC/f'{n}.jpg'))
def crop(im, x0, y0, x1, y1): return im[y0:y1, x0:x1].copy()
def tight(im, m, p=4):
    x, y, w, h = cv2.boundingRect(m); y0, x0 = max(0, y-p), max(0, x-p); return im[y0:y+h+p, x0:x+w+p], m[y0:y+h+p, x0:x+w+p]

im = crop(rd('stick'), 230, 190, 1080, 1560); m = paper_mask(im, 15, 3, fill=False); save('candle', *tight(im, m), w=640)
im = crop(rd('heart2'), 10, 95, 575, 800); save('heart', *tight(im, grab(im, (14, 14, im.shape[1]-28, im.shape[0]-20))), w=640)
im = rd('moonL'); g = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), (0, 0), 3)[:, :im.shape[1]//2]
c = cv2.HoughCircles(cv2.resize(g, None, fx=.25, fy=.25), cv2.HOUGH_GRADIENT, 1, 200, param1=80, param2=20, minRadius=90, maxRadius=125)[0][0]*4
x, y, r = c; r -= 6; x0, y0 = int(x-r), int(y-r); im = crop(im, x0, y0, int(x+r), int(y+r)); m = np.zeros(im.shape[:2], np.uint8); cv2.circle(m, (im.shape[1]//2, im.shape[0]//2), int(r)-2, 255, -1, cv2.LINE_AA); save('moon', im, m, w=760)
p = rd('moths2')
for n, b in (('moth', (60, 915, 1165, 1445)), ('moth2', (90, 480, 1120, 925))):
    im = crop(p, *b); save(n, *tight(im, paper_mask(im, 30, 5)), w=560, edge=7)
im = crop(rd('watch'), 335, 225, 945, 1060); m = paper_mask(im, 25, 3); save('watch', *tight(im, m), w=620)
im = crop(rd('glass'), 150, 190, 1130, 2060 if rd('glass').shape[0] > 2060 else rd('glass').shape[0]-200); m = grab(im, (30, 20, im.shape[1]-60, im.shape[0]-60)); save('glass', *tight(im, m), w=520)
im = rd('owl'); q = np.array([(1190,455),(1240,450),(1278,478),(1286,520),(1295,570),(1290,640),(1268,690),(1258,742),(1228,772),(1180,778),(1132,772),(1138,700),(1122,650),(1130,590),(1155,540),(1160,485)], 'float32')
q = ((q-[1011, 438])*im.shape[1]/350).astype(int); m = np.zeros(im.shape[:2], np.uint8); cv2.fillPoly(m, [q], 255, cv2.LINE_AA); save('owl', *tight(im, m), w=560)

# --- handwriting: keep thick pencil strokes, drop the ruled lines and the printed drawing
S3 = 3; H = cv2.imread(HAND)[340:2110, 130:1020].min(2)
g = cv2.GaussianBlur(cv2.resize(H, None, fx=S3, fy=S3, interpolation=cv2.INTER_CUBIC), (0, 0), 3)
bg = cv2.resize(cv2.medianBlur(cv2.resize(g, None, fx=.125, fy=.125), 41), (g.shape[1], g.shape[0])).astype('float32')
r = g/bg
def strokes(t):
    m = (r < t).astype(np.uint8)*255; op = cv2.morphologyEx(m, cv2.MORPH_OPEN, E(5 if t > .75 else 6)); return cv2.connectedComponentsWithStats(cv2.bitwise_and(cv2.dilate(op, E(3)), m))
B = {  # word: line, box in ink pixels x .4
 'shamaa': (0, 600,90,920,235), 'anta': (0, 395,55,600,200), 'bhayati': (1, 580,255,940,412), 'wumri': (1, 268,238,578,415),
 'dhulma': (2, 622,405,925,545), 'layl': (2, 315,425,620,562), 'shaalat': (3, 536,562,925,706), 'ruhi': (3, 212,596,534,742),
 'wkhift': (4, 580,770,945,875), 'ma': (4, 468,750,560,858), 'ashillak1': (4, 15,696,448,888), 'ashillak2': (5, 340,905,890,1140),
 'khaf': (6, 748,1160,980,1290), 'sneen': (6, 464,1215,740,1316), 'umri1': (6, 160,1218,446,1342), 'tihtirak': (7, 708,1330,1015,1505), 'bshoak': (7, 340,1360,706,1508),
 'adhmanlak': (8, 312,1530,915,1672), 'kimit': (9, 706,1650,968,1815), 'min': (9, 534,1745,680,1852), 'umri2': (9, 230,1740,528,1900), 'aizillak': (10, 355,1826,915,2040)}
# the pencil gets fainter down the page, so some words need a softer threshold
SOFT = dict(ashillak2=.78, khaf=.80, sneen=.80, umri1=.80, tihtirak=.80, bshoak=.775, umri2=.79, min=.775); CC = {}; words = {}; used = np.zeros(g.shape, bool)
for w, (ln, x0, y0, x1, y1) in B.items():
    t = SOFT.get(w, .72 if ln < 4 else .74 if ln < 8 else .75); n, l, st, ce = CC.setdefault(t, None) or CC.__setitem__(t, strokes(t)) or CC[t]
    ids = [i for i in range(1, n) if x0 < ce[i][0]*.4 < x1 and y0 < ce[i][1]*.4 < y1 and st[i][4] > 170]
    if w == 'bshoak': ids = [i for i in ids if not (st[i][4] < 1200 and ce[i][1]*.4 > 1478)] # specks of the printed drawing
    if w == 'umri2': ids = [i for i in ids if st[i][4] > 700]
    if w == 'aizillak': ids = [i for i in ids if not (ce[i][0]*.4 < 560 and ce[i][1]*.4 < 1910)] # belongs to the line above
    m = np.isin(l, ids) & ~used; used |= m; m = m.astype(np.uint8)*255; x, y, ww, hh = cv2.boundingRect(m); P = 14
    m = cv2.copyMakeBorder(m[y:y+hh, x:x+ww], P, P, P, P, cv2.BORDER_CONSTANT)
    a = np.clip((cv2.GaussianBlur(m, (0, 0), 3.2).astype('float32')/255-.36)/.22, 0, 1)
    words[w] = dict(a=a, line=ln, x=x-P, y=y-P)
    cv2.imwrite(str(OUT/f'ink_{w}.png'), np.dstack([np.zeros((*a.shape, 3), np.uint8), (a*255).astype(np.uint8)])); meta['ink_'+w] = [a.shape[1], a.shape[0], ln, x-P, y-P]

# --- crumpled paper (grey, multiplied over any colour)
def noise(h, w, f, o=5):
    out = np.zeros((h, w), 'float32'); amp = 1
    for i in range(o):
        k = f*2**i; out += amp*cv2.resize(rng.random((max(2, int(h*k)), max(2, int(w*k)))).astype('float32'), (w, h), interpolation=cv2.INTER_CUBIC); amp *= .52
    return out
h, w = 2020, 1180
f = noise(h, w, .004, 6); gy, gx = np.gradient(cv2.GaussianBlur(f, (0, 0), 1.6)); L = gx*.7+gy*.7; L = L/L.std()*.045
pap = np.clip(.93+L+rng.normal(0, .018, (h, w)), .6, 1); cv2.imwrite(str(OUT/'paper.jpg'), (pap*255).astype(np.uint8), [1, 90])
json.dump(meta, open(OUT/'meta.json', 'w'))
