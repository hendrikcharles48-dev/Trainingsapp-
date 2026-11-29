// Prüft Rezept-Import, Nährwerte, Kalorienziel und Zusammenführen: node kochwerk/test.js
const fs = require('fs'), path = require('path');
const KW = require('./core.js');
let ok = 0, bad = 0;
const eq = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) ok++; else { bad++; console.log('✗', name, '\n   bekommen:', g, '\n   erwartet:', w); }
};
const near = (name, got, want, tol = 0.6) => { if (Math.abs(got - want) <= tol) ok++; else { bad++; console.log('✗', name, got, '≠', want); } };

// Mengen
eq('g', KW.parseAmount('1000 g'), { qty: 1000, unit: 'g', pieceG: null, g: 1000, warn: null });
eq('kg', KW.parseAmount('1,5 kg').g, 1500);
eq('l', KW.parseAmount('0,5 l'), { qty: 500, unit: 'ml', pieceG: null, g: 500, warn: null });
eq('Stück à', KW.parseAmount('4 Stück à 60 g'), { qty: 4, unit: 'Stück', pieceG: 60, g: 240, warn: null });
eq('EL Standard', KW.parseAmount('2 EL').g, 20);
eq('Stück ohne Gewicht warnt', !!KW.parseAmount('3 Stück').warn, true);
eq('Bruch', KW.parseAmount('1/2 kg').g, 500);
eq('keine Menge', KW.parseAmount('etwas'), null);

// Packungen
eq('Packung', KW.parsePack('Packung 500 g'), { pack: { kind: 'Packung', size: 500, unit: 'g' }, pantry: false });
eq('Netz kg', KW.parsePack('Netz 1 kg').pack, { kind: 'Netz', size: 1000, unit: 'g' });
eq('Stück-Packung', KW.parsePack('Packung 10 Stück').pack, { kind: 'Packung', size: 10, unit: 'Stück' });
eq('Bund', KW.parsePack('Bund').pack, { kind: 'Bund', size: 1, unit: 'Stück' });
eq('Vorrat', KW.parsePack('Vorrat'), { pack: null, pantry: true });
eq('Vorrat mit Flasche', KW.parsePack('Vorrat, Flasche 500 ml'), { pack: { kind: 'Flasche', size: 500, unit: 'ml' }, pantry: true });
eq('Strich', KW.parsePack('-'), { pack: null, pantry: false });
eq('Packungstext', KW.packText({ kind: 'Netz', size: 1000, unit: 'g' }), 'Netz 1 kg');

// Nährwerte
eq('Werte kurz', KW.parseNutr('110 kcal, 23 P, 0 K, 1,5 F').per100, { kcal: 110, p: 23, c: 0, f: 1.5 });
eq('Werte lang', KW.parseNutr('kcal 110, Protein 23, KH 0, Fett 1,5').per100, { kcal: 110, p: 23, c: 0, f: 1.5 });
eq('Werte mit g', KW.parseNutr('110 kcal / 23 g Protein / 0 g KH / 1,5 g Fett').per100, { kcal: 110, p: 23, c: 0, f: 1.5 });
eq('Werte ohne Leerzeichen', KW.parseNutr('110kcal,23P,0K,1,5F').per100, { kcal: 110, p: 23, c: 0, f: 1.5 });
eq('Werte fehlen', KW.parseNutr('110 kcal, 23 P').missing, ['c', 'f']);

// Kategorien, Bereiche
eq('Kat Haupt', KW.parseCat('Hauptmahlzeit'), 'main');
eq('Kat Hunger', KW.parseCat('Snack für den Hungerknopf'), 'hunger');
eq('Kat Snack', KW.parseCat('Snack/kleine Mahlzeit'), 'snack');
eq('Kat Notfall', KW.parseCat('Notfallgericht aus Vorrat'), 'emergency');
eq('Bereich TK', KW.parseArea('Tiefkühl'), 'tk');
eq('Bereich Kühl', KW.parseArea('Kühlregal'), 'kuehl');
eq('Bereich Obst', KW.parseArea('Obst & Gemüse'), 'obst');
eq('Bereich Gewürz', KW.parseArea('Gewürze, Öl & Soßen'), 'gewuerz');
eq('Bereich Fleisch', KW.parseArea('Fleisch & Fisch'), 'fleisch');
eq('Bereich Trocken', KW.parseArea('Trockenware'), 'trocken');

// Schritte
eq('Schritt Zeit', KW.parseStepMeta('Reis garen. [12 min nebenbei]'), { text: 'Reis garen.', min: 12, passive: true });
eq('Schritt Stunde', KW.parseStepMeta('Ziehen lassen [1 h 10 min]').min, 70);
eq('Schritt ohne Zeit', KW.parseStepMeta('Schneiden.'), { text: 'Schneiden.', min: null, passive: false });

// Beispiel-Datei
const sample = fs.readFileSync(path.join(__dirname, 'beispiel-rezept.txt'), 'utf8');
const res = KW.parseRecipes(sample);
eq('zwei Rezepte', res.length, 2);
eq('keine Fehler', res.map(r => r.errors), [[], []]);
eq('keine Warnungen', res.map(r => r.warnings), [[], []]);
const r1 = res[0].recipe;
eq('Name', r1.name, 'Hähnchen-Paprika-Pfanne mit Reis');
eq('Felder', [r1.cat, r1.portions, r1.keepDays, r1.freeze, r1.box, r1.time], ['main', 4, 3, true, true, 40]);
eq('Zutaten', r1.ingredients.length, 9);
eq('Paprika', [r1.ingredients[2].qty, r1.ingredients[2].unit, r1.ingredients[2].g, r1.ingredients[2].area], [3, 'Stück', 450, 'obst']);
eq('Öl Vorrat', [r1.ingredients[6].pantry, r1.ingredients[6].area], [true, 'gewuerz']);
eq('Schritte', r1.steps.length, 7);
eq('Tipp am Schritt', /Wasserkocher/.test(r1.steps[0].tip), true);
eq('Schritt 2 nebenbei', [r1.steps[1].min, r1.steps[1].passive], [12, true]);
const t1 = KW.recipeTotals(r1);
near('kcal pro Portion', t1.portion.kcal, 654.4);
near('Protein pro Portion', t1.portion.p, 74.1);
eq('Hungersnack', res[1].recipe.cat, 'hunger');

// Hin und zurück: Text erzeugen und wieder einlesen ergibt dasselbe Rezept
const back = KW.parseRecipes(KW.recipeToText(r1));
eq('Rundweg ohne Warnung', back[0].warnings, []);
eq('Rundweg gleich', JSON.stringify(back[0].recipe), JSON.stringify(r1));

// Chat-Text mit Markdown, ohne Start-Markierung, Komma-Zahlen
const chat = `Hier ist dein Rezept:
\`\`\`
**Name:** Linsen-Curry
**Kategorie:** Notfallgericht
**Portionen:** 2
**Haltbar:** 4
**Einfrierbar:** Ja
**Boxtauglich:** nein
**Zutaten:**
* Rote Linsen | 200 g | Packung 500 g | Trockenware | 340 kcal, 24 P, 49 K, 1,5 F
* Kokosmilch light | 400 ml | Dose 400 ml | Konserven | 75 kcal, 0,8 P, 2 K, 7 F
**Schritte:**
1. Alles in einen Topf. [15 min nebenbei]
\`\`\``;
const c = KW.parseRecipes(chat);
eq('Markdown 1 Rezept', c.length, 1);
eq('Markdown Felder', [c[0].recipe.name, c[0].recipe.cat, c[0].recipe.portions, c[0].recipe.box, c[0].recipe.ingredients.length], ['Linsen-Curry', 'emergency', 2, false, 2]);
eq('Markdown Fehler', c[0].errors, []);

// Mehrere Rezepte ohne Markierungen, nur über „Name:“ getrennt
const two = 'Name: A\nKategorie: Snack\nZutaten:\n- Quark | 250 g | Becher 250 g | Kühlregal | 67 kcal, 12 P, 4 K, 0,2 F\nName: B\nZutaten:\n- Ei | 2 Stück à 60 g | Packung 10 Stück | Kühlregal | 137 kcal, 12 P, 1 K, 9 F';
const tw = KW.parseRecipes(two);
eq('zwei ohne Markierung', tw.map(x => x.recipe.name), ['A', 'B']);
eq('Fehler ohne Zutaten', KW.parseRecipes('Name: Leer\nPortionen: 2')[0].errors, ['Keine Zutaten gefunden']);

// Format genau wie der Chat-Skill „kochwerk-rezept“ (mit Begleitsätzen vor und nach dem Block)
const skill = `Cremige Hähnchen-Pasta, etwa 560 kcal und 52 g Protein pro Portion. Von den Eiern bleiben 6 übrig.
\`\`\`
=== KOCHWERK REZEPT ===
Name: Cremige Hähnchen-Pasta
Kategorie: Hauptmahlzeit
Portionen: 4
Haltbar: 3 Tage
Einfrierbar: ja
Boxtauglich: ja
Zutaten:
- Vollkornnudeln | 250 g | Packung 500 g | Trockenware | 350 kcal, 13 P, 64 K, 2,5 F
- Hähnchenbrust | 800 g | Packung 400 g | Fleisch | 105 kcal, 23,5 P, 0 K, 1,2 F
- Kochsahne light | 200 ml | Packung 200 ml | Kühlregal | 150 kcal, 3 P, 4 K, 15 F
- Tomaten | 2 Stück à 80 g | Packung 6 Stück | Obst/Gemüse | 18 kcal, 0,9 P, 2,6 K, 0,2 F
- Rapsöl | 1 EL à 10 g | Packung Vorrat | Gewürze/Saucen | 884 kcal, 0 P, 0 K, 100 F
- Passierte Tomaten | 500 g | Packung 500 g | Konserven | 30 kcal, 1,4 P, 4,8 K, 0,2 F
Schritte:
1. Wasser im Wasserkocher aufkochen. [4 min nebenbei]
   Tipp: Wasserkocher statt Topf spart Strom.
2. Nudeln kochen. [9 min nebenbei]
=== ENDE ===
\`\`\`
Tipp: Mit einer Handvoll Spinat wird es noch grüner.`;
const sk = KW.parseRecipes(skill);
eq('Skill: ein Rezept', sk.length, 1);
eq('Skill: ohne Warnung', sk[0].warnings, []);
eq('Skill: Bereiche', sk[0].recipe.ingredients.map(i => i.area), ['trocken', 'fleisch', 'kuehl', 'obst', 'gewuerz', 'konserve']);
eq('Skill: Packung Vorrat', [sk[0].recipe.ingredients[4].pantry, sk[0].recipe.ingredients[4].pack], [true, null]);
eq('Skill: Packung ml', sk[0].recipe.ingredients[2].pack, { kind: 'Packung', size: 200, unit: 'ml' });
eq('Skill: Tipp am Schritt', sk[0].recipe.steps[0].tip, 'Wasserkocher statt Topf spart Strom.');

// Kalorienziel
const tg = KW.calcTargets({ sex: 'm', age: 25, height: 180, weight: 85, activity: 1.55, tempo: 'moderate', protein: 180 });
eq('Grundumsatz', tg.bmr, 1855);
eq('Verbrauch', tg.tdee, 2875);
eq('Ziel', tg.target, 2410);
near('kg pro Woche', tg.kgWeek, 0.43, 0.01);
const low = KW.calcTargets({ sex: 'w', age: 30, height: 160, weight: 55, activity: 1.2, tempo: 'fast' });
eq('Deckel 25 %', low.capped || low.floored, true);
eq('nie unter Grundumsatz', low.target >= low.bmr - 5, true);

// Datenbestand und Zusammenführen
const A = KW.emptyDb(), B = KW.emptyDb();
const rec = KW.importRecipe(A, r1, 'new');
B.recipes[rec.id] = JSON.parse(JSON.stringify(rec));
B.recipes[rec.id].name = 'Neuer Name'; B.recipes[rec.id].t = rec.t + 10;
KW.setSetting(A, 'protein', 170);
const m = KW.merge(A, B);
eq('neueste Änderung gewinnt', m.data.recipes[rec.id].name, 'Neuer Name');
eq('lokale Einstellung bleibt', m.data.settings.protein.v, 170);
eq('beide Richtungen', [m.fromLocal, m.fromRemote], [true, true]);
KW.remove(A, 'recipes', rec.id);
A.recipes[rec.id].t = rec.t + 20;
eq('Löschen gewinnt, wenn neuer', KW.merge(A, B).data.recipes[rec.id].del, true);
eq('Ersetzen behält id', KW.importRecipe(B, Object.assign({}, r1, { name: 'Neuer Name' }), 'replace').id, rec.id);

// Bewertung
const D = KW.emptyDb();
KW.put(D, 'ratings', { recipeId: 'x', satt: -1, lecker: 0 });
eq('schlecht bewertet', KW.ratingSummary(D, 'x').bad, true);
KW.put(D, 'ratings', { recipeId: 'y', satt: 1, lecker: 1 });
eq('gut bewertet', KW.ratingSummary(D, 'y').good, true);

// ---------- Rezeptpaket aus dem Chat (rezepte-paket.txt) ----------
{
  const paket = KW.parseRecipes(fs.readFileSync(path.join(__dirname, 'rezepte-paket.txt'), 'utf8'));
  eq('Paket: mindestens 13 Rezepte', paket.length >= 13, true);
  eq('Paket: ohne Fehler und Warnungen', paket.filter(x => x.errors.length || x.warnings.length).map(x => [x.recipe.name, x.errors, x.warnings]), []);
  // Große Portionen (Nutzerwunsch 9.11.): satt werden bei moderaten kcal
  const mains = paket.filter(x => x.recipe.cat === 'main').map(x => Object.assign({ n: x.recipe.name }, KW.recipeTotals(x.recipe).portion));
  eq('Paket: Hauptmahlzeiten mind. 550 g und höchstens 700 kcal', mains.filter(t => t.g < 550 || t.kcal > 700).map(t => t.n), []);
  eq('Paket: Hauptmahlzeiten im Schnitt mind. 680 g', mains.reduce((s, t) => s + t.g, 0) / mains.length >= 680, true);
  eq('Paket: Fingerabdrücke der alten Fassung vorhanden', Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, 'paket-alt.json'), 'utf8'))).length >= 62, true);
  eq('Paket: Notfallgericht dabei', paket.some(x => x.recipe.cat === 'emergency'), true);
  eq('Paket: 20 Monsieur-Cuisine-Rezepte', paket.filter(x => x.recipe.mc).length, 20);
  eq('Paket: MC-Rezepte günstig und leicht (≤ 700 kcal pro Portion)', paket.filter(x => x.recipe.mc && KW.recipeTotals(x.recipe).portion.kcal > 700).map(x => x.recipe.name), []);
  eq('Paket: keine doppelten Namen', paket.length, new Set(paket.map(x => KW.norm(x.recipe.name))).size);
}

// Gerät: Monsieur Cuisine
{
  const g = KW.parseRecipes('Name: MC-Test\nKategorie: Snack\nPortionen: 1\nHaltbar: 1 Tag\nEinfrierbar: nein\nBoxtauglich: ja\nGerät: Monsieur Cuisine\nZutaten:\n- Skyr natur | 250 g | Becher 500 g | Kühlregal | 63 kcal, 11 P, 4 K, 0,2 F\nSchritte:\n1. 10 Sek./Stufe 4 rühren. [1 min]')[0];
  eq('Gerät erkannt', [g.recipe.mc, g.warnings], [true, []]);
  eq('Gerät im Text', /Gerät: Monsieur Cuisine/.test(KW.recipeToText(g.recipe)), true);
  eq('ohne Gerät: kein MC', KW.parseRecipes('Name: X\nZutaten:\n- Skyr | 100 g | Becher 500 g | Kühlregal | 63 kcal, 11 P, 4 K, 0,2 F')[0].recipe.mc, false);
}
// Packungs-Schreibweisen aus dem Chat (Skill schreibt „Packung …“ vor die Art)
eq('Packung Glas', KW.parsePack('Packung Glas 120 g').pack, { kind: 'Glas', size: 120, unit: 'g' });
eq('Packung Dose abgetropft', KW.parsePack('Packung Dose 400 g (250 g abgetropft)').pack, { kind: 'Dose', size: 250, unit: 'g', label: 'Dose 400 g (250 g abgetropft)' });
eq('Packung Knolle', KW.parsePack('Packung 1 Knolle').pack, { kind: 'Knolle', size: 1, unit: 'Stück' });
eq('Packung Stück ca.', KW.parsePack('Packung 1 Stück (ca. 800 g)').pack, { kind: 'Stück', size: 800, unit: 'g', label: 'Stück (ca. 800 g)' });
eq('Packung Tube', KW.parsePack('Packung Tube 200 ml').pack, { kind: 'Tube', size: 200, unit: 'ml' });
eq('Packung 1 Stück', KW.parsePack('Packung 1 Stück').pack, { kind: 'Stück', size: 1, unit: 'Stück' });
// Rezeptblock aus dem Chat vom 5.11.: alles muss ohne Warnung durchgehen
{
  const p2 = fs.existsSync(path.join(__dirname, 'rezepte-paket.txt')) ? KW.parseRecipes(fs.readFileSync(path.join(__dirname, 'rezepte-paket.txt'), 'utf8')) : [];
  eq('Chat-Rezepte im Paket ohne Warnung', p2.filter(x => x.warnings.length || x.errors.length).map(x => x.recipe.name + ': ' + x.warnings.concat(x.errors).join('; ')), []);
}

// Gezeichnete Rezeptbilder
{
  const art = require('./art.js');
  const pk = KW.parseRecipes(fs.readFileSync(path.join(__dirname, 'rezepte-paket.txt'), 'utf8')).map(x => x.recipe);
  eq('Bild für jedes Rezept', pk.filter(r => !/^<svg[\s\S]*<\/svg>$/.test(art(r))).map(r => r.name), []);
  eq('Bild ist pro Rezept gleich', art(pk[0]) === art(pk[0]), true);
  const a = art.analyse(pk.find(r => /Curry-Hähnchen mit TK/.test(r.name)));
  eq('Curry: orange Soße, Hähnchen erkannt', [a.sauce, a.rest.includes('chicken')], ['curry', true]);
}

// Baukasten
{
  const C = require('./components.js');
  eq('Baukasten: 4 Gruppen mit Auswahl', C.GROUPS.map(g => C.LIST.filter(c => c.grp === g.id).length >= 8), [true, true, true, true]);
  const r = C.build({ p: 'hack', b: 'kartoffeln', g: 'brokkoli', s: 'tomate' }, 1), t = KW.recipeTotals(r).portion;
  eq('Hack + Kartoffeln + Brokkoli + Tomatensoße: satt und moderat', [t.g >= 650, t.kcal <= 700, t.p >= 40], [true, true, true]);
  eq('Baukasten: Name und Schritte', [r.name, r.steps.length], ['Hack mit Kartoffeln & Brokkoli und Tomatensoße', 4]);
  eq('Baukasten: Portionen vervielfachen Mengen', C.build({ p: 'hack', b: 'reis', g: 'keineg', s: 'keines' }, 3).ingredients.find(i => i.name === 'Basmatireis').qty, 180);
  const all = []; for (const p of C.LIST.filter(c => c.grp === 'p')) for (const b of C.LIST.filter(c => c.grp === 'b' && c.ings.length)) all.push(KW.recipeTotals(C.build({ p: p.id, b: b.id, g: 'brokkoli', s: 'tomate' }, 1)).portion.kcal);
  eq('Baukasten: keine Kombi über 800 kcal', Math.max(...all) <= 800, true);
}

// ---------- Bibliothek-Werkzeuge (libtools.js) ----------
{
  const LT = require('./libtools.js'), Y = require('./sync.js');
  const D = KW.emptyDb();
  for (const x of KW.parseRecipes(fs.readFileSync(path.join(__dirname, 'rezepte-paket.txt'), 'utf8'))) KW.importRecipe(D, x.recipe, 'new');
  const pl = l => { const r = LT.parseIngLine(l, D); return r ? [r.ing.name, r.ing.qty, r.ing.unit, r.ing.g] : null; };
  eq('Zeile: Gramm ohne Leerzeichen', pl('200g Hähnchenbrust'), ['Hähnchenbrust', 200, 'g', 200]);
  eq('Zeile: Stück ohne Einheit', pl('3 Eier'), ['Eier', 3, 'Stück', 165]);
  eq('Zeile: Bruch', pl('1/2 Gurke')[1], 0.5);
  eq('Zeile: Dose mit Gewicht in Klammern', pl('1 Dose Tomaten (400 g)'), ['Tomaten', 1, 'Dose', 400]);
  eq('Zeile: Löffel', pl('2 EL Öl'), ['Öl', 2, 'EL', 20]);
  eq('Zeile: Aufzählungszeichen', pl('- 150 g Reis')[0], 'Reis');
  eq('Nährwerte aus der Grundliste', LT.lookupNutr(D, 'Vollkornspaghetti').per100.kcal > 300, true);
  eq('Nährwerte aus eigenem Rezept', LT.lookupNutr(D, 'Hähnchenbrustfilet').from.startsWith('Rezept'), true);
  eq('Flüssige Brühe hat kaum kcal', LT.parseIngLine('1 l Gemüsebrühe', D).ing.per100.kcal <= 5, true);
  eq('Unbekannte Zutat: keine Werte', LT.parseIngLine('2 Stück Drachenfrucht', D).ing.per100.kcal, null);
  const free = LT.parseFreeRecipe('Linsen-Suppe\nFür 4 Personen\nZutaten\n200 g rote Linsen\n1 Zwiebel\n2 Möhren\n1 l Gemüsebrühe\nZubereitung\n1. Zwiebel anbraten.\n2. Linsen und Brühe dazu, 15 Minuten kochen.', D);
  eq('Freitext: Name, Portionen, Zutaten, Schritte', [free.recipe.name, free.recipe.portions, free.recipe.ingredients.length, free.recipe.steps.length, free.errors], ['Linsen-Suppe', 4, 4, 2, []]);
  eq('Freitext: Minuten aus dem Schritt', free.recipe.steps[1].min, 15);
  eq('Freitext: Kalorien vernünftig (≤ 400 pro Portion)', KW.recipeTotals(free.recipe).portion.kcal < 400, true);
  eq('Freitext ohne Zutaten: Fehler', LT.parseFreeRecipe('Nur ein Name', D).errors.length > 0, true);
  const r1 = KW.findByName(D, 'Puten-Chili con Carne'), sc = LT.scaleRecipe(r1, r1.portions * 2);
  eq('Portionen verdoppeln', sc.ingredients[0].qty, r1.ingredients[0].qty * 2);
  eq('Portionen: kcal pro Portion bleiben', Math.round(KW.recipeTotals(sc).portion.kcal), Math.round(KW.recipeTotals(r1).portion.kcal));
  const cart = LT.cartList(D, [{ rid: r1.id, n: 2 }, { rid: KW.findByName(D, 'Hähnchen-Gyros mit Couscous und Tzatziki').id, n: 3 }, { kit: { p: 'hack', b: 'reis', g: 'brokkoli', s: 'tomate' }, n: 2 }]);
  eq('Korb: gleiche Zutat nur einmal', cart.filter(i => /zwiebel/i.test(i.name)).length, 1);
  eq('Korb: Grundzutaten fehlen', cart.some(i => /^Öl$/.test(i.name)), false);
  eq('Korb: Putenhack aus Chili und Baukasten summiert', cart.find(i => i.name === 'Putenhack').qty > 600, true);
  eq('Korb: Text mit Bereichen', /Fleisch & Fisch\n☐/.test(LT.cartText(D, [{ rid: r1.id, n: 2 }])), true);
  const wh = LT.whatHave(D, ['hahnchenbrust', 'reis'], ['fisch']);
  eq('Was habe ich da: nur Rezepte mit Treffern, ohne Fisch', wh.length > 0 && wh.every(x => x.hit > 0 && !/seelachs|thunfisch/i.test(x.r.ingredients.map(i => i.name).join())), true);
  eq('Was habe ich da: wenig fehlt zuerst', wh[0].miss.length <= wh[wh.length - 1].miss.length, true);
  eq('Beliebte Zutaten für die Auswahl', LT.topIngredients(D, 10).length, 10);
  eq('Passt dazu: Vorschlag mit Zahlen', LT.pairing(D, KW.findByName(D, 'Skyr mit Beeren')).every(x => x.kcal > 0 && x.name), true);
  // Eigene Komponenten
  const CP = require('./components.js');
  CP.setExtra([{ id: 'c1', grp: 's', name: 'Meine Soße', ings: [{ name: 'Passierte Tomaten', g: 150, per100: { kcal: 30, p: 1.4, c: 5, f: 0.2 }, area: 'konserve' }], steps: [] }]);
  eq('Eigene Komponente im Baukasten', CP.build({ p: 'hack', b: 'reis', g: 'keineg', s: 'c1' }, 1).name.endsWith('und Meine Soße'), true);
  CP.setExtra([]);
  // Sicherung mit Fotos
  const bk = Y.parseBackup(Y.exportText(D, { a_b: 'QUJD' }));
  eq('Sicherung enthält Fotos und Rezepte', [bk.fotos, bk.recipes], [{ a_b: 'QUJD' }, 62]);
  eq('Sicherung ohne Fotos bleibt gültig', Object.keys(Y.parseBackup(Y.exportText(D)).fotos).length, 0);
}

// ---------- Abgleich (sync.js) mit nachgebautem GitHub ----------
(async () => {
  const Y = require('./sync.js');
  eq('Base64 mit Umlauten', Y.b64decode(Y.b64encode('Hähnchen ½ 🥡')), 'Hähnchen ½ 🥡');
  eq('Repo aus Link', Y.cleanRepo('https://github.com/hendrik/Kochwerk-Daten/'), 'hendrik/Kochwerk-Daten');
  eq('Zugang hin und zurück', Y.parseAccess(Y.accessCode({ repo: 'h/K', token: 'github_pat_123' })), { repo: 'h/K', token: 'github_pat_123' });
  // Nachgebautes GitHub: eine Datei mit sha, PUT nur mit passender sha
  const gh = { file: null, sha: null, n: 0, beforePut: null, priv: true };
  const res = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body, text: async () => typeof body === 'string' ? body : JSON.stringify(body) });
  const fake = async (url, opt = {}) => {
    const path = url.replace('https://api.github.com', '');
    if (/^\/repos\/[^/]+\/[^/]+$/.test(path)) return res(200, { private: gh.priv });
    if (!opt.method) return gh.file == null ? res(404, {}) : res(200, { sha: gh.sha, encoding: 'base64', content: gh.file });
    if (gh.beforePut) { const f = gh.beforePut; gh.beforePut = null; await f(); }
    const b = JSON.parse(opt.body);
    if ((b.sha || null) !== gh.sha) return res(409, {});
    gh.file = b.content; gh.sha = 's' + (++gh.n);
    return res(200, { content: { sha: gh.sha } });
  };
  const cfg = { repo: 'h/Kochwerk-Daten', token: 't' };
  eq('Zugang ok, Datei fehlt noch', await Y.test(cfg, fake), { ok: true, exists: false });
  gh.priv = false; eq('öffentliches Repo abgelehnt', (await Y.test(cfg, fake)).ok, false); gh.priv = true;
  let A = KW.emptyDb(), B2 = KW.emptyDb();
  const ra = KW.importRecipe(A, KW.parseRecipes(sample)[0].recipe, 'new');
  let r1 = await Y.syncOnce(cfg, A, fake, 'iPhone');
  eq('iPhone lädt hoch', [r1.ok, r1.uploaded, r1.fromRemote], [true, true, false]);
  let r2 = await Y.syncOnce(cfg, B2, fake, 'iPad');
  B2 = r2.data;
  eq('iPad bekommt Rezept', [r2.fromRemote, KW.live(B2, 'recipes').length], [true, 1]);
  // beide ändern verschiedene Dinge
  await new Promise(r => setTimeout(r, 5));
  KW.setSetting(B2, 'protein', 170);
  KW.put(A, 'lib', { id: 'x1', fav: true, cols: [], note: '' });
  A = (await Y.syncOnce(cfg, A, fake, 'iPhone')).data;
  B2 = (await Y.syncOnce(cfg, B2, fake, 'iPad')).data;
  A = (await Y.syncOnce(cfg, A, fake, 'iPhone')).data;
  eq('Änderungen beider Geräte zusammengeführt', [KW.getSetting(A, 'protein'), KW.getSetting(B2, 'protein'), !!A.lib.x1, !!B2.lib.x1], [170, 170, true, true]);
  // gleicher Eintrag auf beiden Geräten: neueste Änderung gewinnt
  KW.put(A, 'recipes', Object.assign({}, A.recipes[ra.id], { name: 'Name vom iPhone' }));
  await new Promise(r => setTimeout(r, 5));
  KW.put(B2, 'recipes', Object.assign({}, B2.recipes[ra.id], { name: 'Name vom iPad' }));
  A = (await Y.syncOnce(cfg, A, fake)).data; B2 = (await Y.syncOnce(cfg, B2, fake)).data; A = (await Y.syncOnce(cfg, A, fake)).data;
  eq('neueste Änderung gewinnt auf beiden', [A.recipes[ra.id].name, B2.recipes[ra.id].name], ['Name vom iPad', 'Name vom iPad']);
  // Löschen kommt an
  await new Promise(r => setTimeout(r, 5));
  KW.remove(A, 'recipes', ra.id);
  A = (await Y.syncOnce(cfg, A, fake)).data; B2 = (await Y.syncOnce(cfg, B2, fake)).data;
  eq('Löschen kommt auf dem iPad an', KW.live(B2, 'recipes').length, 0);
  // Gleichzeitig: iPad lädt zwischen Holen und Hochladen des iPhones hoch → iPhone beginnt neu, nichts geht verloren
  KW.setSetting(A, 'mealKcal', 650);
  gh.beforePut = async () => { KW.setSetting(B2, 'cookDay', 3); B2 = (await Y.syncOnce(cfg, B2, fake)).data; };
  const r3 = await Y.syncOnce(cfg, A, fake); A = r3.data;
  eq('Konflikt: neu geholt, beides erhalten', [r3.ok, KW.getSetting(A, 'mealKcal'), KW.getSetting(A, 'cookDay')], [true, 650, 3]);
  B2 = (await Y.syncOnce(cfg, B2, fake)).data;
  eq('iPad hat danach auch alles', [KW.getSetting(B2, 'mealKcal'), KW.getSetting(B2, 'cookDay')], [650, 3]);
  const r4 = await Y.syncOnce(cfg, A, fake);
  eq('nichts Neues: kein Hochladen', r4.uploaded, false);
  // Offline
  const r5 = await Y.syncOnce(cfg, A, async () => { throw new Error('offline'); });
  eq('offline: kein Absturz', [r5.ok, r5.offline], [false, true]);
  // Schlüssel nie in der Datei
  eq('Schlüssel nicht in der Datei', Y.b64decode(gh.file).includes('"token"'), false);
  // Sicherung
  const bk = Y.parseBackup(Y.exportText(A));
  eq('Sicherung lesbar', [!bk.error, bk.data.app], [true, 'kochwerk']);
  eq('fremde Datei abgelehnt', !!Y.parseBackup('{"foo":1}').error, true);
  console.log(bad ? `\n${bad} Fehler, ${ok} ok` : `Alles ok (${ok} Prüfungen)`);
  process.exit(bad ? 1 : 0);
})();
