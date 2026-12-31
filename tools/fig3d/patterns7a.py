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
def elb(u, f, pole):
    """Seite der Ellbogenspitze aus Ober- und Unterarmrichtung (stetig, Unterarm verdreht sich nie); fast gestreckt zählt `pole`."""
    return nrm((nrm(u) - nrm(f)) + orth(pole, nrm(u)) * 0.15)
def hang(P, S, y=-0.06, out=0.16): sx = SX[S]; P['arm' + S] = {'uarm': nrm((sx * out, 0.04, -1.0)), 'farm': nrm((sx * 0.04, y * 3, -1.0)), 'hdir': nrm((0, y * 3, -1.0)), 'hz': X * sx, 'pole': BK}
def hipkn(C, P, S='L'):
    M = C.K.solve(P); h = M['thigh' + S][:3, 3]; return h, h + M['thigh' + S][:3, 1] * C.L['thigh' + S], M

# ================================================================================================ Helfer: Türme, Griffe
def _cab(G, pul, att, hint, r=0.05, axis=X):
    u = nrm(att - pul); n = nrm(np.cross(axis, u)); n = n if n @ hint > 0 else -n; G.cable(pul + n * r, att)
def ctower(G, ty, pz, atts, lift, sgn=-1, tx=0.0, h=None, f=1.0, boom=0.0):
    """Kabelturm vor (sgn −1) oder hinter (+1) der Person, Rolle am Schlitten in Höhe pz; atts = [(x-Versatz der Rolle, Seilende)]. Block hebt sich um lift·f."""
    h = h or max(1.66, pz + 0.13)          # Turm nur so hoch wie nötig (Figur bleibt groß im Bild)
    ys, tz = G.tower(ty, tx, h, stack_side=sgn, lift=max(0.0, lift) * f, up=5, n=12); yp = ty - sgn * (0.12 + boom); w = max(abs(d) for d, _ in atts)
    G.box((tx, ty, pz), (0.25, 0.115, 0.12), None, 'steel', 'none', 0.006, rec=False); G.box((tx, (ty + yp) / 2, pz), (0.05, abs(yp - ty), 0.045), None, 'steel', 'none', 0.004, rec=False)
    if w > 0.02: G.box((tx, ty - sgn * 0.07, pz), (2 * w + 0.05, 0.045, 0.045), None, 'steel', 'none', 0.004, rec=False)
    for d, a in atts:
        c = A3(tx + d, yp, pz); G.pulley(c, 0); _cab(G, c, np.asarray(a, float), A3(0, sgn, 0.4))
        if w > 0.02: G.box((tx + d, (ty - sgn * 0.07 + yp) / 2, pz), (0.03, abs(yp - ty) - 0.07, 0.03), None, 'steel', 'none', 0.0, rec=False)
    pz + 0.12 < h - 0.05 and G.cable(A3(tx, ty, pz + 0.06), A3(tx, ty, h - 0.05)); G.cable(A3(tx, ys, tz + 0.03), A3(tx, ys, h - 0.05)); G.box((tx, (ty + ys) / 2, h - 0.03), (0.10, abs(ys - ty) + 0.06, 0.06), None, 'frame', 'none', 0.004, rec=False)
def pulY(ty, pz, sgn=-1, boom=0.0, dx=0.0): return A3(dx, ty - sgn * (0.12 + boom), pz)
def stower(G, sd, cx, ty, pz, att, lift, f=1.0, h=None):
    """Kabelturm seitlich der Person (sd = +1 links der Person), Rolle an der inneren Säule, Gewichtsblock hinten zwischen den Säulen."""
    h = h or max(1.66, pz + 0.13)
    ys, tz = G.tower(ty, sd * cx, h, stack_side=1, lift=max(0.0, lift) * f, up=5, n=12); c = pulX(sd, cx, ty, pz)
    G.box((sd * (cx - 0.15), ty, pz), (0.10, 0.12, 0.12), None, 'steel', 'none', 0.006, rec=False); G.box((sd * (cx - 0.21), ty, pz), (0.08, 0.04, 0.04), None, 'steel', 'none', 0.0, rec=False)
    G.pulley(c, 0, 0.05, axis=(0, 1, 0)); _cab(G, c, np.asarray(att, float), A3(sd, 0, 0.4), axis=A3(0, 1, 0))
    pz + 0.11 < h - 0.05 and G.cable(A3(sd * (cx - 0.105), ty - 0.05, pz + 0.05), A3(sd * (cx - 0.105), ty - 0.05, h - 0.05)); G.cable(A3(sd * cx, ys, tz + 0.03), A3(sd * cx, ys, h - 0.05))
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
        n = A3(0, -math.cos(th), math.sin(th)); a, g = arm_free(C, sh['R'], u, f, -n, pole=elb(u, f, BK)); a['fist'] = True; P['armR'] = a; hang(P, 'L'); return P, [('R', g, X, 0.0165)], dcon(g, PU)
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
def ntower(G, sd, xi, ty, pz, att, lift, h=None):
    """Schmaler Kabelturm für Vorderansichten: Rolle innen bei x = xi, ganze Breite 0,22 m; Bildrand schließt mit dem Turm ab, damit die Person groß bleibt."""
    h = h or max(1.66, pz + 0.13); xc = sd * (xi + 0.115); n, up, p_ = 12, 5, 0.066; room = h - 0.17 - (n - 1) * p_ - 0.13; dz = min(max(0.0, lift), room)
    for e in (-1, 1): G.box((xc + e * 0.089, ty, h / 2), (0.034, 0.06, h), None, 'frame', 'tower', 0.004, rec=False); G.box((xc + e * 0.07, ty - 0.17, 0.03), (0.04, 0.05, 0.05), None, 'acc', 'none', 0.0, rec=False)
    G.box((xc, ty, h - 0.025), (0.212, 0.08, 0.05), None, 'frame', 'tower', 0.004, rec=False); G.box((xc, ty, 0.025), (0.212, 0.40, 0.05), None, 'frame', 'tower', 0.004, rec=False)
    for k in range(n):
        z = 0.17 - 0.06 + k * p_ + (dz if k >= n - up else 0.0); G.box((xc, ty, z), (0.138, 0.11, 0.054), None, 'steel' if k % 5 else 'frame', 'tower', 0.004, rec=False)
        if k == n - up: G.cyl((xc, ty - 0.05, z), (xc, ty - 0.10, z), 0.012, 'acc', 'none', 12, rec=False)
    tz = 0.11 + (n - 1) * p_ + dz + 0.03
    for e in (-1, 1): G.cyl((xc + e * 0.03, ty, 0.11), (xc + e * 0.03, ty, h - 0.05), 0.006, 'chrome', 'none', 8, rec=False)
    G.cable(A3(xc, ty, tz), A3(xc, ty, h - 0.05)); c = A3(sd * xi, ty, pz); G.box((sd * (xi + 0.03), ty, pz), (0.05, 0.075, 0.09), None, 'steel', 'none', 0.004, rec=False)
    G.pulley(c, 0, 0.045, axis=(0, 1, 0)); _cab(G, c, np.asarray(att, float), A3(sd, 0, 0.4), r=0.045, axis=A3(0, 1, 0)); b = sd * ((xi + 0.225) / 1.04 - 0.10); G.prims.append(('cyl', A3(b, ty, 0.5), A3(b, ty, 0.6), 0.002, 'none'))
def _fly2(t, C, U, pz, bend, on, ty=0.10, lean=(3, 6), press=None, xi=0.93):
    def pose(s):
        a = lerp(lean[0], lean[1], s); P = stand(C, a * 0.6, a, a, a * 0.4, stag=0.12, w=0.14, q=14); sh, _ = C.shoulders(P); gr = []
        for S in 'LR':
            sx = SX[S]; mm = A3(sx, 1, 1)
            if press: g = sh[S] + vlerp(*press, s) * mm; gr.append(hold(C, P, S, sh, g, A3(sx * 0.9, 0.55, -0.45), UP + BK * 0.2, X))
            else: u = U(s) * mm; tan = (U(min(1, s + 0.02)) - U(max(0, s - 0.02))) * mm; gr.append(fly1(C, P, S, sh, u, tan, bend, pole=vlerp((sx * 0.35, 1.0, -0.35), (sx * 1.0, 0.35, -0.15), smooth(0, 0.8, s))))
        return P, gr
    P, gr = pose(ease(t)); g0 = pose(0)[1]
    def gear(G):
        for (S, g, ax, r), (_, h, *_r) in zip(gr, g0): sd = SX[S]; PU = A3(sd * xi, ty, pz); ntower(G, sd, xi, ty, pz, dcon(g, PU), (dist(g, PU) - dist(h, PU)) * 0.6); dgrip(G, g, ax, PU)
    return res(P, gear, gr, on, view='front')
def p_cfly(t, C, cal): return _fly2(t, C, lambda s: bez((0.93, -0.12, 0.10), (0.75, -1.0, -0.15), (-0.30, -0.86, -0.36), s), 1.84, 28, ['chest'])
def p_cflylow(t, C, cal): return _fly2(t, C, lambda s: bez((0.72, -0.14, -0.66), (0.70, -1.0, -0.35), (-0.30, -0.92, 0.20), s), 0.30, 24, ['chest'], xi=0.80)
def p_cpress(t, C, cal): return _fly2(t, C, None, 1.32, 0, ['chest', 'triceps'], ty=0.30, xi=0.66, lean=(4, 6), press=(A3(0.15, -0.09, -0.09), A3(-0.125, -0.535, -0.06)))
PAT7A.update({'cable-pulldown': p_cpull, 'cable-1arm-pulldown': p_cpull1, 'cable-fly': p_cfly, 'cable-fly-low': p_cflylow, 'cable-press': p_cpress})
def _one_front(t, C, U, pz, bend, on, back, sd=-1, f=0.68, pole=None, xi=None):
    CX = 1.25; TYF = -0.36; PU = pulX(sd, CX, TYF, pz) if xi is None else A3(sd * xi, TYF, pz)
    def pose(s):
        P = stand(C, 1, 1, 1, 0, w=0.17); sh, _ = C.shoulders(P); u = U(s); tan = U(min(1, s + 0.02)) - U(max(0, s - 0.02)); g = sh['L'] + u * alen(C, bend); gr = [hold(C, P, 'L', sh, g, pole(s), back(tan, s))]; hang(P, 'R'); return P, gr, dcon(g, PU)
    P, gr, c = pose(ease(t)); lift = dist(c, PU) - dist(pose(0)[2], PU)
    def gear(G): stower(G, sd, CX, TYF, pz, c, lift, f) if xi is None else ntower(G, sd, xi, TYF, pz, c, lift * 0.55); dgrip(G, gr[0][1], gr[0][2], PU)
    return res(P, gear, gr, on, view='front', on_side='l')
def p_yraise(t, C, cal): return _one_front(t, C, lambda s: bez((-0.45, -0.52, -0.74), (0.55, -1.0, -0.15), (0.60, -0.32, 0.74), s), 0.30, 12, ['sdelt', 'rdelt'], lambda tan, s: A3(1, -0.25, 0.15), pole=lambda s: vlerp((0.9, 0.4, 0.2), (0.6, 0.8, -0.5), s))
def p_crevfly(t, C, cal): return _one_front(t, C, lambda s: bez((-0.60, -0.74, 0.02), (0.40, -1.1, 0.0), (0.97, -0.20, -0.04), s), 1.55, 12, ['rdelt'], lambda tan, s: tan, pole=lambda s: vlerp((0.9, 0.2, -0.3), (0.1, 1.0, -0.4), s), xi=0.56)
def p_facepull(t, C, cal):
    TY = -1.14; PZ = 1.70; PU = pulY(TY, PZ)
    def pose(s):
        P = stand(C, lerp(1, -2, s), lerp(2, -4, s), lerp(4, -5, s), 0, stag=0.13, q=10); sh, _ = C.shoulders(P); a = A3(0.075, *(sh['L'] + adir(9) * alen(C, 6) * 0.985)[1:]); b = sh['L'] + A3(0.085, -0.105, 0.165); gr = []
        for S in 'LR': sx = SX[S]; gr.append(hold(C, P, S, sh, vlerp(a, b, s) * A3(sx, 1, 1), vlerp((sx * 1, 0.1, -0.5), (sx * 1.0, 0.25, -0.35), smooth(0, 0.5, s)), X * sx))
        return P, gr, rjoin([q[1] for q in gr], PU, 0.31)
    P, gr, j = pose(ease(t)); lift = dist(j, PU) - dist(pose(0)[2], PU)
    def gear(G): ctower(G, TY, PZ, [(0, j)], lift); rope(G, j, gr)
    return res(P, gear, gr, ['rdelt', 'upperback'])
def p_clat(t, C, cal): return _one_front(t, C, lambda s: bez((0.10, -0.24, -0.97), (0.80, -0.32, -0.80), (0.97, -0.20, 0.02), s), 0.30, 14, ['sdelt'], lambda tan, s: tan, pole=lambda s: vlerp((0.5, 0.9, -0.2), (0.1, 0.9, -0.5), s), xi=0.56)
PAT7A.update({'cable-lateral': p_clat, 'cable-y-raise': p_yraise, 'cable-reverse-fly': p_crevfly, 'face-pull': p_facepull})
def _row(t, C, cal, wide, clav=None):
    """clav (Kelso Shrugs am Kabel, patterns7b): Rumpf bleibt stehen, Arme bleiben lang, nur die Schulterblätter bewegen sich."""
    s = ease(t); d = cal['d']; ST = 0.42; H = A3(0, 0.22 + d[0], ST + 0.105 + d[1])
    def tor(k): return C.torso(H, R_(lerp(8, -4, k)), R_(lerp(11, -4, k)), R_(lerp(14, -6, k)), R_(lerp(5, -2, k)))
    th = R_(68); rot = lambda v: A3(v[0], v[1] * math.cos(th) + v[2] * math.sin(th), -v[1] * math.sin(th) + v[2] * math.cos(th)); dor = rot(UP); ank = A3(0, -0.52, 0.42); TY = -1.02; PZ = 0.98 if wide else 0.80; PU = A3(0, TY + 0.12, PZ)
    def pose(s):
        P = tor(0.75 if clav else s)
        for S in 'LR': sx = SX[S]; P['leg' + S] = {'ankle': ank + X * sx * 0.13, 'pole': A3(sx * 0.12, -0.3, 1.0), 'foot': (rot(FOOT[0]), dor), 'toe': (rot(FW), dor)}
        if clav: clav(P, 0.0, 0.0, lerp(0.40, -0.22, s))
        sh, _ = C.shoulders(P); gr = []
        if clav:      # Stange auf fester Höhe; so weit hinten, wie der gestreckte Arm reicht
            gx = 0.35; z = S0['L'][2] - 0.07; r = C.ARM * 0.985 + C.K.GR; B = A3(0, sh['L'][1] - math.sqrt(r * r - (gx - sh['L'][0]) ** 2 - (z - sh['L'][2]) ** 2), z)
            for S in 'LR': sx = SX[S]; cl = P['arm' + S]['clav']; gr.append(hold(C, P, S, sh, B + X * sx * gx, (sx * 0.9, 0.1, -0.4), UP, X, 0.0145)); P['arm' + S]['clav'] = cl
            return P, gr, B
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
def p_rowwide(t, C, cal, clav=None): return _row(t, C, cal, True, clav)
PAT7A.update({'cable-row-1arm': p_row1, 'wide-cable-row': p_rowwide})

# ================================================================================================ Kabel, Gruppe 3: Bizeps und Trizeps
def free(C, P, S, sh, u, f, back, r=0.0165, pole=None):
    """Arm über Richtungen (Oberarm bleibt exakt stehen); Griffachse ergibt sich aus Unterarm × Handrücken."""
    f = nrm(f); hz = orth(back, f); v = elb(u, f, BK - UP * 0.1 if pole is None else pole); a, g = arm_free(C, sh[S], u, f, hz, pole=v); a['fist'] = True; P['arm' + S] = a; return (S, g, nrm(np.cross(f, hz)), r)
def fdir(th, x=0.0): th = R_(th); return nrm((x, -math.sin(th), -math.cos(th)))     # 0 = nach unten, 90 = nach vorn, 180 = nach oben
def psup(th): th = R_(th); return -A3(0, -math.cos(th), math.sin(th))                # Handrücken bei Untergriff
def p_ccurl(t, C, cal):
    TY = -0.78; PZ = 0.20; PU = pulY(TY, PZ)
    def pose(s):
        P = stand(C, 0, 0, -1, 0, w=0.14, k=0.985); sh, _ = C.shoulders(P); th = lerp(10, 138, s); gr = [free(C, P, S, sh, nrm((SX[S] * 0.05, 0.03, -1)), fdir(th), psup(th), 0.0145) for S in 'LR']; return P, gr, (gr[0][1] + gr[1][1]) / 2
    P, gr, B = pose(ease(t)); lift = dist(B, PU) - dist(pose(0)[2], PU)
    def gear(G): ctower(G, TY, PZ, [(0, B + nrm(PU - B) * 0.05)], lift); bar(G, B, 0.62, PU)
    return res(P, gear, gr, ['biceps'], fixed_uarm=True)
def p_ccurlhigh(t, C, cal):
    CX = 1.38; TYF = 0.02; PZ = 1.46; PU = pulX(1, CX, TYF, PZ)
    def pose(s):
        P = stand(C, 0, 0, 0, 0, w=0.17); sh, _ = C.shoulders(P); b = R_(lerp(6, 128, s)); f = A3(math.cos(b), -0.06, math.sin(b)); gr = [free(C, P, 'L', sh, nrm((1, -0.06, 0.02)), f, A3(math.sin(b), 0, -math.cos(b)), pole=-UP)]; hang(P, 'R'); return P, gr, dcon(gr[0][1], PU)
    P, gr, c = pose(ease(t)); lift = dist(c, PU) - dist(pose(0)[2], PU)
    def gear(G): stower(G, 1, CX, TYF, PZ, c, lift); dgrip(G, gr[0][1], gr[0][2], PU)
    return res(P, gear, gr, ['biceps'], on_side='l', fixed_uarm=True)
def p_ccurlrope(t, C, cal):
    TY = 1.0; PZ = 1.15; DX = 0.36
    def pose(s):
        P = stand(C, 5, 6, 7, 3, stag=0.15, q=12); sh, _ = C.shoulders(P); th = lerp(-18, 108, s); gr = [free(C, P, S, sh, nrm((SX[S] * 0.20, math.sin(R_(27)), -math.cos(R_(27)))), fdir(th, SX[S] * 0.10), X * SX[S]) for S in 'LR']; return P, gr
    P, gr = pose(ease(t)); PUs = [pulY(TY, PZ, 1, dx=SX[q[0]] * DX) for q in gr]; g0 = pose(0)[1]; lift = dist(gr[0][1], PUs[0]) - dist(g0[0][1], PUs[0])
    def gear(G): ctower(G, TY, PZ, [(SX[q[0]] * DX, dcon(q[1], p)) for q, p in zip(gr, PUs)], lift, sgn=1); [dgrip(G, q[1], q[2], p) for q, p in zip(gr, PUs)]
    return res(P, gear, gr, ['biceps', 'forearms'], fixed_uarm=True)
def p_bayes(t, C, cal):
    TY = 0.98; PZ = 0.34; TX = -0.24; PU = pulY(TY, PZ, 1, dx=TX)
    def pose(s):
        P = stand(C, 3, 4, 5, 2, stag=0.16, q=14); sh, _ = C.shoulders(P); th = lerp(-18, 112, s); k = smooth(-0.1, 0.95, s); back = nrm(X * -1 * (1 - k) + psup(th) * k) if k < 1 else psup(th); gr = [free(C, P, 'R', sh, nrm((-0.13, math.sin(R_(28)), -math.cos(R_(28)))), fdir(th, -0.04), back)]; hang(P, 'L'); return P, gr, dcon(gr[0][1], PU)
    P, gr, c = pose(ease(t)); lift = dist(c, PU) - dist(pose(0)[2], PU)
    def gear(G): ctower(G, TY, PZ, [(0, c)], lift, sgn=1, tx=TX); dgrip(G, gr[0][1], gr[0][2], PU)
    return res(P, gear, gr, ['biceps'], on_side='r', fixed_uarm=True)
def p_ropepd(t, C, cal):
    TY = -0.80; PZ = 2.0; PU = pulY(TY, PZ, boom=0.14)
    def pose(s):
        P = stand(C, 5, 7, 9, 5, w=0.14, y=0.03, k=0.98); sh, _ = C.shoulders(P); th = lerp(98, 7, s); gr = [free(C, P, S, sh, nrm((SX[S] * 0.12, 0.08, -1)), fdir(th, SX[S] * lerp(-0.42, 0.12, smooth(0.1, 1, s))), X * SX[S]) for S in 'LR']; return P, gr, rjoin([q[1] for q in gr], PU, 0.29)
    P, gr, j = pose(ease(t)); lift = dist(j, PU) - dist(pose(0)[2], PU)
    def gear(G): ctower(G, TY, PZ, [(0, j)], lift, boom=0.14); rope(G, j, gr)
    return res(P, gear, gr, ['triceps'], fixed_uarm=True)
def p_ohext(t, C, cal):
    TY = 1.02; PZ = 1.90; PU = pulY(TY, PZ, 1)
    def pose(s):
        P = stand(C, 24, 26, 27, 24, stag=0.20, q=16, y=0.04); sh, _ = C.shoulders(P); e = 48; u = adir(e); b = R_(e + lerp(122, 8, s)); gr = []
        for S in 'LR': sx = SX[S]; f = A3(sx * lerp(-0.10, 0.02, s), -math.cos(b), math.sin(b)); gr.append(free(C, P, S, sh, nrm(u + X * sx * -0.10), f, X * sx, pole=nrm(orth(FW, u))))
        return P, gr, rjoin([q[1] for q in gr], PU, 0.24)
    P, gr, j = pose(ease(t)); lift = dist(j, PU) - dist(pose(0)[2], PU)
    def gear(G): ctower(G, TY, PZ, [(0, j)], lift, sgn=1); rope(G, j, gr)
    return res(P, gear, gr, ['triceps'], fixed_uarm=True)
def p_ckick(t, C, cal):
    TY = -1.05; PZ = 0.55; TX = -0.20; PU = pulY(TY, PZ, dx=TX)
    def pose(s):
        P = stand(C, 48, 48, 46, 30, stag=0.10, y=0.17, k=0.965, w=0.13); sh, _ = C.shoulders(P); a = R_(lerp(-8, 82, s)); gr = [free(C, P, 'R', sh, nrm((-0.12, 0.97, -0.24)), A3(-0.03, math.sin(a), -math.cos(a)), -X, pole=UP + BK)]; onthigh(C, P, 'L', 0.78); return P, gr, dcon(gr[0][1], PU)
    P, gr, c = pose(ease(t)); lift = dist(c, PU) - dist(pose(0)[2], PU)
    def gear(G): ctower(G, TY, PZ, [(0, c)], lift, tx=TX); dgrip(G, gr[0][1], gr[0][2], PU)
    return res(P, gear, gr, ['triceps'], on_side='r', fixed_uarm=True)
PAT7A.update({'cable-curl': p_ccurl, 'cable-curl-high': p_ccurlhigh, 'cable-curl-rope': p_ccurlrope, 'bayesian-curl': p_bayes, 'rope-pushdown': p_ropepd, 'cable-oh-ext': p_ohext, 'cable-kickback': p_ckick})

# ================================================================================================ Maschinen, Gruppe 4
def armlever(G, pv, tip, r=0.02, cap=True):
    if cap: G.cyl(pv - X * 0.032, pv + X * 0.032, 0.045, 'acc', 'none', 24, rec=False)
    tube(G, pv, tip, r)
def side_tower(G, lift, zb, y=0.42, x=1.02, yb=0.30):
    """Turm links neben der Person, Gewichtsblock vorn (für Vorderansichten), Träger in Höhe zb zur Maschine."""
    G.tower(y, x, 1.66, stack_side=-1, lift=max(0, lift), up=5, n=12); G.box((x / 2 - 0.05, yb, zb), (x - 0.02, 0.06, 0.07), None, 'frame', 'none', 0.004, rec=False)
    if abs(yb - y) > 0.05: G.box((x - 0.12, (y + yb) / 2, zb), (0.06, abs(y - yb) + 0.05, 0.06), None, 'frame', 'none', 0.004, rec=False)
def p_pecdeck(t, C, cal):
    s = ease(t); d = cal['d']; lean = R_(-6); H = A3(0, 0.05 + d[0], SEAT + 0.105 + d[1]); P = seated(C, H, lean, lean, ay=-0.43, neck=-0.02); BP = A3(0, 0.15, SEAT + 0.105); sh, _ = C.shoulders(P); th = R_(lerp(92, 5, s)); L = alen(C, 24); TZ = 1.55; TY = 0.72; gr = []; ends = {}
    for S in 'LR':
        sx = SX[S]; r = nrm((sx * math.sin(th), -math.cos(th), -0.14)); tg = A3(sx * math.cos(th), math.sin(th), 0); g = sh[S] + r * L; hd = foredir(C, sh[S], g, tg - UP * 0.35); ax = nrm(orth(UP, hd)); arm(P, S, g, hd, orth(tg, hd), tg - UP * 0.35); gr.append((S, g, ax, 0.0175)); ends[S] = g
    lift = R_(87) * s * 0.36
    def gear(G):
        ys, tz = stack_tower(G, TY, 1, lift, 2.05); base(G, -0.16, TY, 0.44); seat(G, 0.03, SEAT, 0.30); backrest(G, BP, lean, 0.70); D, Bn = ld(lean); q = BP + D * 0.45 - Bn * 0.11; tube(G, q, A3(0, TY - 0.03, q[2]), 0.028)
        y0 = float(sh['L'][1]); zt = TZ + 0.075; G.box((0, (TY + y0) / 2, zt), (0.10, TY - y0 + 0.10, 0.08), None, 'frame', 'none', 0.006, rec=False); G.box((0, y0, zt), (2 * sh['L'][0] + 0.12, 0.09, 0.07), None, 'frame', 'none', 0.006, rec=False)
        for S in 'LR':
            g = ends[S]; p = A3(sh[S][0], y0, TZ); e = A3(g[0], g[1], TZ); G.cyl(p - UP * 0.03, p + UP * 0.04, 0.05, 'acc', 'none', 24, rec=False); tube(G, p, e, 0.022); tube(G, e + UP * 0.02, g + UP * 0.08, 0.017); G.cyl(g + UP * 0.085, g - UP * 0.075, 0.0175, 'rubber', 'grip', 16)
    return res(P, gear, gr, ['chest'], contacts=[dict(mask='back', p0=BP, n=ld(lean)[1]), dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)])
def p_mlat(t, C, cal):
    s = ease(t); d = cal['d']; lean = R_(-4); H = A3(0, 0.05 + d[0], SEAT + 0.105 + d[1]); P = seated(C, H, lean, lean, ay=-0.43, ax=0.22, neck=0.0); BP = A3(0, 0.15, SEAT + 0.105); sh, _ = C.shoulders(P); ph = R_(lerp(16, 84, s)); gr = []; YL = 0.30; geo = []
    for S in 'LR':
        sx = SX[S]; u = A3(sx * math.sin(ph), 0, -math.cos(ph)); n = A3(sx * math.cos(ph), 0, math.sin(ph)); q = free(C, P, S, sh, u, FW, n, 0.0165, pole=BK); gr.append((S, q[1], u, 0.0165)); geo.append((sh[S], sh[S] + u * C.LU, u, n, q[1]))
    lift = R_(68) * s * 0.36
    def gear(G):
        side_tower(G, lift, float(sh['L'][2]), yb=YL + 0.06); base(G, -0.16, 0.42, 0.44); seat(G, 0.03, SEAT, 0.30); backrest(G, BP, lean, 0.66, w=0.30); tube(G, A3(0, YL + 0.06, 0.05), A3(0, YL + 0.06, sh['L'][2] + 0.03), 0.032)
        for p, e, u, n, g in geo:
            o = A3(p[0], YL, p[2]); G.cyl(o - BK * 0.03, o + BK * 0.05, 0.045, 'acc', 'none', 24, rec=False); k = A3(e[0], YL, e[2]) - u * 0.03 + n * 0.10; k0 = A3(p[0], YL, p[2]); tube(G, k0, A3(e[0], YL, e[2]) - u * 0.03, 0.02); tube(G, A3(e[0], YL, e[2]) - u * 0.03, k, 0.018)
            f = A3(k[0], g[1], k[2]); tube(G, k, f, 0.013, 'steel'); a = A3(k[0], e[1] + 0.07, k[2]); G.cyl(a, a + FW * 0.20, 0.045, 'pad', 'roll', 24); G.cyl(a + FW * 0.20, a + FW * 0.204, 0.046, 'acc', 'none', 24, rec=False)
            tube(G, f, g + u * 0.07, 0.011, 'steel'); G.cyl(g - u * 0.06, g + u * 0.07, 0.0165, 'rubber', 'grip', 14)
    return res(P, gear, gr, ['sdelt'], view='front', contacts=[dict(mask='back', p0=BP, n=ld(lean)[1]), dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)])
def p_preacher(t, C, cal):
    s = ease(t); d = cal['d']; H = A3(0, 0.12 + d[0], SEAT + 0.105 + d[1]); P = seated(C, H, R_(9), R_(11), ay=-0.40, ax=0.23, neck=R_(8)); sh, _ = C.shoulders(P); a = 56; gr = []; th = lerp(a + 12, a + 126, s); TY = -1.10; HX = 0.31
    for S in 'LR': sx = SX[S]; u = nrm((-sx * 0.06, -math.sin(R_(a)), -math.cos(R_(a)))); gr.append(free(C, P, S, sh, u, fdir(th), psup(th), 0.0165, pole=nrm(orth(-UP, u))))
    u = A3(0, -math.sin(R_(a)), -math.cos(R_(a))); n = A3(0, -math.cos(R_(a)), math.sin(R_(a))); m = A3(0, *sh['L'][1:]); pv = m + u * C.LU; B = (gr[0][1] + gr[1][1]) / 2; lift = R_(114) * s * 0.29
    def gear(G):
        ys, tz = stack_tower(G, TY, -1, lift, 2.05); base(G, TY, 0.30, 0.56); seat(G, 0.13, SEAT, 0.32, 0.34)
        R = np.stack([X, u, n], 1); c = m + u * 0.255 - n * 0.088; G.box(c, (0.52, 0.25, 0.07), R, 'pad', 'chestpad', 0.02); G.box(c - n * 0.05, (0.40, 0.20, 0.03), R, 'frame', 'seatframe', 0.004); b = c - n * 0.06 + u * 0.03; tube(G, b, A3(0, b[1] - 0.05, 0.06), 0.035); tube(G, A3(0, b[1] - 0.03, 0.62), A3(0, TY, 0.62), 0.028)
        for sd in (-1, 1):
            p = pv + X * sd * HX; tube(G, c - n * 0.05 + u * 0.04 + X * sd * 0.18, p - X * sd * 0.02, 0.018); armlever(G, p, B + X * sd * HX, 0.018)
        G.cyl(B - X * HX, B + X * HX, 0.0125, 'steel', 'none', 14, rec=False)
        for q in gr: G.cyl(q[1] - X * 0.07, q[1] + X * 0.07, 0.0165, 'rubber', 'grip', 14)
    return res(P, gear, [(q[0], q[1], X, q[3]) for q in gr], ['biceps'], contacts=[dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)], fixed_uarm=True)
def _dipseat(C, cal, lean=-6):
    d = cal['d']; lean = R_(lean); H = A3(0, 0.05 + d[0], SEAT + 0.105 + d[1]); P = seated(C, H, lean, lean, ay=-0.43, ax=0.17, neck=-0.02); BP = A3(0, 0.15, SEAT + 0.105); return P, BP, lean, [dict(mask='back', p0=BP, n=ld(lean)[1]), dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)]
def seatframe(G, BP, lean, TY, L=0.66):
    base(G, -0.16, TY, 0.44); seat(G, 0.03, SEAT, 0.30, 0.32); backrest(G, BP, lean, L, w=0.32); D, Bn = ld(lean); q = BP + D * 0.42 - Bn * 0.11; tube(G, q, A3(0, TY - 0.03, q[2]), 0.028)
def p_mtri(t, C, cal):
    s = ease(t); P, BP, lean, con = _dipseat(C, cal); sh, _ = C.shoulders(P); th = lerp(132, 26, s); gr = []; TY = 0.72; HX = 0.40
    for S in 'LR': sx = SX[S]; q = free(C, P, S, sh, nrm((sx * 0.22, -0.33, -0.95)), fdir(th, sx * 0.02), -psup(th), 0.0165); gr.append((S, q[1], X, 0.0165))
    M = C.K.solve(P); e = C.K.world(M, 'uarmL'); pv = A3(0, *e[1:]); lift = R_(106) * s * 0.29
    def gear(G):
        ys, tz = stack_tower(G, TY, 1, lift, 2.05); seatframe(G, BP, lean, TY)
        for q in gr:
            sd = SX[q[0]]; p = pv + X * sd * HX; g = q[1]; tube(G, A3(sd * 0.15, 0.27, p[2]), A3(sd * HX, 0.27, p[2]), 0.02); tube(G, A3(sd * HX, 0.27, p[2]), p, 0.02); armlever(G, p, A3(sd * HX, *g[1:]), 0.018); G.cyl(A3(sd * HX, *g[1:]), g - X * sd * 0.07, 0.0165, 'rubber', 'grip', 14)
        G.box((0, 0.27, pv[2]), (0.34, 0.05, 0.05), None, 'frame', 'none', 0.004, rec=False)
    return res(P, gear, gr, ['triceps'], contacts=con, fixed_uarm=True)
def p_mdip(t, C, cal):
    s = ease(t); P, BP, lean, con = _dipseat(C, cal, -8); sh, _ = C.shoulders(P); gx = 0.285; g0 = sh['L'] + A3(0, -0.10, -0.345); g1 = sh['L'] + A3(0, -0.10, -0.545); arc = Arc(g0, g1, BK, 0.56); B = arc.at(s); gr = []; TY = 0.80; HX = 0.35
    for S in 'LR': sx = SX[S]; gr.append(hold(C, P, S, sh, B + X * sx * gx, (sx * 0.30, 1.0, 0.0), X * sx, None, 0.0175))
    lift = arc.path(s)
    def gear(G):
        ys, tz = stack_tower(G, TY, 1, lift, 2.05); seatframe(G, BP, lean, TY); pv = arc.piv; tube(G, pv - X * (HX + 0.02), pv + X * (HX + 0.02), 0.024, 'steel'); G.box((0, (TY + pv[1]) / 2, pv[2]), (0.09, abs(TY - pv[1]) + 0.05, 0.08), None, 'frame', 'none', 0.004, rec=False)
        for q in gr:
            sd = SX[q[0]]; g = q[1]; b = g + q[2] * (0.08 if q[2][1] > 0 else -0.08); k = A3(sd * HX, *b[1:]); armlever(G, pv + X * sd * HX, k, 0.02); tube(G, k, b, 0.014, 'steel'); G.cyl(b, 2 * g - b, 0.0175, 'rubber', 'grip', 14)
    return res(P, gear, gr, ['triceps', 'chest'], contacts=con)
PAT7A.update({'pec-deck': p_pecdeck, 'machine-lateral': p_mlat, 'preacher-machine': p_preacher, 'machine-triceps': p_mtri, 'machine-dip': p_mdip})

# ================================================================================================ Maschinen, Gruppe 5: Beine
def _press2(t, C, cal, calf):
    """Beinpresse sitzend, beidbeinig: Platte gleitet waagerecht auf der Mittelschiene, Block im Turm. calf = nur die Fußballen drücken (Knie bleiben fast gestreckt)."""
    s = ease(t); d = cal['d']; lean = R_(-26); H = A3(0, 0.10 + d[0], SEAT + 0.105 + d[1]); P = seated(C, H, lean, lean, neck=R_(-10)); BP = A3(0, 0.20, SEAT + 0.105); M = C.K.solve(P); hip = M['thighR'][:3, 3]; l1, l2 = C.L['thighR'], C.L['shinR']
    leg = lambda deg: math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * math.cos(R_(deg))); f = nrm((0, -0.12, 1.0)); n = nrm((0, 1.0, 0.12)); ax = 0.13; dx = ax - abs(hip[0])
    if calf:
        zb = 0.72
        def fr(q):
            a = R_(21.7 + q); fd = f * math.cos(a) - n * math.sin(a); z = zb - 0.131 * fd[2]; y = hip[1] - math.sqrt(leg(9) ** 2 - dx * dx - (z - hip[2]) ** 2); an = A3(0, y, z); return an, fd, n * math.cos(R_(q)) + f * math.sin(R_(q)), an + fd * 0.131
        an, fd, dz, ball = fr(lerp(-22, 34, s)); b0 = fr(-22)[3]; b1 = fr(34)[3]; pc = ball - n * 0.0405 + f * 0.13; mv = float(b0[1] - ball[1]); ye = b1[1]
    else:
        z = 0.70; yy = lambda deg: hip[1] - math.sqrt(leg(deg) ** 2 - dx * dx - (z - hip[2]) ** 2); y0, y1 = yy(106), yy(14); y = lerp(y0, y1, s); an = A3(0, y, z); fd = f * 0.93 - n * 0.37; dz = n; pc = an + f * 0.05 - n * 0.091; mv = y0 - y; ye = y1 - 0.09
    for S in 'LR': sx = SX[S]; P['leg' + S] = {'ankle': an + X * sx * ax, 'pole': A3(sx * 0.14, -0.3, 1.0), 'foot': (fd, dz), 'toe': (f, n)}
    gr = sidegrips(C, P, -0.04, SEAT + 0.10); TY = ye - 0.30
    def gear(G):
        ys, tz = stack_tower(G, TY, -1, mv, 2.05); base(G, TY, 0.62, 0.50); seat(G, 0.06, SEAT, 0.32, 0.36); backrest(G, BP, lean, 0.74); Dn, Bn = ld(lean); q = BP + Dn * 0.42 - Bn * 0.11; tube(G, q, A3(0, 0.60, 0.06), 0.028)
        R = np.stack([X, f, n], 1); G.box(pc, (0.50, 0.36, 0.04), R, 'steel', 'plate', 0.006)
        rz = 0.34; G.box((0, (TY - 0.18) / 2, rz), (0.06, abs(TY + 0.18), 0.06), None, 'steel', 'rail', 0.004); G.box((0, -0.20, rz / 2), (0.06, 0.06, rz), None, 'frame', 'rail', 0.004)
        cy = pc[1] - 0.07; G.box((0, cy, rz + 0.02), (0.12, 0.16, 0.11), None, 'frame', 'sled', 0.006); G.box((0, cy - 0.02, (rz + pc[2]) / 2), (0.07, 0.05, pc[2] - rz), None, 'frame', 'sled', 0.004)
        draw_sidegrips(G, gr, 0.06, SEAT - 0.095)
    return res(P, gear, gr, ['calves'] if calf else ['quads', 'glutes'], contacts=[dict(mask='back', p0=BP, n=ld(lean)[1]), dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)])
def p_legpress2(t, C, cal): return _press2(t, C, cal, False)
def p_legpresscalf(t, C, cal): return _press2(t, C, cal, True)
def p_seatcalf(t, C, cal):
    d = cal['d']; ZB = 0.12; H = A3(0, 0.05 + d[0], SEAT + 0.105 + d[1]); YA = H[1] - 0.425
    def pose(s):
        P = seated(C, H, R_(-2), R_(2), neck=0.03)
        for S in 'LR': foot(P, S, 0.115, YA, lerp(-20, 33, s), 0.03, ZB, pole=FW + UP * 0.6)
        h, kn, M = hipkn(C, P, 'L'); return P, A3(0, *kn[1:]), h
    P, kn, h = pose(ease(t)); k0 = pose(0)[1]; k1 = pose(1)[1]; sh, _ = C.shoulders(P); TY = -1.08; pv = A3(0, TY + 0.16, (k0[2] + k1[2]) / 2 + 0.11); off = A3(0, 0.055, 0.126); rc = kn + off; v = nrm(rc - pv); L = float(np.linalg.norm(k0 + off - pv)); rc = pv + v * L; nn = nrm(np.cross(v, X)); nn = nn if nn[2] > 0 else -nn; gr = []
    for S in 'LR': sx = SX[S]; gr.append(hold(C, P, S, sh, rc + nn * 0.13 - v * 0.05 + X * sx * 0.13, (sx * 0.8, 0.6, -0.6), UP + BK * 0.3, X, 0.016))
    lift = max(0.0, float(kn[2] - k0[2])) * 1.6
    def gear(G):
        ys, tz = stack_tower(G, TY, -1, lift, 2.05); base(G, TY, 0.26, 0.50); seat(G, 0.06, SEAT, 0.34, 0.36); yb = YA - 0.1217; G.box((0, yb - 0.03, ZB / 2), (0.46, 0.14, ZB), None, 'frame', 'footrest', 0.006); G.box((0, yb + 0.042, ZB * 0.6), (0.46, 0.005, 0.02), None, 'acc', 'none', 0.0, rec=False)
        G.box((0, (TY + pv[1]) / 2, pv[2]), (0.10, 0.18, 0.06), None, 'frame', 'none', 0.004, rec=False); G.cyl(pv - X * 0.07, pv + X * 0.07, 0.04, 'acc', 'none', 24, rec=False); tube(G, pv, rc + nn * 0.045, 0.024); G.cyl(rc - X * 0.21, rc + X * 0.21, 0.05, 'pad', 'roll', 26); G.cyl(rc - X * 0.214, rc - X * 0.21, 0.051, 'acc', 'none', 26, rec=False)
        a = rc + nn * 0.13 - v * 0.05; tube(G, rc + nn * 0.03 - v * 0.05, a, 0.014, 'steel'); G.cyl(a - X * 0.20, a + X * 0.20, 0.016, 'rubber', 'grip', 14)
    return res(P, gear, gr, ['calves'], contacts=[dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)])
def p_abduct(t, C, cal):
    s = ease(t); d = cal['d']; ST = 0.54; lean = R_(-14); H = A3(0, 0.10 + d[0], ST + 0.105 + d[1]); P = seated(C, H, lean, lean, neck=-0.03); BP = A3(0, 0.20, ST + 0.105); M = C.K.solve(P); a = R_(lerp(5, 40, s)); geo = []
    for S in 'LR':
        sx = SX[S]; hip = M['thigh' + S][:3, 3]; td = nrm((sx * math.sin(a), -math.cos(a), -0.03)); fw = A3(sx * math.sin(a), -math.cos(a), 0); P['leg' + S] = {'thigh': td, 'shin': nrm(-UP + fw * 0.06), 'pole': fw + UP * 0.2, 'foot': (nrm(fw * 0.93 - UP * 0.37), UP), 'toe': (fw, UP)}
        kn = hip + td * C.L['thigh' + S]; geo.append((sx, hip, kn, fw, A3(sx * math.cos(a), math.sin(a), 0), kn + nrm(-UP + fw * 0.06) * C.L['shin' + S]))
    gr = sidegrips(C, P, -0.02, ST + 0.09, 0.30); lift = R_(35) * s * 0.42
    def gear(G):
        side_tower(G, lift, 0.40, y=0.46, x=1.02, yb=0.40); base(G, -0.10, 0.46, 0.44); seatpost(G, 0.03, 0.28, ST, 0.10, 0.34); backrest(G, BP, lean, 0.70); Dn, Bn = ld(lean); q = BP + Dn * 0.35 - Bn * 0.11; tube(G, q, A3(0, 0.44, 0.06), 0.026); draw_sidegrips(G, gr, 0.0, ST - 0.095)
        for sx, hip, kn, fw, o, an in geo:       # Hebel dreht genau unter dem Hüftgelenk, trägt Kniepolster und Fußraste
            zl = ST - 0.15; p = A3(hip[0], hip[1], zl); w = 0.20; G.cyl(p - UP * 0.035, p + UP * 0.035, 0.045, 'acc', 'none', 24, rec=False); e = p + o * w; k = e + fw * 0.40; tube(G, p, e, 0.02); tube(G, e, k, 0.02); c = A3(k[0], k[1], kn[2]); tube(G, k, c, 0.018)
            R = np.stack([o, fw, UP], 1); G.box(c - o * 0.075, (0.07, 0.22, 0.17), R, 'pad', 'pad', 0.02); G.box(c - o * 0.032, (0.012, 0.16, 0.10), R, 'acc', 'none', 0.0, rec=False)
            u = an - UP * 0.069; b = A3(k[0], k[1], u[2] - 0.02); tube(G, k, b, 0.014, 'steel'); q = u + fw * 0.05 - UP * 0.016; tube(G, b, A3(q[0], q[1], b[2]), 0.014, 'steel'); G.box(q, (0.11, 0.20, 0.025), R, 'steel', 'footrest', 0.004)
        G.box((0, float(geo[0][1][1]), ST - 0.15), (0.24, 0.07, 0.05), None, 'frame', 'none', 0.004, rec=False)
    return res(P, gear, gr, ['glutes'], view='front', contacts=[dict(mask='back', p0=BP, n=ld(lean)[1]), dict(mask='pelvis', p0=A3(0, 0, ST), n=UP)])
PAT7A.update({'leg-press': p_legpress2, 'leg-press-calf': p_legpresscalf, 'seated-calf': p_seatcalf, 'abduction': p_abduct})
def p_backext(t, C, cal):
    s = ease(t); A = 45; d = A3(0, math.sin(R_(A)), -math.cos(R_(A))); fr = A3(0, -math.cos(R_(A)), -math.sin(R_(A))); hip = A3(0, -0.02, 0.88)
    tor = lambda H: C.torso(H, R_(lerp(A + 1, 112, s)), R_(lerp(A, 122, s)), R_(lerp(A - 1, 132, s)), R_(lerp(A - 4, 138, s))); M = C.K.solve(tor(A3(0, 0, 0))); P = tor(hip - A3(0, *M['thighL'][1:3, 3])); M = C.K.solve(P); c = M['chest']; cu, cf = c[:3, 1], c[:3, 2]; sh, _ = C.shoulders(P); m = (sh['L'] + sh['R']) / 2; ank = None
    for S in 'LR':
        sx = SX[S]; dd = nrm(d + X * sx * 0.05); P['leg' + S] = {'thigh': dd, 'shin': dd, 'pole': fr, 'foot': (nrm(fr * 0.93 + d * 0.37), -d), 'toe': (fr, -d)}; ank = hip + d * 0.797
        g = m - X * sx * 0.075 - cu * (0.085 if S == 'R' else 0.045) + cf * (0.165 if S == 'R' else 0.135); palm(P, S, g, nrm(-X * sx * 0.9 + cu * 0.45), cf, nrm(-cu + X * sx * 0.75 + cf * 0.25))
    def gear(G):
        R = np.stack([X, d, fr], 1); q = hip + d * 0.19 + fr * 0.135
        for sd in (-1, 1): G.box(q + X * sd * 0.10, (0.17, 0.26, 0.09), R, 'pad', 'pad', 0.02)
        G.box(q + fr * 0.06, (0.36, 0.22, 0.03), R, 'frame', 'seatframe', 0.004); a = ank - d * 0.095 - fr * 0.108; G.cyl(a - X * 0.26, a + X * 0.26, 0.05, 'pad', 'roll', 26); G.cyl(a - X * 0.264, a - X * 0.26, 0.051, 'acc', 'none', 26, rec=False)
        p = ank + d * 0.089 + fr * 0.05; G.box(p, (0.46, 0.035, 0.30), R, 'steel', 'footrest', 0.004); rl = p + d * 0.03; top = q + fr * 0.075
        # Rahmen: schräger Träger unter den Beinen, Fuß vorn und hinten
        b0 = p + d * 0.03 + fr * 0.13; b1 = top; tube(G, b0, b1, 0.032); y0 = -0.55; y1 = float(p[1]) + 0.16; G.box((0, (y0 + y1) / 2, 0.035), (0.09, y1 - y0, 0.07), None, 'frame', 'base', 0.006); tube(G, b1 + d * 0.05, A3(0, y0 + 0.05, 0.05), 0.032); tube(G, b0, A3(0, b0[1] + 0.02, 0.05), 0.032)
        for y in (y0, y1):
            G.box((0, y, 0.03), (0.56, 0.08, 0.06), None, 'frame', 'base', 0.006)
            for e in (-1, 1): G.box((e * 0.26, y, 0.03), (0.062, 0.084, 0.064), None, 'acc', 'none', 0.0, rec=False)
        for sd in (-1, 1): tube(G, p + X * sd * 0.2, a + X * sd * 0.2, 0.012, 'steel') if False else None
        for sd in (-1, 1): e = a + X * sd * 0.245; tube(G, e, A3(sd * 0.245, *(p - fr * 0.13)[1:]), 0.013, 'steel')
    return res(P, gear, [], ['lowback', 'glutes'])
def p_mhip(t, C, cal):
    Q = A3(0, 0.36, 0.52); K_ = 0.44; BO = 0.105; ZP = 0.10
    def pose(s):
        a = R_(lerp(-58, -89, s)); D, B = ld(a); H = Q - D * K_ + B * BO; P = C.torso(H, a, a, a, a + R_(lerp(20, 38, s)))
        for S in 'LR': foot(P, S, 0.15, Q[1] - 0.86, 0, 0.12, ZP, pole=nrm(UP + FW * 0.5 + X * SX[S] * 0.15))
        sh, _ = C.shoulders(P); rc = H + B * 0.198 + D * 0.055; gr = [hold(C, P, S, sh, rc + D * 0.06 + X * SX[S] * 0.265, X * SX[S] * 0.9 - B * 0.4, B, X, 0.0165) for S in 'LR']; return P, gr, rc, D, B
    P, gr, rc, D, B = pose(ease(t)); TY = 1.0; HX = 0.36; lift = R_(31) * ease(t) * 0.50
    def gear(G):
        ys, tz = stack_tower(G, TY, 1, lift, 2.05); base(G, -0.70, TY, 0.60); G.box((0, Q[1] + 0.13, Q[2] - 0.05), (0.52, 0.30, 0.09), None, 'pad', 'pad', 0.02); G.box((0, Q[1] + 0.13, Q[2] - 0.11), (0.44, 0.24, 0.03), None, 'frame', 'seatframe', 0.004); G.box((0, Q[1] + 0.15, (Q[2] - 0.12) / 2), (0.09, 0.09, Q[2] - 0.12), None, 'frame', 'seatframe', 0.006)
        G.box((0, Q[1] - 0.98, ZP / 2), (0.60, 0.40, ZP), None, 'steel', 'footrest', 0.006); pv = Q
        for sd in (-1, 1):
            p = pv + X * sd * HX; tube(G, A3(sd * 0.20, Q[1] + 0.13, Q[2] - 0.11), A3(sd * HX, Q[1] + 0.05, Q[2] - 0.11), 0.018); tube(G, A3(sd * HX, Q[1] + 0.05, Q[2] - 0.11), p, 0.018); r = rc + X * sd * HX; armlever(G, p, r, 0.02); h = rc + D * 0.06 + X * sd * 0.265; tube(G, r + D * 0.06, h, 0.013, 'steel'); G.cyl(h - X * 0.065, h + X * 0.065, 0.0165, 'rubber', 'grip', 14)
        G.cyl(rc - X * HX, rc + X * HX, 0.014, 'steel', 'none', 14, rec=False); G.cyl(rc - X * 0.19, rc + X * 0.19, 0.055, 'pad', 'roll', 26)
    return res(P, gear, gr, ['glutes'])
PAT7A.update({'back-ext': p_backext, 'machine-hip-thrust': p_mhip})

# ================================================================================================ Kabel, Gruppe 6: Gesäß und Rumpf
def cuff(G, P, C, S, to, up=0.045):
    """Fußmanschette mit Ring; Rückgabe: Seilpunkt."""
    M = C.K.solve(P); k = M['shin' + S][:3, 3]; d = M['shin' + S][:3, 1]; a = k + d * C.L['shin' + S] - d * up; G and G.cyl(a - d * 0.03, a + d * 0.03, 0.049, 'rubber', 'none', 24, rec=False); G and G.cyl(a - d * 0.006, a + d * 0.006, 0.0505, 'acc', 'none', 24, rec=False)
    h = nrm(orth(np.asarray(to, float) - a, d)); r = a + h * 0.075; G and G.cyl(a + h * 0.045, r, 0.009, 'steel', 'none', 10, rec=False); return r
def p_cabd(t, C, cal):
    CX = 1.00; TYF = -0.30; PZ = 0.16; PU = pulX(1, CX, TYF, PZ); hb = A3(CX - 0.37, -0.20, 1.10)
    def pose(s):
        P = stand(C, 1, 1, 1, 0, w=0.11, yaw=0.06); a = R_(lerp(-9, 34, s)); d = nrm((-math.sin(a), -0.10 * (1 - s), -math.cos(a))); P['legR'] = {'thigh': d, 'shin': d, 'pole': FW, 'foot': (nrm(orth(FW, d) * 0.96 + d * 0.27), nrm(orth(-d, nrm(orth(FW, d) * 0.96 + d * 0.27)))), 'toe': (nrm(orth(FW, d)), -d)}
        sh, _ = C.shoulders(P); gr = [hold(C, P, 'L', sh, hb, (0.5, 0.6, -0.8), X, UP)]; P['armR'] = {'hand': A3(-0.165, -0.03, 0.975), 'hdir': nrm((0.55, -0.55, -0.5)), 'hz': nrm((-0.7, -0.6, 0.3)), 'pole': A3(-1, 0.35, 0.0), 'roll': 0.3}; return P, gr
    P, gr = pose(ease(t)); c = cuff(None, P, C, 'R', PU); lift = dist(c, PU) - dist(cuff(None, pose(0)[0], C, 'R', PU), PU)
    def gear(G):
        stower(G, 1, CX, TYF, PZ, c, lift); cuff(G, P, C, 'R', PU); G.cyl(hb - UP * 0.10, hb + UP * 0.10, 0.0165, 'rubber', 'grip', 14)
        for e in (-1, 1): z = hb[2] + e * 0.10; G.cyl(A3(hb[0], hb[1], z), A3(CX - 0.16, TYF + 0.02, z), 0.012, 'steel', 'none', 12, rec=False)
    return res(P, gear, gr, ['glutes'], view='front', on_side='r')
def p_gkick(t, C, cal):
    TY = -0.98; PZ = 0.16; TX = -0.10; PU = pulY(TY, PZ, dx=TX); hz_ = 1.08; hy = TY + 0.40
    def pose(s):
        P = stand(C, 17, lerp(18, 20, s), lerp(18, 21, s), lerp(10, 8, s), y=0.05, w=0.10, k=0.992); a = R_(lerp(-14, 37, s)); b = a + R_(lerp(33, 7, s) + 33 * math.sin(math.pi * math.sqrt(s))); d = nrm((-0.03, math.sin(a), -math.cos(a))); e = A3(0, math.sin(b), -math.cos(b)); f = nrm(np.cross(X, e)); f = f if f[1] < 0 else -f; w = nrm(f * 0.95 + e * 0.30)
        P['legR'] = {'thigh': d, 'shin': e, 'pole': FW, 'foot': (w, nrm(orth(-e, w))), 'toe': (f, -e)}; sh, _ = C.shoulders(P); gr = [hold(C, P, S, sh, A3(SX[S] * 0.17, hy, hz_), (SX[S] * 0.5, 0.5, -1.0), UP, X, 0.0165) for S in 'LR']; return P, gr
    P, gr = pose(ease(t)); c = cuff(None, P, C, 'R', PU); lift = dist(c, PU) - dist(cuff(None, pose(0)[0], C, 'R', PU), PU)
    def gear(G):
        ctower(G, TY, PZ, [(0, c)], lift, tx=TX); cuff(G, P, C, 'R', PU); G.cyl(A3(-0.27, hy, hz_), A3(0.27, hy, hz_), 0.0165, 'rubber', 'grip', 14)
        for sd in (-1, 1): G.cyl(A3(sd * 0.25, hy, hz_), A3(TX + sd * 0.15, TY + 0.03, hz_), 0.013, 'steel', 'none', 12, rec=False)
    return res(P, gear, gr, ['glutes'], on_side='r')
def p_pullthru(t, C, cal):
    TY = 1.10; PZ = 0.34; PU = pulY(TY, PZ, 1)
    def pose(s):
        P = stand(C, lerp(62, -2, s), lerp(60, -2, s), lerp(56, -2, s), lerp(40, 0, s), y=lerp(0.20, 0.0, s), w=0.23, yaw=0.30, k=lerp(0.955, 0.99, s)); sh, _ = C.shoulders(P); m = A3(0, *sh['L'][1:]); u = nrm(vlerp((0, 0.42, -0.90), (0, -0.21, -0.97), s)); gr = []
        for S in 'LR': sx = SX[S]; gr.append(hold(C, P, S, sh, m + u * 0.555 + X * sx * 0.05, (sx * 1.0, 0.3, 0.1), X * sx))
        return P, gr, rjoin([q[1] for q in gr], PU, 0.20)
    P, gr, j = pose(ease(t)); lift = dist(j, PU) - dist(pose(0)[2], PU)
    def gear(G): ctower(G, TY, PZ, [(0, j)], lift, sgn=1); rope(G, j, gr)
    return res(P, gear, gr, ['glutes', 'hams'])
def p_ccrunch(t, C, cal):
    TY = -1.25; PZ = 2.04; PU = pulY(TY, PZ)
    def pose(s):
        P = kneel(C, lerp(6, 24, s), lerp(9, 52, s), lerp(13, 92, s), lerp(18, 108, s), th=lerp(-4, -10, s)); sh, M = C.shoulders(P); h = M['head']; hu, hf = h[:3, 1], h[:3, 2]; o = h[:3, 3]; cu = M['chest'][:3, 1]; gr = []
        for S in 'LR': sx = SX[S]; gr.append(hold(C, P, S, sh, o + hu * 0.075 + hf * 0.135 + X * sx * 0.105, nrm(-cu * 0.8 + hf * 0.55 + X * sx * 0.35), X * sx * 1.0 + hf * 0.3))
        return P, gr, rjoin([q[1] for q in gr], PU, 0.26)
    P, gr, j = pose(ease(t)); lift = dist(j, PU) - dist(pose(0)[2], PU)
    def gear(G): ctower(G, TY, PZ, [(0, j)], lift); rope(G, j, gr)
    return res(P, gear, gr, ['abs'])
def rz(v, w): c, s = math.cos(w), math.sin(w); return A3(c * v[0] - s * v[1], s * v[0] + c * v[1], v[2])
def twist(P, wp, ws, wc, wh):
    for b, w in (('spine', ws), ('chest', wc), ('neck', (wc + wh) / 2), ('head', wh)): d, z = P[b]; P[b] = (rz(d, w), rz(z, w))
    h, d, z = P['pelvis']; P['pelvis'] = (h, rz(d, wp), rz(z, wp))
def p_chop(t, C, cal):
    CX = 1.45; TYF = -0.05; PZ = 1.98; PU = pulX(1, CX, TYF, PZ)
    def pose(s):
        P = stand(C, lerp(0, 9, s), lerp(0, 13, s), lerp(0, 18, s), lerp(0, 14, s), w=0.24, yaw=0.30, k=lerp(0.985, 0.955, s), y=lerp(0, 0.05, s)); twist(P, R_(lerp(12, -14, s)), R_(lerp(26, -26, s)), R_(lerp(42, -40, s)), R_(lerp(48, -34, s))); sh, _ = C.shoulders(P); m = (sh['L'] + sh['R']) / 2
        az = lerp(56, -46, s); el = lerp(38, -50, s); u = adir(el, az); g = m + u * 0.515; ax = nrm(orth(PU - g, u)); gr = []
        for S, k in (('L', 0.048), ('R', -0.048)): sx = SX[S]; gr.append(hold(C, P, S, sh, g + ax * k, vlerp((sx * 0.6, 0.2, -1.0), (sx * 1.0, 0.3, 0.2), s), nrm(np.cross(ax, u)) * (sx if np.cross(ax, u) @ X > 0 else -sx), ax, roll=0.2))
        return P, gr, g + ax * 0.13, g, ax
    P, gr, c, g, ax = pose(ease(t)); lift = dist(c, PU) - dist(pose(0)[2], PU)
    def gear(G): stower(G, 1, CX, TYF, PZ, c + nrm(PU - c) * 0.05, lift, 0.6); G.cyl(g - ax * 0.115, g + ax * 0.115, 0.0165, 'rubber', 'grip', 14); G.cyl(g - ax * 0.125, g - ax * 0.115, 0.022, 'acc', 'none', 14, rec=False); G.cyl(g + ax * 0.112, c + nrm(PU - c) * 0.05, 0.011, 'steel', 'none', 10, rec=False)
    return res(P, gear, gr, ['obliques'])
def p_pallof(t, C, cal):
    CX = 1.25; TYF = -0.34; PZ = 1.22; PU = pulX(1, CX, TYF, PZ)
    def pose(s):
        P = stand(C, 1, 1, 1, 0, w=0.18, k=0.975); sh, _ = C.shoulders(P); g = vlerp((0, -0.165, 1.20), (0, -0.535, 1.27), s); gr = []
        for S in 'LR': sx = SX[S]; gr.append(hold(C, P, S, sh, g + X * sx * 0.036, (sx * 1.0, 0.35, -0.55), X * sx, UP))
        return P, gr, g
    P, gr, g = pose(ease(t)); c = g + nrm(PU - g) * 0.17; g0 = pose(0)[2]; lift = dist(g, PU) - dist(g0, PU)
    def gear(G):
        stower(G, 1, CX, TYF, PZ, c, lift)
        for sd in (-1, 1): G.cyl(g + X * sd * 0.036 - UP * 0.065, g + X * sd * 0.036 + UP * 0.065, 0.0165, 'rubber', 'grip', 14)
        for e in (-1, 1): G.cyl(g + UP * e * 0.066 - X * 0.05, g + UP * e * 0.066 + X * 0.05, 0.010, 'steel', 'none', 10, rec=False); G.cyl(g + UP * e * 0.066 + X * 0.05, c, 0.006, 'steel', 'none', 8, rec=False)
    return res(P, gear, gr, ['obliques', 'abs'], view='front')
PAT7A.update({'cable-abduction': p_cabd, 'cable-glute-kick': p_gkick, 'cable-pull-through': p_pullthru, 'cable-crunch': p_ccrunch, 'cable-woodchop': p_chop, 'pallof': p_pallof})
