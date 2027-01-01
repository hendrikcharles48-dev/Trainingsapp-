# Vorschlagsliste für den Wochen-Check

Damit nichts doppelt kommt. Geändert wird an der App nur nach einem Ja des Nutzers.
Hier stehen nur Dinge zur App, **nie persönliche Daten** (das Repository ist öffentlich).

Stand: **offen** (noch nicht vorgelegt) · **vorgelegt** (Datum) · **ja** · **nein** (nicht wiederholen) · **erledigt** (Version).

## Liste

Aus dem Durchlesen des Codes am 01.01.2027 (Satzwerk 4.62.2), nicht am Gerät nachgestellt – vor dem Vorschlagen kurz nachprüfen.

| Nr. | Was | Wo | Stand |
|---|---|---|---|
| 1 | Formwerk schreibt ab 10 Tagen Pause „etwa ⅔ der Sätze, 3 Wdh. Reserve“, Satzwerk kürzt Sätze erst nach mehr als 45 Tagen. Beides kann in derselben Kachel stehen. | `formwerk-worker/src/model.js` `applyLife`, `app.js` `fwBox` | vorgelegt (01.01.2027) |
| 2 | Formwerk schreibt bei „schlapp“ „2 Wdh. Reserve“, Satzwerk ändert die Reserve dabei nicht. | `formwerk-worker/src/model.js` | vorgelegt (01.01.2027) |
| 3 | Die Leistungszahl rechnet bis zu 6 Wdh. Reserve ein, die Steigerung höchstens 3. | `engine.js` `setScore`, `capSet` | offen |
| 4 | „Pause 30 s länger lassen“ ist nur Text, die Pause ändert sich nicht. | `engine.js` `recommend` | vorgelegt (01.01.2027) |
| 5 | Leichtere Woche aus dem Wochen-Check-in wird beim nächsten Start gelöscht, wenn weniger als 7 Einheiten in 28 Tagen liegen (nur ohne Formwerk, also bei Freunden). | `engine.js` `applyCheckin`, `app.js` `dlLoadCheck` | offen |
| 6 | Mehrere kurze Nächte und Stresszeichen aus Formwerk kommen in Satzwerk nicht an; „gelb“ ändert am selben Tag fast nichts. | Worker `/v1/readiness`, `engine.js` `adjustDay` | offen (erst mit dem Schlaf-Wissen abgleichen) |
| 7 | Plateau-Antwort „Gewicht halten“ ändert keine Empfehlung. | `app.js` Plateau-Finder | offen |
| 8 | `CLAUDE.md`, Abschnitt „Wissenschaftliche Regeln“ und Pausen/Deload, ist älter als der Code. | `CLAUDE.md` | offen |
| 9 | „Leistung fällt“ (keine Steigerung) kommt auch, wenn Gewicht und Wdh. gleich bleiben und nur die eingetragene Reserve sinkt (Beispiel: 3 × gleich, Reserve 4 → 2 → 0). Nachgerechnet mit erfundenen Zahlen. Vorschlag: nur werten, wenn Gewicht oder Wdh. wirklich sinken; gilt ebenso für den Stillstand. | `engine.js` `falling`, `stalled`, `setScore` | vorgelegt (01.01.2027) |
