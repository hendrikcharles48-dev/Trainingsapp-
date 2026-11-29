# Kochwerk – Hinweise für Claude (Ordner `kochwerk/`)

Wird nur geladen, wenn in diesem Ordner gearbeitet wird. Allgemeine Satzwerk-Regeln stehen in der CLAUDE.md im Repo-Wurzelordner.
Wichtig beim Deploy: `CLAUDE.md`, `test.js`, `IMPORT-FORMAT.md` nie nach `docs/kochwerk/` kopieren.

**Kochwerk ist eine reine Rezept-Bibliothek** (Nutzerwunsch 29.11.): sammeln, bewerten, Favoriten, Sammlungen, Beilagen kombinieren,
Baukasten, Kochmodus. Planen, Einkaufsplanung, Kochtag/Boxen, Kalorienziel und Tagebuch gab es bis 4.0; **in 4.1 aus dem Code entfernt**
(Git-Verlauf vor „Kochwerk 4.1“ hat `plan.js`, `shop.js`, `cook.js`, `track.js`). Die Daten dazu bleiben in der Datenbank
(Sammlungen in `COLLECTIONS`), werden mit abgeglichen und nie gelöscht.

## Regeln
- Satzwerk nie anfassen. Speicher nur mit Präfix `kochwerk_` (localStorage `kochwerk_data`, `kochwerk_ui`, `kochwerk_sync`,
  `kochwerk_session`, `kochwerk_fotos_up`; IndexedDB `kochwerk_fotos`). Kein `localStorage.clear()`.
- Eigene Fotos der Rezepte sind erlaubt (Nutzer 29.11.). Keine fremden Dienste, keine KI-Schlüssel, keine Kosten.
- Bei größeren Änderungen erst kurz den Plan zeigen (außer der Nutzer will ausdrücklich sofort alles).
- Große Portionen (Nutzerwunsch 9.11.: großer Mann, viel Hunger, wenig kcal): Hauptmahlzeiten ≥ 550 g (Ø ≥ 680 g), ≤ 700 kcal,
  viel Gemüse + mageres Eiweiß. Gilt auch für neue Rezepte; `test.js` prüft das Paket.
- Nichts darf Inhalt verdecken (Nutzer 30.11.): keine neuen `position:sticky`-Karten, `--glass` 96 % deckend, in Fenstern
  `.sheet>*{flex-shrink:0}`. Prüfen: Seiten bis ganz unten scrollen + mitten im Inhalt fotografieren.
- Alles muss bei 375/390 px funktionieren: `node tools/uicheck.js kochwerk/index.html --width 375,390 --deep` (nach dem Kopieren nach `docs/`;
  mit `--storage seed.json` und Beispieldaten sind es mehr Knöpfe). Kein `<details>` für Inhalte, die sonst Befunde auslösen (Falschmeldung).
- Statische Prüfung: `npx --no-install eslint` mit `no-undef`/`no-unused-vars` (Konfig nicht im Repo) fand beim Aufräumen alle Reste.

## Dateien
`index.html` (Gerüst, Reiter Bibliothek · Favoriten · Kombinieren · Mehr), `style.css`, `app.js` (Oberfläche, ein IIFE, Klicks über `data-act` → `ACT`),
`core.js` (`KW`: Modell, Import-Parser, Nährwerte, Zusammenführen `merge`), `sync.js` (`KW.Y`: Abgleich, Sicherung), `art.js` (gezeichnete Bilder),
`photos.js` + `img/*.jpg` (mitgelieferte Fotos), `components.js` (`KW.COMP`: Baukasten), `foods.js` (`KW.FOODS`: Lebensmittelliste),
`libtools.js` (`KW.LT`: rein rechnerische Werkzeuge), `rezepte-paket.txt` (+ `paket-alt.json`), `beispiel-rezept.txt`, `IMPORT-FORMAT.md`, `sw.js`.

## Deploy und Tests
- Dateien aus `kochwerk/` nach `docs/kochwerk/` kopieren (ohne `test.js`, `IMPORT-FORMAT.md`, `CLAUDE.md`), `CACHE` in `sw.js` hochzählen,
  `VERSION` in `app.js` hochzählen. Tests: `node kochwerk/test.js`. Neue Dateien in `index.html` UND `sw.js` (`FILES`) eintragen.
- Entfernte Dateien auch in `docs/kochwerk/` mit `git rm` auf die genauen Pfade löschen (nie `rm -rf docs/*`).

## Datenmodell
- Sammlungen `id → Eintrag` mit `t` (letzte Änderung) und Löschmarken `{id, del:true, t}`; `KW.merge` (neueste Änderung gewinnt).
  Neue Sammlungen in `COLLECTIONS` (`core.js`) eintragen.
- `recipes` (Name, `cat` main/snack/hunger/emergency, Portionen, `keepDays`, `freeze`, `mc`, Zutaten mit `per100`, Schritte), `ratings`
  (satt/lecker −1…1), `settings` (`id`,`v`; u. a. `homeStock`, `cart`, `collections`, `paketDone`), `lib` (id = Rezept-id: `fav`, `cols`,
  `note`, `cooked` = Daten), `combos` (`{kit:{p,b,g,s}}` oder `{rid, side}`, `r` = Bewertung −1/0/1), `comps` (eigene Baukasten-Komponenten),
  `photos` (`{id, v}`, id = Rezept-id oder `k<comboId>`; Bild in IndexedDB `<id>_<v>`).
- Rezept-Import: `IMPORT-FORMAT.md`, passt zum Chat-Skill „kochwerk-rezept“ (Format nur zusammen ändern; Feld `Gerät: Monsieur Cuisine`).
  Daneben erkennt der Import normalen Rezepttext (`KW.LT.parseFreeRecipe`, `IM.free`).
- Rezeptpaket `rezepte-paket.txt`: die App bietet beim Öffnen neue Rezepte an (Einstellung `paketDone`). `paket-alt.json` = Fingerabdrücke
  (`KW.recipeFp`) der VORHERIGEN Fassung; `checkPaket` ersetzt ein Rezept still nur, wenn es noch der alten Fassung entspricht.
  Vor jeder Änderung bestehender Paket-Rezepte `paket-alt.json` neu erzeugen (bisherige Einträge behalten).

## Funktionen (Stand 4.1)
- Bibliothek (`pageRezepte`): Reihen zum Wischen (Zuletzt gekocht, Favoriten, Frühstück, Hauptgerichte, Snacks, Notfall), Filter-Chips
  `LFILTER`, Sortierung `SORTS`, Suche, „Was habe ich da?“ (`haveSheet`), „Was koche ich heute?“ (`randSheet`), Einkaufskorb (`cartSheet`),
  Sicherungs-Erinnerung (`backupDue`, > 14 Tage, nur ohne Abgleich).
- Rezeptseite (`pageRecipe`) mit Reitern Zutaten (Portionen −/＋ rechnen um, Liste teilen, Korb, „Passt dazu“) · Zubereitung · Mehr
  (Kochhistorie, Bewertung, Notiz, Portionsgröße, Foto, Abwandeln, Bearbeiten). Bild: eigenes Foto (IndexedDB) → `img/` → Zeichnung (`art.js`).
- Kochmodus (`openCookOne`): erst alles bereitlegen, dann ein Schritt pro Bildschirm, Timer, Display bleibt an; Ende → „Bewerten“, markiert als gekocht.
  Mit gewählter Portionszahl (`KW.LT.scaleRecipe`) und für Baukasten-Teller (`CK.rec`).
- Kombinieren: 🧩 Baukasten (`components.js`, eigene Komponenten über `comp-new`, `alignChips` schiebt die Auswahl nach links, Zutaten mit
  Portionen, Korb, Merken mit Bewertung/Foto) und 🔀 Rezept + Beilage (`SIDES`/`withSide`, gleiche kcal wie die Original-Beilage).
- Editor: Name, Kategorie, Portionen, Zeit; Zutaten nur Name + Menge + Einheit, Nährwerte automatisch (`KW.LT.lookupNutr`: erst eigene Rezepte,
  dann `foods.js`); „Mehrere einfügen“; Packung/Bereich/Werte unter „Nährwerte pro 100 g“.
- Grundzutaten (Nutzer 10.11.): `KW.isBasic(i, db)` = fest (Öl, Salz, Pfeffer, getrocknete Gewürze, Mehl, Zucker, Stärke, Essig, Brühe) oder
  selbst gewählt (`homeStock`, Fenster unter Mehr). Stehen nie in Einkaufslisten.
- Fenster nach unten wegwischen (`sheetSwipe`), Seite zurück per Wisch vom linken Rand (`edgeSwipe`, Verlauf `HIST`, `go()`/`goBack()`).
  Modale Fenster mit Eingaben bleiben beim Wischen offen, wenn etwas eingetippt ist.
- Statusleiste: `applyTheme` setzt `meta theme-color` und `color-scheme` zur gewählten Farbe.
- Eigene Fotos: verkleinert (≤ 1200 px, JPEG) in IndexedDB, Datei beim Abgleich nach `kochwerk-fotos/<id>_<v>.jpg` im privaten Repo
  (`syncPhotos`), in der Sicherungsdatei als `fotos` (Base64). Mitgelieferte Fotos `img/<slug>.jpg` (slug = `KW.norm(name)` mit Bindestrichen,
  3:2, 600 px) aus dem Sammelbild des Nutzers; neue Bilder: Datei nach `img/` und Slug in `photos.js` eintragen.
- Abgleich iPad: Datei `kochwerk-daten.json` im privaten Repo des Nutzers, Schlüssel nur in `kochwerk_sync`, `save()` stößt ihn an,
  `persist()` speichert ohne. Monsieur Cuisine (Lidl-Küchenmaschine): Feld `mc`, Filter, 20 Rezepte im Paket.

## Design 5.0 „Cookbook“ (Nutzerwunsch 29.11.: Design-Award-Niveau)
Warmes Papier (`--bg #F4EDE1`, dunkel Espresso `#15100B`), Terrakotta-Akzent `--accent #C0391B`, Salbeigrün `--prot`, Safran `--saffron`.
Serifenschrift für Titel (`--serif`, New York auf iOS), Papierkorn, schwebende Pillen-Tableiste, „Rezept des Tages“ (`featuredHtml`) oben in der
Bibliothek, Rezeptseite mit Vollbild-Foto (`.rtop`) + Makro-Balken, Kochmodus dunkel/immersiv. Linien-Icons nur aus `ICON` (keine Emojis in der Oberfläche),
keine Verläufe außer den Foto-Abdunklungen. Farben immer über Variablen am Anfang von `style.css`.
