# Probe-Haltungen über posekit (Ziele/Richtungen) – Aufruf: python3 posetest2.py <rigged.blend> <ordner>
import bpy, sys, os, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from posekit import Kit, nrm
blend, out = sys.argv[-2], sys.argv[-1]; os.makedirs(out, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=blend)
sc = bpy.context.scene; rig = bpy.data.objects['rig']; K = Kit(rig); J = K.J
for o in bpy.data.objects:
    if o.type == 'MESH':
        for m in list(o.modifiers):
            if m.type in ('SMOOTH', 'LAPLACIANSMOOTH'): m.show_render = m.show_viewport = False
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 3; sc.cycles.use_denoising = False
sc.render.resolution_x = 220; sc.render.resolution_y = 300
w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.5, 0.55, 0.65, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.6
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.2; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
UP, FW, BK = np.array([0, 0, 1.]), np.array([0, -1, 0.]), np.array([0, 1, 0.])
def base(pel=None, lean=0.0, lean_chest=None):
    sp = nrm([0, -math.sin(lean), math.cos(lean)]); lc = sp if lean_chest is None else nrm([0, -math.sin(lean_chest), math.cos(lean_chest)])
    zf = lambda d: nrm(np.cross(np.cross(d, FW), d)) * -1 if False else FW
    P = {'pelvis': (J['pelvis'] if pel is None else pel, sp, FW), 'spine': (sp, FW), 'chest': (lc, FW), 'neck': (lc, FW), 'head': (UP if lean < 0.6 else lc, FW)}
    for S in 'LR':
        P['leg' + S] = {'ankle': J['ank' + S], 'pole': FW}
    return P
SH = {S: J['sh' + S] for S in 'LR'}; SX = {'L': 1, 'R': -1}
P = {}
p = base()
for S in 'LR': p['arm' + S] = {'hand': J['wr' + S], 'pole': BK}
P['ruhe'] = p
p = base()
for S in 'LR': p['arm' + S] = {'uarm': (0, 0.03, -1), 'farm': (0, -0.35, 1), 'pole': BK}
P['curl'] = p
p = base()
for S in 'LR': p['arm' + S] = {'hand': SH[S] + np.array([SX[S] * 0.56, -0.04, -0.02]), 'pole': (0, 0.4, 1)}
P['seitheben'] = p
p = base()
for S in 'LR': p['arm' + S] = {'hand': SH[S] + np.array([SX[S] * 0.06, 0.0, 0.56]), 'pole': (SX[S], 0.3, 0)}
P['ueberkopf'] = p
p = base(pel=np.array([0, J['pelvis'][1] + 0.16, 0.52]), lean=0.55)
for S in 'LR':
    p['leg' + S]['pole'] = (SX[S] * 0.35, -1, 0)
    p['arm' + S] = {'uarm': (0, -1, -0.15), 'farm': (0, -1, 0), 'pole': (0, 0, -1)}
P['kniebeuge'] = p
p = base(pel=np.array([0, J['pelvis'][1] + 0.13, 0.84]), lean=1.2)
M0 = K.pose(p)   # Schultern nach dem Vorbeugen, dann Arme senkrecht nach unten
for S in 'LR':
    sh = K.world(M0, 'clav' + S); p['arm' + S] = {'hand': sh + np.array([0, -0.02, -0.62]), 'pole': BK}
P['vorbeugen'] = p
for nm, pose in P.items():
    K.reset(); K.pose(pose)
    for view, loc, rot in (('vorn', (0, -4, 0.95), (math.radians(90), 0, 0)), ('seite', (4, 0, 0.95), (math.radians(90), 0, math.radians(90)))):
        co.location = loc; co.rotation_euler = rot
        sc.render.filepath = os.path.join(out, f'{nm}-{view}.png'); bpy.ops.render.render(write_still=True)
print('FERTIG')
