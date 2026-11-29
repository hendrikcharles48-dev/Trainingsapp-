// Kochwerk – Baukasten-Komponenten (Eiweiß, Beilage, Gemüse, Soße) zum freien Kombinieren.
// Mengen pro Portion für großen Hunger (Nutzerwunsch: satt werden bei wenig kcal). Werte pro 100 g roh/wie gekauft.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./core.js'));
  else root.KW.COMP = factory(root.KW);
})(typeof self !== 'undefined' ? self : this, function (KW) {
  'use strict';
  // Zutat: [Name, g pro Portion, kcal, P, K, F, Bereich, Packung]
  const I = (name, g, kcal, p, c, fat, area, pack) => ({ name, g, per100: { kcal, p, c, f: fat }, area: area || 'sonst', pack: pack || null });
  const PK = (kind, size, unit) => ({ kind, size, unit: unit || 'g' });
  const OEL = g => I('Öl', Math.min(g, 3), 884, 0, 0, 100, 'gewuerz');
  const ZW = g => I('Zwiebeln', g, 40, 1.2, 9, 0.1, 'obst', PK('Netz', 1000));
  const GROUPS = [
    { id: 'p', label: 'Eiweiß', icon: '🍗' }, { id: 'b', label: 'Beilage', icon: '🥔' },
    { id: 'g', label: 'Gemüse', icon: '🥦' }, { id: 's', label: 'Soße', icon: '🥣' }
  ];
  const C = [
    // ---------- Eiweiß ----------
    { id: 'hack', grp: 'p', icon: '🍖', name: 'Hackfleisch angebraten', short: 'Hack', ings: [I('Putenhack', 180, 140, 20, 0, 6.5, 'fleisch', PK('Packung', 500)), ZW(40), OEL(5)],
      steps: [{ text: 'Zwiebel würfeln. Hack in 1 TL Öl krümelig anbraten, Zwiebel dazu, mit Salz, Pfeffer und Paprikapulver würzen.', min: 8 }] },
    { id: 'haehnchen', grp: 'p', icon: '🍗', name: 'Hähnchenbrust gebraten', short: 'Hähnchen', ings: [I('Hähnchenbrustfilet', 220, 105, 23.5, 0, 1.2, 'fleisch', PK('Packung', 1000)), OEL(5)],
      steps: [{ text: 'Hähnchen in Streifen schneiden, salzen, pfeffern und in 1 TL Öl von allen Seiten goldbraun braten.', min: 8 }] },
    { id: 'pute', grp: 'p', icon: '🦃', name: 'Putengeschnetzeltes', short: 'Pute', ings: [I('Putengeschnetzeltes', 220, 105, 23, 0, 1.5, 'fleisch', PK('Packung', 400)), OEL(5)],
      steps: [{ text: 'Putenstreifen in 1 TL Öl scharf anbraten, würzen.', min: 6 }] },
    { id: 'seelachs', grp: 'p', icon: '🐟', name: 'Seelachs aus dem Ofen', short: 'Seelachs', ings: [I('Seelachsfilet (TK)', 250, 75, 17, 0, 0.8, 'tk', PK('Packung', 400)), I('Zitronensaft', 10, 25, 0.4, 2.4, 0.1, 'gewuerz', PK('Flasche', 200, 'ml'))],
      steps: [{ text: 'Fisch angetaut in eine Form legen, mit Zitronensaft, Salz und Pfeffer würzen, bei 200 °C backen.', min: 18, passive: true }] },
    { id: 'thunfisch', grp: 'p', icon: '🐟', name: 'Thunfisch', short: 'Thunfisch', ings: [I('Thunfisch im eigenen Saft, abgetropft', 150, 105, 25, 0, 0.6, 'konserve', PK('Dose', 150))],
      steps: [{ text: 'Thunfisch abtropfen lassen und zerpflücken.', min: 1 }] },
    { id: 'eier', grp: 'p', icon: '🥚', name: 'Gekochte Eier', short: 'Eier', ings: [I('Eier', 180, 143, 12.6, 0.7, 9.5, 'kuehl', PK('Packung', 600))],
      steps: [{ text: 'Eier 9 Minuten kochen, kalt abschrecken und halbieren.', min: 10, passive: true }] },
    { id: 'ruehrei', grp: 'p', icon: '🍳', name: 'Rührei mit Hüttenkäse', short: 'Rührei', ings: [I('Eier', 120, 143, 12.6, 0.7, 9.5, 'kuehl', PK('Packung', 600)), I('Körniger Frischkäse', 100, 98, 12, 2.6, 4.3, 'kuehl', PK('Becher', 200))],
      steps: [{ text: 'Eier mit Hüttenkäse verquirlen und in einer beschichteten Pfanne bei mittlerer Hitze stocken lassen.', min: 5 }] },
    { id: 'linsen', grp: 'p', icon: '🫘', name: 'Rote Linsen', short: 'Linsen', ings: [I('Rote Linsen', 90, 340, 24, 49, 1.5, 'trocken', PK('Packung', 500))],
      steps: [{ text: 'Linsen in der doppelten Menge Wasser mit etwas Brühe 10 Minuten köcheln.', min: 12, passive: true }] },
    { id: 'kidney', grp: 'p', icon: '🫘', name: 'Kidneybohnen', short: 'Bohnen', ings: [I('Kidneybohnen, abgetropft', 250, 95, 7, 13, 0.5, 'konserve', PK('Dose', 250))],
      steps: [{ text: 'Bohnen abspülen und kurz erwärmen.', min: 3 }] },
    { id: 'kichererbsen', grp: 'p', icon: '🧆', name: 'Knusprige Kichererbsen', short: 'Kichererbsen', ings: [I('Kichererbsen, abgetropft', 240, 120, 7, 15, 2.6, 'konserve', PK('Dose', 240)), OEL(5)],
      steps: [{ text: 'Kichererbsen trocken tupfen, mit Öl, Paprikapulver und Salz mischen, bei 200 °C rösten.', min: 20, passive: true }] },
    // ---------- Beilage ----------
    { id: 'kartoffeln', grp: 'b', icon: '🥔', name: 'Salzkartoffeln', short: 'Kartoffeln', ings: [I('Kartoffeln, festkochend', 300, 72, 2, 15, 0.1, 'obst', PK('Netz', 2000))],
      steps: [{ text: 'Kartoffeln schälen, vierteln und in Salzwasser garen.', min: 20, passive: true }] },
    { id: 'ofenkartoffeln', grp: 'b', icon: '🥔', name: 'Ofenkartoffeln', short: 'Ofenkartoffeln', ings: [I('Kartoffeln, festkochend', 300, 72, 2, 15, 0.1, 'obst', PK('Netz', 2000)), OEL(5)],
      steps: [{ text: 'Kartoffeln in Spalten schneiden, mit Öl, Salz und Paprikapulver mischen, bei 220 °C backen.', min: 30, passive: true }] },
    { id: 'pueree', grp: 'b', icon: '🥔', name: 'Kartoffelpüree light', short: 'Püree', ings: [I('Kartoffeln, mehligkochend', 300, 72, 2, 15, 0.1, 'obst', PK('Netz', 2000)), I('Milch 1,5 %', 80, 47, 3.4, 4.8, 1.5, 'kuehl', PK('Packung', 1000, 'ml'))],
      steps: [{ text: 'Kartoffeln weich kochen, abgießen, mit warmer Milch, Salz und Muskat stampfen.', min: 22, passive: true }] },
    { id: 'reis', grp: 'b', icon: '🍚', name: 'Reis', short: 'Reis', ings: [I('Basmatireis', 60, 350, 7.5, 77, 0.6, 'trocken', PK('Packung', 500))],
      steps: [{ text: 'Reis in Wasser aus dem Wasserkocher garen.', min: 12, passive: true }] },
    { id: 'nudeln', grp: 'b', icon: '🍝', name: 'Vollkornnudeln', short: 'Nudeln', ings: [I('Vollkornnudeln', 70, 350, 13, 64, 2.5, 'trocken', PK('Packung', 500))],
      steps: [{ text: 'Nudeln nach Packung bissfest kochen.', min: 10, passive: true }] },
    { id: 'couscous', grp: 'b', icon: '🌾', name: 'Couscous', short: 'Couscous', ings: [I('Couscous', 60, 355, 12, 72, 1.5, 'trocken', PK('Packung', 500))],
      steps: [{ text: 'Couscous mit der gleichen Menge kochendem Wasser und etwas Brühe übergießen, 5 Minuten quellen lassen.', min: 5, passive: true }] },
    { id: 'bulgur', grp: 'b', icon: '🌾', name: 'Bulgur', short: 'Bulgur', ings: [I('Bulgur', 60, 340, 12, 70, 1.5, 'trocken', PK('Packung', 500))],
      steps: [{ text: 'Bulgur in doppelter Menge Wasser 10 Minuten köcheln, quellen lassen.', min: 12, passive: true }] },
    { id: 'suesskartoffel', grp: 'b', icon: '🍠', name: 'Süßkartoffel aus dem Ofen', short: 'Süßkartoffel', ings: [I('Süßkartoffeln', 250, 86, 1.6, 20, 0.1, 'obst', PK('Packung', 1000)), OEL(5)],
      steps: [{ text: 'Süßkartoffel in Würfel schneiden, mit Öl und Salz bei 200 °C backen.', min: 25, passive: true }] },
    { id: 'brot', grp: 'b', icon: '🍞', name: 'Vollkornbrot', short: 'Brot', ings: [I('Vollkornbrot', 80, 220, 7, 40, 1.5, 'brot', PK('Packung', 500))],
      steps: [{ text: 'Zwei Scheiben Brot dazu.', min: 0 }] },
    { id: 'blumenkohlreis', grp: 'b', icon: '🥦', name: 'Blumenkohlreis', short: 'Blumenkohlreis', ings: [I('Blumenkohlreis (TK)', 300, 25, 2, 2.3, 0.3, 'tk', PK('Beutel', 750))],
      steps: [{ text: 'Blumenkohlreis in der Pfanne 5 Minuten garen, salzen.', min: 6 }] },
    { id: 'keineb', grp: 'b', icon: '🚫', name: 'Ohne Beilage', short: '', ings: [], steps: [] },
    // ---------- Gemüse ----------
    { id: 'brokkoli', grp: 'g', icon: '🥦', name: 'Brokkoli', short: 'Brokkoli', ings: [I('Brokkoli (TK)', 300, 34, 3, 2.7, 0.4, 'tk', PK('Beutel', 750))],
      steps: [{ text: 'Brokkoli in wenig Salzwasser oder im Dampf garen.', min: 7, passive: true }] },
    { id: 'ofengemuese', grp: 'g', icon: '🫑', name: 'Ofengemüse', short: 'Ofengemüse', ings: [I('Paprika', 150, 31, 1, 6, 0.3, 'obst', PK('Beutel', 3, 'Stück')), I('Zucchini', 150, 19, 1.6, 2.3, 0.4, 'obst'), ZW(50), OEL(5)],
      steps: [{ text: 'Paprika, Zucchini und Zwiebel in Stücke schneiden, mit Öl, Salz und Kräutern bei 220 °C rösten.', min: 25, passive: true }] },
    { id: 'erbsenmoehren', grp: 'g', icon: '🥕', name: 'Erbsen & Möhren', short: 'Erbsen-Möhren', ings: [I('Erbsen (TK)', 100, 80, 5.5, 11, 0.5, 'tk', PK('Packung', 450)), I('Möhren', 150, 36, 0.9, 7, 0.2, 'obst', PK('Beutel', 1000))],
      steps: [{ text: 'Möhren in Scheiben 6 Minuten garen, Erbsen die letzten 3 Minuten mit.', min: 8, passive: true }] },
    { id: 'gruenebohnen', grp: 'g', icon: '🫛', name: 'Grüne Bohnen', short: 'grüne Bohnen', ings: [I('Grüne Bohnen (TK)', 250, 31, 2, 4, 0.2, 'tk', PK('Beutel', 750))],
      steps: [{ text: 'Bohnen 8 Minuten in Salzwasser garen.', min: 8, passive: true }] },
    { id: 'spinat', grp: 'g', icon: '🥬', name: 'Spinat mit Knoblauch', short: 'Spinat', ings: [I('Blattspinat (TK)', 300, 23, 2.9, 1.4, 0.4, 'tk', PK('Packung', 450)), I('Knoblauch', 4, 140, 6, 28, 0.5, 'obst', PK('Knolle', 1, 'Stück'))],
      steps: [{ text: 'Spinat mit gehacktem Knoblauch in der Pfanne erhitzen, salzen.', min: 6 }] },
    { id: 'blumenkohl', grp: 'g', icon: '🥦', name: 'Blumenkohl', short: 'Blumenkohl', ings: [I('Blumenkohl (TK)', 300, 25, 2, 2.3, 0.3, 'tk', PK('Packung', 1000))],
      steps: [{ text: 'Blumenkohl in Salzwasser 8 Minuten garen.', min: 8, passive: true }] },
    { id: 'spitzkohl', grp: 'g', icon: '🥬', name: 'Spitzkohl gedünstet', short: 'Spitzkohl', ings: [I('Spitzkohl', 300, 28, 1.6, 4, 0.3, 'obst', PK('Stück', 800)), OEL(3)],
      steps: [{ text: 'Spitzkohl in Streifen in wenig Öl und einem Schluck Wasser 8 Minuten dünsten.', min: 8 }] },
    { id: 'zucchini', grp: 'g', icon: '🥒', name: 'Zucchini gebraten', short: 'Zucchini', ings: [I('Zucchini', 300, 19, 1.6, 2.3, 0.4, 'obst'), OEL(5)],
      steps: [{ text: 'Zucchini in Scheiben in Öl goldbraun braten, salzen.', min: 7 }] },
    { id: 'gurkensalat', grp: 'g', icon: '🥒', name: 'Gurkensalat', short: 'Gurkensalat', ings: [I('Salatgurke', 250, 15, 0.6, 3, 0.1, 'obst'), I('Joghurt 1,5 %', 50, 50, 4, 6, 1.5, 'kuehl', PK('Becher', 500))],
      steps: [{ text: 'Gurke hobeln, mit Joghurt, Essig, Salz, Pfeffer und Dill anmachen.', min: 5 }] },
    { id: 'tomatensalat', grp: 'g', icon: '🍅', name: 'Tomatensalat', short: 'Tomatensalat', ings: [I('Tomaten', 250, 18, 0.9, 3, 0.2, 'obst', PK('Packung', 500)), ZW(30)],
      steps: [{ text: 'Tomaten und Zwiebel schneiden, mit Essig, Salz und Pfeffer anmachen.', min: 5 }] },
    { id: 'krautsalat', grp: 'g', icon: '🥗', name: 'Krautsalat', short: 'Krautsalat', ings: [I('Weißkohl', 250, 25, 1.4, 4.2, 0.2, 'obst', PK('Stück', 1000)), OEL(5)],
      steps: [{ text: 'Kohl fein hobeln, mit Salz kneten, mit Essig, Öl und Kümmel anmachen.', min: 8 }] },
    { id: 'keineg', grp: 'g', icon: '🚫', name: 'Ohne Gemüse', short: '', ings: [], steps: [] },
    // ---------- Soße ----------
    { id: 'tomate', grp: 's', icon: '🍅', name: 'Tomatensoße', short: 'Tomatensoße', ings: [I('Passierte Tomaten', 200, 30, 1.4, 5, 0.2, 'konserve', PK('Packung', 500)), ZW(30)],
      steps: [{ text: 'Zwiebel andünsten, passierte Tomaten dazu, mit Oregano, Salz und Pfeffer 10 Minuten köcheln.', min: 10, passive: true }] },
    { id: 'kraeuterquark', grp: 's', icon: '🌿', name: 'Kräuterquark', short: 'Kräuterquark', ings: [I('Magerquark', 120, 67, 12, 4, 0.2, 'kuehl', PK('Becher', 500)), I('Kräuter (TK)', 10, 30, 2.5, 3, 0.5, 'tk', PK('Packung', 50))],
      steps: [{ text: 'Quark mit Kräutern, einem Schluck Wasser, Salz und Pfeffer cremig rühren.', min: 3 }] },
    { id: 'tzatziki', grp: 's', icon: '🥒', name: 'Tzatziki light', short: 'Tzatziki', ings: [I('Magerquark', 100, 67, 12, 4, 0.2, 'kuehl', PK('Becher', 500)), I('Joghurt 1,5 %', 50, 50, 4, 6, 1.5, 'kuehl', PK('Becher', 500)), I('Salatgurke', 60, 15, 0.6, 3, 0.1, 'obst'), I('Knoblauch', 4, 140, 6, 28, 0.5, 'obst', PK('Knolle', 1, 'Stück'))],
      steps: [{ text: 'Gurke raspeln und ausdrücken, mit Quark, Joghurt und gepresstem Knoblauch verrühren.', min: 5 }] },
    { id: 'curry', grp: 's', icon: '🍛', name: 'Currysoße light', short: 'Currysoße', ings: [I('Kokosmilch light', 100, 85, 1, 2, 8, 'konserve', PK('Dose', 400, 'ml')), I('Passierte Tomaten', 100, 30, 1.4, 5, 0.2, 'konserve', PK('Packung', 500))],
      steps: [{ text: '1 TL Currypulver kurz anrösten, Kokosmilch und Tomaten dazu, 5 Minuten köcheln.', min: 6 }] },
    { id: 'senf', grp: 's', icon: '🌭', name: 'Senf-Dill-Soße', short: 'Senfsoße', ings: [I('Milch 1,5 %', 150, 47, 3.4, 4.8, 1.5, 'kuehl', PK('Packung', 1000, 'ml')), I('Senf, mittelscharf', 15, 85, 6, 4, 4.5, 'gewuerz', PK('Tube', 200, 'ml')), I('Speisestärke', 8, 350, 0.4, 86, 0.1, 'trocken')],
      steps: [{ text: 'Milch mit Stärke verrühren, aufkochen, Senf und Dill unterrühren.', min: 5 }] },
    { id: 'paprikarahm', grp: 's', icon: '🫑', name: 'Paprika-Rahm light', short: 'Paprikarahm', ings: [I('Kochsahne light 7 %', 80, 85, 3, 4.5, 7, 'kuehl', PK('Packung', 200, 'ml')), I('Passierte Tomaten', 100, 30, 1.4, 5, 0.2, 'konserve', PK('Packung', 500))],
      steps: [{ text: 'Tomaten mit Paprikapulver aufkochen, Kochsahne einrühren, kurz köcheln.', min: 5 }] },
    { id: 'sojahonig', grp: 's', icon: '🥢', name: 'Soja-Honig-Soße', short: 'Soja-Honig', ings: [I('Sojasoße', 30, 60, 8, 6, 0, 'gewuerz', PK('Flasche', 250, 'ml')), I('Honig', 10, 304, 0.3, 82, 0, 'gewuerz', PK('Glas', 500)), I('Speisestärke', 5, 350, 0.4, 86, 0.1, 'trocken')],
      steps: [{ text: 'Sojasoße, Honig, Stärke und 80 ml Wasser verrühren, in der Pfanne kurz aufkochen.', min: 3 }] },
    { id: 'joghurtdip', grp: 's', icon: '🥛', name: 'Joghurt-Kräuter-Dip', short: 'Joghurt-Dip', ings: [I('Joghurt 1,5 %', 150, 50, 4, 6, 1.5, 'kuehl', PK('Becher', 500)), I('Kräuter (TK)', 10, 30, 2.5, 3, 0.5, 'tk', PK('Packung', 50))],
      steps: [{ text: 'Joghurt mit Kräutern, Salz, Pfeffer und etwas Zitrone verrühren.', min: 2 }] },
    { id: 'keines', grp: 's', icon: '🚫', name: 'Ohne Soße', short: '', ings: [], steps: [] }
  ];
  // Eigene Komponenten des Nutzers (Sammlung `comps`) kommen dazu
  let EXTRA = [];
  const setExtra = list => { EXTRA = (list || []).filter(c => c && c.ings && c.grp).map(c => Object.assign({ icon: '⭐', short: c.name, steps: [] }, c, { own: true })); };
  const all = () => C.concat(EXTRA);
  const byId = id => C.find(c => c.id === id) || EXTRA.find(c => c.id === id) || null;
  // Aus gewählten Komponenten ein Rezept machen (für Nährwerte, Bild, Kochmodus und „Als Rezept anlegen“)
  function build(sel, portions) {
    const n = Math.max(1, portions || 1), parts = ['p', 'b', 'g', 's'].map(g => byId(sel[g])).filter(c => c && c.ings.length);
    const ingredients = [];
    for (const c of parts) for (const i of c.ings) {
      const ex = ingredients.find(x => x.name === i.name);
      if (ex) { ex.qty += i.g * n; ex.g = ex.qty; continue; }
      ingredients.push({ name: i.name, qty: i.g * n, unit: 'g', pieceG: null, g: i.g * n, pack: i.pack, pantry: false, area: i.area, per100: i.per100 });
    }
    // Lange Wartezeiten zuerst ansetzen, dann die Handgriffe
    const steps = parts.flatMap(c => c.steps.map(s => ({ text: (c.grp === 'p' || c.grp === 'b' ? '' : '') + s.text, min: s.min || null, passive: !!s.passive, tip: '', comp: c.name })))
      .sort((a, b) => (b.passive - a.passive) || ((b.min || 0) - (a.min || 0)));
    const p = byId(sel.p), b = byId(sel.b), g = byId(sel.g), s = byId(sel.s);
    const rest = [b, g].filter(x => x && x.short).map(x => x.short);
    let name = (p && p.short ? p.short : 'Teller') + (rest.length ? ' mit ' + rest.join(' & ') : '') + (s && s.short ? ' und ' + s.short : '');
    return { id: null, name, cat: 'main', portions: n, keepDays: 3, freeze: false, box: true, time: steps.reduce((m, x) => Math.max(m, x.min || 0), 0) + 5, note: '', tips: [], ingredients, steps, kit: Object.assign({}, sel) };
  }
  return { GROUPS, LIST: C, byId, build, setExtra, all };
});
