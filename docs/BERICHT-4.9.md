# Bericht 4.7–4.9: Adaptive Trainings-Engine

Stand 18.12.2026. Ohne persönliche Daten. Leitsatz: nie einfach mehr Training – erst prüfen, eine Sache ändern, Ergebnis nachkontrollieren.

## Vorhanden (schon vorher)
Doppelprogression, Reserve-Steuerung, Pausen lernen, Wochen-Lernen mit Bestätigung, Plan-Lücken, Tag B, Lernmodell (Anzeige), Formwerk-Signale, Wächter für Plan-Änderungen.

## Neu
- **4.7 Deload nur bei Bedarf:** keine Kalender-Deloads. `E.deloadCheck`: Belastung (≥ 7 Einheiten/28 Tage und ≥ 40 effektive Sätze/Woche) plus Ermüdungszeichen (Punkte); ab Woche 5 mit ≥ 2, ab Woche 4 mit ≥ 3 Punkten, Sicherheitsnetz Woche 9. Karte nennt die Gründe. Effektive Sätze (Reserve ≥ 5 zählt nicht, 4 halb). Volumen-Lernen: Fortschritt → bleibt; +1 Satz nur als Test bei Stillstand (≤ 2 gleichzeitig), nach ≥ 21 Tagen und ≥ 3 Einheiten kontrolliert (wirkt → bleibt, sonst zurück). Längste Pause 3:30 oder 4:00 einstellbar. KH-Seitheben 10–20 Wdh.
- **4.8 Protokoll und Plateau:** `profile.decLog` (Mehr → „Warum geändert?“, Ergebnis nach 14 Tagen). Plateau-Leiter je Übung: Hinweis → Wdh.-Bereich wechseln (nur auf Tipp) → Variante tauschen. Warnfenster nur noch bei Beschwerden und Satzdeckel, sonst Hinweiszeile mit „Rückgängig“. Arzt-Hinweis nur bei „stark“ an derselben Stelle 3 Tage in Folge.
- **4.9 Schwellen und Simulationen:** Supplement-Vergleich erst ab 56 Tagen und je 6 Trainingstagen („Trend, nicht belastbar“). Hinweis Gewicht sinkt schnell + Kraft fällt. `tools/sim.test.js` mit 7 Verlaufs-Simulationen.

## Dateien
`engine.js`, `app.js`, `model.js`, `exercises.js`, `tools/engine.test.js`, `tools/model.test.js`, `tools/sim.test.js`, `tools/sanity.js`, `.github/workflows/pruefen.yml`, `pwa/sw.js`, `CLAUDE.md`, `docs/ROADMAP.md`.

## Regeln
Siehe CLAUDE.md, Abschnitt Trainingslogik (4.7, 4.8, 4.9). Sanity prüft zusätzlich: Pause ≤ Deckel, keine Deload-Woche ohne Auslöser, Plateau-Vorschlag nur Stufe 2 und nie bei Deload/Wiedereinstieg/Minimum.

## Tests
engine 42, model, sw-push 4, sim 7, sanity 0 Verstöße (1200 Fälle), offline, Anzeige-Prüfung ohne Funde.

## Offen / Grenzen
- Die Simulationen nutzen vereinfachte, künstliche Verläufe; sie beweisen Stabilität der Regeln, keinen Trainingserfolg.
- Das Experiment „+1 Satz“ misst die Leistung als Trend der letzten Wochen; bei wenigen Einheiten ist das Ergebnis unsicher (deshalb Mindestdauer 21 Tage, ≥ 3 Einheiten).
- Plateau-Stufe 1 unterscheidet nur grob zwischen „Reserve zu groß“ und „Pause“, weil echte Pausenzeiten nicht im Training gespeichert werden.
- Effektive Sätze zählen nur die angegebene Reserve; fehlt sie, zählt der Satz voll.
- Keine Ernährungs- oder Gesundheitseingaben; der Hinweis zum Defizit nutzt nur vorhandenes Körpergewicht.
