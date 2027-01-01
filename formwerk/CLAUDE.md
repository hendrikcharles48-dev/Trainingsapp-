# Formwerk – Hinweise für Claude (Ordner `formwerk/` und `formwerk-worker/`)

Wird nur geladen, wenn in diesem Ordner gearbeitet wird. Allgemeine Satzwerk-Regeln stehen in der CLAUDE.md im Repo-Wurzelordner.
Wichtig beim Deploy: `CLAUDE.md` nie nach `docs/formwerk/` kopieren.

**Offene Schritte (Einrichtung Cloudflare/Garmin, Anpassung an echte Daten): `formwerk/OFFEN.md` – zuerst lesen und den Nutzer erinnern.**
Whoop-Alternative für die Garmin Vivoactive 5, Fokus Krafttraining. Erholung (HRV 50 %, Ruhepuls 25 %, Schlaf 25 % gegen die
eigene 30-Tage-Basis, Body Battery nur Anzeige), Belastung (Zonen-TRIMP aus Garmin-Aktivitäten), Muskel-Ermüdung aus Satzwerk,
Empfehlung (Baseball-Zeiten einstellbar, 2× Kraft/Woche). Keine medizinischen Aussagen.
- Rechnen nur im Worker: `formwerk-worker/src/model.js` (Formeln dort dokumentiert), Garmin-Auslesen tolerant in `normalize.js`,
  Endpunkte in `garmin.js` (aus Garmins offiziellem Python-Client, nicht raten). Nach Änderungen an `normalize.js`
  `NORM_VERSION` in `src/index.js` erhöhen (lädt Garmin einmal neu). Tests: `node formwerk-worker/test/model.test.js`.
- Worker: Cloudflare Workers Builds (Root `formwerk-worker/`, Name `formwerk`), Speicher Durable Object (SQLite, keine KV-ID nötig).
  Secrets `GARMIN_API_KEY`, `APP_PASSWORD` nur im Dashboard – nie ins Repo. Einrichtung: `formwerk-worker/EINRICHTEN.md`.
- Schnittstelle: `formwerk/SCHNITTSTELLE.md`. Satzwerk-Seite NUR in `formwerk-link.js` (Abgleich über Prüfsummen, Karte auf
  „Heute“, Fenster `SHEETS.formwerk`, Einstellungen → Daten). In `app.js` nur Aufrufe über `FW` (`FW.changed()` in
  `Store.saveWorkout/deleteWorkout`, `FW.init` in `boot`, `FW.card()` in `homeView`). Speicher `satzwerk.formwerk*`.
- Körpergewicht (Satzwerk 3.11): Eingabe nur in Formwerk (Worker `w:<Datum>`, Garmin-Gewicht `gKg`), Satzwerk übernimmt per
  `syncWeight` in `bwLog` (nur ergänzen) und blendet seine Gewichtseingabe aus, solange Formwerk verbunden ist (`FW.configured()`).
- Automatische Sicherung: ohne GitHub-Zugang sichert Satzwerk über den Worker (`Cloud.cfg()` → `{worker:true}`, `Cloud.where()`,
  `FW.backupPut/backupGet`, Worker `bk:satzwerk` mit zwei Fassungen). Ausschalten setzt `cloudState.wOff`.
- Körpergefühl (Formwerk 1.2/Worker 1.3, ab Worker 1.8 Skala 1–5 für beides, Nutzerwunsch): Morgen-Check `c:<Datum>` (`v: 5`; ältere
  Einträge mit 1–2/1–3 rechnet `normCheckin` beim Lesen um, gespeichert bleibt alles), `bb` Baseball gestern,
  `partial` = nur Baseball-Frage). Stufe 1 `applySoreness`/`applyPain` (Schmerz ab 2 schonen, ab 4 Pause, ≥ 2 an 3 von 5 Tagen → „abklären lassen“, keine Diagnose),
  Stufe 2 `calibrate` (Faktor je Gruppe für Kraft `s` und Baseball `b`, ab 4 Tagen, 0,6–1,8), Stufe 3 `insights` (Muster 6 Wochen,
  gute Kraft-Tage). Satzwerk: `FW.painHint(ex)` im Training über `ex.inj`.
- Baseball (Nutzerwunsch 15.11.): feste Zeiten in Mehr (`settings.sportDays` + `sportTimes[tag] = {from, dur, since}`) zählen ab `since`
  automatisch (`baseballDay`/`withCheckinBaseball`), abwählbar über „Heute Baseball“ (`bbToday:false`) bzw. am Morgen danach „Gestern Baseball“
  (`bb:false`). Ohne feste Zeiten: antippen. Uhr-Aktivität zählt immer (Schalter dann fest „(Uhr)“). Standard: keine festen Zeiten.
- Signale (Worker 1.6): `physio` – Stresszeichen heute (Atemfrequenz/SpO2 aus dem Schlaf, Ruhepuls, HRV gegen Basis → „Locker bleiben“,
  keine Diagnose) und Deload-Melder (7 Tage: HRV, Ruhepuls, Erholung, Morgen-Checks; ab 2 Zeichen). `prefillFor` liefert Vorschläge.
- Wochenbericht (Satzwerk 3.14, Worker 1.7): geplante Aufgabe sonntags → Skill `satzwerk-wochenbericht` → `tools/coach.js`
  (`facts`/`check`/`custom`, lädt engine.js in Node) → `PUT /v1/coach` (Worker `coach` + `coachPrev`). Satzwerk holt `GET /v1/coach`
  (`FW.coach()`, `refreshCoach`, höchstens alle 3 h, Speicher `satzwerk.formwerkCoach`), Karte `coachCard()` auf Heute (bis „Gelesen“)
  und unter Fortschritt, Fenster `SHEETS.coach`. Aktionen `swap|sets|rr|deload` nur per Tipp (`coachYes`, vorher
  `Backup.snapshot('vor-wochenbericht')`, Plan wird `edited`), Antworten in `profile.coachDone[id] = {seen, closed, a:{id:'ok'|'no'}}`.
- Satzwerk nutzt Formwerk (3.13, nur Vorschläge, Nutzer bestätigt): Tagesform-Fenster vorausgefüllt (`FW.tfPrefill`, Hinweis „Vorausgefüllt
  aus Formwerk“), Wochen-Check-in vorausgefüllt (`FW.weekPrefill`, nur „diff“ bleibt offen), `deloadNeeded` = Leistung ODER Formwerk-Signale
  (2 Zeichen oder 1 + fallende Leistung), Baseball-Tage aus Formwerk (`sportDaysEff()`, `FW.plan().baseballToday`), gute Kraft-Tage in der
  Wochenleiste (`.wd.good`). Ohne Formwerk alles wie vorher.
- Bereit-Training (Satzwerk 3.16, Worker 2.4, Nutzerwunsch 18.11.): `/v1/today` liefert `muscles` (Status je Gruppe + Muskel-Schlüssel `m`),
  `FW.readiness()` → `{muscles (müde), partial, inj (Schmerz ≥ 2)}`. `E.readyDay(day, loc, profile, plan, block, plans)` ersetzt Übungen mit müdem
  Hauptmuskel durch Übungen für bereite Muskeln (gleiche Rolle/Sätze; Favoriten +8, aus eigenen Plänen +3, wenig Wochensätze bevorzugt), Plan bleibt
  unverändert. Heute-Karte zeigt Hinweis, Tagesform-Fenster Auswahl „Für heute empfohlen“/„Dein Plan“ (`s.mode`), „Andere Einheit“ zeigt „x von y bereit“.
  Zählt nur als Plan-Tag, wenn ≥ Hälfte der Übungen bleibt (sonst `dayIdx: null`, Tag bleibt dran). Ort Zuhause/Studio bleibt gespeichert (`settings.homeLoc`).
- Pläne pro Ort (Satzwerk 3.18, Nutzerwunsch 18.11.): `plan.place` `'home'|'gym'` (ohne = alter Plan für beide Orte, `locs` beide),
  `profile.planBy = {home, gym}` = aktiver Plan je Ort; `profile.plan/planId` = Plan des gewählten Orts (`curLoc()`). Schalter Zuhause/Studio
  (`switchLoc`) wechselt Ort UND Plan (Heute, Plan, „Andere Einheit“). Neue Pläne/Vorlagen/Kopien bekommen den aktuellen Ort (`onlyLoc`).
  Pläne-Fenster nach Ort gruppiert („Neuer Plan für …“ = `planNewAt`), Plan-Menü „Gilt für“ (`planPlace`) und Aufteilen (`splitPlan`:
  zwei Pläne „… Zuhause“/„… Studio“, alter bleibt, vorher Sicherung `vor-aufteilen`). Karte `splitCard` bis `seen.splitAsk`; kein Plan für den
  Ort → `noPlanCard`. Plan übernehmen/Bereit-Training wirken nur auf den Plan des Orts.
- Volumen lernen (Satzwerk 3.19 / Worker 2.5, Nutzerwunsch 18.11.: Regeneration ist sein Engpass, trainiert zurzeit nur im Studio):
  `/v1/today.vol` = `volumeSignals` (rec7/rec28, Muskelkater 1–2 Tage nach jeder Einheit je Gruppe `sore`/`soreN`, Schmerz 14 Tage), `FW.volSignals()`.
  `E.learnVolume(plan, profile, {workouts, fw})` → Ziel je Muskel (`plan.learn.T`, Regeln im Kommentar dort; bei viel Muskelkater/knapper Erholung
  nie über das jetzige Plan-Volumen) + Reserve je Plan (`plan.learn.rir` 0/1, in `prescription` addiert). `volTargets(profile, plan)` nimmt `learn.T`.
  `weeklyLearn()` (4 s nach dem Start, einmal pro Woche `learn.wk`, aktive Pläne je Ort, nicht im Deload, `learn.auto !== false`):
  `learnPlan` → `balancePlan(plan, profile, Ts, 1, {maxNew: 1})` mit Schritt-Zielen (±2 zum jetzigen Volumen), Sicherung `vor-volumen`,
  `learn.last {ch, undo}` → Karte `volLastCard` (OK/Warum?/Rückgängig). Neuer Plan startet mit dem Durchschnitt (`avgLearn`).
  Plan-Ansicht unten: Karte „Volumen & Erholung“ (`volumeCard`: Ziel je Muskel + Begründung, Schalter, „Plan ausbalancieren“, „Neu berechnen“).
  Tipp auf einen Plan in „Pläne“ öffnet ihn (`planGo`); Umbenennen/Ort/Kopieren/Löschen über „⋯“ → „Diesen Plan bearbeiten“.
- Einheit als eigene Seite (Satzwerk 3.20, Nutzerwunsch 18.11.): Planübersicht listet Einheiten (`dayOpen` → `st.planDay` = Tag-ID,
  `dayView`: Zurück `dayBack`, Start, Übungen, unten `dayVolCard`). Ziel der Einheit = Wochenziel × Anteil ihrer Sätze (`dayTargets`;
  kein Tag trainiert den Muskel → gleichmäßig). „Einheit ausbalancieren“ (`balanceDay`, Vorschau, ändert nur diese Einheit).
  Automatik je Einheit (`day.noAuto`); Wochenlauf gleicht nur Einheiten ohne `noAuto` an (Ziele minus Volumen der anderen).
  Plan-Tab erneut antippen, Plan- oder Ortswechsel → zurück zur Übersicht.
- Volumen mit dem Wochenbericht (Satzwerk 3.21, Worker 2.6, Nutzerwunsch 18.11.): `weeklyLearn` läuft, wenn ein neuer Bericht da ist
  (`FW.coach().id` ≠ `learn.rep`, Bericht < 4 Tage alt) → Ziele für die NÄCHSTE Woche (`learn.wk` = Woche, für die angepasst wurde);
  ohne Bericht ab Dienstag als Ersatz. Änderungen im Bericht-Fenster („Volumen für nächste Woche“, `volReport`, Rückgängig/Warum?),
  Karte auf Heute nur noch ohne Bericht. Auch über `FW.init onChange` angestoßen. Worker-Zusammenfassung enthält `vol`;
  `tools/coach.js facts` → `volume` (gleiche Rechnung), Skill erklärt es im Text, keine eigenen `sets`-Vorschläge bei Automatik.
  Untergrenze 6 nur beim Senken von oben; gesenkte Ziele steigen ohne Kraftdaten bei wenig Muskelkater + guter Erholung um 1 pro Woche.
- Wischen vom linken Rand (≤ 28 px, > 80 px nach rechts) = `goBack()`: Fenster schließen → Training minimieren → Fragebogen zurück →
  Einheit-Seite → Übersicht. Pfeil `#edgeBack` zeigt es an.
- Training → Plan übernehmen (Satzwerk 3.17, Nutzerwunsch 18.11.): `planDiff(active)` vergleicht mit dem Plan-Tag (nur Plan-Trainings,
  nicht frei/angepasst): Getauscht, Neu (`tpx` = von „länger“ ergänzt, zählt nicht), Raus, Sätze, Reihenfolge. Fenster `finish` zeigt die Liste,
  „Speichern & Plan übernehmen“ (`finishAdopt`, vorher `Backup.snapshot('vor-plan-anpassen')`). Deload/Tagesform-Länge: keine Sätze/Raus.
  Nur der Ort des Trainings ändert sich: geteilte Plätze werden vor Satz-/Reihenfolge-Änderung abgetrennt (`own`).
- Fehlende Nacht (16.11. geprüft: Synchronisierung lief, Uhr maß 0–7 Uhr nichts): `sleepView` liefert `reason` (`notWorn` = Garmin bis
  nach 6 Uhr synchronisiert und ≥ 3 h ohne Messung laut `stress.uncategorizedDurationInMillis`, `noSleep`, `notSynced`); Formwerk erklärt das.
- Nacht ohne Messung (Nutzerwunsch 16.11.): Ruhepuls zählt nur mit Nachtdaten (`rhrValid`, sonst Tageswert – auch nicht für die Basis).
  `recovery(days, date, {ck, settled})` schätzt dann (`estimateRecovery`: letzte ≤ 3 gemessene Tage 3:2:1, mit eigener Schlafangabe
  `checkin.sleepEst {h, q}` 60/40), `estimated: true` → Ring „geschätzt“, Karte „Nacht ohne Messung“ mit Schlafangabe (`nightSet`).
- Sonderfälle (Worker 2.0 / Formwerk 1.8, Nutzerwunsch 16.11.): Teilnacht (`sleepView.reason 'partial'`: < 80 % Schlaf + ≥ 90 min ohne Messung →
  Garmin-Schlaf zählt nicht, eigene Angabe schon), krank (`checkin.sick` → „Krank – Pause“, Tag aus der Basis; Basis kappt Ausreißer
  `trimOut` mit Mindeststreuung), Wiedereinstieg nach ≥ 10 Tagen ohne Kraft (`applyLife`), Krafttraining nur auf der Uhr (`sportKind
  'strength'`, nicht doppelt mit Satzwerk ± 3 h, nicht im Lernen), Baseball-Rückfrage am Morgen (`body.askBaseball`), Schlüssel abgelaufen
  (`status.errorKind 'key'` mit Anleitung), Uhr > 14 h nicht synchronisiert (`vitals.watchLast`).
- Baseball am Puls (Worker 2.1, Nutzerwunsch 16.11.): feste Zeiten → nach dem Termin `dailyHeartRate` holen, `detectBaseball` (Fenster ≥ 40 %
  getragen; ja: Schnitt ≥ Ruhe+35 und ≥ 30 % über Ruhe+40, oder ≥ 20 % über Ruhe+50, oder gelernt aus bestätigten Tagen; nein: Schnitt
  < Ruhe+22; dazwischen unbekannt → Rückfrage; an echtem Alltag geprüft: max. Schnitt Ruhe+29), Ergebnis im Worker `bbauto`, in `S.autoBB`. Vorrang: Uhr-Aktivität >
  Antwort > Puls > Termin. Nicht getragen → Termin zählt + Rückfrage.
- Abrufe (Worker 2.2): Cron `40 4,5 * * *` (≈ 5:40/6:40) und `0 6,7 * * *` (8:00 deutscher Zeit, nur der Lauf mit lokal 8 Uhr, Sommer/Winter) in `wrangler.jsonc`.
- Fenster in Formwerk: `openSheet` sperrt die Seite (`html.sheet-open`), nur das Fenster scrollt (`max-height: calc(100% - 40px)`, nicht vh).
- App: Vanilla JS, Speicher nur `formwerk_…`. Deploy: `formwerk/*` (ohne `SCHNITTSTELLE.md`, `OFFEN.md`) nach `docs/formwerk/` kopieren,
  `CACHE` in `formwerk/sw.js` und `VERSION` in `formwerk/app.js` hochzählen. Ansicht bei 390/375 px prüfen.
- Readiness (Worker 2.7 / Formwerk 1.9, Nutzerwunsch 19.11.): Morgen-Check Muskelkater 4 Stufen (Tipp schaltet weiter, gespeichert 2/3/5),
  Schmerz ja/nein für Schulter, Ellenbogen, Knie, Rücken, Sonstiges (gespeichert 3; `PAIN_AREAS` um `ruecken`/`sonstiges` ergänzt).
  `GET /v1/readiness?date=` (`readinessFor` in model.js) = einzige Quelle für Satzwerks Tagesanpassung. Teamsport zählt wie Baseball.
- Kompakte Empfehlung (Formwerk 1.10 / Worker 2.9, Nutzerwunsch 19.11.): `recCard` = eine kleine Zusammenfassung (Titel, Satz, „Gut“/„Schonen“-Pillen, höchstens 2 Hinweise, Wochenpunkte + gute Tage). Baseball (gestern/heute/morgen) wirkt auf Empfehlung, „Schonen“ und Hinweise nur, wenn Schmerz oder Muskelkater (Schulter, Arme, Beine) eingetragen ist (`bbRelevant` in `buildSummary`/`recommend`). Satzwerk Plan-Reiter zeigt keinen Fitness-Kasten; nur kleine Zeilen je Übung.
- Morgen-Check (Formwerk 1.10.1, Nutzerwunsch 20.11.): Muskelkater wieder mit Auswahlleiste 0–5 (gespeichert 1–5; `/v1/readiness` fasst 1–2 leicht, 3 mittel, 4–5 stark zusammen), Schmerz ein Tipp = ja/nein.
- Worker 2.16 / Formwerk 1.14 (Nutzerwunsch 10.12.: maximaler Aufbau, nach Studien): eine kurze Nacht (< 75 % Bedarf) senkt die Empfehlung nicht mehr, nur Hinweis
  (Knowles 2018, Craven 2022); erst 2 kurze Nächte (`sleepRun` in `buildSummary`) oder eine sehr kurze (< 60 %) → eine Stufe leichter. Gelb/schlapp = Sätze wie geplant,
  nicht steigern (gleich wie Satzwerk; Zhang 2022 Autoregulation). Versagenssatz (Reserve 0) zählt in der Muskel-Ermüdung 1,15 (Morán-Navarro 2017).
  Gewichtsziel −0,25 bis −0,5 %/Woche (Murphy & Koehler 2022), gleich in Satzwerk 3.47.
- Worker 2.17 (Satzwerk 3.48, Nutzerwunsch 12.12.: Mini-Einheit): Sitzungen mit `mini: 1` (kurze Heim-Einheit Brust/Bizeps) zählen in der Muskel-Ermüdung, aber nicht als Krafttag, letzte Einheit, Wochenziel, Wiedereinstieg oder Muskelkater-Lernen (`volumeSignals`). `PUT/GET /v1/mini` speichert `{on, remind, due, title, body}`; zur gewählten Zeit (2.18: `time`, Standard 07:00; Cron `0,30 * * * *` → `/internal/mini`) → `miniDaily`: EINE kurze Mitteilung (gleiches Abo wie „Mitteilung im Training“), wenn `on && remind && due ≤ heute`, heute noch keine Einheit läuft/gemacht wurde, kein Training läuft und höchstens jeden zweiten Tag (`mini:sent`).
- Worker 2.19 / Formwerk 1.15 (Satzwerk 3.49, Nutzerwunsch 12.12.: Woche Studio · Rolle · Schritte): `weekView` (model.js) → `summary.week` und `/v1/today.week`: Studio = Krafttage ohne Mini, Rolle = Garmin-Rad (auch `virtual_ride`/`indoor_ride`) ≥ 10 min oder von Hand (`POST /v1/ride {on, min, date}`, Schlüssel `r:<Datum>`, nur letzte 14 Tage), `due` = heute noch nicht gefahren, Ziel offen, nicht rot, nicht am Tag nach einer Fahrt (außer die Woche wird sonst knapp); Schritte = Schnitt der letzten 7 vollen Tage. Ziele in den Einstellungen `rideGoal` (1–7, Standard 3) und `stepGoal` (3000–20000, Standard 7500). `miniDaily` = EINE Tages-Erinnerung für Mini + Rolle (`/v1/mini` `ride`, `day:sent`), Rolle nicht an Studio-Tagen. Formwerk: Karte `weekCard` unter dem Erholungsring, Ziele unter Mehr.
- Formwerk 1.16 (Nutzerwunsch 12.12.: übersichtlicher): Heute-Reihenfolge Ring → Nacht → Morgen-Check → Signale → Empfehlung → Diese Woche → Gewicht-Zeile → Muskeln → Schlaf → Belastung → Gewicht → Body Battery. Stress-Banner nur, wenn die Empfehlung ihn nicht schon nennt; Wochenpunkte stehen mit Wochenkarte nicht mehr in der Empfehlung (gute Kraft-Tage in deren Fußzeile).
- Worker 2.20 / Formwerk 1.17 (Nutzerwunsch 13.12.): Fehler „Basis wird aufgebaut · 28 von 5 Nächten“ kurz nach Mitternacht – `recoveryCore.building` nur noch bei < 5 Basis-Nächten; fehlt nur die heutige Nacht, ist `score` null und die App zeigt „Warte auf die Nacht“. Kopfkarte kompakt (`.rtop`: Ring 132 px links, Status + HRV/Ruhepuls/Schlaf als Zeilen rechts, „Warum heute …?“ als Zeile), Morgen-Check: „Alles gut“ ist der Hauptknopf (`.ckq`), Karten 22 px/16 px Innenabstand, Titel 32 px.
- Formwerk 1.18 (Nutzerwunsch 13.12.): Verlauf zuerst die Diagramme, Körpergefühl-Muster am Ende (3 sichtbar, „Alle … anzeigen“ `insAll`); Mehr: Karte „Meine Ziele“ (Kraft, Rolle, Schritte als Zeilen `.goalrow`) vor „Baseball“.
- Heller Modus (Formwerk 1.19, Nutzerwunsch 13.12.): Mehr → Darstellung Dunkel/Hell/Automatisch, nur lokal `localStorage formwerk_theme` (nie im Worker); `themeOf`/`applyTheme` in `app.js`, Skript am Anfang von `index.html` gegen Aufblitzen, `html[data-theme="light"]` am Ende von `style.css` (Variablen; neue Farben immer über Variablen, Overlays `--ov`, Abdunklung `--dim`, Schrift auf Akzent `--on-accent`).
- Schlaf-Plan und Supplemente (Formwerk 1.20 / Worker 2.22, Nutzerwunsch 17.12.): `history[]` liefert `sleepStart/sleepEnd/sleepLocal`. Karte `sleepPlan` unter Schlaf (ab 5 Nächten, letzte 14): „Heute ins Bett bis“ = übliche Aufwachzeit (Median, Werktag/Wochenende passend zu morgen) − Ziel (`sleep.need`, 7–9 h) − 15 min, Hinweise: fehlende Minuten, Schwankung der Einschlafzeit (±SD ≥ 45 min), nach Mitternacht. Karte `suppCard` (nach „Diese Woche“): eigene Liste, täglich abhaken, x/7 Tage; Fenster `suppSheet` (Schnell hinzufügen ohne Empfehlung, Eigenes, Entfernen). Speicher nur lokal `formwerk_supp {list, log{Datum:[ids]}}` (60 Tage), nie Worker/Repo – Formwerk empfiehlt keine Mittel.
- Schlaf-Plan 1.21 (Nutzerwunsch 17.12.): je Ziel-Morgen (vor 12 Uhr heute, sonst morgen) Modus „Aufstehen“/„Ausschlafen“ in `LS 'sleepset'` `{[datum]: {mode, wake}}`, Aufstehzeit ±15 min (`spWake`, 04:00–12:00). Aufstehen: Einschlaf-Fenster Ziel (Aufstehen − Bedarf − 15 min) bis spätestens (Aufstehen − 7 h − 15 min); Ausschlafen: Bett wie sonst, ohne Wecker Bedarf + bis 60 min Nachholen. Abends (18–03 Uhr) steht die Karte oben auf Heute (`#sleepPlan`).
- Reiter „Schlaf“ (1.22, Nutzerwunsch 17.12.: übersichtlicher): Tab-Leiste Heute · Verlauf · Schlaf · Mehr; `sleepView` = Schlaf-Plan, Supplemente, Schlaf-Karte. Heute zeigt abends nur noch eine Zeile Einschlaf-Fenster (`sleepLine`, Tipp → Reiter Schlaf); Punkt am Reiter (`.tdot`), solange heute Supplemente offen sind.
- Supplement-Erinnerung (Formwerk 1.23 / Worker 2.23, Nutzerwunsch 17.12.): Formwerk meldet bei jeder Änderung und nach dem Laden `PUT /v1/supp {on, time:"06:45", date, items:[{id,name}], done:[ids]}` (nur Namen, Schalter `LS suppRemind`, Standard an). Worker `suppDaily` (Cron jetzt alle 15 min, `/internal/mini` prüft zuerst Supplemente): ab 06:45 (bis +4 h) EINE Mitteilung „Supplemente offen“ mit den noch nicht abgehakten, einmal am Tag (`supp:sent`), nie im Training, nichts bei „alles genommen“; Stand von gestern zählt nicht (`date`). Braucht das Mitteilungs-Abo (Satzwerk Einstellungen → Signale). Worker-Test „Supplement-Erinnerung (2.23)“.
- Design 2.0 (Nutzerwunsch 17.12.: Vorlage 1:1, wie Satzwerk 4.0): Tabs Übersicht · Analyse (`verlauf`) · Schlaf · Mehr; Übersicht = Marke (`brandBar`) → Begrüßung + Ring „Readiness“ (Verlauf Blau → Grün) →
  Empfehlung → 4 Kacheln Schlaf/HRV/Belastung/Ruhepuls mit Verlaufslinie (`vitalTiles`, `spark`) → … → Muskelstatus mit 3D-Figur (`muscleCard2`) → Unterseite `st.sub = 'muskel'` (`muskelView`, Zurück + Wischen vom Rand, `Nav`).
  Figur: `bodyfig.js` + `body/` sind Kopien aus dem Repo-Wurzelordner (Deploy: mit nach `docs/formwerk/` kopieren). Name in der Begrüßung nur lesend aus `satzwerk.profile`.
- Formwerk 2.0.1: Figur färbt jeden Muskel einzeln (`musInfo`: `satzwerk.musFat` nur lesen + `BodyFig.decay`/`perMuscle`, Formwerk-Gruppen gewinnen bei Muskelkater/Schmerz/Baseball); Legende zählt Muskeln.
- Formwerk 2.0.2 (Nutzerwunsch 18.12.): Oberkategorien Oberkörper (inkl. Rumpf) · Arme · Beine; Muskelfarben Blau/Gelb/Rot (gut erholt/teilweise/nicht trainieren); kompakte Kopfzeile (`brandBar` + `.ptitle`), Karte „Deine Tagesempfehlung“, Belastung als Balken, Schlaf-Ring (`sleepHero`), Diagramme als glatte Flächen mit Werten rechts (`chartCard`, `smoothSegs`). Beide Apps prüfen beim Zurückkehren auf Updates (`visibilitychange` → `reg.update()`).
- Formwerk 2.2 (Nutzerwunsch 18.12.): Mehr → Baseball-Schalter „Baseball-Tage aktiv“ (`bbOff` in LS, `A.bbSwitch`: aus = `sportDays: []` an den Worker, Tage/Zeiten in `formwerk_bbkeep`, an = wiederherstellen; Morgen-Check ohne Baseball-Knöpfe/-Frage). Reiter Übersicht/Analyse/Schlaf umsortierbar (`formwerk_taborder`, Mehr → „Reiter anordnen“, `tabOrder`, `A.tabMove`; Mehr bleibt rechts). Schlaf-Reiter Karte „Mein Rhythmus“ (`rhythmCard`, `formwerk_sleepcfg {work, we: {mode auto|wake|free, wake}}`): `sleepPlan` nimmt je nach nächstem Morgen (Mo–Fr/Wochenende) Wecker, Ausschlafen oder Automatik; `sleepset` (einzelner Morgen) überstimmt. Nur App, Worker unverändert.

- 2.3.0 (Nutzerwunsch 19.12.): Schlaf-Plan und „Mein Rhythmus“ sind eine Kachel (Rhythmus klappt auf, `st.mo.rh`, `rhythmCard()` steckt in `sleepPlan`); Mehr in aufklappbaren Ordnern (`fold(key, Titel, Untertitel, Inhalt)`, `st.mo[key]`, Aktion `moFold`): Anzeige · Meine Ziele · Baseball · So rechnet Formwerk · Verbindung & Daten · App.
- 2.3.1–2.3.3 (Nutzerwunsch 19.12.: Tagesabfrage nicht zu sehen): offener Morgen-Check steht ganz oben auf Übersicht (`ckTop`), auch ohne `d.body`; nur-Baseball-Eintrag (`checkin.partial`) zählt nicht als erledigt; offene Karte hat Klasse `cktop` (in `FIX`), damit eine eigene Kachel-Anordnung (`formwerk_tiles`) sie nicht nach unten schiebt. Ausgefüllt gilt wieder die eigene Reihenfolge.
- 2.3.4: Ringe, Gewichts-Zeile, Tagesabfrage (`cktop`) und Mehr-Ordner verschiebbar; `Tiles.apply` verliert keine unbekannten Kacheln mehr.
- 2.3.5: Kachel erst nach 2 s gedrückt halten verschiebbar (Nutzerwunsch 19.12.).
- 2.3.6: Fehler aus 2.3.2 behoben (`const ms` stand im Kommentar → ausgefüllter Check mit Muskelkater stürzte ab); ausgefüllt = kompakte Zeile `ckdone`.
- 2.3.7 (Nutzerwunsch 19.12.): Knopf „Warum heute …?“ entfernt – Tipp auf die farbige Statuszeile (`.rstat.rtap` mit ›) oder den Ring öffnet die Erklärung (`why`).
- 2.3.8: 1 s gedrückt halten, leuchtender pulsierender Rahmen beim Ziehen (`tglow`).
- 2.4.0 / Worker 2.29 (Nutzerwunsch 22.12.: passt der Erholungswert zu den Satzwerk-Werten?): `recoveryCheck` (model.js, Regeln im Kommentar dort) → `insights.recCheck` (bis 365 Tage, Cache `ins:sp` mit `INS_VERSION` – bei Rechenänderung erhöhen). Karte „Passt der Erholungswert zu dir?“ (`recCheckCard`, ersetzt „Schlaf, HRV und Kraft“), Ergebnis erst ab 15 Trainings und 4 je Stufe. Nur Auswertung, die Erholungszahl bleibt unverändert. Satzwerk liefert dafür `flags {deload, reduced, aborted, reentry}` je Einheit. Fehler behoben: `sleepPerf` las `exId`/`w` statt `id`/`kg`.
- 2.4.1 (Nutzerwunsch 22.12., Gesamtprüfung): Supplement-Haken 400 statt 60 Tage behalten (`suppTap`) – Satzwerks Vergleich `suppEffect` braucht ≥ 56 Tage. Satzwerk 4.28 löscht Einheiten im Worker nur noch ausdrücklich (`FW.forget`).
- 2.4.2 / Worker 2.30 (Nutzerwunsch 23.12.): Gruppe `ruecken` aufgeteilt in `lat` und `trapez`; altes `ruecken` zählt beim Lesen und Annehmen für beide (`splitBack`).
- 2.5.2 / Worker 2.31 (29.12.): „Kraft leicht“ (gelb) und Alkohol raten nicht mehr vom Steigern ab, wie Satzwerk 4.52. `newTxt` in beiden Apps ersetzt die alten Texte, solange der alte Worker läuft.
- 2.5.1 (Nutzerwunsch 28.12.): Farben Rot, Gold, Graphit wie in Satzwerk (Werte in beiden CSS-Dateien gleich halten).
- 2.6.0 / Worker 2.32 (Nutzerwunsch 30.12.): Bereich „Muskelkater von etwas anderem“ im Morgen-Check (`soreX`, aufklappen mit `ckXTog`). `soreAll` = stärkerer Wert für heute; `calibrate` (Kraft) und `volumeSignals` lassen solche Tage aus. `/v1/readiness` liefert dazu `soreOwn`, `soreX`, `xDay` (heute gemeldet).
- 2.6.1 / Worker 2.32.1 (30.12.): Morgen-Check holt beim Öffnen den aktuellen Eintrag nach (`ckNow`/`ckFresh`), damit „Speichern“ oder „Alles gut“ keine neueren Antworten aus Satzwerk überschreibt; eigene Tipps gehen vor. `bbHurt` zählt auch Muskelkater, der ohne vollen Check gemeldet wurde. Test `tools/abgleich.test.mjs`.
- 2.7.0 / Worker 2.33 (Nutzerwunsch 31.12.: Regenerations-Empfehlungen): **„Was dir jetzt hilft“** in der Tagesempfehlung (`regen`/`regenHtml`), nur wenn die Erholung nicht grün ist oder Stress-/Deload-Zeichen da sind; höchstens 3 Tipps aus den eigenen Werten, Bettzeit immer zuerst, dann Alkohol, Mittagsschlaf, Stress, Rhythmus, Spazieren. Nur Auswertung, die Erholungszahl bleibt unverändert. Keine Mittel, keine Diagnosen.
  `lateEffect` = Erholung nach spätem gegen frühes Einschlafen (60 Tage, je ≥ 5 Nächte, ≥ 8 Punkte) – als „lag bei“ formulieren, nie als Ursache. Schlaf-Plan, Tipps, Rückblick und Erinnerung rechnen alle über `bedPlan`; Wochenende ohne eigene Einstellung höchstens 1 h später als werktags (sonst Bettzeit 2 Uhr).
  Rückblick im aufgeklappten Schlaf-Plan (`bedBack`): 7 Nächte rechtzeitig, HRV/Ruhepuls gegen die Woche davor und gegen „vor 1–3 Monaten“ (`bodyTrend`) – fester Vergleich, weil die 30-Tage-Basis bei einem langen Tief mitsinkt.
  Erinnerung am Abend: `bedSync` meldet 10 Nächte an `PUT /v1/bed`, Worker `bedDaily` sendet etwa 45 min vorher einmal je Nacht (Schalter `LS bedRemind`, Standard an; braucht das Mitteilungs-Abo aus Satzwerk). Test `tools/regen.test.mjs`.
- Worker 2.34 (01.01., Funde aus dem Gegenlesen): die zwei Mitteilungs-Adressen ohne Passwort (`/v1/live/state`, `/v1/gw/state`, eigener Zufalls-Schlüssel) nehmen nur GET an und lesen nie mitgeschickten Inhalt; Uhrzeiten (Baseball am Puls, Aktivitäten, Kalibrierung) rechnen mit `tzOff(d)` = Zeitabstand des jeweiligen Tages (`offAt` in `model.js`), nicht mit dem von heute.
- 2.8.0 (Nutzerwunsch 31.12.: „ich gucke mir meistens nur die Startseite an, alles Wichtige direkt sehen“; ersetzt die Anordnung aus Design 2.0 und die Karte „Was dir jetzt hilft“): Übersicht = `topCard` (Urteil des Tages als Titel, Ring in Statusfarbe) → `valRow` (Schlaf, HRV, Ruhepuls, Belastung) → `dayCard` „Heute“ (Kraft, Rolle, Tipps, Bettzeit; je eine Zeile, höchstens 5) → `weekStrip` (Studio, Rolle, Schritte, Gewicht zum Antippen) → `musCard` (nicht erholte Muskeln mit Namen und Dauer). **Tagesfrage (2.8.1, Nutzerwunsch 31.12.):** offen direkt unter Ring und Werten, beantwortet ganz unten; nicht verschiebbar (`FIX`), eine offene Baseball-Frage zählt als offen.
  **Bis „Diese Woche“ muss alles ohne Scrollen passen** (Test bei 390 × 844): lange Erklärungen nur hinter „Warum?“, neue Hinweise dort oder als kurze Zeile in „Heute“, keine neue Karte darüber.  „Belastung heute“ (`loadGo`) und Body Battery stehen in Analyse. Gewichtstrend steht in der Gewicht-Zelle und in Analyse.
  Eigene Kachel-Anordnung der Übersicht wurde einmal zurückgesetzt (`formwerk_tilesV` 28, alte in `formwerk_tilesOld`). Test `tools/regen.test.mjs`.
