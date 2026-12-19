# Aufruf: python3 render.py <cfg.json>
import bpy, sys, json, math, mathutils, os, re
cfg = json.load(open(sys.argv[1]))
Z = '/tmp/claude-0/s/195161051944/scratchpad/za/Resources/Models/FBX/'
if not os.path.exists('/tmp/claude-0/s/195161051944/scratchpad/r3d/base.blend'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=Z + 'MuscularSystem100.fbx')
    for o in bpy.data.objects: o['src'] = 'mus'
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=Z + 'Regions of human body100.fbx')
    for o in set(bpy.data.objects) - before: o['src'] = 'reg'
    bpy.ops.wm.save_as_mainfile(filepath='/tmp/claude-0/s/195161051944/scratchpad/r3d/base.blend')
else:
    bpy.ops.wm.open_mainfile(filepath='/tmp/claude-0/s/195161051944/scratchpad/r3d/base.blend')
sc = bpy.context.scene
HIDE = re.compile(cfg.get('hide', r'fascia|bursa|septum|sheath|retinacul|Cross Section|tendinous|aponeuros'), re.I)
REG = re.compile(cfg.get('reg', r'^$'), re.I)
def center(o):
    v = [o.matrix_world @ mathutils.Vector(c) for c in o.bound_box]; return sum(v, mathutils.Vector()) / 8
def mat(name, col, rough, metal=0.0, emis=None, coat=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value = coat
    if emis: b.inputs['Emission Color'].default_value = (*emis[0], 1); b.inputs['Emission Strength'].default_value = emis[1]
    rim = cfg.get('rim', {}).get(name)
    if rim:
        nt = m.node_tree; lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = rim[2]
        pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = rim[3]
        nt.links.new(lw.outputs['Facing'], pw.inputs[0])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs['A'].default_value = (0, 0, 0, 1); mix.inputs['B'].default_value = (*rim[0], 1)
        nt.links.new(pw.outputs[0], mix.inputs['Factor'])
        nt.links.new(mix.outputs['Result'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = rim[1]
    return m
C = cfg['col']
M_off = mat('off', C['off'], cfg.get('rOff', .55), cfg.get('mOff', .2), coat=cfg.get('coat', .3))
M_skin = mat('skin', C['skin'], cfg.get('rSkin', .5), cfg.get('mOff', .2), coat=cfg.get('coat', .3))
M_on = mat('on', C['on'], cfg.get('rOn', .35), cfg.get('mOn', .1), emis=(C['emis'], cfg.get('emis', .6)), coat=cfg.get('coat', .3))
M_under = mat('under', C.get('under', C['off']), 0.7, 0.0)
ON = [re.compile(p, re.I) for p in cfg.get('on', [])]
for o in list(bpy.data.objects):
    if o.type != 'MESH': continue
    n = o.name; hide = False
    if o.get('src') == 'mus':
        hide = bool(HIDE.search(n))
        o.data.materials.clear(); o.data.materials.append(M_on if any(p.search(n) for p in ON) else M_off)
        ZC = cfg.get('zcut', {})
        for pat, zmin in ZC.items():
            if re.search(pat, n, re.I) and any(p.search(n) for p in ON):
                o.data.materials.clear(); o.data.materials.append(M_on); o.data.materials.append(M_off)
                Mw = o.matrix_world
                for poly in o.data.polygons: poly.material_index = 1 if (Mw @ poly.center).z < zmin else 0
    else:
        hide = not REG.search(n)
        o.data.materials.clear(); o.data.materials.append(M_skin)
        if hide and cfg.get('under') and not re.search(r'\.j$|hair|Cross', n, re.I):
            hide = False; o['under'] = 1; o.data.materials.clear(); o.data.materials.append(M_under)
    o.hide_render = hide
    if not hide and cfg.get('smooth') and o.get('src') == 'mus' and not o.modifiers.get('sm'):
        if cfg.get('lap'):
            mo = o.modifiers.new('sm', 'LAPLACIANSMOOTH'); mo.lambda_factor = cfg['smooth'][0]; mo.iterations = cfg['smooth'][1]; mo.use_volume_preserve = True; mo.use_normalized = True
        else:
            mo = o.modifiers.new('sm', 'SMOOTH'); mo.factor = cfg['smooth'][0]; mo.iterations = cfg['smooth'][1]
    if not hide:
        for p in o.data.polygons: p.use_smooth = True

for o in bpy.data.objects:
    if o.type == 'MESH' and not o.hide_render and o.data.users > 1: o.data = o.data.copy()
U = cfg.get('under')
if U:
    import numpy as _np
    for o in bpy.data.objects:
        if o.get('under') and not o.get('inset'):
            me = o.data; n = len(me.vertices); co = _np.empty(n * 3); nn = _np.empty(n * 3)
            me.vertices.foreach_get('co', co); me.vertices.foreach_get('normal', nn)
            co = co.reshape(n, 3); nn = nn.reshape(n, 3); M_ = _np.array(o.matrix_world); Wc = co @ M_[:3, :3].T + M_[:3, 3]
            Nw = nn @ _np.linalg.inv(M_[:3, :3]); Nw /= _np.linalg.norm(Nw, axis=1, keepdims=True) + 1e-9
            rad = Wc - _np.stack([_np.zeros(n), _np.full(n, 0.02), Wc[:, 2]], 1); sgn_ = 1.0 if (Nw * rad).sum(1).mean() > 0 else -1.0
            Wc = Wc + Nw * sgn_ * U; co = (Wc - M_[:3, 3]) @ _np.linalg.inv(M_[:3, :3]).T
            me.vertices.foreach_set('co', co.ravel()); me.update(); o['inset'] = 1
G = cfg.get('grow', {})
for o in bpy.data.objects:
    if o.type != 'MESH' or o.hide_render or o.get('grown'): continue
    for pat, f in G.items():
        if re.search(pat, o.name, re.I):
            import numpy as _np
            me = o.data; n = len(me.vertices); co = _np.empty(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(n, 3)
            cen = co.mean(0); co = cen + (co - cen) * f; me.vertices.foreach_set('co', co.ravel()); me.update(); o['grown'] = 1; break
# Körperbau anpassen (Vorlage: athletischer, Schultern breiter, Arme etwas näher am Körper)
import numpy as np
D = cfg.get('deform')
if D:
    def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.hide_render: continue
        me = o.data; n = len(me.vertices); co = np.empty(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(n, 3)
        M = np.array(o.matrix_world); W = co @ M[:3, :3].T + M[:3, 3]
        x, y, z = W[:, 0].copy(), W[:, 1].copy(), W[:, 2].copy(); ax = np.abs(x); sgn = np.sign(x)
        def rot(x, z, w, deg, px, pz):
            th = np.radians(deg) * w * sgn; dx, dz = x - px, z - pz; c, s_ = np.cos(th), np.sin(th)
            return px + dx * c - dz * s_, pz + dx * s_ + dz * c
        bz = np.interp(z, [0.98, 1.05], [0.195, D['ab0']]); w = sstep(bz, bz + 0.025, ax) * (z < 1.47) * (z > 0.55)
        x, z = rot(x, z, w, D['arm'], sgn * D['px'], D['pz'])
        if D.get('fore'):
            ex, ez = rot(sgn * D['ex'], np.full_like(x, D['ez']), 1.0, D['arm'], sgn * D['px'], D['pz'])
            wf = w * sstep(D['ez'] + 0.03, D['ez'] - 0.05, z)
            x, z = rot(x, z, wf, D['fore'], ex, ez)
            if D.get('pron'):
                # Unterarm eindrehen: Achse Ellbogen -> Handmitte (nach dem Beugen), Drehung wächst zum Handgelenk hin
                hx0, hz0 = rot(sgn * D['hx'], np.full_like(x, D['hz']), 1.0, D['arm'], sgn * D['px'], D['pz'])
                hx, hz = rot(hx0, hz0, 1.0, D['fore'], ex, ez)
                t = np.clip((ez - z) / (ez - hz), 0, 1); cx = ex + (hx - ex) * t; cy = D.get('cy', 0.02)
                th = np.radians(D['pron']) * wf * sgn * np.clip(t * 1.6, 0, 1)
                c_, s2 = np.cos(th), np.sin(th); dx_, dy_ = x - cx, y - cy
                x = np.where(wf > 0, cx + dx_ * c_ - dy_ * s2, x); y = np.where(wf > 0, cy + dx_ * s2 + dy_ * c_, y)
        if D.get('hand'):
            wx0, wz0 = rot(sgn * D['wrx'], np.full_like(x, D['wrz']), 1.0, D['arm'], sgn * D['px'], D['pz'])
            wh = w * sstep(D['wrz'] + 0.01, D['wrz'] - 0.03, z); k = 1 - (1 - D['hand']) * wh
            x = wx0 + (x - wx0) * k; z = wz0 + (z - wz0) * k; y = 0.0 + (y - 0.0) * k
        if D.get('leg'):
            w = sstep(D['lz0'], D['lz1'], z) * sstep(0.0, 0.02, ax) * (ax < 0.2)
            x, z = rot(x, z, w, D['leg'], sgn * D['lx'], D['lz0'])
        if D.get('head'):
            w = sstep(1.49, 1.58, z); k = 1 - (1 - D['head']) * w
            x = x * k; y = 0.02 + (y - 0.02) * k; z = 1.49 + (z - 1.49) * k
        # Breite: allgemein + Schultern
        f = D['wx'] + D['sh'] * np.exp(-((z - D['shz']) / D['shw']) ** 2) + D.get('th', 0) * np.exp(-((z - 0.62) / 0.18) ** 2) + D.get('up', 0) * sstep(0.95, 1.15, z) * (z < 1.5) + D.get('hip', 0) * np.exp(-((z - 0.88) / 0.08) ** 2)
        x = x * f; y = y * D.get('wy', 1)
        W = np.stack([x, y, z], 1); co = (W - M[:3, 3]) @ np.linalg.inv(M[:3, :3]).T
        me.vertices.foreach_set('co', co.ravel()); me.update()

# ================= Pose + Geräte =================
import numpy as np, math, time
EX = json.load(open(cfg['exjson'])); IDS_ = cfg['ids_list']; OUT = cfg['outdir']; os.makedirs(OUT, exist_ok=True)
GR = json.load(open('r3dw/groups.json')); GRX = {k: re.compile(v, re.I) for k, v in GR.items()}
objs = [o for o in bpy.data.objects if o.type == 'MESH' and not o.hide_render]
cnt = [len(o.data.vertices) for o in objs]; off = np.cumsum([0] + cnt)
W0 = np.zeros((off[-1], 3)); MI = []
for i, o in enumerate(objs):
    me = o.data; n = cnt[i]; co = np.empty(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(n, 3)
    M = np.array(o.matrix_world); W0[off[i]:off[i + 1]] = co @ M[:3, :3].T + M[:3, 3]; MI.append((M[:3, :3], M[:3, 3]))
MINV = [(np.linalg.inv(a), b) for a, b in MI]
musIdx = {k: [i for i, o in enumerate(objs) if o.get('src') == 'mus' and GRX[k].search(o.name)] for k in GR}
def put(W):
    for i, o in enumerate(objs):
        Ai, t = MINV[i]; co = (W[off[i]:off[i + 1]] - t) @ Ai.T; o.data.vertices.foreach_set('co', co.ravel()); o.data.update()
x, y, z = W0[:, 0], W0[:, 1], W0[:, 2]; ax = np.abs(x)
# ---- Ruhe-Gelenke aus der Geometrie
def band(zc, side, xmin, xmax, h=0.012):
    m = (np.abs(z - zc) < h) & (x * side > xmin) & (x * side < xmax); return W0[m]
y0 = float(np.median(y[(z > 1.0) & (z < 1.3) & (ax < 0.1)]))
J = {}
for sd in (1, -1):
    k = 'R' if sd > 0 else 'L'
    for nm, zc, xmin, xmax in [('hip', .93, .02, .2), ('knee', .50, .02, .2), ('ank', .085, .02, .2)]:
        b = band(zc, sd, xmin, xmax); J[nm + k] = np.array([b[:, 0].mean(), b[:, 1].mean(), zc]) if len(b) else np.array([sd * 0.09, y0, zc])
    for nm, zc in [('el', 1.11), ('wr', .86)]:
        b = band(zc, sd, .17, .4); J[nm + k] = np.array([b[:, 0].mean(), b[:, 1].mean(), zc]) if len(b) else np.array([sd * 0.24, y0, zc])
    J['sh' + k] = np.array([sd * 0.19, y0, 1.36]); J['hand' + k] = J['wr' + k] + np.array([0, 0, -0.10]) * 1
    fb = W0[(z < 0.10) & (x * sd > 0.02) & (x * sd < 0.2)]; J['toe' + k] = np.array([fb[:, 0].mean(), fb[:, 1].min() + 0.01, 0.03])
J['hipC'] = np.array([0, y0, 0.93]); J['neck'] = np.array([0, y0, 1.50]); J['headT'] = np.array([0, y0, 1.68])
for k in ('R', 'L'): J['hip' + k][1] = J['hipC'][1]; J['hip' + k][2] = .93
print('Gelenke', {k: np.round(v, 3).tolist() for k, v in J.items()})
SEGS = {}  # name -> (a,b)
for k in ('R', 'L'):
    SEGS['th' + k] = (J['hip' + k], J['knee' + k]); SEGS['sk' + k] = (J['knee' + k], J['ank' + k]); SEGS['ft' + k] = (J['ank' + k], J['toe' + k])
    SEGS['ua' + k] = (J['sh' + k], J['el' + k]); SEGS['fa' + k] = (J['el' + k], J['hand' + k])
SEGS['to'] = (J['hipC'], J['headT'])
SN = list(SEGS); 
def capd(P, a, b):
    ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
D = np.stack([capd(W0, *SEGS[s]) for s in SN], 1)
# Arme nur oben außen, Beine nur unten: ungültige Zuordnung bestrafen
armM = (z > 0.70) & (z < 1.47) & (ax > np.interp(z, [0.98, 1.05], [0.215, 0.16]))
for i, s in enumerate(SN):
    if s[:2] in ('ua', 'fa'): D[~armM, i] += 0.5
    if s[:2] in ('th', 'sk', 'ft'): D[armM | (z > 1.0), i] += 0.5
    if s == 'to': D[armM & (z < 1.25), i] += 0.5
    if s[-1] in 'RL' and s != 'to':
        sd = 1 if s[-1] == 'R' else -1; D[(x * sd < -0.01) & (ax > 0.03), i] += 0.4
TAU = 0.012; Wt = np.exp(-(D - D.min(1, keepdims=True)) / TAU); Wt /= Wt.sum(1, keepdims=True)
# ---- Pose
def rest_uv(p, fr): return np.array([p[0] if fr else -p[1], p[2]])
LEN = {s: float(np.linalg.norm(SEGS[s][1] - SEGS[s][0])) for s in SN}
KP = 0.0105
class Posr:
    def __init__(s, fr, sx, X0): s.fr, s.sx, s.X0 = fr, sx, X0
    def toW(s, p):
        px, py = p
        return np.array([KP * (px - s.X0) if s.fr else KP * s.sx * (px - s.X0), KP * (186 - py)])
    def dirT(s, a, b):
        d = s.toW(b) - s.toW(a); return d / (np.linalg.norm(d) + 1e-9)
    def w3(s, uv, lat=0.0):  # (u,v) -> Welt
        return np.array([uv[0], y0, uv[1]]) if s.fr else np.array([lat, -uv[0], uv[1]])
    def uv(s, p): return np.array([p[0], p[2]]) if s.fr else np.array([-p[1], p[2]])
    def adv(s, p, d, L):
        q = np.array(p, float)
        if s.fr: q[0] += d[0] * L
        else: q[1] -= d[0] * L
        q[2] += d[1] * L; return q
    def segrot(s, name, a, b):
        dd = s.dirT(a, b); r = s.uv(SEGS[name][1]) - s.uv(SEGS[name][0]); r /= np.linalg.norm(r) + 1e-9
        return math.atan2(dd[1], dd[0]) - math.atan2(r[1], r[0])
    def torso_th(s, Fr):
        d = s.dirT(Fr['hip'], Fr['sh']); return math.atan2(d[1], d[0]) - math.pi / 2
    def pose(s, Fr):
        hipT = s.toW(Fr['hip']); th_t = s.torso_th(Fr); hipPose = s.w3(hipT, 0.0)
        if not s.fr: hipPose[0] = 0.0
        shift = hipPose - J['hipC']
        def TR(p):
            q = np.array(p, float); u0 = s.uv(q) - s.uv(J['hipC']); cs, sn = math.cos(th_t), math.sin(th_t)
            u1 = np.array([u0[0] * cs - u0[1] * sn, u0[0] * sn + u0[1] * cs]) + s.uv(hipPose)
            r = s.w3(u1, q[0]); return r
        sid = {0: 'R', 1: 'L'}
        if s.fr and Fr['hips'][0][0] < Fr['hips'][1][0]: sid = {0: 'L', 1: 'R'}
        P = {'to': (J['hipC'], th_t, hipPose)}; ex = {}
        for i in (0, 1):
            k = sid[i]; hp = J['hip' + k] + shift
            if s.fr: hp[0] = J['hip' + k][0] + shift[0]
            sh0 = Fr['shs'][i] if s.fr else Fr['sh']
            t1 = s.segrot('th' + k, Fr['hips'][i] if s.fr else Fr['hip'], Fr['kn'][i]); kn = s.adv(hp, s.dirT(Fr['hips'][i] if s.fr else Fr['hip'], Fr['kn'][i]), LEN['th' + k])
            t2 = s.segrot('sk' + k, Fr['kn'][i], Fr['an'][i]); an = s.adv(kn, s.dirT(Fr['kn'][i], Fr['an'][i]), LEN['sk' + k])
            t3 = 0.0 if s.fr else s.segrot('ft' + k, Fr['an'][i], Fr['to'][i])
            sp = TR(J['sh' + k]); sp[0] = J['sh' + k][0] if not s.fr else sp[0]
            t4 = s.segrot('ua' + k, sh0, Fr['el'][i]); el = s.adv(sp, s.dirT(sh0, Fr['el'][i]), LEN['ua' + k])
            t5 = s.segrot('fa' + k, Fr['el'][i], Fr['ha'][i]); ha = s.adv(el, s.dirT(Fr['el'][i], Fr['ha'][i]), LEN['fa' + k])
            if not s.fr:
                for q in (hp, kn, an, sp, el, ha): q[0] = J['hip' + k][0] if q is not sp and q is not el and q is not ha else J['sh' + k][0] if q is sp else J['el' + k][0] if q is el else J['wr' + k][0]
            P['th' + k] = (J['hip' + k], t1, hp); P['sk' + k] = (J['knee' + k], t2, kn); P['ft' + k] = (J['ank' + k], t3, an)
            P['ua' + k] = (J['sh' + k], t4, sp); P['fa' + k] = (J['el' + k], t5, el)
            if (not s.fr) and ABD_ON:
                # 4.9.3: Arme nach außen (Verkürzung ars = Arm zeigt zum Betrachter): 3D-Richtung = Ebene Vorn/Oben * Länge-Verhältnis + seitlicher Rest
                sgn_ = 1.0 if k == 'R' else -1.0
                def v3(a2, b2, nominal):
                    d2 = s.dirT(a2, b2); rho = min(1.0, float(np.linalg.norm(s.toW(b2) - s.toW(a2))) / (KP * nominal))
                    v = np.array([sgn_ * math.sqrt(max(0.0, 1 - rho * rho)), -rho * d2[0], rho * d2[1]]); return v / (np.linalg.norm(v) + 1e-9)
                def rot3(r0, v):
                    r0 = r0 / (np.linalg.norm(r0) + 1e-9); ax_ = np.cross(r0, v); sn_ = np.linalg.norm(ax_); cs_ = float(r0 @ v)
                    if sn_ < 1e-9: return np.eye(3)
                    ax_ = ax_ / sn_; K_ = np.array([[0, -ax_[2], ax_[1]], [ax_[2], 0, -ax_[0]], [-ax_[1], ax_[0], 0]])
                    return np.eye(3) + sn_ * K_ + (1 - cs_) * (K_ @ K_)
                va = v3(sh0, Fr['el'][i], 32.0); el = sp + LEN['ua' + k] * va
                vf = v3(Fr['el'][i], Fr['ha'][i], 30.0); ha = el + LEN['fa' + k] * vf
                Ra = rot3(SEGS['ua' + k][1] - SEGS['ua' + k][0], va); Rf = rot3(SEGS['fa' + k][1] - SEGS['fa' + k][0], vf)
                P['ua' + k] = (J['sh' + k], t4, sp, Ra); P['fa' + k] = (J['el' + k], t5, el, Rf)
            ex['ha%d' % i] = ha; ex['an%d' % i] = an; ex['kn%d' % i] = kn; ex['el%d' % i] = el
        Wp = np.zeros_like(W0)
        for si, sg in enumerate(SN):
            P0, th, P1 = P[sg][:3]; wt = Wt[:, si:si + 1]; d = W0 - P0; cs, sn = math.cos(th), math.sin(th); Q = d.copy()
            if len(P[sg]) == 4: Q = d @ P[sg][3].T
            elif s.fr: Q[:, 0] = d[:, 0] * cs - d[:, 2] * sn; Q[:, 2] = d[:, 0] * sn + d[:, 2] * cs
            else:
                u = -d[:, 1]; Q[:, 1] = -(u * cs - d[:, 2] * sn); Q[:, 2] = u * sn + d[:, 2] * cs
            Wp += wt * (Q + P1)
        return Wp, ex

def facing(Fs, fr):
    if fr: return 1
    best = None
    for sx in (1, -1):
        sc = 0
        for Fr in (Fs[0], Fs[-1]):
            d = Posr(False, sx, 0).dirT(Fr['hip'], Fr['sh']); th = math.atan2(d[1], d[0]) - math.pi / 2
            ch = np.array([sx * math.cos(th), math.sin(th)]); fd = np.array([Fr['fd'][0], -Fr['fd'][1]]); sc += ch @ fd
        if best is None or sc > best[0]: best = (sc, sx)
    return best[1]

# ================= Geräte =================
EQ = bpy.data.materials.new('eq'); EQ.use_nodes = True
b_ = EQ.node_tree.nodes['Principled BSDF']; b_.inputs['Base Color'].default_value = (0.2, 0.25, 0.36, 1); b_.inputs['Metallic'].default_value = 0.2; b_.inputs['Roughness'].default_value = 0.4
PL = bpy.data.materials.new('plate'); PL.use_nodes = True
b2 = PL.node_tree.nodes['Principled BSDF']; b2.inputs['Base Color'].default_value = (0.07, 0.085, 0.13, 1); b2.inputs['Roughness'].default_value = 0.5; b2.inputs['Metallic'].default_value = 0.2
PAD = bpy.data.materials.new('pad'); PAD.use_nodes = True
b3 = PAD.node_tree.nodes['Principled BSDF']; b3.inputs['Base Color'].default_value = (0.1, 0.125, 0.19, 1); b3.inputs['Roughness'].default_value = 0.9; b3.inputs['Metallic'].default_value = 0.0
CH = bpy.data.materials.new('chrome'); CH.use_nodes = True
b4 = CH.node_tree.nodes['Principled BSDF']; b4.inputs['Base Color'].default_value = (0.55, 0.62, 0.74, 1); b4.inputs['Metallic'].default_value = 0.35; b4.inputs['Roughness'].default_value = 0.32
RB = bpy.data.materials.new('rubber'); RB.use_nodes = True
b5 = RB.node_tree.nodes['Principled BSDF']; b5.inputs['Base Color'].default_value = (0.035, 0.042, 0.065, 1); b5.inputs['Roughness'].default_value = 0.55; b5.inputs['Metallic'].default_value = 0.1
EQO = []
def _fin(o, mat):
    o.data.materials.clear(); o.data.materials.append(mat); EQO.append(o)
    for p in o.data.polygons: p.use_smooth = True
    return o
def cyl(a, b, r, mat=EQ, v=24):
    a = mathutils.Vector(a); b = mathutils.Vector(b); d = b - a; L = d.length
    if L < 1e-5: return None
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=L, location=(a + b) / 2)
    o = bpy.context.active_object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); return _fin(o, mat)
def box(c, size, rotx=0.0, mat=EQ):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c); o = bpy.context.active_object; o.scale = size; o.rotation_euler = (rotx, 0, 0); return _fin(o, mat)
def tor(c, R, r, axis='x', mat=EQ):
    bpy.ops.mesh.primitive_torus_add(location=c, major_radius=R, minor_radius=r, major_segments=32, minor_segments=12); o = bpy.context.active_object
    o.rotation_euler = (0, math.pi / 2, 0) if axis == 'x' else (0, 0, 0); return _fin(o, mat)
def clear_eq():
    for o in EQO:
        try: bpy.data.objects.remove(o, do_unlink=True)
        except Exception: pass
    EQO.clear()

EXTRAS = json.load(open(os.environ['EXTRAS'])) if os.environ.get('EXTRAS') else {}
SUPI = set(os.environ.get('SUPI', 'db-curl').split(','))
FI = 0; NF = 1
NEUTRAL = set(os.environ.get('NEUTRAL', 'hammer-curl,db-lateral,lean-lateral,db-lateral-seated').split(','))
# 4.9.3: Hammergriff – Hantel dreht sich mit dem Unterarm (Achse senkrecht zum Unterarm in der Ebene Vorn/Oben)
ABD = set(os.environ.get('ABD', 'reverse-pec,pec-deck').split(','))
ABD_ON = False
ROTN = set(os.environ.get('ROTN', 'hammer-curl,hammer-curl-seated,cross-hammer').split(','))
def build_props(props, pz, ex):
    # pz: Posr; ex: Gelenke der Pose (ha, an ...)
    def P3(p, lat=0.0):
        return pz.w3(pz.toW(p), lat)
    def LAT(a, lat):
        q = np.array(a); 
        q[0] = lat
        return q
    for pr in props:
        k = pr['k']
        if k == 'bar':
            c = P3((pr['x'], pr['y'])); w = 0.62 if not pr.get('rack') else 0.6
            cyl(LAT(c, c[0] - w), LAT(c, c[0] + w), 0.016)
            top = P3((pr['x'], -30 if not pr.get('rack') else 186)) if True else c
            for sd in (-1, 1):
                a = LAT(c, c[0] + sd * w); b = (lambda q_: LAT(q_, q_[0] + sd * w))(P3((pr['x'], 186 if pr.get('rack') else -20))); cyl(a, b, 0.025)
        elif k in ('db',):
            D_ = np.array([0.0, 1.0, 0.0]) if eid in NEUTRAL else np.array([1.0, 0.0, 0.0])
            if eid in SUPI and NF > 1:
                prog_ = 1 - abs(FI - (NF - 1) / 2) / ((NF - 1) / 2); u_ = min(1.0, max(0.0, prog_ / 0.6)); sm_ = u_ * u_ * (3 - 2 * u_); ph_ = math.radians(90 * (1 - sm_)); D_ = np.array([math.cos(ph_), math.sin(ph_), 0.0])
            for i in (pr.get('h') or [0]):
                hp = ex['ha%d' % i] if pr.get('an') is None else ex['an%d' % pr['an']]
                if pr.get('hipAt'): hp = P3(ex['_hip'], 0.0) + np.array([0, 0, -0.06])
                c = np.array(hp)
                D_i = D_
                if eid in ROTN and ('el%d' % i) in ex:
                    f_ = np.array(ex['ha%d' % i]) - np.array(ex['el%d' % i]); nf_ = np.linalg.norm(f_)
                    if nf_ > 1e-6:
                        f_ = f_ / nf_; D_i = np.array([0.0, -f_[2], f_[1]]); D_i = D_i / (np.linalg.norm(D_i) + 1e-9)
                A_ = lambda t, D_i=D_i: c + D_i * t
                cyl(A_(-0.06), A_(0.06), 0.019, CH, 20)
                for sd in (-1, 1):
                    cyl(A_(sd * 0.06), A_(sd * 0.072), 0.042, CH, 20)
                    cyl(A_(sd * 0.072), A_(sd * 0.15), 0.085, RB, 6)
                    cyl(A_(sd * 0.15), A_(sd * 0.163), 0.047, CH, 20)
        elif k in ('bb', 'bbsh'):
            if k == 'bbsh': c = P3((ex['_sh'][0] - 6, ex['_sh'][1] - 2))
            elif pr.get('hipAt'): c = P3((ex['_hip'][0], ex['_hip'][1] - 10))
            else: c = (np.array(ex['ha0']) + np.array(ex['ha1'])) / 2
            if not pz.fr: c[0] = 0
            cyl(LAT(c, c[0] - 0.78), LAT(c, c[0] + 0.78), 0.0145, CH, 20)
            for sd in (-1, 1):
                cyl(LAT(c, c[0] + sd * 0.20), LAT(c, c[0] + sd * 0.75), 0.026, CH, 20)
                x0 = 0.26
                for r_, t_ in ((0.225, 0.045), (0.225, 0.045), (0.17, 0.035), (0.11, 0.03)):
                    cyl(LAT(c, c[0] + sd * x0), LAT(c, c[0] + sd * (x0 + t_ - 0.004)), r_, RB, 48); tor(LAT(c, c[0] + sd * (x0 + t_ / 2)) if False else np.array([sd * (x0 + t_ / 2), c[1], c[2]]) if not pz.fr else np.array([c[0] + sd * (x0 + t_ / 2), c[1], c[2]]), r_ - 0.004, 0.0035, 'x', CH) if False else None
                    cyl(LAT(c, c[0] + sd * (x0 - 0.001)), LAT(c, c[0] + sd * (x0 + t_ * 0.5)), r_ * 0.38, CH, 32)
                    x0 += t_ + 0.004
                cyl(LAT(c, c[0] + sd * (x0 + 0.01)), LAT(c, c[0] + sd * (x0 + 0.05)), 0.04, CH, 24)
        elif k == 'rings':
            for i in (0, 1):
                tp = ex['an%d' % i] if pr.get('feet') else ex['ha%d' % i]; top = P3((0, pr['top']))
                lat = tp[0] if not pz.fr else tp[0]
                a = np.array(tp); a2 = a.copy(); a2[2] = top[2] if not pz.fr else top[2]
                if not pz.fr: a2[1] = -pz.toW((0, 0))[0] if False else a[1]
                cyl(a, a2, 0.004, PL, 8); tor(a, 0.115, 0.012, 'x', EQ)
        elif k == 'cable':
            tp = np.array(ex['an%d' % pr['an']] if pr.get('an') is not None else ex['ha%d' % (pr.get('h') or 0)]); fr_ = P3(tuple(pr['from']))
            if not pz.fr: fr_[0] = tp[0]
            cyl(fr_, tp, 0.004, PL, 8); tor(fr_, 0.05, 0.012, 'x', EQ)
            globals()['PZ'] = pz
            if not DRY:
                # 4.9.4: Kabelturm hinter der Umlenkrolle (zwei Stützen, Gewichtsblock) – Maße immer gleich
                _fx = pr['from'][0] + (8 if pr['from'][0] > 120 else -8)
                tower(_fx, 0.17, 26, lift=0.05)
                # 4.9.4: richtiger Griff je Übung (Knöchelmanschette, Seil, Stange, Handgriff)
            dd_ = fr_ - tp; dd_ = dd_ / (np.linalg.norm(dd_) + 1e-9)
            if pr.get('an') is not None:
                tor(tp, 0.055, 0.016, 'z', RB); cyl(tp, tp + dd_ * 0.05, 0.008, CH, 8); box(tp + dd_ * 0.055, (0.04, 0.04, 0.03), mat=MAC)
            elif any(t_ in eid for t_ in ('rope', 'face-pull')):
                lv_ = LV(); cyl(tp, tp + dd_ * 0.07, 0.012, MAC, 10)
                for sd_ in (-1, 1):
                    e_ = tp - dd_ * 0.0 + lv_ * sd_ * 0.06 - dd_ * 0.12 * 0.0
                    cyl(tp + dd_ * 0.0, e_ - dd_ * 0.14, 0.013, RB, 10); cyl(e_ - dd_ * 0.14, e_ - dd_ * 0.17, 0.021, MAC, 12)
            elif any(t_ in eid for t_ in ('pushdown', 'pulldown', 'straight')) and 'one' not in eid and '1arm' not in eid:
                lv_ = LV(); cyl(tp - lv_ * 0.2, tp + lv_ * 0.2, 0.014, RB, 14)
                for sd_ in (-1, 1): cyl(tp + lv_ * sd_ * 0.2, tp + lv_ * sd_ * 0.215, 0.02, MAC, 14)
                cyl(tp, tp + dd_ * 0.07, 0.009, CH, 8)
            else:
                grip(tp, FWD, 0.14, 0.022); cyl(tp, tp + dd_ * 0.07, 0.008, CH, 8); box(tp + dd_ * 0.075, (0.03, 0.03, 0.03), mat=MAC)
        elif k == 'lm':
            tp = np.array(ex['ha0']); fr_ = P3(tuple(pr['from'])); cyl(fr_, tp, 0.018, EQ)
        elif k in ('bench', 'seat'):
            if k == 'bench':
                a = P3((pr['x1'], pr['y1'])); b = P3((pr['x2'], pr['y2'])); cyl(LAT(a, -0.15), LAT(a, 0.15), 0.06, PAD) if False else None
                d = pz.uv(b) - pz.uv(a); L = np.linalg.norm(d); th = math.atan2(d[1], d[0]) if not pz.fr else 0
                c = (a + b) / 2; bpy.ops.mesh.primitive_cube_add(size=1, location=c); o = bpy.context.active_object
                if pz.fr: o.scale = (L, 0.28, 0.1)
                else:
                    o.scale = (0.30, L, 0.1); o.rotation_euler = (math.atan2(d[1], d[0]) * -1 if False else 0, 0, 0)
                    o.rotation_mode = 'XYZ'; o.rotation_euler = (-math.atan2(d[1], d[0]) if False else math.atan2(d[1], -d[0]) if False else math.atan2(d[1], d[0]) * 0 + (math.atan2(d[1], d[0]) - 0) * 0, 0, 0)
                    ang_ = math.atan2(d[1], d[0]); o.rotation_euler = (ang_ - math.pi / 2 if False else 0, 0, 0)
                    # Bank liegt in der u,v-Ebene: Drehung um die x-Achse, u = -y
                    o.rotation_euler = (math.atan2(d[1], d[0]) * 1.0, 0, 0)
                    o.scale = (0.36, 0.13, L)  # Länge entlang lokaler Z
                    o.rotation_euler = (-(math.atan2(d[1], d[0]) - math.pi / 2) * 1.0 * -1 if False else (math.pi / 2 - math.atan2(d[1], d[0])) * -1 if False else 0, 0, 0)
                    o.rotation_euler = (math.atan2(d[1], d[0]) - math.pi / 2, 0, 0) if False else (0, 0, 0)
                    # Lokale Z-Achse soll auf die Richtung (y=-u, z=v) zeigen
                    dv = mathutils.Vector((0, -d[0], d[1])); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = dv.to_track_quat('Z', 'Y')
                _fin(o, PAD); _bev(o, 0.035)
                if not pr.get('pad'):
                    for pt in (a, b):
                        g = np.array(pt).copy(); g[2] = 0.0; cyl(LAT(pt + np.array([0, 0, -0.05]), pt[0] + 0.12), LAT(g, pt[0] + 0.12), 0.02)
                        cyl(LAT(pt + np.array([0, 0, -0.05]), pt[0] - 0.12), LAT(g, pt[0] - 0.12), 0.02)
            else:
                c = P3((pr['x'], pr['y'])); _bev(box(c, (0.38, 0.40, 0.12), mat=PAD), 0.035)
                if pr.get('pad'):
                    pc = P3(tuple(pr['pad'])); _bev(box(pc, (0.38, 0.12, 0.42), mat=PAD), 0.04); g2 = pc.copy(); g2[2] = 0; cyl(pc - np.array([0, 0, 0.2]), g2, 0.03)
                g = c.copy(); g[2] = 0; cyl(c, g, 0.03)
                if pr.get('back'):
                    t = P3((pr['x'] - 26, pr['y'] - 58)); bpy.ops.mesh.primitive_cube_add(size=1, location=(c + t) / 2); o = bpy.context.active_object; o.scale = (0.38, 0.11, np.linalg.norm(t - c))
                    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = mathutils.Vector(t - c).to_track_quat('Z', 'Y'); _fin(o, PAD); _bev(o, 0.04)
        elif k == 'para':
            c = P3((pr['x'], pr['y']))
            for sd in (-1, 1):
                cc = LAT(c, sd * 0.2); g = cc.copy(); g[2] = 0; cyl(cc, g, 0.02); a = cc.copy(); a[1] += 0.3 if not pz.fr else 0; cyl(cc + np.array([0, 0.25, 0]) if not pz.fr else cc - np.array([0.2, 0, 0]), cc - np.array([0, 0.25, 0]) if not pz.fr else cc + np.array([0.2, 0, 0]), 0.018)
        elif k == 'box':
            a = P3((pr['x'], pr['y'])); b = P3((pr['x'] + pr['w'], 186)); c = (a + b) / 2; box(c, (0.55, abs(b[1] - a[1]) if not pz.fr else 0.4, abs(a[2] - b[2])) if not pz.fr else (abs(b[0] - a[0]), 0.4, abs(a[2] - b[2])), mat=PAD)
        elif k == 'post':
            a = P3((pr['x'], pr['y'])); g = a.copy(); g[2] = 0; cyl(g, a, 0.04); cyl(LAT(a, -0.15), LAT(a, 0.15), 0.03)
        elif k == 'table':
            a = P3((pr['x1'], pr['y'])); b = P3((pr['x2'], pr['y'])); c = (a + b) / 2; box(c, (0.6, abs(b[1] - a[1]) if not pz.fr else 0.5, 0.05) if not pz.fr else (abs(b[0] - a[0]), 0.4, 0.05), mat=EQ)
            for p in (a, b): g = p.copy(); g[2] = 0; cyl(p, g, 0.02)
        elif k == 'footplate':
            a = np.array(ex['an0']); cyl(a + np.array([0, 0.12, -0.06]) if not pz.fr else a, a + np.array([0, -0.05, 0.10]) if not pz.fr else a, 0.02) if False else box(a + np.array([0, -0.05, 0]), (0.45, 0.04, 0.3), mat=EQ)
        elif k == 'wall':
            c = P3((pr['x'] - 4, 80)); box(c, (0.8, 0.04, 2.0) if not pz.fr else (0.04, 0.4, 2.0), mat=PAD)
        elif k == 'door':
            c = P3((pr['x'] + 5, 80)); box(c, (0.5, 0.04, 2.0), mat=PAD)
        elif k == 'hgrip':
            for i in (0, 1):
                c = np.array(ex['ha%d' % i]); cyl(c - np.array([0.07, 0, 0]), c + np.array([0.07, 0, 0]), 0.018, EQ, 16)
        elif k == 'wbar':
            c = (np.array(ex['ha0']) + np.array(ex['ha1'])) / 2; cyl(c - np.array([0.46, 0, 0]), c + np.array([0.46, 0, 0]), 0.016, CH, 20)
            for sd in (-1, 1): cyl(c + np.array([sd * 0.46, 0, 0]), c + np.array([sd * 0.52, 0, 0.07]), 0.016, CH, 12)
        elif k == 'tpad':
            c = P3((pr['x'], pr['y'])); box(c, (0.42, 0.20, 0.07), mat=PAD)
        elif k == 'legroller':
            a = (np.array(ex['an0']) + np.array(ex['an1'])) / 2 + np.array([0, 0, 0.07]); cyl(a - np.array([0.21, 0, 0]), a + np.array([0.21, 0, 0]), 0.045, PAD, 20)
            kk = (np.array(ex['kn0']) + np.array(ex['kn1'])) / 2; hp = P3(ex['_hip'], 0.0); m = (hp + kk) / 2 + np.array([0, 0, 0.09]); box(m, (0.42, 0.26, 0.06), mat=PAD)
        elif k == 'floorplate':
            c = (np.array(ex['an0']) + np.array(ex['an1'])) / 2; c = np.array([0, c[1] + 0.05, 0.02]); box(c, (0.55, 0.6, 0.04), mat=EQ)
        elif k in ('bandline', 'band'):
            a = np.array(ex['ha0']); b = np.array(ex['ha1']); cyl(a, b, 0.006, PL, 8) if k == 'bandline' else None

# ================= Kamera / Licht / Render =================
for o in [o for o in bpy.data.objects if o.type in ('CAMERA', 'LIGHT')]: bpy.data.objects.remove(o)
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; camo = bpy.data.objects.new('cam', cam); sc.collection.objects.link(camo); sc.camera = camo
LIGHTS = []
def set_lights(phi):
    for o in LIGHTS: bpy.data.objects.remove(o, do_unlink=True)
    LIGHTS.clear(); c, s_ = math.cos(phi), math.sin(phi)
    for nm, kd, loc, e, col, sz in cfg['lights']:
        lx, ly = loc[0] * c - loc[1] * s_, loc[0] * s_ + loc[1] * c
        L = bpy.data.lights.new(nm, kd); L.energy = e; L.color = col
        if kd == 'AREA': L.size = sz
        o = bpy.data.objects.new(nm, L); sc.collection.objects.link(o); o.location = (lx, ly, loc[2])
        o.rotation_euler = (mathutils.Vector((0, 0, .95)) - mathutils.Vector(o.location)).to_track_quat('-Z', 'Y').to_euler(); LIGHTS.append(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (*(tuple(float(v) for v in os.environ['WORLD'].split(',')) if os.environ.get('WORLD') else cfg.get('world', (0.01, 0.012, 0.02))), 1); w.node_tree.nodes['Background'].inputs[1].default_value = cfg.get('worldS', 1)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = cfg.get('samples', 24); sc.cycles.use_denoising = True
sc.render.film_transparent = True; R = cfg.get('res', 360); sc.render.resolution_x = R; sc.render.resolution_y = R; sc.render.resolution_percentage = 100
sc.view_settings.view_transform = cfg.get('vt', 'Standard'); sc.view_settings.look = 'None'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
M_on_, M_off_ = M_on, M_off
def set_on(groups):
    on = set()
    for g in groups:
        on.update(musIdx.get(g, []))
    for i in musIdx['chest'] + [j for k in musIdx for j in musIdx[k]]:
        pass
    allm = set(j for k in musIdx for j in musIdx[k])
    for i in allm:
        o = objs[i]; o.data.materials.clear(); o.data.materials.append(M_on_ if i in on else M_off_)


# ================= Maschinen nach Vorlage (Satzwerk 4.5) =================
def _mat(name, col, met, rough, emis=None, es=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = met; b.inputs['Roughness'].default_value = rough
    if emis:
        for nm in ('Emission Color', 'Emission'):
            if nm in b.inputs: b.inputs[nm].default_value = (*emis, 1); break
        if 'Emission Strength' in b.inputs: b.inputs['Emission Strength'].default_value = es
    return m
MFR = _mat('mfr', (0.085, 0.095, 0.125), 0.55, 0.3)
MPD = _mat('mpd', (0.05, 0.056, 0.075), 0.0, 0.42)
MAC = _mat('mac', (0.02, 0.12, 0.7), 0.2, 0.35, (0.03, 0.18, 0.8), 0.45)
MST = _mat('mst', (0.13, 0.14, 0.17), 0.8, 0.26)
# Polster und Bankstützen der alten Geräte an die Vorlage anpassen
_b = PAD.node_tree.nodes['Principled BSDF']; _b.inputs['Base Color'].default_value = (0.05, 0.056, 0.075, 1); _b.inputs['Roughness'].default_value = 0.42
for _m in (MPD, PAD):
    for _nm in ('Coat Weight', 'Clearcoat'):
        if _nm in _m.node_tree.nodes['Principled BSDF'].inputs: _m.node_tree.nodes['Principled BSDF'].inputs[_nm].default_value = 0.35; break
DRY = False; REC = []; LIFT = 0.0; PZ = None; PROG = 0.0
ZV = np.array([0, 0, 1.0])
def W(p, lat=0.0):
    REC.append((float(p[0]), float(p[1])))
    q = np.array(PZ.w3(PZ.toW(p), 0.0 if PZ.fr else lat), float)
    if PZ.fr: q[1] += lat
    q[2] += LIFT; return q
def LV(): return np.array([0, 1.0, 0]) if PZ.fr else np.array([1.0, 0, 0])
def _bev(o, w=0.006):
    try:
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        m = o.modifiers.new('bv', 'BEVEL'); m.width = w; m.segments = 4; m.limit_method = 'ANGLE'
    except Exception: pass
def beam(a, b, w, t, mat=None, bev=True):
    if DRY: return
    mat = mat or MFR
    a = mathutils.Vector(tuple(a)); b = mathutils.Vector(tuple(b)); d = b - a; L = d.length
    if L < 1e-4: return
    bpy.ops.mesh.primitive_cube_add(size=1, location=(a + b) / 2); o = bpy.context.active_object
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    o.scale = (t, w, L) if PZ.fr else (w, t, L)
    _fin(o, mat)
    if bev: _bev(o, min(0.02, w * 0.34, t * 0.34))
def tube(p1, p2, lat, s=0.07, mat=None): beam(W(p1, lat), W(p2, lat), s, s, mat)
def latbox(p, l1, l2, s=0.07, mat=None):
    a = W(p, 0.0); u = LV(); beam(a + u * l1, a + u * l2, s, s, mat)
def blk(p, lat, wl, lenm, th, ang, mat=None):
    th = th * 1.0
    c = W(p, lat); q = W((p[0] + math.cos(math.radians(ang)) * 10, p[1] + math.sin(math.radians(ang)) * 10), lat)
    d = q - c; d /= np.linalg.norm(d) + 1e-9
    beam(c - d * lenm / 2, c + d * lenm / 2, wl, th, mat or MPD)
def rod(a, b, r, mat=None, v=16):
    if DRY: return
    cyl(a, b, r, mat or CH, v)
def hub(c, r=0.04):
    if DRY: return
    u = LV(); cyl(c - u * 0.03, c + u * 0.03, r, MAC, 24)
def grip(c, d, L=0.15, r=0.019):
    if DRY: return
    d = np.array(d, float); d /= np.linalg.norm(d) + 1e-9
    cyl(c - d * L / 2, c + d * L / 2, r, RB, 16)
    for sd in (-1, 1): cyl(c + d * sd * L / 2, c + d * sd * (L / 2 + 0.012), r * 1.25, MAC, 16)
def cab(a, b):
    if DRY: return
    cyl(a, b, 0.0045, CH, 8)
def pulley(c, r=0.05):
    if DRY: return
    u = LV(); cyl(c - u * 0.018, c + u * 0.018, r, MFR, 32); cyl(c - u * 0.022, c + u * 0.022, r * 0.35, MAC, 16)
def footcap(p, lat):
    c = W(p, lat)
    if DRY: return
    o = box(c + np.array([0, 0, -0.005]), (0.09, 0.09, 0.03) if not PZ.fr else (0.09, 0.09, 0.03), mat=MAC)
def stack(p, lat, h, lift):
    base = W(p, lat); W((p[0], p[1] - h / KP), lat)
    if DRY: return
    u = LV(); n = max(8, int((h - 0.35) / 0.034)); k = max(3, n // 3)
    sz = (0.26, 0.13, 0.03) if not PZ.fr else (0.13, 0.26, 0.03)
    for i in range(n):
        zz = 0.06 + i * 0.034 + (lift if i >= n - k else 0.0)
        o = box(base + ZV * (zz + 0.015), sz, mat=MST); _bev(o, 0.004)
    for sd in (-1, 1): cyl(base + u * sd * 0.1 + ZV * 0.02, base + u * sd * 0.1 + ZV * h, 0.009, CH, 12)
    fv = np.cross(u, ZV)
    pin = base + ZV * (0.06 + (n - k) * 0.034 + lift + 0.015)
    cyl(pin + fv * 0.06, pin + fv * 0.1, 0.012, MAC, 12)
    top = base + ZV * (0.06 + n * 0.034 + lift + 0.01); cyl(top, base + ZV * (h - 0.05), 0.012, CH, 12)
    o = box(base + ZV * 0.02, (0.34, 0.2, 0.04) if not PZ.fr else (0.2, 0.34, 0.04), mat=MFR); _bev(o, 0.006)
def tower(x, l, top, h_stack=None, lift=0.0, y0=183):
    # Gewichtsturm: zwei Stützen, Gewichtsblock, Deckel, Fußkappen
    for sd in (-1, 1):
        tube((x, y0), (x, top), sd * l, 0.075); footcap((x - 6, 186), sd * l); footcap((x + 6, 186), sd * l)
        tube((x - 8, y0), (x + 8, y0), sd * l, 0.07)
    latbox((x, top), -l - 0.04, l + 0.04, 0.085)
    stack((x, 186), 0.0, h_stack or ((186 - top) * KP - 0.15), lift)
def rails(x1, x2, l, y=183):
    for sd in (-1, 1):
        tube((x1, y), (x2, y), sd * l, 0.07); footcap((x1, 186), sd * l); footcap((x2, 186), sd * l)
    latbox((x1, y), -l, l, 0.07); latbox((x2, y), -l, l, 0.07)
def hands(ex): return [np.array(ex['ha0']), np.array(ex['ha1'])]
def sgn(v): return 1.0 if v >= 0 else -1.0
FWD = np.array([0, -1.0, 0])  # wird je Übung gesetzt (Blickrichtung in der Welt)

def m_chest(F, ex):
    rails(30, 150, 0.36)
    tower(36, 0.17, 34, lift=0.12 * PROG)
    for sd in (-1, 1):
        tube((60, 183), (60, 30), sd * 0.38, 0.075); tube((36, 34), (60, 34), sd * 0.17, 0.06)
        tube((60, 30), (104, 30), sd * 0.38, 0.065)
    latbox((60, 30), -0.42, 0.42, 0.08)
    piv = (104, 34)
    for h in hands(ex):
        sd = sgn(h[0]); P = W(piv, sd * 0.38); hub(P)
        top = h + ZV * 0.075 + LV() * sd * 0.02
        beam(P, top, 0.06, 0.05); grip(h, ZV)
    tube((92, 152), (92, 183), 0.0, 0.08)
def m_latpd(F, ex):
    X = 176
    rails(60, X + 16, 0.3)
    for sd in (-1, 1): tube((X, 183), (X, -12), sd * 0.17, 0.08)
    latbox((X, -12), -0.22, 0.22, 0.09)
    stack((X + 4, 186), 0.0, 1.6, 0.15 * PROG)
    tube((X, -8), (104, -8), 0.0, 0.08); pulley(W((106, -2), 0.0)); pulley(W((X - 4, -2), 0.0))
    hc = sum(hands(ex)) / 2; cab(W((106, 2), 0.0), hc + ZV * 0.02)
    tube((X, 118), (114, 118), 0.0, 0.06)
    for sd in (-1, 1):
        rod(W((112, 125), sd * 0.04), W((112, 125), sd * 0.27), 0.055, MPD, 24)
    tube((92, 152), (92, 183), 0.0, 0.08)
def m_revpec(F, ex):
    rails(60, 168, 0.3)
    for sd in (-1, 1): tube((152, 183), (152, 8), sd * 0.17, 0.08)
    latbox((152, 8), -0.22, 0.22, 0.09)
    stack((152, 186), 0.0, 1.55, 0.12 * PROG)
    tube((152, 14), (96, 14), 0.0, 0.09); tube((110, 124), (152, 124), 0.0, 0.06)
    for h in hands(ex):
        sd = sgn(h[0]); P = W((96, 18), sd * 0.05); hub(P, 0.045)
        c = np.array([h[0], h[1], P[2]]); beam(P, c, 0.05, 0.05); beam(c, h + ZV * 0.08, 0.045, 0.045); grip(h, ZV)
    tube((92, 152), (92, 183), 0.0, 0.08)
def m_highrow(F, ex):
    # gym80 High Row (Plattenmaschine): Mittelsäule mit Drehpunkt, langer Balken über dem Kopf, Handgriffe vorn am Balken,
    # Gurt vom hinteren Balkenende zum Hebel mit Scheibe, Brustpolster, Sitz, Fußraste
    rails(8, 150, 0.30)
    base = 183
    for sd in (-1, 1):
        tube((8, base), (8, 150), sd * 0.30, 0.07)
    PV = (50, 49)                                   # Drehpunkt oben auf der Säule
    for sd in (-1, 1):
        tube((PV[0], base), PV, sd * 0.12, 0.085)      # Säule (zwei Rohre)
        tube((PV[0], 120), (100, base), sd * 0.12, 0.06)  # Strebe nach vorn zum Rahmen
    latbox(PV, -0.17, 0.17, 0.09)
    hs = hands(ex); hm = (hs[0] + hs[1]) / 2
    # Balken dreht mit: vorderes Ende liegt über der Hand
    pv = W(PV, 0.0); hv = np.array(hm)
    fx = KP * 0; 
    dy = (hv[2] + 0.02) - pv[2]; dxw = (-(hv[1]) + pv[1]) if False else None
    fw = np.array([0.0, 0.0, 0.0])
    # Richtung Balken: von Drehpunkt zum Punkt knapp über der Hand (Länge 1.15 m)
    dd_ = hv - pv; dd_[0] = 0.0; Rh = float(np.linalg.norm(dd_)); d = dd_ / (Rh + 1e-9)
    front = pv + d * 0.82; rear = pv - d * 0.34; tq = Rh   # starrer Balken (Länge immer gleich), Griff sitzt an seinem Ende
    beam(rear, front, 0.10, 0.075, MPD)             # Balken (dunkel)
    hub(pv, 0.06)
    for sd in (-1, 1):
        lat = sd * 0.13
        # Handgriffe hängen vorn am Balken, Haken zur Hand
        for h in hs:
            if sgn(h[0]) != sd and not PZ.fr: continue
            top = pv + d * tq; top[0] = h[0]
            cyl(top, h + ZV * 0.03, 0.011, CH, 10)   # Gehänge (Gelenk am Balken)
            grip(h, FWD, 0.12)
    # Gurt vom hinteren Balkenende nach unten zum Hebel, Scheibe auf dem Dorn
    lp = rear.copy(); lp[2] = 0.50
    for sd in (-1, 1):
        a = rear.copy(); a[0] = sd * 0.26; b = W((14, 146), sd * 0.26)
        cyl(a, b, 0.016, RB, 8)                              # Gurt (dehnt sich nur optisch)
        beam(W((58, 150), sd * 0.26), b, 0.07, 0.06, MFR)   # Hebel fest
        c = W((14, 150), sd * 0.26 + sd * 0.0)
        u = LV(); cyl(c - u * 0.02, c + u * 0.16 * sd, 0.016, CH, 12)
        cyl(c + u * sd * 0.03, c + u * sd * 0.075, 0.225, PL, 40); cyl(c + u * sd * 0.075, c + u * sd * 0.083, 0.07, CH, 24)
    # Brustpolster auf Ständer vorn, Sitz mit Stütze, Fußraste
    tube((106, base), (106, 98), 0.0, 0.08)
    blk((98, 106), 0.0, 0.30, 0.52, 0.09, 90, MPD)
    blk((70, 158), 0.0, 0.34, 0.36, 0.08, 0, MPD)
    tube((70, 160), (70, base), 0.0, 0.08)
    tube((126, 176), (150, 176), 0.0, 0.06); latbox((138, 176), -0.2, 0.2, 0.06)
def m_legcurl(F, ex):
    rails(30, 150, 0.32)
    tower(40, 0.17, 40, lift=0.12 * PROG)
    for sd in (-1, 1): tube((40, 60), (60, 60), sd * 0.17, 0.06)
    kn = F['kn'][0]
    for sd in (-1, 1):
        tube((122, 183), (kn[0], kn[1] + 6), sd * 0.3, 0.07)
        P = W(kn, sd * 0.3); hub(P, 0.05)
        a = (np.array(ex['an0']) + np.array(ex['an1'])) / 2 + ZV * 0.07; a[0] = sd * 0.26 if not PZ.fr else a[0]
        beam(P, a, 0.06, 0.05)
    latbox((122, 183), -0.32, 0.32, 0.07); tube((80, 150), (80, 183), 0.0, 0.08)
def m_legpress(F, ex):
    rails(28, 196, 0.32)
    tower(192, 0.18, 52, lift=0.14 * PROG)
    a = np.array(ex['an0']); fy = F['an'][0][1]
    c = a + FWD * 0.06
    if not DRY:
        o = box(c, (0.5, 0.05, 0.42), mat=MFR); _bev(o, 0.008)
        o = box(c + FWD * 0.03, (0.46, 0.012, 0.38), mat=RB)
    e = W((190, fy), 0.0); e[2] = c[2]; beam(c + FWD * 0.03, e, 0.07, 0.07)
    for sd in (-1, 1): tube((80, 166), (80, 183), sd * 0.12, 0.07)
    for h in hands(ex): grip(h, FWD, 0.12)
    for sd in (-1, 1): tube((74, 160), (74, 183), sd * 0.28, 0.05)
def m_hack(F, ex):
    rails(34, 150, 0.38)
    for sd in (-1, 1):
        tube((50, 183), (86, 16), sd * 0.34, 0.08); tube((86, 16), (86, 4), sd * 0.34, 0.08)
    latbox((86, 8), -0.38, 0.38, 0.085); latbox((50, 182), -0.38, 0.38, 0.08)
    blk((120, 180), 0.0, 0.72, 0.6, 0.05, -12, MFR)
    blk((122, 177), 0.0, 0.66, 0.54, 0.01, -12, RB)
    sh = F['sh']
    for sd in (-1, 1):
        blk((sh[0] - 1, sh[1] - 5), sd * 0.13, 0.11, 0.22, 0.08, 0, MPD)
    for h in hands(ex): grip(h, FWD, 0.12)
def m_bench(F, ex):
    for sd in (-1, 1):
        tube((132, 183), (132, 68), sd * 0.54, 0.075); tube((112, 183), (152, 183), sd * 0.54, 0.07)
        footcap((112, 186), sd * 0.54); footcap((152, 186), sd * 0.54)
        blk((126, 88), sd * 0.54, 0.06, 0.1, 0.035, 0, MAC)
    latbox((132, 183), -0.54, 0.54, 0.07)
def m_pushdown(F, ex):
    X = 178
    for sd in (-1, 1):
        tube((X, 183), (X, -34), sd * 0.24, 0.08); tube((X - 14, 183), (X + 18, 183), sd * 0.24, 0.07)
        footcap((X - 14, 186), sd * 0.24); footcap((X + 18, 186), sd * 0.24)
    latbox((X, -34), -0.28, 0.28, 0.09); latbox((X, 183), -0.28, 0.28, 0.07)
    stack((X + 8, 186), 0.0, 1.75, 0.15 * PROG)
    tube((X, -26), (128, -26), 0.0, 0.06); P = W((126, -22), 0.0); pulley(P)
    hc = sum(hands(ex)) / 2; cab(P, hc + ZV * 0.03)
    if not DRY:
        u = LV(); cyl(hc - u * 0.22, hc + u * 0.22, 0.015, CH, 16)
        for sd in (-1, 1): cyl(hc + u * sd * 0.22, hc + u * sd * 0.26 - ZV * 0.04, 0.015, CH, 12)
def m_cablelat(F, ex):
    x = 26
    for sd in (-1, 1):
        tube((x, 183), (x, -20), sd * 0.2, 0.08); footcap((x, 186), sd * 0.2)
    latbox((x, -20), -0.24, 0.24, 0.09); latbox((x, 183), -0.24, 0.24, 0.07)
    stack((x - 10, 186), 0.0, 1.7, 0.15 * PROG)
    tube((x, 176), (38, 176), 0.0, 0.06); P = W((40, 178), 0.0); pulley(P, 0.045)
    h = np.array(ex['ha0']); cab(P, h)
    if not DRY:
        # D-Griff
        d = h - P; d /= np.linalg.norm(d) + 1e-9; s = np.cross(d, np.array([0, 1.0, 0])); s /= np.linalg.norm(s) + 1e-9
        cyl(h - s * 0.06, h + s * 0.06, 0.018, RB, 16)
        for sd in (-1, 1): cyl(h + s * sd * 0.06, h - d * 0.05, 0.007, CH, 8)
MACH = {'machine-chest': m_chest, 'lat-pulldown': m_latpd, 'reverse-pec': m_revpec, 'machine-high-row': m_highrow,
        'seated-leg-curl': m_legcurl, 'leg-press-single': m_legpress, 'hack-squat': m_hack, 'bench': m_bench,
        'gym-pushdown': m_pushdown, 'cable-lateral': m_cablelat}
# alte Platzhalter-Geräte, die die Maschine ersetzt
MDROP = {'hack-squat': ('floorplate',), 'lat-pulldown': ('cable', 'tpad'), 'gym-pushdown': ('cable',), 'cable-lateral': ('cable',), 'leg-press-single': ('footplate',),
         'machine-high-row': ('hgrip',), 'machine-chest': ('hgrip',), 'reverse-pec': ('hgrip',)}

for _k,_v in {'incline-machine': 'machine-chest', 'machine-shoulder': 'machine-chest', 'cable-pulldown': 'lat-pulldown', 'neutral-pulldown': 'lat-pulldown', 'pec-deck': 'reverse-pec', 'machine-row': 'machine-high-row', 'leg-press': 'leg-press-single', 'leg-press-calf': 'leg-press-single', 'close-bench': 'bench', 'db-bench': 'bench', 'rope-pushdown': 'gym-pushdown'}.items():
    MACH[_k]=MACH[_v]
    if _v in MDROP: MDROP[_k]=MDROP[_v]

def figpts(pr):
    pts = []
    for k in ('x', 'x1', 'x2'):
        if k in pr:
            ys = [pr[y] for y in ('y', 'y1', 'y2') if y in pr]
            for yv in ys: pts.append((pr[k], yv))
    if 'from' in pr: pts.append(tuple(pr['from']))
    if 'w' in pr and 'x' in pr: pts.append((pr['x'] + pr['w'], pr.get('y', 186)))
    if 'top' in pr: pts.append((80, pr['top']))
    return pts

for eid in IDS_:
    E_ = EX[eid]
    if 'err' in E_: print('skip', eid); continue
    Fs = E_['frames']; Fs = Fs[::2] if (len(Fs) == 11 and not os.environ.get('FULL')) else Fs; fr = E_['fr']; sx = facing(Fs, fr); X0 = Fs[0]['hip'][0]
    set_on(E_['prim'] if E_['prim'] else [])
    pz = Posr(fr, sx, X0); ABD_ON = eid in ABD
    poses = []; allp = []
    for Fr in Fs:
        Wp, ex = pose_ = pz.pose(Fr); poses.append((Wp, ex)); allp.append(Wp)
    # untere Grenze: nichts unter den Boden
    lift = max(0.0, -min(float(p[:, 2].min()) for p in allp))
    P = np.concatenate(allp); uv = np.stack([P[:, 0] if fr else -P[:, 1], P[:, 2] + lift], 1)
    mn, mx = uv.min(0), uv.max(0)
    if EXTRAS.get(eid): E_['props'] = list(E_['props']) + EXTRAS[eid]
    if eid in MDROP: E_['props'] = [p_ for p_ in E_['props'] if p_['k'] not in MDROP[eid]]
    CAP = float(os.environ.get('RINGCAP', 48))
    for pr in E_['props']:
        if pr['k'] == 'rings':
            key_ = 'an' if pr.get('feet') else 'ha'
            ys_ = min(Fq[key_][i_][1] for Fq in Fs for i_ in (0, 1))
            pr['top'] = max(pr['top'], ys_ - CAP)
    for pr in E_['props']:
        for p in figpts(pr):
            q = pz.toW(p); mn = np.minimum(mn, q); mx = np.maximum(mx, q)
    if eid in MACH:
        PZ = pz; LIFT = lift; DRY = True
        _a = np.array(pz.w3(pz.toW((X0 + 10, 100)), 0.0)); _b = np.array(pz.w3(pz.toW((X0, 100)), 0.0)); FWD = (_a - _b) / (np.linalg.norm(_a - _b) + 1e-9)
        if Fs[0]['fd'][0] < 0: FWD = -FWD
        for j_ in (0, len(Fs) // 2):
            REC.clear()
            try: MACH[eid](Fs[j_], poses[j_][1])
            except Exception as e_: print('MASCH-RAHMEN', eid, repr(e_)[:200])
            for p in REC:
                q = pz.toW(p); mn = np.minimum(mn, q); mx = np.maximum(mx, q)
        DRY = False
    ctr = (mn + mx) / 2; AZ = math.radians(cfg.get('az', 38))
    if fr: size = max(mx[0] - mn[0], mx[1] - mn[1]) * 1.12 + 0.1; AZ_ = 0
    else:
        AZ_ = AZ; wlat = 1.35 if eid in MACH else 0.75 if any(p_['k'] in ('bb', 'bbsh', 'bar', 'rings', 'para', 'bench') for p_ in E_['props']) else 0.5
        size = max((mx[0] - mn[0]) * math.cos(AZ) + wlat * math.sin(AZ), mx[1] - mn[1]) * 1.12 + 0.12
    camo.data.ortho_scale = size
    if fr: camo.location = (ctr[0], -5, ctr[1]); camo.rotation_euler = (math.radians(90), 0, 0); set_lights(0.0)
    else:
        tgt = mathutils.Vector((0, -ctr[0], ctr[1]))
        if sx > 0: look = mathutils.Vector((math.cos(AZ), math.sin(AZ), 0)); phz = AZ - math.pi / 2
        else: look = mathutils.Vector((-math.cos(AZ), math.sin(AZ), 0)); phz = math.pi / 2 - AZ
        camo.location = tgt - look * 6; camo.rotation_euler = (math.radians(90), 0, phz)
        set_lights(math.atan2(camo.location.y, camo.location.x) + math.pi / 2)
    FSEL = [int(v) for v in os.environ.get('FSEL', '').split(',') if v]
    for fi, (Fr, (Wp, ex)) in enumerate(zip(Fs, poses)):
        if FSEL and fi not in FSEL: continue
        W2 = Wp.copy(); W2[:, 2] += lift; put(W2)
        ex2 = {k: (v + np.array([0, 0, lift]) if isinstance(v, np.ndarray) else v) for k, v in ex.items()}
        ex2['_hip'] = Fr['hip']; ex2['_sh'] = Fr['sh']
        clear_eq(); pz_l = pz
        FI = fi; NF = len(Fs)
        try: build_props(E_['props'], pz, ex2)
        except Exception as e_: print('PROP-FEHLER', eid, repr(e_)[:200])
        if eid in MACH:
            PZ = pz; LIFT = lift; PROG = 1 - abs(fi - (NF - 1) / 2) / max(1e-9, (NF - 1) / 2); REC.clear()
            try: MACH[eid](Fr, ex2)
            except Exception as e_:
                import traceback; print('MASCH-FEHLER', eid, traceback.format_exc()[-600:])
        for o in EQO:
            o.location.z += lift if False else 0
        sc.render.filepath = f'{OUT}/{eid}_{fi}.png'; bpy.ops.render.render(write_still=True)
    print('OK', eid, len(Fs), 'Bilder', flush=True)
