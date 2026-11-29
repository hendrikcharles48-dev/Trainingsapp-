# Kochwerk – Hinweise für Claude (Ordner `kochwerk/`)

Wird nur geladen, wenn in diesem Ordner gearbeitet wird. Allgemeine Satzwerk-Regeln stehen in der CLAUDE.md im Repo-Wurzelordner.
Wichtig beim Deploy: `CLAUDE.md` nie nach `docs/kochwerk/` kopieren.

**Ab 3.0 (Nutzerwunsch 29.11.): reine Rezept-Bibliothek** – sammeln, bewerten, Favoriten, Sammlungen, Beilagen kombinieren.
Reiter Bibliothek (`rezepte`) · Favoriten (`fav`) · Kombinieren (`kombi`) · Mehr. Planen, Einkauf, Kochtag/Boxen und Tagebuch sind
ausgeblendet (Code und Daten bleiben, Seiten `woche`/`einkauf`/`kochen`/`heute` sind nicht mehr verlinkt). Die Punkte weiter unten zu
Plan/Einkauf/Kochtag beschreiben diesen ruhenden Teil.
- Bilder: `art.js` (`KW.art(r)`) zeichnet aus den Zutaten ein SVG (Teller/Schüssel, Soße, Beilage, Eiweiß, Gemüse, Hintergrund
  je Art). Nichts wird gespeichert. Farben je Art: `--c-main/-bf/-snack/-hunger/-emergency` in `style.css`.
- Sammlung `lib` (id = Rezept-id: `fav`, `cols` = Sammlungen, `note` = eigene Notiz), Einstellung `collections` (leere Sammlungen),
  Sammlung `combos` (`rid`, `side`). Beilagen: `SIDES`/`withSide` in `app.js`: die Sättigungsbeilage (`isStarch`) wird ersetzt,
  mit gleichen kcal wie die Original-Beilage, Gemüse-Beilagen mit fester Menge. „Als Rezept anlegen“ macht daraus ein eigenes Rezept.
- 3.1 (Nutzerwunsch 29.11.: weniger scrollen, geordneter, nichts übereinander): Bibliothek ohne Filter = Reihen zum seitlichen
  Wischen (`.shelf`/`.hrow`, „Alle N ›“ setzt den Filter). Rezeptseite mit Reitern Zutaten · Zubereitung · Mehr (`S.rTab`).
  Favoriten: Sammlungen als Chip-Leiste. Keine `position:sticky`-Karten, die Inhalt verdecken (nur die Reiter-Leiste der Rezeptseite).
- Kombinieren hat zwei Modi (`S.kMode`): 🧩 Baukasten (`components.js`, `KW.COMP`: Komponenten Eiweiß/Beilage/Gemüse/Soße mit Mengen
  pro Portion, `build(sel, n)` → Rezept für Nährwerte, Bild, Kochmodus und „Als Rezept“; Test: keine Kombi über 800 kcal) und
  🔀 Rezept + Beilage. Gemerkte Kombis in `combos`: `{kit:{p,b,g,s}}` oder `{rid, side}`.
  3.4 (Nutzerwunsch 30.11.): Nach jedem Rendern schiebt `alignChips` die gewählte Komponente jeder Reihe an den Anfang
  (bei Zufall weich), damit alles untereinander steht (Platzhalter `.kchips::after`). Zutatenliste mit Portionen −/+ (`S.kitN`)
  und „Einkaufsliste teilen“ (ohne Grundzutaten) unter dem Baukasten.
- Fotos (3.2): Der Nutzer hat mit einer Bild-KI ein Sammelbild für alle 62 Paket-Rezepte geliefert (Reihenfolge der Prompt-Liste:
  Frühstück, Hauptgerichte, Snacks, Notfall). Zerschnitten nach `img/<slug>.jpg` (slug = `KW.norm(name)` mit Bindestrichen),
  Liste in `photos.js` (`KW.PHOTOS`). `artOf` nimmt das Foto, sonst die Zeichnung (`art.js`; Kombis/eigene Rezepte immer Zeichnung).
  Mitgelieferte Dateien – nichts wird in den Nutzerdaten gespeichert. Quelle ist klein (~170 px pro Bild), daher etwas unscharf.
- Rezeptseite: großes Bild, Herz, Sammlung, „Jetzt kochen“ (`openCookOne`: Kochmodus Schritt für Schritt für ein Rezept),
  Bewertung, Notiz, „Beilage tauschen“, Portionsgröße.
- Eigene Fotos ERLAUBT (Nutzer 29.11.: „Doch Fotos erlauben“, hebt „Keine Fotos speichern“ für Rezeptfotos auf):
  📷 auf dem Rezeptbild bzw. Reiter Mehr → Foto. Verkleinert (max. 1200 px, JPEG) in IndexedDB `kochwerk_fotos` (Schlüssel
  `<rezeptId>_<v>`), Hinweis in Sammlung `photos` ({id, v}, wird normal abgeglichen). Datei beim Abgleich nach
  `kochwerk-fotos/<id>_<v>.jpg` im privaten Repo (`syncPhotos`, hochgeladene Schlüssel lokal in `kochwerk_fotos_up`).
  Eigenes Foto hat Vorrang vor `img/`-Foto und Zeichnung. Fotos sind nicht in der Sicherungsdatei.
- 3.5 (Nutzerwunsch 30.11.): Fenster nach unten wegwischen (`sheetSwipe`: am Griff/Kopf immer, im Inhalt nur ganz oben;
  modale Fenster mit Eingaben bleiben offen + Hinweis, leere schließen über ihren Abbrechen-Knopf). Statusleiste: `applyTheme`
  setzt `meta theme-color` und `color-scheme` passend zur gewählten Farbe (vorher schwarz im hellen Modus bei dunklem iPhone).
- 3.6 (Prüfung 30.11.): Nichts darf Inhalt verdecken. Reiter-Leiste der Rezeptseite (`.rtabs`) klebt NICHT mehr (schnitt Text ab);
  `--glass` (obere/untere Leiste) 96 % deckend. Keine neuen `position:sticky`-Elemente einbauen. Prüfung: Seiten bis ganz unten
  scrollen (Abstand letztes Element zur Tab-Leiste ≥ 8 px) und mitten im Inhalt fotografieren.
- 4.0 (Nutzerwunsch 30.11.: „Mach alles und noch mehr“), neue Dateien `foods.js` (`KW.FOODS`, Lebensmittelliste für Nährwerte) und
  `libtools.js` (`KW.LT`, rein rechnerisch, mit Tests): `lookupNutr` (erst eigene Rezepte, dann Grundliste), `parseIngLine`/`parseFreeRecipe`
  (Rezept aus normalem Text; Import erkennt „kein Block“ automatisch, `IM.free`), `scaleRecipe` (Portionen auf der Rezeptseite),
  `cartList`/`cartText` (Einkaufskorb: Einstellung `cart` = [{rid|kit, n}], Grundzutaten fehlen, gleiche Zutat summiert),
  `whatHave` („Was habe ich da?“), `pairing` („Passt dazu“). Editor: Name + Menge + Einheit, Nährwerte automatisch
  (`autoFill` beim Verlassen des Namensfelds), Packung/Bereich/Werte unter „Nährwerte pro 100 g“; „Mehrere einfügen“; „Abwandeln“
  (`openEditor(id, {copy:true})`). Kochhistorie in `lib.cooked` (Daten), Sortierung/Filter „Zuletzt/Lange nicht gekocht“, „Noch nie gekocht“,
  „Ohne Foto“. „Was koche ich heute?“ (`randPick`, gewichtet nach „lange nicht gekocht“ und Favoriten). Eigene Baukasten-Komponenten
  (Sammlung `comps`, `KW.COMP.setExtra`), gemerkte Kombis mit Bewertung `r` und Foto (Foto-Schlüssel `k<comboId>`).
  Sicherung enthält jetzt Fotos (`fotos` in der Datei, `collectFotos`/`restoreFotos`), Erinnerung bei > 14 Tagen ohne Sicherung
  (`backupDue`, nur ohne Abgleich). `.sheet>*{flex-shrink:0}`: lange Listen in Fenstern werden nie zusammengequetscht (war ein Überlappungsfehler).
  Fotos `img/*.jpg` aus dem Sammelbild neu geschnitten: 3:2, 600 px, nachgeschärft.
- Deploy-Schleife: `CLAUDE.md`, `test.js` und `IMPORT-FORMAT.md` nicht nach `docs/kochwerk/` kopieren.

Früher: Abnehm-App ohne Tracking, alle 5 Etappen fertig (Rezepte, Tages-/Wochenplan, Einkauf, Kochsession/Boxen,
Abgleich iPad über privates GitHub-Repo + Export/Import). Bei größeren Änderungen erst kurz den Plan zeigen.
- Satzwerk dafür nie anfassen. Speicher nur mit Präfix `kochwerk_`. (Fotos: siehe oben, Rezeptfotos erlaubt.)
- Deploy: Dateien aus `kochwerk/` (inkl. `vendor/`) nach `docs/kochwerk/` kopieren (ohne `test.js`, `IMPORT-FORMAT.md`),
  `CACHE` in `kochwerk/sw.js` hochzählen. Tests: `node kochwerk/test.js`.
- Import-Format: `kochwerk/IMPORT-FORMAT.md`, passt zum Chat-Skill „kochwerk-rezept“. Format nur zusammen ändern.
- Plan: Sammlung `plan`, ein Eintrag pro Mahlzeit (`id` = `p<Datum>-<meal>` für Hauptmahlzeiten, `s…` für Snacks,
  `pos` 10/20/30/40, Snacks dazwischen). Bewertungsfrage speichert `ratings['r'+planId]` (auch `skip`). Logik in `plan.js`.
- Einkauf (`shop.js`): `checks` (`c<Woche>|<Zutat>`, speichert gekaufte Packungen), `later`, `pantry`, `extra`,
  `restfix` (Korrektur: Rest = amount + (gerechnet − asOf)), `packs` (eigene Packungsgrößen, gleiche id wie Standard überschreibt).
- Kochen (`cook.js`): `cooked` (`w<Woche>`, echter Kochtag + Rezepte), `thaw` (`t<planId>` erledigt). Laufende Session nur lokal in
  `kochwerk_session` (nicht abgeglichen).
- Abgleich (`sync.js`): Datei `kochwerk-daten.json` im privaten Repo des Nutzers, `KW.merge` pro Eintrag, Schlüssel nur in
  `kochwerk_sync`. `save()` stößt den Abgleich an, `persist()` speichert ohne. Neue Sammlungen werden automatisch mit abgeglichen.
- Rezeptpaket: `kochwerk/rezepte-paket.txt` (im Import-Format). Die App bietet beim Öffnen neue Rezepte daraus an
  (Karte auf „Rezepte“), Übernommenes/Abgelehntes merkt sie in der Einstellung `paketDone`. Neue Rezepte aus dem Chat
  oder einem Artefakt hier anhängen (Werte pro 100 g, Packungen, Vorrat) – Test vergleicht kcal/Protein mit Sollwerten.
- Ausrichtung ab 2.0 (Nutzerwunsch 7.11.): in erster Linie Meal-Prep-Rezepte. Reiter Rezepte · Kochen · Einkauf · Mehr (Start: Rezepte).
  „Kochen“ = Woche vorkochen (Töpfe/Boxen der Woche, Kochsession, Boxen, Auftauhinweise); der Wochenplan (`pageWoche`) ist Unterseite von Kochen.
  Navigation über `go()`/`goBack()` mit Verlauf `HIST`; Wischen vom linken Rand (≤28 px) zur Mitte = Seite davor (Nutzerwunsch).
  Rezeptfilter `PREP` (Einfrierbar, 4+ Tage, 4+ Boxen, Viel Protein, Schnell). Paket-Karte steht auf „Rezepte“.
  Symbole pro Rezept aus dem Namen: `KW.recipeIcon` (`ICON_RULES` in `core.js`, Salat → 🥗 usw., sonst Kategorie-Symbol).
  Automatisch planen (Wochenplan): Einstellungen `autoMeals`/`autoDays` (z. B. nur Mittag, Mo–So), `P.autoPlan` legt die Plätze an
  und füllt sie über `suggestWeek` (Töpfe reichen für mehrere Tage). Frühstück bevorzugt Frühstücksrezepte (`P.isBreakfast`).
  „Ein Gericht für die ganze Woche“ (Einstellung `autoOne`, Standard an, Nutzerwunsch 10.11.): `oneDishWeek` nimmt pro Mahlzeit ein
  Rezept für alle Tage, wenn höchstens doppelt gekocht (`MAX_POTS`) reicht und Haltbarkeit oder Einfrieren bis zum letzten Tag passt; sonst normal gemischt.
  Monsieur Cuisine (Lidl-Küchenmaschine des Nutzers): optionales Feld `Gerät: Monsieur Cuisine` im Import-Format → `r.mc`,
  Kennzeichen 🤖, Filter „🤖 Monsieur Cuisine“, Schalter im Editor. 20 MC-Rezepte (günstig, ≤ 600 kcal, eiweißreich) im Paket;
  Schritte nennen Zeit/Temperatur/Linkslauf/Stufe. Der Chat-Skill „kochwerk-rezept“ kennt das Feld noch nicht.
- Große Portionen (Nutzerwunsch 9.11.: großer Mann, viel Hunger, trotzdem wenig kcal): Hauptmahlzeiten ≥ 550 g (Ø ≥ 680 g),
  ≤ 700 kcal, viel Gemüse + mageres Eiweiß, Stärke sparsam. Gilt auch für neue Rezepte. Test prüft das.
  Paket-Rezepte still aktualisieren: `kochwerk/paket-alt.json` = Fingerabdrücke (`KW.recipeFp`) der VORHERIGEN Paket-Fassung.
  `checkPaket` ersetzt ein vorhandenes Rezept nur, wenn es noch genau der alten Fassung entspricht (vom Nutzer geänderte bleiben).
  Vor jeder Änderung bestehender Paket-Rezepte `paket-alt.json` aus der alten Fassung neu erzeugen (bisherige Einträge behalten).
  Rezeptseite: Karte „Boxengröße“ mit „Größere Boxen“/„Kleinere Boxen“ verteilt dieselben Zutaten auf weniger/mehr Boxen (`r-port`).
- Grundzutaten (Nutzerwunsch 10.11.): nur was wirklich jeder hat – `KW.isBasic` (Öl, Salz, Pfeffer, getrocknete Gewürze, Mehl,
  Zucker, Stärke, Essig, Brühe). Das „Vorrat“-Flag im Rezept zählt nur dafür; alles andere kommt auf die Einkaufsliste
  (`KW.fallbackPack` für Knoblauch, Honig, Tomatenmark …). Grundvorrat enthält keine Hungersnack-/Notfall-Zutaten mehr.
  Dazu wählt der Nutzer selbst, was er immer zu Hause hat: Einstellung `homeStock` (Standard Knoblauch, Honig, Tomatenmark, Senf,
  Sojasoße, Zitronensaft; Auswahl `KW.HOME_CHOICES` + eigene). `KW.isBasic(i, db)` = fest (`isFixedBasic`) oder `isHome`.
  Fenster „Grundzutaten“ unter Mehr und in Einkauf → Grundzutaten prüfen.
- Kochsession: Standard „Nacheinander“ (`CK.mode = 'one'`): pro Rezept erst Zutaten bereitlegen, dann Schritt für Schritt,
  danach nächstes Rezept. „Gleichzeitig“ (`'all'`) = alte verschachtelte Planung (`CO.schedule`). Start über „Kochen starten“ im Reiter Kochen.
- Tagebuch (`track.js`) ist optional: Schalter in „Mehr“ (`ui.track`, nur lokal, Standard aus), Seite `pageHeute` als Unterseite von Mehr.
  `log` (Einträge mit Nährwert-Schnappschuss pro 100 g; `lp<planId>` = Anpassung einer geplanten Mahlzeit, `factor` 0 = nicht gegessen),
  `foods` (eigene + Open Food Facts, `fav:<id>` = Favorit). `P.room` zählt Plan + Tagebuch. Mahlzeiten dort zugeklappt, „＋“ fragt
  Rezept einplanen oder Lebensmittel eintragen. Kamera nur für Barcodes, keine Bilder speichern.
- Datenmodell: Sammlungen `id → Eintrag` mit `t` (letzte Änderung) und Löschmarken `{id, del:true, t}`, damit
  `merge` (neueste Änderung gewinnt) funktioniert. Neue Sammlungen in `COLLECTIONS` in `core.js` eintragen.
