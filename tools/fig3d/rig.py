# Satzwerk-Figuren 5.0: echtes Skelett für das Z-Anatomy-Modell
# Aufruf (im Werkstatt-Ordner, dort liegen za/ und r3d/base.blend):  python3 rig.py <cfg.json> <ausgabe.blend>
# 1. Szene wie bisher aufbauen (Vorspann aus legacy/pose5.py: Materialien, Körperbau-Anpassung)
# 2. Gelenkpunkte aus Z-Anatomys Knochenmodell (SkeletalSystem100.fbx) – mit derselben Körperbau-Anpassung verformt
# 3. Blender-Skelett (Armature) mit Wirbelsäule, Schlüsselbein, Hals, Kopf, Armen, Beinen, Füßen
# 4. Gewichte: Ersatzkörper (Voxel-Hülle) bekommt Blenders automatische Gewichte, alle Teile übernehmen sie (Data Transfer)
import bpy, sys, os, re, json, math, mathutils
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
WS = os.environ.get('FIGWS', os.getcwd())          # Werkstatt (za/, r3d/, r3dw/groups.json)
Z = os.path.join(WS, 'za/Resources/Models/FBX/')
cfgp, OUTB = sys.argv[-2], sys.argv[-1]
src = open(os.path.join(HERE, 'legacy/pose5.py')).read()
pre = src.split('# ================= Pose + Geräte')[0]
# Knochenmodell direkt nach dem Laden mit importieren, damit die Körperbau-Anpassung es mit verformt
hook = "bpy.ops.wm.open_mainfile(filepath='/tmp/claude-0/s/195161051944/scratchpad/r3d/base.blend')"
assert hook in pre
pre = pre.replace(hook, hook + "\n    _b = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=Z + 'SkeletalSystem100.fbx')\n    for _o in set(bpy.data.objects) - _b: _o['src'] = 'skel'")
pre = pre.replace("if o.type != 'MESH' or o.hide_render: continue", "if o.type != 'MESH' or (o.hide_render and o.get('src') != 'skel'): continue")
pre = pre.replace("/tmp/claude-0/s/195161051944/scratchpad/", WS.rstrip('/') + '/')
sys.argv = [sys.argv[0], cfgp]
exec(compile(pre, 'pose5-vorspann', 'exec'))

def verts(o):
    me = o.data; n = len(me.vertices); co = np.empty(n * 3); me.vertices.foreach_get('co', co)
    M = np.array(o.matrix_world); return co.reshape(n, 3) @ M[:3, :3].T + M[:3, 3]
SK = {o.name: o for o in bpy.data.objects if o.get('src') == 'skel' and o.type == 'MESH'}
def bone(name):
    for k, o in SK.items():
        if k.lower() == name.lower(): return verts(o)
    raise KeyError(name)
J = {}
for s, sx in (('l', 1), ('r', -1)):
    S = s.upper()
    H = bone('Humerus.' + s); zt, zb = H[:, 2].max(), H[:, 2].min()
    top = H[H[:, 2] > zt - 0.045]; J['sh' + S] = top.mean(0)                      # Oberarmkopf
    bot = H[H[:, 2] < zb + 0.025]; J['el' + S] = bot.mean(0)                      # Ellbogen
    R = np.vstack([bone('Radius.' + s), bone('Ulna.' + s)]); rb = R[R[:, 2] < R[:, 2].min() + 0.02]
    J['wr' + S] = rb.mean(0)                                                       # Handgelenk
    J['hand' + S] = J['wr' + S] + (J['wr' + S] - J['el' + S]) / np.linalg.norm(J['wr' + S] - J['el' + S]) * 0.085
    F = bone('Femur.' + s); ft = F[F[:, 2] > F[:, 2].max() - 0.06]
    med = ft[np.abs(ft[:, 0]) < np.median(np.abs(ft[:, 0]))]; J['hip' + S] = med.mean(0)   # Hüftkopf (innen oben)
    fb = F[F[:, 2] < F[:, 2].min() + 0.03]; T = bone('Tibia.' + s); tt = T[T[:, 2] > T[:, 2].max() - 0.03]
    J['knee' + S] = (fb.mean(0) + tt.mean(0)) / 2
    J['ank' + S] = bone('Talus.' + s).mean(0)
    C = bone('Clavicle.' + s); J['clav' + S] = C[np.argmin(np.abs(C[:, 0]))]      # Brustbein-Ende
    MT = np.vstack([v for k, o in SK.items() if re.search(r'metatarsal', k, re.I) and k.lower().endswith('.' + s) for v in [verts(o)]])
    J['ball' + S] = MT[MT[:, 1] < np.percentile(MT[:, 1], 8)].mean(0); J['ball' + S][2] = 0.02
    J['toe' + S] = J['ball' + S] + np.array([0, -0.05, 0])
SA = bone('Sacrum'); J['pelvis'] = (J['hipL'] + J['hipR']) / 2; J['pelvis'][1] = SA[:, 1].mean() - 0.03
J['lum'] = np.array([0, J['pelvis'][1] + 0.01, SA[:, 2].max()])                   # L5/S1
J['chest'] = np.array([0, J['lum'][1] - 0.005, 1.17])                             # ≈ T12/L1
c7 = [o for k, o in SK.items() if re.search(r'7th cervical|C7', k)]
J['neck'] = verts(c7[0]).mean(0) if c7 else np.array([0, 0.03, 1.44]); J['neck'][0] = 0
J['head'] = bone('Atlas (C1)').mean(0); J['head'][0] = 0
J['top'] = J['head'] + np.array([0, -0.01, 0.17])
for o in list(SK.values()): bpy.data.objects.remove(o, do_unlink=True)
for o in [o for o in bpy.data.objects if o.get('src') == 'skel']: bpy.data.objects.remove(o, do_unlink=True)
print('GELENKE', json.dumps({k: [round(float(a), 3) for a in v] for k, v in J.items()}))

# ---- Skelett
arm = bpy.data.armatures.new('rig'); rig = bpy.data.objects.new('rig', arm); bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
V = lambda p: mathutils.Vector([float(a) for a in p])
def B(name, a, b, parent=None, roll_up=None, connect=False):
    e = arm.edit_bones.new(name); e.head = V(a); e.tail = V(b)
    if parent: e.parent = arm.edit_bones[parent]; e.use_connect = connect
    if roll_up is not None: e.align_roll(V(roll_up))
    return e
B('root', J['pelvis'] - np.array([0, 0, 0.9]), J['pelvis'] - np.array([0, 0, 0.8]))
B('pelvis', J['pelvis'], J['lum'], 'root', (0, -1, 0))
B('spine', J['lum'], J['chest'], 'pelvis', (0, -1, 0), True)
B('chest', J['chest'], J['neck'], 'spine', (0, -1, 0), True)
B('neck', J['neck'], J['head'], 'chest', (0, -1, 0), True)
B('head', J['head'], J['top'], 'neck', (0, -1, 0), True)
for S in 'LR':
    B('clav' + S, J['clav' + S], J['sh' + S], 'chest', (0, -1, 0))
    B('uarm' + S, J['sh' + S], J['el' + S], 'clav' + S, (0, 1, 0), True)     # Ellbogen beugt nach vorn
    B('farm' + S, J['el' + S], J['wr' + S], 'uarm' + S, (0, 1, 0), True)
    B('hand' + S, J['wr' + S], J['hand' + S], 'farm' + S, (0, 1, 0), True)
    B('thigh' + S, J['hip' + S], J['knee' + S], 'pelvis', (0, -1, 0))
    B('shin' + S, J['knee' + S], J['ank' + S], 'thigh' + S, (0, -1, 0), True)
    B('foot' + S, J['ank' + S], J['ball' + S], 'shin' + S, (0, 0, 1), True)
    B('toe' + S, J['ball' + S], J['toe' + S], 'foot' + S, (0, 0, 1), True)
bpy.ops.object.mode_set(mode='OBJECT')
for b in arm.bones: b.use_deform = b.name != 'root'

# ---- Arme zum Gewichten abspreizen (in der Ruhehaltung berühren sie den Rumpf → Gewichte würden ineinanderlaufen)
SPREAD = math.radians(float(os.environ.get('SPREAD', 40)))
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def armw(P):  # 0 = Rumpf, 1 = Arm (weicher Übergang an der Achsel)
    ax = np.abs(P[:, 0]); thr = np.interp(P[:, 2], [0.98, 1.05, 1.30, 1.40], [0.215, 0.165, 0.165, 0.15])
    return sstep(thr - 0.005, thr + 0.025, ax) * (P[:, 2] < 1.47) * (P[:, 2] > 0.68)
def spread(P, back=False):
    P = np.array(P, float); w = armw(P); out = P.copy()
    for sd, S in ((1, 'L'), (-1, 'R')):
        m = (P[:, 0] * sd > 0) & (w > 0); c = J['sh' + S]; th = (-SPREAD if back else SPREAD) * w[m] * sd
        dx, dz = P[m, 0] - c[0], P[m, 2] - c[2]; cs, sn = np.cos(th), np.sin(th)
        out[m, 0] = c[0] + dx * cs - dz * sn; out[m, 2] = c[2] + dx * sn + dz * cs
    return out
# ---- Ersatzkörper: alle sichtbaren Teile zusammen, Voxel-Hülle, automatische Gewichte
vis = [o for o in bpy.data.objects if o.type == 'MESH' and not o.hide_render]
bpy.ops.object.select_all(action='DESELECT')
cps = []
for o in vis:
    c = o.copy(); c.data = o.data.copy(); c.modifiers.clear(); c.vertex_groups.clear(); bpy.context.scene.collection.objects.link(c)
    c.data.transform(o.matrix_world); c.parent = None; c.matrix_world = mathutils.Matrix.Identity(4); cps.append(c)
    _n = len(c.data.vertices); _co = np.empty(_n * 3); c.data.vertices.foreach_get('co', _co); c.data.vertices.foreach_set('co', spread(_co.reshape(_n, 3)).ravel()); c.data.update()   # Welt-Koordinaten, keine Spiegelung (Teile haben Maßstab −1)
for c in cps: c.select_set(True)
bpy.context.view_layer.objects.active = cps[0]; bpy.ops.object.join(); px = bpy.context.view_layer.objects.active; px.name = 'proxy'
rm = px.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = float(os.environ.get('VOX', 0.010))
bpy.ops.object.modifier_apply(modifier='rm')
# nur die äußere Hülle behalten (größte Insel) – innere Hohlräume zwischen den Muskelschichten lassen die Gewichtsrechnung scheitern
import bmesh
bm = bmesh.new(); bm.from_mesh(px.data); bm.verts.ensure_lookup_table(); seen = set(); best = []
for v in bm.verts:
    if v.index in seen: continue
    st_ = [v]; comp = []; seen.add(v.index)
    while st_:
        x_ = st_.pop(); comp.append(x_.index)
        for e_ in x_.link_edges:
            y_ = e_.other_vert(x_)
            if y_.index not in seen: seen.add(y_.index); st_.append(y_)
    if len(comp) > len(best): best = comp
keep = set(best); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in keep], context='VERTS'); bm.to_mesh(px.data); bm.free()
dc = px.modifiers.new('dc', 'DECIMATE'); dc.ratio = min(1.0, 60000 / max(1, len(px.data.polygons))); bpy.ops.object.modifier_apply(modifier='dc')
print('Ersatzkörper', len(px.data.vertices), 'Punkte')
bpy.ops.object.select_all(action='DESELECT'); px.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
_keep = {e.name: (e.head.copy(), e.tail.copy(), e.roll) for e in arm.edit_bones if e.name[:-1] in ('uarm', 'farm', 'hand')}   # erst alles merken (verbundene Knochen ziehen mit)
for n, (h, t, r) in _keep.items():
    e = arm.edit_bones[n]; hp = spread(np.array([h[:], t[:]])); e.head = V(hp[0]); e.tail = V(hp[1])
bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.select_all(action='DESELECT'); px.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
bpy.ops.object.mode_set(mode='EDIT')
for _ in range(2):   # zweimal: verbundene Köpfe folgen den Spitzen der Eltern
    for n, (h, t, r) in _keep.items(): e = arm.edit_bones[n]; e.head = h; e.tail = t; e.roll = r
bpy.ops.object.mode_set(mode='OBJECT')
print('Gruppen', [g.name for g in px.vertex_groups])
# ---- Gewichte auf alle Teile übertragen (eigene Rechnung: nächster Punkt auf der Hülle, Gewichte der Dreiecksecken gemischt)
from mathutils.bvhtree import BVHTree
GN = [g.name for g in px.vertex_groups]; nv = len(px.data.vertices)
PW = np.zeros((nv, len(GN)))
for v in px.data.vertices:
    for g in v.groups: PW[v.index, g.group] = g.weight
cov = (PW.sum(1) > 0.01).mean(); print('Hülle mit Gewicht: %.1f %%' % (cov * 100))
# Punkte ohne Gewicht (Wärmerechnung fehlgeschlagen): vom nächsten gewichteten Nachbarn übernehmen
PV = np.array([v.co[:] for v in px.data.vertices])
if cov < 1:
    from mathutils.kdtree import KDTree
    ok = np.where(PW.sum(1) > 0.01)[0]; kd = KDTree(len(ok))
    for i, j in enumerate(ok): kd.insert(PV[j], i)
    kd.balance()
    for j in np.where(PW.sum(1) <= 0.01)[0]: PW[j] = PW[ok[kd.find(PV[j])[1]]]
PW /= PW.sum(1, keepdims=True) + 1e-9
tris = []
px.data.calc_loop_triangles()
T = np.array([t.vertices[:] for t in px.data.loop_triangles]); bvh = BVHTree.FromPolygons(PV.tolist(), T.tolist())
for o in vis:
    M = np.array(o.matrix_world); co = np.array([v.co[:] for v in o.data.vertices]); Wc = co @ M[:3, :3].T + M[:3, 3]; Wc = spread(Wc)
    for n in GN:
        if n not in o.vertex_groups: o.vertex_groups.new(name=n)
    gi = [o.vertex_groups[n].index for n in GN]; W = np.zeros((len(Wc), len(GN)))
    for k, p in enumerate(Wc):
        loc, nor, fi, d = bvh.find_nearest(mathutils.Vector(p))
        if fi is None: continue
        a, b, c = (PV[x] for x in T[fi]); l = np.array(loc)
        v0, v1, v2 = b - a, c - a, l - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
        den = d00 * d11 - d01 * d01 + 1e-12; bv = (d11 * d20 - d01 * d21) / den; bw = (d00 * d21 - d01 * d20) / den
        W[k] = (1 - bv - bw) * PW[T[fi][0]] + bv * PW[T[fi][1]] + bw * PW[T[fi][2]]
    for j, g in enumerate(gi):
        vg = o.vertex_groups[g]
        q = np.round(W[:, j] * 100).astype(int)
        for val in np.unique(q[q > 0]): vg.add(np.where(q == val)[0].tolist(), val / 100.0, 'REPLACE')
    am = o.modifiers.new('arm', 'ARMATURE'); am.object = rig; am.use_deform_preserve_volume = True
bpy.data.objects.remove(px, do_unlink=True)
rig['joints'] = json.dumps({k: [float(a) for a in v] for k, v in J.items()})
for b in arm.bones:
    if b.name[:-1] in ('uarm', 'farm', 'hand'):
        k = _keep[b.name]; err = max((b.head_local - k[0]).length, (b.tail_local - k[1]).length); assert err < 1e-4, (b.name, err)
bpy.ops.wm.save_as_mainfile(filepath=OUTB)
print('GESPEICHERT', OUTB)
