# Satzwerk-Figuren 8b: Rumpf, Skills, Ganzkörper (Ablauf: ANLEITUNG-AGENT.md)
# Blick wie in der App: aufrecht/bäuchlings/rücklings am Boden az=38 (rücklings: Kopf links, Füße rechts), Front Lever az=142 (Kopf rechts), frontal: side-plank*, copenhagen, windshield, jumping-jacks, skater-jumps
from patterns7b import *
import patterns7b as P7
from gear import DB
PAT8B = {}
P7.ON.update({k: v.split(',') for k, v in (q.split(':') for q in '''
plank:abs side-plank:obliques side-plank-hip:obliques copenhagen:obliques plank-tap:abs,obliques hollow-hold:abs dead-bug:abs bird-dog:lowback,abs v-up:abs crunch:abs reverse-crunch:abs
hanging-knee:abs hanging-leg:abs hanging-oblique:obliques,abs toes-to-bar:abs,lats windshield:obliques,abs ring-rollout:abs dragon-flag:abs suitcase-carry:obliques,forearms farmer-carry:forearms,upperback
lsit-one:abs lsit:abs ring-tuck-lsit:abs ring-lsit:abs wall-hs:fdelt free-hs:fdelt chest-wall-hs:fdelt wall-hspu-neg:fdelt,triceps wall-hspu:fdelt,triceps
tuck-fl:lats,abs tuck-fl-row:lats,upperback adv-tuck-fl:lats,abs straddle-fl:lats,abs full-fl:lats,abs tuck-bl:lats,biceps skin-cat:lats,abs planche-lean:fdelt tuck-planche:fdelt crow:fdelt,abs
mu-transition:lats,chest neg-mu:lats,chest muscle-up:lats,chest,triceps ring-mu:lats,chest,triceps burpees:quads,chest mountain:abs bear-crawl:abs,fdelt jumping-jacks:calves high-knees:quads
skater-jumps:glutes,quads db-thruster:quads,fdelt db-snatch:glutes,fdelt
'''.split())})
def add(i, f, **k):
    P7.reg(i, f, **k); g0 = P7.PAT7B.pop(i)
    def g(t, C, cal):
        d = g0(t, C, cal); M = C.K.solve(d['P'])
        for S in 'LR':       # Kniescheibe aus der Beugung ableiten (IK-Pol kippt bei stark gebeugtem Knie um)
            q = d['P']['leg' + S]
            if 'ankle' in q: a = M['thigh' + S][:3, 1].copy(); b = M['shin' + S][:3, 1].copy(); d['P']['leg' + S] = {'ankle_t': q['ankle'], 'thigh': a, 'shin': b, 'pole': a - b + 0.12 * orth(q.get('pole', FW), nrm(a + b)), 'foot': q['foot'], 'toe': q['toe']}
        return d
    PAT8B[i] = g
def spl(s, ts, vs):
    """Weiche Kurve durch Stützwerte (Hermite, Catmull-Rom-Tangenten, an den Enden Halt)."""
    vs = [np.asarray(v, float) for v in vs]; n = len(ts); s = min(max(s, ts[0]), ts[-1]); i = max(0, min(n - 2, sum(s >= q for q in ts) - 1)); h = ts[i + 1] - ts[i]; u = (s - ts[i]) / h
    m = lambda j: vs[0] * 0 if j in (0, n - 1) else (vs[j + 1] - vs[j - 1]) / (ts[j + 1] - ts[j - 1])
    return (2 * u ** 3 - 3 * u ** 2 + 1) * vs[i] + (u ** 3 - 2 * u ** 2 + u) * h * m(i) + (3 * u ** 2 - 2 * u ** 3) * vs[i + 1] + (u ** 3 - u ** 2) * h * m(i + 1)
def elb(u): return np.cross(X, nrm(u))          # Ellbogenspitze bei gestrecktem Arm in Richtung u (Arm in der Seitenebene)
def legd(e): return A3(0, -math.cos(R_(e)), math.sin(R_(e)))   # rücklings: Beinrichtung mit Hebewinkel e (0 = waagerecht zu den Füßen, 90 = senkrecht hoch)
def leg(P, S, th, sn, pole, pt=0.75, fz=None):
    """Bein über Richtungen; pt = wie weit der Fuß gestreckt ist (1 = Verlängerung des Schienbeins, 0 = 90°)."""
    th = nrm(th); sn = nrm(sn); pole = th - sn + 0.12 * orth(pole, nrm(th + sn)); v = orth(pole, sn); f = nrm(sn * pt + v * (1 - pt) + v * 0.12); P['leg' + S] = {'thigh': th, 'shin': sn, 'pole': np.asarray(pole, float), 'foot': (f, nrm(orth(-sn * (1 - pt) + v * pt, f)) if fz is None else fz), 'toe': (f, nrm(orth(-sn * (1 - pt) + v * pt, f)))}
def straight(C, P, S, sh, g, ax, r, grips, hz=None):
    """Gestreckter (oder fast gestreckter) Arm an einen Griff; Handrücken dreht mit dem Unterarm mit."""
    u = nrm(g - sh); hold(C, P, S, sh, g, ax, r, elb(u) + X * SX[S] * 0.25, np.cross(u, X) if hz is None else hz, grips)
def para(G, gx, gz):
    for sd in (-1, 1):
        x = sd * gx; G.cyl(A3(x, -0.20, gz), A3(x, 0.20, gz), 0.018, 'chrome', 'grip', 16)
        for e in (-1, 1): G.cyl(A3(x, e * 0.16, 0.02), A3(x, e * 0.16, gz), 0.014, 'frame', 'none', 12, rec=False); G.box((x, e * 0.16, 0.012), (0.24, 0.06, 0.024), None, 'frame', 'none', 0.004, rec=False); G.box((x, e * 0.16, 0.012), (0.03, 0.064, 0.026), None, 'acc', 'none', 0.0, rec=False)

# ================================================================================================ Stütz am Boden
def plank(t, C, cal):
    s = ease(t); zs = 0.045 + C.LU * 0.995; bod = lambda a: line_body(C, a, toe_ank(0, 0.38), neck=a * 0.93, phi=0.38, pr=lerp(0.24, 0.12, s)); a = bis(lambda a: mid(C.shoulders(bod(a))[0])[2] - zs, R_(50), R_(100)); P = bod(a); sh, _ = C.shoulders(P)
    for S in 'LR': f = nrm((-SX[S] * 0.22, -1.0, -0.01)); setarm(P, S, uarm=nrm((0, -0.02, -1.0)), farm=f, hdir=f, hz=UP * 0.75 + X * SX[S] * 0.6, pole=BK)
    return dict(P=P, gear=lambda G: None, grips=[])
add('plank', plank)
def quad(C, a, neck=None, hy=0.0, hz=0.528):
    P = C.torso(A3(0, hy, hz), a, a, a, a * 0.9 if neck is None else neck); clav(P, a, 0, 0.10); return P
def plank_tap(t, C, cal):
    s = ease(t); kR = 1 - smooth(0.0, 0.42, s); kL = smooth(0.58, 1.0, s); W = C.ARM * 0.985; bod = lambda a: line_body(C, a, toe_ank(0, 0.42), tx=0.10, neck=a * 0.9, phi=0.42, pr=0.18)
    a = bis(lambda a: mid(C.shoulders(bod(a))[0])[2] - 0.036 - W, R_(50), R_(89)); P = bod(a); P = shift(P, X * 0.035 * (kR - kL)); sh, _ = C.shoulders(P); D, B = ld(a)
    for S, k in (('L', kL), ('R', kR)):
        sx = SX[S]; o = 'R' if S == 'L' else 'L'; fl = A3(sx * 0.185, sh[S][1], 0.036); tp = sh[o] + B * 0.125 - D * 0.05 - X * SX[o] * 0.045; w = vlerp(fl, tp, k) + (B * 0.0 + BK * 0.06) * math.sin(math.pi * k)
        flat(P, S, w, vlerp((0, -1, 0), -X * sx * 0.95 + (-B) * 0.35, smooth(0, 0.8, k)), UP * math.cos(math.pi * 0.95 * smooth(0, 0.9, k)) + FW * math.sin(math.pi * 0.95 * smooth(0, 0.9, k)), X * sx * 0.6 - D * 0.8 + B * k * 0.6)
    return dict(P=P, gear=lambda G: None, grips=[])
add('plank-tap', plank_tap)
def mountain(t, C, cal):
    """Bergsteiger: Hüfte leicht angehoben, Knie schwingt dicht über dem Boden unter den Bauch (Knie minimal nach außen)."""
    s = ease(t); W = C.ARM * 0.985; bod = lambda a: line_body(C, a, toe_ank(0, 0.42), neck=a * 0.88, phi=0.42, pr=0.18)
    a = bis(lambda a: mid(C.shoulders(bod(a))[0])[2] - 0.036 - W, R_(50), R_(89)); P0 = bod(a); s0, M0 = C.shoulders(P0); a2 = a + R_(13); P = C.torso(A3(0, 0, 0), a2, a2, a2 - R_(3), a * 0.88); clav(P, a2 - R_(3), 0.0, 0.18); sh, _ = C.shoulders(P); shift(P, mid(s0) - mid(sh)); sh, M = C.shoulders(P); D, B = ld(a2)
    for S in 'LR': flat(P, S, A3(SX[S] * 0.20, sh['L'][1], 0.036), (0, -1, 0), UP, X * SX[S] * 0.5 - D)
    dr = lambda g: A3(0, math.cos(R_(g)), -math.sin(R_(g)))        # Winkel: 0 = waagerecht nach hinten, 90 = senkrecht nach unten
    for S, k in (('L', 1 - s), ('R', s)):
        sx = SX[S]; h = M['thigh' + S][:3, 3]; back = C.K.world(M0, 'shin' + S); v = back - h; gb = math.degrees(math.atan2(-v[2], v[1])); w = R_(20) * math.sin(math.pi * k); kn = h + (dr(lerp(gb, 141, k)) * math.cos(w) + X * sx * math.sin(w)) * C.L['thighL']
        an = kn + dr(float(spl(k, (0, 0.25, 0.5, 0.75, 1), (gb, -12, -28, -15, 7)))) * C.L['shinL']; an = vlerp(back, an, smooth(0, 0.25, k)); q = smooth(0, 0.35, k); ph = lerp(0.42, 0.15, k); f = nrm(vlerp((0, -math.sin(ph), -math.cos(ph)), (0, 0.80, -0.60), q)); fz = nrm(orth(FW * math.cos(ph) + UP * 0.2, f))
        P['leg' + S] = {'ankle': an, 'pole': kn - (h + an) / 2 + B * 0.03, 'foot': (f, fz), 'toe': (nrm(vlerp(TOE[0], f, q)), nrm(vlerp(TOE[1], fz, q)))}
    return dict(P=P, gear=lambda G: None, grips=[])
add('mountain', mountain)
def bear(t, C, cal):
    s = ease(t); zk = 0.13; hipz = 0.52; a = bis(lambda a: mid(C.shoulders(quad(C, a, hz=hipz))[0])[2] - 0.036 - C.ARM * 0.965, R_(60), R_(110)); P = quad(C, a, a * 0.86, hz=hipz); P = shift(P, X * 0.02 * math.cos(math.pi * s)); sh, M = C.shoulders(P); D, B = ld(a); uR = 1 - smooth(0, 0.5, s); uL = smooth(0.5, 1, s)
    for S, k in (('L', uL), ('R', uR)): flat(P, S, A3(SX[S] * 0.19, sh['L'][1] - 0.02 - 0.10 * k, 0.036 + 0.07 * k), (0, -1, -0.45 * k), UP, X * SX[S] * 0.3 - D)
    for S, k in (('L', uR), ('R', uL)):   # diagonal: rechte Hand + linker Fuß
        ph = 0.62; an = toe_ank(0.31 - 0.10 * k, ph) + X * SX[S] * 0.11 + UP * 0.05 * k; f = A3(0, -math.sin(ph), -math.cos(ph)); fz = A3(0, -math.cos(ph), math.sin(ph)); P['leg' + S] = {'ankle': an, 'pole': FW + UP * -0.6, 'foot': (f, fz), 'toe': (nrm(vlerp(TOE[0], f, 0.5 * k)), nrm(vlerp(TOE[1], fz, 0.5 * k)))}
    return dict(P=P, gear=lambda G: None, grips=[])
add('bear-crawl', bear)
def bird(t, C, cal):
    s = ease(t); W = C.ARM * 0.985; a = bis(lambda a: mid(C.shoulders(quad(C, a))[0])[2] - 0.036 - W, R_(60), R_(120)); P = quad(C, a, lerp(a * 0.93, a * 0.80, s)); clav(P, a, 0.25 * s, 0.10, 'R'); sh, _ = C.shoulders(P); D, B = ld(a); kn = {'thigh': A3(0, 0, -1), 'shin': nrm((0, 1.0, 0.12)), 'pole': FW, 'foot': (nrm((0, 1, 0.25)), nrm((0, 0.25, -1))), 'toe': (nrm((0, 1, 0.25)), nrm((0, 0.25, -1)))}
    P['legR'] = dict(kn); w = R_(lerp(0, 92, s)); th = A3(0, math.sin(w), -math.cos(w)); w2 = R_(lerp(96.8, 93, smooth(0, 1, s)) ); k2 = w + (R_(91.7) - w) * (1 - s); sn = A3(0, math.sin(w2), -math.cos(w2)); leg(P, "L", th, sn, orth(FW + UP * -1.0 * s, sn), 0.95)
    flat(P, 'L', A3(0.185, sh['L'][1], 0.036), (0, -1, 0), UP, X * 0.3 - D)
    w3 = R_(lerp(0, 100, s)); g0 = A3(-0.185, sh['R'][1], 0.036); u = A3(0, -math.sin(w3), -math.cos(w3)); wr = sh['R'] + u * W; flat(P, 'R', vlerp(g0, wr, smooth(0, 0.15, s)), nrm(vlerp((0, -1, 0), u, smooth(0, 0.8, s))), nrm(vlerp(UP, UP * 0.8 - X * 0.6, s)), elb(u) - X * 0.2)
    return dict(P=P, gear=lambda G: None, grips=[])
add('bird-dog', bird)

# ================================================================================================ Seitstütz (frontal, Brust zur Kamera, Kopf rechts, linke Seite unten)
def dY(w): return A3(math.sin(w), 0, math.cos(w)), FW
def rY(v, w): c, s = math.cos(w), math.sin(w); v = np.asarray(v, float); return A3(v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c)
def side_body(C, wl, wt, neck=None, ankw=0.045):
    """Körper seitlich: Beine mit Winkel wl, Rumpf wt (Drehung um Y, 90° = waagerecht, Kopf rechts)."""
    wp = wl * 0.55 + wt * 0.45; P = {'pelvis': (A3(0, 0, 0), *dY(wp)), 'spine': dY(wt * 0.75 + wl * 0.25), 'chest': dY(wt), 'neck': dY(wt if neck is None else neck), 'head': dY(wt if neck is None else neck)}
    for S in 'LR':
        sx = SX[S]; q = P7.X * sx; d = rY((-sx * (0.088 - ankw), 0, -C.L['thighL'] - C.L['shinL']), wl); n = nrm(d); P['leg' + S] = {'thigh': n, 'shin': n, 'pole': FW, 'foot': (nrm(FW * 0.95 + n * 0.31), -n), 'toe': (FW, -n)}
        P.setdefault('arm' + S, {})['clav'] = (nrm(rY(q * 0.945 + BK * 0.319 - UP * 0.07, wt)), FW)
    return P
def side_plank(t, C, cal, drop=0.02, d0=0.0, bench=False):
    s = ease(t); zE = 0.045; LUz = C.LU * 0.999; za = 0.076; HB = 0.42
    def conf(wl, wt, neck=None):
        P = side_body(C, wl, wt, neck); M = C.K.solve(P); A = C.K.world(M, 'shinR' if bench else 'shinL'); P['pelvis'] = (A3(0, 0, (HB + 0.05 if bench else za)) - A * A3(1, 0, 1), *P['pelvis'][1:]); return P
    shz = lambda P: C.shoulders(P)[0]['L']
    w0 = bis(lambda w: shz(conf(w, w))[2] - zE - LUz, R_(45), R_(110)); P0 = conf(w0, w0); xE = shz(P0)[0]
    k = lerp(d0, drop, s); f1 = lambda dw: (lambda wl: (wl, bis(lambda wt: (lambda q: q[2] - zE - math.sqrt(LUz ** 2 - min(0.27, abs(q[0] - xE)) ** 2))(shz(conf(wl, wt))), R_(35), R_(100))))(w0 + dw)
    if bench: wl, wt = w0 - k * 1.6, None; wl, wt = f1(-k * 1.6)
    else: wl, wt = f1(k)
    P = conf(wl, wt, wt * 0.96); sh, _ = C.shoulders(P); E = A3(xE, 0, zE); E = E + A3(0, sh['L'][1], 0); f = nrm((0.50, -0.87, -0.01)); setarm(P, 'L', uarm=nrm(E - sh['L']), farm=f, hdir=f, hz=nrm(UP * 0.8 + X * 0.5), pole=BK)
    u = nrm((0.02, -0.02, 1.0)); setarm(P, 'R', uarm=u, farm=u, hdir=u, hz=BK, pole=X)
    if bench:   # unteres Bein frei unter der Bank
        n = nrm(P['legR']['thigh'] * A3(1, 1, 1) + A3(0, 0, -0.16)); P['legL'] = {'thigh': n, 'shin': n, 'pole': FW, 'foot': (nrm(FW * 0.95 + n * 0.31), -n), 'toe': (FW, -n)}
    def gear(G):
        if not bench: return
        xk = 0.09; G.box((xk, 0.05, HB - 0.035), (0.30, 0.95, 0.07), None, 'pad', 'bench', 0.012); G.box((xk, 0.05, HB - 0.085), (0.10, 0.86, 0.03), None, 'frame', 'none')
        for y in (-0.36, 0.46): G.box((xk, y, (HB - 0.10) / 2), (0.06, 0.06, HB - 0.10), None, 'frame', 'none'); G.box((xk, y, 0.015), (0.40, 0.07, 0.03), None, 'frame', 'none'); [G.box((xk + e * 0.18, y, 0.02), (0.05, 0.075, 0.03), None, 'acc', 'none', 0.0, rec=False) for e in (-1, 1)]
    return dict(P=P, gear=gear, grips=[], view='front')
add('side-plank', side_plank, drop=0.03)
add('side-plank-hip', side_plank, d0=-0.22, drop=0.045)
add('copenhagen', side_plank, drop=0.05, bench=True)

# ================================================================================================ Rückenlage am Boden (Kopf links, Füße rechts)
def supine(C, cal, a0=-90, a1=None, a2=None, a3=None, z=0.105):
    a1 = a0 if a1 is None else a1; a2 = a1 if a2 is None else a2; a3 = a2 if a3 is None else a3; P = C.torso(A3(0, cal['d'][0], z + cal['d'][1]), R_(a0), R_(a1), R_(a2), R_(a3)); return P
FLOOR = [dict(mask='pelvis', p0=A3(0, 0, 0), n=UP)]
def overhead(C, P, a, w, sx_=0.06):
    """Arme gestreckt über Kopf: w = Winkel gegen die Rumpfachse nach vorn (Bauchseite)."""
    D, B = ld(a)
    for S in 'LR': u = nrm(D * math.cos(w) + B * math.sin(w) + X * SX[S] * sx_); setarm(P, S, uarm=u, farm=u, hdir=u, hz=X * SX[S] * 0.6 - B, pole=B + X * SX[S] * 0.4)
def hollow(t, C, cal):
    s = ease(t); P = supine(C, cal, -88, -84, lerp(-68, -64, s), lerp(-56, -52, s)); clav(P, R_(-66), 0.35, 0.0); overhead(C, P, R_(lerp(-68, -64, s)), R_(8)); n = legd(lerp(15, 19, s))
    for S in 'LR': leg(P, S, n + X * SX[S] * -0.03, n + X * SX[S] * -0.03, UP, 0.95)
    return dict(P=P, gear=lambda G: None, grips=[], contacts=FLOOR)
add('hollow-hold', hollow)
def deadbug(t, C, cal):
    s = ease(t); P = supine(C, cal, -89, -89, -88, -84); clav(P, R_(-88), 0.0, 0.10)
    for S, k in (('L', smooth(0.5, 1, s)), ('R', 1 - smooth(0, 0.5, s))):   # Arm k = nach hinten
        w = R_(lerp(90, 172, k)); u = A3(SX[S] * 0.04, -math.cos(w), math.sin(w)); u = nrm(u); setarm(P, S, uarm=u, farm=u, hdir=u, hz=X * SX[S], pole=elb(u))
    for S, k in (('L', 1 - smooth(0, 0.5, s)), ('R', smooth(0.5, 1, s))): th = legd(lerp(92, 13, k)); sn = legd(lerp(2, 11, k)); leg(P, S, th, sn, UP, 0.35)
    return dict(P=P, gear=lambda G: None, grips=[], contacts=FLOOR)
add('dead-bug', deadbug)
def vup(t, C, cal):
    s = ease(t); P = supine(C, cal, lerp(-90, -62, s), lerp(-90, -48, s), lerp(-88, -34, s), lerp(-84, -26, s)); a = R_(lerp(-88, -34, s)); clav(P, a, lerp(0.35, 0.05, s), lerp(0, 0.2, s)); e = lerp(1, 58, s); n = legd(e); sh, M = C.shoulders(P)
    for S in 'LR': leg(P, S, n - X * SX[S] * 0.03, n - X * SX[S] * 0.03, orth(UP + BK * s, n), 0.95)
    M = C.K.solve(P); D, B = ld(a); tgt = nrm(C.K.world(M, 'shinL') * A3(0, 1, 1) - mid(sh)); w1 = math.atan2(tgt @ B, tgt @ D); overhead(C, P, a, lerp(R_(4), w1, s), lerp(0.10, 0.0, s)); return dict(P=P, gear=lambda G: None, grips=[], contacts=FLOOR)
add('v-up', vup)
def crunch(t, C, cal):
    s = ease(t); P = supine(C, cal, lerp(-90, -88, s), lerp(-90, -76, s), lerp(-88, -52, s), lerp(-84, -40, s)); a = R_(lerp(-88, -52, s)); clav(P, a, 0.10, 0.0); sh, M = C.shoulders(P); H = P['pelvis'][0]; hd = C.K.world(M, 'neck'); Dh, Bh = P['head']
    for S in 'LR':
        sx = SX[S]; P['leg' + S] = {'ankle': A3(sx * 0.13, H[1] - 0.47, 0.069), 'pole': UP + FW * 0.2, 'foot': FOOT, 'toe': TOE}; f = nrm(Dh * 0.95 - X * sx * 0.25 + Bh * 0.05); w = hd + Dh * 0.055 + X * sx * 0.115 + Bh * 0.0 - f * 0.06; flat(P, S, w, f, X * sx, X * sx * 1.0 - Dh * 0.2 + Bh * 0.35)
        P['arm' + S]['hz'] = X * sx
    return dict(P=P, gear=lambda G: None, grips=[], contacts=FLOOR)
add('crunch', crunch)
def revcrunch(t, C, cal):
    s = ease(t); P0 = supine(C, cal, -89, -89, -88, -84, 0.112); y0, z0 = mid(C.shoulders(P0)[0])[1:]; P = supine(C, cal, lerp(-89, -128, s), lerp(-89, -108, s), lerp(-88, -91, s), -84); clav(P, R_(-88), 0, 0); sh, _ = C.shoulders(P); shift(P, A3(0, y0, z0) - mid(sh)); sh, _ = C.shoulders(P)
    e = lerp(92, 142, s); th = legd(e); sn = legd(lerp(4, 40, s))
    for S in 'LR': sx = SX[S]; leg(P, S, th, sn, orth(BK + UP, sn), 0.5); flat(P, S, A3(sx * 0.33, y0 - 0.50, 0.040), (sx * 0.12, -1, 0), UP, A3(sx * 0.5, 0.0, 1.0))
    return dict(P=P, gear=lambda G: None, grips=[])
add('reverse-crunch', revcrunch)
def dragon(t, C, cal):
    s = ease(t); TOP = BENCH_TOP; e = lerp(66, 12, s); a2 = R_(-90 - e * 0.80); P = C.torso(A3(0, 0, 0), R_(-90 - e), R_(-90 - e), a2, R_(-82)); clav(P, a2, 0.15, -0.05); sh, _ = C.shoulders(P); shift(P, A3(0, 0.42, TOP + lerp(0.095, 0.105, s)) - mid(sh)); sh, _ = C.shoulders(P); n = legd(e); grips = []
    for S in 'LR': sx = SX[S]; leg(P, S, n - X * sx * 0.03, n - X * sx * 0.03, orth(UP + BK, n), 0.95); g = A3(sx * (BENCH_W / 2 + 0.005), 0.72, TOP - 0.03); hold(C, P, S, sh[S], g, FW, 0.02, (sx * 0.55, 0.15, 1.0), X * sx + BK * 0.2, grips)
    return dict(P=P, gear=lambda G: G.bench(-0.42, 0.80), grips=grips)
add('dragon-flag', dragon)

# ================================================================================================ Hängen: Bauch
def hbar(C, a, gx, el, y0, kind='bar', zt=PU_Z, neck=None):
    """Rumpf (a0, a1, a2 in Grad) an gestreckten Armen unter dem Griff; y0 = Schulter hinter (+) der Stange."""
    a2 = R_(a[2]); P = C.torso(A3(0, 0, 0), R_(a[0]), R_(a[1]), a2, R_(a[2] * 0.6 if neck is None else neck)); clav(P, a2, el); sh, _ = C.shoulders(P); L = C.ARM * 0.987 + C.K.GR
    shift(P, A3(0, y0, zt - math.sqrt(L * L - (gx - sh['L'][0]) ** 2 - y0 * y0)) - mid(sh)); sh, M = C.shoulders(P); return P, sh, M
def grab(C, P, sh, gx, zt=PU_Z, kind='bar', y=0.0):
    grips = []
    for S in 'LR': g = A3(SX[S] * gx, y, zt); straight(C, P, S, sh[S], g, X if kind == 'bar' else FW, 0.016 if kind == 'bar' else RING_TUBE, grips, None if kind == 'bar' else X * SX[S])
    return grips
def down(f): return A3(0, -math.sin(R_(f)), -math.cos(R_(f)))
def hang_abs(t, C, cal, kind='knee'):
    s = ease(t); gx = 0.27; Z = {'knee': (-32, -16, -8), 'leg': (-26, -16, -10), 'obl': (-30, -16, -8)}[kind]; P, sh, M = hbar(C, tuple(q * s for q in Z), gx, lerp(0.18, 0.05, s), lerp(0.01, 0.09, s), neck=-2); f1 = {'knee': 112, 'leg': 96, 'obl': 108}[kind]
    for S in 'LR':
        sx = SX[S]; th = down(lerp(6, f1, s)); sn = down(lerp(-8, f1 - 2, s)) if kind == 'leg' else down(lerp(-22, 2, s)); leg(P, S, th - X * sx * 0.02, sn, orth(FW + UP * s, sn), 0.75)
    if kind == 'obl':   # Becken und Beine drehen zur rechten Schulter
        w = R_(-38) * s; c = P['pelvis'][0]; D = P['pelvis'][1]; P['pelvis'] = (c, D, rot_z(P['pelvis'][2], w)); P['spine'] = (P['spine'][0], rot_z(P['spine'][1], w * 0.5)); D2 = nrm(D + X * 0.22 * s); P['pelvis'] = (c, D2, orth(P['pelvis'][2], D2))
        for S in 'LR': P['leg' + S] = {q: (tuple(rot_z(x, w) for x in v) if isinstance(v, tuple) else rot_z(v, w)) for q, v in P['leg' + S].items()}
        sh2, _ = C.shoulders(P); shift(P, mid(sh) - mid(sh2)); sh, _ = C.shoulders(P)
    grips = grab(C, P, sh, gx); return dict(P=P, gear=lambda G: pu_rack(G), grips=grips)
add('hanging-knee', hang_abs)
add('hanging-leg', hang_abs, kind='leg')
add('hanging-oblique', hang_abs, kind='obl')
def t2b(t, C, cal):
    s = ease(t); gx = 0.29; Z = PU_Z; LG = C.L['thighL'] + C.L['shinL'] + 0.10
    def conf(q, y0): return hbar(C, (q * 1.28, q, q * 0.80), gx, lerp(0.18, -0.02, s), y0, neck=q * 0.55)
    dist = lambda q: np.linalg.norm(conf(q, 0.30)[2]['thighL'][:3, 3] * A3(0, 1, 1) - A3(0, -0.02, Z - 0.02)) - LG
    s_ = s; q1 = bis(dist, -20, -95); P, sh, M = conf(lerp(0, q1, s), lerp(0.01, 0.30, smooth(0, 1, s))); h = conf(q1, 0.30)[2]['thighL'][:3, 3]; d = A3(0, -0.02, Z - 0.02) - h; f1 = math.degrees(math.atan2(-d[1], -d[2])) % 360
    for S in 'LR': n = down(lerp(4, f1, s)); leg(P, S, n - X * SX[S] * 0.03, n - X * SX[S] * 0.03, orth(rot_x(FW, -R_(lerp(4, f1, s))), n), 0.9)
    grips = grab(C, P, sh, gx); return dict(P=P, gear=lambda G: pu_rack(G), grips=grips)
add('toes-to-bar', t2b)
def wiper(t, C, cal):
    s = ease(t); gx = 0.30; ph = R_(lerp(-52, 52, s)); P, sh, M = hbar(C, (-66, -52, -38), gx, 0.0, 0.24, neck=-12)
    w = -ph * 0.55; D, B = P['pelvis'][1:]; q = lambda v, w: v * math.cos(w) + np.cross(D, v) * math.sin(w); P['pelvis'] = (P['pelvis'][0], D, q(B, w)); D1, B1 = P['spine']; P['spine'] = (D1, B1 * math.cos(w * 0.5) + np.cross(D1, B1) * math.sin(w * 0.5)); m0 = mid(sh); sh, _ = C.shoulders(P); shift(P, m0 - mid(sh)); sh, _ = C.shoulders(P)
    n = nrm(A3(0, -0.42, 0.91) * math.cos(ph) + X * math.sin(ph))
    for S in 'LR': leg(P, S, n - np.cross(n, FW) * 0.0, n, orth(BK + UP * 0.3, n), 0.9)
    grips = grab(C, P, sh, gx); return dict(P=P, gear=lambda G: pu_rack(G), grips=grips, view='front')
add('windshield', wiper)
def rollout(t, C, cal):
    s = ease(t); gx = 0.20; W = C.ARM * 0.985 + C.K.GR; L = 2.1; anc = A3(0, -0.95, 0.36 + L); a = R_(lerp(16, 70, s))
    P = C.torso(A3(0, 0, 0), a, a, a, a * 0.85); D, B = ld(a)
    for S in 'LR': P['leg' + S] = {'thigh': nrm(-D * 0.427 - B * 0.022 + X * SX[S] * 0.03), 'shin': nrm((0, 1.0, 0.12)), 'pole': B, 'foot': (nrm((0, 1.0, 0.25)), nrm((0, 0.25, -1.0))), 'toe': (nrm((0, 1.0, 0.25)), nrm((0, 0.25, -1.0)))}
    clav(P, a, lerp(0.0, 0.30, s), lerp(0.15, 0.05, s)); M = C.K.solve(P); kn = C.K.world(M, 'thighL'); shift(P, A3(0, -kn[1], 0.058 - kn[2])); sh, _ = C.shoulders(P)
    ring = lambda p: A3(0, anc[1] - L * math.sin(p), anc[2] - L * math.cos(p)); m = sh['L'] - X * gx; f = lambda p: np.linalg.norm(ring(p) - m) - W; pn = min(np.linspace(-0.6, 0.6, 121), key=lambda p: np.linalg.norm(ring(p) - m)); p = bis(f, pn, pn + 0.6); r0 = ring(p); grips = []
    for S in 'LR': straight(C, P, S, sh[S], r0 + X * SX[S] * gx, X, RING_TUBE, grips)
    def gear(G):
        for S, g, ax, _r in grips: ring_at(G, g, ax, anc + X * SX[S] * gx - g, 0.6)
    return dict(P=P, gear=gear, grips=grips)
add('ring-rollout', rollout)

# ================================================================================================ L-Sit (Parallettes / Ringe)
def lsit(t, C, cal, kind='par', legs='LL', gz=0.32):
    s = ease(t); ring = kind == 'ring'; gx = 0.255; a = R_(lerp(6, 10, s)); P = C.torso(A3(0, 0, 0), a, a, a + R_(4), R_(2)); clav(P, a, lerp(-0.02, -0.12, s), 0.08); sh, _ = C.shoulders(P); L = C.ARM * 0.988 + C.K.GR; y0 = lerp(-0.03, -0.06, s)
    shift(P, A3(0, y0, gz + math.sqrt(L * L - y0 * y0 - (gx - 0.185) ** 2)) - mid(sh)); sh, _ = C.shoulders(P); grips = []; w_ = R_(18) if ring else 0
    for S, q in zip('LR', legs):
        sx = SX[S]; e = lerp(-7, 1, s)
        if q == 'L': n = legd(e); leg(P, S, n - X * sx * 0.05, n - X * sx * 0.05, UP, 0.95)
        else: leg(P, S, legd(lerp(27, 35, s) if legs == 'TT' else lerp(24, 32, s)) + X * sx * 0.03, nrm((0, lerp(0.12, 0.30, s), -1.0)), FW + UP * 0.3, 0.55)
        hold(C, P, S, sh[S], A3(sx * gx, 0, gz), rot_z(FW, sx * w_), RING_TUBE if ring else 0.018, (sx * 0.2, 1.0, 0.1), rot_z(X * sx, sx * w_), grips)
    def gear(G):
        if ring:
            for S, g, ax, _r in grips: ring_at(G, g, ax, UP, 0.5)
        else: para(G, gx, gz)
    return dict(P=P, gear=gear, grips=grips)
add('lsit', lsit)
add('lsit-one', lsit, legs='TL')
add('ring-lsit', lsit, kind='ring')
add('ring-tuck-lsit', lsit, kind='ring', legs='TT', gz=0.42)

# ================================================================================================ Handstand
def hs(t, C, cal, belly='room', wall=True, push=False, rev=False):
    """belly = 'room': Rücken zur Wand, 'wall': Bauch zur Wand. push: absenken bis der Kopf den Boden berührt."""
    s = ease(t); k = s if push else 0.0; wy = 0.30 if belly == 'room' else 0.22; gx = 0.23 if push else 0.20; sd = 1 if belly == 'wall' else -1; ys = lerp(0.0, 0.085 if belly == 'room' else -0.085, k)   # Schulter relativ zu den Händen (+Y = Wand)
    zs = lerp(0.036 + math.sqrt((C.ARM * 0.985) ** 2 - 0.03 ** 2), 0.335, k); clr = 0.092 if belly == 'room' else 0.088; Lk = 1.30; be = math.asin((wy - clr - ys) / Lk) if wall else R_(lerp(1.5, -1.5, s))
    a = math.pi - be * sd; P = line_body(C, a, A3(0, 0, 0), feet='point', el=lerp(0.32, 0.05, k), neck=a - R_(lerp(24, 10, k)), tx=0.0)
    if belly == 'room': P = yawP(P, math.pi, A3(0, 0, 0))
    sh, _ = C.shoulders(P); shift(P, A3(0, ys, zs) - mid(sh) - X * mid(sh)[0]); sh, _ = C.shoulders(P); B = UP * 0 + (FW if belly == 'room' else BK)
    for S in 'LR': sx = 1 if sh[S][0] > 0 else -1; flat(P, S, A3(sx * gx, 0, 0.036), (sx * 0.12, -B[1], 0), UP, A3(sx * 0.75, 0, 0) + B * 0.9)
    def gear(G):
        if wall: G.box((0, wy + 0.06, 1.06), (1.10, 0.12, 2.12), None, 'rubber', 'plate', 0.004); G.box((0, wy + 0.06, 0.03), (1.12, 0.135, 0.06), None, 'acc', 'none', 0.0, rec=False)
    return dict(P=P, gear=gear, grips=[])
add('wall-hs', hs, belly='wall')
add('chest-wall-hs', hs, belly='wall')
add('free-hs', hs, wall=False)
add('wall-hspu', hs, push=True)
add('wall-hspu-neg', hs, push=True)

# ================================================================================================ Front Lever / Back Lever / Skin the Cat
def fl(t, C, cal, kind='tuck', row=False):
    s = ease(t); y0 = {'tuck': 0.27, 'adv': 0.31, 'str': 0.38, 'full': 0.44}[kind]; h = 0 if row else lerp(5, 0, s); rd = 10 if kind == 'tuck' else 2; gx = 0.24
    P, sh, M = hbar(C, (-90 + h - rd, -90 + h, -90 + h + rd * 1.4), gx, -0.08, y0, neck=-74)
    if row: T = vlerp(mid(sh), A3(0, 0.17, PU_Z - 0.235), s); shift(P, T - mid(sh)); sh, M = C.shoulders(P)
    for S in 'LR':
        sx = SX[S]
        if kind == 'tuck': leg(P, S, legd(128 - h) + X * sx * 0.03, legd(-6 - h), UP + BK * 0.4, 0.8)
        elif kind == 'adv': leg(P, S, legd(90 - h) + X * sx * 0.03, legd(-2 - h), UP + BK * 0.2, 0.8)
        else: n = legd(-h); n = nrm(n + X * sx * (0.62 if kind == 'str' else -0.05)); leg(P, S, n, n, UP, 0.95)
    if not row: grips = grab(C, P, sh, gx)
    else:
        grips = []
        for S in 'LR': sx = SX[S]; g = A3(sx * gx, 0, PU_Z); u = nrm(g - sh[S]); hold(C, P, S, sh[S], g, X, 0.016, vlerp(elb(u) + X * sx * 0.25, (sx * 0.45, -0.15, -1.0), smooth(0, 0.35, s)), np.cross(u, X), grips)
    return dict(P=P, gear=lambda G: pu_rack(G), grips=grips, az=142)
add('tuck-fl', fl)
add('tuck-fl-row', fl, row=True)
add('adv-tuck-fl', fl, kind='adv')
add('straddle-fl', fl, kind='str')
add('full-fl', fl, kind='full')
def cat(t, C, cal, seq=((0, 1), (0, -262)), hold_=False):
    """Gestreckte Arme an Ringen, Rumpf dreht rückwärts: 0° Hang, −90° Front Lever, −180° kopfüber, −270° Back Lever."""
    s = 0.5 * ease(t) + 0.5 * t if not hold_ else ease(t); gx = 0.22
    if hold_: a = lerp(-262, -268, s); f = 118; k = 134
    else: a = lerp(0, -258, s); f = float(spl(s, (0, 0.48, 0.78, 1), (8, 118, 122, 78))); k = float(spl(s, (0, 0.48, 0.78, 1), (22, 128, 128, 92)))
    y0 = 0.27 * math.sin(R_(-a)); rd = 10 * smooth(0, 0.3, s) if not hold_ else 6; P, sh, M = hbar(C, (a - rd, a, a + rd), gx, lerp(0.15, -0.05, smooth(0, 0.35, s)) if not hold_ else -0.05, y0, zt=PU_Z, neck=a + 14 * (0 if hold_ else 1) - (22 if hold_ else 0)); D, B = ld(R_(a - rd))
    for S in 'LR':
        sx = SX[S]; F, K_ = R_(f), R_(f - k); th = -D * math.cos(F) + B * math.sin(F); sn = -D * math.cos(K_) + B * math.sin(K_); leg(P, S, th + X * sx * 0.03, sn, B * math.cos(K_) + D * math.sin(K_), 0.8)
    grips = grab(C, P, sh, gx, kind='ring')
    def gear(G):
        for S, g, ax, _r in grips: ring_at(G, g, ax, UP, 0.35)
    return dict(P=P, gear=gear, grips=grips)
add('skin-cat', cat)
add('tuck-bl', cat, hold_=True)

# ================================================================================================ Planche, Krähe
def planche_lean(t, C, cal):
    s = ease(t); W = C.ARM * 0.985; q = lerp(0.03, 0.20, s); zs = 0.036 + math.sqrt(W * W - q * q); ph = lerp(0.42, 0.10, s); bod = lambda a: line_body(C, a, toe_ank(0, ph), neck=a * 0.86, phi=ph, pr=lerp(0.20, 0.34, s)); a = bis(lambda a: mid(C.shoulders(bod(a))[0])[2] - zs, R_(45), R_(95)); P = bod(a); sh, _ = C.shoulders(P); shift(P, FW * (sh['L'][1] + q)); sh, _ = C.shoulders(P)
    for S in 'LR': sx = SX[S]; flat(P, S, A3(sx * 0.20, 0, 0.036), (sx * 0.75, -0.66, 0), UP, X * sx * 0.3 + BK)
    return dict(P=P, gear=lambda G: None, grips=[])
add('planche-lean', planche_lean)
def tuck_planche(t, C, cal):
    s = ease(t); W = C.ARM * 0.985; q = lerp(0.185, 0.205, s); a = R_(lerp(82, 87, s)); P = C.torso(A3(0, 0, 0), a - R_(12), a, a + R_(10), a * 0.80); clav(P, a + R_(10), 0, 0.34); sh, _ = C.shoulders(P); shift(P, A3(0, -q, 0.036 + math.sqrt(W * W - q * q)) - mid(sh)); sh, _ = C.shoulders(P); D, B = ld(a - R_(12))
    for S in 'LR':
        sx = SX[S]; flat(P, S, A3(sx * 0.21, 0, 0.036), (sx * 0.75, -0.66, 0), UP, X * sx * 0.3 + BK); F = R_(128); K_ = R_(-6); th = -D * math.cos(F) + B * math.sin(F); sn = -D * math.cos(K_) + B * math.sin(K_); leg(P, S, th - X * sx * 0.02, sn, B, 0.85)
    return dict(P=P, gear=lambda G: None, grips=[])
add('tuck-planche', tuck_planche)
def crow(t, C, cal):
    s = ease(t); gx = 0.21; T = A3(0, lerp(-0.175, -0.19, s), lerp(0.375, 0.365, s)); ps = {S: A3(SX[S] * 0.45, 1.0, 0.1) for S in 'LR'}; cl = lambda a: clav(C.torso(A3(0, 0, 0), a - R_(37), a - R_(6), a + R_(14), a - R_(28)), a + R_(14), 0, 0.30)
    def conf(a, q=0.15):
        P = cl(a); sh, _ = C.shoulders(P); shift(P, T - mid(sh)); sh, _ = C.shoulders(P)
        for S in 'LR': flat(P, S, A3(SX[S] * gx, 0, 0.036), (SX[S] * 0.15, -1, 0), UP, ps[S])
        M = C.K.solve(P); kn = {}
        for S in 'LR': u = M['uarm' + S][:3, 1]; v = orth(ps[S], u); kn[S] = M['uarm' + S][:3, 3] + u * q + v * 0.085 + X * SX[S] * 0.025
        return P, M, kn
    q = 0.21; a = bis(lambda a: np.linalg.norm(conf(a, q)[1]['thighL'][:3, 3] - conf(a, q)[2]['L']) - C.L['thighL'], R_(112), R_(155)); crow.info = math.degrees(a); P, M, kn = conf(a, q)
    for S in 'LR': th = nrm(kn[S] - M['thigh' + S][:3, 3]); w = R_(142); v = orth(BK + UP * 0.6, th); sn = th * math.cos(w) + v * math.sin(w); leg(P, S, th, sn - X * SX[S] * 0.12, -v, 0.8)
    return dict(P=P, gear=lambda G: None, grips=[])
add('crow', crow)

# ================================================================================================ Muscle-up
def mu(t, C, cal, kind='bar', rev=False):
    s = ease(1 - t if rev else t); ts = (0, 0.33, 0.58, 0.79, 1.0); ring = kind == 'ring'; Z = PU_Z if not ring else 2.15; gx = 0.27 if not ring else 0.22; L = C.ARM * 0.987 + C.K.GR
    P0 = C.torso(A3(0, 0, 0), 0.0); clav(P0, 0.0, 0.18); xs = C.shoulders(P0)[0]['L'][0]; top = -math.sqrt(L * L - (gx - xs) ** 2 - 0.03 ** 2)
    if ring: T = spl(s, ts, ((0, 0.03, top), (0, 0.16, -0.10), (0, 0.02, 0.12), (0, -0.15, 0.27), (0, -0.02, 0.565))); a = float(spl(s, ts, (0, -18, 10, 30, 5)))
    else: T = spl(s, ts, ((0, 0.03, top), (0, 0.27, -0.09), (0, 0.13, 0.17), (0, -0.10, 0.27), (0, -0.045, 0.565))); a = float(spl(s, ts, (0, -14, 20, 42, 15)))
    a = R_(a); P = C.torso(A3(0, 0, 0), a, a, a, a * 0.3); clav(P, a, float(spl(s, ts, (0.18, 0.0, 0.1, 0.1, -0.05)))); sh, _ = C.shoulders(P); shift(P, T + UP * Z - mid(sh)); sh, _ = C.shoulders(P); fw = float(spl(s, ts, (10, 30, 34, 20, 4))); kb = float(spl(s, ts, (28, 40, 60, 50, 24))); D, B = ld(a); grips = []
    for S in 'LR':
        sx = SX[S]; F, K_ = R_(fw), R_(fw - kb); leg(P, S, -UP * math.cos(F) + FW * math.sin(F) + X * sx * 0.02, -UP * math.cos(K_) + FW * math.sin(K_), FW + UP * 0.2, 0.75); g = A3(sx * gx, 0, Z); pole = spl(s, ts, ((sx * 0.6, -0.5, -0.4), (sx * 0.5, 0.35, -1.0), (sx * 0.55, 1.0, 0.1), (sx * 0.3, 1.0, 0.25), (sx * 0.2, 1.0, 0.1))); f = P7.foredir(C, sh[S], g, pole)
        if ring: w_ = R_(float(spl(s, ts, (30, 0, 0, 0, 15)))); hold(C, P, S, sh[S], g, rot_z(FW, sx * w_), RING_TUBE, pole, rot_z(X * sx, sx * w_), grips)
        else: hold(C, P, S, sh[S], g, X, 0.016, pole, np.cross(f, X), grips)
    def gear(G):
        if ring:
            for S, g, ax, _r in grips: ring_at(G, g, ax, UP, 0.6)
        else: pu_rack(G)
    return dict(P=P, gear=gear, grips=grips)
add('muscle-up', mu)
add('neg-mu', mu, rev=True)
add('ring-mu', mu, kind='ring')
def mu_tr(t, C, cal):
    s = ease(t); Z = 0.90; gx = 0.22; ts = (0, 0.36, 0.66, 1.0); T = spl(s, ts, ((0, 0.44, 0.555), (0, 0.13, 0.99), (0, -0.13, 1.10), (0, -0.05, 1.375))); a = R_(float(spl(s, ts, (-34, -8, 30, 6)))); P = C.torso(A3(0, 0, 0), a, a, a, a * 0.5); clav(P, a, float(spl(s, ts, (0.12, 0, 0.1, 0.0)))); sh, _ = C.shoulders(P); shift(P, T - mid(sh)); sh, _ = C.shoulders(P); grips = []
    for S in 'LR':
        sx = SX[S]; P['leg' + S] = {'ankle': A3(sx * 0.13, -0.16, 0.069), 'pole': FW + X * sx * 0.12, 'foot': FOOT, 'toe': TOE}; g = A3(sx * gx, 0, Z); pole = spl(s, ts, ((sx * 0.6, 0.2, -1.0), (sx * 0.4, 0.8, -0.5), (sx * 0.3, 1.0, 0.25), (sx * 0.2, 1.0, 0.1))); hold(C, P, S, sh[S], g, FW, RING_TUBE, pole, X * sx, grips)
    def gear(G):
        for S, g, ax, _r in grips: ring_at(G, g, ax, UP, 0.75)
    return dict(P=P, gear=gear, grips=grips)
add('mu-transition', mu_tr)

# ================================================================================================ Tragen, Laufen, Springen
def march(C, P, S, k, fwd=0.10, up=0.13):
    """Fuß k (0–1) angehoben."""
    P['leg' + S] = {'ankle': C.ANK[S] + UP * up * k + FW * fwd * k, 'pole': FW + X * SX[S] * 0.10, 'foot': (nrm(vlerp(FOOT[0], (0, -0.75, -0.66), 0.7 * k)), nrm(vlerp(FOOT[1], (0, -0.66, 0.75), 0.7 * k))), 'toe': (nrm(vlerp(TOE[0], (0, -0.85, -0.5), 0.7 * k)), nrm(vlerp(TOE[1], (0, -0.5, 0.85), 0.7 * k)))}
def carry(t, C, cal, both=True):
    s = ease(t); kL = 1 - smooth(0, 0.5, s); kR = smooth(0.5, 1, s); P = standing(C, R_(3)); p = P['pelvis']; P['pelvis'] = (p[0] + X * 0.022 * (kR - kL) - UP * 0.004, p[1], p[2]); clav(P, R_(3), -0.03, -0.08); sh, _ = C.shoulders(P); grips = []; xg = max(0.27, 0.20 + DB['R'] + 0.02)
    for S in 'LR':
        sx = SX[S]; march(C, P, S, kL if S == 'L' else kR); L = C.ARM * 0.99
        if both or S == 'L': dx = xg - 0.185; u = nrm((sx * dx, 0.02, -math.sqrt((L + 0.05) ** 2 - dx * dx))); put(P, S, sh[S], u, u, X * sx, C, grips, pole=BK)
        else: w = 0.16 * (kL - kR); loose(P, S, (sx * 0.20, -w - 0.02, -1), (sx * 0.12, -w - 0.16, -1))
    return dict(P=P, gear=lambda G: dbs(G, grips), grips=grips)
add('farmer-carry', carry)
add('suitcase-carry', carry, both=False)
def highknees(t, C, cal):
    s = ease(t); kL = 1 - smooth(0, 0.5, s); kR = smooth(0.5, 1, s); up = 0.05; P = standing(C, R_(3)); p = P['pelvis']; P['pelvis'] = (p[0] + UP * up, p[1], p[2]); clav(P, R_(3)); sh, M = C.shoulders(P)
    for S, k in (('L', kL), ('R', kR)):
        sx = SX[S]; h = M['thigh' + S][:3, 3]; a0 = C.ANK[S] + UP * (up + 0.02); a1 = h + nrm((sx * 0.02, -1.0, 0.05)) * C.L['thighL'] + nrm((0, 0.25, -1.0)) * C.L['shinL']; f = nrm(vlerp((0, -0.78, -0.62), (0, -0.80, -0.60), k)); fz = orth(UP + FW * 0.3, f); P['leg' + S] = {'ankle': vlerp(a0, a1, k) + UP * 0.05 * math.sin(math.pi * k) + BK * 0.06 * math.sin(math.pi * k), 'pole': FW + X * sx * 0.06, 'foot': (f, fz), 'toe': (nrm(vlerp(FW, f, smooth(0, 0.4, k))), nrm(vlerp(UP, fz, smooth(0, 0.4, k))))}
    for S, k in (('L', kR - kL), ('R', kL - kR)):   # Arme gegengleich
        sx = SX[S]; w = R_(8 + 34 * k); u = nrm((sx * 0.16, -math.sin(w), -math.cos(w))); w2 = w + R_(lerp(82, 98, (k + 1) / 2)); f = nrm((-sx * 0.12, -math.sin(w2), -math.cos(w2))); setarm(P, S, uarm=u, farm=f, hdir=f, hz=X * sx, pole=BK)
    return dict(P=P, gear=lambda G: None, grips=[])
add('high-knees', highknees)
def jacks(t, C, cal):
    s = ease(t); hop = 0.05 * math.sin(math.pi * s); xa = lerp(0.10, 0.40, s); Lg = math.hypot(C.PEL0[2] - 0.069 - 0.004, 0) - 0.004; dz = lerp(0.0, Lg - math.sqrt(Lg ** 2 - (0.40 - 0.09) ** 2), s); P = standing(C); p = P['pelvis']; tip = 0.045; P['pelvis'] = (p[0] + UP * (tip + hop - dz - 0.004), p[1], p[2]); clav(P, 0.0, 0.45 * smooth(0.4, 1, s)); w = R_(lerp(14, 163, s)); ph = 0.36
    for S in 'LR':
        sx = SX[S]; f = nrm((sx * 0.15, -0.88, -0.45)); P['leg' + S] = {'ankle': A3(sx * xa, C.ANK[S][1], 0.069 + tip + hop), 'pole': FW + X * sx * 0.15, 'foot': (f, orth(UP, f)), 'toe': (FW, UP)}
        u = nrm((sx * math.sin(w), -0.06, -math.cos(w))); f = nrm((sx * math.sin(w + 0.10), -0.10, -math.cos(w + 0.10))); hz = nrm(np.cross(f, FW)) * sx; setarm(P, S, uarm=u, farm=f, hdir=f, hz=hz * (1 if hz @ (X * sx * math.cos(w) + UP * math.sin(w)) > 0 else -1), pole=BK, roll=0.3)
    return dict(P=P, gear=lambda G: None, grips=[], view='front')
add('jumping-jacks', jacks)
def skater(t, C, cal):
    s = ease(t); q = math.cos(math.pi * s); xp = float(spl(s, (0, 0.5, 1), (0.30, 0, -0.30))); hop = 0.10 * math.sin(math.pi * s) ** 2; zp = lerp(0.76, 0.70, abs(q) ** 2) + hop; a = R_(lerp(14, 30, abs(q))); P = C.torso(A3(xp, 0.12, zp), a, a, a, a * 0.4); lat = -0.10 * q
    for b in ('pelvis', 'spine', 'chest', 'neck', 'head'):
        v = P[b]; d, z = v[-2:]; d = nrm(d + X * -lat * (0.5 if b == 'pelvis' else 1.0)); P[b] = (*v[:-2], d, orth(z, d))
    clav(P, a); st, ai, bk = (0.33, -0.02, 0.069), (0.20, 0.08, 0.22), (0.60, 0.36, 0.17)
    for S in 'LR':
        sx = SX[S]; m = lambda v: A3(sx * v[0], v[1], v[2]); c = lambda v: A3(-sx * v[0], v[1], v[2]); u = s if S == 'L' else 1 - s; an = spl(u, (0, 0.5, 1), (m(st), m(ai), c(bk))); k = smooth(0.0, 0.8, u); f = nrm(vlerp(FOOT[0], (0, -0.45, -0.9), k)); fz = orth(FW * k + UP, f)
        P['leg' + S] = {'ankle': an, 'pole': FW + X * (sx * 0.10 * (1 - k)), 'foot': (f, fz), 'toe': (nrm(vlerp(TOE[0], f, k)), nrm(vlerp(TOE[1], fz, k)))}
        w = float(u); uu = nrm((sx * lerp(0.75, 0.55, w), lerp(0.55, -0.50, w), -0.75)); ff = nrm((sx * lerp(0.45, -0.25, w), lerp(0.05, -0.95, w), lerp(-0.85, -0.25, w))); setarm(P, S, uarm=uu, farm=ff, hdir=ff, hz=X * sx, pole=BK)
    return dict(P=P, gear=lambda G: None, grips=[], view='front')
add('skater-jumps', skater)
def burpee(t, C, cal):
    """0 = Strecksprung, 0,22 = Stand, 0,55 = Hocke mit Händen am Boden, 1 = Liegestütz."""
    s = t; ts = (0, 0.20, 0.52, 0.66, 1.0); W = C.ARM * 0.985; HY = -0.42; bod = lambda a: line_body(C, a, toe_ank(0, 0.42), neck=a * 0.88, phi=0.42, pr=0.18); a1 = bis(lambda a: mid(C.shoulders(bod(a))[0])[2] - 0.036 - W, R_(50), R_(89)); PP = bod(a1); sh1, M1 = C.shoulders(PP); off = HY - sh1['L'][1]; pel1 = PP['pelvis'][0] + BK * off * 1; an1 = C.K.world(M1, 'shinL') + BK * off; D1 = math.degrees(a1)
    a = R_(float(spl(s, ts, (0, 4, 78, 84, D1)))); a2 = R_(float(spl(s, ts, (-3, 4, 84, 88, D1)))); P = C.torso(A3(0, 0, 0), a, (a + a2) / 2, a2, a2 * 0.75); pel = spl(s, ts, (C.PEL0 + UP * 0.16, C.PEL0 - UP * 0.03, (0, 0.12, 0.60), (0, 0.17, 0.635), pel1)); P['pelvis'] = (pel, *P['pelvis'][1:]); clav(P, a2, float(spl(s, ts, (0.45, 0.1, 0.0, 0.0, 0.0))), 0.12); sh, _ = C.shoulders(P)
    for S in 'LR':
        sx = SX[S]; a0 = C.ANK[S].copy(); m = lambda v, x: A3(sx * x, v[1], v[2]); an = spl(s, ts, (a0 + UP * 0.21, a0, A3(sx * 0.13, 0.03, 0.11), A3(sx * 0.12, 0.35, 0.20), m(an1, 0.10))); ph = float(spl(s, ts, (0.35, 1.18, 0.75, 0.40, 0.42))); f = nrm((0, -math.sin(ph), -math.cos(ph))); fz = A3(0, -math.cos(ph), math.sin(ph)); toe = smooth(0.0, 0.18, s) * (1 - math.sin(math.pi * min(1, max(0, (s - 0.52) / 0.48))) * 0.7)
        P['leg' + S] = {'ankle': an, 'pole': FW + X * sx * 0.25 - UP * 0.5 * smooth(0.6, 1, s), 'foot': (f, fz), 'toe': (nrm(vlerp(f, FW, toe)), nrm(vlerp(fz, UP, toe)))}
        fl_ = A3(sx * 0.21, HY, 0.036)
        if s >= 0.50: w = fl_; hd = FW; up = UP
        else:
            k = s / 0.50; th = R_(float(spl(k, (0, 0.40, 1), (172, 60, 62)))); hw = sh[S] + nrm((sx * 0.06, -math.sin(th), -math.cos(th))) * W * 0.96; w = vlerp(hw, fl_, smooth(0.35, 1, k)); hd = nrm(vlerp(nrm(w - sh[S]), FW, smooth(0.7, 1, k))); up = nrm(vlerp(X * sx, UP, smooth(0.6, 1, k)))
        q = w - sh[S]; w = sh[S] + q * min(1.0, W / np.linalg.norm(q)); flat(P, S, w, hd, up, elb(nrm(q)) + X * sx * 0.35)
    return dict(P=P, gear=lambda G: None, grips=[])
add('burpees', burpee)

# ================================================================================================ Thruster, Snatch
def squatP(C, k, a1=30, hz=0.43, hy=0.20, wide=1.55, dz=0.012):
    """k = 1 tiefe Kniebeuge, 0 Stand."""
    a = R_(a1 * k); P = C.torso(C.PEL0 * A3(0, 1, 1) + A3(0, hy * k, -(C.PEL0[2] - hz) * k - dz), a, a, a, a * 0.5); ank = {S: C.ANK[S] * A3(wide, 1, 1) for S in 'LR'}; return stand(C, P, ank, {S: FW + X * SX[S] * 0.42 for S in 'LR'})
def big(): return max(0.0, DB_HANDLE_L / 2 + 0.004 + DB['L'] - 0.175)
def thruster(t, C, cal):
    s = ease(t); k = 1 - smooth(0, 0.62, s); h = smooth(0.45, 1.0, s); P = squatP(C, k, 24); a = R_(24 * k); clav(P, a, lerp(0.05, 0.32, h), 0.10); sh, _ = C.shoulders(P); grips = []; wd = big()
    for S in 'LR': sx = SX[S]; g = sh[S] + vlerp((sx * (0.075 + wd), -0.115, 0.045), (sx * (0.01 + wd * 0.6), -0.03, 0.565 - wd * 0.03), h) + A3(sx * 0.03, 0, 0) * math.sin(math.pi * h); hold(C, P, S, sh[S], g, X, DB_HANDLE_R, vlerp((sx * 0.35, -0.75, -1.0), (sx * 1.0, -0.35, -0.6), smooth(0, 1, h)), BK, grips)
    return dict(P=P, gear=lambda G: dbs(G, grips), grips=grips)
add('db-thruster', thruster)
def snatch(t, C, cal):
    s = ease(t); ts = (0, 0.30, 0.54, 0.80, 1.0); k = 1 - smooth(0, 0.50, s); P = squatP(C, k, 47, 0.52, 0.27, 1.75, 0.022); a = R_(47 * k); clav(P, a, float(spl(s, ts, (0, 0.05, 0.30, 0.30, 0.32))), 0.12, 'R'); clav(P, a, 0, 0, 'L'); sh, _ = C.shoulders(P); r = sh['R']; R = DB['R']; grips = []; y1 = -0.22 - max(0, R - 0.088)
    g = spl(s, ts, (A3(-0.02, -0.20, R * 0.90 + 0.01), A3(-0.12, y1 - 0.02, 0.82), A3(-0.21, y1 - 0.02, 1.36), A3(-0.235, y1 + 0.02, 1.70), A3(-0.225, -0.02, 1.945))); d = g - r; L = (C.ARM * 0.985 + C.K.GR); n = np.linalg.norm(d); g = r + d * min(1.0, L / n)
    pole = spl(s, ts, ((-0.5, 0.8, 0.3), (-1.0, 0.5, 0.35), (-1.0, 0.15, 0.35), (-0.9, -0.4, -0.7), (-0.8, -0.5, -0.4))); f = P7.foredir(C, r, g, pole); hz = spl(s, ts, (FW + UP * 0.2, FW + UP * 0.4, FW * 0.7 + UP * 0.8, BK * 0.3 + UP * 0.6, BK)); hold(C, P, 'R', r, g, X, DB_HANDLE_R, pole, np.cross(f, X) if False else hz, grips)
    M = C.K.solve(P); kn = C.K.world(M, 'thighL'); w0 = kn + A3(0.05, 0.06, 0.08); u = nrm((0.30, -0.05, -1)); w1 = sh['L'] + u * C.ARM * 0.97; q = smooth(0.0, 0.45, s); wt = vlerp(w0, w1, q) - sh['L']; flat(P, 'L', sh['L'] + wt * min(1.0, C.ARM * 0.985 / np.linalg.norm(wt)), nrm(vlerp((0.05, -0.8, -0.6), (0.2, -0.1, -1), q)), nrm(vlerp(UP + FW * 0.2, X, q)), (0.8, 0.8, 0))
    return dict(P=P, gear=lambda G: dbs(G, grips), grips=grips, on_side='r')
add('db-snatch', snatch)
