# Figuren-Werkstatt (3D-Übungsbilder `ex/<id>.webp`)

Erzeugt die animierten Übungsbilder aus dem Z-Anatomy-Modell (CC BY-SA 4.0) mit Blender (Python-Modul `bpy`).
Kein Teil davon läuft in der App – nur hier wird gerendert; die App bekommt fertige WebP-Bilder.

## Einrichten (einmal je Sitzung)
```bash
pip install bpy numpy pillow          # Blender als Python-Modul (getestet: 5.3)
WS=<werkstatt-ordner>                  # z. B. Scratchpad, NICHT im Repo (≈ 1 GB)
git clone --depth 1 --filter=blob:none --sparse https://github.com/LluisV/Z-Anatomy.git $WS/za
git -C $WS/za sparse-checkout set Resources/Models/FBX
mkdir -p $WS/r3d $WS/r3dw && cp tools/fig3d/legacy/groups.json $WS/r3dw/
```
`base.blend` entsteht beim ersten Lauf von selbst (Import der FBX-Dateien).

## Version 5 (im Aufbau): echtes Skelett
- `rig.py <cfg.json> <rigged.blend>` – baut das Skelett (Becken, Wirbelsäule 2-teilig, Hals, Kopf, Schlüsselbeine,
  Ober-/Unterarm, Hand, Ober-/Unterschenkel, Fuß, Zehen). Gelenkpunkte aus dem Z-Anatomy-Knochenmodell.
  Gewichte: Voxel-Hülle (nur äußere Insel) → Blenders automatische Gewichte → eigene Übertragung (nächster Punkt) auf alle Teile.
  Wichtig: Die FBX-Teile haben Eltern mit Maßstab −1 → vor dem Zusammenfügen in Welt-Koordinaten umrechnen; nur die größte Insel der
  Hülle behalten (innere Hohlräume lassen die Wärme-Gewichtung scheitern); Arme zum Gewichten um 40° abspreizen (`SPREAD`), Skelett
  danach exakt zurück (Prüfung am Ende). Dauer ≈ 8 min.
- `posekit.py` (Bibliothek): Haltung über Ziele und Richtungen statt Winkel – Becken-Punkt + Rumpfrichtungen, Arme/Beine per
  Zwei-Knochen-IK (Hand/Knöchel ans Ziel, Ellbogen/Knie zeigen zum Pol, Knochenlängen fest). `z` jedes Knochens = Außenseite des Gelenks
  (Arme: Ellbogenspitze hinten, Beine: Kniescheibe vorn, Rumpf: Bauch).
- `posetest2.py <rigged.blend> <ordner>` – Probe-Haltungen (Ruhe, Curl, Seitheben, Kniebeuge mit Füßen am Boden, Überkopf, Vorbeugen) vorn/seitlich.
  Stand 19.12.: alle sechs anatomisch plausibel. `posetest.py` = alte Winkel-Probe (nur zum Vergleich).
- Nächste Schritte: Schulterblatt-Rhythmus (Schlüsselbein hebt sich bei Arm über 60°), Unterarm-Drehung verteilt auf Unterarm/Hand,
  Gelenkgrenzen-Prüfung, Render mit den Materialien/Licht aus legacy/pose5.py, Geräte als feste Teile mit Bahn + Hände/Füße per IK daran,
  Bewegungsmuster (`patterns/`), `check3d.py`.
- Geplant: Gelenkgrenzen, IK (Hände am Griff, Füße am Boden), Geräte mit festen Maßen auf ihrer Bahn,
  Bewegungsmuster statt Einzelfälle, 3D-Prüfung je Bild (`check3d.py`).

## Version 4 (`legacy/`, aktuell in der App)
- `legacy/export2.js` → Posen aus `figures.js` als JSON, `legacy/pose5.py <cfg>` rendert (eigene Verformung ohne Skelett),
  `legacy/post49.py fav|bulk <quelle> <ziel> ids…` macht daraus `ex/<id>.webp` + `-s.webp`.
- Bekannte Schwächen: Rumpf starr (Hüfte bis Kopf ein Stück), Bewegungen nur in der Seitenebene, Geräte nicht an die Hände gebunden.
