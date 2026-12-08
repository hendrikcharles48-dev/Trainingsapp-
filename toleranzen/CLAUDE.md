# Toleranzen – Hinweise für Claude

Werkstatt-PWA (Vanilla JS): `tables.js`, `calc.js`, `werkstatt.js` (`T.W`), `zerspanung.js` (`T.Z`), `app.js`, `style.css`.
Deploy: geänderte Dateien nach `docs/toleranzen/` kopieren (nie den Ordner löschen), `CACHE` in `sw.js` hochzählen
(beide Kopien), Commit, nach `main`. Tests: `node toleranzen/test.js`. Speicher nur mit Präfix `tol.`.
Artifact-Version: alle Skripte und `style.css` in eine HTML-Datei einbetten, veröffentlichen auf
https://claude.ai/artifact/N3tHQDNKZk1VUCaSvBhh5T.

## Zugänge (Passwort beim ersten Öffnen)
- Liste `ACCESS` am Ende von `app.js`: Link-Kennung → Passwort. `''` = Link ohne Kennung (Passwort des Nutzers, 1234).
- Neuer Zugang (Nutzerwunsch 8.12.): Der Nutzer nennt den Namen, optional mit Passwort. Ohne Passwort legt Claude eins fest:
  4–6 Ziffern, **in der Liste noch nicht vergeben** (die App erkennt die Person am Passwort, weil `?f=` beim Start vom
  Home-Bildschirm fehlen kann). Kennung = Name klein, ohne Leer- und Sonderzeichen (ä → ae).
- Link für die Person: `https://hendrikcharles48-dev.github.io/Trainingsapp-/toleranzen/?f=<kennung>` + Passwort.
- Zugang wegnehmen: Eintrag löschen und Update live stellen → Gerät ist beim nächsten Start gesperrt.
- Die Liste in `app.js` ist das Gedächtnis: Fragt der Nutzer nach den Zugängen, dort nachsehen und alle mit Link und
  Passwort nennen. Hinweis: Repository ist öffentlich, die Passwörter sind dort lesbar (einfache Sperre, kein echter Schutz).

## Schnittdaten
- Fräsen/Bohren/Drehen: Löser `W.solve` (`werkstatt.js`), Vorschläge `solveWithSuggestions` (`app.js`), Kacheln antippen = eigener Wert,
  frei anordnen („Anordnen“, Speicher `cutLayout`), Spanungsdicke `hm` (Fräsen mit ae, Drehen κr, Bohren σ).
- Eingaben werden nach 20 Minuten ohne Benutzung geleert (`cutExpire`), Werkstoff/Werkzeug/Anordnung bleiben.
