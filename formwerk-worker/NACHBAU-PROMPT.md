# Prompt: Erholungs-App nachbauen (Grundgerüst Formwerk)

So benutzen: neues, leeres Repository anlegen, Claude Code darin starten, die fünf Angaben unten ausfüllen und alles ab
der Linie einfügen. Garmin-Schlüssel und Passwort nie in den Chat oder ins Repository schreiben, nur bei Cloudflare als Secret.

---

Baue mir eine persönliche Erholungs-App wie Whoop, aber mit den Daten meiner Garmin-Uhr und Schwerpunkt Krafttraining.
Am Ende soll das komplette Grundgerüst laufen: Server, App, Tests und eine Einrichtungs-Anleitung für das iPhone.

**Meine Angaben**
- Name der App: `[z. B. Formwerk]` – Kurzform in Kleinbuchstaben: `[formwerk]` (unten `APP` genannt)
- Adresse der App (GitHub Pages): `https://[github-name].github.io/[repository]/`
- Zeitzone: `[Europe/Berlin]`
- Krafttraining pro Woche (Ziel): `[2]`
- Trainings-App, die Einheiten schickt: `[keine / Name]`

**Arbeitsweise**
- Zeig mir zuerst einen Plan mit höchstens 15 Zeilen und warte auf mein OK. Danach baue alles ohne Zwischenfragen fertig, in dieser
  Reihenfolge: Rechenmodell mit Tests → Garmin-Abruf → Server → App → Anleitung.
- Nimm Formeln und Zahlen genau so, wie sie hier stehen. Fehlt etwas, wähle die einfachste Lösung und nenne sie am Ende.
- Garmin-Adressen nicht raten: nur die aus Abschnitt 3 benutzen. Garmin-Feldnamen sind nicht dokumentiert, deshalb tolerant lesen.
- Melde nichts als fertig, was du nicht geprüft hast. Was erst mit meinem Garmin-Schlüssel prüfbar ist, sag ausdrücklich dazu.

## 1. Aufbau

- **Server:** Cloudflare Worker (kostenloser Plan), JavaScript-Module, ohne Bibliotheken. Speicher: ein Durable Object mit SQLite
  (`new_sqlite_classes`, in `wrangler.jsonc`), benutzt über `ctx.storage.get/put/list/delete`, höchstens 100 Schlüssel je Aufruf.
- **App:** PWA in reinem HTML/CSS/JavaScript, ohne Framework, ohne Build-Schritt, ohne Bibliotheken. Läuft auf GitHub Pages.
- **Gerechnet wird nur im Server.** Die App zeigt an und schickt Eingaben.
- **Zwei Secrets**, nur im Cloudflare-Dashboard: `GARMIN_API_KEY`, `APP_PASSWORD`. Variablen in `wrangler.jsonc`: `ALLOWED_ORIGIN`
  (nur Protokoll + Host, ohne Pfad), `TZ`.
- Keine medizinischen Aussagen oder Diagnosen. Keine persönlichen Gesundheitswerte im Repository, auch nicht in Tests.

```
app/      index.html  style.css  app.js  sw.js  manifest.webmanifest  Icons (SVG + PNG 180/192/512)
worker/   wrangler.jsonc  package.json  src/{index,garmin,normalize,model,page}.js  test/{model,worker}.test.js
docs/     Kopie von app/ für GitHub Pages
CLAUDE.md (Regeln für spätere Sitzungen)   EINRICHTEN.md   SCHNITTSTELLE.md
```

## 2. Datenmodell (Schlüssel im Durable Object)

| Schlüssel | Inhalt |
|---|---|
| `d:<Datum>` | Garmin-Tag `{date, hrv, rhr, sleep:{total,deep,light,rem,awake,score,start,end,local}, steps, stress, bbHigh, bbLow, bbNow, bbCurve, syncedUntil, noMeasureMin, gKg}` (Schlaf in Sekunden) |
| `a:<Datum>` | Aktivitäten `[{id, date, time, name, type, dur, avgHr, maxHr, zones:[5 × Sekunden]}]` |
| `s:<ID>` | Kraft-Einheit `{id, date, start, end, name, sig, exercises:[{id, name, muscles:{primary, secondary}, sets:[{reps, kg, sec, rir}]}]}` |
| `c:<Datum>` | Morgen-Check `{date, sore:{gruppe:1–5}, pain:{stelle:1–5}, feel:1–3, alc, stress, sick, sleepEst:{h,q}}` |
| `w:<Datum>` | Gewicht `{date, kg}` |
| `settings`, `meta`, `hr`, `garmin:token` | Einstellungen, Abruf-Stand, Ruhe-/Maximalpuls, Garmin-Token |

Datum immer `JJJJ-MM-TT` in Ortszeit (`TZ`, per `Intl.DateTimeFormat`), Zeitpunkte in ms (UTC). Tage nur auf Datumstext mit 12 Uhr UTC
addieren (Sommerzeit). Alle Eingaben prüfen und begrenzen: unbekannte Muskeln/Gruppen verwerfen, Texte kürzen, Datum in der Zukunft ablehnen,
Gewicht 25–300 kg.

## 3. Garmin (Garmin Connect Personal API, nur lesen)

Basis `https://personal.connectapi.garmin.com`. Vorlage ist Garmins offizieller Client `garmin/connect-personal-api-python`; prüfe dort kurz,
ob die Pfade noch stimmen.

- **Token:** `POST /personalapitoken-service/personal-api/personal-api-key/token` mit `Authorization: ApiKey <GARMIN_API_KEY>` → Antwort ist ein JWT als
  reiner Text. Speichern, mit 1 h Puffer vor `exp` erneuern. Alle Abrufe mit `Authorization: Bearer <JWT>`; bei 401 einmal neues Token und wiederholen.
- **Pfade** (`a`/`b` = von/bis, `d` = Tag):
  - `/hrv-service/hrv/daily/{a}/{b}` und `/hrv-service/hrv/{d}`
  - `/sleep-service/sleep/dailySleepSummariesByDate?startDate={a}&endDate={b}` und `/sleep-service/sleep/dailySleep?date={d}`
  - `/usersummary-service/v2/dailysummaries?startDate={a}&endDate={b}`
  - `/wellness-service/wellness/bodyBattery/reports/daily?startDate={a}&endDate={b}`
  - `/usersummary-service/stats/stress/daily/{a}/{b}` und `/usersummary-service/stats/steps/daily/{a}/{b}` (nur, wenn die Tageswerte sie nicht enthalten)
  - `/activitylist-service/activities/search/activities?start=0&limit=100&startDate={a}&endDate={b}`
  - `/biometric-service/heartRateZones/v2` (1× am Tag), `/weight-service/weight/range/{a}/{b}?includeAll=true` (optional, Fehler ignorieren, Werte in Gramm)
- **Zeiträume** immer in Stücke zu 28 Tagen teilen. Erster Abruf 120 Tage, danach die letzten 3 Tage, einmal täglich 7 Tage.
- **Sparsam:** beim Öffnen höchstens alle 30 min; fehlt heute noch Schlaf oder HRV, schon nach 3 min; beim Ziehen höchstens alle 90 s. Nie zwei Abrufe gleichzeitig.
  Cron morgens `40 4,5 * * *` (UTC), Cron-Abruf nur, wenn der letzte ≥ 20 min her ist.
- **Teil-Ausfälle:** jeder Abruf einzeln abgesichert; fällt einer aus, die übrigen speichern und den Fehler in `meta` merken
  (Art: `key` bei 401/403, `rate` bei 429, sonst `partial`/`other`). Vorhandene Werte nie mit leeren überschreiben. Aktivitäten im abgefragten Zeitraum
  ersetzen (gelöschte verschwinden), aber nur, wenn ihr Abruf geklappt hat.
- **`NORM_VERSION`** im Code: wird sie erhöht, lädt der Server alles einmal neu.

Feldnamen, die vorkommen (erster Treffer zählt, `null`/leer überspringen; Listen direkt oder im ersten passenden Array-Feld suchen):
- Datum: `calendarDate`, `date`, `summaryDate`, `dailySleepDTO.calendarDate`, `hrvSummary.calendarDate`
- HRV (auch in `hrvSummary`): `lastNightAvg`, `lastNightAverage`, `avgOvernightHrv`
- Schlaf (auch in `dailySleepDTO`): `sleepTimeSeconds`, `sleepTimeInSeconds`, `totalSleepSeconds`; `deepSleepSeconds`, `lightSleepSeconds`, `remSleepSeconds`, `awakeSleepSeconds`;
  Wert `sleepScores.overall.value`, `sleepScore.value`, `sleepScore`, `overallSleepScore`; Zeiten `sleepStartTimestampLocal`/`sleepEndTimestampLocal`, sonst `…GMT`.
  Achtung: „Local“-Zeitstempel sind Ortszeit als UTC-Millisekunden → `local: true` merken und mit Zeitzone UTC anzeigen.
- Tageswerte: `heartRate.restingValue`/`restingHeartRate`; `movement.steps.value`/`totalSteps`; `stress.avgLevel`/`averageStressLevel` (negativ = keine Angabe);
  `bodyBattery.maxValue|minValue|latestValue` oder `bodyBatteryHighestValue|LowestValue|MostRecentValue`;
  `wellnessChronology.endTimestampLocal` (= `syncedUntil`), `stress.uncategorizedDurationInMillis` (→ `noMeasureMin`)
- Body-Battery-Verlauf: `bodyBatteryValuesArray` (auf höchstens 48 Punkte kürzen)
- Aktivität: `activityId`, `startTimeLocal`, `activityName`, `activityType.typeKey`, `duration`, `averageHR`, `maxHR`, `hrTimeInZone_1…5`
- Pulszonen: Eintrag mit `sport: 'DEFAULT'` → `maxHeartRateUsed`, `restingHeartRateUsed`

## 4. Rechenmodell (`model.js`, reine Funktionen ohne Speicher und ohne Netz)

**Erholung 0–100**
- Basis = die 30 Tage vor heute, ohne kranke Tage. HRV als `ln(HRV)` mit Mittelwert und Streuung (Stichprobe, mind. 0,05); Ruhepuls mit Streuung mind. 1,5.
  Ab 10 Werten Ausreißer über 2,5 Streuungen weglassen (Streuung dafür mind. 0,08 bei ln-HRV, 1,5 bei Ruhepuls).
- Ruhepuls zählt nur an Tagen, an denen auch Schlaf oder HRV gemessen wurde (sonst ist er ein zu hoher Tageswert).
- z → Punkte: `100 / (1 + e^-(0,9 + 1,2·z))`. HRV: `z = (ln heute − Mittel)/Streuung`; Ruhepuls umgekehrt: `z = (Mittel − heute)/Streuung`.
- Schlafbedarf = 30-Tage-Schnitt, begrenzt auf 7–9 h (unter 5 Nächten: 8 h).
  Schlafpunkte = `100 · (0,65 · min(1, Dauer/Bedarf)^1,5 + 0,35 · Qualität/100)`. Qualität = Garmin-Schlafwert, sonst `(Tief + REM)/Gesamt/0,4 · 100` (höchstens 100), sonst 70.
- Gewichte HRV 50 %, Ruhepuls 25 %, Schlaf 25 %. Ohne HRV: Ruhepuls und Schlaf je 50 %. Ohne Schlaf: HRV und Ruhepuls auf 100 % hochrechnen. Nur Schlaf allein ergibt keinen Wert.
- Grün ≥ 67, Gelb 34–66, Rot < 34. Unter 5 Basis-Nächten „Basis wird aufgebaut“ (kein Wert), unter 14 „vorläufig“.
  Fehlt nur die heutige Nacht: „Warte auf die Nacht“, nicht „Basis wird aufgebaut“.
- Dazu „Warum“: je Baustein ein kurzer Satz mit Wert und Basis, stärkster Einfluss zuerst. Body Battery nur anzeigen, nie einrechnen.

**Fehlende Nacht:** Grund erkennen – bis nach 6 Uhr synchronisiert und ≥ 180 min ohne Messung = „nicht getragen“; synchronisiert, aber kein Schlaf = „nicht erkannt“; sonst „noch nicht synchronisiert“.
Bei den ersten beiden schätzen: letzte bis zu 3 gemessene Tage aus 7 Tagen, gewichtet 3:2:1; mit eigener Schlafangabe (Stunden, schlecht 40/okay 70/gut 90) 60 % Schnitt + 40 % Angabe. Als „geschätzt“ kennzeichnen.
Teilnacht (< 80 % des üblichen Schlafs und ≥ 90 min ohne Messung): Garmin-Schlaf nicht werten.

**Belastung 0–100**
- TRIMP je Aktivität: Minuten in Zone 1–5 × 1–5. Ohne Zonen: `Minuten · x · 0,64 · e^(1,92x)` mit `x = (Schnittpuls − Ruhe)/(Max − Ruhe)`. Ohne Puls: Minuten × 1,5.
- Plus Schritte: 1,2 je 1000 Schritte über 3000. Tageswert = `100 · (1 − e^(−TRIMP/220))`.
- Verhältnis: Tagesschnitt der letzten 7 Tage durch Tagesschnitt der letzten 28 Tage; über 1,5 = deutlich mehr als gewohnt. Erst ab Schnitt > 5 anzeigen.

**Muskel-Ermüdung 0–100**
- Reiz je Satz nach Reserve (Wiederholungen bis zum Versagen): 0 → 1,15 · 1 → 0,95 · 2 → 0,85 · 3 → 0,7 · 4 → 0,55 · ab 5 → 0,4 · unbekannt → 0,8. Hauptmuskel voll, mitbeteiligter halb.
- Abklingen `e^(−Stunden/τ)` ab Trainingsende; 5 volle Sätze = 100 %. Ab 55 % ermüdet, ab 25 % teilweise, darunter erholt; `readyIn` = Stunden bis unter 25 %.
- τ in Stunden: quads, hams, lowback 40 · glutes 36 · chest 32 · lats, upperback 30 · fdelt 26 · sdelt, rdelt, biceps, triceps 24 · calves 22 · forearms, abs, obliques 20.
- Gruppen (es zählt der müdeste Muskel): Brust `brust` · Latissimus `lat` · Trapez `trapez` (upperback) · Schultern `schultern` · Bizeps `bizeps` · Trizeps `trizeps` · Unterarme `griff` ·
  Rumpf `rumpf` (abs, obliques, lowback) · Beine vorn `vorn` (quads) · Po & Beinbeuger `hinten` · Waden `waden`.
- Sport aus Garmin zählt mit (Reiz je 60 min × Intensität, begrenzt 0,4–1,4 aus `TRIMP je Minute / 2,5`; Kraft immer 1):
  Rad quads 1,4, glutes 0,8, calves 0,5 · Laufen calves 1,2, hams 0,8, quads 0,8, glutes 0,6 · Wandern quads 0,6, calves 0,6, glutes 0,4 ·
  Krafttraining nur auf der Uhr chest 2,2, lats 2, upperback 1,6, fdelt 1,2, sdelt 0,6, biceps 1,2, triceps 1,2, quads 2,2, glutes 1,8, hams 1,2, abs 1.
  Krafttraining von der Uhr nicht doppelt zählen, wenn am selben Tag eine Einheit mit höchstens 3 h Abstand vorliegt.
- Morgen-Check hebt die Gruppe an: Muskelkater 1–5 → mindestens 25/35/50/70/85 %, Schmerz 1–5 → mindestens 20/35/55/70/85 %.

**Empfehlung** (in dieser Reihenfolge)
1. Krank → „Krank – Pause“. 2. Starker Schmerz (≥ 4) → Pause. 3. Heute schon Kraft → „Kraft erledigt“. 4. Rot → „Pause“.
5. Sonst Grün = „Kraft voll“, Gelb = „Kraft leicht“ (Sätze wie geplant, nicht steigern). Ohne Farbe: Schlaf ≥ 80 % des Bedarfs = voll, sonst leicht.
6. Eine Stufe leichter: Schlaf < 60 %, oder < 75 % und auch eine der zwei Nächte davor < 75 %; ebenso Belastungsverhältnis > 1,5. Eine einzelne kurze Nacht gibt nur einen Hinweis.
7. Letzte Einheit < 48 h her und ≥ 2 Gruppen ermüdet → „Kraft-Pause“. 8. ≥ 10 Tage ohne Kraft → „Wiedereinstieg“ (etwa ⅔ der Sätze).
9. Gefühl „fit“ hebt „leicht“ auf „voll“ (nie bei Rot), „schlapp“ senkt „voll“ auf „leicht“. Alkohol gestern: heute nicht steigern. Stress: nur Hinweis.
Ausgabe: `level`, `title`, `text`, `good` (erholte Gruppen ohne Schmerz ab 2), `tired`, `notes`, `week {done, goal}`. Schmerz an 3 von 5 Tagen (≥ 2) → Hinweis „abklären lassen“.

**Woche:** Krafttage gegen Ziel, Radfahrten ≥ 10 min gegen Ziel (Standard 3), Schritte = Schnitt der letzten 7 vollen Tage gegen Ziel (Standard 7500). Woche beginnt montags.
**Gewicht:** von Hand geht vor Garmin; Trend = Schnitt der letzten 7 Tage gegen die 7 davor in %.

## 5. Schnittstelle

Alles unter `/v1/…` nur mit `Authorization: Bearer <APP_PASSWORD>` (Vergleich über SHA-256 ohne frühen Abbruch, bei falschem Passwort 800 ms warten, dann 401; fehlt das Secret, 503).
CORS nur für `ALLOWED_ORIGIN`, Antworten `Cache-Control: no-store`, Fehler als `{error, message}`.

| Anfrage | Zweck |
|---|---|
| `GET /v1/ping` | Verbindungstest mit Version, ob ein Garmin-Schlüssel da ist (nie der Schlüssel selbst), Abruf-Stand |
| `GET /v1/summary[?force=1]` | alles für die App: `recovery`, `recommendation`, `muscles`, `sleep`, `load`, `bodyBattery`, `vitals`, `week`, `weight`, `checkin`, `history` (90 Tage), `status`, `settings` |
| `GET /v1/today` | kleine Fassung für andere Apps |
| `POST /v1/sessions` | `{sessions:[…], deleted:[ids]}`, höchstens 200; gleiche ID ersetzt; Antwort `have {id: sig}` der letzten 60 Tage, damit die andere App nur Neues schickt. Älter als 400 Tage löschen |
| `GET/POST /v1/checkin`, `GET/POST /v1/weight`, `GET/PUT /v1/settings` | Morgen-Check, Gewicht (`kg: null` löscht), Ziele |
| `POST /v1/refetch` | Garmin komplett neu laden |
| `GET /v1/raw?days=7` | Rohdaten und was daraus gelesen wurde |

Unter `/` liegt eine Testseite: Passwort eingeben, 7 Tage laden, oben Tabelle „Was die App daraus liest“, unten Rohdaten je Abruf mit grün/rot. Damit passen wir das Auslesen an meine Uhr an.
Schreibe `SCHNITTSTELLE.md` mit Beispiel für `POST /v1/sessions`, damit sich jede Trainings-App anschließen lässt.

## 6. App

**Erster Start:** Server-Adresse + Passwort → „Verbinden“ (prüft `/v1/ping`). Beides nur in `localStorage`, alle Schlüssel mit Präfix `APP_`; nie `localStorage.clear()`.
Danach sofort die zuletzt geladenen Werte zeigen und im Hintergrund auffrischen; beim Zurückkehren in die App neu laden; Ziehen zum Aktualisieren.

**Vier Reiter unten:**
1. **Übersicht:** Morgen-Check ganz oben, solange er offen ist → Ring mit Erholung (Tipp öffnet „Warum?“) → Empfehlung mit „Gut“/„Schonen“ und höchstens 2 Hinweisen →
   vier Kacheln Schlaf, HRV, Belastung, Ruhepuls mit kleiner Verlaufslinie → diese Woche (Kraft, Rad, Schritte) → Muskelgruppen mit Balken und „bereit in … h“ → Gewicht.
2. **Analyse:** 7/30/90 Tage; Diagramme als SVG für Erholung, HRV, Ruhepuls, Schlaf, Belastung, Gewicht. Lücken bleiben Lücken, nicht verbinden.
3. **Schlaf:** letzte Nacht mit Phasen und Zeiten, Vergleich zum Bedarf; ab 5 Nächten „Heute ins Bett bis“ = übliche Aufwachzeit (Median, Werktag/Wochenende getrennt) − Bedarf − 15 min.
4. **Mehr:** Ziele, Darstellung Dunkel/Hell/Automatisch, Formeln in einfachen Worten, Verbindung, „Garmin neu laden“, Version.

**Morgen-Check:** großer Knopf „Alles gut“; sonst Muskelkater 0–5 je Gruppe, Schmerz ja/nein (Schulter, Ellbogen, Knie, Rücken, Sonstiges; ja = 3), Gefühl schlapp/normal/fit, Alkohol, Stress, krank. Danach nur noch eine Zeile, änderbar.
Schulter betrifft Schultern und Brust, Ellbogen Bizeps/Trizeps/Unterarme, Knie Beine vorn, Rücken Latissimus/Trapez/Rumpf/hinten.

**Zustände, die sauber aussehen müssen:** noch keine Daten, Basis im Aufbau, Nacht fehlt noch, geschätzt, offline mit alten Werten (Stand anzeigen), Passwort falsch, Garmin-Schlüssel abgelaufen (mit Anleitung), Uhr > 14 h nicht synchronisiert.
Eine Eingabe erst als gespeichert melden, wenn der Server sie bestätigt hat; sonst Eingabe behalten und Fehler zeigen. Texte von außen immer escapen.

**Aussehen (iPhone, eine Hand):** dunkles Navy `#050913`, Karten mit leichtem Verlauf und feiner Linie, Akzent `#2F7BFF`, Grün `#34DFA0`, Gelb `#FFB547`, Rot `#FF6B7D`; heller Modus nur über CSS-Variablen.
Schrift Inter mit gleich breiten Ziffern, Karten 22 px rund, Tippflächen ≥ 44 px, Eingabefelder ≥ 16 px (sonst zoomt iOS), Sicherheitsabstände `env(safe-area-inset-*)`. Fenster von unten; dabei scrollt nur das Fenster.
Die ganze Seite scrollt, kein fester Rahmen in Fensterhöhe. `prefers-reduced-motion` beachten. Kurze deutsche Texte ohne Fachwörter, keine Emojis.

**Service Worker:** eigene Dateien „Cache zuerst, im Hintergrund auffrischen“, Cache-Name `APP-v1` bei jedem Update hochzählen, nur eigene Caches löschen, Server-Antworten nie cachen.

## 7. Prüfen (alles muss bestehen)

Schreibe Tests ohne Bibliotheken (`node test/model.test.js`, `node test/worker.test.js`) mit erfundenen Daten. Kontrollwerte:
- z = 0 / −1 / −2 / +1 → 71 / 43 / 18 / 89 Punkte.
- TRIMP 0 / 50 / 110 / 220 / 440 → Belastung 0 / 20 / 39 / 63 / 86. Zonen 10/20/20/10/0 min → TRIMP 150. 60 min bei Puls 130 (Ruhe 50, Max 190) → 65,7. 10 000 Schritte allein → 8,4.
- 5 Sätze Brust mit Reserve 1, Trizeps mitbeteiligt: sofort 95 % / 48 %, nach 24 h 45 % / 17 %, nach 48 h 21 % / 6 %.
- 20 Vortage, von gestern rückwärts abwechselnd HRV 55/Puls 50 und HRV 65/Puls 54, immer 8 h Schlaf mit Wert 80. Heute:
  HRV 60, Puls 52, 8 h, Wert 80 → **77 grün** · HRV 50, Puls 56, 6 h, Wert 60 → **29 rot** · ohne HRV, Puls 52, 8 h, Wert 80 → **82** · nur 4 Vortage → „Basis wird aufgebaut“.
- Server mit nachgebautem Speicher und nachgebautem Garmin: ohne/falsches Passwort 401, Sperrzeiten beim Abruf, ein ausgefallener Garmin-Abruf löscht nichts, 401 von Garmin holt genau einmal ein neues Token,
  Einheit neu/geändert/gelöscht, Morgen-Check verändert Muskelgruppen und Empfehlung, Sommerzeit-Wechsel.
- App mit Playwright und nachgebauten Server-Antworten bei 390 und 375 px, hell und dunkel, alle Reiter und alle Zustände aus Abschnitt 6: keine Programmfehler, kein seitliches Scrollen, nichts überlappt. Sieh dir die Bilder selbst an.

## 8. Zum Schluss

- `EINRICHTEN.md` Schritt für Schritt nur mit dem iPhone: Garmin-Schlüssel erstellen (`connect.garmin.com/app/settings/personalApiToken`, längste Gültigkeit, wird nur einmal angezeigt) → Cloudflare-Konto →
  Worker aus GitHub bauen lassen (Root directory `worker`, Deploy command `npx wrangler deploy`) → beide Secrets setzen → Testseite prüfen → GitHub Pages auf `/docs` stellen → App zum Home-Bildschirm.
- `CLAUDE.md` mit Aufbau, festen Regeln (gespeicherte Felder nie umbenennen oder löschen, Secrets nie ins Repository, Cache-Nummer und Version bei jedem Update erhöhen) und den Prüfbefehlen.
- Sag mir kurz: was läuft und geprüft ist, was erst mit meinem Schlüssel prüfbar ist und was ich jetzt am iPhone tun muss.

**Noch nicht bauen, aber den Aufbau dafür offen halten:** Mitteilungen (Web-Push), 3D-Muskelfigur, Supplement-Liste, feste Sportzeiten, Lernen der Ermüdung aus dem Morgen-Check, Langzeit-Auswertungen, Wochenbericht, verschiebbare Kacheln.
