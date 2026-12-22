# Satzwerk-Figuren 8a: Beine (Kniebeugen, Ausfallschritte, Hüftbeugen, Brücken, Waden). Regeln: ANLEITUNG-AGENT.md
# Hantelgröße kommt immer aus gear.DB (je Übung und DBLVL), Langhantel aus BBLVL.
from patterns7a import *
PAT8A = {}
SIN = lambda d: math.sin(R_(d)); COS = lambda d: math.cos(R_(d))
LEG = 0.797
DBH = lambda: DB_HANDLE_L / 2 + 0.004 + DB['L']                 # halbe Hantellänge

# ================================================================================================ Helfer
def mids(sh): return (sh['L'] + sh['R']) / 2                    # wandert seitlich mit (Ausfallschritt, Cossack)
def tors(C, a, y, z, x=0.0):
    a = list(a) + [None] * (4 - len(a)); return C.torso(A3(x, y, z), *[None if v is None else R_(v) for v in a])
def balance(C, a, z, m=-0.045, w=0.5, x=0.0):
    """Becken so weit hinten, dass der Schwerpunkt (Hüfte/Schulter) über dem Mittelfuß bleibt."""
    P = tors(C, a, 0, z, x); sh, M = C.shoulders(P); y = m - ((1 - w) * M['thighL'][1, 3] + w * mids(sh)[1]); return tors(C, a, y, z, x)
def squat(C, s, zb, a0=(1, 1, 2, 0), a1=(30, 32, 34, 12), ax=0.17, yaw=16, q=0.0, z0=0.0, m=-0.045, w=0.5, k=0.99, out=0.12, ztop=None):
    """Kniebeuge: Füße stehen fest, Beckenhöhe von gestreckt bis zb, Rumpfneigung a0 → a1; Knie folgen den Zehen."""
    a = [lerp(u, v, s) for u, v in zip(a0, a1)]; yw = R_(yaw); z = C.PEL0[2] + 0.05 + z0
    if ztop is None:
        for _ in range(60):
            P = balance(C, a0, z, m, w); M = C.K.solve(P); an = foot(P, 'L', ax, 0.02, q, yw, z0)
            if np.linalg.norm(M['thighL'][:3, 3] - an) <= LEG * k: break
            z -= 0.005
    else: z = ztop
    P = balance(C, a, lerp(z, zb, s), m, w)
    for S in 'LR': sx = SX[S]; foot(P, S, ax, 0.02, q, yw, z0, pole=A3(sx * math.sin(yw) + sx * out, -math.cos(yw), 0.15))
    return P
def straight(P, S, el, inw=0.10, bend=0.0):
    """Arm gestreckt nach vorn, el = Höhe über der Waagerechten (Grad)."""
    sx = SX[S]; u = nrm(adir(el) - X * sx * inw * COS(el) + X * sx * 0.08 * abs(SIN(el))); P['arm' + S] = {'uarm': u, 'farm': nrm(u - X * sx * 0.03 + UP * bend), 'hdir': u, 'hz': nrm(orth(UP * COS(el) + FW * -SIN(el) + X * sx * 0.25, u)), 'pole': nrm(orth(-UP * 0.6 * COS(el) + BK * abs(SIN(el)) + X * sx * 0.6, u)), 'roll': 0.4}
def side_db(C, P, S, sh, fw=0.0, r=None):
    """Kurzhantel hängt neben dem Körper, Griff in Laufrichtung; größere Hanteln weiter außen."""
    sx = SX[S]; x = 0.185 + (DB['R'] if r is None else r); dx = x - abs(sh[S][0]); L = C.ARM * 0.985 + C.K.GR; g = sh[S] + A3(sx * dx, fw, -math.sqrt(L * L - dx * dx - fw * fw)); return hold(C, P, S, sh, g, (sx * 0.15, 1, -0.1), X * sx, FW, DB_HANDLE_R)
def chestdb(C, P):
    """Eine Kurzhantel senkrecht vor der Brust: beide Hände umfassen den oberen Kopf (Goblet)."""
    sh, M = C.shoulders(P); m = mids(sh); cu, cf = M['chest'][:3, 1], M['chest'][:3, 2]; ax = nrm(cu * 0.75 + UP * 0.25); c = m + cf * (0.160 + DB['R'] * 1.0) - cu * (0.045 + DBH() * 0.62); top = c + ax * (0.078 + DB['L'] * 0.45)
    for S in 'LR': sx = SX[S]; w = top + X * sx * (DB['R'] * 0.90 + 0.022) - ax * 0.05 - cf * 0.01; P['arm' + S] = {'hand': w, 'hdir': nrm(ax * 0.9 + cf * 0.45 - X * sx * 0.12), 'hz': X * sx, 'pole': nrm(-cu + X * sx * 0.30 + cf * 0.15), 'roll': 0.3}
    return c, ax
def handsfront(C, P):
    """Hände vor der Brust verschränkt."""
    sh, M = C.shoulders(P); m = mids(sh); cu, cf = M['chest'][:3, 1], M['chest'][:3, 2]
    for S in 'LR': sx = SX[S]; palm(P, S, m + cf * (0.21 if S == 'R' else 0.185) - cu * 0.09 + X * sx * 0.015, nrm(-X * sx * 0.75 + cu * 0.6), cf, nrm(-cu * 0.8 + X * sx * 0.7))
def wide_box(G, y0, y1, h, x=0.0, w=0.62, z=0.0, pad=True):
    """Stabile Box/Bank: Korpus, Polster oben, blauer Streifen."""
    G.box((x, (y0 + y1) / 2, (h - 0.06) / 2), (w - 0.04, abs(y1 - y0) - 0.03, h - 0.06), None, 'frame', 'bench', 0.008); G.box((x, (y0 + y1) / 2, h - 0.03), (w, abs(y1 - y0), 0.06), None, 'pad' if pad else 'rubber', 'bench', 0.015); G.box((x, min(y0, y1) + 0.013, h * 0.45), (w - 0.10, 0.004, 0.02), None, 'acc', 'none', 0.0, rec=False)
def xbench(G, y0, y1, top, w=1.15):
    """Bank quer hinter der Person (Schultern liegen auf)."""
    yc = (y0 + y1) / 2; G.box((0, yc, top - 0.04), (w, y1 - y0, 0.08), None, 'pad', 'bench', 0.02); G.box((0, yc, top - 0.095), (w * 0.9, 0.12, 0.03), None, 'frame', 'bench', 0.004)
    for sd in (-1, 1):
        G.box((sd * w * 0.38, yc, (top - 0.11) / 2), (0.07, 0.07, top - 0.11), None, 'frame', 'bench', 0.004); G.box((sd * w * 0.38, yc, 0.02), (0.08, 0.42, 0.04), None, 'frame', 'bench', 0.004)
        for e in (-1, 1): G.box((sd * w * 0.38, yc + e * 0.19, 0.021), (0.084, 0.04, 0.042), None, 'acc', 'none', 0.0, rec=False)
NOG = lambda G: None
def reg(i, f, **k): PAT8A[i] = lambda t, C, cal: f(t, C, cal, **k)

# ================================================================================================ Kniebeugen beidbeinig
def p_sq(t, C, cal, kind='air'):
    s = ease(t); gr = []; g = []; on = ['quads', 'glutes']
    if kind == 'air': P = squat(C, s, 0.40, a1=(36, 38, 40, 14), w=0.42); [straight(P, S, lerp(-78, 4, smooth(0, 0.85, s))) for S in 'LR']
    elif kind == 'goblet': P = squat(C, s, 0.37, a1=(24, 26, 27, 8), ax=0.19, yaw=22, w=0.55); c, u = chestdb(C, P); g.append(lambda G: G.dumbbell(c, u))
    elif kind == 'heel':
        P = squat(C, s, 0.38, a1=(15, 16, 17, 4), ax=0.15, yaw=12, q=17, w=0.55); c, u = chestdb(C, P); on = ['quads']; h = 0.0205 + 0.131 * SIN(21.7 + 17) - 0.069 * COS(17) + 0.012
        g += [lambda G: G.dumbbell(c, u), lambda G: (G.box((0, 0.045, h / 2), (0.52, 0.12, h), None, 'rubber', 'none', 0.004, rec=False), G.box((0, -0.018, h * 0.5), (0.52, 0.004, 0.012), None, 'acc', 'none', 0.0, rec=False))]
    elif kind == 'dbfront':
        P = squat(C, s, 0.38, a1=(23, 25, 26, 6), w=0.55); sh, M = C.shoulders(P); cu, cf = M['chest'][:3, 1], M['chest'][:3, 2]
        for S in 'LR': sx = SX[S]; q = sh[S] * A3(0, 1, 1) + X * sx * max(0.205, DBH() + 0.010) + cu * 0.045 + cf * (0.085 + DB['R']); gr.append(hold(C, P, S, sh, q, nrm(cf * 0.8 - cu * 0.75 + X * sx * 0.25), cf, X, DB_HANDLE_R))
        g.append(lambda G: [G.dumbbell(q[1], q[2]) for q in gr])
    elif kind == 'front':
        P = squat(C, s, 0.38, a1=(22, 24, 25, 6), w=0.6); sh, M = C.shoulders(P); cu, cf = M['chest'][:3, 1], M['chest'][:3, 2]; B = mids(sh) + cu * 0.052 + cf * 0.108
        for S in 'LR': sx = SX[S]; q = B + X * sx * 0.315; hd = nrm(cu * 0.75 - cf * 0.75); P['arm' + S] = {'fist': True, 'grip': q, 'hdir': hd, 'hz': nrm(-cf * 0.7 - cu * 0.7), 'pole': nrm(cf + X * sx * 0.12 - cu * 0.15), 'roll': 0.3}; gr.append((S, q, X, BAR_R))
        g.append(lambda G: G.barbell(B))
    return res(P, lambda G: [f(G) for f in g], gr, on)
for i, k in (('air-squat', 'air'), ('goblet-squat', 'goblet'), ('heel-goblet', 'heel'), ('db-front-squat', 'dbfront'), ('front-squat', 'front')): reg(i, p_sq, kind=k)
def backbar(C, P, gx=0.40):
    sh, M = C.shoulders(P); cu, cf = M['chest'][:3, 1], M['chest'][:3, 2]; B = mids(sh) + cu * 0.045 - cf * 0.105; gr = []
    for S in 'LR': sx = SX[S]; gr.append(hold(C, P, S, sh, B + X * sx * gx, nrm(-cu + -cf * 0.35 + X * sx * 0.25), BK, X, BAR_R))
    return B, gr
def p_boxsq(t, C, cal):
    s = ease(t); P = squat(C, s, 0.535, a0=(3, 3, 5, 0), a1=(38, 38, 41, 16), ax=0.23, yaw=22, m=-0.045, w=0.72); B, gr = backbar(C, P); yb = float(squat(C, 1, 0.535, a0=(3, 3, 5, 0), a1=(38, 38, 41, 16), ax=0.23, yaw=22, w=0.72)['pelvis'][0][1])
    return res(P, lambda G: (wide_box(G, yb - 0.13, yb + 0.27, 0.43, w=0.56), G.barbell(B)), gr, ['quads', 'glutes'])
def p_jump(t, C, cal):
    s = ease(t); f = smooth(0.52, 1.0, s) * 0.24; k = min(1, s / 0.55); k = k * k * (3 - 2 * k); a = lambda u, v: lerp(u, v, k); q = 52 * smooth(0.30, 0.62, s)
    P = squat(C, 1 - k, 0.44, a1=(38, 40, 42, 12), w=0.45); H = P['pelvis'][0]
    if s > 0.28:
        dz = 0.131 * (SIN(21.7 + q) - SIN(21.7)); H = H + A3(0, -0.02 * k, dz * 0.97 * k + f); P['pelvis'] = (H, *P['pelvis'][1:])
        for S in 'LR': foot(P, S, 0.17, 0.02, q, R_(16), f, pole=A3(SX[S] * 0.40, -0.95, 0.1))
    for S in 'LR': straight(P, S, lerp(-128, -8, smooth(0.05, 0.9, s)), inw=0.0)
    return res(P, NOG, [], ['quads', 'glutes'])
def p_wall(t, C, cal):
    s = ease(t); d = cal['d']; Y = 0.30; H = A3(0, Y - 0.115 + d[0], lerp(0.70, 0.505, s)); P = C.torso(H, 0.0, 0.0, 0.0, 0.0)
    for S in 'LR': foot(P, S, 0.13, Y - 0.115 - 0.46, 0, 0.08, pole=FW + UP * 0.3); sx = SX[S]; P['arm' + S] = {'uarm': nrm((sx * 0.16, -0.02, -1)), 'farm': nrm((sx * 0.06, -0.10, -1)), 'hdir': nrm((0, -0.08, -1)), 'hz': X * sx, 'pole': BK}
    return res(P, lambda G: (G.box((0, Y + 0.04, 0.80), (0.95, 0.08, 1.60), None, 'plate', 'none', 0.01, rec=False), G.prims.append(('cyl', A3(-0.4, Y, 0.05), A3(0.4, Y, 1.45), 0.01, 'none')), G.box((0, Y - 0.004, 0.04), (0.95, 0.006, 0.08), None, 'frame', 'none', 0.0, rec=False)), [], ['quads'], contacts=[dict(mask='chest', p0=A3(0, Y, 0), n=FW)])
def p_sissy(t, C, cal):
    s = ease(t); ph = lerp(2, 56, s); a = lerp(0, -42, s); q = lerp(14, 48, s); ax = 0.10; PO = A3(0.46, -0.02, 0)
    P0 = {}; an = foot(P0, 'L', ax, 0.0, q, 0.06); kn = an + A3(0, -SIN(ph), COS(ph)) * C.L['shinL']; kn[0] = 0.10; D, _ = ld(R_(a)); hip = kn + D * 0.43; P = tors(C, (a, a, a, a * 0.4), 0, 0); M = C.K.solve(P); P = tors(C, (a, a, a, a * 0.4), hip[1] - M['thighL'][1, 3], hip[2] - M['thighL'][2, 3])
    for S in 'LR': foot(P, S, ax, 0.0, q, 0.06, pole=FW)
    sh, _ = C.shoulders(P); hang(P, 'R', y=0.02); gz = 1.02; gr = [hold(C, P, 'L', sh, A3(PO[0], PO[1], gz), (0.5, 0.5, -1.0), X, UP, 0.018)]
    return res(P, lambda G: (G.cyl(A3(PO[0], PO[1], 0.03), A3(PO[0], PO[1], 1.35), 0.019, 'steel', 'grip', 18), G.cyl(A3(PO[0], PO[1], 1.35), A3(PO[0], PO[1], 1.36), 0.021, 'acc', 'none', 18, rec=False), G.cyl(A3(PO[0], PO[1], 0), A3(PO[0], PO[1], 0.03), 0.16, 'frame', 'base', 32)), gr, ['quads'])
PAT8A.update({'box-squat': p_boxsq, 'jump-squat': p_jump, 'wall-sit': p_wall, 'sissy-squat': p_sissy})

# ================================================================================================ Einbeinige Kniebeugen: Standbein rechts (vorn im Bild)
def single(C, s, zb, a1, x=-0.075, m=-0.045, w=0.5, k=0.985, a0=(2, 2, 3, 0)):
    """Standbein rechts bei x, Körper über dem Fuß; freies Bein setzt der Aufrufer."""
    a = [lerp(u, v, s) for u, v in zip(a0, a1)]; hx = 0.03 + x
    z = C.PEL0[2] + 0.04
    for _ in range(60):
        P = balance(C, a0, z, m, w, hx); M = C.K.solve(P); an = foot(P, 'R', -x, 0.02, 0, 0.10)
        if np.linalg.norm(M['thighR'][:3, 3] - an) <= LEG * k: break
        z -= 0.005
    P = balance(C, a, lerp(z, zb, s), m, w, hx); foot(P, 'R', -x, 0.02, 0, 0.10, pole=A3(-0.16, -1, 0.15)); return P
def freeleg(P, S, th, kn, x=0.03, ft=80):
    """Freies Bein: th = Oberschenkel vor (+) / hinter (−) der Senkrechten, kn = Kniebeugung (Grad)."""
    sx = SX[S]; d = nrm((sx * x, -SIN(th), -COS(th))); e = nrm((sx * x, -SIN(th - kn), -COS(th - kn))); fr = nrm(np.cross(e, X)); fr = fr if fr @ A3(0, -COS(th - kn), SIN(th - kn)) > 0 else -fr; f = nrm(fr * SIN(ft) + e * COS(ft)); P['leg' + S] = {'thigh': d, 'shin': e, 'pole': fr, 'foot': (nrm(fr * SIN(ft - 12) + e * COS(ft - 12)), nrm(orth(-e, nrm(fr * SIN(ft - 12) + e * COS(ft - 12))))), 'toe': (f, nrm(orth(-e, f)))}
def p_pistol(t, C, cal, box=False):
    s = ease(t); zb = 0.53 if box else 0.315; a1 = (30, 32, 34, 8) if box else (36, 42, 46, 12); P = single(C, s, zb, a1, w=0.40 if not box else 0.46); freeleg(P, 'L', lerp(32, 80 if box else 87, s), lerp(4, 6, s), ft=88)
    [straight(P, S, lerp(-62, 2, smooth(0, 0.8, s))) for S in 'LR']; yb = float(single(C, 1, zb, a1, w=0.46)['pelvis'][0][1]) if box else 0
    return res(P, (lambda G: wide_box(G, max(yb - 0.12, 0.155), yb + 0.28, 0.43, w=0.56)) if box else NOG, [], ['quads', 'glutes'], on_side='r')
def p_shrimp(t, C, cal, skater=False):
    s = ease(t); zb = 0.535 if skater else 0.50; P = single(C, s, zb, (38, 40, 42, 14) if skater else (15, 17, 19, 4), w=0.44 if skater else 0.5); M = C.K.solve(P); hip = M['thighL'][:3, 3]
    if skater: th = lerp(-8, -math.degrees(math.acos(min(1, (hip[2] - 0.115) / 0.43))) if s > 0.98 else -8 - 12 * s, s); th = lerp(-6, -13, s); freeleg(P, 'L', th, lerp(60, 84, s), ft=40); [straight(P, S, lerp(-55, 4, smooth(0, 0.8, s))) for S in 'LR']; gr = []
    else:
        freeleg(P, 'L', lerp(-4, -10, s), lerp(146, 150, s), ft=10); M = C.K.solve(P); f = M['footL']; p = f[:3, 3] + f[:3, 1] * 0.150; sh, _ = C.shoulders(P); straight(P, 'R', lerp(-40, 4, smooth(0, 0.8, s)))
        ax = X; hd = foredir(C, sh['L'], p, A3(0.9, 0.5, 0)); hd = nrm(orth(hd, ax)); P['armL'] = {'fist': True, 'grip': p + f[:3, 2] * -0.0, 'hdir': hd, 'hz': nrm(orth(BK, hd)), 'pole': A3(0.9, 0.4, 0.1), 'roll': 0.3}; gr = [('L', p, X, 0.030)]
    kn = M['shinL'][:3, 3]; ky = 0.0
    P1 = single(C, 1, zb, (38, 40, 42, 14) if skater else (15, 17, 19, 4), w=0.44 if skater else 0.5); freeleg(P1, 'L', -13 if skater else -8, 80); k1 = C.K.solve(P1)['shinL'][:3, 3]; h = max(0.02, float(k1[2]) - 0.058)
    return res(P, lambda G: G.box((float(k1[0]), float(k1[1]), h / 2), (0.30, 0.30, h), None, 'pad', 'none', min(0.012, h * 0.3), rec=False), gr, ['quads', 'glutes'], on_side='r')
PAT8A['pistol'] = p_pistol; reg('box-pistol', p_pistol, box=True); PAT8A['shrimp-squat'] = p_shrimp; reg('skater-squat', p_shrimp, skater=True)

# ================================================================================================ Kniend: Reverse Nordic, Nordic (negativ)
def p_rnordic(t, C, cal):
    s = ease(t); th = lerp(0, 46, s); P = kneel(C, -th, -th, -th, -th * 0.55, th=th, w=0.12)
    for S in 'LR': straight(P, S, 2)
    return res(P, lambda G: G.box((0, 0.17, 0.008), (0.62, 0.95, 0.016), None, 'rubber', 'none', 0.004, rec=False), [], ['quads'])
def p_nordic(t, C, cal):
    s = ease(t); th = lerp(2, 68, s); P = kneel(C, th, th, th, lerp(0, 46, s), th=-th, w=0.11); sh, M = C.shoulders(P); m = mids(sh); cu, cf = M['chest'][:3, 1], M['chest'][:3, 2]
    r = smooth(0.35, 0.95, s)
    for S in 'LR':
        sx = SX[S]; a = m + cf * 0.20 - cu * 0.10 + X * sx * 0.12; b = A3(sx * 0.24, m[1] - 0.10, 0.055); g = vlerp(a, b, r); palm(P, S, g, nrm(vlerp(-X * sx * 0.25 + cu * 0.8 + cf * 0.25, FW - UP * 0.12, r)), nrm(vlerp(-cf, UP, r)) if False else nrm(vlerp(BK * 0.8 + UP * 0.3 + X * sx * 0.2, UP, r)), (sx * 0.8, 0.8, -0.35))
    kn = M['shinL'][:3, 3]; ya = float(M['shinL'][1, 3] + C.L['shinL']) - 0.05; z = 0.155
    def gear(G):
        G.box((0, 0.02, 0.008), (0.62, 0.62, 0.016), None, 'rubber', 'none', 0.004, rec=False); G.cyl(A3(-0.30, ya, z), A3(0.30, ya, z), 0.045, 'pad', 'roll', 26); G.cyl(A3(-0.304, ya, z), A3(-0.30, ya, z), 0.046, 'acc', 'none', 26, rec=False)
        for sd in (-1, 1): G.box((sd * 0.33, ya, 0.09), (0.05, 0.05, 0.18), None, 'frame', 'base', 0.004); G.box((sd * 0.33, ya, 0.02), (0.07, 0.34, 0.04), None, 'frame', 'base', 0.004); G.cyl(A3(sd * 0.30, ya, z), A3(sd * 0.33, ya, z), 0.014, 'steel', 'none', 12, rec=False)
    return res(P, gear, [], ['hams'])
PAT8A.update({'reverse-nordic': p_rnordic, 'nordic-neg': p_nordic})

# ================================================================================================ Ausfallschritte (Arbeitsbein rechts, vorn)
def hipat(C, a, hip, x=0.0):
    """Rumpf so setzen, dass die Hüftgelenke (Mitte) bei (y, z) liegen."""
    P = tors(C, a, 0, 0, x); M = C.K.solve(P); h = (M['thighL'][:3, 3] + M['thighR'][:3, 3]) / 2; return tors(C, a, hip[0] - h[1], hip[1] - h[2], x)
def legz(y, ank, k=0.985, dx=0.0): r = LEG * k; return ank[2] + math.sqrt(max(0.01, r * r - (y - ank[1]) ** 2 - dx * dx))   # höchste Hüfte bei gestrecktem Bein
YF, YR = -0.40, 0.58                                                      # vorderer Knöchel, hinterer Fuß (als stünde er flach)
def arms_for(C, P, kind, gr, g):
    sh, _ = C.shoulders(P)
    if kind == 'side':
        for S in 'LR': gr.append(side_db(C, P, S, sh))
        g.append(lambda G: [G.dumbbell(q[1], q[2]) for q in gr])
    elif kind == 'chest': c, u = chestdb(C, P); g.append(lambda G: G.dumbbell(c, u))
    elif kind == 'left': hang(P, 'R', y=-0.03); gr.append(side_db(C, P, 'L', sh)); g.append(lambda G: G.dumbbell(gr[0][1], gr[0][2]))
    elif kind == 'front': handsfront(C, P)
    else: [hang(P, S, y=-0.02) for S in 'LR']
def p_lunge(t, C, cal, mode='split', arm='none'):
    s = ease(t); gr = []; g = []; a = lerp(2, 7, s); A = (a, a, a, a * 0.3); an = A3(0, YF, 0.069); lo = (0.0, 0.505)
    if mode == 'split': hy, u, v = 0.0, 1.0, s; q = lerp(38, 62, s); yf, yr, zf, zr = YF, YR, 0, 0
    else:
        u = smooth(0, 0.66, s); u = u; v = smooth(0.08, 1.0, s); arc = 0.075 * math.sin(math.pi * u) ** 1.0
        if mode == 'back': hy = lerp(YF + 0.005, 0.0, u); yf, zf, zr = YF, 0, arc; yr = lerp(YF, YR, u); q = lerp(0, 40, smooth(0, 0.35, u)) + lerp(0, 22, smooth(0.4, 1, s))
        else: hy = lerp(YR + 0.005, 0.0, u); yf, zf, zr = lerp(YR, YF, u), arc, 0; yr = YR; q = lerp(0, 42, smooth(0.15, 1, u)) + lerp(0, 20, smooth(0.5, 1, s))
    top = 0.069 + LEG * 0.985 if mode != 'split' else legz(0.0, an); z = lerp(top, lo[1], v)
    P = {}; ar = foot(P, 'L', 0.09, yr, q, 0.04, zr); af = foot(P, 'R', 0.10, yf, 0, 0.06, zf); z = min(z, legz(hy, af, 0.985), legz(hy, ar, 0.992))
    P = hipat(C, A, (hy, z)); foot(P, 'L', 0.09, yr, q, 0.04, zr, pole=A3(0.05, -1, -0.35)); foot(P, 'R', 0.10, yf, 0, 0.06, zf, pole=A3(-0.10, -1, 0.15)); arms_for(C, P, arm, gr, g)
    return res(P, lambda G: [f(G) for f in g], gr, ['quads', 'glutes'], on_side='r')
for i, m, k in (('split-squat', 'split', 'none'), ('db-split-squat', 'split', 'side'), ('reverse-lunge', 'back', 'none'), ('db-reverse-lunge', 'back', 'chest'), ('walking-lunge', 'walk', 'side')): reg(i, p_lunge, mode=m, arm=k)
def p_bssbw(t, C, cal):
    s = ease(t); top = 0.42; al = A3(0.10, 0.47, top + 0.055); a = lerp(5, 18, s); P = tors(C, (a, a, a, a * 0.35), lerp(-0.12, -0.015, s), lerp(0.785, 0.475, s)); foot(P, 'R', 0.10, -0.42, 0, 0.05, pole=A3(-0.10, -1.0, 0.15))
    f = nrm((0, 0.97, -0.12)); n = nrm((0, -0.12, -0.97)); P['legL'] = {'ankle': al, 'pole': A3(0.05, -0.8, -0.75), 'foot': (f, n), 'toe': (f, n)}; [hang(P, S, y=-0.02) for S in 'LR']
    return res(P, lambda G: xbench(G, 0.42, 0.74, top, 1.0), [], ['quads', 'glutes'], on_side='r')
PAT8A['bss-bw'] = p_bssbw
def toeup(P, S, x, y, e, yaw=0.0, z0=0.0, pole=None):
    """Fuß steht auf der Ferse, Zehen um e Grad angehoben; (x, y) = Ferse am Boden."""
    sx = SX[S]; t = A3(sx * math.sin(yaw), -math.cos(yaw), 0); ce, se = COS(e), SIN(e); f = t * ce + UP * se; n = UP * ce - t * se; heel = A3(sx * x, y, z0 + 0.012); ank = heel + n * 0.066 + f * 0.030 + UP * 0.012 * abs(se); b = R_(21.7)
    P['leg' + S] = {'ankle': ank, 'pole': t if pole is None else np.asarray(pole, float), 'foot': (nrm(f * math.cos(b) - n * math.sin(b)), nrm(n * math.cos(b) + f * math.sin(b))), 'toe': (f, n)}; return ank
def p_side(t, C, cal, mode='lunge'):
    s = ease(t); gr = []; g = []; on = ['quads', 'glutes']
    if mode == 'lunge':
        u = smooth(0, 0.62, s); v = smooth(0.12, 1, s); xr = 0.42; xl = lerp(-0.22, 0.40, u); z = lerp(0.845, 0.52, v); a = lerp(2, 36, v); hy = lerp(-0.015, 0.20, v); zl = 0.06 * math.sin(math.pi * u); yw = 0.12; e = 0; bal = lerp(-0.32, 0.0, u)
    else: xr = xl = 0.52; z = lerp(0.70, 0.345, s); a = lerp(3, 34, s); hy = lerp(0.0, 0.17, s); zl = 0; yw = 0.45; e = lerp(0, 48, smooth(0.2, 1, s)); v = s; bal = 0.0
    def feet(P):
        aR = toeup(P, 'R', xr, 0.05, e, 0.45, pole=A3(-0.6, -1, 0.2)) if mode != 'lunge' else foot(P, 'R', xr, 0.02, 0, 0.12, pole=A3(-0.1, -1, 0.1)); aL = foot(P, 'L', xl, 0.02, 0, yw, zl, pole=A3(lerp(0.12, 0.55, v), -1, 0.1)); return aR, aL
    A = (a, a, a * 1.02, a * 0.3); x = bal                       # seitlich so weit, dass das rechte Bein gestreckt bleibt
    if v > 0:
        lo, hi = -0.4, 0.6
        for _ in range(30):
            m = (lo + hi) / 2; P = hipat(C, A, (hy, z), m); aR, _a = feet(P); d = np.linalg.norm(C.K.solve(P)['thighR'][:3, 3] - aR)
            if d < LEG * 0.988: lo = m
            else: hi = m
        w = smooth(0.0, 0.5, v) if mode == 'lunge' else smooth(0, 0.35, v); x = lerp(bal, lo, w) if lo > bal else lo
    P = hipat(C, A, (hy, z), x)
    for _ in range(60):                                       # nie höher als beide Beine reichen
        aR, aL = feet(P); M = C.K.solve(P)
        if max(np.linalg.norm(M['thigh' + S][:3, 3] - q) for S, q in (('R', aR), ('L', aL))) <= LEG * 0.992: break
        z -= 0.004; P = hipat(C, A, (hy, z), x); feet(P)
    if mode == 'lunge': c, u_ = chestdb(C, P); g.append(lambda G: G.dumbbell(c, u_))
    else: handsfront(C, P)
    return res(P, lambda G: [f(G) for f in g], gr, on, view='front', on_side='l')
reg('db-lateral-lunge', p_side, mode='lunge'); reg('cossack', p_side, mode='cossack')
def p_step(t, C, cal, arm='none'):
    s = ease(t); h = 0.40; gr = []; g = []; aR = A3(0, -0.13, h + 0.069); y0 = 0.27; hy = lerp(0.12, -0.125, smooth(0, 0.85, s)); a = lerp(24, 2, smooth(0.15, 1, s))
    yl = lerp(y0, -0.13, smooth(0.50, 1, s)); zl = lerp(0, h + 0.055, smooth(0.10, 0.72, s)) - 0.055 * smooth(0.80, 1, s); q = 34 * smooth(0, 0.18, s) * (1 - smooth(0.35, 0.72, s))
    P = {}; aL = foot(P, 'L', 0.10, yl, q, 0.05, zl); zt = 0.069 + LEG * 0.985; z = lerp(legz(0.12, A3(0, y0, 0.069), 0.985), h + zt, s); z = min(z, legz(hy, aR, 0.985))
    if s < 0.12: z = min(z, legz(hy, aL, 0.992))
    P = hipat(C, (a, a, a, a * 0.3), (hy, z)); foot(P, 'L', 0.10, yl, q, 0.05, zl, pole=A3(0.05, -1, 0.1)); foot(P, 'R', 0.10, -0.13, 0, 0.05, h, pole=A3(-0.10, -1, 0.2)); arms_for(C, P, arm, gr, g)
    return res(P, lambda G: (wide_box(G, -0.47, -0.03, h, w=0.56), [f(G) for f in g]), gr, ['quads', 'glutes'], on_side='r')
reg('stepup-bw', p_step); reg('db-stepup', p_step, arm='left')

# ================================================================================================ Hüftbeugen: rumänisch, Good Morning, einbeinig
def hinged(C, a, hy, k, ax=0.13, yaw=0.12, neck=None, x=0.0):
    P = hipat(C, (a, a, a, a - 12 * min(1, a / 40) if neck is None else neck), (hy, legz(hy, A3(0, 0.02, 0.069), k)), x)
    for S in 'LR': foot(P, S, ax, 0.02, 0, yaw, pole=A3(SX[S] * 0.10, -1, 0.1))
    return P
def legfront(C, P, z, S='R'):
    """Vorderkante des Beins (y) auf Höhe z."""
    M = C.K.solve(P); h = M['thigh' + S][:3, 3]; k = M['shin' + S][:3, 3]; an = M['foot' + S][:3, 3]; pts = [(an[2], an[1] - 0.050), (k[2] - 0.12, lerp(k[1], an[1], 0.33) - 0.062), (k[2], k[1] - 0.066), (lerp(k[2], h[2], 0.5), lerp(k[1], h[1], 0.5) - 0.092), (h[2], h[1] - 0.105), (h[2] + 0.15, h[1] - 0.115)]
    return float(np.interp(z, [p[0] for p in pts], [p[1] for p in pts]))
def alongleg(C, P, sh, gx, r):
    """Griffhöhe bei gestrecktem Arm, Gewicht (Radius r) gleitet direkt vor den Beinen."""
    L = C.ARM * 0.985 + C.K.GR; m = mids(sh); dx = abs(gx - abs(sh['L'][0])); z = m[2] - L * 0.97
    for _ in range(25): y = min(legfront(C, P, z), legfront(C, P, z + r * 0.7), legfront(C, P, z - r * 0.7)) - r - 0.004; y = min(y, m[1] + 0.22); z = lerp(z, m[2] - math.sqrt(max(0.05, L * L - dx * dx - (y - m[1]) ** 2)), 0.6)
    return A3(0, y, z)
def p_rdl(t, C, cal, kind='bb'):
    s = ease(t); P = hinged(C, lerp(2, 66 if kind != 'gm' else 70, s), lerp(-0.005, 0.20, s), lerp(0.988, 0.955, smooth(0, 0.7, s))); gr = []
    if kind == 'gm': B, gr = backbar(C, P); return res(P, lambda G: G.barbell(B), gr, ['hams', 'glutes'])
    sh, _ = C.shoulders(P)
    if kind == 'bb': gx, r, ax = 0.285, BAR_R, X
    else: gx, r, ax = max(0.185, DBH() + 0.012), DB['R'], X
    c = alongleg(C, P, sh, gx, r)
    for S in 'LR': gr.append(hold(C, P, S, sh, c + X * SX[S] * gx, (SX[S] * 0.9, 0.5, 0), FW, X, r if kind == 'bb' else DB_HANDLE_R))
    return res(P, (lambda G: G.barbell(c)) if kind == 'bb' else (lambda G: [G.dumbbell(q[1], q[2]) for q in gr]), gr, ['hams', 'glutes'])
reg('bb-rdl', p_rdl); reg('db-rdl', p_rdl, kind='db'); reg('good-morning', p_rdl, kind='gm')
def p_slrdl(t, C, cal, db=False):
    s = ease(t); a = lerp(3, 76, s); hy = lerp(-0.005, 0.16, s); k = lerp(0.988, 0.965, s); P = hipat(C, (a, a, a, a - 14 * s), (hy, legz(hy, A3(0, 0.02, 0.069), k)), -0.03); foot(P, 'R', 0.10, 0.02, 0, 0.06, pole=A3(-0.1, -1, 0.1)); freeleg(P, 'L', lerp(14, -80, s), lerp(50, 7, s), ft=lerp(88, 60, s)); sh, _ = C.shoulders(P); gr = []
    for S in 'LR': sx = SX[S]; o = lerp(0.16, 0.05, s); P['arm' + S] = {'uarm': nrm((sx * o, 0.03, -1)), 'farm': nrm((sx * 0.03, -0.05, -1)), 'hdir': nrm((0, -0.05, -1)), 'hz': X * sx, 'pole': BK}
    if db: gr = [side_db(C, P, 'L', sh, r=lerp(DB['R'], 0.02, smooth(0.35, 1, s)))]
    return res(P, (lambda G: G.dumbbell(gr[0][1], gr[0][2])) if db else NOG, gr, ['hams', 'glutes'], on_side='r')
reg('sl-rdl-bw', p_slrdl); reg('db-sl-rdl', p_slrdl, db=True)

# ================================================================================================ Kreuzheben vom Boden: Hantelbahn senkrecht, Rumpf folgt aus Armlänge
def twohand(C, P, c, u, sh, pole=None):
    """Beide Hände umfassen den oberen Kopf der Hantel; u = Richtung von den Händen zum freien Ende."""
    top = c - u * (DB_HANDLE_L / 2 + 0.004 + DB['L'] * 0.98)
    for S in 'LR': sx = SX[S]; w = top + X * sx * (DB['R'] * 0.88 + 0.024); P['arm' + S] = {'hand': w, 'hdir': nrm(u - X * sx * 0.10), 'hz': X * sx, 'pole': nrm(X * sx + BK * 0.5) if pole is None else pole, 'roll': 0.4}
def p_dl(t, C, cal, kind='conv'):
    s = ease(t); sumo = kind != 'conv'; db = kind == 'db'; L = C.ARM * 0.985 + C.K.GR; ax, yaw = (0.36, R_(38)) if sumo else (0.13, 0.14); gx = 0.16 if kind == 'sumo' else 0.285; f = s ** 1.25
    a = lerp(54 if not sumo else (46 if not db else 44), 1.5, f); by = -0.062 if not sumo else (-0.03 if not db else -0.02); z0 = 0.2255 if not db else DBH() + 0.012; gx = gx if not db else DB['R'] * 0.88 + 0.024; e = DB_HANDLE_L / 2 + 0.004 + DB['L'] * 0.98
    ex_ = DB['R'] + 0.075 if db else 0.0                 # große Hantel bleibt oben vor den Oberschenkeln
    def pose(bz):
        g = A3(0, by - (0.03 * f if not sumo else (0.055 + ex_) * f), bz); hz = g + UP * e if db else g; L_ = C.ARM * 0.985 if db else L; P = tors(C, (a, a, a, a - 14 * (1 - s)), 0, 0); sh, _ = C.shoulders(P); m = mids(sh); oy = lerp(-0.045, 0.055 + ex_, smooth(0.2, 1, s)); dx = abs(gx - abs(sh['L'][0])); tgt = hz + A3(0, oy, math.sqrt(L_ * L_ - dx * dx - oy * oy)); d = tgt - m
        P = tors(C, (a, a, a, a - 14 * (1 - s)), d[1], d[2]); pl = (lambda sx: A3(sx * math.sin(yaw) + sx * 0.05, -math.cos(yaw), 0.1)) if sumo else (lambda sx: A3(sx * 0.12, -1, 0.1)); an = {S: foot(P, S, ax, 0.02, 0, yaw, pole=pl(SX[S])) for S in 'LR'}; M = C.K.solve(P); return P, g, max(np.linalg.norm(M['thigh' + S][:3, 3] - an[S]) for S in 'LR')
    f0, s0, a_ = f, s, a                                      # Endhöhe: Beine gestreckt
    s, f, a = 1.0, 1.0, 1.5; lo, hi = 0.3, 1.1
    for _ in range(24):
        m = (lo + hi) / 2
        if pose(m)[2] < LEG * 0.987: lo = m
        else: hi = m
    s, f, a = s0, f0, a_; z = lerp(z0, lo, s); P, g, d = pose(z)
    for _ in range(50):
        if d <= LEG * 0.988: break
        a += 0.8; P, g, d = pose(z)
    sh, _ = C.shoulders(P); gr = []
    if db: twohand(C, P, g, -UP, sh)
    else: gr = [hold(C, P, S, sh, g + X * SX[S] * gx, (SX[S] * 0.9, 0.5, 0), FW, X, BAR_R) for S in 'LR']
    return res(P, (lambda G: G.dumbbell(g, UP)) if db else (lambda G: G.barbell(g)), gr, {'conv': ['glutes', 'hams', 'lowback'], 'sumo': ['glutes', 'quads'], 'db': ['glutes', 'hams']}[kind])
reg('deadlift', p_dl); reg('sumo-dl', p_dl, kind='sumo'); reg('db-sumo-dl', p_dl, kind='db')
def p_swing(t, C, cal):
    s = ease(t); h = smooth(0.0, 0.62, s); P = hinged(C, lerp(62, 0, h), lerp(0.20, -0.012, h), lerp(0.93, 0.989, h), ax=0.31, yaw=0.45); sh, _ = C.shoulders(P); m = mids(sh); el = lerp(-114, -4, s ** 1.15); d = adir(el); x = DB['R'] * 0.88 + 0.024; dx = abs(x - abs(sh['L'][0])); l = math.sqrt((C.ARM * 0.985) ** 2 - dx * dx); top = m + d * l; c = top + d * (DB_HANDLE_L / 2 + 0.004 + DB['L'] * 0.98); twohand(C, P, c, d, sh, None)
    for S in 'LR': P['arm' + S]['pole'] = nrm(orth(X * SX[S] * 0.9 + nrm(np.cross(X, d)) * (1 if np.cross(X, d)[1] > 0 else -1) * 0.3, d))
    return res(P, lambda G: G.dumbbell(c, d), [], ['glutes', 'hams'])
PAT8A['db-swing'] = p_swing; PAT8A['swing-int'] = p_swing

# ================================================================================================ Brücken und Hip Thrust (Rückenlage, Kopf nach hinten)
def on_hip(C, P, H, D, B, s=0.0):
    """Kurzhantel quer auf der Hüfte, Hände halten die Köpfe von außen fest."""
    c = H + B * (lerp(0.105, 0.092, s) + DB['R']) + D * lerp(0.045 + max(0.0, DB['R'] - 0.05) * 0.95, -0.015, s);          # unten (Hüfte gebeugt) etwas höher am Becken, oben genau auf der Hüfte
    sh, _ = C.shoulders(P)
    for S in 'LR': sx = SX[S]; g = c + X * sx * (0.074 + DB['L'] * 0.45) + nrm(B * 0.8 + D * 0.6) * (DB['R'] * 0.93 + 0.020); palm(P, S, g, nrm(-D * 0.8 + B * 0.5), nrm(B * 0.8 + D * 0.6), X * sx * 0.9 - B * 0.4)
    return c
def floorarms(C, P):
    sh, _ = C.shoulders(P)
    for S in 'LR': sx = SX[S]; palm(P, S, sh[S] * A3(1, 1, 0) + A3(sx * 0.075, -0.585, 0.036), nrm((sx * 0.05, -1, -0.02)), UP, (sx * 0.8, 0.0, 0.5))
def supine(C, a, ys, z=0.0):
    """Rückenlage/Brücke: Schultern bleiben am Boden, Kopf liegt flach, Brustkorb rollt leicht auf (a = Beckenwinkel in Grad, ys = Schulterblatt)."""
    H0 = A3(0, ys + 0.47 * -1, 0.116 + z); P = C.torso(H0, *[R_(v) for v in (-90, -90, -90, -87)]); ref = mids(C.shoulders(P)[0]); f = max(0.0, (-90 - a) / 22)
    P = C.torso(H0, *[R_(v) for v in (a, a + 1.5 * f, a + 6 * f, -87)]); d = ref - mids(C.shoulders(P)[0]); H = H0 + A3(0, d[1], d[2] + 0.004 * f); return C.torso(H, *[R_(v) for v in (a, a + 1.5 * f, a + 6 * f, -87)]), H
def p_bridge(t, C, cal, kind='bw'):
    s = ease(t); Q = A3(0, 0.45, 0.0); K_ = 0.47; BO = 0.108; frog = kind == 'frog'; a = lerp(-90, -111 if frog else -115, s); D, B = ld(R_(a)); P, H = supine(C, a, Q[1]); g = []
    if frog:
        for S in 'LR': sx = SX[S]; f = nrm((0, -0.93, 0.0)); n = X * sx; b = R_(21.7); P['leg' + S] = {'ankle': A3(sx * 0.074, Q[1] - 0.47 - 0.36, 0.066), 'pole': A3(sx * 1.0, -0.25, 0.42), 'foot': (nrm(f * math.cos(b) - n * math.sin(b)), nrm(n * math.cos(b) + f * math.sin(b))), 'toe': (f, n)}
    else:
        for S in 'LR': foot(P, S, 0.13, Q[1] - 0.86, 0, 0.08, pole=nrm(UP + FW * 0.4 + X * SX[S] * 0.10))
    if kind == 'db': c = on_hip(C, P, H, D, B, s); g.append(lambda G: G.dumbbell(c, X))
    elif frog:      # Ellbogen am Boden, Unterarme senkrecht – sonst liegen die Hände auf den Füßen
        for S in 'LR': sx = SX[S]; P['arm' + S] = {'uarm': nrm((sx * 0.42, -1.0, -0.30)), 'farm': nrm((sx * 0.04, -0.10, 1.0)), 'hdir': nrm((0, -0.10, 1.0)), 'hz': X * sx, 'pole': nrm((0, -0.7, -0.7))}
    else: floorarms(C, P)
    return res(P, lambda G: (G.box((0, 0.05, 0.004), (0.72, 1.75, 0.008), None, 'rubber', 'none', 0.002, rec=False), [f(G) for f in g]), [], ['glutes'])
reg('glute-bridge', p_bridge); reg('db-glute-bridge', p_bridge, kind='db'); reg('frog-pump', p_bridge, kind='frog')
def legdir(P, S, d, e, ft=80):
    d, e = nrm(d), nrm(e); fr = nrm(np.cross(e, X)); f = nrm(fr * SIN(ft) + e * COS(ft)); f1 = nrm(fr * SIN(ft - 12) + e * COS(ft - 12)); P['leg' + S] = {'thigh': d, 'shin': e, 'pole': fr, 'foot': (f1, nrm(orth(-e, f1))), 'toe': (f, nrm(orth(-e, f)))}
def p_hthrust(t, C, cal, kind='db'):
    s = ease(t); Q = A3(0, 0.36, 0.41); K_ = 0.44; BO = 0.105; a = R_(lerp(-57, -89, s)); D, B = ld(a); H = Q - D * K_ + B * BO; P = C.torso(H, a, a, a, a + R_(lerp(20, 38, s))); gr = []; g = [lambda G: xbench(G, Q[1] - 0.02, Q[1] + 0.30, Q[2], 0.72 if kind == 'db' else 1.15)]
    for S in 'LR': foot(P, S, 0.14 if kind != 'sl' else 0.09, Q[1] - 0.86, 0, 0.10, pole=nrm(UP + FW * 0.5 + X * SX[S] * 0.12))
    sh, _ = C.shoulders(P)
    if kind == 'sl':
        legdir(P, 'L', B * 0.95 - D * 0.30, -D * 0.95 - B * 0.10)
        for S in 'LR': sx = SX[S]; palm(P, S, H + B * 0.128 + D * 0.16 + X * sx * 0.075, nrm(-X * sx * 0.8 - D * 0.6), B, X * sx - B * 0.12)
    elif kind == 'db': c = on_hip(C, P, H, D, B, s); g.append(lambda G: G.dumbbell(c, X))
    else:
        rc = H + B * 0.180 + D * 0.055; gr = [hold(C, P, S, sh, rc + X * SX[S] * 0.275, X * SX[S] * 0.9 - B * 0.4, B, X, BAR_R) for S in 'LR']; g += [lambda G: G.barbell(rc), lambda G: G.cyl(rc - X * 0.19, rc + X * 0.19, 0.040, 'pad', 'roll', 26)]
    return res(P, lambda G: [f(G) for f in g], gr, ['glutes'], **({'on_side': 'r'} if kind == 'sl' else {}))
reg('db-hip-thrust', p_hthrust); reg('bb-hip-thrust', p_hthrust, kind='bb'); reg('sl-hip-thrust', p_hthrust, kind='sl')
def p_slide(t, C, cal, ring=False):
    s = ease(t); s = 1 - s if ring else s; Q = A3(0, 0.55, 0.0); K_ = 0.47; BO = 0.108; hz = lerp(0.355, 0.235, s) if not ring else lerp(0.40, 0.29, s)
    lo, hi = -140.0, -90.0                                    # Rumpfwinkel aus Hüfthöhe
    for _ in range(30):
        m = (lo + hi) / 2; z = supine(C, m, Q[1])[1][2]
        if z > hz: lo = m
        else: hi = m
    a = (lo + hi) / 2; P, H = supine(C, a, Q[1]); M = C.K.solve(P); hip = M['thighL'][:3, 3]; ez = 0.095 if not ring else 0.375; dist_ = lerp(0.46, LEG * 0.972, s); y = hip[1] - math.sqrt(dist_ ** 2 - (hip[2] - ez) ** 2); w = {}
    for S in 'LR':
        x = 0.10; e = 62; an = toeup(P, S, x, 0, e); P['leg' + S]['ankle'] = A3(SX[S] * x, y, ez); P['leg' + S]['pole'] = nrm(UP + FW * 0.3); w[S] = A3(SX[S] * x, y, ez)
    floorarms(C, P)
    def gear(G):
        G.box((0, 0.55, 0.004), (0.72, 0.95, 0.008), None, 'rubber', 'none', 0.002, rec=False)
        if ring:
            for S in 'LR': g = w[S] - UP * 0.047 + BK * 0.045; ring_t(G, g, X, A3(0, (0.55 - 1.05 - g[1]) * 0.35, 1.0), 0.45)
        else: G.box((0, y + 0.0, 0.007), (0.42, 0.20, 0.014), None, 'acc', 'none', 0.004, rec=False)
    return res(P, gear, [], ['hams'])
def ring_t(G, g, ax, up, vis):
    import patterns7b as P7; P7.ring_at(G, g, ax, up, vis)
reg('sliding-curl', p_slide); reg('ring-leg-curl', p_slide, ring=True)
def p_dblc(t, C, cal):
    s = ease(t); top = 0.45; d = cal['d']; H = A3(0, 0.10 + d[0], top + 0.112 + d[1]); a = R_(90); P = C.torso(H, a, a, a, R_(74)); b = lerp(6, 98, s); th = nrm((0, 1, -0.035)); e = nrm((0, COS(b), SIN(b))); M = C.K.solve(P); k = M['thighL'][:3, 3] + th * 0.43; R = DB['R']; fr = nrm(np.cross(e, X))
    for S in 'LR': sx = SX[S]; legdir(P, S, th + X * sx * -0.02, e + X * sx * -0.02, ft=88); P['leg' + S]['pole'] = nrm(nrm(th - e) - UP * 0.15)
    M = C.K.solve(P); an = (M['footL'][:3, 3] + M['footR'][:3, 3]) / 2
    for S in 'LR': sx = SX[S]; l = P['leg' + S]; q = an + X * sx * 0.066; l['shin'] = nrm(q - M['shin' + S][:3, 3])
    c = an + fr * (R + 0.040) + e * 0.032; sh, _ = C.shoulders(P)
    for S in 'LR': sx = SX[S]; hold(C, P, S, sh, A3(sx * 0.215, sh[S][1] - 0.10, 0.27), (sx * 1, 0.3, 0.2), X * sx, nrm((0, 0.3, -1)), 0.0165)
    return res(P, lambda G: (G.bench(k[1] - 0.045 - 1.30, k[1] - 0.045), G.dumbbell(c, e)), [], ['hams'], contacts=[dict(mask='chest', p0=A3(0, 0, top), n=UP)])
PAT8A['db-leg-curl'] = p_dblc

# ================================================================================================ Waden auf der Stufe
def p_calfst(t, C, cal, kind='bw'):
    s = ease(t); h = 0.13; q = lerp(-20, 40, s); sl = kind == 'sl'; w = 0.09; x0 = -0.05 if sl else 0.0; gr = []; g = []; P = {}; an = foot(P, 'R', w, 0.0, q, 0.05, h); hy = lerp(-0.055, -0.095, s)
    P = hipat(C, (1, 1, 2, 0), (hy, legz(hy, an, 0.992)), x0)
    for S in 'LR': foot(P, S, w, 0.0, q, 0.05, h, pole=FW)
    if sl: freeleg(P, 'L', 6, 62, ft=60)
    sh, _ = C.shoulders(P); PO = A3(0.46, -0.16, 0)
    if kind in ('bw', 'sl'):
        gr.append(hold(C, P, 'L', sh, A3(PO[0], PO[1], 1.15), (0.5, 0.5, -1.0), X, UP, 0.018)); g.append(lambda G: (G.cyl(A3(PO[0], PO[1], 0.03), A3(PO[0], PO[1], 1.45), 0.019, 'steel', 'grip', 18), G.cyl(A3(PO[0], PO[1], 1.45), A3(PO[0], PO[1], 1.46), 0.021, 'acc', 'none', 18, rec=False), G.cyl(A3(PO[0], PO[1], 0), A3(PO[0], PO[1], 0.03), 0.16, 'frame', 'base', 32)))
        if kind == 'bw': hang(P, 'R', y=-0.02)
    if kind != 'bw':
        n0 = len(gr); gr += [side_db(C, P, S, sh) for S in ('R' if sl else 'LR')]; g.append(lambda G: [G.dumbbell(q_[1], q_[2]) for q_ in gr[n0:]])
    return res(P, lambda G: (G.box((0, -0.245, h / 2), (0.62, 0.28, h), None, 'frame', 'none', 0.006, rec=False), G.box((0, -0.245, h - 0.006), (0.625, 0.285, 0.014), None, 'rubber', 'none', 0.004, rec=False), G.box((0, -0.103, h * 0.45), (0.50, 0.004, 0.018), None, 'acc', 'none', 0.0, rec=False), [f(G) for f in g]), gr, ['calves'], **({'on_side': 'r'} if sl else {}))
reg('calf-bw', p_calfst); reg('calf-sl', p_calfst, kind='sl'); reg('db-calf', p_calfst, kind='db')
