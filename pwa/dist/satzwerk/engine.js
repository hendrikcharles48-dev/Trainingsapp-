/* Trainings-Engine: Fragebogen, Planerstellung, Satz-für-Satz-Empfehlungen, Statistik. */
(function () {
  const DB = window.EXDB;
  const EX = DB.byId;

  /* ================= Fragebogen ================= */
  const Q = [
    { id: 'name', title: 'Wie heißt du?', hint: 'Nur für die Begrüßung.', type: 'text', placeholder: 'Vorname', optional: true },
    { id: 'sex', title: 'Geschlecht', hint: 'Hilft bei der ersten Gewichtsschätzung.', type: 'single', options: [['m', 'Männlich'], ['w', 'Weiblich'], ['d', 'Divers / keine Angabe']] },
    { id: 'age', title: 'Wie alt bist du?', type: 'number', unit: 'Jahre', min: 12, max: 99, placeholder: '30' },
    { id: 'bw', title: 'Dein Körpergewicht', hint: 'Wichtig: Bei Klimmzügen, Dips & Co. rechnet der Algorithmus mit deinem Gewicht.', type: 'number', unit: 'kg', min: 30, max: 250, step: 0.1, placeholder: '80' },
    { id: 'exp', title: 'Wie lange trainierst du schon regelmäßig?', type: 'single', options: [['new', 'Weniger als 6 Monate'], ['some', '6 Monate bis 2 Jahre'], ['exp', '2 bis 5 Jahre'], ['vet', 'Mehr als 5 Jahre']] },
    { id: 'goal', title: 'Was ist dein Hauptziel?', type: 'single', options: [['muscle', 'Muskelaufbau', 'Mehr Muskelmasse, sichtbare Form'], ['recomp', 'Fett weg & Muskeln aufbauen', 'Muskeln aufbauen oder halten, während das Körperfett sinkt'], ['strength', 'Maximalkraft', 'Schwerere Gewichte, weniger Wiederholungen'], ['skills', 'Calisthenics-Skills', 'Muscle-up, Front Lever, Handstand …'], ['fit', 'Fitness & Fettabbau', 'Kraft plus Kondition'], ['health', 'Gesund & beweglich', 'Solide Basis, schonend']] },
    { id: 'skills', title: 'Welche Skills willst du lernen?', hint: 'Mehrfachauswahl. Jede Einheit bekommt dann einen Skill-Block.', type: 'multi', options: [['pullup', 'Mehr / erste Klimmzüge'], ['mu', 'Muscle-up'], ['fl', 'Front Lever'], ['hs', 'Handstand'], ['lsit', 'L-Sit'], ['pistol', 'Pistol Squat'], ['planche', 'Planche'], ['bl', 'Back Lever / Schulterbeweglichkeit']] },
    { id: 'location', title: 'Wo trainierst du?', type: 'single', options: [['home', 'Nur zu Hause'], ['gym', 'Nur im Studio'], ['both', 'Beides', 'Der Plan bekommt für jede Einheit eine Zuhause- und eine Studio-Version']] },
    { id: 'homeEq', title: 'Was hast du zu Hause?', hint: 'Mehrfachauswahl. Körpergewicht geht immer.', type: 'multi', when: a => a.location !== 'gym', options: [['bar', 'Klimmzugstange'], ['rings', 'Turnringe'], ['db', 'Kurzhantel(n)'], ['cable', 'Seilzug von oben'], ['bench', 'Bank (oder stabiler Stuhl)'], ['band', 'Widerstandsbänder'], ['dipbar', 'Dip-Barren / Parallettes']] },
    { id: 'dbSetup', title: 'Deine Kurzhanteln', hint: 'Damit dir nur Gewichte empfohlen werden, die du wirklich hast.', type: 'db', when: a => a.location !== 'gym' && (a.homeEq || []).includes('db') },
    { id: 'cableSetup', title: 'Dein Seilzug', hint: 'Welche Gewichte kannst du einstellen?', type: 'cable', when: a => a.location !== 'gym' && (a.homeEq || []).includes('cable') },
    { id: 'addw', title: 'Kannst du bei Klimmzügen oder Dips Zusatzgewicht nutzen?', hint: 'z. B. Dip-Gürtel, Gewichtsweste oder Kurzhantel zwischen den Füßen.', type: 'single', options: [['yes', 'Ja'], ['no', 'Nein']] },
    { id: 'days', title: 'Wie viele Tage pro Woche willst du trainieren?', type: 'single', options: [['2', '2 Tage'], ['3', '3 Tage'], ['4', '4 Tage'], ['5', '5 Tage'], ['6', '6 Tage']] },
    { id: 'duration', title: 'Wie lange darf eine Einheit dauern?', type: 'single', options: [['30', '30 Minuten'], ['45', '45 Minuten'], ['60', '60 Minuten'], ['75', '75 Minuten'], ['90', '90 Minuten']] },
    { id: 'split', title: 'Welche Aufteilung?', hint: '„Automatisch“ wählt nach Trainingstagen.', type: 'single', options: [['auto', 'Automatisch (empfohlen)'], ['fb', 'Ganzkörper'], ['ul', 'Oberkörper / Unterkörper'], ['ppl', 'Push / Pull / Beine']] },
    { id: 'pullups', title: 'Wie viele saubere Klimmzüge schaffst du am Stück?', type: 'single', options: [['0', 'Keinen'], ['2', '1–3'], ['5', '4–7'], ['10', '8–12'], ['16', '13–20'], ['23', 'Mehr als 20']] },
    { id: 'pushups', title: 'Wie viele Liegestütze schaffst du am Stück?', type: 'single', options: [['2', '0–4'], ['10', '5–14'], ['22', '15–29'], ['38', '30–49'], ['55', '50 oder mehr']] },
    { id: 'dips', title: 'Wie viele Dips schaffst du?', type: 'single', options: [['-1', 'Weiß ich nicht'], ['0', 'Keinen'], ['3', '1–5'], ['9', '6–12'], ['16', '13–20'], ['25', 'Mehr als 20']] },
    { id: 'legs', title: 'Pistol Squat (einbeinige Kniebeuge)?', type: 'single', options: [['0', 'Geht noch nicht'], ['1', 'Mit Hilfe / zur Box'], ['2', 'Ja, 1–5 pro Bein'], ['3', 'Ja, 6 oder mehr']] },
    { id: 'core', title: 'Was schaffst du hängend an der Stange?', type: 'single', options: [['1', 'Knie zur Brust ziehen'], ['3', 'Gestreckte Beine bis Hüfthöhe'], ['4', 'Toes to Bar'], ['5', 'Scheibenwischer'], ['0', 'Weiß ich nicht']] },
    { id: 'priority', title: 'Welche Muskeln willst du besonders betonen?', hint: 'Bis zu 3. Diese bekommen extra Sätze.', type: 'multi', max: 3, options: Object.keys(DB.GROUPS).map(g => [g, g]) },
    { id: 'injuries', title: 'Hast du Beschwerden?', hint: 'Übungen, die diese Stellen stark belasten, werden gemieden.', type: 'multi', options: [['shoulder', 'Schulter'], ['elbow', 'Ellbogen'], ['wrist', 'Handgelenk'], ['lowback', 'Unterer Rücken'], ['knee', 'Knie']] },
    { id: 'intensity', title: 'Wie hart willst du trainieren?', hint: 'Bestimmt, wie viele Wiederholungen du im Tank lässt (Reserve).', type: 'single', options: [['mod', 'Moderat', '2–3 Wdh. Reserve'], ['hard', 'Hart', '1–2 Wdh. Reserve'], ['very', 'Sehr hart', 'Isolationsübungen bis ans Versagen']] },
    { id: 'sleep', title: 'Wie viel schläfst du normalerweise?', type: 'single', options: [['5', 'Unter 6 Stunden'], ['6', '6–7 Stunden'], ['7', '7–8 Stunden'], ['8', 'Mehr als 8 Stunden']] },
    { id: 'stress', title: 'Wie ist dein Stresslevel im Alltag?', type: 'single', options: [['low', 'Niedrig'], ['mid', 'Mittel'], ['high', 'Hoch']] },
    { id: 'finisher', title: 'Konditions-Finisher am Ende?', hint: 'Kurze Intervalle (ca. 5 Minuten) zum Schluss.', type: 'single', options: [['no', 'Nein'], ['yes', 'Ja']] }
  ];

  const EXP_LVL = { new: 1, some: 2, exp: 3, vet: 4 };
  const EXP_F = { new: 0.55, some: 0.78, exp: 1, vet: 1.12 };

  /* ================= Geräte & Gewichte ================= */
  const GYM_EQ = ['bw', 'bar', 'db', 'db2', 'cable', 'gcable', 'bench', 'dipbar', 'bb', 'mach'];

  function locEquip(profile, loc) {
    if (loc === 'gym') return new Set(GYM_EQ);
    const a = profile.answers || {};
    const s = new Set(['bw', ...(a.homeEq || [])]);
    if (s.has('db') && a.dbSetup && a.dbSetup.count >= 2) s.add('db2');
    return s;
  }
  function available(ex, eqSet) { return ex.eq.every(e => eqSet.has(e)); }

  const KG_MAX = 800;
  function rangeList(min, max, step) {
    const out = []; max = Math.min(max, KG_MAX); if (!(step > 0) || !(max >= min)) return out; step = Math.max(step, 0.25); // 4.64: nie endlos zählen – eine riesige Zahl im Fragebogen fror die App ein
    for (let v = min; v <= max + 1e-6; v += step) out.push(Math.round(v * 100) / 100);
    return out;
  }
  function dbList(profile) {
    const d = (profile.answers || {}).dbSetup;
    if (!d) return [];
    if (d.type === 'adj') return rangeList(+d.min || 2, +d.max || 20, +d.step || 2.5);
    return (Array.isArray(d.list) ? d.list : []).map(Number).filter(x => x > 0 && x <= KG_MAX).sort((a, b) => a - b);
  }
  function gymDb(set) { const s = +(set || {}).dbStep; return s > 0 ? rangeList(s, 60, s) : [...rangeList(1, 10, 1), ...rangeList(12, 60, 2)]; } // 4.64: Kurzhantel-Schritt wählbar
  /* 4.64 (Nutzerwunsch 01.01.: „25 steht drin, solche Scheiben haben wir aber nicht“): vorhandene Scheiben (settings.plates). Die Langhantel bekommt nur Gewichte, die sich damit laden lassen. */
  const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
  function platesOf(profile) { const l = ((profile || {}).settings || {}).plates, a = Array.isArray(l) ? PLATES.filter(x => l.includes(x)) : []; return a.length ? a : PLATES; }
  // wenigste Scheiben für `per` kg je Seite; rest = was mit den vorhandenen Scheiben nicht geht (Tabelle je Scheibensatz nur einmal gerechnet, Schritte von 0,25 kg)
  const PT = {};
  function plateTab(P) {
    const key = P.join(); if (PT[key]) return PT[key]; const n = KG_MAX * 2, best = new Array(n + 1).fill(Infinity), by = new Array(n + 1).fill(0); best[0] = 0;
    for (let i = 1; i <= n; i++) for (const p of P) { const k = Math.round(p * 4); if (k <= i && best[i - k] + 1 < best[i]) { best[i] = best[i - k] + 1; by[i] = p; } }
    return PT[key] = { best, by };
  }
  function platesFor(per, list) {
    const T = plateTab((list || PLATES).slice().sort((a, b) => b - a)); per = Math.max(0, Math.min(KG_MAX / 2, +per || 0)); let k = Math.floor(per * 4 + 1e-6);
    while (k > 0 && !isFinite(T.best[k])) k--; const sum = k / 4, use = []; while (k > 0) { use.push(T.by[k]); k -= Math.round(T.by[k] * 4); }
    return { use: use.sort((a, b) => b - a), sum, rest: Math.round((per - sum) * 100) / 100 };
  }

  /* Mögliche Lasten für eine Übung am Ort. null = beliebig (freie Eingabe, Schritt 0.5). */
  // 4.56.1: volle Kalendertage seit einem Datum (vorher zählte die Uhrzeit mit: am Nachmittag von Tag 21 galt schon „über 21 Tage“, das Startfenster rechnet in ganzen Tagen)
  const daysAgo = d => Math.round((new Date(todayISO() + 'T12:00:00') - new Date(String(d).slice(0, 10) + 'T12:00:00')) / 864e5);
  function loadOptions(ex, loc, profile) {
    const set = profile.settings || {};
    // Von dir festgelegte Gewichte für genau diese Übung (pro Ort)
    const own = (profile.exW || {})[ex.id + '@' + loc];
    if (own && own.length && (ex.kind === 'load' || ex.kind === 'bw')) { const l = own.slice().sort((a, b) => a - b); return ex.kind === 'bw' ? [0, ...l.filter(x => x > 0)] : l; }
    if (ex.kind === 'bw') {
      if (!ex.addw || !canAdd(profile, loc)) return [0];
      const extra = loc === 'gym' ? [...rangeList(1.25, 10, 1.25), ...rangeList(12.5, 60, 2.5)] : dbList(profile);
      return [0, ...extra];
    }
    if (ex.kind !== 'load') return null;
    if (loc === 'gym') {
      if (ex.eq.includes('bb')) {
        const base = ex.id === 'ez-curl' ? 10 : 20;
        const l = rangeList(base, 320, set.bbStep || 2.5); if (!Array.isArray(set.plates)) return l;
        const P = platesOf(profile), ok = l.filter(v => platesFor((v - base) / 2, P).rest < 0.01); return ok.length > 1 ? ok : l;
      }
      if (ex.eq.includes('gcable') && set.cableStep > 0) return rangeList(set.cableStep, 250, set.cableStep); // 4.64: Kabelturm eigener Schritt (ohne Angabe wie Maschinen)
      if (ex.eq.includes('mach') || ex.eq.includes('gcable')) return rangeList(set.stackStep || 2.5, 250, set.stackStep || 2.5);
      if (ex.eq.includes('cable')) return rangeList(2.5, 120, 2.5);
      return gymDb(set);
    }
    if (ex.eq.includes('cable')) {
      const c = (profile.answers || {}).cableSetup || {};
      return rangeList(+c.min || +c.step || 2.5, +c.max || 60, +c.step || 2.5);
    }
    if (ex.eq.includes('db') || ex.eq.includes('db2')) {
      const l = dbList(profile);
      return l.length ? l : null;
    }
    return null;
  }
  function canAdd(profile, loc) {
    if (loc === 'gym') return true;
    const a = profile.answers || {};
    return a.addw === 'yes' || (a.homeEq || []).includes('db');
  }

  /* ================= Fähigkeiten aus dem Fragebogen ================= */
  function abilities(a) {
    const P = +(a.pullups ?? 5), PU = +(a.pushups ?? 10);
    let D = +(a.dips ?? -1); if (D < 0) D = Math.max(0, Math.round((PU - 8) / 2));
    const legs = +(a.legs ?? 0), core = +(a.core ?? 0) || (P >= 5 ? 3 : 1);
    const pick = (v, table) => { let r = table[0][1]; for (const [t, rank] of table) if (v >= t) r = rank; return r; };
    return {
      pull: pick(P, [[0, 2], [1, 2.5], [4, 4.2], [8, 4.5], [13, 5.5], [21, 6]]),
      row: pick(P, [[0, 1], [1, 3], [8, 4], [13, 5]]),
      push: pick(PU, [[0, 1], [5, 2], [15, 3.3], [30, 5], [50, 6]]),
      dip: pick(D, [[0, 1.5], [1, 2], [6, 3], [13, 5], [21, 6.5]]),
      hs: pick(PU, [[0, 2], [15, 3.5], [30, 5], [50, 6]]),
      squat: [2.5, 3.5, 5, 5.2][legs] || 2.5,
      hinge: 1, glute: a.exp === 'new' ? 1 : 3,
      ham: a.exp === 'new' ? 1 : (a.exp === 'vet' ? 4 : 2),
      hang: core, plank: 1, hollow: 2,
      lsit: core >= 4 ? 2 : 1,
      fl: P >= 18 ? 3 : P >= 12 ? 2 : 1,
      mu: P >= 16 && D >= 10 ? 4 : P >= 10 ? 3 : 1,
      hsskill: PU >= 40 ? 3 : 1,
      planche: PU >= 50 ? 3 : 1,
      tests: { P, PU, D, legs }
    };
  }

  /* Kraft-Kapazität (e1RM in kg) für Körpergewichtsketten aus dem Fragebogen */
  function testCapacity(ex, profile) {
    const a = profile.answers || {}; const bw = bodyweight(profile); const t = abilities(a).tests;
    if (ex.grp === 'pull' && ex.pat === 'vpull') return bw * (1 + t.P / 30) * (t.P === 0 ? 0.85 : 1);
    if (ex.grp === 'push' && ex.pat === 'hpush') return bw * 0.64 * (1 + t.PU / 30);
    if (ex.grp === 'dip') return bw * 0.95 * (1 + t.D / 30) * (t.D === 0 ? 0.85 : 1);
    if (ex.grp === 'row') return bw * 0.6 * (1 + (6 + t.P) / 30);
    if (ex.grp === 'hs') return bw * 0.5 * (1 + (t.PU * 0.4) / 30);
    if (ex.grp === 'squat') return bw * 0.8 * (1 + [0, 1, 3, 7][t.legs] / 30) * (t.legs === 0 ? 0.85 : 1);
    return null;
  }

  function bodyweight(profile) {
    const log = profile.bwLog || [];
    if (log.length) return log[log.length - 1].kg;
    return +((profile.answers || {}).bw) || 75;
  }

  /* ================= Planerstellung ================= */
  const S = (p, r, extra) => Object.assign({ p, r }, extra || {});
  const TEMPLATES = {
    FA: { name: 'Ganzkörper A', focus: 'full', slots: [S(['vpull'], 'main'), S(['hpush', 'dip'], 'main'), S(['squat', 'lunge'], 'main'), S(['hpull'], 'sec'), S(['side'], 'iso'), S(['triceps'], 'iso'), S(['core'], 'core')] },
    FB: { name: 'Ganzkörper B', focus: 'full', slots: [S(['hinge'], 'main'), S(['vpush'], 'main'), S(['hpull'], 'main'), S(['lunge', 'squat'], 'sec'), S(['latiso', 'vpull'], 'sec'), S(['biceps'], 'iso'), S(['core'], 'core')] },
    FC: { name: 'Ganzkörper C', focus: 'full', slots: [S(['squat', 'lunge'], 'main'), S(['vpull'], 'main'), S(['dip', 'hpush'], 'sec'), S(['hinge', 'glute'], 'sec'), S(['rear'], 'iso'), S(['biceps'], 'iso'), S(['calf'], 'iso'), S(['core'], 'core')] },
    UA: { name: 'Oberkörper A', focus: 'upper', slots: [S(['vpull'], 'main'), S(['hpush'], 'main'), S(['hpull'], 'sec'), S(['vpush'], 'sec'), S(['side'], 'iso'), S(['biceps'], 'iso'), S(['triceps'], 'iso')] },
    UB: { name: 'Oberkörper B', focus: 'upper', slots: [S(['hpull'], 'main'), S(['vpush'], 'main'), S(['vpull'], 'sec'), S(['dip', 'hpush'], 'sec'), S(['rear'], 'iso'), S(['triceps'], 'iso'), S(['biceps'], 'iso')] },
    LA: { name: 'Unterkörper A', focus: 'lower', slots: [S(['squat', 'lunge'], 'main'), S(['hinge'], 'sec'), S(['lunge', 'squat'], 'sec'), S(['hamcurl'], 'iso'), S(['calf'], 'iso'), S(['core'], 'core')] },
    LB: { name: 'Unterkörper B', focus: 'lower', slots: [S(['hinge'], 'main'), S(['lunge', 'squat'], 'sec'), S(['glute'], 'sec'), S(['quadiso', 'hamcurl'], 'iso'), S(['calf'], 'iso'), S(['core'], 'core')] },
    PU: { name: 'Push', focus: 'upper', slots: [S(['hpush'], 'main'), S(['vpush'], 'main'), S(['dip', 'hpush'], 'sec'), S(['fly'], 'iso'), S(['side'], 'iso'), S(['triceps'], 'iso')] },
    PL: { name: 'Pull', focus: 'upper', slots: [S(['vpull'], 'main'), S(['hpull'], 'main'), S(['latiso', 'vpull'], 'sec'), S(['rear'], 'iso'), S(['biceps'], 'iso'), S(['biceps'], 'iso'), S(['core'], 'core')] },
    LG: { name: 'Beine', focus: 'lower', slots: [S(['squat', 'lunge'], 'main'), S(['hinge'], 'main'), S(['lunge', 'squat'], 'sec'), S(['hamcurl'], 'iso'), S(['calf'], 'iso'), S(['core'], 'core')] }
  };
  const SPLITS = {
    fb: { 2: ['FA', 'FB'], 3: ['FA', 'FB', 'FC'], 4: ['FA', 'FB', 'FC', 'FA'], 5: ['FA', 'FB', 'FC', 'FA', 'FB'], 6: ['FA', 'FB', 'FC', 'FA', 'FB', 'FC'] },
    ul: { 2: ['UA', 'LA'], 3: ['UA', 'LA', 'UB'], 4: ['UA', 'LA', 'UB', 'LB'], 5: ['UA', 'LA', 'UB', 'LB', 'FA'], 6: ['UA', 'LA', 'UB', 'LB', 'UA', 'LA'] },
    ppl: { 2: ['FA', 'FB'], 3: ['PU', 'PL', 'LG'], 4: ['PU', 'PL', 'LG', 'FA'], 5: ['UA', 'LA', 'PU', 'PL', 'LG'], 6: ['PU', 'PL', 'LG', 'PU', 'PL', 'LG'] }
  };
  const MAX_EX = 7, MIN_EX = 5, PLAN_VERSION = 3;
  const SPLIT_NAMES = { fb: 'Ganzkörper', ul: 'Oberkörper / Unterkörper', ppl: 'Push / Pull / Beine' };
  const PRIO_SLOTS = {
    Rücken: { p: ['hpull', 'latiso'], focus: ['upper', 'full'] }, Brust: { p: ['fly', 'hpush'], focus: ['upper', 'full'] },
    Schultern: { p: ['side'], focus: ['upper', 'full'] }, Arme: { p: ['biceps', 'triceps'], focus: ['upper', 'full'] },
    Beine: { p: ['hamcurl', 'quadiso', 'lunge'], focus: ['lower', 'full'] }, Po: { p: ['glute'], focus: ['lower', 'full'] },
    Bauch: { p: ['core'], focus: ['lower', 'full', 'upper'] }
  };
  const SKILL_GRP = { mu: 'mu', fl: 'fl', hs: 'hsskill', lsit: 'lsit', planche: 'planche', bl: 'bl' };

  // „Fett weg & Muskeln aufbauen“ trainiert wie Muskelaufbau, mit weniger Zusatzvolumen (Erholung im Defizit knapper)
  const baseGoal = g => !g || g === 'recomp' ? 'muscle' : g;
  function isCut(profile, plan) { return ((profile && profile.answers) || {}).goal === 'recomp' || (plan && plan.goal === 'recomp'); }
  // Standard-Pause je Rolle (Sekunden): Grundübung 2,5 min, Ergänzung 2 min, Isolation 1,5 min
  const REST_MAX = 210; // 3.67 (Nutzerwunsch 17.12.): Pause höchstens 3:30 – längere Pausen ziehen das Training zu sehr, lieber mehr Volumen
  // 4.11 (Nutzerwunsch 20.12.): Priorität je Muskel in den Einstellungen (settings.prioM = Liste von Muskel-Schlüsseln) – fehlt sie, gelten die Gruppen aus dem Fragebogen
  function prioMuscles(profile) { const se = (profile && profile.settings) || {}; if (Array.isArray(se.prioM)) return new Set(se.prioM.filter(m => DB.MUSCLES[m])); const out = new Set(); for (const g of ((profile && profile.answers) || {}).priority || []) for (const m of (DB.GROUPS[g] || [])) out.add(m); return out; }
  function prioGroups(profile) { const se = (profile && profile.settings) || {}; if (!Array.isArray(se.prioM)) return ((profile && profile.answers) || {}).priority || []; const p = prioMuscles(profile); return Object.keys(DB.GROUPS).filter(g => DB.GROUPS[g].some(m => p.has(m))); } // 4.51
  // 4.7 (Nutzerwunsch): längste Pause einstellbar (Standard 3:30) – profile.settings.restMax
  const REST_LO = 150, REST_HI = 300; // 4.65 (Nutzerwunsch 01.01.): frei in 15-s-Schritten, nicht unter der Untergrenze für Grundübungen
  function restMax(profile) { const v = profile && profile.settings && profile.settings.restMax; return typeof v === 'number' && v >= REST_LO && v <= REST_HI ? v : REST_MAX; }
  function defaultRest(role, goal, max) {
    // 3.15 (Nutzerwunsch: 2 min war zu kurz, Kraftverlust): längere Pausen = mehr Wdh. in den Folgesätzen = mehr Reiz
    return role === 'main' ? (goal === 'strength' ? Math.min(240, max || REST_MAX) : goal === 'fit' ? 150 : 210) : role === 'sec' ? 165 : role === 'skill' ? 150 : role === 'cond' ? 20 : role === 'core' ? 90 : 120;
  }
  /* 4.15 (Nutzerwunsch 21.12.: Pausen nicht bei allen Übungen so lang): Startwert je Übung statt nur je Rolle.
     Schwere Grundübung (Langhantel oder Beine) 3:30, übrige Grundübung 3:00, Ergänzung Maschine/Kabel 2:15, frei 2:30,
     Isolation 1:45, kleine Muskeln (Arme, Seitheben, hintere Schulter, Waden) 1:30, Rumpf 1:00. Untergrenzen für das Lernen in REST_MIN
     (Grundübung nie unter 2:30 – Nutzer 3.15: 2 min war zu kurz). Quellen (Abstracts): Schoenfeld 2016, Grgic 2017, Singer 2024. */
  const REST_MIN = { main: 150, sec: 120, iso: 75, core: 45, skill: 90, cond: 15 };
  const REST_OLD = { main: [210], sec: [165], iso: [120, 90], core: [90] }; // alte Standardwerte im Plan → werden durch restFor ersetzt
  const SMALL_M = new Set(['biceps', 'triceps', 'forearms', 'sdelt', 'rdelt', 'calves']);
  function restFor(role, ex, goal, max) {
    if (!ex || goal === 'strength' || goal === 'fit' || role === 'skill' || role === 'cond') return defaultRest(role, goal, max);
    const legs = (ex.prim || []).some(m => m === 'quads' || m === 'hams' || m === 'glutes');
    if (role === 'main') return (ex.eq || []).includes('bb') || legs ? 210 : 180;
    if (role === 'sec') return (ex.eq || []).some(e => e === 'mach' || e === 'cable') ? 135 : 150;
    if (role === 'iso') return (ex.prim || []).length && ex.prim.every(m => SMALL_M.has(m)) ? 90 : 105;
    if (role === 'core') return 60;
    return defaultRest(role, goal, max);
  }
  /* 4.51: Obergrenze je Rolle – Isolation und Rumpf höchstens 2:30 (Singer 2024: über 90 s kaum mehr Wachstum), sonst der eingestellte Deckel */
  function restCap(role, profile) { return role === 'iso' || role === 'core' ? Math.min(150, restMax(profile)) : restMax(profile); }
  function restMin(role) { return REST_MIN[role] || 45; }
  // 4.52 (Nutzerfreigabe 29.12.): bei „Knapp“ und „Minimum“ zuerst kürzere Pausen bei kleineren Übungen, erst dann weniger Sätze. Ab ≈ 90 s bringt mehr Pause fürs Wachstum kaum etwas (Singer 2024); schwere Grundübungen behalten 3 min (Kraft)
  const REST_QUICK = { main: 180, sec: 105, iso: 90, core: 45, skill: 120, cond: 15 };
  function restQuick(role, ex) { return role === 'sec' && ex && ex.kind !== 'hold' && (ex.eq || []).includes('bb') ? 120 : REST_QUICK[role] || 45; }
  /* 4.36 (Nutzerwunsch 25.12.: „einstellen, wie lange welcher Knopf höchstens dauert“): Höchstdauer je Zeit-Knopf im Startfenster, in Minuten.
     Schlüssel wie `ti`: 3 Minimum · 0 Knapp · 1 Normal; 2 Viel hat bewusst kein Limit (Nutzerwunsch 25.12.). Gespeichert in settings.tiMax, fehlt etwas → Startwert. Immer aufsteigend, mind. 5 min Abstand. */
  const BTN_ORDER = [3, 0, 1], BTN_CAP = { 3: 45, 0: 60, 1: 90 }, BTN_LO = 20, BTN_HI = 150, BTN_TOL = 5;
  function btnCaps(profile) {
    const own = ((profile || {}).settings || {}).tiMax || {}; const out = {}; let prev = BTN_LO - 5;
    BTN_ORDER.forEach((k, i) => { const v = Math.round((+own[k] || BTN_CAP[k]) / 5) * 5; out[k] = prev = Math.min(BTN_HI - 5 * (BTN_ORDER.length - 1 - i), Math.max(prev + 5, v)); });
    return out;
  }
  // Einen Knopf um d × 5 min verstellen; stößt er an den Nachbarn, rückt der mit (so ist jede Zeit einstellbar)
  function btnCapStep(profile, ti, d) {
    const c = btnCaps(profile), i = BTN_ORDER.indexOf(+ti); if (i < 0 || !d) return c;
    c[ti] = Math.min(BTN_HI - 5 * (BTN_ORDER.length - 1 - i), Math.max(BTN_LO + 5 * i, c[ti] + 5 * Math.sign(d)));
    for (let k = i + 1; k < BTN_ORDER.length; k++) c[BTN_ORDER[k]] = Math.max(c[BTN_ORDER[k]], c[BTN_ORDER[k - 1]] + 5);
    for (let k = i - 1; k >= 0; k--) c[BTN_ORDER[k]] = Math.min(c[BTN_ORDER[k]], c[BTN_ORDER[k + 1]] - 5);
    return c;
  }
  /* 4.33: Wunschdauer als echte Obergrenze je Einheit (settings.capMin in Minuten, setzt nur die Ausgabe für Freunde; fehlt sie, rechnet alles wie bisher).
     Wirkt an einer Stelle je Schritt: Plan bauen (fitPlan), Lernen/Lücken (timeRoom), Wochenziele (volTargets), Pausen ≤ 45 min (prescription), Startfenster (app.js startCalc). */
  function timeCap(profile) { const v = +(((profile || {}).settings || {}).capMin); return v >= 20 ? v : null; }
  const setMin = cap => (cap <= 45 ? 2.7 : 3.1); // grobe Minuten je Satz (Arbeit + Pause) für Zielrechnungen
  // Dauer = Arbeitszeit der Sätze (Wdh. × 3,5 s + 20 s Umsetzen, einseitig doppelt; Halten = Haltezeit + 10 s) + Pausen + Aufwärmen (3.26, vorher in app.js)
  function setWorkSec(ex, rr) {
    if (ex.kind === 'hold' || ex.kind === 'int') return Math.round((rr[0] + rr[1]) / 2) + 10;
    return Math.round(((rr[0] + rr[1]) / 2 * 3.5 + 20) * (ex.uni ? 2 : 1));
  }
  /* 4.61 (Nutzerwunsch 01.01.: „Empfehlung gegen Ergebnis“): Vorschlag je Satz (`set.v = [Gewicht, Wdh.]`) gegen das, was wirklich ging. Nur normale Sätze (keine leichten Tage, kein Band, kein Supersatz-Tempo).
     Wdh. zählen samt Reserve gegen die Ziel-Reserve und nur bei Vorschlagsgewicht – sonst vergleicht man Äpfel mit Birnen. → {n, w:{n,same,up,down}, r:{n,d}, p:{n,plan,real}, t:{n,plan,real}, off:[{id,n,d}]} */
  function fitCheck(ws, getEx) {
    const w = { n: 0, same: 0, up: 0, down: 0 }, R = [], P = [], T = [], by = {}; let n = 0; const avg = (L, f) => L.length ? L.reduce((t, x) => t + f(x), 0) / L.length : 0; const med = L => { const s = L.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
    for (const wo of ws || []) {
      if (wo.est > 0 && wo.dur > 600 && !(wo.flags && wo.flags.aborted)) T.push([wo.est, wo.dur / 60]);
      if (wo.flags && (wo.flags.deload || wo.flags.reduced)) continue;
      for (const e of wo.exercises || []) {
        const ex = getEx(e.exId); if (!ex || e.rd || ex.kind === 'hold' || ex.kind === 'int') continue; const S = (e.sets || []).filter(s => s.done !== false);
        S.forEach((s, i) => {
          if (e.rest > 0 && i && s.t && S[i - 1].t) { const real = (s.t - S[i - 1].t) / 1000 - setWorkSec(ex, e.rr || ex.rr || [8, 12]); if (real > 5 && real < 900) P.push([e.rest, real]); }
          if (!Array.isArray(s.v) || s.band || s.v[1] == null) return; n++; const g = s.v[0];
          if (ex.kind === 'load' && g > 0) { w.n++; const d = (s.w || 0) - g; if (Math.abs(d) < 0.01) w.same++; else if (d > 0) w.up++; else w.down++; if (Math.abs(d) >= 0.01) return; }
          if (s.reps == null || s.rir == null) return; const d = (+s.reps + Math.min(3, +s.rir)) - (s.v[1] + (e.rirT ?? 2)); R.push(d); (by[e.exId] = by[e.exId] || []).push(d);
        });
      }
    }
    const off = Object.entries(by).filter(([, L]) => L.length >= 5).map(([id, L]) => ({ id, n: L.length, d: Math.round(avg(L, x => x) * 10) / 10 })).filter(x => Math.abs(x.d) >= 2).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    return { n, w, r: { n: R.length, d: Math.round(avg(R, x => x) * 10) / 10 }, p: { n: P.length, plan: Math.round(avg(P, x => x[0])), real: Math.round(med(P.map(x => x[1] - x[0])) + avg(P, x => x[0])) }, t: { n: T.length, plan: Math.round(avg(T, x => x[0])), real: Math.round(avg(T, x => x[1])) }, off };
  }
  function trainTime(items) {
    let work = 0, rest = 0; for (const it of items) { work += it.sets * setWorkSec(it.ex, it.rr); rest += it.sets * it.rest; }
    if (items.length) rest -= items[items.length - 1].rest; // nach dem letzten Satz keine Pause
    const warm = items.some(i => i.role === 'main') ? 300 : 180;
    return { work: Math.round(work / 60), rest: Math.max(0, Math.round(rest / 60)), warm: Math.round(warm / 60), total: Math.round((work + Math.max(0, rest) + warm) / 60), sets: items.reduce((t, i) => t + i.sets, 0) };
  }
  function dayTime(day, loc, profile, plan) {
    const ra = (profile && profile.restAdj) || {}; const exOf = id => DB.byId[id] || ((profile && profile.custom) || []).find(e => e.id === id);
    return trainTime(day.slots.filter(sl => sl.ex && exOf(sl.ex[loc])).map(sl => { const ex = exOf(sl.ex[loc]); const pr = prescription(sl, ex, profile, plan); return { ex, sets: pr.sets, rr: pr.rr, rest: pr.rest + ((ra[ex.id] || {}).s || 0), role: pr.role }; })).total;
  }
  const planLocs = (plan, profile) => plan.place ? [plan.place] : (plan.locs && plan.locs.length ? plan.locs : [mainLoc(plan, profile)]);
  // Passen k weitere Sätze in die Wunschdauer? Ohne Wunschdauer immer ja.
  function timeRoom(day, k, profile, plan) { const cap = timeCap(profile); return !cap || planLocs(plan, profile).every(l => dayTime(day, l, profile, plan) + k * setMin(cap) <= cap + 1); }
  /* Plan auf die Wunschdauer bringen: erst Sätze kürzen (Grundübung bis 3, sonst bis 2), dann Übungen streichen, deren Muskeln der Plan am besten
     anderweitig abdeckt (Isolation/Rumpf vor Ergänzung, priorisierte Muskeln zuletzt), zuletzt Grundübungen auf 2 Sätze. Nie unter 3 Übungen. */
  function fitPlan(plan, profile) {
    const cap = timeCap(profile); if (!cap) return; plan.capMin = cap; /* für welche Dauer gebaut (Einstellungen → Trainingsdauer) */ const Ls = planLocs(plan, profile); const loc = Ls[0]; const prio = prioMuscles(profile), low = lowMuscles(profile);
    const exOf = id => DB.byId[id] || ((profile && profile.custom) || []).find(e => e.id === id);
    const KEEP = { main: 10, skill: 8, sec: 7, iso: 4.5, core: 4, cond: 2 }; const exAt = sl => exOf(sl.ex && (sl.ex[loc] || Object.values(sl.ex).find(Boolean)));
    const val = sl => { const ex = exAt(sl); const m = ex && ex.prim[0]; return (KEEP[sl.r] || 4) + (sl.prio || prio.has(m) ? 1.6 : 0) - (low.has(m) ? 2 : 0); };
    for (const d of plan.days) {
      const over = () => Math.max(...Ls.map(l => dayTime(d, l, profile, plan))) > cap;
      for (let g = 0; g < 120 && over(); g++) {
        const cut = d.slots.filter(sl => sl.sets > (sl.r === 'main' ? 3 : 2) && sl.r !== 'cond').sort((a, b) => b.sets - a.sets || val(a) - val(b))[0];
        if (cut) { cut.sets -= 1; continue; }
        if (d.slots.length > 3) {
          const T = volTargets(profile, plan), wk = planVolume(plan, profile, loc).week;
          const spare = sl => { const ex = exAt(sl); if (!ex) return 9; const r = ex.prim.filter(m => T[m] > 0).map(m => ((wk[m] || 0) - sl.sets) / T[m]); return r.length ? Math.min(1.5, ...r) : 1.5; }; // wie gut bleiben die Muskeln ohne diese Übung versorgt?
          const out = d.slots.filter(sl => sl.r !== 'main' || d.slots.filter(x => x.r === 'main').length > 2).sort((a, b) => (val(a) - spare(a) * 4) - (val(b) - spare(b) * 4))[0];
          if (out) { d.slots.splice(d.slots.indexOf(out), 1); continue; }
        }
        const last = d.slots.filter(sl => sl.sets > 2).sort((a, b) => b.sets - a.sets)[0]; if (!last) break; last.sets -= 1;
      }
    }
  }
  function goalRanges(goal) {
    goal = baseGoal(goal);
    return {
      muscle: { main: [6, 10], sec: [8, 12], iso: [10, 15] },
      strength: { main: [3, 6], sec: [6, 10], iso: [10, 15] },
      skills: { main: [5, 10], sec: [6, 12], iso: [10, 15] },
      fit: { main: [8, 12], sec: [10, 15], iso: [12, 20] },
      health: { main: [8, 12], sec: [10, 15], iso: [12, 15] }
    }[goal || 'muscle'];
  }

  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; }

  /* Bewertet, wie gut eine Übung in einen Slot passt. Liefert Punktzahl und Begründungen. */
  function scoreExercise(ex, slot, ctx) {
    const { profile, loc, eqSet, used, dayUsed } = ctx;
    const a = profile.answers || {}; const ab = ctx.ab; const reasons = []; let bad = false;
    const fav = (profile.favs || []).includes(ex.id); // Favorit = Übung, die du gut kannst und verträgst
    if (!available(ex, eqSet)) return null;
    if (!slot.p.includes(ex.pat)) return null;
    const patIdx = slot.p.indexOf(ex.pat);
    let s = -patIdx * 2.5;
    const r = slot.r;
    if (r === 'skill') { if (ex.skill !== slot.skill) return null; s += 5; }
    else if (r === 'core') { if (ex.role !== 'k') return null; }
    else if (r === 'cond') { if (ex.role !== 'x') return null; }
    else if (ex.role === 's' || ex.role === 'x') return null;
    if (r === 'main') { s += ex.role === 'c' ? 6 : -4; if (ex.role !== 'c') bad = true; }
    if (r === 'sec') s += ex.role === 'c' ? 3 : 0;
    if (r === 'iso') s += ex.role === 'i' ? 4 : 0;
    const inj = (ex.inj || []).filter(t => (a.injuries || []).includes(t));
    if (inj.length && !fav) { s -= 8 * inj.length; bad = true; } else if (inj.length) { reasons.push('Von dir als gut verträglich markiert'); } else if ((a.injuries || []).length && ex.pat !== 'core') {
      const names = { shoulder: 'Schulter', elbow: 'Ellbogen', wrist: 'Handgelenk', lowback: 'unteren Rücken', knee: 'Knie' };
      const spared = (a.injuries || []).filter(t => ['shoulder', 'elbow', 'wrist', 'lowback', 'knee'].includes(t)).map(t => names[t]);
      if (spared.length && (ex.pat === 'dip' || ex.pat === 'vpush' || ex.pat === 'hpush' || ex.pat === 'squat' || ex.pat === 'hinge')) reasons.push('Schont ' + spared.join(' & '));
    }
    const goal = baseGoal(a.goal);
    if (ex.kind === 'load' && (goal === 'muscle' || goal === 'strength')) s += 1;
    if (ex.kind !== 'load' && goal === 'skills') s += 3;
    if (STRETCH.has(ex.id) && goal !== 'skills' && ((profile.settings || {}).effort !== 'eff')) { s += 1; reasons.push('Viel Dehnung unter Last – gut fürs Wachstum'); }
    if (loc === 'gym' && (goal === 'muscle' || goal === 'strength') && ex.eq.some(e => ['bb', 'mach', 'gcable'].includes(e))) s += 2;
    if (goal === 'strength' && r === 'main' && ex.eq.includes('bb')) s += 3;
    if (loc === 'home' && ex.eq.includes('cable')) { s += 0.8; reasons.push('Nutzt deinen Seilzug'); }
    if (loc === 'home' && ex.eq.includes('rings')) { s += 0.8; reasons.push('Nutzt deine Ringe'); }
    // Progressionskette: passende Stufe zu deinem Können
    if (ex.grp && ab[ex.grp] != null) {
      const d = ex.rank - ab[ex.grp];
      if (d > 0.05) { if (!fav) { s -= d * 4; if (d > 0.6) bad = true; } else { s -= d * 1.5; if (d > 2) bad = true; } }
      else {
        const easy = -d;
        const addOk = ex.addw && canAdd(profile, loc) && (goal === 'muscle' || goal === 'strength');
        s -= easy * (addOk ? 0.6 : 1.6); if (easy > 2.2 && !addOk) bad = true;
        if (easy < 0.6) { s += 1.5; reasons.push(levelReason(ex, ab)); }
        else if (addOk) reasons.push('Mit Zusatzgewicht steigerbar');
      }
      if (ex.grp === 'squat' && (a.skills || []).includes('pistol')) s += 2;
      if (ex.grp === 'pull' && (a.skills || []).includes('pullup')) s += 1.5;
      if (ex.grp === 'hs' && (a.skills || []).includes('hs')) s += 1.5;
    } else {
      const lvl = EXP_LVL[a.exp] || 2;
      const tol = fav ? 2 : 1;
      if (ex.lvl > lvl + tol) { s -= (ex.lvl - lvl - tol) * 2.5; bad = true; }
    }
    // Passt das vorhandene Gewicht?
    if (ex.kind === 'load' && ex.std) {
      const opts = loadOptions(ex, loc, profile);
      if (opts && opts.length) {
        const need = estimate1RM(ex, profile) / (1 + 12 / 30);
        const max = opts[opts.length - 1], min = opts[0];
        if (max < need * 0.55) { s -= 5; bad = true; reasons.push('Deine Hantel ist hierfür eher leicht'); }
        else if (min > need * 1.45) { s -= 5; bad = true; }
        else if (loc === 'home') reasons.push('Gewicht passt zu deiner Ausrüstung');
        if (ex.heavy && max < ex.heavy * bodyweight(profile) * (EXP_F[a.exp] || 0.8)) s -= 3;
      }
    }
    if (r === 'main' && ex.uni) s -= 1;
    if (r !== 'skill') { const pm = prioMuscles(profile).size ? ex.prim.find(m => prioMuscles(profile).has(m)) : null; if (pm) { s += 1.2; reasons.push('Priorität: ' + ((Array.isArray((profile.settings || {}).prioM) ? null : (a.priority || []).find(g => (DB.GROUPS[g] || []).includes(pm))) || DB.MUSCLES[pm])); } } // 4.51: Einstellungen → Muskeln gehen vor dem alten Fragebogen
    if (dayUsed.has(ex.id)) s -= 40;
    if (used.has(ex.id)) s -= 2.5;
    s += hash(ex.id + ctx.seed) * 0.6;
    // Lieblingsübung: klar bevorzugt, aber nur wenn sie sinnvoll passt und nicht zu oft pro Woche vorkommt
    if (fav && !bad && !dayUsed.has(ex.id) && ((used.favN || {})[ex.id] || 0) < 2) { s += 5; reasons.unshift('★ Deine Lieblingsübung'); }
    return { s, reasons: [...new Set(reasons)].slice(0, 3) };
  }
  // 3.34 (Nutzerwunsch 30.11.): 2–3 Übungen, die für diesen Platz klar besser passen als die jetzige (Favoriten zuerst) – nur Vorschlag, der Nutzer wählt
  function betterOptions(day, si, loc, profile) {
    const sl = day.slots[si]; const exOf = id => DB.byId[id] || ((profile.custom || []).find(e => e.id === id)); const cur = exOf(sl && sl.ex && sl.ex[loc]);
    if (!cur || !sl.p || !sl.p.length || ['skill', 'cond'].includes(sl.r)) return [];
    const dayUsed = new Set(day.slots.filter((x, j) => j !== si).map(x => x.ex && x.ex[loc]).filter(Boolean));
    const ctx = { profile, loc, eqSet: locEquip(profile, loc), used: new Set(), dayUsed, ab: abilities(profile.answers || {}), seed: 'better' };
    const c = scoreExercise(cur, sl, ctx); const base = c ? c.s : -Infinity; const fav = new Set(profile.favs || []);
    const sameM = o => o.ex.prim[0] === cur.prim[0] || o.ex.prim.filter(m => cur.prim.includes(m)).length >= Math.min(2, cur.prim.length);
    return rankFor(sl, ctx).filter(o => o.ex.id !== cur.id && !dayUsed.has(o.ex.id) && o.ex.pat === cur.pat && sameM(o) && (cur.role !== 'c' || o.ex.role === 'c') && o.s >= base + 2 && o.s > -5) // gleiche Bewegung, gleicher Hauptmuskel, Grundübung bleibt Grundübung
      .sort((a, b) => (fav.has(b.ex.id) - fav.has(a.ex.id)) || b.s - a.s).slice(0, 3);
  }
  function levelReason(ex, ab) {
    const t = ab.tests;
    if (ex.grp === 'pull' || ex.grp === 'row') return `Passt zu deinem Level (${t.P === 0 ? 'noch kein Klimmzug' : '≈' + t.P + (t.P === 1 ? ' Klimmzug' : ' Klimmzüge')})`;
    if (ex.grp === 'push' || ex.grp === 'hs') return `Passt zu deinem Level (≈${t.PU} Liegestütze)`;
    if (ex.grp === 'dip') return `Passt zu deinem Level (≈${t.D} Dips)`;
    return 'Passende Schwierigkeitsstufe';
  }

  function rankFor(slot, ctx, limit) {
    const out = [];
    for (const ex of allExercises(ctx.profile)) {
      const r = scoreExercise(ex, slot, ctx);
      if (r) out.push({ ex, s: r.s, reasons: r.reasons });
    }
    out.sort((x, y) => y.s - x.s);
    return limit ? out.slice(0, limit) : out;
  }
  function allExercises(profile) { return DB.list.concat(((profile && profile.custom) || []).filter(e => !e.hidden)); }

  function buildPlan(profile) {
    profile = longTerm(profile); // 4.62: ein Plan gilt länger als diese Woche
    const a = profile.answers || {};
    const days = Math.min(6, Math.max(2, +a.days || 3));
    let split = a.split && a.split !== 'auto' ? a.split : (days <= 3 ? 'fb' : days === 4 ? 'ul' : days === 5 ? 'ppl' : 'ppl');
    const keys = SPLITS[split][days];
    const goal = a.goal || 'muscle';
    const ranges = goalRanges(goal);
    const lvl = a.exp || 'some';
    const baseSets = { new: { main: 3, sec: 3, iso: 2 }, some: { main: 3, sec: 3, iso: 3 }, exp: { main: 4, sec: 3, iso: 3 }, vet: { main: 4, sec: 4, iso: 3 } }[lvl];
    const poorRecovery = (+a.sleep <= 5) || a.stress === 'high';
    const locs = a.location === 'both' ? ['home', 'gym'] : [a.location === 'gym' ? 'gym' : 'home'];
    const ab = abilities(a);
    const skills = (a.skills || []).filter(k => SKILL_GRP[k]);
    const restMain = goal === 'strength' ? 180 : goal === 'fit' ? 105 : 150;
    const dur = +a.duration || 60;

    const plan = { v: PLAN_VERSION, id: 'p' + Date.now().toString(36), created: new Date().toISOString(), split, splitName: SPLIT_NAMES[split], goal, days: [], meso: { start: todayISO(), len: 5 } };
    const usedBy = { home: new Set(), gym: new Set() };
    const nameCount = {};
    keys.forEach((k, di) => {
      const T = TEMPLATES[k];
      nameCount[k] = (nameCount[k] || 0) + 1;
      const slots = T.slots.map(x => Object.assign({}, x));
      if (skills.length) {
        const sk = skills[di % skills.length];
        slots.unshift(S([], 'skill', { skill: sk, p: ['skill'] }));
        if (goal === 'skills' && skills.length > 1) slots.splice(1, 0, S(['skill'], 'skill', { skill: skills[(di + 1) % skills.length] }));
      }
      for (const g of (a.priority || [])) {
        const ps = PRIO_SLOTS[g]; if (!ps || !ps.focus.includes(T.focus)) continue;
        const pat = ps.p[(di + (nameCount[k] - 1)) % ps.p.length];
        const role = ['hpull', 'hpush', 'lunge'].includes(pat) ? 'sec' : (pat === 'core' ? 'core' : 'iso');
        slots.push(S([pat], role, { prio: true }));
      }
      if (a.finisher === 'yes' || goal === 'fit') slots.push(S(['cond'], 'cond'));
      // Sätze, Wiederholungen, Pausen
      for (const sl of slots) {
        const role = sl.r;
        sl.sets = role === 'main' ? baseSets.main + (goal === 'strength' ? 1 : 0) : role === 'sec' ? baseSets.sec : role === 'iso' ? baseSets.iso : role === 'skill' ? 3 : role === 'cond' ? 5 : (lvl === 'new' ? 2 : 3);
        if (poorRecovery && (role === 'sec' || role === 'iso')) sl.sets = Math.max(2, sl.sets - 1);
        if (sl.prio) sl.sets = Math.max(2, sl.sets - (role === 'iso' ? 0 : 1));
        sl.rest = defaultRest(role, goal);
        sl.rr = ranges[role] || null;
        sl.id = 's' + Math.random().toString(36).slice(2, 8);
      }
      // Höchstens 7 Übungen pro Einheit: Unwichtigstes zuerst streichen, Grundübungen bleiben
      const keep = { main: 10, skill: 8, sec: 7, core: 5.5, iso: 4.5, cond: 2 };
      while (slots.length > MAX_EX) {
        let worst = -1, wv = Infinity;
        slots.forEach((sl, i) => { const v = keep[sl.r] + (sl.prio ? 0.8 : 0) - i * 0.01; if (v < wv) { wv = v; worst = i; } });
        slots.splice(worst, 1);
      }
      // Zeitbudget: erst Sätze kürzen, dann unwichtigste Übungen streichen (mindestens 5 Übungen)
      // Wenig Zeit: Pausen nur bei Isolation/Rumpf kürzen – Grundübungen und Ergänzungen behalten ihre Pause (3.15)
      if (dur <= 45) for (const sl of slots) if (sl.r === 'iso' || sl.r === 'core') sl.rest = Math.max(75, Math.round(sl.rest * 0.75 / 15) * 15);
      const prio = { main: 1, skill: 1.5, sec: 2, iso: 3, core: 3.5, cond: 4 };
      const est = () => 6 + slots.reduce((t, sl) => t + sl.sets * (0.75 + sl.rest / 60), 0);
      let guard = 0;
      while (est() > dur + 2 && guard++ < 60) {
        const order = slots.map((sl, i) => ({ sl, i, p: prio[sl.r] + (sl.prio ? -0.4 : 0) + i * 0.01 })).sort((x, y) => y.p - x.p);
        const red = order.find(o => o.sl.sets > (o.sl.r === 'main' ? 3 : 2) && o.sl.r !== 'cond');
        if (red) { red.sl.sets -= 1; continue; }
        const rem = order.find(o => o.sl.r !== 'main');
        if (rem && slots.length > MIN_EX) { slots.splice(rem.i, 1); continue; }
        const red2 = order.find(o => o.sl.sets > 2);
        if (red2) { red2.sl.sets -= 1; continue; }
        if (rem && slots.length > MIN_EX - 1) { slots.splice(rem.i, 1); continue; }
        break;
      }
      const day = { id: 'd' + di, key: k, name: T.name + (keys.filter(x => x === k).length > 1 ? ' ' + ['I', 'II', 'III'][nameCount[k] - 1] : ''), focus: T.focus, slots };
      for (const loc of locs) fillDay(day, loc, profile, ab, usedBy[loc], di);
      plan.days.push(day);
    });
    plan.locs = locs;
    balancePlan(plan, profile);
    fitPlan(plan, profile); // 4.33: nur mit Wunschdauer (settings.capMin)
    return plan;
  }

  /* ================= Effizientes Wochenvolumen =================
     Pro Muskel und Woche: Grundziel ~10 harte Sätze, Schwerpunkte ~14, nie über 15 (danach kaum
     Zusatznutzen), mindestens ~5. Mittrainierte Muskeln zählen halb. Skills nur 2× pro Woche. */
  const VOL_T = { chest: 1, lats: 1, upperback: 1, sdelt: 1, rdelt: 1, biceps: 1, triceps: 1, quads: 1, hams: 1, glutes: 1, calves: 1, abs: 1 };
  const VOL_PAT = { chest: 'fly', lats: 'latiso', upperback: 'hpull', sdelt: 'side', rdelt: 'rear', biceps: 'biceps', triceps: 'triceps', quads: 'quadiso', hams: 'hamcurl', glutes: 'glute', calves: 'calf', abs: 'core' };
  const LOWER = ['quads', 'hams', 'glutes', 'calves'];
  // 3.31 (Nutzerwunsch 29.11.): Muskeln, die der Nutzer nicht trainieren will (Einstellung, Standard: Waden) → Ziel 0
  // 4.18 (Nutzerwunsch 22.12.): „Wenig“ zwischen Normal und Nicht – wird trainiert, aber nachrangig: 6 Sätze/Woche, keine Mindestmenge, zuerst gekürzt
  const LOW_SETS = 6;
  function lowMuscles(profile) { const s = ((profile && profile.settings) || {}).lowM; const skip = skipMuscles(profile); return new Set((Array.isArray(s) ? s : []).filter(m => !skip.has(m))); }
  function skipMuscles(profile) { const s = ((profile && profile.settings) || {}).skipM; return new Set(Array.isArray(s) ? s : ['calves']); }
  // 3.41: Trainingshäufigkeit – eigene Wahl, sonst aus den Trainings erkannt (settings.freqAuto, app.js autoFreq)
  // 3.42 (Nutzerwunsch 10.12.): Antwort auf die Wochenfrage des Trainers („Wie oft kannst du diese Woche?“, profile.weekN) gilt für diese Woche zuerst
  function freqOf(profile) { const se = (profile && profile.settings) || {}; const wn = profile && profile.weekN;
    if (wn && wn.wk === todayISO(startOfWeek()) && +wn.n > 0) return Math.min(4, +wn.n);
    return +se.freq || +se.freqAuto || +se.freqPlan || 2; } // 4.33: freqPlan = Trainingstage aus dem Fragebogen (nur Ausgabe für Freunde)
  /* 4.55 (Nutzerwunsch 30.12.): „Diese Woche kommt noch eins“ – nur beim voraussichtlich letzten Training der Kalenderwoche (Mo–So). done = Trainings dieser Woche vor heute.
     null = nicht anbieten: Woche nicht beantwortet, nicht das letzte, Sonntag (kein Tag mehr übrig), mehr als 4, oder die Wochenfrage wurde gerade eben erst beantwortet. */
  function weekMore(wn, done, today) {
    if (!wn || !(+wn.n > 0) || wn.wk !== todayISO(startOfWeek(new Date(today + 'T12:00:00')))) return null;
    if (wn.moreD === today) return 'on';
    if (done + 1 < +wn.n || done + 2 > 4 || new Date(today + 'T12:00:00').getDay() === 0) return null;
    return !done && wn.t && todayISO(new Date(wn.t)) === today ? null : 'off';
  }
  /* 3.44 (Nutzerwunsch 10.12.: „mittlerer Aufwand, bester Effekt – 80/20“): Aufwand „effizient“ hält je Muskel ≈ 10 harte Sätze pro Woche (Schwerpunkte 12).
     Belege: Schoenfeld/Ogborn/Krieger 2017 (Metaanalyse: < 5 Sätze +5,4 %, 5–9 +6,6 %, ≥ 10 +9,8 % Muskelzuwachs), Pelland/Remmert/Robinson/Hinson/Zourdos (Meta-Regression,
     anteilige Sätze: Zuwachs flacht ab, Kraft schon ab ≈ 3 Sätzen/Woche kaum mehr), Schoenfeld: Mindestdosis ≈ 4 Sätze/Woche.
     3.46 (Nutzerwunsch 10.12.: „80/20 für kurze Tage und co., sonst maximaler Aufbau“): Standard ist jetzt „Maximal“ (je Muskel 12, Schwerpunkt 16, gelernt bis 20 –
     Baz-Valle 2022: 12–20 Sätze/Woche für Trainierte am besten, > 20 nur vereinzelt besser; Pelland: Wachstum steigt bis weit über 10 weiter, nur flacher).
     80/20 gilt automatisch in Wochen „Wenig Zeit“ und an Tagen „Knapp“/„Minimum“ (day._eff/_min) oder immer, wenn so eingestellt (settings.effort 'eff'). */
  function effortOf(profile, day) {
    const se = (profile && profile.settings) || {}; if (se.effort === 'eff') return 'eff';
    const w = profile && profile.weekN; if (w && w.lite && w.wk === todayISO(startOfWeek())) return 'eff';
    if (day && (day._eff || day._min)) return 'eff';
    return 'max';
  }
  // 4.62: für alles, was über diese Woche hinaus gilt (gelernte Wochenziele, Plan): „Wenig Zeit“ zählt nur für die laufende Woche
  function longTerm(profile) { const w = profile && profile.weekN; return w && w.lite ? Object.assign({}, profile, { weekN: Object.assign({}, w, { lite: undefined }) }) : profile; }
  // Wochenziel, wie es gelernt und im Plan umgesetzt wird – alt gegen neu immer hiermit vergleichen (volTargets(profile, plan) ist schon auf diese Woche gedeckelt: bei 1×/Woche stand sonst jede Woche „Ziel 11 → 18“)
  function learnT(profile, plan) { return volTargets(longTerm(profile), plan, !timeCap(profile)); }
  // 3.46: Übungen mit viel Dehnung unter Last (Maeo 2021 Beinbeuger sitzend > liegend, Maeo 2023 Trizeps über Kopf > Pushdown, Pedrosa 2022/Kassiano 2023,
  // Wolf 2023 Metaanalyse: Hinweis zugunsten langer Muskellänge, unsicher) → kleiner Pluspunkt im Modus „Maximal“
  const STRETCH = new Set(['incline-curl', 'bayesian-curl', 'cable-oh-ext', 'db-oh-ext', 'seated-leg-curl', 'db-rdl', 'bb-rdl', 'db-fly', 'incline-db-fly', 'cable-fly', 'cable-fly-low',
    'db-pullover', 'bss-bw', 'db-bss', 'deficit-pushup', 'sissy-squat', 'lean-lateral', 'cable-lateral', 'ring-fly']);
  function volTargets(profile, plan, raw, day) { // day: heutiger Tag (Knapp/Minimum → 80/20) // raw: ohne Deckel je Einheit (fürs Lernen, damit gelernte Werte bei mehr Einheiten erhalten bleiben)
    const pr = prioMuscles(profile);
    const L = plan && plan.learn && plan.learn.T; const skip = skipMuscles(profile); const low0 = lowMuscles(profile);
    // 3.31: gelernte Ziele immer 10–20 (alte, durch Muskelkater-Wochen abgerutschte Werte wie 2–4 erholen sich sofort; Schmerz/Muskelkater regelt die Tagesanpassung)
    const fq = freqOf(profile); // 3.35/3.42: wenige Einheiten → Deckel je Einheit (ca. 6 Sätze je Muskel, Schwerpunkt 8 – mehr bringt in einer Einheit kaum etwas)
    // 4.11 (Nutzerwunsch 20.12.: „in den optimalen Bereich“): Untergrenze im Modus Maximal = normal 12, Priorität 16 – gelernte Werte bewegen sich nur noch darüber (bis 20).
    // Belege (nur Abstracts/Vorabdrucke gelesen): Schoenfeld 2017 (≥ 10 Sätze/Woche > 5–9), Baz-Valle 2022 (12–20 für Trainierte), Pelland 2024/Remmert 2025 (Wachstum steigt weiter, flacher; ≈ 11 anteilige Sätze je Einheit).
    const t = {}; for (const m in VOL_T) { const fl = pr.has(m) ? 16 : 12; const flL = pr.has(m) ? 12 : 10; /* 4.13: gelernt darf wegen schlechter Erholung bis 10 (Priorität 12) sinken – goldene Mitte: so viel, wie du regenerierst */ const lowOk = !!(plan && plan.learn && plan.learn.low && plan.learn.low[m]); t[m] = skip.has(m) ? 0 : low0.has(m) ? LOW_SETS : L && L[m] != null ? Math.max(lowOk ? flL : fl, Math.min(20, L[m])) : fl; }
    // 3.43 (Remmert/Pelland 2025: je Einheit bis ≈ 11 anteilige Sätze je Muskel wirksam) → bei 1×/Woche 8, Schwerpunkt 10 (vorher 6/8)
    const eff = effortOf(profile, day) === 'eff';
    if (eff && !raw) for (const m in t) if (t[m] > 0) t[m] = Math.min(t[m], pr.has(m) ? 12 : 10);
    // 1×/Woche: je Einheit ≈ 11 anteilige Sätze wirksam (Remmert/Pelland 2025) → Maximal 10, Schwerpunkt 11; 80/20 8/10
    if (fq === 1 && !raw) for (const m in t) if (t[m] > 0) t[m] = Math.min(t[m], eff ? (pr.has(m) ? 10 : 8) : (pr.has(m) ? 11 : 10));
    // 4.33: Wunschdauer → nur so viel Ziel, wie in die Trainingszeit der Woche passt (≈ 1,55 anteilige Muskel-Sätze je Satz), mind. 4 je Muskel („Wenig“ 3)
    const cap = timeCap(profile);
    if (cap && !raw) { const n = plan && plan.days ? plan.days.filter(d => !d.off).length || 1 : +((profile || {}).answers || {}).days || fq; const can = n * Math.max(4, (cap - 6) / setMin(cap)) * 1.55; const sum = Object.values(t).reduce((a, b) => a + b, 0);
      if (sum > can) for (const m in t) if (t[m] > 0) t[m] = Math.min(t[m], Math.max(low0.has(m) ? 3 : 4, Math.round(t[m] * can / sum))); }
    return t;
  }
  function mainLoc(plan, profile) { const l = plan.locs || ['home']; return l.includes('home') && (profile.answers || {}).location !== 'gym' ? 'home' : l[0]; }
  const activeView = plan => plan.days.some(d => d.off) && plan.days.some(d => !d.off) ? Object.assign({}, plan, { days: plan.days.filter(d => !d.off) }) : plan;
  function planVolume(plan, profile, loc) {
    loc = loc || mainLoc(plan, profile);
    const exOf = id => DB.byId[id] || ((profile.custom || []).find(e => e.id === id));
    const week = {}, perDay = []; for (const m in DB.MUSCLES) week[m] = 0;
    // 4.17: ausgeschaltete Trainingstage (day.off) zählen nicht; die aktiven kommen dafür öfter dran (z. B. nur A bei 2×/Woche = A zweimal); 4.44: ebenso ein Plan mit nur einem Training (`sp` 1), leere Tage zählen nicht
    const nOn = plan.days.filter(d => !d.off && (d.slots || []).length).length; const rep = nOn && (nOn < plan.days.length || plan.sp === 1) ? Math.max(1, freqOf(profile) / nOn) : 1;
    for (const d of plan.days) {
      const dv = {}; for (const m in DB.MUSCLES) dv[m] = 0;
      if (nOn && d.off) { perDay.push(dv); continue; }
      for (const sl of d.slots) { const ex = sl.ex && exOf(sl.ex[loc]); if (!ex || ex.role === 's' || ex.role === 'x') continue; for (const m of ex.prim) dv[m] += sl.sets; for (const m of (ex.sec || [])) dv[m] += sl.sets * 0.5; }
      for (const m in dv) week[m] += dv[m] * rep; perDay.push(dv);
    }
    return { week, perDay, targets: volTargets(profile, plan) };
  }
  /* 3.64: Lücken im Wochenplan – Muskeln, die der Plan weniger als zu 60 % ans Wochenziel bringt, mit passender Zusatzübung
     (gleicher Hauptmuskel, am Ort vorhanden, noch nicht im Plan, beste Punktzahl, Favoriten/Grundübungen bevorzugt) für den Tag mit den wenigsten Sätzen.
     Ändert nie selbst etwas – die App zeigt es als Vorschlag mit einem Tipp (auch bei selbst angepassten Plänen). */
  function planGaps(plan, profile, loc, max) {
    if (!plan || !plan.days || !plan.days.length) return [];
    loc = loc || mainLoc(plan, profile); const T = volTargets(profile, plan); const skip = skipMuscles(profile); const pv = planVolume(plan, profile, loc);
    const eq = locEquip(profile, loc); const used = new Set(); const today = todayISO(); const no = (profile && profile.gapNo) || {};
    plan.days.forEach(d => d.slots.forEach(sl => { const id = sl.ex && sl.ex[loc]; if (id) used.add(id); }));
    const tot = plan.days.map(d => d.off || !timeRoom(d, 2, profile, plan) ? Infinity : d.slots.reduce((t, sl) => t + (sl.ex && sl.ex[loc] ? sl.sets : 0), 0)); if (!tot.some(isFinite)) return []; // 4.33: nur Tage, an denen die Wunschdauer noch Platz lässt
    const di = tot.indexOf(Math.min(...tot)); const day = plan.days[di];
    const dayUsed = new Set(day.slots.map(sl => sl.ex && sl.ex[loc]).filter(Boolean));
    // 4.12.1: keine fast gleiche Übung an denselben Tag (z. B. zweiter Beinbeuger neben dem vorhandenen) – andere Bewegung für denselben Muskel bevorzugen
    const dayPat = m => new Set(day.slots.map(sl => sl.ex && sl.ex[loc] && (DB.byId[sl.ex[loc]] || (profile.custom || []).find(e => e.id === sl.ex[loc]))).filter(e => e && e.prim.includes(m)).map(e => e.pat));
    const ctx = { profile, loc, eqSet: eq, used: new Set(), dayUsed, ab: abilities(profile.answers || {}), seed: 'gap' }; const fav = new Set(profile.favs || []);
    const out = [];
    for (const m of Object.keys(T)) {
      if (!(T[m] > 0) || skip.has(m)) continue; const have = pv.week[m] || 0; if (have >= T[m] * 0.6) continue; if (no[m] && no[m] > today) continue;
      let best = null; const dp = dayPat(m);
      for (const e of allExercises(profile)) {
        if (e.prim[0] !== m || e.role === 's' || e.role === 'x' || e.kind === 'hold' || used.has(e.id) || !available(e, eq)) continue;
        const r = scoreExercise(e, { id: 'gap', p: [e.pat], r: e.role === 'c' ? 'sec' : 'iso', sets: 3 }, ctx); if (!r) continue;
        const mach = (e.eq || []).some(q => q === 'mach' || q === 'gcable' || q === 'cable'); const sc = r.s - (dp.has(e.pat) ? 5 : 0) + (fav.has(e.id) ? 2 : 0) + (e.role === 'c' ? 1 : 0) + (loc === 'gym' && e.kind === 'load' ? 1.5 : 0) + (loc === 'gym' && mach ? 1 : 0) - (e.role === 'c' && (e.eq || []).includes('bb') && e.pat === 'hinge' ? 2 : 0); if (!best || sc > best.sc) best = { ex: e, sc };
      }
      if (!best) continue;
      out.push({ m, name: DB.MUSCLES[m], have: Math.round(have * 2) / 2, target: T[m], exId: best.ex.id, exName: best.ex.name, day: di, dayName: day.name, sets: Math.min(4, Math.max(2, Math.ceil((T[m] - have) / plan.days.length)), timeCap(profile) ? 2 : 4) });
    }
    out.sort((a, b) => ((a.m === 'abs') - (b.m === 'abs')) || (b.target - b.have) - (a.target - a.have)); // Bauch nachrangig
    return out.slice(0, max || 3);
  }
  /* 4.10: beste zusätzliche Übung für einen Muskel (nicht schon im Plan an diesem Ort) – Auswahl wie planGaps.
     opts.compound: Mehrgelenksübung bevorzugen, opts.avoidPat: Bewegungen, die schon im Plan sind (Abwechslung = andere Muskelbereiche),
     opts.prefer: Teilstring der ID mit Bonus (z. B. 'incline' für die obere Brust). */
  function pickAdd(plan, profile, loc, m, opts) {
    opts = opts || {}; const eq = locEquip(profile, loc); const used = new Set(); const fav = new Set(profile.favs || []);
    (plan.days || []).forEach(d => d.slots.forEach(sl => { const id = sl.ex && sl.ex[loc]; if (id) used.add(id); }));
    const ctx = { profile, loc, eqSet: eq, used: new Set(), dayUsed: new Set(), ab: abilities(profile.answers || {}), seed: 'add' };
    const avoid = new Set(opts.avoidPat || []); let best = null;
    for (const e of allExercises(profile)) {
      if (e.prim[0] !== m || e.role === 's' || e.role === 'x' || e.kind === 'hold' || e.kind === 'int' || (opts.iso && e.role !== 'i') || used.has(e.id) || !available(e, eq)) continue;
      const r = scoreExercise(e, { id: 'add', p: [e.pat], r: e.role === 'c' ? 'sec' : 'iso', sets: 2 }, ctx); if (!r) continue;
      const mach = (e.eq || []).some(q => q === 'mach' || q === 'gcable' || q === 'cable');
      const sc = r.s + (fav.has(e.id) ? 2 : 0) + (e.role === 'c' ? (opts.compound ? 2.5 : 1) : 0) + (loc === 'gym' && e.kind === 'load' ? 1.5 : 0) + (loc === 'gym' && mach ? 1 : 0)
        - (avoid.has(e.pat) ? 2 : 0) + (opts.prefer && e.id.includes(opts.prefer) ? 2 : 0) - (e.uni && e.role === 'c' ? 1 : 0) - (e.role === 'c' && (e.eq || []).includes('bb') && e.pat === 'hinge' ? 2 : 0);
      if (!best || sc > best.s) best = { ex: e, s: sc };
    }
    return best ? best.ex : null;
  }
  /* 3.66: Tag B passend zu Tag A (Nutzerwunsch 17.12.: Training soll Spaß machen, meist läuft Tag A).
     Rechnet, was Tag A je Muskel an diesem Ort liefert, und füllt die Lücke zum Wochenziel (2 Einheiten/Woche: A + B).
     Auswahl wie planGaps (Favoriten, im Studio Maschinen/Gewichte), andere Variante als an Tag A bevorzugt (Abwechslung),
     je Muskel und Einheit ≤ 11 anteilige Sätze, Gesamtsätze ≈ wie Tag A (14–22). Grundübungen zuerst. Ändert nichts selbst. */
  function complementDay(plan, profile, loc, aIdx) {
    if (!plan || !plan.days || !plan.days[aIdx]) return null;
    profile = longTerm(profile); // 4.62
    const A = plan.days[aIdx]; const T = volTargets(profile, plan); const skip = skipMuscles(profile); const eq = locEquip(profile, loc);
    const exOf = id => DB.byId[id] || ((profile.custom || []).find(e => e.id === id));
    const aEx = A.slots.map(sl => sl.ex && exOf(sl.ex[loc])).filter(Boolean); const aIds = new Set(aEx.map(e => e.id));
    const aSets = A.slots.reduce((t, sl) => t + (sl.ex && sl.ex[loc] ? sl.sets : 0), 0);
    const have = {}; const add = (o, e, n) => { for (const m of e.prim) o[m] = (o[m] || 0) + n; for (const m of e.sec || []) o[m] = (o[m] || 0) + n * 0.5; };
    A.slots.forEach(sl => { const e = sl.ex && exOf(sl.ex[loc]); if (e && e.role !== 's' && e.role !== 'x') add(have, e, sl.sets); });
    const need = {}; for (const m of Object.keys(T)) if (T[m] > 0 && !skip.has(m)) need[m] = Math.max(0, T[m] - (have[m] || 0));
    const capB = timeCap(profile); const budget = Math.min(Math.max(14, Math.min(22, (aSets || 18) + 3)), capB ? Math.max(6, Math.floor((capB - 5) / setMin(capB))) : 99); const pm = prioMuscles(profile); // 3.67: priorisierte Muskeln zuerst
    const used = new Set(aIds); used.favN = {}; aIds.forEach(id => { used.favN[id] = 2; }); // Abwechslung: Übungen von Tag A ohne Favoriten-Vorteil
    const ctx = { profile, loc, eqSet: eq, used, dayUsed: new Set(), ab: abilities(profile.answers || {}), seed: 'tagb' };
    const B = {}; const picked = []; const usedPat = {}; let total = 0;
    for (let guard = 0; guard < 12 && total < budget; guard++) {
      const m = Object.keys(need).filter(k => need[k] >= 1.5 && (B[k] || 0) < 9).sort((a, b) => ((a === 'abs') - (b === 'abs')) || (need[b] + (pm.has(b) ? 3 : 0)) - (need[a] + (pm.has(a) ? 3 : 0)))[0];
      if (!m) break;
      let best = null;
      for (const e of allExercises(profile)) {
        if (e.prim[0] !== m || e.role === 's' || e.role === 'x' || e.kind === 'hold' || e.kind === 'int' || picked.some(p => p.ex.id === e.id) || !available(e, eq)) continue;
        const r = scoreExercise(e, { id: 'tagb', p: [e.pat], r: e.role === 'c' ? 'sec' : 'iso', sets: 3 }, ctx); if (!r) continue;
        const mach = (e.eq || []).some(q => q === 'mach' || q === 'gcable' || q === 'cable');
        const sc = r.s + (e.role === 'c' ? (need[m] >= 5 ? 2.5 : 1) : 0) + (loc === 'gym' && e.kind === 'load' ? 1.5 : 0) + (loc === 'gym' && mach ? 1 : 0)
          - (e.role === 'c' && (e.eq || []).includes('bb') && e.pat === 'hinge' ? 2 : 0) - (usedPat[e.pat] || 0) * 1.5 - (e.uni && e.role === 'c' ? 1 : 0);
        if (!best || sc > best.s) best = { ex: e, s: sc };
      }
      if (!best) { need[m] = 0; continue; }
      const e = best.ex; const sets = Math.min(e.role === 'c' && need[m] >= 6 && !picked.some(p => p.ex.role === 'c') ? 4 : 3, budget - total);
      if (sets < 2) break;
      picked.push({ ex: e, sets }); total += sets; usedPat[e.pat] = (usedPat[e.pat] || 0) + 1;
      add(B, e, sets); for (const k of e.prim) if (need[k] != null) need[k] = Math.max(0, need[k] - sets); for (const k of e.sec || []) if (need[k] != null) need[k] = Math.max(0, need[k] - sets * 0.5);
    }
    if (picked.length < 3) return null;
    const ord = { c: 0, i: 1, k: 2 }; picked.sort((a, b) => (ord[a.ex.role] ?? 1) - (ord[b.ex.role] ?? 1) || (pm.has(b.ex.prim[0]) - pm.has(a.ex.prim[0])) || (LOWER_M.includes(b.ex.prim[0]) - LOWER_M.includes(a.ex.prim[0])));
    const R = goalRanges(plan.goal) || {};
    const slots = picked.map((p, i) => { const r = p.ex.role === 'c' ? (i === 0 ? 'main' : 'sec') : p.ex.role === 'k' ? 'core' : 'iso';
      return { id: 'sb' + i + Math.random().toString(36).slice(2, 7), p: [p.ex.pat], r, sets: p.sets, rest: defaultRest(r, plan.goal), rr: R[r] || null, ex: { [loc]: p.ex.id }, why: { [loc]: ['Tag B: ergänzt ' + (A.name || 'Tag A')] }, locked: { [loc]: true } }; });
    const covered = Object.keys(B).filter(m => T[m] > 0 && !skip.has(m)).map(m => ({ m, a: Math.round((have[m] || 0) * 2) / 2, b: Math.round(B[m] * 2) / 2, t: T[m] }));
    return { slots, total, covered, aSets };
  }
  /* 4.43 (Nutzerwunsch 26.12.): Split aus 1–3 Ganzkörper-Einheiten, die zusammen das Wochenziel füllen. opts.first = {name, slots} = vorhandene
     Einheit unverändert als erstes Training (Kopie); die übrigen teilen sich, was ihr je Muskel fehlt. Je neue Einheit zuerst Brust, Rücken, Beine
     (je eine Mehrgelenksübung), danach nach Bedarf (Priorität zuerst, Bauch zuletzt), Favoriten und Bekanntes bevorzugt.
     4.44 (Nutzerwunsch 26.12.: „nicht so viele verschiedene Übungen“): Bekanntes darf sich im Split wiederholen, erst mehr Sätze statt neuer Übung, höchstens 7 Übungen je Training, dazu eine für den Trizeps (4.45).
     Grenzen: ≤ 11 anteilige Sätze je Muskel und Einheit, Dauer ≤ Knopf „Normal“ bzw. Wunschdauer. Rein: ändert nichts am Profil. */
  function buildSplit(profile0, loc, n, opts) {
    opts = opts || {}; n = Math.max(1, Math.min(3, +n || 2));
    const profile = Object.assign({}, profile0, { weekN: null, settings: Object.assign({}, profile0.settings, { freq: n }) });
    const rnd = () => Math.random().toString(36).slice(2, 7); const goal = opts.goal || (profile.answers || {}).goal || 'muscle';
    const plan = { v: PLAN_VERSION, goal, locs: [loc], days: [], meso: { start: todayISO(), len: 6 }, next: 0, bal: true, restV: 3 };
    for (let i = 0; i < n; i++) plan.days.push({ id: 'd' + i + rnd(), key: 'C', name: (opts.first ? 'Ganzkörper ' : 'Training ') + 'ABC'[i], focus: 'full', off: false, slots: [] });
    const exOf = id => DB.byId[id] || ((profile.custom || []).find(e => e.id === id)); const used = new Set(); used.favN = {};
    const add = (o, e, k) => { for (const m of e.prim) o[m] = (o[m] || 0) + k; for (const m of e.sec || []) o[m] = (o[m] || 0) + k * 0.5; };
    const have = {}; let start = 0;
    if (opts.first) { const d = plan.days[0]; d.name = opts.first.name || d.name; start = 1;
      d.slots = JSON.parse(JSON.stringify(opts.first.slots.filter(sl => sl.ex && sl.ex[loc]))).map((sl, i) => Object.assign(sl, { id: 's' + i + rnd(), ex: { [loc]: sl.ex[loc] }, why: { [loc]: (sl.why || {})[loc] || [] }, locked: { [loc]: true } }));
      for (const sl of d.slots) { const e = exOf(sl.ex[loc]); if (e) { used.add(e.id); if (e.role !== 's' && e.role !== 'x') add(have, e, sl.sets); } if (sl.ss && !d.slots.some(o => o !== sl && o.ss === sl.ss)) delete sl.ss; } }
    const T = volTargets(profile, plan), skip = skipMuscles(profile), pm = prioMuscles(profile), eq = locEquip(profile, loc), fav = new Set(profile.favs || []), low = lowMuscles(profile), known = opts.known || new Set();
    const names = new Set(start ? [plan.days[0].name] : []); if (start) for (let i = start, k = 0; i < n; i++) { while (names.has('Ganzkörper ' + 'ABCDEF'[k])) k++; plan.days[i].name = 'Ganzkörper ' + 'ABCDEF'[k]; names.add(plan.days[i].name); }
    const open = plan.days.slice(start).map(d => ({ d, v: {}, picks: [], pats: {}, no: new Set() }));
    if (open.length) {
      const share = {}; for (const m in T) if (T[m] > 0 && !skip.has(m)) share[m] = Math.min(11, Math.max(0, T[m] - (have[m] || 0)) / open.length);
      const cap = timeCap(profile) || btnCaps(profile)[1]; const ctx = { profile, loc, eqSet: eq, used, dayUsed: new Set(), ab: abilities(profile.answers || {}), seed: 'split' };
      const R = goalRanges(goal) || {};
      const slotOf = (p, i) => { const r = p.ex.role === 'c' ? (i < 2 ? 'main' : 'sec') : p.ex.role === 'k' ? 'core' : 'iso'; return { id: 's' + i + rnd(), p: [p.ex.pat], r, sets: p.sets, rest: defaultRest(r, goal), rr: R[r] || null, ex: { [loc]: p.ex.id }, why: { [loc]: p.why }, locked: { [loc]: true } }; };
      const uses = {}, pulls = new Set(); // Zugrichtungen, die im Split schon vorkommen
      const sorted = o => { const ord = { c: 0, i: 1, k: 2 }; return o.picks.slice().sort((a, b) => (ord[a.ex.role] ?? 1) - (ord[b.ex.role] ?? 1) || pm.has(b.ex.prim[0]) - pm.has(a.ex.prim[0]) || a.k - b.k); };
      const time = o => dayTime(Object.assign({}, o.d, { slots: sorted(o).map(slotOf) }), loc, profile, plan);
      const pick = (o, m, comp) => { // beste Übung für Muskel m an diesem Tag; false = nichts Passendes oder keine Zeit
        let best = null;
        for (const e of allExercises(profile)) {
          if (e.prim[0] !== m || e.role === 's' || e.role === 'x' || e.kind === 'hold' || e.kind === 'int' || (comp && e.role !== 'c') || o.picks.some(p => p.ex.id === e.id) || !available(e, eq)) continue;
          const r = scoreExercise(e, { id: 'split', p: [e.pat], r: e.role === 'c' ? 'sec' : e.role === 'k' ? 'core' : 'iso', sets: 3 }, ctx); if (!r) continue;
          const mach = (e.eq || []).some(q => q === 'mach' || q === 'gcable' || q === 'cable');
          const sc = r.s + (fav.has(e.id) ? 3 : 0) + (known.has(e.id) ? 2 : 0) + (e.role === 'c' ? 1 : 0) + (loc === 'gym' && e.kind === 'load' ? 1.5 : 0) + (loc === 'gym' && mach ? 1 : 0) - (o.pats[e.pat] || 0) * 2.5 - (comp && (m === 'lats' || m === 'upperback') && pulls.has(e.pat) ? 6 : 0) // Rücken: im Split einmal rudern, einmal von oben ziehen
            - (used.has(e.id) ? (fav.has(e.id) || known.has(e.id) ? 2.5 : 5) + ((uses[e.id] || 0) > 1 ? 3 : 0) : 0)
            - (r.bad ? 4 : 0) - (e.role === 'c' && (e.eq || []).includes('bb') && e.pat === 'hinge' ? 2 : 0)
            - e.prim.concat(e.sec || []).filter(k => k !== m && (o.v[k] || 0) >= 9).length * 2;
          if (!best || sc > best.s) best = { ex: e, s: sc };
        }
        if (!best) return false; const e = best.ex; const lack = (share[m] || 0) - (o.v[m] || 0);
        const room = Math.min(...e.prim.map(k => 11 - (o.v[k] || 0)), ...(e.sec || []).map(k => (11 - (o.v[k] || 0)) * 2));
        let sets = Math.min(Math.floor(room), lack >= 5 && comp && !low.has(m) ? 4 : Math.max(comp && pm.has(m) ? 3 : 2, Math.min(3, Math.round(lack)))); if (sets < 2) return false;
        const p = { ex: e, sets, k: o.picks.length, why: [(fav.has(e.id) ? 'Dein Favorit, ' : '') + 'im Split für ' + DB.MUSCLES[m]] }; o.picks.push(p);
        while (p.sets > 2 && time(o) > cap) p.sets--;
        if (time(o) > cap) { o.picks.pop(); return false; }
        used.add(e.id); uses[e.id] = (uses[e.id] || 0) + 1; if (comp && (m === 'lats' || m === 'upperback')) { if (pulls.has(e.pat)) pulls.clear(); pulls.add(e.pat); } o.pats[e.pat] = (o.pats[e.pat] || 0) + 1; add(o.v, e, p.sets); return true;
      };
      const base = [['chest'], ['lats', 'upperback'], ['quads', 'hams', 'glutes']];
      for (const g of base) open.forEach((o, i) => { const ms = g.filter(m => T[m] > 0 && !skip.has(m)).sort((a, b) => ((share[b] - (o.v[b] || 0)) - (share[a] - (o.v[a] || 0))) || 0); const fv = m => T[m] > 0 && [...fav].some(id => { const e = exOf(id); return e && e.role === 'c' && e.prim[0] === m && !used.has(id) && available(e, eq); }); if (g[0] === 'quads') ms.sort((a, b) => fv(b) - fv(a)); for (const m of ms) if (pick(o, m, true)) break; });
      for (let guard = 0; guard < 40; guard++) { let any = false;
        for (const o of open) { 
          const gap = m => 1 - (o.v[m] || 0) / share[m] + (pm.has(m) ? 0.15 : 0) - (low.has(m) ? 0.3 : 0); // anteilig, damit Arme und Schultern nicht leer ausgehen
          const wk = k => (have[k] || 0) + open.reduce((t, q) => t + (q.v[k] || 0), 0); // „Wenig“-Muskeln: über die Woche reichen gut 60 % aus der Pflichtübung
          const m = Object.keys(share).filter(k => !o.no.has(k) && share[k] - (o.v[k] || 0) >= 1.5 && !(low.has(k) && k !== 'abs' && wk(k) >= T[k] * 0.6)).sort((a, b) => ((a === 'abs') - (b === 'abs')) || gap(b) - gap(a))[0];
          if (!m) continue; any = true;
          // 4.44: erst mehr Sätze an einer vorhandenen Übung (bis 4), dann erst eine weitere – höchstens 7 Übungen
          const q = o.picks.filter(p => p.ex.prim[0] === m && p.sets < 4).sort((a, b) => a.sets - b.sets)[0];
          if (q && ![...q.ex.prim, ...(q.ex.sec || [])].some(k => (o.v[k] || 0) >= 11)) { q.sets++; if (time(o) <= cap) { add(o.v, q.ex, 1); continue; } q.sets--; o.no.add(m); continue; }
          if (o.picks.length >= 7 || !pick(o, m, false)) o.no.add(m); }
        if (!any) break; }
      for (const o of open) o.d.slots = sorted(o).map(slotOf);
      for (const x of addTriceps(plan, profile, loc)) if (x.di >= start) plan.days[x.di].slots = x.slots;
    }
    return plan;
  }
  /* 4.45 (Nutzerwunsch 26.12.: „Trizeps ist gar nicht drin“): Drücken zählt den Trizeps schon voll mit, deshalb fehlte eine eigene Übung. Für jedes Training des Splits ohne
     direkte Trizepsübung: eine dazu (2 Sätze, vor dem Rumpf); passt die Zeit nicht, geben kleine Übungen je einen Satz ab (mind. 2). Rein: gibt [{di, slots, slot, ex}] zurück. */
  function addTriceps(plan, profile, loc) {
    const T = volTargets(profile, plan); if (!(T.triceps > 0) || skipMuscles(profile).has('triceps')) return []; const pm = prioMuscles(profile);
    const exOf = id => DB.byId[id] || ((profile.custom || []).find(e => e.id === id)); const exAt = sl => sl.ex && exOf(sl.ex[loc]); const cap = timeCap(profile) || btnCaps(profile)[1]; const out = [];
    plan.days.forEach((d, di) => {
      const E_ = d.slots.map(exAt).filter(Boolean); if (d.off || E_.length < 3 || E_.some(e => e.role === 'i' && e.prim[0] === 'triceps')) return;
      const ex = pickAdd({ days: [d] }, profile, loc, 'triceps', { iso: true }); if (!ex) return;
      const slots = d.slots.map(sl => Object.assign({}, sl)); const at = slots.findIndex(sl => sl.r === 'core' || sl.r === 'cond');
      const was = dayTime(d, loc, profile, plan), lim = Math.max(cap, was); 
      const slot = { id: 's' + Math.random().toString(36).slice(2, 9), p: [ex.pat], r: 'iso', sets: 2, rest: defaultRest('iso', plan.goal), rr: (goalRanges(plan.goal) || {}).iso || null, ex: { [loc]: ex.id }, why: { [loc]: ['eigene Übung für den Trizeps'] }, locked: { [loc]: true } };
      slots.splice(at < 0 ? slots.length : at, 0, slot);
      const time = () => dayTime(Object.assign({}, d, { slots }), loc, profile, plan);
      while (time() > lim) {
        const q = slots.map((sl, i) => ({ sl, i, e: exAt(sl) })).filter(x => x.e && x.e.role !== 'c' && x.e.role !== 's' && x.sl.sets > 2).sort((a, b) => b.sl.sets - a.sl.sets || pm.has(a.e.prim[0]) - pm.has(b.e.prim[0]) || b.i - a.i)[0];
        if (!q) return; q.sl.sets--; }
      out.push({ di, slots, slot, ex });
    });
    return out;
  }
  // Tin: eigene Ziele (z. B. schrittweise beim automatischen Anpassen), tol: erlaubte Abweichung bevor etwas geändert wird
  function balancePlan(plan0, profile, Tin, tol, opts) {
    profile = longTerm(profile); // 4.62: ein Plan gilt länger als diese Woche
    const plan = activeView(plan0); // 4.17: nur aktive Trainingstage anpassen
    opts = opts || {}; let added = 0;
    const loc = plan.place || mainLoc(plan, profile); const changes = [];
    const learned = !!(Tin || (plan.learn && plan.learn.T)); tol = tol != null ? tol : learned ? 1 : 2.5;
    const exOf = id => DB.byId[id] || ((profile.custom || []).find(e => e.id === id));
    const exAt = sl => sl.ex && exOf(sl.ex[loc]);
    const hit = (sl, m) => { const ex = exAt(sl); if (!ex || ex.role === 's' || ex.role === 'x') return 0; return ex.prim.includes(m) ? 1 : (ex.sec || []).includes(m) ? 0.5 : 0; };
    // 1) Skill-Übungen nur an 2 Tagen (gleichmäßig verteilt), außer von dir festgelegt
    const skillDays = {};
    plan.days.forEach((d, di) => d.slots.forEach(sl => { if (sl.r === 'skill') (skillDays[sl.skill || 'x'] = skillDays[sl.skill || 'x'] || []).push(di); }));
    for (const k in skillDays) {
      const ds = skillDays[k]; if (ds.length <= 2) continue;
      const keepD = new Set([ds[0], ds[Math.floor(ds.length / 2)]]);
      for (const di of ds) if (!keepD.has(di)) { const d = plan.days[di]; const rm = d.slots.filter(sl => sl.r === 'skill' && (sl.skill || 'x') === k && !(sl.locked && Object.values(sl.locked).some(Boolean))); d.slots = d.slots.filter(sl => !rm.includes(sl)); for (const sl of rm) { const ex = exAt(sl); changes.push((ex ? ex.name : 'Skill-Übung') + ' nur noch 2× pro Woche – aus ' + d.name + ' entfernt'); } }
    }
    const T = Object.assign({}, Tin || volTargets(profile, plan));
    // 2) Zu viel: über 15 Sätze → Sätze bei Ergänzung/Isolation kürzen (mind. 2 Sätze)
    for (let guard = 0; guard < 40; guard++) {
      const { week } = planVolume(plan, profile, loc);
      const over = Object.keys(T).filter(m => week[m] > Math.min(15.5, learned ? T[m] + tol : 99)).sort((a, b) => (week[b] - T[b]) - (week[a] - T[a]))[0];
      if (!over) break;
      let best = null;
      for (const d of plan.days) for (const sl of d.slots) {
        const h = hit(sl, over); if (!h || sl.sets <= 2 || (sl.r === 'main' && sl.sets <= 3) || sl.r === 'skill') continue;
        const ex = exAt(sl); const hurts = ex.prim.concat(ex.sec || []).some(m => m !== over && T[m] && week[m] - 1 < T[m] - 1);
        const v = h * 2 + (sl.r === 'iso' ? 1 : 0) - (hurts ? 3 : 0) + sl.sets * 0.1;
        if (!best || v > best.v) best = { sl, v, d };
      }
      if (!best) break;
      best.sl.sets -= 1; changes.push('−1 Satz ' + exAt(best.sl).name);
    }
    // 3) Zu wenig: erst vorhandene Übungen +1 Satz, sonst neue Übung an einem passenden Tag
    for (let guard = 0; guard < 30; guard++) {
      const { week, perDay } = planVolume(plan, profile, loc);
      const under = Object.keys(T).filter(m => week[m] < T[m] - tol).sort((a, b) => (week[a] - T[a]) - (week[b] - T[b]))[0];
      if (!under) break;
      const direct = [];
      const full = m2 => m2 !== under && T[m2] != null && week[m2] + 1 > T[m2]; // anderer Hauptmuskel schon am Ziel (z. B. Muskelkater-Deckel)
      // 4.11: Tagesdeckel (opts.maxDay Sätze, ≈ 2 h mit deinen Pausen) – mehr Volumen nur, solange die Einheit nicht zu lang wird
      const dSets = d => d.slots.reduce((a, y) => a + (exAt(y) ? y.sets : 0), 0); const roomD = (d, k) => (opts.maxDay == null || dSets(d) + k <= opts.maxDay) && timeRoom(d, k, profile, plan);
      plan.days.forEach((d, di) => d.slots.forEach(sl => { if (hit(sl, under) === 1 && roomD(d, 1) && sl.sets < (sl.r === 'core' && timeCap(profile) ? 3 : sl.r === 'iso' || sl.r === 'core' ? 4 : 5) /* 4.47.1: Wunschdauer – Bauch nie mit Restzeit auf 4 Sätze, während Grundübungen 2 haben */ && sl.r !== 'skill' && perDay[di][under] < 8 && !(learned && exAt(sl).prim.some(full))) direct.push({ sl, d }); }));
      direct.sort((a, b) => a.sl.sets - b.sl.sets);
      if (direct.length && week[under] >= T[under] - 6) { direct[0].sl.sets += 1; changes.push('+1 Satz ' + exAt(direct[0].sl).name); continue; }
      // neue Übung
      const want = LOWER.includes(under) ? ['lower', 'full'] : under === 'abs' ? ['lower', 'full', 'upper'] : ['upper', 'full'];
      const pat = VOL_PAT[under];
      // Volle Tage: eine Übung ersetzen, deren Muskeln auch ohne sie (fast) im Ziel bleiben
      const gap = T[under] - week[under];
      const spare = (d) => {
        let best = null;
        for (const y of d.slots) {
          if (y.r === 'main' || y.r === 'skill' || y.bal || (y.locked && Object.values(y.locked).some(Boolean))) continue;
          const ex = exAt(y); if (!ex) continue;
          // danach darf kein anderer Muskel schlechter dastehen als jetzt der fehlende
          const worst = Math.max(0, ...ex.prim.filter(m => T[m]).map(m => T[m] - (week[m] - y.sets)));
          if (worst <= gap - 2 && (!best || worst < best.v)) best = { y, v: worst };
        }
        return best && best.y;
      };
      const cands = plan.days.map((d, di) => ({ d, di, sp: d.slots.length >= MAX_EX ? spare(d) : null })).filter(x => want.includes(x.d.focus) && roomD(x.d, 3) && (x.d.slots.length < MAX_EX || x.sp) && !x.d.slots.some(sl => sl.p && sl.p.includes(pat)) && perDay[x.di][under] < 6).sort((a, b) => (a.sp ? 1 : 0) - (b.sp ? 1 : 0) || a.d.slots.length - b.d.slots.length);
      // 4.13 (Nutzerwunsch 21.12.): zweite Übung nur, wenn sie Sinn macht – erst bekommt die vorhandene Übung Sätze (bis 5, Isolation 4); neu nur, wenn sie voll ist (> 5 Sätze je Muskel und Einheit nötig)
      if (direct.length) { direct[0].sl.sets += 1; changes.push('+1 Satz ' + exAt(direct[0].sl).name); continue; }
      if (opts.maxNew != null && added >= opts.maxNew) { if (direct.length) { direct[0].sl.sets += 1; changes.push('+1 Satz ' + exAt(direct[0].sl).name); continue; } T[under] = 0; continue; }
      if (!cands.length) { if (direct.length) { direct[0].sl.sets += 1; changes.push('+1 Satz ' + exAt(direct[0].sl).name); continue; } T[under] = 0; continue; }
      const d = cands[0].d;
      if (cands[0].sp) { const y = cands[0].sp; d.slots = d.slots.filter(z => z !== y); changes.push('Ersetzt: ' + exAt(y).name); } const role = pat === 'core' ? 'core' : pat === 'hpull' ? 'sec' : 'iso';
      const sl = S([pat], role, { sets: 3, rest: defaultRest(role, plan.goal), rr: goalRanges(plan.goal || 'muscle')[role] || null, id: 's' + Math.random().toString(36).slice(2, 8), ex: {}, why: {}, bal: true });
      let ok = false;
      for (const l of (plan.locs || [loc])) {
        const used = new Set(); plan.days.forEach(x => x.slots.forEach(y => y.ex && y.ex[l] && used.add(y.ex[l])));
        const best = rankFor(sl, { profile, loc: l, eqSet: locEquip(profile, l), used, dayUsed: new Set(d.slots.map(y => y.ex && y.ex[l]).filter(Boolean)), ab: abilities(profile.answers || {}), seed: d.id + sl.id }, 8).filter(x => !(learned && x.ex.prim.some(full)))[0];
        if (best) { sl.ex[l] = best.ex.id; sl.why[l] = ['Ergänzt dein Wochenvolumen für ' + DB.MUSCLES[under]].concat(best.reasons.slice(0, 1)); if (l === loc) ok = true; }
      }
      if (!ok) { T[under] = 0; continue; }
      const ci = d.slots.findIndex(y => y.r === 'core' || y.r === 'cond'); if (ci >= 0) d.slots.splice(ci, 0, sl); else d.slots.push(sl);
      added++; changes.push('Neu: ' + exOf(sl.ex[loc]).name + ' (' + d.name + ')');
    }
    plan0.bal = 1;
    return changes;
  }

  /* ================= Volumen lernen (3.19, Nutzerwunsch 18.11.: Regeneration ist der Engpass) =================
     Pro Muskel jede Woche: Leistungstrend (beste Satz-Leistung je Einheit, letzte 6 Wochen, %/Woche) + Muskelkater nach
     dem Training (Formwerk) + Erholung (Formwerk rec7/rec28) + Wochen-Check-in → Wochenziel in Sätzen anpassen.
       stärker, kaum Muskelkater, gut erholt → +1 · gleich, kaum Muskelkater, gut erholt → +1 (Reiz zu klein)
       schwächer + viel Muskelkater oder schlecht erholt → −2 · gleich + viel Muskelkater → −1
       schwächer trotz guter Erholung → halten (eher Diät/Schlaf) · zu wenig Daten → halten
     Grenzen 6–15 (bei dauerhaft niedriger Erholung 12), höchstens ±2 pro Woche. Reserve (RIR) je Plan: +1, wenn die Erholung
     schlecht ist oder mehrere Muskeln schwächer werden; zurück auf 0, wenn alles gut läuft. */
  const FW_G = { brust: ['chest'], lat: ['lats'], trapez: ['upperback'], ruecken: ['lats', 'upperback'], schultern: ['sdelt', 'rdelt'], bizeps: ['biceps'], trizeps: ['triceps'], vorn: ['quads'], hinten: ['glutes', 'hams'], waden: ['calves'], rumpf: ['abs'] };
  function learnVolume(plan, profile, ctx) {
    profile = longTerm(profile); // 4.62: eine Woche „Wenig Zeit“ senkt gelernte Ziele nicht dauerhaft (18 → 12, danach nur wieder 16) und beendet keinen laufenden Test
    ctx = ctx || {}; const fw = ctx.fw || null; const ws = ctx.workouts || (WK && WK()) || [];
    const L = plan.learn || {}; const T0 = volTargets(profile, plan, true); const def = volTargets(profile);
    const exOf = id => DB.byId[id] || ((profile.custom || []).find(e => e.id === id));
    // 4.10 (Nutzerwunsch 20.12.: „immer lernen – egal ob 1×, 2× oder 3× pro Woche“): Fenster nach EINHEITEN statt Kalender –
    // mindestens 42 Tage, reicht das nicht für 6 Einheiten, weiter zurück bis zur 6.-letzten Einheit (höchstens 120 Tage).
    const atLoc = ws.filter(w => !plan.place || !w.loc || w.loc === plan.place).sort((a, b) => (a.date < b.date ? -1 : 1));
    const d42 = todayISO(new Date(Date.now() - 42 * 864e5)), d120 = todayISO(new Date(Date.now() - 120 * 864e5));
    const d6 = atLoc.length >= 6 ? atLoc[atLoc.length - 6].date : (atLoc[0] ? atLoc[0].date : d42);
    const since = d6 < d42 ? (d6 > d120 ? d6 : d120) : d42;
    const recent = atLoc.filter(w => w.date >= since);
    const sessM = (m, from) => new Set(recent.filter(w => w.date > (from || '') && (w.exercises || []).some(e => { const ex = exOf(e.exId); return ex && ex.prim.includes(m) && (e.sets || []).some(q => q.done !== false); })).map(w => w.date)).size;
    // Leistungstrend je Übung → je Muskel (gewichtet nach Zahl der Einheiten)
    const series = {};
    const fl = wFlags(ws); // 4.51: leichtere Wochen, reduzierte Tage und Wiedereinstieg sind kein Leistungsabfall – nur vergleichbare Einheiten zählen (wie beim Plateau-Finder)
    for (const w of recent) for (const e of w.exercises || []) {
      const ex = exOf(e.exId); if (!ex || ex.kind === 'int') continue;
      const b = sessionBest(ex, e, w.bw); if (!(b > 0)) continue; const f = fl.get(w) || {};
      (series[e.exId] = series[e.exId] || []).push({ d: w.date, b, x: f.deload || f.reduced || e.rd ? 2 : f.reentry || f.aborted ? 1 : 0 });
    }
    for (const id in series) series[id] = series[id].filter(x => x.x < 2);
    const exTrend = a => { const c0 = a.filter(x => !x.x); if (c0.length >= 3) a = c0; if (a.length < 2) return null; const days = (new Date(a[a.length - 1].d) - new Date(a[0].d)) / 864e5; if (days < 5) return null;
      const h = Math.ceil(a.length / 2); const m1 = a.slice(0, h).reduce((t, x) => t + x.b, 0) / h, m2 = a.slice(-h).reduce((t, x) => t + x.b, 0) / h;
      return (m2 - m1) / m1 * 100 / Math.max(1, days * (a.length > 2 ? 0.5 : 1) / 7); };
    const got28 = weeklyMuscleSets(ws, todayISO(new Date(Date.now() - 27 * 864e5))); // Sätze der letzten 28 Tage je Muskel
    const trendOf = from => { // Leistungstrend je Muskel (%/Woche) aus den Einheiten ab `from`
      const tr = {}, trN = {};
      for (const id in series) {
        const a = series[id].filter(x => !from || x.d >= from); const ex = exOf(id); const pct = exTrend(a); if (pct == null) continue;
        for (const m of ex.prim) if (VOL_T[m]) { tr[m] = (tr[m] || 0) + pct * a.length; trN[m] = (trN[m] || 0) + a.length; }
      }
      return { tr, trN };
    };
    const { tr, trN } = trendOf(null);
    // 4.7: Reserve eingehalten? Anteil der Sätze je Muskel mit Reserve ≤ 3 (fehlende Angabe zählt als ok)
    const rirOk = {}, rirN = {};
    for (const w of recent) for (const e of w.exercises || []) { const ex = exOf(e.exId); if (!ex) continue; for (const s0 of e.sets || []) { if (s0.done === false) continue; for (const m of ex.prim) { rirN[m] = (rirN[m] || 0) + 1; if (!(s0.rir >= 4)) rirOk[m] = (rirOk[m] || 0) + 1; } } }
    const today = todayISO();
    const ck = (profile.checkins || []).filter(c => c.week >= todayISO(new Date(Date.now() - 14 * 864e5))).slice(-1)[0] || null;
    const rec7 = fw && fw.rec7 != null ? fw.rec7 : null, rec28 = fw && fw.rec28 != null ? fw.rec28 : null;
    const poor = (rec7 != null && rec7 < 45) || !!(ck && ck.score >= 2.5);
    const good = (rec7 == null || rec7 >= 60) && !(ck && ck.score >= 1.5);
    const hi = rec28 != null && rec28 < 55 ? 12 : 15, lo = 6;
    const pre = preSignals(profile, ws, todayISO(), exOf); // 4.49: Antworten vor dem Training – ab 2 Antworten je Muskel maßgeblich, eine einzelne senkt nie (höchstens „bleibt“)
    const one = new Set(); // Muskeln, für die nur eine einzige Antwort vorliegt – die ändert nie die Satzzahl, auch nicht den Rückweg nach oben (4.60)
    const soreOf = m => {
      for (const g in FW_G) if (FW_G[g].includes(m) && pre.soreN[g] >= 2) return pre.sore[g];
      let v = null; if (fw && fw.sore) for (const g in FW_G) if (FW_G[g].includes(m) && fw.sore[g] != null && (fw.soreN || {})[g] >= 1) { v = fw.sore[g]; break; }
      if (v == null) for (const g in FW_G) if (FW_G[g].includes(m) && pre.soreN[g] === 1) { one.add(m); return Math.min(2.9, pre.sore[g]); }
      return v;
    };
    const planned = planVolume(plan, profile, plan.place || undefined).week;
    // 3.24 (Auftrag 19.11.): +1, wenn 2 Wochen in Folge gute Erholung UND Leistung steigt · −1, wenn Erholung oft gelb/rot · Grenzen 10–20
    const wk = (fw && fw.weeks) || null; const goodBoth = !!(wk && wk.length >= 2 && wk[0].good && wk[1].good); const oftenBad = !!(wk && wk[0] && wk[0].bad >= 4);
    const T = {}, why = {}; const hi20 = 20; const effM = effortOf(profile) === 'eff';
    const exp = JSON.parse(JSON.stringify(L.exp || {})), ref = Object.assign({}, L.ref || {}), expEnd = Object.assign({}, L.expEnd || {}); let nExp = Object.keys(exp).length;
    // 3.42 (Nutzerwunsch 10.12.: „schaffe ich alles → mehr, schaffe ich nicht alles oder Muskelkater → weniger“): geplante gegen gemachte Sätze der letzten 3 Einheiten (workout.pl)
    const cP = {}, cD = {}; for (const w of recent.filter(w => Array.isArray(w.pl)).slice(-3)) for (const [id, ps, ds] of w.pl) { const ex = exOf(id); if (!ex || !(ps > 0)) continue; for (const m of ex.prim) { if ((L.dn || {})[m] && w.date <= L.dn[m]) continue; /* 4.60: was schon zu einer Senkung geführt hat, zählt nicht noch einmal */ cP[m] = (cP[m] || 0) + ps; cD[m] = (cD[m] || 0) + Math.min(ps, ds || 0); } }
    const comp = m => cP[m] >= 4 ? cD[m] / cP[m] : null;
    const skipM = skipMuscles(profile); const prioM = prioMuscles(profile); const lowM = lowMuscles(profile);
    const order = Object.keys(VOL_T).sort((a, b) => prioM.has(b) - prioM.has(a));
    const dn = Object.assign({}, L.dn || {}), expNo = Object.assign({}, L.expNo || {}), bk = Object.assign({}, L.bk || {}), bx = Object.assign({}, L.bx || {}); /* 4.61: bk = zuletzt wieder 1 Satz hoch am, bx = das war zu viel am · 4.60: dn = zuletzt gesenkt am, expNo = Test „+1 Satz“ ohne Wirkung am */ const low = {}; const lowP = L.low || {}; // 4.13: Muskeln, deren Ziel wegen schlechter Erholung unter dem optimalen Bereich liegt
    const flo = m => effM ? 10 : prioM.has(m) ? 16 : 12; // 4.11: Lernen bleibt im optimalen Bereich (normal 12–20, Priorität 16–20) // 4.10: priorisierte Muskeln bekommen die Test-Plätze zuerst
    for (const m of order) {
      if (skipM.has(m)) { T[m] = 0; why[m] = 'Nicht trainieren (Einstellung)'; continue; }
      if (lowM.has(m)) { T[m] = LOW_SETS; why[m] = 'Wenig (Einstellung)'; delete exp[m]; continue; }
      const cur = T0[m]; const t = trN[m] >= 2 ? tr[m] / trN[m] : null;
      const tt = t == null ? '' : (t >= 0 ? 'Kraft +' : 'Kraft −') + Math.abs(Math.round(t * 10) / 10).toString().replace('.', ',') + ' %/Woche';
      let d = 0, txt, startExp = false, hold = false; const busy = (got28[m] || 0) / 4 >= 0.7 * cur; // 4.51: nur wer das Ziel annähernd trainiert, kann sich daran übernehmen
      const c = comp(m), so = soreOf(m); const fresh = !dn[m] || sessM(m, dn[m]) >= 2; const soft = !!ctx.soreSoft && !(t != null && t <= -0.5) && !(c != null && c < 0.9);
      if (oftenBad && busy) { d = -1; txt = 'Erholung oft gelb/rot → 1 Satz weniger'; }
      else if (c != null && c < 0.75) { d = -1; txt = 'Geplante Sätze oft nicht geschafft (' + Math.round(c * 100) + ' %) → 1 Satz weniger'; }
      else if (so != null && so >= 3 && soft) txt = 'Oft starker Muskelkater, aber die Leistung hält – Ziel bleibt'; // 4.53 (Nutzerfreigabe 29.12., nur für ihn): Muskelkater allein sagt nichts über zu viel Volumen (kommt nach Pausen und Ungewohntem)
      else if (so != null && so >= 3) { d = -1; txt = 'Nach dem Training meist starker Muskelkater → 1 Satz weniger'; }
      else if (pre.high(m) && !(t != null && t >= 1)) { d = -1; txt = 'Menge war dir zuletzt zu viel → 1 Satz weniger'; }
      else if (oftenBad) { hold = true; txt = 'Erholung oft gelb/rot, aber noch deutlich unter dem Wochenziel trainiert → Ziel bleibt'; }
      else if (so != null && so >= 2) { hold = !soft && !one.has(m); txt = 'Noch spürbarer Muskelkater – Ziel bleibt'; }
      else if (pre.lastHigh(m) && !exp[m]) { hold = pre.high2(m); txt = 'Menge war dir zuletzt zu viel – Ziel bleibt'; }
      else if (c != null && c < 0.9) { hold = true; txt = 'Noch nicht alle Sätze geschafft – Ziel bleibt'; }
      else if (exp[m]) { // 4.7: laufendes Experiment „+1 Satz“ · 4.10: nachkontrollieren nach ≥ 3 Einheiten mit dem Muskel (und ≥ 10 Tagen), egal wie viele Wochen
        const x = exp[m]; const days = (new Date(today) - new Date(x.start)) / 864e5;
        const n3 = sessM(m, todayISO(new Date(new Date(x.start + 'T12:00:00').getTime() - 864e5)));
        if (cur !== x.to) { delete exp[m]; nExp--; txt = 'Ziel wurde geändert – Experiment beendet'; }
        else if (days < 10 || n3 < 3) txt = 'Test läuft: ' + x.to + ' Sätze, ' + n3 + ' von 3 Einheiten – danach Ergebnis';
        else {
          const tn = trendOf(x.start).tr[m] != null ? trendOf(x.start).tr[m] / Math.max(1, trendOf(x.start).trN[m]) : null;
          if (tn != null && tn > x.base + 0.5) { ref[m] = x.to; delete exp[m]; nExp--; expEnd[m] = today; txt = '+1 Satz wirkt – Ziel bleibt bei ' + x.to; }
          else { d = x.from - cur; delete exp[m]; nExp--; expEnd[m] = expNo[m] = today; txt = '+1 Satz brachte nichts → zurück auf ' + x.from; }
        }
      }
      else if (t != null && t >= 1) txt = 'Fortschritt – Volumen bleibt';
      else if (t == null) txt = 'Noch zu wenig Daten – Ziel bleibt';
      else if (t > -1 && (goodBoth || (rec7 != null && rec7 >= 55) || (rec7 == null && pre.low(m))) && c != null && c >= 0.9 && trN[m] >= 3 && (rirN[m] > 0 ? rirOk[m] / rirN[m] >= 0.7 : true) && nExp < 2 && !(ctx.platM && ctx.platM.has(m)) /* 4.60: läuft dort schon eine Plateau-Änderung, nichts Zweites */ && !(expNo[m] && (new Date(today) - new Date(expNo[m])) / 864e5 < 56) /* 4.60: brachte der Test nichts, erst nach 8 Wochen wieder (vorher alle paar Wochen +1/−1) */ && !(expEnd[m] && (sessM(m, expEnd[m]) < 2 || (new Date(today) - new Date(expEnd[m])) / 864e5 < 14))) { d = 1; txt = (pre.low(m) ? 'Menge war dir zu wenig, Stillstand' : 'Stillstand bei guter Erholung') + ' → Test: 1 Satz mehr für 3 Wochen'; startExp = true; } // 4.38: nach einem Test mindestens 14 Tage Ruhe, sonst pendelt die Satzzahl bei 3 Einheiten pro Woche
      else if (t > -1 && !goodBoth && !(rec7 != null && rec7 >= 55) && !(rec7 == null && pre.low(m))) txt = 'Erholung noch nicht gut genug für mehr – Ziel bleibt';
      else if (t > -1 && expNo[m] && (new Date(today) - new Date(expNo[m])) / 864e5 < 56) txt = '1 Satz mehr brachte zuletzt nichts – Ziel bleibt';
      else txt = 'Leistung fällt oder Voraussetzung fehlt – Ziel bleibt';
      if (d < 0 && !fresh && !/^\+1 Satz brachte/.test(txt)) { d = 0; hold = true; txt = 'Schon gesenkt – erst nach 2 weiteren Trainings neu bewertet'; } // 4.60: dieselben Trainings senken nicht Woche für Woche weiter
      const capE = effortOf(profile) === 'eff' ? (prioM.has(m) ? 12 : 10) : hi20; if (d > 0 && cur >= capE) { d = 0; txt = '80/20 erreicht (' + capE + ' Sätze) – mehr bringt kaum noch etwas'; }
      if (d < 0 && cur <= flo(m)) txt += ' – bleibt im optimalen Bereich, Erholung regelt die Tagesanpassung';
      // 4.13 (Nutzerwunsch 21.12.: „goldene Mitte – so viel Volumen, wie ich regenerieren kann“): schlechte Erholung (oft gelb/rot, Sätze nicht geschafft, starker Muskelkater)
      // darf das Ziel bis 10 (Priorität 12, 80/20 8) senken; ist die Erholung wieder gut, geht es Woche für Woche um 1 zurück in den optimalen Bereich.
      const recDown = d < 0 && /Erholung oft|nicht geschafft|Muskelkater|zu viel/.test(txt || ''); const lowF = effM ? 8 : prioM.has(m) ? 12 : 10;
      // 4.61: War der letzte Schritt zurück nach oben gleich wieder zu viel (Senkung binnen 6 Wochen), bleibt es 8 Wochen dort – vorher ging es bei dauerhaft knapper Erholung alle paar Wochen 1 Satz rauf und wieder runter
      if (!recDown && !hold && cur < flo(m) && bx[m] && (new Date(today) - new Date(bx[m])) / 864e5 < 56) { hold = true; txt = (txt || '').replace(/ – (Ziel|Volumen) bleibt$/, '') + ' · 1 Satz mehr war zuletzt zu viel – bleibt vorerst bei ' + cur; }
      else if (!recDown && !hold && cur < flo(m) && dn[m] && (new Date(today) - new Date(dn[m])) / 864e5 < 21) { hold = true; txt = (txt || '').replace(/ – (Ziel|Volumen) bleibt$/, '') + ' · gerade erst gesenkt – bleibt mindestens 3 Wochen bei ' + cur; } // 4.61: nicht eine Woche runter und die nächste wieder hoch
      const floorNow = recDown ? lowF : hold ? Math.min(flo(m), Math.max(lowF, cur)) : Math.min(flo(m), Math.max(lowF, cur + 1));
      if (recDown && cur <= flo(m)) txt = txt.replace(/ – bleibt im optimalen Bereich, Erholung regelt die Tagesanpassung$/, '') + ' (Untergrenze bei schlechter Erholung ' + lowF + ')';
      let nv = Math.max(floorNow, Math.min(capE, cur + d));
      if (startExp) { if (nv > cur) { exp[m] = { from: cur, to: nv, start: today, base: Math.round(t * 100) / 100 }; nExp++; } }
      if (cur < flo(m) && !recDown && !hold) txt = nv > cur ? txt.replace(/( – Ziel bleibt| – Volumen bleibt)$/, '') + ' · Erholung reicht wieder → zurück Richtung ' + flo(m) + ' Sätze' : txt + ' · Untergrenze ' + flo(m) + ' Sätze';
      if (recDown && nv < cur) { dn[m] = today; if (bk[m] && (new Date(today) - new Date(bk[m])) / 864e5 < 42) bx[m] = today; } else if (nv > cur && cur < flo(m)) bk[m] = today;
      T[m] = nv; why[m] = [tt, txt].filter(Boolean).join(' · '); if (nv < flo(m) && (recDown || cur < flo(m) && lowP[m])) low[m] = 1; // 4.13: nur echte Senkung wegen Erholung darf unter dem optimalen Bereich bleiben
    }
    let downs = 0; for (const id in series) { const p1 = exTrend(series[id]); if (p1 != null && p1 <= -1) downs++; } // 4.51: fallende ÜBUNGEN zählen, nicht Muskeln (Bankdrücken + Rudern allein ergaben schon 3)
    let rir = L.rir || 0; const rirWas = rir;
    if (poor || downs >= 3) rir = Math.min(1, rir + 1); else if (good && downs <= 1) rir = Math.max(0, rir - 1);
    const notes = [];
    if (rec7 != null) notes.push('Erholung 7 Tage ' + rec7 + ' %' + (rec28 != null ? ', 28 Tage ' + rec28 + ' %' : ''));
    if (ck) notes.push('Wochen-Check-in: ' + (ck.score >= 2.5 ? 'erschöpft' : ck.score <= -2 ? 'fit' : 'normal'));
    if (rir !== rirWas) notes.push(rir > rirWas ? 'Reserve +1 Wdh. (mehr Puffer zum Erholen)' : 'Reserve wieder normal');
    return { T, why, rir, rirWas, notes, def, n: recent.length, exp, ref, expEnd, low, dn, expNo, bk, bx };
  }

  function fillDay(day, loc, profile, ab, used, di) {
    ab = ab || abilities(profile.answers || {});
    used = used || new Set();
    const dayUsed = new Set();
    const eqSet = locEquip(profile, loc);
    for (const sl of day.slots) {
      sl.ex = sl.ex || {}; sl.why = sl.why || {};
      if (sl.ex[loc] && sl.locked && sl.locked[loc]) { dayUsed.add(sl.ex[loc]); continue; }
      const ctx = { profile, loc, eqSet, used, dayUsed, ab, seed: day.id + sl.id };
      const best = rankFor(sl, ctx, 1)[0];
      if (best) { sl.ex[loc] = best.ex.id; sl.why[loc] = best.reasons; dayUsed.add(best.ex.id); used.add(best.ex.id); if ((profile.favs || []).includes(best.ex.id)) { used.favN = used.favN || {}; used.favN[best.ex.id] = (used.favN[best.ex.id] || 0) + 1; } }
      else { sl.ex[loc] = null; }
    }
    day.slots = day.slots.filter(sl => Object.values(sl.ex).some(Boolean));
  }

  /* ================= Zeit anpassen: Einheit kürzer / länger =================
     Kürzer: unwichtigste Übungen weglassen (nie die letzte für eine Muskelgruppe, nie Grundübungen),
             die Sätze der wegfallenden Muskeln auf verwandte Übungen verteilen (+1 Satz), kürzere Pausen.
     Länger: 1–2 passende Zusatzübungen (Prioritäten zuerst), etwas mehr Pause bei schweren Übungen. */
  const KEEP = { main: 5, skill: 4, sec: 3, iso: 2, core: 1, cond: 0 };
  const EXTRA_PAT = { upper: ['side', 'rear', 'biceps', 'triceps', 'fly', 'latiso'], lower: ['calf', 'hamcurl', 'glute', 'quadiso', 'core'], full: ['side', 'rear', 'biceps', 'triceps', 'calf', 'core'] };
  const r5 = x => Math.round(x / 5) * 5;
  /* 4.38 (gefunden mit echten Daten): Muskeln/Stellen, für die heute nichts Zusätzliches kommt – jeder Muskelkater, jeder Schmerz (wie bei den Vorschlägen im Startfenster) */
  function avoidOf(rd) {
    rd = splitSore(rd); const m = []; for (const g in (rd && rd.sore) || {}) if (rd.sore[g] >= 1) m.push(...(ADJ_G[g] || []));
    return { m, inj: ((rd && rd.pain) || []).filter(p => +p.lvl >= 1 && p.inj).map(p => p.inj) };
  }
  function timePlan(day, loc, delta, profile, plan, avoid) {
    avoid = avoid || day._avoid || { m: [], inj: [] }; const skipX = skipMuscles(profile);
    const extraOk = ex => !ex.prim.some(m => avoid.m.includes(m)) && !painOf(ex).some(t => avoid.inj.includes(t)) && !skipX.has(ex.prim[0]); // auch nie für „Nicht trainieren“
    const exOf = id => DB.byId[id] || ((profile && profile.custom) || []).find(e => e.id === id);
    const groupsOf = ex => Object.keys(DB.GROUPS).filter(g => ex.prim.some(m => DB.GROUPS[g].includes(m)));
    let items = day.slots.filter(sl => sl.ex[loc] && exOf(sl.ex[loc])).map(sl => ({ slot: sl, ex: exOf(sl.ex[loc]), role: slotRole(sl, exOf(sl.ex[loc])), sets: sl.sets, rest: sl.rest, boost: 0, factor: 1 }));
    const out = { delta, removed: [], boosted: [], added: [], notes: [] };
    const favs = (profile && profile.favs) || []; const prioS = prioMuscles(profile), lowS = lowMuscles(profile);
    // echte Satzzahl wie im Training (prescription: harte Woche +1, Anpassungen) – sonst rechnen die Deckel je Muskel zu niedrig (3.46, gefunden von tools/sanity.js)
    const setsOf = x => { if (x.one) return 1; if (!x.slot) return x.sets; try { return prescription(x.slot, x.ex, profile, plan).sets; } catch (e) { return x.sets; } };
    if (delta < 0) {
      for (let n = 0; n < -delta && items.length > 3; n++) {
        const cover = {}; for (const it of items) { const m = it.ex.prim[0]; cover[m] = (cover[m] || 0) + 1; } // 4.50: je Muskel statt je Gruppe („Arme“) – sonst deckte Bankdrücken den Trizeps ab
        const cand = items.filter(it => it.role !== 'main').map(it => ({ it, v: KEEP[it.role] + (cover[it.ex.prim[0]] >= 2 ? 0 : 3) + (prioS.has(it.ex.prim[0]) ? 3 : lowS.has(it.ex.prim[0]) ? -4 : 0) + (favs.includes(it.ex.id) ? 0.5 : 0) - ((day._sat || {})[it.ex.prim[0]] || 0) })).sort((a, b) => a.v - b.v)[0];
        if (!cand) break;
        items = items.filter(x => x !== cand.it); out.removed.push(cand.it);
      }
      // 3.42: Übung mit „1 Satz Dropsatz/Myo-Reps statt streichen“ (slot.keep1, Startfenster) bleibt mit 1 Satz an ihrer Stelle
      const back = out.removed.filter(r => r.slot && r.slot.keep1); if (back.length) { const pos = it => day.slots.indexOf(it.slot); for (const r of back) { r.one = true; items.push(r); } items.sort((a, b) => pos(a) - pos(b)); out.removed = out.removed.filter(r => !back.includes(r)); }
      // 3.46: Ersatz-Satz nur, wenn kein Muskel dadurch über ≈ 11 anteilige Sätze in dieser Einheit kommt (Remmert/Pelland 2025; gefunden von tools/sanity.js)
      const fits = c => { const v = {}; for (const x of items) { const k = setsOf(x) + (x.one ? 0 : (x.boost || 0)) + (x === c ? 1 : 0); for (const m of x.ex.prim) v[m] = (v[m] || 0) + k; for (const m of x.ex.sec || []) v[m] = (v[m] || 0) + k / 2; } return c.ex.prim.concat(c.ex.sec || []).every(m => v[m] <= 11); };
      for (const rm of out.removed) {
        if (lowS.has(rm.ex.prim[0])) continue; // 4.50: kein Ersatz-Satz für „Wenig“-Muskeln
        const gs = groupsOf(rm.ex);
        const pick = items.filter(it => it.boost === 0 && !lowS.has(it.ex.prim[0]) && (it.role === 'main' || it.role === 'sec' || it.role === 'iso') && groupsOf(it.ex).some(g => gs.includes(g)) && it.sets + 1 <= (it.role === 'iso' ? 4 : 5) && fits(it))
          .sort((a, b) => (KEEP[b.role] - KEEP[a.role]) || (a.sets - b.sets))[0];
        if (pick) { pick.boost = 1; out.boosted.push(pick); }
      }
      const f = delta <= -2 ? { main: 1, sec: 0.9, iso: 0.7, core: 0.7 } : { main: 1, sec: 0.95, iso: 0.8, core: 0.8 }; // Grundübungen: Pause bleibt (3.15)
      for (const it of items) it.factor = f[it.role] || 0.8;
    } else if (delta > 0) {
      const focus = day.focus || 'full';
      const pats = []; for (const g of prioGroups(profile)) { const ps = PRIO_SLOTS[g]; if (ps && ps.focus.includes(focus)) pats.push(...ps.p); }
      pats.push(...(EXTRA_PAT[focus] || EXTRA_PAT.full));
      const have = new Set(items.map(it => it.ex.pat)); const used = items.map(it => it.ex.id);
      const isoSets = (items.find(it => it.role === 'iso') || {}).sets || 3;
      for (const pat of pats) {
        if (out.added.length >= delta) break;
        if (have.has(pat)) continue;
        const role = ['hpull', 'hpush', 'lunge'].includes(pat) ? 'sec' : pat === 'core' ? 'core' : 'iso';
        const best = alternatives(S([pat], role), loc, profile, used).find(x => extraOk(x.ex));
        if (!best || best.s <= -10) continue;
        // 3.43 (Trainingslehre): Extra-Übung nur, wenn kein Muskel dadurch über ≈ 11 anteilige Sätze in dieser Einheit kommt
        { const n = role === 'sec' ? 3 : isoSets; const v = {}; for (const x of items) { const k = setsOf(x) + (x.boost || 0); for (const m of x.ex.prim) v[m] = (v[m] || 0) + k; for (const m of x.ex.sec || []) v[m] = (v[m] || 0) + k / 2; }
          if (best.ex.prim.some(m => (v[m] || 0) + n > 11) || (best.ex.sec || []).some(m => (v[m] || 0) + n / 2 > 11)) continue; }
        have.add(pat); used.push(best.ex.id);
        const it = { slot: null, ex: best.ex, role, sets: role === 'sec' ? 3 : isoSets, rest: role === 'sec' ? 165 : role === 'core' ? 90 : 120, boost: 0, factor: 1, spec: S([pat], role) };
        items.push(it); out.added.push(it);
      }
      for (const it of items) if (it.role === 'main' || it.role === 'sec') it.factor = 1.15;
    }
    out.items = items;
    out.minutes = Math.round(6 + items.reduce((t, it) => t + (it.sets + it.boost) * (0.8 + r5(it.rest * it.factor) / 60), 0));
    const names = a => a.map(x => x.ex.name).join(', ');
    if (out.removed.length) out.notes.push('Weggelassen: ' + names(out.removed));
    if (out.boosted.length) out.notes.push('+1 Satz: ' + names(out.boosted));
    if (delta < 0) out.notes.push('Kürzere Pausen');
    if (out.added.length) out.notes.push('Dazu: ' + names(out.added));
    if (delta > 0 && !out.added.length) out.notes.push('Keine passende Zusatzübung gefunden – nur etwas mehr Pause');
    if (delta > 0) out.notes.push('Etwas mehr Pause bei schweren Übungen');
    return out;
  }

  function alternatives(slot, loc, profile, excludeIds) {
    const ctx = { profile, loc, eqSet: locEquip(profile, loc), used: new Set(), dayUsed: new Set(excludeIds || []), ab: abilities(profile.answers || {}), seed: 'alt' };
    const wide = Object.assign({}, slot, { p: slot.r === 'skill' || slot.r === 'core' || slot.r === 'cond' ? slot.p : widenPatterns(slot.p) });
    return rankFor(wide, ctx).filter(x => x.s > -30);
  }
  function widenPatterns(p) {
    const near = { vpull: ['hpull', 'latiso'], hpull: ['vpull'], hpush: ['dip', 'fly'], dip: ['hpush', 'triceps'], vpush: ['hpush'], squat: ['lunge'], lunge: ['squat'], hinge: ['glute', 'hamcurl'], glute: ['hinge'], hamcurl: ['hinge'], quadiso: ['squat', 'lunge'], side: ['rear', 'vpush'], rear: ['side', 'hpull'], latiso: ['vpull'], scap: ['hpull'], fly: ['hpush'], biceps: [], triceps: ['dip'], calf: [] };
    const out = [...p]; for (const x of p) for (const y of (near[x] || [])) if (!out.includes(y)) out.push(y);
    return out;
  }

  /* ================= Bereit-Training: müde Muskeln auslassen (Formwerk) =================
     block = { muscles:Set (noch müde → nicht trainieren), partial:Set (teilweise erholt → eher meiden), inj:Set (Schmerz-Stellen) }.
     Übungen, deren Hauptmuskel müde ist (oder die eine schmerzende Stelle belasten), fallen weg und werden durch
     gleichwertige Übungen für bereite Muskeln ersetzt (gleiche Rolle und Sätze). Vorrang: Favoriten, dann Übungen
     aus den eigenen Plänen, Muskeln mit wenig Sätzen diese Woche. Ergebnis ist ein Tag-Objekt, der Plan bleibt unverändert. */
  const READY_PATS = { main: ['squat', 'hinge', 'vpull', 'hpull', 'hpush', 'vpush', 'dip', 'lunge', 'glute'], sec: ['hpull', 'vpull', 'hpush', 'vpush', 'dip', 'lunge', 'squat', 'hinge', 'glute', 'latiso'],
    iso: ['side', 'rear', 'biceps', 'triceps', 'fly', 'latiso', 'scap', 'calf', 'hamcurl', 'quadiso'], core: ['core'] };
  const ROLE_ORD = { skill: 0, main: 1, sec: 2, iso: 3, core: 4, cond: 5 };
  function readyDay(day, loc, profile, plan, block, plans) {
    const exOf = id => DB.byId[id] || ((profile && profile.custom) || []).find(e => e.id === id);
    const bm = block.muscles || new Set(), bp = block.partial || new Set(), bi = block.inj || new Set();
    const hit = ex => ex.prim.some(m => bm.has(m)) || painOf(ex).some(t => bi.has(t));
    const slots = day.slots.filter(sl => sl.ex[loc] && exOf(sl.ex[loc]));
    const bad = slots.filter(sl => hit(exOf(sl.ex[loc])));
    if (!bad.length) return null;
    const keep = slots.filter(sl => !bad.includes(sl)).map(sl => Object.assign({}, sl));
    for (const sl of keep) if (sl.ss && !keep.some(o => o !== sl && o.ss === sl.ss)) delete sl.ss;
    const used = new Set(keep.map(sl => sl.ex[loc]));
    const known = new Set(); for (const pl of plans || []) for (const d of pl.days || []) for (const sl of d.slots || []) for (const id of Object.values(sl.ex || {})) if (id) known.add(id);
    const favs = new Set((profile && profile.favs) || []);
    const cover = {}; const addCover = ex => { for (const m of ex.prim) cover[m] = (cover[m] || 0) + 1; };
    keep.forEach(sl => addCover(exOf(sl.ex[loc])));
    const ws = (WK && WK()) || [];
    const week = weeklyMuscleSets(ws, todayISO(startOfWeek()));
    const ctx = { profile, loc, eqSet: locEquip(profile, loc), used: new Set(), dayUsed: used, ab: abilities(profile.answers || {}), seed: 'ready' + todayISO() };
    const goal = (plan && plan.goal) || (profile.answers || {}).goal || 'muscle';
    const removed = [], added = [];
    for (const sl of [...bad].sort((a, b) => (ROLE_ORD[a.r] ?? 9) - (ROLE_ORD[b.r] ?? 9))) {
      removed.push(exOf(sl.ex[loc]));
      const role = sl.r === 'skill' ? 'iso' : sl.r;
      const pats = READY_PATS[role]; if (!pats) continue;
      let best = null;
      for (const ex of allExercises(profile)) {
        if (used.has(ex.id) || hit(ex)) continue;
        const r = scoreExercise(ex, S(pats, role), ctx); if (!r) continue;
        let v = r.s;
        if (favs.has(ex.id)) v += 8; // Favoriten klar vorn (Nutzerwunsch)
        if (known.has(ex.id)) v += 3; // kennt er schon: Verlauf und Gewichte passen
        v -= 3 * (ex.sec || []).filter(m => bm.has(m)).length;
        v -= 2 * ex.prim.filter(m => bp.has(m)).length;
        v -= 2.5 * ex.prim.reduce((t, m) => t + (cover[m] || 0), 0) / Math.max(1, ex.prim.length);
        const m0 = ex.prim[0]; if (m0 != null) v += Math.max(0, Math.min(3, (10 - (week[m0] || 0)) / 3));
        if (!best || v > best.v) best = { ex, v, why: r.reasons };
      }
      if (!best || best.v < -12) continue;
      used.add(best.ex.id); addCover(best.ex); added.push(best.ex);
      const why = favs.has(best.ex.id) ? ['★ Deine Lieblingsübung'] : known.has(best.ex.id) ? ['Aus deinen Plänen'] : best.why;
      keep.push(S([best.ex.pat], role, { id: 'r' + Math.random().toString(36).slice(2, 8), sets: sl.sets, rest: sl.r === role ? sl.rest : defaultRest(role, goal),
        rr: goalRanges(goal)[role] || null, ex: { [loc]: best.ex.id }, why: { [loc]: why }, ready: true }));
    }
    keep.sort((a, b) => (ROLE_ORD[a.r] ?? 9) - (ROLE_ORD[b.r] ?? 9));
    return { day: Object.assign({}, day, { slots: keep }), removed, added, kept: slots.length - bad.length, total: slots.length };
  }

  /* ================= Tagesanpassung aus Formwerk (3.23, Nutzerwunsch 19.11.) =================
     rd = GET /v1/readiness: {color, recovery, sore: {gruppe: 1 leicht|2 mittel|3 stark}, pain: [{k, label, inj}], yesterdayBaseball, sick}.
     Regeln (Reihenfolge): Schmerz → betroffene Übungen durch schmerzfreie Variante ersetzen, sonst streichen (nie in den Bereich trainieren) ·
     Muskelkater stark → Übung ersetzen (andere Muskelgruppe) oder streichen · leicht −1 Satz · mittel −1 (ab 4 Sätzen −2) und Gewicht −10 % ·
     gestern Baseball → Schulter, Brust/Drücken, Unterarm/Ellenbogen, Rumpf −1 (ab 4 Sätzen −2), keine schweren Überkopf-Übungen ·
     Erholung rot → Gesamtvolumen −30 %, keine Steigerung · gelb → keine Steigerung · keine Daten → Plan bleibt.
     opts.only (Set von Änderungs-IDs): nur diese anwenden (Modus „Anpassungen bestätigen“). Der Plan selbst bleibt unverändert. */
  // 4.32 (Nutzerwunsch 23.12.): Latissimus und Trapez getrennt. Altes „ruecken“ (Check-ins/Worker vor 2.30) zählt für beide.
  function splitSore(rd) {
    const s = rd && rd.sore; if (!s || s.ruecken == null) return rd;
    const n = Object.assign({}, s); delete n.ruecken; for (const k of ['lat', 'trapez']) n[k] = Math.max(n[k] || 0, +s.ruecken || 0);
    return Object.assign({}, rd, { sore: n });
  }
  const ADJ_G = { brust: ['chest'], lat: ['lats'], trapez: ['upperback'], schultern: ['fdelt', 'sdelt', 'rdelt'], bizeps: ['biceps'], trizeps: ['triceps'], griff: ['forearms'], rumpf: ['abs', 'obliques', 'lowback'], vorn: ['quads'], hinten: ['glutes', 'hams'], waden: ['calves'] };
  const ADJ_GL = { brust: 'Brust', lat: 'Latissimus', trapez: 'Trapez', schultern: 'Schultern', bizeps: 'Bizeps', trizeps: 'Trizeps', griff: 'Unterarme', rumpf: 'Rumpf', vorn: 'Beine vorn', hinten: 'Po & Beinbeuger', waden: 'Waden' };
  const SORE_T = ['', 'leicht', 'mittel', 'stark'];
  /* 4.33 (Ausgabe für Freunde, ohne Uhr): Tageszustand und Muskelkater-Signale nur aus den eigenen Angaben auf dem Handy (profile.checks[datum]).
     Gleiche Form und Regeln wie Worker readinessFor/volumeSignals – adjustDay und learnVolume bleiben unverändert.
     checks[d] = {feel 1–3, alc, sick, pain: {stelle: 1 leicht | 3 stark}, sore: {gruppe: 1 leicht | 3 mittel | 4 stark}} */
  const PAIN_L = { schulter: ['Schulter', 'shoulder'], ellbogen: ['Ellbogen', 'elbow'], knie: ['Knie', 'knee'], ruecken: ['Rücken', 'lowback'], sonstiges: ['Sonstiges', null] };
  // 4.56: Stufen 1–5 → 1 leicht, 2 mittel, 3 stark; soreMax = der stärkere Wert je Gruppe
  const cat4 = o => { const r = {}; for (const [g, v] of Object.entries(o || {})) if (+v > 0) r[g] = +v <= 2 ? 1 : +v === 3 ? 2 : 3; return r; };
  const soreMax = (a, b) => { const o = Object.assign({}, a); for (const g in b || {}) o[g] = Math.max(o[g] || 0, b[g]); return o; };
  function localReady(checks, today) {
    let c = (checks || {})[today], prev = false;
    if (!c) { const y = (checks || {})[isoAdd(today, -1)]; if (!y) return null; c = { sore: y.sore, pain: y.pain, soreX: y.soreX }; prev = true; } // von gestern gelten nur Muskelkater und Schmerz
    const soreOwn = cat4(c.sore), soreX = Object.assign({}, c.soreX), sore = soreMax(soreOwn, cat4(soreX));
    const pain = Object.entries(c.pain || {}).filter(([, v]) => +v >= 1).map(([k, v]) => ({ k, label: (PAIN_L[k] || [k])[0], inj: (PAIN_L[k] || [])[1] || null, lvl: +v }));
    return { date: today, recovery: null, color: 'none', checkin: !prev, prev, sick: !!c.sick, sore, soreOwn, soreX, xDay: !prev && !!c.soreX, pain, alc: !!c.alc, feel: c.feel || null, stress: false, yesterdayBaseball: false };
  }
  // Muskelkater 1–2 Tage nach dem Training je Gruppe, Schnitt der letzten 28 Tage (nur Tage mit Angabe zählen)
  function localVol(checks, workouts, today, exOf) {
    const from = isoAdd(today, -28), sum = {}, soreN = {}; const ck = checks || {};
    for (const d of new Set((workouts || []).map(w => w.date).filter(d => d > from && d < today))) {
      const after = [ck[isoAdd(d, 1)], ck[isoAdd(d, 2)]].filter(Boolean); if (!after.length) continue; const hit = new Set();
      for (const w of workouts) if (w.date === d) for (const e of w.exercises || []) { const ex = exOf(e.exId); if (ex) groupsHit(ex).forEach(g => hit.add(g)); }
      for (const g of hit) { const own = after.filter(c => (c.sore || {})[g] || !((c.soreX || {})[g] > 0)); if (!own.length) continue; sum[g] = (sum[g] || 0) + Math.max(...own.map(c => +((c.sore || {})[g] || 0))); soreN[g] = (soreN[g] || 0) + 1; }
    }
    const sore = {}; for (const g in sum) sore[g] = Math.round(sum[g] / soreN[g] * 10) / 10;
    return Object.keys(sore).length ? { rec7: null, rec28: null, sore, soreN, pain: {}, weeks: [] } : null;
  }
  /* 4.49 (Nutzerwunsch 28.12.: vor dem Training 3–5 Fragen für Erholung und Volumen-Lernen): Antworten in profile.pre[datum] =
     {t, wid, wd (letztes Training, auf das sich die Antworten beziehen), feel 1–3 (wie Formwerk), feel5 1 sehr schlapp … 5 topfit, so 'none'|'short' 1–2 Tage|'long' 3+ Tage|'now' heute noch, where {gruppe: 1–5 (vor 4.56 nur 1|3|4)}, x {gruppe: 1–5} = Muskelkater NICHT vom Krafttraining (4.56; {} = keiner, fehlt = nicht gefragt; xw = noch nicht bei Formwerk),
      vol 'low2' viel zu wenig|'low' etwas wenig|'ok'|'high' etwas viel|'high2' viel zu viel, pain {stelle: 1|3}, skip}. Fehlt ein Feld, wurde es nicht beantwortet (nie als „keiner“ werten). */
  // Tageszustand: Antworten ergänzen, was Formwerk heute noch nicht weiß (ein Morgen-Check von heute geht vor)
  function preReady(rd, c, today) {
    const o = preBase(rd, c, today); if (!c || c.skip || !c.x || !c.xw) return o; const b = o || localReady({ [today]: {} }, today);
    return Object.assign({}, b, { sore: soreMax(b.soreOwn || b.sore, cat4(c.x)), soreX: c.x, xDay: true }); // 4.56: heute genauso schonen, der stärkere Wert zählt
  }
  function preBase(rd, c, today) {
    if (!c || c.skip || !(c.feel || c.so || c.pain)) return rd;
    if (rd && rd.checkin && !c.wait) return c.feel && (!rd.feel || rd.feel === c.feel) ? Object.assign({}, rd, { feel: c.feel, feel5: c.feel5 }) : rd;
    const l = localReady({ [today]: { feel: c.feel, pain: c.pain, sore: c.so === 'now' ? c.where : {} } }, today);
    if (c.feel5) l.feel5 = c.feel5; if (!rd) return l;
    const o = Object.assign({}, rd, { checkin: true, prev: false }); if (c.feel) { o.feel = c.feel; o.feel5 = c.feel5; } if (c.so) { o.soreOwn = l.sore; o.sore = soreMax(l.sore, cat4(rd.soreX)); } if (c.pain) o.pain = l.pain; return o;
  }
  // Signale fürs Volumen-Lernen (28 Tage): Muskelkater-Dauer je Gruppe (0 keiner · 1 kurz · 4 drei Tage und länger) und die letzten 3 Antworten zur Menge
  function preSignals(profile, workouts, today, exOf) {
    const pre = (profile && profile.pre) || {}, from = isoAdd(today, -28), sum = {}, n = {}, byW = {};
    for (const d of Object.keys(pre).sort()) { const c = pre[d]; if (d > from && c && !c.skip && c.wid && (c.so || c.vol)) byW[c.wid] = c; } // je Training zählt eine Antwort
    const L = Object.values(byW).sort((a, b) => (a.wd < b.wd ? -1 : 1)), vol = {};
    for (const c of L) {
      const w = (workouts || []).find(x => x.id === c.wid); if (!w) continue; const hit = new Set(), mus = new Set();
      for (const e of w.exercises || []) { const ex = exOf(e.exId); if (ex) { groupsHit(ex).forEach(g => hit.add(g)); ex.prim.forEach(m => mus.add(m)); } }
      if (c.so) for (const g of hit) {
        const on = (c.where || {})[g]; if (!on && (c.x || {})[g]) continue; const days = Math.round((new Date(c.d || today) - new Date(c.wd)) / 864e5);
        const v = c.so === 'none' ? 0 : c.so === 'short' ? 1 : !on ? 0 : c.so === 'long' || days >= 3 ? 4 : +on;
        sum[g] = (sum[g] || 0) + v; n[g] = (n[g] || 0) + 1;
      }
      if (c.vol) for (const m of mus) (vol[m] = vol[m] || []).push(c.vol);
    }
    const sore = {}; for (const g in sum) sore[g] = Math.round(sum[g] / n[g] * 10) / 10;
    // 4.49.1: fünf Stufen. Zählt erst ab 2 Antworten in dieselbe Richtung und zusammen ≥ 3 Punkten (etwas = 1, viel zu = 2); zweimal „etwas viel“ hält die Sätze nur
    const VS = { low2: -2, low: -1, ok: 0, high: 1, high2: 2 }; const side = (m, g) => { const a = (vol[m] || []).slice(-3).map(x => (VS[x] || 0) * g); return { n: a.filter(x => x > 0).length, s: a.reduce((t, x) => t + Math.max(0, x), 0), no: a.some(x => x < 0) }; };
    const enough = (m, g) => { const x = side(m, g); return x.n >= 2 && x.s >= 3 && !x.no; };
    return { sore, soreN: n, high: m => enough(m, 1), low: m => enough(m, -1), high2: m => { const x = side(m, 1); return x.n >= 2 && !x.no; }, lastHigh: m => VS[(vol[m] || []).slice(-1)[0]] > 0 };
  }
  const BB_G = new Set(['schultern', 'brust', 'griff', 'rumpf']);
  function groupsOfEx(ex) { return Object.keys(ADJ_G).filter(g => ex.prim.some(m => ADJ_G[g].includes(m))); }
  /* 4.51 (Gesamtprüfung 28.12.): Muskelkater und Schmerz überall gleich behandeln.
     Helfer = Arme/Schultern, die bei einer Mehrgelenksübung nur mithelfen (Trizeps beim Bankdrücken, Bizeps beim Rudern). Muskelkater dort zählt eine Stufe schwächer:
     leicht → nichts, mittel → −1 Satz, stark → wie mittel (Sätze runter, Gewicht −10 %), nie ein Tausch. Vorher strich starker Trizeps-Muskelkater das Bankdrücken, Bizeps-Muskelkater änderte beim Rudern nichts. */
  const HELP_G = ['schultern', 'bizeps', 'trizeps', 'griff'];
  function helpGroups(ex) { if (ex.role !== 'c') return []; const own = groupsOfEx(ex); return HELP_G.filter(g => !own.includes(g) && (ex.sec || []).some(m => ADJ_G[g].includes(m))); }
  function groupsHit(ex) { return groupsOfEx(ex).concat(helpGroups(ex)); }
  function soreLvl(ex, sore) { let lvl = 0, g = null, help = false; sore = sore || {}; for (const k of groupsOfEx(ex)) if ((sore[k] || 0) > lvl) { lvl = sore[k]; g = k; } for (const k of helpGroups(ex)) if ((sore[k] || 0) - 1 > lvl) { lvl = sore[k] - 1; g = k; help = true; } return { lvl, g, help }; }
  // Stellen, die eine Übung heute belastet: feste Angaben (inj, auch für den Fragebogen) + was aus der Bewegung folgt (nur für Schmerz am selben Tag): Kniebeugen/Ausfallschritte/Beinstrecker → Knie, Seitheben → Schulter, Curls/Trizepsübungen → Ellbogen, Kreuzheben mit Gewicht → unterer Rücken
  const PAIN_PAT = { squat: 'knee', lunge: 'knee', quadiso: 'knee', side: 'shoulder', biceps: 'elbow', triceps: 'elbow', dip: 'elbow' };
  function painOf(ex) { const a = (ex && ex.inj) || []; const t = !ex ? null : ex.pat === 'hinge' && ex.kind === 'load' ? 'lowback' : PAIN_PAT[ex.pat]; return t && !a.includes(t) ? a.concat(t) : a; }
  // 3.27.6 (Nutzerwunsch 19.11., wie Formwerk-Worker bbRelevant): Baseball zählt nur mit Schmerz oder Muskelkater an Schultern, Armen oder Beinen
  function bbHurt(rd) { return !!rd && ((rd.pain || []).some(p => +p.lvl >= 1) || ['schultern', 'bizeps', 'trizeps', 'griff', 'vorn', 'hinten'].some(g => ((rd.sore || {})[g] || 0) > 0)); }
  function adjustDay(day, loc, profile, plan, rd, opts) {
    opts = opts || {}; rd = splitSore(rd);
    if (rd && rd.yesterdayBaseball && !bbHurt(rd)) rd = Object.assign({}, rd, { yesterdayBaseball: false });
    const exOf = id => DB.byId[id] || ((profile && profile.custom) || []).find(e => e.id === id);
    const out = { slots: [], removed: [], changes: [], banner: [], any: false, noUp: false, painSlots: [] };
    const base = day.slots.filter(sl => sl.ex[loc] && exOf(sl.ex[loc]));
    if (!rd || (!rd.checkin && (!rd.color || rd.color === 'none') && !rd.yesterdayBaseball && !rd.alc && !rd.prev)) { out.slots = base.map(sl => Object.assign({}, sl, { _adj: [] })); return out; }
    const ok = id => !opts.only || opts.only.has(id);
    // 3.29 (Nutzerwunsch 29.11.): Schmerz in 3 Stufen – keiner · leicht (lvl 1: Training geht, −1 Satz, −10 %, keine Steigerung) · stark (lvl ≥ 2: ersetzen/streichen).
    // Stufe unbekannt (kein lvl) = kein Schmerz, es geht voll.
    const lvOf = p => +p.lvl || 0; const painStrong = (rd.pain || []).filter(p => lvOf(p) >= 2), painMild = (rd.pain || []).filter(p => lvOf(p) === 1);
    const sore = rd.sore || {}; const inj = new Set(painStrong.map(p => p.inj).filter(Boolean)); const injMild = new Set(painMild.map(p => p.inj).filter(Boolean));
    const painLbl = t => ((painStrong.concat(painMild)).find(p => p.inj === t) || {}).label || t;
    const strongM = new Set(); for (const g in sore) if (sore[g] >= 3) (ADJ_G[g] || []).forEach(m => strongM.add(m));
    const bad = ex => painOf(ex).some(t => inj.has(t)) || ex.prim.some(m => strongM.has(m));
    const used = new Set(base.map(sl => sl.ex[loc]));
    const favs = new Set((profile && profile.favs) || []);
    const known = new Set(); for (const pl of opts.plans || [plan]) for (const d of (pl && pl.days) || []) for (const sl of d.slots || []) for (const id of Object.values(sl.ex || {})) if (id) known.add(id);
    const ctx = { profile, loc, eqSet: locEquip(profile, loc), used: new Set(), dayUsed: used, ab: abilities(profile.answers || {}), seed: 'adj' + todayISO() };
    const skipSw = skipMuscles(profile), lowSw = lowMuscles(profile), prioSw = prioMuscles(profile);
    const pick = (sl, sameFirst) => {
      // 1) gleiche Bewegung, schmerzfrei/anderer Muskel (z. B. Fliegende statt Bankdrücken bei Ellenbogen), 2) beliebige Übung gleicher Rolle für bereite Muskeln
      if (sameFirst) { const alt = alternatives(sl, loc, profile, [...used]).find(x => !bad(x.ex)); if (alt) return alt.ex; }
      const role = sl.r === 'skill' ? 'iso' : sl.r; const pats = READY_PATS[role]; if (!pats) return null;
      let best = null;
      for (const ex of allExercises(profile)) {
        if (used.has(ex.id) || bad(ex)) continue;
        const r = scoreExercise(ex, S(pats, role), ctx); if (!r) continue;
        let v = r.s + (favs.has(ex.id) ? 8 : 0) + (known.has(ex.id) ? 3 : 0);
        v -= 2 * groupsOfEx(ex).filter(g => sore[g] >= 2).length;
        if (Object.keys(sore).some(g => sore[g] >= 3 && (ex.sec || []).some(m => (ADJ_G[g] || []).includes(m)))) continue;
        v -= 4 * Object.keys(sore).filter(g => sore[g] >= 2 && (ex.sec || []).some(m => (ADJ_G[g] || []).includes(m))).length; // 4.51: auch kein Ersatz, bei dem der wunde Muskel mithilft (Kreuzheben bei wundem Rücken)
        // 4.51: Ersatz passend zu seinen Muskel-Einstellungen – nie „Nicht trainieren“ oder „Wenig“, Priorisiertes gern, kein Muskel, der heute schon eine eigene Übung hat (nur bei sehr kurzer Einheit) – sonst fällt die Übung heute ehrlich weg
        const m0 = ex.prim[0]; if (skipSw.has(m0) || lowSw.has(m0)) continue; if (prioSw.has(m0)) v += 2; const n0 = [...used].filter(id => (exOf(id) || { prim: [] }).prim[0] === m0).length; if (n0 >= (base.length - out.removed.length > 4 ? 1 : 2)) continue; v -= 6 * n0; // schon gewählte Ersatzübungen zählen mit (sonst drei Curl-Übungen an einem Tag)
        if (rd.yesterdayBaseball && groupsOfEx(ex).some(g => BB_G.has(g))) v -= 2;
        if (!best || v > best.v) best = { ex, v };
      }
      return best && best.v > -12 ? best.ex : null;
    };
    const add = (o, id, kind, text) => { o._adj.push(text); out.changes.push({ id, kind, slotId: o.id, text }); out.any = true; };
    for (const sl0 of base) {
      const o = Object.assign({}, sl0, { ex: Object.assign({}, sl0.ex), _adj: [] }); let ex = exOf(o.ex[loc]);
      // Schmerz / starker Muskelkater → ersetzen oder streichen
      // 3.37 (Nutzerwunsch 06.12.): je Übung selbst wählbar (opts.painMode[slotId] = normal | light | swap), Standard aus der Schmerzstufe
      const allPainT = painOf(ex).filter(t => inj.has(t) || injMild.has(t)); const pm = (opts.painMode || {})[o.id];
      const defMode = painOf(ex).some(t => inj.has(t)) ? 'swap' : 'light';
      if (allPainT.length) out.painSlots.push({ slotId: o.id, name: ex.name, lbl: painLbl(allPainT[0]), def: defMode, mode: pm || defMode });
      const mode = allPainT.length ? (pm || defMode) : null;
      const painT = mode === 'swap' ? allPainT : [];
      const strongG = groupsOfEx(ex).filter(g => sore[g] >= 3);
      if (painT.length || strongG.length) {
        const why = painT.length ? 'Schmerz ' + painLbl(painT[0]) : 'Muskelkater ' + ADJ_GL[strongG[0]] + ' stark';
        const id = 'swap:' + o.id;
        if (ok(id)) {
          const fx = opts.fix && id in opts.fix; let nx = fx ? exOf(opts.fix[id]) || null : pick(o, !!painT.length); // 4.51: gezeigte Entscheidung (Tausch/Streichen) bleibt, auch wenn er einen anderen Tausch ablehnt – sonst wurde aus „Streichen“ still ein Tausch
          // 3.39 (gefunden von tools/sanity.js): Tausch wegen Schmerz nur gegen eine Übung desselben Muskels – sonst streichen (z. B. kein Liegestütz statt Rudern)
          if (nx && painT.length && !groupsOfEx(nx).some(g => groupsOfEx(ex).includes(g))) nx = null;
          if (nx) { used.add(nx.id); out.changes.push({ id, kind: 'swap', slotId: o.id, to: nx.id, text: ex.name + ' → ' + nx.name + ': ' + why }); out.any = true; o._adj.push('Ersetzt ' + ex.name + ': ' + why); o._from = ex.id; o.ex[loc] = nx.id; ex = nx; }
          else { out.removed.push({ ex, why, slotId: o.id }); out.changes.push({ id, kind: 'drop', slotId: o.id, text: 'Gestrichen: ' + ex.name + ' (' + why + ')' }); out.any = true; continue; }
        }
      }
      // Muskelkater leicht → nichts, mittel → höchstens 1 Satz weniger (4.52, Nutzerfreigabe 29.12.: einen leicht wunden Muskel zu trainieren verschlimmert den Schaden nicht – Nosaka & Newton 2002, Chen 2003); Gewicht bleibt, der erste Satz entscheidet
      const gs = groupsOfEx(ex); const sl0v = soreLvl(ex, sore), sv = sl0v.lvl, sg = sl0v.g, svT = sl0v.help ? sv + 1 : sv; // svT = Stufe, die er eingetragen hat (Helfer zählen eine Stufe schwächer)
      if (sv === 2) {
        const id = 'sore:' + o.id;
        if (ok(id)) {
          const n = Math.max(Math.min(2, o.sets), o.sets - 1); // 4.11.1: nie unter 2 Sätze
          if (n < o.sets) add(o, id, 'sets', '−' + (o.sets - n) + (o.sets - n > 1 ? ' Sätze' : ' Satz') + ': Muskelkater ' + SORE_T[svT] + ' (' + ADJ_GL[sg] + (sl0v.help ? ' hilft mit' : '') + ')');
          o.sets = n;
        }
      }
      // Schmerz leicht an einer Stelle, die diese Übung belastet → Übung bleibt, aber −1 Satz, Gewicht −10 %, heute keine Steigerung
      const mildT = mode === 'light' ? allPainT : [];
      if (mildT.length) {
        const id = 'pain1:' + o.id; const lb = painLbl(mildT[0]);
        if (ok(id)) { if (o.sets > 2) { o.sets -= 1; add(o, id, 'sets', '−1 Satz: Schmerz leicht (' + lb + ')'); } else add(o, id, 'sets', 'Schmerz leicht (' + lb + '): vorsichtig, nichts Schmerzhaftes'); o._noUp = true; }
        if (ex.kind === 'load' && ok(id + ':w')) { o._loadF = 0.9; add(o, id + ':w', 'load', 'Gewicht −10 %: Schmerz leicht (' + lb + ')'); }
      }
      // gestern Baseball
      if (rd.yesterdayBaseball) {
        const press = ['hpush', 'vpush', 'dip'].includes(ex.pat); const elbow = (ex.inj || []).includes('elbow') || (ex.inj || []).includes('shoulder');
        const hit = press || elbow || gs.some(g => BB_G.has(g));
        const overhead = ex.pat === 'vpush' && (ex.kind === 'load' || o.r === 'main');
        if (overhead && ok('bbo:' + o.id)) {
          const fx = opts.fix && 'bbo:' + o.id in opts.fix; let nx = fx ? exOf(opts.fix['bbo:' + o.id]) || null : pick(Object.assign({}, o, { p: ['side', 'rear'], r: 'iso' }), false); if (nx && !groupsOfEx(nx).some(g => groupsOfEx(ex).includes(g))) nx = null; // nur gegen eine Schulterübung
          if (nx) { used.add(nx.id); out.changes.push({ id: 'bbo:' + o.id, kind: 'swap', slotId: o.id, to: nx.id, text: ex.name + ' → ' + nx.name + ': gestern Baseball' }); out.any = true; o._adj.push('Ersetzt ' + ex.name + ': keine schweren Überkopf-Übungen nach Baseball'); o._from = o._from || ex.id; o.ex[loc] = nx.id; o.r = 'iso'; o.sets = Math.min(o.sets, 3); ex = nx; }
          else { out.removed.push({ ex, why: 'gestern Baseball', slotId: o.id }); out.changes.push({ id: 'bbo:' + o.id, kind: 'drop', slotId: o.id, text: 'Gestrichen: ' + ex.name + ' (gestern Baseball, Überkopf)' }); out.any = true; continue; }
        } else if (hit && ok('bb:' + o.id) && o.sets > 1) {
          const d = Math.min(o.sets >= 4 ? 2 : 1, Math.max(0, o.sets - 2)); if (d > 0) { add(o, 'bb:' + o.id, 'sets', '−' + d + (d > 1 ? ' Sätze' : ' Satz') + ': gestern Baseball'); o.sets -= d; }
        }
      }
      out.slots.push(o);
    }
    // Erholung rot: Gesamtvolumen −30 % (erst Isolation/Ergänzung kürzen), keine Steigerung · 4.52 (Nutzerfreigabe 29.12.): gelb und Alkohol bremsen nicht mehr – der erste Satz entscheidet (dayForm in recommend)
    if (rd.color === 'red' && ok('red')) {
      const tot = out.slots.reduce((t, s) => t + s.sets, 0); let cut = tot - Math.round(tot * 0.7);
      const order = [...out.slots].sort((a, b) => (KEEP[a.r] ?? 2) - (KEEP[b.r] ?? 2) || b.sets - a.sets);
      for (let k = 0; cut > 0 && k < 20; k++) { const s = order.filter(x => x.sets > 2).sort((a, b) => b.sets - a.sets || (KEEP[a.r] ?? 2) - (KEEP[b.r] ?? 2))[0]; if (!s) break; s.sets--; s._red = (s._red || 0) + 1; cut--; }
      for (const s of out.slots) if (s._red) s._adj.push('−' + s._red + (s._red > 1 ? ' Sätze' : ' Satz') + ': Erholung rot');
      out.changes.push({ id: 'red', kind: 'volume', text: 'Erholung rot (' + rd.recovery + ' %): Volumen −30 %, keine Gewichtssteigerung' }); out.any = true; out.noUp = true;
    }
    // 3.35 (Nutzerwunsch 30.11.): eigenes Gefühl zählt mit (schlapp bremst, auch bei gelb)
    if (rd.feel === 1 && rd.color !== 'red' && ok('feel')) { out.changes.push({ id: 'feel', kind: 'noup', text: 'Du fühlst dich schlapp: heute keine Gewichtssteigerung' }); out.any = true; out.noUp = true; }
    // 4.49.1: „sehr schlapp“ zusätzlich 1 Satz weniger bei Übungen ab 3 Sätzen (Mindestmenge je Training bleibt über sessionFloor); bei Erholung rot ist schon gekürzt
    if (rd.feel5 === 1 && rd.color !== 'red' && ok('feel5')) { let n = 0; for (const s of out.slots) if (s.sets >= 3 && !s._adj.some(x => /^−\d/.test(x))) { s.sets--; s._adj.push('−1 Satz: du fühlst dich sehr schlapp'); n++; } if (n) { out.changes.push({ id: 'feel5', kind: 'volume', text: 'Du fühlst dich sehr schlapp: 1 Satz weniger je Übung' }); out.any = true; } }
    if (rd.alc && !out.noUp) out.banner.push('Gestern Alkohol: Training wie geplant, viel trinken – der erste Satz entscheidet.');
    if (rd.sick) out.banner.push('Krank eingetragen – heute lieber Pause.');
    if (painStrong.some(p => !p.inj)) out.banner.push('Schmerz „' + painStrong.filter(p => !p.inj).map(p => p.label).join(', ') + '“: nichts machen, was dort wehtut.');
    if (painMild.some(p => !p.inj)) out.banner.push('Schmerz leicht „' + painMild.filter(p => !p.inj).map(p => p.label).join(', ') + '“: vorsichtig, nichts Schmerzhaftes.');
    // 3.41: Schmerz eingetragen, aber keine Übung des Tages belastet die Stelle → ausdrücklich sagen, dass Training normal geht (nicht aus Vorsicht ausfallen lassen)
    { const hit = t => base.some(sl => painOf(exOf(sl.ex[loc])).includes(t)); const free = painStrong.concat(painMild).filter(p => p.inj && !hit(p.inj)).map(p => p.label).filter((l, i, a) => l && a.indexOf(l) === i);
      if (free.length) out.banner.push(free.join(', ') + ': heute ist keine Übung dabei, die die Stelle stark belastet – Training geht normal. Tut etwas weh, tausch es.'); }
    return out;
  }

  /* ================= Mesozyklus ================= */
  function todayISO(d) { d = d || new Date(); const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); }
  /* Zyklus nach TRAINIERTEN Wochen: Woche = 1 + Zahl der Kalenderwochen seit meso.start (ohne die laufende),
     in denen mindestens ein Training war. Wochen ohne Training schieben den Deload also nicht vor. */
  let WK = null; // Zugriff auf die Trainingsliste (setzt die App)
  function setWorkouts(fn) { WK = fn; }
  function mesoWeek(plan, date) {
    if (!plan || !plan.meso) return 1;
    const len = plan.meso.len || 5;
    const ws = WK && WK();
    if (!ws) {
      const start = new Date(plan.meso.start + 'T00:00:00');
      const diff = Math.floor(((date || new Date()) - start) / (7 * 864e5));
      return ((diff % len) + len) % len + 1;
    }
    // 4.7: nach einer leichteren Woche (deloadUntil vorbei) zählen die Wochen wieder von dort
    const st0 = plan.deloadUntil && plan.deloadUntil > plan.meso.start && plan.deloadUntil <= todayISO(date) ? plan.deloadUntil : plan.meso.start;
    const s = todayISO(startOfWeek(new Date(st0 + 'T12:00:00'))), cur = todayISO(startOfWeek(date || new Date()));
    // 3.39 (Nutzerwunsch 07.12.): eine ganze Woche ohne Training (Schmerz, krank, Urlaub) ist schon die Erholung – danach beginnt der Zyklus wieder bei Woche 1,
    // statt nach dem Ausfall gleich eine leichtere Woche zu verlangen
    const trained = new Set(); for (const w of ws) if (w.date >= s && w.date < cur) trained.add(todayISO(startOfWeek(new Date(w.date + 'T12:00:00'))));
    let streak = 0, started = false;
    for (let d = new Date(s + 'T12:00:00'); todayISO(d) < cur; d.setDate(d.getDate() + 7)) { if (trained.has(todayISO(d))) { streak++; started = true; } else if (started) streak = 0; }
    return streak + 1; // 4.7: Wochen am Stück seit der letzten Erholung (kein fester Deload mehr, siehe weekInfo)
  }
  // Nach ≥ 14 Tagen ohne Training beginnt der Zyklus neu (Einstiegswoche statt plötzlichem Deload)
  function mesoBreak(plan) {
    const ws = WK && WK(); if (!plan || !plan.meso || !ws || !ws.length) return false;
    const last = ws.reduce((m, w) => w.date > m ? w.date : m, '');
    const cur = todayISO(startOfWeek());
    if (!last || (Date.now() - new Date(last + 'T12:00:00').getTime()) / 864e5 < 14 || plan.meso.start >= cur) return false;
    plan.meso.start = cur; return true;
  }
  // 3.39: die letzte volle Woche war trainingsfrei (oder das letzte Training liegt ≥ 7 Tage zurück) → Erholung hat schon stattgefunden, keine zusätzliche leichtere Woche nötig
  function restedLately(plan) {
    const ws = WK && WK(); if (!ws || !ws.length) return false; const cur = todayISO(startOfWeek()); const prev = todayISO(new Date(startOfWeek().getTime() - 7 * 864e5));
    const last = ws.reduce((m, w) => w.date > m ? w.date : m, ''); if (!last) return false;
    if (!ws.some(w => w.date >= prev && w.date < cur) && ws.some(w => w.date < prev)) return true;
    return (Date.now() - new Date(last + 'T12:00:00').getTime()) / 864e5 >= 7 && last < cur;
  }
  // Phase 0–3 (Einstieg, Aufbau, Aufbau, Peak) für beliebige Zykluslänge
  function phaseOf(w, len) { return Math.max(0, Math.min(3, Math.round((w - 1) / Math.max(1, len - 2) * 3))); }
  function weekInfo(plan, profile) {
    const autoDl = plan && plan.deloadUntil && todayISO() < plan.deloadUntil && (!plan.deloadFrom || todayISO() >= plan.deloadFrom);
    const len = (plan && plan.meso && plan.meso.len) || 5;
    // 4.7 (Nutzerwunsch 18.12., Reviewer: Deload nur bei Bedarf): keine Kalender-Deloads mehr. Leichtere Woche nur, wenn sie
    // ausgelöst wurde (deloadNeeded in app.js: echte Belastung + Ermüdungszeichen, oder Sicherheitsnetz nach vielen Wochen).
    // Ohne Deload laufen die Phasen als Welle weiter (Einstieg → Aufbau → Peak → Einstieg …), w zählt die Wochen am Stück.
    const deload = !!(plan && ((plan.forceDeload && (!plan.forceUntil || todayISO() < plan.forceUntil)) || autoDl)); // 4.40: forceUntil = Ende nach 7 Tagen
    const w = mesoWeek(plan);
    const cyc = Math.max(2, len - 1), wave = ((w - 1) % cyc) + 1;
    const phase = phaseOf(wave, len);
    const label = deload ? 'Deload-Woche' : ['Einstieg', 'Aufbau', 'Aufbau', 'Peak'][phase];
    return { w, len, deload, label, phase, wave, cyc, rirShift: 0 };
  }
  function adaptNow(profile) { const ad = profile && profile.adapt; if (!ad) return null; const t = todayISO(); return t >= ad.from && t < ad.until ? ad : null; }
  /* Reserve (RIR) pro Mesozyklus-Woche. Hypertrophie-Studien (z. B. Refalo 2023, Robinson 2024):
     0–2 Wdh. vor dem Versagen bauen am meisten Muskeln auf, mehr Reserve kostet Wachstum,
     echtes Versagen bei Grundübungen kostet viel Erholung. Darum Grundübungen 2→1, Isolation 1. */
  const RIR_PLAN = {
    mod: { main: [3, 2, 2, 2], sec: [2, 2, 2, 1], iso: [2, 2, 1, 1] },
    hard: { main: [2, 2, 1, 1], sec: [2, 1, 1, 1], iso: [1, 1, 1, 1] },
    very: { main: [2, 1, 1, 1], sec: [1, 1, 1, 0], iso: [1, 1, 0, 0] }
  };
  function targetRIR(role, kind, profile, wi) {
    if (wi.deload) return 3;
    const ad = adaptNow(profile);
    const i = (profile.answers || {}).intensity || 'hard';
    const tbl = RIR_PLAN[i] || RIR_PLAN.hard;
    const row = role === 'main' ? tbl.main : role === 'sec' ? tbl.sec : tbl.iso;
    let r = row[wi.phase ?? Math.min(row.length - 1, Math.max(0, wi.w - 1))] + (ad ? ad.rir || 0 : 0);
    const min = role === 'main' ? 1 : 0;
    if (kind === 'hold' || role === 'skill') r = Math.max(1, r);
    return Math.max(min, Math.min(3, r));
  }
  // 3.43 (Trainingslehre): Mehrgelenksübung auf einem Isolations-/Rumpf-Platz (z. B. getauscht: Hohes Rudern, Klimmzüge) wird wie eine Ergänzungsübung
  // behandelt – längere Pause (Leistung im nächsten Satz), passender Wdh.-Bereich der Übung, Reserve wie Ergänzung, Reihenfolge vor den Isolationsübungen
  // 4.10 (Nutzerwunsch 20.12.): Reserve-Schätzung ist bei weniger Wdh. genauer (Halperin 2022, Scoping Review; nur Abstract gelesen), Wachstum über breiten Lastbereich ähnlich
  // (Schoenfeld 2017, Lopez 2021; nur Abstracts) – Nutzer will höchstens 14–16 Wdh. Nur Gewichtsübungen (kind 'load'); Körpergewicht/Zeit/Skill/Rumpf unverändert.
  const REP_POLICY = { main: [5, 10], sec: [6, 12], iso: [6, 14], side: [8, 16] };
  function repRange(role, ex) {
    if (role === 'main') return REP_POLICY.main.slice();
    if (role === 'sec') return REP_POLICY.sec.slice();
    if (role === 'iso') return ((ex && ex.prim) || [])[0] === 'sdelt' ? REP_POLICY.side.slice() : ex && ex.pat === 'scap' ? [8, 14] : REP_POLICY.iso.slice(); // 4.58: Schulterblatt-Übungen nicht unter 8 (zu schwer = die Arme ziehen mit)
    return null;
  }
  function slotRole(slot, ex) { if (slot && ex && ex.pat === 'scap') return 'iso'; /* 4.59: Kelso Shrugs bleiben eine kleine Übung, auch auf dem Platz eines Ruderns */ return slot && ex && ex.role === 'c' && (slot.r === 'iso' || slot.r === 'core') ? 'sec' : slot ? slot.r : null; }
  function prescription(slot, ex, profile, plan) {
    const wi = weekInfo(plan, profile); const mis = !!(slot && slotRole(slot, ex) !== slot.r), pad = mis && ex.pat === 'scap';
    const role = slot ? slotRole(slot, ex) : (ex.role === 'c' ? 'sec' : ex.role === 'i' ? 'iso' : ex.role === 's' ? 'skill' : ex.role === 'x' ? 'cond' : 'core');
    let sets = slot ? slot.sets : (role === 'iso' ? 3 : 3);
    const exp = (profile.answers || {}).exp;
    // Zusatzsatz für Grundübungen in den harten Wochen – nicht im Defizit (Ziel „Fett weg & Muskeln“)
    if (!wi.deload && (wi.phase ?? wi.w - 1) >= 2 && role === 'main' && exp !== 'new' && !isCut(profile, plan) && !(slot && slot._min)) sets += 1; // 3.45: nicht in der Minimum-Einheit
    if (wi.deload) sets = Math.max(Math.min(2, sets), Math.round(sets * 0.6)); // 4.11.1 (Nutzerwunsch 21.12.): unter 2 Sätzen lohnt eine Übung nicht // 3.24: leichtere Woche = −40 % Volumen
    const ad = adaptNow(profile);
    if (ad && !wi.deload) { if (ad.sets < 0 && (role === 'sec' || role === 'iso' || role === 'core')) sets = Math.max(2, sets + ad.sets); if (ad.sets > 0 && (role === 'main' || role === 'sec') && !(slot && slot._min)) sets += ad.sets; }
    let rr = ex.rr || [8, 12];
    if (ex.kind === 'load' && ex.role === 'c' && slot && slot.rr && !mis && !(ex.rr && ex.rr[0] > slot.rr[1])) rr = slot.rr;
    if (ex.kind === 'load' && ex.role === 'i' && slot && slot.rr) rr = [Math.max(slot.rr[0], ex.rr ? ex.rr[0] : 0), Math.max(slot.rr[1], ex.rr ? ex.rr[1] : 0)];
    if (ex.kind === 'load') { const fx = repRange(role, ex); if (fx) rr = fx; } // 4.10: feste Bereiche für Gewichtsübungen
    const er = ((profile || {}).exRR || {})[ex.id]; // 4.54: eigener Bereich je Übung (Reiter „Übungen“) geht vor, gilt in jedem Plan; 'std' = bewusst Standard
    if (Array.isArray(er)) rr = er.slice(); else if (slot && slot.custRR && er !== 'std') rr = slot.custRR;
    const g0 = baseGoal((profile && profile.answers || {}).goal);
    let rest = slot && slot.rest != null && !pad && !(REST_OLD[role] || []).includes(slot.rest) ? slot.rest : restFor(role, ex, g0, restMax(profile));
    if (mis && !pad && rest < restFor('sec', ex, g0)) rest = restFor('sec', ex, g0);
    if (!(slot && slot.restOk)) rest = Math.min(rest, restMax(profile)); // 4.65: der Deckel gilt auch in Plan und Zeitrechnung (er kann jetzt unter 3:30 liegen)
    const tc = timeCap(profile); if (tc && tc <= 45 && !(slot && slot.restOk)) rest = Math.min(rest, restMin(role)); // 4.33: kurze Wunschdauer → Pausen an der Untergrenze
    let rir = targetRIR(role, ex.kind, profile, wi);
    const lr = plan && plan.learn && plan.learn.rir; if (lr && !wi.deload) rir = Math.max(rir, Math.min(2, rir + lr)); /* 4.51: nie über Reserve 2 (Nutzervorgabe 1–2) */ // gelernt: mehr Reserve, wenn die Erholung nicht reicht
    return { sets, rr, rir, rest, role, deload: wi.deload };
  }

  /* ================= Der Algorithmus hinter jedem Satz ================= */
  const EPL = (load, reps) => load * (1 + reps / 30);
  /* Widerstandsbänder zur Unterstützung: ungefähre Hilfe in kg (Loop-Bänder, je nach Marke unterschiedlich) */
  const BANDS = [
    { k: 'gelb', n: 'Gelb', kg: 7, c: '#F2D24B' }, { k: 'rot', n: 'Rot', kg: 11, c: '#E5484D' }, { k: 'schwarz', n: 'Schwarz', kg: 16, c: '#2A2A2E' },
    { k: 'lila', n: 'Lila', kg: 23, c: '#8E5BD9' }, { k: 'gruen', n: 'Grün', kg: 32, c: '#3DAA5C' }, { k: 'blau', n: 'Blau', kg: 45, c: '#3C7DE0' }
  ];
  const bandKg = k => { const b = BANDS.find(x => x.k === k); return b ? b.kg : 0; };
  // Übungen, bei denen ein Band zur Vereinfachung sinnvoll ist (Klimmzüge, Dips, Muscle-ups, Pistols, Nordics, Lever, Planche …)
  function canBand(ex) {
    if (!ex || ex.custom && !['vpull', 'dip', 'skill'].includes(ex.pat)) return false;
    if (['band-pullup', 'dead-hang', 'scap-pull', 'false-grip-hang', 'skin-cat', 'mu-transition'].includes(ex.id)) return false;
    if (!(ex.kind === 'bw' || ex.kind === 'hold')) return false;
    if (['vpull', 'dip'].includes(ex.pat)) return !['dip-support', 'ring-support', 'bench-dip'].includes(ex.id);
    if (ex.pat === 'skill') return ['mu', 'fl', 'bl', 'planche', 'hsskill'].includes(ex.skill) || /muscle|lever|planche|mu-/.test(ex.id);
    return ['pistol', 'box-pistol', 'shrimp-squat', 'nordic-neg', 'archer-pushup', 'pseudo-planche-pu', 'wall-hspu', 'wall-hspu-neg', 'ring-pistol', 'dragon-flag'].includes(ex.id);
  }
  // Haltezeit mit Band zählt weniger: Faktor je nach Hilfe im Verhältnis zum Körpergewicht
  const holdBandF = (k, bw) => Math.max(0.35, 1 - bandKg(k) / (bw || 80) * 1.2);
  function effLoad(ex, set, bw) {
    if (ex.kind !== 'bw') return +set.w || 0;
    const base = bw * (ex.bwf || 0);
    return Math.max(base * 0.2, base - bandKg(set.band)) + (+set.w || 0);
  }
  function setScore(ex, set, bw) {
    if (!set || set.done === false) return null; // gespeicherte Sätze haben kein done-Feld
    if (ex.kind === 'hold') return ((+set.sec || 0) + 3 * (+set.rir || 0)) * (set.band ? holdBandF(set.band, bw) : 1);
    if (ex.kind === 'int') return null;
    if (ex.kind === 'bw' && !(ex.bwf > 0)) return (+set.reps || 0) + (+set.rir || 0);
    const L = effLoad(ex, set, bw); if (!(L > 0)) return null;
    return EPL(L, (+set.reps || 0) + Math.min(+set.rir || 0, 6));
  }
  function estimate1RM(ex, profile) {
    const a = profile.answers || {}; const bw = bodyweight(profile);
    const sexF = a.sex === 'w' ? 0.62 : 1;
    const lower = ex.prim.some(m => ['quads', 'hams', 'glutes', 'calves'].includes(m));
    return (ex.std || 0.3) * bw * (EXP_F[a.exp] || 0.8) * (a.sex === 'w' && lower ? 0.78 : sexF);
  }
  function sessionBest(ex, entry, bw) {
    let best = 0; for (const s of entry.sets || []) { const v = setScore(ex, s, entry.bw || bw); if (v > best) best = v; } return best;
  }
  /* 3.27 (Nutzerwunsch 24.11.): Wie schnell steigerst du dich bei dieser Übung? Aus dem Verlauf:
     rate = Zuwachs der besten Satzleistung in %/Woche, ok/fail = Gewichtssteigerungen, nach denen du im Wdh.-Bereich geblieben bist bzw.
     darunter gefallen/zurückgegangen bist, toTop = Einheiten bis alle Sätze wieder oben. speed: 'fast' | 'normal' | 'slow' (zu wenig Verlauf = normal). */
  function progProfile(ex, hist, rr, bw) {
    const H = hist.filter(h => (h.entry.sets || []).some(s => s.done !== false && (+s.reps || 0) > 0));
    const out = { speed: 'normal', rate: null, ok: 0, fail: 0, toTop: null, n: H.length };
    if (H.length < 3 || !ex) return out;
    const best = H.map(h => sessionBest(ex, h.entry, h.bw || bw));
    const days = (new Date(H[H.length - 1].date) - new Date(H[0].date)) / 864e5;
    if (days >= 10 && best[0] > 0) { const a = (best[0] + best[1]) / 2, b = (best[best.length - 1] + best[best.length - 2]) / 2; out.rate = Math.round(((b / a) - 1) / (days / 7) * 1000) / 10; }
    const [lo, hi] = rr || ex.rr || [8, 12]; const w0 = h => +((h.entry.sets || []).find(s => s.done !== false) || {}).w || 0;
    const top = h => { const s = (h.entry.sets || []).filter(x => x.done !== false); return s.length && s.every(x => (+x.reps || 0) >= hi); };
    const tops = [];
    for (let i = 1; i < H.length; i++) {
      if (ex.kind !== 'load' && !(ex.kind === 'bw' && ex.bwf > 0)) break;
      if (!(w0(H[i]) > w0(H[i - 1]) + 1e-9)) continue;
      const first = +((H[i].entry.sets || []).find(s => s.done !== false) || {}).reps || 0;
      const back = H[i + 1] && w0(H[i + 1]) < w0(H[i]) - 1e-9;
      if (first >= lo && !back) out.ok++; else out.fail++;
      for (let k = i + 1; k < H.length && w0(H[k]) === w0(H[i]); k++) if (top(H[k])) { tops.push(k - i); break; }
    }
    if (tops.length) out.toTop = Math.round(tops.reduce((a, b) => a + b, 0) / tops.length * 10) / 10;
    const tries = out.ok + out.fail;
    if (tries >= 2) {
      const succ = out.ok / tries;
      if (succ >= 0.8 && ((out.toTop != null && out.toTop <= 2) || (out.rate != null && out.rate >= 1.5))) out.speed = 'fast';
      else if (succ < 0.5 || (out.rate != null && out.rate <= 0.3 && H.length >= 4)) out.speed = 'slow';
    } else if (out.rate != null && H.length >= 4) {
      if (out.rate >= 2.5) out.speed = 'fast'; else if (out.rate <= 0) out.speed = 'slow';
    }
    return out;
  }
  // Hantelgröße im Bild (Nutzerwunsch 22.12.): Stufe 1–4 nach dem eigenen Fortschritt – bestes Gewicht gegen das erste Gewicht der Übung.
  // Das beste zählt, darum wird die Hantel nie wieder kleiner (leichte Woche, Tagesform). Nur Sätze ab 3 Wdh.
  const GEAR_STEPS = [1.1, 1.2, 1.35];   // Nutzer 22.12.: +50 % ist für ihn schwer erreichbar
  function gearLevel(exId, workouts) {
    let first = 0, ft = '', best = 0;
    for (const w of workouts || []) for (const e of w.exercises || []) if (e.exId === exId) {
      let m = 0; for (const s of e.sets || []) if (s.done !== false && s.w > 0 && s.reps >= 3 && s.w > m) m = s.w;
      if (!m) continue; const t = (w.date || '') + '|' + (w.ts || '');
      if (!first || t < ft) { first = m; ft = t; } if (m > best) best = m;
    }
    return first ? 1 + GEAR_STEPS.filter(k => best / first >= k - 1e-9).length : 1;
  }
  function historyFor(exId, workouts) {
    const out = [];
    for (const w of workouts) for (const e of (w.exercises || [])) if (e.exId === exId && (e.sets || []).some(s => s.done !== false)) out.push({ date: w.date, bw: w.bw, entry: e, loc: w.loc, dl: !!(w.flags && w.flags.deload) });
    out.sort((a, b) => a.date < b.date ? -1 : 1);
    return out;
  }
  function snap(value, opts, prefer) {
    if (!opts || !opts.length) return Math.max(0, Math.round(value * 2) / 2);
    let best = opts[0], bd = Infinity;
    for (const o of opts) { const d = Math.abs(o - value) + (o > value ? (prefer === 'up' ? 0 : 0.001) : 0); if (d < bd) { bd = d; best = o; } }
    return best;
  }

  /* Hauptfunktion: nächste Satzempfehlung.
     doneSets = bereits abgeschlossene Sätze dieser Übung heute. */
  // 3.23: Tagesanpassung – presc.loadF (0,9 bei leichtem Schmerz), presc.noUp = Grund, warum heute nicht gesteigert wird (NOUP_T; ältere laufende Trainings können noch 'yellow' tragen)
  const NOUP_T = { fall: 'Leistung fällt', red: 'Erholung rot', pain: 'leichter Schmerz', feel: 'du fühlst dich schlapp', pause: 'lange Pause' };
  // 3.31: Grundübung zweimal in Folge bis zum Versagen (mind. die Hälfte der Sätze mit Reserve 0) → heute 1 Wdh. weniger, Reserve 1–2 lassen
  function rirGuard(presc, hist) {
    if (presc.role !== 'main' || hist.length < 2) return false;
    const r = h => { const s = (h.entry.sets || []).filter(x => x.done !== false && x.rir != null && x.rir !== ''); return s.length ? s.filter(x => (+x.rir || 0) === 0).length / s.length : null; }; // Anteil Sätze ohne Reserve
    const a = r(hist[hist.length - 1]), b = r(hist[hist.length - 2]); return a != null && b != null && a >= 0.5 && b >= 0.5;
  }
  // 4.63: beste Satzleistung nur aus Gewicht × Wdh. – „fällt“/„Stillstand“ gilt nur, wenn es auch ohne die geschätzte Reserve so ist
  function rawBest(ex, h, bw) { return Math.max(0, ...(h.entry.sets || []).filter(s => s.done !== false && +s.reps > 0).map(s => platVal(ex, s, h.bw || h.entry.bw || bw))); }
  // 3.40: Leistung fällt seit 3 Einheiten (je ≥ 3 %) → heute nicht steigern, Hinweis (Schlaf, Essen, Pause)
  function falling(ex, hist, bw) {
    if (!ex || ex.kind === 'hold' || ex.kind === 'int' || !hist || hist.length < 3) return false;
    hist = hist.filter(h => !(h.entry.rd || h.dl)); if (hist.length < 3) return false; // 4.60: bewusst leichte Tage sind kein Leistungsabfall
    const b = hist.slice(-3).map(h => sessionBest(ex, h.entry, h.bw || bw)); const down = x => x[0] > 0 && x[1] < x[0] * 0.97 && x[2] < x[1] * 0.97; return down(b) && down(hist.slice(-3).map(h => rawBest(ex, h, bw)));
  }
  /* 4.51: Ausgangspunkt = letzte NORMALE Einheit. Ein bewusst leichter Tag (Gewicht −10 % wegen Muskelkater/Schmerz oder Erholung rot, entry.rd) oder eine leichtere Woche (dl)
     darf das Gewicht nicht dauerhaft senken (vorher 80 → 70 → am normalen Tag wieder 70 → nächstes −10 % = 62,5). War der leichte Tag trotzdem besser, zählt er. Datum bleibt das der letzten Einheit. */
  function normalHist(ex, hist, bw) {
    const light = h => !!(h.entry.rd || h.dl); if (!hist.length || !hist.some(light)) return hist;
    const last = hist[hist.length - 1]; const from = new Date(new Date(last.date).getTime() - 42 * 864e5);
    const N = hist.filter(h => !light(h)); const ln = N[N.length - 1]; if (!ln || new Date(ln.date) < from) return hist;
    if (!light(last)) return N; const b = h => sessionBest(ex, h.entry, h.bw || bw); const L = hist.filter(h => h.date > ln.date || hist.indexOf(h) > hist.indexOf(ln)).reduce((a, h) => b(h) > b(a) ? h : a, last);
    if (b(L) > b(ln)) return N.concat(Object.assign({}, L, { date: last.date }));
    return N.slice(0, -1).concat(Object.assign({}, ln, { date: last.date, back: 1 }));
  }
  /* 4.59 (Nutzerwunsch 31.12., nur für ihn): früher steigern. Er schafft mit mehr Gewicht mehr Wdh., als die Formel erwartet, und bei vielen Wdh. fallen die nächsten Sätze stärker ab.
     Darum ab der Mitte des Bereichs (earlyAt) prüfen, ob das nächste Gewicht mit mindestens der Untergrenze geht – dann mehr Gewicht statt noch eine Wdh. An macht es app.js (setEarly). */
  let EARLY = false; const setEarly = v => { EARLY = !!v; };
  const earlyOk = (ex, role) => EARLY && !!ex && ex.kind === 'load' && ex.pat !== 'scap' /* zu schwer = die Arme ziehen mit */ && role !== 'core' && role !== 'cond' && role !== 'skill';
  const earlyAt = rr => rr[0] + Math.ceil((rr[1] - rr[0]) / 2);
  const set1 = h => (h.entry.sets || []).find(s => s.done !== false && (+s.w || 0) > 0 && (+s.reps || 0) > 0) || null;
  const capSet = s => (+s.reps || 0) + Math.min(3, Math.max(0, +s.rir || 0)); // Wdh. bis zum Ende; Reserve über 3 ist ungenau (4.13.2)
  /* Was kostet mehr Gewicht bei DIESER Übung? k = verlorene Wdh. ÷ von der Formel erwartete, aus den letzten 4 Steigerungen (erster Satz, normale Einheiten, ≤ 21 Tage auseinander).
     Die Formel selbst zählt wie eine Beobachtung mit – aus einer einzigen Steigerung wird also nie viel abgeleitet. */
  function stepCost(ex, hist) {
    const N = (hist || []).filter(h => !h.entry.rd && !h.dl && set1(h)), K = [];
    for (let i = 1; i < N.length; i++) {
      const a = set1(N[i - 1]), b = set1(N[i]); if (!(+b.w > +a.w + 1e-9) || (new Date(N[i].date) - new Date(N[i - 1].date)) / 864e5 > 21) continue;
      const R = capSet(a), loss = R - 30 * (a.w * (1 + R / 30) / b.w - 1); if (loss > 0.5) K.push(Math.max(0.2, Math.min(1.5, (R - capSet(b)) / loss)));
    }
    const L = K.slice(-4); return { k: (L.reduce((t, x) => t + x, 0) + 1) / (L.length + 1), n: L.length };
  }
  // Wdh. im ersten Satz mit dem neuen Gewicht w bei Reserve rir
  function repsAfter(ex, hist, s, w, rir) { const R = capSet(s), loss = R - 30 * (s.w * (1 + R / 30) / w - 1); return R - stepCost(ex, hist).k * loss - rir; }
  // Wie oft dieses Gewicht zuletzt hintereinander verfehlt wurde (erster Satz klar unter der Untergrenze, 0 = nie oder zuletzt geschafft, 120 Tage) → dann erst wieder bis zur Obergrenze, bei jedem Mal 2 Wdh. weiter (höchstens 4)
  function missed(hist, w, lo, rir) {
    let n = 0; for (let i = hist.length - 1; i >= 0; i--) { const s = set1(hist[i]); if (!s || +s.w < w - 1e-9 || hist[i].entry.rd || hist[i].dl) continue; if (daysAgo(hist[i].date) > 120) break; const q = (+s.reps || 0) + Math.max(0, (+s.rir || 0) - rir); if (q >= lo - 1 && !(q < lo && s.rir === 0) /* 4.60: eine Wdh. drunter und am Limit ist auch verfehlt */) break; n++; }
    return n;
  }

  /* 4.64: Ein Gewicht, das er wirklich bewegt hat, gibt es – auch wenn es in der Liste fehlt (12 kg × 12 geschafft, Liste springt von 10 auf 14: vorher „gleiches Gewicht“ mit 10 kg).
     Gilt für das letzte Training am selben Ort und die heutigen Sätze; hat er die Liste oder die Schritte danach geändert, gilt die neue Liste. */
  function withUsed(opts, ex, ctx, hist, done) {
    if (!opts || !opts.length || ex.kind !== 'load') return opts; const pr = ctx.profile || {}, k = ex.id + '@' + ctx.loc, since = (pr.exW || {})[k] ? (pr.exWT || {})[k] : (pr.settings || {}).stepT;
    const h = hist.length ? hist[hist.length - 1] : null, S = (h && (!h.loc || h.loc === ctx.loc) && !(since && String(h.date) <= since) ? (h.entry.sets || []).filter(s => s.done !== false) : []).concat(done || []);
    const add = [...new Set(S.map(s => +s.w || 0))].filter(w => w > 0 && w <= KG_MAX && !opts.some(o => Math.abs(o - w) < 1e-6)); return add.length ? opts.concat(add).sort((a, b) => a - b) : opts;
  }
  function recommend(ex, presc, doneSets, hist, ctx) {
    hist = normalHist(ex, hist, bodyweight(ctx.profile)); const back = hist.length && hist[hist.length - 1].back;
    const fall = falling(ex, hist, bodyweight(ctx.profile)); if (fall && !presc.noUp) presc = Object.assign({}, presc, { noUp: 'fall' });
    const out = recommendCore(ex, presc, doneSets, hist, ctx); if (fall) { out.falling = true; out.notes.push('Leistung fällt seit 3 Einheiten: heute nicht steigern, ' + (presc.restFall ? 'Pause ' + presc.restFall + ' s länger, ' : '') + 'auf Schlaf und Essen achten'); }
    if (!presc.easy && !doneSets.some(s => s.done) && out.reps > presc.rr[0] && rirGuard(presc, hist)) { out.reps -= 1; out.rirGuard = true; out.notes.push('Zuletzt zweimal bis zum Versagen: heute 1 Wdh. weniger – 1–2 Wdh. Reserve lassen, das bringt mehr Kraft über die Wochen'); }
    if (doneSets.some(s => s.done) || !(out.w > 0) || ex.kind !== 'load') return out;
    if (back && !presc.deload && !presc.easy && !(presc.loadF < 1)) out.notes.unshift('Letztes Mal war bewusst leichter – heute wieder dein normales Gewicht');
    const opts = withUsed(loadOptions(ex, ctx.loc, ctx.profile), ex, ctx, hist, []);
    const floorTo = v => { if (!opts || !opts.length) return Math.max(0, Math.floor(v * 2) / 2); const lo = opts.filter(o => o <= v + 1e-9); return lo.length ? lo[lo.length - 1] : opts[0]; };
    if (presc.noUp) {
      const lastH = hist.length ? hist[hist.length - 1] : null;
      const s1 = lastH && set1(lastH), lastW = s1 ? +s1.w : 0, r1 = s1 ? Math.max(presc.rr[0], Math.min(presc.rr[1], +s1.reps)) : 0; // 4.60: Maßstab ist der erste Satz vom letzten Mal (Gewicht UND Wdh.) – vorher schwerster Satz mit Wdh. bis zur Obergrenze
      if (lastW > 0 && Math.abs(out.w - lastW) < 1e-9 && out.reps > r1) { out.reps = r1; out.notes = out.notes.filter(n => !/^Gleiches Gewicht|^Das nächste Gewicht war/.test(n)); out.notes.push('Heute nicht steigern' + (NOUP_T[presc.noUp] ? ' (' + NOUP_T[presc.noUp] + ')' : '') + ': gleiche Wdh. wie letztes Mal'); }
      if (lastW > 0 && out.w > lastW) { out.w = floorTo(lastW); out.reps = r1; delete out.up; /* 4.59: heute gar nicht steigern, auch nicht auf Tipp */ out.notes = out.notes.filter(n => !/Gewicht, Wdh\.|Progression|^Mehr Gewicht statt|^Erster Satz oben|^Hier steigerst|^Zurück beim/.test(n)); out.notes.push('Heute keine Gewichtssteigerung' + (NOUP_T[presc.noUp] ? ': ' + NOUP_T[presc.noUp] : '')); }
    }
    if (presc.deload) { // 3.38.1 (gefunden von tools/sanity.js): leichtere Woche = Gewicht bleibt, nie höher als zuletzt
      const lastH = hist.length ? hist[hist.length - 1] : null; const lastW = lastH ? Math.max(0, ...(lastH.entry.sets || []).filter(s => s.done !== false).map(s => +s.w || 0)) : 0;
      if (lastW > 0 && out.w > lastW) { out.w = floorTo(lastW); out.notes.push('Leichtere Woche: Gewicht bleibt, Reserve 3'); }
    }
    if (presc.loadF && presc.loadF < 1) { const w = floorTo(out.w * presc.loadF); if (w < out.w) { out.w = w; out.notes.push('Gewicht −' + Math.round((1 - presc.loadF) * 100) + ' % heute (leichter Schmerz)'); } }
    return out;
  }
  // Gewicht von vor der Pause: eine der letzten 2 Einheiten kam nach > 21 Tagen Pause mit weniger Gewicht als davor → dieses frühere Gewicht (sonst 0)
  function comebackW(hist, opts) {
    const w1 = h => +((h.entry.sets || []).find(s => s.done !== false && (+s.reps || 0) > 0) || {}).w || 0; const n = hist.length;
    for (let i = n - 1; i >= Math.max(1, n - 2); i--) { const d = (new Date(hist[i].date) - new Date(hist[i - 1].date)) / 864e5; if (d > 21 && d <= 45 && w1(hist[i]) > 0 && w1(hist[i]) < w1(hist[i - 1]) - 1e-9 && w1(hist[n - 1]) < w1(hist[i - 1]) - 1e-9) return snap(w1(hist[i - 1]), opts); }
    return 0;
  }
  function recommendCore(ex, presc, doneSets, hist, ctx) {
    const { profile, loc } = ctx; const bw = bodyweight(profile);
    const [lo, hi] = presc.rr; const rirT = presc.rir;
    const done = doneSets.filter(s => s.done);
    const notes = []; let calib = false;
    const f = ex.kind === 'hold' ? 0.06 : ex.role === 'c' ? 0.03 : 0.025;
    const prevSessions = hist.slice(-3);
    let base = null;
    if (prevSessions.length) {
      const bests = prevSessions.map(h => sessionBest(ex, h.entry, bw)).filter(x => x > 0);
      if (bests.length) {
        const last = bests[bests.length - 1];
        const avg = bests.reduce((a, b) => a + b, 0) / bests.length;
        base = Math.max(last, avg * 0.97);
        const lastH = prevSessions[prevSessions.length - 1];
        const lastSets = (lastH.entry.sets || []).filter(s => s.done !== false);
        const lastRIRT = lastH.entry.rirT ?? rirT;
        const hitAll = lastSets.length && lastSets.every(s => (ex.kind === 'hold' ? true : (+s.reps || 0) >= lo) && (+s.rir || 0) <= lastRIRT + 1);
        const days = daysAgo(lastH.date);
        if (days > 45) { base *= 0.87; notes.push('Längere Pause: Start etwas leichter'); }
        else if (days > 21) { if (ex.kind !== 'load') { base *= 0.94; notes.push('Seit ' + Math.round(days) + ' Tagen nicht gemacht: leicht reduziert'); } } // Gewichte: 4.52 eine Stufe leichter, siehe unten
        else if (hitAll && !presc.deload) {
          const inc = ex.kind === 'hold' ? 0.04 : ((profile.answers || {}).exp === 'new' ? 0.03 : ex.role === 'c' ? 0.02 : 0.015);
          base *= 1 + inc; notes.push('Letztes Mal alle Ziele geschafft: +' + Math.round(inc * 100) + ' % Progression');
        }
      }
    }
    if (base == null) {
      calib = true;
      if (ex.kind === 'load') base = estimate1RM(ex, profile) * 0.9;
      else if (ex.kind === 'bw' && ex.bwf > 0) {
        const tc = testCapacity(ex, profile);
        base = tc || EPL(bw * ex.bwf, (lo + hi) / 2 + 2);
        if (tc) calib = false;
      } else if (ex.kind === 'bw') base = hi + 2;
      else if (ex.kind === 'hold') base = (lo + hi) / 2 + 3 * rirT;
    }
    let C = base, dayForm = null, stop = false;
    let setsRec = presc.sets;
    if (done.length) {
      const scores = done.map(s => setScore(ex, s, bw)).filter(x => x > 0);
      if (scores.length) {
        const last = scores[scores.length - 1], best = Math.max(...scores);
        C = 0.7 * last * (1 - f) + 0.3 * best * (1 - f * scores.length);
        if (!calib && base) {
          dayForm = scores[0] / base - 1;
          { const l1 = hist.length ? set1(hist[hist.length - 1]) : null; if (ex.kind === 'load' && dayForm < 0 && l1 && (+done[0].w || 0) > +l1.w + 1e-9) dayForm = 0; } // 4.60: heute mehr Gewicht als zuletzt und weniger Wdh. ist der Preis der Steigerung, keine schlechte Tagesform (vorher 1 Satz weniger)
          if (dayForm <= -0.08 && presc.sets > 2) { setsRec = presc.sets - 1; notes.push(`Tagesform ${pct(dayForm)}: 1 Satz weniger schont die Erholung`); }
          else if (dayForm >= 0.04) notes.push(`Starke Tagesform (${pct(dayForm)})`);
        }
        const drop = 1 - last / best;
        if (scores.length >= 2 && drop >= 0.15) { stop = true; setsRec = done.length; notes.push(`Leistung ${pct(-drop)} gegenüber deinem besten Satz: Übung hier beenden`); }
        if (!stop && done.length >= setsRec && !presc.deload) {
          const avgRir = done.reduce((t, s) => t + Math.min(3, +s.rir || 0), 0) / done.length; // 4.13.2: Reserve über 3 ist ungenau (Nutzerwunsch 21.12.) – zählt höchstens als 3, nie allein als Grund für mehr
          if (avgRir >= rirT + 2 && drop < 0.06 && done.length < presc.sets + 1) { setsRec = done.length + 1; notes.push('Noch viel Reserve: 1 Zusatzsatz lohnt sich'); }
        }
      }
    }
    const out = { calib, notes, setsRec, stop, dayForm, capacity: C, rir: rirT };
    if (ex.kind === 'int') { out.sec = presc.rr[0]; return out; }
    if (ex.kind === 'hold') {
      out.sec = Math.max(5, Math.round(C * (1 - (done.length ? 0 : 0)) - 3 * rirT));
      if (ctx.band) out.sec = Math.max(5, Math.round((C / holdBandF(ctx.band, bw)) - 3 * rirT));
      if (out.sec > hi * 1.6) out.harder = chainStep(ex, 1, profile, loc);
      if (out.sec < lo * 0.5) out.easier = chainStep(ex, -1, profile, loc);
      return out;
    }
    const t = Math.round(lo + 0.6 * (hi - lo));
    if (ex.kind === 'bw' && !(ex.bwf > 0)) {
      out.reps = Math.max(1, Math.round(C - rirT)); out.w = 0; return out;
    }
    const baseLoad = ex.kind === 'bw' ? Math.max(bw * ex.bwf * 0.2, bw * ex.bwf - bandKg(ctx.band)) : 0;
    let opts = ctx.band && ex.kind === 'bw' ? null : withUsed(loadOptions(ex, loc, profile), ex, ctx, hist, done);
    const capReps = L => 30 * (C / L - 1) - rirT;
    if (ex.kind === 'bw' && (!opts || opts.length <= 1)) {
      const r = capReps(baseLoad);
      out.w = 0; out.reps = clampReps(r, hi);
      if (presc.easy) { /* 4.53: nach der Pause keine schwerere Stufe */ } else if (r > hi + 2 && ctx.band) notes.push('Band hilft zu viel: nimm ein leichteres Band oder trainiere ohne');
      else if (r > hi + 2) { out.harder = chainStep(ex, 1, profile, loc); notes.push('Zu leicht: ' + (out.harder ? 'nächste Stufe probieren' : 'langsamer (3 s ablassen) oder Pause am tiefsten Punkt')); }
      if (r < lo - 1) { out.easier = chainStep(ex, -1, profile, loc); if (out.easier) notes.push('Unter dem Zielbereich: leichtere Stufe wäre sinnvoll'); }
      return out;
    }
    /* Doppelte Progression (Gewichte mit fester Auswahl): erst Wdh. bis zur Obergrenze steigern, dann das
       nächste Gewicht und wieder unten anfangen. Gilt nur mit frischem Verlauf, nicht im Deload, nicht mit Band. */
    const lastH = hist.length ? hist[hist.length - 1] : null;
    const lastDays = lastH ? daysAgo(lastH.date) : 999;
    const lastSets = lastH ? (lastH.entry.sets || []).filter(s => s.done !== false && (+s.reps || 0) > 0) : [];
    if (opts && opts.length > 1 && lastSets.length && lastDays <= (ex.kind === 'load' ? 45 : 21) && !presc.deload && !ctx.band && !calib) {
      const lastRIRT = lastH.entry.rirT ?? rirT;
      const anchor = snap(+lastSets[0].w || 0, opts);
      const ai = opts.indexOf(anchor);
      const capR = w => 30 * (C / (baseLoad + w) - 1) - rirT;
      const fit = r => Math.max(lo, Math.min(hi, Math.round(r)));
      const keepNotes = notes.filter(n => !/Progression$/.test(n)); notes.length = 0; notes.push(...keepNotes);
      if (!done.length) {
        const r0 = +lastSets[0].reps || 0, rir0 = lastSets[0].rir == null || lastSets[0].rir === '' ? lastRIRT : +lastSets[0].rir || 0; // ohne Angabe = wie geplant
        // 4.13 (Nutzerwunsch 21.12.: „ich steigere mich super schwierig“): Top-Satz-Regel – mehr Gewicht, sobald der ERSTE Satz die Obergrenze erreicht (nicht schwerer als geplant)
        // und kein Satz mit diesem Gewicht unter die Untergrenze fällt. Vorher mussten ALLE Sätze oben sein – bei Reserve 1–2 fallen die Wdh. von Satz zu Satz (z. B. 8-7-6-4), das schafft man praktisch nie.
        // Spätere Sätze, die unter die Untergrenze rutschen, werden im Training leichter (Back-off, 3.66).
        const atA = lastSets.filter(s => snap(+s.w || 0, opts) === anchor);
        const topFirst = r0 >= hi && (+lastSets[0].rir || 0) >= lastRIRT - 1 && atA.every(s => (+s.reps || 0) >= lo);
        const allTop = topFirst || lastSets.every(s => (+s.reps || 0) >= hi && (+s.rir || 0) <= lastRIRT + 1);
        // 3.27: gelerntes Steigerungstempo – schnell: größerer Sprung / +2 Wdh., langsam: erst 2× oben, dann kleinste Stufe
        const pg = progProfile(ex, hist, presc.rr, bodyweight(profile)); out.prog = pg;
        const prevH = hist.length > 1 ? hist[hist.length - 2] : null;
        const prevTop = prevH && snap(+((prevH.entry.sets || []).find(s => s.done !== false) || {}).w || 0, opts) === anchor && (+(((prevH.entry.sets || []).filter(s => s.done !== false)[0] || {}).reps) || 0) >= hi; // 4.13: Top-Satz
        let w = anchor, reps;
        /* 4.59: früher steigern – erster Satz mindestens in der Mitte des Bereichs (nicht am Limit), höchstens ein Satz und der nur knapp unter der Untergrenze, das nächste Gewicht geht voraussichtlich ab der Untergrenze und wurde nicht zuletzt verfehlt */
        const early = earlyOk(ex, presc.role), nextUp = opts.find(o => o > anchor + 1e-9 && o >= anchor + progStep(ex) - 1e-9), after = o => repsAfter(ex, hist, lastSets[0], o, rirT);
        const missN = (early || ex.kind === 'load') && nextUp != null ? missed(hist, nextUp, lo, rirT) : 0, under = atA.filter(s => (+s.reps || 0) < lo);
        const upNow = early && !topFirst && nextUp != null && anchor > 0 && r0 >= earlyAt([lo, hi]) && (+lastSets[0].rir || 0) >= Math.max(1, lastRIRT - 1) && under.length <= 1 && under.every(s => +s.reps >= lo - 1) && after(nextUp) >= lo - 0.25 && !missN;
        /* 4.52 (Nutzerfreigabe 29.12.): Kraft hält gut 3 Wochen ohne Training. Bis 21 Tage Pause geht es normal weiter; danach einmal eine Stufe leichter mit den Wdh. vom letzten Mal,
           und lief das gut, beim nächsten Mal direkt zurück zum alten Gewicht (statt es über Wochen neu zu erarbeiten). */
        const dn1 = opts.filter(o => o < anchor - 1e-9 && o <= anchor - progStep(ex) + 1e-9).pop() ?? (ai > 0 ? opts[ai - 1] : anchor);
        const backTo = comebackW(hist, opts);
        /* 4.53 (Nutzerfreigabe 29.12., nur für ihn): erstes Training nach ≥ 14 Tagen Pause mit Reserve 3 – gleiches Gewicht, entsprechend weniger Wdh.; nur wenn das klar unter den Bereich fiele, eine Stufe leichter */
        const re3 = Math.min(r0, r0 + Math.min(3, +lastSets[0].rir || 0) - rirT);
        if (presc.easy && lastDays <= 21) { reps = Math.min(hi, re3); if (reps < lo - 1 && dn1 < anchor) { w = dn1; reps = Math.max(lo - 1, Math.min(hi, r0, Math.floor(capR(dn1) + 0.25))); } reps = Math.max(1, reps); notes.push(w < anchor ? 'Nach der Pause mit 3 Wdh. Reserve: heute eine Stufe leichter' : 'Nach der Pause: gleiches Gewicht, aber 3 Wdh. Reserve lassen'); }
        else if (lastDays > 21) { w = dn1; reps = Math.max(lo, Math.min(hi, r0)); if (presc.easy) reps = Math.max(1, lo - 1, Math.min(reps, Math.floor(capR(dn1) + 0.25))); out.comeback = 1; notes.push('Seit ' + Math.round(lastDays) + ' Tagen nicht gemacht: ' + (w < anchor ? 'eine Stufe leichter' : 'gleiches Gewicht') + ' – läuft es gut, bist du nächstes Mal wieder bei ' + String(anchor).replace('.', ',') + ' kg'); }
        else if (backTo > anchor && r0 >= lo && (+lastSets[0].rir || 0) >= Math.min(1, lastRIRT) && capR(backTo) >= lo - 1) { w = backTo; reps = Math.max(lo, Math.min(hi, Math.floor(capR(backTo) + 0.25))); out.comeback = 2; notes.push('Zurück beim Gewicht von vor der Pause'); }
        else if (upNow && !(allTop && r0 >= hi)) {
          w = nextUp; reps = Math.max(lo, Math.min(hi, Math.floor(after(nextUp) + 0.25))); out.up = { from: anchor, to: nextUp, reps0: Math.min(hi, r0 + 1), early: 1 };
          notes.push('Mehr Gewicht statt mehr Wdh.: +' + String(Math.round((nextUp - anchor) * 10) / 10).replace('.', ',') + ' kg, heute ' + reps + ' Wdh. – sind es weniger als ' + lo + ', geht es mit weniger Gewicht weiter');
        }
        else if (missN && allTop && nextUp != null && r0 < hi + Math.min(4, 2 * missN)) { const h2 = hi + Math.min(4, 2 * missN); reps = Math.min(h2, Math.max(hi, r0 + (rir0 >= 1 ? 1 : 0))); notes.push('Das nächste Gewicht war zuletzt zu schwer: hier erst bis ' + h2 + ' Wdh., dann noch einmal probieren'); }
        else if (allTop && pg.speed === 'slow' && (pg.fail || 0) > 0 && !prevTop) /* 4.13: „langsam“ bremst nur, wenn eine Steigerung schon gescheitert ist – sonst hält es sich selbst fest */ { reps = hi; notes.push('Hier steigerst du dich langsamer: Obergrenze noch einmal schaffen, dann mehr Gewicht'); }
        else if (allTop) {
          // 3.24: Langhantel +2,5 kg (Oberkörper) / +5 kg (Unterkörper), Kurzhantel/Maschine/Kabel kleinste Stufe; Wdh. zurück ans untere Ende
          const step = progStep(ex); let up = opts.find(o => o > anchor + 1e-9 && o >= anchor + step - 1e-9);
          if (up != null && pg.speed === 'fast') { const up2 = step ? opts.find(o => o >= anchor + 2 * step - 1e-9) : opts[opts.indexOf(up) + 1]; if (up2 != null && (up2 - anchor) / Math.max(anchor, 1) <= 0.1 && !missN && rir0 >= Math.max(1, lastRIRT - 1) /* 4.60: nie zwei Stufen nach einem Satz am Limit */ && (early ? after(up2) >= lo - 0.25 : capR(up2) >= lo)) up = up2; }
          if (up != null && (baseLoad + up) > 0) { w = up; reps = Math.max(lo, Math.min(hi, Math.floor((early ? after(up) : capR(up)) + 0.25))); /* 4.51: so viele Wdh., wie mit dem neuen Gewicht bei der Ziel-Reserve gehen (vorher immer die Untergrenze: 65×10 → 67,5×5 = Reserve 5+, zu leicht für Wachstum) */ out.up = { from: anchor, to: up, reps0: hi }; notes.push((pg.speed === 'fast' ? 'Hier steigerst du dich schnell: +' : 'Erster Satz oben geschafft: +') + String(Math.round((up - anchor) * 10) / 10).replace('.', ',') + ' kg, heute ' + reps + ' Wdh.' + (reps > lo ? ' – sind es weniger, ist das ok (ab ' + lo + ')' : '')); }
          else { reps = hi; notes.push('Schwerstes Gewicht: langsamer ablassen (3 s) macht es härter'); }
        } else if (r0 < lo - 1 || (r0 < lo && rir0 < 1 && prevH && (q => q && snap(+q.w || 0, opts) === anchor && +q.reps < lo)(set1(prevH))) /* 4.60: zweimal in Folge knapp drunter, zuletzt am Limit → leichter statt endlos dasselbe */) {
          const dn = ai > 0 ? opts[ai - 1] : anchor; w = dn; reps = fit(capR(dn));
          notes.push(dn < anchor ? 'Letztes Mal unter dem Zielbereich: etwas leichter' : 'Leichtestes Gewicht: so viele Wdh. wie sauber möglich');
        } else {
          const easier = rir0 >= Math.max(Math.min(1, lastRIRT), lastRIRT - 1); /* 4.60: am Limit (Reserve 0) nie mehr Wdh. verlangen – sind es beim nächsten Mal mit Reserve 1, geht es weiter */ /* 4.13: Reserve 1 bei Ziel 2 liegt in deinem Zielband 1–2 → trotzdem +1 Wdh. (vorher blieb es bei Reserve 1 ewig gleich) */ const plus = easier ? (pg.speed === 'fast' && rir0 > lastRIRT ? 2 : 1) /* 4.60: +2 nur, wenn mehr Reserve als geplant da war; Reserve 4 zählt wie 3 (vorher gab mehr Luft weniger Steigerung) */ : 0; 
          reps = fit(r0 + plus);
          notes.push(!easier ? 'Gleiches Gewicht und gleiche Wdh. – letztes Mal war es härter als geplant' : reps - r0 >= 2 ? 'Gleiches Gewicht, 2 Wdh. mehr – hier steigerst du dich schnell' : reps > r0 ? 'Gleiches Gewicht, 1 Wdh. mehr als letztes Mal' : 'Gleiches Gewicht und gleiche Wdh. wie letztes Mal');
        }
        out.w = w; out.reps = reps; out.dp = true;
        if (ex.kind === 'load' && ((presc.role === 'main' && w >= 20) || (presc.role === 'sec' && w >= 40))) out.warmup = warmups(w, opts, presc.role === 'sec');
        return out;
      }
      if (dayForm == null || Math.abs(dayForm) < 0.08) {
        const w = +done[0].w || 0; const first = +done[0].reps || hi;
        // 3.66: letzter Satz unter dem Wdh.-Bereich → restliche Sätze etwas leichter (höchstens −10 %, wie in Studien zu Back-off-Sätzen getestet), damit sie im Zielbereich bleiben
        const lastD = done[done.length - 1]; const lw = +lastD.w || w, lr = +lastD.reps || 0;
        if (lr && lr < lo - (presc.easy ? 1 : 0) && lw > 0 && ex.kind === 'load') {
          const w0 = earlyOk(ex, presc.role) && +lastSets[0].w < lw - 1e-9 ? +lastSets[0].w : lw; // 4.59: heute gesteigert und nicht geschafft → zurück zum Gewicht vom letzten Mal, auch wenn das mehr als 10 % sind (12 → 14 kg)
          const lighter = opts.filter(o => o < lw - 1e-9 && o >= Math.min(lw * 0.9, w0) - 1e-9);
          const dn = lighter.filter(o => capR(o) >= lo).pop() ?? lighter[0];
          if (dn != null) { out.w = dn; out.reps = Math.max(lo, Math.min(hi, clampReps(capR(dn), hi))); out.dp = true; out.backoff = true; notes.push('Letzter Satz unter ' + lo + ' Wdh.: etwas leichter, damit die nächsten Sätze im Zielbereich bleiben'); return out; }
        }
        out.w = lw < w ? lw : w; out.reps = Math.max(1, Math.min(first, clampReps(capR(out.w), hi))); out.dp = true;
        return out;
      }
    }
    const ideal = C / (1 + (t + rirT) / 30) - baseLoad;
    if (!opts) opts = rangeList(ex.kind === 'bw' ? 0 : 0.5, Math.max(10, ideal * 2), ideal > 20 ? 2.5 : ideal > 6 ? 1 : 0.5);
    let bestO = null, bestD = Infinity;
    const w0 = lastDays > 45 && ex.kind === 'load' && !done.length && lastSets.length ? Math.max(...lastSets.map(s => +s.w || 0)) : 0; // 4.56.1: nach langer Pause nie schwerer als zuletzt
    let pool = w0 > 0 && opts[0] <= w0 + 1e-9 ? opts.filter(o => o <= w0 + 1e-9) : opts;
    /* 4.60: mitten in der Übung nur mit Grund wechseln – lief der letzte Satz im Bereich und nicht am Limit, nie leichter; schwerer nur eine Stufe, bei viel Reserve und wenn es voraussichtlich im Bereich bleibt; unter dem Bereich nie schwerer */
    if (done.length && ex.kind === 'load' && !ctx.band) {
      const l = done[done.length - 1], lw = +l.w || 0, lr = +l.reps || 0, lq = l.rir == null ? rirT : +l.rir || 0; const k = opts.find(o => o > lw + 1e-9);
      const heavier = lr >= lo && lq >= rirT + 2 && k != null && capReps(k) >= lo && (done.every(s => Math.abs((+s.w || 0) - lw) < 1e-9)); const P2 = opts.filter(o => (o <= lw + 1e-9 || heavier && o === k) && !(lr >= lo && lq >= 1 && o < lw - 1e-9));
      if (lw > 0 && P2.length) pool = P2;
      /* 4.62: auch an schlechten Tagen ab Satz 2 höchstens 10 % leichter (gibt es dort keine Stufe, genau eine) – vorher galt die Grenze nur bei normaler Tagesform (Curls 10 → 8 kg, Seitheben 8 → 6 kg); zurück zum Gewicht vom letzten Mal geht immer */
      const dn1 = opts.filter(o => o < lw - 1e-9).pop(), bk = lastSets.length && +lastSets[0].w < lw - 1e-9 ? +lastSets[0].w : lw, fl = Math.min(lw * 0.9, dn1 ?? lw, bk), P3 = pool.filter(o => o >= fl - 1e-9); if (lw > 0 && P3.length) pool = P3;
    }
    for (const o of pool) {
      const L = baseLoad + o; if (!(L > 0)) continue;
      const r = capReps(L);
      let d;
      if (r >= lo && r <= hi) d = Math.abs(r - t); else d = 10 + (r < lo ? (lo - r) * 1.3 : (r - hi));
      if (d < bestD - 0.25 || (Math.abs(d - bestD) <= 0.1 && o > (bestO ?? -1))) { bestD = d; bestO = o; }
    }
    if (bestO == null) bestO = snap(ideal, opts);
    const r = capReps(baseLoad + bestO);
    out.w = bestO; out.reps = clampReps(r, hi);
    if (ex.kind === 'bw' && bestO === 0 && r < hi + 1.5) {
      if (r < lo - 1) { out.easier = chainStep(ex, -1, profile, loc); if (out.easier) notes.push('Unter dem Zielbereich: leichtere Stufe wäre sinnvoll'); }
      if (calib && !done.length) notes.unshift('Geschätzt aus deinem Fragebogen: der erste Satz kalibriert alles Weitere');
      return out;
    }
    if (r > hi + 1.5) {
      if (ex.kind === 'bw') out.harder = chainStep(ex, 1, profile, loc);
      notes.push(opts[opts.length - 1] <= bestO ? 'Schwerstes verfügbares Gewicht: Wdh. über dem Zielbereich sind okay, langsameres Tempo macht es härter' : 'Mehr Wdh. als geplant');
    }
    if (r < lo - 0.5) notes.push(opts[0] >= bestO ? 'Leichtestes Gewicht: so viele Wdh. wie sauber möglich' : 'Wdh. unter dem Zielbereich');
    if (!done.length && ex.kind === 'load' && ((presc.role === 'main' && bestO >= 20) || (presc.role === 'sec' && bestO >= 40))) out.warmup = warmups(bestO, opts, presc.role === 'sec');
    if (calib && !done.length) notes.unshift('Erste Einheit mit dieser Übung: Gewicht ist geschätzt, dein erster Satz kalibriert alles Weitere');
    return out;
  }
  const LOWER_M = ['quads', 'hams', 'glutes'];
  function progStep(ex) { return ex.eq && ex.eq.includes('bb') ? (ex.prim.some(m => LOWER_M.includes(m)) ? 5 : 2.5) : 0; }
  // 3.24: Stillstand = in den letzten 3 Einheiten kein neuer Bestwert (mind. 4 Einheiten Verlauf, beste Satz-Leistung)
  function stalled(ex, hist, bw) {
    hist = (hist || []).filter(h => !(h.entry.rd || h.dl)); if (!ex || ex.kind === 'hold' || ex.kind === 'int' || hist.length < 4) return false; // 4.60: leichte Tage und leichtere Wochen zählen nicht als Stillstand
    const b = hist.map(h => sessionBest(ex, h.entry, h.bw || bw)); const last3 = b.slice(-3), before = b.slice(0, -3);
    const raw = hist.map(h => rawBest(ex, h, bw));
    return Math.max(...last3) <= Math.max(...before) * 1.005 && Math.max(...raw.slice(-3)) <= Math.max(...raw.slice(0, -3)) * 1.005;
  }
  /* 4.7 (Auftrag 18.12.): Deload nur bei Bedarf – reine Entscheidung, app.js liefert die Daten.
     in: { w (Wochen am Stück), sessions28, effSets28 (effektive Sätze aller Muskeln, 28 Tage), stalledN, fallingN, fwCount, r0Sets, r0Total, plRatio (geschafft/geplant der letzten 3 Einheiten oder null) }
     Belastung = ≥ 7 Einheiten in 28 Tagen UND effektive Sätze/Woche (Summe aller Muskeln) ≥ 40. Zeichen geben Punkte (P). */
  function deloadCheck(i) {
    const why = []; let P = 0;
    const load = (i.sessions28 || 0) >= 7 && (i.effSets28 || 0) / 4 >= 40;
    if ((i.stalledN || 0) >= 2) { P += 1; why.push('Kein neuer Bestwert seit 3 Einheiten bei ' + i.stalledN + ' Übungen'); }
    if ((i.fallingN || 0) >= 1) { P += 1; why.push('Leistung fällt seit 3 Einheiten'); }
    if ((i.fwCount || 0) >= 1) { P += i.fwCount >= 2 ? 2 : 1; why.push('Formwerk meldet Ermüdung'); }
    if ((i.r0Total || 0) >= 10 && (i.r0Sets || 0) / i.r0Total >= 0.4) { P += 1; why.push('Oft bis ans Limit trainiert (' + Math.round(i.r0Sets / i.r0Total * 100) + ' % ohne Reserve)'); }
    if (i.plRatio != null && i.plRatio < 0.85) { P += 1; why.push('Geplante Sätze zuletzt nicht geschafft (' + Math.round(i.plRatio * 100) + ' %)'); }
    const w = i.w || 1;
    const net = w >= 9 && P >= 1; // Sicherheitsnetz: viele harte Wochen am Stück
    const need = !!(load && ((w >= 5 && P >= 2) || (w >= 4 && P >= 3) || net));
    if (need && net) why.push('9 harte Wochen am Stück');
    return { need, load, P, why, low: !load && P > 0 };
  }
  /* ================= 4.19 (Auftrag 22.12.): Plateau-Finder – reine Rechnung, app.js liefert die Daten =================
     Vergleichbar = keine leichte Woche, nicht wegen Erholung reduziert, nicht abgebrochen, nicht die ersten 2 Einheiten nach ≥ 10 Tagen Pause.
     Ab 4.19 steht das am Training (workout.flags {deload, reduced, aborted, reentry}, entry.rd = Übung reduziert); ältere werden vorsichtig geschätzt, Unklares zählt nicht mit. */
  const PLAT = { n: 3, gapAvg: 10, gapMax: 14, rec: 10, sleep: 0.75, setsPart: 0.7, reentry: 10, reentryN: 2, minDays: 20 };
  const dDiff = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  function wFlags(workouts) { // Map Training → {deload, reduced, aborted, reentry, est}
    const W = workouts.filter(w => !w.mini).slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ts || 0) - (b.ts || 0)); const out = new Map(); let left = 0;
    W.forEach((w, i) => {
      if (i && dDiff(W[i - 1].date, w.date) >= PLAT.reentry) left = PLAT.reentryN;
      const f = Object.assign({}, w.flags || {}); if (left > 0) { f.reentry = 1; left--; }
      if (!w.flags) { f.est = 1; const R = (w.exercises || []).filter(e => e.rirT != null);
        if (R.length >= 2 && R.every(e => +e.rirT >= 3)) f.deload = 1;                                                      // leichtere Woche = überall Reserve 3
        const pl = (w.pl || []).reduce((t, x) => [t[0] + x[1] + (x[3] || 0), t[1] + x[2]], [0, 0]); if (pl[0] >= 4 && pl[1] < pl[0] / 2) f.aborted = 1; }
      out.set(w, f); });
    return out;
  }
  const platSets = (ex, entry) => (entry.sets || []).filter(s => s.done !== false && (ex.kind === 'hold' ? +s.sec > 0 : +s.reps > 0));
  // Leistung eines Satzes nur aus Gewicht × Wdh. (ohne Reserve); Körpergewicht immer mit demselben Wert, damit nur Wdh. und Zusatzgewicht zählen
  function platVal(ex, s, bw) { if (ex.kind === 'hold') return +s.sec || 0; if (ex.kind === 'bw' && !(ex.bwf > 0)) return (+s.reps || 0) * 1 + (+s.w || 0) * 0.5; const L = effLoad(ex, s, bw); return L > 0 ? EPL(L, +s.reps || 0) : +s.reps || 0; }
  function comparable(ex, workouts, bw) {
    const fl = wFlags(workouts); const all = [];
    for (const [w, f] of fl) for (const e of w.exercises || []) { if (e.exId !== ex.id) continue; const S = platSets(ex, e); if (!S.length) continue;
      const v = S.map(s => platVal(ex, s, bw)); const k = v.indexOf(Math.max(...v)); const w1 = s => ex.kind === 'hold' ? 0 : ex.kind === 'bw' ? (+s.w || 0) - bandKg(s.band) : +s.w || 0;
      all.push({ date: w.date, f, rd: e.rd, rr: e.rr, val: v[k], top: S[k], maxW: Math.max(...S.map(w1)), maxWr: Math.max(...S.filter(s => w1(s) === Math.max(...S.map(w1))).map(s => +s.reps || 0)), ok: !(f.deload || f.reduced || f.aborted || f.reentry || e.rd) }); }
    // alte Einheiten ohne Angabe: klar leichter als sonst (≤ 93 % des üblichen Gewichts, ohne mehr Leistung) → vermutlich reduziert, zählt nicht mit
    if (ex.kind === 'load') all.forEach((h, i) => { if (!h.ok || !h.f.est) return; const p = all.slice(0, i).filter(x => x.ok).slice(-3); if (p.length < 2) return; const m = p.map(x => x.maxW).sort((a, b) => a - b)[Math.floor(p.length / 2)]; if (h.maxW <= m * 0.93 && h.val < Math.max(...p.map(x => x.val))) { h.ok = false; h.guess = 1; } });
    return all;
  }
  // Steigerung = mehr Leistung (Gewicht × Wdh.) als je zuvor oder mehr Gewicht bei Wdh. im Zielbereich
  function platUp(h, prev) { if (!prev.length) return true; const bv = Math.max(...prev.map(x => x.val)), bw = Math.max(...prev.map(x => x.maxW)); return h.val > bv * 1.005 || (h.maxW > bw && h.maxWr >= ((h.rr || [5])[0])); }
  /* Plateau: die letzten 3 vergleichbaren Einheiten ohne Steigerung, mind. 1 davor. null = kein Plateau. */
  function plateauFind(ex, workouts, bw, today) {
    if (!ex || ex.kind === 'int') return null; const all = comparable(ex, workouts, bw), C = all.filter(h => h.ok); if (C.length < PLAT.n + 1) return null;
    const i0 = C.length - PLAT.n; for (let i = i0; i < C.length; i++) if (platUp(C[i], C.slice(0, i))) return null;
    const last = C[C.length - 1]; if (today && dDiff(last.date, today) > 21) return null; const prev = C.slice(0, i0); const best = prev.reduce((a, b) => b.val >= a.val ? b : a);
    const span = all.filter(h => h.date >= C[i0 - 1].date && h.date <= last.date).map(h => h.date);
    return { dates: C.slice(i0).map(h => h.date), from: C[i0 - 1].date, span, best: { date: best.date, w: best.top.w, reps: best.top.reps, sec: best.top.sec, val: best.val, maxW: Math.max(...prev.map(x => x.maxW)) }, last: { w: last.top.w, reps: last.top.reps, sec: last.top.sec } };
  }
  const medOf = a => { const x = a.filter(v => v != null).sort((p, q) => p - q), n = x.length; return n ? (n % 2 ? x[(n - 1) / 2] : (x[n / 2 - 1] + x[n / 2]) / 2) : null; };
  /* Wahrscheinlichster Grund, feste Reihenfolge: selten → Erholung/Schlaf → zu wenige Sätze → kein klarer Grund.
     day = {JJJJ-MM-TT: {rec, sleep}} aus Formwerk, sets = Sätze/Woche des Hauptmuskels (Schnitt 4 Wochen), target = Wochenziel */
  function plateauReason(pf, i) {
    const g = pf.span.slice(1).map((d, k) => dDiff(pf.span[k], d)); const avg = g.reduce((a, b) => a + b, 0) / Math.max(1, g.length), max = Math.max(0, ...g);
    if (g.length && (avg > PLAT.gapAvg || max > PLAT.gapMax)) return { cause: 'rare', avg: Math.round(avg), max };
    const lo = isoAdd(pf.dates[pf.dates.length - 1], -60), D = Object.entries(i.day || {}).filter(([d]) => d >= lo && d <= pf.dates[pf.dates.length - 1]).map(x => x[1]);
    const mr = D.filter(x => x.rec != null).length >= PLAT.minDays ? medOf(D.map(x => x.rec)) : null, ms = D.filter(x => x.sleep != null).length >= PLAT.minDays ? medOf(D.map(x => x.sleep)) : null;
    const T = pf.dates.map(d => (i.day || {})[d] || {}); const badR = T.filter(x => mr != null && x.rec != null && x.rec <= mr - PLAT.rec), badS = T.filter(x => ms != null && x.sleep != null && x.sleep <= ms - PLAT.sleep);
    if (T.filter(x => badR.includes(x) || badS.includes(x)).length >= 2) { const sl = badS.length >= badR.length; const av = k => { const v = T.map(x => x[k]).filter(x => x != null); return v.reduce((a, b) => a + b, 0) / v.length; };
      return sl ? { cause: 'rec', what: 'sleep', val: Math.round(av('sleep') * 10) / 10, usual: Math.round(ms * 10) / 10, days: badS.length } : { cause: 'rec', what: 'rec', val: Math.round(av('rec')), usual: Math.round(mr), days: badR.length }; }
    if (i.target > 0 && i.sets != null && i.sets < i.target * PLAT.setsPart) return { cause: 'sets', sets: Math.round(i.sets * 10) / 10, target: i.target };
    return { cause: 'none', noRec: mr == null && ms == null };
  }
  /* Nachprüfung: vergleichbare Einheiten nach der Übernahme gegen den Stand davor. null = noch keine 3. */
  function plateauAfter(ex, workouts, bw, base, since) {
    const C = comparable(ex, workouts, bw).filter(h => h.ok && h.date > since); if (C.length < PLAT.n) return { n: C.length, done: false };
    const X = C.slice(0, PLAT.n); const up = X.some(h => h.val > base.val * 1.005 || (h.maxW > base.maxW && h.maxWr >= ((h.rr || [5])[0]))); const b = X.reduce((a, q) => q.val > a.val ? q : a);
    return { n: PLAT.n, done: true, up, best: { w: b.top.w, reps: b.top.reps, sec: b.top.sec }, pct: base.val > 0 ? Math.round((b.val / base.val - 1) * 1000) / 10 : null };
  }
  /* 4.8: Plateau-Leiter je Übung. cur = {stage, since} oder null; in = {stalled, sessions28, sessionsSince, skip, today}.
     Stufe 1 = Stillstand bei regelmäßigem Training (Hinweis Pause/Reserve) · 2 = weitere 3 Einheiten ohne Bestwert (Wdh.-Bereich wechseln) · 3 = weitere 3 (Variante tauschen).
     Springt nur mit neuen Einheiten vor, nie zurück außer durch einen neuen Bestwert (Stufe 0). skip (Deload, Wiedereinstieg, rot) ändert nichts. */
  function plateauStep(cur, i) {
    if (i.skip) return cur || null;
    const st0 = cur ? cur.stage : 0;
    if (!i.stalled) return st0 > 0 ? { stage: 0, since: i.today } : (cur || null);
    if ((i.sessions28 || 0) < 3) return cur || null;
    if (st0 === 0) return { stage: 1, since: i.today };
    if (st0 < 3 && (i.sessionsSince || 0) >= 3) return Object.assign({}, cur, { stage: st0 + 1, since: i.today });
    return cur;
  }
  // 4.8: Wdh.-Bereich wechseln (Grund 6–10 ↔ 5–8, Ergänzung 8–12 ↔ 10–15)
  // 4.10: Vorschläge bleiben innerhalb der festen Bereiche (REP_POLICY): Grund ≤ 10, Ergänzung ≤ 12, Isolation ≤ 14 (Seitheben 16 über `ex`)
  function plateauRR(role, cur, ex) {
    if (role === 'main') return cur[1] >= 10 ? [5, 8] : [6, 10];
    if (role === 'sec') return cur[1] >= 12 ? [6, 10] : [8, 12];
    const top = ((ex && ex.prim) || [])[0] === 'sdelt' ? REP_POLICY.side[1] : REP_POLICY.iso[1];
    return cur[1] >= top ? [6, 10] : [8, top];
  }
  /* 4.9: Körpergewicht-Trend in %/Woche über die letzten 28 Tage (Regressionsgerade, ≥ 4 Einträge über ≥ 21 Tage) – sonst null. bwLog = [{d, kg}] */
  function bwTrendPct(bwLog, today) {
    const from = isoAdd(today, -28); const a = (bwLog || []).filter(x => x && x.d >= from && x.d <= today && x.kg > 0).sort((p, q) => (p.d < q.d ? -1 : 1));
    if (a.length < 4) return null; const t0 = new Date(a[0].d + 'T12:00:00').getTime(); const xs = a.map(x => (new Date(x.d + 'T12:00:00').getTime() - t0) / 864e5);
    if (xs[xs.length - 1] < 21) return null;
    const n = a.length, mx = xs.reduce((p, q) => p + q, 0) / n, my = a.reduce((p, q) => p + q.kg, 0) / n;
    let sxy = 0, sxx = 0; a.forEach((x, i) => { sxy += (xs[i] - mx) * (x.kg - my); sxx += (xs[i] - mx) ** 2; });
    return sxx ? Math.round(sxy / sxx * 7 / my * 1000) / 10 : null;
  }
  // Hinweis „Gewicht sinkt schnell und Kraft fällt“: Trend < −0,5 %/Woche UND ≥ 2 Grundübungen fallend/stillstehend
  function cutWarn(bwLog, weak, today) { const r = bwTrendPct(bwLog, today || todayISO()); return r != null && r < -0.5 && (weak || 0) >= 2 ? { pct: r } : null; }
  function clampReps(r, hi) { return Math.max(1, Math.min(Math.floor(r + 0.35), hi + 6)); }
  function pct(x) { return (x > 0 ? '+' : '−') + Math.abs(Math.round(x * 100)) + ' %'; }
  function warmups(w, opts, short) {
    const out = []; const seen = new Set([w]);
    for (const [p, r] of short ? [[0.6, 5], [0.8, 2]] : [[0.45, 8], [0.65, 4], [0.82, 2]]) {
      const v = snap(w * p, opts); if (!seen.has(v) && v > 0) { seen.add(v); out.push({ w: v, reps: r }); }
    }
    return out;
  }

  /* ================= Mini-Einheit (3.48, Nutzerwunsch 12.12.) =================
     Zusätzlich zum Studio: jeden zweiten Tag 2–4 Sätze Brust (Liegestütze) + Bizeps (Kurzhantel-Curls), 2 Wdh. Reserve, ≈ 7 min, alles mit einem Haken.
     Sätze zählen im Wochenvolumen mit (Studio-Vorschläge rechnen sie ein), Pläne bleiben unverändert.
     Belege: Volumen entscheidet, Häufigkeit nur praktisch (Saric 2018, Metaanalyse 2019); je Einheit bringen > ≈ 11 anteilige Sätze kaum mehr (Pelland/Remmert) →
     kleine Einheiten nutzen jeden Satz; Reserve 2 hält die Erholung kurz (Morán-Navarro 2017: Versagen verlängert sie um 24–48 h); Liegestütze ≈ Bankdrücken bei gleicher Last (Kikuchi 2017);
     tägliche kleine Dosis (Nippard-Selbstversuch 2025, Untrainierten-Studie mit Absenken) – nur Hinweise, daher Start mit 2 Sätzen und jeden zweiten Tag. */
  function miniCfg(profile) { const m = ((profile && profile.settings) || {}).mini; if (!(m && m.on)) return null; const c = Object.assign({ muscles: ['chest', 'biceps'], sets: 0 }, m); c.muscles = (c.muscles || []).slice(); if (!c.noSide && !c.muscles.includes('sdelt')) c.muscles.push('sdelt'); return c; }
  function isoAdd(iso, n) { return todayISO(new Date(new Date(iso + 'T12:00:00').getTime() + n * 864e5)); }
  function miniPlan(profile, ctx) {
    ctx = ctx || {}; const cfg = miniCfg(profile); const today = ctx.today || todayISO();
    const out = { on: !!cfg, due: false, done: false, why: '', next: isoAdd(today, 1), items: [], muscles: [], minutes: 0, wk: {} };
    if (!cfg) return out;
    const minis = (ctx.minis || []).slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ts || 0) - (b.ts || 0)); const real = ctx.workouts || [];
    const lastMini = minis.length ? minis[minis.length - 1].date : null;
    const rd = ctx.ready || null; const plan = ctx.plan || profile.plan || null;
    if (lastMini === today) { out.done = true; out.next = isoAdd(today, 1); out.why = 'Heute schon gemacht'; return out; }
    if (!ctx.force) {
      if (real.some(w => w.date === today)) { out.why = 'Heute war Studio – Mini ab morgen wieder'; return out; }
      // 3.69 (Nutzerwunsch 20.12.): auch am Tag nach dem Studio kein Mini – erholen; sonst fast täglich
      if (real.some(w => w.date === isoAdd(today, -1))) { out.why = 'Gestern war Studio – heute erholen, Mini ab morgen wieder'; return out; }
    }
    if (rd && (rd.color === 'red' || rd.sick)) { out.why = 'Erholung heute schwach – Mini heute lieber auslassen'; return out; }
    const sore = (rd && rd.sore) || {}; const pain = new Set(((rd && rd.pain) || []).filter(x => +x.lvl >= 1).map(x => x.inj).filter(Boolean));
    const sow = todayISO(startOfWeek(new Date(today + 'T12:00:00'))); const got = weeklyMuscleSets(real.concat(minis), sow);
    const T = volTargets(profile, plan, false, { _eff: !!ctx.eff });
    const yday = isoAdd(today, -1); const ySets = weeklyMuscleSets(real.filter(w => w.date === yday), yday);
    const exOf = id => DB.byId[id] || ((profile.custom || []).find(e => e.id === id));
    const eq = locEquip(profile, 'home'); const hist = ctx.hist || (() => []);
    const wi = plan ? weekInfo(plan, profile) : { deload: false };
    const nMini = minis.length; let base = cfg.sets > 0 ? Math.min(4, Math.max(1, +cfg.sets)) : (nMini < 3 ? 2 : 3); if (wi.deload) base = Math.max(1, Math.round(base * 0.6));
    const skipM = skipMuscles(profile); const items = []; const skipped = [];
    // 3.63: Abstand je Muskel – Bizeps täglich (erholt sich schnell), Brust und Seitheben jeden zweiten Tag
    const GAP = { chest: 2, biceps: 1, sdelt: 2 }; let nextDue = null;
    const hitsM = (x, m) => m === 'chest' ? x.pat === 'hpush' : (x.prim || []).includes(m);
    const lastDateOf = m => { for (let i = minis.length - 1; i >= 0; i--) if ((minis[i].exercises || []).some(e => { const x = exOf(e.exId); return x && hitsM(x, m); })) return minis[i].date; return null; };
    // Gewicht (3.63, Nutzerwunsch: wie im Studio): Verlauf dieser Übung, sonst Kurzhantel-Gewicht aus dem Studio für denselben Muskel; auf die Gewichtsliste gerundet
    const snapKg = (ex, kg) => { const o = loadOptions(ex, 'home', profile) || []; if (!o.length) return Math.round(kg * 2) / 2; let b = o[0]; for (const v of o) if (v <= kg + 1e-9) b = v; return b; };
    const miniRR = x => (Array.isArray((profile.exRR || {})[x.id]) && profile.exRR[x.id]) || (x.kind === 'load' && repRange('iso', x)) || x.rr; // 4.10
    const kgFor = (ex, m, room) => {
      const h = hist(ex.id);
      if (h && h.length) { try { const sl = { id: 'mini-' + m, r: 'iso', p: [m], sets: room, rr: repRange('iso', ex) || ex.rr, ex: { home: ex.id } }; const pr = prescription(sl, ex, profile, plan || {}); pr.rir = 2; pr.sets = room; const rec = recommend(ex, pr, [], h, { profile, loc: 'home' }); if (rec && rec.w > 0) return { w: rec.w, reps: rec.reps || 0 }; } catch (e) { /* weiter */ } }
      const rs = real.slice().sort((a, b) => a.date < b.date ? 1 : -1); const ws = [];
      for (const wo of rs) { for (const e of wo.exercises || []) { const x = exOf(e.exId); if (x && x.kind === 'load' && (x.eq || []).includes('db') && hitsM(x, m)) for (const q of e.sets || []) if (q.done !== false && q.w > 0) ws.push(q.w); } if (ws.length >= 3) break; }
      if (!ws.length) return { w: 0, reps: 0 }; ws.sort((a, b) => a - b); return { w: snapKg(ex, ws[Math.floor(ws.length / 2)]), reps: 0 };
    };
    // Wdh. ohne Gewichtsvorgabe: gleiche Übung wie zuletzt, eine Wdh. mehr bis zur Obergrenze
    const repsFor = x => { const last = lastOf(y => y.id === x.id); const lo = miniRR(x)[0], hi = miniRR(x)[1]; const rs = last ? last.sets.map(q => +q.reps || 0).filter(Boolean) : [];
      if (!rs.length) return { reps: Math.round((lo + hi) / 2), note: '' }; const mn = Math.min(...rs);
      if (mn >= hi) return { reps: hi, note: 'Obergrenze erreicht – nimm etwas mehr Gewicht' }; if (mn < lo) return { reps: lo, note: '' }; return { reps: Math.min(hi, mn + 1), note: 'Wie letztes Mal, eine Wdh. mehr' }; };
    const lastOf = pred => { for (let i = minis.length - 1; i >= 0; i--) for (const e of minis[i].exercises || []) { const x = exOf(e.exId); if (x && pred(x)) return { ex: x, sets: (e.sets || []).filter(q => q.done !== false) }; } return null; };
    for (const m of cfg.muscles) {
      const g = m === 'chest' ? 'brust' : m === 'biceps' ? 'bizeps' : m === 'sdelt' ? 'schultern' : null;
      const Tm = m === 'biceps' && !ctx.eff && !lowMuscles(profile).has(m) ? Math.max(T[m] || 0, 14) : T[m];
      if (skipM.has(m) || !(Tm > 0)) { skipped.push(m + ': weggelassen'); continue; }
      if (!ctx.force) { const ld = lastDateOf(m); if (ld && isoAdd(ld, GAP[m] || 2) > today) { const nd = isoAdd(ld, GAP[m] || 2); if (!nextDue || nd < nextDue) nextDue = nd; skipped.push(m + ': Pause'); continue; } }
      if (got[m] >= Tm) { skipped.push(m + ': Wochenziel erreicht'); continue; }
      if (m === 'sdelt' && rd && rd.yesterdayBaseball && bbHurt(rd)) { skipped.push(m + ': Baseball gestern'); continue; }
      if (ySets[m] >= 6) { skipped.push(m + ': gestern viel Studio'); continue; }
      if (g && (sore[g] || 0) >= 2) { skipped.push(m + ': Muskelkater'); continue; }
      let room = Math.max(1, Math.min(m === 'sdelt' ? Math.min(base, 3) : base, Math.round(Tm - got[m])));
      if (ctx.light && m === 'chest') room = Math.min(room, 2); // Studio morgen: Brust schonen (2 Sätze, Reserve 3)
      let ex = null, reps = null, w = 0, why = '';
      if (m === 'chest') {
        const chain = allExercises(profile).filter(e => e.grp === 'push' && e.pat === 'hpush' && available(e, eq)).sort((a, b) => a.rank - b.rank);
        if (!chain.length) { skipped.push(m + ': keine Übung'); continue; }
        const last = lastOf(x => x.grp === 'push' && x.pat === 'hpush');
        if (last && available(last.ex, eq)) {
          ex = last.ex; const rs = last.sets.map(q => +q.reps || 0); const lo = ex.rr[0], hi = ex.rr[1];
          if (rs.length && Math.min(...rs) >= hi) { const up = chainStep(ex, 1, profile, 'home'), ux = up && exOf(up);
            const failed = ux && minis.some(w => w.date >= isoAdd(today, -90) && (w.exercises || []).some(e => e.exId === up && (e.sets || []).length && Math.max(...e.sets.map(q => +q.reps || 0)) < ux.rr[0] - 1)); // 4.60: schwerere Variante war zuletzt zu schwer → erst 3 Wdh. über die Obergrenze, sonst pendelt es
            if (failed && Math.min(...rs) < hi + 3) { reps = Math.min(...rs) + 1; why = 'Schwerere Variante war zuletzt zu schwer – hier erst bis ' + (hi + 3) + ' Wdh.'; } else if (up) { ex = exOf(up); reps = ex.rr[0] + 2; why = 'Schwerere Variante – letztes Mal alle Sätze bei ' + hi + ' Wdh.'; } else { reps = hi; why = 'Obergrenze – langsam und mit Pause oben'; } }
          else if (rs.length && Math.max(...rs) < lo - 1) { const dn = chainStep(ex, -1, profile, 'home'); if (dn) { ex = exOf(dn); reps = ex.rr[1] - 2; why = 'Leichtere Variante – letztes Mal unter ' + lo + ' Wdh.'; } else reps = lo; }
          else { reps = Math.min(hi, Math.max(lo, (rs.length ? Math.min(...rs) : lo) + 1)); why = 'Wie letztes Mal, eine Wdh. mehr'; }
        } else {
          // Start: wer im Studio schwer drückt, beginnt mit Füßen erhöht, sonst normal
          const bw = bodyweight(profile); let strong = false;
          for (const wo of real) for (const e of wo.exercises || []) { const x = exOf(e.exId); if (x && x.pat === 'hpush' && x.kind === 'load') for (const q of e.sets || []) if (q.done !== false && q.w >= 0.7 * bw && q.reps >= 5) strong = true; }
          ex = (strong && chain.find(e => e.id === 'decline-pushup')) || chain.find(e => e.id === 'pushup') || chain[Math.min(chain.length - 1, 2)];
          reps = Math.round((ex.rr[0] + ex.rr[1]) / 2); why = strong ? 'Start: Füße erhöht (du drückst im Studio schwer)' : 'Start: normale Liegestütze';
        }
      } else if (m === 'biceps') {
        const nBi = minis.filter(x => (x.exercises || []).some(e => { const y = exOf(e.exId); return y && y.prim.includes('biceps'); })).length;
        const first = ['incline-curl', 'db-curl'].map(exOf).find(e => e && available(e, eq));
        const ham = exOf('hammer-curl'); const pool = [first, ham && available(ham, eq) ? ham : null].filter(Boolean);
        if (!pool.length) { skipped.push(m + ': keine Übung'); continue; }
        ex = pool[nBi % pool.length]; why = ex.id === 'hammer-curl' ? 'Hammer-Curls: Oberarmmuskel und Unterarm, schont das Handgelenk' : ex.id === 'incline-curl' ? 'Schrägbank: größte Dehnung für den Bizeps' : 'Klassisch mit Drehung des Handgelenks';
        const rp = repsFor(ex); reps = rp.reps; const kg = kgFor(ex, 'biceps', room); w = kg.w; if (kg.reps && kg.w) reps = Math.max(miniRR(ex)[0], Math.min(miniRR(ex)[1], kg.reps)); if (rp.note) why += ' · ' + rp.note;
      } else if (m === 'sdelt') {
        ex = ['db-lateral', 'lean-lateral'].map(exOf).find(e => e && available(e, eq));
        if (!ex) { skipped.push(m + ': keine Übung'); continue; }
        const rp = repsFor(ex); reps = rp.reps; const kg = kgFor(ex, 'sdelt', room); w = kg.w; if (kg.reps && kg.w) reps = Math.max(miniRR(ex)[0], Math.min(miniRR(ex)[1], kg.reps)); why = 'Seitliche Schulter: erholt sich schnell, verträgt häufiges leichtes Training' + (rp.note ? ' · ' + rp.note : '');
      }
      if (!ex) continue;
      if (painOf(ex).some(t => pain.has(t))) { skipped.push(m + ': Schmerz'); continue; }
      const lt = !!ctx.light && m === 'chest'; if (lt) { reps = Math.max(1, reps - 1); why = 'Schonend vor dem Studio: Reserve 3'; }
      items.push({ m, exId: ex.id, name: ex.name, sets: room, rr: miniRR(ex), reps, w, kind: ex.kind, why, rir: lt ? 3 : 2 });
    }
    out.wk = {}; for (const m of cfg.muscles) out.wk[m] = [Math.round(got[m] * 10) / 10, m === 'biceps' && !ctx.eff ? Math.max(T[m] || 0, 14) : T[m]];
    if (!items.length && nextDue && skipped.every(x => /: Pause$/.test(x) || /Wochenziel|weggelassen/.test(x))) { out.next = nextDue; out.why = 'Jeden zweiten Tag'; return out; }
    if (!items.length) { out.why = skipped.length ? 'Heute nichts zu tun (' + skipped.join(' · ') + ')' : 'Heute nichts zu tun'; return out; }
    out.items = items; out.muscles = items.map(i => i.m); out.due = true; out.next = today;
    out.minutes = Math.max(3, Math.round(items.reduce((t, i) => t + i.sets, 0) * 1.2)); out.skipped = skipped;
    return out;
  }
  /* 4.53 (Nutzerfreigabe 29.12., nur für ihn): Schutz in Trainingspausen – nach 7 Tagen ohne Reiz für Brust/Rücken je 2 leichte Sätze (Liegestütz, Rudern an den Ringen), Reserve 3, etwa 10 min.
     Grund: der Schutz vor starkem Muskelkater nach der letzten Einheit lässt über Wochen nach; kleine Vorreize frischen ihn auf (Belege schwach → nur Vorschlag, nie Pflicht).
     Läuft auch bei ausgeschalteter Mini; nie bei rot/krank, Muskelkater ≥ 2, passendem Schmerz oder „Nicht trainieren“. Gleiche Form wie miniPlan. */
  function guardMini(profile, ctx) {
    ctx = ctx || {}; const today = ctx.today || todayISO(); const out = { on: false, guard: true, due: false, done: false, why: '', next: isoAdd(today, 7), items: [], muscles: [], minutes: 0, wk: {}, days: 0 };
    const minis = ctx.minis || [], real = ctx.workouts || []; if (real.length < 3) return out;
    const exOf = id => DB.byId[id] || ((profile.custom || []).find(e => e.id === id)); const dd = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
    const tm = minis.find(w => w.date === today && w.guard); if (tm) { out.on = out.done = true; out.why = 'Heute schon gemacht'; return out; }
    const last = real.reduce((m, w) => w.date > m ? w.date : m, ''); out.days = dd(last, today); if (out.days < 7) return out;
    const rd = ctx.ready || null; if (rd && (rd.color === 'red' || rd.sick)) return out;
    const sore = (rd && splitSore(rd).sore) || {}; const pain = new Set(((rd && rd.pain) || []).filter(x => +x.lvl >= 1).map(x => x.inj).filter(Boolean));
    const skip = skipMuscles(profile), eq = locEquip(profile, 'home'); const hist = ctx.hist || (() => []); const items = [];
    for (const [m, ids, hit, gs] of [['chest', ['pushup', 'incline-pushup', 'knee-pushup'], ['chest'], ['brust']], ['back', ['ring-row-incline', 'ring-row'], ['lats', 'upperback'], ['lat', 'trapez']]]) {
      if (hit.every(q => skip.has(q)) || gs.some(g => (sore[g] || 0) >= 2)) continue;
      const lastM = real.concat(minis).reduce((d, w) => w.date > d && (w.exercises || []).some(e => { const x = exOf(e.exId); return x && (x.prim || []).some(q => hit.includes(q)) && (e.sets || []).some(s => s.done !== false); }) ? w.date : d, ''); if (lastM && dd(lastM, today) < 7) continue;
      const ex = ids.map(exOf).find(e => e && available(e, eq) && !painOf(e).some(t => pain.has(t))); if (!ex) continue;
      const rr = Array.isArray((profile.exRR || {})[ex.id]) ? profile.exRR[ex.id] : ex.rr; /* 4.56.1: eigener Wdh.-Bereich gilt auch hier */ let reps = Math.round((rr[0] + rr[1]) / 2); try { const r = recommend(ex, { sets: 2, rr, rir: 3, rest: 90, role: 'sec', easy: 1 }, [], hist(ex.id), { profile, loc: 'home' }); if (r && r.reps > 0) reps = Math.min(reps, r.reps); } catch (e) { /* Mitte des Bereichs */ } // höchstens Mitte des Bereichs: soll locker bleiben, auch wenn mehr ginge
      items.push({ m, exId: ex.id, name: ex.name, sets: 2, rr, reps, w: 0, kind: ex.kind, why: m === 'chest' ? 'Locker – hält die Brust ans Training gewöhnt' : 'Locker – hält den Rücken ans Training gewöhnt', rir: 3 });
    }
    if (!items.length) return out;
    out.on = out.due = true; out.items = items; out.muscles = items.map(i => i.m); out.next = today; out.minutes = items.length * 5; return out;
  }
  function chainStep(ex, dir, profile, loc) {
    if (!ex.grp) return null;
    const eqSet = locEquip(profile, loc);
    const members = allExercises(profile).filter(e => e.grp === ex.grp && e.pat === ex.pat && available(e, eqSet) && e.id !== ex.id);
    const cand = members.filter(e => dir > 0 ? e.rank > ex.rank : e.rank < ex.rank).sort((a, b) => dir > 0 ? a.rank - b.rank : b.rank - a.rank);
    return cand[0] ? cand[0].id : null;
  }

  /* ================= Statistik ================= */
  function weeklyMuscleSets(workouts, since) {
    const res = {}; for (const m in DB.MUSCLES) res[m] = 0;
    for (const w of workouts) {
      if (w.date < since) continue;
      for (const e of w.exercises || []) {
        const ex = EX[e.exId] || e.custom; if (!ex) continue;
        // 4.7: effektive Sätze – Reserve 5+ zählt nicht, Reserve 4 halb, sonst voll (fehlende Angabe = voll)
        const n = (e.sets || []).filter(s => s.done !== false).reduce((t, s) => t + (s.rir >= 5 ? 0 : s.rir === 4 ? 0.5 : 1), 0); if (!n) continue;
        const tx = e.tech ? 0.5 : 0; // 3.28: Dropsatz/Myo-Reps im letzten Satz zählt 1,5
        for (const m of ex.prim) res[m] += n + tx;
        for (const m of ex.sec || []) res[m] += (n + tx) * 0.5;
      }
    }
    return res;
  }
  function startOfWeek(d) { d = new Date(d || Date.now()); const day = (d.getDay() + 6) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - day); return d; }

  /* Übungsauswahl eines bestehenden Plans neu bewerten (z. B. nach Favoriten-Änderung).
     Aufbau, Sätze und von Hand gewählte Übungen bleiben. Liefert die Änderungen. */
  function refreshSelection(plan, profile) {
    const ab = abilities(profile.answers || {}); const changes = [];
    for (const loc of plan.locs || ['home']) {
      const before = plan.days.map(d => d.slots.map(sl => sl.ex && sl.ex[loc]));
      const used = new Set();
      plan.days.forEach((d, di) => {
        for (const sl of d.slots) if (!(sl.locked && sl.locked[loc]) && sl.ex) delete sl.ex[loc];
        fillDay(d, loc, profile, ab, used, di);
      });
      plan.days.forEach((d, di) => d.slots.forEach((sl, si) => { const old = (before[di] || [])[si]; if (sl.ex[loc] && old !== sl.ex[loc]) changes.push({ day: d.name, loc, from: old, to: sl.ex[loc] }); }));
    }
    return changes;
  }

  /* ================= Wochen-Check-in ================= */
  const CHECKIN = [
    { id: 'exh', q: 'Wie erschöpft fühlst du dich?', o: [[1, 'Frisch'], [2, 'Gut'], [3, 'Normal'], [4, 'Müde'], [5, 'Platt']] },
    { id: 'sore', q: 'Wie viel Muskelkater hattest du?', o: [[1, 'Keinen'], [2, 'Leicht'], [3, 'Mittel'], [4, 'Stark'], [5, 'Sehr stark']] },
    { id: 'fit', q: 'Wie fit und leistungsfähig fühlst du dich?', o: [[5, 'Top'], [4, 'Gut'], [3, 'Okay'], [2, 'Schlapp'], [1, 'Kaputt']] },
    { id: 'sleep', q: 'Wie hast du geschlafen?', o: [[3, 'Gut'], [2, 'Okay'], [1, 'Schlecht']] },
    { id: 'pain', q: 'Gelenk- oder Sehnenschmerzen?', o: [[0, 'Keine'], [1, 'Leicht'], [2, 'Deutlich']] },
    { id: 'sport', q: 'Wie viel anderer Sport (z. B. Baseball)?', o: [[0, 'Keiner'], [1, 'Wenig'], [2, 'Normal'], [3, 'Viel']] },
    { id: 'diff', q: 'Wie haben sich die Trainings angefühlt?', o: [[-1, 'Zu leicht'], [0, 'Passend'], [1, 'Zu hart']] }
  ];
  function applyCheckin(profile, plan, ans, weekStartIso) {
    const n = k => +(ans[k] ?? 0);
    const score = (n('exh') - 3) + (n('sore') - 3) * 0.8 + (3 - n('fit')) + (2 - n('sleep')) * 0.8 + n('pain') * 1.5 + Math.max(0, n('sport') - 1) * 0.7 + n('diff') * 1.5;
    const from = weekStartIso; const until = todayISO(new Date(new Date(weekStartIso + 'T12:00:00').getTime() + 7 * 864e5));
    let res;
    if (n('pain') >= 2 || score >= 5) { plan.deloadUntil = until; res = { kind: 'deload', text: 'Diese Woche Deload: halbe Sätze und mehr Reserve, damit du dich richtig erholst.' + (n('pain') >= 2 ? ' Bei anhaltenden Schmerzen bitte ärztlich abklären lassen.' : '') }; profile.adapt = null; }
    else if (score >= 2.5) { profile.adapt = { from, until, sets: -1, rir: 1 }; res = { kind: 'less', text: 'Etwas weniger Volumen: 1 Satz weniger bei Ergänzung, Isolation und Rumpf, dazu 1 Wiederholung mehr Reserve.' }; }
    else if (score <= (isCut(profile, plan) ? -3.5 : -2.5)) { profile.adapt = { from, until, sets: 1, rir: 0 }; res = { kind: 'more', text: 'Du steckst das gut weg: 1 Satz mehr bei Grund- und Ergänzungsübungen.' }; }
    else { profile.adapt = null; res = { kind: 'same', text: 'Alles im grünen Bereich: Der Plan läuft wie vorgesehen weiter.' }; }
    profile.checkins = profile.checkins || [];
    profile.checkins = profile.checkins.filter(c => c.week !== weekStartIso).concat([{ week: weekStartIso, ans, score: Math.round(score * 10) / 10, result: res.kind }]).slice(-52);
    return Object.assign(res, { score });
  }

  /* 4.12 (Nutzerwunsch 21.12.): Untergrenze je Training – „Wenn ich mich schlecht fühle, gehe ich nicht. Gehe ich trotzdem, dann nicht für weniger als
     3 Sätze Brust, 3 Sätze Rücken, 2–3 Sätze Beine, priorisierte Muskeln zuerst, Grundübungen 2–3 Sätze – sonst lohnt die Fahrt nicht.“
     Läuft NACH allen Kürzungen (Erholung rot/gelb, Muskelkater leicht/mittel, Schmerz leicht, leichtere Woche, Zeit, Wiedereinstieg, Deckel) und stellt nur wieder her,
     was der Plan heute vorsieht (nie mehr als geplant; fehlt eine Übung nur wegen Zeit, kommt sie zurück). Sicherheit geht vor: Muskeln mit starkem Muskelkater/Schmerz
     (ctx.block), krank (ctx.sick) und „nicht trainieren“ bleiben unberührt. Belege nur als Näherung: ≈ 4 Sätze/Woche Mindestdosis, Kraft ab ≈ 3 Sätzen (Pelland et al.),
     Remmert/Pelland 2025: Wirkung je Einheit steigt mit den Sätzen – 1–2 Sätze für einen großen Muskel sind sehr wenig. */
  // 4.50 (Nutzerwunsch 28.12.: „nur das Priorisierte wird bevorzugt, alles andere gleich behandelt“): Bizeps und Trizeps zählen beide nur mit ihrer EIGENEN Übung (4. Feld true = erster Hauptmuskel).
  // Vorher galt der Trizeps schon durch Bankdrücken als erledigt, der Bizeps durch Rudern nicht – bei wenig Zeit fiel dadurch immer der Trizeps weg.
  const hitG = (ex, ms, own) => !!ex && (own ? ms.includes(ex.prim[0]) : ex.prim.some(m => ms.includes(m)));
  const FLOOR_G = [['Brust', ['chest'], 3], ['Rücken', ['lats', 'upperback'], 3], ['Beine', ['quads', 'hams', 'glutes'], 3], ['Bizeps', ['biceps'], 2, true], ['Trizeps', ['triceps'], 2, true], ['Schultern', ['sdelt', 'rdelt'], 2]];
  function sessionFloor(items, ctx) {
    ctx = ctx || {}; const notes = []; if (ctx.sick) return { items, notes };
    const block = ctx.block || new Set(), skip = ctx.skip || new Set(), prio = ctx.prio || new Set();
    const plannedOf = ctx.planned || {}; // slotId → geplante Sätze (ohne Kürzungen)
    const pool = ctx.pool || []; // [{slotId, ex, item()}] – heute geplante Übungen, die nur wegen Zeit fehlen
    const live = it => it.ex && it.ex.role !== 's' && it.ex.kind !== 'hold' && !painOf(it.ex).some(t => block.has('inj:' + t)) && !it.ex.prim.some(m => block.has(m)) && !it.tech;
    let own = false; const hits = (it, ms) => hitG(it.ex, ms, own);
    const sum = ms => items.filter(it => hits(it, ms)).reduce((t, it) => t + it.sets + (it.tech ? 1 : 0), 0); // 4.51: 1 Satz Dropsatz/Myo-Reps zählt wie 2
    const planSum = ms => (ctx.planItems || []).filter(it => hits(it, ms)).reduce((t, it) => t + it.sets, 0);
    const FREE = e => (e.eq || []).filter(q => !['bench', 'mach', 'cable', 'gcable'].includes(q)); const sameEq = (a, b) => { const fa = FREE(a); return fa.length > 0 && FREE(b).some(q => fa.includes(q)); };
    const cap = it => { const p = it.slotId && plannedOf[it.slotId]; return Math.min(5, p || it.sets); };
    const bump = (label, ms, want) => {
      ms = ms.filter(m => !skip.has(m) && !block.has(m)); if (!ms.length) return;
      const target = Math.min(want, planSum(ms)); if (sum(ms) >= target) return;
      let added = 0;
      for (let g = 0; g < 12 && sum(ms) < target; g++) {
        const c = items.filter(it => hits(it, ms) && live(it) && it.sets < cap(it)).sort((a, b) => (b.ex.role === 'c') - (a.ex.role === 'c') || (cap(b) - b.sets) - (cap(a) - a.sets))[0];
        if (c) { c.sets++; c.floor = (c.floor || 0) + 1; added++; continue; }
        // 4.16.2 (Nutzerwunsch 21.12.): zweite Plan-Übung am selben freien Gerät (z. B. Hammer-Curl + Kurzhantel-Curl) kommt direkt danach zurück – kein Gerätewechsel, ≈ 1–2 min;
        // dort reicht 1 Satz (nur in diesem Fall), sonst höchstens 2
        const pair = pool.map(x => [x, items.find(it => hits(it, ms) && live(it) && sameEq(it.ex, x.ex))]).find(([x, it]) => it && hits(x, ms) && !items.some(q => q.slotId === x.slotId) && live(x));
        if (pair) { const [x, partner] = pair; const it = x.item(); it.sets = Math.min(it.sets, Math.max(1, Math.min(2, target - sum(ms)))); it.floor = it.sets; it.back = true; it.pair = partner.slotId;
          items.splice(items.indexOf(partner) + 1, 0, it); added += it.sets; continue; }
        // 4.16.1: lieber eine vorhandene Übung 1 Satz über ihren Plan (bis 5), als eine zweite Übung zurückholen – Muskel bleibt unter seiner Plan-Summe
        const c2 = items.filter(it => hits(it, ms) && live(it) && it.sets < 5).sort((a, b) => a.sets - b.sets)[0];
        if (c2) { c2.sets++; c2.floor = (c2.floor || 0) + 1; added++; continue; }
        const back = pool.find(x => hits(x, ms) && !items.some(it => it.slotId === x.slotId) && live(x));
        if (back) { const it = back.item(); it.floor = it.sets; it.back = true; items.push(it); added += it.sets; continue; }
        break;
      }
      if (added) notes.push(label + ': mind. ' + Math.min(target, sum(ms)) + ' Sätze');
    };
    // 1) priorisierte Muskeln je 3 Sätze, 2) Brust/Rücken/Beine, 3) Arme/Schultern je 2, 4) Grundübung mind. 3 (wenn so geplant), jede Übung mind. 2
    for (const m of prio) if (!skip.has(m)) bump((DB.MUSCLES[m] || m), [m], 3);
    for (const [label, ms, n, o] of FLOOR_G) { own = !!o; bump(label, ms, n); } own = false;
    if (!ctx.min) for (const it of items) if (live(it) && it.role === 'main' && it.sets < Math.min(3, cap(it))) { it.floor = (it.floor || 0) + (Math.min(3, cap(it)) - it.sets); it.sets = Math.min(3, cap(it)); }
    for (const it of items) if (live(it) && !it.pair && it.sets < Math.min(2, cap(it))) { it.floor = (it.floor || 0) + 1; it.sets = Math.min(2, cap(it)); }
    return { items, notes };
  }
  /* 4.36 (Nutzerwunsch 25.12.): bringt die fertige Übungsliste auf die eingestellte Zeit (cap, notfalls bis hard = cap + 5).
     Reihenfolge wie besprochen: 1) Sätze kleiner Übungen, 2) zweite Übung für denselben Muskel, 3) kürzere Pausen (nie unter REST_MIN), 4) Rumpf/Ausdauer raus,
     5) Sätze großer Übungen (Grundübung bleibt bei 3) – bis hier bleibt die Mindestmenge je Training (FLOOR_G) unangetastet. Reicht das nicht, gewinnt die Zeit:
     kleine Übungen raus, dann Sätze bis 2, zuletzt ganze Übungen (mind. 2 bleiben). Priorisierte Muskeln, Grundübungen und Zusagen (ctx.keep/keep1) zuletzt.
     4.52: mit ctx.quick („Knapp“/„Minimum“) kommen kürzere Pausen bei kleineren Übungen (restQuick) ganz zuerst, dann einzelne Sätze; Grundübungen behalten 3:00 (2:45, bevor eine ganze Übung wegfiele).
     Zum Schluss wird freie Zeit wieder aufgefüllt. Ändert items; Rückgabe {removed, cut, rest, short: [{label, got, want}]}. */
  function fitTime(items, cap, hard, ctx) {
    ctx = ctx || {}; const prio = ctx.prio || new Set(), low = ctx.low || new Set(), skip = ctx.skip || new Set(), block = ctx.block || new Set(), keep = ctx.keep || new Set(), keep1 = ctx.keep1 || new Set(); const ssOf = ctx.ssOf || (() => null);
    const out = { cap, removed: [], cut: 0, rest: 0, short: [] }; const T = () => trainTime(items).total; if (T() <= cap) return out;
    const small = it => it.role === 'iso' || it.role === 'core' || it.role === 'cond'; const hits = (it, ms, own) => hitG(it.ex, ms, own); const sat = it => (ctx.sat || {})[it.ex.prim[0]] || 0; // Anteil des Wochenziels, den der Muskel schon hat
    const W = { main: 3, skill: 2, sec: 1, iso: 0, core: -0.5, cond: -0.5 };
    const imp = it => (W[it.role] ?? 0) + (prio.has(it.ex.prim[0]) ? 1.5 : low.has(it.ex.prim[0]) ? -1 : 0) + (keep.has(it.slotId) && !low.has(it.ex.prim[0]) ? 1.5 : 0) + (keep1.has(it.slotId) ? 3 : 0);
    const groups = FLOOR_G.concat([...prio].map(m => [DB.MUSCLES[m] || m, [m], 3])).map(([label, ms, n, own]) => { ms = ms.filter(m => !skip.has(m) && !low.has(m) && !block.has(m)); const pl = (ctx.planItems || []).filter(x => hits(x, ms, own)).reduce((t, x) => t + x.sets, 0); return { label, ms, own, want: Math.min(n, pl) }; }).filter(g => g.ms.length && g.want > 0);
    const sum = g => items.reduce((t, it) => t + (hits(it, g.ms, g.own) ? it.sets + (it.tech ? 1 : 0) : 0), 0); const before = groups.map(sum);
    const floorOk = (it, n) => groups.every(g => !hits(it, g.ms, g.own) || sum(g) - n >= g.want);
    const s0 = new Map(items.map(it => [it, it.sets])), r0 = new Map(items.map(it => [it, it.rest])); const pairOf = it => items.find(x => x.pair && x.pair === it.slotId);
    const by = (l, f) => l.map((it, i) => ({ it, k: f(it), i: items.indexOf(it) })).sort((a, b) => a.k - b.k || b.it.sets - a.it.sets || sat(b.it) - sat(a.it) || b.i - a.i).map(x => x.it)[0];
    const less = it => { it.sets--; }; const drop = it => { items.splice(items.indexOf(it), 1); out.removed.push(it);
      const g = ssOf(it.slotId); if (g && items.filter(o => ssOf(o.slotId) === g).length < 2) for (const o of items) if (o.rest0 != null && ssOf(o.slotId) === g) { o.rest = o.rest0; o.rest0 = null; r0.set(o, o.rest); } }; // Supersatz-Partner weg → normale Pause
    const minR = it => ctx.quick ? restQuick(it.role, it.ex) : restMin(it.role); const shorter = l => { const c = l.filter(it => it.rest0 == null && it.rest - 15 >= minR(it)).sort((a, b) => (b.rest - minR(b)) - (a.rest - minR(a)))[0]; if (!c) return false; c.rest -= 15; return true; };
    const run = (lim, step) => { for (let g = 0; g < 200 && T() > lim; g++) if (!step()) return; };
    const tight = () => { const c = items.filter(it => it.role === 'main' && it.rest0 == null && it.rest > 165)[0]; if (!c) return false; c.rest = 165; return true; }; // Grundübung 2:45, bevor eine ganze Übung wegfällt
    const mainMin = ctx.min ? 2 : 3;
    // --- sanft: Mindestmenge bleibt ---
    if (ctx.quick) run(cap, () => shorter(items.filter(it => it.role !== 'main' && it.role !== 'skill')));
    run(cap, () => { const c = by(items.filter(it => small(it) && it.sets > 2 && floorOk(it, 1)), imp); if (!c) return false; less(c); return true; });
    if (ctx.quick) run(cap, () => { const c = by(items.filter(it => it.role === 'sec' && it.sets > 2 && floorOk(it, 1)), imp); if (!c) return false; less(c); return true; }); // lieber einzelne Sätze als eine ganze Übung
    run(cap, () => { const c = by(items.filter(it => it.role !== 'main' && it.role !== 'skill' && !keep.has(it.slotId) && !keep1.has(it.slotId) && !pairOf(it) && floorOk(it, it.sets) && (items.some(o => o !== it && imp(o) >= imp(it) && o.ex.prim[0] === it.ex.prim[0]))), imp); if (!c) return false; drop(c); return true; }); // doppelt = eine andere Übung trainiert zuerst denselben Muskel
    run(cap, () => { const c = by(items.filter(it => small(it) && low.has(it.ex.prim[0]) && !keep1.has(it.slotId) && !pairOf(it) && items.length > 3), imp); if (!c) return false; drop(c); return true; }); // 4.50: „Wenig“-Muskeln vor allen anderen
    run(cap, () => shorter(items.filter(it => it.role !== 'main')));
    run(cap, () => { const c = by(items.filter(it => (it.role === 'core' || it.role === 'cond') && !keep1.has(it.slotId) && floorOk(it, it.sets) && items.length > 3), imp); if (!c) return false; drop(c); return true; });
    run(cap, () => { const c = by(items.filter(it => it.role === 'sec' && it.sets > 2 && floorOk(it, 1)), imp); if (!c) return false; less(c); return true; });
    run(cap, () => shorter(items));
    run(cap, () => { const c = by(items.filter(it => it.sets > (it.role === 'main' ? mainMin : 2) && floorOk(it, 1)), imp); if (!c) return false; less(c); return true; });
    if (ctx.quick) run(hard, tight);
    run(hard, () => { const c = by(items.filter(it => it.role !== 'main' && !keep1.has(it.slotId) && !pairOf(it) && floorOk(it, it.sets) && items.length > 3), imp); if (!c) return false; drop(c); return true; });
    // --- hart: die Zeit gewinnt (Nutzerentscheid 25.12.) ---
    run(hard, () => { const c = by(items.filter(it => small(it) && imp(it) < 1.5 && !pairOf(it) && items.length > 2), imp); if (!c) return false; drop(c); return true; });
    run(hard, () => { const c = by(items.filter(it => it.sets > 2), imp); if (!c) return false; less(c); return true; });
    run(hard, () => { const c = by(items.filter(it => !pairOf(it) && items.length > 2), it => imp(it) - (it.ex.prim.every(m => items.some(o => o !== it && o.ex.prim.includes(m))) ? 1 : 0)); if (!c) return false; drop(c); return true; });
    // --- auffüllen, was noch hineinpasst: erst zu kurze Muskeln, dann Sätze, dann Pausen ---
    const tryUp = (l, up, down) => { for (const it of l) { up(it); if (T() <= cap) return true; down(it); } return false; };
    const desc = l => l.slice().sort((a, b) => imp(b) - imp(a) || items.indexOf(a) - items.indexOf(b));
    for (let g = 0; g < 60; g++) { const need = groups.filter(x => sum(x) < x.want); const can = desc(items.filter(it => it.sets < s0.get(it)));
      if (!tryUp(can.filter(it => need.some(x => hits(it, x.ms, x.own))).concat(can), it => { it.sets++; }, it => { it.sets--; })) break; }
    for (let g = 0; g < 200; g++) if (!tryUp(desc(items.filter(it => it.rest0 == null && it.rest + 15 <= r0.get(it))), it => { it.rest += 15; }, it => { it.rest -= 15; })) break;
    for (const it of items) { const c = s0.get(it) - it.sets; if (c > 0) { it.cutT = (it.cutT || 0) + c; out.cut += c; if (it.floor) it.floor = Math.max(0, it.floor - c); } if (it.rest < r0.get(it)) { it.restCut = true; out.rest++; } }
    groups.forEach((g, i) => { const got = sum(g); if (got < g.want && got < before[i]) out.short.push({ label: g.label, got, want: g.want, ms: g.ms, sub: out.short.some(x => g.ms.every(m => x.ms.includes(m))) }); }); // sub: steckt schon in einer genannten Gruppe (Anzeige lässt es weg)
    return out;
  }

  window.ENGINE = { REST_LO, REST_HI, PLATES, platesOf, platesFor, KG_MAX,
    Q, BANDS, canBand, bandKg, abilities, buildPlan, fillDay, alternatives, timePlan, balancePlan, planVolume, prescription, recommend, gearLevel, historyFor, sessionBest, setScore,
    longTerm, learnT, fitCheck, setEarly, earlyOk, earlyAt, stepCost, repsAfter, weekMore, daysAgo, loadOptions, miniPlan, guardMini, miniCfg, avoidOf, planGaps, pickAdd, complementDay, buildSplit, addTriceps, prioMuscles, sessionFloor, painOf, soreLvl, groupsHit, fitTime, restQuick, btnCaps, btnCapStep, BTN_ORDER, BTN_TOL, FLOOR_G, hitG, REST_MAX, REST_MIN, restFor, restMin, restCap, normalHist, timeCap, timeRoom, dayTime, fitPlan, setWorkSec, trainTime, localReady, localVol, preReady, preSignals, groupsOfEx, ADJ_G, ADJ_GL, REP_POLICY, repRange, restMax, deloadCheck, plateauStep, plateauRR, PLAT, wFlags, comparable, plateauFind, plateauReason, plateauAfter, bwTrendPct, cutWarn, slotRole, effortOf, locEquip, available, skipMuscles, betterOptions, restedLately, lowMuscles, LOW_SETS, falling, freqOf, readyDay, adjustDay, stalled, progStep, progProfile, bbHurt, splitSore, learnVolume, volTargets, bodyweight, weekInfo, mesoWeek, todayISO, weeklyMuscleSets, startOfWeek,
    estimate1RM, allExercises, effLoad, refreshSelection, defaultRest, goalRanges, isCut, setWorkouts, mesoBreak, phaseOf, applyCheckin, CHECKIN, PLAN_VERSION, TEMPLATES, SPLIT_NAMES, chainStep, snap, EXP_LVL
  };
})();
