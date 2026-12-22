# Satzwerk-Figuren 5: Bewegungsmuster (rein rechnerisch, ohne Blender).
# Jedes Muster: f(t, C, cal) → dict(P = posekit-Haltung, gear = Funktion(Gear), grips, contacts, measure, fixed …)
#   t 0..1 = ein Weg (Start → Ende); Hin- und Rückweg setzt das Rendern zusammen.
#   C = Ctx (Gelenkpunkte, Knochenlängen, Schultern), cal = {'d': Beckenverschiebung (y,z), 'm': gemessene Werte}
# Konventionen: Person schaut nach −Y, +X = links der Person, Z oben; Lean-Winkel a: positiv = nach vorn (−Y), negativ = nach hinten.
# Ellbogen/Knie biegen nur anatomisch (posekit-IK: pole = Seite der Gelenkspitze), Hände greifen an Griffpunkten (grip + hdir).
import math
import numpy as np
from posekit import nrm, orth
import gear as GR_
from gear import *

FW = np.array([0, -1.0, 0]); BK = -FW; UP = np.array([0, 0, 1.0]); X = np.array([1.0, 0, 0])
SX = {'L': 1, 'R': -1}
def ease(t): return 0.5 - 0.5 * math.cos(math.pi * min(1, max(0, t)))
def lerp(a, b, s): return a + (b - a) * s
def smooth(a, b, x): u = min(1, max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u)
def ld(a):
    """Lean-Winkel a (rad, + nach vorn) → (Richtung Becken→Kopf, Bauchrichtung)."""
    return np.array([0, -math.sin(a), math.cos(a)]), np.array([0, -math.cos(a), -math.sin(a)])
def vlerp(a, b, s): return np.asarray(a, float) + (np.asarray(b, float) - np.asarray(a, float)) * s
FOOT = (nrm((0, -0.93, -0.37)), UP)          # Fuß flach am Boden (Knöchel 0,069 m über der Sohle)
TOE = (FW, UP)

class Ctx:
    def __init__(s, K):
        s.K = K; s.J = K.J; s.L = K.L; s.LU = K.L['uarmL']; s.LF = K.L['farmL']; s.ARM = s.LU + s.LF; s.PEL0 = s.J['pelvis'].copy()
        s.ANK = {S: s.J['ank' + S].copy() for S in 'LR'}
    def torso(s, pel, a0, a1=None, a2=None, a3=None):
        a1 = a0 if a1 is None else a1; a2 = a1 if a2 is None else a2; a3 = a2 if a3 is None else a3
        return {'pelvis': (np.asarray(pel, float), *ld(a0)), 'spine': ld(a1), 'chest': ld(a2), 'neck': ld(a3), 'head': ld(a3)}
    def legs_flat(s, P, ank=None, pole=None, wide=None):
        for S in 'LR':
            a = (s.ANK[S] if ank is None else ank[S]).copy()
            P['leg' + S] = {'ankle': a, 'pole': FW if pole is None else pole[S], 'foot': FOOT, 'toe': TOE}
        return P
    def shoulders(s, P):
        M = s.K.solve(P); return {S: s.K.world(M, 'clav' + S) for S in 'LR'}, M
    def elbow_wrist(s, sh, u, f): return sh + u * s.LU, sh + u * s.LU + f * s.LF
    def grip_of(s, wrist, hdir): return wrist + nrm(hdir) * s.K.GR

def arm_free(C, sh, u, f, hz, pole=None, roll=0.4):
    """Arm mit vorgegebenen Richtungen (kein IK): Oberarm u, Unterarm f; Handrücken hz. Rückgabe (arm-dict, Griffpunkt)."""
    u = nrm(u); f = nrm(f); wr = sh + u * C.LU + f * C.LF; hd = f
    a = {'uarm': u, 'farm': f, 'hdir': hd, 'hz': hz, 'roll': roll}
    a['pole'] = np.asarray(pole, float) if pole is not None else orth(BK, u) if abs(np.dot(BK, u)) < 0.95 else BK
    return a, wr + hd * C.K.GR

# ======================================================================================================== Bankdrücken
def p_bench(t, C, cal):
    s = ease(t); d = cal['d']; m = cal['m']
    ax = np.array([0, 0.0 + d[0], BENCH_TOP + 0.085 + d[1]])
    P = C.torso(ax, math.radians(-88), math.radians(-87), math.radians(-85), math.radians(-78))
    for S in 'LR':
        sx = SX[S]; P['leg' + S] = {'ankle': np.array([sx * 0.25, -0.36, 0.069]), 'pole': np.array([sx * 0.35, -0.8, 1.0]), 'foot': FOOT, 'toe': TOE}
    sh, _ = C.shoulders(P)
    gx = 0.32; shm = (sh['L'] + sh['R']) / 2
    reach = math.sqrt(C.ARM ** 2 * 0.985 - (gx - 0.185) ** 2)
    top = np.array([0, shm[1] - 0.02, shm[2] + reach + 0.05])
    front = m.get('chest_front', ax[2] + 0.165)
    bot = np.array([0, shm[1] - 0.20, front + BAR_R + 0.015])   # +11 mm: kräftigere Brust (muscle.py)
    B = vlerp(top, bot, s)
    for S in 'LR':
        sx = SX[S]; g = B + np.array([sx * gx, 0, 0])
        P['arm' + S] = {'fist': True, 'grip': g, 'hdir': nrm((0, 0.0, 1.0)), 'hz': BK, 'pole': np.array([sx * 0.55, -0.1, -1.0]), 'roll': 0.4}
    yb0 = ax[1] - 0.40 - 0.0
    def gear(G):
        G.bench(yb0, yb0 + BENCH_L); G.rack(top[1] + 0.20, top[2] - 0.045); G.barbell(B)
    return dict(P=P, gear=gear, grips=[('L', B + np.array([gx, 0, 0])), ('R', B - np.array([gx, 0, 0]))],
                contacts=[dict(mask='back', p0=np.array([0, 0, BENCH_TOP]), n=UP)],
                measure=[('chest_front', 'chest', np.array([0, 0, 0.0]), UP, 'max')], on=['chest', 'triceps', 'fdelt'], view='side', az=142)   # Kopf rechts, Füße links wie im App-Bild (Nutzerwunsch 22.12.: Ausrichtung bleibt)

# ======================================================================================================== Beinpresse einbeinig
def p_legpress(t, C, cal):
    s = ease(t); d = cal['d']
    H = LP_H0 + np.array([0, d[0], d[1]])
    P = C.torso(H, LP_TORSO, LP_TORSO, LP_TORSO + math.radians(2), LP_TORSO + math.radians(14))
    hip = C.K.solve(P)['thighR'][:3, 3]; k_ = math.radians(10); l1, l2 = C.L['thighR'], C.L['shinR']; dmax = math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * math.cos(k_)); A0 = LP_ANK0.copy(); A0[0] = LP_XW
    lo, hi = 0.0, 0.9                                          # Endstellung: Knie noch 10° gebeugt (fast gestreckt)
    for _ in range(50):
        m_ = (lo + hi) / 2
        if np.linalg.norm(A0 + LP_R * m_ - hip) < dmax: lo = m_
        else: hi = m_
    sw = lo * s                                                # Weg der Platte entlang der Schiene (m)
    ank = LP_ANK0 + LP_R * sw; ank = ank.copy(); ank[0] = LP_XW
    fdir = nrm(LP_P * math.cos(math.radians(10)) + LP_R * math.sin(math.radians(10)))
    P['legR'] = {'ankle': ank, 'pole': nrm(LP_P * 1.0 + np.array([-0.12, 0, 0])), 'foot': (fdir, -LP_R), 'toe': (fdir, -LP_R)}
    ankL = LP_ANK0.copy(); ankL[0] = LP_FOOTREST_X
    P['legL'] = {'ankle': ankL, 'pole': nrm(LP_P + np.array([0.12, 0, 0])), 'foot': (fdir, -LP_R), 'toe': (fdir, -LP_R)}
    sh, _ = C.shoulders(P)
    # Arme: Hände an den Haltegriffen am Sitz
    for S in 'LR':
        sx = SX[S]; hb = LP_S0 + np.array([sx * 0.26, -0.05 - 0.20, 0.06 + 0.06])
        P['arm' + S] = {'grip': hb, 'hdir': nrm((0, -0.6, -0.8)), 'hz': np.array([sx, 0, 0.3]), 'pole': np.array([sx * 0.6, 0.6, 0.2])}
    def gear(G): G.legpress(ank)
    return dict(P=P, gear=gear, grips=[], contacts=[dict(mask='back', p0=LP_B0, n=LP_BELLY), dict(mask='pelvis', p0=LP_S0, n=LP_SEATN)],
                measure=[], on=['quads', 'glutes'], view='side', az=38, plant=[('legR', ank, 0.04)])

# ======================================================================================================== Trizepsdrücken am Kabel
def p_pushdown(t, C, cal, _z0=None):
    s = ease(t)
    P = C.torso(C.PEL0 + np.array([0, -0.01, 0]), 0.06, 0.1, 0.12, 0.08)
    C.legs_flat(P, pole={S: FW for S in 'LR'})
    sh, _ = C.shoulders(P)
    th = math.radians(lerp(100, 6, s))                      # Winkel des Unterarms zur Senkrechten
    for S in 'LR':
        sx = SX[S]; u = nrm((sx * 0.12, 0.10, -1.0)); f = nrm((sx * 0.02, -math.sin(th), -math.cos(th)))
        n_palm = np.array([0, math.cos(th), -math.sin(th)])     # Obergriff: Handfläche zeigt nach unten/hinten
        a, g = arm_free(C, sh[S], u, f, -n_palm, pole=BK + np.array([0, 0, -0.2])); a['fist'] = True
        P['arm' + S] = a
    gl = C.grip_of(sh['L'] + P['armL']['uarm'] * C.LU + P['armL']['farm'] * C.LF, P['armL']['hdir']); gr = C.grip_of(sh['R'] + P['armR']['uarm'] * C.LU + P['armR']['farm'] * C.LF, P['armR']['hdir'])
    ctr = (gl + gr) / 2; bar_c = ctr + np.array([0, 0, 0.0])
    TY = -0.62; pul = np.array([0, TY + 0.30 * 0 - 0.0, 2.12])
    if _z0 is None: _z0 = p_pushdown(0.0, C, cal, _z0=0.0)['bar_z']
    lift = max(0.0, _z0 - float(bar_c[2]))            # Hub des Gewichtsblocks = Weg der Stange nach unten (Seil läuft über feste Rollen, Länge bleibt gleich)
    def gear(G):
        ys, top_z = G.tower(TY, 0.0, 2.2, stack_side=-1, lift=lift, up=6)
        G.box((0, (TY + ys) / 2, 2.12), (0.12, abs(ys - TY) + 0.18, 0.10), None, 'frame', 'tower')
        G.pulley(pul - np.array([0, 0, 0.07]), 0)
        p2 = np.array([0, ys + 0.05, 2.05]); G.pulley(p2, 0)                       # zweite Rolle über dem Block; Seil läuft an ihrer Außenkante nach unten
        G.straight_bar(bar_c, X, 0.50)
        G.cable(pul - np.array([0, 0, 0.12]), bar_c + np.array([0, 0, 0.05]))     # Stange → erste Rolle
        G.cable(np.array([0, TY, 2.10]), np.array([0, ys + 0.05, 2.10]))            # über die Rollen oben entlang
        G.cable(np.array([0, ys, 2.10]), np.array([0, ys, top_z + 0.03]))          # zur obersten Platte
    return dict(P=P, gear=gear, grips=[('L', gl, X, 0.0145), ('R', gr, X, 0.0145)], contacts=[], measure=[], on=['triceps'], view='side', fixed_uarm=True, bar_z=float(bar_c[2]))

# ======================================================================================================== Curls
def _curl(t, C, cal, neutral, name):
    s = ease(t)
    P = C.torso(C.PEL0, 0.0, 0.0, 0.0, 0.0)
    C.legs_flat(P, pole={S: FW for S in 'LR'})
    sh, _ = C.shoulders(P)
    ex_ = max(0.0, DB['R'] - 0.066)   # je größer die Hantel, desto weiter außen die Arme
    th = math.radians(lerp(6, 142 - 260 * ex_ if neutral else 130 - 120 * ex_, s)); grips = []; dbs = []
    for S in 'LR':
        sx = SX[S]; u = nrm((sx * (0.14 + 2.2 * ex_), 0.0, -1.0)); f = nrm((sx * ((0.03 if neutral else 0.03 + 0.07 * s) + 2.2 * ex_), -math.sin(th), -math.cos(th)))
        n_sup = np.array([0, -math.cos(th), math.sin(th)]); n_neu = np.array([-sx, 0, 0.0])
        if neutral: n = n_neu
        else:
            k = smooth(0.38, 1.05, math.degrees(th) / 90.0)                 # beim Heben nach oben drehen (Supination)
            n = nrm(n_neu * (1 - k) + n_sup * k)
        n = nrm(orth(n, f))
        a, g = arm_free(C, sh[S], u, f, -n, pole=np.array([sx * 0.2, 1.0, -0.1])); a['fist'] = True
        P['arm' + S] = a; ax_ = nrm(np.cross(f, n)); grips.append((S, g, ax_, DB_HANDLE_R)); dbs.append((g, ax_))
    def gear(G):
        for g, ax in dbs: G.dumbbell(g, ax)
    return dict(P=P, gear=gear, grips=grips, contacts=[], measure=[], on=['biceps', 'forearms'] if neutral else ['biceps'], view='side', fixed_uarm=True)
def p_dbcurl(t, C, cal): return _curl(t, C, cal, False, 'db-curl')
def p_hammer(t, C, cal): return _curl(t, C, cal, True, 'hammer-curl')

# ======================================================================================================== Seitheben (Kurzhantel) / Kabel
def _arm_lat(C, sh, S, phi, bend=15.0, az=15.0):
    sx = SX[S]; ph = math.radians(phi); a = math.radians(az)
    u = nrm((sx * math.sin(ph) * math.cos(a), -math.sin(ph) * math.sin(a), -math.cos(ph)))
    fwd = orth(FW, u); f = nrm(u * math.cos(math.radians(bend)) + fwd * math.sin(math.radians(bend)))
    return u, f
def p_dblat(t, C, cal):
    s = ease(t)
    P = C.torso(C.PEL0, 0.0)
    C.legs_flat(P, pole={S: FW for S in 'LR'})
    sh, _ = C.shoulders(P); grips = []; dbs = []
    phi = lerp(10, 88, s)
    for S in 'LR':
        u, f = _arm_lat(C, sh[S], S, phi, 10.0, 8.0)
        n = nrm(np.cross(orth(FW, f), f)) * SX[S] * np.sign(FW[1])                  # Handfläche nach unten (Pinky etwas höher)
        a, g = arm_free(C, sh[S], u, f, -n, pole=np.array([0, 0.6, -0.8]))
        P['arm' + S] = a; grips.append((S, g)); dbs.append((g, nrm(np.cross(f, n))))
    def gear(G):
        for g, ax in dbs: G.dumbbell(g, ax)
    return dict(P=P, gear=gear, grips=grips, contacts=[], measure=[], on=['sdelt'], view='front')

# ======================================================================================================== Hohes Rudern (Maschine)
def p_highrow(t, C, cal):
    s = ease(t); d_ = cal['d']
    H = HR_H0 + np.array([0, d_[0], d_[1]])
    P = C.torso(H, HR_LEAN, HR_LEAN, HR_LEAN + 0.02, HR_LEAN + 0.12)
    for S in 'LR':
        sx = SX[S]; P['leg' + S] = {'ankle': np.array([sx * 0.2, -0.36, 0.069]), 'pole': np.array([sx * 0.15, -1.0, 0.4]), 'foot': FOOT, 'toe': TOE}
    psi = math.radians(lerp(-185.5, -156, s))                     # Balken kippt vorn nach unten (Kreisbogen um den Drehpunkt)
    dd = np.array([0, math.cos(psi), math.sin(psi)]); nd = np.array([0, -math.sin(psi), math.cos(psi)])
    hands = []; gr_ = []
    for S in 'LR':
        sx = SX[S]; g = HR_PIV + dd * HR_R + nd * HR_HOOK + np.array([sx * HR_GRIPX, 0, 0]); hands.append(g); gr_.append((S, g, dd, 0.018))
        P['arm' + S] = {'fist': True, 'grip': g, 'hdir': -nd, 'hz': np.array([sx, 0, 0.0]), 'pole': np.array([sx * 0.35, 0.7, -0.8])}
    def gear(G): G.highrow(psi, hands)
    return dict(P=P, gear=gear, grips=gr_,
                contacts=[dict(mask='chest', p0=HR_PADC, n=HR_PAD_N), dict(mask='pelvis', p0=np.array([0, 0, HR_SEAT_TOP]), n=UP)],
                measure=[], on=['lats', 'upperback'], view='side', az=50)

# ======================================================================================================== Seitheben am Kabel (einarmig, Front)
def p_cablelat(t, C, cal):
    s = ease(t)
    P = C.torso(C.PEL0, 0.0)
    C.legs_flat(P, pole={S: FW for S in 'LR'})
    sh, _ = C.shoulders(P)
    phi = lerp(-14, 88, s)
    u, f = _arm_lat(C, sh['L'], 'L', phi)
    n = nrm(orth(np.array([0, 0, -1.0]), f))
    a, g = arm_free(C, sh['L'], u, f, -n, pole=np.array([0, 0.6, -0.8])); P['armL'] = a
    axis = nrm(np.cross(f, n))
    P['armR'] = {'uarm': nrm((-0.2, 0.0, -1.0)), 'farm': nrm((-0.1, -0.1, -1.0)), 'hdir': nrm((-0.05, -0.1, -1.0)), 'hz': np.array([-1.0, 0, 0]), 'pole': BK}
    PUL = np.array([-0.85, -0.40, 0.22])
    def gear(G):
        G.tower(-0.40, -1.0, 2.2, stack_side=-1)
        G.pulley(PUL, 0, 0.05, axis=(0, 1, 0))
        G.grip_handle(g, axis, 0.13)
        G.cable(PUL + np.array([0.04, 0, 0]), g)
        G.prims.append(('cyl', PUL, g, 0.012, 'cable'))
    return dict(P=P, gear=gear, grips=[('L', g)], contacts=[], measure=[], on=['sdelt'], view='side', az=38)

# ======================================================================================================== Hackenschmidt-Kniebeuge
HK_LEAN = -HK_A      # Lean-Winkel: nach hinten
_HK = {}
def _hk_solve(C, d):
    """Schlittenweg u für oben (Knie 12° gebeugt) und unten (Knie 110°); Beinlängen fest, Füße fest."""
    key = tuple(np.round(d, 5))
    if key in _HK: return _HK[key]
    a = HK_LEAN; P0 = C.torso(HK_L0, a, a, a + 0.03, a + math.radians(14)); M0 = C.K.solve(P0)
    off = {S: M0['thigh' + S][:3, 3] - HK_L0 for S in 'LR'}
    l1, l2 = C.L['thighL'], C.L['shinL']; A = HK_ANK + np.array([HK_ANKX, 0, 0])
    hip = lambda u: HK_L0 + HK_D * u + np.array([0, d[0], d[1]]) + off['L']
    def knee(u):
        h = hip(u); E, T2, v = C.K.ik(h, A, l1, l2, np.array([0.3, -1.0, 0.0])); return h, E
    dt = math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * math.cos(math.radians(12)))
    lo, hi = 0.0, 1.2
    for _ in range(60):
        m = (lo + hi) / 2
        if np.linalg.norm(A - hip(m)) < dt: lo = m
        else: hi = m
    ut = lo
    db = math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * math.cos(math.radians(110)))       # unten: Knie 110° gebeugt, Oberschenkel nähert sich der Brust
    lo, hi = -0.6, ut
    for _ in range(60):
        m = (lo + hi) / 2
        if np.linalg.norm(A - hip(m)) > db: hi = m
        else: lo = m
    ub = lo
    _HK[key] = (ut, ub); return ut, ub

def p_hack(t, C, cal):
    s = ease(t); d = cal['d']; ut, ub = _hk_solve(C, d)
    u = lerp(ut, ub, s)
    H = HK_L0 + HK_D * u + np.array([0, d[0], d[1]])
    a = HK_LEAN
    P = C.torso(H, a, a, a + 0.03, a + math.radians(14))
    yaw = math.radians(8); rest = []; plant = []
    for S in 'LR':
        sx = SX[S]; Ty = nrm(HK_T * math.cos(yaw) + X * sx * math.sin(yaw)); fd = nrm(0.93 * Ty - 0.37 * HK_N)
        A = HK_ANK + np.array([sx * HK_ANKX, 0, 0])
        P['leg' + S] = {'ankle': A, 'pole': nrm(Ty * 1.0 + np.array([0, 0, 0.0])), 'foot': (fd, HK_N), 'toe': (Ty, HK_N)}
        plant.append(('leg' + S, A, 0.02))
    rest.append(dict(mask='foot', p0=HK_ANK - HK_N * 0.069, n=HK_N, tol=0.03))
    grips = []
    for S in 'LR':
        sx = SX[S]; g = HK_L0 + HK_D * (u + HK_GRIP[0]) + HK_BL * HK_GRIP[1] + X * sx * HK_GRIP[2]
        P['arm' + S] = {'fist': True, 'grip': g, 'hdir': nrm(HK_D * 0.6 - HK_BL * 0.3 - X * sx * 0.2), 'hz': nrm(X * sx * 0.6 + HK_D * 0.2 - HK_BL * 0.3), 'pole': nrm(HK_BL * 1.0 - HK_D * 0.7 + X * sx * 0.2)}
        grips.append((S, g, hk_gax(sx), 0.0175))
    def gear(G): G.hack(u)
    S0 = HK_L0 + HK_D * u - HK_BL * 0.09
    return dict(P=P, gear=gear, grips=grips, contacts=[dict(mask='back', p0=S0, n=HK_BL)], rest=rest, plant=plant, measure=[], on=['quads', 'glutes'], view='side', u=float(u), elbows=True)

PAT = {'hack-squat': p_hack, 'bench': p_bench, 'leg-press-single': p_legpress, 'gym-pushdown': p_pushdown, 'db-curl': p_dbcurl, 'hammer-curl': p_hammer, 'db-lateral': p_dblat, 'machine-high-row': p_highrow, 'cable-lateral': p_cablelat}

# Figuren 6 (22.12.): weitere Muster in patterns6.py
import patterns6 as _P6
PAT.update(_P6.PAT6)
for _m, _d in (('patterns7a', 'PAT7A'), ('patterns7b', 'PAT7B'), ('patterns8a', 'PAT8A'), ('patterns8b', 'PAT8B')):
    try: PAT.update({k: v for k, v in getattr(__import__(_m), _d).items() if k not in _P6.PAT6})
    except ImportError as _e: print('Muster nicht geladen:', _m, _e)
