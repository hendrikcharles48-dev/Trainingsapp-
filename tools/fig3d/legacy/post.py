import sys, json, os, glob, numpy as np
from PIL import Image
LUT = json.load(open('/tmp/claude-0/s/195161051944/scratchpad/r3d/lutm.json'))
def grade(im, k=1.0):
    a = np.asarray(im.convert('RGBA')).astype(float); rgb = a[..., :3]
    wb = np.clip((rgb[..., 2] - rgb[..., 0] * 1.8 - 10) / 40, 0, 1)
    ob = np.stack([np.interp(rgb[..., c], *LUT['b'][c]) for c in range(3)], -1); og = np.stack([np.interp(rgb[..., c], *LUT['g'][c]) for c in range(3)], -1)
    g = ob * wb[..., None] + og * (1 - wb[..., None]); a[..., :3] = rgb * (1 - k) + g * k
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))
def run(src, dst, ids, big=300, small=176, q=70):
    os.makedirs(dst, exist_ok=True); tot = 0
    for i in ids:
        fs = sorted(glob.glob(f'{src}/{i}_*.png'), key=lambda p: int(p.rsplit('_', 1)[1][:-4]))
        if not fs: continue
        raw = [grade(Image.open(f)) for f in fs]
        bb = None
        for r in raw:
            b = r.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
            if b: bb = b if bb is None else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
        pad = 6; bb = (max(0, bb[0] - pad), max(0, bb[1] - pad), min(raw[0].width, bb[2] + pad), min(raw[0].height, bb[3] + pad)); w0, h0 = bb[2] - bb[0], bb[3] - bb[1]
        sc = big / max(w0, h0); sz = (max(1, round(w0 * sc)), max(1, round(h0 * sc)))
        ims = [r.crop(bb).resize(sz, Image.LANCZOS) for r in raw]
        seq = ims + ims[-2:0:-1] if len(ims) > 2 else ims
        dur = [380 if k in (0, len(ims) - 1) else 120 for k in range(len(ims))]; dur = dur + dur[-2:0:-1] if len(ims) > 2 else [1000] * len(ims)
        seq[0].save(f'{dst}/{i}.webp', save_all=True, append_images=seq[1:], duration=dur, loop=0, quality=q, method=4, lossless=False, minimize_size=True)
        m_ = ims[len(ims) // 2]; k_ = small / max(m_.size); st = m_.resize((max(1, round(m_.width * k_)), max(1, round(m_.height * k_))), Image.LANCZOS); st.save(f'{dst}/{i}-s.webp', quality=78, method=6)
        tot += os.path.getsize(f'{dst}/{i}.webp') + os.path.getsize(f'{dst}/{i}-s.webp')
    return tot
if __name__ == '__main__':
    ids = sys.argv[3:]; t = run(sys.argv[1], sys.argv[2], ids); print('Summe KB', t // 1024, 'für', len(ids))
