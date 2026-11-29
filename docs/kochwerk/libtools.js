// Kochwerk – Werkzeuge der Rezept-Bibliothek (rein rechnerisch, im Browser und in Node testbar):
// Nährwerte automatisch finden, Rezept aus freiem Text, Portionen umrechnen, Einkaufskorb, „Was habe ich da?“, „Passt dazu“.
// Hängt an KW als KW.LT.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    const KW = require('./core.js'); KW.FOODS = KW.FOODS || require('./foods.js'); KW.COMP = KW.COMP || require('./components.js');
    module.exports = KW.LT = factory(KW);
  } else root.KW.LT = factory(root.KW);
})(typeof self !== 'undefined' ? self : this, function (KW) {
  'use strict';
  const norm = KW.norm;

  // ---------- Nährwerte finden ----------
  // Erst gleiche Zutat in einem eigenen Rezept (die Werte hat der Nutzer schon geprüft), dann die Grundliste.
  function lookupNutr(db, name) {
    const q = norm(String(name || '').replace(/\(.*?\)/g, ''));
    if (!q) return null;
    const ok = p => p && p.kcal != null && isFinite(p.kcal);
    if (db) {
      let best = null;
      for (const r of KW.live(db, 'recipes')) for (const i of r.ingredients || []) {
        if (!ok(i.per100)) continue;
        const n = norm(String(i.name).replace(/\(.*?\)/g, ''));
        if (n === q) return { per100: Object.assign({}, i.per100), from: 'Rezept „' + r.name + '“' };
        if (!best && n.split(' ')[0] === q.split(' ')[0] && q.split(' ')[0].length >= 5) best = { per100: Object.assign({}, i.per100), from: 'Rezept „' + r.name + '“' };
      }
      if (best) return best;
    }
    let top = null, score = 0;
    for (const f of KW.FOODS.LIST) {
      for (const nm of [f.name].concat(f.alt)) {
        const n = norm(nm.replace(/\(.*?\)/g, ''));
        if (!n) continue;
        let s = 0;
        if (n === q) s = 100;
        else if (n.startsWith(q + ' ') || q.startsWith(n + ' ') || (n.length >= 5 && q.startsWith(n)) || (q.length >= 5 && n.startsWith(q))) s = 60 + Math.min(n.length, q.length);
        else if (n.split(' ').some(w => w.length >= 4 && w === q)) s = 40;
        else if (q.split(' ').some(w => w.length >= 5 && n.split(' ').includes(w))) s = 30;
        else if (q.length >= 8 && n.split(' ').some(w => w.length >= 6 && q.includes(w))) s = 25 + Math.min(10, n.length / 2);
        if (s > score) { score = s; top = f; }
      }
    }
    return top ? { per100: Object.assign({}, top.per100), from: top.name } : null;
  }

  // ---------- Eine Zutatenzeile in freier Schreibweise ----------
  const UNIT_WORDS = Object.assign({ g: 'g', gr: 'g', gramm: 'g', kg: 'g', ml: 'ml', l: 'ml', liter: 'ml', cl: 'ml' }, (function () { const o = {}; for (const k of ['stuck', 'stk', 'st', 'stueck', 'el', 'essloffel', 'tl', 'teeloffel', 'prise', 'prisen', 'scheibe', 'scheiben', 'zehe', 'zehen', 'bund', 'dose', 'dosen', 'packung', 'packungen', 'pck', 'becher', 'handvoll', 'glas', 'beutel', 'tasse']) o[k] = 1; return o; })());
  // Gewicht pro Stück für übliche Zutaten ohne Gramm-Angabe
  const PIECE = [[/zwiebel/, 80], [/^eier?$|^ei /, 55], [/kartoffel/, 80], [/paprika/, 150], [/mohre|karotte/, 100], [/tomate/, 100], [/zucchini/, 250], [/gurke/, 400], [/apfel|aepfel/, 150], [/banane/, 120], [/knoblauch/, 4], [/brotchen/, 60], [/avocado/, 150], [/zitrone/, 100], [/lauchzwiebel|fruhlingszwiebel/, 20], [/aubergine/, 300], [/champignon/, 20], [/brokkoli/, 400], [/blumenkohl/, 700]];
  const pieceFor = name => { const n = norm(name); for (const [re, g] of PIECE) if (re.test(n)) return g; return null; };
  const VULGAR = { '½': '0.5', '¼': '0.25', '¾': '0.75' };

  function parseIngLine(line, db) {
    let s = String(line || '').replace(/^[\s\-–—•*·☐□✓]+/, '').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    s = s.replace(/^(ca\.?|etwa|circa)\s+/i, '');
    const m = /^(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?|[½¼¾]|\d+\s*[½¼¾])\s*([A-Za-zÄÖÜäöüß.]+)?\s*(.*)$/.exec(s);
    const ing = { name: '', qty: 1, unit: 'Prise', pieceG: 0.5, g: 0.5, pack: null, pantry: false, area: 'sonst', per100: { kcal: null, p: null, c: null, f: null } };
    let found = false;
    if (m) {
      let qs = m[1].replace(/\s+/g, '');
      qs = qs.replace(/(\d)([½¼¾])/, (a, d, v) => String(+d + +VULGAR[v])).replace(/^([½¼¾])$/, (a, v) => VULGAR[v]);
      const w = (m[2] || '').replace(/\.$/, ''), wn = norm(w);
      let rest = m[3].trim(), amount;
      if (w && UNIT_WORDS[wn]) {
        // „2 Stück à 60 g Eier“ / „1 Dose (400 g) Tomaten“
        const a = /^(?:à|á|je)\s*(\d+(?:[.,]\d+)?)\s*g\s*(.*)$/i.exec(rest);
        const b = /^\((?:ca\.?\s*)?(\d+(?:[.,]\d+)?)\s*(g|ml)\)\s*(.*)$/i.exec(rest);
        if (a) { amount = qs + ' ' + w + ' à ' + a[1] + ' g'; rest = a[2]; }
        else if (b && ['dose', 'dosen', 'glas', 'packung', 'beutel', 'becher'].includes(wn)) { amount = String(KW.num(qs) * KW.num(b[1])) + ' ' + b[2]; rest = b[3]; }
        else amount = qs + ' ' + w;
        rest = rest.replace(/^(von|vom|an)\s+/i, '').trim();
      } else { amount = qs + ' Stück'; rest = ((w || '') + ' ' + rest).trim(); }
      const a = KW.parseAmount(amount);
      if (a && rest) {
        Object.assign(ing, { qty: a.qty, unit: a.unit, pieceG: a.pieceG, g: a.g });
        ing.name = rest.replace(/^[,.\-–\s]+|[,.\-–\s]+$/g, '');
        // „1 Dose Tomaten (400 g)“: das Gewicht in Klammern ist das der Packung
        const pm = /\s*\((?:ca\.?\s*)?(\d+(?:[.,]\d+)?)\s*(g|ml)\)\s*$/i.exec(ing.name);
        if (pm && ing.unit !== 'g' && ing.unit !== 'ml' && !ing.pieceG) { ing.pieceG = KW.num(pm[1]); ing.g = Math.round(ing.qty * ing.pieceG * 10) / 10; ing.name = ing.name.slice(0, pm.index).trim(); }
        found = true;
        if (a.unit !== 'g' && a.unit !== 'ml' && !ing.pieceG) { const pg = pieceFor(ing.name); if (pg) { ing.pieceG = pg; ing.g = Math.round(a.qty * pg * 10) / 10; } }
      }
    }
    if (!found) { ing.name = s.replace(/^[,.\-–\s]+|[,.\-–\s]+$/g, ''); }
    if (!ing.name || ing.name.length > 70) return null;
    // Kommentare in Klammern gehören nicht zum Namen („Paprika (rot)“ bleibt, „Mehl, nach Bedarf“ → Mehl)
    ing.name = ing.name.replace(/[,\s]+(nach (bedarf|geschmack)|optional|etwa|ca\.?)\b.*$/i, '').trim();
    const nu = lookupNutr(db, ing.name);
    if (nu) ing.per100 = nu.per100;
    // Flüssige Brühe und Wasser haben praktisch keine Kalorien (die Grundliste führt Brühpulver)
    if (ing.unit === 'ml' && /brühe|bouillon|fond/i.test(ing.name)) ing.per100 = { kcal: 3, p: 0.3, c: 0.4, f: 0.1 };
    else if (/^wasser\b/i.test(ing.name)) ing.per100 = { kcal: 0, p: 0, c: 0, f: 0 };
    if (KW.isBasic(ing, db)) { ing.pantry = true; ing.area = 'gewuerz'; }
    const fb = KW.fallbackPack && KW.fallbackPack(ing); if (fb) ing.pack = fb;
    return { ing, found, nutr: nu };
  }

  // ---------- Ein ganzes Rezept in freier Schreibweise ----------
  function parseFreeRecipe(text, db) {
    const res = { recipe: Object.assign(KW.blankRecipe ? KW.blankRecipe() : {}, { name: '', cat: 'main', portions: null, keepDays: 3, freeze: false, box: true, time: null, mc: false, note: '', tips: [], ingredients: [], steps: [] }), warnings: [], errors: [] };
    const r = res.recipe;
    const lines = String(text || '').replace(/\r/g, '').split('\n').map(l => l.replace(/\*\*|__|`/g, '').replace(/^#{1,6}\s*/, '').trim()).filter(Boolean);
    let mode = null; const missing = [];
    const HEAD_ING = /^(zutaten|einkaufsliste|das braucht man|das brauchst du|du brauchst|man braucht)\b[^a-zäöüß]*$/i, HEAD_STEP = /^(zubereitung|schritte|anleitung|so geht'?s|so wird'?s gemacht|und so geht'?s)\b[^a-zäöüß]*$/i;
    for (const raw of lines) {
      let line = raw;
      const kv = /^(name|titel|rezept)\s*:\s*(.+)$/i.exec(line);
      if (kv) { r.name = kv[2].trim(); continue; }
      if (HEAD_ING.test(line)) { mode = 'ing'; continue; }
      if (HEAD_STEP.test(line)) { mode = 'steps'; continue; }
      const pt = /^(?:für\s+)?(\d+)\s*(portionen?|personen|port\.?|stück|boxen?)\b/i.exec(line) || /^(?:portionen|personen|ergibt|menge)\s*:?\s*(\d+)/i.exec(line);
      if (pt && line.length < 40) { r.portions = +pt[1]; continue; }
      const tm = /^(?:zeit|dauer|gesamtzeit|zubereitungszeit|arbeitszeit)\s*:?\s*(?:ca\.?\s*)?(\d+)\s*(min|minuten|std|h)?/i.exec(line);
      if (tm && line.length < 40) { r.time = +tm[1] * (/^(std|h)/i.test(tm[2] || '') ? 60 : 1); continue; }
      if (/^(haltbar|haltbarkeit)\s*:?\s*(\d+)/i.test(line)) { r.keepDays = +/(\d+)/.exec(line)[1]; continue; }
      if (/^(einfrierbar|kann man einfrieren)\s*:?\s*(ja|nein)?/i.test(line) && line.length < 30) { r.freeze = !/nein/i.test(line); continue; }
      const numberedStep = /^\d+\s*[.)]\s+\S/.test(line);
      const looksIng = /^[\s\-–•*·☐□]*(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?|[½¼¾])\s*(g|gr|gramm|kg|ml|l|liter|el|tl|stück|stk|scheiben?|zehen?|bund|dose|dosen|packung|becher|prise|handvoll|glas|beutel|tasse)\b/i.test(line) || /^[\s\-–•*·☐□]*\d+\s+[A-ZÄÖÜa-zäöüß]{3,}/.test(line) && !numberedStep && line.length < 50;
      if (!r.name && !mode && !looksIng && !numberedStep && line.length <= 80 && !/[.!?]$/.test(line)) { r.name = line; continue; }
      if (mode === 'steps' || numberedStep || (!looksIng && line.length > 45) || (mode !== 'ing' && !looksIng && /[.!?]$/.test(line))) {
        const t = line.replace(/^\d+\s*[.)]\s*/, '').replace(/^[-–•*·]\s*/, '');
        const mm = /(\d+)\s*(?:–\s*\d+\s*)?(min|minuten)\b/i.exec(t);
        r.steps.push({ text: t, min: mm ? +mm[1] : null, passive: /nebenbei|köcheln|ziehen lassen|backen|im ofen/i.test(t), tip: '' });
        continue;
      }
      if (mode === 'ing' || looksIng) {
        const p = parseIngLine(line, db);
        if (p) { r.ingredients.push(p.ing); if (!p.nutr && !KW.isBasic(p.ing, db)) missing.push(p.ing.name); }
        continue;
      }
      if (!r.name) r.name = line;
      else r.note = (r.note ? r.note + '\n' : '') + line;
    }
    if (!r.name) res.errors.push('Name fehlt – in die erste Zeile den Namen des Rezepts schreiben.');
    if (!r.ingredients.length) res.errors.push('Keine Zutaten gefunden. Pro Zeile eine Zutat, z. B. „200 g Hähnchenbrust“.');
    if (!r.portions) { r.portions = 2; res.warnings.push('Portionen nicht gefunden, mit 2 gerechnet.'); }
    if (!r.steps.length) res.warnings.push('Keine Zubereitungsschritte erkannt.');
    for (const i of r.ingredients) if (i.unit !== 'g' && i.unit !== 'ml' && !i.pieceG && !KW.isBasic(i, db)) res.warnings.push('Gewicht pro ' + i.unit + ' bei „' + i.name + '“ fehlt – Nährwerte zu niedrig.');
    if (missing.length) res.warnings.push('Nährwerte nicht gefunden für: ' + missing.join(', ') + ' (im Rezept nachtragen).');
    if (!res.errors.length) {
      const t = KW.recipeTotals(r).portion;
      if (t.kcal < 320) r.cat = 'snack';
    }
    return res;
  }

  // ---------- Portionen umrechnen ----------
  function scaleRecipe(r, n) {
    n = Math.max(0.5, +n || r.portions || 1);
    if (!r.portions || n === r.portions) return r;
    const f = n / r.portions, c = JSON.parse(JSON.stringify(r));
    c.portions = n;
    for (const i of c.ingredients) {
      if (i.unit === 'g' || i.unit === 'ml') { const q = i.qty * f; i.qty = q >= 100 ? Math.round(q / 10) * 10 : q >= 10 ? Math.round(q) : Math.round(q * 10) / 10; i.g = i.qty; }
      else { i.qty = Math.round(i.qty * f * 4) / 4; i.g = i.pieceG ? Math.round(i.qty * i.pieceG * 10) / 10 : 0; }
    }
    return c;
  }

  // ---------- Einkaufskorb ----------
  // items: [{rid, n}] (Rezept, n Portionen) oder [{kit:{p,b,g,s}, n}] (Baukasten-Teller). Grundzutaten fehlen in der Liste.
  function cartList(db, items) {
    const map = new Map();
    const keyOf = i => norm(String(i.name).replace(/\(.*?\)/g, '').split(',')[0]);
    const add = (r, i, f) => {
      if (KW.isBasic(i, db)) return;
      const k = keyOf(i);
      let x = map.get(k);
      if (!x) { x = { name: String(i.name).split(',')[0].replace(/\s*\(.*?\)\s*/g, ' ').trim(), g: 0, ml: 0, cnt: 0, cntUnit: null, pieceG: null, area: i.area || 'sonst', pack: i.pack || (KW.fallbackPack && KW.fallbackPack(i)) || null, recipes: [] }; map.set(k, x); }
      if (i.unit === 'g') x.g += i.qty * f;
      else if (i.unit === 'ml') x.ml += i.qty * f;
      else { x.cnt += i.qty * f; x.cntUnit = x.cntUnit || i.unit; if (i.pieceG && !x.pieceG) x.pieceG = i.pieceG; if (i.pieceG) x.g += i.qty * f * i.pieceG; }
      if (x.area === 'sonst' && i.area) x.area = i.area;
      if (!x.recipes.includes(r.name)) x.recipes.push(r.name);
    };
    for (const it of items || []) {
      let r, f = 1;
      if (it.kit) r = KW.COMP.build(it.kit, it.n || 1);
      else { r = db.recipes[it.rid]; if (!r || r.del) continue; f = (it.n || r.portions) / (r.portions || 1); }
      for (const i of r.ingredients) add(r, i, f);
    }
    const out = [];
    for (const x of map.values()) {
      const it = { name: x.name, area: x.area, recipes: x.recipes };
      if (x.cnt && x.pieceG) { it.qty = Math.ceil(x.g / x.pieceG - 0.05); it.unit = x.cntUnit; it.pieceG = x.pieceG; }
      else if (x.cnt && !x.g && !x.ml) { it.qty = Math.ceil(x.cnt * 2) / 2; it.unit = x.cntUnit; it.pieceG = null; }
      else if (x.ml && !x.g) { it.qty = x.ml >= 100 ? Math.ceil(x.ml / 10) * 10 : Math.ceil(x.ml / 5) * 5; it.unit = 'ml'; }
      else { const g = x.g + x.ml; it.qty = g >= 100 ? Math.ceil(g / 10) * 10 : Math.ceil(g / 5) * 5; it.unit = 'g'; }
      it.text = KW.amountText(it);
      const pk = x.pack;
      if (pk && pk.size) {
        if (pk.unit === 'Stück' && it.unit === 'Stück') it.packs = Math.ceil(it.qty / pk.size - 0.02);
        else if (pk.unit === it.unit && (it.unit === 'g' || it.unit === 'ml')) it.packs = Math.ceil(it.qty / pk.size - 0.02);
        else if (pk.unit === 'g' && it.unit === 'Stück' && it.pieceG) it.packs = Math.ceil(it.qty * it.pieceG / pk.size - 0.02);
        if (it.packs && pk.kind !== 'Stück') it.packText = it.packs + ' × ' + KW.packText(pk);
      }
      out.push(it);
    }
    const order = id => KW.AREAS.findIndex(a => a.id === id);
    out.sort((a, b) => (order(a.area) - order(b.area)) || a.name.localeCompare(b.name, 'de'));
    return out;
  }
  function cartText(db, items, title) {
    const list = cartList(db, items);
    let h = title || 'Einkaufsliste', area = null;
    h += '\n';
    for (const i of list) {
      if (i.area !== area) { area = i.area; h += '\n' + KW.areaById(area).label + '\n'; }
      h += '☐ ' + i.text + ' ' + i.name + (i.packText ? ' (' + i.packText + ')' : '') + '\n';
    }
    return h.trim();
  }

  // ---------- „Was habe ich da?“ ----------
  const ALIAS = [[/^(puten|hahnchen|rinder|schweine)?hack(fleisch)?$|^sojagranulat$/, s => s.replace(/fleisch$/, '')], [/^hahnchen(brust)?(filet)?$/, () => 'hahnchenbrust'], [/^kartoffel(n)?$/, () => 'kartoffeln'], [/^zwiebel(n)?$/, () => 'zwiebeln'], [/^eier?$/, () => 'eier'], [/^moh?ren?$|^karotten?$/, () => 'mohren'], [/^tomaten?$/, () => 'tomaten'], [/^paprika$/, () => 'paprika'], [/^(brokkoli|broccoli)$/, () => 'brokkoli'], [/^(basmati)?reis$/, () => 'reis']];
  function ingKey(name) {
    let k = norm(String(name || '').replace(/\(.*?\)/g, '').split(',')[0]);
    for (const [re, fn] of ALIAS) if (re.test(k)) return fn(k);
    return k;
  }
  const NO_GROUPS = {
    fisch: ['Fisch', /seelachs|lachs|thunfisch|fisch|garnele/], fleisch: ['Fleisch', /hahnchen|pute|hack|fleisch|rind|schwein|geschnetzelt|gulasch|schinken|speck|wurst/],
    ei: ['Ei', /^eier?$|^ei /], milch: ['Milchprodukte', /milch|quark|skyr|joghurt|kase|feta|frischkase|sahne|mozzarella|butter/], huelsen: ['Hülsenfrüchte', /linsen|bohnen|kichererbse|erbsen|sojagranulat/]
  };
  function recipeHas(r, re) { return r.ingredients.some(i => re.test(norm(i.name))); }
  function topIngredients(db, n = 40) {
    const cnt = new Map();
    for (const r of KW.live(db, 'recipes')) { const seen = new Set(); for (const i of r.ingredients) { if (KW.isBasic(i, db)) continue; const k = ingKey(i.name); if (!k || seen.has(k)) continue; seen.add(k); const x = cnt.get(k) || { key: k, label: String(i.name).split(',')[0].replace(/\s*\(.*?\)\s*/g, '').trim(), n: 0 }; x.n++; cnt.set(k, x); } }
    return [...cnt.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'de')).slice(0, n);
  }
  function whatHave(db, have, no) {
    const H = new Set(have || []), bad = (no || []).map(k => NO_GROUPS[k]).filter(Boolean);
    const out = [];
    for (const r of KW.live(db, 'recipes')) {
      if (bad.some(([, re]) => recipeHas(r, re))) continue;
      const ings = r.ingredients.filter(i => !KW.isBasic(i, db)), keys = [...new Set(ings.map(i => ingKey(i.name)))];
      const hit = keys.filter(k => H.has(k)), miss = keys.filter(k => !H.has(k));
      if (H.size && !hit.length) continue;
      const labels = k => (ings.find(i => ingKey(i.name) === k) || { name: k }).name.split(',')[0].replace(/\s*\(.*?\)\s*/g, '').trim();
      out.push({ r, hit: hit.length, total: keys.length, miss: miss.map(labels) });
    }
    out.sort((a, b) => (a.miss.length - b.miss.length) || (b.hit - a.hit) || a.r.name.localeCompare(b.r.name, 'de'));
    return out;
  }
  const NO_LABELS = Object.keys(NO_GROUPS).map(k => ({ id: k, label: NO_GROUPS[k][0] }));

  // ---------- „Passt dazu“ ----------
  // Schaut, was dem Teller fehlt (Eiweiß, Gemüse, Sättigung) und schlägt Baukasten-Teile mit Zahlen vor.
  function pairing(db, r) {
    const t = KW.recipeTotals(r).portion, out = [];
    const total = KW.recipeTotals(r).total.g || 1;
    const vegG = r.ingredients.filter(i => /kohl|brokkoli|zucchini|spinat|paprika|mohre|tomate|gurke|salat|lauch|erbsen|bohnen|champignon|gemuse/.test(norm(i.name))).reduce((s, i) => s + KW.ingGrams(i), 0);
    const hasStarch = r.ingredients.some(i => /reis|nudel|kartoffel|couscous|bulgur|brot/.test(norm(i.name)) && !KW.isFixedBasic(i));
    const comp = id => KW.COMP.byId(id);
    const info = (c, why) => { const k = c.ings.reduce((s, i) => s + i.g * i.per100.kcal / 100, 0), p = c.ings.reduce((s, i) => s + i.g * i.per100.p / 100, 0); return { id: c.id, icon: c.icon, name: c.name, why, kcal: Math.round(k), p: Math.round(p) }; };
    if (t.p < 40 && comp('kraeuterquark')) out.push(info(comp('kraeuterquark'), 'wenig Eiweiß – Quark bringt Eiweiß'));
    if (vegG / total < 0.3 && comp('gurkensalat')) out.push(info(comp('gurkensalat'), 'wenig Gemüse – macht satt, kaum kcal'));
    if (t.kcal < 450 && !hasStarch && comp('kartoffeln')) out.push(info(comp('kartoffeln'), 'ohne Beilage – damit wird es sättigender'));
    if (t.kcal >= 450 && vegG / total >= 0.3 && !out.length && comp('tomatensalat')) out.push(info(comp('tomatensalat'), 'frisch dazu, fast ohne kcal'));
    return out.slice(0, 3);
  }

  return { pieceFor, lookupNutr, parseIngLine, parseFreeRecipe, scaleRecipe, cartList, cartText, ingKey, topIngredients, whatHave, NO_LABELS, NO_GROUPS, pairing };
});
