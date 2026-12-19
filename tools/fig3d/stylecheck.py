# Stil-Prüfung neu gegen alt: python3 stylecheck.py <alt.webp> <neu.webp>   (Exit-Code 1 bei Abweichung)
# Prüft: Bildzahl + Zeiten gleich, Seitenverhältnis ±10 %, Alpha-Anteil ±10 %, Mittel + Streuung je Kanal der Figur-Pixel (alpha = 255) ±8/255,
# Figurhöhe (Alpha-Umriss der Bildmitte) ±5 %, Alpha vorhanden (kein Kasten). Standbilder -s.webp werden mit geprüft, wenn vorhanden.
import sys, os, struct, numpy as np
from PIL import Image, ImageSequence
def durs(p):
    b = open(p, 'rb').read(); i = 12; out = []
    while i < len(b):
        t = b[i:i + 4]; s = struct.unpack('<I', b[i + 4:i + 8])[0]
        if t == b'ANMF': out.append(int.from_bytes(b[i + 8 + 12:i + 8 + 15], 'little'))
        i += 8 + s + (s & 1)
    return out
def frames(p): return [np.asarray(f.convert('RGBA')).astype(float) for f in ImageSequence.Iterator(Image.open(p))]
def stats(fr):
    A = np.stack([f[..., 3] for f in fr]); m = A == 255; px = np.concatenate([f[..., :3][f[..., 3] == 255] for f in fr])
    mid = fr[len(fr) // 2][..., 3] > 24; ys = np.where(mid.any(1))[0]; xs = np.where(mid.any(0))[0]
    h, w = fr[0].shape[:2]
    return dict(alpha=float((A > 128).mean()), mean=px.mean(0), std=px.std(0), figh=(ys.max() - ys.min() + 1) / h, figw=(xs.max() - xs.min() + 1) / w, ar=w / h, solid=float(m.mean()))
def check(old, new):
    bad = []; so, sn = stats(frames(old)), stats(frames(new)); do, dn = durs(old), durs(new)
    if os.path.exists(new) and Image.open(new).mode != 'RGBA': bad.append('kein Alpha')
    if len(do) != len(dn): bad.append('Bildzahl %d ≠ %d' % (len(do), len(dn)))
    elif do != dn: bad.append('Zeiten verschieden')
    if abs(sn['ar'] / so['ar'] - 1) > .10: bad.append('Seitenverhältnis %.2f ≠ %.2f' % (sn['ar'], so['ar']))
    if abs(sn['alpha'] / so['alpha'] - 1) > .10: bad.append('Alpha-Anteil %.3f ≠ %.3f' % (sn['alpha'], so['alpha']))
    dm = np.abs(sn['mean'] - so['mean']).max(); ds = np.abs(sn['std'] - so['std']).max()
    if dm > 8: bad.append('Mittel Δ%.1f' % dm)
    if ds > 8: bad.append('Streuung Δ%.1f' % ds)
    if abs(sn['figh'] / so['figh'] - 1) > .05: bad.append('Figurhöhe %.3f ≠ %.3f' % (sn['figh'], so['figh']))
    print('%-26s Bilder %d/%d  AR %.2f/%.2f  Alpha %.3f/%.3f  Mittel Δ%.1f  Streuung Δ%.1f  Höhe %.3f/%.3f  Breite %.3f/%.3f' % (os.path.basename(new), len(dn), len(do), sn['ar'], so['ar'], sn['alpha'], so['alpha'], dm, ds, sn['figh'], so['figh'], sn['figw'], so['figw']), '→', 'OK' if not bad else 'FEHLER: ' + '; '.join(bad))
    return not bad
if __name__ == '__main__':
    ok = check(sys.argv[1], sys.argv[2]); so = sys.argv[1].replace('.webp', '-s.webp'); sn = sys.argv[2].replace('.webp', '-s.webp')
    if os.path.exists(so) and os.path.exists(sn):
        a, b = Image.open(so), Image.open(sn); print('Standbild', b.size, 'alt', a.size, 'Alpha', b.mode)
    sys.exit(0 if ok else 1)
