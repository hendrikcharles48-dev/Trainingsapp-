---
name: satzwerk-pruefen
description: Prüft Satzwerk, Formwerk und die anderen Apps vor einem Update vollständig (Tests, Trainingslogik, Sportwissenschaft, Anzeige). Nutzen bei „prüfen“, „Update prüfen“, „alles testen“ oder vor jedem Live-Stellen.
---
# Satzwerk prüfen (billig, auch mit Haiku)

Alles läuft als Programm, das Modell muss nur starten und das Ergebnis lesen. Nichts davon kostet viele Tokens.

1. Bauen und Tests: `node pwa/build.js && node tools/engine.test.js && node tools/verlauf.test.js && node tools/sw-push.test.js && node formwerk-worker/test/model.test.js && node kochwerk/test.js` – alle müssen bestehen (nur die letzte Zeile ansehen).
2. Trainingslogik + Sportwissenschaft: Sicherung des Nutzers holen (`curl -sf -H "Authorization: Bearer platzhalter" https://formwerk.hendrikcharles48.workers.dev/v1/backup/satzwerk -o <scratchpad>/bk.json`, nie ins Repo) und
   `node tools/sanity.js <scratchpad>/bk.json --max 1200`. Muss „0 Verstöße“ melden. Ohne Sicherung: `node tools/make-fixture.js > /tmp/fx.json` und damit prüfen.
3. Anzeige: `node tools/uicheck.js index.html --root pwa/dist --width 375,390 --deep` (Satzwerk) und `node tools/uicheck.js <app>/index.html --width 375,390` für formwerk, kochwerk, stunden, toleranzen. Muss „Keine Funde“ melden.
4. Ab 4.61, echte App im Browser (je ≈ 1–2 min, gleichzeitig starten): `node tools/daten.test.js`, `node tools/zufall.test.js pwa/dist 1 8 200` (auch `--freunde`), `node tools/personen.test.js` (auch `--freunde`), `node formwerk-worker/test/robust.test.js`. Ein Fund nennt seine Startzahl und lässt sich damit wiederholen.
5. Vor dem Live-Stellen `node tools/vergleich.js --daten <scratchpad>/bk.json` (Bildvergleich: pixelmatch@5 und pngjs@7 im Scratchpad installieren, `NODE_PATH`): Jede gezeigte Änderung muss gewollt sein, sonst nicht live stellen.
   Was wodurch geprüft wird, welche Regel gewinnt und die Liste fürs echte iPhone: `tools/PRUEFUNG.md`.
6. Auf GitHub läuft dasselbe automatisch (`.github/workflows/pruefen.yml`) mit erfundenen Beispieldaten; rot = nicht live stellen, ohne grünen Haken nichts mergen.

Verstöße behebt Sonnet (Anzeige) bzw. Opus (Trainingslogik); Haiku meldet sie nur. Jeder neue Wunsch des Nutzers wird zusätzlich als Regel in `tools/sanity.js` ergänzt.
