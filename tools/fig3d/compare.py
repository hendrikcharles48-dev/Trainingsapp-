# Vergleichsbogen: python3 compare.py <png-ordner> <ziel.png> <repo-root> ids…  – je Zeile: alt (ex/<id>-s.webp) | neu Anfang/Mitte/Ende
import sys
from PIL import Image
src, dst, repo = sys.argv[1:4]; ids = sys.argv[4:]; H = 260
rows = []
for i in ids:
    old = Image.open(f'{repo}/ex/{i}-s.webp').convert('RGBA'); k = H / old.height; old = old.resize((max(1, round(old.width * k)), H))
    fr = [Image.open(f'{src}/{i}_{n}.png').convert('RGBA') for n in (0, 5, 10)]; bb = None
    for r in fr:
        b = r.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
        if b: bb = b if bb is None else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
    new = [r.crop(bb) for r in fr]; new = [r.resize((max(1, round(r.width * H / r.height)), H)) for r in new]
    rows.append([old] + new)
W = max(sum(r.width + 12 for r in row) for row in rows)
im = Image.new('RGBA', (W, len(rows) * (H + 10)), (5, 9, 19, 255))
for y, row in enumerate(rows):
    x = 0
    for r in row: im.alpha_composite(r, (x, y * (H + 10))); x += r.width + 12
im.convert('RGB').save(dst); print(im.size)
