# WebP aus den Einzelbildern: python3 post5.py <png-ordner> <ziel-ordner> ids…
# je Übung: <id>.webp (300 px, hin und zurück, Halt an den Endpunkten, Favoriten: 85 ms) + <id>-s.webp (Standbild 176 px, Mitte)
import sys, os, glob
from PIL import Image
src, dst = sys.argv[1:3]; ids = sys.argv[3:]; os.makedirs(dst, exist_ok=True)
for i in ids:
    fs = sorted(glob.glob(f'{src}/{i}_[0-9]*.png'), key=lambda p: int(p.rsplit('_', 1)[1][:-4]))
    raw = [Image.open(f).convert('RGBA') for f in fs]; bb = None
    for r in raw:
        b = r.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
        if b: bb = b if bb is None else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
    pad = 6; bb = (max(0, bb[0] - pad), max(0, bb[1] - pad), min(raw[0].width, bb[2] + pad), min(raw[0].height, bb[3] + pad)); w0, h0 = bb[2] - bb[0], bb[3] - bb[1]
    sc = 300 / max(w0, h0); sz = (max(1, round(w0 * sc)), max(1, round(h0 * sc)))
    ims = [r.crop(bb).resize(sz, Image.LANCZOS) for r in raw]; seq = ims + ims[-2:0:-1]
    dur = [700 if k in (0, len(ims) - 1) else 85 for k in range(len(ims))]; dur = dur + dur[-2:0:-1]
    seq[0].save(f'{dst}/{i}.webp', save_all=True, append_images=seq[1:], duration=dur, loop=0, quality=70, method=4, minimize_size=True)
    m_ = ims[len(ims) // 2]; k_ = 176 / max(m_.size); m_.resize((max(1, round(m_.width * k_)), max(1, round(m_.height * k_))), Image.LANCZOS).save(f'{dst}/{i}-s.webp', quality=78, method=6)
    print(i, os.path.getsize(f'{dst}/{i}.webp') // 1024, 'KB')
