# v4-Nachbearbeitung (Farbgrading + Zuschnitt + WebP), nachgebaut aus legacy/post.py + post2.py + post49.py.
# Aufruf: python3 post_v4.py <png-ordner> <ziel-ordner> [--n=12] [--lut=lut_v4.json] ids…
#   <png-ordner>/<id>_<k>.png (k = 0 … ) → <ziel>/<id>.webp (300 px, hin und zurück, 85 ms, Endpunkte 700 ms) + <id>-s.webp (Standbild 176 px, Mitte)
#   --n=12: nur die ersten 12 Bilder (Hälfte der Schleife, Favoriten ab 4.9.3); ohne --n: alle vorhandenen.
import sys, os, glob, json, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
def load_lut(p=None): return json.load(open(p or os.path.join(HERE, 'lut_v4.json')))
def wb_of(rgb): return np.clip((rgb[..., 2] - rgb[..., 0] * 1.8 - 10) / 40, 0, 1)
def grade(im, LUT, k=1.0):
    a = np.asarray(im.convert('RGBA')).astype(float); rgb = a[..., :3]; wb = wb_of(rgb)
    ob = np.stack([np.interp(rgb[..., c], *LUT['b'][c]) for c in range(3)], -1); og = np.stack([np.interp(rgb[..., c], *LUT['g'][c]) for c in range(3)], -1)
    g = ob * wb[..., None] + og * (1 - wb[..., None])
    L = g @ np.array([.2126, .7152, .0722]); g = g * np.maximum(0.80 + 0.20 * np.clip(L / 105, 0, 1), wb)[..., None]   # Schatten tiefer, Glanz bleibt (Angleich an die App-Bilder, 22.12.)
    a[..., :3] = rgb * (1 - k) + g * k
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))
def union_bbox(raw, pad=6):
    bb = None
    for r in raw:
        b = r.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
        if b: bb = b if bb is None else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
    return (max(0, bb[0] - pad), max(0, bb[1] - pad), min(raw[0].width, bb[2] + pad), min(raw[0].height, bb[3] + pad))
def crop_scale(raw, big=300):
    bb = union_bbox(raw); w0, h0 = bb[2] - bb[0], bb[3] - bb[1]; sc = big / max(w0, h0); sz = (max(1, round(w0 * sc)), max(1, round(h0 * sc)))
    return [r.crop(bb).resize(sz, Image.LANCZOS) for r in raw]
def files(src, i, n=None):
    fs = sorted(glob.glob(f'{src}/{i}_[0-9]*.png'), key=lambda p: int(p.rsplit('_', 1)[1][:-4]))
    return fs[:n] if n else fs
def run(src, dst, ids, LUT, n=None, q=70, end=700, mid=85):
    os.makedirs(dst, exist_ok=True)
    for i in ids:
        raw = [grade(Image.open(f), LUT) for f in files(src, i, n)]
        ims = crop_scale(raw); seq = ims + ims[-2:0:-1]
        dur = [end if k in (0, len(ims) - 1) else mid for k in range(len(ims))]; dur = dur + dur[-2:0:-1]
        seq[0].save(f'{dst}/{i}.webp', save_all=True, append_images=seq[1:], duration=dur, loop=0, quality=q, method=4, lossless=False, minimize_size=True)
        m_ = ims[len(ims) // 2]; k_ = 176 / max(m_.size); m_.resize((max(1, round(m_.width * k_)), max(1, round(m_.height * k_))), Image.LANCZOS).save(f'{dst}/{i}-s.webp', quality=78, method=6)
        print(i, len(ims), 'Bilder', os.path.getsize(f'{dst}/{i}.webp') // 1024, 'KB')
if __name__ == '__main__':
    a = sys.argv[1:]; kv = dict(x[2:].split('=') for x in a if x.startswith('--') and '=' in x); pos = [x for x in a if not x.startswith('--')]
    run(pos[0], pos[1], pos[2:], load_lut(kv.get('lut')), int(kv['n']) if 'n' in kv else None)
