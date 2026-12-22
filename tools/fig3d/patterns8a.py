# Satzwerk-Figuren 8a: Beine (Kniebeugen, Ausfallschritte, Hüftbeugen, Brücken, Waden). Regeln: ANLEITUNG-AGENT.md
# Hantelgröße kommt immer aus gear.DB (je Übung und DBLVL), Langhantel aus BBLVL.
from patterns7a import *
PAT8A = {}
SIN = lambda d: math.sin(R_(d)); COS = lambda d: math.cos(R_(d))
LEG = 0.797
DBH = lambda: DB_HANDLE_L / 2 + 0.004 + DB['L']                 # halbe Hantellänge

# ================================================================================================ Helfer
def mids(sh): return A3(0, *((sh['L'] + sh['R']) / 2)[1:])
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
    sh, M = C.shoulders(P); m = mids(sh); cu, cf = M['chest'][:3, 1], M['chest'][:3, 2]; ax = nrm(cu * 0.75 + UP * 0.25); c = m + cf * (0.115 + DB['R'] * 0.98) - cu * (0.045 + DBH() * 0.62); top = c + ax * (0.078 + DB['L'] * 0.45)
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
        for S in 'LR': sx = SX[S]; q = sh[S] * A3(0, 1, 1) + X * sx * max(0.225, 0.105 + DB['R']) + cu * (0.055 + DB['R']) + cf * 0.135; gr.append(hold(C, P, S, sh, q, nrm(cf * 0.8 - cu * 0.75 + X * sx * 0.25), X * sx, nrm(cf + cu * 0.12), DB_HANDLE_R))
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
    return res(P, lambda G: (G.box((0, Y + 0.04, 0.95), (0.95, 0.08, 1.90), None, 'plate', 'none', 0.01, rec=False), G.prims.append(('cyl', A3(-0.4, Y, 0.05), A3(0.4, Y, 1.75), 0.01, 'none')), G.box((0, Y - 0.004, 0.04), (0.95, 0.006, 0.08), None, 'frame', 'none', 0.0, rec=False)), [], ['quads'], contacts=[dict(mask='chest', p0=A3(0, Y, 0), n=FW)])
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
    return res(P, (lambda G: wide_box(G, yb - 0.12, yb + 0.28, 0.43, w=0.56)) if box else NOG, [], ['quads', 'glutes'], on_side='r')
def p_shrimp(t, C, cal, skater=False):
    s = ease(t); zb = 0.535 if skater else 0.50; P = single(C, s, zb, (38, 40, 42, 14) if skater else (24, 27, 30, 8), w=0.44 if skater else 0.5); M = C.K.solve(P); hip = M['thighL'][:3, 3]
    if skater: th = lerp(-8, -math.degrees(math.acos(min(1, (hip[2] - 0.115) / 0.43))) if s > 0.98 else -8 - 12 * s, s); th = lerp(-6, -13, s); freeleg(P, 'L', th, lerp(60, 84, s), ft=40); [straight(P, S, lerp(-55, 4, smooth(0, 0.8, s))) for S in 'LR']; gr = []
    else:
        freeleg(P, 'L', lerp(4, -8, s), lerp(128, 136, s), ft=22); M = C.K.solve(P); f = M['footL']; p = f[:3, 3] + f[:3, 1] * 0.085; sh, _ = C.shoulders(P); straight(P, 'R', lerp(-40, 4, smooth(0, 0.8, s)))
        ax = X; hd = foredir(C, sh['L'], p, A3(0.9, 0.5, 0)); hd = nrm(orth(hd, ax)); P['armL'] = {'fist': True, 'grip': p + f[:3, 2] * -0.0, 'hdir': hd, 'hz': nrm(orth(BK, hd)), 'pole': A3(0.9, 0.4, 0.1), 'roll': 0.3}; gr = [('L', p, X, 0.030)]
    kn = M['shinL'][:3, 3]; ky = 0.0
    P1 = single(C, 1, zb, (38, 40, 42, 14) if skater else (24, 27, 30, 8), w=0.44 if skater else 0.5); freeleg(P1, 'L', -13 if skater else -8, 80); k1 = C.K.solve(P1)['shinL'][:3, 3]; h = max(0.02, float(k1[2]) - 0.058)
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
