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
        if legs == 'band' and S == 'R': th = nrm((sx * 0.02, -0.66, -0.8)); sn = nrm((0.10, -0.14, -0.85)); f = nrm((0, -0.80, -0.55)); fz = nrm((0, -0.55, 0.80))
        P['leg' + S] = {'thigh': th, 'shin': sn, 'pole': UP if legs == 'L' else FW, 'foot': (f, fz), 'toe': (f, fz)}
    clav(P, a2, lerp(el[0], el[1], s)); sh, _ = C.shoulders(P); zt = PU_Z
    y0 = 0.07 if legs == 'band' else 0.03; D = C.ARM * 0.987 + C.K.GR * (0.6 if kind == 'false' else 1); top = A3(0, y0, zt - math.sqrt(D * D - (gx - sh['L'][0]) ** 2 - y0 * y0))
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
            q = ft + A3(0, -0.04, -0.075)
            for e in (-1, 1): G.cyl(A3(0.0 + e * 0.03, -0.022, zt - 0.01), q + X * e * 0.055, 0.0085, 'cable', 'none', 10, rec=False)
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
    s = ease(t); ank = A3(0, 0, foot_z + 0.086); A1 = R_(a1); flat_ = kind == 'door'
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
        else: hold(C, P, S, sh[S], q, nrm(orth(-D * math.cos(w_) + X * sx * math.sin(w_), u1)) if kind == 'ring' else UP, r, pole, X * sx * math.cos(w_) + D * math.sin(w_), grips)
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
# ================================================================================================ Einarmig / Archer an der Stange
def archer_pullup(t, C, cal):
    s = ease(t); a = R_(lerp(0, -8, s)); P = C.torso(A3(0, 0, 0), a, a, R_(lerp(0, -12, s)), 0.0); gx = 0.52; zt = PU_Z
    for S in 'LR': sx = SX[S]; f = nrm((0, -0.25, -0.97)); fz = nrm((0, -0.97, 0.25)); P['leg' + S] = {'thigh': nrm((sx * 0.05, -0.05, -1.0)), 'shin': nrm((sx * 0.02, 0.14, -1.0)), 'pole': FW, 'foot': (f, fz), 'toe': (f, fz)}
    clav(P, a, lerp(0.25, 0.02, s)); sh, _ = C.shoulders(P); D = C.ARM * 0.987 + C.K.GR; z0 = math.sqrt(D * D - (gx - sh['L'][0]) ** 2)
    shift(P, vlerp((0, 0.02, zt - z0), (-0.165, 0.17, zt - 0.06), s) - mid(sh)); sh, _ = C.shoulders(P); grips = []
    hold(C, P, 'R', sh['R'], A3(-gx, 0, zt), X, 0.016, vlerp((-0.8, -0.3, -0.5), (-0.55, 0.12, -1.0), smooth(0, 0.6, s)), BK, grips); hold(C, P, 'L', sh['L'], A3(gx, 0, zt), X, 0.016, (0.3, 0.2, -1.0), BK, grips)
    return dict(P=P, gear=lambda G: pu_rack(G, 0.80), grips=grips, view='front', on_side='r')
reg('archer-pullup', archer_pullup)
def oap(t, C, cal):
    s = ease(1 - t); a = R_(lerp(0, -9, s)); P = C.torso(A3(0, 0, 0), a, a, R_(lerp(0, -14, s)), R_(-4)); zt = PU_Z
    for S in 'LR': sx = SX[S]; f = nrm((0, 0.35, -0.95)); fz = nrm((0, -0.95, -0.3)); P['leg' + S] = {'thigh': nrm((sx * 0.05, -0.16, -1.0)), 'shin': nrm((0, 0.6, -0.85)), 'pole': FW, 'foot': (f, fz), 'toe': (f, fz)}
    clav(P, a, lerp(0.28, 0.0, s), sides='R'); clav(P, a, 0.0, sides='L'); sh, _ = C.shoulders(P); g = A3(-0.10, 0, zt); D = C.ARM * 0.987 + C.K.GR
    shift(P, vlerp((-0.12, 0.03, zt - math.sqrt(D * D - 0.02 ** 2 - 0.03 ** 2)), (-0.18, 0.20, zt - 0.09), s) - sh['R']); sh, _ = C.shoulders(P); grips = []
    hold(C, P, 'R', sh['R'], g, X, 0.016, vlerp((-0.8, -0.3, -0.5), (-0.45, 0.0, -1.0), smooth(0, 0.6, s)), BK, grips); loose(P, 'L', (0.10, -0.06, -1.0), (0.03, -0.22, -1.0))
    return dict(P=P, gear=pu_rack, grips=grips, on_side='r')
reg('oap-neg', oap)

# ================================================================================================ Brett mit Ringen: Arm fest zum Körper vorgegeben, Neigung folgt aus der Gurtlänge (Curl, Trizeps, Fly)
def ringboard(t, C, cal, sup, a0, arm_, L=1.6, u1=(0, 0, 1.0), az=38, vis=0.5, neck=0.85, rng=(-40, 40), phi=0.35, swing=None):
    """arm_(s, B, D, sx) → (Oberarm, Unterarm, Griffachse, Handrücken, Pol). Ringe pendeln um feste Aufhängepunkte."""
    s = ease(t); ank = A3(0, 0, 0.086) if sup else toe_ank(0, phi)
    def cfgn(a, k):
        P = line_body(C, a, ank, neck=a * neck, feet='heel' if sup else 'toes', phi=phi, pr=0.15 if not sup else 0.05); sh, _ = C.shoulders(P); D, B = ld(a); o = {}
        for S in 'LR':
            u, f, ax, hz, pl = arm_(k, B, D, SX[S]); u = nrm(u); f = nrm(f); o[S] = (sh[S] + u * C.LU + f * (C.LF + C.K.GR), u, f, ax, hz, pl)
        return P, sh, o
    _, _, o0 = cfgn(R_(a0), 0.0); anc = o0['L'][0] + nrm(u1) * L; f = lambda a: np.linalg.norm(cfgn(a, s)[2]['L'][0] - anc) - L
    if s < 1e-4: a = R_(a0)
    else:
        xs = [R_(a0 + d) for d in np.linspace(0, rng[1], 40)] ; ys = [f(x) for x in xs]; a = None
        for i in range(39):
            if (ys[i] > 0) != (ys[i + 1] > 0) and (i or abs(ys[0]) > 1e-6): a = bis(f, xs[i], xs[i + 1], 24); break
        if a is None: a = xs[int(np.argmin(np.abs(ys)))]
    ringboard.info = (math.degrees(a), f(a)); P, sh, o = cfgn(a, s); grips = []
    for S in 'LR': g, u, f_, ax, hz, pl = o[S]; setarm(P, S, fist=True, uarm=u, farm=f_, hdir=f_, hz=orth(hz, f_), pole=pl, roll=0.45); grips.append((S, g, nrm(ax), RING_TUBE))
    def gear(G):
        for S, g, ax, _r in grips: q = anc * A3(SX[S], 1, 1); ring_at(G, g, ax, nrm(q - g), vis)
    return dict(P=P, gear=gear, grips=grips, az=az)
def _arm_curl(k, B, D, sx):
    u = nrm(B * 0.97 + D * 0.24 + X * sx * 0.02); v = orth(D, u); th = R_(lerp(6, 122, k)); f = u * math.cos(th) + v * math.sin(th); return u, f, X, -(v * math.cos(th) - u * math.sin(th)), -v
reg('ring-curl', ringboard, sup=True, a0=-56, arm_=_arm_curl, L=1.5, u1=(0, -0.20, 1.0), az=142, rng=(0, 40))
def _arm_tri(k, B, D, sx):
    u = nrm(B * 0.84 + D * 0.54 + X * sx * 0.03); v = orth(D, u); th = R_(lerp(6, 104, k)); f = u * math.cos(th) + v * math.sin(th); return u, f, X, v * math.cos(th) - u * math.sin(th), -v
reg('ring-tri-ext', ringboard, sup=False, a0=50, arm_=_arm_tri, L=1.5, rng=(0, 38))
def _arm_fly(k, B, D, sx):
    ph = R_(lerp(8, 74, k)); r = B * math.cos(ph) + X * sx * math.sin(ph); tg = B * math.sin(ph) - X * sx * math.cos(ph); e = R_(13); r = nrm(r - D * 0.10)
    u = r * math.cos(e) - tg * math.sin(e); f = r * math.cos(e) + tg * math.sin(e); return u, f, D, -tg, -tg
reg('ring-fly', ringboard, sup=False, a0=58, arm_=_arm_fly, L=1.8, rng=(0, 38))

# ================================================================================================ Archer-Ring-Rudern: linker Arm (vorn im Bild) zieht, rechter öffnet gestreckt zur Seite
def archer_row(t, C, cal):
    d = sup_row(t, C, cal, a1=-52); P = d['P']; s = ease(t); sh, _ = C.shoulders(P); gl = d['grips'][0][1]; L = 1.7; x0 = -0.24
    anc = A3(x0, gl[1], gl[2] + L); RD = C.ARM * 0.985 + C.K.GR
    pos = lambda x: A3(x, gl[1], anc[2] - math.sqrt(L * L - (x - x0) ** 2))
    f = lambda x: np.linalg.norm(pos(x) - sh['R']) - RD; x = x0 if f(x0) > -1e-3 else bis(f, x0, -1.0); g = pos(x); grips = [d['grips'][0]]; Db = nrm(P['chest'][0]); Bb = P['chest'][1]
    k = smooth(0, 0.7, s); hold(C, P, 'R', sh['R'], g, nrm(Db), RING_TUBE, -X * (1 - k) * 0.6 - Bb * k - Db * 0.4, vlerp(-X, -Bb * -1.0 * 0 - X * 0.2 + Bb * 0.9, k), grips)
    def gear(G):
        ring_at(G, gl, grips[0][2], UP, 0.55); ring_at(G, g, grips[1][2], nrm(anc - g), 0.55)
    return {**d, 'gear': gear, 'grips': grips, 'on_side': 'l'}
reg('ring-archer-row', archer_row)
def face_pull(t, C, cal):
    return sup_row(t, C, cal, a1=-34, gx=lerp(0.20, 0.36, ease(t)), pull=(0.17, 0.12), turn=(75, 15), pole1=(1.0, 0.25), w1=-0.12, pr=(0.18, -0.15))
reg('ring-face-pull', face_pull)

# ================================================================================================ Liegestütz-Sonderformen
def yawP(P, w, c):
    o = {}; r = lambda v: rot_z(v, w)
    for k, v in P.items():
        if k == 'pelvis': o[k] = (c + r(v[0] - c), r(v[1]), r(v[2]))
        elif isinstance(v, tuple): o[k] = tuple(r(x) for x in v)
        else: o[k] = {q: (tuple(r(x) for x in y) if isinstance(y, tuple) else r(y)) for q, y in v.items()}
    return o
def archer_pu(t, C, cal):
    s = ease(t); hx = 0.43; phi = lerp(0.42, 0.10, s); zt = 0.165; W = C.ARM * 0.985
    def bod(a, k): p = lerp(0.42, 0.10, k); P = line_body(C, a, toe_ank(0, p), tx=0.09, neck=a * 0.86, phi=p, pr=lerp(0.25, 0.0, k)); return yawP(P, R_(-10.5) * k, A3(0, 0, 0))
    A1 = bis(lambda a: mid(C.shoulders(bod(a, 1))[0])[2] - zt, R_(20), R_(120)); s1, _ = C.shoulders(bod(A1, 1)); hy = float(s1['R'][1]) + 0.05
    A0 = bis(lambda a: np.linalg.norm(C.shoulders(bod(a, 0))[0]['L'] - A3(hx, hy, 0.036)) - W, A1, R_(10)); P = bod(lerp(A0, A1, s), s); sh, _ = C.shoulders(P)
    if t in (0, 1): archer_pu.info = (sh, hy, np.linalg.norm(sh['L'] - A3(hx, hy, 0.036)) / C.ARM)
    flat(P, 'R', A3(-hx, hy, 0.036), (-0.15, -1, 0), UP, A3(-0.35, 1.0, 0.1)); flat(P, 'L', A3(hx, hy, 0.036), (lerp(0.15, 0.7, s), -1, 0), UP, A3(0.3, 0.9, 0.5))
    return dict(P=P, gear=lambda G: None, grips=[], on_side='r')
reg('archer-pushup', archer_pu)
reg('pseudo-planche-pu', pushup, gx=0.25, fdir=(0.95, -0.35, 0), ahead=0.27, deep=0.18, phi=(0.75, 0.55), pole=(0.35, 1.0))
def wall_pu(t, C, cal):
    s = ease(t); yw = -0.62; zh = 1.24; gx = 0.25; dep = 0.235; bod = lambda a, k: line_body(C, a, toe_ank(0, lerp(1.15, 0.95, k)), neck=a * 0.35, phi=lerp(1.15, 0.95, k), pr=lerp(0.25, 0.0, k))
    A1 = bis(lambda a: yw + dep - mid(C.shoulders(bod(a, 1))[0])[1], R_(1), R_(60)); W = C.ARM * 0.985; w = A3(gx, yw + 0.036, zh)
    A0 = bis(lambda a: np.linalg.norm(C.shoulders(bod(a, 0))[0]['L'] - w) - W, A1, R_(-10)); P = bod(lerp(A0, A1, s), s)
    if t in (0, 1): wall_pu.info = (math.degrees(A0), math.degrees(A1))
    for S in 'LR': sx = SX[S]; flat(P, S, A3(sx * gx, yw + 0.036, zh), (sx * 0.1, 0, 1), BK, A3(sx * 0.62, 0.2, -1.0))
    def gear(G): G.box((0, yw - 0.06, 0.95), (1.1, 0.12, 1.90), None, 'plate', 'plate', 0.004); G.box((0, yw - 0.06, 0.03), (1.12, 0.135, 0.06), None, 'acc', 'none', 0.0, rec=False)
    return dict(P=P, gear=gear, grips=[])
reg('wall-pushup', wall_pu)
def pike(t, C, cal, a=(134, 142), sh0=(0.33, 0.43), sh1=(0.0, 0.275), ay=0.835, az_=0.0, gx=0.25, phi=0.30):
    s = ease(t); A = R_(lerp(a[0], a[1], s)); P = C.torso(A3(0, 0, 0), A, A, A + 0.03, A - R_(lerp(0, 14, s))); D, B = ld(A); clav(P, A, lerp(0.30, 0.12, s), 0.1); ank = toe_ank(ay, phi, az_)
    for S in 'LR': sx = SX[S]; P['leg' + S] = {'ankle': ank + X * sx * 0.12, 'pole': A3(sx * 0.1, -1.0, -0.3), 'foot': (A3(0, -math.sin(phi), -math.cos(phi)), A3(0, -math.cos(phi), math.sin(phi))), 'toe': TOE}
    sh, _ = C.shoulders(P); shift(P, vlerp((0, *sh0), (0, *sh1), s) - mid(sh)); sh, M = C.shoulders(P)
    for S in 'LR': sx = SX[S]; flat(P, S, A3(sx * gx, 0, 0.036), (sx * -0.1, -1, 0), UP, A3(sx * 0.65, 0.9, 0.2))
    if t in (0, 1): pike.info = (np.linalg.norm(sh['L'] - A3(gx, 0, 0.036)) / C.ARM, np.linalg.norm(M['thighL'][:3, 3] - ank - X * 0.12) / (C.L['thighL'] + C.L['shinL']), C.K.world(M, 'head'))
    def gear(G):
        if az_ > 0.1: pbox(G, ay - 0.16, ay + 0.30, az_, 0.62)
    return dict(P=P, gear=gear, grips=[])
reg('pike-pushup', pike)
reg('pike-pushup-elev', pike, a=(160, 166), sh0=(0.14, 0.51), sh1=(-0.03, 0.31), ay=0.79, az_=0.42)
def bench_dip(t, C, cal):
    s = ease(t); top = 0.45; w = A3(0, 0, top + 0.036); a = R_(lerp(3, 6, s)); P = C.torso(A3(0, 0, 0), a, a, a, 0.0); clav(P, a, lerp(0.0, 0.22, s), 0.0); sh, _ = C.shoulders(P); gx = 0.23
    shift(P, vlerp((0, -0.10, w[2] + math.sqrt((C.ARM * 0.985) ** 2 - 0.10 ** 2 - (gx - 0.185) ** 2)), (0, -0.235, w[2] + 0.235), s) - mid(sh))
    for S in 'LR': sx = SX[S]; f = nrm((0, -0.55, 0.84)); P['leg' + S] = {'ankle': A3(sx * 0.12, -0.775, 0.084), 'pole': A3(sx * 0.1, -0.2, 1.0), 'foot': (f, nrm((0, 0.84, 0.55))), 'toe': (f, nrm((0, 0.84, 0.55)))}; flat(P, S, A3(sx * gx, 0, w[2]), (0, -0.92, -0.30), UP, A3(sx * 0.12, 1.0, 0.1))
    def gear(G):
        yc = 0.115; G.box((0, yc, top - 0.035), (1.20, 0.30, 0.07), None, 'pad', 'bench', 0.012); G.box((0, yc, top - 0.09), (1.10, 0.12, 0.04), None, 'frame', 'bench', 0.004)
        for sd in (-1, 1): G.box((sd * 0.46, yc, (top - 0.11) / 2), (0.07, 0.07, top - 0.11), None, 'frame', 'bench', 0.004); G.box((sd * 0.46, yc, 0.015), (0.08, 0.46, 0.03), None, 'frame', 'bench', 0.004); [G.box((sd * 0.46, yc + e * 0.2, 0.032), (0.084, 0.05, 0.006), None, 'acc', 'none', 0.0, rec=False) for e in (-1, 1)]
    return dict(P=P, gear=gear, grips=[])
reg('bench-dip', bench_dip)

# ================================================================================================ Tuck L-Sit, Pistol an Ringen, Bulgarische Kniebeuge
def tuck(t, C, cal):
    s = ease(t); gz = 0.32; gx = 0.25; a = R_(lerp(8, 14, s)); P = C.torso(A3(0, 0, 0), a, a, a + R_(6), R_(2)); clav(P, a, lerp(0.18, -0.10, s), 0.08); sh, _ = C.shoulders(P); D = C.ARM * lerp(0.975, 0.99, s) + C.K.GR; y0 = lerp(-0.02, -0.07, s)
    shift(P, A3(0, y0, gz + math.sqrt(D * D - y0 * y0 - (gx - 0.185) ** 2)) - mid(sh)); sh, M = C.shoulders(P); grips = []
    for S in 'LR':
        sx = SX[S]; hip = M['thigh' + S][:3, 3]; a0 = A3(sx * 0.10, hip[1] - 0.36, 0.10); th = nrm((sx * 0.03, -0.80, 0.62)); kn = hip + th * C.L['thighL']; a1 = kn + nrm((0, 0.42, -1.0)) * C.L['shinL']; k = s; an = vlerp(a0, a1 * A3(0, 1, 1) + X * sx * 0.09, k); f = nrm(vlerp((0, -0.75, -0.66), (0, -0.85, -0.50), k)); fz = nrm(orth(UP * 0.8 + FW * 0.4, f))
        P['leg' + S] = {'ankle': an, 'pole': A3(sx * 0.12, -0.5, 1.0), 'foot': (f, fz), 'toe': (nrm(vlerp(FW, f, k)), UP if k < 0.05 else fz)}; hold(C, P, S, sh[S], A3(sx * gx, 0, gz), FW, 0.018, (sx * 0.2, 1.0, 0.1), X * sx, grips)
    def gear(G):
        for sd in (-1, 1):
            x = sd * gx; G.cyl(A3(x, -0.20, gz), A3(x, 0.20, gz), 0.018, 'chrome', 'grip', 16)
            for e in (-1, 1): G.cyl(A3(x, e * 0.16, 0.02), A3(x, e * 0.16, gz), 0.014, 'frame', 'none', 12, rec=False); G.box((x, e * 0.16, 0.012), (0.24, 0.06, 0.024), None, 'frame', 'none', 0.004, rec=False); G.box((x, e * 0.16, 0.012), (0.03, 0.064, 0.026), None, 'acc', 'none', 0.0, rec=False)
    return dict(P=P, gear=gear, grips=grips)
reg('tuck-lsit', tuck)
def ring_pistol(t, C, cal):
    s = ease(t); an = A3(-0.07, 0.0, 0.069); a = R_(lerp(3, 40, s)); Hh = vlerp((0, 0.035, 0.845), (0, 0.245, 0.345), s); P = C.torso(A3(0, 0, 0), a, a, a + R_(3) * s, a * 0.45); clav(P, a, 0, 0.2); shift(P, Hh)
    P['legR'] = {'ankle': an, 'pole': A3(-0.12, -1.0, 0.1), 'foot': FOOT, 'toe': TOE}; th = nrm(vlerp((0.03, -0.60, -0.80), (0.02, -1.0, 0.05), s)); f = nrm(np.cross(X, th)); f = f if f @ (UP + FW) > 0 else -f; ft = nrm(f + th * 0.35); P['legL'] = {'thigh': th, 'shin': nrm(th + UP * 0.04), 'pole': f, 'foot': (ft, nrm(orth(-th, ft))), 'toe': (ft, nrm(orth(-th, ft)))}
    sh, _ = C.shoulders(P); grips = []; gp = A3(0, -0.49, 1.10)
    if t in (0, 1): ring_pistol.info = np.linalg.norm(gp + X * 0.2 - sh['L']) / (C.ARM + C.K.GR)
    for S in 'LR': sx = SX[S]; hold(C, P, S, sh[S], gp + X * sx * 0.20, nrm((sx * 0.5, -0.85, 0)), RING_TUBE, (sx * 0.5, 0.25, -1.0), X * sx * 0.85 + BK * -0.5, grips)
    def gear(G):
        for S, g, ax, _r in grips: ring_at(G, g, ax, UP, 0.45)
    return dict(P=P, gear=gear, grips=grips, on_side='r', plant=[('legR', an, 0.02)])
reg('ring-pistol', ring_pistol)
def cross_bench(G, yc, top=0.45, x=0.0, L=1.10, w=0.30):
    """Flachbank quer (lange Seite entlang X)."""
    G.box((x, yc, top - 0.035), (L, w, 0.07), None, 'pad', 'bench', 0.012); G.box((x, yc, top - 0.09), (L * 0.92, 0.12, 0.04), None, 'frame', 'bench', 0.004)
    for sd in (-1, 1):
        G.box((x + sd * L * 0.4, yc, (top - 0.11) / 2), (0.07, 0.07, top - 0.11), None, 'frame', 'bench', 0.004); G.box((x + sd * L * 0.4, yc, 0.015), (0.08, 0.46, 0.03), None, 'frame', 'bench', 0.004)
        for e in (-1, 1): G.box((x + sd * L * 0.4, yc + e * 0.2, 0.032), (0.084, 0.05, 0.006), None, 'acc', 'none', 0.0, rec=False)
def bss(t, C, cal):
    s = ease(t); top = 0.43; an = A3(-0.10, -0.42, 0.069); al = A3(0.10, 0.47, top + 0.055); a = R_(lerp(6, 20, s)); P = C.torso(vlerp((0, -0.12, 0.785), (0, -0.015, 0.47), s), a, a, a, a * 0.35)
    P['legR'] = {'ankle': an, 'pole': A3(-0.10, -1.0, 0.15), 'foot': FOOT, 'toe': TOE}; f = nrm((0, 0.97, -0.12)); P['legL'] = {'ankle': al, 'pole': A3(0.05, -0.8, -0.75), 'foot': (f, nrm((0, -0.12, -0.97))), 'toe': (f, nrm((0, -0.12, -0.97)))}
    sh, _ = C.shoulders(P); grips = []
    for S in 'LR': sx = SX[S]; g = sh[S] + nrm((sx * 0.17, 0.0, -1.0)) * (C.ARM * 0.985 + C.K.GR); hold(C, P, S, sh[S], g, FW, DB_HANDLE_R, (sx * 0.3, 1.0, 0), X * sx, grips)
    def gear(G):
        cross_bench(G, 0.58, top, 0.0, 1.0, 0.32)
        for _, g, ax, _r in grips: G.dumbbell(g, ax)
    return dict(P=P, gear=gear, grips=grips, on_side='r', plant=[('legR', an, 0.02)])
reg('db-bss', bss)
