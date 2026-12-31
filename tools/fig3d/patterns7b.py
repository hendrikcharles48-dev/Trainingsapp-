# Satzwerk-Figuren 7b: Ringe, Klimmzüge, Rudern, Liegestütze, Dips, Freihantel (Ablauf: ANLEITUNG-AGENT.md)
# Blick wie in der App: aufrecht/bäuchlings az=38 (Person schaut nach rechts), rücklings (Bank, Ring-Rudern) az=142 (Kopf rechts).
from patterns6 import *
from patterns7a import p_rowwide
from gear import DB
PAT7B = {}
def dL(): return max(0.0, DB_HANDLE_L / 2 + 0.004 + DB['L'] - 0.175)   # Hantel länger als Standard: Hände entsprechend weiter auseinander
def dR(): return max(0.0, DB['R'] - 0.085)                              # Hantelkopf dicker als Standard
ON = {k: v.split(',') for k, v in (x.split(':') for x in '''
ring-dip:chest,triceps ring-pushup:chest,triceps ring-row:upperback,lats ring-pullup:lats,upperback ring-pistol:quads,glutes ring-tri-ext:triceps tuck-lsit:abs db-bss:quads,glutes dead-hang:forearms active-hang:lats,upperback 
scap-pull:lats,upperback neg-pullup:lats,biceps band-pullup:lats,biceps chinup:lats,biceps neutral-pullup:lats,biceps wide-pullup:lats,upperback lsit-pullup:lats,abs archer-pullup:lats,biceps oap-neg:lats,biceps 
false-grip-hang:forearms table-row:upperback,lats door-row:upperback,lats inverted-row:upperback,lats ring-row-incline:upperback,lats ring-row-elev:upperback,lats ring-archer-row:upperback,lats ring-face-pull:rdelt,upperback 
db-row:lats,upperback db-row-pair:upperback,lats db-chest-row:upperback,lats db-rear-row:rdelt,upperback bb-row:upperback,lats pendlay-row:upperback,lats tbar-row:lats,upperback seal-row:upperback,lats kelso-shrug:upperback kelso-shrug-db:upperback kelso-shrug-cable:upperback pushup:chest,triceps 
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
        d = f(t, C, cal, **k); d.setdefault('contacts', []); d.setdefault('measure', []); d.setdefault('view', 'side'); d.setdefault('az', 38); d['on'] = ON[i]
        M = C.K.solve(d['P'])
        for S in 'LR':       # Ellbogenspitze immer aus der Beugung ableiten (IK-Pol kippt bei stark gebeugtem Arm um, dann verdreht sich das Netz)
            a = d['P'].get('arm' + S)
            if not a or not ('uarm' in a or 'grip' in a or 'hand' in a): continue
            du, df = M['uarm' + S][:3, 1].copy(), M['farm' + S][:3, 1].copy(); v = du - df + 0.15 * orth(a.get('pole', BK), nrm(du + df)); hz = orth(a.get('hz', v), df)
            if 'grip' in a: a['hand_t'] = a.pop('grip') - nrm(a['hdir']) * C.K.GR
            elif 'hand' in a: a['hand_t'] = a.pop('hand')
            a.update(uarm=du, farm=df, pole=v, roll=a.get('roll', 0.4) * smooth(-0.95, -0.1, float(np.dot(orth(v, df), hz)))); a.setdefault('hdir', df)
        return d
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
def flat(P, S, w, fdir, up=UP, pole=BK, roll=0.4): setarm(P, S, hand=np.asarray(w, float), hdir=nrm(fdir), hz=nrm(up) + nrm(fdir), pole=np.asarray(pole, float), roll=roll)
def loose(P, S, u, f=None, hz=None, hd=None):
    f = u if f is None else f; setarm(P, S, uarm=nrm(u), farm=nrm(f), hdir=nrm(f if hd is None else hd), hz=X * SX[S] if hz is None else hz, pole=BK)
def shift(P, v): p = P['pelvis']; P['pelvis'] = (p[0] + v, p[1], p[2]); return P
def mid(sh): return A3(0, *((sh['L'] + sh['R']) / 2)[1:])
def stand(C, P, ank=None, pole=None): return C.legs_flat(P, ank, pole or {S: FW for S in 'LR'})

RING = RING_R + RING_TUBE
def ring_at(G, g, ax, up, vis=0.62):
    vis = vis * 0.6   # Gurte kurz, damit die Person groß im Bild bleibt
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
    """Zwei Holme mit kurzer Halterung (keine Standsäulen: die Person bleibt groß im Bild, wie in der App)."""
    for sd in (-1, 1):
        x = sd * gx; G.cyl(A3(x, 0.30, gz), A3(x, -0.20, gz), r, 'chrome', 'grip', 18); G.cyl(A3(x, -0.20, gz), A3(x, -0.206, gz), r * 1.15, 'acc', 'none', 18, rec=False); G.box((x, 0.31, gz - 0.02), (0.06, 0.05, 0.14), None, 'frame', 'rack', 0.006)
    G.box((0, 0.335, gz - 0.02), (2 * gx + 0.06, 0.04, 0.08), None, 'frame', 'rack', 0.004)
def dip(t, C, cal, kind='bar', gx=0.29, gz=1.30, deep=1.0, lean=(6, 27), top=-0.01, bot=(-0.20, 0.30), turn=(0, 0), el=(0.0, 0.0), rev=False, on=None):
    s = ease(1 - t if rev else t) * deep; a = R_(lerp(lean[0], lean[1], s)); a2 = a + R_(lerp(1, 5, s)); P = C.torso(A3(0, 0, 0), a, a, a2, a * 0.35)
    bend = lerp(0.42, 0.75, s)
    for S in 'LR':
        sx = SX[S]; f = nrm((0, 0.45, -0.9)); P['leg' + S] = {'thigh': nrm((sx * 0.05, 0.10, -1.0)), 'shin': nrm((0, bend, -0.85)), 'pole': FW, 'foot': (f, nrm((0, -0.9, -0.45))), 'toe': (f, nrm((0, -0.9, -0.45)))}
    clav(P, a2, lerp(el[0], el[1], s), 0.10); sh, _ = C.shoulders(P); D = C.ARM * 0.988 + C.K.GR; z0 = math.sqrt(D * D - (gx - sh['L'][0]) ** 2 - top * top)
    T = vlerp((0, top, gz + z0), (0, bot[0], gz + bot[1]), s); shift(P, T - mid(sh)); sh, _ = C.shoulders(P); grips = []
    for S in 'LR':
        sx = SX[S]; g = A3(sx * gx, 0, gz); w = R_(lerp(turn[0], turn[1], s)); ax = X if kind == 'straight' else rot_z(FW, sx * w)
        pole = A3(sx * 0.22, 1.0, 0.15); hz = FW + UP * 0.2 if kind == 'straight' else rot_z(X * sx, sx * w)
        hold(C, P, S, sh[S], g, ax, RING_TUBE if kind == 'ring' else 0.02, pole, hz, grips)
    def gear(G):
        if kind == 'ring':
            for S, g, ax, _r in grips: ring_at(G, g, ax, UP, 0.50)
        elif kind == 'bar': dip_station(G, gz, gx)
        else:
            G.cyl(A3(-0.62, 0, gz), A3(0.62, 0, gz), 0.02, 'chrome', 'grip', 18)
            for sd in (-1, 1): G.box((sd * 0.62, 0, gz - 0.03), (0.05, 0.07, 0.12), None, 'frame', 'rack', 0.006)
    return dict(P=P, gear=gear, grips=grips)
reg('ring-dip', dip, kind='ring', gx=0.27, turn=(18, 0))
reg('rto-ring-dip', dip, kind='ring', gx=0.27, turn=(72, 0))
reg('ring-support', dip, kind='ring', gx=0.26, turn=(5, 45), lean=(4, 2), bot=(-0.01, 0.575), el=(0.22, -0.05))
reg('dip', dip)
reg('neg-dip', dip, rev=False)
reg('dip-support', dip, lean=(4, 2), bot=(-0.01, 0.575), el=(0.24, -0.05))
reg('straight-bar-dip', dip, kind='straight', gx=0.25, gz=1.25, lean=(16, 38), top=-0.03, bot=(-0.17, 0.27))

# ================================================================================================ Hängen / Klimmzüge
def pu_rack(G, w=0.60, z=PU_Z):
    """Nur Stange mit kurzer Halterung wie im App-Bild (keine Pfosten, sonst wird die Figur im Bild klein)."""
    G.cyl(A3(-w, 0, z), A3(w, 0, z), 0.018, 'chrome', 'grip', 18)
    for sd in (-1, 1): G.box((sd * w, 0, z + 0.03), (0.05, 0.07, 0.12), None, 'frame', 'rack', 0.006)
def hang(t, C, cal, kind='over', gx=0.33, end=(0.215, -0.075), lean=(0, -9, -14), el=(0.25, 0.0), legs='bent', pole1=None, rev=False, turn=(0, 0), amp=1.0, w=0.60, sway=0.0, view='side', az=38):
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
            q = ft + A3(0, -0.015, -0.072)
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
reg('wide-pullup', hang, gx=0.47, end=(0.17, -0.09), pole1=(0.35, 0.05, -1.0), w=0.66)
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
                x = sd * 0.72; G.box((x, g1[1], g1[2] / 2 + 0.06), (0.06, 0.06, g1[2] + 0.12), None, 'frame', 'rack', 0.006); G.box((x, g1[1], 0.03), (0.07, 0.50, 0.06), None, 'frame', 'rack', 0.006)
                for e in (-1, 1): G.box((x, g1[1] + e * 0.23, 0.03), (0.074, 0.06, 0.064), None, 'acc', 'none', 0.0, rec=False)
        elif kind == 'table':
            c = g1 + A3(0, -0.40, 0.0); G.box(c, (1.30, 0.80, 0.036), None, 'pad', 'plate', 0.008); G.box(c - UP * 0.03, (1.1, 0.6, 0.03), None, 'frame', 'none', 0.004, rec=False)
            for sx_ in (-1, 1):
                for sy in (-0.74, -0.06): G.cyl(A3(sx_ * 0.58, g1[1] + sy, 0), A3(sx_ * 0.58, g1[1] + sy, g1[2]), 0.02, 'frame', 'rack', 14)
        elif kind == 'door':
            yd = anc[1]; G.box((0, yd - 0.40 + 0.06, 0.93), (0.04, 0.80, 1.86), None, 'frame', 'plate', 0.004)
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
def pushup(t, C, cal, gx=0.27, fdir=(0.05, -1, 0), deep=0.19, ahead=0.10, phi=(0.42, 0.10), hz_=0.0, fz=0.0, kind='floor', yaw=(0, 0), az=38, pole=(0.62, 1.0), kneel=False, shx=0.0, tx=0.03, pr=(0.25, -0.05), r=0.016, turn=(0, 0), neck=0.86, sag=0.0):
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
reg('knee-pushup', pushup, kneel=True, deep=0.235)
reg('incline-pushup', pushup, kind='box', hz_=0.45, gx=0.26, deep=0.20)
reg('decline-pushup', pushup, fz=0.40, deep=0.21)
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
    hold(C, P, 'R', sh['R'], g, X, 0.016, vlerp((-0.9, 0.0, -0.4), (-0.45, 0.0, -1.0), s), BK, grips); loose(P, 'L', (0.10, -0.06, -1.0), (0.03, -0.22, -1.0))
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
    k = smooth(0, 0.7, s); h_ = nrm(g - sh['R']); hold(C, P, 'R', sh['R'], g, nrm(Db), RING_TUBE, vlerp(-X * 0.8 - Db * 0.6, -Bb * 0.9 - Db * 0.5, s), np.cross(h_, Db), grips)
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
    s = ease(t); yw = -0.76; zh = 1.20; gx = 0.185; dep = 0.29; bod = lambda a, k: line_body(C, a, toe_ank(0, lerp(1.15, 0.95, k)), neck=a * 0.35, phi=lerp(1.15, 0.95, k), pr=lerp(0.25, 0.0, k))
    A1 = bis(lambda a: yw + dep - mid(C.shoulders(bod(a, 1))[0])[1], R_(1), R_(60)); W = C.ARM * 0.985; w = A3(gx, yw + 0.036, zh)
    A0 = bis(lambda a: np.linalg.norm(C.shoulders(bod(a, 0))[0]['L'] - w) - W, A1, R_(-10)); P = bod(lerp(A0, A1, s), s)
    if t in (0, 1): wall_pu.info = (math.degrees(A0), math.degrees(A1))
    for S in 'LR': sx = SX[S]; flat(P, S, A3(sx * gx, yw + 0.036, zh), (sx * 0.1, 0, 1), BK, A3(sx * 0.62, 0.2, -1.0))
    def gear(G): G.box((0.38, yw - 0.06, 0.95), (1.24, 0.12, 1.90), None, 'wall', 'plate', 0.004); G.box((0.38, yw - 0.06, 0.03), (1.26, 0.135, 0.06), None, 'acc', 'none', 0.0, rec=False)
    return dict(P=P, gear=gear, grips=[], az=16)   # fast von der Seite: bei 38° steht die Wand vor Gesicht und Händen
reg('wall-pushup', wall_pu)
def pike(t, C, cal, a=(126, 138), sh0=(0.32, 0.44), sh1=(0.06, 0.275), ay=0.965, az_=0.0, gx=0.25, phi=0.30):
    s = ease(t); A = R_(lerp(a[0], a[1], s)); P = C.torso(A3(0, 0, 0), A, A, A + 0.03, A - R_(lerp(0, 14, s))); D, B = ld(A); clav(P, A, lerp(0.30, 0.12, s), 0.1); ank = toe_ank(ay, phi, az_)
    for S in 'LR': sx = SX[S]; P['leg' + S] = {'ankle': ank + X * sx * 0.12, 'pole': A3(sx * 0.1, -1.0, -0.3), 'foot': (A3(0, -math.sin(phi), -math.cos(phi)), A3(0, -math.cos(phi), math.sin(phi))), 'toe': TOE}
    sh, _ = C.shoulders(P); shift(P, vlerp((0, *sh0), (0, *sh1), s) - mid(sh)); sh, M = C.shoulders(P)
    for S in 'LR': sx = SX[S]; flat(P, S, A3(sx * gx, 0, 0.036), (sx * -0.1, -1, 0), UP, A3(sx * 0.65, 0.9, 0.2))
    if t in (0, 1): pike.info = (np.linalg.norm(sh['L'] - A3(gx, 0, 0.036)) / C.ARM, np.linalg.norm(M['thighL'][:3, 3] - ank - X * 0.12) / (C.L['thighL'] + C.L['shinL']), C.K.world(M, 'head'))
    def gear(G):
        if az_ > 0.1: pbox(G, ay - 0.16, ay + 0.30, az_, 0.62)
    return dict(P=P, gear=gear, grips=[])
reg('pike-pushup', pike)
reg('pike-pushup-elev', pike, a=(154, 162), sh0=(0.14, 0.51), sh1=(0.03, 0.31), ay=0.895, az_=0.42)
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
        sx = SX[S]; hip = M['thigh' + S][:3, 3]; a0 = A3(sx * 0.10, hip[1] - 0.36, 0.10); th = nrm((sx * 0.03, -0.84, 0.54)); kn = hip + th * C.L['thighL']; a1 = kn + nrm((0, 0.42, -1.0)) * C.L['shinL']; k = s; an = vlerp(a0, a1 * A3(0, 1, 1) + X * sx * 0.09, k); f = nrm(vlerp((0, -0.75, -0.66), (0, -0.85, -0.50), k)); fz = nrm(orth(UP * 0.8 + FW * 0.4, f))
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
    for S in 'LR': sx = SX[S]; g = sh[S] + nrm((sx * max(0.17, (0.015 + DB['R']) / 0.57), 0.0, -1.0)) * (C.ARM * 0.985 + C.K.GR); hold(C, P, S, sh[S], g, FW, DB_HANDLE_R, (sx * 0.3, 1.0, 0), X * sx, grips)
    def gear(G):
        cross_bench(G, 0.58, top, 0.0, 0.8, 0.32)
        for _, g, ax, _r in grips: G.dumbbell(g, ax)
    return dict(P=P, gear=gear, grips=grips, on_side='r', plant=[('legR', an, 0.02)])
reg('db-bss', bss)
# ================================================================================================ Vorgebeugtes Rudern (Langhantel, Kurzhanteln, T-Bar)
def hinge(C, a, hy, hz, ax=0.168, ay=0.0, neck=None):
    """Hüftbeuge: Becken bei (hy, hz), Füße flach, Knie leicht gebeugt, Rücken gerade."""
    P = C.torso(A3(0, hy, hz), a, a, a, a - R_(14) if neck is None else neck)
    for S in 'LR': sx = SX[S]; P['leg' + S] = {'ankle': A3(sx * ax, ay, 0.069), 'pole': A3(sx * 0.12, -1.0, 0.1), 'foot': FOOT, 'toe': TOE}
    return P
def bent_row(t, C, cal, a=52, hy=0.30, hz=0.795, ay=0.02, kind='bb', gx=0.29, pull=(0.16, -0.25), z0=None, ax=0.168):
    s = ease(t); gx = max(gx, 0.195 + DB['R']) if kind == 'db' else gx; A = R_(a); P = hinge(C, A, hy, hz, ax, ay); clav(P, A, 0.0, lerp(0.30, -0.15, s)); sh, _ = C.shoulders(P); D, B = ld(A); m0 = mid(C.shoulders(clav({**P, 'armL': {}, 'armR': {}}, A, 0.0, 0.30))[0]); m1 = mid(C.shoulders(clav({**P, 'armL': {}, 'armR': {}}, A, 0.0, -0.15))[0])
    g0 = reach(C, m0, (0, 0.0, -1.0), abs(gx - sh['L'][0]), 0.985); g1 = m1 + B * pull[0] + D * pull[1]; PV = A3(0, 1.20, 0.06); grips = []; RR = DB_HANDLE_R if kind == 'db' else 0.0165 if kind == 'tbar' else BAR_R
    if z0 is not None: g0[2] = z0
    g = vlerp(g0, g1, s)
    if kind == 'db': g[1] -= 0.05 * math.sin(math.pi * s)   # Hanteln vor den Oberschenkeln vorbei
    if kind == 'tbar':                 # Stange dreht hinten am Boden: Griff bleibt auf dem Kreis
        r = np.linalg.norm(g0 - PV); g[1] = PV[1] - math.sqrt(r * r - (g[2] - PV[2]) ** 2)
    for S in 'LR':
        sx = SX[S]; q = g + X * sx * gx; pole = vlerp(X * sx * 0.4 + BK, X * sx * (0.35 if kind != 'db' else 0.18) - B * 0.8 - D * 0.3, s)
        if kind == 'bb': hold(C, P, S, sh[S], q, X, RR, pole, FW, grips)
        else: hold(C, P, S, sh[S], q, FW, RR, pole, X * sx, grips)
    if t in (0, 1): bent_row.info = g
    def gear(G):
        if kind == 'bb': G.barbell(g)
        elif kind == 'db': [G.dumbbell(q, ax_) for _, q, ax_, _r in grips]
        else:
            d = nrm(g - UP * 0.10 - PV); e = PV + d * (np.linalg.norm(g - UP * 0.10 - PV) + 0.62); c = g - UP * 0.10; G.cyl(PV, c + d * 0.24, BAR_R + 0.002, 'chrome', 'bar', 16); G.cyl(c + d * 0.24, e, SLEEVE_R, 'chrome', 'bar', 18)
            for k in range(2): G.cyl(c + d * (0.30 + k * 0.045), c + d * (0.342 + k * 0.045), 0.19, 'plate', 'bar', 40)
            G.cyl(c + d * 0.39, c + d * 0.394, 0.065, 'acc', 'none', 24, rec=False)
            G.box(PV - UP * 0.03, (0.16, 0.20, 0.05), None, 'frame', 'base', 0.006); G.cyl(PV - X * 0.05, PV + X * 0.05, 0.03, 'acc', 'none', 18, rec=False)
            for _, q, ax_, _r in grips: G.cyl(q - ax_ * 0.065, q + ax_ * 0.065, 0.0165, 'rubber', 'grip', 14); [G.cyl(q + ax_ * e_ * 0.065, c, 0.008, 'chrome', 'none', 10, rec=False) for e_ in (-1, 1)]
    return dict(P=P, gear=gear, grips=grips)
reg('bb-row', bent_row)
reg('db-row-pair', bent_row, kind='db', gx=0.24, pull=(0.08, -0.27))
reg('pendlay-row', bent_row, a=80, hy=0.37, hz=0.715, ay=-0.03, z0=0.226, pull=(0.17, -0.17))
reg('tbar-row', bent_row, kind='tbar', gx=0.075, a=50, ax=0.25, pull=(0.17, -0.24))
def db_row(t, C, cal):
    s = ease(t); top = 0.38; A = R_(80); H = A3(0, 0.25, 0.845); P = C.torso(H, A, A, A, A - R_(12)); D, B = ld(A); bx = 0.115
    clav(P, A, 0.0, lerp(0.40, -0.12, s), 'R'); clav(P, A, 0.0, 0.1, 'L'); sh, M = C.shoulders(P); hl = M['thighL'][:3, 3]; dz = hl[2] - (top + 0.056); th = A3(bx - hl[0], -math.sqrt(max(0, C.L['thighL'] ** 2 - dz * dz - (bx - hl[0]) ** 2)), -dz)
    f = nrm((0, 1.0, 0.12)); fz = nrm((0, 0.12, -1.0)); P['legL'] = {'thigh': nrm(th), 'shin': nrm((0, 1.0, 0.035)), 'pole': nrm((0, -1, -0.3)), 'foot': (f, fz), 'toe': (f, fz)}
    P['legR'] = {'ankle': A3(-0.17, 0.27, 0.069), 'pole': A3(-0.15, -1.0, 0.1), 'foot': FOOT, 'toe': TOE}
    flat(P, 'L', A3(0.16, sh['L'][1] - 0.02, top + 0.036), (0.1, -1, 0), UP, A3(0.5, 1.0, 0)); grips = []
    PP = clav({**P, 'armR': {}}, A, 0.0, 0.40, 'R'); s0, _ = C.shoulders(PP); PP = clav({**P, 'armR': {}}, A, 0.0, -0.12, 'R'); s1, _ = C.shoulders(PP)
    g0 = reach(C, s0['R'], (0, -0.10, -1.0), 0.02, 0.985); g1 = s1['R'] + D * -0.27 + B * 0.13 + FW * 0.8 * dR() - X * (0.05 + max(0, DB['R'] - 0.07)); g = vlerp(g0, g1, s) - X * 1.6 * dR() * smooth(0, 0.4, s); g[1] -= max(0.0, 0.05 - dR()) * math.sin(math.pi * s)
    hold(C, P, 'R', sh['R'], g, FW, DB_HANDLE_R, vlerp(BK - X * 0.3, -B * 0.9 - D * 0.35 - X * 0.12, s), -X, grips); y0 = H[1] - 0.72
    if t == 0: db_row.info = (np.linalg.norm(sh['L'] - P['armL']['hand']) / C.ARM, g0)
    def gear(G):
        L = 1.22; yc = y0 + L / 2; G.box((bx + 0.02, yc, top - 0.035), (0.29, L, 0.07), None, 'pad', 'bench', 0.012); G.box((bx + 0.02, yc, top - 0.09), (0.12, L * 0.92, 0.04), None, 'frame', 'bench', 0.004)
        for y in (y0 + 0.12, y0 + L - 0.12):
            G.box((bx + 0.02, y, (top - 0.11) / 2), (0.07, 0.07, top - 0.11), None, 'frame', 'bench', 0.004); G.box((bx + 0.02, y, 0.015), (0.40, 0.08, 0.03), None, 'frame', 'bench', 0.004)
            for sd in (-1, 1): G.box((bx + 0.02 + sd * 0.17, y, 0.032), (0.05, 0.085, 0.006), None, 'acc', 'none', 0.0, rec=False)
        G.dumbbell(g, grips[0][2])
    return dict(P=P, gear=gear, grips=grips, on_side='r', plant=[('legR', P['legR']['ankle'], 0.02)])
reg('db-row', db_row)

# ================================================================================================ Bäuchlings auf der (Schräg-)Bank
def prone(C, cal, a, H, flatb=False):
    A = R_(a); d = cal['d']; H = A3(0, H[0] + d[0], H[1] + d[1]); P = C.torso(H, A, A, A, A - R_(8)); D, B = ld(A); return A, D, B, H, P
def prone_legs(C, P, H, al, tx=0.05, float_=False):
    D, B = ld(al)
    for S in 'LR':
        sx = SX[S]; f = nrm((0, 0.15, -1.0)); fz = nrm((0, -1.0, -0.15)); f2 = nrm(-D + B * 0.25); P['leg' + S] = {'thigh': nrm(-D * 0.427 - B * 0.022 + X * sx * tx), 'shin': nrm(-D * 0.365 + B * 0.012 + X * sx * tx * 0.8), 'pole': B, 'foot': (f2, nrm(orth(B, f2))) if float_ else (f, fz), 'toe': (f2, nrm(orth(B, f2))) if float_ else TOE}
def prone_bench(G, PADP, A, L0, L1, w=0.27):
    """Polster vor dem Bauch: PADP = Punkt auf der Oberfläche (Brust), Länge L0 (fußwärts) … L1 (kopfwärts)."""
    D, B = ld(A); R = np.stack([X, D, B], 1); c = PADP + D * (L1 - L0) / 2 + B * 0.04; G.box(c, (w, L0 + L1, 0.08), R, 'pad', 'chestpad', 0.02); G.box(c + B * 0.055, (0.12, (L0 + L1) * 0.9, 0.03), R, 'frame', 'seatframe', 0.004)
    q = c + B * 0.07; hl_ = (L0 + L1) / 2; top = q + D * hl_ * 0.55; low = q - D * hl_ * 0.80
    yb = [low[1] + 0.04, top[1] - 0.10] if abs(math.degrees(A)) < 80 else [c[1] - 0.45, c[1] + 0.45]
    if abs(math.degrees(A)) < 80:
        G.box((0, (yb[0] + yb[1]) / 2, 0.035), (0.09, yb[0] - yb[1], 0.07), None, 'frame', 'base', 0.006); tube(G, top, A3(0, yb[1], 0.05), 0.026); tube(G, low, A3(0, yb[0], 0.05), 0.026)
    else:
        for y in yb: G.box((0, y, q[2] / 2), (0.07, 0.07, q[2]), None, 'frame', 'base', 0.006)
        G.box((0, c[1], 0.035), (0.08, 0.9, 0.05), None, 'frame', 'base', 0.006)
    for y in yb:
        G.box((0, y, 0.03), (0.50, 0.08, 0.06), None, 'frame', 'base', 0.006)
        for sd in (-1, 1): G.box((sd * 0.22, y, 0.03), (0.062, 0.084, 0.064), None, 'acc', 'none', 0.0, rec=False)
def prone_ex(t, C, cal, a=50, H=(0.16, 0.62), mode='row', pad=(0.36, 0.17)):
    s = ease(t); A, D, B, H, P = prone(C, cal, a, H); fl = a > 80; prone_legs(C, P, H, R_(90) if fl else math.acos(min(1, max(0, (H[2] - 0.155) / 0.797))), float_=fl)
    pr0, pr1 = {'row': (0.30, -0.15), 'rear': (0.30, -0.10), 'curl': (0.25, 0.15), 'ytw': (0.0, -0.18), 'kelso': (0.40, -0.22)}[mode]; el = 0.0 if mode != 'ytw' else lerp(0.25, -0.10, s); clav(P, A, el, lerp(pr0, pr1, s)); sh, _ = C.shoulders(P); grips = []; PADP = A3(0, H[1], H[2]) * 0 + A3(0, -0.24, 0.98) if not fl else A3(0, -0.30, 0.78)
    for S in 'LR':
        sx = SX[S]; q0, _ = C.shoulders(clav({**P, 'arm' + S: {}}, A, 0, pr0, S)); q1, _ = C.shoulders(clav({**P, 'arm' + S: {}}, A, 0, pr1, S)); g0 = reach(C, q0[S], (0, 0, -1.0), 0.02, 0.985) + X * sx * 0.02
        if mode == 'row': g = vlerp(g0, q1[S] + A3(sx * (0.07 + 1.4 * dR()), 0.17 - 0.9 * dR(), -0.265), s); hold(C, P, S, sh[S], g, FW, DB_HANDLE_R, vlerp(BK + X * sx * 0.3, A3(sx * 0.25, 0.8, 0.5), s), X * sx, grips)
        elif mode == 'kelso':      # Kelso Shrug: Arm bleibt lang und hängt senkrecht, nur das Schulterblatt bewegt sich
            g = reach(C, sh[S], (0, 0, -1.0), 0.02, 0.985) + X * sx * 0.02; hold(C, P, S, sh[S], g, FW, DB_HANDLE_R, BK + X * sx * 0.3, X * sx, grips)
        elif mode == 'rear': w = R_(70) * smooth(0, 0.8, s); g = vlerp(g0, q1[S] + A3(sx * 0.25, 0.04, -0.275), s) + X * sx * 0.05 * math.sin(math.pi * s); hold(C, P, S, sh[S], g, rot_z(FW, sx * -w * -1), DB_HANDLE_R, vlerp(BK + X * sx * 0.6, A3(sx * 1.0, 0.25, 0.5), smooth(0, 0.5, s)), rot_z(X * sx, sx * w) * 1.0, grips)
        elif mode == 'curl':
            th = R_(lerp(4, 128, s)); u = nrm((sx * 0.05, 0.0, -1.0)); f = nrm((sx * 0.0, -math.sin(th), -math.cos(th))); n = A3(0, -math.cos(th), math.sin(th)); g = sh[S] + u * C.LU + f * (C.LF + C.K.GR); setarm(P, S, fist=True, uarm=u, farm=f, hdir=f, hz=-n, pole=A3(sx * 0.2, 1.0, -0.1), roll=0.45); grips.append((S, g, X, DB_HANDLE_R))
        else:      # Y → T → W: Arme heben in Rückenebene, erst schräg über dem Kopf, dann seitlich, dann Ellbogen gebeugt nach hinten-unten
            k1 = min(1, 2 * s); k2 = max(0, 2 * s - 1); ph = R_(lerp(35, 88, k1) + 22 * k2); u = D * math.cos(ph) + X * sx * math.sin(ph) - B * lerp(0.02, 0.10, k1); u = nrm(u); fl_ = R_(8 + 82 * k2); v = nrm(orth(D, u)); f = u * math.cos(fl_) + v * math.sin(fl_); g = sh[S] + u * C.LU + f * (C.LF + C.K.GR)
            hz = -(v * math.cos(fl_) - u * math.sin(fl_)); ax_ = nrm(np.cross(f, hz)); setarm(P, S, fist=True, uarm=u, farm=f, hdir=f, hz=hz, pole=-v, roll=0.4); grips.append((S, g, ax_, DB_HANDLE_R))
    def gear(G):
        prone_bench(G, PADP, A, *((1.02, 0.28) if fl else pad))
        for _, q, ax_, _r in grips: G.dumbbell(q, ax_)
    return dict(P=P, gear=gear, grips=grips, contacts=[dict(mask='chest', p0=PADP, n=-B)])
reg('db-chest-row', prone_ex)
reg('db-rear-row', prone_ex, mode='rear')
reg('kelso-shrug-db', prone_ex, mode='kelso')
reg('kelso-shrug', p_mrow, clav=clav)      # an der Rudermaschine mit Brustpolster (so macht er sie)
reg('kelso-shrug-cable', p_rowwide, clav=clav)      # Rudern am Kabel mit breiter Stange, Arme bleiben lang
reg('seal-row', prone_ex, a=87, H=(0.24, 0.90))
reg('spider-curl', prone_ex, mode='curl', a=48)
reg('ytw-raise', prone_ex, mode='ytw', a=52)
# ================================================================================================ Drücken/Flys/Stirndrücken in Rückenlage (Flachbank, Schrägbank, Boden) – Blick az=142 (Kopf rechts), vorn im Bild = linke Körperseite
def ez_bar(G, c, u=X, n=UP, L=0.60, plates=True):
    """SZ-Stange: Achse u, Knicke in Richtung n. Griffe an den inneren Schrägen (±0,11)."""
    u = nrm(u); n = nrm(orth(n, u)); p = [(-L, 0), (-0.235, 0), (-0.155, 0.030), (-0.065, -0.012), (0, 0.022), (0.065, -0.012), (0.155, 0.030), (0.235, 0), (L, 0)]; q = [c + u * a + n * b for a, b in p]
    for a, b in zip(q[:-1], q[1:]): G.cyl(a, b, BAR_R, 'chrome', 'grip', 14)
    for a in q[1:-1]: G.cyl(a - u * 0.006, a + u * 0.006, BAR_R * 1.02, 'chrome', 'none', 14, rec=False)
    for sd in (-1, 1):
        a = c + u * sd * 0.36; G.cyl(a, c + u * sd * (L + 0.02), 0.022, 'chrome', 'bar', 18); G.cyl(a - u * sd * 0.012, a, 0.036, 'steel', 'none', 18, rec=False)
        if plates:
            for k in range(2): G.cyl(c + u * sd * (0.385 + k * 0.034), c + u * sd * (0.417 + k * 0.034), 0.135, 'plate', 'bar', 36)
            G.cyl(c + u * sd * 0.452, c + u * sd * 0.456, 0.05, 'acc', 'none', 20, rec=False)
def ez_grip(sd, n, u=X):
    """Griffachse an der Schräge der Seite sd (±1), Griffpunkt relativ zur Mitte."""
    n = nrm(n); a = nrm(u * sd * 0.090 + n * 0.042); return u * sd * 0.11 + n * 0.009, a
def bed(C, cal, kind):
    """kind: 'flat' | 'floor' | Lehnenwinkel in Grad über der Waagerechten (Schrägbank)."""
    d = cal['d']
    if kind == 'flat': H = A3(0, 0.0 + d[0], BENCH_TOP + 0.085 + d[1]); P = C.torso(H, R_(-88), R_(-87), R_(-85), R_(-78)); an = lambda sx: A3(sx * 0.25, -0.36, 0.069); con = [dict(mask='back', p0=A3(0, 0, BENCH_TOP), n=UP)]; A = R_(-87)
    elif kind == 'floor': H = A3(0, 0.0, 0.10 + d[1]); P = C.torso(H, R_(-90), R_(-89), R_(-88), R_(-82)); an = lambda sx: A3(sx * 0.15, -0.46, 0.069); con = [dict(mask='back', p0=A3(0, 0, 0.0), n=UP)]; A = R_(-89)
    else:
        A = R_(kind - 90); H = A3(0, 0.05 + d[0], 0.45 + 0.105 + d[1]); P = C.torso(H, A, A, A, A + R_(8)); an = lambda sx: A3(sx * 0.24, -0.42, 0.069); con = [dict(mask='back', p0=A3(0, 0.13, 0.45 + 0.085), n=ld(A)[1]), dict(mask='pelvis', p0=A3(0, 0, 0.45), n=UP)]
    for S in 'LR': sx = SX[S]; P['leg' + S] = {'ankle': an(sx) + (A3(0, H[1], 0) if kind == 'floor' else 0), 'pole': A3(sx * 0.35, -0.8, 1.0) if kind == 'flat' else A3(sx * 0.25, -0.4, 1.0), 'foot': FOOT, 'toe': TOE}
    def gear(G, y1=None):
        if kind == 'flat': G.bench(-0.40, -0.40 + BENCH_L)
        elif kind != 'floor':
            BP = A3(0, 0.13, 0.535); D, B = ld(A); base(G, -0.20, 0.72, 0.48); seat(G, 0.0, 0.45, 0.32, 0.32); backrest(G, BP, A, 0.76, 0.0, 0.30); q = BP + D * 0.46 - B * 0.11; tube(G, q, A3(0, 0.66, 0.06), 0.028); tube(G, BP + D * 0.05 - B * 0.10, A3(0, 0.05, 0.10), 0.026)
    return A, H, P, con, gear
def lying(t, C, cal, bedk='flat', gear='db', gx=(0.165, 0.375), bot=(-0.15, 0.115), top_y=-0.02, turn=(0, 0), pole=(0.75, -0.45, -1.0), mode='press', one=False, pr=(0.10, -0.15), sm=None, meas=False):
    """t = 0: Arme gestreckt oben, t = 1: unten. bot = Griff relativ zur Schulter (y, z)."""
    s = ease(t); gx = gx if gear != 'db' else (max(gx[0], DB['R'] + 0.004), max(gx[1], DB['R'] + 0.004)) if turn[0] > 80 else (max(gx[0], 0.08 + DB['L']), gx[1] + dL()); A, H, P, con, bg = bed(C, cal, bedk); clav(P, A, 0.0, lerp(pr[0], pr[1], s)); sh, _ = C.shoulders(P); D, B = ld(A); grips = []; m = cal['m']; cen = None; db = []
    s0 = mid(C.shoulders(clav({**P, 'armL': {}, 'armR': {}}, A, 0, pr[0]))[0]); s1 = mid(C.shoulders(clav({**P, 'armL': {}, 'armR': {}}, A, 0, pr[1]))[0])
    if mode == 'press':
        g0 = reach(C, s0, (0, top_y, 1.0), abs(gx[0] - 0.185), 0.985); g1 = s1 + A3(0, *bot)
        if meas and 'cf' in m: g1[2] = m['cf'] + (0.075 if gear == 'db' else BAR_R + 0.004)
        for S in 'LR':
            sx = SX[S]; x = lerp(gx[0], gx[1], math.sin(s * math.pi / 2)); g = vlerp(g0, g1, s) + X * sx * x; w = R_(lerp(turn[0], turn[1], s))
            if one and S == 'R': loose(P, S, (-0.85, -0.35, -0.10), (-0.85, -0.30, -0.02), UP); continue
            hold(C, P, S, sh[S], g, rot_z(X, sx * w), BAR_R if gear == 'bb' else DB_HANDLE_R, (sx * pole[0], pole[1], pole[2]), rot_z(BK, sx * w), grips)
        cen = vlerp(g0, g1, s)
    else:
        for S in 'LR':
            sx = SX[S]
            if mode == 'fly':
                ph = R_(lerp(6, 86, s)); vv = UP * math.cos(ph) + X * sx * math.sin(ph); tg = UP * math.sin(ph) - X * sx * math.cos(ph); vv = nrm(vv + FW * 0.10 * 1.0); e = R_(12); u = vv * math.cos(e) - tg * math.sin(e); f = vv * math.cos(e) + tg * math.sin(e); ax_ = nrm(orth(FW, nrm(f))); hz = -tg
            else:   # Stirndrücken: Oberarm leicht nach hinten geneigt und still, nur der Ellbogen beugt
                u = nrm(A3(sx * (0.02 + dR()) if gear == 'db' else -sx * 0.13, 0.26, 1.0)); v = nrm(orth(BK, u)); th = R_(lerp(6, 116, s)); f = u * math.cos(th) + v * math.sin(th); hz = X * sx if gear == 'db' else v * math.cos(th) - u * math.sin(th); ax_ = nrm(np.cross(f, hz))
            u = nrm(u); f = nrm(f); g = sh[S] + u * C.LU + f * (C.LF + C.K.GR); db.append((S, g, u, f, ax_, hz, sx))
        if gear == 'ez':
            cen = (db[0][1] + db[1][1]) / 2; nn = db[0][5] * -1.0; nn = nrm(nn * A3(0, 1, 1))
            for S, g, u, f, ax_, hz, sx in db: o_, ax2 = ez_grip(sx, nn); hold(C, P, S, sh[S], cen + o_, ax2, BAR_R, u * 0.25 - v * 1.0 + X * sx * 0.12, hz, grips)
        else:
            for S, g, u, f, ax_, hz, sx in db: setarm(P, S, fist=True, uarm=u, farm=f, hdir=f, hz=orth(hz, f), pole=(-tg if mode == 'fly' else -v), roll=0.45); grips.append((S, g, ax_, DB_HANDLE_R))
    def gearf(G):
        bg(G)
        if gear == 'bb':
            if bedk == 'flat': G.rack(g0[1] + 0.20, g0[2] - 0.045)
            else:
                pass   # Schrägbank wie im App-Bild ohne Ständer (sonst wird die Person klein)
            G.barbell(cen)
        elif gear == 'ez': ez_bar(G, cen, X, nn)
        else: [G.dumbbell(q, ax_) for _, q, ax_, _r in grips]
    return dict(P=P, gear=gearf, grips=grips, contacts=con, measure=[('cf', 'chest', A3(0, 0, 0.0), UP, 'max')] if meas else [], az=142, **({'on_side': 'l'} if one else {}))
reg('db-bench', lying)
reg('db-incline', lying, bedk=32, bot=(-0.10, 0.10), top_y=-0.06)
reg('incline-bench', lying, bedk=32, gear='bb', gx=(0.33, 0.33), bot=(-0.115, 0.115), top_y=-0.05, pole=(0.6, -0.25, -1.0))
reg('close-bench', lying, gear='bb', gx=(0.20, 0.20), bot=(-0.22, 0.12), pole=(0.22, -0.5, -1.0), meas=True)
reg('db-squeeze-press', lying, gx=(0.071, 0.071), bot=(-0.14, 0.18), turn=(90, 90), pole=(0.75, -0.6, -1.0), meas=True)
reg('db-floor-press', lying, bedk='floor', bot=(-0.175, 0.24), gx=(0.165, 0.385))
reg('db-floor-press-1arm', lying, bedk='floor', bot=(-0.175, 0.24), gx=(0.18, 0.385), one=True)
reg('db-fly', lying, mode='fly')
reg('incline-db-fly', lying, bedk=35, mode='fly')
reg('db-skull', lying, mode='skull')
reg('bb-skull', lying, mode='skull', gear='ez')
def pullover(t, C, cal):
    s = ease(t); A, H, P, con, bg = bed(C, cal, 'flat'); clav(P, A, lerp(0.0, 0.32, s), 0.12); sh, _ = C.shoulders(P); m = mid(sh); ph = R_(lerp(-4, 102, s)); r = A3(0, math.sin(ph), math.cos(ph)); q = nrm(np.cross(X, r)); q = q if q[1] * math.cos(ph) - q[2] * math.sin(ph) > 0 else -q
    g = m + r * 0.50     # Handfläche von innen am oberen Kopf der Hantel, Griffstange zwischen den Händen
    for S in 'LR': sx = SX[S]; h = nrm(r + X * -sx * 0.25); setarm(P, S, hand=g + X * sx * 0.055 - r * 0.045, hdir=h, hz=X * sx * 0.75 + -r * 0.35 + q * 0.0, pole=X * sx * 1.0 - q * 0.8, roll=0.4)
    c = g + r * (DB_HANDLE_L / 2 + 0.075)
    def gear(G): bg(G); G.dumbbell(c, r, tag='grip')
    return dict(P=P, gear=gear, grips=[], contacts=con, az=142)
reg('db-pullover', pullover)

# ================================================================================================ Drücken im Stehen
def standing(C, a=0.0, dip=0.0, wide=1.0, stag=0.0):
    """Aufrechter Stand; dip = Kniebeuge in m, stag = Schrittstellung (linker Fuß vorn, m)."""
    P = C.torso(C.PEL0 + A3(0, -0.005 - dip * 0.05, -0.004 - dip), a, a, a, a); ank = {S: C.ANK[S] * A3(wide, 1, 1) + FW * (stag if S == 'L' else -stag) for S in 'LR'}; return stand(C, P, ank, {S: FW + X * SX[S] * 0.10 for S in 'LR'})
def over(t, C, cal, kind='db', one=False, push=False, arnold=False):
    s = ease(t); dp = 0.0
    if push: dp = 0.10 * (smooth(0, 0.22, t) - smooth(0.30, 0.52, t)); s = smooth(0.34, 1.0, t)
    a = R_(lerp(-1, -3, math.sin(math.pi * min(1, s * 1.3)) if s < 0.77 else 0)); P = standing(C, a, dp)
    if kind == 'bb': k = math.sin(math.pi * min(1, s / 0.8)) if s < 0.8 else 0; P['neck'] = ld(R_(-10 * k - 2)); P['head'] = ld(R_(-16 * k - 2 + 4 * smooth(0.8, 1, s)))
    clav(P, a, lerp(0.0, 0.30, s), 0.0); sh, _ = C.shoulders(P); PT_ = standing(C, 0.0, 0.0); clav(PT_, 0.0, 0.30, 0.0); st, _ = C.shoulders(PT_); clav(PT_ := standing(C, R_(-1), dp), R_(-1), 0.0, 0.0); s0, _ = C.shoulders(PT_); m0 = mid(s0); grips = []; gx1 = 0.26 if kind == 'bb' else 0.21 + dL()
    g1 = reach(C, mid(st), (0, 0.0 if kind == 'bb' else -0.03, 1.0), abs(gx1 - st['L'][0]), 0.985)
    if kind == 'bb':
        g0 = m0 + A3(0, -0.135, 0.035); g = vlerp(g0, g1, s); g[1] = lerp(g0[1], g1[1], smooth(0.55, 1.0, s))
        for S in 'LR': sx = SX[S]; hold(C, P, S, sh[S], g + X * sx * gx1, X, BAR_R, vlerp((sx * 0.25, -0.60, -1.0), (sx * 0.8, -0.2, -1.0), smooth(0, 0.7, s)), BK, grips)
    else:
        for S in 'LR':
            sx = SX[S]
            if one and S == 'R': loose(P, S, (-0.22, 0.02, -1.0), (-0.10, -0.14, -1.0)); continue
            if arnold:
                w = R_(180 * s); g0 = A3(sx * (0.08 + DB['L']), sh[S][1] - 0.235 - dR(), m0[2] + 0.03); mm = A3(sx * 0.37, m0[1] - 0.06, m0[2] + 0.22); gg = g0 * (1 - s) ** 2 + 2 * mm * s * (1 - s) + A3(sx * gx1, *g1[1:]) * s * s
                hold(C, P, S, sh[S], gg, rot_z(X, -sx * w), DB_HANDLE_R, vlerp((sx * 0.15, -0.8, -1.0), (sx * 0.85, -0.10, -1.0), smooth(0.1, 0.7, s)), rot_z(FW, sx * w), grips)
            else: gg = A3(sx * (gx1 + (0.135 + 1.1 * dR()) * math.cos(s * math.pi / 2)), lerp(m0[1] - 0.075, g1[1], s), lerp(m0[2] + 0.075 + 1.5 * dR(), g1[2], s)); hold(C, P, S, sh[S], gg, X, DB_HANDLE_R, (sx * 0.75, -0.33, -1.0), BK, grips)
    def gear(G):
        if kind == 'bb': G.barbell(g)
        else: [G.dumbbell(q, ax_) for _, q, ax_, _r in grips]
    return dict(P=P, gear=gear, grips=grips, plant=[], **({'on_side': 'l'} if one else {}))
reg('db-press-1arm', over, one=True)
reg('arnold-press', over, arnold=True)
reg('ohp', over, kind='bb')
reg('push-press', over, kind='bb', push=True)
def landmine(t, C, cal):
    s = ease(t); a = R_(lerp(8, 14, s)); P = standing(C, a, 0.03, 0.85, 0.20); PV = A3(-0.12, -1.72, 0.06); clav(P, a, 0.0, lerp(0.0, 0.40, s), 'R'); clav(P, a, 0, 0, 'L'); sh, _ = C.shoulders(P); q = clav({**P, 'armR': {}}, a, 0.0, 0.0, 'R'); s0, _ = C.shoulders(q); b = A3(-0.20, s0['R'][1] - 0.155, s0['R'][2] - 0.02); rv = b - PV; r = np.linalg.norm(rv); e0 = math.atan2(rv[2], rv[1])
    P1 = standing(C, R_(14), 0.03, 0.85, 0.20); clav(P1, R_(14), 0.0, 0.40, 'R'); s1, _ = C.shoulders(P1); ry = math.hypot(rv[1], rv[2]); at = lambda w: PV + A3(rv[0], ry * math.cos(w), ry * math.sin(w)); e1 = bis(lambda w: np.linalg.norm(at(w) - s1['R']) - (C.ARM * 0.985 + C.K.GR), e0 + 0.08, e0 + 0.8); g = at(lerp(e0, e1, s)); d = nrm(PV - g); grips = []
    if t in (0, 1): landmine.info = (math.degrees(e0), math.degrees(e1))
    hold(C, P, 'R', sh['R'], g, d, SLEEVE_R, vlerp((-0.45, 0.25, -1.0), (-0.6, 0.1, -1.0), s), -X, grips, hd=nrm(orth(UP * 0.8 + FW * 0.6, d))); loose(P, 'L', (0.24, 0.05, -1.0), (0.10, -0.18, -1.0))
    def gear(G):
        e = g - d * 0.10; G.cyl(e, g + d * 0.30, SLEEVE_R, 'chrome', 'grip', 20); G.cyl(g + d * 0.30, PV, BAR_R + 0.002, 'chrome', 'grip', 16)
        for k in range(2): G.cyl(g + d * (0.13 + k * 0.04), g + d * (0.167 + k * 0.04), 0.115, 'plate', 'grip', 36)
        G.cyl(g + d * 0.208, g + d * 0.212, 0.05, 'acc', 'none', 20, rec=False); G.box(PV - UP * 0.03, (0.18, 0.22, 0.05), None, 'frame', 'base', 0.006); G.cyl(PV - X * 0.05, PV + X * 0.05, 0.032, 'acc', 'none', 18, rec=False)
    return dict(P=P, gear=gear, grips=grips, on_side='r')
reg('landmine-press', landmine)
# ================================================================================================ Seitheben-Varianten, Aufrechtes Rudern, Reverse Fly, Band
def rotP(P, r, c):
    o = {}
    for k, v in P.items():
        if k == 'pelvis': o[k] = (c + r(np.asarray(v[0]) - c), r(v[1]), r(v[2]))
        elif isinstance(v, tuple): o[k] = tuple(r(x) for x in v)
        else: o[k] = {q: (tuple(r(x) for x in y) if isinstance(y, tuple) else c + r(y - c) if q in ('ankle', 'hand') else r(y)) for q, y in v.items()}
    return o
def put(P, S, sh, u, f, hz, C, grips, ax=None, r=DB_HANDLE_R, pole=None, roll=0.4):
    """Arm über Richtungen setzen; Griffachse steht senkrecht auf Unterarm und Handfläche."""
    u = nrm(u); f = nrm(f); hz = nrm(orth(hz, f)); g = sh + u * C.LU + f * (C.LF + C.K.GR); ax = nrm(np.cross(f, hz)) if ax is None else nrm(orth(ax, f)); setarm(P, S, fist=True, uarm=u, farm=f, hdir=f, hz=hz, pole=np.asarray(BK if pole is None else pole, float), roll=roll); grips.append((S, g, ax, r)); return g
def dbs(G, grips): [G.dumbbell(q, a) for _, q, a, _r in grips]
def lean_lat(t, C, cal):
    s = ease(t); P = standing(C); w = R_(16); r = lambda v: (lambda v: A3(v[0] * math.cos(w) + v[2] * math.sin(w), v[1], -v[0] * math.sin(w) + v[2] * math.cos(w)))(np.asarray(v, float)); c = A3(-0.10, 0, 0.0); P = shift(rotP(P, r, c), A3(0, 0, -0.035))
    for S in 'LR': P['leg' + S]['ankle'] = A3(SX[S] * 0.10 - 0.10, 0.03, 0.069); P['leg' + S]['foot'] = FOOT; P['leg' + S]['toe'] = TOE
    P['neck'] = ld(0.0); P['head'] = ld(0.0); sh, _ = C.shoulders(P); grips = []; db = []; u, f = _al(C, 'L', lerp(4, 88, s)); put(P, 'L', sh['L'], u, f, UP + X * 0.3, C, db, pole=(0, 0.6, -0.8))
    px = float(sh['R'][0]) - 0.545; gp = A3(px, -0.02, sh['R'][2] - 0.10); hold(C, P, 'R', sh['R'], gp, UP, 0.024, (0, 0.5, -1.0), FW, grips)
    def gear(G):
        G.cyl(A3(px, -0.02, 0.0), A3(px, -0.02, 1.95), 0.024, 'steel', 'grip', 18); G.box((px, -0.02, 0.02), (0.34, 0.34, 0.04), None, 'frame', 'base', 0.006); G.cyl(A3(px, -0.02, 0.04), A3(px, -0.02, 0.07), 0.045, 'acc', 'none', 20, rec=False); dbs(G, db)
    return dict(P=P, gear=gear, grips=grips + db, view='front', on_side='l')
def _al(C, S, phi): return PT_arm_lat(C, None, S, phi)
from patterns import _arm_lat as PT_arm_lat
reg('lean-lateral', lean_lat)
def stool(G, y=0.03, w=0.34): base(G, -0.16, 0.26, 0.46); seat(G, y, SEAT, 0.32, w)
def lat_sit(t, C, cal):
    s = ease(t); d = cal['d']; P = seated(C, A3(0, 0.05 + d[0], SEAT + 0.105 + d[1]), 0.0, 0.0, ay=-0.42, ax=0.165, neck=0.0); sh, _ = C.shoulders(P); grips = []
    for S in 'LR': u, f = _al(C, S, lerp(18 + 350 * dR(), 88, s)); put(P, S, sh[S], u, f, UP + X * SX[S] * 0.3, C, grips, pole=(0, 0.6, -0.8))
    return dict(P=P, gear=lambda G: (stool(G), dbs(G, grips)), grips=grips, view='front', contacts=[dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)])
reg('db-lateral-seated', lat_sit)
def upright(t, C, cal):
    s = ease(t); P = standing(C); clav(P, 0.0, lerp(0.0, 0.10, s), 0.05); sh, _ = C.shoulders(P); grips = []
    for S in 'LR':
        sx = SX[S]; g0 = reach(C, sh[S], (sx * 0.05, -0.26, -1.0), 0, 0.97); g1 = sh[S] + A3(sx * 0.12, -0.15 - dR(), -0.275); g = vlerp(g0, g1, s) + X * sx * dL() - A3(0, dR() * (1 - s + 3.5 * math.sin(math.pi * s)), 0); hold(C, P, S, sh[S], g, X, DB_HANDLE_R, vlerp(X * sx + BK * 0.4, X * sx * 1.0 + UP * 0.45 + FW * 0.05, smooth(0, 0.5, s)), FW, grips)
    return dict(P=P, gear=lambda G: dbs(G, grips), grips=grips, view='front')
reg('db-upright-row', upright)
def rev_fly(t, C, cal):
    s = ease(t); A = R_(70); P = hinge(C, A, 0.33, 0.755, ay=-0.0); clav(P, A, 0.0, lerp(0.25, -0.18, s)); sh, _ = C.shoulders(P); D, B = ld(A); grips = []
    for S in 'LR':
        sx = SX[S]; ph = R_(lerp(3 + 500 * dR(), 86, s)); r = A3(0, -1.5 * dR() * (1 - s), -1) * math.cos(ph) + X * sx * math.sin(ph); tg = X * sx * math.cos(ph) + UP * math.sin(ph); r = nrm(r + FW * 0.10 * s); e = R_(11); u = r * math.cos(e) + tg * math.sin(e); f = r * math.cos(e) - tg * math.sin(e); put(P, S, sh[S], u, f, tg, C, grips, ax=FW, pole=tg)
    return dict(P=P, gear=lambda G: dbs(G, grips), grips=grips)
reg('db-reverse-fly', rev_fly)
def pull_apart(t, C, cal):
    s = ease(t); P = standing(C); clav(P, 0.0, 0.0, lerp(0.25, -0.20, s)); sh, _ = C.shoulders(P); grips = []
    for S in 'LR':
        sx = SX[S]; ph = R_(lerp(2, 69, s)); r = nrm(FW * math.cos(ph) + X * sx * math.sin(ph) - UP * 0.10); put(P, S, sh[S], r, nrm(r + nrm(orth(FW, r)) * 0.08 * s), UP, C, grips, r=0.012, pole=(0, 0.3, -1.0))
    def gear(G):
        a, b = grips[0][1], grips[1][1]; n = 6; w = 0.020 - 0.006 * s; G.cyl(a, b, 0.008, 'cable', 'none', 10, rec=False); G.box((a + b) / 2, (np.linalg.norm(a - b), 0.005, 2 * w), None, 'cable', 'none', 0.0, rec=False)
        for q in (a, b): sd = np.sign(q[0]); G.cyl(q - UP * 0.055, q + UP * 0.055, 0.012, 'cable', 'none', 12, rec=False)
    return dict(P=P, gear=gear, grips=grips, view='front')
reg('band-pull-apart', pull_apart)

# ================================================================================================ Curls
def bar_curl(t, C, cal, ez=False):
    s = ease(t); P = standing(C, R_(lerp(1, -1.5, s))); sh, _ = C.shoulders(P); m = mid(sh); u = nrm((0, -0.05, -1.0)); th = R_(lerp(22, 138, s)); f = A3(0, -math.sin(th), -math.cos(th)); v = A3(0, -math.cos(th), math.sin(th)); lu, lf = C.LU * 0.985, (C.LF + C.K.GR) * 0.985; c = m + u * lu + f * lf; grips = []
    for S in 'LR':
        sx = SX[S]; pl = nrm(X * sx * 0.12 + BK * 1.0 + UP * -0.3)
        if ez: o_, a_ = ez_grip(sx, f); hold(C, P, S, sh[S], c + o_, a_, BAR_R, pl, -v, grips, roll=0.45)
        else: hold(C, P, S, sh[S], c + X * sx * 0.205, X, BAR_R, pl, -v, grips, roll=0.45)
    return dict(P=P, gear=lambda G: ez_bar(G, c, X, f) if ez else G.barbell(c), grips=grips, fixed_uarm=True)
reg('bb-curl', bar_curl)
reg('ez-curl', bar_curl, ez=True)
def curl_arm(C, P, S, sh, u, th, grips, neutral=False, sup=1.0, side=None):
    """Curl in der Ebene aus u und Beugerichtung; supiniert beim Heben (außer neutral). th in Grad."""
    sx = SX[S]; u = nrm(u); v = nrm(orth(FW + (0 if side is None else side), u)); w = R_(th); f = u * math.cos(w) + v * math.sin(w); back = -(v * math.cos(w) - u * math.sin(w)); k = 0.0 if neutral else smooth(0, 80, th) * sup
    hz = nrm(X * sx * (1 - k) + back * k); return put(P, S, sh, u, f, hz, C, grips, pole=-v)
def curl_sit(t, C, cal, neutral=False):
    s = ease(t); d = cal['d']; P = seated(C, A3(0, 0.05 + d[0], SEAT + 0.105 + d[1]), 0.0, 0.0, ay=-0.42, neck=0.0); sh, _ = C.shoulders(P); grips = []
    for S in 'LR': curl_arm(C, P, S, sh[S], (SX[S] * (0.17 + (0 if neutral else 1.5 * dR())), 0.02, -1.0), lerp(6, 130, s), grips, neutral, side=X * SX[S] * (0.24 + (0 if neutral else (0.45 + 6 * dR()) * (1 - smooth(0.35, 0.75, s)))))
    return dict(P=P, gear=lambda G: (stool(G), dbs(G, grips)), grips=grips, contacts=[dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)], fixed_uarm=True)
reg('db-curl-seated', curl_sit)
reg('hammer-curl-seated', curl_sit, neutral=True)
def incline_curl(t, C, cal):
    s = ease(t); A, H, P, con, bg = bed(C, cal, 52); clav(P, A, 0.0, -0.05); sh, _ = C.shoulders(P); grips = []
    for S in 'LR': curl_arm(C, P, S, sh[S], (SX[S] * 0.21, 0.02, -1.0), lerp(4, 122 - 200 * dR(), s), grips, side=X * SX[S] * (0.36 + 11 * dR()))
    return dict(P=P, gear=lambda G: (bg(G), dbs(G, grips)), grips=grips, contacts=con, fixed_uarm=True)
reg('incline-curl', incline_curl)
def cross_hammer(t, C, cal):
    s = ease(t); P = standing(C); sh, _ = C.shoulders(P); grips = []; put(P, 'L', sh['L'], (0.14, 0.02, -1.0), (0.06, -0.10, -1.0), X, C, grips)
    bo = dR() * math.sin(math.pi * s ** 0.62); u = nrm((-0.13 + 0.05 * s - 2.0 * bo, -0.24 * s - 4.5 * bo, -1.0)); ea = min(0.25, 11 * dR()); w = R_(lerp(6, 102 - 500 * dR(), s)); v = nrm(orth(FW + X * 0.85 * smooth(ea, 0.6 + ea, s), u)); f = u * math.cos(w) + v * math.sin(w); put(P, 'R', sh['R'], u, f, nrm(np.cross(v, u)) * (1 if np.cross(v, u) @ -X > 0 else -1), C, grips, pole=-v)
    return dict(P=P, gear=lambda G: dbs(G, grips), grips=grips, fixed_uarm=True)
reg('cross-hammer', cross_hammer)
def conc(t, C, cal):
    s = ease(t); d = cal['d']; A = R_(42); H = A3(0, 0.08 + d[0], SEAT - 0.03 + 0.105 + d[1]); P = C.torso(H, A - 0.12, A, A + 0.10, A - 0.15); clav(P, A + 0.10, 0.0, 0.25, 'R'); sh, _ = C.shoulders(P); grips = []
    for S in 'LR': sx = SX[S]; ty = A3(sx * 0.55, -0.9, 0); P['leg' + S] = {'ankle': A3(sx * 0.36, H[1] - 0.43, 0.069), 'pole': A3(sx * 0.52, -1.0, 0.5), 'foot': (nrm(nrm(ty) * 0.93 - UP * 0.37), UP), 'toe': (nrm(ty), UP)}
    u = nrm((0.17, 0.05, -1.0)); w = R_(lerp(6, 130 - 600 * dR(), s)); v = nrm(orth(FW * 0.75 + X * 0.55, u)); f = u * math.cos(w) + v * math.sin(w); k2 = smooth(0, 0.6, s); put(P, 'R', sh['R'], u, f, nrm(-X * (1 - k2) - (v * math.cos(w) - u * math.sin(w)) * k2), C, grips, pole=-v, roll=0.45)
    M = C.K.solve(P); k = M['thighL'][:3, 3] * 0.42 + C.K.world(M, 'thighL') * 0.58; flat(P, 'L', k + A3(-0.03, 0.05, 0.095), (-0.35, -0.9, -0.05), UP, A3(1.0, 0.5, 0.3))
    if t == 0: conc.info = (C.K.world(M, 'uarmR'), M['thighR'][:3, 3], C.K.world(M, 'thighR'))
    return dict(P=P, gear=lambda G: (base(G, -0.10, 0.30, 0.46), seat(G, 0.06, SEAT - 0.03, 0.32, 0.34), dbs(G, grips)), grips=grips, contacts=[dict(mask='pelvis', p0=A3(0, 0, SEAT - 0.03), n=UP)], on_side='r', fixed_uarm=True)
reg('conc-curl', conc)
def preacher(t, C, cal):
    s = ease(t); d = cal['d']; A = R_(12); P = seated(C, A3(0, 0.10 + d[0], SEAT + 0.105 + d[1]), A, A, ay=-0.36, ax=0.21, neck=0.05); clav(P, A, 0.05, 0.25); sh, _ = C.shoulders(P); grips = []; u = nrm((-0.02, -0.72, -0.70)); v = nrm(orth(FW * 0.3 + UP, u)); w = R_(lerp(12, 122, s)); f = u * math.cos(w) + v * math.sin(w)
    put(P, 'R', sh['R'], u, f, -(v * math.cos(w) - u * math.sin(w)), C, grips, pole=-v, roll=0.45); ul = u * A3(-1, 1, 1); fl = nrm(ul * math.cos(R_(20)) - X * 0.75 + v * 0.05); setarm(P, 'L', uarm=ul, farm=fl, hdir=fl, hz=v, pole=nrm(-v + X * 0.4), roll=0.4)
    c = mid(sh) + A3(0, u[1], u[2]) * 0.20 - v * (0.055 + 0.035); uu = nrm(u * A3(0, 1, 1)); vv = nrm(orth(v, uu)); R = np.stack([X, uu, vv], 1)
    def gear(G):
        base(G, -0.62, 0.30, 0.50); seat(G, 0.09, SEAT, 0.30, 0.32); G.box(c, (0.56, 0.32, 0.07), R, 'pad', 'pad', 0.02); G.box(c - vv * 0.05, (0.46, 0.26, 0.03), R, 'frame', 'seatframe', 0.004); q = c - vv * 0.06; tube(G, q, A3(0, q[1] - 0.02, 0.05), 0.03); dbs(G, grips)
    return dict(P=P, gear=gear, grips=grips, contacts=[dict(mask='pelvis', p0=A3(0, 0, SEAT), n=UP)], on_side='r', fixed_uarm=True)
reg('db-preacher', preacher)

# ================================================================================================ Trizeps
def oh_ext(t, C, cal):
    s = ease(t); P = standing(C, R_(-1)); clav(P, R_(-1), 0.32, 0.05); sh, _ = C.shoulders(P); m = mid(sh); u = nrm((0, -0.10, 1.0)); v = nrm(orth(BK, u)); th = R_(lerp(12, 122, s)); f = u * math.cos(th) + v * math.sin(th); lu = C.LU * 0.955; c = m + u * lu + f * C.LF * 0.96 + f * 0.03; hdn = nrm(f * 0.8 + UP * 0.3)
    for S in 'LR': sx = SX[S]; h = nrm(-X * sx * 0.75 + f * 0.65); setarm(P, S, hand=c + X * sx * 0.075 - f * 0.02, hdir=h, hz=nrm(orth(-f * 0.6 - UP * 0.2 + X * sx * 0.45, h)), pole=nrm(-v * 1.0 + X * sx * 0.7), roll=0.4)
    dn = nrm(-UP + v * 0.15); cc = c + dn * 0.065 + f * 0.0
    return dict(P=P, gear=lambda G: G.dumbbell(cc, dn, tag='grip'), grips=[])
reg('db-oh-ext', oh_ext)
def kickback(t, C, cal):
    s = ease(t); A = R_(68); P = hinge(C, A, 0.32, 0.765, ay=0.0); clav(P, A, 0.0, -0.05, 'R'); clav(P, A, 0, 0.2, 'L'); sh, _ = C.shoulders(P); grips = []; u = nrm((-0.22, 0.97, -0.02)); w = R_(lerp(97, 6, s)); v = nrm(orth(-UP - X * 0.2, u)); f = u * math.cos(w) + v * math.sin(w); put(P, 'R', sh['R'], u, f, -X, C, grips, pole=-v)
    M = C.K.solve(P); k = M['thighL'][:3, 3] * 0.22 + C.K.world(M, 'thighL') * 0.78; flat(P, 'L', k + A3(0.03, -0.04, 0.085), (-0.1, -0.35, -0.9), FW + UP * 0.4, A3(0.8, 0.5, 0.2))
    return dict(P=P, gear=lambda G: dbs(G, grips), grips=grips, on_side='r', fixed_uarm=True)
reg('db-kickback', kickback)
