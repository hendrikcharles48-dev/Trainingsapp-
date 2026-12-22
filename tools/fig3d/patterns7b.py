# Satzwerk-Figuren 7b: Ringe, Klimmzüge, Rudern, Liegestütze, Dips, Freihantel (Ablauf: ANLEITUNG-AGENT.md)
# Blick wie in der App: aufrecht/bäuchlings az=38 (Person schaut nach rechts), rücklings (Bank, Ring-Rudern) az=142 (Kopf rechts).
from patterns6 import *
PAT7B = {}
ON = {k: v.split(',') for k, v in (x.split(':') for x in '''
ring-dip:chest,triceps ring-pushup:chest,triceps ring-row:upperback,lats ring-pullup:lats,upperback ring-pistol:quads,glutes ring-tri-ext:triceps tuck-lsit:abs db-bss:quads,glutes dead-hang:forearms active-hang:lats,upperback 
scap-pull:lats,upperback neg-pullup:lats,biceps band-pullup:lats,biceps chinup:lats,biceps neutral-pullup:lats,biceps wide-pullup:lats,upperback lsit-pullup:lats,abs archer-pullup:lats,biceps oap-neg:lats,biceps 
false-grip-hang:forearms table-row:upperback,lats door-row:upperback,lats inverted-row:upperback,lats ring-row-incline:upperback,lats ring-row-elev:upperback,lats ring-archer-row:upperback,lats ring-face-pull:rdelt,upperback 
db-row:lats,upperback db-row-pair:upperback,lats db-chest-row:upperback,lats db-rear-row:rdelt,upperback bb-row:upperback,lats pendlay-row:upperback,lats tbar-row:lats,upperback seal-row:upperback,lats pushup:chest,triceps 
knee-pushup:chest,triceps wall-pushup:chest,triceps incline-pushup:chest,triceps decline-pushup:chest,fdelt diamond-pushup:triceps,chest archer-pushup:chest,triceps deficit-pushup:chest,triceps pseudo-planche-pu:fdelt,chest 
pike-pushup:fdelt,triceps pike-pushup-elev:fdelt,triceps dip:chest,triceps dip-support:triceps,chest neg-dip:chest,triceps straight-bar-dip:chest,triceps bench-dip:triceps ring-support:triceps,chest rto-ring-dip:chest,triceps 
ring-fly:chest db-bench:chest,triceps db-incline:chest,fdelt incline-bench:chest,fdelt close-bench:triceps,chest db-fly:chest incline-db-fly:chest db-squeeze-press:chest,triceps db-floor-press:chest,triceps 
db-floor-press-1arm:chest,triceps db-press-1arm:fdelt,triceps arnold-press:fdelt,sdelt ohp:fdelt,triceps push-press:fdelt,triceps landmine-press:fdelt,chest lean-lateral:sdelt db-lateral-seated:sdelt db-upright-row:sdelt 
db-reverse-fly:rdelt band-pull-apart:rdelt,upperback ytw-raise:rdelt,upperback conc-curl:biceps incline-curl:biceps ring-curl:biceps ez-curl:biceps bb-curl:biceps spider-curl:biceps db-preacher:biceps cross-hammer:biceps,forearms 
db-curl-seated:biceps hammer-curl-seated:biceps,forearms db-oh-ext:triceps db-kickback:triceps db-skull:triceps bb-skull:triceps db-pullover:lats,chest
'''.split())}
R_ = math.radians
def reg(i, f, **k):
    """Übung anmelden: f(t, C, cal, **k) → dict; Muskeln aus ON, Standard-Ansicht seitlich."""
    def g(t, C, cal):
        d = f(t, C, cal, **k); d.setdefault('contacts', []); d.setdefault('measure', []); d.setdefault('view', 'side'); d.setdefault('az', 38); d['on'] = ON[i]; return d
    PAT7B[i] = g
def rot_x(v, w):
    """Vektor um die X-Achse drehen (w > 0: Kopf nach vorn, wie Lean-Winkel)."""
    c, s = math.cos(w), math.sin(w); v = np.asarray(v, float); return A3(v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c)
def rot_z(v, w): c, s = math.cos(w), math.sin(w); v = np.asarray(v, float); return A3(v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2])
def bis(f, a, b, n=40):
    """Nullstelle von f zwischen a und b."""
    fa = f(a)
    for _ in range(n):
        m = (a + b) / 2; fm = f(m)
        if (fm > 0) == (fa > 0): a = m; fa = fm
        else: b = m
    return (a + b) / 2
def clav(P, a, el=0.0, pr=0.0, sides='LR'):
    """Schulterblatt: el = hoch (rad, + zu den Ohren), pr = nach vorn (+)."""
    D, B = ld(a)
    for S in sides:
        v = X * SX[S] * 0.945 * math.cos(el) * math.cos(pr) + B * (-0.319 + math.sin(pr)) + D * (-0.07 + math.sin(el)); P.setdefault('arm' + S, {})['clav'] = (nrm(v), B)
    return P
def setarm(P, S, **k): o = P.get('arm' + S, {}); P['arm' + S] = {**({'clav': o['clav']} if 'clav' in o else {}), **k}
def hold(C, P, S, sh, g, ax, r, pole, hz, grips, roll=0.4, hd=None):
    """Faust um Griff g (Achse ax, Radius r); Handgelenk so gerade wie möglich; hz = ungefährer Handrücken."""
    g = np.asarray(g, float); ax = nrm(ax); h = nrm(orth(foredir(C, sh, g, pole) if hd is None else hd, ax))
    setarm(P, S, fist=True, grip=g, hdir=h, hz=orth(np.asarray(hz, float), h), pole=np.asarray(pole, float), roll=roll); grips.append((S, g, ax, r))
def flat(P, S, w, fdir, up=UP, pole=BK, roll=0.4): setarm(P, S, hand=np.asarray(w, float), hdir=nrm(fdir), hz=np.asarray(up, float), pole=np.asarray(pole, float), roll=roll)
def loose(P, S, u, f=None, hz=None, hd=None):
    f = u if f is None else f; setarm(P, S, uarm=nrm(u), farm=nrm(f), hdir=nrm(f if hd is None else hd), hz=X * SX[S] if hz is None else hz, pole=BK)
def shift(P, v): p = P['pelvis']; P['pelvis'] = (p[0] + v, p[1], p[2]); return P
def mid(sh): return A3(0, *((sh['L'] + sh['R']) / 2)[1:])
def stand(C, P, ank=None, pole=None): return C.legs_flat(P, ank, pole or {S: FW for S in 'LR'})

RING = RING_R + RING_TUBE
def ring_at(G, g, ax, up, vis=0.62):
    """Turnring: Griffpunkt g (tiefster Punkt des Rohrs), Griffachse ax, Gurt läuft in Richtung up (sichtbar vis m)."""
    u = nrm(up); ax = nrm(orth(ax, u)); c = g + u * RING; G.tor(c, RING, RING_TUBE, np.cross(ax, u), 'chrome', 'ring')
    a = c + u * (RING - 0.004); b = a + u * vis; n = np.cross(ax, u); R = np.stack([ax, u, n], 1)
    G.box((a + b) / 2, (RING_STRAP_W * 0.9, vis, 0.006), R, 'rubber', 'none', 0.0, rec=False); G.box(a + u * 0.03, (RING_STRAP_W * 1.1, 0.05, 0.014), R, 'steel', 'none', 0.0, rec=False)
    G.prims += [('cyl', c - ax * RING, c + ax * RING, 0.002, 'grip'), ('cyl', a, b, 0.002, 'grip')]   # nur für Bildausschnitt
def pbox(G, y0, y1, h, w=0.62, x=0.0):
    """Kasten mit Polsterauflage (Füße/Hände erhöht)."""
    G.box((x, (y0 + y1) / 2, h - 0.03), (w, abs(y1 - y0), 0.06), None, 'pad', 'plate', 0.012); G.box((x, (y0 + y1) / 2, (h - 0.06) / 2), (w * 0.94, abs(y1 - y0) * 0.92, h - 0.06), None, 'plate', 'plate', 0.006)
    for sd in (-1, 1): G.box((x + sd * w * 0.44, (y0 + y1) / 2, 0.012), (0.07, abs(y1 - y0) * 0.95, 0.024), None, 'acc', 'none', 0.0, rec=False)

# ================================================================================================ Körper als gerade Linie (Liegestütz, Ring-Rudern)
def line_body(C, a, ank, al=None, tx=0.03, neck=None, feet='toes', phi=0.35, el=0.0, pr=0.0):
    """Rumpf mit Lean a, Beine gestreckt mit Lean al; Knöchelmitte liegt auf ank. feet: toes = auf den Zehen, heel = auf der Ferse, flat = ganzer Fuß."""
    al = a if al is None else al; P = C.torso(A3(0, 0, 0), a, a, a, a if neck is None else neck); D, B = ld(al)
    for S in 'LR':
        sx = SX[S]
        if feet == 'toes': fo = (A3(0, -math.sin(phi), -math.cos(phi)), A3(0, -math.cos(phi), math.sin(phi))); to = TOE
        elif feet == 'heel': fo = (nrm(B * 0.93 - D * 0.37), D); to = (B, D)
        elif feet == 'point': fo = (nrm(-D + B * 0.35), B); to = fo
        else: fo, to = FOOT, TOE
        P['leg' + S] = {'thigh': nrm(-D * 0.427 - B * 0.022 + X * sx * tx), 'shin': nrm(-D * 0.365 + B * 0.012 + X * sx * tx * 0.8), 'pole': B, 'foot': fo, 'toe': to}
    clav(P, a, el, pr); M = C.K.solve(P); m = (C.K.world(M, 'shinL') + C.K.world(M, 'shinR')) / 2; return shift(P, A3(0, ank[1] - m[1], ank[2] - m[2]))
def toe_ank(yb, phi, z=0.0): return A3(0, yb + 0.131 * math.sin(phi), z + 0.022 + 0.131 * math.cos(phi))

# ================================================================================================ Dips / Stütz
def dip_station(G, gz, gx, r=0.02):
    for sd in (-1, 1):
        x = sd * gx; G.cyl(A3(x, 0.40, gz), A3(x, -0.20, gz), r, 'chrome', 'grip', 18); G.cyl(A3(x, -0.20, gz), A3(x, -0.206, gz), r * 1.15, 'acc', 'none', 18, rec=False)
        G.box((x, 0.42, gz / 2), (0.06, 0.06, gz + 0.05), None, 'frame', 'rack', 0.006); G.box((x, 0.20, 0.03), (0.07, 0.95, 0.06), None, 'frame', 'rack', 0.006)
        for y in (-0.25, 0.65): G.box((x, y, 0.03), (0.074, 0.06, 0.064), None, 'acc', 'none', 0.0, rec=False)
    G.box((0, 0.42, gz - 0.35), (2 * gx, 0.05, 0.05), None, 'frame', 'rack', 0.004); G.box((0, 0.62, 0.03), (2 * gx, 0.06, 0.06), None, 'frame', 'rack', 0.004)
def dip(t, C, cal, kind='bar', gx=0.29, gz=1.30, deep=1.0, lean=(6, 27), top=-0.01, bot=(-0.20, 0.30), turn=(0, 0), el=(0.0, 0.0), rev=False, on=None):
    s = ease(1 - t if rev else t) * deep; a = R_(lerp(lean[0], lean[1], s)); a2 = a + R_(lerp(1, 5, s)); P = C.torso(A3(0, 0, 0), a, a, a2, a * 0.35)
    bend = lerp(0.42, 0.75, s)
    for S in 'LR':
        sx = SX[S]; f = nrm((0, 0.45, -0.9)); P['leg' + S] = {'thigh': nrm((sx * 0.05, 0.10, -1.0)), 'shin': nrm((0, bend, -0.85)), 'pole': FW, 'foot': (f, nrm((0, -0.9, -0.45))), 'toe': (f, nrm((0, -0.9, -0.45)))}
    clav(P, a2, lerp(el[0], el[1], s), 0.10); sh, _ = C.shoulders(P); D = C.ARM * 0.988 + C.K.GR; z0 = math.sqrt(D * D - (gx - sh['L'][0]) ** 2 - top * top)
    T = vlerp((0, top, gz + z0), (0, bot[0], gz + bot[1]), s); shift(P, T - mid(sh)); sh, _ = C.shoulders(P); grips = []
    for S in 'LR':
        sx = SX[S]; g = A3(sx * gx, 0, gz); w = R_(lerp(turn[0], turn[1], s)); ax = X if kind == 'straight' else rot_z(FW, sx * w)
        pole = A3(sx * 0.22, 1.0, 0.15); hz = BK * 0.4 + UP if kind == 'straight' else rot_z(X * sx, sx * w)
        hold(C, P, S, sh[S], g, ax, RING_TUBE if kind == 'ring' else 0.02, pole, hz, grips)
    def gear(G):
        if kind == 'ring':
            for S, g, ax, _r in grips: ring_at(G, g, ax, UP, 0.50)
        elif kind == 'bar': dip_station(G, gz, gx)
        else:
            G.cyl(A3(-0.62, 0, gz), A3(0.62, 0, gz), 0.02, 'chrome', 'grip', 18)
            for sd in (-1, 1): G.box((sd * 0.64, 0, gz / 2 + 0.02), (0.06, 0.06, gz + 0.04), None, 'frame', 'rack', 0.006); G.box((sd * 0.64, 0, 0.03), (0.07, 0.95, 0.06), None, 'frame', 'rack', 0.006); [G.box((sd * 0.64, e * 0.46, 0.03), (0.074, 0.06, 0.064), None, 'acc', 'none', 0.0, rec=False) for e in (-1, 1)]
    return dict(P=P, gear=gear, grips=grips)
reg('ring-dip', dip, kind='ring', gx=0.27, turn=(18, 0))
reg('rto-ring-dip', dip, kind='ring', gx=0.27, turn=(72, 0))
reg('ring-support', dip, kind='ring', gx=0.26, turn=(5, 45), lean=(4, 2), bot=(-0.01, 0.575), el=(0.22, -0.05))
reg('dip', dip)
reg('neg-dip', dip, rev=False)
reg('dip-support', dip, lean=(4, 2), bot=(-0.01, 0.575), el=(0.24, -0.05))
reg('straight-bar-dip', dip, kind='straight', gx=0.25, gz=1.25, lean=(16, 38), top=-0.03, bot=(-0.17, 0.27))

# ================================================================================================ Hängen / Klimmzüge
def pu_rack(G, w=0.76, z=PU_Z):
    G.cyl(A3(-w + 0.02, 0, z), A3(w - 0.02, 0, z), 0.016, 'chrome', 'grip', 18)
    for sd in (-1, 1):
        G.box((sd * w, 0, z / 2 + 0.03), (0.07, 0.07, z + 0.06), None, 'frame', 'rack', 0.006); G.box((sd * w, 0, 0.03), (0.08, 0.95, 0.06), None, 'frame', 'rack', 0.006)
        for e in (-1, 1): G.box((sd * w, e * 0.46, 0.03), (0.084, 0.06, 0.064), None, 'acc', 'none', 0.0, rec=False)
def hang(t, C, cal, kind='over', gx=0.33, end=(0.215, -0.075), lean=(0, -9, -14), el=(0.25, 0.0), legs='bent', pole1=None, rev=False, turn=(0, 0), amp=1.0, w=0.76, sway=0.0, view='side', az=38):
    s = ease(1 - t if rev else t) * amp; a = R_(lerp(lean[0], lean[1], s)); a2 = R_(lerp(lean[0], lean[2], s)); P = C.torso(A3(0, 0, 0), a, a, a2, R_(-4)); sw = sway * ease(t)
    for S in 'LR':
        sx = SX[S]; f = nrm((0, 0.35, -0.95)); fz = nrm((0, -0.95, -0.3)); th = nrm((sx * 0.05, -0.16 - sw, -1.0)); sn = nrm((0, 0.75 - sw, -0.8))
        if legs == 'straight': th = nrm((sx * 0.05, -0.04 - sw, -1.0)); sn = nrm((sx * 0.02, 0.10 - sw, -1.0)); f = nrm((0, -0.25, -0.97)); fz = nrm((0, -0.97, 0.25))
        if legs == 'L': th = nrm((sx * 0.06, -1.0, 0.03)); sn = nrm((0, -1.0, 0.02)); f = nrm((0, -0.97, 0.12)); fz = UP
        if legs == 'band' and S == 'R': th = nrm((sx * 0.02, -0.62, -0.8)); sn = nrm((0.02, 0.62, -0.72)); f = nrm((0, -0.55, -0.80)); fz = nrm((0, -0.8, 0.55))
        P['leg' + S] = {'thigh': th, 'shin': sn, 'pole': UP if legs == 'L' else FW, 'foot': (f, fz), 'toe': (f, fz)}
    clav(P, a2, lerp(el[0], el[1], s)); sh, _ = C.shoulders(P); zt = PU_Z
    y0 = 0.03; D = C.ARM * 0.987 + C.K.GR; top = A3(0, y0, zt - math.sqrt(D * D - (gx - sh['L'][0]) ** 2 - y0 * y0))
    # Schulterhöhe folgt dem Schulterblatt: gleiche Armlänge bei gestrecktem Arm
    T = top if end is None else vlerp(top, A3(0, end[0], zt + end[1]), s); shift(P, T - mid(sh)); sh, M = C.shoulders(P); grips = []
    for S in 'LR':
        sx = SX[S]; g = A3(sx * gx, 0, zt); p1 = pole1 or {'over': (0.55, 0.12, -1.0), 'under': (0.10, -0.55, -1.0), 'neutral': (0.25, -0.30, -1.0), 'ring': (0.30, 0.10, -1.0), 'false': (0.3, 0, -1)}[kind]
        pole = vlerp((sx * 0.8, -0.3, -0.5), (sx * p1[0], p1[1], p1[2]), smooth(0, 0.6, s) if end else 0)
        if kind == 'over': hold(C, P, S, sh[S], g, X, 0.016, pole, BK, grips)
        elif kind == 'under': hold(C, P, S, sh[S], g, X, 0.016, vlerp((sx * 0.25, -1.0, -0.3), (sx * p1[0], p1[1], p1[2]), smooth(0, 0.6, s)), FW, grips, roll=0.5)
        elif kind == 'neutral': hold(C, P, S, sh[S], g, FW, 0.0165, vlerp((sx * 0.5, -0.7, -0.4), (sx * p1[0], p1[1], p1[2]), smooth(0, 0.6, s)), X * sx, grips)
        elif kind == 'ring': w_ = R_(lerp(turn[0], turn[1], s)); hold(C, P, S, sh[S], g, rot_z(FW, sx * w_), RING_TUBE, vlerp((sx * 0.6, -0.6, -0.4), (sx * p1[0], p1[1], p1[2]), smooth(0, 0.6, s)), rot_z(X * sx, sx * w_), grips)
        elif kind == 'false': hold(C, P, S, sh[S], g, FW, RING_TUBE, (sx * 0.6, -0.6, -0.4), X * sx + UP * 0.6, grips, hd=nrm((-sx * 0.75, 0, 0.66)))
    ft = C.K.world(M, 'footR') if legs == 'band' else None
    def gear(G):
        if kind in ('ring', 'false'):
            for S, g, ax, _r in grips: ring_at(G, g, ax, UP, 0.30)
            return
        pu_rack(G, w)
        if kind == 'neutral':
            for sd in (-1, 1):
                x = sd * gx; G.cyl(A3(x, -0.09, zt), A3(x, 0.09, zt), 0.0165, 'rubber', 'grip', 16)
                for e in (-1, 1): G.cyl(A3(x, e * 0.09, zt), A3(x, 0, zt + 0.10), 0.010, 'chrome', 'none', 10, rec=False)
        if legs == 'band':
            q = ft + A3(0, 0.02, -0.03)
            for e in (-1, 1): G.cyl(A3(0.0 + e * 0.03, 0, zt - 0.01), q + X * e * 0.055, 0.0085, 'cable', 'none', 10, rec=False)
            G.cyl(q - X * 0.055, q + X * 0.055, 0.0085, 'cable', 'none', 10, rec=False); G.cyl(A3(-0.03, 0, zt), A3(0.03, 0, zt), 0.024, 'cable', 'none', 16, rec=False)
    return dict(P=P, gear=gear, grips=grips, view=view, az=az)
reg('dead-hang', hang, end=None, el=(0.32, 0.26), legs='straight', lean=(1, -2, -2), sway=0.05)
reg('active-hang', hang, end=None, el=(0.32, -0.12), legs='straight', lean=(0, -5, -10))
reg('scap-pull', hang, end=None, el=(0.35, -0.18), lean=(0, -8, -15))
reg('neg-pullup', hang, rev=True)
reg('band-pullup', hang, legs='band')
reg('chinup', hang, kind='under', gx=0.20, end=(0.20, -0.09))
reg('neutral-pullup', hang, kind='neutral', gx=0.21, end=(0.17, -0.09))
reg('wide-pullup', hang, gx=0.47, end=(0.17, -0.09), pole1=(0.35, 0.05, -1.0), w=0.80)
reg('lsit-pullup', hang, legs='L', lean=(-3, -10, -14))
reg('ring-pullup', hang, kind='ring', gx=0.22, end=(0.18, -0.03), turn=(35, -5))
reg('false-grip-hang', hang, kind='false', gx=0.22, end=None, el=(0.32, 0.24), legs='straight', lean=(1, -2, -2), sway=0.05)

# ================================================================================================ Rudern rücklings (Ringe, Stange, Tisch, Tür): Körper dreht als Brett um die Fersen
def sup_row(t, C, cal, a1=-58, gx=0.24, L=1.7, pull=(0.135, -0.17), kind='ring', turn=(30, 0), foot_z=0.0, w1=0.0, el=(0.0, 0.0), pr=(0.18, -0.12), swing=0.05, r=RING_TUBE, over=True, az=142, pole1=(0.32, -0.9), vis=0.55, lateral=False, reach_k=0.985):
    """a1 = Körperneigung oben (Grad), pull = Griff relativ zur Schulter am Ende (Bauchseite, Körperlängsachse), L = Gurtlänge ab Griff."""
    s = ease(t); ank = A3(0, 0, foot_z + 0.062); A1 = R_(a1); flat_ = kind == 'door'
    def bod(a, k): return line_body(C, a, ank if not flat_ else A3(0, 0, 0.069), neck=a * 0.80 if a < -1 else a * 0.7, feet='flat' if flat_ else 'heel', el=lerp(el[0], el[1], k), pr=lerp(pr[0], pr[1], k))
    P1 = bod(A1, 1); s1, _ = C.shoulders(P1); D1, B1 = ld(A1); m1 = mid(s1); g1 = m1 + B1 * pull[0] + D1 * pull[1]
    fixed = kind in ('bar', 'table'); u1 = nrm((0, w1, 1.0)); anc = g1 + u1 * L
    def grip(k):          # Pendelbogen um den Aufhängepunkt
        if fixed: return g1
        th = math.atan2(u1[1], u1[2]); th = th - (1 - k) * swing / L; return anc - A3(0, math.sin(th), math.cos(th)) * L
    RD = C.ARM * reach_k + C.K.GR; g0 = grip(0); f = lambda a: np.linalg.norm(C.shoulders(bod(a, 0))[0]['L'] - (g0 + X * gx)) - RD
    A0 = bis(f, A1, A1 - R_(45), 26); a = lerp(A0, A1, s); P = bod(a, s); sh, _ = C.shoulders(P); D, B = ld(a); g = grip(s); grips = []
    if t == 0 or t == 1: sup_row.info = (math.degrees(A0), math.degrees(A1), float(g[2]))
    for S in 'LR':
        sx = SX[S]; q = g + X * sx * gx; w_ = R_(lerp(turn[0], turn[1], s)); pole = vlerp(X * sx * 0.8 - D * 0.6, X * sx * pole1[0] - B * 0.6 + D * pole1[1], smooth(0, 0.7, s))
        if fixed: hold(C, P, S, sh[S], q, X, r, pole, D * 1.0 - B * 0.2, grips)
        else: hold(C, P, S, sh[S], q, nrm(orth(-D * math.cos(w_) - X * sx * math.sin(w_), u1)) if kind == 'ring' else UP, r, pole, X * sx, grips)
    def gear(G):
        if kind == 'ring':
            for S, q, ax, _r in grips: ring_at(G, q, ax, nrm(anc - g), vis)
        elif kind == 'bar':
            G.cyl(g1 - X * 0.70, g1 + X * 0.70, 0.016, 'chrome', 'grip', 18)
            for sd in (-1, 1):
                x = sd * 0.72; G.box((x, g1[1], g1[2] / 2 + 0.06), (0.06, 0.06, g1[2] + 0.12), None, 'frame', 'rack', 0.006); G.box((x, g1[1], 0.03), (0.07, 0.80, 0.06), None, 'frame', 'rack', 0.006)
                for e in (-1, 1): G.box((x, g1[1] + e * 0.38, 0.03), (0.074, 0.06, 0.064), None, 'acc', 'none', 0.0, rec=False)
        elif kind == 'table':
            c = g1 + A3(0, -0.40, 0.0); G.box(c, (1.30, 0.80, 0.036), None, 'pad', 'plate', 0.008); G.box(c - UP * 0.03, (1.1, 0.6, 0.03), None, 'frame', 'none', 0.004, rec=False)
            for sx_ in (-1, 1):
                for sy in (-0.74, -0.06): G.cyl(A3(sx_ * 0.58, g1[1] + sy, 0), A3(sx_ * 0.58, g1[1] + sy, g1[2]), 0.02, 'frame', 'rack', 14)
        elif kind == 'door':
            yd = anc[1]; G.box((0, yd - 0.40 + 0.06, 1.0), (0.04, 0.80, 2.0), None, 'frame', 'plate', 0.004)
            for S, q, ax, _r in grips:
                sx = SX[S]; h = A3(sx * 0.075, yd, anc[2]); G.cyl(A3(sx * 0.02, yd, anc[2]), h, 0.011, 'chrome', 'none', 12, rec=False); G.cyl(h, h - FW * -0.11, 0.011, 'chrome', 'none', 12, rec=False)
                G.cyl(h, q, 0.015, 'cable', 'none', 12, rec=False); G.cyl(q - UP * 0.10, q + UP * 0.05, 0.016, 'cable', 'grip', 12)
    return dict(P=P, gear=gear, grips=grips, az=az)
reg('ring-row', sup_row, a1=-60)
reg('ring-row-incline', sup_row, a1=-36, w1=-0.10)
reg('ring-row-elev', sup_row, a1=-78, foot_z=0.45)
reg('inverted-row', sup_row, a1=-66, kind='bar', gx=0.27, r=0.016)
reg('table-row', sup_row, a1=-68, kind='table', gx=0.26, r=0.022, pull=(0.15, -0.14))
reg('door-row', sup_row, a1=-14, kind='door', gx=0.13, r=0.017, L=0.24, w1=-3.0, swing=0.0, pull=(0.20, -0.20), turn=(0, 0), az=38)
PAT7B['ring-row-elev'] = (lambda f: lambda t, C, cal: (lambda d: {**d, 'gear': lambda G: (d['gear'](G), pbox(G, -0.30, 0.12, 0.45))})(f(t, C, cal)))(PAT7B['ring-row-elev'])

# ================================================================================================ Liegestütze
def flat_w(z): return z + 0.036
def pushup(t, C, cal, gx=0.27, fdir=(0.05, -1, 0), deep=0.175, ahead=0.05, phi=(0.42, 0.10), hz_=0.0, fz=0.0, kind='floor', yaw=(0, 0), az=38, pole=(0.62, 1.0), kneel=False, shx=0.0, tx=0.03, pr=(0.25, -0.05), r=0.016, turn=(0, 0), neck=0.86, sag=0.0):
    """Brett dreht um die Zehen. deep = Schulterhöhe unten über der Handfläche, ahead = Schulter unten so weit vor der Hand (m)."""
    s = ease(t); grip = kind in ('ring', 'par'); wr = 0.05 if grip else 0.036; yb = 0.0
    def bod(a, k):
        p = lerp(phi[0], phi[1], k)
        if kneel:
            P = C.torso(A3(0, 0, 0), a, a, a, a * neck); D, B = ld(a)
            for S in 'LR': P['leg' + S] = {'thigh': nrm(-D * 0.427 - B * 0.022 + X * SX[S] * 0.03), 'shin': nrm((0, 1.0, 0.12)), 'pole': B, 'foot': (nrm((0, 1.0, 0.25)), nrm((0, 0.25, -1.0))), 'toe': (nrm((0, 1.0, 0.25)), nrm((0, 0.25, -1.0)))}
            clav(P, a, 0, lerp(pr[0], pr[1], k)); M = C.K.solve(P); kn = C.K.world(M, 'thighL'); return shift(P, A3(0, -kn[1], 0.058 - kn[2]))
        return line_body(C, a, toe_ank(yb, p, fz), tx=tx, neck=a * neck, feet='toes', phi=p, pr=lerp(pr[0], pr[1], k))
    zt = hz_ + deep; f1 = lambda a: mid(C.shoulders(bod(a, 1))[0])[2] - zt; A1 = bis(f1, R_(20), R_(120)); m1 = mid(C.shoulders(bod(A1, 1))[0])
    hx = gx; hy = m1[1] + ahead; W = C.ARM * 0.985 + (C.K.GR if grip else 0)
    def d0(a): q = C.shoulders(bod(a, 0))[0]['L']; return np.linalg.norm(q + X * shx * 0 - A3(hx, hy, hz_ + (0 if grip else wr))) - W
    A0 = bis(d0, A1, R_(10)); a = lerp(A0, A1, s); P = bod(a, s); sh, _ = C.shoulders(P); D, B = ld(a); grips = []
    if t in (0, 1): pushup.info = (math.degrees(A0), math.degrees(A1))
    for S in 'LR':
        sx = SX[S]; pl = X * sx * pole[0] - D * pole[1] - B * 0.3; g = A3(sx * hx, hy, hz_)
        if grip: w_ = R_(lerp(turn[0], turn[1], s)); hold(C, P, S, sh[S], g, rot_z(FW, sx * w_), RING_TUBE if kind == 'ring' else r, pl, rot_z(X * sx, sx * w_), grips)
        else: flat(P, S, g + UP * wr, (sx * fdir[0], fdir[1], fdir[2]), UP, pl)
    def gear(G):
        if kind == 'ring':
            for S, g, ax, _r in grips: ring_at(G, g, ax, UP, 0.42)
        if kind == 'par':
            for sd in (-1, 1):
                x = sd * hx; G.cyl(A3(x, hy - 0.17, hz_), A3(x, hy + 0.17, hz_), r, 'chrome', 'grip', 16)
                for e in (-1, 1): G.cyl(A3(x, hy + e * 0.13, 0), A3(x, hy + e * 0.13, hz_), 0.012, 'steel', 'none', 12, rec=False); G.box((x, hy + e * 0.13, 0.01), (0.16, 0.05, 0.02), None, 'frame', 'none', 0.004, rec=False)
        if kind == 'box': pbox(G, hy - 0.46, hy + 0.06, hz_, 0.80)
        if fz > 0.1: pbox(G, yb - 0.16, yb + 0.30, fz, 0.62)
    return dict(P=P, gear=gear, grips=grips, az=az)
reg('pushup', pushup)
reg('knee-pushup', pushup, kneel=True)
reg('incline-pushup', pushup, kind='box', hz_=0.45, gx=0.26, deep=0.20)
reg('decline-pushup', pushup, fz=0.40)
reg('diamond-pushup', pushup, gx=0.055, fdir=(-0.55, -1, 0), pole=(0.75, 0.9), deep=0.20, ahead=0.12)
reg('deficit-pushup', pushup, kind='par', hz_=0.17, gx=0.28, deep=0.10)
reg('ring-pushup', pushup, kind='ring', hz_=0.19, gx=0.26, deep=0.13, turn=(28, 5))
