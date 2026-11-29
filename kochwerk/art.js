// Kochwerk – gezeichnete Rezeptbilder aus den Zutaten (SVG, nichts wird gespeichert).
// KW.art(recipe, {hero}) liefert ein SVG: Teller oder Schüssel, Soße, Beilage, Eiweiß und Gemüse aus der Zutatenliste.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./core.js'));
  else root.KW.art = factory(root.KW);
})(typeof self !== 'undefined' ? self : this, function (KW) {
  'use strict';

  // ---------- Zufall, aber pro Rezept immer gleich ----------
  function rng(seed) {
    let h = 2166136261;
    for (let k = 0; k < seed.length; k++) { h ^= seed.charCodeAt(k); h = Math.imul(h, 16777619); }
    return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const f = n => Math.round(n * 10) / 10;

  // ---------- Was ist welche Zutat? (Reihenfolge zählt) ----------
  const KINDS = [
    ['berry', /beere|heidelbeer|himbeer|erdbeer/], ['apple', /apfel|äpfel/], ['banana', /banane/],
    ['rice', /reis(?!s)|basmati/], ['pasta', /nudel|spaghetti|penne|pasta|fusilli|lasagne/], ['couscous', /couscous|bulgur|quinoa/],
    ['potato', /kartoffel/], ['oats', /haferflocken|oats|müsli/], ['bread', /brot|toast|brötchen|wrap|tortilla/],
    ['tuna', /thunfisch/], ['fish', /seelachs|lachs|fisch|kabeljau|garnele/], ['chicken', /hähnchen|huhn|pute(?!nhack)|putengeschn|putenbrust|chicken/],
    ['mince', /hack|sojagranulat/], ['egg', /^eier|^ei\b|eier\b/], ['lentil', /linsen/], ['bean', /kidney|bohnen/], ['chickpea', /kichererbse/],
    ['feta', /feta|mozzarella|hirtenkäse|reibekäse|käse/],
    ['broccoli', /brokkoli/], ['cauli', /blumenkohl/], ['pepper', /paprika(?!pulver)/], ['spinach', /spinat|mangold/], ['carrot', /möhre|karotte/],
    ['cabbage', /kohl|sauerkraut/], ['zucchini', /zucchini/], ['tomato', /cherrytomate|tomate(?!n?mark)(?!.*(passiert|gehackt|dose))/], ['pea', /erbse/],
    ['corn', /mais/], ['mushroom', /champignon|pilz/], ['cucumber', /gurke/], ['leek', /lauch|frühlingszwiebel/], ['veg', /gemüse/]
  ];
  const SAUCES = [['tomato', /passiert|gehackte tomaten|tomaten, gehackt|tomatenmark|tomatensoße|pizzatomaten/], ['curry', /curry|kokos/],
    ['cream', /quark|skyr|joghurt|sahne|frischkäse|milch/], ['choc', /kakao|schoko/]];
  const SAUCE_COL = { tomato: ['#D8432B', '#E86A45'], curry: ['#EFA234', '#F6C060'], cream: ['#F6EFE3', '#FFF8EC'], choc: ['#6B3F2A', '#8A5638'], broth: ['#E7B45C', '#F2CB7C'] };
  const STARCH = { rice: 1, pasta: 1, couscous: 1, potato: 1, oats: 1, bread: 1 };
  const kindOf = name => { const n = String(name || '').toLowerCase(); for (const [k, re] of KINDS) if (re.test(n)) return k; return null; };

  // Hintergrund je Art
  const THEMES = {
    main: ['#FFD29A', '#FF8A5B'], breakfast: ['#FFE9A3', '#FFB84D'], snack: ['#FFC9D6', '#F483A6'],
    hunger: ['#D8CCFF', '#9C7CF4'], emergency: ['#B5EDE2', '#38B6A2'], soup: ['#FFE0A8', '#F09B4B']
  };
  function themeOf(r) {
    const n = String(r.name || '').toLowerCase();
    if (r.cat === 'snack' || r.cat === 'hunger' || r.cat === 'emergency') return r.cat;
    if (/frühstück|porridge|oats|bowl.*(beere|quark)|pancake|rührei|frittata|shakshuka/.test(n)) return 'breakfast';
    if (/suppe|eintopf|topf/.test(n)) return 'soup';
    return 'main';
  }
  const isBowl = r => /suppe|eintopf|topf|curry|chili|dal|bowl|porridge|oats|pudding|creme|quark|skyr|joghurt|gulasch|bolognese|hummus|aufstrich|dip/.test(String(r.name || '').toLowerCase());

  // ---------- Einzelteile ----------
  const D = {
    rice: (x, y, s, R) => { let h = `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(24 * s)}" ry="${f(15 * s)}" fill="#FBF8F1"/>`; for (let k = 0; k < 26; k++) { const a = R() * 6.283, d = Math.sqrt(R()); h += `<ellipse cx="${f(x + Math.cos(a) * d * 20 * s)}" cy="${f(y + Math.sin(a) * d * 12 * s)}" rx="${f(2.6 * s)}" ry="${f(1.2 * s)}" transform="rotate(${Math.round(R() * 180)} ${f(x + Math.cos(a) * d * 20 * s)} ${f(y + Math.sin(a) * d * 12 * s)})" fill="#E7DFCC"/>`; } return h; },
    couscous: (x, y, s, R) => { let h = `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(24 * s)}" ry="${f(15 * s)}" fill="#F2D896"/>`; for (let k = 0; k < 30; k++) { const a = R() * 6.283, d = Math.sqrt(R()); h += `<circle cx="${f(x + Math.cos(a) * d * 21 * s)}" cy="${f(y + Math.sin(a) * d * 13 * s)}" r="${f(1.3 * s)}" fill="#DDB55C"/>`; } return h; },
    oats: (x, y, s, R) => { let h = `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(24 * s)}" ry="${f(15 * s)}" fill="#EBD8AE"/>`; for (let k = 0; k < 16; k++) { const a = R() * 6.283, d = Math.sqrt(R()); h += `<ellipse cx="${f(x + Math.cos(a) * d * 19 * s)}" cy="${f(y + Math.sin(a) * d * 11 * s)}" rx="${f(3.4 * s)}" ry="${f(2.2 * s)}" fill="#D9BE86"/>`; } return h; },
    pasta: (x, y, s, R) => { let h = `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(25 * s)}" ry="${f(15 * s)}" fill="#F3D27A"/>`; for (let k = 0; k < 7; k++) { const yy = y - 10 * s + k * 3.3 * s, x0 = x - 20 * s + R() * 6 * s; h += `<path d="M${f(x0)} ${f(yy)} q${f(6 * s)} ${f(-5 * s)} ${f(12 * s)} 0 t${f(12 * s)} 0 t${f(12 * s)} 0" fill="none" stroke="${k % 2 ? '#E9B94A' : '#F6DA8C'}" stroke-width="${f(2.6 * s)}" stroke-linecap="round"/>`; } return h; },
    potato: (x, y, s, R) => { let h = ''; for (let k = 0; k < 6; k++) { const xx = x + (R() - 0.5) * 34 * s, yy = y + (R() - 0.5) * 18 * s; h += `<rect x="${f(xx - 6 * s)}" y="${f(yy - 5 * s)}" width="${f(12 * s)}" height="${f(10 * s)}" rx="${f(3.5 * s)}" fill="#F4C86A" stroke="#D9A23E" stroke-width="${f(0.8 * s)}" transform="rotate(${Math.round(R() * 60 - 30)} ${f(xx)} ${f(yy)})"/><circle cx="${f(xx - 2 * s)}" cy="${f(yy - 2 * s)}" r="${f(1.2 * s)}" fill="#FBE2A5"/>`; } return h; },
    bread: (x, y, s, R) => `<rect x="${f(x - 18 * s)}" y="${f(y - 12 * s)}" width="${f(36 * s)}" height="${f(24 * s)}" rx="${f(8 * s)}" fill="#B9773F"/><rect x="${f(x - 15 * s)}" y="${f(y - 9 * s)}" width="${f(30 * s)}" height="${f(18 * s)}" rx="${f(6 * s)}" fill="#E8C38E"/>`,
    chicken: (x, y, s, R) => `<rect x="${f(x - 8 * s)}" y="${f(y - 6 * s)}" width="${f(16 * s)}" height="${f(12 * s)}" rx="${f(4 * s)}" fill="#E8B57C" stroke="#C78A4E" stroke-width="${f(1 * s)}" transform="rotate(${Math.round(R() * 70 - 35)} ${f(x)} ${f(y)})"/><path d="M${f(x - 4 * s)} ${f(y - 1 * s)} l${f(7 * s)} ${f(-2 * s)}" stroke="#B9783E" stroke-width="${f(1.2 * s)}" stroke-linecap="round"/>`,
    mince: (x, y, s, R) => { let h = ''; for (let k = 0; k < 4; k++) h += `<circle cx="${f(x + (R() - 0.5) * 10 * s)}" cy="${f(y + (R() - 0.5) * 7 * s)}" r="${f((2.2 + R() * 1.6) * s)}" fill="${R() > 0.5 ? '#8A5433' : '#A96C45'}"/>`; return h; },
    fish: (x, y, s, R) => `<rect x="${f(x - 17 * s)}" y="${f(y - 8 * s)}" width="${f(34 * s)}" height="${f(16 * s)}" rx="${f(7 * s)}" fill="#FBF3EA" stroke="#E7B69C" stroke-width="${f(1.2 * s)}" transform="rotate(${Math.round(R() * 30 - 15)} ${f(x)} ${f(y)})"/><path d="M${f(x - 8 * s)} ${f(y - 5 * s)} q${f(3 * s)} ${f(5 * s)} 0 ${f(10 * s)} M${f(x)} ${f(y - 6 * s)} q${f(3 * s)} ${f(6 * s)} 0 ${f(12 * s)} M${f(x + 8 * s)} ${f(y - 5 * s)} q${f(3 * s)} ${f(5 * s)} 0 ${f(10 * s)}" fill="none" stroke="#F0CDBB" stroke-width="${f(1 * s)}"/>`,
    tuna: (x, y, s, R) => { let h = ''; for (let k = 0; k < 3; k++) h += `<ellipse cx="${f(x + (R() - 0.5) * 9 * s)}" cy="${f(y + (R() - 0.5) * 6 * s)}" rx="${f(4 * s)}" ry="${f(2.6 * s)}" fill="#E9B7A2" stroke="#D99A82" stroke-width="${f(0.6 * s)}"/>`; return h; },
    egg: (x, y, s) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(10 * s)}" ry="${f(8 * s)}" fill="#FFFFFF" stroke="#EDE6D9" stroke-width="${f(0.8 * s)}"/><circle cx="${f(x + 1 * s)}" cy="${f(y)}" r="${f(4.2 * s)}" fill="#F7B733"/><circle cx="${f(x)}" cy="${f(y - 1.4 * s)}" r="${f(1.2 * s)}" fill="#FDE3A0"/>`,
    lentil: (x, y, s, R) => { let h = ''; for (let k = 0; k < 6; k++) h += `<circle cx="${f(x + (R() - 0.5) * 12 * s)}" cy="${f(y + (R() - 0.5) * 8 * s)}" r="${f(1.6 * s)}" fill="#E0793C"/>`; return h; },
    bean: (x, y, s, R) => { let h = ''; for (let k = 0; k < 3; k++) { const xx = x + (R() - 0.5) * 10 * s, yy = y + (R() - 0.5) * 7 * s; h += `<ellipse cx="${f(xx)}" cy="${f(yy)}" rx="${f(3.6 * s)}" ry="${f(2.2 * s)}" fill="#7A2A24" transform="rotate(${Math.round(R() * 180)} ${f(xx)} ${f(yy)})"/>`; } return h; },
    chickpea: (x, y, s, R) => { let h = ''; for (let k = 0; k < 3; k++) h += `<circle cx="${f(x + (R() - 0.5) * 10 * s)}" cy="${f(y + (R() - 0.5) * 7 * s)}" r="${f(3 * s)}" fill="#E8C784" stroke="#CFA85E" stroke-width="${f(0.7 * s)}"/>`; return h; },
    feta: (x, y, s, R) => { let h = ''; for (let k = 0; k < 2; k++) { const xx = x + (R() - 0.5) * 10 * s, yy = y + (R() - 0.5) * 6 * s; h += `<rect x="${f(xx - 3.5 * s)}" y="${f(yy - 3.5 * s)}" width="${f(7 * s)}" height="${f(7 * s)}" rx="${f(1.5 * s)}" fill="#FFFDF6" stroke="#E9E1CF" stroke-width="${f(0.6 * s)}" transform="rotate(${Math.round(R() * 40)} ${f(xx)} ${f(yy)})"/>`; } return h; },
    broccoli: (x, y, s) => `<path d="M${f(x)} ${f(y + 8 * s)} l0 ${f(-7 * s)}" stroke="#86B652" stroke-width="${f(4 * s)}" stroke-linecap="round"/><circle cx="${f(x - 5 * s)}" cy="${f(y - 2 * s)}" r="${f(5 * s)}" fill="#3F8E3F"/><circle cx="${f(x + 5 * s)}" cy="${f(y - 2 * s)}" r="${f(5 * s)}" fill="#3F8E3F"/><circle cx="${f(x)}" cy="${f(y - 6 * s)}" r="${f(5.5 * s)}" fill="#4DA54A"/><circle cx="${f(x - 1.5 * s)}" cy="${f(y - 8 * s)}" r="${f(1.5 * s)}" fill="#6CC05F"/>`,
    cauli: (x, y, s) => `<circle cx="${f(x - 4 * s)}" cy="${f(y)}" r="${f(4.5 * s)}" fill="#F6EED6" stroke="#E2D4A8" stroke-width="${f(0.7 * s)}"/><circle cx="${f(x + 4 * s)}" cy="${f(y)}" r="${f(4.5 * s)}" fill="#F6EED6" stroke="#E2D4A8" stroke-width="${f(0.7 * s)}"/><circle cx="${f(x)}" cy="${f(y - 4 * s)}" r="${f(5 * s)}" fill="#FBF5E3" stroke="#E2D4A8" stroke-width="${f(0.7 * s)}"/>`,
    pepper: (x, y, s, R) => `<path d="M${f(x - 8 * s)} ${f(y)} q${f(8 * s)} ${f(-8 * s)} ${f(16 * s)} 0" fill="none" stroke="${['#E53935', '#F9C80E', '#FB8C00'][Math.floor(R() * 3)]}" stroke-width="${f(3.6 * s)}" stroke-linecap="round" transform="rotate(${Math.round(R() * 360)} ${f(x)} ${f(y)})"/>`,
    spinach: (x, y, s, R) => `<path d="M${f(x)} ${f(y - 7 * s)} c${f(6 * s)} ${f(2 * s)} ${f(6 * s)} ${f(10 * s)} 0 ${f(14 * s)} c${f(-6 * s)} ${f(-4 * s)} ${f(-6 * s)} ${f(-12 * s)} 0 ${f(-14 * s)}z" fill="#2E7D32" transform="rotate(${Math.round(R() * 360)} ${f(x)} ${f(y)})"/><path d="M${f(x)} ${f(y - 6 * s)} l0 ${f(12 * s)}" stroke="#4E9A52" stroke-width="${f(0.8 * s)}" transform="rotate(${Math.round(R() * 360)} ${f(x)} ${f(y)})"/>`,
    carrot: (x, y, s) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(5 * s)}" fill="#F08A24"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(2.6 * s)}" fill="#F7AE57"/>`,
    cabbage: (x, y, s, R) => `<path d="M${f(x - 10 * s)} ${f(y)} q${f(5 * s)} ${f(-6 * s)} ${f(10 * s)} 0 t${f(10 * s)} 0" fill="none" stroke="${R() > 0.5 ? '#CFE3A4' : '#B8D58A'}" stroke-width="${f(3.4 * s)}" stroke-linecap="round" transform="rotate(${Math.round(R() * 360)} ${f(x)} ${f(y)})"/>`,
    zucchini: (x, y, s) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(5.5 * s)}" fill="#4F8F33"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(4.2 * s)}" fill="#E3EEB8"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(1.4 * s)}" fill="#C9DE8E"/>`,
    tomato: (x, y, s) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(5.5 * s)}" fill="#E53935"/><circle cx="${f(x - 2 * s)}" cy="${f(y - 2 * s)}" r="${f(1.4 * s)}" fill="#FF8A80"/><path d="M${f(x - 2 * s)} ${f(y - 5 * s)} l${f(2 * s)} ${f(1.4 * s)} l${f(2 * s)} ${f(-1.4 * s)}" stroke="#2E7D32" stroke-width="${f(1 * s)}" fill="none"/>`,
    pea: (x, y, s, R) => { let h = ''; for (let k = 0; k < 4; k++) h += `<circle cx="${f(x + (R() - 0.5) * 10 * s)}" cy="${f(y + (R() - 0.5) * 7 * s)}" r="${f(2.4 * s)}" fill="#7CB342"/>`; return h; },
    corn: (x, y, s, R) => { let h = ''; for (let k = 0; k < 5; k++) h += `<circle cx="${f(x + (R() - 0.5) * 10 * s)}" cy="${f(y + (R() - 0.5) * 7 * s)}" r="${f(2 * s)}" fill="#F9D23C"/>`; return h; },
    mushroom: (x, y, s) => `<path d="M${f(x - 7 * s)} ${f(y)} q${f(7 * s)} ${f(-10 * s)} ${f(14 * s)} 0z" fill="#C49A6C"/><rect x="${f(x - 2.4 * s)}" y="${f(y)}" width="${f(4.8 * s)}" height="${f(6 * s)}" rx="${f(1.5 * s)}" fill="#EEDFC9"/>`,
    cucumber: (x, y, s) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(5.5 * s)}" fill="#7CB342"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(4.3 * s)}" fill="#E7F3C9"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(1.6 * s)}" fill="#CDE59A"/>`,
    leek: (x, y, s) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(4.5 * s)}" fill="none" stroke="#A9CC83" stroke-width="${f(2 * s)}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(1.8 * s)}" fill="none" stroke="#D9EBC0" stroke-width="${f(1.2 * s)}"/>`,
    berry: (x, y, s, R) => { let h = ''; for (let k = 0; k < 3; k++) h += `<circle cx="${f(x + (R() - 0.5) * 9 * s)}" cy="${f(y + (R() - 0.5) * 6 * s)}" r="${f(3 * s)}" fill="${['#4A3A8C', '#C2185B', '#6A4CB3'][Math.floor(R() * 3)]}"/>`; return h; },
    apple: (x, y, s, R) => `<path d="M${f(x - 8 * s)} ${f(y)} a${f(8 * s)} ${f(8 * s)} 0 0 1 ${f(16 * s)} 0z" fill="#F7E7B9" stroke="#D84A3A" stroke-width="${f(1.6 * s)}" transform="rotate(${Math.round(R() * 360)} ${f(x)} ${f(y)})"/>`,
    banana: (x, y, s) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(5 * s)}" fill="#FBEFB8" stroke="#EAD27A" stroke-width="${f(0.8 * s)}"/>`,
    veg: (x, y, s, R) => D[['carrot', 'broccoli', 'pea', 'pepper'][Math.floor(R() * 4)]](x, y, s, R)
  };

  // ---------- Zusammenbauen ----------
  function analyse(r) {
    const by = {}; let sauce = null, sauceG = 0, total = 0;
    for (const i of r.ingredients || []) {
      const g = KW.ingGrams(i) || 0; total += g;
      const n = String(i.name || '').toLowerCase();
      for (const [k, re] of SAUCES) if (re.test(n) && g > sauceG && !(k === 'cream' && /frischkäse, körnig|körniger/.test(n) && false)) { sauce = k; sauceG = g; break; }
      if (KW.isFixedBasic && KW.isFixedBasic(i)) continue;
      const k = kindOf(n); if (!k) continue;
      by[k] = (by[k] || 0) + g;
    }
    const nm = String(r.name || '').toLowerCase();
    if (/curry|dal\b/.test(nm)) sauce = 'curry';
    else if (/chili|bolognese|shakshuka|tomate/.test(nm) && sauce !== 'tomato' && Object.keys(by).length) sauce = sauce === 'cream' ? sauce : 'tomato';
    if (!sauce && /suppe|eintopf|topf/.test(nm)) sauce = 'broth';
    const starch = Object.keys(by).filter(k => STARCH[k]).sort((a, b) => by[b] - by[a])[0] || null;
    const rest = Object.keys(by).filter(k => !STARCH[k]).sort((a, b) => by[b] - by[a]).slice(0, 5);
    return { by, sauce, starch, rest, total };
  }

  function art(r, opt = {}) {
    const R = rng(String(r.name || 'x') + (opt.seed || ''));
    const th = THEMES[themeOf(r)], bowl = isBowl(r), A = analyse(r);
    const W = 300, H = 200, uid = 'g' + Math.floor(R() * 1e9).toString(36);
    let s = `<svg class="art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs><linearGradient id="${uid}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${th[0]}"/><stop offset="1" stop-color="${th[1]}"/></linearGradient>
      <radialGradient id="${uid}p" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#EFEAE2"/></radialGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#${uid}b)"/>`;
    // Deko: weiche Kreise und ein paar Kräuterblätter am Rand
    for (let k = 0; k < 6; k++) s += `<circle cx="${f(R() * W)}" cy="${f(R() * H)}" r="${f(18 + R() * 46)}" fill="#FFFFFF" opacity="${f(0.06 + R() * 0.08)}"/>`;
    s += `<path d="M18 176 c10 -14 26 -14 34 -2 c-10 12 -24 12 -34 2z" fill="#FFFFFF" opacity=".22"/><path d="M266 30 c10 -12 24 -10 28 2 c-10 10 -22 10 -28 -2z" fill="#FFFFFF" opacity=".22"/>`;
    const cx = 150, cy = bowl ? 100 : 104;
    let area;
    if (bowl) {
      // Schüssel: Schatten, Körper, Rand, Füllung
      s += `<ellipse cx="${cx}" cy="176" rx="92" ry="12" fill="#000" opacity=".12"/>
        <path d="M46 94 Q52 170 150 172 Q248 170 254 94 Z" fill="#FFFFFF"/><path d="M46 94 Q52 170 150 172 Q248 170 254 94" fill="none" stroke="#E6DED2" stroke-width="2"/>
        <path d="M70 140 Q110 160 150 160" fill="none" stroke="${th[1]}" stroke-width="5" opacity=".35" stroke-linecap="round"/>
        <ellipse cx="${cx}" cy="94" rx="104" ry="32" fill="#FFFFFF" stroke="#E6DED2" stroke-width="2"/>`;
      const sc = SAUCE_COL[A.sauce || (A.starch === 'oats' ? 'cream' : 'broth')];
      s += `<ellipse cx="${cx}" cy="96" rx="94" ry="26" fill="${sc[0]}"/><ellipse cx="${cx - 18}" cy="90" rx="52" ry="12" fill="${sc[1]}" opacity=".55"/>`;
      area = { x: cx, y: 96, rx: 84, ry: 20 };
    } else {
      s += `<ellipse cx="${cx}" cy="${cy + 10}" rx="112" ry="70" fill="#000" opacity=".12"/>
        <ellipse cx="${cx}" cy="${cy}" rx="112" ry="72" fill="url(#${uid}p)"/><ellipse cx="${cx}" cy="${cy}" rx="90" ry="56" fill="#FBF9F5" stroke="#ECE5DA" stroke-width="2"/>`;
      if (A.sauce) { const sc = SAUCE_COL[A.sauce]; s += `<ellipse cx="${cx + 18}" cy="${cy + 4}" rx="58" ry="36" fill="${sc[0]}" opacity=".95"/><ellipse cx="${cx + 8}" cy="${cy - 4}" rx="30" ry="14" fill="${sc[1]}" opacity=".5"/>`; }
      area = { x: cx, y: cy, rx: 76, ry: 46 };
    }
    // Beilage: auf dem Teller links, in der Schüssel als Hügel hinten
    const pts = [];
    if (A.starch) {
      const sx = bowl ? cx - 40 : cx - 42, sy = bowl ? 92 : cy - 2, sz = bowl ? 1.1 : 1.45;
      s += D[A.starch](sx, sy, sz, R);
      pts.push([sx, sy, bowl ? 26 : 34]);
    }
    // Eiweiß und Gemüse verteilen (gleichmäßig, ohne Überlappung)
    const total = A.rest.reduce((n, k) => n + A.by[k], 0) || 1;
    const items = [];
    for (const k of A.rest) { const n = Math.max(3, Math.min(bowl ? 8 : 9, Math.round(A.by[k] / total * (bowl ? 22 : 22)))); for (let j = 0; j < n; j++) items.push(k); }
    for (let k = items.length - 1; k > 0; k--) { const j = Math.floor(R() * (k + 1)); [items[k], items[j]] = [items[j], items[k]]; }
    const big = { fish: 1, bread: 1, egg: 1 };
    for (const k of items) {
      let best = null;
      for (let t = 0; t < 40; t++) {
        const a = R() * 6.283, d = Math.sqrt(R());
        const x = area.x + Math.cos(a) * d * area.rx, y = area.y + Math.sin(a) * d * area.ry;
        const md = pts.reduce((m, p) => Math.min(m, Math.hypot((x - p[0]) * (bowl ? 1 : 1), (y - p[1]) * 1.4) - p[2]), 99);
        if (!best || md > best[2]) best = [x, y, md];
        if (md > 9) break;
      }
      const sz = bowl ? 1.05 : 1.2;
      s += D[k](best[0], best[1], sz, R);
      pts.push([best[0], best[1], big[k] ? 16 : 7]);
    }
    // Kräuter obendrauf (außer Süßes)
    if (!/kakao|schoko|pudding|beere|apfel|porridge|oats/.test(String(r.name || '').toLowerCase())) {
      for (let k = 0; k < 7; k++) { const a = R() * 6.283, d = Math.sqrt(R()); s += `<circle cx="${f(area.x + Math.cos(a) * d * area.rx * 0.9)}" cy="${f(area.y + Math.sin(a) * d * area.ry * 0.9)}" r="1.3" fill="#3C8D2F"/>`; }
    }
    if (bowl && !A.rest.length && !A.starch) s += D.berry(cx + 10, 96, 1.2, R) + D.berry(cx - 20, 98, 1.2, R);
    return s + '</svg>';
  }
  art.analyse = analyse;
  art.kindOf = kindOf;
  return art;
});
