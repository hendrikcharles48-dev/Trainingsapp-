# Nachbesserung am Skelett: Rumpfmuskeln hängen nicht am Arm (sonst bläht sich der Rumpf unter der Achsel, wenn die Arme über Kopf gehen).
# Aufruf: python3 rigfix.py <rigged.blend> <ausgabe.blend>
import bpy, sys, re
import numpy as np
src, dst = sys.argv[-2:]
bpy.ops.wm.open_mainfile(filepath=src)
TRUNK = re.compile(r'intercostal|oblique|serratus|iliocostalis|longissimus|spinalis|multifidus|rotatores|levatores|diaphragm|rectus abdominis|transversus abd|rhomboid|pectoralis minor|trapezius', re.I)
SPAN = re.compile(r'latissimus|teres major|pectoralis major|subscapularis', re.I)       # laufen vom Rumpf zum Oberarm: nur der Ansatz folgt dem Arm
ARMG = ('uarm', 'farm', 'hand'); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); cnt = 0
for o in bpy.data.objects:
    if o.type != 'MESH' or o.hide_render: continue
    tr, sp = TRUNK.search(o.name), SPAN.search(o.name)
    if not (tr or sp): continue
    vg = {g.index: g.name for g in o.vertex_groups}; M = np.array(o.matrix_world); n = len(o.data.vertices); co = np.empty(n * 3); o.data.vertices.foreach_get('co', co)
    P = co.reshape(n, 3) @ M[:3, :3].T + M[:3, 3]; ax = np.abs(P[:, 0])
    want = np.zeros(n) if tr else ss(0.125, 0.185, ax) * ss(1.18, 1.31, P[:, 2])         # Anteil Arm am Ansatz (Achselfalte weich)
    ch = o.vertex_groups['chest']
    for v in o.data.vertices:
        gs = [(g.group, g.weight) for g in v.groups]; a = sum(w for g, w in gs if vg[g][:4] in ARMG); t = float(want[v.index])
        if a <= t + 1e-3: continue
        for g, w in gs:
            if vg[g][:4] in ARMG: o.vertex_groups[g].add([v.index], w * t / a, 'REPLACE')
        c = sum(w for g, w in gs if vg[g] == 'chest'); ch.add([v.index], c + a - t, 'REPLACE'); cnt += 1
    for m in o.modifiers:
        if m.type == 'ARMATURE' and sp: m.use_deform_preserve_volume = False              # sonst wölbt sich die Achselfalte nach außen
print('angepasst', cnt, 'Punkte'); bpy.ops.wm.save_as_mainfile(filepath=dst)
