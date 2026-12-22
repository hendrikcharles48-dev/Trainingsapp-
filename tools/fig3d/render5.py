# Satzwerk-Figuren 5: Rendern der Übungsbilder mit echtem Skelett, Geräten (gear.py), Bewegungsmustern (patterns.py) und 3D-Prüfung (check3d.py).
# Aufruf (Werkstatt-Ordner = FIGWS):  python3 render5.py <rigged.blend> <ausgabe-ordner> [ids …] [--n 11] [--res 360] [--samples 16] [--alt] [--check-only]
#   Ausgabe: <ordner>/png/<id>_<k>.png (k = 0 … n−1, ein Weg) + <ordner>/check.json; Zusammenbau zu WebP: post5.py
import bpy, sys, os, json, math, re, time
import numpy as np, mathutils
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from posekit import Kit, nrm
import gear as GRM, patterns as PT, check3d as CK
args = [a for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else sys.argv[1:]
flags = {a for a in args if a.startswith('--') and '=' not in a}; kv = dict(a[2:].split('=') for a in args if a.startswith('--') and '=' in a)
pos = [a for a in args if not a.startswith('--')]
BLEND, OUT = pos[0], pos[1]; IDS = pos[2:] or list(PT.PAT)
FLIP = 'noflip' not in flags
N = int(kv.get('n', 11)); RES = int(kv.get('res', 360)); SAMPLES = int(kv.get('samples', 16)); ONLY = [int(v) for v in kv.get('only', '').split(',') if v]
WS = os.environ.get('FIGWS', os.getcwd()); os.makedirs(OUT + '/png', exist_ok=True)
cfg = json.load(open(os.path.join(HERE, 'legacy/rp.json')))
GROUPS = {k: re.compile(v, re.I) for k, v in json.load(open(os.path.join(HERE, 'legacy/groups.json'))).items()}
bpy.ops.wm.open_mainfile(filepath=BLEND)
sc = bpy.context.scene; rig = bpy.data.objects['rig']; K = Kit(rig); C = PT.Ctx(K)
MAT = {m.name: m for m in bpy.data.materials}
for o in bpy.data.objects:
    if o.type == 'MESH':
        for m in list(o.modifiers):
            if m.type in ('SMOOTH', 'LAPLACIANSMOOTH'): m.show_render = m.show_viewport = False if os.environ.get('NOSMOOTH') else True
def _make_on():
    m = MAT['off'].copy(); m.name = 'on'; nt = m.node_tree; b = nt.nodes['Principled BSDF']; Cc = cfg['col']; rim = cfg['rim']['on']
    b.inputs['Base Color'].default_value = (0.0, 0.075, 0.5, 1); b.inputs['Roughness'].default_value = cfg.get('rOn', 0.35); b.inputs['Emission Strength'].default_value = rim[1] * 0.8  # satteres Blau, weniger heller Rand (Nutzer 22.12.: Figuren waren zu hell)
    for n in nt.nodes:
        if n.bl_idname == 'ShaderNodeMix': n.inputs['B'].default_value = (0.08, 0.38, 1.0, 1)
        if n.bl_idname == 'ShaderNodeLayerWeight': n.inputs['Blend'].default_value = rim[2]
        if n.bl_idname == 'ShaderNodeMath' and n.operation == 'POWER': n.inputs[1].default_value = rim[3]
    MAT['on'] = m
if 'on' not in MAT: _make_on()
mus = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('src') == 'mus' and not o.hide_render]
import muscle; muscle.bulge(mus, GROUPS, float(kv.get('mus', 1)))
def sheath():
    rec = np.concatenate([np.array([o.matrix_world @ v.co for v in o.data.vertices]) for o in mus if o.name.startswith('Rectus abdominis')]); zs = np.linspace(rec[:, 2].min(), rec[:, 2].max(), 24)
    w = np.array([np.abs(rec[np.abs(rec[:, 2] - z) < 0.02][:, 0]).max() for z in zs]); w = np.minimum(w, 0.074); out = {}
    for o in mus:
        if re.search('(External|Internal) abdominal oblique', o.name):
            c = np.array([o.matrix_world @ p.center for p in o.data.polygons]); out[o.name] = ((np.abs(c[:, 0]) < np.interp(c[:, 2], zs, w)) & (c[:, 1] < 0.0)).astype(np.int32)
    return out
SHEATH = sheath()
def tract():      # Sehnenplatte der Oberschenkelseite: Flächen direkt über dem großen Gesäßmuskel (werden mit ihm blau)
    from mathutils.kdtree import KDTree
    out = {}
    for S in 'lr':
        g = bpy.data.objects.get('Gluteus maximus muscle.' + S); o = bpy.data.objects.get('Iliotibial tract.' + S)
        if not g or not o: continue
        kd = KDTree(len(g.data.vertices)); [kd.insert(g.matrix_world @ v.co, i) for i, v in enumerate(g.data.vertices)]; kd.balance()
        out[o.name] = np.array([kd.find(o.matrix_world @ q.center)[2] < 0.016 for q in o.data.polygons]).astype(np.int32)
    return out
TRACT = tract()
def set_on(groups, side=None):
    rx = [GROUPS[g] for g in groups if g in GROUPS]
    ab = any(r.search('Rectus abdominis') for r in rx); gl = any(r.search('Gluteus maximus muscle.l') for r in rx)
    for o in mus:
        on = any(r.search(o.name) for r in rx) and not (side and o.name[-2:] in ('.l', '.r') and o.name[-1] != side)
        o.data.materials.clear(); o.data.materials.append(MAT['on' if on else 'off'])
        if o.name in SHEATH:      # gerader Bauch liegt unter der Sehnenplatte der schrägen Bauchmuskeln: diese Flächen färben
            o.data.materials.append(MAT['on' if on or ab else 'off']); o.data.polygons.foreach_set('material_index', SHEATH[o.name])
        if o.name in TRACT: o.data.materials.append(MAT['on' if on or (gl and not (side and o.name[-1] != side)) else 'off']); o.data.polygons.foreach_set('material_index', TRACT[o.name])
# ---- Szene: Welt, Kamera, Licht (wie legacy/pose5.py)
for o in [o for o in bpy.data.objects if o.type in ('CAMERA', 'LIGHT')]: bpy.data.objects.remove(o)
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; camo = bpy.data.objects.new('cam', cam); sc.collection.objects.link(camo); sc.camera = camo
LIGHTS = []
def set_lights(phi, tgt):
    for o in LIGHTS: bpy.data.objects.remove(o, do_unlink=True)
    LIGHTS.clear(); c, s_ = math.cos(phi), math.sin(phi)
    for nm, kd, loc, e, col, sz in cfg['lights']:
        lx, ly = loc[0] * c - loc[1] * s_, loc[0] * s_ + loc[1] * c
        L = bpy.data.lights.new(nm, kd); L.energy = e; L.color = col
        if kd == 'AREA': L.size = sz
        o = bpy.data.objects.new(nm, L); sc.collection.objects.link(o); o.location = (lx + tgt[0], ly + tgt[1], loc[2] + tgt[2] - 0.95)
        o.rotation_euler = (mathutils.Vector(tgt) - mathutils.Vector(o.location)).to_track_quat('-Z', 'Y').to_euler(); LIGHTS.append(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.01, 0.012, 0.02, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
sc.render.film_transparent = True; sc.render.resolution_x = RES; sc.render.resolution_y = RES; sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
body = CK.Body(os.path.join(WS, 'bodycache.npz')); G = GRM.Gear(); GD = GRM.Gear(real=False)

def calibrate(fn):
    """Körper an Auflagen anpassen (Rücken/Sitz/Brust): Beckenverschiebung d (y,z) und gemessene Werte m, 3 Durchläufe."""
    cal = {'d': np.zeros(2), 'm': {}}
    fr = fn(0.0, C, cal)
    if not fr.get('contacts') and not fr.get('measure'): return cal
    for _ in range(3):
        fr = fn(0.0, C, cal); K.reset(); K.pose(fr['P']); G.clear(); fr['gear'](G); Pt = body.verts()
        if fr.get('contacts'):
            Nn = np.array([[c['n'][1], c['n'][2]] for c in fr['contacts']]); e = np.array([float(((Pt[body.mask[c['mask']]] - c['p0']) @ c['n']).min()) for c in fr['contacts']])
            dlt = np.linalg.lstsq(Nn, -e, rcond=None)[0]; cal['d'] = cal['d'] + dlt
        for nm, mk, p0, n, how in fr.get('measure', []):
            v = ((Pt[body.mask[mk]] - p0) @ n); cal['m'][nm] = float(v.max() if how == 'max' else v.min())
    G.clear(); return cal
BOXTAGS = ('pad', 'sled', 'seatframe', 'footrest', 'plate')
def frame_bounds(frs, tags=None):
    pts = []
    for fr in frs:
        M = K.solve(fr['P'])
        for b in K.order: pts.append(M[b][:3, 3]); pts.append(M[b][:3, 3] + M[b][:3, 1] * K.L[b])
        GD.clear(); fr['gear'](GD)
        for pr in GD.prims:
            if tags and pr[-1] not in tags: continue
            if pr[0] == 'cyl': pts += [pr[1] + 0, pr[2] + 0]; r = pr[3]; pts += [pr[1] + np.array([r, r, r]), pr[1] - np.array([r, r, r]), pr[2] + np.array([r, r, r]), pr[2] - np.array([r, r, r])]
            elif pr[0] == 'box':
                for sx in (-1, 1):
                    for sy in (-1, 1):
                        for sz in (-1, 1): pts.append(pr[1] + pr[2] @ (pr[3] * np.array([sx, sy, sz])))
    pts = np.array(pts); body_pad = 0.10
    return pts.min(0) - body_pad, pts.max(0) + body_pad
def aim(view, lo, hi, azd=38):
    ctr = (lo + hi) / 2; az = math.radians(azd)
    if view == 'front': look = np.array([0.0, 1.0, 0.0])
    elif view == 'back': look = np.array([0.0, -1.0, 0.0])
    else: look = np.array([math.cos(az) if FLIP else -math.cos(az), math.sin(az), 0.0])   # FLIP (Standard, wie v4 `sx > 0`): Kamera bei −X/−Y, Person schaut im Bild nach rechts; --noflip: von +X, schaut nach links
    right = nrm(np.cross(look, [0, 0, 1])); up = np.cross(right, look)
    corners = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]) - ctr
    ex_, ey_ = np.abs(corners @ right).max() * 2 * 1.04, np.abs(corners @ up).max() * 2 * 1.04; ext = max(ex_, ey_)
    if 'box' in kv:      # Zuschnitt auf Person + Schlitten + Fußplatte: Bild folgt dem Seitenverhältnis der Hüllbox, Gerät außerhalb wird abgeschnitten
        sc.render.resolution_x = int(RES * ex_ / ext); sc.render.resolution_y = int(RES * ey_ / ext)
    camo.data.ortho_scale = ext; camo.location = ctr - look * 8; camo.rotation_euler = mathutils.Vector(look.tolist()).to_track_quat('-Z', 'Y').to_euler()
    set_lights(math.atan2(camo.location.y, camo.location.x) + math.pi / 2, ctr.tolist())
report = {}
for eid in IDS:
    fn = PT.PAT[eid]; t0 = time.time(); GRM.set_db(eid)
    cal = calibrate(fn); frs = [fn(k / (N - 1), C, cal) for k in range(N)]
    view = kv.get('view') or frs[0].get('view', 'side')
    if 'alt' in flags: view = 'side' if frs[0].get('view') == 'front' else 'front'
    set_on(frs[0].get('on', []), frs[0].get('on_side'))
    lo, hi = frame_bounds(frs, BOXTAGS if 'box' in kv else None); aim(view, lo, hi, float(kv['az']) if 'az' in kv else frs[0].get('az', 38))
    ref = None; errs = {}
    for k, fr in enumerate(frs):
        if ONLY and k not in ONLY: continue
        K.reset(); M = K.pose(fr['P'])
        if ref is None: ref = {S: M['uarm' + S][:3, 1].copy() for S in 'LR'}
        G.clear(); fr['gear'](G)
        for S, pt, ax, rr in fr.get('grips', []) if False else [(x[0], x[1], x[2], x[3]) for x in fr.get('grips', []) if len(x) > 3]:
            a_ = fr['P']['arm' + S]; G.fist(pt, ax, rr, a_.get('hdir', M['hand' + S][:3, 1]), a_.get('hz', M['hand' + S][:3, 2]))
        Pt = body.verts()
        e, info = CK.check_frame(K, body, M, Pt, G, fr, ref)
        if e: errs[k] = e
        if 'check-only' not in flags and '--check-only' not in flags:
            tag = '_alt' if 'alt' in flags else ''; tag += kv.get('tag', '')
            sc.render.filepath = f'{OUT}/png/{eid}{tag}_{k}.png'; bpy.ops.render.render(write_still=True)
    G.clear()
    report[eid] = {'view': view, 'cal': {'d': cal['d'].round(4).tolist(), 'm': cal['m']}, 'errors': {str(k): v for k, v in errs.items()}}
    print('OK' if not errs else 'FEHLER', eid, '%.0fs' % (time.time() - t0), cal['d'].round(3).tolist(), cal['m'], flush=True)
    for k, v in errs.items(): print('   Bild', k, '; '.join(v), flush=True)
p = OUT + '/check.json'; old = json.load(open(p)) if os.path.exists(p) else {}; old.update(report); json.dump(old, open(p, 'w'), indent=1, ensure_ascii=False)
