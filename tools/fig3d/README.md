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

## Version 5 (im Aufbau, Stand 19.12.): echtes Skelett + Geräte + Muster + 3D-Prüfung
Ablauf (im Werkstatt-Ordner `FIGWS`, dort `za/`, `r3d/`, `r3dw/groups.json`; einmal `rig.py`, dann beliebig oft rendern):
```bash
export FIGWS=$WS; cd $WS; cp tools/fig3d/legacy/rp.json cfg.json
python3 tools/fig3d/rig.py cfg.json $WS/rigged.blend        # ≈ 8 min; beim allerersten Lauf entsteht base.blend, dann rig.py ein zweites Mal starten
python3 tools/fig3d/render5.py rigged.blend out5 <ids…> --n=11 --samples=20 --res=420   # PNG + 3D-Prüfung (check.json); --check-only prüft nur
python3 tools/fig3d/post5.py out5/png out5 <ids…>           # → out5/<id>.webp (300 px, hin+zurück, Halt 700 ms, 85 ms) + <id>-s.webp (176 px)
python3 tools/fig3d/compare.py out5/png vergleich.png <repo> <ids…>   # Zeile je Übung: alt | neu Anfang/Mitte/Ende
```
- `rig.py` – Skelett (Becken, Wirbelsäule 2-teilig, Hals, Kopf, Schlüsselbeine, Arme, Hände, Beine, Füße), Gewichte über Voxel-Hülle + automatische Gewichte.
- `posekit.py` – Haltung über Ziele/Richtungen (Zwei-Knochen-IK, Knochenlängen fest). `solve` rechnet ohne Blender, `apply` setzt die Pose. `grip`+`hdir` = Handgelenk-Ziel aus Griffpunkt; `fist` verkleinert die offene Hand.
- `gear.py` – Geräte mit festen Maßen (Konstanten oben): Langhantel, Kurzhantel, Bank, Rack, Ringe, Kabelturm (Stange/Griff), Beinpresse einbeinig (Schiene, Plattform, Sitz, Rückenlehne, feste Raste), High-Row-Maschine (Mittelsäule, Drehpunkt, starre Bügel, Gurt zum Hebel mit Scheibe, Brustpolster), `fist()` = Faust (Finger-Hülse + Knöchel + Daumen um den Griff). Jedes Teil merkt sich eine Hüllform für die Prüfung.
- `patterns.py` – Bewegungsmuster `f(t, C, cal)`: Hände greifen am Griffpunkt, Füße am Boden/der Platte, Ellbogen/Knie nur anatomisch, Curl/Pushdown mit festem Oberarm. `cal` = Kalibrierung des Körpers an Polster/Sitz (Beckenverschiebung, aus dem Netz gemessen).
- `check3d.py` – je Bild: Gelenkgrenzen, Knochenlängen, Boden, Eindringen des Körpernetzes in Geräte (> 2,5 cm = Fehler), Hand am Griff (≤ 1,2 cm), Auflagen, Oberarm-Drift (≤ 22°). Bild mit Fehler nicht ausliefern, Muster ändern.
- Stand 19.12. abends: `machine-high-row` nach Fotos der gym80 4340 neu gebaut (Mittelsäule hinter dem Rücken, ein Rundbalken um den Drehpunkt, Griffe hängen darunter, Gurt zum Hebel mit einer Scheibe, senkrechtes Brustpolster; 3D-Prüfung ohne Fehler). `leg-press-single`: v4 bleibt; der v5-Entwurf (`gear.legpress`, `p_legpress`) ist nur eine generische Beinpresse für später. `hammer-curl`, `gym-pushdown` vom Nutzer als kleines Upgrade akzeptiert, unverändert.
- Früherer Stand: fertig und geprüft: `machine-high-row`, `leg-press-single`, `gym-pushdown`, `hammer-curl` (db-curl ebenso im Code). Vorhanden, aber nicht freigegeben/nicht verwendet: `bench`, `cable-lateral`, `db-lateral` (Nutzer: v4 bleibt).
- Offen: Ringübungen (ring-pistol, ring-tri-ext, ring-pullup, ring-dip, ring-row, ring-pushup) – Ringe/Gurte fehlen noch in `gear.py` (`ring`, `ceiling_beam` sind vorbereitet), Muster mit Körper-Pivot am Fuß (Winkel-Suche über Armabstand) noch nicht geschrieben.
- Bekannt: Farbtabelle `lutm.json` der alten Bilder (Nachbearbeitung) liegt nicht im Repo → Helligkeit stimmt ohne sie ungefähr überein (Mittelwerte alt/neu ähnlich). Faust = Näherung (Hülle um den Griff, keine einzelnen Fingerknochen). Zusammenbau läuft nur bei `ex/` nach Abnahme.

## Version 4 (`legacy/`, aktuell in der App)
- `legacy/export2.js` → Posen aus `figures.js` als JSON, `legacy/pose5.py <cfg>` rendert (eigene Verformung ohne Skelett),
  `legacy/post49.py fav|bulk <quelle> <ziel> ids…` macht daraus `ex/<id>.webp` + `-s.webp`.
- Bekannte Schwächen: Rumpf starr (Hüfte bis Kopf ein Stück), Bewegungen nur in der Seitenebene, Geräte nicht an die Hände gebunden.
