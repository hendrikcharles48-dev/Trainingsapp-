# Satzwerk-Figuren 5: 3D-Prüfung je Bild (läuft in Blender, wird von render5.py aufgerufen).
# Ein Bild mit Fehler wird NICHT ausgeliefert – Muster korrigieren (patterns.py).
# Prüft: Gelenkgrenzen, Knochenlängen, Boden, Eindringen in Gerät (Körpernetz gegen Hüllkörper), Hände am Griff, Kontaktflächen
# (Rücken/Becken/Füße), Oberarm-Drift bei Curls. Nur Netzpunkte (jeder 6.) – reicht für Tiefen ab 1–2 cm.
import bpy, math, os, json
import numpy as np
from posekit import nrm

STRIDE = 6
BONE_GROUPS = {'back': ('pelvis', 'spine', 'chest', 'neck', 'head'), 'chest': ('spine', 'chest'), 'pelvis': ('pelvis',),
               'hand': ('handL', 'handR'), 'foot': ('footL', 'footR', 'toeL', 'toeR'), 'head': ('head', 'neck')}
TOL_PEN = 0.025           # m: tieferes Eindringen in ein Gerät = Fehler
TOL_GRIP = 0.012          # m: Abstand Handgelenk+Hand zum Griffpunkt
TOL_CONTACT = 0.03        # m: Abstand Körper ↔ Auflagefläche (zu tief / schwebt)
LIM = {'elbow': 156.0, 'knee': 156.0, 'hip': 138.0, 'shoulder': 178.0}
DRIFT = 22.0              # Grad: Oberarm-Drift bei Curls/Pushdown

class Body:
    """Vorberechnete Zuordnung Netzpunkt → dominanter Knochen."""
    def __init__(s, cache):
        s.objs = [o for o in bpy.data.objects if o.type == 'MESH' and not o.hide_render]
        if os.path.exists(cache):
            z = np.load(cache, allow_pickle=True); s.dom = z['dom']; s.names = list(z['names']); s.wt = z['wt']
        else:
            names = sorted({g.name for o in s.objs for g in o.vertex_groups}); gi = {n: i for i, n in enumerate(names)}
            dom = []; wt = []
            for o in s.objs:
                vg = {g.index: gi[g.name] for g in o.vertex_groups}
                for v in [o.data.vertices[i] for i in range(0, len(o.data.vertices), STRIDE)]:
                    b, w = -1, 0.0
                    for g in v.groups:
                        if g.weight > w and g.group in vg: b, w = vg[g.group], g.weight
                    dom.append(b); wt.append(w)
            s.dom = np.array(dom, np.int16); s.wt = np.array(wt, np.float32); s.names = names
            np.savez(cache, dom=s.dom, names=np.array(names), wt=s.wt)
        s.idx = {n: i for i, n in enumerate(s.names)}
        s.mask = {k: np.isin(s.dom, [s.idx[n] for n in v if n in s.idx]) for k, v in BONE_GROUPS.items()}
    def verts(s):
        dg = bpy.context.evaluated_depsgraph_get()
        out = []
        for o in s.objs:
            e = o.evaluated_get(dg); n = len(e.data.vertices); co = np.empty(n * 3); e.data.vertices.foreach_get('co', co)
            M = np.array(o.matrix_world); out.append((co.reshape(n, 3)[::STRIDE]) @ M[:3, :3].T + M[:3, 3])
        return np.vstack(out)

def depth_cyl(Pt, a, b, r):
    ab = b - a; L2 = float(ab @ ab); L = math.sqrt(L2); u = ((Pt - a) @ ab) / L2
    q = a + np.clip(u, 0, 1)[:, None] * ab; dist = np.linalg.norm(Pt - q, axis=1)
    inside = (u > 0) & (u < 1) & (dist < r)
    return np.where(inside, np.minimum(r - dist, np.minimum(u * L, (1 - u) * L)), 0.0)
def depth_box(Pt, c, R, h):
    q = (Pt - c) @ R; d = h - np.abs(q); ok = (d > 0).all(1)
    return np.where(ok, d.min(1), 0.0)

def joint_angles(K, M):
    """Gelenkwinkel (Grad) aus den Knochen-Matrizen."""
    out = {}
    for S in 'LR':
        du, df = M['uarm' + S][:3, 1], M['farm' + S][:3, 1]; out['elbow' + S] = math.degrees(math.acos(np.clip(du @ df, -1, 1)))
        dt, ds = M['thigh' + S][:3, 1], M['shin' + S][:3, 1]; out['knee' + S] = math.degrees(math.acos(np.clip(dt @ ds, -1, 1)))
        down = -M['pelvis'][:3, 1]; out['hip' + S] = math.degrees(math.acos(np.clip(dt @ down, -1, 1)))
        out['shoulder' + S] = math.degrees(math.acos(np.clip(du @ -M['chest'][:3, 1], -1, 1)))
    return out

def check_frame(K, body, M, Pt, g, fr, ref=None):
    """Liefert Liste von Fehlertexten für ein Bild. Pt = Körperpunkte (Welt), g = Gear (prims), fr = Muster-Ergebnis."""
    err = []; info = {}
    ang = joint_angles(K, M); info['ang'] = ang
    for S in 'LR':
        for k, lim in (('elbow', LIM['elbow']), ('knee', LIM['knee']), ('hip', LIM['hip']), ('shoulder', LIM['shoulder'])):
            if ang[k + S] > lim: err.append(f'Gelenkgrenze {k}{S} {ang[k + S]:.0f}° > {lim:.0f}°')
    for b in K.order:                                                    # Knochenlängen konstant
        ln = np.linalg.norm(nrm(M[b][:3, 1]) * K.L[b])
        if abs(ln - K.L[b]) > 1e-4: err.append(f'Knochenlänge {b}')
    if Pt[:, 2].min() < -0.02: err.append(f'im Boden: {Pt[:, 2].min() * 100:.1f} cm')
    hand = body.mask['hand']; foot = body.mask['foot']
    pen = {}
    for pr in g.prims:
        k = pr[0]; tag = pr[-1]
        if k == 'cyl': d = depth_cyl(Pt, pr[1], pr[2], pr[3])
        elif k == 'box': d = depth_box(Pt, pr[1], pr[2], pr[3])
        else: continue
        d = np.where(hand, 0.0, d) if tag != 'none' else d
        lim = TOL_PEN + (0.01 if tag in ('plate', 'footrest', 'pad', 'seat', 'bench', 'chestpad') else 0.0)
        if tag in ('bench', 'pad', 'seat', 'chestpad', 'plate', 'footrest', 'base'): d = np.where(foot | body.mask['back'], np.maximum(d - 0.01, 0), d)
        mx = float(d.max())
        if mx > lim:
            pen[tag + ':' + body.names[int(body.dom[int(d.argmax())])] + str(np.round(Pt[int(d.argmax())], 2).tolist()) + (str(np.round(pr[1], 2).tolist()) + str(np.round(pr[3], 2).tolist()))] = mx
    for tag, v in pen.items(): err.append(f'dringt in Gerät ({tag}) {v * 100:.1f} cm')
    # Hände am Griff: Handgelenk + Hand-Richtung · GR = Griffpunkt
    for S, p, *_ in fr.get('grips', []):
        wr = K.world(M, 'farm' + S); hd = nrm(M['hand' + S][:3, 1]); gp = wr + hd * K.GR
        dd = np.linalg.norm(gp - np.asarray(p, float)); info['grip' + S] = dd
        if dd > TOL_GRIP: err.append(f'Hand {S} {dd * 100:.1f} cm neben dem Griff')
    for c in fr.get('contacts', []):
        m = body.mask[c['mask']]; e = float(((Pt[m] - c['p0']) @ c['n']).min()); info['contact_' + c['mask']] = e
        if abs(e) > TOL_CONTACT: err.append(f"Auflage {c['mask']}: {e * 100:+.1f} cm")
    if fr.get('elbows') and fr.get('contacts'):     # Ellbogen unter der Hand, am/vor dem Körper (nicht hinter dem Polster)
        c0 = fr['contacts'][0]
        for S in 'LR':
            E = K.world(M, 'uarm' + S); wr = K.world(M, 'farm' + S); info['elb' + S] = (float(wr[2] - E[2]), float((E - c0['p0']) @ c0['n']))
            if float((wr - E) @ M['chest'][:3, 1]) < 0.03: err.append(f'Ellbogen {S} nicht unterhalb der Hand (Körperachse)')
            if (E - c0['p0']) @ c0['n'] < 0.05: err.append(f'Ellbogen {S} hinter dem Körper')
    for c in fr.get('rest', []):     # Auflagen, die NICHT in die Kalibrierung einfließen (z. B. Füße auf der Platte)
        m = body.mask[c['mask']]; e = float(((Pt[m] - c['p0']) @ c['n']).min()); info['rest_' + c['mask']] = e
        if abs(e) > c.get('tol', TOL_CONTACT): err.append(f"Auflage {c['mask']}: {e * 100:+.1f} cm")
    for lab, tgt, tol in fr.get('plant', []):
        a = K.world(M, 'shin' + lab[-1]); d = np.linalg.norm(a - tgt)
        if d > 0.02: err.append(f'Fuß {lab} {d * 100:.1f} cm neben dem Ziel')
    if ref is not None and fr.get('fixed_uarm'):
        for S in 'LR':
            du = M['uarm' + S][:3, 1]; drift = math.degrees(math.acos(np.clip(du @ ref[S], -1, 1))); info['drift' + S] = drift
            if drift > DRIFT: err.append(f'Oberarm-Drift {S} {drift:.0f}° > {DRIFT:.0f}°')
    return err, info
