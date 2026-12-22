import os
# Satzwerk-Figuren 5: Geräte als Python-Modul (Blender `bpy`).
# Regeln (CLAUDE.md 4.9.4): Maße sind KONSTANTEN und ändern sich nie von Bild zu Bild – nur bewegte Teile gleiten/drehen
# auf ihrer festen Bahn (Seile/Gurte dürfen sich dehnen). Jedes Teil wird zugleich als Hüllkörper (`prims`) für `check3d.py` gemerkt.
# Welt: Person schaut nach −Y, +X = links der Person, +Z oben, Boden z = 0.
# Aufruf: g = Gear(); g.barbell(...); … ; g.clear() vor dem nächsten Bild.
import bpy, math, mathutils
import numpy as np

# ---------------------------------------------------------------- Maße (Meter) – nie je Bild ändern
BAR_L, BAR_R, BAR_GRIP = 2.20, 0.014, 0.66          # Olympia-Stange: Schaft bis ±0,66, dann Hülse
SLEEVE_R, SLEEVE_END = 0.025, 1.00
BB_LEVELS = {1: (0.225,) * 2, 2: (0.225,) * 3, 3: (0.225,) * 4, 4: (0.225,) * 5}   # Scheiben je Seite nach Fortschritt (Umgebungsvariable BBLVL), Radien von innen nach außen
PLATE_R, PLATE_T, PLATE_X0 = 0.225, 0.036, 0.71     # Scheiben (zwei je Seite)
BENCH_L, BENCH_W, BENCH_TOP, PAD_T = 1.30, 0.30, 0.45, 0.07
RACK_X, RACK_H, CUP_X = 0.60, 1.20, 0.555            # Ständer außen, Auflage reicht bis ±0,58 nach innen
DB_HANDLE_R, DB_HANDLE_L = 0.0175, 0.14
DB_LEVELS = {1: (0.076, 0.084), 2: (0.088, 0.099), 3: (0.100, 0.115), 4: (0.112, 0.131)}   # Hantelgröße nach Fortschritt (Umgebungsvariable DBLVL)
DB = {'R': 0.088, 'L': 0.099}
import json
_STD = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'std.json')))   # Kraftwert je Übung aus exercises.js (`std`)
def set_db(eid):
    """Hantelgröße = Stufe × Übungsfaktor (Nutzerwunsch 22.12.): schwere Übungen größere Hanteln, Curls/Seitheben kleinere. Kubikwurzel, weil Gewicht mit dem Volumen wächst."""
    f = min(1.25, max(0.88, (_STD.get(eid, 0.2) / 0.2) ** (1 / 3))); r, l = DB_LEVELS[int(os.environ.get('DBLVL', 2))]; DB['R'] = r * f; DB['L'] = l * f
RING_R, RING_TUBE, RING_STRAP_W = 0.1175, 0.014, 0.038   # Innenradius 23,5 cm, Rohr 28 mm
CABLE_R = 0.004
STACK_W, STACK_D, STACK_H = 0.30, 0.16, 1.50

# ---- Beinpresse einbeinig sitzend (gym80-artige Plattenmaschine): alles absolute, feste Maße
LP_A = math.radians(40)
LP_R = np.array([0, -math.cos(LP_A), math.sin(LP_A)])         # Schiene: nach vorn-oben (Wegrichtung der Plattform)
LP_P = np.array([0, math.sin(LP_A), math.cos(LP_A)])          # „hoch auf der Platte“ (⟂ Schiene)
LP_TORSO = math.radians(-50)                                  # Rückenlehne: 50° nach hinten geneigt (Lean-Winkel < 0)
LP_D = np.array([0, math.sin(math.radians(50)), math.cos(math.radians(50))])     # Richtung Becken → Kopf
LP_BELLY = np.array([0, -math.cos(math.radians(50)), math.sin(math.radians(50))])  # Bauchseite (zeigt nach oben-vorn)
LP_H0 = np.array([0.0, 0.62, 0.55])                           # Beckenpunkt (nominal; die Figur wird an die Polster angepasst)
LP_B0 = LP_H0 - LP_BELLY * 0.09                               # Punkt auf der Rückenpolster-Oberfläche
LP_SEATN = np.array([0, math.sin(math.radians(10)), math.cos(math.radians(10))])  # Sitzfläche 10° nach vorn-oben
LP_S0 = LP_H0 + np.array([0, 0.0, -0.105])                    # Punkt auf der Sitzfläche
LP_ANK0 = LP_H0 + np.array([0, -0.36, 0.34])                  # Knöchel bei Plattform s = 0 (tief)
LP_XW = -0.088                                                # Arbeitsbein rechts: x der Platte
LP_PLATE = (0.34, 0.32, 0.04)                                 # Breite, Höhe (entlang P), Dicke (entlang R)
LP_RAIL_X = (0.67, -0.49)                                    # Schiene auf der abgewandten Seite (+X), damit das Arbeitsbein frei zu sehen ist
LP_FOOTREST_X = 0.29                                          # Ruhefuß links auf fester Raste

# ---- Hohes Rudern (gym80 4340 Pure Kraft High Row Dual, nach Fotos des Nutzers): Mittelsäule hinter dem Rücken, EIN langer Rundbalken
#      dreht um den Punkt oben auf der Säule, Griffe hängen vorn unter dem Balken, hinteres Balkenende per Gurt am Hebel mit EINER Scheibe
HR_PIV = np.array([0.0, 0.32, 1.66])                          # Drehpunkt oben auf der Mittelsäule
HR_R = 0.62                                                   # Drehpunkt → Griffe (entlang des Balkens), starr
HR_L1, HR_L0 = 0.76, 0.46                                     # Balken vorn / hinten vom Drehpunkt
HR_HOOK = 0.30                                               # Griff hängt so tief unter dem Balken
HR_H0 = np.array([0.0, 0.13, 0.58])                           # Beckenpunkt nominal (Figur wird ans Polster angepasst)
HR_LEAN = math.radians(4)
HR_SEAT_TOP = 0.47
HR_GRIPX = 0.16
HR_LP = np.array([0.0, 0.95, 0.62])                           # Drehpunkt des Hebels (unten hinten)
HR_LE = np.array([0.0, 0.50, 0.88])                           # Hebelende mit Scheibe
HR_PAD_Y = -0.04                                              # Polsterfläche (senkrecht) vor der Brust
HR_PAD_N = np.array([0.0, 1.0, 0.0])
HR_PADC = np.array([0.0, HR_PAD_Y, 0.98])

# ---- Hackenschmidt-Kniebeuge (Plattenmaschine): Schlitten gleitet auf zwei Schienen ≈ 60°, Fußplatte fest (35° nach vorn ansteigend)
HK_A = math.radians(30)                                      # Neigung von der Senkrechten (Schiene 60° zum Boden)
HK_D = np.array([0, math.sin(HK_A), math.cos(HK_A)])          # Schienen-/Rückenrichtung (nach hinten-oben)
HK_BL = np.array([0, -math.cos(HK_A), math.sin(HK_A)])        # Polsternormale (zeigt zur Person: vorn-oben)
HK_ALPHA = math.radians(35)
HK_T = np.array([0, -math.cos(HK_ALPHA), math.sin(HK_ALPHA)])  # Fußplatte: Richtung zu den Zehen
HK_N = np.array([0, math.sin(HK_ALPHA), math.cos(HK_ALPHA)])   # Fußplatte: Normale
HK_ANK = np.array([0.0, -0.30, 0.45])                         # Knöchelmitte (x = ±HK_ANKX)
HK_ANKX = 0.18
HK_L0 = HK_ANK + np.array([0, 0.447, 0.107])                    # Becken-Bezugspunkt (Schlitten u = 0)
HK_RAILX = 0.34
HK_GRIP = (0.66, 0.26, 0.24)                                   # Griffpunkt neben dem Kopf, relativ zum Becken: entlang D, entlang Polsternormale, x


def nrm(v): v = np.asarray(v, float); return v / (np.linalg.norm(v) + 1e-12)
def hk_gax(sd):
    """Griffachse (Faust): nach vorn zum Gesicht, leicht nach innen."""
    return nrm(HK_BL * 0.75 + np.array([-sd * 0.35, 0, 0]) + HK_D * 0.2)
def basis(ax_y, hint=(0, 0, 1)):
    """Rotationsmatrix (Spalten x,y,z) mit y = ax_y."""
    y = nrm(ax_y); h = np.asarray(hint, float)
    if abs(np.dot(h, y)) > 0.95: h = np.array([1.0, 0, 0])
    x = nrm(np.cross(y, h)); z = np.cross(x, y); return np.stack([x, y, z], 1)

class Gear:
    def __init__(s, real=True):
        s.real = real; s.objs = []; s.prims = []; s.grips = {}; s._m = {}; s._mats()
    # ---- Materialien (Farben wie legacy/pose5.py: dunkelblaues Metall, blaue Akzente)
    def _mats(s):
        def mk(name, col, met, rough, emis=None, es=1.0, coat=0.0, edge=0.0):
            m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
            b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = met; b.inputs['Roughness'].default_value = rough
            if emis:
                b.inputs['Emission Color'].default_value = (*emis, 1); b.inputs['Emission Strength'].default_value = es
            if coat and 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value = coat
            if edge and not m.get('edge'):       # Glanzkanten wie in den App-Bildern: Bevel-Normale gegen echte Normale = Maske an den Kanten
                nt = m.node_tree; bv = nt.nodes.new('ShaderNodeBevel'); bv.samples = 6; bv.inputs['Radius'].default_value = 0.012
                ge = nt.nodes.new('ShaderNodeNewGeometry'); dt = nt.nodes.new('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'
                nt.links.new(bv.outputs[0], dt.inputs[0]); nt.links.new(ge.outputs['True Normal'], dt.inputs[1])
                mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = 0.995; mr.inputs[2].default_value = 0.80; mr.inputs[3].default_value = 0.0; mr.inputs[4].default_value = edge
                nt.links.new(dt.outputs['Value'], mr.inputs[0]); nt.links.new(mr.outputs[0], b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = (0.30, 0.42, 0.62, 1); m['edge'] = 1
            return m
        s.M = {'frame': mk('g_frame', (0.075, 0.083, 0.108), 0.55, 0.24, coat=0.7, edge=0.35), 'pad': mk('g_pad', (0.045, 0.049, 0.063), 0.0, 0.32, coat=0.6, edge=0.18),
               'acc': mk('g_acc', (0.02, 0.12, 0.7), 0.2, 0.35, (0.03, 0.18, 0.8), 0.18), 'steel': mk('g_steel', (0.12, 0.13, 0.16), 0.8, 0.24, coat=0.4, edge=0.3),
               'chrome': mk('g_chrome', (0.55, 0.62, 0.74), 0.35, 0.32), 'rubber': mk('g_rubber', (0.035, 0.042, 0.065), 0.1, 0.55),
               'plate': mk('g_plate', (0.045, 0.052, 0.072), 0.25, 0.34, coat=0.45, edge=0.22), 'skin': (bpy.data.materials.get('skin') or mk('skin', (0.028, 0.044, 0.096), 0.2, 0.5)), 'cable': mk('g_cable', (0.5, 0.55, 0.65), 0.6, 0.3)}
        w = mk('g_wall', (0.035, 0.042, 0.065), 0.0, 1.0); w.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.0; s.M['wall'] = w      # matt: flacher Blick spiegelt sonst die Lampen
        s._shared = {}
    def _mesh(s, kind, v=24, extra=0.0):
        if not s.real: return None
        key = (kind, v, extra)
        if key in s._shared: return s._shared[key]
        if kind == 'cyl':
            bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=1, depth=1)
        elif kind == 'cube':
            bpy.ops.mesh.primitive_cube_add(size=1)
        elif kind == 'tor':
            bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=extra, major_segments=48, minor_segments=14)
        o = bpy.context.active_object; me = o.data; bpy.data.objects.remove(o, do_unlink=True)
        for p in me.polygons: p.use_smooth = (kind != 'cube') and v > 8
        s._shared[key] = me; return me
    def _obj(s, name, me, M, mat, bevel=0.0):
        """Objekt mit eigener Materialzuweisung am Objekt (Netze werden geteilt)."""
        if not s.real: return None
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.matrix_world = M
        if len(me.materials) == 0: me.materials.append(s.M['frame'])
        o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = s.M[mat]
        s.objs.append(o); return o
    # ---- Grundkörper (Welt-Koordinaten)
    def cyl(s, a, b, r, mat='frame', tag='solid', v=24, rec=True):
        a = np.asarray(a, float); b = np.asarray(b, float); d = b - a; L = np.linalg.norm(d)
        if L < 1e-5: return None
        if mat == 'acc' and L < 0.012 and r > 0.02: mat = 'chrome'     # flache Kappen: silbern wie in der App, Blau nur an Gelenken und Füßen
        # Zylinder-Netz liegt entlang Z → Rotation so, dass Z auf d zeigt
        q = mathutils.Vector(d.tolist()).to_track_quat('Z', 'Y')
        M = mathutils.Matrix.Translation(((a + b) / 2).tolist()) @ q.to_matrix().to_4x4() @ mathutils.Matrix.Diagonal((r, r, L, 1.0))
        o = s._obj('cyl', s._mesh('cyl', v), M, mat)
        if rec: s.prims.append(('cyl', a, b, r, tag))
        return o
    def box(s, c, size, R=None, mat='frame', tag='solid', bevel=0.004, rec=True):
        """Quader: Mitte c, Größe (x,y,z) in den lokalen Achsen R (Spalten)."""
        c = np.asarray(c, float); R = np.eye(3) if R is None else np.asarray(R, float); sz = np.asarray(size, float)
        if mat == 'acc' and tag == 'none' and c[2] < 0.06 and sz[2] > 0.03: sz = sz * np.array([1.0, 1.0, 0.0]) + np.array([0.0, 0.0, 0.018]); c = np.array([c[0], c[1], 0.007])   # Füße: schmaler blauer Streifen wie in der App
        M = mathutils.Matrix.Translation(c.tolist()) @ mathutils.Matrix(R.tolist()).to_4x4() @ mathutils.Matrix.Diagonal((*sz, 1.0))
        o = s._obj('box', s._mesh('cube'), M, mat, bevel=0.0)
        if bevel and s.real: bm = o.modifiers.new('bv', 'BEVEL'); bm.width = min(0.4, max(bevel, 0.016 if mat == 'frame' and sz.min() > 0.045 else bevel) / float(np.max(sz))); bm.segments = 3; bm.limit_method = 'ANGLE'
        if rec: s.prims.append(('box', c, R, sz / 2, tag))
        return o
    def tor(s, c, R, r, normal, mat='chrome', tag='solid', rec=True):
        """Ring (Torus): Mitte, Außenradius der Mittellinie R, Rohrradius r, Ebene mit Normale `normal`."""
        n = nrm(normal); q = mathutils.Vector(n.tolist()).to_track_quat('Z', 'Y')
        M = mathutils.Matrix.Translation(np.asarray(c, float).tolist()) @ q.to_matrix().to_4x4() @ mathutils.Matrix.Diagonal((R, R, R, 1.0))
        o = s._obj('tor', s._mesh('tor', extra=round(r / R, 4)), M, mat)
        if rec: s.prims.append(('tor', np.asarray(c, float), n, R, r, tag))
        return o
    def fist(s, p, axis, r, hdir, hz):
        """Faust um einen Griff: Finger als Hülse um die Stange (Achse `axis`, Radius r), Fingerknöchel hinten, Daumen darüber.
        hdir = Richtung der Hand, hz = Handrücken (Handfläche = −hz)."""
        p = np.asarray(p, float); u = nrm(axis); h = nrm(hdir); hz = np.asarray(hz, float); n = nrm(-(hz - u * float(np.dot(hz, u))))
        R = r + 0.028
        s.cyl(p - u * 0.046, p + u * 0.046, R, 'skin', 'none', 20, rec=False)
        for k in range(4):
            q = p + u * (-0.033 + 0.022 * k) - n * (R - 0.004) + h * 0.012; s.cyl(q - h * 0.02, q + h * 0.02, 0.0125, 'skin', 'none', 10, rec=False)
        a = p + n * (R - 0.002) - h * 0.03 + u * 0.012; s.cyl(a, a + h * 0.055, 0.0125, 'skin', 'none', 10, rec=False)
    def clear(s):
        for o in s.objs:
            try: bpy.data.objects.remove(o, do_unlink=True)
            except Exception: pass
        s.objs.clear(); s.prims.clear(); s.grips.clear()
    # ---- Bauteile
    def barbell(s, c, tag='bar'):
        """Langhantel, Achse X, Mitte c. Konstante Maße."""
        c = np.asarray(c, float); ex = np.array([1.0, 0, 0])
        s.cyl(c - ex * BAR_GRIP, c + ex * BAR_GRIP, BAR_R, 'chrome', tag, 16)
        pl = BB_LEVELS[int(os.environ.get('BBLVL', 1))]; np_ = len(pl)
        for sd in (-1, 1):
            s.cyl(c + ex * sd * BAR_GRIP, c + ex * sd * SLEEVE_END, SLEEVE_R, 'chrome', 'bar', 20)
            for k in range(np_):
                x0 = PLATE_X0 + k * PLATE_T
                s.cyl(c + ex * sd * x0, c + ex * sd * (x0 + PLATE_T * 0.96), pl[k], 'plate', 'bar', 40)
            s.cyl(c + ex * sd * (PLATE_X0 + np_ * PLATE_T), c + ex * sd * (PLATE_X0 + np_ * PLATE_T + 0.004), 0.075, 'acc', 'none', 24, rec=False)  # blaue Nabe
            s.cyl(c + ex * sd * (PLATE_X0 + np_ * PLATE_T + 0.004), c + ex * sd * (SLEEVE_END - 0.045), 0.034, 'steel', 'bar', 20)
    def dumbbell(s, c, axis, tag='db'):
        """Kurzhantel: Mitte c, Griffachse `axis` (Einheitsvektor), Sechskantköpfe."""
        c = np.asarray(c, float); u = nrm(axis); s.cyl(c - u * DB_HANDLE_L / 2, c + u * DB_HANDLE_L / 2, DB_HANDLE_R, 'chrome', tag, 14)
        for sd in (-1, 1):
            a = c + u * sd * (DB_HANDLE_L / 2 + 0.004); b = c + u * sd * (DB_HANDLE_L / 2 + 0.004 + DB['L'])
            s.cyl(a, b, DB['R'], 'steel', 'db', 6)
            s.cyl(b, b + u * sd * 0.004, DB['R'] * 0.62, 'acc', 'none', 12, rec=False)
    def bench(s, y0, y1, tag='bench'):
        """Flachbank: Polster von y0 (Fußende) bis y1 (Kopfende) bei x = 0, Oberfläche z = BENCH_TOP."""
        L = y1 - y0; yc = (y0 + y1) / 2; top = BENCH_TOP
        s.box((0, yc, top - PAD_T / 2), (BENCH_W, L, PAD_T), None, 'pad', 'bench', 0.012)
        s.box((0, yc, top - PAD_T - 0.02), (0.12, L * 0.92, 0.04), None, 'frame', 'bench')
        for y in (y0 + 0.12, y1 - 0.12):
            s.box((0, y, (top - PAD_T - 0.04) / 2), (0.07, 0.07, top - PAD_T - 0.04), None, 'frame', 'bench')
            s.box((0, y, 0.015), (0.52, 0.08, 0.03), None, 'frame', 'bench')
            for sd in (-1, 1): s.box((sd * 0.23, y, 0.032), (0.05, 0.085, 0.006), None, 'acc', 'none', 0.0, rec=False)
    def rack(s, y, cup_z, cup_dy=0.0):
        """Bankdrück-Ständer hinter dem Kopfende bei y; Hakenauflagen (J-Cups) in Höhe cup_z für die Stange."""
        for sd in (-1, 1):
            x = sd * RACK_X
            s.box((x, y, RACK_H / 2), (0.07, 0.07, RACK_H), None, 'frame', 'rack')
            s.box((x, y, 0.02), (0.07, 0.62, 0.04), None, 'frame', 'rack')       # Standfuß längs
            s.box((x, y + 0.28, 0.014), (0.06, 0.06, 0.012), None, 'acc', 'none', 0.0, rec=False)
            s.box((x, y - 0.28, 0.014), (0.06, 0.06, 0.012), None, 'acc', 'none', 0.0, rec=False)
            # Auflage: Arm von der Säule nach innen bis ±CUP_X, Schale oben
            xa = sd * (RACK_X + CUP_X) / 2
            s.box((xa, y + cup_dy, cup_z - 0.03), (RACK_X - CUP_X, 0.05, 0.03), None, 'steel', 'rack')
            s.box((sd * CUP_X, y + cup_dy - 0.025, cup_z - 0.005), (0.04, 0.012, 0.05), None, 'steel', 'rack')
            s.box((sd * CUP_X, y + cup_dy + 0.025, cup_z - 0.005), (0.04, 0.012, 0.05), None, 'steel', 'rack')
        s.box((0, y, 0.02), (2 * RACK_X, 0.06, 0.04), None, 'frame', 'rack')  # Querstrebe am Boden (Blick auf Hände und Stange bleibt frei)
    def ring(s, top, strap_len, normal=(1, 0, 0), grip_ang=None):
        """Turnring an Gurt: `top` = Aufhängepunkt (Balken), Gurt hängt senkrecht, Ring unten (Ebene ⟂ normal)."""
        top = np.asarray(top, float); n = nrm(normal)
        c = top - np.array([0, 0, strap_len + RING_R])
        s.cyl(top, top - np.array([0, 0, strap_len]), RING_STRAP_W / 2, 'rubber', 'strap', 6, rec=False)
        s.box(top - np.array([0, 0, strap_len / 2]), (0.003 + RING_STRAP_W * 0.9, 0.006, strap_len), None, 'rubber', 'none', 0.0, rec=False)
        s.tor(c, RING_R + RING_TUBE, RING_TUBE, n, 'chrome', 'ring')
        return c
    def ceiling_beam(s, z, x0=-1.2, x1=1.2, y=0.0):
        s.box(((x0 + x1) / 2, y, z + 0.05), (x1 - x0, 0.12, 0.10), None, 'frame', 'none', 0.01, rec=False)
    def cable(s, a, b):
        s.cyl(a, b, CABLE_R, 'cable', 'none', 6, rec=False)
    def tower(s, y, x=0.0, h=2.2, face=-1, tag='tower', stack_side=+1, lift=None, up=6, n=15, room=0.74):
        """Kabelturm: zwei Säulen, Gewichtsblock dahinter (stack_side: +1 = hinten, +Y), Umlenkrollen oben/unten.
        face: −1 = Turm steht vor der Person (−Y) und ist ihr zugewandt.
        lift (m) != None: Block mit n Platten (Teilung 0,085 m); die obersten `up` Platten sind gesteckt (Stift sichtbar) und heben sich um `lift`
        (= Weg des Griffs entlang des Seils, 1:1), die unteren bleiben liegen. Rückgabe: (y des Blocks, Oberkante der obersten Platte)."""
        for sd in (-1, 1):
            s.box((x + sd * 0.15, y, h / 2), (0.07, 0.09, h), None, 'frame', tag)
        s.box((x, y, h - 0.03), (0.37, 0.10, 0.06), None, 'frame', tag)
        s.box((x, y, 0.03), (0.50, 0.55, 0.06), None, 'frame', tag)
        for sd in (-1, 1): s.box((x + sd * 0.2, y + stack_side * 0.25, 0.013), (0.06, 0.06, 0.012), None, 'acc', 'none', 0.0, rec=False)
        ys = y + stack_side * (0.065 + STACK_D / 2); top_z = STACK_H
        if lift is None:
            for k in range(int((STACK_H - 0.1) / 0.052)):
                z = 0.2 + k * 0.052
                s.box((x, ys, z), (STACK_W, STACK_D, 0.046), None, 'steel' if k % 5 else 'frame', tag, 0.003)
            zr = STACK_H + 0.1
        else:
            P_ = 0.066; room_ = min(room, h - 0.17 - (n - 1) * P_ - 0.16); lift = lift * room_ / room; room = room_   # flache Platten, Turm nur so hoch wie nötig (Figur bleibt groß im Bild)
            for k in range(n):
                dz = lift if k >= n - up else 0.0; z = 0.17 + k * P_ + dz
                s.box((x, ys, z), (STACK_W - 0.04, STACK_D - 0.03, 0.054), None, 'steel' if k % 5 else 'frame', tag, 0.004)
                if k == n - up:                                     # Wahlstift steckt in der ersten gehobenen Platte, ragt zum Betrachter (+X)
                    s.cyl((x - 0.05, ys, z), (x + STACK_W / 2 + 0.09, ys, z), 0.011, 'acc', 'none', 12, rec=False)
                    s.cyl((x + STACK_W / 2 + 0.09, ys, z), (x + STACK_W / 2 + 0.09, ys, z - 0.025), 0.013, 'acc', 'none', 12, rec=False)
            top_z = 0.17 + (n - 1) * P_ + lift + 0.035; zr = 0.17 + (n - 1) * P_ + room + 0.06
            s.cyl((x, ys, top_z), (x, ys, top_z + 0.03), 0.02, 'steel', 'none', 12, rec=False)           # Seilaufnahme auf der obersten Platte
        s.cyl((x - 0.03, ys, 0.2), (x - 0.03, ys, zr), 0.007, 'chrome', 'none', 8, rec=False)   # Führungsstange
        s.cyl((x + 0.03, ys, 0.2), (x + 0.03, ys, zr), 0.007, 'chrome', 'none', 8, rec=False)
        s.box((x, ys, zr + 0.04), (STACK_W + 0.04, STACK_D + 0.02, 0.05), None, 'frame', 'none', 0.003, rec=False)
        return ys, top_z
    def pulley(s, c, face_y, r=0.05, axis=(1, 0, 0)):
        c = np.asarray(c, float); u = nrm(axis)
        s.cyl(c - u * 0.025, c + u * 0.025, r, 'steel', 'pulley', 24); s.cyl(c - u * 0.032, c + u * 0.032, 0.012, 'acc', 'none', 10, rec=False)
    def grip_handle(s, c, axis=(1, 0, 0), L=0.14, r=0.0175):
        c = np.asarray(c, float); u = nrm(axis); s.cyl(c - u * L / 2, c + u * L / 2, r, 'rubber', 'grip', 12)
        s.cyl(c - u * (L / 2 + 0.004), c - u * L / 2, r * 1.35, 'steel', 'grip', 12); s.cyl(c + u * L / 2, c + u * (L / 2 + 0.004), r * 1.35, 'steel', 'grip', 12)
    def straight_bar(s, c, axis=(1, 0, 0), L=0.50, r=0.0145):
        """Stange am Kabel (Trizepsdrücken): Mitte c, Achse X."""
        c = np.asarray(c, float); u = nrm(axis); s.cyl(c - u * L / 2, c + u * L / 2, r, 'chrome', 'grip', 14)
        for sd in (-1, 1): s.cyl(c + u * sd * (L / 2 - 0.13), c + u * sd * (L / 2 - 0.01), r * 1.5, 'rubber', 'grip', 14)
        s.box(c + np.array([0, 0, 0.03]), (0.05, 0.03, 0.045), None, 'steel', 'none', 0.0, rec=False)  # Karabinerkopf
    def floor(s, y0, y1, x=0.9):
        pass

    # ---------------------------------------------------------------- Beinpresse
    def legpress(s, ank):
        """Beinpresse: feste Rahmen/Polster, Plattform + Schlitten gleiten auf den Schienen. `ank` = Knöchelpunkt des Arbeitsbeins."""
        R, P = LP_R, LP_P; X = np.array([1.0, 0, 0]); Rm = np.stack([X, P, R], 1)     # lokale Achsen: x, y = P, z = R
        # Sohlenebene = ank + R·0.065, Platte dahinter
        c_p = ank + R * (0.065 + 0.02) + P * 0.05; c_p = c_p.copy(); c_p[0] = LP_XW
        s.box(c_p, (LP_PLATE[0], LP_PLATE[1], LP_PLATE[2]), Rm, 'steel', 'plate', 0.006)
        s.box(c_p - R * 0.021 + P * 0, (LP_PLATE[0] + 0.01, 0.012, 0.006), Rm, 'acc', 'none', 0.0, rec=False)
        # Schlitten: Querbalken hinter der Platte, Schienenläufer, Scheibenhörner
        bc = c_p + R * 0.20; bc = bc.copy(); bc[0] = (LP_RAIL_X[0] - 0.12) / 2     # einseitige Bauform: Schiene nur auf der abgewandten Seite (+X)
        wb = 0.12 + LP_RAIL_X[0] + 0.10
        s.box(bc, (wb, 0.09, 0.09), Rm, 'frame', 'sled', 0.008)
        s.box((c_p + bc) / 2 * np.array([0, 1, 1]) + np.array([LP_XW, 0, 0]), (0.09, 0.09, 0.19), Rm, 'frame', 'sled', 0.006)
        for x in LP_RAIL_X[:1]:
            q = bc.copy(); q[0] = x; s.box(q, (0.10, 0.12, 0.16), Rm, 'frame', 'sled', 0.008)
        for sd, x in ((1, LP_RAIL_X[0]),):
            q = bc.copy(); q[0] = x
            s.cyl(q, q + X * sd * 0.42, 0.022, 'chrome', 'sled', 16)
            for k in range(3): s.cyl(q + X * sd * (0.07 + 0.045 * k), q + X * sd * (0.07 + 0.045 * k + 0.04), 0.225, 'plate', 'sled', 40)
            s.cyl(q + X * sd * 0.205, q + X * sd * 0.209, 0.2, 'acc', 'none', 40, rec=False)
        # feste Schienen + Böcke + Kufen
        r0 = LP_ANK0 + R * (0.065 + 0.02 + 0.20) + P * 0.05 + R * -0.18; r1 = r0 + R * 0.80
        for x in LP_RAIL_X[:1]:
            a = r0.copy(); a[0] = x; b = r1.copy(); b[0] = x
            s.box((a + b) / 2, (0.07, 0.07, np.linalg.norm(b - a)), Rm, 'steel', 'rail', 0.006)
            for q in (a + R * 0.12, b - R * 0.12):
                q = q.copy(); s.box(np.array([x, q[1], q[2] / 2]), (0.07, 0.07, q[2]), None, 'frame', 'rail', 0.006)
        for x in LP_RAIL_X + (0.0,):
            if x == 0.0: continue
        sk = [(-0.4, LP_RAIL_X[0])]
        for _, x in sk:
            s.box((x, 0.10, 0.03), (0.08, 2.00, 0.06), None, 'frame', 'base', 0.008)
            s.box((x, 1.02, 0.014), (0.07, 0.06, 0.012), None, 'acc', 'none', 0.0, rec=False); s.box((x, -0.82, 0.014), (0.07, 0.06, 0.012), None, 'acc', 'none', 0.0, rec=False)
        s.box((LP_RAIL_X[0] / 2, 0.98, 0.03), (LP_RAIL_X[0], 0.08, 0.06), None, 'frame', 'base', 0.008)
        s.box((LP_RAIL_X[0] / 2, -0.78, 0.03), (LP_RAIL_X[0], 0.08, 0.06), None, 'frame', 'base', 0.008)
        # Rückenpolster + Sitz mit Gestell
        Bm = np.stack([X, LP_D, LP_BELLY], 1)
        s.box(LP_B0 + LP_D * 0.40 - LP_BELLY * 0.045, (0.36, 0.95, 0.09), Bm, 'pad', 'pad', 0.02)
        s.box(LP_B0 + LP_D * 0.40 - LP_BELLY * 0.105, (0.10, 0.90, 0.03), Bm, 'frame', 'seatframe', 0.004)
        Sm = np.stack([X, np.cross(LP_SEATN, X) * -1, LP_SEATN], 1)
        s.box(LP_S0 + np.array([0, -0.12, 0]) - LP_SEATN * 0.045, (0.40, 0.44, 0.09), Sm, 'pad', 'seat', 0.02)
        s.box(np.array([0, 0.40, 0.17]), (0.10, 0.10, 0.34), None, 'frame', 'seatframe', 0.006)
        s.box(np.array([0, 0.20, 0.055]), (0.10, 0.95, 0.07), None, 'frame', 'base', 0.006)
        s.box(np.array([0, LP_S0[1] - 0.12, 0.30]), (0.10, 0.08, 0.40), None, 'frame', 'seatframe', 0.006)
        # feste Fußraste links (gleiche Neigung wie die Platte, bei s = 0)
        fc = LP_ANK0 + R * (0.065 + 0.02) + P * 0.05; fc = fc.copy(); fc[0] = LP_FOOTREST_X
        s.box(fc, (0.30, LP_PLATE[1], 0.04), Rm, 'steel', 'footrest', 0.006)
        s.box(fc - R * 0.021, (0.31, 0.012, 0.006), Rm, 'acc', 'none', 0.0, rec=False) if False else None
        s.box(np.array([LP_FOOTREST_X, fc[1] + 0.05, fc[2] / 2 - 0.02]), (0.06, 0.06, fc[2] - 0.04), None, 'frame', 'footrest', 0.004)      # Stütze der Raste zum Boden
        # Handgriffe am Sitz
        for sd in (-1, 1):
            hb = LP_S0 + np.array([sd * 0.26, -0.05, 0.06]); s.cyl(hb, hb + np.array([0, -0.20, 0.06]), 0.014, 'chrome', 'none', 10, rec=False)

    # ---------------------------------------------------------------- Hackenschmidt-Kniebeuge
    def hack(s, u):
        """Rahmen, Schienen, Fußplatte fest; Schlitten (Rückenpolster, Schulterpolster, Griffe, Hörner mit Scheiben) gleitet um u (m) entlang der Schiene."""
        D, BL, T, N = HK_D, HK_BL, HK_T, HK_N; X = np.array([1.0, 0, 0]); L0 = HK_L0
        Rm = np.stack([X, D, BL], 1); Rp = np.stack([X, T, N], 1)
        S0 = L0 + D * u - BL * 0.09                                 # Polsteroberfläche in Beckenhöhe
        # ---- Schlitten
        s.box(S0 + D * 0.325 - BL * 0.045, (0.40, 0.95, 0.09), Rm, 'pad', 'pad', 0.02)
        s.box(S0 + D * 0.30 - BL * 0.105, (0.34, 1.00, 0.03), Rm, 'frame', 'seatframe', 0.004)
        for sd in (-1, 1):
            s.box(S0 + D * 0.30 - BL * 0.105 + X * sd * 0.26, (0.05, 1.00, 0.03), Rm, 'frame', 'seatframe', 0.004)
            s.box(S0 + D * 0.30 - BL * 0.105 + X * sd * 0.287, (0.004, 0.90, 0.012), Rm, 'acc', 'none', 0.0, rec=False)
            s.box(S0 + D * 0.66 + BL * 0.145 + X * sd * 0.17, (0.11, 0.09, 0.20), Rm, 'pad', 'pad', 0.02)            # Schulterpolster
            s.box(S0 + D * 0.69 + BL * 0.01 + X * sd * 0.17, (0.07, 0.07, 0.04), Rm, 'frame', 'seatframe', 0.004)    # Halter zum Rückenpolster
        for dd in (0.05, 0.62):
            s.box(S0 + D * dd - BL * 0.13, (2 * HK_RAILX + 0.08, 0.06, 0.05), Rm, 'frame', 'sled', 0.006)           # Querträger
            for sd in (-1, 1):
                s.box(S0 + D * dd - BL * 0.19 + X * sd * HK_RAILX, (0.08, 0.22, 0.08), Rm, 'steel', 'sled', 0.008)   # Läufer um die Schiene
        # Griffe: Stangen neben dem Kopf (leicht nach vorn-innen geneigt), Streben zum Rahmen am oberen Schlittenende
        for sd in (-1, 1):
            gp = L0 + D * (u + HK_GRIP[0]) + BL * HK_GRIP[1] + X * sd * HK_GRIP[2]; ax = hk_gax(sd)
            s.cyl(gp - ax * 0.075, gp + ax * 0.075, 0.0175, 'chrome', 'none', 14, rec=False)
            q = gp - ax * 0.075; q2 = S0 + D * 0.80 - BL * 0.105 + X * sd * 0.26; s.cyl(q, q2, 0.013, 'steel', 'none', 10, rec=False)
        # Hörner mit Scheiben (am Schlitten, seitlich hinten unten)
        hc = S0 - D * 0.10 - BL * 0.19
        for sd in (-1, 1):
            s.cyl(hc + X * sd * 0.30, hc + X * sd * 0.64, 0.022, 'chrome', 'plate', 16)
            for k in range(3):
                xa = 0.43 + 0.042 * k; s.cyl(hc + X * sd * xa, hc + X * sd * (xa + 0.036), PLATE_R, 'plate', 'plate', 40)
            s.cyl(hc + X * sd * (0.43 + 0.042 * 2 + 0.036), hc + X * sd * (0.43 + 0.042 * 2 + 0.040), 0.06, 'acc', 'none', 40, rec=False)
            s.tor(hc + X * sd * (0.43 + 0.042 * 2 + 0.037), 0.19, 0.007, X, 'acc', 'none', rec=False)
            s.cyl(hc + X * sd * 0.62, hc + X * sd * 0.645, 0.032, 'chrome', 'none', 16, rec=False)
        # ---- fest: Schienen, Streben, Boden
        for sd in (-1, 1):
            x = sd * HK_RAILX; R0 = L0 - BL * 0.28; a = R0 + D * -0.38; b = R0 + D * 1.24
            s.box((a + b) / 2 + X * x, (0.045, 1.62, 0.045), Rm, 'steel', 'rail', 0.004)
            top = R0 + D * 1.05; foot = np.array([0, top[1] + 0.38, 0.03]); dv = foot - top; ln = np.linalg.norm(dv)
            s.box(top + dv / 2 + X * x, (0.05, ln, 0.05), basis(dv, (1, 0, 0)), 'frame', 'rail', 0.004)
            fr_y = HK_ANK[1] - 0.40; bk_y = foot[1] + 0.08
            s.box(np.array([x, (fr_y + bk_y) / 2, 0.03]), (0.06, bk_y - fr_y, 0.05), None, 'frame', 'base', 0.006)
            s.box(a + X * x - np.array([0, 0, 0.02]), (0.05, 0.05, 0.10), None, 'frame', 'rail', 0.004)
        s.box(np.array([0, fr_y, 0.03]), (2 * HK_RAILX + 0.12, 0.07, 0.05), None, 'frame', 'base', 0.006)
        s.box(np.array([0, bk_y, 0.03]), (2 * HK_RAILX + 0.12, 0.07, 0.05), None, 'frame', 'base', 0.006)
        for sd in (-1, 1):
            s.box(np.array([sd * (HK_RAILX + 0.04), fr_y, 0.015]), (0.06, 0.09, 0.012), None, 'acc', 'none', 0.0, rec=False)
            s.box(np.array([sd * (HK_RAILX + 0.04), bk_y, 0.015]), (0.06, 0.09, 0.012), None, 'acc', 'none', 0.0, rec=False)
        # Fußplatte (fest) mit Stützen
        c = HK_ANK + T * 0.10 - N * (0.069 + 0.025)
        s.box(c, (0.62, 0.62, 0.05), Rp, 'steel', 'footrest', 0.006)
        for sd in (-1, 1):
            for k in (-0.14, 0.32):
                q = HK_ANK + T * k - N * (0.069 + 0.04); zu = float(q[2]); s.box(np.array([sd * 0.27, q[1], (zu + 0.03) / 2]), (0.06, 0.06, zu - 0.03), None, 'frame', 'base', 0.004)
        
    # ---------------------------------------------------------------- Hohes Rudern
    def highrow(s, psi, hands):
        """Rahmen/Säule/Polster fest; Balken dreht um HR_PIV (psi in Y/Z-Ebene, −180° = waagerecht nach vorn); hands = [links, rechts] Griffpunkte."""
        X = np.array([1.0, 0, 0]); piv = HR_PIV
        d = np.array([0, math.cos(psi), math.sin(psi)]); nd = np.array([0, -math.sin(psi), math.cos(psi)])     # nd = „unter dem Balken“
        # Rahmen
        s.cyl(np.array([0, piv[1], 0.20]), piv - np.array([0, 0, 0.0]), 0.05, 'frame', 'column', 20)
        s.cyl(np.array([0, -0.45, 0.20]), np.array([0, 0.95, 0.20]), 0.045, 'frame', 'base', 20)
        s.cyl(np.array([0, 0.95, 0.20]), HR_LP, 0.04, 'frame', 'base', 16)
        s.cyl(np.array([0, -0.45, 0.20]), np.array([0, -0.45, 0.96]), 0.038, 'frame', 'front', 16)
        s.cyl(np.array([0, -0.45, 0.96]), np.array([0, -0.10, 0.96]), 0.032, 'frame', 'front', 16)
        for y in (0.95, -0.45):
            s.box(np.array([0, y, 0.025]), (0.78, 0.07, 0.05), None, 'frame', 'base', 0.006)
            for sd in (-1, 1): s.box(np.array([sd * 0.3, y, 0.052]), (0.07, 0.05, 0.006), None, 'acc', 'none', 0.0, rec=False)
        # Sitz + Polster
        s.box(np.array([0, 0.11, HR_SEAT_TOP - 0.04]), (0.30, 0.30, 0.08), None, 'pad', 'seat', 0.02)
        s.cyl(np.array([0, 0.11, 0.20]), np.array([0, 0.11, HR_SEAT_TOP - 0.08]), 0.03, 'chrome', 'seatframe', 12)
        s.box(HR_PADC + HR_PAD_N * -0.045, (0.22, 0.09, 0.32), None, 'pad', 'chestpad', 0.02)
        # Drehpunkt + Balken (starr, feste Länge)
        s.cyl(piv - X * 0.07, piv + X * 0.07, 0.065, 'chrome', 'column', 20)
        s.cyl(piv - d * HR_L0, piv + d * HR_L1, 0.05, 'steel', 'beam', 20)
        for e, sd in ((piv - d * HR_L0, -1), (piv + d * HR_L1, 1)): s.cyl(e, e + d * sd * 0.01, 0.052, 'acc', 'none', 20, rec=False)
        for sd in (-1, 1):
            h = hands[0] if sd > 0 else hands[1]; top = piv + d * HR_R + X * sd * HR_GRIPX
            s.cyl(top, h - nd * 0.0 + nd * 0.0, 0.011, 'chrome', 'beam', 10)                    # Haken unter dem Balken
            s.grip_handle(h, d, 0.12, 0.018)
        # Gurt gespannt vom hinteren Balkenende zum Hebel: der Hebel dreht um seinen Drehpunkt HR_LP, bis der Gurt wieder seine Ruhelänge hat
        # (Länge bleibt gleich), Scheibe + Gegengewicht bewegen sich mit.
        rear = piv - d * HR_L0
        def lever(phi):
            c, sn = math.cos(phi), math.sin(phi); v = HR_LE - HR_LP; return HR_LP + np.array([0, v[1] * c - v[2] * sn, v[1] * sn + v[2] * c])
        L0 = np.linalg.norm((piv + np.array([0, HR_L0, 0])) - (HR_LP + (HR_LE - HR_LP) * 0.62))      # Ruhelänge des Gurts (Balken waagerecht)
        def gap(phi): le = lever(phi); return np.linalg.norm(rear - (HR_LP + (le - HR_LP) * 0.62)) - L0
        cand = []
        for k in range(-180, 181):                                 # Nullstelle mit kleinstem |φ| (stetig ab φ = 0)
            a, b = k * 0.005, (k + 1) * 0.005; ga, gb = gap(a), gap(b)
            if ga == 0 or ga * gb < 0: cand.append(a - ga * (b - a) / (gb - ga) if gb != ga else a)
        phi = min(cand, key=abs) if cand else min((k * 0.005 for k in range(-180, 181)), key=lambda p: abs(gap(p)))   # kein Treffer: Gurt darf sich ein paar cm dehnen
        LE = lever(phi); q = HR_LP + (LE - HR_LP) * 0.62
        s.cyl(rear, q, 0.016, 'rubber', 'none', 8, rec=False)
        s.cyl(HR_LP, LE + (LE - HR_LP) * 0.18, 0.035, 'frame', 'lever', 16)
        s.cyl(LE - X * 0.03, LE + X * 0.16, 0.016, 'chrome', 'lever', 12)
        s.cyl(LE + X * 0.07, LE + X * 0.11, 0.225, 'plate', 'lever', 40); s.cyl(LE + X * 0.11, LE + X * 0.114, 0.07, 'acc', 'none', 24, rec=False)
