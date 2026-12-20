# Farbtabelle der v4-Bilder (lut_v4.json) aus einem alten, ausgelieferten Bild + dem rohen Render derselben Übung zurückrechnen.
# python3 fit_lut.py <ausgabe.json> <roh-png-ordner> <altes.webp> <id> [<roh-ordner> <altes.webp> <id> …]   (rohe Renderbilder mit legacy/pose5.py, 23 Bilder je Übung)
# Pro Kanal eine monotone Kurve 'b' (blaue Muskeln, wb≈1) und 'g' (Graphit, wb≈0), wie legacy/post.py grade().
import sys, json, numpy as np
from PIL import Image, ImageSequence
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import post_v4 as P
def old_frames(p):
    im = Image.open(p); return [f.convert('RGBA').copy() for f in ImageSequence.Iterator(im)]
def pairs(rawdir, oldp, i, n=None):
    raw = [Image.open(f).convert('RGBA') for f in P.files(rawdir, i, n)]; ims = P.crop_scale(raw); old = old_frames(oldp)
    out = []
    for k, r in enumerate(ims):
        o = old[k]
        if o.size != r.size: raise SystemExit('Größe %s ≠ %s' % (o.size, r.size))
        out.append((np.asarray(r).astype(float), np.asarray(o).astype(float)))
    return out
def iso(y):  # monotone (steigende) Anpassung, Pool Adjacent Violators
    y = list(y); w = [1] * len(y); i = 0; blocks = [[v, 1] for v in y]
    out = []
    for v, c in blocks:
        out.append([v, c])
        while len(out) > 1 and out[-2][0] > out[-1][0]:
            a, b = out.pop(), out.pop(); out.append([(a[0] * a[1] + b[0] * b[1]) / (a[1] + b[1]), a[1] + b[1]])
    r = []
    for v, c in out: r += [v] * c
    return np.array(r)
def curve(x, y, minc=30):
    xs, ys = [], []
    for v in range(256):
        m = x == v
        if m.sum() >= minc: xs.append(v); ys.append(float(np.median(y[m])))
    if len(xs) < 3: return None
    ys = iso(ys); return [int(a) for a in xs], [round(float(b), 2) for b in ys]
def fit(prs):
    X, Y, WB = [], [], []
    for r, o in prs:
        m = (o[..., 3] == 255) & (r[..., 3] == 255)
        for _ in range(2): m = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)
        X.append(r[m][:, :3]); Y.append(o[m][:, :3]); WB.append(P.wb_of(r[m][:, :3]))
    X = np.concatenate(X); Y = np.concatenate(Y); WB = np.concatenate(WB)
    L = {'b': [], 'g': []}
    for key, sel in (('b', WB > 0.97), ('g', WB < 0.02)):
        for c in range(3):
            cv = curve(np.round(X[sel][:, c]), Y[sel][:, c]); L[key].append(cv); print(key, c, 'Stützstellen', len(cv[0]) if cv else None, 'Pixel', int(sel.sum()))
    return L
if __name__ == '__main__':
    a = sys.argv[1:]; out = a[0]; t = a[1:]; prs = []
    for k in range(0, len(t), 3): prs += pairs(t[k], t[k + 1], t[k + 2])
    L = fit(prs)
    for k in 'bg':
        for c in range(3):
            if L[k][c] is None: raise SystemExit('zu wenig Pixel für ' + k)
    json.dump(L, open(out, 'w')); print('→', out)
