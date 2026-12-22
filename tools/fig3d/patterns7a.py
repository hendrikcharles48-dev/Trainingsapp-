# Satzwerk-Figuren 7a: Maschinen und Kabel (Ablauf: ANLEITUNG-AGENT.md)
from patterns6 import *
from patterns import arm_free
PAT7A = {}
R_ = math.radians

# ================================================================================================ Helfer: Haltung
def foot(P, S, x, y, q=0.0, yaw=0.0, z0=0.0, pole=None):
    """Fuß am Boden (Höhe z0): x = seitlich (positiv), y = Knöchel bei flachem Fuß, q = Ferse angehoben (Grad, − = abgesenkt), Ballen bleibt fest."""
    sx = SX[S]; t = A3(sx * math.sin(yaw), -math.cos(yaw), 0); ball = A3(sx * x, y, z0 + 0.0205) + t * 0.1217; a = R_(21.7 + q)
    fd = t * math.cos(a) - UP * math.sin(a); dz = UP * math.cos(R_(q)) + t * math.sin(R_(q)); ank = ball - fd * 0.131
    P['leg' + S] = {'ankle': ank, 'pole': t if pole is None else np.asarray(pole, float), 'foot': (fd, dz), 'toe': (t, UP)}; return ank
def stand(C, a0=0.0, a1=None, a2=None, a3=None, stag=0.0, y=0.0, w=0.15, front='L', q=0.0, k=0.988, yaw=0.10, cy=0.02):
    """Stand: Rumpfwinkel in Grad, stag = Schrittlänge (halb), y = Becken nach hinten, q = Ferse hinten angehoben; Beckenhöhe ergibt sich aus der Beinlänge."""
    a = [None if v is None else R_(v) for v in (a0, a1, a2, a3)]; z = C.PEL0[2]; L = (C.L['thighL'] + C.L['shinL']) * k
    for _ in range(40):
        P = C.torso(A3(0, C.PEL0[1] - 0.005 + y, z), *a); M = C.K.solve(P); ok = True
        for S in 'LR':
            f = S == front; an = foot(P, S, w, cy + (-stag if f else stag), 0.0 if f else q, yaw); ok = ok and np.linalg.norm(M['thigh' + S][:3, 3] - an) <= L
        if ok: break
        z -= 0.006
    return P
KNZ = 0.058
def kneel(C, a0=0.0, a1=None, a2=None, a3=None, th=0.0, half=None, y=0.0, w=0.12):
    """Kniend: th = Oberschenkel nach vorn geneigt (Grad, − = Gesäß Richtung Fersen), half = Seite mit aufgestelltem Fuß."""
    a = [None if v is None else R_(v) for v in (a0, a1, a2, a3)]; t = R_(th); P = C.torso(A3(0, 0, 1.0), *a); M = C.K.solve(P)
    off = M['thighL'][:3, 3] - A3(0, 0, 1.0); lt = C.L['thighL']; kn = A3(0, y - 0.02, KNZ)
    H = kn + A3(0, lt * math.sin(t), lt * math.cos(t)) - A3(0, off[1], off[2]); P = C.torso(H, *a); M = C.K.solve(P)
    for S in 'LR':
        sx = SX[S]; hip = M['thigh' + S][:3, 3]
        if S == half: foot(P, S, 0.14, y - 0.40, pole=FW + UP * 0.3); continue
        k = kn + X * sx * w; P['leg' + S] = {'thigh': nrm(k - hip), 'shin': nrm((sx * 0.02, 1.0, -0.005)), 'pole': FW - UP * 0.2, 'foot': (nrm((0, 0.985, -0.17)), nrm((0, -0.17, -0.985))), 'toe': (nrm((0, 1.0, 0.0)), -UP)}
    return P
def adir(e, az=0.0, sx=1): e = R_(e); az = R_(az); return A3(sx * math.sin(az) * math.cos(e), -math.cos(az) * math.cos(e), math.sin(e))
def alen(C, b): l1, l2 = C.LU, C.LF + C.K.GR; return math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * math.cos(R_(b)))
def bez(a, b, c, s): return nrm(np.asarray(a, float) * (1 - s) ** 2 + 2 * s * (1 - s) * np.asarray(b, float) + s * s * np.asarray(c, float))
def hold(C, P, S, sh, g, pole, back, ax=None, r=0.0165, roll=0.4):
    """Hand fasst Griff bei g: ax = Griffachse (None = ergibt sich aus Unterarm und Handrücken `back`)."""
    hd = foredir(C, sh[S], g, pole)
    if ax is not None: hd = nrm(orth(hd, nrm(ax)))
    hz = orth(back, hd); ax = nrm(np.cross(hd, hz)) if ax is None else nrm(ax); arm(P, S, g, hd, hz, pole, roll); return (S, np.asarray(g, float), ax, r)
def hang(P, S, y=-0.06, out=0.16): sx = SX[S]; P['arm' + S] = {'uarm': nrm((sx * out, 0.04, -1.0)), 'farm': nrm((sx * 0.04, y * 3, -1.0)), 'hdir': nrm((0, y * 3, -1.0)), 'hz': X * sx, 'pole': BK}
def hipkn(C, P, S='L'):
    M = C.K.solve(P); h = M['thigh' + S][:3, 3]; return h, h + M['thigh' + S][:3, 1] * C.L['thigh' + S], M

# ================================================================================================ Helfer: Türme, Griffe
def _cab(G, pul, att, hint, r=0.05, axis=X):
    u = nrm(att - pul); n = nrm(np.cross(axis, u)); n = n if n @ hint > 0 else -n; G.cable(pul + n * r, att)
def ctower(G, ty, pz, atts, lift, sgn=-1, tx=0.0, h=2.12, f=1.0, boom=0.0):
    """Kabelturm vor (sgn −1) oder hinter (+1) der Person, Rolle am Schlitten in Höhe pz; atts = [(x-Versatz der Rolle, Seilende)]. Block hebt sich um lift·f."""
    ys, tz = G.tower(ty, tx, h, stack_side=sgn, lift=max(0.0, lift) * f, up=5, n=12); yp = ty - sgn * (0.12 + boom); w = max(abs(d) for d, _ in atts)
    G.box((tx, ty, pz), (0.25, 0.115, 0.12), None, 'steel', 'none', 0.006, rec=False); G.box((tx, (ty + yp) / 2, pz), (0.05, abs(yp - ty), 0.045), None, 'steel', 'none', 0.004, rec=False)
    if w > 0.02: G.box((tx, ty - sgn * 0.07, pz), (2 * w + 0.05, 0.045, 0.045), None, 'steel', 'none', 0.004, rec=False)
    for d, a in atts:
        c = A3(tx + d, yp, pz); G.pulley(c, 0); _cab(G, c, np.asarray(a, float), A3(0, sgn, 0.4))
        if w > 0.02: G.box((tx + d, (ty - sgn * 0.07 + yp) / 2, pz), (0.03, abs(yp - ty) - 0.07, 0.03), None, 'steel', 'none', 0.0, rec=False)
    G.cable(A3(tx, ty, pz + 0.06), A3(tx, ty, h - 0.05)); G.cable(A3(tx, ys, tz + 0.03), A3(tx, ys, h - 0.05)); G.box((tx, (ty + ys) / 2, h - 0.03), (0.10, abs(ys - ty) + 0.06, 0.06), None, 'frame', 'none', 0.004, rec=False)
def pulY(ty, pz, sgn=-1, boom=0.0, dx=0.0): return A3(dx, ty - sgn * (0.12 + boom), pz)
def stower(G, sd, cx, ty, pz, att, lift, f=1.0, h=2.12):
    """Kabelturm seitlich der Person (sd = +1 links der Person), Rolle an der inneren Säule, Gewichtsblock hinten zwischen den Säulen."""
    ys, tz = G.tower(ty, sd * cx, h, stack_side=1, lift=max(0.0, lift) * f, up=5, n=12); c = pulX(sd, cx, ty, pz)
    G.box((sd * (cx - 0.15), ty, pz), (0.10, 0.12, 0.12), None, 'steel', 'none', 0.006, rec=False); G.box((sd * (cx - 0.21), ty, pz), (0.08, 0.04, 0.04), None, 'steel', 'none', 0.0, rec=False)
    G.pulley(c, 0, 0.05, axis=(0, 1, 0)); _cab(G, c, np.asarray(att, float), A3(sd, 0, 0.4), axis=A3(0, 1, 0))
    G.cable(A3(sd * (cx - 0.105), ty - 0.05, pz + 0.05), A3(sd * (cx - 0.105), ty - 0.05, h - 0.05)); G.cable(A3(sd * cx, ys, tz + 0.03), A3(sd * cx, ys, h - 0.05))
def pulX(sd, cx, ty, pz): return A3(sd * (cx - 0.25), ty, pz)
def dcon(g, to): return np.asarray(g, float) + nrm(np.asarray(to, float) - g) * 0.11
def dgrip(G, g, ax, to):
    c = dcon(g, to); ax = nrm(ax); G.cyl(g - ax * 0.065, g + ax * 0.065, 0.0165, 'rubber', 'grip', 14)
    for e in (-1, 1):
        G.cyl(g + ax * e * 0.065, c, 0.006, 'steel', 'none', 8, rec=False); G.cyl(g + ax * e * 0.062, g + ax * e * 0.072, 0.0215, 'acc', 'none', 14, rec=False)
    G.cyl(c - nrm(to - g) * 0.015, c + nrm(to - g) * 0.02, 0.010, 'steel', 'none', 10, rec=False)
def rjoin(gs, to, Lr=0.24):
    """Knoten des Trizepsseils: beide Stränge bleiben gleich lang (Lr)."""
    m = (gs[0] + gs[1]) / 2; d = gs[1] - gs[0]; w = np.linalg.norm(d) / 2; return m + nrm(orth(to - m, nrm(d))) * math.sqrt(max(0.0016, Lr * Lr - w * w))
def rope(G, j, gr):
    for _, g, ax, r in gr:
        ax = ax if ax @ (j - g) >= 0 else -ax; a = g + ax * 0.05; b = g - ax * 0.075; G.cyl(j, a, 0.012, 'rubber', 'none', 12, rec=False); G.cyl(a, b, 0.0145, 'rubber', 'grip', 12)
        G.cyl(b, b - ax * 0.028, 0.024, 'rubber', 'none', 16, rec=False); G.cyl(b - ax * 0.028, b - ax * 0.032, 0.0245, 'acc', 'none', 16, rec=False)
    G.cyl(j - UP * 0.012, j + UP * 0.012, 0.016, 'steel', 'none', 12, rec=False)
def bar(G, c, L=0.52, to=None, ax=X): G.straight_bar(c, ax, L) if to is None else (G.cyl(c - X * L / 2, c + X * L / 2, 0.0145, 'chrome', 'grip', 14), [G.cyl(c + X * sd * (L / 2 - 0.01), c + X * sd * (L / 2 + 0.004), 0.0205, 'acc', 'none', 16, rec=False) for sd in (-1, 1)], G.cyl(c, c + nrm(to - c) * 0.05, 0.012, 'steel', 'none', 12, rec=False))
def res(P, gear, grips, on, **k): return {**dict(P=P, gear=gear, grips=grips, contacts=[], measure=[], on=on, view='side', az=38), **k}

# ================================================================================================ Kabel, Gruppe 1
def p_hrow(t, C, cal):
    TY = -1.0; PU = pulY(TY, 2.0)
    def pose(s):
        P = kneel(C, 2, lerp(5, -3, s), lerp(7, -7, s), lerp(-6, -4, s)); sh, _ = C.shoulders(P); gr = []; gs = []
        s0 = A3(0, *sh['L'][1:]); a = s0 + adir(40) * alen(C, 6) * 0.985; b = s0 + A3(0, -0.17, 0.05); m = vlerp(a, b, s); w = lerp(0.07, 0.205, smooth(0.1, 1, s))
        for S in 'LR': gs.append(m + X * SX[S] * w)
        for S, g in zip('LR', gs): sx = SX[S]; gr.append(hold(C, P, S, sh, g, vlerp((sx, 0.1, -0.7), (sx * 1.0, 0.45, -0.22), smooth(0, 0.6, s)), X * sx + FW * 0.1))
        return P, gr, rjoin(gs, PU)
    P, gr, j = pose(ease(t)); lift = np.linalg.norm(j - PU) - np.linalg.norm(pose(0)[2] - PU)
    def gear(G): ctower(G, TY, 2.0, [(0, j)], lift); rope(G, j, gr)
    return res(P, gear, gr, ['upperback', 'rdelt'])
def fly1(C, P, S, sh, u, tan, b, r=0.0165, pole=None):
    sx = SX[S]; g = sh[S] + u * alen(C, b); return hold(C, P, S, sh, g, pole, -nrm(tan))
def p_flyhigh(t, C, cal):
    CX = 1.32; PU = pulX(1, CX, -0.05, 2.0)
    U = lambda s: bez((0.78, -0.12, 0.60), (0.62, -0.95, -0.25), (-0.42, -0.62, -0.70), s)
    def pose(s):
        P = stand(C, 1, 2, lerp(1, 5, s), lerp(0, 4, s), stag=0.10, w=0.17, q=12); sh, _ = C.shoulders(P); u = U(s); tan = U(min(1, s + 0.02)) - U(max(0, s - 0.02))
        gr = [fly1(C, P, 'L', sh, u, tan, 24, pole=vlerp((0.3, 1.0, -0.5), (1.0, 0.35, 0.05), smooth(0, 0.8, s)))]; hang(P, 'R'); return P, gr, dcon(gr[0][1], PU)
    P, gr, c = pose(ease(t)); lift = np.linalg.norm(c - PU) - np.linalg.norm(pose(0)[2] - PU)
    def gear(G): stower(G, 1, CX, -0.05, 2.0, c, lift, 0.7); dgrip(G, gr[0][1], gr[0][2], PU)
    return res(P, gear, gr, ['chest'], view='front', on_side='l')
def p_push1(t, C, cal):
    TY = -0.80; PZ = 2.0; PU = pulY(TY, PZ, boom=0.14)
    def pose(s):
        P = stand(C, 3, 5, 7, 5, stag=0.10, q=8); sh, _ = C.shoulders(P); th = R_(lerp(102, 7, s)); u = nrm((-0.12, 0.08, -1.0)); f = nrm((-0.02, -math.sin(th), -math.cos(th)))
        n = A3(0, -math.cos(th), math.sin(th)); a, g = arm_free(C, sh['R'], u, f, -n, pole=BK - UP * 0.2); a['fist'] = True; P['armR'] = a; hang(P, 'L'); return P, [('R', g, X, 0.0165)], dcon(g, PU)
    P, gr, c = pose(ease(t)); lift = np.linalg.norm(c - PU) - np.linalg.norm(pose(0)[2] - PU)
    def gear(G): ctower(G, TY, PZ, [(0, c)], lift, boom=0.14); dgrip(G, gr[0][1], X, PU)
    return res(P, gear, gr, ['triceps'], on_side='r', fixed_uarm=True)
def p_sapd(t, C, cal):
    TY = -1.12; PZ = 2.02; PU = pulY(TY, PZ)
    def pose(s):
        P = stand(C, 20, 20, lerp(18, 21, s), lerp(4, 14, s), stag=0.03, y=0.11, k=0.975); sh, _ = C.shoulders(P); e = lerp(34, -86, s); u = adir(e); B = A3(0, *sh['L'][1:]) + u * alen(C, 14); gr = []
        for S in 'LR': sx = SX[S]; gr.append(hold(C, P, S, sh, B + X * sx * 0.19, A3(sx * 0.9, *(np.cross(X, u) * -0.6)[1:]) if False else A3(sx * 1.0, 0.25, 0.1), np.cross(u, X) * (1 if np.cross(u, X) @ (UP + BK * -0.8) > 0 else -1), X, 0.0145))
        return P, gr, B
    P, gr, B = pose(ease(t)); c = B + nrm(PU - B) * 0.05; b0 = pose(0)[2]; lift = np.linalg.norm(B - PU) - np.linalg.norm(b0 - PU)
    def gear(G): ctower(G, TY, PZ, [(0, c)], lift, f=0.7); bar(G, B, 0.56, PU)
    return res(P, gear, gr, ['lats'])
PAT7A.update({'cable-high-row': p_hrow, 'cable-fly-high': p_flyhigh, 'cable-pushdown-1arm': p_push1, 'straight-arm-pd': p_sapd})

# ================================================================================================ Beinstrecker / Beinbeuger sitzend: Hebel dreht genau um die Knieachse, Turm hinter der Lehne
LST = 0.56
def seatpost(G, y, l, top, py, w=0.36):
    G.box((0, y, top - 0.04), (w, l, 0.08), None, 'pad', 'seat', 0.02); G.box((0, y, top - 0.095), (0.18, l * 0.85, 0.03), None, 'frame', 'seatframe', 0.004); G.box((0, py, (top - 0.11) / 2), (0.09, 0.09, top - 0.11), None, 'frame', 'seatframe', 0.006)
def sidegrips(C, P, y=-0.05, z=LST + 0.09, x=0.27):
    gr = []
    for S in 'LR': sx = SX[S]; g = A3(sx * x, y, z); hd = nrm((0, -0.45, -0.9)); arm(P, S, g, hd, X * sx, A3(sx * 0.5, 0.9, 0.0)); gr.append((S, g, nrm(orth(FW, hd)), 0.016))
    return gr
def draw_sidegrips(G, gr, yb, zb):
    for _, g, ax, r in gr:
        G.cyl(g - ax * 0.065, g + ax * 0.065, r, 'rubber', 'grip', 14); b = g - ax * 0.06; q = A3(np.sign(g[0]) * 0.17, yb, zb); tube(G, b, A3(b[0], b[1], zb), 0.011, 'steel'); tube(G, A3(b[0], b[1], zb), A3(np.sign(g[0]) * 0.10, b[1], zb), 0.011, 'steel')
def _leg(t, C, cal, curl, one=False):
    s = ease(t); d = cal['d']; lean = R_(-14 if not curl else -10); H = A3(0, 0.10 + d[0], LST + 0.105 + d[1]); P = seated(C, H, lean, lean, neck=lean * 0.2); BP = A3(0, 0.205, LST + 0.105); M = C.K.solve(P)
    q0, q1 = (82, -22) if curl else (-12, 82); q = R_(lerp(q0, q1, s)); K_ = {}
    for S in 'LR':
        sx = SX[S]; qq = q if (not one or S == 'R') else R_(-2); hip = M['thigh' + S][:3, 3]; td = nrm((sx * 0.05, -1.0, -0.035)); sd = A3(0, -math.sin(qq), -math.cos(qq)); fn = A3(0, -math.cos(qq), math.sin(qq)); K_[S] = hip + td * C.L['thigh' + S]
        fd = nrm(fn * 0.93 + sd * (0.37 if curl else 0.30)); P['leg' + S] = {'thigh': td, 'shin': sd, 'pole': UP + FW * 0.3 if qq > 0.5 else FW + UP * 0.3, 'foot': (fd, nrm(orth(-sd, fd))), 'toe': (fn, -sd)}
    gr = sidegrips(C, P); pv = A3(0, *K_['R'][1:]); sd = A3(0, -math.sin(q), -math.cos(q)); fn = A3(0, -math.cos(q), math.sin(q)); rc = pv + sd * (0.295 if not curl else 0.315) + fn * (0.092 if not curl else -0.105)
    LX = 0.27; lift = abs(R_(q1 - q0)) * s * 0.30; TY = 0.80
    def gear(G):
        ys, tz = stack_tower(G, TY, 1, lift, 2.05); G.box((0, 0.24, 0.035), (0.09, 1.10, 0.07), None, 'frame', 'base', 0.006)
        G.box((0, -0.28, 0.03), (0.56, 0.08, 0.06), None, 'frame', 'base', 0.006)
        for e in (-1, 1): G.box((e * 0.26, -0.28, 0.03), (0.062, 0.084, 0.064), None, 'acc', 'none', 0.0, rec=False)
        y1 = pv[1] + 0.10; y2 = 0.19; seatpost(G, (y1 + y2) / 2, y2 - y1, LST, 0.10); backrest(G, BP, lean, 0.66); Dn, Bn = ld(lean); b = BP + Dn * 0.40 - Bn * 0.11; tube(G, b, A3(0, TY - 0.03, b[2]), 0.028)
        # feste Achse außen neben dem Knie (abgewandte Seite), Halter zum Sitzrahmen
        ax = pv + X * LX; G.box((LX, (pv[1] + 0.02) / 2 + 0.02, LST - 0.095), (0.04, abs(pv[1]) + 0.04, 0.04), None, 'frame', 'none', 0.004, rec=False); G.box((LX / 2, 0.02, LST - 0.095), (LX, 0.05, 0.04), None, 'frame', 'none', 0.004, rec=False); tube(G, A3(LX, pv[1], LST - 0.095), ax, 0.022)
        G.cyl(ax - X * 0.03, ax + X * 0.04, 0.05, 'acc', 'none', 28, rec=False); G.cyl(ax - X * 0.034, ax + X * 0.02, 0.058, 'steel', 'none', 28, rec=False)
        e = A3(LX, *rc[1:]); k = ax + sd * ((rc - pv) @ sd); tube(G, ax, k, 0.019); tube(G, k, e, 0.017)
        x0 = -0.21; x1 = -0.02 if one else 0.21; G.cyl(A3(x0, *rc[1:]), A3(LX, *rc[1:]), 0.014, 'steel', 'none', 14, rec=False); G.cyl(A3(x0, *rc[1:]), A3(x1, *rc[1:]), 0.046, 'pad', 'roll', 26); G.cyl(A3(x0 - 0.004, *rc[1:]), A3(x0, *rc[1:]), 0.047, 'acc', 'none', 26, rec=False)
        if curl:      # Oberschenkelrolle hält die Beine fest
            h = M['thighR'][:3, 3]; c = pv + A3(0, 0.13, 0.13); G.cyl(A3(-0.22, *c[1:]), A3(0.22, *c[1:]), 0.05, 'pad', 'roll', 26); G.cyl(A3(-0.224, *c[1:]), A3(-0.22, *c[1:]), 0.051, 'acc', 'none', 26, rec=False); tube(G, A3(0.2, *c[1:]), A3(LX, *c[1:]), 0.014, 'steel'); tube(G, A3(LX, *c[1:]), A3(LX, c[1], LST - 0.095), 0.018)
        draw_sidegrips(G, gr, 0.0, LST - 0.095)
    return res(P, gear, gr, ['hams'] if curl else ['quads'], contacts=[dict(mask='back', p0=BP, n=ld(lean)[1]), dict(mask='pelvis', p0=A3(0, 0, LST), n=UP)], **({'on_side': 'r'} if one else {}))
def p_legcurl(t, C, cal): return _leg(t, C, cal, True)
def p_legext(t, C, cal): return _leg(t, C, cal, False)
def p_legext1(t, C, cal): return _leg(t, C, cal, False, True)
PAT7A.update({'leg-curl': p_legcurl, 'seated-leg-curl': p_legcurl, 'leg-ext': p_legext, 'sl-leg-ext': p_legext1})

# ================================================================================================ Wadenmaschine stehend: Ballen auf der Stufe, Schulterpolster an Hebeln, Turm hinten
def p_calf(t, C, cal):
    ZB = 0.13
    def pose(s):
        q = lerp(-20, 36, s); P = {}; an = foot(P, 'L', 0.11, 0.0, q, 0.05, ZB); L = (C.L['thighL'] + C.L['shinL']) * 0.996; P0 = C.torso(A3(0, 0, 1.0), 0.0); off = C.K.solve(P0)['thighL'][:3, 3] - A3(0, 0, 1.0)
        hy = -0.045; H = A3(0, hy, an[2] + math.sqrt(L * L - (hy + off[1] - an[1]) ** 2 - (off[0] - an[0]) ** 2) - off[2]); P = C.torso(H, 0.0, 0.0, 0.0, 0.0)
        for S in 'LR': foot(P, S, 0.11, 0.0, q, 0.05, ZB)
        sh, _ = C.shoulders(P); return P, sh
    P, sh = pose(ease(t)); s0 = pose(0)[1]['L']; s1 = pose(1)[1]['L']; TY = 0.72; L_ = 0.62; off = 0.115; pc = A3(0, sh['L'][1] - 0.005, sh['L'][2] + off); zp = (s0[2] + s1[2]) / 2 + off; pv = A3(0, pc[1] + L_, zp); dv = nrm(pc - pv); gr = []; dn = nrm(np.cross(dv, X)); dn = dn if dn[2] > 0 else -dn; pc = pv + dv * L_
    lift = float(s1[2] - s0[2]) * ease(t)
    for S in 'LR': sx = SX[S]; g = pc + X * sx * 0.21 + dv * 0.17 - dn * 0.15; gr.append(hold(C, P, S, sh, g, A3(sx * 0.6, 0.1, -1.0), BK + UP * 0.3, X, 0.016))
    def gear(G):
        ys, tz = stack_tower(G, TY, 1, lift, 2.05); G.box((0, 0.20, 0.035), (0.09, 1.0, 0.07), None, 'frame', 'base', 0.006)
        yb = -0.1215; G.box((0, yb - 0.05, ZB / 2), (0.52, 0.18, ZB), None, 'frame', 'footrest', 0.006); G.box((0, yb - 0.05, ZB - 0.002), (0.53, 0.185, 0.006), None, 'rubber', 'none', 0.0, rec=False); G.box((0, yb - 0.143, ZB * 0.6), (0.53, 0.006, 0.02), None, 'acc', 'none', 0.0, rec=False)
        R = np.stack([X, -dv, dn], 1); G.cyl(A3(-0.22, *pv[1:]), A3(0.22, *pv[1:]), 0.022, 'steel', 'none', 16, rec=False)
        for sd in (-1, 1):
            G.box((sd * 0.15, (TY + pv[1]) / 2, zp), (0.05, TY - pv[1] + 0.06, 0.06), None, 'frame', 'none', 0.004, rec=False); x = sd * 0.20
            G.cyl(A3(x - 0.028, *pv[1:]), A3(x + 0.028, *pv[1:]), 0.042, 'acc', 'none', 24, rec=False); a = pv + X * x; b = pc + X * x + dn * 0.055 + dv * 0.09; tube(G, a, b, 0.02)
            G.box(pc + X * sd * 0.155, (0.115, 0.20, 0.085), R, 'pad', 'pad', 0.02); g = pc + X * sd * 0.21 + dv * 0.17 - dn * 0.15; k_ = pc + X * sd * 0.155 + dv * 0.11; tube(G, k_, k_ + dv * 0.06, 0.012, "steel"); tube(G, k_ + dv * 0.06, g - X * sd * 0.055, 0.012, "steel"); G.cyl(g - X * 0.06, g + X * 0.06, 0.016, 'rubber', 'grip', 14)
    return res(P, gear, gr, ['calves'])
PAT7A['calf-machine'] = p_calf

# ================================================================================================ Bauchmaschine: Hebel mit Brustrolle und Griffen dreht starr um die Achse neben der Taille
def p_abm(t, C, cal):
    d = cal['d']; H = A3(0, 0.05 + d[0], SEAT + 0.105 + d[1])
    def body(s): P = seated(C, H, R_(-4), R_(lerp(-4, 48, s)), ay=-0.42, neck=R_(lerp(0, 56, s))); P['spine'] = ld(R_(lerp(-4, 20, s))); return P
    def fr(s): sh, M = C.shoulders(body(s)); return M['chest'][1:3, 1:3], (sh['L'][1:] + sh['R'][1:]) / 2, sh
    R0, p0, _ = fr(0); R1, p1, _ = fr(1); RR = R1 @ R0.T; pv2 = np.linalg.solve(np.eye(2) - RR, p1 - RR @ p0); w1 = math.atan2(RR[1, 0], RR[0, 0]); s = ease(t); w = w1 * s
    rot = lambda q, w=w: A3(q[0], *(pv2 + np.array([[math.cos(w), -math.sin(w)], [math.sin(w), math.cos(w)]]) @ (np.asarray(q[1:]) - pv2)))
    P = body(s); sh, M = C.shoulders(P); y0, z0 = p0; gr = []; TY = 0.72; lift = abs(w1) * s * 0.36
    for S in 'LR':
        sx = SX[S]; g = rot(A3(sx * 0.215, y0 - 0.215, z0 + 0.015)); ax = rot(A3(0, y0, z0 + 1)) - rot(A3(0, y0, z0)); fwv = rot(A3(0, y0 - 1, z0)) - rot(A3(0, y0, z0)); gr.append(hold(C, P, S, sh, g, nrm(-ax * 1.0 + X * sx * 0.45), X * sx, nrm(ax + fwv * 0.15), 0.016))
    pv = A3(0, *pv2); roll = rot(A3(0, y0 - 0.196, z0 - 0.115)); up = rot(A3(0, y0 - 0.215, z0 + 0.10)); HX = 0.30; BP = A3(0, 0.145, SEAT + 0.105)
    def gear(G):
        ys, tz = stack_tower(G, TY, 1, lift, 2.05); base(G, -0.44, TY, 0.50); seat(G, 0.03, SEAT, 0.32); backrest(G, BP, R_(-4), 0.34); tube(G, A3(0, 0.26, SEAT + 0.26), A3(0, TY - 0.03, SEAT + 0.26), 0.028)
        for sd in (-1, 1):
            a = pv + X * sd * (HX + 0.02); tube(G, A3(sd * (HX + 0.02), a[1], a[2]), A3(sd * (HX + 0.02), 0.30, a[2]), 0.02); tube(G, A3(sd * (HX + 0.02), 0.30, a[2]), A3(sd * 0.13, TY - 0.02, a[2]), 0.02)
            G.cyl(a - X * 0.03, a + X * 0.03, 0.045, 'acc', 'none', 26, rec=False); h = A3(sd * HX, *roll[1:]); tube(G, a, h, 0.019); u = A3(sd * HX, *up[1:]); tube(G, h, u, 0.016); g = [q for q in gr if q[0] == ('L' if sd > 0 else 'R')][0]; tube(G, u, g[1] + g[2] * 0.075, 0.012, 'steel'); G.cyl(g[1] - g[2] * 0.065, g[1] + g[2] * 0.075, 0.016, 'rubber', 'grip', 14)
        G.cyl(roll - X * HX, roll + X * HX, 0.014, 'steel', 'none', 14, rec=False); G.cyl(roll - X * 0.17, roll + X * 0.17, 0.05, 'pad', 'roll', 26)
        fr_ = A3(0, H[1] - 0.42 - 0.085, 0.17); G.cyl(fr_ - X * 0.27, fr_ + X * 0.27, 0.04, 'pad', 'roll', 24); G.cyl(fr_ - X * 0.274, fr_ - X * 0.27, 0.041, 'acc', 'none', 24, rec=False); tube(G, fr_ - UP * 0.0, A3(0, fr_[1], 0.05), 0.02)
    return res(P, gear, gr, ['abs'], contacts=[dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)])
PAT7A['ab-machine'] = p_abm

# ================================================================================================ Kabel, Gruppe 2: Latziehen kniend, Fliegende, Drücken, hintere Schulter, Rudern
def palm(P, S, g, hd, hz, pole): P['arm' + S] = {'grip': np.asarray(g, float), 'hdir': nrm(hd), 'hz': orth(hz, nrm(hd)), 'pole': np.asarray(pole, float), 'roll': 0.4}      # offene Hand liegt auf
def onthigh(C, P, S, k=0.80, out=0.0, up=0.085):
    h, kn, M = hipkn(C, P, S); sx = SX[S]; d = nrm(kn - h); g = h + (kn - h) * k + orth(UP + BK * 0.02, d) * up + X * sx * out; palm(P, S, g, nrm(d * 0.8 + X * sx * -0.15), orth(UP, d), (sx * 0.8, 0.6, -0.1))
def dist(a, b): return float(np.linalg.norm(np.asarray(a) - np.asarray(b)))
def p_cpull(t, C, cal):
    TY = -0.88; PZ = 2.04; PU = pulY(TY, PZ)
    def pose(s):
        P = kneel(C, lerp(0, -5, s), lerp(-1, -9, s), lerp(0, -14, s), lerp(-10, -6, s)); sh, _ = C.shoulders(P); return P, sh
    s0 = pose(0)[1]; s1 = pose(1)[1]; gx = 0.32; a = reach(C, A3(0, *s0['L'][1:]), adir(63), gx - 0.185, 0.985); b = A3(0, s1['L'][1] - 0.20, s1['L'][2] - 0.045); s = ease(t); P, sh = pose(s); m = (a + b) / 2 + A3(0, -0.05, 0.03); B = a * (1 - s) ** 2 + 2 * s * (1 - s) * m + b * s * s; gr = []
    for S in 'LR': sx = SX[S]; gr.append(hold(C, P, S, sh, B + X * sx * gx, vlerp((sx * 0.8, -0.35, -0.5), (sx * 0.55, 0.30, -1.0), smooth(0, 0.7, s)), BK, X, 0.0145))
    lift = dist(B, PU) - dist(a, PU)
    def gear(G): ctower(G, TY, PZ, [(0, B + nrm(PU - B) * 0.05)], lift); lat_bar(G, B)
    return res(P, gear, gr, ['lats'])
def p_cpull1(t, C, cal):
    TY = -1.12; PZ = 2.04; PU = pulY(TY, PZ, dx=-0.0)
    def pose(s):
        P = kneel(C, 0, lerp(1, -3, s), lerp(4, -5, s), lerp(-6, -3, s), half='L'); sh, _ = C.shoulders(P); q = sh['R']; a = s0R + adir(48, 6, 1) * alen(C, 6) * 0.99; b = s1R + A3(-0.045, -0.215, -0.15); m = (a + b) / 2 + A3(-0.02, -0.02, -0.03)
        g = a * (1 - s) ** 2 + 2 * s * (1 - s) * m + b * s * s; back = vlerp((0, 0.3, 1), (-1, 0, 0.1), smooth(0, 0.8, s)); gr = [hold(C, P, 'R', sh, g, vlerp((-0.6, 0.1, -0.8), (-0.35, 0.8, -0.8), smooth(0, 0.7, s)), back)]; onthigh(C, P, 'L', 0.82); return P, gr, dcon(g, PU)
    s0R = C.shoulders(kneel(C, 0, 1, 4, -6, half='L'))[0]['R']; s1R = C.shoulders(kneel(C, 0, -3, -5, -3, half='L'))[0]['R']
    P, gr, c = pose(ease(t)); lift = dist(c, PU) - dist(pose(0)[2], PU)
    def gear(G): ctower(G, TY, PZ, [(0, c)], lift); dgrip(G, gr[0][1], gr[0][2], PU)
    return res(P, gear, gr, ['lats'], on_side='r')
MX = A3(-1, 1, 1)
def _fly2(t, C, U, pz, bend, on, ty=0.10, lean=(3, 6), press=None, f=1.0):
    CX = 1.34
    def pose(s):
        a = lerp(lean[0], lean[1], s); P = stand(C, a * 0.6, a, a, a * 0.4, stag=0.12, w=0.14, q=14); sh, _ = C.shoulders(P); gr = []
        for S in 'LR':
            sx = SX[S]; mm = A3(sx, 1, 1)
            if press: g = sh[S] + vlerp(*press, s) * mm; gr.append(hold(C, P, S, sh, g, A3(sx * 0.9, 0.55, -0.45), UP + BK * 0.2, X))
            else: u = U(s) * mm; tan = (U(min(1, s + 0.02)) - U(max(0, s - 0.02))) * mm; gr.append(fly1(C, P, S, sh, u, tan, bend, pole=vlerp((sx * 0.35, 1.0, -0.35), (sx * 1.0, 0.35, -0.15), smooth(0, 0.8, s))))
        return P, gr
    P, gr = pose(ease(t)); g0 = pose(0)[1]
    def gear(G):
        for (S, g, ax, r), (_, h, *_r) in zip(gr, g0): sd = SX[S]; PU = pulX(sd, CX, ty, pz); stower(G, sd, CX, ty, pz, dcon(g, PU), dist(g, PU) - dist(h, PU), f); dgrip(G, g, ax, PU)
    return res(P, gear, gr, on, view='front')
def p_cfly(t, C, cal): return _fly2(t, C, lambda s: bez((0.93, -0.12, 0.10), (0.75, -1.0, -0.15), (-0.30, -0.86, -0.36), s), 1.95, 28, ['chest'], f=0.8)
def p_cflylow(t, C, cal): return _fly2(t, C, lambda s: bez((0.72, -0.14, -0.66), (0.70, -1.0, -0.35), (-0.30, -0.92, 0.20), s), 0.30, 24, ['chest'], f=0.8)
def p_cpress(t, C, cal): return _fly2(t, C, None, 1.32, 0, ['chest', 'triceps'], ty=0.30, lean=(4, 6), press=(A3(0.15, -0.09, -0.09), A3(-0.125, -0.535, -0.06)))
PAT7A.update({'cable-pulldown': p_cpull, 'cable-1arm-pulldown': p_cpull1, 'cable-fly': p_cfly, 'cable-fly-low': p_cflylow, 'cable-press': p_cpress})
def _one_front(t, C, U, pz, bend, on, back, sd=-1, f=0.8, pole=None):
    CX = 1.32; PU = pulX(sd, CX, -0.10, pz)
    def pose(s):
        P = stand(C, 1, 1, 1, 0, w=0.17); sh, _ = C.shoulders(P); u = U(s); tan = U(min(1, s + 0.02)) - U(max(0, s - 0.02)); g = sh['L'] + u * alen(C, bend); gr = [hold(C, P, 'L', sh, g, pole(s), back(tan, s))]; hang(P, 'R'); return P, gr, dcon(g, PU)
    P, gr, c = pose(ease(t)); lift = dist(c, PU) - dist(pose(0)[2], PU)
    def gear(G): stower(G, sd, CX, -0.10, pz, c, lift, f); dgrip(G, gr[0][1], gr[0][2], PU)
    return res(P, gear, gr, on, view='front', on_side='l')
def p_yraise(t, C, cal): return _one_front(t, C, lambda s: bez((-0.45, -0.52, -0.74), (0.55, -1.0, -0.15), (0.60, -0.32, 0.74), s), 0.30, 12, ['sdelt', 'rdelt'], lambda tan, s: A3(1, -0.25, 0.15), pole=lambda s: vlerp((0.9, 0.4, 0.2), (0.6, 0.8, -0.5), s))
def p_crevfly(t, C, cal): return _one_front(t, C, lambda s: bez((-0.60, -0.74, 0.02), (0.40, -1.1, 0.0), (0.98, -0.02, -0.04), s), 1.55, 12, ['rdelt'], lambda tan, s: tan, pole=lambda s: vlerp((0.9, 0.2, -0.3), (0.1, 1.0, -0.4), s))
def p_facepull(t, C, cal):
    TY = -1.14; PZ = 1.70; PU = pulY(TY, PZ)
    def pose(s):
        P = stand(C, lerp(1, -2, s), lerp(2, -4, s), lerp(4, -5, s), 0, stag=0.13, q=10); sh, _ = C.shoulders(P); a = A3(0.075, *(sh['L'] + adir(9) * alen(C, 6) * 0.985)[1:]); b = sh['L'] + A3(0.085, -0.105, 0.165); gr = []
        for S in 'LR': sx = SX[S]; gr.append(hold(C, P, S, sh, vlerp(a, b, s) * A3(sx, 1, 1), vlerp((sx * 1, 0.1, -0.5), (sx * 1.0, 0.25, -0.35), smooth(0, 0.5, s)), X * sx))
        return P, gr, rjoin([q[1] for q in gr], PU, 0.31)
    P, gr, j = pose(ease(t)); lift = dist(j, PU) - dist(pose(0)[2], PU)
    def gear(G): ctower(G, TY, PZ, [(0, j)], lift); rope(G, j, gr)
    return res(P, gear, gr, ['rdelt', 'upperback'])
PAT7A.update({'cable-y-raise': p_yraise, 'cable-reverse-fly': p_crevfly, 'face-pull': p_facepull})
def _row(t, C, cal, wide):
    s = ease(t); d = cal['d']; ST = 0.42; H = A3(0, 0.22 + d[0], ST + 0.105 + d[1])
    def tor(k): return C.torso(H, R_(lerp(8, -4, k)), R_(lerp(11, -4, k)), R_(lerp(14, -6, k)), R_(lerp(5, -2, k)))
    th = R_(68); rot = lambda v: A3(v[0], v[1] * math.cos(th) + v[2] * math.sin(th), -v[1] * math.sin(th) + v[2] * math.cos(th)); dor = rot(UP); ank = A3(0, -0.52, 0.42); TY = -1.02; PZ = 0.98 if wide else 0.80; PU = A3(0, TY + 0.12, PZ)
    def pose(s):
        P = tor(s)
        for S in 'LR': sx = SX[S]; P['leg' + S] = {'ankle': ank + X * sx * 0.13, 'pole': A3(sx * 0.12, -0.3, 1.0), 'foot': (rot(FOOT[0]), dor), 'toe': (rot(FW), dor)}
        sh, _ = C.shoulders(P); gr = []
        if wide:
            gx = 0.35; a = reach(C, A3(0, *S0['L'][1:]), (0, -1.0, -0.12), gx - 0.185, 0.985); b = A3(0, S1['L'][1] - 0.195, S1['L'][2] - 0.13); B = vlerp(a, b, s)
            for S in 'LR': sx = SX[S]; gr.append(hold(C, P, S, sh, B + X * sx * gx, vlerp((sx * 0.9, 0.1, -0.4), (sx * 0.8, 0.8, -0.18), s), UP, X, 0.0145))
            return P, gr, B
        a = S0['R'] + nrm((0.10, -1.0, -0.36)) * alen(C, 6) * 0.99; b = A3(-0.215, H[1] - 0.10, H[2] + 0.20); g = vlerp(a, b, s); gr.append(hold(C, P, 'R', sh, g, vlerp((-0.5, 0.2, -1.0), (-0.25, 0.9, -0.5), s), -X)); onthigh(C, P, 'L', 0.62); return P, gr, g
    S0 = C.shoulders(tor(0))[0]; S1 = C.shoulders(tor(1))[0]; P, gr, B = pose(s); lift = dist(B, PU) - dist(pose(0)[2], PU)
    def gear(G):
        ctower(G, TY, PZ, [(0, B + nrm(PU - B) * 0.05 if wide else dcon(B, PU))], lift); G.box((0, (TY + 0.52) / 2, 0.035), (0.09, 0.52 - TY, 0.07), None, 'frame', 'base', 0.006); G.box((0, 0.50, 0.03), (0.5, 0.08, 0.06), None, 'frame', 'base', 0.006)
        for e in (-1, 1): G.box((e * 0.22, 0.50, 0.03), (0.062, 0.084, 0.064), None, 'acc', 'none', 0.0, rec=False)
        G.box((0, 0.24, ST - 0.04), (0.34, 0.62, 0.08), None, 'pad', 'seat', 0.02); G.box((0, 0.14, ST - 0.105), (0.10, 0.80, 0.05), None, 'frame', 'seatframe', 0.004)
        for y in (0.42, -0.18): G.box((0, y, (ST - 0.13) / 2), (0.09, 0.08, ST - 0.13), None, 'frame', 'seatframe', 0.006)
        R = np.stack([X, rot(FW), dor], 1); c = ank + rot(FW) * 0.07 - dor * 0.089
        for sd in (-1, 1): G.box(c + X * sd * 0.13, (0.17, 0.32, 0.035), R, 'steel', 'footrest', 0.006)
        G.box(c - dor * 0.04, (0.46, 0.06, 0.04), R, 'frame', 'none', 0.004, rec=False); tube(G, c - dor * 0.04, A3(0, c[1] - 0.10, 0.05), 0.03)
        if wide: bar(G, B, 0.92, PU)
        else: dgrip(G, B, gr[0][2], PU)
    return res(P, gear, gr, ['upperback', 'rdelt'] if wide else ['lats', 'upperback'], contacts=[dict(mask='pelvis', p0=A3(0, 0, ST), n=UP)], **({} if wide else {'on_side': 'r'}))
def p_row1(t, C, cal): return _row(t, C, cal, False)
def p_rowwide(t, C, cal): return _row(t, C, cal, True)
PAT7A.update({'cable-row-1arm': p_row1, 'wide-cable-row': p_rowwide})
