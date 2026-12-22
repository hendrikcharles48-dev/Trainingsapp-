# Satzwerk – Hinweise für Claude

Trainings-PWA (Vanilla JS). Quellen im Repo-Root: `index.html`, `app.js`, `engine.js`,
`exercises.js`, `howto.js`, `figures.js`. `node pwa/build.js` baut nach `pwa/dist`, danach
`pwa/dist/*` nach `docs/` kopieren (GitHub Pages läuft aus `main:/docs`).
Achtung: `docs/toleranzen/`, `docs/stunden/`, `docs/kochwerk/`, `docs/formwerk/` und `docs/geldwerk/` gehören zu anderen Apps – nie löschen oder überschreiben
(also kein `rm -rf docs/*`). Bei jedem Release `CACHE` in `pwa/sw.js` hochzählen.

## Arbeitsregeln (Satzwerk)
- **Bauplan:** `docs/ROADMAP.md` (Etappen mit Prüfkriterien). Skill `satzwerk-etappe` („nächste Etappe“) arbeitet sie ab.
- **Jedes Update direkt live stellen** (Nutzerwunsch 12.11.2026, dauerhafte Freigabe): nach Build, Kopie nach `docs/` und
  Commit einen Pull Request nach `main` anlegen und sofort mergen – erst dann sieht der Nutzer es in der App auf dem iPhone.
  Danach den Arbeits-Branch für die nächste Arbeit wieder von `origin/main` starten.
- **Neues immer als Tabelle** (Nutzerwunsch 21.12.): was geändert wurde und wo, als Tabelle; Fragen und Vorschläge als kurzer, verständlicher Text, nicht in der Tabelle.
- **Antworten kurz** (Nutzerwunsch 15.11.): nach einem Update Änderungen nicht ausführlich aufzählen – nur Wichtiges, Neues oder
  was er am iPhone tun muss.
- Wochenbericht: geplante Aufgabe „Satzwerk-Wochenbericht“ sonntags 17:55 Uhr (Nutzerwunsch: ca. 18 Uhr).
- **Erst kurzen Plan zeigen, auf OK warten**, dann umsetzen (außer der Nutzer verzichtet ausdrücklich darauf).
- **Bestehende Daten nie verlieren:** gespeicherte Felder nie löschen oder umbenennen, Neues nur zusätzlich; vor jeder
  Umstellung eine Sicherung. Nur Schlüssel mit `satzwerk.`, nie `localStorage.clear()` – der Browser-Speicher wird mit
  den anderen Apps derselben Adresse geteilt (Lernwerk, Kochwerk, Stunden, Toleranzen).
- Keine fremden Dienste, kein Server, keine Bibliotheken. Das Repository ist öffentlich: keine persönlichen
  Gesundheitsdaten (Gewicht, Beschwerden, Messwerte) in Dateien schreiben.
- Sparsam lesen: `app.js` hat sehr lange Zeilen → per `grep -n … | cut -c1-300` gezielt lesen.

## Aufbau
- `index.html`: Gerüst (`#app`, `#layer`) und gesamtes CSS. `pwa/build.js` setzt Kopf und Service-Worker-Anmeldung davor/dahinter.
- `exercises.js` (`window.EXDB`: `list`, `byId`, `MUSCLES`, `GROUPS`, `PATTERNS`, `EQUIP`), `howto.js`, `figures.js` (`figSVG`).
- `model.js` (`window.MODEL`, 3.70): lokales Lernmodell – `build(workouts, {E, getEx, bw, today})` → Trend je Übung (Theil-Sen, Status fortschritt/stabil/plateau/rueckgang/zuwenig, Konfidenz, `causes`),
  Wochensätze je Muskel (12 Wochen), `enough` ab 8 Trainings in 4 Wochen; `toText` = Kurzbericht zum Kopieren in Claude (Knopf `lmCopy`). Anzeige `learnCard` in Fortschritt (Cache `learnModel()`, Schlüssel `Store.wv` + Datum).
  Feedbackschleife (3.73): `profile.recLog` (nur anhängen, ≤ 400) je gezeigtem Startfenster-Vorschlag `{id, date, kind, sid, text, exId, acc, src}` (`recLogAdd` in `tfGo`), `recLogFill` setzt nach ≥ 2 Tagen `after.perf` (beste Satzleistung der nächsten Einheit gegen die davor, %), `MODEL.recStats` → Anzeige ab je 3 bewerteten angenommenen/abgelehnten.
  Wirkung (3.72) nur in `setSuggestions`: höchstens 1 × „+1 Satz“ (`sg:<slot>:+1l`) bei Plateau mit Konfidenz ≥ 0,35 und Muskel unter Wochenziel, innerhalb `room`/`cap`, nie Deload/Wiedereinstieg/Minimum/Muskelkater/rot. Tests `node tools/model.test.js`; Offline-Test `node tools/offline.test.js docs`.
- `engine.js` (`window.ENGINE`): Fragebogen `Q`, `buildPlan`/`fillDay`/`balancePlan`/`planVolume`, `timePlan`,
  `weekInfo`/`mesoWeek`, `prescription` (Sätze, Wdh.-Bereich, Reserve, Pause je Slot), `recommend` (Empfehlung je Satz),
  `setScore`/`sessionBest`/`historyFor`, `applyCheckin`.
- `app.js`: Zustand `st`; `render()` baut die Ansicht als HTML-Text neu. Reiter: `homeView`, `planView`, `libView`,
  `progView`, `timerView`. Overlays über `st.ov` (`workout`, `quiz`, `result`), Fenster über `st.sheet` + `SHEETS`,
  unteres Trainings-Panel `renderRest`. Klicks: `data-a` → `A[...]`; Eingaben: `data-in` → `IN[...]`.
  Training: `startWorkout` → `exState`/`curIndex` → `focusCard` → `A.doneSet` → Fenster `rir` → `commitSet` → `finishWorkout`.
- Beim Tippen nie die ganze Ansicht neu bauen (Suchfelder: nur die Trefferliste ersetzen: `libResults`/`#libRes`,
  `pickResults`/`#pickRes`, `later()` verzögert). Bei offenem Overlay baut `render()` die Seite dahinter nicht neu.
- Training schnell halten: Verlauf über `histOf(exId)` (Cache, ungültig über `Store.wv`), `exState` hat einen Cache
  (Schlüssel enthält `st.ev`, das jede Klick/Eingabe hochzählt). Die Trainingsseite springt nie von selbst (3.27.2: `renderOverlay` hält die Übungsliste `#wList` an ihrer Stelle); nach oben nur per Tipp auf „Als Nächstes“/Übungsname (`toFocus`). Trainingsleiste `.panel` kompakt ganz unten am Rand, Pausenleiste flach (3.27.3: Ring 64 px, eine Zeile Pause · Dauer · Als Nächstes; 3.27.5: Zeit ab 5 Zeichen kleiner (`b.long`), „von …“ dann ausgeblendet – Text berührt nie den Ring). Favoriten-Stern in der Übungsinfo rechts neben den Muskel-Chips (`.favbtn.inl`), nicht auf dem Bild.
- Version: `APP_VERSION` in `app.js` (Anzeige in den Einstellungen) + `CACHE` in `pwa/sw.js` bei jedem Release erhöhen. `pwa/build.js` kopiert auch `bodyfig.js` und `body/`.
- Service Worker: Satzwerks eigene Dateien und Schriften „Cache zuerst, im Hintergrund auffrischen“; Unterordner (andere
  Apps) Netz zuerst. Neue Version lädt die Seite nur neu, wenn kein Training läuft (`build.js`, `controllerchange`).

## Datenmodell und Speicher
- Speicher über `Store` (`app.js`): localStorage `satzwerk.profile`, `satzwerk.workouts` (Liste), `satzwerk.active`
  (laufendes Training), `satzwerk.meta` (`{schema: 2}`), Rettung beschädigter Inhalte `satzwerk.corrupt.<key>`.
  In der Artifact-Version zusätzlich Online-Speicher (`Store.mode === 'db'`). Alle Änderungen an Trainings über
  `Store.saveWorkout`/`deleteWorkout` (zählen `Store.wv` hoch). `LS.set` meldet Fehler (rotes Band `renderSaveErr`).
- Automatische Sicherung (3.9, `Cloud` in `app.js`): nach Änderungen (15 s verzögert, nach Training 3 s, beim Verlassen sofort)
  Datei `satzwerk-backup.json` (Export-Format) per GitHub-API ins private Repository des Nutzers. Zugang nur in
  `satzwerk.cloud` `{repo, token}` (nie im Export/in Sicherungen), Stand in `satzwerk.cloudState` (`last`, `sum` = Prüfsumme,
  `err`, `checked`, `conflict`, `off`). Beim Start wird der Kochwerk-Zugang (`kochwerk_sync`, nur lesen) still übernommen,
  wenn nichts eingerichtet und nicht bewusst ausgeschaltet. Lädt nur bei geänderten Daten hoch; nur private Repositorys.
  Schutz: Vor dem ersten Hochladen eines Geräts wird die GitHub-Datei geholt – fehlen hier Trainings, die dort liegen,
  wird nicht überschrieben (`conflict`, Hinweis auf Heute, „Aus GitHub laden“ → Import-Vorschau). Fenster `SHEETS.cloud`.
- Sicherungen: IndexedDB `satzwerk`, Speicher `snap` (`Backup.snapshot(grund)`, max. 8 + je eine pro „vor-…“-Grund).
  Vor jeder Umstellung/jedem Ersetzen `Backup.snapshot('vor-…')` aufrufen (Kopie wird synchron gezogen).
  Fenster „Sicherungen“ (`A.backups`), Import mit Vorschau (`importPreview`: Zusammenführen/Alles ersetzen),
  nach Laden/Ersetzen `afterDataLoad()` (ruft `normalizePlans`).
- `profile`: `answers` (Fragebogen), `plans` (alle Pläne), `planId` (aktiv), `plan` (Spiegel = aktiver Plan, gleiches
  Objekt; `normalizePlans()` beim Start hält es zusammen, `profile.plan` ist maßgeblich), `custom` (eigene Übungen),
  `settings` (u. a. `quick` = Schnell abhaken), `exW`, `exNotes`, `checkins`, `adapt`, `bwLog`, `favs`, `lastExport`,
  `seen` (einmalige Hinweise), `dlAsk` (Deload-Vorschlag zuletzt), `sportDays` (0 = Mo … 6 = So).
- `plan`: `{id, name, v, custom, edited, split, splitName, goal, locs, days, meso:{start,len}, next, bal, restV, forceDeload, deloadUntil}`;
  `custom` = vom Nutzer gebaut, `edited` = empfohlener Plan vom Nutzer verändert (`touchPlan()` bei jeder Planänderung).
  Nur `autoPlan(p)` (= `!custom && !edited`) darf automatisch umgebaut werden (Balance, Plan-Update, Favoriten-Auswahl).
  `day`: `{id, key, name, focus, slots}`; `slot`: `{id, p, r, sets, rr, custRR, rest, ex:{home,gym}, why, locked, ss}`.
  Rollen `r`: `main` Grundübung, `sec` Ergänzung, `iso`, `skill`, `core`, `cond`. Tage ändern über `keepNext()`.
- `active`: `{id, planId, dayIdx, dayId, name, loc, start, bw, exercises:[{key, exId, slotId, presc, sets:[{done,w,reps,sec,rir,band,t}], draft, extra, band, ss, note}], cur, rest, hold}`
  (`rest`/`hold` = laufende Timer, `syncTimers`/`restoreTimers`). Beim Start öffnet sich ein laufendes Training sofort (`boot`), nach 12 h Fenster `stale`.
- `workout` (gespeichert): `{id, planId, rating, ts, date, name, dayId, loc, dur, bw, exercises:[{exId, sets:[{w,reps,sec,rir,band}], rirT, rr, note, best}], prs, vol}`.
- Export: JSON `{app:'satzwerk', version: 2, appVersion, exported, profile, workouts, active}`; Version 1 bleibt importierbar.

## Wissenschaftliche Regeln (Ziel: Fett reduzieren und Muskeln aufbauen)
- Volumen: ~10 harte Sätze je Muskel und Woche, Schwerpunkte mehr, Deckel 15, mitbeteiligte Muskeln halb; jeder Muskel
  möglichst 2× pro Woche. Im Defizit nicht mehr Volumen, sondern Gewicht auf der Stange halten.
- Wiederholungen (seit 4.10, Nutzervorgabe): Grundübungen 5–10, Ergänzung 6–12, Isolation 6–14, Seitheben 8–16 (5–30 wirken ähnlich, wenn nah am Versagen; Reserve ist bei wenigen Wdh. genauer zu schätzen).
- Reserve: 1–2 Wdh. (Grundübungen nie bis zum Versagen), Deload 3. Ehrliche Reserve-Angabe steuert alles.
- Progression: doppelt (`recommend`, Gewichte mit Auswahlliste): gleiches Gewicht +1 Wdh. (gleich viele, wenn es härter
  war als geplant), alle Sätze an der Obergrenze → nächstes Gewicht und unten anfangen, unter der Untergrenze → leichter.
  Ab Satz 2 bleibt das Gewicht; bei Tagesform ±8 % und ohne frischen Verlauf (> 21 Tage) gilt die Leistungszahl.
- Pausen (3.15, Nutzerwunsch: 2 min war zu kurz, Kraftverlust): Grundübungen 3,5 min (Kraftziel 4), Ergänzung 2:45, Isolation 2,
  Rumpf 1,5, Skill 2,5 (`E.defaultRest`). Bei wenig Zeit nur Isolation/Rumpf kürzen. Pause lernt pro Übung (`learnRest` beim Abschluss,
  `profile.restAdj[exId] = {s, d}`, in `newEntry` addiert, seit 3.67 max. 3:30 = `E.REST_MAX`): Wdh.-Einbruch ≥ 3 bzw. ≥ 25 % bei gleichem Gewicht → +30 s;
  regelmäßig ≥ 30 s länger pausiert ohne Verlust → echte Pause übernehmen. Timer ist Untergrenze: nach Ablauf normales Panel mit
  „+0:40“ und „Satz fertig“ (bis 15 min). Alte Pläne einmalig angehoben (`restV 3`, nur Werte auf altem Standard). Supersätze nur bei
  Übungen, die sich nicht stören.
- Erholung (3.39, Nutzerwunsch 07.12.): eine Woche ganz ohne Training (Schmerz, krank, Urlaub) ist schon die Erholung → Zyklus beginnt bei Woche 1, keine zusätzliche leichtere Woche (`E.restedLately`, `mesoWeek`); Übungsreihenfolge im heutigen Training Skill → Grund → Ergänzung → Isolation → Rumpf (`startCalc`).
- Deload: Zyklus zählt nur trainierte Wochen (`mesoWeek`, `E.setWorkouts`), Länge 4/5/6/8 wählbar (`meso.len`),
  nach ≥ 14 Tagen Pause Neustart (`mesoBreak`); zusätzlich nach Bedarf (Check-in, `deloadNeeded` bei fallender Leistung):
  halbe Sätze, Reserve 3, Gewicht bleibt.
- Ziel `recomp` („Fett weg & Muskeln aufbauen“, `E.isCut`): wie Muskelaufbau, Schwerpunkte 12 statt 14 Sätze, kein
  Zusatzsatz in den harten Wochen, Check-in gibt erst später mehr Volumen; Gewichtstrend im Fortschritt (Ziel −0,25 bis −0,5 %/Woche seit 3.47: Murphy & Koehler 2022 – ab ≈ 500 kcal Defizit/Tag kein Muskelzuwachs; schneller → Hinweis „etwas mehr essen“).
- Reihenfolge: Skill → Grundübung → Ergänzung → Isolation → Rumpf; Schwerpunkt-Muskel früh in der Einheit.

## Designregeln (modernes iOS, Bedienung mit einer Hand)
- **Design 4.0 (Nutzerwunsch 17.12.: Vorlage 1:1, ersetzt „Graphit/Eisblau“ – ältere Farbregeln unten gelten nicht mehr):** tiefes Navy `--bg #050913`, Karten mit
  leichtem Verlauf `--cardbg` + feiner blauer Linie `--line`, Akzent elektrisch Blau `--accent #2F7BFF` (Knöpfe Verlauf `--btnbg` mit blauem Schein), Cyan `#22C3F3`/`#33C8F0`,
  Grün `--green`, Violett `--violet`; Ringe mit Verlauf Blau → Cyan (`ring()` in app.js). Verläufe und dezenter blauer Schein sind jetzt erlaubt, Emojis weiter nicht.
  Tabs: Übersicht (`heute`) · Training (`plan` + Segment „Analyse“ = `fortschritt`, `trainSegHtml`) · Übungen · Mehr (`moreView`); Unterseiten `muskel` (`muskelView`) und `timer` mit Zurück (`st.navFrom`, `tabOf`).
  Übersicht: Marke (`brandBar`) → Begrüßung + Ring „Trainingsbereit“ (`musRec().score`: Formwerk-Erholung, sonst Schnitt der Muskel-Erholung) → Nächste Einheit → Wochenfortschritt (`weekCard3`) → Muskelstatus (`muscleCard4`).
  Analyse oben: Trainingsvolumen 8 Wochen + Verteilung Push/Pull/Beine (`anaTop`).
- **iOS-Navigation (`Nav` in app.js, gleich in Formwerk):** Tab-Wechsel kurz überblenden, Unterseite von rechts (vorige Seite −30 % und dunkler), zurück umgekehrt, vom linken Rand
  mit dem Finger wegziehen (`Nav.move/end`), Fenster federn von unten (`sheetIn/sheetOut`, Kurve `EASE`), Training als Vollbild von unten (`ovIn/ovOut`). Animations-Kopien sind `inert` ohne IDs.
  `prefers-reduced-motion` schaltet alles ab; `tools/uicheck.js` prüft mit `reducedMotion: 'reduce'`.
- **3D-Körperfigur (`bodyfig.js`, Bilder `body/`):** Z-Anatomy (CC BY-SA 4.0, Hinweis `BodyFig.credit` muss sichtbar bleiben), in Blender gerendert; vorn/hinten je `-off.webp` (graphit),
  `-on.webp` (blau), `-id.png` (Muskelkarte, Grauwert = Gruppe in `BodyFig.ORDER`, zusätzlich `traps` = oberer Trapez, `glutemed`). `BodyFig.img({view, m:{muskel:'on'|'mid'|'low'|0–1}})`:
  on = Gut erholt/aktiv (blau), mid = Leicht ermüdet (hellblau), low = Stark ermüdet (violett). Gleiche Datei in `formwerk/bodyfig.js` + `formwerk/body/` (bei Änderung beide kopieren).
  Übungsfiguren (`figures.js`) bleiben animierte SVGs, per CSS graphit/blau eingefärbt.
  4.0.1 (Nutzerwunsch 17.12.: jeder Muskel eigene Farbe, alle trainierbaren Muskeln erkennen): Gruppen zusätzlich `adductors`, `hipflex`, Waden inkl. Schienbein/Zehenstrecker, Bauch inkl. Transversus;
  ohne eigene Satzwerk-Muskeln über `DERIV` (schlechtester Zustand der Partner). Erholung JE MUSKEL: `BodyFig.fatigue` (gleiche Rechnung wie Worker `muscleFatigue`: Reserve gewichtet, Haupt voll/Mitbeteiligt halb, τ je Muskel, 5 Sätze = 100 %),
  `BodyFig.perMuscle(own, FW-Gruppen)` – Formwerk gewinnt nur, wenn es deutlich mehr meldet (Muskelkater/Schmerz/Baseball). Stufen ≥ 75 % erholt, ≥ 45 % leicht ermüdet (wie Formwerk). Satzwerk legt `satzwerk.musFat {t, f}` ab, Formwerk liest es nur (`BodyFig.decay`).
  4.0.2 (Nutzerwunsch 18.12.): Muskelfarben Blau = gut erholt (trainieren), Gelb = teilweise erholt (mit Vorsicht), Rot = stark ermüdet (nicht trainieren); Oberkategorien Oberkörper (inkl. Rumpf) · Arme · Beine (`REG`).
  Training: **Anordnung bleibt wie sie war** (Nutzerwunsch 18.12.), nur Optik nach Vorlage ändern (Karten `--cardbg`, Kacheln um −/+ `.qadj`, Ring mit Verlauf `#rgRest`, Pause-Knopf „Nächster Satz“). Liniendiagramme = glatte Flächen mit Verlauf (`smoothD`, `lineChart`, `anaTop`).
  4.2 (Nutzerwunsch 18.12.: bei jeder Übung die 3D-Figur in Haltung MIT Gerät, animiert): `ex/<id>.webp` (animiert, 300 px, 6 Bilder hin und zurück, Halt an den Endpunkten) und `ex/<id>-s.webp` (Standbild 176 px, Listen). `BodyFig.exercise(ex, {anim})` nimmt das Bild, wenn die ID in `BodyFig.EXI` steht (Marker `/*EXI*/…/*EXI-END*/` am Ende von `bodyfig.js`), sonst die Muskelfigur (eigene Übungen). `pwa/build.js` kopiert `ex/`; der Service Worker legt `ex/` beim Ansehen im Cache ab (Cache zuerst), nicht beim Installieren (≈ 15 MB). Quelle der Bilder: Pose aus `figures.js` (Gelenke je Bild + Geräte `p`) → Blender: Z-Anatomy-Netz per Skinning (Gewichte nach Abstand zu Knochen, Drehung in der Ebene Vorn/Oben, bei `fr` Vorderansicht) + Geräte als Grundkörper, Kamera 38° von der Seite; Haupt-Muskeln blau. Skripte liegen NICHT im Repo (Blender-Werkstatt im Scratchpad); neue Übung = Eintrag in `figures.js`, dann Bild nachrendern. `figures.js` bleibt Rückfall und Quelle der Haltung.
  4.3 (Nutzerwunsch 18.12.): **Kacheln selbst anordnen** – eine Kachel auf Übersicht/Plan/Analyse (`#app > .stack`) 1 s gedrückt halten (4.9.7, Nutzerwunsch 19.12.), Rahmen leuchtet pulsierend beim Ziehen (`.tdrag`, `tglow`), dann verschieben (`Tiles` in `app.js`: Zeiger-Ereignisse, `touchmove` mit `preventDefault` nur beim Ziehen, Auto-Scroll am Rand). Reihenfolge je Seite in `settings.tileOrder[seite]` (Schlüssel = Klassen der Kachel, bei doppelten + Überschrift); unbekannte Kacheln bleiben an ihrem Platz; Zurücksetzen in Einstellungen → Anzeige. Gleiches in Formwerk (`formwerk_tiles`, `#view .stack`, Mehr → „Kacheln anordnen“). Feste Elemente (Titel, Segment, Chips, Banner, Begrüßung) sind nicht verschiebbar (`FIX`). Neue Kacheln brauchen eine eigene Klasse oder `h3`, damit der Schlüssel stabil bleibt.
  4.4 (Nutzerwunsch 18.12.): Favoriten nachgebessert – Bilder mit 11 statt 6 Einzelbildern (weicher, Tempo gleich: 130 ms, Endpunkte 0,7 s), Hanteln Seitheben mit Achse vorn/hinten, Hammer-Curl Neutralgriff, Kabel-Seitheben = gleiche Armbahn wie Kurzhantel (`latF1`), Ringbänder gekürzt. Pipeline-Skripte (`pose_body.py`: `LAT` auch frontal, `NEUTRAL`, `RINGCAP`, `FULL`) liegen im Scratchpad. Einstellungen → Daten → „Plan & Favoriten kopieren“ (`A.planCopy`): Text mit Plan-Tagen, Übungen und Favoriten zum Einfügen in den Chat – so kann Claude den echten Plan sehen (nur Übungsnamen, keine Gesundheitsdaten).
  4.5 (Nutzerwunsch 18.12.: „alle mit der dementsprechenden Maschine“, Vorlage mit Kabelturm, Latzug, Beinpresse, Brustpresse, Pec Deck, Beincurl, Hack, Smith, Rack): Favoriten und Plan-Übungen (Brustpresse, Latziehen, Reverse Butterfly, Hohes Rudern, Beincurl sitzend, Beinpresse einbeinig, Hackenschmidt, Bankdrücken mit Rack, Trizepsdrücken, Kabel-Seitheben) mit echten Maschinen im Bild (Blender `mach.py`: Rahmen, Gewichtsblock, Polster, Griffe, blaue Akzente, Scrollen mit `PROG`). Säulen stehen vor/hinter der Person, nie in ihr. Weitere Übungen bekommen ihre Maschine nach demselben Muster (Eintrag in `MACH`).
  Mini-Einheit (Nutzerwunsch 18.12.): auf Übersicht standardmäßig klein (`minismall`, eine Zeile), Tipp klappt auf (`A.miniToggle`, `st.miniOpen`). Hinweis (`.toast`) ist dunkelblau mit weißer Schrift (vorher weiß auf weiß). Titelzeile `.topbar` unter dem Plan/Analyse-Schalter scrollt mit (kein Überlappen). Geräte in den Übungsbildern: Langhantel mit mehreren Gummischeiben + Hülsen, Kurzhantel mit Sechskant-Köpfen (Blender-Skript `pose.py`, Werkstatt im Scratchpad).
  4.6 (Nutzerwunsch 18.12.: alle übrigen Übungen auch, „ungefähr“ reicht): restliche ~209 Übungen mit 3 Bildern (Anfang/Mitte/Ende, 12 Samples) neu gerendert, Standbild = Mitte; einige Maschinen-Bauformen für verwandte Übungen wiederverwendet (`MACH`-Aliase: pec-deck, machine-row, leg-press, incline-machine, rope-pushdown …). Wöchentlich (Wochenbericht): neue Plan-/Favoriten-Übungen genau (11 Bilder, ggf. Maschine) nachrendern. Bildfehler: `onerror` lädt einmal neu (`BodyFig.exercise`). 4.9.1: Favoriten 23 Bilder (85 ms), übrige 9 Bilder (130 ms), ohne Zwischenbilder; Deload-Sicherheitsnetz ab Woche 9 nur mit ≥ 1 Ermüdungszeichen.
- 4.9.5 / Formwerk 2.3.4 (Nutzerwunsch 19.12.: alle Kacheln selbst platzieren): fest (`FIX`) nur noch Navigation (Titel, Segment, Chips, Marke, Leer-Hinweis; Formwerk Banner/Stand/Kopf); Begrüßung `.hello` steht jetzt IN `.stack` und ist verschiebbar, in Formwerk auch Erholungs-Ring, Gewichts-Zeile, offene Tagesabfrage (eigener Schlüssel `cktop`, startet oben) und Mehr-Ordner (Schlüssel über `.fhead b`). Fehler behoben: `Tiles.apply` ließ Kacheln verschwinden, die nicht in der gespeicherten Reihenfolge standen (neue Kacheln) – jetzt werden nur bekannte umgestellt.
- 4.9.2 (Nutzerwunsch 18.12.): Satz-Karte im Training kompakt wie vor 4.0 – kg/Wdh. als schmale Pillen ohne Kachel, Zielzeile 26 px (Block „4.9.2“ am Ende des CSS).
- 4.9.3 (Nutzerwunsch 19.12.: Ellbogen bei Curls bleiben stehen, Hanteln drehen bei Hammer-Curls mit, alle Plan-/Favoriten-Figuren prüfen): `figures.js` `lockUA(K, arme, winkel)` hält den Oberarm fest (Curls, Pushdown, Konzentrations-/Schrägbank-/Spider-Curl), `fillAngles` füllt Zahlenfelder/Winkel, die nur in einzelnen Bildern stehen (kein Sprung am Schleifenende). `tools/figreview.js` (in `pruefen.yml`) prüft Bewegungsregeln je Übung (Sprung, Oberarm ≤ 22° Drift, Seitheben Armbeugung ≤ 35°); bekannt offen: `incline-db-fly` (Arm klappt in einem Bild), `ring-tri-ext`. Blender-Werkstatt: `ROTN` (Hantel folgt dem Unterarm), `ABD` (Arme nach außen in 3D: `ars` < 1 = Abspreizen, Reverse Butterfly/Pec Deck). Favoriten-Schleifen nutzen nur die erste Hälfte der Bilder (Halt an beiden Enden). Neu: Bilder für `db-curl-seated`, `hammer-curl-seated`.
- 4.9.4 (Nutzerwunsch 19.12.: Griffe an Kabelübungen, Hohes Rudern wie die echte gym80-Maschine, Maschinenmaße immer gleich): Blender-Werkstatt `pose5.py`: Kabelübungen bekommen je nach Übung Seil (`rope`/`face-pull`), Stange (`pushdown`/`pulldown`), Knöchelmanschette (`an`) oder Handgriff plus Kabelturm hinter der Umlenkrolle; `m_highrow` = Plattenmaschine nach Foto des Nutzers (Mittelsäule, starrer Balken dreht um den Drehpunkt = Mittelpunkt der Handbahn, Griff am Balkenende, Gurt zum festen Hebel mit Scheiben, Brustpolster, Sitz). Regel: Maschinenteile ändern ihre Maße nie (nur bewegte Teile drehen/gleiten, Gurte/Seile dürfen sich dehnen). Gym80-Zuordnung: nur bestätigt, was der Nutzer nennt (High Row, Beinpresse einbeinig); übrige Maschinen sind allgemeine Bauformen – bei Fotos des Nutzers nachbauen.
- Figuren 5 (Nutzerwunsch 19.12.: Animationen mit weniger Fehlern) – IM AUFBAU, Stand und Ablauf in `tools/fig3d/README.md`: echtes Blender-Skelett mit automatischen Gewichten, Haltungen über Ziele/IK (`posekit.py`), danach Geräte mit fester Bahn, Bewegungsmuster, 3D-Prüfung. Bis zur Abnahme durch den Nutzer bleiben die Bilder aus Version 4 in der App.
- **Ansicht der Übungsbilder nie ändern** (Nutzerwunsch 22.12., gilt für immer): jede Übung behält Blickrichtung und Seite aus der App (schräg von vorn, Blick nach rechts-vorn, „zwischen 4 und 5 Uhr“, `az` ≈ 38°; frontale bleiben frontal). Bankdrücken (`bench`) gar nicht anfassen. Korrigiert werden nur Bewegungs- und Gerätefehler; Maschine immer passend zur App/zum Studio des Nutzers (Beinpresse einbeinig = sitzend).
- 4.6.5 (Nutzerwunsch): neue Gewichtsübung ohne Verlauf (`newLoad`): auf der Karte kein Gewicht/Aufwärmen, nur Wdh. + Reserve; Gewicht wird beim ersten Satz im Reserve-Fenster eingegeben (auch im Schnell-Modus), danach pro Übung wie gewohnt.
- Tipp-Flächen ≥ 44 px, wichtige Knöpfe unten in Daumenreichweite, höchstens 2 Tipps pro Satz.
- Eingabefelder ≥ 16 px Schrift (sonst zoomt iOS), Zahlen lieber über −/+ als über die Tastatur.
- Aktuelle Übung im Training immer sichtbar; nichts darf beim Sperren oder App-Wechsel verloren gehen.
- Sicherheitsabstände (`env(safe-area-inset-*)`) beachten, Fenster von unten, dunkles Design, ruhige Animationen.
- iPhone: keine Vibration aus Web-Apps, Ton nur ohne Stumm-Schalter – Signale immer auch sichtbar machen (`flashPanel`).
- Im Training: Plus/Minus für Gewicht/Wdh. (`qAdj`), Reserve-Fenster oder „Schnell abhaken“, „Rückgängig“ im Hinweis
  (`toast(msg, ms, {a, l})`, `undoSet`), „Später“ (`exLater`), seltene Knöpfe im „⋯ Mehr“-Fenster (`exMenu`).
- Texte kurz, deutsch, ohne Fachwörter.
- Design „Graphit / Tiefblau / Eisblau“ (ab 3.7, Nutzervorgabe): Standard dunkel; seit 3.59 (Nutzerwunsch 13.12.) wählbar Hell/Automatisch (Einstellungen → Anzeige, `settings.theme` dark/light/auto, `themeOf`/`applyTheme`, `html[data-theme="light"]` am Ende des CSS in `index.html`: Variablen überschrieben, Overlays als `--ov/--ov2/--ovl/--ov3`, Figuren-Kacheln bleiben Navy; neue Farben immer über Variablen, nie fest). Variablen in `index.html`:
  `--bg #090B0F`, `--surface #12161D`, `--surface2 #1A202A`, `--line #232A35`, `--ink #EEF2F7`, `--muted #8D97A8`,
  `--accent #8FB3D9` (Eisblau, EINZIGE Akzentfarbe), `--navy #14203A`/`--navy2 #1C2B4A` (aktiv/heute, Kacheln),
  `--highlight #C9D8EA` (Rekorde, Baseball). Alte Namen (`--lime`, `--lav`, `--rose`, `--r-*` …) sind darauf abgebildet –
  nichts Buntes einführen. Keine Verläufe, keine Schatten, keine Emojis, Linien-Icons (`I` in `app.js`).
- Schrift Inter (Google Fonts) mit Tabellenziffern; große Titel 34–46 px Gewicht 900, Labels 11–13 px Großbuchstaben.
  Keine Schriftwahl mehr (`settings.font` wird ignoriert).
- Formen: Karten 22–30 px Rundung, Knöpfe 20 px, Hauptknopf 58 px Eisblau mit dunkler Schrift.
- Figuren nur per CSS gefärbt (`figures.js` unverändert) und immer in eigener Kachel (`.figtile`, `.thumb`, `.tile`, Navy).
  3.52 (Nutzerwunsch 13.12.: Figuren professioneller): Körper aus verjüngten Gliedern (Oberschenkel > Unterschenkel, Oberarm > Unterarm, Brustkorb, Becken, Hals),
  trainierte Hauptmuskeln (`ex.prim`) eisblau (`.fmus/.fmusf/.fmusb`), Geräte stahlgrau (`.fp/.fp2`); Bildausschnitt je Übung (`fitBox`: alle Bilder + Geräte, quadratisch,
  Boden unten, flache Haltungen etwas mittiger); kurzer Halt an jedem Umkehrpunkt der Animation; Boden-Grenze in `joints()` (nichts sinkt in den Boden).
  3.54 (Nutzerwunsch 13.12.: „so realistisch wie möglich“, ersetzt 3.53): Körper als anatomische Umrisse – jedes Glied eine weiche Kurve (Catmull-Rom, `smooth`) aus einem Breitenprofil vorn/hinten (`PR`: Oberschenkel, Wade mit Wölbung hinten, Oberarm, Unterarm),
  3.55 (Nutzerwunsch 13.12.: Figuren wie das Muskelmodell, aber in Eisblau statt Rot): Körper Hellblau (`.bn` #D6E4F3, `.bf` #8CA7C6), trainierte Muskeln Eisblau (`.bm`/`.bmf`), Muskelgrenzen als feine Linien (`.bl`, Helfer `lines`/`mlin` in `seg`/`leg`/`arm`, `chestLn` für Brust/Bauch), Sehnen hell (`.tend`, `tendon`) an Knie, Ellbogen und Fußgelenk, Schuhe dunkles Navy (`.bs`). Neue Vorlagen: `latSeatF` (sitzend Seitheben vorn), `ytwSide` (Y-T-W seitlich auf der Bank), `revflyBent` (vorgebeugter Reverse Fly). Offen (ehrlich benannt): Tuck-Planche und Krähe nutzen noch dieselbe Vorlage (`tuckplanche`), die Krähe braucht eine eigene Haltung; Skater-Sprünge wirken steif. `tools/figcheck.js` meldet 250 Übungen, 0 auffällig.
  3.56: Krähe mit eigener Vorlage `crowF` (Knie auf den Oberarmen, Hüfte hoch, Hände am Boden); Tuck-Planche neu gesetzt (Körper waagerecht, Knie angezogen). Offen: db-reverse-fly zeigt aufrecht seitliches Heben statt vorgebeugtem Rudern (Vorlage `revflyBent`), ytw-raise hebt im letzten Bild die Beine (falsch), Skater-Sprünge eckig.
  3.57: Reverse Fly (`revflyBent`) jetzt seitlich: vorgebeugter Oberkörper, Arme von vorn nach oben; Prüfung `OK_CHEST` für db-reverse-fly (stehend vorgebeugt, kein Rückenlage-Fall). Y-T-W (`ytwSide`) geprüft: Arme heben sich von unten nach oben, Beine bleiben am Boden. Offen: Skater-Sprünge eckig.
  3.58 (Nutzerwunsch 13.12.: jede Figur einzeln prüfen): alle 250 groß angesehen, ≈ 35 korrigiert (Block „3.58: einzeln geprüfte Korrekturen“ in `figures.js`): neue Vorlagen `spider`, `revpec`, `abductF`, `landmine`, `dipmach`, `wallpu`, `deficitpu`, `inclinefly`, `cflyLowF`, `wallsit`, `revnordic`, `boxsq`, `goodmorning`, `pullthrough`, `glutekick`, `dblegcurl`, `pallofF`, `revcrunch`, `stepupbw`, `bridgedb`, `birddog`, `planktap`, `sideplankhip`, `copenhagen`, `vup`; Keyframe-Felder `ths` (Oberschenkel-Länge, frontal sitzend) und `ars` (Armlänge, Verkürzung zum Betrachter); Requisit `lm` (Landmine-Stange), `cable`/`db` mit `an` (am Fußgelenk). Winkel, die sonst durch den Boden laufen, als gleichwertige Werte (−192 statt 168). Kleinkram offen: Skater-Sprünge steif, Kabel-Kickback/SZ-Skull ohne eigenes Gerät.
  3.60 (Nutzerwunsch 13.12.: Flys – Ellbogen beachten, Bewegungen nicht übertrieben, „3-dimensional“): Fly-Übungen mit leicht gebeugten, fast gestreckten Armen; Arme, die zur Seite/zum Betrachter gehen, in der Seitenansicht verkürzt (`ars` ≈ 0,5) statt eingeklappt: `fly`, `inclinefly`, `cflyF`, `cflyLowF` (Hände treffen sich vor der Brust, kreuzen nicht), `revpec`, `ringfly`; neue Vorlage `pecdeck` (Oberarm waagerecht, Unterarm senkrecht am Polster).
  Vorderseite über `joints().sg` (wie Zehen); Rumpf `TS` (Seite: Brust, Bauch, Gesäß, Rücken) / `TF` (vorn: Schultern, Taille), Kopf im Profil (`HS`, Nase/Kinn), Hände, Schuhe (`.bs`). Klassen `.bn` Körper (feine Navy-Linie trennt Überlappungen), `.bf` hintere Seite,
  `.bm/.bmf` Muskel eisblau als eigene Form (`musPts`/`tMus`: z. B. Bizeps vorn, Trizeps hinten, Gesäß hinten an Rumpf + Oberschenkel). Neue Haltungen: `calfseat`, `legpresscalf`, `highknee`, `jacksF`, `skaterF`, `uprowF`, `cabductF`; Schulterdrücken sitzend (KH) mit Sitz.
  `tools/figcheck.js` prüft auch den Boden und zeigt im `--sheet` mindestens 3 Bilder je Übung (Start, Mitte, Ende) – bei Figur-Änderungen alle 250 ansehen.
- Stepper (`.mini`): eine Pille, −/+ fest 30 px (`flex:0 0 30px`), Zahl `flex:1; min-width:0` – nie überlappend (102,5 geprüft).
  Lange Namen mit „…“ kürzen (`.ell`, `.clamp2`). Jede Ansicht bei 390 und 375 px prüfen.
- Aufgeräumt (3.8): Zusammengehöriges an einem Ort. Heute: Hinweise gebündelt (Check-in, Backup, Ziel, Deload, Baseball,
  Körpergewicht unter „Hinweise“), „Andere Einheit“ (`dayPick`) + „Freies Training“; keine Einheitenliste, Erholung steht
  unter Fortschritt. Plan: Tage zum Aufklappen (`dayToggle`, `st.planOpen`, Standard offen = nächster Tag), Zyklus-Fenster
  (`cycleSheet`: Deload-Abstand, Deload jetzt, Check-in), „⋯“ = Plan verwalten (`planTools`), Volumen aufklappbar
  (`details.fold`). Einstellungen in Abschnitten (Training, Signale, Baseball-Tage, Studio-Gewichte, Profil, Daten).
  Training: Werkzeugleiste `.toolbar` (Satz, Tauschen, Später, Notiz, Mehr).
- Ansichten: Tab-Leiste Heute/Plan/Fortschritt/Übungen (Timer über Symbol oben auf „Heute“). Heute: Datum, „Moin, Name“
  (Name aus dem Fragebogen, nie fest im Code). Reihenfolge (3.50, Nutzerwunsch 12.12.): Mini (oben, an Studio-Tagen unter der Einheit) → kompakte Navy-Karte
  „Nächste Einheit“ (`.nextcard.cmp`: Titel 26 px, kleine Figur, eine Zeile Übungen · Sätze · min, Ort, `fwBox`, Start, darunter „Andere Einheit“/„Frei trainieren“)
  → Karte „Diese Woche“ (`weekCard3`: mit Formwerk Kacheln Studio/Rolle/Schritte + Rolle-Zeile; immer 7 Tage `.kd` mit Zeichen Studio = Haken, Rolle = `I.bike`,
  Mini = Punkt, Baseball = Eisweiß-Rand, Kraft-Tag = Strich, heute = weiße Kachel; eigene Wochenleiste gibt es nicht mehr) → Hinweise → Zuletzt → Kacheln Serie/Sätze/Rekorde ganz unten.
  Mini-Karte kompakt (`.minicard`, Zeilen Name links, Sätze × Wdh. rechts, Chip „Morgen Studio“).
  3.51 (Nutzerwunsch 13.12.: beide Apps übersichtlicher): Plan „Diese Woche“ = Tagesleiste `.kd` + eine Zeile „Als Nächstes“ (`weekList`); Fortschritt-Übersicht Kennzahlen → Kraftentwicklung → Sätze pro Muskelgruppe →
  Rekorde → Trainingstage (flache Felder `.heat.flat`) → Erholung (alle ≥ 95 % = eine Zeile „Alle Muskelgruppen erholt“, sonst nur die nicht erholten).
  Vor dem Training: Tagesform-Check (`SHEETS.time`, `tfDelta`) – Energie/Schlaf/Zeit wählen NUR unter den vorhandenen
  Längen −2…+2 von `timePlan`, keine eigene Trainingslogik. Training: Segment-Fortschritt (`.segbar`), Pause als Ring
  (`#restRing`, letzte 10 s Eisweiß) mit „Als Nächstes“. Abschluss: 4 Kennzahlen, Rekordkarte, Muskel-Balken,
  Bewertung 1–5 (`workout.rating`). Plan: Zyklus-Balken (`.cycbar`), Wochenliste (`weekList`). Übungen: Liste (`.exrow`).

## Feste Regel des Nutzers: Trainer-Nachrichten bei JEDEM Update lesen (3.37)
Der Nutzer schreibt über das Personen-Symbol oben auf Heute Nachrichten an den Trainer (Worker 2.15, `GET /v1/inbox` → `{items:[{id,t,text,done,answer}]}`).
Bei jedem Update (und im Wochenbericht) offene Nachrichten lesen, umsetzen bzw. als Vorschlag anbieten und beantworten:
`POST /v1/inbox/done {id, answer}` (kurze deutsche Antwort, erscheint in der App). Nur das Training betreffend; Gesundheitsangaben nie ins Repo schreiben.

## Feste Regel des Nutzers: bei JEDEM Update eigene Übungen prüfen

Bevor ein Update hochgeladen wird, nachsehen, ob der Nutzer neue eigene Übungen angelegt hat.
Für jede gefundene Übung herausfinden, was genau gemeint ist, und sie als vollwertige Übung einbauen:

Was der Nutzer pro Übung will: Ausführung, worauf achten, häufiger Fehler – und die Übung nach
Schwierigkeit einsortieren (`lvl` 1–5 und, wenn es eine Progressionskette gibt, `grp`/`rank`
zwischen die passenden Stufen). Darüber findet der Knopf „Leichter / Schwerer“ im Training die
Nachbarn (Auswahlfenster mit empfohlener Variante).

1. `exercises.js`: Eintrag mit `X(...)` – passendes Muster, Rolle, Art, Geräte, Muskeln, Level,
   Wiederholungsbereich, ggf. `grp`/`rank` in der Progressionskette, `bwf`, `uni`, `inj`, `d`, `c`.
   Den Namen, den der Nutzer benutzt hat, als `alias` eintragen.
2. `howto.js`: Anleitung (`s` Schritte, `w` Darauf achten, `f` häufiger Fehler).
3. `figures.js`: Figur/Template + Eintrag in der `map`, Bewegung realistisch (Blickrichtung,
   Füße, Geräteposition). **Ausrichtung prüfen (Nutzerwunsch 15.11.): Brustkorb, Ellbogen, Knie, Füße.**
   `node tools/figcheck.js <id>` muss 0 melden, dann `node tools/figcheck.js --sheet <datei.html> <id>` mit Playwright
   fotografieren und ansehen. Regeln: Knie beugt nur nach hinten, Ellbogen nur nach vorn, Zehen zur Schienbein-Vorderseite,
   Bauchlage/brustgestützt = Brust zum Polster/Boden, Rückenlage = Brust nach oben. Seit 3.14.5 wählt `figures.js` Knie
   und Füße bei Ziel-Füßen (`f`) automatisch anatomisch (außer Beugung > 140°, z. B. Tuck: Vorlage `ks` entscheidet,
   oder `kfree: true`). Echte Haltung zuerst: liegt die Person auf der Bank, kniet sie, stehen die Füße weit hinten?

Ab 3.14.4 mit Bestätigung (Nutzerwunsch 15.11.): Passt der Name (oder ein `alias`) einer eigenen Übung zu einer
eingebauten (`findBuiltin`), zeigt die App auf Heute die Karte „Neue feste Übung“ (`cxReadyCard`, auch im Wochenbericht)
mit allen Daten (Fenster `cxReady`: Bild, Muskeln, Geräte, Stufe, Ziel, Anleitung). „Bestätigen“ → `upgradeOne`
(Verlauf, alle Pläne, Favoriten, Notizen, Gewichtslisten umstellen, eigene Übung entfernen, vorher Sicherung).
„Passt nicht“ → `profile.cxNo[eigeneId] = festeId`; `tools/coach.js custom` listet sie dann wieder (`rejected`) zum Nachbessern.

Wo die eigenen Übungen zu finden sind:
- Zuerst (ab 3.14): Sicherung im Formwerk-Worker (`GET /v1/backup/satzwerk`) → `node tools/coach.js custom <datei>` listet
  noch nicht eingebaute eigene Übungen. Die Sonntags-Aufgabe (Skill `satzwerk-wochenbericht`) macht das jede Woche automatisch.
- Eigene Übungen haben das Feld „Gerät & Hinweise“ (`ex.info`, z. B. Hersteller/Modell/Winkel). Vor dem Einbau danach recherchieren
  (WebSearch), was genau gemeint ist (Nutzerwunsch 15.11.).
- Die installierte App (GitHub Pages) speichert nur lokal auf dem iPhone – dort nicht lesbar.
  Der Nutzer schickt sie über den Knopf „An Claude schicken“ (im Info-Fenster der eigenen Übung)
  als Text in den Chat, oder nennt sie im Chat.
- Artifact-Version: `ArtifactData` → `data/users/me/profile`, Feld `custom`
  (Artifact https://claude.ai/artifact/9rhKGs5pYvdeqRx7ymim9L).
- Wenn nichts davon vorliegt: den Nutzer kurz fragen, ob er neue Übungen angelegt hat.

Übungsbestand: 250 (Version 3.6 hat 75 ergänzt, Block „Erweiterung 3.6“ am Ende von `exercises.js`/`howto.js`/`map` in `figures.js`;
neue Figuren nutzen vorhandene Vorlagen). Prüfen: jede Übung braucht Eintrag in allen drei Dateien.
Bereits eingebaut: „Pistol Squat an Ringen“ (`ring-pistol`), „L-Sit an Ringen“ (`ring-lsit`), „Tuck L-Sit an Ringen“ (`ring-tuck-lsit`),
„Hohes Rudern an der Maschine (brustgestützt)“ (`machine-high-row`, gym80 High Row; Block „Eigene Übungen des Nutzers“ am Ende von
`exercises.js`/`howto.js`), „Beinpresse einbeinig im sitzen“ (`leg-press-single`, gym80, Figur `legpress1`). Namen nie doppelt (vorher prüfen); den Namen des Nutzers als `alias`, sinnvollen Namen als `name`.
Eigene Übungen lassen sich auch direkt beim Tauschen/Wählen anlegen („Eigene Übung anlegen“, `customFrom`).
Reiter „Eigene“ in Übungen (`st.libTab = 'own'`): Bearbeiten (`cxEdit`, gleiche ID, Verlauf bleibt) und Löschen (`cxDelYes`):
aus allen Plänen nehmen (anderer Ort springt ein, sonst Platz weg), aus Favoriten; mit Verlauf nur `hidden: true`
(`E.allExercises` blendet aus, `getEx` findet sie weiter), ohne Verlauf ganz entfernen. Vorher `Backup.snapshot`.

## Trainingslogik
- Tagesanpassung aus Formwerk (3.23, Nutzerwunsch 19.11.: Körperzustand nur noch in Formwerk eingeben, Satzwerk fragt nicht mehr):
  `FW.fetchReadiness()`/`FW.readyData()` (Worker `GET /v1/readiness`, Cache `satzwerk.formwerkReady`, 5 min) → `E.adjustDay(day, loc, profile, plan, rd, {only})`
  (Regeln im Kommentar dort: Schmerz/Muskelkater stark ersetzen oder streichen, leicht −1, mittel −1/−2 + Gewicht −10 % `presc.loadF`, gestern Baseball (3.27.6: nur mit Schmerz oder Muskelkater an Schultern/Armen/Beinen, `E.bbHurt`, wie Worker `bbRelevant`; ebenso `sportHint` mit Formwerk),
  Erholung rot −30 %/gelb ohne Steigerung `presc.noUp`). `dayAdjust` in app.js; Zeilen über der Übung (`.adjline`, `entry.adj`) auf Einheit-Seite,
  im Startfenster (`SHEETS.time`, nur noch „Zeit“) und im Training. `planDiff` wertet Tagesanpassungen nicht als Planänderung (`adjRemoved`, `adjEx`).
  Auf Heute steht Formwerk nur noch als eine Zeile in der „Nächste Einheit“-Kachel (`fwBox`, Erholung · Titel · Änderungen/Gut heute, Tipp öffnet das Formwerk-Fenster) – keine eigene Karte oben mehr (3.24.2).
  Wochen-Check-in nur ohne Formwerk. Platz unten im Training = Höhe der Leiste (`--rbh`). Tests: `node tools/engine.test.js`.
- Schmerz in 3 Stufen (3.29, Nutzerwunsch 29.11.): Formwerk-Morgen-Check pro Stelle Keiner · Leicht (1) · Stark (3 = altes „ja“), Worker `/v1/readiness` `pain[].lvl`.
  `E.adjustDay`: leicht → Übung bleibt, −1 Satz, Gewicht −10 % (`_loadF`), keine Steigerung (`_noUp`) nur für Übungen mit passendem `inj`; stark (lvl ≥ 2) → ersetzen/streichen wie zuvor;
  **Stufe unbekannt (kein `lvl`) = kein Schmerz, es geht voll**. Muskeln mit leichtem Schmerz bleiben in „Gut heute“ (Worker `applyPain`).
- Automatische Progression (3.24, Auftrag 19.11.): Doppelprogression mit festen Stufen (`progStep`: Langhantel +2,5 kg Oberkörper / +5 kg
  Unterkörper, sonst kleinste Stufe; Wdh. zurück ans untere Ende, `rec.up`). Sätze je Muskel (`learnVolume`): +1 bei 2 guten Wochen
  (`fw.weeks`, Worker 2.8) und steigender Leistung, −1 bei oft gelb/rot (≥ 4 Tage), Grenzen 10–20. Leichtere Woche −40 % Sätze (`prescription`),
  ausgelöst durch Stillstand (`E.stalled`: 3 Einheiten ohne Bestwert) in `deloadNeeded` oder spätestens alle 6 Wochen (`meso.len` einmalig
  auf 6, alter Wert `meso.lenOld`, `mesoV 2`); `plan.deloadFrom` = späterer Start. Schalter Einstellungen → Anpassungen: `settings.adjMode`
  `'confirm'` (Standard: Tagesanpassung mit Haken im Startfenster `acc`, Steigerung per Knopf `upOk`, Wochen-Volumen `learn.pending` →
  `volAccept`/`volReject`, Deload-Karte) / `'auto'` (alles ohne Nachfrage, Deload automatisch beim Start).
- Mitteilung im Training (3.25 / Worker 2.10, Nutzerwunsch 19.11.: Sperrbildschirm, echte Live-Aktivität geht für Web-Apps nicht): Web-Push ohne Nutzlast.
  Worker erzeugt das VAPID-Paar selbst (`vapid` im Durable Object, `push.js`), `/v1/push/key|subscribe|off`, `POST /v1/live {title, body, restEnd, endTitle, endBody}`
  (sofort Push + Alarm zum Pausenende), `GET /v1/live/state?t=<Token>` ohne Passwort (Token `push:token`). `pwa/sw.js`: `push` holt den Text, `showNotification`
  mit `tag: 'satzwerk-live'` (ersetzt die vorige), Zugang im Cache `live-cfg`. App: `liveSend()` bei Pausenstart/-Stopp/-Änderung, Trainingsstart, Ende;
  `FW.liveEnable()` nur auf Tipp (Schalter `settings.live` unter Einstellungen → Signale, nur mit Formwerk). Tests: `node tools/sw-push.test.js`, Worker-Test „Mitteilung im Training“.
- Startfenster „Dein Training heute“ (3.26, Nutzerwunsch 24.11.): `startCalc(s)` = Tagesanpassung → bestätigte Vorschläge (`setSuggestions`: Wochenvolumen je Muskel =
  diese Woche + heute + offene Plan-Tage gegen `volTargets`; ≥ 2 darunter → +1 Satz, ≥ 3 darüber → −1, höchstens 4, antippen = übernehmen, im Modus „auto“ vorgewählt)
  → eigene Satz-Änderungen (−/+ je Übung, `s.dm`) → Zeit kürzer/länger. Dauer = `trainTime` (Satzzeit `setWorkSec` + Pausen + Aufwärmen), gleiche Rechnung in `estMinutes`
  (Heute-Kachel, Einheit-Seite). Änderungen gelten nur für heute; `tfGo` übergibt den gerechneten Tag an `startWorkout`.
- Dropsatz/Myo-Reps (3.28, Nutzerwunsch 24.11.: Volumen reinholen, Kraft bleibt Priorität): `setSuggestions` schlägt höchstens 2 vor – nur Isolation/Rumpf,
  Muskel ≥ 3 Sätze unter Ziel (nach +1-Vorschlägen), Erholung nicht gelb/rot/krank, kein Muskelkater an der Gruppe, kein Schmerz passend zu `inj`, keine leichtere Woche.
  Last-Übung = Dropsatz, sonst Myo-Reps. Antippen → `slot.tech` → `entry.tech` + Zeile `TECH_TXT` über der Übung; gespeichert `workout.exercises[].tech` (Zusatzfeld);
  `E.weeklyMuscleSets` zählt so eine Übung +0,5 Satz. Grundübungen nie.
- Steigerungstempo je Übung (3.27, Nutzerwunsch 24.11.): `E.progProfile(ex, hist, rr, bw)` → `speed` fast/normal/slow (Rate %/Woche der besten Satzleistung,
  geklappte/gescheiterte Gewichtssteigerungen, Einheiten bis wieder oben; < 3 Einheiten = normal). In `recommendCore` (Doppelprogression): schnell = doppelte Stufe
  (max. +10 %) bzw. +2 Wdh., langsam = erst nach 2× Obergrenze steigern. Anzeige in der Übungsinfo („Dein Tempo“), Stand je Übung in `profile.prog[exId]` (nach jedem Training).
- Volumen-Hebel (3.31, Nutzerwunsch 29.11.: alles fürs Ergebnis selbst steuern): `E.volTargets` hält gelernte Ziele immer bei 10–20 (alte abgerutschte Werte erholen sich);
  `settings.skipM` = Muskeln, die er nicht trainiert (Standard `['calves']`, Einstellungen → Anpassungen, Chips `skipM`) → Ziel 0, keine Vorschläge, nicht im Bericht, `learnVolume` lässt sie aus.
  Startfenster: Muskel mit Ziel, aber 21 Tage 0 Sätze → höchstens 1 Vorschlag „+ Übung (3 Sätze)“ (Isolation/Rumpf, Favorit/bekannt zuerst, passend zu Ort und Schmerz; Slot `add-<muskel>`, nur heute, dauerhaft über „Plan übernehmen“).
  `E.recommend`: Grundübung in den letzten 2 Einheiten je mind. halbe Sätze mit Reserve 0 → erster Satz 1 Wdh. weniger + Hinweis (`rirGuard`).
- Pläne bleiben wie sie sind (3.32, Nutzerwunsch 29.11.: Studio-Plan = Favoriten, macht Spaß): Wochen-Lernen (`learnPlan`) behält nach `balancePlan` nur Zuwächse (`growOnly`: mehr Sätze oder neue Übung; gestrichene/getauschte/gekürzte Übungen kommen zurück)
  und wird immer als Frage vorgemerkt (`stagePlan`, auch im Modus „Vollautomatisch“). Trainings über 5 h = nicht beendet → Dauer zählt nirgends (`durOk`, Bericht, Formwerk-Sitzung ohne Start, `tools/coach.js`).
- 3.33 (Nutzerwunsch 30.11.): Training vergessen zu beenden → mind. 1 Satz und 45 min nichts (`idleActive`, `lastSetTs`) → beim Start/Zurückkommen Fenster `stale` „Training vergessen zu beenden?“, Speichern endet mit dem letzten Satz (+1 min).
  Aufwärmsätze (`warmups`): Grundübung ≥ 20 kg 3 Sätze, Ergänzung ≥ 40 kg 2 Sätze, sichtbar als Pillen `.wup` (seit 3.59 unter „So geht's“ und direkt über der Satztabelle, `wupHtml`), zählen nicht. Wochen-Lernen darf eine Übung tauschen, aber nur von Nicht-Favorit zu Favorit
  („Tausch: A → B“ in der Frage, `growOnly`). Formwerk 1.12: Gewicht > 3 Tage alt → schmale Zeile `.wnudge` unter der Erholungskarte.
- Tauschen im Training/Plan (3.61/3.62, Nutzerwunsch 13./14.12.: gleiche Bewegung UND gleiche Muskeln): `swapAlts(ex, slot, loc, used)` in `app.js` – Vorschläge der gleichen Bewegung, zuerst mit demselben ersten Hauptmuskel (`ex.prim[0]`), dann mit mindestens einem gemeinsamen Hauptmuskel; ohne gemeinsamen Hauptmuskel fällt weg. Reichen < 3, kommen andere Bewegungen mit gleichem Hauptmuskel dazu; sonst alte Liste.
- Bessere Übungen (3.34, Nutzerwunsch 30.11.): `E.betterOptions(day, si, loc, profile)` = bis zu 3 Übungen mit gleicher Bewegung (`pat`), gleichem Hauptmuskel, Grundübung bleibt Grundübung, Punktzahl ≥ +2 über der jetzigen (`scoreExercise`/`rankFor`), Favoriten zuerst. Plan-Reiter: Karte „Bessere Übungen gefunden“ → Fenster `better`, Tipp tauscht im Plan (Sicherung `vor-tausch`, `locked`), „Behalten“ → `profile.betterNo[slotId@loc] = exId`.
- 3.35 / Formwerk 1.13 / Worker 2.14 (Nutzerwunsch 30.11.): Morgen-Check zusätzlich Gefühl (`feel` 1 schlapp/2 normal/3 fit), `alc` (gestern Alkohol), `stress`; Worker `applyFeel` (fit hebt „leicht“ wegen gelb auf „voll“, schlapp senkt, Alkohol → `noUp` + Hinweis, Stress nur Hinweis), `/v1/readiness` liefert `alc/feel/stress`.
  Satzwerk `adjustDay`: fit → keine Gelb-Bremse, schlapp/Alkohol → keine Steigerung. Einstellung „Ich trainiere meist 1×/2×/3×+“ (`settings.freq`): 1× → `volTargets` je Muskel ≤ 6 (Schwerpunkt 8), Vorschläge ohne andere Plan-Tage,
  Startfenster-Vorschlag „Supersätze bilden“ (`ssPairs`: keine Mehrgelenksübung, keine überlappenden Muskelgruppen, höchstens 3 Paare, `ss = 'ssa<k>'`, erster Partner 15 s Pause).
- Feste Einheit (3.36, Nutzerwunsch 06.12.): `plan.fixedDay` (Fenster „Andere Einheit“, Chips `fixDay`) ist immer die nächste Einheit auf Heute und wird täglich angepasst. Ohne Festlegung überspringt `nextDayIdx` Tage ohne Grund-/Ergänzungsübung; bei `freq` 1 der Tag mit den meisten Grund-/Ergänzungssätzen.
- 3.37 / Worker 2.15 (Nutzerwunsch 06.12.): Trainer-Postfach (Knopf `trainer` mit `I.user` oben auf Heute, Fenster `trainer`, `FW.inbox/inboxSend`). Startfenster: Schmerz je Übung selbst wählen
  (`painSlots` aus `adjustDay`, `opts.painMode[slotId]` normal/light/swap, Knöpfe `pmSet`, setzt im Bestätigen-Modus die passenden `acc`-IDs). Kein Morgen-Check heute → Worker nimmt Muskelkater/Schmerz von gestern (`prev: true`);
  ist auch gestern nichts da, fragt das Startfenster „Wie geht's dir heute?“ (Fenster `qck`: Gefühl, Schmerz 5 Stellen Keiner/Leicht/Stark, Alkohol → `FW.quickCheck` → `/v1/checkin`).
- 3.40 (Nutzerwunsch 07.12.): `E.falling` (Leistung 3× um ≥ 3 % gefallen → keine Steigerung heute + Hinweis, Wochenbericht-Tag „fällt“); Zug zu Druck < 0,8 → +1 Satz Zug (`:+1z`); bei Baseball (`sportDaysEff`) hintere Schulter ≥ 2 Sätze/Woche sonst Vorschlag `add:rdelt`;
  Wiedereinstieg nach ≥ 10 Tagen ohne Training (`X.reentry`: ⅔ der Sätze, keine Steigerung, keine Dropsätze); Gewicht > 140 % des Bestwerts → Tippfehler-Hinweis beim Speichern. Kein Physio-Hinweis bei Schmerz (Nutzerwunsch), Volumen nie als Pflicht – nur anpassen, wenn es passt.
- 3.41 (Nutzerwunsch 10.12.: „als wäre ich du“): Häufigkeit ohne eigene Wahl aus den letzten 8 Wochen erkannt (`autoFreq` → `settings.freqAuto`, `E.freqOf`); Wiedereinstieg (`day._re`) ohne Zusatz-Sätze/-Übungen fürs Volumen
  (Sanity-Regel); Schmerz an einer Stelle, die heute keine Übung belastet → Hinweis „Training geht normal“ (Startfenster-Banner + `fwBox`).
- 3.42 (Nutzerwunsch 10.12.): Wochenfrage beim Trainer – Knopf blinkt (`.iconbtn.ping`), bis „Wie oft kannst du diese Woche trainieren?“ 1–4× beantwortet ist (`weekCard`, `A.weekN` → `profile.weekN {wk, n, t}`,
  auch im Startfenster solange offen); gilt in `E.freqOf` vor Einstellung/Erkennung, Vorschläge rechnen mit den restlichen Einheiten der Woche (`weekSeq`). Sätze-Lernen (`learnVolume`): geplant/gemacht je Übung
  (`workout.pl = [[exId, geplant, gemacht]]`) – alles geschafft + wenig Muskelkater + Leistung hält → +1, < 75 % geschafft oder Muskelkater ≥ 3 → −1, Muskelkater ≥ 2 → bleibt (`volTargets(…, raw)` ohne 1×-Deckel).
  Zeit knapp: gestrichene Isolationsübung kann als 1 Satz Dropsatz/Myo-Reps bleiben (Vorschlag `tq:`, `slot.keep1` → `timePlan` `it.one`). Dropsatz/Myo-Reps nur an echten Isolationsübungen (`role 'i'`).
- 3.43 (Nutzerwunsch 10.12.: alles nach Trainingslehre prüfen): Quellen Remmert/Pelland 2025 (je Einheit bis ≈ 11 anteilige Sätze je Muskel wirksam), Robinson 2024 (Nähe zum Versagen v. a. fürs Wachstum),
  Singer 2024 (Pause > 60 s besser, > 90 s kein Unterschied), Dropsatz-Metaanalysen 2023 (gleiches Wachstum, ½–⅓ der Zeit). Umsetzung: `E.slotRole` – Mehrgelenksübung auf Isolations-/Rumpf-Platz gilt als
  Ergänzung (Pause ≥ 2:45, eigener Wdh.-Bereich, Reihenfolge, `timePlan`); 1×/Woche Ziele 8 (Schwerpunkt 10) statt 6/8; Vorschläge: je Muskel und Einheit ≤ 11 anteilige Sätze, zusammen ≤ 5 Zusatzsätze (`room`/`take`),
  +2 bei großer Lücke, Zusatzübung auch wenn ein Muskel heute keine eigene Übung hat und < ½ Ziel (Bauch nachrangig); Vollautomatik wählt nur vor, was in die übliche Zeit passt (Median letzte 5 + 5 min,
  der Muskel mit der größten Lücke < ½ Ziel immer). Sanity: Regel „≤ 12 Sätze je Muskel/Einheit“ lief vorher nie (stand im Kommentar) – jetzt anteilig; Mehrgelenksübung Pause ≥ 120 s.
- 3.44 (Nutzerwunsch 10.12.: 80/20 – mittlerer Aufwand, bester Effekt): `settings.effort` (fehlt = „eff“ 80/20, „max“ = bisher), `E.effortOf`. 80/20: `volTargets` je Muskel ≤ 10 (Schwerpunkt 12), `learnVolume` steigert nicht darüber.
  Belege: Schoenfeld/Ogborn/Krieger 2017 (< 5 Sätze +5,4 %, 5–9 +6,6 %, ≥ 10 +9,8 %), Pelland et al. (anteilige Sätze, Wachstum flacht ab, Kraft ab ≈ 3 Sätzen/Woche kaum mehr), Mindestdosis ≈ 4 Sätze/Woche.
  Einstellungen → Training „Aufwand“ (`effortSet`). Pausen bleiben (Nutzerwunsch 3.15). Sanity: 80/20 → Wochenziel ≤ 12.
- 3.45 (Nutzerwunsch 10.12.: Tage/Wochen mit wenig Zeit): Zeit „Minimum“ im Startfenster (`ti` 3, `tiOf`, Reihenfolge Minimum/Knapp/Normal/Viel) = Mindestdosis: je Muskel eine Mehrgelenksübung (Skills bleiben) mit 2 Sätzen,
  höchstens 2 Isolationsübungen für sonst nicht getroffene Muskeln mit 1 Satz Myo-Reps/Dropsatz (sonst 2 Sätze), kein Rumpf; Pausen nur hier gekürzt (Grund 3 min, Ergänzung 2:30, Isolation 1:30), keine Volumen-Vorschläge (`day._min`,
  `slot._min` verhindert Zusatzsätze in `prescription`). Woche „Wenig Zeit“ (`weekCard` Chip `weekLite` → `profile.weekN.lite`) wählt Minimum vor. Sanity: Minimum ≤ 50 min, keine Zusatz-Sätze, Grundübung ≤ 2 Sätze, jeder Muskel mit Grundübung bleibt abgedeckt.
- 3.46 (Nutzerwunsch 10.12.: „80/20 für kurze Tage und co., sonst maximaler Aufbau“): `E.effortOf(profile, day)` Standard „max“; „eff“ nur bei `settings.effort === 'eff'` (Einstellung „Immer 80/20“),
  Woche „Wenig Zeit“ (`weekN.lite`, startet jetzt als „Knapp“ statt Minimum) oder Tag Knapp/Minimum (`day._eff`/`_min`, `volTargets(…, day)` in `setSuggestions`). Maximal: je Muskel 12, Schwerpunkt 16 (recomp 14), gelernt 10–20,
  1×/Woche 10/11 (80/20: 10/12 bzw. 8/10). Übungen mit viel Dehnung unter Last (`STRETCH` in engine.js) +1 Punkt außer bei „Immer 80/20“. Quellen: Baz-Valle 2022 (12–20 Sätze/Woche), Pelland (flacher, aber weiter steigend),
  Maeo 2021/2023, Wolf 2023/2025 (lange Muskellänge), Refalo 2024 (1–2 Wdh. Reserve ≈ Versagen fürs Wachstum, weniger Ermüdung → RIR bleibt). Sicherung im Startfenster: Einheit ≤ 128 min (Viel 145; erst Extra-Übungen,
  dann Sätze von Isolation aufwärts) und ≤ 12 anteilige Sätze je Muskel; `startWorkout` übernimmt die gekürzten `items`. `timePlan`-Deckel rechnen mit echten Sätzen (`setsOf` → `prescription`).
- 3.48 / Worker 2.17 (Nutzerwunsch 12.12.: Mini-Einheit zu Hause, zusätzlich zum Studio, Brust + Bizeps): Einstellungen → Training „Mini-Einheit“ (`settings.mini = {on, sets (0 = Auto, 2–4)}`, `settings.miniRemind`).
  Karte auf Heute (`miniCard`, unter „Nächste Einheit“): ein Tipp „Alles geschafft“ hakt alle Muskeln auf einmal ab (`miniSave`), „Anpassen“ (`SHEETS.mini`) ändert Sätze/Wdh./kg, „Rückgängig“ (`miniUndo`), „Trotzdem jetzt“ (`miniForce`).
  `E.miniPlan(profile, ctx)`: jeden zweiten Tag (`lastMini + 2`), nicht am Studio-Tag, nicht bei rot/krank; je Muskel ausgelassen bei erreichtem Wochenziel (Studio + Mini zählen, `volTargets`), ≥ 6 Studio-Sätze gestern, Muskelkater ≥ 2 oder Schmerz passend zu `inj`.
  Sätze: 2 für die ersten 3 Minis, dann 3 (Einstellung bis 4), leichtere Woche ×0,6, nie über dem Rest zum Wochenziel; Reserve fest 2 (Tag vor dem Studio ist ok: 2–4 Sätze bei Reserve 2 kosten wenig; Formwerk rechnet Brust nach ≈ 36–48 h erholt).
  Brust: Liegestütz-Kette (`grp 'push'`, `pat 'hpush'`, Start Füße erhöht, wenn er im Studio schwer drückt), alle Sätze an der Obergrenze → `chainStep` schwerer, deutlich darunter → leichter, sonst +1 Wdh.; Bizeps: abwechselnd Schrägbank-/Kurzhantel-Curl und Hammer-Curl (Gewicht/Wdh. aus `E.recommend`).
  Speicher: `profile.mini.log` (Trainings-förmig, `mini: true`) – bewusst AUSSERHALB von `st.workouts` (Plan-Rhythmus, Serie, Häufigkeit, Wiedereinstieg, Lernen bleiben unberührt). Zusammengeführt nur über `allW()`: Wochenvolumen (`weeklyMuscleSets`), Verlauf je Übung (`histOf`), Formwerk-Sync (`payload` setzt `mini: 1`), Wochenbericht-Tabellen.
  Morgen-Mitteilung (nur mit Formwerk + `FW.liveEnable()`, Schalter „Morgens erinnern“): `miniSync` meldet `PUT /v1/mini {on, remind, due, title, body}`; der Worker schickt um 8 Uhr EINE kurze Mitteilung, wenn `due ≤ heute`, heute keine Einheit, höchstens jeden zweiten Tag (`miniDaily`).
  Quellen: Saric 2018/2019 (Häufigkeit bringt bei gleichem Wochenvolumen wenig, Volumen entscheidet), Pelland/Remmert 2025 (je Einheit ≈ 11 anteilige Sätze), Kikuchi 2017 (Liegestütz ≈ Bankdrücken bei gleicher Last), Morán-Navarro 2017 (Versagen +24–48 h Erholung), Nippard 2025 (n = 1, tägliche Arme, +4,7 % Dicke, Volumen stieg mit). Keine direkte Studie „tägliche Mini-Einheiten bei Trainierten“ → als Zusatz mit Reserve 2, nicht als Pflicht.
  Sanity-Regeln `tools/sanity.js` („Mini …“): nie bei rot/krank, nur Brust/Bizeps, 1–4 Sätze, kein Muskelkater/Schmerz-Konflikt, nicht über dem Wochenziel, nicht an zwei Tagen hintereinander, nicht am Studio-Tag, keine Brust nach viel Studio-Brust gestern.
  3.48.1 (Nutzerwunsch 12.12.): Knopf „Morgen Studio“ auf der Mini-Karte (`A.miniGym`, `profile.mini.gym` = Datum, gilt nur heute) → `miniPlan(ctx.light)`: Brust höchstens 2 Sätze, Reserve 3 (`item.rir`), 1 Wdh. weniger; Bizeps unverändert. Beleg: Reserve 1–3 ähnliches Wachstum (Refalo 2024, Robinson 2024), weniger Ermüdung.
  3.48.2: Mini-Karte ganz oben auf Heute (`miniTop`), nur an Studio-Tagen (heute trainiert/läuft) unter der Einheit. „Morgen Studio“ wird erkannt (`gymTomorrowAuto`: der morgige Wochentag war in den letzten 8 Wochen ≥ 3× Studio), von Hand umschaltbar (`mini.gym` = Datum oder `off:Datum`). Formwerk bekommt die Mini als `mini: 1` (Ermüdung) und liefert Erholung/Muskelkater/Schmerz zurück.
  3.48.3 / Worker 2.18 (Nutzerwunsch 12.12.): Satzzahl entscheidet nur Satzwerk (Auswahl 2/3/4 aus den Einstellungen entfernt, `settings.mini.sets` bleibt lesbar). Erinnerungszeit frei wählbar (`settings.miniTime`, Standard 07:00, Schritte 30 min, 05–12 Uhr; `miniSync` sendet `time`); Worker-Cron `0,30 * * * *` → `/internal/mini` → `miniDaily` sendet ab der Zeit bis +4 h, einmal je 2 Tage.
- 3.63 (Nutzerwunsch 15.12.): Mini ohne Gewichtsvorgabe zu Hause – Anpassen-Fenster Sätze · Wdh. · Reserve (`miniAdj` Feld `rir`), Gewicht (3.63.1, Nutzerwunsch 15.12.: „wie im Studio“) über `kgFor`: Verlauf der Übung (`recommend`), sonst mittleres Kurzhantel-Gewicht aus dem Studio für denselben Muskel, auf die Gewichtsliste gerundet; editierbar (kg-Stepper). Wdh. über `repsFor` (letztes Mal +1 bis Obergrenze, dann Hinweis „etwas mehr Gewicht“); Karte zeigt „Pause 2–5 min, wie es passt“.
  Tauschen: `swapAlts` sortiert zusätzlich gleiche Bewegung (`pat`) vor andere. „Bessere Übungen“ (`betterList`) schweigt für einen ruhenden Ort (`locDormant`: ≥ 28 Tage kein Training dort).
  Abstand je Muskel (`GAP` in `miniPlan`): Bizeps täglich (Mini-Ziel mind. 14 Sätze/Woche, außer 80/20), Brust und Seitheben (`sdelt`, `db-lateral`/`lean-lateral`, höchstens 3 Sätze, Reserve 2) jeden zweiten Tag; Seitheben entfällt bei Schulter-Muskelkater ≥ 2, Schmerz an passender Stelle oder Baseball gestern mit Beschwerden. `miniCfg` ergänzt `sdelt` immer (außer `mini.noSide`).
  Vorsicht je Ort: `startCalc` – an einem Ort (Studio oder Zuhause) ≥ 28 Tage (oder nie) nicht trainiert → Wiedereinstieg wie nach ≥ 10 Tagen Pause (⅔ der Sätze, keine Steigerung, keine Zusatz-Vorschläge), Hinweis „Wiedereinstieg im Studio/zu Hause“. Wochenbericht: `facts.locs.<ort>.dormant` → für ruhenden Ort keine Vorschläge (Skill `satzwerk-wochenbericht`). Mini zählt nicht als Heim-Training.
- 3.64 (Nutzerwunsch 17.12.: alles fürs Ergebnis optimieren, Rolle/Mini/Baseball unverändert; Sicherung vorher: Branch `claude/backup-vor-3.64-2026-12-17` = Stand a4a2726 mit Satzwerk, Formwerk und docs – Rückkehr: `git checkout claude/backup-vor-3.64-2026-12-17 -- .`; Tags lassen sich in dieser Umgebung nicht pushen):
  Befund aus echten Daten (nur Auswertung, nichts im Repo): 1 Einheit pro Woche, 3–7 Sätze je Muskel, Beine fast ohne Volumen, automatischer Deload bei „3 Einheiten ohne Bestwert“ trotz wenig Training.
  `deloadNeeded`: Stillstand/fallende Leistung zählt nur bei echter Belastung (≥ 5 Einheiten in 21 Tagen, `st.dlLow` sonst); Formwerk-Signale (≥ 2) lösen weiter aus. Zyklus-Fenster „Deload beenden“ beendet auch eine automatische Woche (`deloadUntil`, `forceDeload`, neuer Zyklus ab heute, `dlAsk` heute = 21 Tage Ruhe).
  `E.planGaps(plan, profile, loc, max)`: Muskeln unter 60 % ihres Wochenziels (Plan zählt jede Einheit 1×) mit Zusatzübung (gleicher Hauptmuskel, am Ort vorhanden, nicht im Plan, Studio: Maschinen/Gewichtsübungen bevorzugt, Kreuzheben mit Langhantel gedämpft, Bauch zuletzt) für den Tag mit den wenigsten Sätzen. Plan-Reiter: Karte `gapCard` „Lücken im Wochenplan“ (nicht für ruhenden Ort); `A.gapAdd` (Sicherung `vor-luecke`, `addToPlan(di, id, sets)`), `A.gapHide` (`profile.gapNo[muskel]` = Datum + 14 Tage). Der Plan ändert sich nie von selbst.
  Ernährung (Nutzerwunsch 17.12.): nur, wenn es ohne Aufwand hilft – keine Eiweiß-/Kalorien-Karten in Satzwerk (eine Eiweiß-Anzeige wurde wieder entfernt).
- 3.65 / Worker 2.21 (Nutzerwunsch 17.12.: im Hintergrund so viel wie möglich automatisieren, Häufigkeit ist der größte Hebel): Studio-Erinnerung in der Tages-Erinnerung (`miniDaily`, `gym`/`gymGoal`/`gymName` über `miniSync`, Schalter `settings.gymRemind`, Standard an, sobald Mitteilungen eingerichtet sind: `gymOn()`):
  EINE Mitteilung „Training heute?“, wenn der Woche noch Einheiten fehlen und (fehlende ≥ verbleibende Tage − 1 oder ≥ 4 Tage kein Studio); nie an Studio-Tagen, nicht bei roter Erholung, höchstens jeden 2. Tag (`gym:sent`), ersetzt dann Mini/Rolle. Wochenziel = `E.freqOf` (Wochenfrage/Einstellung/erkannt). Worker-Test „Studio-Erinnerung“. Der Worker muss neu gebaut sein (Cloudflare baut aus `main`), sonst ignoriert er `gym`.
  Ausnahme zu 3.32 (Nutzerwunsch 17.12.: „automatisiere so viel wie möglich“): im Modus `adjMode 'auto'` ergänzt `gapAutoRun` (5 s nach dem Start) gravierende Plan-Lücken selbst – Muskel < 40 % des Wochenziels (`E.planGaps`), höchstens 2 Übungen, frühestens alle 14 Tage (60 Tage nach „Rückgängig“), nur am Ort des letzten Trainings und nicht für ruhende Orte, Sicherung `vor-luecke`; `profile.gapAuto {date, added[{planId,dayId,slotId,exId,name,day}], seen, undone}`; Karte `gapAutoCard` „Plan ergänzt“ auf Heute mit „Passt“ (`gapOk`) und „Rückgängig“ (`gapUndo` entfernt genau diese Plätze). Gestrichene/getauschte Übungen rührt es nie an (nur Zuwachs); im Modus „Bestätigen“ bleibt es bei Karte + Tipp.
  Heute: Karte `gapHome` „Dein Plan hat Lücken“ (Muskel < 40 % des Wochenziels) mit „Alle hinzufügen“ (`A.gapAll`, Sicherung `vor-luecke`) und „Ansehen“ (Plan-Reiter, Karte `gapCard` ab < 60 %). Plan ändert sich weiter nur auf Tipp.
- 3.66 (Nutzerwunsch 17.12.: Training soll maximal Spaß machen, meist läuft Tag A): `E.complementDay(plan, profile, loc, aIdx)` baut Tag B passend zu Tag A – Lücke je Muskel zum Wochenziel (A + B), andere Übungen als an Tag A (Favoriten von A ohne Favoriten-Vorteil, `used.favN`), Grundübung mit Bedarf zuerst, im Studio Maschinen/Gewichte, ≤ 11 anteilige Sätze je Muskel, Gesamtsätze ≈ Tag A (14–22). Angeboten nur, wenn an einem Ort ein Tag in 8 Wochen ≥ 3× lief und ein anderer nie (`tagbInfo`, nicht für ruhenden Ort): Karte `tagbCard` auf Heute (statt `gapHome`) und im Plan (statt `gapCard`), Fenster `SHEETS.tagb`, „Übernehmen“ (`tagbApply`: Sicherung `vor-tagb`, ersetzt nur die Übungen dieses Orts, der andere Ort bleibt; Name „… A“ → „… B“; `profile.tagbUndo`), „Rückgängig“ im Hinweis (`tagbUndo`), „Später“ = 30 Tage (`profile.tagbNo[planId@loc]`). `gapAutoRun` wartet, solange der Vorschlag offen ist.
  Wdh.-Einbruch im Training (`recommendCore`): letzter Satz unter dem Wdh.-Bereich → restliche Sätze leichter, höchstens −10 % (`out.backoff`), sonst bleibt das Gewicht. Einmalig (`dlFix`, `profile.dlFix366`): automatische leichtere Woche, die trotz < 5 Einheiten in 21 Tagen und ohne Formwerk-Signale lief, wird beendet.
- 3.67 (Nutzerwunsch 17.12.: priorisierte Muskeln zuerst; lieber mehr Volumen als lange Pausen, über 3:30 zieht das Training zu lang – Kosten/Nutzen): `E.REST_MAX = 210` begrenzt jede Pause (auch gelernte `restAdj`, Kraftziel), bei Wdh.-Einbruch hilft stattdessen der Back-off (−10 %). Reihenfolge im Training (`startCalc`): Skill → schwere Übungen (priorisierte Muskeln `E.prioMuscles` = `answers.priority` zuerst) → Isolation (priorisiert zuerst) → Rumpf. `complementDay` füllt priorisierte Muskeln zuerst (+3 Bedarf), stellt sie nach vorn, Budget Tag A + 3 Sätze (≤ 22).
- 3.68 (Nutzerwunsch 17.12.: priorisierte Muskeln bevorzugt, gestaffelt – erst schwere Übungen, dann kleine, je priorisiert zuerst; „wenn ich etwas gegen die Trainingslogik mache, soll ein Fenster kommen“): Startfenster-Vorschläge (`setSuggestions`) nehmen priorisierte Muskeln mit Lücke zuerst, Zeit-Kürzung kürzt erst nicht priorisierte. Trainingslogik-Wächter (`guardPlan`/`guardEx`/`guard`, Fenster `SHEETS.guard` „Abbrechen“/„Trotzdem machen“, `wrapGuards()` in `boot` legt sich um `slotStep`, `slotDelYes`, `addToPlanDo`, `slotSwap`, `slotMove`, `exMove`, `focusEx`, `setPlus`): je Muskel/Einheit ≤ 11 anteilig, je Woche ≤ max(20, Ziel × 1,5), priorisierte ≥ 60 % Ziel, Muskel mit Ziel nicht ganz raus, nichts für „nicht trainieren“, Pause ≤ 3:30 (bewusst länger → `slot.restOk`, dann nicht gekappt) / Grundübung ≥ 2:30, Wdh. 3–30 (Grundübung ≤ 20), Isolation nicht auf Grundübungs-Platz, Beschwerde passend zu `inj` (außer Favorit), im Training Isolation nicht vor offener Grundübung (einmal je Training), Zusatzsatz nach Leistungsabfall. Neue Regeln dort ergänzen.
- 4.9.15 / Worker 2.28 (Nutzerwunsch 20.12.: Mini fast täglich, aber nicht am Studio-Tag und nicht am Tag danach – fit fürs Training, danach erholen): `miniPlan` gibt am Tag nach einem Studio-Training nichts aus („Gestern war Studio – heute erholen“, „Trotzdem jetzt“ geht weiter); nach „heute gemacht“ ist Mini morgen wieder dran (`next` +1); je Muskel gilt weiter `GAP` (Bizeps täglich, Brust/Seitheben jeden 2. Tag). Worker: Mini-Erinnerung auch an Folgetagen (nur noch „heute schon“ blockt), nicht am Tag nach einer Studio-Einheit. Sanity-Regel „Mini am Tag nach dem Studio“.
- 4.10 (Nutzerwunsch 20.12.: „App soll selbst entscheiden – Übung dazu/weg, Volumen rauf/runter, Lernmodell lernt immer, egal ob 1×/2×/3× pro Woche“; Quellen nur als Abstracts gelesen: Halperin 2022 Reserve-Schätzung genauer bei ≤ 12 Wdh., Schoenfeld 2017/Lopez 2021 Wachstum lastunabhängig, Refalo 2023 Versagen nicht nötig, Umbrella-Review 2024 Volumen = stärkster Hebel, Pelland ≈ 11 anteilige Sätze je Einheit, Repeated-Bout-Metaanalyse 2023 neue Übung = mehr Muskelkater beim ersten Mal):
  Wdh.-Bereiche für Gewichtsübungen fest (`E.REP_POLICY`/`E.repRange` in `prescription`, `custRR` gewinnt): Grundübung 5–10, Ergänzung 6–12, Isolation 6–14, Seitheben 8–16; `plateauRR(role, cur, ex)` und Mini halten sich daran. Sanity-Regel „Wdh.-Bereich weicht von Nutzervorgabe ab“.
  `learnVolume` nach EINHEITEN: Fenster ≥ 42 Tage bzw. bis zur 6.-letzten Einheit (≤ 120 Tage), Experiment-Ergebnis nach 3 Einheiten mit dem Muskel (≥ 10 Tage) statt 3 Wochen, Pause nach Experiment = 2 Einheiten, priorisierte Muskeln bekommen Test-Plätze zuerst. `model.js`: Trend je Übung ab 3 Einheiten (Theil-Sen über die Einheiten, Lücken zählen nicht als Stillstand), `enough` ab 3 Einheiten.
  Wochen-Lernen im Modus „Vollautomatisch“ direkt übernommen (`applyLearn`, Karte „Plan automatisch angepasst“ mit Rückgängig, `decLog`); `growOnly(pl, days, down)` darf bei gesenktem Ziel 1 Satz kürzen (mind. 2) und höchstens eine Nicht-Favoriten-Isolationsübung streichen, wenn der Muskel anders abgedeckt ist (Grundübungen/Favoriten nie). Modus „Bestätigen“ fragt wie bisher.
  Einmalig `planTune410` (`profile.tune410`, Sicherung `vor-plan-4.10`): in der meistgelaufenen Studio-Einheit 2. Brustübung (obere Brust, `E.pickAdd`) und Latziehen (falls kein Zug von oben im Plan, sonst schwächerer Rückenteil) mit je 2 Sätzen, dafür −1 Satz an einer Isolationsübung desselben Muskels (≥ 4 Sätze). Deload unverändert (bei 1–2×/Woche selten nötig).
- 4.11 (Nutzerwunsch 20.12.: „in den optimalen Bereich“, Muskelkater und Gewöhnung beachten; Quellen nur als Abstracts/Vorabdrucke: Schoenfeld 2017, Baz-Valle 2022, Pelland 2024/Remmert 2025, Repeated-Bout-Metaanalyse Doma 2023): `volTargets` Untergrenze im Modus Maximal normal 12, Priorität 16 (auch bei recomp; gelernt bis 20), `learnVolume` senkt nie darunter (Erholung regelt die Tagesanpassung). Priorität je Muskel: `settings.prioM` (Liste, gewinnt vor `answers.priority`, `E.prioMuscles`), Einstellungen → Abschnitt „Muskeln“ (`A.musMode`: Nicht = `skipM`, Normal, Priorität = `prioM`); Einstellungen in Abschnitten Training · Muskeln · Mini · Erinnerungen & Signale · Anzeige · Profil · Daten (`.setsec`).
  Aufbau schrittweise (Gewöhnung): Wochen-Lernen je Muskel höchstens ±2 Sätze und 1 neue Übung pro Woche, Tagesdeckel 30 Sätze (`balancePlan` `opts.maxDay`); Lernen rechnet am Ort, an dem der Plan läuft (`learnLoc`: Plan für Studio + Zuhause ohne `place` fiel vorher auf Zuhause). Einmalig `ramp411` (`profile.ramp411`, Sicherung `vor-volumen-4.11`) = erster Schritt sofort, Karte mit Rückgängig. Erstes Mal einer Übung (kein Verlauf): Reserve +1 (`presc.first`, Zeile „Erstes Mal …“). `dlLoadCheck`: laufende leichtere Woche ohne Belastung (< 7 Einheiten/28 Tage, nicht selbst gestartet = `forceDeload`) endet beim Start. Sanity „Wochenziel unter dem optimalen Bereich“.
- 4.11.1 (Nutzerwunsch 21.12.: „unter 2 Sätzen braucht die Übung gar nicht drinstehen“): jede Übung mind. 2 Sätze – leichtere Woche (`prescription`), Muskelkater/Schmerz leicht/Baseball/Erholung rot (`adjustDay`), eigene −/+ im Startfenster (`clampS`) und im Plan; Ausnahme nur bewusster 1 Satz Dropsatz/Myo-Reps (`tech`/`keep1`, Minimum). Sanity „Übung mit nur 1 Satz“, Minimum-Einheit ≤ 55 min.
- 4.12 (Nutzerwunsch 21.12.: „Fühle ich mich schlecht, gehe ich nicht. Gehe ich trotzdem, dann nicht für weniger als 3 Sätze Brust, 3 Rücken, 2–3 Beine, priorisierte zuerst, Grundübungen 2–3 – sonst lohnt die Fahrt nicht“):
  Untergrenze je Training `E.sessionFloor(items, ctx)` (rein, getestet) am Ende von `startCalc` NACH allen Kürzungen (Erholung rot/gelb, Muskelkater leicht/mittel, Schmerz leicht, Baseball, leichtere Woche, Zeit inkl. Minimum, Wiedereinstieg, Deckel): priorisierte Muskeln je 3, Brust 3, Rücken (Lat + oberer Rücken) 3, Beine 3, Bizeps/Trizeps/Schultern je 2 (`E.FLOOR_G`), Grundübung 3 (nicht im Minimum), jede Übung 2 – nie mehr als der Plan heute vorsieht (`planned` = Plan-Sätze), Grundübungen zuerst aufgefüllt, eine nur wegen Zeit gestrichene Übung kommt zurück (`it.back`). Geschützt: starker Muskelkater (≥ 3) an der Gruppe, starker Schmerz passend zu `inj`, krank, „nicht trainieren“. Zeile „+N Satz: Mindestmenge …“ über der Übung (`it.adj` → `e.adj`); `startWorkout` übernimmt jetzt auch höhere Satzzahlen aus `items` (`it.floor`). Minimum dauert damit ≈ 60 min (Sanity ≤ 65, Grundübung ≤ 3).
  Fehler aus 4.11.1 behoben: ein Kommentar hatte `const find` im Startfenster auskommentiert → „+Satz“-Vorschläge und eigene −/+ wirkten nicht (Sanity-Regel „Vorschlag „+Satz“ wirkt nicht“). Sanity „Untergrenze je Training unterschritten“.
- 4.12.1 (Nutzerwunsch 21.12.: „alles durchgucken, es soll richtig funktionieren“): Gesamtprüfung mit echten Daten. Behoben: automatische Plan-Lücke setzte eine fast gleiche Übung an denselben Tag (zweiter Beinbeuger) – `planGaps` meidet die Bewegung (`pat`), die der Tag für diesen Muskel schon hat; Gewöhnung: höchstens 1 neue Übung pro Woche auch über alle Wege (`newExRecent(7)`: Plan-Anpassung 4.10, Lücke automatisch, Tag B, Wochen-Lernen „Neu: …“ → `gapAutoRun` wartet, `balancePlan maxNew 0`), Lücke automatisch = 1 Übung mit 2 Sätzen. Kachel „Nächste Einheit“ rechnet über `startCalc` (gleiche Zahlen wie das Startfenster inkl. Untergrenze).
- 4.13 (Nutzerwunsch 21.12.: schwer zu steigern, zweite Übung nur wenn sinnvoll, Tausch nur bei Stillstand, Zeit, „goldene Mitte“ beim Volumen; Quellen nur Abstracts/Vorabdrucke: Kassiano 2022 Review Übungsvariation – gezielt für Bereiche ja, doppelt/häufig wechseln nein; Remmert/Pelland ≈ 11 anteilige Sätze je Einheit, Kraft ≈ 2 direkte Sätze; > 5 Sätze je Übung kaum mehr; Chaves 2020 Schrägbank obere Brust):
  Steigerung: Top-Satz-Regel in `recommendCore` – mehr Gewicht, sobald der ERSTE Satz die Obergrenze erreicht (Reserve höchstens 1 unter Plan) und kein Satz mit dem Gewicht unter der Untergrenze liegt (vorher alle Sätze oben – bei Abfall 8-7-6-4 nie erreichbar); Reserve 1 bei Ziel 2 zählt als im Plan (+1 Wdh.); Tempo „langsam“ bremst nur nach gescheiterter Steigerung (`pg.fail`). Sanity „Top-Satz-Regel“, „Reserve im Zielband“.
  Zweite Übung: `balancePlan` gibt erst der vorhandenen Übung Sätze (bis 5, Isolation 4), neu nur wenn voll; 80/20 (Knapp/Minimum/„Immer 80/20“) → in `startCalc` je Hauptmuskel nur die wichtigste Übung (+1 Satz, ≤ 5, `drop2`, `it.up`). Tausch nur bei Stillstand (`stuckEx`: Plateau-Stufe ≥ 2) – „Bessere Übungen“ und Favoriten-Tausch im Wochen-Lernen.
  Zeit: Normal ≤ 115 min (Ziel 90–100), Viel ≤ 130 (Sanity 122/135). Volumen nach Erholung: `learnVolume` darf bei schlechter Erholung (oft gelb/rot, Sätze nicht geschafft, starker Muskelkater) bis 10 (Priorität 12, 80/20 8) senken, markiert in `plan.learn.low[m]` (nur dann lässt `volTargets` < 12/16 zu); gute Erholung → +1 je Woche zurück.
- 4.13.1 (Nutzerwunsch 21.12.): Anpassungszeilen (`entry.adj`) stehen im Training nur noch in der Übungsliste, nicht mehr doppelt über der Übungskarte (`focusCard`); „Erstes Mal“ und Plateau-Hinweis bleiben dort.
- 4.13.2 (Nutzerwunsch 21.12.): Reserve über 3 ist ungenau (Schätzfehler wächst mit der Reserve) – in `recommendCore` zählt sie höchstens als 3 (kein „Zusatzsatz wegen viel Reserve“ allein aus Reserve 4+, +2 Wdh. nur bei Reserve ≤ 3). Wochen-/Lernlogik zählt Sätze mit Reserve ≥ 4 weiter nur halb bzw. gar nicht als hart.
- 4.13.3 / Worker (Nutzerwunsch 21.12.): im Training nur EINE Mitteilung – wenn die Pause vorbei ist. `POST /v1/live` mit `restEnd` oder `silent` speichert nur den Stand (Alarm), sendet nichts sofort; Satz-/Start-/Ende-Aufrufe in `liveSend`/`finishWorkout` sind `silent`. Wirkt erst, wenn der Worker neu gebaut ist (Cloudflare baut aus `main`).
- 4.14 (Nutzerwunsch 21.12.): einseitige Übungen (`ex.uni`) zeigen über der Satztabelle klein/fett „Starte mit: Links/Rechts“ (`.uniside`, `uniSide(exId)`); Seite wechselt bei jedem gespeicherten Training (`profile.uniSide[exId] = {s, d}`, `uniSideSave` in `finishWorkout`), erstes Mal Links. Mini-Einheit noch ohne.
- 4.15 (Nutzerwunsch 21.12.: Pausen nicht überall so lang; Quellen nur Abstracts: Schoenfeld 2016, Grgic 2017, Singer 2024): Startpause je Übung `E.restFor(role, ex, goal)` – Grundübung Langhantel/Beine 3:30, sonst 3:00; Ergänzung Maschine/Kabel 2:15, frei 2:30; Isolation 1:45, kleine Muskeln (Arme, Seitheben, hintere Schulter, Waden) 1:30; Rumpf 1:00 (Kraft-/Fit-Ziel wie bisher). Plan-Pausen auf altem Standard (`REST_OLD`: 210/165/120/90) werden in `prescription` ersetzt, eigene bleiben (keine Datenänderung). `learnRest` lernt jetzt in beide Richtungen: Wdh. halten (≤ 1 weniger) 2 Einheiten in Folge → −15 s (`restAdj[exId].ok` zählt), knapp (−2) mit deutlich längerer echter Pause → +15 s, Einbruch → +30 s; Untergrenzen `E.REST_MIN` (Grund 2:30, Ergänzung 2:00, Isolation 1:15, Rumpf 0:45). Sanity „Pause unter der Lern-Untergrenze“ (nur Normal/Viel).
- 4.16 (Nutzerwunsch 21.12.): Pause schon während der Übung (`commitSet` → `set.rd`, `liveRest`): Wdh. gleich/−1 zum vorigen gewerteten Satz bei gleichem Gewicht → nächste Pause −15 s, −3 oder mehr → +30 s, Grenzen `E.restMin`/`E.restMax`, nicht bei Supersatz/Deload. Knopf „Zeit knapp“ in der Werkzeugleiste (`cutSet`, statt „Notiz“ – Notiz jetzt im Mehr-Fenster) streicht einen offenen Satz, Mehr → „Zeit knapp: restliche Sätze streichen“ (`cutRest`; ohne erledigten Satz ganze Übung: `entry.cutAll`), Rückgängig `cutUndo`; `setMinus` zählt ebenfalls als gestrichen (`entry.cut`). Reserve-Fenster: „Nicht werten“ (`rirNc` → `set.nc`): Satz zählt für den Ablauf, wird aber NICHT gespeichert/gewertet (Empfehlung, Steigerung, Rekord, Pause-Lernen, Volumen). Beenden-Fenster: offene Sätze „Zeit knapp“ (Standard) oder „Nicht geschafft“ (`a.openFail`). `workout.pl` = `[exId, geplant − gestrichen − nicht gewertet, gemacht, gestrichen, nicht gewertet]` (Felder 4/5 neu) – Volumen-Lernen und leichtere Woche lesen gestrichene Sätze so nicht als „nicht geschafft“.
- 4.16.1 (Gesamtprüfung 21.12. mit echten Daten): Untergrenze je Training (`sessionFloor`) erhöht zuerst eine vorhandene Übung des Muskels (auch 1 Satz über ihren Plan, bis 5), bevor eine zweite Übung zurückkommt; im Minimum gestrichene Plätze (`day._minOut`) stehen dafür im `pool`. Hinweistext nennt die erreichte Satzzahl.
- 4.16.2 (Nutzerwunsch 21.12.): fehlen einem Muskel Sätze bis zur Untergrenze und hat der Plan eine zweite Übung am selben freien Gerät (Kurzhantel, Langhantel, Band, Ringe … – nicht Maschine/Kabel), kommt sie direkt nach der Partner-Übung zurück (`it.pair`), dort reicht 1 Satz (nur in diesem Fall, höchstens 2), kein Gerätewechsel ≈ 1–2 min; Puffer: Minimum dann ≤ 68 min. Sanity: Partner direkt davor, ≤ 2 Sätze.
- 4.17 (Nutzerwunsch 21.12.): **Übungen nie ohne Frage tauschen**, auch bei „Vollautomatisch“ – Tausche aus Lernen/Plan-Neuauswahl nur in `profile.swapAsk` vormerken (`queueSwap`), alle Tausche (auch Schmerz/Muskelkater/Baseball) im Startfenster mit „Behalten/Tauschen“ fragen (nichts vorausgewählt, `X.open` sperrt den Start; `profile.swapNo` = abgelehnt). Neue Tausch-Wege immer über `queueSwap`. Sanity „Übung ohne Frage getauscht“ (Tests rechnen mit `swAll`).
  **Aktive Trainingstage** (`day.off`, Plan-Reiter Karte „Aktive Trainingstage“, mind. einer): aktive kommen der Reihe nach (`nextDayIdx`), ausgeschaltete zählen weder im Wochenvolumen noch werden sie angepasst (`activeView`/`planVolume` in engine.js).
- 4.18 (Nutzerwunsch 22.12.: „bei Übungen immer fragen“): auch **Dazunehmen und Streichen** nur mit Ja, in beiden Modi. Wochen-Lernen merkt sie in `profile.exAsk` (`queueEx`, abgelehnt `profile.exNo`), Vorschläge „+ Übung“ sind nie vorgewählt (abgelehnt `profile.addNo[muskel]` = 14 Tage) – alles im Startfenster „Deine Übungen – du entscheidest“, Start erst nach Antwort. Entfernt: automatische Lücken-Ergänzung (3.65, `gapAutoRun`), `planTune410`, Plan-Neubau beim Start; „Ausgleichen“ zeigt immer erst die Vorschau. Ersetzt frühere Regeln, die Übungen selbst hinzufügen/streichen. Neue Wege, die Übungen ändern, immer als Frage.
  Muskel-Stufe **„Wenig“** (`settings.lowM`, `E.lowMuscles`, zwischen Nicht und Normal): 6 Sätze/Woche, keine Mindestmenge je Training, ans Ende, bei Zeit zuerst gekürzt; Wochen-Lernen kürzt schrittweise. **Trainingstag aktiv/aus** auch in „Tag bearbeiten“.
- 4.19 / Formwerk 2.4 / Worker 2.29 (Auftrag 22.12.): **Plateau-Finder** ersetzt die Stufenleiter aus 4.8 (`profile.plateau` bleibt nur liegen): `E.plateauFind` (3 vergleichbare Einheiten ohne mehr Gewicht/Wdh.; Leistung ohne Reserve), `E.plateauReason` (Reihenfolge: zu selten > 10 Tage im Schnitt oder Lücke > 14 → Erholung −10 bzw. Schlaf −45 min an 2 von 3 Tagen → Sätze < 70 % Ziel → kein klarer Grund), `E.plateauAfter` (nach 3 Einheiten: geholfen?). Zustand `profile.plat[exId]`, Karte `platCard` nur bei der Übung (nie als Fenster), genau EINE Änderung (`platKind`), bei Schmerz kein „mehr“; Zusatzsatz ist gegen Kürzung/Gegenempfehlung geschützt (`platKeep`).
  Einheiten-Merker: `workout.flags {deload, reduced, aborted, reentry}` (leer = normal, fehlt = alt → vorsichtig geschätzt), `exercises[].rd` = Übung reduziert; gehen an den Worker. Tageswerte aus Formwerk: `satzwerk.formwerkHist` (`FW.dayHist/fetchHist`, 1×/Tag).
  **Gerät besetzt** (`SHEETS.swapWorkout`): erst „Später machen“, sonst 3 Empfehlungen (`swapBusy`, beste zuerst), darunter „Weitere passende“ (Nutzerwunsch 22.12.) mit letzten Werten + Startgewicht (`swapStart`), ohne Verlauf Testsatz (`entry.test`), nie ein erfundenes Gewicht. Erledigte Sätze bleiben, nur der Rest wechselt; gilt nur heute (`entry.swapped`, `planDiff` ignoriert den Platz).
  Formwerk-Karte „Passt der Erholungswert zu dir?“ (`recoveryCheck`): nie Einheiten nach ihrer Leistung aussortieren (verfälscht das Ergebnis), die Erholungszahl selbst bleibt unverändert.
- 4.7 (Auftrag 18.12.: Deload nur bei Bedarf, Roadmap Etappe 7): kein Kalender-Deload mehr – `weekInfo`: `deload` nur bei `forceDeload`/`deloadUntil`, Phasen als Welle (`wave`/`cyc`), `mesoWeek` = Wochen am Stück; Anzeige „Woche N · Label“. Entscheidung als reine Funktion `E.deloadCheck` (Belastung ≥ 7 Einheiten/28 Tage UND ≥ 40 effektive Sätze/Woche; Punkte: Stillstand ≥ 2 Übungen, fallende Leistung, Formwerk, ≥ 40 % Sätze ohne Reserve, geplante Sätze < 85 % geschafft; ab Woche 5 mit ≥ 2, ab Woche 4 mit ≥ 3 Punkten, Netz Woche 9), `deloadNeeded` in app.js liefert nur die Daten (`st.dlList`, `st.dlLow`). Effektive Sätze (`weeklyMuscleSets`): Reserve ≥ 5 = 0, Reserve 4 = ½. `learnVolume`: Fortschritt → Volumen bleibt; +1 nur als Experiment bei Stillstand (`plan.learn.exp[m] {from,to,start,base}`, höchstens 2, Nachkontrolle nach ≥ 21 Tagen und ≥ 3 Einheiten: wirkt → `learn.ref`, sonst zurück; `expEnd` = 21 Tage Pause). Pausen-Deckel `settings.restMax` 210/240 (`E.restMax`, `capRest`). KH-Seitheben 10–20 Wdh. Sanity: Pause ≤ Deckel, keine Deload-Woche ohne Auslöser.
- 4.8 (Auftrag 18.12., Roadmap Etappe 8): Entscheidungsprotokoll `profile.decLog` (nur anhängen, ≤ 300; `decLog(rule, area, old, neu, why, {exs, expect})`, `decLogFill` füllt nach 14 Tagen `result.perf`, Anzeige Mehr → „Warum geändert?“ = `SHEETS.decLog`): Deload start/ende, Volumen/Experiment (`volAccept`), Gewichtssteigerung (`finishWorkout`), gelernte Pause, Plan-Lücke automatisch, Tag B, Plateau. Plateau-Leiter `profile.plateau[exId] {stage, since, rrDone, hide}` (`E.plateauStep` rein, `plateauUpdate` nach Training; nur Grund-/Ergänzungsübungen, ≥ 3 Einheiten/28 Tage, nie bei Deload/Wiedereinstieg/noUp): Stufe 1 Hinweis in der Übung (`plHint`), 2 Startfenster-Vorschlag `pl:<slot>` Wdh.-Bereich wechseln (`E.plateauRR`, nie vorgewählt, `tfGo` speichert `custRR` im Plan, Sicherung `vor-plateau`), 3 Karte `plateauCard` → Plan-Fenster der Übung. Wächter schlanker: großes Fenster nur bei Beschwerden, Satzdeckel (je Einheit/Woche/heute) und „nicht trainieren“ (`HARD` in `wrapGuards`), sonst sofort ausführen + Hinweis (4 s) mit „Rückgängig“ (`guardUndo`, Plan-Aktionen). Arzt-Hinweis nur bei „stark“ an derselben Stelle an 3 Tagen in Folge (`physioHint`, `profile.painLog` = nur Tage + Stellen, 14 Tage).
- 4.9 (Auftrag 18.12., Roadmap Etappe 9): `MODEL.suppEffect` vergleicht erst ab ≥ 56 Tagen seit dem ersten Eintrag und ≥ 6 Trainingstagen je Seite, Text immer „Trend, nicht belastbar“. Hinweis „Gewicht sinkt schnell und Kraft fällt – etwas mehr essen“ (`cutHint` auf Heute, `E.bwTrendPct`/`E.cutWarn`: `bwLog`-Trend < −0,5 %/Woche über 28 Tage UND ≥ 2 Grund-/Ergänzungsübungen fallend/stillstehend, keine neuen Eingaben). `tools/sim.test.js` = 12-Wochen-Simulationen mit gefälschter Uhr (stetig, Plateau, Ermüdung, 3 Wochen Pause, wechselnde Zeit, nur Kurzhanteln, 1×/Woche; in `pruefen.yml`). Bericht: `docs/BERICHT-4.9.md`.
- Woche Studio · Rolle · Schritte (3.49 / Formwerk 1.15 / Worker 2.19, Nutzerwunsch 12.12.: wieder in Form ohne großen Aufwand; Rolle = Indoor-Rad jeden 2. Tag 30–45 min locker, Ziel 3×/Woche, Schritte 7.500/Tag):
  Formwerk ist die Hauptquelle (Garmin), `/v1/today.week` (`weekView` in model.js), `FW.week()/ride(on)/goals(patch)`. Heute: Karte „Diese Woche“ (seit 3.50 `weekCard3`) (3 Kacheln Studio/Rolle/Schritte Ø, Rand Eisweiß bei Ziel erreicht, Zeile „Rolle heute dran“ + „Gefahren“),
  nur mit Formwerk und ohne laufendes Training; Tipp → `SHEETS.wk` (Fahrten, Schritte, Ziele `wkRide`/`wkStep`). Studio-Ziel = Wochenfrage `weekN.n`, sonst Formwerk. Rolle zählt automatisch aus Garmin-Radfahrten ≥ 10 min, sonst von Hand (`rideOn/rideOff`).
  Erinnerung: Einstellungen → Signale → Karte „Tages-Erinnerung“ (`remindSet`, Schalter `miniRemind`/`rideRemind`, Uhrzeit `miniTime`) = EINE Mitteilung am Tag für Mini + Rolle (`miniSync` sendet `ride`). Rolle nie an Studio-Tagen und nicht bei rot.
- Wochenbericht als Tabellen (3.30, Nutzerwunsch 29.11.): `coachTables(c)` in `SHEETS.coach` rechnet aus den Trainings der Berichtswoche (`coachWeek(id)`, id „JJJJ-Www“) vier Kennzahlen gegen die Vorwoche, Muskel-Tabelle (Sätze gegen `volTargets`, zu wenig zuerst), Übungs-Tabelle (beste Satzleistung gegen früher, `rtag` Rekord/neu/schwächer) und eine Erholungs-Zeile aus `FW.volSignals()`. Texte/Punkte bleiben vom Trainer (`coach.json` unverändert, Sonntagsaufgabe unberührt). CSS `.rkpis/.rtab/.rrow`.
- Wochenbericht auffälliger (3.27 / Worker 2.11): ungelesen = Navy-Karte mit „Neu“ ganz oben auf Heute (`coachUnseen`, bis geöffnet; 3.27.1); im Training springt die Seite beim Antippen einer Übung nicht mehr nach oben; neuer Bericht per `PUT /v1/coach` → Mitteilung „Dein Wochenbericht ist da“
  (gleiches Abo wie die Training-Mitteilung, nicht während eines laufenden Trainings, nur einmal je Bericht).
- Im Training sind erledigte Übungen antippbar (`a.pin`, bleibt offen bis zum nächsten Satz; Panel-Knopf „Nächste Übung“ = `nextOpen`) (3.26.1).
- Ziel Muskelaufbau, Reserve (RIR) bewusst 1–2 (Nutzerwunsch), siehe `RIR_PLAN` in `engine.js`.
- Der Nutzer spielt Baseball; Wochen-Check-in passt Volumen an. Spiel-/Trainingstage (`sportDays`) → Hinweis auf der
  Startseite, wenn heute/morgen Spieltag ist und der nächste Tag schwere Bein-/Überkopf-Grundübungen hat (`sportHint`).
- Effizienz-Prinzip (Nutzerwunsch, „2-5-15“ sinngemäß): pro Muskel/Woche ~10 harte Sätze,
  Schwerpunkte ~14, Deckel 15, mitbeteiligte Muskeln zählen halb, Skills nur 2×/Woche.
  `balancePlan()`/`planVolume()` in `engine.js`; läuft in `buildPlan` und einmalig für alte Pläne
  (`plan.bal`). Nach dem Pflichtprogramm gibt es „Freies Training“ mit Vorschlägen.

## Widerstandsbänder
Bei passenden Übungen (`canBand` in `engine.js`) gibt es im Training den Reiter „Widerstandsband“
(Farben in `BANDS` mit grober kg-Hilfe). Der Satz speichert `band`; `effLoad`/`setScore`/`recommend`
rechnen die Hilfe heraus, mit Band kein Zusatzgewicht. Beim nächsten Mal fragt die App
„Letztes Mal mit Band … – heute wieder?“.
Achtung: gespeicherte Sätze haben kein `done`-Feld – im Engine immer `done !== false` prüfen.

## Gewichte, Supersätze, Notizen
- Eigene Gewichtsliste pro Übung und Ort: `profile.exW[exId + '@' + loc]` (Knopf „⚖ Gewichte“),
  `loadOptions` nimmt sie vorrangig.
- Supersätze: gleiche `ss`-ID an Plan-Slots (`slot.ss`) oder Trainings-Einträgen (`entry.ss`).
  Nach einem Satz geht es direkt zum Partner (15 s), nach der Runde normale Pause (`commitSet`).
- Notizen bleiben pro Übung: `profile.exNotes[exId] = {t, d}`; angezeigt im Training, Tagesfenster,
  Plan und Übungsinfo.

## Garmin
Tagesform aus Garmin-Werten wurde gebaut und auf Wunsch des Nutzers wieder entfernt: Garmin gibt
Trainingsbereitschaft, Body Battery und (wahrscheinlich) HRV nicht an Apple Health weiter, nur
Ruhepuls/Schlaf – zu wenig Nutzen. Die Tagesform kommt aus der Satzleistung (`dayForm` in
`recommend`) und dem Wochen-Check-in. Nur wieder einbauen, wenn der Nutzer es ausdrücklich will.

## Weitere Apps im Repo (eigene CLAUDE.md in ihrem Ordner, lädt nur dort)
- `kochwerk/` – Rezept-Bibliothek Kochwerk (früher Abnehm-App): Regeln in `kochwerk/CLAUDE.md`. Satzwerk dafür nie anfassen, Speicher nur mit Präfix `kochwerk_`.
- `geldwerk/` – Steuer-Sammler, Verträge, Belege: Regeln in `geldwerk/CLAUDE.md`. Satzwerk dafür nie anfassen, Speicher nur `geldwerk_` / IndexedDB `geldwerk`.
- `toleranzen/` – Werkstatt-App Toleranzen: Regeln und Zugänge (Passwörter pro Person) in `toleranzen/CLAUDE.md`.
- `formwerk/` und `formwerk-worker/` – Whoop-Alternative Formwerk: Regeln in `formwerk/CLAUDE.md`, offene Schritte in `formwerk/OFFEN.md` (zuerst lesen, Nutzer erinnern).

## App-Prüfung (alle Apps, auch mit Haiku)
- `node tools/uicheck.js <seite unter docs/> --width 375,390 --deep` findet Programmfehler, Überlappungen und Überlauf; Ablauf und Grenzen in `tools/UICHECK.md`.
- **Trainingslogik (Satzwerk, bei JEDEM Update Pflicht, auch mit Haiku):** `node pwa/build.js && node tools/sanity.js <sicherung.json> --max 1200` spielt gleichmäßig verteilt
  alle Kombinationen (Pläne, Tage, Ort, 1×/2× pro Woche, grün/gelb/rot, Schmerz leicht/stark, Muskelkater, Alkohol, Gefühl, Baseball, Zeit knapp/normal/viel, mit/ohne alle Vorschläge) durch und prüft feste Trainer-Regeln
  (Dauer gültig ≤ 130 min, keine doppelte Übung, Schmerz stark → keine belastende Übung, Schmerz leicht → Anpassung, Tausch wegen Schmerz in derselben Muskelgruppe, keine Mehrgelenksübung im Supersatz,
  ≤ 12 Sätze je Muskel und Einheit, keine Steigerung bei rot/Alkohol/schlapp, keine Vorschläge für weggelassene Muskeln, nächste Einheit mit Grundübung). Muss „0 Verstöße“ melden.
  Sportwissenschaft (`Wiss.:`): Wdh.-Bereich 3–30 (Grundübung ≤ 20), Grundübung nie bis zum Versagen, leichtere Woche Reserve 3 und Gewicht nie höher, Pausen (Grund ≥ 150 s, Ergänzung ≥ 90 s,
  Isolation/Rumpf ≥ 45 s außer echter Supersatz), Wochenziele je Muskel 8–20 (1×/Woche 4–11), Doppelprogression an jeder Gewichtsübung (oben → schwerer, höchstens eine Stufe bzw. ≤ 15 %, Wdh. zurück
  ans untere Ende; unter dem Bereich → nicht schwerer; Mitte → Wdh. halten/steigern), Aufwärmsätze aufsteigend unter dem Arbeitsgewicht. Weiche Hinweise (kein Fehler): Reihenfolge, Muskel nie im Plan.
  GitHub prüft dasselbe bei jedem Update automatisch (`.github/workflows/pruefen.yml`, erfundene Daten aus `tools/make-fixture.js`); Skill `satzwerk-pruefen` fasst alle Prüfungen zusammen.
  Sicherung: `GET /v1/backup/satzwerk` vom Formwerk-Worker ins Scratchpad. Neue Wünsche des Nutzers immer auch als Regel in `tools/sanity.js` ergänzen. Verstöße reparieren: Sonnet (Trainingslogik: Opus).

## Sparregeln (gelten immer)
- Große Dateien nie komplett lesen: erst `grep -n`, dann gezielt Zeilenbereiche. Dieselbe Datei nicht mehrfach lesen.
- Suche über viele Dateien an den Explore-Subagenten geben (läuft auf Haiku), nur das Ergebnis übernehmen.
- Test- und Build-Ausgaben gekürzt holen (`| tail -30`, nur Fehlerzeilen), nie komplette Logs.
- Plan höchstens 15 Zeilen, ohne fertigen Code; dann auf OK warten.
- Nach Abschluss nur das Wichtigste melden, keinen Diff wiederholen.
- Wenn eine Aufgabe Routine ist (Texte, Inhalte, kleine UI-Änderung), vorschlagen, sie mit Sonnet statt Opus zu machen.
- Neues Thema = neue Sitzung empfehlen statt im vollen Kontext weiterzuarbeiten.
