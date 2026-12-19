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

## Version 5 (Stand 19.12.): echtes Skelett + Geräte + Muster + 3D-Prüfung, Optik = v4
Ziel: nur die BEWEGUNG ist neu (Faust am Griff, Ellbogen fest, Maschinen nach Fotos), das Bild sieht aus wie die v4-Bilder (Farben, Licht, Kamera, Zuschnitt, Bildzahl, Alpha).
Ablauf (Werkstatt-Ordner `FIGWS` mit `za/`, `r3d/base.blend`, `r3dw/groups.json`; einmal `rig.py`, dann beliebig oft rendern):
```bash
export FIGWS=$WS; cd $WS; cp tools/fig3d/legacy/rp.json cfg.json
python3 tools/fig3d/rig.py cfg.json $WS/rigged.blend                      # ≈ 8 min (erst base.blend, dann ein zweiter Lauf)
python3 tools/fig3d/render5.py rigged.blend out7 <ids…> --n=12 --samples=16 --res=360   # PNG + 3D-Prüfung; Blick wie v4 (Person schaut nach rechts, Kamera 38°; --noflip = andere Seite, --az=… Winkel)
python3 tools/fig3d/post_v4.py out7/png out7/web --n=12 <ids…>             # v4-Farbgrading (lut_v4.json), Zuschnitt, 22 Bilder (12 hin + zurück), 85 ms, Endpunkte 700 ms, -s.webp 176 px, Alpha bleibt
python3 tools/fig3d/stylecheck.py <altes.webp> out7/web/<id>.webp          # Prüftor a (siehe unten)
```
- **Farben (`lut_v4.json`, `fit_lut.py`, `post_v4.py`)**: Die Nachbearbeitung der v4-Bilder (`legacy/post.py`) brauchte `lutm.json` + `post2.py`, beide nur im alten Scratchpad. Neu zurückgerechnet: `legacy/pose5.py` rendert die v4-Übung ROH (`node legacy/export2.js 11 ex11.json`, cfg = `legacy/rp.json` mit `exjson/ids_list/outdir`, `FIGWS` gesetzt → 23 Bilder), `fit_lut.py lut_v4.json <roh> <ex/bench.webp aus 00b3f73> bench <roh> <db-lateral.webp> db-lateral` passt je Kanal eine monotone Kurve an (`b` für blaue Muskeln wb≈1, `g` für Graphit wb≈0; gleiche Mischformel wie `grade()`). Prüfung an der zweiten Übung (nur mit bench angepasst): mittlere Abweichung Figur-Pixel 3,7/255 (Rest = WebP-Rauschen); mit beiden angepasst bench 4,0 / db-lateral 3,7.
- **Kamera/Licht/Material**: `render5.py` nutzt dieselben Werte wie `legacy/pose5.py` (Licht aus `rp.json`, Welt, Ortho-Kamera, Material `off`/`on`). Blickrichtung nur über die Kamera (`FLIP`), nie durch Spiegeln des Bildes. Alpha immer RGBA (kein Kasten).
- **Prüftore vor dem Ausliefern**: (a) `stylecheck.py` (Bildzahl+Zeiten, Seitenverhältnis ±10 %, Alpha-Anteil ±10 %, Mittel/Streuung je Kanal ±8, Figurhöhe ±5 %); (b) `render5.py` ohne `FEHLER` (3D-Prüfung); (c) App-Ansicht: `docs/` kopieren, nur die neuen `ex/*.webp` (+ alte v4 als Gegenstück) hineinlegen, `FIGWS`-unabhängig mit Playwright (390 px, 3×, `reducedMotion: 'reduce'`, `serviceWorkers: 'block'`, Beispieldaten aus `tools/make-fixture.js` als `satzwerk.*`-Schlüssel) Übungsliste (Suche `#libq`) und Info-Fenster (`.exrow` antippen) je alt/neu fotografieren und ansehen.
- **Gewichtsblock bewegt sich (Kabelübungen)**: `gear.tower(…, lift=Hub, up=6, n=15)` – 15 Platten, die oberen 6 sind gesteckt (Wahlstift sichtbar) und heben sich um den Weg des Griffs (1:1, `p_pushdown`: Hub = Stangenweg nach unten), die unteren bleiben; Seil läuft über zwei feste Rollen (Länge bleibt gleich). Gleiches für andere Kabelübungen: `tower(lift=…)` mit dem Weg des Griffs aufrufen. High Row: Der Hebel mit Scheibe dreht um seinen Drehpunkt mit (`gear.highrow`, Gurt bleibt gespannt; wo die Geometrie es nicht erlaubt, dehnt er sich um wenige cm).
- `rig.py` – Skelett (Becken, Wirbelsäule 2-teilig, Hals, Kopf, Schlüsselbeine, Arme, Hände, Beine, Füße), Gewichte über Voxel-Hülle + automatische Gewichte.
- `posekit.py` – Haltung über Ziele/Richtungen (Zwei-Knochen-IK). `gear.py` – Geräte mit festen Maßen. `patterns.py` – Bewegungsmuster `f(t, C, cal)`. `check3d.py` – 3D-Prüfung (Gelenke, Knochenlängen, Boden, Eindringen in Geräte, Hand am Griff ≤ 1,2 cm, Oberarm-Drift ≤ 22°).
- `hack-squat` (v5, 19.12.): `gear.hack` + `patterns.p_hack` (Schiene 52° zum Boden, Fußplatte 12°, Knie oben 12° / unten 115°, Schlitten mit Hörnern + Scheiben gleitet, Rücken/Schultern am Polster), `render5.py … hack-squat --n=23 --az=52` (alt = 44 Bilder). Seitenverhältnis/Figurhöhe weichen ab (breite 52°-Maschine statt steiler Säule), `check3d` kennt jetzt `rest` (Auflagen ohne Kalibrierung, z. B. Füße auf der Platte).
- Offen: Ringübungen (ring-*), `leg-press-single` bleibt v4. Seitenverhältnis/Alpha-Anteil weichen bei Hammer-Curl und Hohem Rudern ab, weil sich Pose bzw. Maschine bewusst ändern (siehe Bericht); `bench`, `db-lateral` u. a. bleiben v4. Faust = Näherung.
- Alte Bilder aus Git: `git show 00b3f73:ex/<id>.webp` (Stand vor v5).

## Version 4 (`legacy/`, aktuell in der App)
- `legacy/export2.js` → Posen aus `figures.js` als JSON, `legacy/pose5.py <cfg>` rendert (eigene Verformung ohne Skelett),
  `legacy/post49.py fav|bulk <quelle> <ziel> ids…` macht daraus `ex/<id>.webp` + `-s.webp`.
- Bekannte Schwächen: Rumpf starr (Hüfte bis Kopf ein Stück), Bewegungen nur in der Seitenebene, Geräte nicht an die Hände gebunden.
