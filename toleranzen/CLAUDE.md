# Toleranzen – Hinweise für Claude

Werkstatt-PWA (Vanilla JS): `tables.js`, `calc.js`, `werkstatt.js` (`T.W`), `zerspanung.js` (`T.Z`), `app.js`, `style.css`.
Deploy: geänderte Dateien nach `docs/toleranzen/` kopieren (nie den Ordner löschen), `CACHE` in `sw.js` hochzählen
(beide Kopien), Commit, nach `main`. Tests: `node toleranzen/test.js`. Speicher nur mit Präfix `tol.`.
Artifact-Version: alle Skripte und `style.css` in eine HTML-Datei einbetten, veröffentlichen auf
https://claude.ai/artifact/N3tHQDNKZk1VUCaSvBhh5T.

## Zugänge (Passwort beim ersten Öffnen, Nutzerwunsch 8.12.)
- Zentrale Liste `docs/toleranzen/access.json` (liegt NUR in docs, nicht in `toleranzen/`; beim Deploy nie überschreiben oder löschen).
  Inhalt: je Link-Kennung ein PBKDF2-Hash (`users[k] = {h, on}`), `admin` = Hash des Masterpassworts, `legacy` = alte Freigaben
  mit 1234 erlaubt, `enc` = Namen und Passwörter verschlüsselt (AES-GCM, Schlüssel aus dem Masterpasswort).
- Der Nutzer verwaltet alles selbst in der App: Info → „Zugänge verwalten“ (Masterpasswort, einmal GitHub-Schlüssel mit
  Contents: Read and write auf `Trainingsapp-`, bleibt nur auf seinem Gerät). Die App schreibt `access.json` per GitHub-API
  direkt auf `main` → vor eigenen Pushes immer `origin/main` holen.
- Masterpasswort kennt der Nutzer (nicht im Repo). Claude kann die Liste nur mit dem Masterpasswort lesen; Hilfsskript zum
  Neu-Erzeugen: Hashes PBKDF2-SHA256 (`it` Runden, `salt`), Verschlüsselung PBKDF2 (`eit`, `esalt`) → AES-256-GCM, `enc` = base64(iv12 + Daten + Tag).
- Gesperrt wird nur auf GitHub Pages/localhost (`LOCK_ON`), nicht in der Artifact-Version. Ohne Netz bleibt eine Freigabe bestehen.
- Link für eine Person: `https://hendrikcharles48-dev.github.io/Trainingsapp-/toleranzen/?f=<kennung>`; das Passwort bestimmt den Zugang.

## Schnittdaten
- Fräsen/Bohren/Drehen: Löser `W.solve` (`werkstatt.js`), Vorschläge `solveWithSuggestions` (`app.js`), Kacheln antippen = eigener Wert,
  frei anordnen („Anordnen“, Speicher `cutLayout`), Spanungsdicke `hm` (Fräsen mit ae, Drehen κr, Bohren σ).
- Eingaben werden nach 20 Minuten ohne Benutzung geleert (`cutExpire`), Werkstoff/Werkzeug/Anordnung bleiben.
