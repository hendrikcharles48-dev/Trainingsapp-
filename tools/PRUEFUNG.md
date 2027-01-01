# Prüfungen: was wird wodurch geprüft (Stand 4.61)

Läuft bei jedem Update von selbst (`.github/workflows/pruefen.yml`). Der letzte Job heißt `pruefen` und ist nur grün, wenn alle Teile grün sind. Regel: Ist er rot oder noch nicht fertig, wird nicht gemergt.

**Technische Sperre auf GitHub: noch offen (01.01.).** Claude darf die Einstellungen des Repositorys nicht ändern, das macht der Nutzer einmal selbst: Repository → Settings → Rules → Rulesets → New branch ruleset → Name frei, Enforcement „Active“, Target „Include default branch“, „Require status checks to pass“ mit dem Check `pruefen` → Create. Ob sie steht, zeigt `gh api repos/<owner>/<repo>/rulesets` (leer = fehlt).
Nur `pruefen` verlangen, nicht „Workers Builds: formwerk“: Diese Meldung von Cloudflare ist mindestens seit dem 25.12. bei jedem Stand rot, obwohl der Worker aktuell ist (`/v1/ping` gegen `WORKER_VERSION` vergleichen). Die Ursache steht nur im Cloudflare-Protokoll.
Ganz ausschließen lassen sich Fehler damit nicht, aber jeder gefundene bekommt eine feste Prüfung und kann so nicht unbemerkt zurückkommen.

## Funktion → Prüfung

| Funktion | Prüfung |
|---|---|
| Gewicht, Wdh., Steigerung, Pausen, Satzzahl je Entscheidung | `engine.test.js`, `sanity.js` |
| Dasselbe über viele Trainings hintereinander | `verlauf.test.js`, `sim.test.js` |
| Acht erfundene Personen trainieren 1–2 Jahre in der echten App (Anfänger, unregelmäßig, Rückschritt, schlechte Erholung, wenig Zeit, 1×/Woche, schätzt Reserve falsch ein …) | `personen.test.js` |
| Jeder Knopf, Unsinn in Feldern, Neustarts, Zeitsprünge | `zufall.test.js` (8 feste und 8 bei jedem Update neue Startzahlen, beide Ausgaben) |
| Training starten, Sätze, Rückgängig, Beenden, Plan übernehmen | `app.test.js`, `zufall.test.js` |
| Übungen ändern sich nie ohne Ja | `sanity.js`, `zufall.test.js` (Liste `PLAN`), `personen.test.js` |
| Speichern, Abbruch mittendrin, Speicher voll, beschädigte Daten, alte Datenstände, Zeitumstellung, unsinnige Zahlen | `daten.test.js` |
| Sicherung, Import, Zusammenführen | `daten.test.js`, `backup.test.js` |
| Ausgabe für Freunde (Anmeldung, Fragebogen, Einführung, Wunschdauer) | `solo.test.js`, `zufall`/`personen --freunde` |
| Formwerk ⇄ Satzwerk | `abgleich.test.mjs`, `formwerk-worker/test/sync.test.js` |
| Formwerk-Worker: Passwort, kaputte Inhalte, doppelt gesendet | `formwerk-worker/test/robust.test.js`, `model.test.js` |
| Ohne Internet, Mitteilungen | `offline.test.js`, `sw-push.test.js` |
| Aussehen: Überlappung, Überlauf, zu kleine Knöpfe | `uicheck.js` |
| Übungsfiguren | `figcheck.js`, `figreview.js` |
| Was ändert dieses Update wirklich? | `vergleich.js` (meldet nur: Vorschläge und Ansichten, alt gegen neu) |
| Passt der Vorschlag in Wirklichkeit? | `E.fitCheck`, Wochenbericht „Vorschlag gegen Wirklichkeit“ |

## Ablauf, wenn ein Fehler auftaucht

1. Nachstellen: beim Zufallstester steht die Startzahl dabei → `node tools/zufall.test.js pwa/dist <Startzahl> 1 200 -v`.
2. Erst die Prüfung schreiben (sie muss rot sein), dann beheben.
3. Prüfungen nie abschwächen und Sollwerte nie an einen Fehler anpassen. Gilt eine Regel nicht mehr, steht der Grund im Commit.
4. Neue Prüfung gegenprüfen: Fehler absichtlich einbauen, sie muss ihn finden.
5. Vor dem Live-Stellen `vergleich.js` mit der echten Sicherung (nur im Scratchpad): Jede gezeigte Änderung muss gewollt sein.

## Welche Regel gewinnt (von oben nach unten)

1. Gespeichertes geht nie verloren; vor jedem Umbau eine Sicherung.
2. Starker Schmerz, krank, sehr starker Muskelkater: Übung ersetzen oder weglassen.
3. Übungen dazu, weg oder tauschen nur mit Ja, auch bei Nr. 2 und „Vollautomatisch“. Ganzkörper A bleibt, wie es ist.
4. Nicht steigern bei rot, krank, schlapp, Schmerz oder leichterer Woche: gleiches Gewicht und gleiche Wdh. Gelb und Alkohol bremsen nicht.
5. Ein gerade verfehltes Gewicht kommt nicht sofort wieder; das geht vor „früher steigern“.
6. Die Zeit (Minimum, Knapp, Normal) geht vor der Mindestmenge. Große Übungen und Priorisiertes werden zuletzt gekürzt.
7. Die Mindestmenge je Training geht vor den Kürzungen wegen Erholung.
8. Das Wochenziel: Priorität zuerst, alle anderen gleich, „Wenig“ zuletzt, „Nicht“ nie.
9. Wdh.-Bereich: selbst gewählt an der Übung → am Plan-Platz → Standard der Rolle.
10. Zustand heute: Morgen-Check von heute → Antworten vor dem Training → gestern. Nicht beantwortet heißt nie „keiner“.

## Nur am echten iPhone prüfbar (nach größeren Updates, ≈ 5 min)

- [ ] App vom Home-Bildschirm öffnen: neue Versionsnummer unter Mehr → Einstellungen
- [ ] Pause starten, Handy sperren, warten: genau eine Mitteilung, wenn die Pause vorbei ist
- [ ] Ton mit und ohne Stummschalter; das Signal ist in beiden Fällen sichtbar
- [ ] Mitten im Satz andere App öffnen, 10 min warten, zurück: alles noch da
- [ ] Flugmodus an: App öffnet, Training läuft, danach wird nachgesendet
- [ ] Handy drehen: Schrift bleibt gleich groß
- [ ] Tastatur bei Gewicht und Notiz: nichts verdeckt, kein Hineinzoomen
- [ ] Vom linken Rand zurückwischen, Fenster nach unten schließen
