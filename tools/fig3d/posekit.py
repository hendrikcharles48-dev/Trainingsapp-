# Haltungen setzen über Richtungen und Ziele statt Winkel (unabhängig von Knochen-Drehachsen)
# Jeder Knochen: Richtung (Kopf → Spitze) + "z" = Seite, zu der das Gelenk nach außen zeigt
#   Arme: z = Ellbogenspitze (hinten), Beine: z = Kniescheibe (vorn), Rumpf/Kopf: z = Bauch/Gesicht (vorn), Fuß: z = Fußrücken (oben)
# Arme/Beine per Zwei-Knochen-IK: Hand/Knöchel ans Ziel, Ellbogen/Knie zeigen zum Pol – Knochenlängen bleiben immer gleich.
import bpy, json, math, mathutils
import numpy as np
V = lambda p: mathutils.Vector([float(a) for a in p])
def nrm(v): v = np.asarray(v, float); return v / (np.linalg.norm(v) + 1e-12)
def orth(z, d): z = np.asarray(z, float) - np.dot(z, d) * d; return nrm(z)

class Kit:
    def __init__(s, rig):
        s.rig = rig; s.arm = rig.data; s.J = {k: np.array(v) for k, v in json.loads(rig['joints']).items()}
        s.L = {b.name: b.length for b in s.arm.bones}
        s.rest = {b.name: np.array(b.matrix_local) for b in s.arm.bones}
        s.order = [b.name for b in s.arm.bones if b.name != 'root']   # Eltern vor Kindern
    def reset(s):
        for pb in s.rig.pose.bones: pb.matrix_basis = mathutils.Matrix.Identity(4)
        bpy.context.view_layer.update()
    @staticmethod
    def frame(d, z, head):
        y = nrm(d); z = orth(z, y); x = np.cross(y, z); M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = x, y, z, head; return M
    def ik(s, A, T, l1, l2, pole):
        """Zwei-Knochen-IK: Ellbogen/Knie-Punkt E zwischen A und Ziel T, zur Seite pole."""
        D = np.asarray(T, float) - A; d = np.linalg.norm(D); d = min(max(d, abs(l1 - l2) + 1e-4), (l1 + l2) * 0.9995); u = nrm(D)
        v = orth(pole, u); ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d); sa = math.sqrt(max(0.0, 1 - ca * ca))
        E = A + l1 * (ca * u + sa * v); T2 = A + u * d; return E, T2, v
    GR = 0.05   # Handgelenk → Griffpunkt (Mitte der Faust) entlang der Hand
    def pose(s, P):
        M = s.solve(P); s.apply(M); return M
    def apply(s, M):
        for b in s.order:
            s.rig.pose.bones[b].matrix = mathutils.Matrix(M[b].tolist()); bpy.context.view_layer.update()
    def solve(s, P):
        """Rein rechnerisch (ohne Blender): P: {'pelvis': (kopf, richtung, z), 'spine': (richtung, z), 'chest': …, 'neck': …, 'head': …,
              'armL': {'hand': ziel, 'pole': richtung, 'hz': handrücken, 'clav': (richtung,z)?}, 'legL': {'ankle': ziel, 'pole': richtung, 'foot': (richtung, z)}}"""
        M = {}
        ph, pd, pz = P['pelvis']; M['pelvis'] = s.frame(pd, pz, np.asarray(ph, float))
        prev = 'pelvis'
        for b in ('spine', 'chest', 'neck', 'head'):
            d, z = P.get(b, (M[prev][:3, 1], M[prev][:3, 2])); head = M[prev][:3, 3] + M[prev][:3, 1] * s.L[prev]
            M[b] = s.frame(d, z, head); prev = b
        def child_head(parent, b):   # nicht verbundener Kind-Knochen: Kopf relativ zum Eltern-Knochen wie in Ruhe
            rel = np.linalg.inv(s.rest[parent]) @ s.rest[b]; return (M[parent] @ rel)[:3, 3]
        for S in 'LR':
            a = P.get('arm' + S, {})
            ch = child_head('chest', 'clav' + S)
            if 'clav' in a: cd, cz = a['clav']
            else:
                rel = np.linalg.inv(s.rest['chest']) @ s.rest['clav' + S]; R = M['chest'] @ rel; cd, cz = R[:3, 1], R[:3, 2]
            M['clav' + S] = s.frame(cd, cz, ch); sh = ch + nrm(cd) * s.L['clav' + S]
            if 'grip' in a:   # Griffpunkt + Handrichtung → Handgelenk-Ziel
                a = dict(a); a['hand'] = np.asarray(a['grip'], float) - nrm(a['hdir']) * s.GR
            if 'hand' in a:
                E, T, v = s.ik(sh, a['hand'], s.L['uarm' + S], s.L['farm' + S], a.get('pole', (0, 1, -0.3)))
                d1, d2 = nrm(E - sh), nrm(T - E)
            else:
                d1 = nrm(a.get('uarm', (0, 0, -1))); E = sh + d1 * s.L['uarm' + S]; d2 = nrm(a.get('farm', d1)); T = E + d2 * s.L['farm' + S]
                v = a.get('pole', (0, 1, 0))
            # Ellbogen-Außenseite: bei gestrecktem Arm Pol direkt nehmen
            hd = nrm(a.get('hdir', d2)); hz = np.asarray(a.get('hz', v), float)
            # Unterarm-Drehung: Hälfte der Handdrehung (a['roll'], Standard 0,4) liegt schon im Unterarm, sonst verdrillt das Netz am Handgelenk
            fz = nrm(orth(v, d2) * (1 - a.get('roll', 0.4)) + orth(hz, d2) * a.get('roll', 0.4)) if 'hz' in a else v
            M['uarm' + S] = s.frame(d1, orth(v, d1), sh); M['farm' + S] = s.frame(d2, orth(fz, d2), E)
            M['hand' + S] = s.frame(hd, orth(hz, hd), T)
            if a.get('fist'):   # Faust: offene Hand kleiner (Länge 60 %, Breite/Dicke 80 %), die Finger zeichnet gear.fist
                M['hand' + S][:3, 0] *= 0.8; M['hand' + S][:3, 1] *= 0.6; M['hand' + S][:3, 2] *= 0.8
            g = P.get('leg' + S, {})
            hh = child_head('pelvis', 'thigh' + S)
            if 'ankle' in g:
                K, A2, v = s.ik(hh, g['ankle'], s.L['thigh' + S], s.L['shin' + S], g.get('pole', (0, -1, 0)))
                d1, d2 = nrm(K - hh), nrm(A2 - K)
            else:
                d1 = nrm(g.get('thigh', (0, 0, -1))); K = hh + d1 * s.L['thigh' + S]; d2 = nrm(g.get('shin', d1)); A2 = K + d2 * s.L['shin' + S]
                v = g.get('pole', (0, -1, 0))
            M['thigh' + S] = s.frame(d1, orth(v, d1), hh); M['shin' + S] = s.frame(d2, orth(v, d2), K)
            fd, fz = g.get('foot', ((0, -1, -0.35), (0, 0, 1)))
            M['foot' + S] = s.frame(fd, fz, A2); ball = A2 + nrm(fd) * s.L['foot' + S]
            td, tz = g.get('toe', ((0, -1, 0), (0, 0, 1))); M['toe' + S] = s.frame(td, tz, ball)
        return M
    def world(s, M, b, at='tail'):
        return M[b][:3, 3] + (M[b][:3, 1] * s.L[b] if at == 'tail' else 0)
