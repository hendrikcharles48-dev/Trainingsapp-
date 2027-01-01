#!/usr/bin/env node
/* Plausibilitäts-Prüfer für Satzwerk: spielt mit echten Plänen sehr viele Trainingstage durch und prüft feste Trainer-Regeln.
   Aufruf:  node pwa/build.js && node tools/sanity.js <sicherung.json> [--max 400]
   <sicherung.json> = Export/Sicherung ({profile, workouts}), z. B. aus dem Formwerk-Worker (GET /v1/backup/satzwerk) – nur im Scratchpad, nie ins Repo.
   Ergebnis: „0 Verstöße“ oder je Regel die Fälle. Ende mit Code 1 bei Verstößen.
   Neue Wünsche des Nutzers → hier eine Regel ergänzen (RULES unten), dann bleibt die Logik dauerhaft geschützt. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const args = process.argv.slice(2); const file = args.find(a => !a.startsWith('--')); const max = +(args[args.indexOf('--max') + 1] || 0) || 400;
if (!file) { console.log('Aufruf: node tools/sanity.js <sicherung.json>'); process.exit(2); }
const bk = JSON.parse(fs.readFileSync(file, 'utf8'));
const ROOT = path.join(__dirname, '..', 'pwa', 'dist');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, path.normalize(p)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });

// ---- läuft im Browser: alle Fälle durchspielen, Regeln prüfen ----
function runAll(max) {
  const S = window.__SATZ, D = window.EXDB; const { E, P, plan, getEx, M2G } = S; const out = []; const today = E.todayISO(); const cov = { sug: 0, add: 0, drop: 0, ss: 0, swap: 0, pain: 0 };
  const bad = (rule, ctx, msg) => out.push({ rule, ctx, msg }); const warn = [];
  const hint = (rule, ctx, msg) => warn.push({ rule, ctx, msg });
  const ORD = { skill: 0, main: 1, sec: 1, iso: 3, core: 4, cond: 5 }; // 3.67: Grund- und Ergänzungsübungen = eine Gruppe (priorisierte Muskeln dürfen zuerst, Nutzerwunsch 17.12.)
  const PAIN = { schulter: 'shoulder', ellbogen: 'elbow', knie: 'knee', ruecken: 'lowback' }; const LBL = { schulter: 'Schulter', ellbogen: 'Ellenbogen', knie: 'Knie', ruecken: 'Rücken' };
  const colors = [['green', 85], ['yellow', 50], ['red', 25]];
  const painSets = [[], [['schulter', 1]], [['schulter', 3]], [['ruecken', 1]], [['ruecken', 3]], [['knie', 3]], [['ellbogen', 1]]];
  const soreSets = [{}, { brust: 2 }, { ruecken: 3 }, { trapez: 3 }, { lat: 3 }, { trapez: 2 }, { vorn: 1, hinten: 2 }, { trizeps: 3 }, { bizeps: 3, griff: 2 }, { schultern: 3 }, { trizeps: 2, brust: 1 }];
  const extras = [{}, { alc: true }, { feel: 3 }, { feel: 1, feel5: 1 }, { yesterdayBaseball: true, sore: { schultern: 2 } }];
  const CAPS = [null, { 3: 30, 0: 45, 1: 60, 2: 75 }, { 3: 20, 0: 25, 1: 75, 2: 150 }, { 3: 60, 0: 75, 1: 110, 2: 130 }]; // 4.36: Startwerte und eigene Zeiten je Knopf
  const freqs = [2, 1, 3]; const tis = [0, 1, 2, 3]; // 3 = Minimum (3.45)
  const pr = P(); const orig = JSON.parse(JSON.stringify(pr.settings || {})); const origWN = pr.weekN; delete pr.weekN; // Wochenfrage neutral, Häufigkeit kommt aus freqs
  const plans = (pr.plans || []).filter(p => (p.days || []).length);
  // 4.43: von der App gebaute Splits (2×/3×, mit und ohne vorhandene Einheit als erstes Training) durch dieselben Regeln schicken
  for (const loc of ((pr.answers || {}).location === 'both' ? ['gym', 'home'] : [(pr.answers || {}).location === 'gym' ? 'gym' : 'home'])) for (const n of [2, 3]) { const f = (pr.plan.days || []).find(d => d.slots.filter(sl => sl.ex && sl.ex[loc]).length >= 3); const sp = E.buildSplit(pr, loc, n, { goal: pr.plan.goal, first: n === 2 && f ? f : null }); Object.assign(sp, { id: 'split' + loc + n, name: 'Split ' + n + '×', custom: true, sp: n, place: loc }); (pr.plans = pr.plans || []).push(sp); plans.push(sp); }
  // 4.19: Plateau-Finder – übernommene Änderung darf Wochen-/Tagesgrenzen nicht sprengen (Zusatzsatz an je einer Übung mit laufender Änderung)
  pr.plat = pr.plat || {}; { let n = 0; for (const pl of plans) for (const d of pl.days) for (const sl of d.slots) { const id = Object.values(sl.ex || {})[0]; if (n < 3 && id && (sl.r === 'main' || sl.r === 'sec') && sl.sets < 5 && !pr.plat[id]) { pr.plat[id] = { st: 'yes', kind: 'set', slotId: sl.id, planId: pl.id, old: sl.sets, neu: sl.sets + 1, at: '2026-01-01', tried: ['set'], base: { val: 1e9, maxW: 1e9 }, pf: { dates: [], best: {} }, why: { cause: 'sets' } }; sl.sets++; n++; } } }
  // alle Kombinationen sammeln, dann gleichmäßig verteilt höchstens max prüfen (so kommt jeder Plan, Tag und Fall dran)
  const combos = [];
  for (const pl of plans) for (const loc of (pl.place ? [pl.place] : (pl.locs || ['gym']))) for (const freq of freqs) for (let di = 0; di < pl.days.length; di++) for (const [color, recovery] of colors) for (const pain of painSets) for (const sore of soreSets) for (const ex of extras) for (const ti of tis) combos.push({ pl, loc, freq, di, color, recovery, pain, sore, ex, ti });
  const step = Math.max(1, combos.length / max); let n = 0; let lastKey = '';
  for (let ci = 0; ci < combos.length && n < max; ci = Math.floor(++n * step)) {
    const { pl, loc, freq, di, color, recovery, pain, sore, ex, ti } = combos[ci];
    const key = pl.id + loc + freq;
    if (key !== lastKey) { lastKey = key; pr.settings = Object.assign({}, orig, { freq }); pr.planId = pl.id; pr.plan = pl; pr.planBy = Object.assign({}, pr.planBy, { [loc]: pl.id }); S.st.homeLoc = loc;
      // Regel: nächste Einheit hat eine Grund- oder Ergänzungsübung (wenn der Plan so einen Tag hat)
      const strong = d => d.slots.some(sl => (sl.r === 'main' || sl.r === 'sec') && sl.ex && sl.ex[loc]);
      const ni = S.nextDayIdx(); if (pl.days.some(strong) && !strong(pl.days[ni])) bad('Nächste Einheit ohne Grundübung', pl.name + ' · ' + loc, pl.days[ni].name); }
      { const c = CAPS[n % CAPS.length]; if (c) pr.settings.tiMax = c; else delete pr.settings.tiMax; }
      const rd = Object.assign({ date: today, recovery, color, checkin: true, sick: false, sore: Object.assign({}, sore, ex.sore || {}), pain: pain.map(([k, lvl]) => ({ k, label: LBL[k], inj: PAIN[k], lvl })), yesterdayBaseball: false }, ex, { sore: Object.assign({}, sore, ex.sore || {}) });
      localStorage.setItem('satzwerk.formwerkReady', JSON.stringify({ t: Date.now(), data: rd }));
      const ctx = `${pl.name} · ${pl.days[di].name} · ${loc}${freq === 1 ? ' · 1×/Woche' : ''} · ${color}${pain.length ? ' · Schmerz ' + pain.map(p => p[0] + p[1]).join('+') : ''}${Object.keys(sore).length ? ' · Kater ' + Object.keys(sore).join('+') : ''}${Object.keys(ex).length ? ' · ' + Object.keys(ex).join('+') : ''} · Zeit ${['knapp', 'normal', 'viel', 'Minimum'][ti]} (max. ${E.btnCaps(pr)[ti] || '–'} min)`;
      let X; try { X = S.startCalc({ swAll: true,  d: di, l: loc, ti, acc: null, sg: null }); } catch (e) { bad('Programmfehler', ctx, e.message); continue; }
      // 3.48 (Nutzerwunsch 12.12.): Mini-Einheit (Brust + Bizeps, jeden 2. Tag, zusätzlich zum Studio) – feste Regeln
      { const prM = Object.assign({}, pr, { settings: Object.assign({}, pr.settings, { mini: { on: true } }) }); const yd = E.todayISO(new Date(Date.now() - 864e5));
        const press = E.allExercises(prM).find(e => e.pat === 'hpush' && e.kind === 'load' && e.prim.includes('chest'));
        const mp = (extra) => E.miniPlan(prM, Object.assign({ today, workouts: [], minis: [], plan: pl, ready: rd, hist: () => [], force: false, eff: false }, extra)); let M; try { M = mp({}); } catch (e) { bad('Programmfehler (Mini)', ctx, e.message); M = null; }
        if (M) { cov.mini = (cov.mini || 0) + (M.items.length ? 1 : 0); cov.mini0 = (cov.mini0 || 0) + (M.items.length ? 0 : 1);
          if ((color === 'red') && (M.due || M.items.length)) bad('Mini trotz roter Erholung', ctx, M.items.map(i => i.name).join('+'));
          if (rd.sick && (M.due || M.items.length)) bad('Mini trotz Krankheit', ctx, '');
          for (const it of M.items) {
            const e2 = getEx(it.exId); const gg = it.m === 'chest' ? 'brust' : it.m === 'sdelt' ? 'schultern' : 'bizeps';
            if (!['chest', 'biceps', 'sdelt'].includes(it.m)) bad('Mini: Muskel nicht Brust/Bizeps/Seitheben', ctx, it.m);
            if (!(it.rir >= 2)) bad('Mini: Reserve unter 2', ctx, it.name);
            if (it.m === 'sdelt' && rd.yesterdayBaseball && ((rd.pain || []).length || ['schultern', 'bizeps', 'trizeps', 'griff', 'vorn', 'hinten'].some(g => (rd.sore[g] || 0) > 0))) bad('Mini: Seitheben nach Baseball mit Beschwerden', ctx, it.name);
            if (!e2) { bad('Mini: Übung fehlt', ctx, it.exId); continue; }
            if (!(it.sets >= 1 && it.sets <= 4) || !(it.reps >= 1 && it.reps <= 60)) bad('Mini: Sätze/Wdh. unplausibel', ctx, it.name + ' ' + it.sets + '×' + it.reps);
            if ((rd.sore[gg] || 0) >= 2) bad('Mini trotz Muskelkater am Muskel', ctx, it.name);
            if (pain.some(([k]) => E.painOf(e2).includes(PAIN[k]))) bad('Mini: Übung belastet die schmerzende Stelle', ctx, it.name + ' · ' + pain.map(p => p[0]).join('+'));
            if (it.m === 'chest' && e2.pat !== 'hpush') bad('Mini: Brust-Übung ohne Druck-Bewegung', ctx, it.name);
            if (it.m === 'biceps' && !e2.prim.includes('biceps')) bad('Mini: Bizeps-Übung ohne Bizeps', ctx, it.name);
            if (it.m === 'sdelt' && !e2.prim.includes('sdelt')) bad('Mini: Seitheben-Übung ohne seitliche Schulter', ctx, it.name);
            const [got, tgt] = M.wk[it.m] || [0, 0]; if (got + it.sets > tgt + 1.01) bad('Mini überschreitet das Wochenziel', ctx, it.m + ' ' + got + '+' + it.sets + ' > ' + tgt);
          }
          if (mp({ minis: [{ date: today, exercises: [] }] }).due) bad('Mini am selben Tag doppelt', ctx, '');
          { const MD = mp({ minis: [{ date: yd, exercises: [{ exId: 'pushup', sets: [{ reps: 10 }] }, { exId: 'db-curl', sets: [{ reps: 10 }] }, { exId: 'db-lateral', sets: [{ reps: 15 }] }] }] }); if (MD.items.some(i => i.m === 'chest' || i.m === 'sdelt')) bad('Mini: Brust/Seitheben an zwei Tagen hintereinander', ctx, MD.items.map(i => i.m).join('+')); }
          if (press) { const heavy = [{ date: yd, exercises: [{ exId: press.id, sets: Array.from({ length: 8 }, () => ({ w: 60, reps: 8, done: true })) }] }];
            const MY = mp({ workouts: heavy }); if (MY.items.some(i => i.m === 'chest')) bad('Mini: Brust trotz viel Studio-Brust gestern', ctx, press.name);
            const MT = mp({ workouts: [{ date: today, exercises: [] }] }); if (MT.due) bad('Mini am Studio-Tag', ctx, ''); const MN = mp({ workouts: [{ date: yd, exercises: [] }] }); if (MN.due) bad('Mini am Tag nach dem Studio', ctx, ''); }
        }
      }
      // 3.41 (Nutzerwunsch 10.12.): nach langer Pause ruhig starten – keine Zusatz-Sätze/-Übungen fürs Volumen (Schulterschutz bei Baseball darf bleiben)
      if (X.items.some(it => Object.values(P().plat || {}).some(x => x.slotId === it.slotId && x.st === 'yes'))) cov.pl = (cov.pl || 0) + 1;
      for (const x of X.sug) if (x.delta < 0 && Object.values(P().plat || {}).some(q => q.st === 'yes' && q.kind === 'set' && q.slotId === x.slotId)) bad('Plateau: Gegenempfehlung zum übernommenen Zusatzsatz (4.19)', ctx, x.text);
      if (X.reentry && X.sug.some(x => x.delta > 0 || (x.add && x.add.m !== 'rdelt'))) bad('Wiedereinstieg mit Zusatz-Sätzen', ctx, X.sug.filter(x => x.delta > 0 || x.add).map(x => x.text).join(', '));
      // alle Vorschläge annehmen (schlimmster Fall)
      let XA; try { const sg = {}; for (const x of X.sug) sg[x.id] = true; XA = S.startCalc({ swAll: true,  d: di, l: loc, ti, acc: null, sg }); } catch (e) { bad('Programmfehler (mit Vorschlägen)', ctx, e.message); continue; }
      if (X.sug.some(x => x.ssAuto) && S.startCalc({ swAll: true, d: di, l: loc, ti, acc: null, sg: null }).sgOn('ssauto')) bad('Supersätze ohne Frage vorgewählt (4.52)', ctx, '');
      if (X.sug.length) cov.sug++; if (X.sug.some(x => x.add)) cov.add++; if (X.sug.some(x => x.tech)) cov.drop++; if (X.sug.some(x => /^tq:/.test(x.id))) cov.tq = (cov.tq || 0) + 1; if (X.sug.some(x => x.ssAuto)) cov.ss++; if (X.A && X.A.all.changes.some(c => c.kind === 'swap')) cov.swap++; if (X.A && X.A.all.painSlots.length) cov.pain++;
      // 3.42: Dropsatz/Myo-Reps nur an Isolation/Rumpf, nie beim Wiedereinstieg, nie bei roter Erholung, nie an einer Übung mit Schmerz an der Stelle
      for (const x of X.sug.filter(x => x.tech)) { const sl = X.day.slots.find(q => q.id === x.slotId); const ex2 = sl && getEx(sl.ex[loc]);
        if (!sl || sl.r !== 'iso' || (ex2 && ex2.role !== 'i')) bad('Wiss.: Dropsatz/Myo-Reps nicht an einer Isolationsübung', ctx, x.text);
        if (ex2 && ex2.pat === 'scap') bad('Dropsatz bei Kelso Shrugs (4.58)', ctx, x.text); if (X.reentry) bad('Dropsatz/Myo-Reps beim Wiedereinstieg', ctx, x.text); if (color === 'red') bad('Dropsatz/Myo-Reps bei roter Erholung', ctx, x.text);
        if (ex2 && E.painOf(ex2).some(i => pain.some(([k]) => PAIN[k] === i))) bad('Dropsatz/Myo-Reps trotz Schmerz an der Stelle', ctx, x.text); }
      // 4.13 (Nutzerwunsch 21.12.): 80/20 (Knapp) → je Hauptmuskel nur eine Übung (außer Dropsatz/Myo-Reps-Plätzen und Zusatzübungen)
      if (XA.day && XA.day._eff && !XA.day._min) { const seenM = {}; for (const it of XA.items) { const sl = it.slotId && XA.day.slots.find(q => q.id === it.slotId); if (!it.ex || !sl || it.sets < 2 || sl.keep1 || sl.tech || it.ex.role === 's') continue; const m = it.ex.prim[0]; const o = seenM[m];
        if (o && it.ex.prim.every(q => o.prim.includes(q))) bad('80/20: zwei Übungen für denselben Muskel', ctx, o.name + ' + ' + it.ex.name); else if (!o) seenM[m] = it.ex; } }
      for (const x of X.sug.filter(x => /^tq:/.test(x.id))) { const it = XA.items.find(i => i.slotId === x.slotId); if (!it || !(it.sets >= 1)) bad('Zeit knapp: Übung mit Dropsatz/Myo-Reps fehlt', ctx, x.text + ' → ' + (it ? it.sets + ' Sätze' : 'fehlt')); }
      // 3.45: Minimum = Mindestdosis – kurz, keine Zusatz-Vorschläge fürs Volumen, jede Grundübung höchstens 2 Sätze, Grundübungen bleiben drin
      if (ti === 3) {
        if (X.sug.some(x => x.delta > 0 || (x.add && x.add.m !== 'rdelt'))) bad('Minimum mit Zusatz-Sätzen', ctx, X.sug.filter(x => x.delta > 0 || x.add).map(x => x.text).join(', '));
        for (const it of X.items) if (it.ex.role === 'c' && it.sets > 3) bad('Minimum: Grundübung mit mehr als 3 Sätzen (4.12: Untergrenze 3)', ctx, it.ex.name + ' ' + it.sets);
        const X1 = S.startCalc({ swAll: true,  d: di, l: loc, ti: 1, acc: null, sg: {} }); const cov = new Set(X.items.flatMap(it => it.ex.role === 'c' ? it.ex.prim : [])); const lost = [...new Set(X1.items.flatMap(it => it.ex.role === 'c' ? it.ex.prim : []))].filter(m => !cov.has(m)); if (lost.length && !(X.fit && X.fit.removed.length)) bad('Minimum: Muskel ohne Grundübung', ctx, lost.join(', ')); }
      // 4.36 (Nutzerwunsch 25.12.): Höchstdauer je Zeit-Knopf (Einstellungen) – eingehalten bis +5 min, kürzerer Knopf nie länger, Mindestmenge fällt nur mit Ansage und nur, wenn die Zeit wirklich voll ist
      { const caps = E.btnCaps(pr); const next = { 3: 0, 0: 1, 1: 2 }[ti];
        for (const [tag, Y] of [['', X], [' + alle Vorschläge', XA]]) { if (!caps[ti] && Y.fit) bad('„Viel“ wird wegen der Zeit gekürzt (Nutzerwunsch 25.12.: kein Limit)', ctx + tag, Y.time.total + ' min'); if (Y.time.total > caps[ti] + E.BTN_TOL) bad('Zeit-Knopf überschritten (Einstellung + 5 min)', ctx + tag, Y.time.total + ' > ' + caps[ti]);
          if (Y.items.length < Math.min(2, pl.days[di].slots.filter(sl => sl.ex && sl.ex[loc]).length) && !rd.sick && !pain.length && !Object.keys(rd.sore).length) bad('Zeit-Knopf: zu wenige Übungen übrig', ctx + tag, Y.items.length + '');
          if (Y.fit && Y.fit.short.length && Y.time.total < caps[ti] - 8 && !(next != null && Y.time.total >= S.startCalc({ swAll: true, d: di, l: loc, ti: next, acc: null, sg: null }).time.total - 6) /* der längere Knopf ist selbst kaum länger (weniger als eine kleine Übung) – kürzer darf nie länger dauern */) bad('Mindestmenge unterschritten, obwohl noch Zeit frei ist', ctx + tag, Y.time.total + ' von ' + caps[ti] + ' min · ' + Y.fit.short.map(x => x.label).join(', ')); }
        if (next != null) { const N = S.startCalc({ swAll: true, d: di, l: loc, ti: next, acc: null, sg: null }); cov.time = (cov.time || 0) + 1; if (X.time.total > N.time.total) bad('Kürzerer Zeit-Knopf dauert länger als der nächste', ctx, X.time.total + ' > ' + N.time.total + ' min'); } }
      // 4.12: angenommene „+1 Satz“-Vorschläge müssen wirken (4.11.1 hatte sie versehentlich abgeschaltet)
      // 4.17 (Nutzerwunsch 21.12.): ohne Antwort wird keine Übung getauscht
      { const U = S.startCalc({ d: di, l: loc, ti, acc: null, sg: {} }); for (const it of U.items) if (String(it.slotId || '').startsWith('add-')) bad('Neue Übung ohne Frage dazu (Nutzerwunsch 22.12.)', ctx, it.ex.name); const planned = new Set(pl.days[di].slots.map(sl => sl.id + ':' + sl.ex[loc]));
        for (const it of U.items) if (it.slotId && !String(it.slotId).startsWith('add-') && !String(it.slotId).startsWith('tp') && pl.days[di].slots.some(sl => sl.id === it.slotId) && !planned.has(it.slotId + ':' + it.ex.id)) bad('Übung ohne Frage getauscht (Nutzerwunsch 21.12.)', ctx, it.ex.name); }
      const X0 = (() => { const sg = {}; for (const x of X.sug) sg[x.id] = false; return S.startCalc({ swAll: true,  d: di, l: loc, ti, acc: null, sg }); })();
      for (const x of X.sug.filter(x => x.slotId && x.delta > 0 && !x.tech && !x.rr)) { const sl0 = X0.day.slots.find(q => q.id === x.slotId), sl1 = XA.day.slots.find(q => q.id === x.slotId); if (sl0 && sl1 && !(sl1.sets > sl0.sets)) bad('Vorschlag „+Satz“ wirkt nicht', ctx, x.text); }
      // 4.12 (Nutzerwunsch 21.12.): Untergrenze je Training – wenn der Plan heute so viel vorsieht: Brust/Rücken/Beine/priorisierte ≥ 3, Arme/Schultern ≥ 2
      // 4.32 (Nutzerwunsch 23.12.): Latissimus und Trapez getrennt – Kater trifft nur Übungen, die diesen Muskel hauptsächlich trainieren
      // 4.51 (Gesamtprüfung 28.12.): starker Muskelkater – keine Übung mehr, deren Hauptmuskel wund ist; hilft ein wunder Arm-/Schultermuskel nur mit, bleibt die Übung (kein Tausch), aber mit weniger Sätzen; kein „+Satz“ gegen Muskelkater/Schmerz
      const sr = E.splitSore(rd).sore || {}; if (!pain.length && !rd.yesterdayBaseball) for (const it of X.items) { const k = E.soreLvl(it.ex, sr); const s0 = pl.days[di].slots.find(q => q.id === it.slotId); if (k.lvl >= 3) bad('Übung trotz starkem Muskelkater', ctx, it.ex.name);
        if (k.lvl && k.help && s0 && s0.ex[loc] === it.ex.id) { cov.help = (cov.help || 0) + 1; } if (k.lvl && it.slotId && X.sug.some(x => x.slotId === it.slotId && x.delta > 0)) bad('„+Satz“ trotz Muskelkater an der Übung', ctx, it.ex.name); }
      { const lw = E.lowMuscles(pr); if (X.sug.some(x => x.delta > 0 && lw.has(getEx(pl.days[di].slots.concat(X.day.slots).find(q => q.id === x.slotId).ex[loc]).prim[0])) && X.sug.some(x => x.add && !lw.has(x.add.m))) bad('„+Satz“ für einen „Wenig“-Muskel, obwohl anderen etwas fehlt', ctx, X.sug.map(x => x.text).join(', ')); if (X.A) for (const c of X.A.all.changes) if (c.kind === 'swap' && /stark/.test(c.text) && c.to && lw.has(getEx(c.to).prim[0])) bad('Ersatz bei Muskelkater auf einem „Wenig“-Muskel', ctx, c.text); }
      if ((color === 'red' || rd.sick || rd.feel === 1) && X.sug.some(x => (x.delta > 0 || x.add || x.tech) && !/^tq:/.test(x.id))) bad('Zusätzliche Sätze trotz roter Erholung/schlapp', ctx, X.sug.map(x => x.text).join(', '));
      if (X.A) for (const c of X.A.all.changes) if (c.kind === 'swap' || c.kind === 'drop') { const s0 = pl.days[di].slots.find(q => q.id === c.slotId); const e0 = s0 && getEx(s0.ex[loc]); if (e0 && /Muskelkater/.test(c.text) && !(E.soreLvl(e0, sr).lvl >= 3 && !E.soreLvl(e0, sr).help)) bad('Tausch wegen Muskelkater nur an einem Helfer', ctx, c.text);
        const n1 = /^swap/.test(c.id) && c.kind === 'swap' && (X.A.day.slots.find(q => q.id === c.slotId) || {}).ex; const nx = n1 && getEx(n1[loc]); if (nx && e0 && nx.id !== e0.id && E.skipMuscles(pr).has(nx.prim[0])) bad('Ersatz trainiert einen Muskel auf „Nicht trainieren“', ctx, c.text); }
      for (const [g, m, l] of [['trapez', 'upperback', 'Trapez'], ['lat', 'lats', 'Latissimus']]) if (rd.sore[g]) for (const it of X.items) {
        if (rd.sore[g] >= 3 && it.ex.prim.includes(m)) bad('Übung trotz starkem Muskelkater', ctx, it.ex.name);
        if (!it.ex.prim.includes(m) && (it.adj || []).some(a => /^−/.test(a) && a.includes('Muskelkater') && a.includes(l))) bad('Latissimus/Trapez verwechselt', ctx, it.ex.name); }
      // 4.38: Zusatzübungen aus „Zeit: Viel“ nie für Muskeln mit Muskelkater, schmerzende Stellen oder „Nicht trainieren“
      { const av = E.avoidOf(rd), skX = E.skipMuscles(pr); for (const Y of [X, XA]) for (const it of Y.items) if (!it.slotId) { cov.extra = (cov.extra || 0) + 1; if (it.ex.prim.some(m => av.m.includes(m))) bad('Zusatzübung trotz Muskelkater', ctx, it.ex.name); if ((it.ex.inj || []).some(t => av.inj.includes(t))) bad('Zusatzübung belastet die schmerzende Stelle', ctx, it.ex.name); if (skX.has(it.ex.prim[0])) bad('Zusatzübung für „Nicht trainieren“', ctx, it.ex.name); } }
      if (!rd.sick) { const M2Gs = { chest: 'brust', lats: 'lat', upperback: 'trapez', sdelt: 'schultern', rdelt: 'schultern', biceps: 'bizeps', triceps: 'trizeps', quads: 'beine', hams: 'beine', glutes: 'beine' };
        const strongInj = new Set(rd.pain.filter(x => x.lvl >= 2).map(x => x.inj)); const base = pl.days[di]; const skipS = new Set([...E.skipMuscles(pr), ...E.lowMuscles(pr)]);
        const hit = (ex, ms, own) => E.hitG(ex, ms, own); const exOk = ex => !E.painOf(ex).some(t => strongInj.has(t));
        const groups = E.FLOOR_G.map(([l, ms, n, own]) => [l, ms, n, own]).concat([...E.prioMuscles(pr)].map(m => [m, [m], 3]));
        for (const [l, ms0, n, own] of groups) { const ms = ms0.filter(m => !skipS.has(m) && !((rd.sore[M2Gs[m]] || 0) >= 3) && !(['lats', 'upperback'].includes(m) && rd.sore.ruecken >= 3 /* alter Name = beide */)); if (!ms.length) continue;
          const planN = base.slots.reduce((t, sl) => { const ex = sl.ex && getEx(sl.ex[loc]); return t + (hit(ex, ms, own) && exOk(ex) ? sl.sets : 0); }, 0);
          const got = X.items.reduce((t, it) => t + (hit(it.ex, ms, own) ? it.sets + (it.tech ? 1 : 0) : 0), 0);
          if (planN >= n && got < n && (own || X.items.some(it => hit(it.ex, ms))) && !(X.fit && X.fit.short.some(x => x.label === l || x.label === (D.MUSCLES[l] || l)))) bad('Untergrenze je Training unterschritten (Nutzerwunsch 21.12.)', ctx, l + ': ' + got + ' < ' + n); }
        // 4.50 (Nutzerwunsch 28.12.): nur Priorisiertes bevorzugen – „Wenig“-Muskeln bleiben nie mit einer kleinen Übung drin, während ein normaler Muskel wegen der Zeit ganz fehlt
        { const lowS = E.lowMuscles(pr), left = (X.left || []).map(id => base.slots.find(q => q.id === id)).filter(Boolean).map(sl => getEx(sl.ex[loc])); const small = X.items.find(it => it.slotId && lowS.has(it.ex.prim[0]) && it.role === 'iso' && !it.tech && !(X.day.slots.find(q => q.id === it.slotId) || {}).keep1);
          const gone = left.find(ex => ex && !lowS.has(ex.prim[0]) && !X.items.some(it => it.ex.prim[0] === ex.prim[0])); if (left.length) cov.left = (cov.left || 0) + 1; for (const id of X.left || []) { const s0 = base.slots.find(q => q.id === id), s1 = X.day.slots.find(q => q.id === id); const ja = s0 && (pr.swapAsk || []).find(q => q.slotId === id && q.loc === loc && q.from === s0.ex[loc]); /* 4.57: dem vorgemerkten Tausch hat er zugestimmt → die neue Übung darf angeboten werden */ if (s0 && s1 && s0.ex[loc] !== s1.ex[loc] && !(ja && ja.to === s1.ex[loc])) bad('Zugabe am Ende bietet eine getauschte Übung an (4.50)', ctx, getEx(s0.ex[loc]).name); } if (small && gone) bad('„Wenig“-Muskel bleibt, normaler Muskel fällt weg (4.50)', ctx, small.ex.name + ' statt ' + gone.name); } }
      for (const [tag, Y] of [['', X], [' + alle Vorschläge', XA]]) {
        Y.items.forEach((it, i) => { if (it.pair && !(Y.items[i - 1] && Y.items[i - 1].slotId === it.pair)) bad('Übung am selben Gerät steht nicht direkt nach ihrer Partner-Übung (4.16.2)', ctx + tag, it.ex.name); if (it.pair && it.sets > 2) bad('Übung am selben Gerät mit mehr als 2 Sätzen (4.16.2)', ctx + tag, it.ex.name); });
        const T = Y.time;
        if (!(T.total > 0) || !isFinite(T.total) || [T.work, T.rest, T.warm].some(v => !isFinite(v))) bad('Dauer ungültig (NaN/0)', ctx + tag, JSON.stringify(T));
        const ids = new Set();
        for (const it of Y.items) {
          const e = it.ex; if (!e) { bad('Übung fehlt', ctx + tag, it.slotId); continue; }
          if (!(it.sets >= 1) || !isFinite(it.rest) || it.rest < 0 || !isFinite(it.min)) bad('Sätze/Pause ungültig', ctx + tag, e.name + ' ' + it.sets + '×, Pause ' + it.rest);
          if (ids.has(e.id)) bad('Übung doppelt', ctx + tag, e.name); ids.add(e.id);
          { const sl = (Y.day && Y.day.slots || []).find(q => q.id === it.slotId) || {}; if (it.sets === 1 && !it.one && !it.pair && !sl.tech && !sl.keep1 && !(Y.day && Y.day._min) && e.kind !== 'hold' && sl.r !== 'skill') bad('Übung mit nur 1 Satz (Nutzerwunsch 21.12.: mindestens 2)', ctx + tag, e.name); }
          // Schmerz stark (Standard: tauschen) → keine Übung mit dieser Belastung mehr
          for (const [k, lvl] of pain) if (lvl >= 2 && E.painOf(e).includes(PAIN[k])) bad('Schmerz stark, Übung belastet die Stelle trotzdem', ctx + tag, e.name);
        }
        // ---- Sportwissenschaft je Übung (Regeln aus CLAUDE.md „Wissenschaftliche Regeln“) ----
        let lastOrd = -1;
        for (const it of Y.items) {
          const e = it.ex; if (!e) continue; const sl = it.slotId && Y.day.slots.find(q => q.id === it.slotId); if (!sl) continue;
          const pr2 = E.prescription(sl, e, P(), plan()); const role = pr2.role; const hold = e.kind === 'hold' || e.kind === 'int';
          const own = (P().exRR || {})[e.id]; if (Array.isArray(own) && String(it.rr) !== String(own)) bad('Eigener Wdh.-Bereich wirkt nicht (4.54)', ctx + tag, e.name + ' ' + it.rr.join('–') + ' statt ' + own.join('–'));
          if (!hold && !sl.custRR && !own && (pr2.rr[0] < 3 || pr2.rr[1] > 30 || pr2.rr[0] > pr2.rr[1])) bad('Wiss.: Wiederholungsbereich unplausibel', ctx + tag, e.name + ' ' + pr2.rr.join('–'));
          if (!hold && !sl.custRR && !own && role === 'main' && pr2.rr[1] > 20) bad('Wiss.: Grundübung mit zu hohen Wdh. (über 20)', ctx + tag, e.name + ' ' + pr2.rr.join('–'));
          if (e.kind === 'load' && !sl.custRR && !own && E.repRange) { const fx = E.repRange(role, e); if (fx && (pr2.rr[0] !== fx[0] || pr2.rr[1] !== fx[1])) bad('Wiss.: Wdh.-Bereich weicht von Nutzervorgabe ab', ctx + tag, e.name + ' ' + pr2.rr.join('–') + ' statt ' + fx.join('–')); } // 4.10
          if (role === 'main' && !(pr2.rir >= 1)) bad('Wiss.: Grundübung bis zum Versagen vorgegeben', ctx + tag, e.name + ' Reserve ' + pr2.rir);
          if (pr2.deload && !plan().forceDeload && !plan().deloadUntil) bad('Wiss.: Deload-Woche ohne Auslöser (nur bei Bedarf, 4.7)', ctx + tag, e.name); // 4.7
          if (pr2.deload && !(pr2.rir >= 3)) bad('Wiss.: Leichtere Woche ohne Reserve 3', ctx + tag, e.name + ' Reserve ' + pr2.rir);
          const inSS = sl.ss && Y.items.some(o => o !== it && (Y.day.slots.find(q => q.id === o.slotId) || {}).ss === sl.ss);
          if (!inSS && role === 'main' && it.rest < 150) bad('Wiss.: Pause bei Grundübung zu kurz', ctx + tag, e.name + ' ' + it.rest + ' s');
          if (!inSS && role === 'sec' && it.rest < 90) bad('Wiss.: Pause bei Ergänzungsübung zu kurz', ctx + tag, e.name + ' ' + it.rest + ' s');
          if (!inSS && e.role === 'c' && !hold && it.rest < (ti === 0 || ti === 3 ? 105 : 120)) bad('Wiss.: Pause bei Mehrgelenksübung unter 2 min', ctx + tag, e.name + ' ' + it.rest + ' s'); // 3.43: auch wenn sie auf einem Isolations-Platz steht
          // 4.52: Knapp/Minimum – Grundübung behält ≈ 3 min (mind. 2:45), Isolation mind. 90 s (außer der Plan hat selbst weniger)
          if ((ti === 0 || ti === 3) && !inSS && !hold && (role === 'main' && it.rest < 165 || role === 'iso' && it.rest < 90) && !(pr2.rest <= it.rest) && it.restCut) bad('Knapp/Minimum: Pause zu stark gekürzt (4.52)', ctx + tag, e.name + ' ' + it.rest + ' s');
          if (!inSS && !sl.restOk && it.rest > E.restMax(P())) bad('Wiss.: Pause über dem eingestellten Deckel', ctx + tag, e.name + ' ' + it.rest + ' s'); // 4.7
          if (!inSS && (role === 'iso' || role === 'core') && it.rest < 45) bad('Wiss.: Pause bei Isolation zu kurz', ctx + tag, e.name + ' ' + it.rest + ' s');
          if ((ti === 1 || ti === 2) && !inSS && role === 'iso' && !hold && it.rest < E.restMin('iso') && !(sl.rest != null && sl.rest < E.restMin('iso'))) bad('Wiss.: Pause unter der Lern-Untergrenze (4.15)', ctx + tag, e.name + ' ' + it.rest + ' s');
          if (e.pat === 'scap') { const i = Y.items.indexOf(it), row = Y.items.findIndex(x => x.ex.pat === 'hpull' && x.ex.role === 'c' && e.eq.filter(q => q !== 'bench').every(q => x.ex.eq.includes(q))); if (row >= 0 && i > row + 1 && !sl.ss && !(Y.day.slots.find(q => q.id === Y.items[row].slotId) || {}).ss) bad('Kelso Shrugs stehen nicht direkt nach dem Rudern (4.58)', ctx + tag, e.name); continue; }
          const o = ORD[role] ?? 3; if (!/^add-/.test(sl.id) && !inSS && o < lastOrd) bad('Wiss.: Reihenfolge – schwere Übung nach leichter', ctx + tag, e.name); if (!/^add-/.test(sl.id)) lastOrd = Math.max(lastOrd, o);
        }
        // Supersätze nie mit Mehrgelenksübungen
        const grp = {}; for (const sl of Y.day.slots) if (sl.ss && /^ssa/.test(sl.ss)) (grp[sl.ss] = grp[sl.ss] || []).push(getEx(sl.ex[loc]));
        for (const g in grp) for (const e of grp[g]) if (e && e.role === 'c') bad('Mehrgelenksübung im Supersatz', ctx + tag, e.name);
        // Muskel-Sätze je Einheit
        // Trainingslehre (Remmert/Pelland 2025): je Einheit bringt mehr als ≈ 11 „anteilige“ Sätze je Muskel (Hauptmuskel 1, mitbeteiligt ½) kaum noch etwas
        const ms = {}; for (const it of Y.items) if (it.ex) { for (const m of it.ex.prim) ms[m] = (ms[m] || 0) + it.sets; for (const m of it.ex.sec || []) ms[m] = (ms[m] || 0) + it.sets * 0.5; }
        const cap = 12; // 3.43: Regel stand vorher versehentlich im Kommentar und lief nie
        for (const m in ms) if (ms[m] > cap) bad('Zu viele Sätze für einen Muskel in einer Einheit', ctx + tag, m + ' ' + ms[m] + ' (max ' + cap + ')');
      }
      // Schmerz leicht → betroffene Übung mit Änderung (−1 Satz/−10 %) oder 1-Satz-Hinweis
      if (X.A) {
        const ch = X.A.all.changes;
        for (const [k, lvl] of pain) if (lvl === 1) for (const ps of X.A.all.painSlots) if (ps.def === 'light' && !ch.some(c => c.slotId === ps.slotId)) bad('Schmerz leicht ohne Anpassung', ctx, ps.name);
        // Tausch wegen Schmerz behält die Muskelgruppe (bei starkem Muskelkater wird bewusst eine andere Gruppe genommen)
        for (const c of ch) if (c.kind === 'swap' && /Schmerz/.test(c.text || '')) { const sl = X.A.all.slots.find(s => s.id === c.slotId); const a = sl && getEx(sl._from), b = sl && getEx(sl.ex[loc]);
          if (a && b) { const ga = new Set(a.prim.map(m => M2G[m])), gb = b.prim.map(m => M2G[m]); if (!gb.some(g => ga.has(g))) bad('Tausch wechselt die Muskelgruppe', ctx, a.name + ' → ' + b.name); } }
        // keine Steigerung bei rot oder nach Alkohol / schlapp
        if ((color === 'red' || (ex.feel === 1)) && !X.A.all.noUp) bad('Steigerung trotz rot/schlapp', ctx, '');
        // 4.52 (Nutzerfreigabe 29.12.): gelb und Alkohol sperren die Steigerung nicht; Muskelkater leicht ändert nichts, mittel höchstens 1 Satz, nie das Gewicht
        if (color !== 'red' && ex.feel !== 1 && X.A.all.noUp) bad('Gelb/Alkohol sperrt die Steigerung (4.52)', ctx, '');
        if (!pain.length && !rd.yesterdayBaseball && color !== 'red' && ex.feel !== 1) for (const sl of X.A.all.slots) { const s0 = pl.days[di].slots.find(q => q.id === sl.id); if (!s0 || sl._from) continue; const k = E.soreLvl(getEx(sl.ex[loc]), E.splitSore(rd).sore || {}).lvl; if (sl._loadF) bad('Muskelkater senkt das Gewicht (4.52)', ctx, ''); if (k === 1) cov.sore1 = (cov.sore1 || 0) + 1; if (k === 2) cov.sore2 = (cov.sore2 || 0) + 1; if (s0.sets - sl.sets > (k === 2 ? 1 : 0)) bad('Muskelkater leicht/mittel kürzt zu viel (4.52)', ctx, getEx(sl.ex[loc]).name + ' ' + s0.sets + ' → ' + sl.sets); }
      }
      // Weggelassene Muskeln (z. B. Waden) nie vorschlagen
      const skip = E.skipMuscles(pr);
      for (const x of X.sug) { const e = x.add ? getEx(x.add.exId) : x.slotId ? getEx((Y => (Y.find(s => s.id === x.slotId) || { ex: {} }).ex[loc])(X.day.slots)) : null; if (e && x.delta !== -1 && e.prim.every(m => skip.has(m))) bad('Vorschlag für weggelassenen Muskel', ctx, x.text); }
  }
  pr.settings = orig;
  // ---- Sportwissenschaft einmalig je Plan ----
  for (const pl of plans) for (const loc of (pl.place ? [pl.place] : (pl.locs || ['gym']))) {
    pr.planId = pl.id; pr.plan = pl; pr.planBy = Object.assign({}, pr.planBy, { [loc]: pl.id }); S.st.homeLoc = loc; const c0 = pl.name + ' · ' + loc;
    for (const freq of freqs) { pr.settings = Object.assign({}, orig, { freq }); const T = E.volTargets(pr, pl);
      if (E.effortOf(pr) === 'eff') for (const m in T) if (T[m] > 12) bad('80/20: Wochenziel über 12 Sätze', c0, m + ' ' + T[m]); // 3.44: effizienter Aufwand
      for (const Tq of [E.volTargets(pr, pl, false, { _eff: true }), E.volTargets(Object.assign({}, pr, { settings: Object.assign({}, pr.settings, { effort: 'eff' }) }), pl)]) for (const m in Tq) if (Tq[m] > 12) bad('80/20 (Knapp/eingestellt): Wochenziel über 12 Sätze', c0, m + ' ' + Tq[m]); // 3.46
      // 4.11 (Nutzerwunsch 20.12.: optimaler Bereich): Maximal, ≥ 2×/Woche → normal ≥ 12, Priorität ≥ 16
      if (freq !== 1 && E.effortOf(pr) !== 'eff') { const pm = E.prioMuscles(pr); for (const m in T) { if (E.lowMuscles(pr).has(m)) continue; const lt = !!(pl.learn && pl.learn.low && pl.learn.low[m]); /* 4.13: gelernt wegen Erholung bis 10/12 erlaubt */ if (T[m] !== 0 && T[m] < (lt ? (pm.has(m) ? 12 : 10) : (pm.has(m) ? 16 : 12))) bad('Wiss.: Wochenziel unter dem optimalen Bereich', c0, m + ' ' + T[m]); } }
      for (const m in T) { if (E.lowMuscles(pr).has(m)) continue; const v = T[m]; const lo = freq === 1 ? 4 : 8, hi = freq === 1 ? 11 : 20; if (v !== 0 && (v < lo || v > hi)) bad('Wiss.: Wochenziel je Muskel außerhalb ' + lo + '–' + hi, c0 + (freq ? ' · 1×/Woche' : ''), m + ' ' + v); } }
    pr.settings = orig;
    { // 4.49 (Nutzerwunsch 28.12.): Fragen vor dem Training lernen das Volumen – eine einzelne Antwort ändert nie Sätze, zwei gleiche höchstens 1 Satz und nur an Muskeln, die dran waren
      const W = S.st.workouts.filter(w => (w.exercises || []).length).slice(-2), day = n => E.todayISO(new Date(Date.now() - n * 864e5)); if (W.length === 2) {
        const ws = S.st.workouts.map(w => w === W[0] ? Object.assign({}, w, { date: day(9) }) : w === W[1] ? Object.assign({}, w, { date: day(3) }) : w).filter(w => w.date <= day(3)); const G = Object.fromEntries(Object.keys(E.ADJ_G).map(g => [g, 3]));
        const run = pre => E.learnVolume(pl, Object.assign({}, pr, { pre }), { workouts: ws, fw: null }).T; const base = run({}), cur = E.volTargets(pr, pl, true); const an = (i, o) => ({ [day([5, 0][i])]: Object.assign({ t: 1, d: day([5, 0][i]), wid: W[i].id, wd: day([9, 3][i]) }, o) });
        const hit = new Set(W.flatMap(w => w.exercises.flatMap(e => { const x = S.getEx(e.exId); return x ? x.prim : []; }))); const hitG = new Set(W.flatMap(w => w.exercises.flatMap(e => { const x = S.getEx(e.exId); return x ? E.groupsHit(x) : []; }))); // 4.51: auch Helfer (Trizeps beim Bankdrücken)
        for (const o of [{ so: 'long', where: G }, { vol: 'high2' }, { vol: 'low2', so: 'none' }]) { const one = run(an(1, o)), two = run(Object.assign(an(0, o), an(1, o))); for (const m in base) {
          if (one[m] < base[m]) bad('Eine einzelne Antwort senkt das Volumen', pl.name + ' · ' + m, base[m] + ' → ' + one[m] + ' ' + JSON.stringify(o).slice(0, 30));
          if (Math.abs(two[m] - base[m]) > 1 && Math.abs(two[m] - cur[m]) > 1 || (two[m] !== base[m] && !Object.keys(E.ADJ_G).some(g => E.ADJ_G[g].includes(m) && E.ADJ_G[g].some(q => hit.has(q)) || hitG.has(g)))) bad('Antworten ändern das Volumen zu stark', pl.name + ' · ' + m, base[m] + ' → ' + two[m]); } } } }
    const T = E.volTargets(pr, pl); const vol = E.planVolume(pl, pr, loc).week;
    for (const m in T) if (T[m] > 0 && !(vol[m] > 0)) hint('Muskel hat ein Ziel, kommt im Plan aber nie vor (App schlägt dann eine Übung vor)', c0, m);
    { // 4.52 (Nutzerfreigabe 29.12.): Trainingspause – bis 45 Tage alle geplanten Sätze, 10–21 Tage ohne Steigerungssperre
      const W0 = S.st.workouts, last = W0.reduce((m, w) => w.date > m ? w.date : m, ''); if (last) { localStorage.removeItem('satzwerk.formwerkReady'); localStorage.setItem('satzwerk.formwerkReady', JSON.stringify({ t: Date.now(), data: { date: today, color: 'green', recovery: 80, checkin: true, sick: false, sore: {}, pain: [] } }));
        for (const gap of [12, 20, 25, 40, 60]) { const sh = Math.round((new Date(today) - new Date(last)) / 864e5) - gap; S.st.workouts = W0.map(w => Object.assign({}, w, { loc, date: E.todayISO(new Date(new Date(w.date + 'T12:00:00').getTime() + sh * 864e5)) }));
          for (let di = 0; di < pl.days.length; di++) { let X; try { X = S.startCalc({ swAll: true, d: di, l: loc, ti: 2, acc: null, sg: {} }); } catch (e) { bad('Programmfehler (Pause)', c0, e.message); continue; } cov.gap = (cov.gap || 0) + 1;
            if (!(X.reentry >= 10)) bad('Pause nicht erkannt', c0, gap + ' Tage'); const less = X.day.slots.filter(sl => { const s0 = pl.days[di].slots.find(q => q.id === sl.id); return s0 && s0.ex[loc] === sl.ex[loc] && sl.sets < s0.sets && !X.sug.some(x => x.slotId === sl.id && x.delta < 0); });
            if (gap <= 45 && (less.length || X.reSoft)) bad('Nach Pause bis 45 Tage weniger Sätze (4.52)', c0, gap + ' Tage'); if (gap > 45 && !X.reSoft) bad('Nach > 45 Tagen Pause keine Schonung', c0, gap + ' Tage'); } }
        // 4.53 (Nutzerfreigabe 29.12.): erstes Training nach ≥ 14 Tagen – überall Reserve 3, nie mehr Gewicht, keine neue Übung; die kurze Einheit gegen Muskelkater ab 7 Tagen
        const live0 = S.st.active, sav0 = localStorage.getItem('satzwerk.active'); for (const gap of [5, 8, 13, 16, 20, 30, 60]) { const sh = Math.round((new Date(today) - new Date(last)) / 864e5) - gap; S.st.workouts = W0.map(w => Object.assign({}, w, { loc, date: E.todayISO(new Date(new Date(w.date + 'T12:00:00').getTime() + sh * 864e5)) }));
          const g = E.guardMini(pr, { workouts: S.st.workouts, minis: [], ready: null }); cov.guard = (cov.guard || 0) + (g.due ? 1 : 0); if (gap < 7 && g.on) bad('Kurze Einheit zu früh (4.53)', c0, gap + ' Tage'); if (g.items.some(i => i.sets !== 2 || i.rir !== 3 || !['chest', 'back'].includes(i.m))) bad('Kurze Einheit zu viel (4.53)', c0, JSON.stringify(g.items)); if (E.guardMini(pr, { workouts: S.st.workouts, minis: [], ready: { color: 'red' } }).on) bad('Kurze Einheit trotz roter Erholung (4.53)', c0, '');
          if (!!S.pauseEasy(loc) !== (gap >= 14)) bad('Reserve-3-Regel greift falsch (4.53)', c0, gap + ' Tage'); if (gap < 13) continue;
          for (let di = 0; di < pl.days.length; di++) for (const ti of [1, 2]) { let X; try { X = S.startCalc({ d: di, l: loc, ti, acc: null, sg: {} }); } catch (e) { bad('Programmfehler (Reserve 3)', c0, e.message); continue; } if (gap >= 14) { const inPl = new Set(pl.days[di].slots.map(sl => sl.ex[loc])); for (const it of X.items) if (!inPl.has(it.ex.id) && !S.st.workouts.some(w => w.exercises.some(e => e.exId === it.ex.id))) bad('Neue Übung nach der Pause (4.53)', c0, it.ex.name); if (X.swaps.some(x => x.learn || x.exAsk && x.exAsk.kind === 'add') || X.sug.some(x => x.add)) bad('Frage nach neuer Übung nach der Pause (4.53)', c0, ''); }
            if (S.st.active || ti === 2) continue; try { S.startWorkout(di, loc, X.delta, { day: X.day, adj: { any: false, removed: [], noUp: X.reSoft }, reentry: !!X.reentry, rd: {}, line: '', counts: true, items: X.items, timeOut: X.timeOut, left: X.left, min: 60, notes: [] });
              for (const e of S.st.active.exercises) { const x = getEx(e.exId), h = E.historyFor(e.exId, S.st.workouts); if (gap >= 14 !== (e.presc.easy > 0) && !e.presc.deload) bad('Reserve 3 fehlt oder zu früh (4.53)', c0, gap + ' Tage ' + x.name); if (!e.presc.easy) continue; cov.easy = (cov.easy || 0) + 1; if (e.presc.rir !== 3) bad('Nach der Pause Reserve ≠ 3 (4.53)', c0, x.name);
                const r = E.recommend(x, e.presc, [], h, { profile: pr, loc }); const L = E.normalHist ? E.normalHist(x, h, E.bodyweight(pr)) : h; const s0 = L.length && x.kind === 'load' && (L[L.length - 1].entry.sets || [])[0]; if (s0 && +s0.w > 0 && r.w > +s0.w * 1.05 + 0.01) bad('Nach der Pause mehr Gewicht (4.53)', c0, x.name + ' ' + s0.w + ' → ' + r.w); if (!(r.reps >= 1 || r.sec >= 1)) bad('Nach der Pause keine Wdh. (4.53)', c0, x.name); }
            } catch (e) { bad('Programmfehler (Start nach Pause)', c0, e.message); } S.st.active = live0; S.st.ov = null; } }
        if (sav0 == null) localStorage.removeItem('satzwerk.active');
        S.st.workouts = W0; } }
    // Doppelprogression an jeder Gewichtsübung mit künstlichem Verlauf
    const seen = new Set();
    for (const d of pl.days) for (const sl of d.slots) {
      const e = getEx(sl.ex && sl.ex[loc]); if (!e || e.kind !== 'load' || seen.has(e.id)) continue; seen.add(e.id);
      const pr2 = E.prescription(sl, e, pr, pl); const [lo, hi] = pr2.rr; const opts = E.loadOptions(e, loc, pr) || []; const w0 = opts.length ? opts[Math.floor(opts.length / 2)] : 40; if (!(w0 > 0)) continue;
      const H = (reps, rir) => [{ date: E.todayISO(new Date(Date.now() - 9 * 864e5)), bw: 85, entry: { sets: [0, 1, 2].map(() => ({ w: w0, reps, rir })) } }, { date: E.todayISO(new Date(Date.now() - 4 * 864e5)), bw: 85, entry: { sets: [0, 1, 2].map(() => ({ w: w0, reps, rir })) } }];
      const rc = (h, dl) => { try { return E.recommend(e, Object.assign({}, pr2, { noUp: false, loadF: 1, deload: !!dl, rir: dl ? 3 : Math.min(pr2.rir, 2) }), [], h, { profile: pr, loc }); } catch (err) { bad('Programmfehler (Empfehlung)', c0, e.name + ': ' + err.message); return null; } };
      const nxt1 = opts.filter(o => o > w0 + 1e-9).sort((a, b) => a - b)[0];
      const top = rc(H(hi, Math.min(pr2.rir, 2))); if (top) { if (top.w < w0 - 1e-9) bad('Wiss.: Alle Sätze oben, Empfehlung leichter', c0, e.name + ' ' + w0 + ' → ' + top.w); { const nxt = opts.filter(o => o > w0 + 1e-9).sort((a, b) => a - b); const step2 = nxt[1]; if (top.w > w0 && (top.w - w0) / w0 > 0.15 && step2 != null && top.w >= step2 - 1e-9) bad('Wiss.: Gewichtssprung über 15 % und mehr als eine Stufe', c0, e.name + ' ' + w0 + ' → ' + top.w); } if (top.w > w0) { const cap = 30 * (w0 * (1 + (hi + Math.min(pr2.rir, 2)) / 30) / top.w - 1); const res = cap - top.reps; /* 4.51: Reserve, die nach der Steigerung wirklich bleibt */ if (top.reps > hi || top.reps < lo) bad('Wiss.: Nach Steigerung Wdh. außerhalb des Bereichs', c0, e.name + ' ' + top.reps); if (res > Math.min(pr2.rir, 2) + 1.5 && top.reps < hi) bad('Wiss.: Nach Steigerung viel zu leicht', c0, e.name + ' ' + w0 + '×' + hi + ' → ' + top.w + '×' + top.reps + ' (Reserve ' + res.toFixed(1) + ')'); if (res < 0 && top.reps > lo) bad('Wiss.: Nach Steigerung nicht zu schaffen', c0, e.name + ' ' + w0 + '×' + hi + ' → ' + top.w + '×' + top.reps); } }
      { const Lt = [{ date: E.todayISO(new Date(Date.now() - 9 * 864e5)), bw: 85, entry: { sets: [0, 1, 2].map(() => ({ w: w0, reps: lo + 1, rir: 2 })) } }, { date: E.todayISO(new Date(Date.now() - 4 * 864e5)), bw: 85, entry: { rd: 1, sets: [0, 1, 2].map(() => ({ w: w0 * 0.85, reps: lo + 1, rir: 2 })) } }]; const x = rc(Lt); if (x && x.w < w0 - 1e-9) bad('Leichter Tag senkt das Gewicht dauerhaft', c0, e.name + ' ' + w0 + ' → ' + x.w); }
      // Steigerung → nächstes Mal Wdh. verfehlt: nicht noch schwerer (nie zweimal hintereinander steigern, wenn es nicht klappt)
      if (nxt1 != null) { const Hs = [{ date: E.todayISO(new Date(Date.now() - 9 * 864e5)), bw: 85, entry: { sets: [0, 1, 2].map(() => ({ w: w0, reps: hi, rir: 2 })) } }, { date: E.todayISO(new Date(Date.now() - 4 * 864e5)), bw: 85, entry: { sets: [0, 1, 2].map(() => ({ w: nxt1, reps: Math.max(1, lo - 2), rir: 0 })) } }]; const r2 = rc(Hs); if (r2 && r2.w > nxt1 + 1e-9) bad('Wiss.: Nach verfehlter Steigerung noch schwerer', c0, e.name + ' ' + nxt1 + ' → ' + r2.w); }
      const dl = rc(H(hi, 3), true); if (dl && dl.w > w0 + 1e-9) bad('Wiss.: Leichtere Woche, trotzdem schwerer', c0, e.name + ' ' + w0 + ' → ' + dl.w);
      { const mkF = ws => ws.map((w, i) => ({ date: E.todayISO(new Date(Date.now() - (12 - i * 4) * 864e5)), bw: 85, entry: { sets: [0, 1, 2].map(() => ({ w, reps: Math.min(hi, lo + 1), rir: 2 })) } })); const lo2 = opts.filter(o => o < w0 - 1e-9).sort((a, b) => b - a);
        if (lo2.length >= 2 && lo2[0] < w0 * 0.95 && lo2[1] < lo2[0] * 0.95) { const rs = rc(mkF([w0, lo2[0], lo2[1]])); if (rs && rs.falling !== true) bad('Wiss.: Leistung fällt 3× – nicht als fallend erkannt', c0, e.name); if (rs && rs.w > lo2[1] + 1e-9 && rs.falling === true && !(rs.w <= w0)) bad('Wiss.: Fallende Leistung, trotzdem schwerer', c0, e.name); } }
      // 4.13 Top-Satz-Regel (Nutzerwunsch 21.12.: „ich steigere mich schwer“): erster Satz oben, spätere fallen ab, bleiben aber ≥ Untergrenze → schwerer; ein Satz unter der Untergrenze → nicht schwerer
      { const HT = rs => [{ date: E.todayISO(new Date(Date.now() - 4 * 864e5)), bw: 85, entry: { sets: rs.map(r => ({ w: w0, reps: r, rir: Math.min(pr2.rir, 2) })) } }];
        if (nxt1 != null && hi - 2 >= lo) { const a = rc(HT([hi, hi - 1, hi - 2])); if (a && !(a.w > w0)) bad('Wiss.: Erster Satz oben, trotzdem nicht schwerer (Top-Satz-Regel)', c0, e.name + ' ' + w0 + ' → ' + a.w); }
        const b = rc(HT([hi, hi - 1, Math.max(1, lo - 2)])); if (b && b.w > w0 + 1e-9) bad('Wiss.: Satz unter der Untergrenze, trotzdem schwerer', c0, e.name + ' ' + w0 + ' → ' + b.w);
        // Reserve 1 bei Ziel 2 (im Zielband 1–2) → Wdh. sollen weiter steigen dürfen
        if (pr2.rir >= 2 && hi - lo >= 3) { const m1 = lo + 1; const H1 = [{ date: E.todayISO(new Date(Date.now() - 4 * 864e5)), bw: 85, entry: { sets: [m1, m1, m1].map(r => ({ w: w0, reps: r, rir: pr2.rir - 1 })) } }]; const c = rc(H1); if (c && Math.abs(c.w - w0) < 1e-9 && c.reps <= m1) bad('Wiss.: Reserve im Zielband, Wdh. steigen trotzdem nicht', c0, e.name + ' ' + m1 + ' → ' + c.reps); } }
      // 4.64 (Nutzerwunsch 01.01.): Langhantel nur mit vorhandenen Scheiben; ein wirklich benutztes Gewicht, das in der Liste fehlt, bleibt das Gewicht (nie „gleiches Gewicht“ mit weniger kg)
      if (loc === 'gym' && e.eq.includes('bb')) { const P = [20, 15, 10, 5, 2.5], p2 = Object.assign({}, pr, { exW: {}, settings: Object.assign({}, pr.settings, { plates: P, bbStep: 2.5 }) }), x = E.recommend(e, Object.assign({}, pr2, { noUp: false, loadF: 1 }), [], H(hi, 2), { profile: p2, loc }), base = e.id === 'ez-curl' ? 10 : 20; if (x && x.w > 0 && Math.abs(x.w - w0) > 1e-9 && E.platesFor((x.w - base) / 2, P).rest > 0.01) bad('Langhantel: Gewicht geht mit den vorhandenen Scheiben nicht', c0, e.name + ' ' + x.w); }
      if (nxt1 != null) { const wm = Math.round((w0 + nxt1) * 50) / 100, h = H(Math.min(hi - 1, lo + 1), Math.min(pr2.rir, 2)).map(z => Object.assign({ loc }, z, { entry: { sets: z.entry.sets.map(s => Object.assign({}, s, { w: wm })) } })), p2 = Object.assign({}, pr, { exWT: null, settings: Object.assign({}, pr.settings, { stepT: null }) }), x = E.recommend(e, Object.assign({}, pr2, { noUp: false, loadF: 1, rir: Math.min(pr2.rir, 2) }), [], h, { profile: p2, loc }); if (x && x.w < wm - 1e-9) bad('Benutztes Gewicht fehlt in der Liste → Vorschlag leichter', c0, e.name + ' ' + wm + ' → ' + x.w); }
      // 4.59 (Nutzerwunsch 31.12.): früher steigern – ab der Mitte des Bereichs mehr Gewicht, aber nur wenn es voraussichtlich ab der Untergrenze geht, nie am Limit, nie bei Kelso Shrugs, höchstens eine Stufe
      if (nxt1 != null && hi - lo >= 4) for (let q = lo; q < hi; q++) for (const rr0 of [0, 1, 2]) {
        const h = [{ date: E.todayISO(new Date(Date.now() - 4 * 864e5)), bw: 85, entry: { rirT: pr2.rir, sets: [q, Math.max(lo, q - 1)].map(r => ({ w: w0, reps: r, rir: rr0 })) } }], x = rc(h); if (!x) continue; const cap = 30 * (w0 * (1 + (q + rr0) / 30) / x.w - 1), at = lo + Math.ceil((hi - lo) / 2), was = e.name + ' ' + w0 + '×' + q + '@' + rr0 + ' → ' + x.w + '×' + x.reps;
        if (x.w > w0 + 1e-9) { if (q < at) bad('4.59: zu früh gesteigert', c0, was); if (rr0 < 1) bad('4.59: am Limit gesteigert', c0, was); if (e.pat === 'scap') bad('4.59: Kelso Shrugs zu früh gesteigert', c0, was); if (x.w > nxt1 + 1e-9 && !(e.eq || []).includes('bb')) bad('4.59: mehr als eine Stufe', c0, was); if (cap < lo) bad('4.59: neues Gewicht nicht zu schaffen', c0, was + ' (geht ' + cap.toFixed(1) + ')'); if (x.reps < lo || x.reps > hi) bad('4.59: Wdh. außerhalb des Bereichs', c0, was); if (!x.notes.some(n => /^Mehr Gewicht statt/.test(n))) bad('4.59: Grund fehlt', c0, was); }
        else if (x.reps < q && rr0 >= 1) bad('4.59: weniger Wdh. bei gleichem Gewicht', c0, was);
        for (const why of ['pain', 'red', 'feel']) { const y = E.recommend(e, Object.assign({}, pr2, { noUp: why, loadF: 1, deload: false, rir: Math.min(pr2.rir, 2) }), [], h, { profile: pr, loc }); if (y.w > w0 + 1e-9 || y.up) bad('4.59: gesteigert trotz ' + why, c0, was); if (y.reps < q - 1 && y.reps < hi - 1 && rr0 >= 1) bad('4.59: Bremse gibt zu wenig Wdh. vor', c0, was + ' / ' + y.reps); }
      }
      const fail = rc(H(Math.max(1, lo - 3), 0)); if (fail && fail.w > w0 + 1e-9) bad('Wiss.: Unter dem Zielbereich, trotzdem schwerer', c0, e.name + ' ' + w0 + ' → ' + fail.w);
      const mid = Math.round((lo + hi) / 2); const mm = rc(H(mid, Math.min(pr2.rir, 2))); if (mm && !mm.up && (Math.abs(mm.w - w0) > 1e-9 && !(opts.length && mm.w === opts.find(o => o >= w0)))) hint('Mitten im Bereich anderes Gewicht', c0, e.name + ' ' + w0 + ' → ' + mm.w); if (mm && !(mm.w > w0) && mm.reps < mid - 1) bad('Wiss.: Mitten im Bereich weniger Wdh. vorgegeben', c0, e.name + ' ' + mid + ' → ' + mm.reps);
      if (top && top.warmup) { let prev = 0; for (const wu of top.warmup) { if (!(wu.w > prev) || wu.w >= top.w) bad('Wiss.: Aufwärmsätze nicht aufsteigend unter dem Arbeitsgewicht', c0, e.name + ' ' + top.warmup.map(x => x.w).join('/') + ' → ' + top.w); prev = wu.w; } }
    }
  }
  pr.settings = orig; if (origWN) pr.weekN = origWN;
  return { n, out, cov, total: combos.length, warn };
}

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(); const ctx = await b.newContext({ serviceWorkers: 'block' }); await ctx.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(base + 'index.html?sanity=1');
  await p.evaluate(bk => { for (const k of Object.keys(localStorage)) if (k.startsWith('satzwerk.')) localStorage.removeItem(k); localStorage.setItem('satzwerk.profile', JSON.stringify(bk.profile)); localStorage.setItem('satzwerk.workouts', JSON.stringify(bk.workouts || [])); localStorage.setItem('satzwerk.meta', JSON.stringify({ schema: 2 })); localStorage.setItem('satzwerk.cloudState', JSON.stringify({ off: true, wOff: true })); localStorage.setItem('satzwerk.formwerk', JSON.stringify({ url: 'http://127.0.0.1:1', pw: 'x' })); }, bk);
  await p.reload(); await p.waitForTimeout(800);
  if (!(await p.evaluate(() => !!window.__SATZ))) { console.log('Prüf-Zugang fehlt – erst „node pwa/build.js“ ausführen.'); process.exit(2); }
  const R = await p.evaluate(runAll, max);
  const by = {}; for (const v of R.out) (by[v.rule] = by[v.rule] || []).push(v);
  for (const e of errs) (by['Programmfehler (Seite)'] = by['Programmfehler (Seite)'] || []).push({ ctx: '', msg: e });
  const rules = Object.keys(by);
  console.log(`${R.n} von ${R.total} Fällen durchgespielt. Abdeckung: Vorschläge ${R.cov.sug} · Zusatzübung ${R.cov.add} · Dropsatz ${R.cov.drop} (Zeit knapp ${R.cov.tq || 0}) · Supersatz ${R.cov.ss} · Tausch ${R.cov.swap} · Schmerz-Auswahl ${R.cov.pain} · Mini ${R.cov.mini || 0} (ausgelassen ${R.cov.mini0 || 0}) · Plateau ${R.cov.pl || 0} · Pause Reserve 3 ${R.cov.easy || 0} · kurze Einheit ${R.cov.guard || 0}`);
  for (const r of rules) { console.log(`\n✗ ${r}: ${by[r].length}×`); for (const v of by[r].slice(0, 4)) console.log(`   ${v.ctx}${v.msg ? ' → ' + v.msg : ''}`); if (by[r].length > 4) console.log(`   … und ${by[r].length - 4} weitere`); }
  const wb = {}; for (const v of R.warn) (wb[v.rule] = wb[v.rule] || new Set()).add(v.ctx + (v.msg ? ' → ' + v.msg : ''));
  for (const r in wb) { const L = [...wb[r]]; console.log(`\nHinweis – ${r}: ${L.length}×`); for (const v of L.slice(0, 3)) console.log('   ' + v); }
  console.log(rules.length ? `\n${rules.length} Regel(n) verletzt.` : '\n0 Verstöße.');
  await b.close(); srv.close(); process.exit(rules.length ? 1 : 0);
})();
