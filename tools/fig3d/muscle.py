# Kräftigere Figur (Nutzerwunsch 22.12.: neue Figuren sahen weniger kräftig aus): jeder Muskel wird in Ruhehaltung nach außen
# gewölbt (mm je Gruppe), in der Muskelmitte am meisten, an den Sehnen gar nicht. Läuft beim Laden, die .blend bleibt unverändert.
import math, re
import numpy as np
MM = {'sdelt': 15, 'fdelt': 13, 'rdelt': 13, 'biceps': 11, 'triceps': 12, 'forearms': 6, 'chest': 12, 'lats': 12, 'upperback': 7, 'traps': 9, 'quads': 14, 'hams': 12,
      'glutes': 10, 'glutemed': 5, 'adductors': 7, 'calves': 9, 'abs': 3, 'obliques': 2, 'lowback': 4}
def bulge(objs, groups, k=1.0):
    n = 0
    for o in objs:
        g = next((g for g in MM if g in groups and groups[g].search(o.name)), None)
        if not g or len(o.data.vertices) < 8: continue
        me = o.data; m = len(me.vertices); co = np.empty(m * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); no = np.empty(m * 3); me.vertices.foreach_get('normal', no); no = no.reshape(-1, 3)
        M = np.array(o.matrix_world); A = M[:3, :3]; w = co @ A.T + M[:3, 3]; nw = no @ np.linalg.inv(A); nw /= np.linalg.norm(nw, axis=1, keepdims=True) + 1e-12
        c = w - w.mean(0)
        if (c * nw).sum() < 0: nw = -nw
        ax = np.linalg.svd(c[::max(1, m // 800)], full_matrices=False)[2][0]; t = c @ ax; t = (t - t.min()) / (np.ptp(t) + 1e-9)
        d = MM[g] / 1000 * k * np.sin(math.pi * np.clip(t, 0, 1)) ** 0.7
        if me.users > 1: o.data = me = me.copy()
        w2 = w + nw * d[:, None]; me.vertices.foreach_set('co', ((w2 - M[:3, 3]) @ np.linalg.inv(A).T).ravel()); me.update(); n += 1
    return n
