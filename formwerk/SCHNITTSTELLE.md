# Formwerk-Schnittstelle (Worker ⇄ Satzwerk ⇄ Formwerk)

Stand: Worker 2.29.0 (Grundformat seit 1.0.0, spätere Endpunkte stehen im Abschnitt „Spätere Ergänzungen“ am Ende). Diese Datei ist der Vertrag zwischen den Apps. Wenn Satzwerk umgebaut wird,
muss nur `formwerk-link.js` (Repo-Root) dieses Format weiter liefern – sonst nichts.

## Grundsätze

- Einziger Server: Cloudflare Worker `formwerk-worker/` (Free-Plan). Adresse z. B. `https://formwerk.<konto>.workers.dev`.
- Jede Anfrage unter `/v1/…` braucht den Kopf `Authorization: Bearer <APP_PASSWORD>`. Ohne/falsch → `401`.
- CORS nur für `ALLOWED_ORIGIN` (`https://hendrikcharles48-dev.github.io`, in `wrangler.jsonc`).
- Kein gemeinsamer Browser-Speicher zwischen den Apps (iOS trennt Homebildschirm-Apps). Austausch nur über den Worker.
- Geheimnisse (`GARMIN_API_KEY`, `APP_PASSWORD`) nur als Cloudflare-Secrets, nie im Repository.
- Datumsangaben `YYYY-MM-DD` in Ortszeit (`TZ`, Standard `Europe/Berlin`), Zeitpunkte in ms seit 1970 (UTC).

## Satzwerk → Worker: Einheiten senden

`POST /v1/sessions`

```json
{
  "sessions": [{
    "id": "w-lx3k9",                 // Satzwerk-Trainings-ID (eindeutig, max. 80 Zeichen)
    "date": "2026-11-14",            // Trainingstag (Ortszeit)
    "start": 1794660000000,          // Beginn (ms), optional
    "end": 1794663600000,            // Ende (ms) – ab hier klingt die Ermüdung ab
    "name": "Ganzkörper A",
    "source": "satzwerk",
    "sig": "1y8fejq",                // Prüfsumme des Inhalts (ändert sich bei jeder Bearbeitung)
    "exercises": [{
      "id": "pullup", "name": "Klimmzüge",
      "muscles": { "primary": ["lats", "biceps"], "secondary": ["upperback", "forearms"] },
      "sets": [{ "reps": 8, "kg": 0, "sec": null, "rir": 1, "band": "rot" }]
    }],
    "flags": { "deload": 1 }          // optional, siehe unten
  }],
  "deleted": ["w-alt123"]            // in Satzwerk gelöschte Trainings
}
```

- `muscles`: Satzwerks Muskelnamen (andere werden ignoriert):
  `chest, lats, upperback, lowback, fdelt, sdelt, rdelt, biceps, triceps, forearms, quads, hams, glutes, calves, abs, obliques`.
- `flags` (2.29, optional): `deload` (leichtere Woche), `reduced` (bewusst reduziert), `aborted` (abgebrochen), `reentry`
  (Wiedereinstieg). Gespeichert werden nur diese vier und nur mit Wert `1`; markierte Einheiten zählen im Erholungswert-Check nicht. `{}` = normale Einheit; fehlt `flags`, ist es eine ältere ohne Angabe. Je Übung optional `rd: 1` = heute wegen Erholung/Schmerz leichter.
- `rir` = Wiederholungen in Reserve (0 = Versagen). Fehlt sie, rechnet Formwerk mit „ziemlich hart“.
- Gleiche `id` noch einmal senden = ersetzen. Höchstens 200 Einheiten pro Anfrage (Satzwerk schickt 50er-Pakete).
- Antwort: `{ ok, stored, deleted, have: { "<id>": "<sig>", … } }` – `have` = alle Einheiten der letzten 60 Tage im Worker.
  Satzwerk merkt sich `have` und schickt beim nächsten Mal nur, was fehlt, anders ist oder gelöscht wurde
  (selbstheilend; offline wird einfach später abgeglichen). Einheiten älter als 400 Tage räumt der Worker weg.

## Worker → Satzwerk: heutige Erholung

`GET /v1/today` (klein, für die Karte auf „Heute“)

```json
{
  "date": "2026-11-14",
  "recovery": { "score": 72, "color": "green", "building": false, "provisional": false },
  "recommendation": { "level": "full", "title": "Kraft voll", "text": "…", "good": ["Brust", "Rücken"], "notes": ["…"], "week": { "done": 1, "goal": 2 } },
  "sleep": { "total": 27000, "short": false },
  "status": { "lastFetch": 1794660000000, "error": null }
}
```

`pain`: `[{k, label, lvl 1–5, inj, days}]` heutiger Schmerz (`inj` = Satzwerk-Belastung `shoulder|elbow|wrist|lowback|knee`), `checkin`: heute eingetragen.
`weight`: `{date, kg, src}` (neuester Wert, `src` `formwerk`/`satzwerk`/`garmin`), `weights`: die letzten 60 Werte.
`color`: `green` | `yellow` | `red` | `none`. `level`: `full` | `light` | `rest` | `done`.
Satzwerk zeigt das nur an und ändert nichts am Plan.

## Worker → Formwerk

| Anfrage | Zweck |
|---|---|
| `GET /v1/summary[?force=1]` | Alles für die App: `recovery` (inkl. `parts`, `why`), `recommendation`, `muscles`, `sleep`, `load`, `bodyBattery`, `vitals`, `strength`, `history` (90 Tage), `status`, `settings`. `force=1` = Ziehen zum Aktualisieren (höchstens alle 90 s zu Garmin). |
| `GET/PUT /v1/settings` | `{ sportDays: [1,3], strengthPerWeek: 2 }` (0 = Mo … 6 = So) |
| `POST /v1/refetch` | Garmin-Daten (120 Tage) komplett neu laden |
| `GET /v1/ping` | Verbindungstest |
| `GET /v1/raw?days=7` | Rohdaten von Garmin + was daraus gelesen wurde (Testseite unter `/`) |
| `GET /v1/sessions?days=60` | gespeicherte Satzwerk-Einheiten (zur Kontrolle) |
| `POST /v1/weight` | Körpergewicht `{date, kg}` (kg `null` = löschen) oder `{entries:[{date, kg, ifMissing, src}]}` |
| `POST /v1/checkin` | Morgen-Check `{date, sore: {gruppe: 1–5}, pain: {stelle: 1–5}, bb, bbToday}` (ab Worker 1.8; ältere 1–2/1–3 werden umgerechnet); `soreX: {gruppe: 1–5}` (ab 2.32) = Muskelkater nicht vom Krafttraining, fehlt es, bleibt das Alte; `{xOnly: true, soreX}` = nur das; `{bbOnly: true, bb}` = nur „gestern Baseball?“ |
| `GET /v1/checkin?days=90` | Check-ins |
| `GET /v1/weight` | alle von Hand eingetragenen Gewichte |
| `PUT/GET /v1/coach` | Wochenbericht von Claude (`{v:1, id, title, summary, points, actions, built}`, max. 64 KB); GET → `{coach, prev}`. Format: Skill `satzwerk-wochenbericht` |
| `PUT/GET /v1/backup/satzwerk` | Satzwerk-Sicherung (Export-JSON, `app: 'satzwerk'`); vorige Fassung bleibt im Worker |

## Garmin-Abruf (sparsam)

- Ohne Ziehen höchstens alle 30 min, mit Ziehen höchstens alle 90 s, dazu morgens 2× per Cron vorab.
- Erster Abruf: 120 Tage (Basis + Verlauf) in 28-Tage-Stücken. Danach die letzten 3 Tage, einmal täglich 7 Tage.
- Endpunkte laut Garmins offiziellem Client `connect-personal-api-python` 1.0.0 (`formwerk-worker/src/garmin.js`).

## Körpergewicht und Sicherung (ab Satzwerk 3.11 / Worker 1.2)

- Eingetragen wird nur noch in **Formwerk** (Karte „Körpergewicht“). Garmin-Werte (falls in Garmin Connect gewogen) zählen
  auch, von Hand gewinnt am selben Tag. Satzwerk übernimmt die Werte aus `/v1/today` in `profile.bwLog` (nur ergänzen).
  Beim ersten Abgleich schickt Satzwerk sein bisheriges `bwLog` mit `ifMissing: true` (überschreibt nichts).
- Satzwerk sichert automatisch in den Worker (`Cloud` mit `cfg().worker`), wenn Formwerk verbunden ist und kein
  GitHub-Zugang eingerichtet ist. Gleicher Schutz wie bei GitHub: fehlen hier Trainings, die in der Sicherung liegen,
  wird nicht überschrieben.

## Körpergefühl (Worker 1.3, Formwerk 1.2, Satzwerk 3.12)

- Gruppen: `brust, lat, trapez, schultern, bizeps, trizeps, griff, rumpf, vorn, hinten, waden`.
- Schmerz-Stellen: `nacken, schulter, ellbogen, handgelenk, oberer_ruecken, unterer_ruecken, huefte, leiste, oberschenkel, knie, sprunggelenk, achilles`.
- Satzwerk zeigt `pain` im Training bei Übungen mit passendem `inj` (`FormwerkLink.painHint(ex)`) und auf der Formwerk-Karte.

## Vorschläge und Signale (Worker 1.6, Satzwerk 3.13)

`GET /v1/today` enthält zusätzlich:
- `signals`: `{stress: {flag, reasons}, deload: {suggest, count, reasons}}`
- `prefill`: `{tf: {en 0–2, sl 0–2, why}, week: {ans: {exh, fit, sleep, sore, pain, sport}, src}}` – Werte wie in Satzwerks
  Tagesform (Energie/Schlaf: 0 niedrig/schlecht, 1 normal/okay, 2 hoch/gut) und `E.CHECKIN`.
- `plan`: `{sportDays, baseballToday, strengthDays}` (0 = Mo … 6 = So).

## GET /v1/readiness?date=YYYY-MM-DD (Worker 2.7)
Kompakter Tageszustand für Satzwerk (ohne `date` = heute). Antwort:
`{ date, recovery (0–100|null), color ('green'|'yellow'|'red'|'none'), estimated, building, checkin (Morgen-Check da?), sick,
  sore: {gruppe: 1 leicht | 2 mittel | 3 stark}, pain: [{k, label, inj}], yesterdayBaseball, baseballSource ('uhr'|'eingetragen'|null),
  synced, watchLast, advice, status }`
Gruppen wie `GROUPS` (brust, lat, trapez – vor Worker 2.30 zusammen `ruecken`, wird weiter angenommen und zählt für beide –, schultern, bizeps, trizeps, griff, rumpf, vorn, hinten, waden). Schmerzbereiche im Morgen-Check:
schulter (inj shoulder), ellbogen (elbow), knie (knee), ruecken (lowback), sonstiges (ohne Zuordnung); ältere Bereiche bleiben gültig.
Gespeichert wird weiter auf der Skala 1–5 (Muskelkater leicht 2 / mittel 3 / stark 5, Schmerz ja = 3).

## Geldwerk-Erinnerungen (Worker 2.12)
Eigenes Push-Abo der Geldwerk-App (gleicher VAPID-Schlüssel `GET /v1/push/key`). Gespeichert werden nur Datum und kurzer Titel.
- `POST /v1/gw/subscribe {sub}` → `{ok, token, key}`; `POST /v1/gw/off` löscht Abo und Termine.
- `PUT /v1/gw/reminders {items:[{d:'JJJJ-MM-TT', t:'…'}]}` ersetzt alle Termine (max. 200, Titel max. 90 Zeichen, andere Felder werden verworfen).
- Täglich 8 Uhr (Cron `0 6,7 * * *`, nur der Lauf mit lokal 8 Uhr): fällige Termine von heute (und verpasste der letzten 3 Tage) als eine Mitteilung, Erledigtes wird entfernt.
- `GET /v1/gw/state?t=<token>` ohne Passwort: Text der letzten Mitteilung für den Service Worker. `POST /v1/gw/test`: Test-Mitteilung.


## Spätere Ergänzungen (Worker 1.1 – 2.24)

Alle unter `/v1/…` mit demselben Passwort-Kopf, Antworten JSON, Fehler `{error, message}`.

| Endpunkt | Zweck |
|---|---|
| `GET /v1/readiness[?date=]` | Tagesform für Satzwerks Tagesanpassung (müde Muskeln, Schmerz mit Stufe, Gefühl/Alkohol/Stress, Erholungsfarbe) |
| `GET /v1/today` | kleine Fassung von `summary` (Erholung, Empfehlung, Muskeln, Woche, Volumen-Signale, Gewicht) |
| `GET/PUT /v1/coach` | Wochenbericht von Claude (siehe oben) |
| `GET/POST /v1/inbox`, `POST /v1/inbox/done` | Nachrichten an den Trainer und seine Antworten |
| `PUT/GET /v1/backup/satzwerk` | Sicherung von Satzwerk (zwei Fassungen im Wechsel, max. 12 MB) |
| `GET /v1/push/key`, `POST /v1/push/subscribe`, `POST /v1/push/off`, `POST /v1/live`, `GET /v1/live/state?t=` | Web-Push für die Mitteilung im Training (Push ohne Text, der Service Worker holt ihn mit Token) |
| `PUT/GET /v1/mini`, `POST /v1/ride` | Mini-Einheit, Studio-/Rolle-Erinnerung, Rolle von Hand |
| `PUT/GET /v1/bed` | Bettzeiten der nächsten Nächte (nur Datum, Uhrzeit, Schlafdauer) und Erinnerung am Abend; `push` = Mitteilungen eingerichtet |
| `PUT/GET /v1/supp` | Supplement-Liste (nur Namen, Uhrzeit, Erledigt) und Erinnerung |
| `/v1/gw/…` | Erinnerungen der App Geldwerk (nur Datum + kurzer Titel) |

**Version prüfen:** `GET /v1/ping` liefert `worker` (z. B. `2.24.0`). Satzwerk (`formwerk-link.js`, `MIN_WORKER`) prüft das einmal am Tag und zeigt auf „Heute“ einen Hinweis, wenn der Worker älter ist als `2.21.0`. Beim Erhöhen von `MIN_WORKER` zuerst den Worker neu bauen lassen.

**Zeitpläne (seit 2.24):** `40 4,5 * * *` und `0 6,7 * * *` (nur der Lauf mit lokal 8 Uhr) holen Garmin wie bisher; `0,15,30,45 * * * *` prüft Erinnerungen und holt Garmin nur zwischen 05 und 12 Uhr Ortszeit.

**Tests:** `node formwerk-worker/test/sync.test.js` (Client `formwerk-link.js` gegen den echten Worker-Code: neu/geändert/gelöscht, > 50 Einheiten, offline, Abbruch, falsches Passwort, Versions- und Zeitplan-Prüfung).
- 2.27: `insights.sleepPerf` rechnet über bis zu 365 Tage (Cache `ins:sp` je Tag, verworfen bei neuen/gelöschten Einheiten).
- 2.26: `insights.loadSpike` = `{enough, acute, chronic, ratio, level: normal|spike|low}` (7 Tage gegen Wochenschnitt der 28 davor, nur Anzeige in Formwerk 1.29).
- 2.25: `/v1/summary` liefert zusätzlich `insights.sleepPerf` = `{sessions, sleep:{n, cut, enough, nLow, nHigh, diffPct, clear}, hrv:{…}}` (Satzleistung nach Nächten unter/über dem persönlichen Median, erst ab 6 Einheiten je Hälfte; nur Anzeige in Formwerk 1.28).
- 2.29: `insights.recCheck` = `{enough:false, n, need:15, perLevel:4, levels:[{k:low|mid|high, n}], skipped}` bzw. `{enough:true, n, need, skipped, verdict:good|some|none, rho, diffPct, levels:[{k, n, pct}], singles:[{k:sleep|rhr|hrv|bb|feel, n, enough, level}], best}`
  (Erholung am Trainingstag ↔ Leistung, nur Anzeige in Formwerk 2.4). Cache `ins:sp` mit Rechen-Version, verworfen auch beim Morgen-Check.
