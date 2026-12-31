# Satzwerk-Figuren 6 (22.12.): Latzug (breit/eng), Klimmzug, Pressen (Brust/Schrägbank/Schulter), Rudern (Maschine/Kabel),
# Kniebeuge, Reverse Butterfly, Schulterdrücken mit Kurzhanteln. Gleiche Regeln wie patterns.py:
# Hände greifen an Griffpunkten (IK), Hebel sind starr und drehen um feste Punkte, der Gewichtsblock hebt sich um den Weg des Griffs.
import math
import numpy as np
from posekit import nrm, orth
from gear import *
from patterns import FW, BK, UP, X, SX, ease, lerp, smooth, ld, vlerp, FOOT, TOE

A3 = lambda *a: np.array(a, float)
SEAT = 0.50

# ------------------------------------------------------------------------------------------------ Bauteile
def base(G, y0, y1, w=0.62):
    """Bodenrahmen: Längsträger + zwei Querfüße mit blauen Enden."""
    G.box((0, (y0 + y1) / 2, 0.035), (0.09, abs(y1 - y0), 0.07), None, 'frame', 'base', 0.006)
    for y in (y0, y1):
        G.box((0, y, 0.03), (w, 0.08, 0.06), None, 'frame', 'base', 0.006)
        for sd in (-1, 1): G.box((sd * (w / 2 - 0.03), y, 0.03), (0.062, 0.084, 0.064), None, 'acc', 'none', 0.0, rec=False)
def seat(G, y, top=SEAT, l=0.36, w=0.36):
    G.box((0, y, top - 0.04), (w, l, 0.08), None, 'pad', 'seat', 0.02)
    G.box((0, y, top - 0.095), (0.20, l * 0.8, 0.03), None, 'frame', 'seatframe', 0.004)
    G.box((0, y, (top - 0.11) / 2), (0.09, 0.09, top - 0.11), None, 'frame', 'seatframe', 0.006)
def backrest(G, p0, a, L=0.72, start=-0.02, w=0.34):
    """Rückenpolster: p0 = Punkt auf der Oberfläche in Sitzhöhe, a = Lean-Winkel (negativ = nach hinten)."""
    D, B = ld(a); R = np.stack([X, D, B], 1)
    G.box(p0 + D * (start + L / 2) - B * 0.045, (w, L, 0.09), R, 'pad', 'pad', 0.02)
    G.box(p0 + D * (start + L / 2) - B * 0.105, (0.12, L * 0.92, 0.03), R, 'frame', 'seatframe', 0.004)
def tube(G, a, b, r=0.024, mat='frame', tag='none'): G.cyl(a, b, r, mat, tag, 18, rec=tag != 'none')
def stack_tower(G, y, side, lift, h=2.25):
    if h == 2.05: h = 1.66      # 22.12.: niedriger Turm wie in der App, sonst wird die Figur im Bild klein
    return G.tower(y, 0.0, h, stack_side=side, lift=lift, up=6, n=12)
class Arc:
    """Starrer Hebel in der Seitenebene: Griff läuft auf dem Kreisbogen g0 → g1; Drehpunkt liegt `dist` von der Sehne entfernt in Richtung perp."""
    def __init__(s, g0, g1, perp, dist):
        s.g0 = A3(0, g0[1], g0[2]); s.g1 = A3(0, g1[1], g1[2]); ch = nrm(s.g1 - s.g0); p = nrm(orth(perp, ch)); s.piv = (s.g0 + s.g1) / 2 + p * dist
        s.r = np.linalg.norm(s.g0 - s.piv); a = lambda q: math.atan2(q[2] - s.piv[2], q[1] - s.piv[1]); s.a0 = a(s.g0); d = a(s.g1) - s.a0
        s.d = (d + math.pi) % (2 * math.pi) - math.pi
    def at(s, k): w = s.a0 + s.d * k; return s.piv + A3(0, math.cos(w), math.sin(w)) * s.r
    def path(s, k): return abs(s.d) * k * s.r
def reach(C, sh, dirv, dx, k=0.985):
    """Punkt in Richtung dirv vor der Schulter, bei dem der Arm zu k gestreckt ist (Griffpunkt, seitlicher Versatz dx zur Schulter)."""
    D = C.ARM * k + C.K.GR; return sh + nrm(dirv) * math.sqrt(max(0.01, D * D - dx * dx))
def seated(C, H, a0, a2, ay=-0.42, ax=0.20, neck=None):
    P = C.torso(H, a0, a0, a2, a2 * 0.4 if neck is None else neck)
    for S in 'LR':
        sx = SX[S]; P['leg' + S] = {'ankle': A3(sx * ax, H[1] + ay, 0.069), 'pole': A3(sx * 0.22, -1.0, 0.5), 'foot': FOOT, 'toe': TOE}
    return P
def arm(P, S, g, hdir, hz, pole, roll=0.4): P['arm' + S] = {'fist': True, 'grip': np.asarray(g, float), 'hdir': nrm(hdir), 'hz': np.asarray(hz, float), 'pole': np.asarray(pole, float), 'roll': roll}
def foredir(C, sh, g, pole):
    """Hand ungefähr in Verlängerung des Unterarms (Handgelenk gerade)."""
    E, T, _ = C.K.ik(sh, g, C.LU, C.LF + C.K.GR, np.asarray(pole, float)); return nrm(g - E)

# ================================================================================================ Latzug
LAT_TY = -0.86; LAT_PY = -0.13; LAT_PZ = 2.13
def lat_bar(G, c):
    """Lange Latzugstange: gerade Mitte, Enden fallen nach UNTEN ab."""
    G.cyl(c - X * 0.36, c + X * 0.36, 0.0145, 'chrome', 'grip', 16)
    for sd in (-1, 1):
        a = c + X * sd * 0.355; b = a + A3(sd * 0.20, 0, -0.095); G.cyl(a, b, 0.0145, 'chrome', 'grip', 16)
        u = nrm(b - a); G.cyl(a + u * 0.05, b, 0.019, 'rubber', 'grip', 16); G.cyl(b, b + u * 0.006, 0.021, 'acc', 'none', 16, rec=False)
    G.cyl(c, c + UP * 0.05, 0.012, 'steel', 'none', 12, rec=False)
def v_grip(G, c, axis, back):
    """Enger Neutralgriff: zwei parallele Griffe (Achse `axis`) an einem V-Bügel, der auf der Seilseite `back` zusammenläuft."""
    ax = nrm(axis); b = nrm(back)
    for sd in (-1, 1):
        q = c + X * sd * 0.075; G.cyl(q - ax * 0.065, q + ax * 0.065, 0.0165, 'rubber', 'grip', 14)
        for e in (-1, 1): G.cyl(q + ax * e * 0.065, c + b * 0.115 + X * sd * 0.012, 0.007, 'chrome', 'none', 10, rec=False)
    G.cyl(c + b * 0.105, c + b * 0.145, 0.012, 'steel', 'none', 12, rec=False)
def lat_machine(G, bar, lift, top_off, pady, padz):
    padz = padz + 0.022      # kräftigere Oberschenkel (muscle.py)
    base(G, LAT_TY, 0.22); ys, tz = stack_tower(G, LAT_TY, -1, lift)
    G.box((0, (LAT_TY + LAT_PY) / 2, 2.22), (0.09, LAT_PY - LAT_TY + 0.14, 0.08), None, 'frame', 'none', 0.006, rec=False)
    G.box((0, (LAT_TY + ys) / 2, 2.22), (0.09, abs(ys - LAT_TY) + 0.10, 0.08), None, 'frame', 'none', 0.006, rec=False)
    p1 = A3(0, LAT_PY + 0.05, LAT_PZ); p2 = A3(0, ys + 0.05, LAT_PZ); G.pulley(p1, 0); G.pulley(p2, 0)
    G.cable(A3(0, LAT_PY, LAT_PZ - 0.0), bar + UP * top_off); G.cable(p1 + UP * 0.05, p2 + UP * 0.05); G.cable(A3(0, ys, LAT_PZ), A3(0, ys, tz + 0.03))
    seat(G, 0.03, SEAT, 0.34, 0.36)
    # Knierolle: liegt auf den Oberschenkeln, Halter zur Säule
    G.cyl(A3(-0.27, pady, padz), A3(0.27, pady, padz), 0.055, 'pad', 'roll', 24)
    for sd in (-1, 1): G.cyl(A3(sd * 0.27, pady, padz), A3(sd * 0.275, pady, padz), 0.056, 'acc', 'none', 24, rec=False)
    G.cyl(A3(0, pady, padz), A3(0, LAT_TY, padz - 0.0), 0.022, 'frame', 'none', 14, rec=False)
def _lat(t, C, cal, close, z0=None):
    s = ease(t); d = cal['d']
    H = A3(0, 0.02 + d[0], SEAT + 0.105 + d[1])
    P = seated(C, H, math.radians(lerp(-3, -13, s)), math.radians(lerp(-3, -17, s)), ay=-0.44, neck=math.radians(lerp(-14, -6, s)))
    sh, M = C.shoulders(P)
    P0 = seated(C, H, math.radians(-3), math.radians(-3)); s0, _ = C.shoulders(P0); P1 = seated(C, H, math.radians(-13), math.radians(-17)); s1, _ = C.shoulders(P1)
    gx = 0.075 if close else 0.32
    top = reach(C, A3(0, *s0['L'][1:]), (0, -0.16, 1.0), abs(gx - s0['L'][0]), 0.98)
    bot = A3(0, s1['L'][1] - (0.215 if close else 0.20), s1['L'][2] - (0.10 if close else 0.045))
    B = vlerp(top, bot, s); grips = []
    for S in 'LR':
        sx = SX[S]; g = B + X * sx * gx
        pole = vlerp((sx * 0.7, -0.5, -0.5), (sx * 0.5, 0.35, -1.0), smooth(0, 0.7, s)) if not close else vlerp((sx * 0.55, -0.8, -0.4), (sx * 0.4, 0.25, -1.0), smooth(0, 0.8, s))
        hd = foredir(C, sh[S], g, pole)
        if close:
            hd = nrm(hd * A3(0.3, 1, 1)); ax = nrm(orth(FW * -1, hd)); arm(P, S, g, hd, X * sx, pole); grips.append((S, g, ax, 0.0165))
        else:
            hd = nrm(orth(hd, X)); arm(P, S, g, hd, orth(BK, hd), pole); grips.append((S, g, X, 0.0145))
    lift = float(np.linalg.norm(A3(0, LAT_PY, LAT_PZ) - bot * 0 - B) - np.linalg.norm(A3(0, LAT_PY, LAT_PZ) - top))
    hip = M['thighL'][:3, 3]; kn = hip + M['thighL'][:3, 1] * C.L['thighL']; q = hip * 0.30 + kn * 0.70
    P1M = C.K.solve(P0); hip = P1M['thighL'][:3, 3]; kn = hip + P1M['thighL'][:3, 1] * C.L['thighL']; q = hip * 0.30 + kn * 0.70
    def gear(G):
        lat_machine(G, B, lift, 0.14 if close else 0.05, float(q[1]), float(q[2]) + 0.125)
        if close:
            up = nrm(A3(0, LAT_PY, LAT_PZ) - B); v_grip(G, B, grips[0][2], up)
        else: lat_bar(G, B)
    return dict(P=P, gear=gear, grips=grips, contacts=[dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)], measure=[], on=['lats'], view='side', az=38)
def p_lat(t, C, cal): return _lat(t, C, cal, False)
def p_latclose(t, C, cal): return _lat(t, C, cal, True)

# ================================================================================================ Klimmzug
PU_Z = 2.30
def p_pullup(t, C, cal):
    s = ease(t); gx = 0.33; a = math.radians(lerp(0, -9, s)); a2 = math.radians(lerp(0, -14, s))
    def body(H):
        P = C.torso(H, a, a, a2, math.radians(lerp(-4, -4, s)))
        for S in 'LR':
            sx = SX[S]; P['leg' + S] = {'thigh': nrm((sx * 0.05, -0.16, -1.0)), 'shin': nrm((0, 0.75, -0.8)), 'pole': FW, 'foot': (nrm((0, 0.35, -0.95)), nrm((0, -0.95, -0.3))), 'toe': (nrm((0, 0.35, -0.95)), nrm((0, -0.95, -0.3)))}
        return P
    sh, _ = C.shoulders(body(A3(0, 0, 1.0)))
    off = sh['L'] - A3(0, 0, 1.0)
    D = C.ARM * 0.985 + C.K.GR; top = A3(0, 0.03, PU_Z - math.sqrt(D * D - (gx - off[0]) ** 2 - 0.03 ** 2)); end = A3(0, 0.215, PU_Z - 0.075)
    T = vlerp(top, end, s); H = A3(0, T[1] - off[1], T[2] - off[2]); P = body(H); sh, _ = C.shoulders(P); grips = []
    for S in 'LR':
        sx = SX[S]; g = A3(sx * gx, 0, PU_Z); pole = vlerp((sx * 0.8, -0.3, -0.5), (sx * 0.55, 0.12, -1.0), smooth(0, 0.6, s))
        hd = nrm(orth(foredir(C, sh[S], g, pole), X)); arm(P, S, g, hd, orth(BK, hd), pole); grips.append((S, g, X, 0.016))
    def gear(G):
        G.cyl(A3(-0.60, 0, PU_Z), A3(0.60, 0, PU_Z), 0.018, 'chrome', 'grip', 18)      # nur Stange mit Halterung wie im App-Bild
        for sd in (-1, 1): G.box((sd * 0.60, 0, PU_Z + 0.03), (0.05, 0.07, 0.12), None, 'frame', 'rack', 0.006)
    return dict(P=P, gear=gear, grips=grips, contacts=[], measure=[], on=['lats'], view='side', az=38)

# ================================================================================================ Pressen an der Maschine
def _press(t, C, cal, lean, ang, on, start, perp, dist, gx=0.30, k_end=0.975, pole=(0.75, 0.35, -0.65), sty=0.62, az=38, link=False):
    """lean = Rückenlehne (rad, < 0), ang = Drückrichtung über der Waagerechten, start = (vor der Schulter in Drückrichtung, unterhalb davon) in m."""
    s = ease(t); d = cal['d']; H = A3(0, 0.05 + d[0], SEAT + 0.105 + d[1])
    P = seated(C, H, lean, lean, ay=-0.43, neck=lean * 0.3)
    sh, _ = C.shoulders(P); sm = A3(0, *sh['L'][1:]); dr = A3(0, -math.cos(ang), math.sin(ang)); dn = A3(0, -math.sin(ang), -math.cos(ang))
    g0 = sm + dr * start[0] + dn * start[1]; g1 = reach(C, sm, dr, abs(gx - sh['L'][0]), k_end); arc = Arc(g0, g1, perp, dist); B = arc.at(s); grips = []
    for S in 'LR':
        sx = SX[S]; g = B + X * sx * gx; pl = A3(sx * pole[0], pole[1], pole[2]); hd = nrm(orth(foredir(C, sh[S], g, pl), X))
        arm(P, S, g, hd, orth(-dn if ang < 1.0 else BK, hd), pl); grips.append((S, g, X, 0.0175))
    BP = A3(0, 0.15, SEAT + 0.105); lift = arc.path(s)
    def gear(G):
        ys, tz = stack_tower(G, sty, 1, lift, 2.05); base(G, -0.16, sty, 0.44); seat(G, 0.03, SEAT, 0.30)
        D, Bn = ld(lean); backrest(G, BP, lean, 0.70)
        q = BP + D * 0.45 - Bn * 0.11; tube(G, q, A3(0, sty - 0.03, q[2]), 0.028)
        # Drehachse mit Halter an der Säule, zwei starre Hebel mit Griffen nach innen
        pv = arc.piv; hx = 0.40
        for sd in (-1, 1): tube(G, A3(sd * 0.15, sty, min(1.98, pv[2])), A3(sd * 0.15, pv[1], pv[2]), 0.026)
        tube(G, pv - X * (hx + 0.03), pv + X * (hx + 0.03), 0.026, 'steel')
        for sd in (-1, 1):
            a = pv + X * sd * hx; b = B + X * sd * hx; tube(G, a, b, 0.021)
            G.cyl(a - X * 0.032, a + X * 0.032, 0.045, 'acc', 'none', 24, rec=False)
            G.cyl(b, B + X * sd * (gx - 0.07), 0.0175, 'rubber', 'grip', 16); G.cyl(b - X * sd * 0.012, b + X * sd * 0.012, 0.027, 'steel', 'none', 16, rec=False)
        if link:  # Griffe fest verbunden: Bügel vor den Händen von Hebel zu Hebel, dreht starr mit
            r = nrm(B - pv); f = nrm(orth(dr, r)); q = [B + X * sd * hx for sd in (-1, 1)]; e = [p + f * 0.13 for p in q]
            for a, b in zip(q, e): tube(G, a, b, 0.021)
            tube(G, e[0] - X * 0.02, e[1] + X * 0.02, 0.021); G.cyl(e[0] * 0.5 + e[1] * 0.5 - X * 0.06, e[0] * 0.5 + e[1] * 0.5 + X * 0.06, 0.03, 'acc', 'none', 24, rec=False)
    return dict(P=P, gear=gear, grips=grips, contacts=[dict(mask='back', p0=BP, n=ld(lean)[1]), dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)], measure=[], on=on, view='side', az=az)
def p_incline_fixed(t, C, cal): return _press(t, C, cal, math.radians(-36), math.radians(48), ['chest', 'fdelt'], (0.16, 0.07), A3(0, 0.6, 0.8), 0.50, pole=(0.8, 0.25, -0.75), sty=0.86, link=True)
def p_chest(t, C, cal): return _press(t, C, cal, math.radians(-14), math.radians(4), ['chest', 'triceps'], (0.17, 0.10), UP, 0.62)
def p_incline(t, C, cal): return _press(t, C, cal, math.radians(-36), math.radians(48), ['chest', 'fdelt'], (0.16, 0.07), A3(0, 0.6, 0.8), 0.50, pole=(0.8, 0.25, -0.75), sty=0.86)
def p_shoulder(t, C, cal): return _press(t, C, cal, math.radians(-9), math.radians(86), ['fdelt', 'triceps'], (0.05, 0.05), BK, 0.60, gx=0.31, pole=(0.7, -0.25, -1.0), sty=0.66)

# ================================================================================================ Rudern an der Maschine (brustgestützt)
def p_mrow(t, C, cal, clav=None):
    """clav (Kelso Shrugs, patterns7b): Funktion, die das Schulterblatt führt – gleiche Maschine, Arme bleiben lang, nur die Schulterblätter bewegen sich."""
    s = ease(t); d = cal['d']; lean = math.radians(6); H = A3(0, 0.06 + d[0], SEAT + 0.105 + d[1])
    P = seated(C, H, lean, lean, ay=-0.34, ax=0.24, neck=0.04)
    sh, _ = C.shoulders(P); sm = A3(0, *sh['L'][1:]); gx = 0.235
    g0 = reach(C, sm, (0, -1.0, -0.12), abs(gx - sh['L'][0]), 0.985); g1 = sm + A3(0, -0.02, -0.235)
    arc = Arc(g0, g1, UP, 0.62); k = s
    if clav:      # gleicher Hebel, gleicher Drehpunkt: Stelle auf der Bahn, an der der gestreckte Arm genau bis zum Griff reicht
        clav(P, lean, 0.0, lerp(0.40, -0.22, s)); sh, _ = C.shoulders(P); D = C.ARM * 0.985 + C.K.GR; lo, hi = -0.8, 0.8
        for _ in range(40):
            k = (lo + hi) / 2; lo, hi = (k, hi) if np.linalg.norm(arc.at(k) + X * gx - sh['L']) > D else (lo, k)
    B = arc.at(k); grips = []; hx = 0.335
    ld_ = nrm(arc.piv - B)
    for S in 'LR':
        sx = SX[S]; g = B + X * sx * gx; pole = vlerp((sx * 0.4, 0.3, -1.0), (sx * 0.30, 0.8, -0.45), 0 if clav else s); hd = nrm(foredir(C, sh[S], g, pole) * A3(0.4, 1, 1))
        ax = nrm(orth(ld_, hd)); cl = P.get('arm' + S, {}).get('clav'); arm(P, S, g, hd, X * sx, pole); grips.append((S, g, ax, 0.0175))
        if cl is not None: P['arm' + S]['clav'] = cl
    PAD = A3(0, -0.075, 0.99); Dn, Bn = ld(lean); TY = -1.02; lift = max(0.0, arc.path(k) + (0.09 if clav else 0.0))
    def gear(G):
        ys, tz = stack_tower(G, TY, -1, lift, 2.05); base(G, TY, 0.30); seat(G, 0.09, SEAT - 0.022, 0.32, 0.32)
        R = np.stack([X, Dn, Bn], 1); G.box(PAD + Bn * 0.045, (0.24, 0.34, 0.09), R, 'pad', 'chestpad', 0.02)
        q = PAD + Bn * 0.09; tube(G, q, A3(0, TY, q[2]), 0.028)
        pv = arc.piv
        for sd in (-1, 1): tube(G, A3(sd * 0.15, TY, min(1.98, pv[2])), A3(sd * 0.15, pv[1], pv[2]), 0.026)
        tube(G, pv - X * (hx + 0.03), pv + X * (hx + 0.03), 0.026, 'steel')
        for sd in (-1, 1):
            a = pv + X * sd * hx; g = B + X * sd * gx; ax = grips[0][2]; b = B + ax * 0.085 + X * sd * hx; tube(G, a, b, 0.020)
            G.cyl(a - X * 0.032, a + X * 0.032, 0.045, 'acc', 'none', 24, rec=False)
            tube(G, b, g + ax * 0.085, 0.013, 'steel'); G.cyl(g + ax * 0.09, g - ax * 0.07, 0.0175, 'rubber', 'grip', 16)
    return dict(P=P, gear=gear, grips=grips, contacts=[dict(mask='chest', p0=PAD, n=-Bn), dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)], measure=[], on=['upperback', 'lats'], view='side', az=38)

# ================================================================================================ Rudern am Kabel (sitzend)
def p_seatedrow(t, C, cal):
    s = ease(t); d = cal['d']; ST = 0.42; H = A3(0, 0.22 + d[0], ST + 0.105 + d[1]); HF = A3(0, 0.22, ST + 0.105)
    def tor(k): return C.torso(H, math.radians(lerp(10, -5, k)), math.radians(lerp(13, -5, k)), math.radians(lerp(16, -7, k)), math.radians(lerp(6, -3, k)))
    P = tor(s); th = math.radians(68); rot = lambda v: A3(v[0], v[1] * math.cos(th) + v[2] * math.sin(th), -v[1] * math.sin(th) + v[2] * math.cos(th))
    dor = rot(UP); ank = A3(0, -0.52, 0.42)
    for S in 'LR':
        sx = SX[S]; P['leg' + S] = {'ankle': ank + X * sx * 0.13, 'pole': A3(sx * 0.12, -0.3, 1.0), 'foot': (rot(FOOT[0]), dor), 'toe': (rot(FW), dor)}
    sh, _ = C.shoulders(P); s0, _ = C.shoulders({**P, **tor(0)}); s1, _ = C.shoulders({**P, **tor(1)}); gx = 0.075
    g0 = reach(C, A3(0, *s0['L'][1:]), (0, -1.0, -0.42), abs(gx - s0['L'][0]), 0.985); g1 = A3(0, H[1] - 0.205, H[2] + 0.17); B = vlerp(g0, g1, s)
    TY = -0.98; PUL = A3(0, TY + 0.06, 0.74); grips = []
    for S in 'LR':
        sx = SX[S]; g = B + X * sx * gx; pole = vlerp((sx * 0.5, 0.2, -1.0), (sx * 0.35, 0.9, -0.5), s); hd = nrm(foredir(C, sh[S], g, pole) * A3(0.35, 1, 1))
        ax = nrm(orth(UP, hd)); arm(P, S, g, hd, X * sx, pole); grips.append((S, g, ax, 0.0165))
    lift = float(np.linalg.norm(B - PUL) - np.linalg.norm(g0 - PUL))
    def gear(G):
        ys, tz = stack_tower(G, TY, -1, lift, 2.05); base(G, TY, 0.52); G.pulley(PUL, 0); G.cable(PUL + UP * 0.05, B + nrm(PUL - B) * 0.14); G.cable(A3(0, ys, 1.58), A3(0, ys, tz + 0.03))
        G.box((0, 0.24, ST - 0.04), (0.34, 0.62, 0.08), None, 'pad', 'seat', 0.02); G.box((0, 0.14, ST - 0.105), (0.10, 0.80, 0.05), None, 'frame', 'seatframe', 0.004)
        for y in (0.42, -0.18): G.box((0, y, (ST - 0.13) / 2), (0.09, 0.08, ST - 0.13), None, 'frame', 'seatframe', 0.006)
        R = np.stack([X, rot(FW), dor], 1); c = ank + rot(FW) * 0.07 - dor * (0.069 + 0.02)
        for sd in (-1, 1): G.box(c + X * sd * 0.13, (0.17, 0.32, 0.035), R, 'steel', 'footrest', 0.006)
        G.box(c - dor * 0.04, (0.46, 0.06, 0.04), R, 'frame', 'none', 0.004, rec=False); tube(G, c - dor * 0.04, A3(0, c[1] - 0.14, 0.05), 0.03)
        v_grip(G, B, grips[0][2], PUL - B)
    return dict(P=P, gear=gear, grips=grips, contacts=[dict(mask='pelvis', p0=A3(0, 0, ST), n=UP)], measure=[], on=['upperback', 'lats'], view='side', az=38)

# ================================================================================================ Kniebeuge mit Langhantel
def p_squat(t, C, cal):
    s = ease(t); ax = 0.19; yaw = math.radians(18); ANK = {S: A3(SX[S] * ax, 0.02, 0.069) for S in 'LR'}; MID = ANK['L'][1] - 0.085
    zt = C.PEL0[2] - 0.015; zb = C.L['shinL'] * 0.80 + 0.069 - 0.0
    a = math.radians(lerp(3, 33, s)); a2 = math.radians(lerp(5, 37, s))
    def bar_of(P):
        sh, M = C.shoulders(P); m = A3(0, *((sh['L'] + sh['R']) / 2)[1:]); return m + M['chest'][:3, 1] * 0.045 - M['chest'][:3, 2] * 0.105
    H = A3(0, 0.0, lerp(zt, zb, s)); P = C.torso(H, a, a, a2, math.radians(lerp(0, 14, s)))
    H[1] += MID - bar_of(P)[1]; P = C.torso(H, a, a, a2, math.radians(lerp(0, 14, s))); B = bar_of(P)
    for S in 'LR':
        sx = SX[S]; ty = A3(sx * math.sin(yaw), -math.cos(yaw), 0)
        P['leg' + S] = {'ankle': ANK[S], 'pole': nrm(ty + A3(sx * 0.10, 0, 0.15)), 'foot': (nrm(ty * 0.93 - UP * 0.37), UP), 'toe': (ty, UP)}
    zcup = zt + 0.52
    sh, M = C.shoulders(P); grips = []; cu = M['chest'][:3, 1]
    for S in 'LR':
        sx = SX[S]; g = B + X * sx * 0.40; pole = nrm(-cu * 1.0 + BK * 0.35 + X * sx * 0.25); hd = nrm(orth(foredir(C, sh[S], g, pole), X)); arm(P, S, g, hd, orth(BK, hd), pole); grips.append((S, g, X, BAR_R))
    def gear(G):
        G.barbell(B)   # ohne Ständer wie im App-Bild (Figur groß)
    return dict(P=P, gear=gear, grips=grips, contacts=[], measure=[], on=['quads', 'glutes'], view='side', az=38, plant=[('leg' + S, ANK[S], 0.02) for S in 'LR'])

# ================================================================================================ Reverse Butterfly
def p_revpec(t, C, cal):
    s = ease(t); d = cal['d']; lean = math.radians(3); H = A3(0, 0.06 + d[0], SEAT + 0.105 + d[1]); P = seated(C, H, lean, lean, ay=-0.34, ax=0.24, neck=0.0)
    sh, _ = C.shoulders(P); PAD = A3(0, -0.075, 0.99); Dn, Bn = ld(lean); th = math.radians(lerp(4, 94, s)); R_ = C.ARM * 0.975 + C.K.GR; grips = []; TZ = 1.52; TY = -0.98; ends = {}
    for S in 'LR':
        sx = SX[S]; r = A3(sx * math.sin(th), -math.cos(th), -0.06); tg = A3(sx * math.cos(th), math.sin(th), 0); g = sh[S] + nrm(r) * R_; pole = tg + UP * -0.25
        arm(P, S, g, nrm(r), orth(tg, nrm(r)), pole); ax = nrm(orth(UP, nrm(r))); grips.append((S, g, ax, 0.0175)); ends[S] = g
    lift = math.radians(90) * s * 0.32
    def gear(G):
        ys, tz = stack_tower(G, TY, -1, lift, 2.05); base(G, TY, 0.30); seat(G, 0.09, SEAT, 0.32, 0.32)
        R = np.stack([X, Dn, Bn], 1); G.box(PAD + Bn * 0.045, (0.24, 0.40, 0.09), R, 'pad', 'chestpad', 0.02); q = PAD + Bn * 0.09; tube(G, q, A3(0, TY, q[2]), 0.028)
        y0 = float(sh['L'][1]); G.box((0, (TY + y0) / 2, TZ + 0.07), (0.10, y0 - TY + 0.10, 0.08), None, 'frame', 'none', 0.006, rec=False); G.box((0, y0, TZ + 0.07), (2 * sh['L'][0] + 0.10, 0.09, 0.07), None, 'frame', 'none', 0.006, rec=False)
        for S in 'LR':       # Drehachse genau über der Schulter → Hebel immer gleich lang
            p = A3(sh[S][0], y0, TZ); e = A3(ends[S][0], ends[S][1], TZ); g = ends[S]
            G.cyl(p - UP * 0.03, p + UP * 0.04, 0.05, 'acc', 'none', 24, rec=False); tube(G, p, e, 0.022); tube(G, e + UP * 0.02, g + UP * 0.08, 0.017); G.cyl(g + UP * 0.085, g - UP * 0.075, 0.0175, 'rubber', 'grip', 16)
    return dict(P=P, gear=gear, grips=grips, contacts=[dict(mask='chest', p0=PAD, n=-Bn), dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)], measure=[], on=['rdelt'], view='side', az=38)

# ================================================================================================ Schulterdrücken mit Kurzhanteln
def _dbp(t, C, cal, sit):
    s = ease(t); d = cal['d']; lean = math.radians(-9)
    if sit: P = seated(C, A3(0, 0.05 + d[0], SEAT + 0.105 + d[1]), lean, lean, ay=-0.43, neck=lean * 0.3)
    else: P = C.torso(C.PEL0 + A3(0, -0.005, -0.004), -0.02, -0.02, -0.03, -0.02); C.legs_flat(P, pole={S: FW for S in 'LR'})
    sh, _ = C.shoulders(P); grips = []; sx0 = sh['L'][0]
    g1 = reach(C, A3(0, *sh['L'][1:]), (0, -0.03, 1.0), abs(0.21 - sx0), 0.985)
    for S in 'LR':
        sx = SX[S]; wd = max(0.0, DB_HANDLE_L / 2 + 0.004 + DB['L'] - 0.175)   # größere Hanteln (DBLVL 3/4): Hände etwas weiter außen
        g = A3(sx * (0.21 + wd + 0.135 * math.cos(s * math.pi / 2)), lerp(sh[S][1] - 0.075 - wd * 0.5, g1[1], s), lerp(sh[S][2] + 0.075 + wd, g1[2], s)); pole = A3(sx * 0.75, -0.33, -1.0)
        arm(P, S, g, UP, BK, pole); grips.append((S, g, X, DB_HANDLE_R))
    BP = A3(0, 0.15, SEAT + 0.105)
    def gear(G):
        for _, g, ax, _r in grips: G.dumbbell(g, ax)
        if sit:
            base(G, -0.16, 0.50, 0.44); seat(G, 0.03, SEAT, 0.30); backrest(G, BP, lean, 0.70); Dn, Bn = ld(lean); q = BP + Dn * 0.40 - Bn * 0.11; tube(G, q, A3(0, 0.46, 0.06), 0.026)
    return dict(P=P, gear=gear, grips=grips, contacts=[dict(mask='back', p0=BP, n=ld(lean)[1]), dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)] if sit else [], measure=[], on=['fdelt', 'triceps'], view='side', az=38)
def p_dbpress(t, C, cal): return _dbp(t, C, cal, False)
def p_dbpress_sit(t, C, cal): return _dbp(t, C, cal, True)

PAT6 = {'lat-pulldown': p_lat, 'neutral-pulldown': p_latclose, 'pullup': p_pullup, 'machine-chest': p_chest, 'incline-machine': p_incline, 'incline-machine-fixed': p_incline_fixed, 'machine-shoulder': p_shoulder,
        'machine-row': p_mrow, 'seated-row': p_seatedrow, 'back-squat': p_squat, 'reverse-pec': p_revpec, 'db-press': p_dbpress, 'seated-db-press': p_dbpress_sit}

# ================================================================================================ Seitheben am Kabel: Turm auf der abgewandten Seite (+X), Arbeitsarm rechts (vorn im Bild), Kabel läuft vor dem Körper
def p_cablelat(t, C, cal):
    s = ease(t); P = C.torso(C.PEL0 + A3(0, -0.005, -0.004), 0.0, 0.0, 0.0, 0.0); C.legs_flat(P, pole={S: FW for S in 'LR'}); sh, _ = C.shoulders(P)
    phi = math.radians(lerp(-20, 86, s)); u = nrm((-math.sin(phi), -math.cos(phi) * 0.24 - 0.10, -math.cos(phi))); g = sh['R'] + u * (C.ARM * 0.975 + C.K.GR)
    PUL = A3(0.78, -0.30, 0.20); ax = nrm(orth(FW, u)); up = nrm(np.cross(u, ax)); up = up if up @ A3(-math.cos(phi), 0, math.sin(phi)) > 0 else -up
    arm(P, 'R', g, u, up, BK * 0.8 - UP * 0.5); P['armL'] = {'uarm': nrm((0.2, 0.0, -1.0)), 'farm': nrm((0.1, -0.1, -1.0)), 'hdir': nrm((0.05, -0.1, -1.0)), 'hz': X, 'pole': BK}
    g0 = sh['R'] + nrm((-math.sin(math.radians(-20)), -math.cos(math.radians(-20)) * 0.24 - 0.10, -math.cos(math.radians(-20)))) * (C.ARM * 0.975 + C.K.GR)
    lift = float(np.linalg.norm(g - PUL) - np.linalg.norm(g0 - PUL))
    def gear(G):
        G.tower(-0.10, 0.98, 2.1, stack_side=1, lift=max(0, lift) * 0.5, up=4, n=12); G.box((0.88, -0.22, 0.20), (0.05, 0.26, 0.05), None, 'frame', 'none', 0.004, rec=False)
        G.pulley(PUL, 0, 0.05, axis=(0, 1, 0)); c = g + nrm(PUL - g) * 0.10; G.cable(PUL, c)
        G.cyl(g - ax * 0.065, g + ax * 0.065, 0.0165, 'rubber', 'grip', 14)
        for e in (-1, 1): G.cyl(g + ax * e * 0.065, c, 0.006, 'rubber', 'none', 8, rec=False)
    return dict(P=P, gear=gear, grips=[('R', g, ax, 0.0165)], contacts=[], measure=[], on=['sdelt'], view='side', az=38)
# nicht in PAT6: Kabel-Seitheben behält seine Ansicht aus der App (Nutzerwunsch 22.12.)

# ================================================================================================ Beinpresse sitzend, einbeinig: Platte gleitet waagerecht nach vorn, Gewichtsblock im Turm; Arbeitsbein rechts (vorn im Bild), linker Fuß steht am Boden
def p_legseat(t, C, cal):
    s = ease(t); d = cal['d']; lean = math.radians(-22); H = A3(0, 0.10 + d[0], SEAT + 0.105 + d[1]); P = seated(C, H, lean, lean, ay=-0.40, neck=math.radians(-8)); BP = A3(0, 0.20, SEAT + 0.105)
    hip = C.K.solve(P)['thighR'][:3, 3]; l1, l2 = C.L['thighR'], C.L['shinR']; dist = lambda deg: math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * math.cos(math.radians(deg)))
    z = 0.70; dx = -0.11 - hip[0]; yy = lambda deg: hip[1] - math.sqrt(dist(deg) ** 2 - dx * dx - (z - hip[2]) ** 2)
    y0, y1 = yy(108), yy(12); y = lerp(y0, y1, s); ank = A3(-0.11, y, z); f = nrm((0, -0.12, 1.0)); n = nrm((0, 1.0, 0.12))
    P['legR'] = {'ankle': ank, 'pole': A3(-0.10, -0.3, 1.0), 'foot': (f, n), 'toe': (f, n)}
    P['legL'] = {'ankle': A3(0.20, H[1] - 0.44, 0.069), 'pole': A3(0.24, -1.0, 0.5), 'foot': FOOT, 'toe': TOE}
    for S in 'LR': sx = SX[S]; arm(P, S, A3(sx * 0.27, -0.04, SEAT + 0.10), (0, -0.5, -0.86), X * sx, A3(sx * 0.6, 0.8, 0.1))
    grips = [(S, A3(SX[S] * 0.27, -0.04, SEAT + 0.10), nrm(orth(FW, nrm((0, -0.5, -0.86)))), 0.016) for S in 'LR']; TY = y1 - 0.34; lift = y0 - y
    def gear(G):
        ys, tz = stack_tower(G, TY, -1, lift, 2.05); base(G, TY, 0.62, 0.50); seat(G, 0.06, SEAT, 0.32, 0.36); backrest(G, BP, lean, 0.74); Dn, Bn = ld(lean); q = BP + Dn * 0.42 - Bn * 0.11; tube(G, q, A3(0, 0.60, 0.06), 0.028)
        # Platte + Schlitten: starr verbunden, gleiten auf der festen Schiene unter dem Bein
        R = np.stack([X, f, n], 1); pc = ank + f * 0.05 - n * (0.069 + 0.022); pc[0] = -0.05; G.box(pc, (0.28, 0.40, 0.04), R, 'steel', 'plate', 0.006)
        rz = 0.34; rx = 0.02; G.box((rx, (TY - 0.02 - 0.16) / 2, rz), (0.06, abs(TY + 0.16), 0.06), None, 'steel', 'rail', 0.004); G.box((rx, -0.20, rz / 2), (0.06, 0.06, rz), None, 'frame', 'rail', 0.004)
        cy = pc[1] - 0.05; G.box((rx, cy, rz + 0.02), (0.12, 0.16, 0.11), None, 'frame', 'sled', 0.006); G.box((rx, cy - 0.02, (rz + pc[2]) / 2), (0.07, 0.06, pc[2] - rz), None, 'frame', 'sled', 0.004)
        for _, g, ax, r in grips:
            G.cyl(g - ax * 0.065, g + ax * 0.065, r, 'rubber', 'grip', 14); tube(G, g + ax * 0.06 * (1 if ax[1] > 0 else -1), A3(np.sign(g[0]) * 0.16, 0.06, SEAT - 0.09), 0.012, 'steel')
    return dict(P=P, gear=gear, grips=grips, contacts=[dict(mask='back', p0=BP, n=ld(lean)[1]), dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)], measure=[], on=['quads', 'glutes'], on_side='r', view='side', az=38)
PAT6['leg-press-single'] = p_legseat
