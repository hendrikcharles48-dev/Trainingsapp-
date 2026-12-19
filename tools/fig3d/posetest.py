# Probe-Haltungen auf dem Skelett rendern (schnell, Workbench) – prüft Gewichte/Verformung
# Aufruf: python3 posetest.py <rigged.blend> <ausgabe-ordner>
import bpy, sys, os, math, mathutils
blend, out = sys.argv[-2], sys.argv[-1]; os.makedirs(out, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=blend)
sc = bpy.context.scene; rig = bpy.data.objects['rig']
for o in bpy.data.objects:
    if o.type == 'MESH':
        for m in list(o.modifiers):
            if m.type in ('SMOOTH', 'LAPLACIANSMOOTH'): m.show_render = m.show_viewport = False   # schnell
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 3; sc.cycles.use_denoising = False
sc.render.resolution_x = 220; sc.render.resolution_y = 300; sc.render.film_transparent = False
w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.5, 0.55, 0.65, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.6
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.2; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
D = math.radians
# Haltung: {knochen: (x, y, z) Grad, Euler im lokalen Knochenraum}
P = {
  'ruhe': {},
  'curl': {'farmR': (-130, 0, 0), 'farmL': (-60, 0, 0)},
  'seitheben': {'uarmL': (0, 0, -85), 'uarmR': (0, 0, 85)},
  'kniebeuge': {'thighL': (100, 0, 0), 'thighR': (100, 0, 0), 'shinL': (-110, 0, 0), 'shinR': (-110, 0, 0), 'spine': (25, 0, 0), 'footL': (20, 0, 0), 'footR': (20, 0, 0)},
  'ueberkopf': {'uarmL': (0, 0, -165), 'uarmR': (0, 0, 165), 'farmL': (-20, 0, 0), 'farmR': (-20, 0, 0)},
  'vorbeugen': {'pelvis': (-50, 0, 0), 'thighL': (50, 0, 0), 'thighR': (50, 0, 0), 'uarmR': (-60, 0, 0), 'farmR': (-90, 0, 0)},
}
for nm, pose in P.items():
    for pb in rig.pose.bones: pb.rotation_mode = 'XYZ'; pb.rotation_euler = (0, 0, 0)
    for b, (x, y, z) in pose.items(): rig.pose.bones[b].rotation_euler = (D(x), D(y), D(z))
    bpy.context.view_layer.update()
    for view, loc, rot in (('vorn', (0, -4, 0.95), (D(90), 0, 0)), ('seite', (4, 0, 0.95), (D(90), 0, D(90)))):
        co.location = loc; co.rotation_euler = rot
        sc.render.filepath = os.path.join(out, f'{nm}-{view}.png'); bpy.ops.render.render(write_still=True)
print('FERTIG')
