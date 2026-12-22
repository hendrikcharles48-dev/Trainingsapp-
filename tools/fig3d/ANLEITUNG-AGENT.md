# Übungsfiguren bauen – Ablauf (22.12.)
Werkstatt: `WS=/tmp/claude-0/s/403500293989/scratchpad/ws` (`export FIGWS=$WS`), Körper `rig2.blend`. Lies zuerst `patterns6.py` ganz (Vorlage für Stil und Helfer), dazu `posekit.py`, und `gear.py` nur gezielt.
**Regeln des Nutzers**
- Ansicht je Übung wie in der App (`ex/<id>.webp` ansehen!): schräg von vorn, Blick nach rechts-vorn, `view='side', az=38`; ist das App-Bild frontal, bleibt es frontal (`view='front'`). Liegende Übungen: gleiche Seite/Richtung wie im App-Bild.
- Farbe/Stil unverändert (kommt von allein über `post_v4.py`). Nur `prim`-Muskeln aus `exercises.js` in `on`; einseitige Übungen nur die arbeitende Seite (`on_side='r'`, Arbeitsseite = rechts, vorn im Bild).
- Bewegung biomechanisch richtig (Ausführung in `howto.js` lesen): voller, nicht übertriebener Weg; Hände fassen den Griff, Füße flach auf Boden/Platte, Polster liegen an, nichts durchdringt sich, Oberarm bei Curls/Drücken ruhig.
- Maschinen: Teile ändern nie ihre Maße, Hebel drehen um feste Punkte, Kabel dürfen länger werden. Bei Turm-Geräten hebt sich der Gewichtsblock um den Seilweg (`stack_tower`/`tower(lift=…)`), er stößt nie oben an (sonst Weg halbieren, 2:1-Rolle). Turm nie zwischen Kamera und Figur.
- Nicht anfassen: `bench`, `hammer-curl`, `db-curl`, `db-lateral`, `cable-lateral`, `gym-pushdown`, `hack-squat` und alles in `PAT6`.
**Ablauf je Gruppe verwandter Übungen** (eine Funktion mit Parametern für viele IDs)
1. Muster in DEINER Datei (`patterns7a.py` bzw. `patterns7b.py`, Verzeichnis `PAT7A`/`PAT7B`; wird automatisch geladen). Andere Dateien nicht ändern; neue Geräte als Funktionen in deiner Datei.
2. Vorschau: `python3 render5.py $WS/rig2.blend $WS/<dein Ordner>/prev <ids> --n=12 --samples=6 --res=300 --only=0,6,11`, dann `python3 /tmp/claude-0/s/403500293989/scratchpad/sheet.py <prev>/png <aus.png> 0,6,11 <ids>` und das Bild ANSEHEN. Meldung `FEHLER` = 3D-Prüfung (Griff, Durchdringung, Gelenke) → beheben. Nachbessern bis wirklich richtig.
3. Fertig rendern nur über die Schlange (sonst bremsen sich alle aus): `flock $WS/render.lock python3 render5.py $WS/rig2.blend $WS/<Ordner>/final <ids> --n=12 --samples=16 --res=360 > <log> 2>&1` im Hintergrund, höchstens 6 IDs je Aufruf.
4. `python3 post_v4.py $WS/<Ordner>/final/png $WS/<Ordner>/web --n=12 <ids>`, danach `python3 /tmp/claude-0/s/403500293989/scratchpad/websheet.py <aus.png> $WS/<Ordner>/web <ids>` (links App-Bild, dann 5 Bilder neu) ansehen: Bewegung stetig, Stil/Ansicht gleich?
Nichts nach `ex/` kopieren, nichts committen, nichts löschen außer eigenen Dateien. Stand nach jeder Gruppe in `$WS/<Ordner>/STAND.md` (Tabelle id · fertig/offen · Bemerkung).
