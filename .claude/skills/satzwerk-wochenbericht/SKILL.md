---
name: satzwerk-wochenbericht
description: Wöchentlicher Satzwerk-Bericht wie von einem Trainer – liest Sicherung, Garmin-Werte und Morgen-Checks aus dem Formwerk-Worker, baut neue eigene Übungen ein und legt den Bericht für die App ab. Nutzen bei „Wochenbericht“, in der geplanten Sonntags-Aufgabe oder wenn der Nutzer eine Auswertung seines Trainings will.
---

# Satzwerk – Wochenbericht

Grundregeln: **Am Plan nichts selbst ändern** – nur Vorschläge, die der Nutzer in der App annimmt. **Persönliche Daten
(Sicherung, Gewicht, Garmin, Schmerz) nie ins Repository schreiben** – nur in den Scratchpad und in den Worker.
Texte kurz, deutsch, ohne Fachwörter. Der Nutzer heißt so, wie `facts.name` sagt (nie fest eintragen).

## 1. Daten holen

Worker: `https://formwerk.hendrikcharles48.workers.dev` (Adresse ist kein Geheimnis). Das Passwort ist als
Zugangsdaten der Umgebung gespeichert, der Netzwerk-Proxy setzt es ein – im Befehl nur einen Platzhalter senden:

```bash
S=<scratchpad>; U=https://formwerk.hendrikcharles48.workers.dev; H='Authorization: Bearer platzhalter'
curl -sf -H "$H" $U/v1/backup/satzwerk -o $S/bk.json
curl -sf -H "$H" "$U/v1/summary" -o $S/summary.json
curl -sf -H "$H" "$U/v1/checkin?days=21" -o $S/checkins.json
curl -sf -H "$H" $U/v1/coach -o $S/coach-alt.json
curl -sf -H "$H" $U/v1/inbox -o $S/inbox.json
```

**Trainer-Nachrichten (seit 3.37):** `inbox.json` → `items` mit `done: false` sind Wünsche/Probleme des Nutzers zum Training. Im Bericht darauf eingehen
(als Punkt und, wenn es den Plan betrifft, als Vorschlag in `actions`), danach jede beantworten:
`curl -sf -X POST -H "$H" -H "Content-Type: application/json" -d '{"id":"<id>","answer":"<kurze Antwort>"}' $U/v1/inbox/done`.

Kommt 401/403 oder „no rule allows host“: einmal etwa eine Minute warten und wiederholen. Klappt es dann nicht,
abbrechen und melden (Zugangsdaten fehlen) – nichts erfinden.

## 2. Eigene Übungen einbauen

`node tools/coach.js custom $S/bk.json` listet eigene Übungen, die noch nicht eingebaut sind (mit `info` = „Gerät &
Hinweise“ des Nutzers, z. B. Hersteller/Modell/Winkel, und `note`). **Erst recherchieren, was genau gemeint ist** (Nutzerwunsch):
mit WebSearch (Modus standard) nach Name + `info` suchen, bei Maschinen nach Hersteller und Modell – Bewegung, Sitz-/Polsterposition,
Griff, beanspruchte Muskeln, typische Fehler. Tippfehler wohlwollend lesen („beustgestützt 45*“ = brustgestützt 45°). Gibt es die
Übung schon (gleiche Bewegung, gleiches Gerät), nur den Namen des Nutzers als `alias` dort ergänzen. Für jede neue: Regel
„eigene Übungen“ aus `CLAUDE.md` (exercises.js mit `alias` = Name des Nutzers, howto.js, figures.js-`map`).
Figur: `node tools/figcheck.js <id>` (0 Meldungen) und Übersicht mit `--sheet` fotografieren und ansehen (Brustkorb,
Ellbogen, Knie, Füße). Danach `node --check`, `node pwa/build.js`, kurz mit Playwright prüfen, `APP_VERSION`/`CACHE` hochzählen,
`node tools/deploy.js` (Ausgabe für Freunde: Regel in CLAUDE.md), committen, Pull Request nach `main` und mergen (dauerhafte Freigabe). Namen in `built` des Berichts.
Unklar, was gemeint ist (z. B. „Übung 1“)? Nicht raten – im Bericht als Punkt nachfragen.
Die App stellt nicht still um: Der Nutzer sieht die Daten der neuen festen Übung auf „Heute“ und bestätigt. Hat er eine
Zuordnung abgelehnt (`rejected` in der Liste), war die Recherche falsch – neu prüfen und ggf. eine eigene feste Übung anlegen.
`facts.customWaiting` = eingebaut, wartet auf Bestätigung (im Bericht kurz erwähnen).

## 3. Fakten rechnen

`node tools/coach.js facts $S/bk.json $S/summary.json $S/checkins.json > $S/facts.json` und lesen. Darin u. a.:
Einheiten der Woche gegen Plan, harte Sätze je Muskel (`done7`) gegen Ziel/Plan, Übungen mit Verlauf und `stalled`
(≥ 4 Einheiten, seit ≥ 18 Tagen kein neuer Bestwert), Alternativen je Platz, Reserve (`rir`), Gewichtstrend
(`weight.trendPctPerWeek`, Ziel bei `recomp` −0,25 bis −0,5), Zyklus-Woche, Formwerk (Erholung, Schlaf, Signale,
Schmerz), Morgen-Checks, `coachDone` (was der Nutzer letzte Woche angenommen/abgelehnt hat).

## 3a. Gegen das Studienwissen prüfen (Nutzerwunsch 01.01.2027)

Ordner `wissen/` neben dieser Datei: `INDEX.md` (Kurzfassung und Prüfliste), Themen-Dateien `01`–`11` (Training,
Regeneration, Schlaf, Ernährung, Nahrungsergänzung, Werfen, Dranbleiben) und `VORSCHLAEGE.md`.

- Jede Woche `INDEX.md` und `VORSCHLAEGE.md` ganz lesen, dazu die Themen-Datei(en), die zu dem passen, was diese Woche
  auffällt (Steigerung, Sätze, Pausen, Muskelkater, Schlaf …). Fällt nichts auf: die nächste der Reihe nach
  (Kalenderwoche), so kommt jede regelmäßig dran.
- Evidenzstufe beachten. „Eigene Einschätzung“ oder „Ableitung“ nie als Studienergebnis ausgeben. Bevor aus einer Zahl
  eine feste App-Regel wird, die Quelle selbst ansehen.
- Regeneration und Schlaf gehören dazu: höchstens 1 Punkt im Bericht, und nur, wenn die Daten dazu etwas zeigen.
- Vorschläge zur App nur, wenn seine Daten sie stützen; nichts mit Stand „nein“ wiederholen. Neue Vorschläge in
  `VORSCHLAEGE.md` eintragen (nur zur App, **ohne persönliche Daten**) und per Pull Request einspielen – erst, nachdem
  der Bericht abgelegt ist.

## 4. Bericht schreiben (`$S/bericht.json`)

```json
{ "v": 1, "id": "2026-W46", "created": "<ISO>", "title": "…", "summary": "…",
  "points": [{ "t": "…", "d": "…" }],
  "actions": [{ "id": "a1", "kind": "swap|sets|rr|deload", "label": "…", "why": "…",
                "planId": "…", "dayId": "…", "slotId": "…", "loc": "home|gym", "to": "<exId>", "sets": 4, "rr": [8, 12] }],
  "built": [] }
```

- **Ruhender Ort (3.63, Nutzerwunsch 15.12.):** `facts.locs.<gym|home>.dormant` = dort seit ≥ 28 Tagen (oder nie) nicht trainiert → für diesen Ort KEINE `actions` und keine Plan-/Volumen-Vorschläge im Bericht; nur still mitzählen. Erst wenn der Nutzer dort wieder plant, bietet die App Empfehlungen an. Gilt für Studio wie Zuhause (wer lange nur zu Hause war, wird im Studio vorsichtig behandelt). Die Mini-Einheit zu Hause ist kein Heim-Training und löst keine Vorschläge aus.
- `id` = ISO-Kalenderwoche. `title` ≤ 60 Zeichen, `summary` 2–3 Sätze (≤ 600 Zeichen), höchstens 6 `points`, 4 `actions`.
- Erst das Gute, dann das Wichtigste. Zahlen nennen, die der Nutzer kennt (Sätze, kg, Wdh., Prozent).
- Vorschläge nur mit klarem Grund aus den Fakten, nach den Regeln in `CLAUDE.md` (Wissenschaftliche Regeln; wo der
  Code inzwischen anders rechnet, gilt der Code) und dem Studienwissen (3a):
  - `swap`: Übung steht still (`stalled`) → Variante aus `alternatives` (gleiche Bewegung, Level passend, Geräte da).
    Bei Schmerz an einer Stelle (Formwerk `pain`) eine schonendere Variante.
    Morgen-Checks (`morning`): Muskelkater und Schmerz je Stufe 1–5 (1 sehr leicht/kaum … 5 sehr stark, ab Worker 1.8;
    ältere Einträge liefert der Worker schon umgerechnet). Schmerz ab 2 = schonen, ab 4 = Pause.
  - Vorschlag gegen Wirklichkeit (4.61): `facts.fit` (4 Wochen; `w` Gewicht wie vorgeschlagen, `r.d` Wdh. samt Reserve gegenüber dem Vorschlag, `p` Pausen in s, `t` Dauer in min, `off` auffällige Übungen). Steht schon als Tabelle im Bericht; nur erwähnen, wenn etwas deutlich abweicht (`r.d` ab ±1,5, Dauer ab 12 min, eine Übung in `off`). Ab etwa 8 Sätzen mit Vorschlag aussagekräftig.
  - Volumen (ab Satzwerk 3.21): `facts.volume` = was die App beim Eintreffen dieses Berichts automatisch am Volumen ändert
    (Ziel je Muskel, Reserve; gelernt aus Kraft, Muskelkater nach dem Training, Erholung). Die App zeigt die Liste im Bericht
    mit „Rückgängig“. Im Text 1 Punkt dazu: die wichtigste Änderung mit Grund (z. B. „Brust bleibt bei 6 Sätzen – viel Muskelkater“).
    Keine eigenen `sets`-Vorschläge für Pläne mit Automatik – nur für Pläne ohne (`learn.auto === false`).
  - `sets`: Muskel klar unter seinem Wochenziel (`facts.muscles[].target`, geplant) → +1 Satz an einem passenden Platz,
    nie über 20 je Muskel und Woche; im Defizit (`recomp`) eher nicht mehr Volumen. Klar über Ziel (ab 3 Sätzen) → −1.
  - `rr`: Wiederholungsbereich, wenn z. B. die Obergrenze dauernd gerissen wird oder Gelenke meckern.
  - `deload`: nur bei mehreren Zeichen (Leistung fällt, Formwerk-Signale, schlechter Schlaf, Check-in) und nicht in der Einstiegswoche.
  - Nichts vorschlagen, was in `coachDone` letzte Woche abgelehnt wurde. Plan `custom`/`edited` darf Vorschläge bekommen –
    der Nutzer entscheidet.
- Wenig Daten (0–1 Einheiten)? Kurzer, freundlicher Bericht ohne Vorschläge.

## 5. Prüfen und ablegen

```bash
node tools/coach.js check $S/bk.json $S/bericht.json      # muss OK melden, sonst Bericht korrigieren
curl -sf -X PUT -H "$H" -H 'Content-Type: application/json' --data-binary @$S/bericht.json $U/v1/coach
```

Satzwerk holt den Bericht beim nächsten Öffnen (Karte „Wochenbericht“ auf Heute, auch unter Fortschritt).
Zum Schluss in 2–3 Zeilen melden: Titel, Anzahl Vorschläge, eingebaute Übungen.
